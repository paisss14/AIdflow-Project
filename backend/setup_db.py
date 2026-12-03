"""Konfigurasi database Supabase (PostgreSQL) dan pembuatan tabel pada pemasangan pertama."""

from getpass import getpass
from pathlib import Path
from dotenv import dotenv_values, set_key
import psycopg

env_file = Path(__file__).with_name(".env")
settings = dotenv_values(env_file, interpolate=False) if env_file.exists() else {}
if settings.get("DATABASE_URL") or settings.get("SUPABASE_DB_URL"):
    print("Menggunakan konfigurasi backend/.env")
else:
    print("Masukkan Connection String PostgreSQL dari Supabase Dashboard (Connect -> Session/Transaction Pooler).")
    db_url = getpass("DATABASE_URL Supabase: ").strip()
    if not db_url.startswith(("postgres://", "postgresql://")):
        raise SystemExit("URL harus diawali postgres:// atau postgresql://")
    settings = {"DATABASE_URL": db_url}

raw_url = settings.get("DATABASE_URL") or settings.get("SUPABASE_DB_URL")
test_url = raw_url.replace("postgresql+psycopg://", "postgresql://", 1)
if test_url.startswith("postgres://"):
    test_url = "postgresql://" + test_url[len("postgres://"):]
if "sslmode=" not in test_url:
    test_url += ("&" if "?" in test_url else "?") + "sslmode=require"

try:
    with psycopg.connect(test_url, connect_timeout=15) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 1")
except Exception as exc:
    raise SystemExit(f"Koneksi Supabase gagal. Periksa DATABASE_URL dan password database. {exc}")

if not env_file.exists():
    for k, v in settings.items():
        set_key(str(env_file), k, v, quote_mode="always")

from main import seed

seed(update_passwords=True)
print("Database Supabase dan akun demo siap.")
