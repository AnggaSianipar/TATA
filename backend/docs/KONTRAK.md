# KONTRAK BACKEND TATA

Sumber kebenaran untuk semua anggota dan semua prompt AI. Jika kode dari AI bertentangan dengan dokumen ini, KODE yang diperbaiki. Dokumen hanya boleh diubah lewat Pull Request yang disetujui minimal dua anggota tim backend lain dan diumumkan di grup. Jika perubahan menyangkut path, body, atau bentuk respons endpoint, wajib diberitahukan ke Angga (frontend).

## 1. Aturan paket dan import
- Modul Go: `TATA-backend` | Versi Go: `1.27.1`
- Nama package = nama folder (`cmd/api` = `main`).
- Arah import (satu arah, dilarang terbalik, hindari import cycle):
  - `models` dan `config`: tidak mengimpor paket internal lain
  - `utils` -> config, models
  - `middleware` -> config, models, utils
  - `handlers` -> config, models, utils, middleware
  - `routes` -> handlers, middleware
  - `cmd/api` -> semuanya
- Seed akun awal admin dan camat ada di `cmd/api/main.go` (fungsi `seedAkunAwal`), BUKAN di `config`.
- Dilarang menambah file/folder di luar struktur, kecuali: `internal/utils/response.go`, `docs/`, `tests/*_test.go`.
- Library hanya dipasang oleh Pedro di Fase 0. Dilarang `go get` library baru dan `go mod tidy` sebelum Fase 3 (dijalankan Pedro).
- Library `go.mongodb.org/mongo-driver/v2` di go.mod hanya dependensi tidak langsung dari gin. Tidak dipakai dan tidak boleh diimpor.
- Folder `frontend/` bukan milik tim backend. Tim backend hanya mengubah isi `backend/` dan `docs/`.

## 2. Konfigurasi
```go
// config/config.go
type Config struct {
    AppPort                                    string
    DBHost, DBPort, DBUser, DBPassword, DBName string
    JWTSecret                                  string
    JWTExpireHours                             int
    SMTPHost                                   string
    SMTPPort                                   int
    SMTPUser, SMTPPassword, SMTPFrom           string
    OTPExpireMinutes                           int
    OTPDevMode                                 bool
    UploadDir                                  string
    MaxUploadMB                                int
    CORSOrigin                                 string
    AdminEmail, AdminPassword                  string
    CamatEmail, CamatPassword                  string
}
var Cfg *Config
func Load() error        // baca .env lalu isi Cfg

// config/database.go
var DB *gorm.DB
func ConnectDB() error   // DSN utf8mb4, parseTime=True, loc=Local; mengisi DB
```
Handler memakai `config.DB` dan `config.Cfg` langsung.

## 3. Database (MySQL InnoDB utf8mb4, tanpa AutoMigrate)
| Tabel | Kolom |
|---|---|
| desa | id_desa PK AI; nama_desa VARCHAR(100) UNIQUE |
| pengguna | id_pengguna PK AI; nama; email UNIQUE; password; role ENUM('warga','admin','perangkat_desa','camat'); status_akun ENUM('belum_verifikasi','aktif','nonaktif') default 'belum_verifikasi'; id_desa FK NULL; created_at |
| laporan | id_laporan PK AI; nomor_tiket UNIQUE; id_pengguna FK; id_desa FK; jenis_kerusakan VARCHAR(50); deskripsi_kerusakan TEXT; latitude DECIMAL(10,7); longitude DECIMAL(10,7); patokan_lokasi VARCHAR(255) NULL; tujuan_laporan ENUM('desa','kecamatan') default 'desa'; status ENUM('menunggu_validasi_foto','ditolak','menunggu_cek_desa','menunggu_tinjauan_camat','diproses','selesai'); tanggal_laporan DATETIME |
| foto_laporan | id_foto PK AI; id_laporan FK; path_foto (nama file saja); status_validasi ENUM('menunggu','valid','ditolak') default 'menunggu'; id_admin FK NULL; tgl_validasi DATETIME NULL |
| riwayat_status | id_riwayat PK AI; id_laporan FK; id_pengguna FK (pengubah); status; alasan TEXT NULL; tanggal_perubahan DATETIME |
| otp_verifikasi | id_otp PK AI; id_pengguna FK; kode_otp (HASH); kadaluarsa DATETIME; sudah_dipakai BOOL default 0; percobaan_salah INT default 0; created_at |

