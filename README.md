# TATA – TampahanTa

**TATA (TampahanTa)** adalah aplikasi web untuk melaporkan dan memantau kerusakan infrastruktur di Kecamatan Tampahan, Kabupaten Toba. Warga dapat mengirim laporan yang dilengkapi deskripsi, foto, dan titik lokasi. Admin, perangkat desa, dan camat kemudian meninjau serta menindaklanjuti laporan sesuai kewenangan masing-masing.

Dokumen ini menjelaskan tujuan aplikasi, peran pengguna, perjalanan data, struktur kode, serta cara menyiapkan aplikasi untuk pengembangan lokal.

## Tim Pengembang

| Nama | NIM | Peran |
|---|---|---|
| Pedro Simangunsong | 12S24011 | Full-Stack Developer, QA, Dokumentasi |
| Angga Brillyant Pratama Sianipar | 12S24032 | Project Manager (PM), UI/UX, Full-Stack Developer |
| Indah Elsadai Nainggolan | 12S24046 | Full-Stack Developer, QA, Dokumentasi |
| Ester Hasianna Nainggolan | 12S24050 | Full-Stack Developer, UI/UX, Dokumentasi |

## Masalah yang Dibantu Diselesaikan

Kerusakan jalan, jembatan, drainase, penerangan, dan fasilitas umum perlu disampaikan kepada pemerintah dengan informasi yang cukup untuk ditindaklanjuti. TATA menyediakan satu alur digital agar:

- warga dapat mengirim laporan beserta bukti foto dan koordinat;
- laporan memiliki nomor tiket dan status yang bisa dipantau;
- admin dapat memeriksa kelayakan foto sebelum laporan diteruskan;
- petugas menangani laporan berdasarkan wilayah tugas;
- laporan yang membutuhkan dukungan lebih lanjut dapat dieskalasikan ke camat; dan
- perubahan status serta alasan penolakan tercatat dalam riwayat.

## Stakeholder dan Tanggung Jawab

### Warga

- Mendaftar sebagai warga, memilih desa tempat tinggal, lalu masuk ke aplikasi.
- Membuat laporan dengan kategori, deskripsi, foto, dan lokasi kerusakan.
- Melihat daftar laporan milik sendiri, nomor tiket, status terkini, foto, koordinat, dan riwayat tindak lanjut.
- Menerima notifikasi ketika laporan berubah status.

### Admin

- Memeriksa foto dan informasi laporan yang baru dikirim.
- Menyetujui laporan agar diteruskan ke perangkat desa yang ditugaskan di desa terkait.
- Menolak laporan dengan menyertakan alasan.
- Membuat akun perangkat desa dan camat, serta menentukan desa tugas perangkat desa.
- Melihat dan mencari daftar pengguna.

### Perangkat Desa

- Melihat laporan yang desanya sama dengan desa tugas pada akun petugas.
- Memeriksa foto, deskripsi, dan titik lokasi untuk menentukan tindak lanjut.
- Menangani laporan di tingkat desa, meneruskannya ke camat, atau menolaknya dengan alasan.
- Menandai laporan yang ditangani desa sebagai selesai.
- Melihat riwayat penanganan di wilayah tugas.

### Camat

- Melihat laporan yang pernah diteruskan oleh perangkat desa.
- Menandai laporan untuk diproses di tingkat kecamatan, menyelesaikannya, atau menolaknya dengan alasan.
- Melihat riwayat penanganan kecamatan.

## Alur Penggunaan dan Perjalanan Data

```text
Warga mengirim laporan
        │
        ▼
Menunggu validasi foto oleh admin
        │
        ├── Admin menolak + alasan ───────────────► Ditolak
        │
        └── Admin menyetujui
                    │
                    ▼
             Menunggu pemeriksaan desa
                    │
                    ├── Desa menolak + alasan ────► Ditolak
                    ├── Desa menangani ───────────► Diproses ──► Selesai
                    └── Desa meneruskan ke camat
                                │
                                ▼
                        Menunggu tinjauan camat
                                │
                                ├── Camat menolak + alasan ► Ditolak
                                ├── Camat menyelesaikan ───► Selesai
                                └── Camat memproses ───────► Diproses ──► Selesai
```

### Rincian perjalanan laporan

