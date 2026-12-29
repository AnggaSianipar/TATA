# Dokumentasi REST API TATA

Semua endpoint memakai prefix `/api`. Respons mengikuti format:

```json
{
  "status": "success",
  "message": "Pesan berbahasa Indonesia",
  "data": {}
}
```

Respons error memakai `"status": "error"` dan `"data": null`. Semua endpoint
selain endpoint publik memerlukan header `Authorization: Bearer <token>`.

Endpoint daftar menerima `page` dan `limit` (default 1 dan 10, maksimum limit
50). Bentuk data daftar:

```json
{
  "items": [],
  "page": 1,
  "limit": 10,
  "total": 0
}
```

## Publik dan autentikasi

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/health` | Publik | Status server |
| GET | `/desa` | Publik | Daftar desa |
| GET | `/jenis-kerusakan?q=` | Publik | Kategori kerusakan, filter label |
| POST | `/auth/registrasi` | Publik | Registrasi warga |
| POST | `/auth/verifikasi-otp` | Publik | Verifikasi akun |
| POST | `/auth/kirim-ulang-otp` | Publik | Kirim OTP baru |
| POST | `/auth/login` | Publik | Login |
| POST | `/auth/google` | Publik | Login atau buat akun warga dengan Google |
| GET | `/auth/me` | Semua peran | Profil pengguna aktif |
| PATCH | `/auth/me` | Semua peran | Perbarui nama dan nomor HP; warga juga dapat memperbarui desa |
| GET | `/notifikasi` | Semua peran | 20 notifikasi terbaru dan jumlah yang belum dibaca |
| PATCH | `/notifikasi/:id/dibaca` | Semua peran | Tandai notifikasi milik sendiri sudah dibaca |
| PATCH | `/notifikasi/dibaca-semua` | Semua peran | Tandai semua notifikasi milik sendiri sudah dibaca |

Notifikasi dikirim ke admin saat laporan baru dibuat, ke perangkat desa yang
ditugaskan saat laporan divalidasi, ke camat saat laporan diteruskan, dan ke
pemilik laporan saat statusnya berubah. Skema untuk nomor HP dan notifikasi
diperbarui secara idempoten saat backend dimulai; `database/schema.sql` juga
memuat struktur tersebut untuk instalasi baru. Akun pemerintah baru menerima
notifikasi laporan aktif sesuai tugasnya, sedangkan laporan aktif lama diisi
satu kali saat fitur notifikasi pertama kali dijalankan.

Registrasi menerima JSON:

```json
{
  "nama": "Warga TATA",
  "email": "warga@example.com",
  "password": "password-minimal-8",
  "id_desa": 1
}
```

Verifikasi OTP menerima `{"email":"warga@example.com","kode":"123456"}`.
Kirim ulang OTP menerima `{"email":"warga@example.com"}`. Login menerima
`{"email":"warga@example.com","password":"password-minimal-8"}` dan sukses
mengembalikan token JWT serta ringkasan pengguna.

Perubahan profil menerima `{"nama":"Nama Baru","nomor_hp":"081234567890"}`.
Akun warga juga mengirim `id_desa`; penempatan akun perangkat desa tidak dapat
diubah dari profil dan tetap dikendalikan admin.

Login Google menerima `{"id_token":"<credential Google>"}` dan mengembalikan
token JWT aplikasi TATA. Server hanya menerima token untuk `GOOGLE_CLIENT_ID`
yang dikonfigurasi, dengan email terverifikasi; akun baru dibuat sebagai warga
aktif. Tetapkan `GOOGLE_CLIENT_ID` di `backend/.env` dan
`NEXT_PUBLIC_GOOGLE_CLIENT_ID` di `frontend/.env.local` ke client ID OAuth web
yang sama. Tambahkan origin frontend (misalnya `http://localhost:3000`) ke
Authorized JavaScript origins di Google Cloud Console.

Untuk pengujian lokal, `database/seed.sql` menambahkan akun demo berikut
dengan kata sandi yang sama, `tata1234`:

| Email | Peran | Status |
|---|---|---|
| `warga@tata.id` | Warga | Aktif |
| `admin@tata.id` | Admin | Aktif |
| `desa@tata.id` | Perangkat desa | Aktif |
| `camat@tata.id` | Camat | Aktif |
| `nonaktif@tata.id` | Warga | Nonaktif |

