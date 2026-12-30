# Backend TATA

Backend ini menyediakan REST API untuk TATA (TampahanTa), aplikasi pelaporan kerusakan infrastruktur Kecamatan Tampahan. Layanan dibuat dengan Go, Gin, GORM, dan MySQL. Backend menangani validasi data, autentikasi, pembatasan akses berdasarkan peran, perubahan status laporan, penyimpanan metadata foto, riwayat, dan notifikasi.

Untuk gambaran keseluruhan proyek dan panduan frontend, lihat [README utama](../README.md) dan [README frontend](../frontend/README.md).

## Tanggung Jawab Backend

- Menyediakan API untuk autentikasi, profil, desa, kategori kerusakan, laporan, dan notifikasi.
- Memastikan warga hanya membuat dan melihat laporan miliknya, dan hanya mengirim laporan ke desa pada profilnya.
- Memastikan perangkat desa hanya mengakses laporan untuk desa tugasnya.
- Memastikan camat hanya menindaklanjuti laporan yang pernah diteruskan oleh perangkat desa.
- Memvalidasi masukan, foto, perpindahan status, alasan penolakan, dan status akun.
- Menyimpan perubahan status beserta pengguna yang mengubah, waktu, dan alasan jika tersedia.
- Mengirim notifikasi dalam aplikasi kepada pihak yang perlu mengetahui laporan atau perubahan status.

## Teknologi dan Arsitektur

```text
HTTP request
    │
    ▼
Gin router (internal/routes)
    │
    ├── Middleware JWT dan role (internal/middleware)
    │
    ▼
Handler (internal/handlers)
    │
    ├── Model dan aturan domain (internal/models)
    ├── Utilitas (internal/utils)
    └── GORM
          │
          ├── MySQL
          └── Folder lokal untuk foto laporan
```

- **Gin** menerima request HTTP dan mengarahkan endpoint ke handler.
- **Middleware** memverifikasi token serta peran sebelum handler dijalankan.
- **GORM** menjadi lapisan akses database MySQL.
- **Folder unggahan** menyimpan foto. Backend menyajikan file melalui route statis `/uploads`.
- **JWT** digunakan oleh frontend untuk mengirim identitas sesi pada request yang memerlukan autentikasi.

Respons API menggunakan bentuk umum:

```json
{
  "status": "success",
  "message": "Pesan berbahasa Indonesia",
  "data": {}
}
```

Respons error menggunakan `"status": "error"` dan `"data": null`. Endpoint daftar menggunakan pagination `page` dan `limit` (default 1 dan 10; maksimum limit 50).

## Struktur Folder dan Berkas