1. **Warga mengisi formulir.** Halaman laporan memuat profil untuk mengetahui desa yang terdaftar dan mengambil daftar kategori dari API. Lokasi dapat dipilih dengan mengetuk peta atau memakai GPS.
2. **Frontend mengirim laporan.** Data dikirim sebagai `multipart/form-data` ke `POST /api/laporan`, dengan token login pada header `Authorization: Bearer <token>`.
3. **Backend memvalidasi data.** Backend memeriksa akun, kecocokan desa dengan profil, kategori, tujuan, koordinat, deskripsi, serta jumlah, ukuran, dan tipe foto.
4. **Backend membuat tiket dan menyimpan data.** Nomor tiket berbentuk `TATA-YYYYMMDD-NNNN`. Laporan dimulai dengan status `menunggu_validasi_foto`. Informasi laporan, foto, riwayat status awal, dan notifikasi admin disimpan dalam transaksi database.
5. **Admin memeriksa laporan.** Persetujuan mengubah status menjadi `menunggu_cek_desa`; sistem mencatat riwayat dan mengirim notifikasi ke warga serta perangkat desa aktif yang ditugaskan ke desa laporan. Penolakan mengubah status menjadi `ditolak` dan mencatat alasan.
6. **Perangkat desa memilih tindak lanjut.** Laporan dapat ditangani sendiri (`diproses`), diteruskan ke camat (`menunggu_tinjauan_camat`), atau ditolak (`ditolak`). Penolakan harus disertai alasan.
7. **Camat menangani eskalasi.** Camat dapat menolak dengan alasan, langsung menyelesaikan, atau mengubah status menjadi `diproses`. Laporan yang sudah diproses camat hanya dapat diubah menjadi selesai.
8. **Warga memantau laporan.** Warga membuka daftar atau detail laporan untuk melihat status, foto, lokasi, dan kronologi perubahan. Notifikasi dapat dibuka untuk menuju laporan terkait.

### Status laporan

| Nilai status di backend | Arti |
|---|---|
| `menunggu_validasi_foto` | Menunggu pemeriksaan admin. |
| `menunggu_cek_desa` | Foto telah disetujui; menunggu pemeriksaan perangkat desa. |
| `menunggu_tinjauan_camat` | Perangkat desa meneruskan laporan ke camat. |
| `diproses` | Laporan sedang ditangani oleh desa atau kecamatan. |
| `selesai` | Penanganan ditandai selesai. |
| `ditolak` | Laporan ditolak; alasan dicatat pada riwayat. |

Status `diproses` yang sama dapat berarti laporan sedang ditangani desa atau camat. Riwayat eskalasi digunakan untuk membedakan siapa yang berwenang menyelesaikannya.

## Gambaran Arsitektur

```text
Browser
  └── Frontend Next.js / React
        └── REST API (JSON dan multipart/form-data)
              └── Backend Go / Gin
                    ├── Middleware autentikasi JWT dan pemeriksaan peran
                    ├── Handler untuk autentikasi, laporan, admin, desa,
                    │   camat, dan notifikasi
                    ├── GORM
                    │     └── MySQL
                    └── Folder uploads untuk berkas foto
```

- **Frontend** mengelola halaman, formulir, navigasi, dan tampilan data. Permintaan API dilakukan dari halaman/komponen frontend.
- **Backend** menjadi tempat utama validasi dan aturan hak akses. Endpoint yang dilindungi memerlukan JWT dan, jika diperlukan, peran tertentu.
- **MySQL** menyimpan pengguna, desa, laporan, foto, OTP, riwayat status, dan notifikasi.
- **Penyimpanan foto** menggunakan folder lokal yang dilayani backend melalui `/uploads`.
- **Peta** menggunakan OpenStreetMap/Leaflet; detail lokasi juga menyediakan tautan ke Google Maps.
- **Login Google** tersedia jika OAuth client ID dikonfigurasi pada frontend dan backend.

Respons API mengikuti bentuk umum:

```json
{
  "status": "success",
  "message": "Pesan berbahasa Indonesia",
  "data": {}
}
```

## Struktur Repository

