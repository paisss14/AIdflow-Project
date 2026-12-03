"""Konfigurasi database lokal dan pembuatan tabel pada pemasangan pertama."""

from getpass import getpass
from pathlib import Path
import re

from dotenv import dotenv_values, set_key
import pymysql

env_file = Path(__file__).with_name(".env")
settings = dotenv_values(env_file, interpolate=False) if env_file.exists() else {}
if settings:
    print("Menggunakan konfigurasi backend/.env")
else:
    print("Masukkan akun MySQL lokal yang dapat membuat database dan tabel.")
    settings = {
        "MYSQL_HOST": input("Host [127.0.0.1]: ").strip() or "127.0.0.1",
        "MYSQL_PORT": input("Port [3306]: ").strip() or "3306",
        "MYSQL_USER": input("User [root]: ").strip() or "root",
        "MYSQL_PASSWORD": getpass("Password MySQL: "),
        "MYSQL_DATABASE": input("Nama database [aidflow_uas]: ").strip()
        or "aidflow_uas",
    }
name = settings["MYSQL_DATABASE"]
if not re.fullmatch(r"[A-Za-z0-9_]{1,64}", name):
    raise SystemExit("Nama database hanya boleh berisi huruf, angka, dan garis bawah.")
try:
    with pymysql.connect(
        host=settings["MYSQL_HOST"],
        port=int(settings["MYSQL_PORT"]),
        user=settings["MYSQL_USER"],
        password=settings["MYSQL_PASSWORD"],
    ) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                f"CREATE DATABASE IF NOT EXISTS `{name}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
except (ValueError, pymysql.MySQLError) as exc:
    raise SystemExit(
        f"Koneksi MySQL gagal. Periksa service MySQL, port, user, dan password. {exc}"
    )
if not env_file.exists():
    for k, v in settings.items():
        set_key(str(env_file), k, v, quote_mode="always")
from main import seed

seed(update_passwords=True)
print("Database dan akun demo siap.")
