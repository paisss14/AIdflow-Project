# AidFlow — panduan demo lokal

Aplikasi UAS RPL ini memakai React/Vite, FastAPI, dan MySQL. Petugas Lapangan mendata penerima, melakukan asesmen, mengirim revisi, serta mencatat penyerahan. Pengelola Bantuan meninjau prioritas, menyetujui alokasi, mengelola stok, memantau distribusi, dan mengarsipkan laporan.

## Pertama kali di Windows

1. Ekstrak seluruh ZIP ke folder yang mudah ditemukan, misalnya Documents. Buka folder **AidFlow** di VS Code dengan **File → Open Folder**.
2. Pastikan **MySQL Server** aktif. Jika memakai MySQL Installer, cek status layanan MySQL di aplikasi **Services** Windows. Jika memakai Workbench, coba masuk dengan koneksi lokal yang biasa digunakan.
3. Klik dua kali **1-Setup-Windows.bat**. Setup membuat lingkungan Python di folder backend, memasang dependensi, dan meminta koneksi MySQL. Internet diperlukan untuk pemasangan pertama.
4. Tekan Enter untuk menerima host 127.0.0.1 dan port 3306 bila sesuai. Isi user dan password MySQL lokal. Saat mengetik password, terminal memang tidak menampilkan karakter. Gunakan nama database baru **aidflow_uas** agar data tugas terpisah dari proyek lain.
5. Tunggu pesan **Database dan akun demo siap**. Konfigurasi lokal tersimpan di backend/.env. Jika kredensial MySQL berubah, edit file itu lalu jalankan setup lagi. Simpan file tersebut di laptop sendiri.

## Setiap kali ingin demo

1. Nyalakan MySQL dan jalankan **2-Jalankan-AidFlow.bat**.
2. Setelah muncul **Application startup complete**, buka **http://127.0.0.1:8000** di browser.
3. Pertahankan jendela terminal selama demo. Gunakan Ctrl+C untuk menghentikan server. Hasil input tetap tersimpan dalam MySQL.

| Peran | ID akun | Kata sandi demo |
| --- | --- | --- |
| Petugas Lapangan | PTG-001 | PetugasDemo123! |
| Pengelola Bantuan | PGL-001 | PengelolaDemo123! |

Tabel berlaku untuk database lokal baru. Jika sebelumnya sudah menjalankan AidFlow, masukkan kata sandi akun yang tersimpan pada database lokal lu. Untuk menentukan kata sandi masing-masing peran, isi `AIDFLOW_PETUGAS_PASSWORD` dan `AIDFLOW_PENGELOLA_PASSWORD` di `backend/.env` lalu jalankan kembali **1-Setup-Windows.bat**. Update itu juga mengakhiri sesi akun yang kata sandinya diganti.

## Uji CRUD yang diminta UAS

Masuk sebagai **PTG-001 → Data masyarakat → Tambah masyarakat**. Isi nama contoh, wilayah, dan jumlah anggota. Simpan, pindah menu, lalu buka kembali daftar. Klik baris penerima → **Ubah identitas**, ubah nama, lalu simpan. Refresh dan periksa hasilnya. Untuk Delete, buka detail penerima contoh → **Hapus data penerima** → konfirmasi. Jika penerima sudah memiliki asesmen, aplikasi mempertahankan keterkaitan data. **Asesmen → pilih baris draf → Hapus draf** juga tersedia.

## Demo kedua peran

1. **Petugas → Asesmen.** Pilih penerima dan isi tiga skor serta jumlah beras dan air. Simpan sebagai **Siap disinkronkan** lalu buka **Sinkronisasi → Sinkronkan sekarang**. Draf bisa diedit atau dihapus sebelum dikirim.
2. **Pengelola → Prioritas & alokasi → Hitung prioritas.** Data awal sudah berisi asesmen tersinkron untuk Siti Aminah dan Budi Santoso. Klik usulan, lalu pilih **Minta revisi** dan ketik catatan.
3. **Petugas → Revisi alokasi.** Baca catatan, ubah kuantitas, ketik alasan, dan kirim kembali. **Pengelola** meninjau hasilnya dan menyetujui alokasi. Persetujuan mencadangkan barang. Stok tersedia dihitung dari stok fisik dikurangi reservasi. Tambah persediaan melalui **Stok bantuan → Catat stok masuk**.
4. **Petugas → Penyerahan.** Pilih alokasi lalu isi jumlah aktual, tanggal, dan referensi bukti. Untuk uji sebagian, misalnya dari 10 kg beras dan 2 dus air, serahkan 5 kg dan 1 dus. Cek hasilnya di **Riwayat**. Sisa tetap dicadangkan sampai diserahkan atau dibatalkan.
5. Untuk mencatat kegagalan, isi kedua jumlah dengan nol dan tulis penyebab. **Pengelola → Distribusi → Pencatatan lapangan → transaksi gagal → Tindak lanjut**. Catat rencana kunjungan berikutnya. Petugas dapat melihat rencana itu dan mencatat pengiriman ulang.
6. **Pengelola → Laporan & arsip → Susun laporan baru.** Pilih periode dan wilayah. Gunakan **Oktober 2026** untuk dua transaksi awal, atau bulan penyerahan yang baru dicatat. Periode kosong menampilkan pesan. Arsip menyimpan salinan data pada saat diarsipkan.