```text
.
├── README.md                         # Gambaran proyek dan petunjuk ini
├── docs/
│   ├── desain.md                     # Token desain, warna, tipografi, komponen
│   ├── spesifikasi.json              # Berkas spesifikasi (saat ini kosong)
│   └── referensi-html/
│       ├── index.html                # Referensi landing page
│       ├── auth.html                 # Referensi login, daftar, dan OTP
│       ├── warga.html                # Referensi halaman warga
│       ├── admin.html                # Referensi halaman admin
│       ├── desa.html                 # Referensi halaman perangkat desa
│       └── camat.html                # Referensi halaman camat
├── backend/
│   ├── cmd/api/main.go               # Entry point server
│   ├── config/
│   │   ├── config.go                 # Pembacaan konfigurasi lingkungan
│   │   └── database.go               # Koneksi dan migrasi database
│   ├── database/
│   │   ├── schema.sql                # Struktur tabel dan relasi
│   │   └── seed.sql                  # Data desa dan akun demo
│   ├── docs/ENDPOINT.md              # Dokumentasi endpoint REST
│   ├── internal/
│   │   ├── handlers/
│   │   │   ├── auth_handler.go       # Autentikasi, profil, desa, kategori
│   │   │   ├── laporan_handler.go    # Buat, daftar, dan detail laporan warga
│   │   │   ├── admin_handler.go      # Validasi foto dan pengelolaan pengguna
│   │   │   ├── desa_handler.go       # Verifikasi dan penanganan tingkat desa
│   │   │   ├── camat_handler.go      # Tindak lanjut laporan eskalasi
│   │   │   ├── notifikasi_handler.go # Ambil/baca notifikasi
│   │   │   └── auth_google_test.go   # Tes dasar login Google
│   │   ├── middleware/
│   │   │   ├── auth.go               # Validasi token dan status akun
│   │   │   └── role.go               # Pembatasan endpoint berdasarkan peran
│   │   ├── models/
│   │   │   ├── pengguna.go           # Akun, role, status akun
│   │   │   ├── desa.go               # Desa
│   │   │   ├── laporan.go            # Laporan, kategori, status, relasi
│   │   │   ├── foto_laporan.go       # Foto dan status validasi foto
│   │   │   ├── riwayat_status.go     # Kronologi status dan pengubah
│   │   │   ├── notifikasi.go          # Notifikasi dan pembuatannya
│   │   │   └── otp_verifikasi.go     # Data verifikasi OTP
│   │   ├── routes/routes.go          # Pemetaan endpoint ke handler
│   │   └── utils/
│   │       ├── jwt.go                # Pembuatan dan pembacaan JWT
│   │       ├── password.go           # Hash dan verifikasi password
│   │       ├── otp.go                # Pembuatan dan hash OTP
│   │       ├── email.go              # Pengiriman email OTP
│   │       ├── response.go           # Format respons dan pagination
│   │       └── tiket.go              # Pembentukan nomor tiket
│   ├── tests/
│   │   ├── setup_test.go             # Database dan helper tes
│   │   ├── admin_test.go             # Tes admin
│   │   ├── auth_test.go              # Tes autentikasi dan profil
│   │   ├── laporan_test.go           # Tes pembuatan dan akses laporan
│   │   ├── desa_test.go              # Tes batas wilayah dan eskalasi
│   │   ├── camat_test.go             # Tes tindak lanjut camat
│   │   ├── notifikasi_test.go        # Tes notifikasi
│   │   └── utils_test.go             # Tes utilitas
│   ├── uploads/                      # Foto laporan yang tersimpan
│   ├── .env.example                  # Contoh variabel konfigurasi
│   ├── go.mod                        # Modul dan dependensi Go
│   └── go.sum                        # Checksum dependensi Go
└── frontend/
    ├── public/
    │   ├── images/                   # Foto landing page dan contoh kerusakan
    │   └── *.svg                     # Aset ikon statis
    ├── src/
    │   ├── app/
    │   │   ├── layout.tsx            # Layout, font, metadata, provider OAuth
    │   │   ├── page.tsx              # Landing page
    │   │   ├── globals.css           # Token desain dan gaya global
    │   │   ├── login/page.tsx        # Login
    │   │   ├── register/page.tsx     # Form pendaftaran prototype
    │   │   ├── verifikasi-otp/page.tsx
    │   │   ├── verifikasi-berhasil/page.tsx
    │   │   ├── beranda/page.tsx      # Beranda warga
    │   │   ├── buat-laporan/
    │   │   │   ├── page.tsx          # Form pembuatan laporan
    │   │   │   └── MapPicker.tsx     # Peta pemilih titik laporan
    │   │   ├── laporan-saya/
    │   │   │   ├── page.tsx          # Daftar laporan warga
    │   │   │   └── [id]/page.tsx     # Detail laporan warga
    │   │   ├── profil/page.tsx       # Profil akun
    │   │   ├── admin/
    │   │   │   ├── page.tsx          # Antrean/validasi admin
    │   │   │   └── pengguna/page.tsx # Pengguna dan akun pemerintah
    │   │   ├── desa/
    │   │   │   ├── page.tsx          # Antrean perangkat desa
    │   │   │   └── riwayat/page.tsx  # Riwayat desa
    │   │   └── camat/
    │   │       ├── page.tsx          # Antrean eskalasi camat
    │   │       └── riwayat/page.tsx  # Riwayat camat
    │   ├── components/
    │   │   ├── auth/                 # AuthShell dan GoogleSignInButton
    │   │   ├── dashboard/            # DashboardShell, notifikasi, ringkasan,
    │   │   │                          # sapaan, empty state, dan riwayat
    │   │   ├── landing/              # Navbar, Hero, alur, statistik, FAQ,
    │   │   │                          # kategori/laporan, CTA, dan footer
    │   │   ├── map/LocationMap.tsx   # Peta pada halaman detail
    │   │   └── ui/                   # Button, Card, StatusBadge
    │   └── data/options.ts           # Pilihan statis yang digunakan UI
    ├── package.json                  # Perintah dan dependensi frontend
    ├── package-lock.json             # Versi dependensi terkunci
    ├── next.config.ts                # Konfigurasi Next.js
    ├── tsconfig.json                 # Konfigurasi TypeScript
    └── eslint.config.mjs             # Konfigurasi ESLint
```

