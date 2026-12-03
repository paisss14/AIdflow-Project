import json
import re
import hashlib
import hmac
import os
import secrets
import ssl
from contextlib import asynccontextmanager, contextmanager
from datetime import date, datetime, timedelta
from pathlib import Path

from dotenv import load_dotenv
from fastapi import Cookie, FastAPI, HTTPException, Response
from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
    select,
    func,
    text,
)
from sqlalchemy.engine import URL

load_dotenv(Path(__file__).with_name(".env"), interpolate=False)
cloud = os.getenv("AIDFLOW_CLOUD") == "1" or os.getenv("VERCEL") == "1"


def normalize_db_url(raw_url: str) -> str:
    if raw_url.startswith("postgres://"):
        raw_url = "postgresql+psycopg://" + raw_url[len("postgres://"):]
    elif raw_url.startswith("postgresql://"):
        raw_url = "postgresql+psycopg://" + raw_url[len("postgresql://"):]
    if raw_url.startswith("postgresql+psycopg://") and "sslmode=" not in raw_url:
        sep = "&" if "?" in raw_url else "?"
        raw_url += f"{sep}sslmode=require"
    return raw_url


raw_db_url = os.getenv("AIDFLOW_TEST_DB") or os.getenv("DATABASE_URL") or os.getenv("SUPABASE_DB_URL") or ""
if not raw_db_url:
    raise RuntimeError(
        "DATABASE_URL belum diatur. Isi DATABASE_URL dengan connection string PostgreSQL Supabase di backend/.env atau Environment Variables."
    )
url = normalize_db_url(raw_db_url)
connect_args = {"prepare_threshold": None} if url.startswith("postgresql+psycopg://") else {}
db = create_engine(
    url,
    pool_pre_ping=True,
    pool_size=2,
    max_overflow=2,
    pool_recycle=300,
    connect_args=connect_args,
)
meta = MetaData()


def table(name, *cols):
    return Table(name, meta, Column("id", Integer, primary_key=True), *cols)


def string(name, size=150):
    return Column(name, String(size), nullable=False)


def num(name):
    return Column(name, Integer, nullable=False)


def fk(name, target):
    return Column(name, Integer, ForeignKey(target + ".id"), nullable=False)


users = table(
    "users",
    Column("login", String(60), unique=True, nullable=False),
    string("role"),
    string("salt"),
    string("password_hash"),
)
sessions = table(
    "sessions",
    fk("user_id", "users"),
    Column("digest", String(64), unique=True),
    Column("expires", DateTime),
)
people = table(
    "recipients",
    string("name"),
    string("region"),
    num("members"),
    string("condition", 250),
    num("synced"),
)
assess = table(
    "assessments",
    fk("person", "recipients"),
    num("risk"),
    num("impact"),
    num("need"),
    num("rice"),
    num("water"),
    string("state"),
)
stock = table(
    "stock",
    string("name"),
    string("unit"),
    num("physical"),
    num("reserved"),
    num("minimum"),
)
receipts = table(
    "stock_receipts",
    fk("item", "stock"),
    num("quantity"),
    string("source"),
    string("day"),
)
alloc = table(
    "allocations",
    fk("assessment", "assessments"),
    fk("person", "recipients"),
    num("score"),
    string("state"),
    Column("note", Text),
    Column("reply", Text),
)
lines = table(
    "allocation_items",
    fk("allocation", "allocations"),
    fk("item", "stock"),
    num("quantity"),
    num("delivered"),
)
deliveries = table(
    "deliveries",
    fk("allocation", "allocations"),
    string("day"),
    string("state"),
    string("proof", 250),
    string("reason", 250),
    string("followup", 250),
)
details = table(
    "delivery_items", fk("delivery", "deliveries"), fk("item", "stock"), num("quantity")
)
archives = table(
    "report_archives",
    string("period"),
    string("region"),
    Column("snapshot", Text),
    string("day"),
)
actions_done = table(
    "completed_actions", Column("request_key", String(64), unique=True, nullable=False)
)
locks = table("transaction_lock", num("value"))


def fail(msg, status=400):
    raise HTTPException(status, msg)


def insert(c, t, **v):
    return c.execute(t.insert().values(**v)).inserted_primary_key[0]


def change(c, t, i, **v):
    c.execute(t.update().where(t.c.id == i).values(**v))


def rows(c, t):
    return [dict(r) for r in c.execute(select(t).order_by(t.c.id)).mappings()]


def one(c, t, i):
    r = c.execute(select(t).where(t.c.id == i)).mappings().first()
    if not r:
        fail("Data tidak ditemukan.", 404)
    return r