FK ON DELETE RESTRICT. Index: laporan(status), laporan(id_pengguna), laporan(id_desa), riwayat_status(id_laporan).
Kolom `created_at`, `tanggal_laporan`, `tanggal_perubahan`: schema memakai DEFAULT CURRENT_TIMESTAMP.
Di luar ERD (ditambahkan tim backend): `percobaan_salah` (batas 5 kali salah OTP), `patokan_lokasi` (form frontend memilikinya).

## 4. Models (internal/models)
Semua field wajib bertag `gorm:"column:<nama_kolom>"` dan `json:"<nama_kolom>"`. Setiap struct punya `TableName()` sesuai nama tabel.
Field primary key wajib bertag `gorm:"column:<nama>;primaryKey;autoIncrement"` karena GORM hanya mengenali field bernama `ID` secara otomatis.
Field `CreatedAt`, `TanggalLaporan`, `TanggalPerubahan` bertag `autoCreateTime` (diisi otomatis; handler tidak mengisinya).
- `Desa`: IDDesa uint; NamaDesa string
- `Pengguna`: IDPengguna uint; Nama; Email (`json:"email,omitempty"`); Password (`json:"-"`); Role; StatusAkun string; IDDesa *uint; CreatedAt time.Time
- `Laporan`: IDLaporan uint; NomorTiket; IDPengguna uint; IDDesa uint; JenisKerusakan; DeskripsiKerusakan string; Latitude, Longitude float64; PatokanLokasi *string (json "patokan_lokasi"); TujuanLaporan; Status string; TanggalLaporan time.Time
  Relasi (omitempty): `Pelapor *Pengguna` (fk IDPengguna, json "pelapor"); `Desa *Desa` (fk IDDesa, json "desa"); `Foto []FotoLaporan` (json "foto"); `Riwayat []RiwayatStatus` (json "riwayat")
- `FotoLaporan`: IDFoto, IDLaporan uint; PathFoto, StatusValidasi string; IDAdmin *uint; TglValidasi *time.Time
- `RiwayatStatus`: IDRiwayat, IDLaporan, IDPengguna uint; Status string; Alasan *string; TanggalPerubahan time.Time; `Pengubah *Pengguna` (fk IDPengguna, json "pengubah", omitempty)
- `OTPVerifikasi`: IDOTP, IDPengguna uint; KodeOTP (`json:"-"`); Kadaluarsa time.Time; SudahDipakai bool; PercobaanSalah int; CreatedAt time.Time

Privasi: relasi `Pelapor` dan `Pengubah` di-preload dengan `Select("id_pengguna","nama","role")`, sehingga email tidak pernah ikut terkirim di respons detail laporan.

## 5. Konstanta (models; string persis seperti nilai enum)
- Role: `RolWarga`, `RolAdmin`, `RolPerangkatDesa`, `RolCamat`
- Status akun: `StatusAkunBelumVerifikasi`, `StatusAkunAktif`, `StatusAkunNonaktif`
- Status laporan: `StatusMenungguValidasiFoto`, `StatusDitolak`, `StatusMenungguCekDesa`, `StatusMenungguTinjauanCamat`, `StatusDiproses`, `StatusSelesai`
- Validasi foto: `ValidasiMenunggu`, `ValidasiValid`, `ValidasiDitolak`
- Tujuan: `TujuanDesa`, `TujuanKecamatan`
- Jenis kerusakan: `type JenisKerusakan struct{ Kode, Label, Kelompok string }`, `var DaftarJenisKerusakan []JenisKerusakan` (26 item)