### Route frontend utama

| Route | Kegunaan |
|---|---|
| `/` | Landing page informasi publik. |
| `/login` | Login email/password dan Google. |
| `/register`, `/verifikasi-otp`, `/verifikasi-berhasil` | Layar pendaftaran dan verifikasi. |
| `/beranda` | Beranda warga setelah login. |
| `/buat-laporan` | Form pembuatan laporan warga. |
| `/laporan-saya` | Daftar laporan milik warga. |
| `/laporan-saya/[id]` | Detail laporan dan riwayat. |
| `/profil` | Profil akun. |
| `/admin` | Antrean dan validasi laporan oleh admin. |
| `/admin/pengguna` | Pembuatan akun pemerintah dan daftar pengguna. |
| `/desa`, `/desa/riwayat` | Antrean dan riwayat perangkat desa. |
| `/camat`, `/camat/riwayat` | Antrean eskalasi dan riwayat camat. |

### Kelompok endpoint backend

Semua endpoint menggunakan prefix `/api`. Ringkasan lengkap ada di [`backend/docs/ENDPOINT.md`](backend/docs/ENDPOINT.md).

| Kelompok | Contoh endpoint | Kegunaan |
|---|---|---|
| Publik | `GET /health`, `GET /desa`, `GET /jenis-kerusakan` | Health check dan pilihan formulir. |
| Autentikasi | `POST /auth/registrasi`, `POST /auth/login`, `POST /auth/google`, `GET /auth/me` | Akun dan sesi pengguna. |
| Warga | `POST /laporan`, `GET /laporan`, `GET /laporan/:id` | Membuat dan memantau laporan sendiri. |
| Admin | `/admin/laporan`, `/admin/pengguna` | Validasi laporan dan pengelolaan pengguna. |
| Perangkat desa | `/petugas-desa/laporan` | Pemeriksaan laporan sesuai desa tugas. |
| Camat | `/camat/laporan` | Tindak lanjut laporan eskalasi. |
| Notifikasi | `/notifikasi` | Membaca notifikasi milik pengguna. |

## Teknologi

| Bagian | Teknologi |
|---|---|
| Frontend | Next.js `^16.4.6`, React, TypeScript, Tailwind CSS |
| Peta interaktif | Leaflet dan React Leaflet |
| Backend | Go `1.27.1`, Gin |
| ORM dan database | GORM, MySQL |
| Autentikasi | JWT; bcrypt untuk password; Google ID token opsional |
| Email verifikasi | SMTP untuk OTP |

## Menjalankan Secara Lokal

### Prasyarat