def lock(c):
    c.execute(select(locks.c.id).where(locks.c.id == 1).with_for_update()).one()


def password(salt, pw):
    return hashlib.pbkdf2_hmac("sha256", pw.encode(), bytes.fromhex(salt), 250000).hex()


def provision_accounts(connection, new_database, update_passwords):
    accounts = [
        ("PTG-001", "Petugas", "AIDFLOW_PETUGAS_PASSWORD", "PetugasDemo123!"),
        ("PGL-001", "Pengelola", "AIDFLOW_PENGELOLA_PASSWORD", "PengelolaDemo123!"),
    ]
    configured = [os.getenv(key) for _, _, key, _ in accounts]
    if cloud and (
        any(not value or len(value) < 12 or value != value.strip() or
            value in {"AidflowDemo123", "PetugasDemo123!", "PengelolaDemo123!"}
            for value in configured)
        or configured[0] == configured[1]
    ):
        raise RuntimeError("Isi kedua kata sandi akun cloud dengan nilai berbeda, minimal 12 karakter, tanpa spasi di awal atau akhir.")
    for (login_id, role, key, default), override in zip(accounts, configured):
        if not new_database and not (update_passwords and override):
            continue
        secret = override or default
        if not 8 <= len(secret) <= 200 or secret != secret.strip():
            raise RuntimeError(f"Periksa {key}. Gunakan 8–200 karakter tanpa spasi di awal atau akhir.")
        account = connection.execute(select(users).where(users.c.login == login_id)).mappings().first()
        if account and hmac.compare_digest(password(account["salt"], secret), account["password_hash"]):
            continue
        salt = secrets.token_hex(16)
        credentials = {"salt": salt, "password_hash": password(salt, secret)}
        if account:
            change(connection, users, account["id"], **credentials)
            connection.execute(sessions.delete().where(sessions.c.user_id == account["id"]))
        else:
            insert(connection, users, login=login_id, role=role, **credentials)


@contextmanager
def seed_connection():
    # Parallel Vercel instances can start against the same empty database.
    if db.dialect.name == "postgresql":
        lock_key = int.from_bytes(
            hashlib.sha256(str(db.url.database or "aidflow").encode()).digest()[:8],
            "big",
            signed=True,
        )
        with db.begin() as connection:
            connection.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": lock_key})
            yield connection
        return
    with db.begin() as connection:
        yield connection


def seed(update_passwords=False):
    if cloud and not (os.getenv("DATABASE_URL") or os.getenv("SUPABASE_DB_URL")):
        raise RuntimeError("Environment Variable DATABASE_URL Supabase belum diisi.")
    with seed_connection() as c:
        meta.create_all(c)
        new_database = not c.execute(select(locks.c.id)).first()
        provision_accounts(c, new_database, update_passwords)
        if not new_database:
            return
        insert(c, locks, id=1, value=0)
        for recipient_id, name, m, r, i, n, kg, dus in [
            (1, "Siti Aminah", 4, 90, 80, 80, 10, 2),
            (2, "Budi Santoso", 3, 80, 60, 70, 8, 1),
        ]:
            p = insert(
                c,
                people,
                id=recipient_id,
                name=name,
                region="Sukamaju",
                members=m,
                condition="Mengungsi" if name == "Siti Aminah" else "Rumah terdampak",
                synced=1,
            )
            insert(
                c,
                assess,
                id=recipient_id,
                person=p,
                risk=r,
                impact=i,
                need=n,
                rice=kg,
                water=dus,
                state="Tersinkron",
            )
        for item_id, name, unit, qty, minimum in [
            (1, "Beras", "kg", 100, 20),
            (2, "Air minum", "dus", 5, 5),
        ]:
            insert(
                c,
                stock,
                id=item_id,
                name=name,
                unit=unit,
                physical=qty,
                reserved=0,
                minimum=minimum,
            )
        # Saldo pembukaan gudang sudah mencakup transaksi historis berikut.
        for aid, kg, dus, day in [(1, 10, 2, "2026-10-31"), (2, 8, 1, "2026-10-30")]:
            al = insert(
                c,
                alloc,
                assessment=aid,
                person=aid,
                score=85 if aid == 1 else 72,
                state="Selesai",
                note="",
                reply="",
            )
            did = insert(
                c,
                deliveries,
                allocation=al,
                day=day,
                state="Selesai",
                proof="Berita acara demo",
                reason="",
                followup="",
            )
            for item_id, q in [(1, kg), (2, dus)]:
                insert(c, lines, allocation=al, item=item_id, quantity=q, delivered=q)
                insert(c, details, delivery=did, item=item_id, quantity=q)
        if c.dialect.name == "postgresql":
            for tbl in (people, assess, stock, locks):
                c.execute(
                    text(
                        f"SELECT setval(pg_get_serial_sequence('{tbl.name}', 'id'), "
                        f"COALESCE((SELECT MAX(id) FROM {tbl.name}), 1))"
                    )
                )
        # Kunjungan baru dapat dinilai dari halaman Prioritas dan alokasi.
        for p, r, i, n, kg, dus in [(1, 90, 80, 80, 10, 2), (2, 80, 60, 70, 8, 1)]:
            insert(
                c,
                assess,
                person=p,
                risk=r,
                impact=i,
                need=n,
                rice=kg,
                water=dus,
                state="Tersinkron",
            )