```text
backend/
├── cmd/api/main.go                   # Startup server dan akun awal
├── config/
│   ├── config.go                     # Pembacaan/validasi variabel lingkungan
│   └── database.go                   # Koneksi MySQL dan migrasi tambahan
├── database/
│   ├── schema.sql                    # Tabel dan relasi database
│   └── seed.sql                      # Data desa dan akun demo lokal
├── docs/
│   └── ENDPOINT.md                   # Detail endpoint, request, dan response
├── internal/
│   ├── handlers/
│   │   ├── auth_handler.go           # Registrasi, OTP, login, profil, data publik
│   │   ├── admin_handler.go          # Validasi foto dan administrasi pengguna
│   │   ├── laporan_handler.go        # Pembuatan dan pembacaan laporan warga
│   │   ├── desa_handler.go           # Verifikasi dan penanganan tingkat desa
│   │   ├── camat_handler.go          # Tindak lanjut laporan eskalasi
│   │   ├── notifikasi_handler.go     # Membaca dan menandai notifikasi
│   │   └── auth_google_test.go       # Tes dasar login Google
│   ├── middleware/
│   │   ├── auth.go                   # Validasi JWT dan status akun
│   │   └── role.go                   # Pembatasan endpoint berdasarkan peran
│   ├── models/
│   │   ├── pengguna.go               # Akun, peran, dan status akun
│   │   ├── desa.go                   # Data desa
│   │   ├── laporan.go                # Data laporan, kategori, status, relasi
│   │   ├── foto_laporan.go            # Foto dan hasil validasi foto
│   │   ├── riwayat_status.go          # Riwayat status, alasan, dan pengubah
│   │   ├── notifikasi.go              # Notifikasi dan aturan pembuatannya
│   │   └── otp_verifikasi.go          # OTP yang tersimpan untuk verifikasi
│   ├── routes/routes.go              # Pendaftaran route dan middleware
│   └── utils/
│       ├── jwt.go                    # Pembuatan dan parsing JWT
│       ├── password.go               # Hash dan verifikasi password bcrypt
│       ├── otp.go                    # OTP acak, hash, dan pencocokan
│       ├── email.go                  # Pengiriman OTP melalui SMTP/mode dev
│       ├── response.go               # Respons JSON dan pagination
│       └── tiket.go                  # Pembentukan nomor tiket laporan
├── tests/
│   ├── setup_test.go                 # Setup database tes dan helper request
│   ├── admin_test.go                 # Tes validasi foto dan akun petugas
│   ├── auth_test.go                  # Tes login, profil, dan akun
│   ├── laporan_test.go               # Tes pembuatan dan akses laporan
│   ├── desa_test.go                  # Tes pembatasan wilayah dan eskalasi
│   ├── camat_test.go                 # Tes perubahan status camat
│   ├── notifikasi_test.go            # Tes notifikasi
│   └── utils_test.go                 # Tes password, OTP, JWT, dan tiket
├── uploads/                          # Foto laporan yang tersimpan
├── .env.example                      # Contoh konfigurasi lokal
├── go.mod                            # Modul dan dependensi Go
└── go.sum                            # Checksum dependensi
```

### Komponen utama

- `cmd/api/main.go` memuat konfigurasi, membuka koneksi, menjalankan migrasi tambahan, membuat akun admin/camat awal jika belum ada, melakukan seeding notifikasi untuk laporan aktif, lalu menjalankan HTTP server.
- `internal/routes/routes.go` mendefinisikan endpoint `/api`, CORS, middleware umum, dan akses route file `/uploads`.
- `internal/handlers` memproses request, melakukan validasi tingkat endpoint, dan memanggil model/utilitas.
- `internal/models` mendefinisikan struktur data GORM, relasi, konstanta status/peran, dan beberapa operasi domain seperti perubahan status dan pembuatan notifikasi.
- `internal/middleware` memeriksa token, status akun, dan peran pengguna.
- `config/database.go` menyiapkan koneksi dan migrasi terbatas. Skema awal tabel tetap perlu disiapkan dari `database/schema.sql`.

## Peran dan Akses API

| Peran | Akses utama |
|---|---|
| Publik | Health check, daftar desa/kategori, registrasi, verifikasi OTP, dan login. |
| Warga | Membuat laporan serta melihat daftar/detail laporan miliknya sendiri. |
| Admin | Melihat laporan, memvalidasi foto, mengelola daftar pengguna, dan membuat akun petugas pemerintah. |
| Perangkat desa | Melihat dan menindaklanjuti laporan yang desa tugasnya sesuai. |
| Camat | Melihat dan mengubah status laporan yang pernah dieskalasikan ke camat. |

Route autentikasi dan pembatasan peran terdaftar pada `internal/routes/routes.go`. Pemeriksaan akses dilakukan di backend; validasi UI frontend bukan pengganti kontrol akses ini.

## Alur Laporan yang Ditangani Backend

1. `POST /api/laporan` menerima `multipart/form-data` dari warga terautentikasi.
2. Backend memeriksa bahwa `id_desa` laporan sama dengan desa pada profil warga, koordinat berada pada rentang yang valid, kategori/tujuan dikenal, deskripsi tersedia, dan foto memenuhi batas.
3. Foto diperiksa ekstensi serta tipe kontennya, lalu disimpan dengan nama acak di folder `UPLOAD_DIR`.
4. Dalam transaksi, backend menyimpan laporan berstatus `menunggu_validasi_foto`, data foto, riwayat awal, serta notifikasi untuk admin aktif.
5. Admin menyetujui foto → status `menunggu_cek_desa`; sistem mencatat hasil validasi dan mengirim notifikasi kepada warga serta perangkat desa aktif yang ditugaskan di desa tersebut.
6. Perangkat desa menolak dengan alasan, mengubah laporan menjadi `diproses`, atau meneruskannya menjadi `menunggu_tinjauan_camat`.
7. Camat dapat menolak dengan alasan, menyelesaikan langsung, atau memproses laporan. Jika sudah `diproses` oleh camat, status selanjutnya hanya dapat menjadi `selesai`.
8. Perubahan status dicatat di `riwayat_status`; warga menerima notifikasi perubahan status.