Untuk memakai dua peran bersamaan, gunakan jendela browser biasa untuk satu akun dan jendela privat untuk akun lainnya. Buka kembali menu atau refresh untuk memuat perubahan yang baru dibuat di jendela lain.

## Edit di VS Code

Untuk pengembangan, jalankan backend dan frontend di dua terminal CMD dari folder AidFlow. Tutup dulu server demo jika port 8000 masih dipakai.

**Terminal backend**

```bat
cd backend
.venv\Scripts\python.exe -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

**Terminal frontend**

```bat
cd frontend
npm ci
npm run dev
```

Buka **http://localhost:5173**. Vite meneruskan permintaan API ke backend. Setelah mengubah tampilan, jalankan **npm run build** dari folder frontend untuk memperbarui versi demo di port 8000.

| Lokasi | Isi |
| --- | --- |
| frontend/src/main.jsx | Komponen dan alur layar kedua peran |
| frontend/src/style.css | Tata letak dan warna AidFlow |
| backend/main.py | API, pemeriksaan peran, transaksi, model tabel, dan data awal |
| backend/setup_db.py | Pembuatan database dan konfigurasi awal |

## Keputusan implementasi

- Bobot prioritas demo memakai **50% kerentanan, 30% dampak, 20% kebutuhan**. Setiap komponen berskala 0 sampai 100. Sesuaikan dengan SKPL final jika bobotnya berbeda.
- Ambang stok menipis awal adalah **20 kg beras** dan **5 dus air**. Saldo pembukaan sudah mencerminkan dua penyerahan historis.
- Bukti penyerahan diisi sebagai referensi dokumen. Sinkronisasi memproses antrean perubahan pada server lokal. Laptop dapat menjalankan demo tanpa internet setelah setup selesai dan MySQL aktif.
## Deploy ke Vercel

1. Salin file proyek ke folder yang berisi kode AidFlow di repo GitHub. Pastikan `pyproject.toml`, `vercel.json`, `backend`, dan `frontend` berada pada tingkat yang sama. Tambahkan juga file konfigurasi yang namanya dimulai dengan titik. Simpan `backend/.env` di komputer lokal.
2. Commit dan push ke branch produksi. Buka Vercel → Import Project → pilih repo.
3. **Root Directory** menunjuk ke folder yang memuat `pyproject.toml`. Pilih **FastAPI** untuk preset bila muncul. `vercel.json` juga menetapkan preset FastAPI. Biarkan override **Build Command**, **Output Directory**, dan **Install Command** di posisi bawaan. Proyek mendefinisikan build React di `pyproject.toml`. FastAPI menyajikan halaman dan API dari satu domain.
4. Buat database MySQL cloud baru di penyedia yang mendukung koneksi MySQL langsung lewat TLS. Akun database perlu izin membuat tabel dan mengakses data di database itu. Vercel akan membuat tabel dan dua akun AidFlow saat inisialisasi. Bila penyedia menggunakan CA khusus, tambahkan `MYSQL_SSL_CA_PEM` dengan isi sertifikat CA yang diberikan penyedia.
5. Masukkan variabel ini di **Environment Variables**. Pilih **Production** untuk database yang dipakai pengguna. Gunakan database lain jika ingin mengaktifkan Preview.

| Key | Value |
| --- | --- |
| AIDFLOW_CLOUD | 1 |
| MYSQL_HOST | Host yang diberikan penyedia MySQL cloud |
| MYSQL_PORT | Port dari penyedia, biasanya 3306 |
| MYSQL_DATABASE | Nama database cloud yang sudah dibuat |
| MYSQL_USER | Username database cloud |
| MYSQL_PASSWORD | Password database cloud |
| AIDFLOW_PETUGAS_PASSWORD | Kata sandi awal yang lu tentukan untuk PTG-001 |
| AIDFLOW_PENGELOLA_PASSWORD | Kata sandi awal yang berbeda untuk PGL-001 |

Gunakan dua kata sandi yang berbeda dan minimal 12 karakter, tanpa spasi pembuka atau penutup. Kata sandi akun ditetapkan saat database cloud pertama kali diinisialisasi. Setelah deploy, buka URL produksi dan coba login kedua peran. Database cloud baru memakai data contoh dari proyek.