@asynccontextmanager
async def lifespan(app):
    seed()
    yield


app = FastAPI(title="AidFlow", lifespan=lifespan)


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def auth(c, token):
    q = (
        select(users.c.login, users.c.role)
        .select_from(users.join(sessions))
        .where(
            sessions.c.digest == digest(token or ""),
            sessions.c.expires > datetime.utcnow(),
        )
    )
    user = c.execute(q).mappings().first()
    if not user:
        fail("Silakan masuk lagi.", 401)
    return dict(user)


def word(v, k, limit=150, required=True):
    s = str(v.get(k, "")).strip()
    if len(s) > limit or (required and not s):
        fail("Periksa isian " + k + ".")
    return s


def integer(v, k, low=0, high=1000000):
    try:
        x = int(str(v[k]))
    except (ValueError, KeyError, TypeError):
        fail("Periksa angka " + k + ".")
    if not low <= x <= high:
        fail("Nilai " + k + " di luar batas.")
    return x


@app.post("/api/login")
def login(v: dict, response: Response):
    with db.begin() as c:
        u = (
            c.execute(select(users).where(users.c.login == word(v, "login", 60)))
            .mappings()
            .first()
        )
        if not u or not hmac.compare_digest(
            password(u["salt"], word(v, "password", 200)), u["password_hash"]
        ):
            fail("ID akun atau kata sandi salah.", 401)
        token = secrets.token_urlsafe(32)
        insert(
            c,
            sessions,
            user_id=u["id"],
            digest=digest(token),
            expires=datetime.utcnow() + timedelta(hours=8),
        )
        response.set_cookie(
            "aidflow",
            token,
            httponly=True,
            secure=cloud,
            samesite="strict",
            max_age=28800,
            path="/api",
        )
    return {"ok": True}


@app.post("/api/logout")
def logout(response: Response, aidflow: str = Cookie(default="")):
    with db.begin() as c:
        c.execute(sessions.delete().where(sessions.c.digest == digest(aidflow)))
    response.delete_cookie("aidflow", path="/api")
    return {"ok": True}


@app.get("/api/state")
def state(aidflow: str = Cookie(default="")):
    with db.connect() as c:
        u = auth(c, aidflow)
        tables = [people, assess, stock, alloc, lines, deliveries, details]
        if u["role"] == "Pengelola":
            tables += [receipts, archives]
        return {"user": u, **{t.name: rows(c, t) for t in tables}}


def today():
    return date.today().isoformat()


def event_day(v):
    try:
        day = date.fromisoformat(str(v.get("day", today())))
    except ValueError:
        fail("Tanggal tidak valid.")
    if day > date.today():
        fail("Tanggal realisasi tidak boleh di masa depan.")
    return day.isoformat()


def for_alloc(c, a):
    return list(c.execute(select(lines).where(lines.c.allocation == a)).mappings())


def quantities(v):
    a, b = integer(v, "rice"), integer(v, "water")
    if not a + b:
        fail("Isi minimal satu jenis bantuan.")
    return a, b


def report(c, period, region):
    if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", period):
        fail("Pilih periode yang valid.")
    q = (
        select(
            deliveries.c.id,
            deliveries.c.day,
            people.c.name,
            people.c.region,
            deliveries.c.state,
            stock.c.name.label("item"),
            stock.c.unit,
            details.c.quantity,
        )
        .select_from(
            deliveries.join(alloc)
            .join(people, people.c.id == alloc.c.person)
            .join(details, details.c.delivery == deliveries.c.id)
            .join(stock, stock.c.id == details.c.item)
        )
        .where(deliveries.c.day.like(period + "-%"))
    )
    if region:
        q = q.where(people.c.region == region)
    return [
        dict(x) for x in c.execute(q.order_by(deliveries.c.id, stock.c.id)).mappings()
    ]