- Go `1.27.1` sesuai `backend/go.mod`.
- Next.js `^16.4.6` sesuai deklarasi dependensi di `frontend/package.json`.
- Node.js dan npm.
- Server MySQL.
- Konfigurasi SMTP jika ingin mengirim OTP sungguhan. Untuk pengembangan, OTP dapat memakai mode dev.
- Client ID OAuth Google jika ingin menguji login Google.

### 1. Siapkan database dan backend

1. Buat database MySQL lokal, misalnya `tata_db`.
2. Jalankan `backend/database/schema.sql` pada database tersebut. `backend/database/seed.sql` bersifat opsional untuk data desa dan akun demo.
3. Salin `backend/.env.example` menjadi `backend/.env`, lalu sesuaikan nilai database, JWT, port, unggahan, dan konfigurasi lain.
4. Untuk mode pengembangan OTP tanpa SMTP, atur `OTP_DEV_MODE=true`. Kode OTP akan dicatat oleh backend; jangan gunakan mode ini untuk produksi.
5. Jalankan server:

```powershell
Set-Location backend
go run ./cmd/api
```

Secara default API berjalan di `http://localhost:8080`. Port dapat diubah melalui `APP_PORT`.

### 2. Siapkan frontend

Buat `frontend/.env.local` dengan konfigurasi lokal, minimal:

```env
NEXT_PUBLIC_API_URL=http://localhost:8080/api
```

Untuk Google login, atur `NEXT_PUBLIC_GOOGLE_CLIENT_ID` di frontend dan `GOOGLE_CLIENT_ID` di backend menggunakan OAuth web client yang sama. Lalu jalankan:

```powershell
Set-Location frontend
npm install
npm run dev
```

Buka `http://localhost:3000`.

> Jangan menggunakan kredensial atau database lokal untuk lingkungan produksi. Jangan mengarahkan database tes ke database yang berisi data penting.

### Pengujian backend

Tes backend memakai database khusus tes. Konfigurasikan `TEST_DB_NAME` dengan nama database yang berakhiran `_test` sebelum menjalankan tes. Setup tes memeriksa nama tersebut dan membersihkan data tabel tes, jadi database ini harus terpisah dari database pengembangan/produksi.

```powershell
Set-Location backend
go test ./...
```

## Catatan Status Implementasi

Bagian berikut penting agar pembaca dapat membedakan fitur yang sudah terhubung dari layar prototype:

- Login email/password dan login Google terhubung ke backend. Backend juga memiliki endpoint registrasi dan OTP.
- Form pada halaman registrasi, OTP, dan verifikasi berhasil di frontend saat ini masih prototype dan belum menjalankan alur endpoint registrasi/OTP secara penuh.
- Halaman profil dapat memperbarui nama, nomor HP, dan desa warga. Form ganti password dan pilihan notifikasi email/WhatsApp masih berupa tampilan.
- Backend memiliki endpoint untuk mengubah status akun warga, tetapi halaman pengelolaan pengguna frontend saat ini berfokus pada pembuatan akun pemerintah dan daftar pengguna.
- Form laporan meminta patokan lokasi, tetapi field tersebut belum dikirim/disimpan oleh implementasi saat ini. Deskripsi laporan tetap dapat digunakan untuk menjelaskan patokan.
- `tujuan_laporan` disimpan, tetapi belum menentukan jalur otomatis. Setelah validasi admin, laporan tetap masuk ke pemeriksaan desa; perangkat desa yang memutuskan apakah laporan diteruskan ke camat.
- Teks batas foto pada form frontend menyebut 10 MB. Batas sebenarnya ditentukan oleh `MAX_UPLOAD_MB` di konfigurasi backend.
- Statistik dan contoh laporan pada landing page adalah konten statis, bukan agregasi langsung dari database.
- File `.next`, `node_modules`, dan file cache adalah hasil build/dependensi; bukan bagian dari sumber fitur aplikasi.

## Dokumentasi Tambahan

- [`backend/docs/ENDPOINT.md`](backend/docs/ENDPOINT.md) — detail request dan response endpoint.
- [`docs/desain.md`](docs/desain.md) — palet warna, tipografi, komponen, dan pedoman tampilan.
- [`docs/referensi-html/`](docs/referensi-html/) — referensi tampilan untuk landing page dan halaman peran; implementasi web berada di `frontend/src`.
