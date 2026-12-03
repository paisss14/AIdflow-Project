import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

async function api(path, body) {
  const opts =
    body === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        };
  const res = await fetch("/api/" + path, opts);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw Error(
      typeof data.detail === "string"
        ? data.detail
        : "Permintaan gagal. Cek koneksi backend.",
    );
  }
  return res.json();
}
const code = (prefix, id) => prefix + "-" + String(id).padStart(3, "0");
const field = (key, label, type = "text", value = "", extra = {}) => ({
  key,
  label,
  type,
  value,
  ...extra,
});
const count = (key, label, value = 0, max = 1000000) =>
  field(key, label, "number", value, { min: 0, max });
function Form({ fields, submit, label = "Simpan", busy = false }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      {fields.map((f) => (
        <label key={f.key}>
          {f.label}
          {f.options ? (
            <select name={f.key} defaultValue={f.value}>
              {f.options.map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          ) : (
            <input
              name={f.key}
              type={f.type}
                autoComplete={f.autoComplete}
              defaultValue={f.value}
              required={!f.optional}
              min={f.min}
              max={f.max}
              maxLength={f.maxLength || 250}
            />
          )}
        </label>
      ))}
      <button className="primary" disabled={busy}>
        {label}
      </button>
    </form>
  );
}
function Table({ heads, rows, onRow, empty = "Belum ada data." }) {
  return rows.length ? (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {heads.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([id, ...cells]) => (
            <tr
              key={id}
              className={onRow ? "linkrow" : ""}
              tabIndex={onRow ? 0 : undefined}
              onClick={() => onRow?.(id)}
              onKeyDown={(e) => {
                if (onRow && ["Enter", " "].includes(e.key)) {
                  e.preventDefault();
                  onRow(id);
                }
              }}
            >
              {cells.map((c, i) => (
                <td key={i}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <div className="empty">{empty}</div>
  );
}
function Card({ title, children }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
function Badge({ s }) {
  return (
    <span
      className={
        "badge " +
        (/Gagal|revisi|Menipis|Sebagian|Antrean/.test(s) ? "warm" : "")
      }
    >
      {s}
    </span>
  );
}
function Login({ done }) {
  const [err, E] = useState(""),
    [busy, B] = useState(false);
  async function send(v) {
    B(true);
    E("");
    try {
      await api("login", v);
      await done();
    } catch (e) {
      E(e.message);
    } finally {
      B(false);
    }
  }
  return (
    <main className="login">
      <aside>
        <b>AidFlow</b>
        <div>
          <small>Bantuan masyarakat</small>
          <h1>Desa Sukamaju</h1>
        </div>
      </aside>
      <article>
        <div>
          <h1>Masuk ke ruang kerja</h1>
          <p>Gunakan ID akun dan kata sandi yang sudah diberikan.</p>
          {err && <p role="alert">{err}</p>}
          <Form
            fields={[
              field("login", "ID akun", "text", "", { autoComplete: "username" }),
              field("password", "Kata sandi", "password", "", { autoComplete: "current-password" }),
            ]}
            submit={send}
            label="Masuk"
            busy={busy}
          />
        </div>
      </article>
    </main>
  );
}
function App() {
  const [s, S] = useState(null),
    [loading, L] = useState(true),
    [page, P] = useState("Beranda"),
    [modal, M] = useState(null),
    [msg, G] = useState(""),
    [err, E] = useState(""),
    [busy, B] = useState(false),
    [filter, F] = useState(""),
    [search, J] = useState("");
  const submission = React.useRef({});
  const refresh = async () => S(await api("state"));
  useEffect(() => {
    refresh()
      .catch(() => {})
      .finally(() => L(false));
  }, []);
  useEffect(() => {
    const esc = (e) => {
      if (e.key === "Escape" && !busy) M(null);
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [busy]);
  if (loading) return <p>Memuat AidFlow…</p>;
  if (!s)
    return (
      <Login
        done={async () => {
          await refresh();
          P("Beranda");
          G("");
          E("");
        }}
      />
    );
  const staff = s.user.role === "Petugas",
    users = s.recipients,
    assessments = s.assessments,
    allocations = s.allocations,
    stock = s.stock,
    deliveries = s.deliveries;
  const person = (id) => users.find((p) => p.id === id)?.name || "—";
  const item = (id) => stock.find((x) => x.id === id);
  const lines = (a) => s.allocation_items.filter((x) => x.allocation === a.id);
  const desc = (ls, k) =>
    ls
      .map((l) => item(l.item).name + " " + l[k] + " " + item(l.item).unit)
      .join(" · ");
  const remaining = (a, itemId) => {
    const l = lines(a).find((x) => x.item === itemId);
    return l.quantity - l.delivered;
  };
  const nav = staff
    ? [
        "Beranda",
        "Data masyarakat",
        "Asesmen",
        "Sinkronisasi",
        "Revisi alokasi",
        "Penyerahan",
        "Riwayat",
      ]
    : [
        "Beranda",
        "Prioritas & alokasi",
        "Stok bantuan",
        "Distribusi",
        "Riwayat",
        "Laporan & arsip",
      ];
  const go = (p, f = "") => {
    refresh().catch((e) => E(e.message));
    P(p);
    F(f);
    J("");
    M(null);
    E("");
    G("");
  };
  const open = (title, content) => {
    E("");
    M({ title, content });
  };
  const run = async (action, data, success = "Perubahan tersimpan.") => {
    if (busy) return;
    B(true);
    E("");
    try {
      const signature = JSON.stringify([s.user.login, action, data]);
      if (submission.current.signature !== signature) {
        submission.current = { signature, key: crypto.randomUUID() };
      }
      await api("action/" + action, {
        ...data,
        _request: submission.current.key,
      });
      await refresh();
      M(null);
      submission.current = {};
      G(success);
    } catch (e) {
      E(e.message);
    } finally {
      B(false);
    }
  };
  const button = (name, fn, primary = false) => (
    <button
      type="button"
      disabled={busy}
      className={primary ? "primary" : ""}
      onClick={fn}
    >
      {name}
    </button>
  );
  const form = (title, fs, action, data = {}, label = "Simpan") =>
    open(
      title,
      <Form
        fields={fs}
        label={label}
        submit={(v) => run(action, { ...data, ...v })}
      />,
    );
  const confirm = (title, message, action, data) =>
    open(
      title,
      <>
        <p>{message}</p>
        {button(title, () => run(action, data), true)}
      </>,
    );
  const editable = (p) =>
    form(
      p ? "Ubah identitas" : "Tambah masyarakat",
      [
        field("name", "Nama lengkap", "text", p?.name),
        field("region", "Wilayah", "text", p?.region || "Sukamaju"),
        field("members", "Jumlah anggota", "number", p?.members || 1, {
          min: 1,
          max: 999,
        }),
        field("condition", "Kondisi terdampak", "text", p?.condition || "", {
          optional: true,
        }),
      ],
      "person-save",
      p ? { id: p.id } : {},
    );
  function profile(id) {
    const p = users.find((x) => x.id === id);
    open(
      p.name,
      <>
        <p>
          {code("M", id)} · {p.region} · {p.members} anggota keluarga
        </p>
        <p>{p.condition}</p>
        <h3>Hasil asesmen</h3>
        {assessments
          .filter((x) => x.person === id)
          .map((x) => (
            <p key={x.id}>
              {x.rice} kg beras · {x.water} dus air · {x.state}
            </p>
          ))}
        <div className="actions">
          {button("Ubah identitas", () => editable(p), true)}
          {button("Hapus data penerima", () =>
            confirm(
              "Hapus data penerima",
              "Hapus " +
                p.name +
                " dari daftar penerima? Data terkait akan diperiksa.",
              "person-delete",
              { id },
            ),
          )}
        </div>
      </>,
    );
  }
  function assessment(a, p) {
    open(
      a ? "Ubah draf asesmen" : "Isi asesmen · " + person(p),
      <Form
        fields={[
          count("risk", "Kerentanan (0–100)", a?.risk || 0, 100),
          count("impact", "Dampak (0–100)", a?.impact || 0, 100),
          count("need", "Kebutuhan (0–100)", a?.need || 0, 100),
          count("rice", "Kebutuhan beras (kg)", a?.rice || 0),
          count("water", "Kebutuhan air (dus)", a?.water || 0),
          field("save", "Simpan sebagai", "text", "Antrean", {
            options: [
              ["Antrean", "Siap disinkronkan"],
              ["Draf", "Draf"],
            ],
          }),
        ]}
        submit={(v) =>
          run("assess-save", {
            ...v,
            person: p,
            id: a?.id,
            draft: v.save === "Draf",
          })
        }
      />,
    );
  }
  const pending =
    users.filter((x) => !x.synced).length +
    assessments.filter((x) => x.state === "Antrean").length;
  const low = stock.filter((x) => x.physical - x.reserved <= x.minimum);
  const ready = allocations.filter((a) =>
    ["Siap dikirim", "Sebagian", "Dijadwalkan ulang"].includes(a.state),
  );
  const revision = allocations.filter((a) => a.state === "Perlu revisi");
  function allocation(id) {
    const a = allocations.find((x) => x.id === id);
    const ls = lines(a);
    open(
      "Tinjau alokasi · " + person(a.person),
      <>
        <p>
          {code("AL", id)} · Skor {a.score} · <Badge s={a.state} />
        </p>
        <h3>Usulan bantuan</h3>
        <p>{desc(ls, "quantity")}</p>
        {a.note && <p>Catatan Pengelola · {a.note}</p>}
        {a.reply && <p>Jawaban Petugas · {a.reply}</p>}
        {deliveries
          .filter((d) => d.allocation === id && d.followup)
          .map((d) => (
            <p key={d.id}>Tindak lanjut Pengelola · {d.followup}</p>
          ))}
        <div className="actions">
          {!staff && ["Usulan", "Direvisi"].includes(a.state) && (
            <>
              {button(
                "Setujui alokasi",
                () =>
                  run(
                    "approve",
                    { id },
                    "Alokasi disetujui. Stok sudah dicadangkan.",
                  ),
                true,
              )}
              {button("Minta revisi", () =>
                form(
                  "Minta revisi · " + person(a.person),
                  [field("note", "Catatan untuk petugas")],
                  "request",
                  { id },
                  "Kirim permintaan",
                ),
              )}
            </>
          )}
          {staff &&
            a.state === "Perlu revisi" &&
            button(
              "Kirim usulan revisi",
              () =>
                form(
                  "Revisi alokasi · " + person(a.person),
                  [
                    count(
                      "rice",
                      "Beras (kg)",
                      ls.find((l) => l.item === 1).quantity,
                    ),
                    count(
                      "water",
                      "Air (dus)",
                      ls.find((l) => l.item === 2).quantity,
                    ),
                    field("reply", "Alasan perubahan"),
                  ],
                  "revise",
                  { id },
                  "Kirim revisi",
                ),
              true,
            )}
          {staff &&
            ready.some((x) => x.id === id) &&
            button(
              "Catat penyerahan",
              () =>
                form(
                  "Catat penyerahan · " + person(a.person),
                  [
                    count(
                      "rice",
                      "Beras diserahkan (kg)",
                      remaining(a, 1),
                      remaining(a, 1),
                    ),
                    count(
                      "water",
                      "Air diserahkan (dus)",
                      remaining(a, 2),
                      remaining(a, 2),
                    ),
                    field(
                      "day",
                      "Tanggal penyerahan",
                      "date",
                      new Date().toLocaleDateString("sv-SE"),
                    ),
                    field("proof", "Referensi bukti serah terima", "text", "", {
                      optional: true,
                    }),
                    field(
                      "reason",
                      "Alasan gagal jika kedua jumlah nol",
                      "text",
                      "",
                      { optional: true },
                    ),
                  ],
                  "deliver",
                  { id },
                  "Simpan penyerahan",
                ),
              true,
            )}
          {!staff &&
            ["Sebagian", "Gagal", "Dijadwalkan ulang"].includes(a.state) &&
            button("Batalkan sisa", () =>
              confirm(
                "Batalkan sisa",
                "Lepaskan reservasi untuk bantuan yang belum diserahkan?",
                "cancel-rest",
                { id },
              ),
            )}
        </div>
      </>,
    );
  }
  const allocTable = (ls) => (
    <Table
      heads={["Alokasi", "Penerima", "Skor", "Status"]}
      rows={ls
        .slice()
        .sort((a, b) => b.score - a.score)
        .map((a) => [
          a.id,
          code("AL", a.id),
          person(a.person),
          a.score,
          <Badge s={a.state} />,
        ])}
      onRow={allocation}
    />
  );
  function transaction(id) {
    const d = deliveries.find((x) => x.id === id),
      a = allocations.find((x) => x.id === d.allocation);
    open(
      "Rincian penyerahan · " + person(a.person),
      <>
        <p>
          {code("DS", id)} · {d.day} · {d.state}
        </p>
        <p>
          {desc(
            s.delivery_items.filter((l) => l.delivery === id),
            "quantity",
          )}
        </p>
        {d.proof && <p>Bukti · {d.proof}</p>}
        {d.reason && <p>Penyebab · {d.reason}</p>}
        {d.followup && <p>Tindak lanjut · {d.followup}</p>}
        {!staff &&
          d.state === "Gagal" &&
          !d.followup &&
          a.state === "Gagal" &&
          button(
            "Tindak lanjut",
            () =>
              form(
                "Jadwalkan ulang",
                [field("followup", "Jadwal dan rencana untuk petugas")],
                "follow",
                { id },
              ),
            true,
          )}
      </>,
    );
  }
  const history = (ds) => (
    <Table
      heads={["Transaksi", "Penerima", "Tanggal", "Status"]}
      rows={ds
        .slice()
        .reverse()
        .map((d) => [
          d.id,
          code("DS", d.id),
          person(allocations.find((a) => a.id === d.allocation).person),
          d.day,
          <Badge s={d.state} />,
        ])}
      onRow={transaction}
    />
  );
  const metrics = staff
    ? [
        ["Penerima terdata", users.length, "Data masyarakat"],
        ["Menunggu sinkronisasi", pending, "Sinkronisasi"],
        ["Alokasi perlu revisi", revision.length, "Revisi alokasi"],
      ]
    : [
        [
          "Alokasi perlu ditinjau",
          allocations.filter((a) => ["Usulan", "Direvisi"].includes(a.state))
            .length,
          "Prioritas & alokasi",
        ],
        [
          "Distribusi gagal",
          allocations.filter((a) => a.state === "Gagal").length,
          "Distribusi",
          "Gagal",
        ],
        ["Stok menipis", low.length, "Stok bantuan", "Menipis"],
      ];
  function selector(options, all) {
    return (
      <select
        aria-label={all}
        value={filter}
        onChange={(e) => F(e.target.value)}
      >
        <option value="">{all}</option>
        {options.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    );
  }
  function reportView(data, period, region, archived = false) {
    const totals = stock
      .map(
        (x) =>
          x.name +
          " " +
          data
            .filter((r) => r.item === x.name)
            .reduce((sum, r) => sum + r.quantity, 0) +
          " " +
          x.unit,
      )
      .join(" · ");
    open(
      archived ? "Arsip laporan" : "Pratinjau laporan",
      <>
        <p>
          {period} · {region || "Semua wilayah"}
        </p>
        {!!data.length && <h3>{totals}</h3>}
        <Table
          heads={["Penerima", "Barang", "Diserahkan", "Status"]}
          rows={data.map((r, i) => [
            i,
            r.name,
            r.item,
            r.quantity + " " + r.unit,
            r.state,
          ])}
          empty="Belum ada distribusi pada periode ini."
        />
        {!archived &&
          !!data.length &&
          button(
            "Arsipkan laporan",
            () => run("archive", { period, region }),
            true,
          )}
      </>,
    );
  }
  const reportForm = () =>
    open(
      "Susun laporan baru",
      <Form
        label="Lihat pratinjau"
        fields={[
          field(
            "period",
            "Periode",
            "month",
            new Date().toISOString().slice(0, 7),
          ),
          field("region", "Wilayah", "text", "", {
            options: [
              ["", "Semua wilayah"],
              ...[...new Set(users.map((p) => p.region))].map((x) => [x, x]),
            ],
          }),
        ]}
        submit={async (v) => {
          try {
            reportView(
              await api("report?" + new URLSearchParams(v)),
              v.period,
              v.region,
            );
          } catch (e) {
            E(e.message);
          }
        }}
      />,
    );
  return (
    <div className="app">
      <aside>
        <b>AidFlow</b>
        <small>RUANG {s.user.role.toUpperCase()}</small>
        <nav>
          {nav.map((n) => (
            <button
              key={n}
              className={n === page ? "active" : ""}
              onClick={() => go(n)}
            >
              {n}
            </button>
          ))}
        </nav>
        <button
          className="logout"
          onClick={async () => {
            try {
              await api("logout", {});
              M(null);
              S(null);
            } catch (e) {
              E(e.message);
            }
          }}
        >
          Keluar
        </button>
      </aside>
      <main>
        <header>
          AidFlow <span>/</span> {s.user.role}
          <em>{s.user.login}</em>
        </header>
        <h1>
          {page === "Beranda" ? "Beranda " + s.user.role.toLowerCase() : page}
        </h1>
        {msg && (
          <p className="message" role="status">
            {msg}
          </p>
        )}
        {err && !modal && <p role="alert">{err}</p>}
        {page === "Beranda" && (
          <>
            <p className="sub">Kegiatan bantuan masyarakat di Desa Sukamaju</p>
            <div className="metrics">
              {metrics.map(([title, val, p, f]) => (
                <button key={p} onClick={() => go(p, f)}>
                  {title}
                  <strong>{val}</strong>
                </button>
              ))}
            </div>
            <Card title={staff ? "Penyerahan siap dicatat" : "Alokasi terbaru"}>
              {allocTable(staff ? ready : allocations)}
            </Card>
          </>
        )}
        {page === "Data masyarakat" && (
          <Card title="Daftar penerima">
            <div className="toolbar">
              <input
                placeholder="Cari nama penerima"
                aria-label="Cari nama penerima"
                value={search}
                onChange={(e) => J(e.target.value)}
              />
              {selector(
                [...new Set(users.map((p) => p.region))],
                "Semua wilayah",
              )}
              {button("+ Tambah masyarakat", () => editable(null), true)}
            </div>
            <Table
              heads={["ID", "Nama penerima", "Wilayah", "Anggota"]}
              rows={users
                .filter(
                  (p) =>
                    (!filter || p.region === filter) &&
                    p.name.toLowerCase().includes(search.toLowerCase()),
                )
                .map((p) => [
                  p.id,
                  code("M", p.id),
                  p.name,
                  p.region,
                  p.members,
                ])}
              onRow={profile}
            />
          </Card>
        )}
        {page === "Asesmen" && (
          <>
            <Card title="Pilih penerima">
              <Table
                heads={["Penerima", "Wilayah"]}
                rows={users.map((p) => [p.id, p.name, p.region])}
                onRow={(id) => assessment(null, id)}
              />
            </Card>
            <Card title="Asesmen tersimpan">
              <Table
                heads={["Penerima", "Kebutuhan", "Status"]}
                rows={assessments.map((a) => [
                  a.id,
                  person(a.person),
                  a.rice + " kg beras · " + a.water + " dus air",
                  a.state,
                ])}
                onRow={(id) => {
                  const a = assessments.find((x) => x.id === id);
                  open(
                    "Hasil asesmen · " + person(a.person),
                    <>
                      <p>
                        Kerentanan {a.risk} · Dampak {a.impact} · Kebutuhan{" "}
                        {a.need}
                      </p>
                      <p>
                        Beras {a.rice} kg · Air {a.water} dus
                      </p>
                      {a.state === "Draf" && (
                        <div className="actions">
                          {button(
                            "Ubah draf",
                            () => assessment(a, a.person),
                            true,
                          )}
                          {button("Hapus draf", () =>
                            confirm(
                              "Hapus draf",
                              "Hapus draf asesmen ini?",
                              "assess-delete",
                              { id },
                            ),
                          )}
                        </div>
                      )}
                    </>,
                  );
                }}
              />
            </Card>
          </>
        )}
        {page === "Sinkronisasi" && (
          <Card title="Antrean pengiriman">
            <Table
              heads={["Penerima", "Perubahan"]}
              rows={[
                ...users
                  .filter((p) => !p.synced)
                  .map((p) => ["p" + p.id, p.name, "Identitas keluarga"]),
                ...assessments
                  .filter((a) => a.state === "Antrean")
                  .map((a) => ["a" + a.id, person(a.person), "Hasil asesmen"]),
              ]}
              empty="Semua perubahan sudah tersinkron."
            />
            {!!pending &&
              button(
                "Sinkronkan sekarang",
                () => run("sync", {}, "Semua perubahan berhasil disinkronkan."),
                true,
              )}
          </Card>
        )}
        {page === "Revisi alokasi" && (
          <Card title="Permintaan dari Pengelola">{allocTable(revision)}</Card>
        )}
        {page === "Penyerahan" && (
          <Card title="Alokasi siap dikirim">{allocTable(ready)}</Card>
        )}
        {page === "Prioritas & alokasi" && (
          <Card title="Urutan prioritas">
            {selector(
              [...new Set(users.map((p) => p.region))],
              "Semua wilayah",
            )}
            <p>
              Bobot demo · Kerentanan 50%, dampak 30%, kebutuhan 20%. Data
              berasal dari asesmen tersinkron.
            </p>
            {button(
              "Hitung prioritas",
              () =>
                run(
                  "score",
                  { region: filter },
                  "Prioritas dihitung dari asesmen tersinkron.",
                ),
              true,
            )}
            {allocTable(
              allocations.filter(
                (a) =>
                  ["Usulan", "Direvisi", "Perlu revisi"].includes(a.state) &&
                  (!filter ||
                    users.find((p) => p.id === a.person)?.region === filter),
              ),
            )}
          </Card>
        )}
        {page === "Stok bantuan" && (
          <>
            <Card title="Persediaan gudang utama">
              <div className="toolbar">
                {selector(["Menipis"], "Semua kondisi")}
                {button(
                  "Catat stok masuk",
                  () =>
                    form(
                      "Catat stok masuk",
                      [
                        field("item", "Barang", "text", 1, {
                          options: stock.map((x) => [
                            x.id,
                            x.name + " (" + x.unit + ")",
                          ]),
                        }),
                        count("quantity", "Jumlah diterima", 1),
                        field("source", "Sumber / nomor surat jalan"),
                        field(
                          "day",
                          "Tanggal penerimaan",
                          "date",
                          new Date().toLocaleDateString("sv-SE"),
                        ),
                      ],
                      "receive",
                    ),
                  true,
                )}
              </div>
              <Table
                heads={[
                  "Barang",
                  "Fisik",
                  "Dicadangkan",
                  "Tersedia",
                  "Kondisi",
                ]}
                rows={(filter ? low : stock).map((x) => [
                  x.id,
                  x.name,
                  x.physical,
                  x.reserved,
                  x.physical - x.reserved + " " + x.unit,
                  <Badge s={low.includes(x) ? "Menipis" : "Aman"} />,
                ])}
                onRow={(id) => {
                  const x = item(id);
                  open(
                    x.name,
                    <p>
                      Fisik {x.physical} {x.unit} · Dicadangkan {x.reserved} ·
                      Tersedia {x.physical - x.reserved} · Batas menipis{" "}
                      {x.minimum} {x.unit}.
                    </p>,
                  );
                }}
              />
            </Card>
            <Card title="Penerimaan stok">
              <Table
                heads={["Tanggal", "Barang", "Jumlah", "Sumber"]}
                rows={s.stock_receipts.map((r) => [
                  r.id,
                  r.day,
                  item(r.item).name,
                  r.quantity,
                  r.source,
                ])}
              />
            </Card>
          </>
        )}
        {page === "Distribusi" && (
          <>
            <Card title="Status alokasi">
              {selector(
                [
                  "Siap dikirim",
                  "Sebagian",
                  "Selesai",
                  "Gagal",
                  "Dijadwalkan ulang",
                  "Sisa dibatalkan",
                ],
                "Semua status",
              )}
              {allocTable(
                allocations.filter(
                  (a) =>
                    !["Usulan", "Perlu revisi", "Direvisi"].includes(a.state) &&
                    (!filter || a.state === filter),
                ),
              )}
            </Card>
            <Card title="Pencatatan lapangan">
              {history(deliveries.filter((d) => !filter || d.state === filter))}
            </Card>
          </>
        )}
        {page === "Riwayat" && (
          <Card title="Riwayat penerimaan">
            <label>
              Periode
              <input
                type="month"
                value={filter}
                onChange={(e) => F(e.target.value)}
              />
            </label>
            {history(deliveries.filter((d) => d.day.startsWith(filter)))}
          </Card>
        )}
        {page === "Laporan & arsip" && (
          <Card title="Arsip laporan">
            {button("Susun laporan baru", reportForm, true)}
            <Table
              heads={["Periode", "Wilayah", "Diarsipkan"]}
              rows={s.report_archives.map((r) => [
                r.id,
                r.period,
                r.region || "Semua wilayah",
                r.day,
              ])}
              onRow={(id) => {
                const a = s.report_archives.find((r) => r.id === id);
                reportView(JSON.parse(a.snapshot), a.period, a.region, true);
              }}
            />
          </Card>
        )}
      </main>
      {modal && (
        <div className="backdrop">
          <section
            role="dialog"
            aria-modal="true"
            aria-label={modal.title}
            className="dialog"
          >
            <button
              className="close"
              aria-label="Tutup"
              onClick={() => M(null)}
            >
              ×
            </button>
            <h2>{modal.title}</h2>
            {err && <p role="alert">{err}</p>}
            <fieldset disabled={busy}>{modal.content}</fieldset>
          </section>
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