Daftar baku (kode | label), total 26:
- Jalan & Jembatan (8): jalan_berlubang | Jalan berlubang; jalan_retak | Jalan retak / aspal terkelupas; jalan_amblas | Jalan amblas; jalan_longsor | Badan jalan longsor / terkikis; jalan_rabat_tanah | Rabat beton / jalan tanah rusak; jembatan_rusak | Jembatan rusak; gorong_rusak | Gorong-gorong rusak / tersumbat; pagar_pengaman_rusak | Rambu / pagar pengaman jalan rusak
- Drainase & Air (5): drainase_rusak | Drainase / selokan rusak atau tersumbat; talud_rusak | Talud / tanggul penahan rusak; irigasi_rusak | Saluran irigasi rusak; air_bersih_rusak | Jaringan air bersih rusak; banjir_genangan | Banjir / genangan air
- Fasilitas Umum (9): pju_rusak | Lampu penerangan jalan rusak / mati; kantor_desa_rusak | Kantor / balai desa rusak; sekolah_rusak | Bangunan sekolah rusak; puskesmas_rusak | Puskesmas / posyandu rusak; pasar_rusak | Pasar rusak; balai_warga_rusak | Balai warga / fasilitas umum rusak; mck_rusak | MCK / toilet umum rusak; dermaga_rusak | Dermaga / tambatan perahu rusak; wisata_rusak | Fasilitas wisata rusak
- Bencana & Gangguan (3): tanah_longsor | Tanah longsor; pohon_tumbang | Pohon tumbang menutup jalan; bencana_lainnya | Dampak bencana alam lainnya
- Lainnya (1): lainnya | Lainnya (jelaskan di deskripsi)

Frontend wajib mengambil daftar dari `GET /api/jenis-kerusakan`, bukan menulis sendiri.

## 6. Fungsi bersama (tanda tangan TIDAK boleh diubah)
```go
// internal/models
func IsJenisKerusakanValid(kode string) bool
func AmbilDetailLaporan(db *gorm.DB, idLaporan uint) (*Laporan, error) // preload Pelapor, Desa, Foto, Riwayat(+Pengubah), riwayat urut tanggal naik
func UbahStatusLaporan(db *gorm.DB, laporan *Laporan, statusBaru string, idPengubah uint, alasan string) error
    // update laporan.status + insert riwayat_status dalam transaksi; alasan "" disimpan NULL;
    // aman dipanggil di dalam transaksi lain (db boleh berupa tx)
func PernahDiteruskanKeCamat(db *gorm.DB, idLaporan uint) (bool, error) // ada riwayat status = menunggu_tinjauan_camat

// internal/utils
func HashPassword(plain string) (string, error)
func CheckPassword(hash, plain string) bool
type Claims struct { IDPengguna uint `json:"id_pengguna"`; Role string `json:"role"`; jwt.RegisteredClaims }
func GenerateToken(idPengguna uint, role string) (string, error)   // HS256, masa berlaku JWTExpireHours
func ParseToken(token string) (*Claims, error)
func GenerateOTP() string                                          // 6 digit, crypto/rand
func HashOTP(kode string) string                                   // hash satu arah
func CheckOTP(hash, kode string) bool
func SendOTPEmail(toEmail, nama, kode string) error                // OTPDevMode=true: cetak ke log, tidak kirim
func GenerateNomorTiket(db *gorm.DB) (string, error)               // TATA-YYYYMMDD-0001, urut per hari
    // Mengambil nomor urut terbesar hari ini lalu +1. Kolom nomor_tiket UNIQUE;
    // BuatLaporan mengulang maksimal 3 kali bila terjadi duplikat.
func Success(c *gin.Context, httpStatus int, message string, data any)
func Error(c *gin.Context, httpStatus int, message string)
func ParsePagination(c *gin.Context) (page, limit, offset int)     // default page=1, limit=10, maks 50

// internal/middleware
func AuthRequired() gin.HandlerFunc          // cek Bearer token + akun di DB masih 'aktif'
func RoleRequired(roles ...string) gin.HandlerFunc
func IDPenggunaDariContext(c *gin.Context) uint
func RoleDariContext(c *gin.Context) string
```
Context key (middleware): `"id_pengguna"` (uint), `"role"` (string).