Status laporan yang digunakan:

```text
menunggu_validasi_foto
menunggu_cek_desa
menunggu_tinjauan_camat
diproses
selesai
ditolak
```

`diproses` dapat berarti ditangani desa maupun camat. Riwayat eskalasi digunakan backend untuk memastikan pihak yang berwenang menyelesaikan laporan. Nilai `tujuan_laporan` disimpan, tetapi saat ini persetujuan admin tetap meneruskan laporan ke pemeriksaan desa; perangkat desa yang memilih eskalasi ke camat.

Foto dibatasi satu sampai lima file dengan format JPG, JPEG, atau PNG. Ukuran maksimum setiap file ditentukan oleh `MAX_UPLOAD_MB`. Untuk jenis kerusakan `lainnya`, backend mewajibkan deskripsi minimal 20 karakter.

## Daftar Kelompok Endpoint

Semua route memakai prefix `/api`. Daftar lengkap beserta bentuk request dan respons tersedia di [`docs/ENDPOINT.md`](docs/ENDPOINT.md).

| Kelompok | Endpoint penting | Keterangan |
|---|---|---|
| Health dan pilihan publik | `GET /health`, `GET /desa`, `GET /jenis-kerusakan` | Pemeriksaan server dan data pilihan UI. |
| Autentikasi | `POST /auth/registrasi`, `/auth/verifikasi-otp`, `/auth/login`, `/auth/google` | Pembuatan akun dan sesi pengguna. |
| Profil/notifikasi | `GET/PATCH /auth/me`, `GET /notifikasi`, `PATCH /notifikasi/...` | Data akun dan notifikasi pengguna aktif. |
| Warga | `POST/GET /laporan`, `GET /laporan/:id` | Membuat serta melihat laporan milik sendiri. |
| Admin | `/admin/laporan`, `/admin/pengguna` | Validasi laporan dan pengelolaan pengguna. |
| Perangkat desa | `/petugas-desa/laporan` | Pemeriksaan laporan di desa tugas. |
| Camat | `/camat/laporan` | Tindak lanjut laporan eskalasi. |

## Menyiapkan Backend Lokal

### Prasyarat

- Go dengan versi yang tercantum di `go.mod`.
- MySQL yang berjalan dan dapat diakses.
- SMTP untuk pengiriman email OTP sungguhan, atau mode pengembangan OTP.
- OAuth web client ID jika ingin menguji login Google.

### 1. Siapkan database

1. Buat database MySQL lokal, misalnya `tata_db`.
2. Jalankan `database/schema.sql` pada database tersebut untuk membuat tabel dan foreign key.
3. Jika membutuhkan data desa dan akun demo, jalankan `database/seed.sql`.
4. Perubahan profil dan notifikasi memerlukan kolom/tabel terkait. Backend menjalankan migrasi tambahan saat startup, tetapi tidak menggantikan pemasangan skema awal.

### 2. Siapkan konfigurasi

Salin `.env.example` menjadi `.env` di folder `backend`, lalu isi sesuai lingkungan lokal. Backend membaca `.env` dari direktori kerja saat dijalankan.

