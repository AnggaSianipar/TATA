# Frontend TATA

Folder ini berisi antarmuka web TATA (TampahanTa), sistem pelaporan kerusakan infrastruktur Kecamatan Tampahan. Frontend dibuat dengan Next.js App Router, React, TypeScript, dan Tailwind CSS. Frontend berkomunikasi dengan REST API di folder `backend`.

Untuk gambaran keseluruhan proyek—termasuk stakeholder, alur laporan, database, dan backend—lihat [README utama](../README.md).

## Menjalankan Frontend

### Prasyarat

- Node.js dan npm.
- Backend TATA berjalan, kecuali jika Anda hanya ingin mengerjakan tampilan yang tidak membutuhkan API.

### Konfigurasi API

Buat file `.env.local` di folder `frontend`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8080/api
```

Jika alamat backend berbeda, ubah nilai tersebut. Login Google juga memerlukan `NEXT_PUBLIC_GOOGLE_CLIENT_ID`; gunakan OAuth web client ID yang sama dengan konfigurasi `GOOGLE_CLIENT_ID` di backend.

### Instalasi dan mode pengembangan

Jalankan perintah berikut dari folder `frontend`:

```bash
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000). Perubahan pada kode akan ditampilkan saat halaman dimuat ulang oleh Next.js.

### Perintah lain

```bash
npm run lint   # Memeriksa aturan ESLint
npm run build  # Membuat build produksi
npm run start  # Menjalankan build produksi yang sudah dibuat
```

Jalankan `npm run build` sebelum `npm run start`.

## Struktur Frontend

```text
src/
├── app/                    # Route, halaman, layout, dan CSS global
│   ├── page.tsx            # Landing page publik
│   ├── login/              # Login
│   ├── register/           # Layar pendaftaran
│   ├── verifikasi-otp/     # Layar verifikasi OTP
│   ├── beranda/            # Beranda warga
│   ├── buat-laporan/       # Form laporan dan pemilih titik peta
│   ├── laporan-saya/       # Daftar serta detail laporan warga
│   ├── profil/             # Profil akun
│   ├── admin/               # Antrean validasi dan pengelolaan pengguna
│   ├── desa/                # Antrean dan riwayat perangkat desa
│   └── camat/               # Antrean eskalasi dan riwayat camat
├── components/
│   ├── auth/                # Komponen halaman autentikasi
│   ├── dashboard/           # Kerangka dashboard, notifikasi, ringkasan, riwayat
│   ├── landing/              # Bagian-bagian landing page
│   ├── map/                  # Peta untuk menampilkan lokasi laporan
│   └── ui/                   # Komponen UI reusable: Button, Card, StatusBadge
└── data/options.ts          # Pilihan statis yang digunakan oleh UI
```

Route dibuat berdasarkan struktur folder di `src/app`; contohnya `src/app/laporan-saya/page.tsx` menjadi `/laporan-saya`, sedangkan `src/app/laporan-saya/[id]/page.tsx` menjadi halaman detail `/laporan-saya/:id`.

## Halaman Utama

| Route | Kegunaan |
|---|---|
| `/` | Informasi publik, pengenalan layanan, dan alur pelaporan. |
| `/login` | Masuk dengan email/password atau Google. |
| `/register` dan `/verifikasi-otp` | Layar pendaftaran dan verifikasi akun. |
| `/beranda` | Titik awal warga setelah login. |
| `/buat-laporan` | Mengirim deskripsi, foto, kategori, desa, dan koordinat kerusakan. |
| `/laporan-saya` | Melihat serta memfilter laporan milik warga. |
| `/laporan-saya/[id]` | Melihat detail laporan dan riwayat status. |
| `/profil` | Melihat dan memperbarui data profil yang didukung backend. |
| `/admin` | Memeriksa foto dan memvalidasi laporan. |
| `/admin/pengguna` | Membuat akun pemerintah dan melihat daftar pengguna. |
| `/desa` dan `/desa/riwayat` | Menangani laporan serta melihat riwayat perangkat desa. |
| `/camat` dan `/camat/riwayat` | Menangani laporan eskalasi serta melihat riwayat camat. |

## Pola Integrasi dengan Backend

- URL dasar API dibaca dari `NEXT_PUBLIC_API_URL`; jika tidak diatur, beberapa halaman menggunakan `http://localhost:8080/api`.
- Setelah login, token JWT disimpan di `sessionStorage` dengan nama `tata_token`.
- Permintaan ke endpoint yang memerlukan autentikasi mengirim header `Authorization: Bearer <token>`.
- Daftar endpoint, format data, serta aturan backend dijelaskan di [`backend/docs/ENDPOINT.md`](../backend/docs/ENDPOINT.md).
- Backend adalah sumber kebenaran untuk hak akses dan validasi. Menyembunyikan tombol di frontend saja tidak menggantikan pemeriksaan backend.

## Komponen dan Tampilan

Komponen yang digunakan bersama berada di `src/components`. Gunakan kembali komponen UI di `src/components/ui` agar tampilan tombol, kartu, dan badge status konsisten. Token warna, tipografi, dan arahan visual proyek dijelaskan di [`docs/desain.md`](../docs/desain.md).

Gambar dan aset statis disimpan di `public/`; contoh foto laporan yang diunggah pengguna disajikan oleh backend, bukan dari folder tersebut.

## Catatan Implementasi

- Login email/password dan login Google terhubung ke backend.
- Layar registrasi, OTP, dan verifikasi berhasil masih berupa prototype frontend dan belum menjalankan keseluruhan endpoint registrasi/verifikasi.
- Form ganti kata sandi dan pilihan notifikasi pada halaman profil belum terhubung ke endpoint backend.
- Statistik dan contoh laporan di landing page adalah data statis.
- Kolom patokan lokasi pada form laporan saat ini belum dikirim atau disimpan oleh backend.
- Batas ukuran foto yang benar ditentukan konfigurasi backend `MAX_UPLOAD_MB`; teks pada form frontend dapat berbeda dari konfigurasi server.