@app.get("/api/report")
def preview(period: str, region: str = "", aidflow: str = Cookie(default="")):
    with db.connect() as c:
        if auth(c, aidflow)["role"] != "Pengelola":
            fail("Khusus Pengelola.", 403)
        return report(c, period, region)


@app.post("/api/action/{action}")
def action(action: str, v: dict, aidflow: str = Cookie(default="")):
    field = {
        "person-save",
        "person-delete",
        "assess-save",
        "assess-delete",
        "sync",
        "revise",
        "deliver",
    }
    manager = {
        "score",
        "approve",
        "request",
        "receive",
        "follow",
        "cancel-rest",
        "archive",
    }
    with db.begin() as c:
        lock(c)
        u = auth(c, aidflow)
        if action not in (field if u["role"] == "Petugas" else manager):
            fail("Aksi tidak tersedia untuk peran ini.", 403)
        request_key = word(v, "_request", 100, False)
        if request_key:
            request_key = digest(u["login"] + "|" + action + "|" + request_key)
            if c.execute(
                select(actions_done.c.id).where(
                    actions_done.c.request_key == request_key
                )
            ).first():
                return {"ok": True}
            insert(c, actions_done, request_key=request_key)
        i = integer(v, "id", 1) if v.get("id") else None
        if action == "person-save":
            vals = dict(
                name=word(v, "name"),
                region=word(v, "region"),
                members=integer(v, "members", 1, 999),
                condition=word(v, "condition", 250, False),
                synced=0,
            )
            if i:
                one(c, people, i)
                change(c, people, i, **vals)
            else:
                insert(c, people, **vals)
        elif action == "person-delete":
            one(c, people, i)
            if c.execute(select(assess.c.id).where(assess.c.person == i)).first():
                fail("Penerima sudah memiliki asesmen. Data dipertahankan.", 409)
            c.execute(people.delete().where(people.c.id == i))
        elif action == "assess-save":
            p = integer(v, "person", 1)
            one(c, people, p)
            rice, water = quantities(v)
            vals = dict(
                person=p,
                risk=integer(v, "risk", 0, 100),
                impact=integer(v, "impact", 0, 100),
                need=integer(v, "need", 0, 100),
                rice=rice,
                water=water,
                state="Draf" if v.get("draft") else "Antrean",
            )
            if i:
                a = one(c, assess, i)
                if a["state"] != "Draf" or p != a["person"]:
                    fail("Hanya draf penerima yang sama dapat diubah.")
                change(c, assess, i, **vals)
            else:
                insert(c, assess, **vals)
        elif action == "assess-delete":
            if one(c, assess, i)["state"] != "Draf":
                fail("Hanya draf yang dapat dihapus.")
            c.execute(assess.delete().where(assess.c.id == i))
        elif action == "sync":
            p_id = integer(v, "person", 1) if v.get("person") else None
            if p_id:
                one(c, people, p_id)
                c.execute(
                    people.update()
                    .where(people.c.id == p_id, people.c.synced == 0)
                    .values(synced=1)
                )
                c.execute(
                    assess.update()
                    .where(assess.c.person == p_id, assess.c.state == "Antrean")
                    .values(state="Tersinkron")
                )
            else:
                c.execute(people.update().where(people.c.synced == 0).values(synced=1))
                c.execute(
                    assess.update()
                    .where(assess.c.state == "Antrean")
                    .values(state="Tersinkron")
                )
        elif action == "score":
            latest = {
                a["person"]: a for a in rows(c, assess) if a["state"] == "Tersinkron"
            }
            used = {a["assessment"] for a in rows(c, alloc)}
            available = {r["id"]: r["physical"] - r["reserved"] for r in rows(c, stock)}
            region = word(v, "region", required=False)
            regions = {p["id"]: p["region"] for p in rows(c, people)}
            for a in latest.values():
                if region and regions[a["person"]] != region:
                    continue
                suggested = [min(a["rice"], available[1]), min(a["water"], available[2])]
                if not any(suggested):
                    continue
                if a["id"] in used:
                    continue
                score = round(0.5 * a["risk"] + 0.3 * a["impact"] + 0.2 * a["need"])
                al = insert(
                    c,
                    alloc,
                    assessment=a["id"],
                    person=a["person"],
                    score=score,
                    state="Usulan",
                    note="",
                    reply="",
                )
                for item, qty in enumerate(suggested, 1):
                    insert(
                        c, lines, allocation=al, item=item, quantity=qty, delivered=0
                    )
        elif action in {"request", "revise", "approve", "deliver", "cancel-rest"}:
            a = one(c, alloc, i)
            ls = for_alloc(c, i)
            allowed = {
                "request": ["Usulan", "Direvisi"],
                "revise": ["Perlu revisi"],
                "approve": ["Usulan", "Direvisi"],
                "deliver": ["Siap dikirim", "Sebagian", "Dijadwalkan ulang"],
                "cancel-rest": ["Sebagian", "Gagal", "Dijadwalkan ulang"],
            }
            if a["state"] not in allowed[action]:
                fail("Status alokasi sudah berubah.", 409)
            if action == "request":
                change(c, alloc, i, state="Perlu revisi", note=word(v, "note", 1000))
            elif action == "revise":
                qty = quantities(v)
                for line in ls:
                    change(c, lines, line["id"], quantity=qty[line["item"] - 1])
                change(c, alloc, i, state="Direvisi", reply=word(v, "reply", 1000))
            elif action == "approve":
                for line in ls:
                    s = one(c, stock, line["item"])
                    q = line["quantity"]
                    if q > s["physical"] - s["reserved"]:
                        fail("Stok tersedia tidak cukup untuk " + s["name"] + ".")
                    change(c, stock, s["id"], reserved=s["reserved"] + q)
                change(c, alloc, i, state="Siap dikirim")
            elif action == "cancel-rest":
                for line in ls:
                    s = one(c, stock, line["item"])
                    change(
                        c,
                        stock,
                        s["id"],
                        reserved=s["reserved"] - line["quantity"] + line["delivered"],
                    )
                change(c, alloc, i, state="Sisa dibatalkan")
            else:
                qty = [integer(v, "rice"), integer(v, "water")]
                failed = sum(qty) == 0
                status = "Gagal" if failed else "Selesai"
                for line in ls:
                    amount = qty[line["item"] - 1]
                    remaining = line["quantity"] - line["delivered"]
                    if amount > remaining:
                        fail("Penyerahan melebihi sisa alokasi.")
                    if amount < remaining and not failed:
                        status = "Sebagian"
                did = insert(
                    c,
                    deliveries,
                    allocation=i,
                    day=event_day(v),
                    state=status,
                    proof=word(v, "proof", 250, not failed),
                    reason=word(v, "reason", 250, failed),
                    followup="",
                )
                for line in ls:
                    s = one(c, stock, line["item"])
                    amount = qty[line["item"] - 1]
                    change(
                        c,
                        stock,
                        s["id"],
                        physical=s["physical"] - amount,
                        reserved=s["reserved"] - amount,
                    )
                    change(c, lines, line["id"], delivered=line["delivered"] + amount)
                    insert(c, details, delivery=did, item=s["id"], quantity=amount)
                change(c, alloc, i, state=status)
        elif action == "receive":
            s = one(c, stock, integer(v, "item", 1))
            q = integer(v, "quantity", 1)
            insert(
                c,
                receipts,
                item=s["id"],
                quantity=q,
                source=word(v, "source"),
                day=event_day(v),
            )
            change(c, stock, s["id"], physical=s["physical"] + q)
        elif action == "follow":
            d = one(c, deliveries, i)
            if (
                d["state"] != "Gagal"
                or d["followup"]
                or one(c, alloc, d["allocation"])["state"] != "Gagal"
            ):
                fail("Kasus sudah ditangani.")
            change(c, deliveries, i, followup=word(v, "followup", 250))
            change(c, alloc, d["allocation"], state="Dijadwalkan ulang")
        elif action == "archive":
            period = word(v, "period")
            region = word(v, "region", required=False)
            data = report(c, period, region)
            if not data:
                fail("Belum ada distribusi pada periode ini.")
            if c.execute(
                select(archives.c.id).where(
                    archives.c.period == period, archives.c.region == region
                )
            ).first():
                fail("Periode dan wilayah ini sudah diarsipkan.")
            insert(
                c,
                archives,
                period=period,
                region=region,
                snapshot=json.dumps(data),
                day=today(),
            )
    return {"ok": True}


# Paket demo menyertakan hasil build React untuk penggunaan lokal tanpa internet.
from fastapi.staticfiles import StaticFiles

frontend_build = Path(__file__).resolve().parents[1] / "frontend" / "dist"
if frontend_build.is_dir():
    app.mount("/", StaticFiles(directory=frontend_build, html=True), name="frontend")