| Variabel | Fungsi |
|---|---|
| `APP_PORT` | Port server; default `8080`. |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Koneksi ke MySQL. `DB_PASSWORD` boleh kosong jika konfigurasi MySQL lokal memang tanpa password, tetapi variabelnya tetap perlu tersedia. |
| `JWT_SECRET`, `JWT_EXPIRE_HOURS` | Kunci penandatanganan dan masa berlaku token. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Pengiriman email OTP. Kredensial SMTP wajib bila `OTP_DEV_MODE=false`. |
| `OTP_EXPIRE_MINUTES`, `OTP_DEV_MODE` | Masa berlaku OTP dan mode pengembangan. Pada mode dev, OTP dicatat ke log server, bukan dikirim lewat email. |
| `UPLOAD_DIR`, `MAX_UPLOAD_MB` | Folder unggahan dan batas ukuran tiap foto; default folder `uploads` dan batas 5 MB. |
| `CORS_ORIGIN` | Origin frontend yang diizinkan; default `http://localhost:3000`. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Akun admin awal yang dibuat jika email belum ada di database. |
| `CAMAT_EMAIL`, `CAMAT_PASSWORD` | Akun camat awal yang dibuat jika email belum ada di database. |
| `GOOGLE_CLIENT_ID` | Client ID Google untuk memvalidasi token login Google; opsional jika fitur itu tidak dipakai. |

Gunakan `OTP_DEV_MODE=true` hanya untuk pengembangan lokal. Jangan membagikan file `.env`, kredensial database, SMTP, atau JWT secret.

### 3. Jalankan server

Dari folder `backend`:

```bash
go run ./cmd/api
```

Jika berhasil, API tersedia pada port `APP_PORT` (default `8080`). Health check:

```text
GET http://localhost:8080/api/health
```

Untuk menghubungkan frontend lokal, biasanya frontend memakai `NEXT_PUBLIC_API_URL=http://localhost:8080/api`.

## Data dan Penyimpanan

| Tabel | Isi |
|---|---|
| `pengguna` | Identitas, password hash, peran, status akun, dan desa terkait. |
| `desa` | Daftar desa. |
| `laporan` | Tiket, pelapor, desa, kategori, deskripsi, koordinat, tujuan, dan status. |
| `foto_laporan` | Nama/path foto dan status validasinya. |
| `riwayat_status` | Status dari waktu ke waktu, pengubah, waktu, dan alasan. |
| `notifikasi` | Notifikasi per pengguna yang terkait dengan laporan. |
| `otp_verifikasi` | Hash OTP, waktu kedaluwarsa, dan status pemakaian. |

Foto disimpan sebagai berkas di folder `UPLOAD_DIR`; database menyimpan nama/path fotonya. Pastikan folder tersebut tersedia dan dapat ditulis oleh proses backend. Route `/uploads` menyajikan file yang tersimpan.

## Menjalankan Tes

Tes backend memakai database terpisah. Buat database khusus tes, misalnya `tata_test`, dan set `TEST_DB_NAME=tata_test` pada lingkungan proses atau `backend/.env`. Nama database tes wajib berakhiran `_test`.

Jalankan dari folder `backend`:

```bash
go test ./...
```

**Peringatan:** setup tes membuat skema dan menghapus data tes dari sejumlah tabel sebelum/sesudah pengujian. Gunakan hanya database khusus tes. Jangan pernah mengarahkan `TEST_DB_NAME` ke database pengembangan bersama atau produksi.

Tes mencakup login dan profil, pembuatan serta kepemilikan laporan, pemeriksaan wilayah petugas, eskalasi camat, validasi admin, notifikasi, dan utilitas.

## Keamanan dan Operasional

- Password pengguna tidak disimpan sebagai teks biasa; backend menggunakan bcrypt.
- Token JWT ditandatangani dengan `JWT_SECRET`; lindungi secret tersebut dan gunakan nilai kuat.
- Endpoint terproteksi memeriksa token, status akun aktif, dan/atau peran.
- OTP disimpan dalam bentuk hash dan memiliki masa berlaku serta batas percobaan.
- Foto dibatasi berdasarkan ekstensi, tipe konten, jumlah file, dan konfigurasi ukuran.
- Akun demo di `database/seed.sql` hanya untuk pengembangan lokal. Jangan memakai akun atau password demo di produksi.
- Sebelum deployment, siapkan konfigurasi produksi, kredensial kuat, penyimpanan foto yang sesuai kebutuhan, HTTPS, dan kebijakan backup database.