Akun ini hanya untuk pengembangan lokal. Jangan gunakan kata sandi demo untuk
lingkungan produksi.

Jenis kerusakan dikembalikan sebagai kelompok dengan daftar `jenis`; parameter
`q` mencocokkan label tanpa membedakan huruf besar dan kecil.

## Warga

| Method | Endpoint | Keterangan |
|---|---|---|
| POST | `/laporan` | Buat laporan |
| GET | `/laporan?status=&page=&limit=` | Daftar laporan milik sendiri |
| GET | `/laporan/:id` | Detail laporan milik sendiri |

`POST /laporan` memakai `multipart/form-data` dengan field
`jenis_kerusakan`, `deskripsi_kerusakan`, `tujuan_laporan`, `id_desa`,
`latitude`, `longitude`, dan 1–5 file pada field `foto`. Foto harus JPG, JPEG,
atau PNG; ukuran maksimum tiap file mengikuti `MAX_UPLOAD_MB`. Untuk jenis
`lainnya`, deskripsi wajib minimal 20 karakter. `id_desa` harus sama dengan desa
yang tersimpan pada profil warga; admin memvalidasi laporan baru, lalu sistem
meneruskannya hanya ke akun perangkat desa yang ditetapkan untuk desa tersebut.

## Admin

| Method | Endpoint | Keterangan |
|---|---|---|
| GET | `/admin/laporan?status=&page=&limit=` | Daftar laporan; default menunggu validasi foto |
| GET | `/admin/laporan/:id` | Detail laporan |
| PATCH | `/admin/laporan/:id/validasi-foto` | Validasi foto |
| GET | `/admin/pengguna?role=&status_akun=&q=&page=&limit=` | Cari pengguna |
| POST | `/admin/pengguna` | Buat akun perangkat desa atau camat |
| PATCH | `/admin/pengguna/:id/status` | Ubah status akun warga |

Validasi foto menerima `{"valid":true,"alasan":""}`. Penolakan wajib berisi
alasan, misalnya `{"valid":false,"alasan":"Foto tidak sesuai laporan"}`.
`nonaktifkan_akun` dapat disertakan saat menolak foto.

Pembuatan pengguna menerima `nama`, `email`, `password`, `role`, dan
`id_desa`. Perangkat desa wajib memiliki `id_desa`; camat harus memakai
`"id_desa": null`. Perubahan status menerima `status_akun` (`aktif` atau
`nonaktif`) dan `alasan`. Akun perangkat desa dibuat admin melalui endpoint ini
dengan memilih desa penugasannya.

## Perangkat desa

| Method | Endpoint | Keterangan |
|---|---|---|
| GET | `/petugas-desa/laporan?status=&page=&limit=` | Daftar laporan di desanya |
| GET | `/petugas-desa/laporan/:id` | Detail laporan di desanya |
| PATCH | `/petugas-desa/laporan/:id/verifikasi` | Verifikasi laporan |
| PATCH | `/petugas-desa/laporan/:id/status` | Selesaikan laporan yang ditangani desa |

Daftar laporan default ke status `menunggu_cek_desa`. Verifikasi menerima
`{"valid":true,"ditangani_desa":false}` untuk meneruskan ke camat,
`{"valid":true,"ditangani_desa":true}` untuk ditangani desa, atau
`{"valid":false,"alasan":"Alasan penolakan"}` untuk menolak. Perubahan status
untuk menyelesaikan laporan menerima `{"status":"selesai"}`.

## Camat

| Method | Endpoint | Keterangan |
|---|---|---|
| GET | `/camat/laporan?status=&page=&limit=` | Daftar laporan yang pernah diteruskan |
| GET | `/camat/laporan/:id` | Detail laporan yang pernah diteruskan |
| PATCH | `/camat/laporan/:id/status` | Ubah status laporan |

Status yang dapat dipilih dari `menunggu_tinjauan_camat` adalah `diproses`,
`selesai`, atau `ditolak`. Status `diproses` hanya dapat diubah menjadi
`selesai`. Penolakan wajib menyertakan alasan. Contoh:

```json
{
  "status": "ditolak",
  "alasan": "Laporan di luar kewenangan kecamatan"
}
```

Status laporan: `menunggu_validasi_foto`, `ditolak`, `menunggu_cek_desa`,
`menunggu_tinjauan_camat`, `diproses`, dan `selesai`.