## 7. Format respons dan konvensi
- Sukses: `{"status":"success","message":"...","data":...}`. Error: `{"status":"error","message":"..."}`.
- Kode HTTP: 200, 201 (dibuat), 400 (JSON rusak), 401 (token/login salah), 403 (tidak berhak atau akun nonaktif), 404, 409 (duplikat, mis. email), 422 (validasi: "Input tidak valid: <detail>"), 500 ("Terjadi kesalahan pada server"; detail hanya ke log).
- Daftar berpaging: `data = {"items":[...],"page":1,"limit":10,"total":0}`. Query `page`, `limit`.
- JSON snake_case, waktu RFC3339, pesan bahasa Indonesia, password/OTP tidak pernah muncul di respons atau log.
- Handler = fungsi package-level `func Nama(c *gin.Context)` dengan nama persis seperti tabel endpoint.
- Query hanya lewat GORM berparameter, tanpa gabungan string SQL.
- Setiap perubahan status laporan WAJIB lewat `models.UbahStatusLaporan`.
- Upload: form field `foto` (1-5 file), jpg/jpeg/png, maks `MaxUploadMB`, nama file acak (crypto/rand), simpan di `UploadDir`, DB hanya menyimpan nama file. URL publik: `/uploads/<path_foto>`.

## 8. Aturan perubahan status laporan
| Pelaku | Dari | Ke | Syarat |
|---|---|---|---|
| Sistem (warga membuat laporan) | - | menunggu_validasi_foto | laporan baru |
| Admin | menunggu_validasi_foto | menunggu_cek_desa | foto valid |
| Admin | menunggu_validasi_foto | ditolak | alasan WAJIB; opsional `nonaktifkan_akun` -> pelapor jadi 'nonaktif' |
| Perangkat desa | menunggu_cek_desa | ditolak | alasan WAJIB; id_desa petugas = id_desa laporan |
| Perangkat desa | menunggu_cek_desa | diproses | `ditangani_desa=true` |
| Perangkat desa | menunggu_cek_desa | menunggu_tinjauan_camat | `ditangani_desa=false` |
| Perangkat desa | diproses | selesai | laporan belum pernah diteruskan ke camat |
| Camat | menunggu_tinjauan_camat | diproses / selesai / ditolak | ditolak: alasan WAJIB |
| Camat | diproses | selesai | laporan pernah diteruskan ke camat |

Camat hanya melihat laporan yang pernah diteruskan kepadanya (ada riwayat `menunggu_tinjauan_camat`).

