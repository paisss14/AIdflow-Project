# AidFlow — panduan demo lokal & Supabase

Aplikasi UAS RPL ini memakai React/Vite, FastAPI, dan **Supabase (PostgreSQL)**. Petugas Lapangan mendata penerima, melakukan asesmen, mengirim revisi, serta mencatat penyerahan. Pengelola Bantuan meninjau prioritas, menyetujui alokasi, mengelola stok, memantau distribusi, dan mengarsipkan laporan.

## Pertama kali di Windows (Supabase)

1. Ekstrak seluruh ZIP ke folder yang mudah ditemukan, misalnya Documents. Buka folder **AIdflow-Project** di VS Code dengan **File → Open Folder**.
2. Siapkan project **Supabase** di https://supabase.com. Buka menu **Connect** (atau **Project Settings → Database**) dan salin **Connection String** (pilih **Session Pooler** atau **Transaction Pooler** dengan port `5432` atau `6543` agar kompatibel dengan IPv4 di Windows dan Vercel), lalu ganti `[YOUR-PASSWORD]` dengan password database Supabase kamu.
3. Klik dua kali **1-Setup-Windows.bat**. Setup membuat lingkungan Python di folder backend, memasang dependensi (`psycopg`), dan meminta `DATABASE_URL` Supabase (input disembunyikan di terminal).
4. Tunggu pesan **Database Supabase dan akun demo siap**. Konfigurasi lokal tersimpan di `backend/.env`.

## Setiap kali ingin demo

1. Pastikan koneksi internet aktif (karena database di Supabase cloud) dan jalankan **2-Jalankan-AidFlow.bat**.
2. Setelah muncul **Application startup complete**, buka **http://127.0.0.1:8000** di browser.
3. Pertahankan jendela terminal selama demo. Gunakan Ctrl+C untuk menghentikan server. Hasil input tetap tersimpan di Supabase.

| Peran | ID akun | Kata sandi demo |
| --- | --- | --- |
| Petugas Lapangan | PTG-001 | PetugasDemo123! |
| Pengelola Bantuan | PGL-001 | PengelolaDemo123! |

Untuk menentukan kata sandi masing-masing peran, isi `AIDFLOW_PETUGAS_PASSWORD` dan `AIDFLOW_PENGELOLA_PASSWORD` di `backend/.env` lalu jalankan kembali **1-Setup-Windows.bat**.

## Deploy ke Vercel

1. Push project ke repo GitHub (pastikan `backend/.env` tidak ikut ter-push karena sudah ada di `.gitignore`).
2. Import repo di Vercel, pilih preset **FastAPI**.
3. Masukkan **Environment Variables** berikut di Vercel:

| Key | Value |
| --- | --- |
| `AIDFLOW_CLOUD` | `1` |
| `DATABASE_URL` | Connection String Pooler Supabase (`postgresql://...`) |
| `AIDFLOW_PETUGAS_PASSWORD` | Kata sandi awal untuk PTG-001 (min 12 karakter) |
| `AIDFLOW_PENGELOLA_PASSWORD` | Kata sandi awal berbeda untuk PGL-001 (min 12 karakter) |