## 9. Endpoint (prefix /api) dan pemilik
| Method | Path | Handler | Peran | Pemilik |
|---|---|---|---|---|
| GET | /health | (di routes.go) | publik | Pedro |
| GET | /desa | ListDesa | publik | Indah |
| GET | /jenis-kerusakan?q= | ListJenisKerusakan | publik | Indah |
| POST | /auth/registrasi | Registrasi | publik | Indah |
| POST | /auth/verifikasi-otp | VerifikasiOTP | publik | Indah |
| POST | /auth/kirim-ulang-otp | KirimUlangOTP | publik | Indah |
| POST | /auth/login | Login | publik | Indah |
| GET | /auth/me | Me | semua peran login | Indah |
| POST | /laporan | BuatLaporan | warga | Ester |
| GET | /laporan | ListLaporanSaya | warga | Ester |
| GET | /laporan/:id | DetailLaporanSaya | warga | Ester |
| GET | /admin/laporan | AdminListLaporan | admin | Pedro |
| GET | /admin/laporan/:id | AdminDetailLaporan | admin | Pedro |
| PATCH | /admin/laporan/:id/validasi-foto | AdminValidasiFoto | admin | Pedro |
| GET | /admin/pengguna | AdminListPengguna | admin | Pedro |
| POST | /admin/pengguna | AdminBuatPengguna | admin | Pedro |
| PATCH | /admin/pengguna/:id/status | AdminUbahStatusPengguna | admin | Pedro |
| GET | /petugas-desa/laporan | DesaListLaporan | perangkat_desa | Ester |
| GET | /petugas-desa/laporan/:id | DesaDetailLaporan | perangkat_desa | Ester |
| PATCH | /petugas-desa/laporan/:id/verifikasi | DesaVerifikasi | perangkat_desa | Ester |
| PATCH | /petugas-desa/laporan/:id/status | DesaUbahStatus | perangkat_desa | Ester |
| GET | /camat/laporan | CamatListLaporan | camat | Pedro |
| GET | /camat/laporan/:id | CamatDetailLaporan | camat | Pedro |
| PATCH | /camat/laporan/:id/status | CamatUbahStatus | camat | Pedro |

Body penting: registrasi `{nama,email,password,id_desa}` | verifikasi-otp `{email,kode}` | kirim-ulang-otp `{email}` | login `{email,password}` | validasi-foto `{valid,alasan,nonaktifkan_akun}` | admin buat pengguna `{nama,email,password,role,id_desa}` (role: perangkat_desa atau camat) | admin ubah status pengguna `{status_akun,alasan}` (hanya warga; tidak boleh akun belum_verifikasi) | desa verifikasi `{valid,alasan,ditangani_desa}` | desa ubah status `{status}` | camat ubah status `{status,alasan}`.

POST /laporan (multipart/form-data): `jenis_kerusakan` (kode, wajib), `deskripsi_kerusakan` (wajib; min 20 karakter bila 'lainnya'), `id_desa` (wajib), `latitude` (wajib), `longitude` (wajib), `patokan_lokasi` (opsional, maks 255), `tujuan_laporan` (opsional, 'desa' atau 'kecamatan', default 'desa'), `foto` (1-5 file).

GET /petugas-desa/laporan: default status `menunggu_cek_desa`; `?status=<status apa pun>` atau `?status=semua` untuk seluruh laporan desa petugas itu.

Aturan upload laporan dan akun awal: ikuti prompt dasar tim.

## 10. Kepemilikan file (satu pemilik per file)
- Pedro: config/*, .env.example, cmd/api/main.go, database/*, internal/routes/routes.go, internal/utils/response.go, handlers/admin_handler.go, handlers/camat_handler.go, docs/ENDPOINT.md
- Indah: internal/utils/{password,jwt,otp,email,tiket}.go, internal/middleware/*, handlers/auth_handler.go, tests/{setup,utils,auth}_test.go
- Ester: internal/models/*, handlers/laporan_handler.go, handlers/desa_handler.go, tests/{laporan,desa}_test.go
- `routes.go`: setiap orang hanya menambah baris di bagian komentar miliknya.

## 11. Aturan Git
- Branch: `feat/<nama>-<topik>`. Jangan push ke `main`. Semua lewat Pull Request.
- Sebelum mulai kerja dan sebelum PR: `git pull origin main` (atau `git merge origin/main`).
- Syarat PR: `go build ./...` dan `go vet ./...` lulus, hanya mengubah file milik sendiri, tanpa rahasia (.env), sudah dites sesuai "Cara tes".
- Reviewer silang: Pedro mereview Indah, Indah mereview Ester, Ester mereview Pedro. Reviewer yang melakukan merge setelah memberi approve.
- Perubahan KONTRAK: PR terpisah, minimal dua approve, umumkan di grup.
- Pesan commit: `feat(backend): ...`, `fix(backend): ...`, `test(backend): ...`.
- Konflik di routes.go atau go.mod/go.sum: pertahankan KEDUA sisi.