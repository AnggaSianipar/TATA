package handlers

import (
	"crypto/rand"
	"encoding/base64"
	"errors"
	"net/http"
	"net/mail"
	"strings"
	"time"
	"unicode/utf8"

	"TATA-backend/config"
	"TATA-backend/internal/middleware"
	"TATA-backend/internal/models"
	"TATA-backend/internal/utils"

	"github.com/gin-gonic/gin"
	"google.golang.org/api/idtoken"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type registrasiRequest struct {
	Nama     string `json:"nama"`
	Email    string `json:"email"`
	Password string `json:"password"`
	IDDesa   uint   `json:"id_desa"`
}

type verifikasiOTPRequest struct {
	Email string `json:"email"`
	Kode  string `json:"kode"`
}

type kirimUlangOTPRequest struct {
	Email string `json:"email"`
}

type loginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type ubahProfilRequest struct {
	Nama    string `json:"nama"`
	NomorHP string `json:"nomor_hp"`
	IDDesa  *uint  `json:"id_desa"`
}

type loginGoogleRequest struct {
	IDToken string `json:"id_token"`
}

var (
	errGoogleRoleNotAllowed = errors.New("google login hanya tersedia untuk akun warga")
	errGoogleAccountBlocked = errors.New("akun tidak aktif")
)

func Registrasi(c *gin.Context) {
	var request registrasiRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		utils.Error(c, http.StatusBadRequest, "Format data registrasi tidak valid")
		return
	}

	request.Nama = strings.TrimSpace(request.Nama)
	request.Email = strings.TrimSpace(request.Email)
	if request.Nama == "" || !emailValid(request.Email) || len(request.Password) < 8 || request.IDDesa == 0 {
		utils.Error(c, http.StatusBadRequest, "Nama, email, password minimal 8 karakter, dan desa wajib diisi dengan benar")
		return
	}

	var desa models.Desa
	if err := config.DB.First(&desa, "id_desa = ?", request.IDDesa).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			utils.Error(c, http.StatusNotFound, "Desa tidak ditemukan")
			return
		}
		utils.Error(c, http.StatusInternalServerError, "Gagal memeriksa desa")
		return
	}

	var existing models.Pengguna
	err := config.DB.Where("email = ?", request.Email).First(&existing).Error
	if err == nil {
		utils.Error(c, http.StatusConflict, "Email sudah terdaftar")
		return
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		utils.Error(c, http.StatusInternalServerError, "Gagal memeriksa email")
		return
	}

	passwordHash, err := utils.HashPassword(request.Password)
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal memproses password")
		return
	}

	kode := utils.GenerateOTP()
	pengguna := models.Pengguna{
		Nama:       request.Nama,
		Email:      request.Email,
		Password:   passwordHash,
		Role:       models.RolWarga,
		StatusAkun: models.StatusAkunBelumVerifikasi,
		IDDesa:     &request.IDDesa,
		CreatedAt:  time.Now(),
	}
	otp := models.OTPVerifikasi{
		KodeOTP:    utils.HashOTP(kode),
		Kadaluarsa: time.Now().Add(time.Duration(config.Cfg.OTPExpireMinutes) * time.Minute),
		CreatedAt:  time.Now(),
	}

	err = config.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&pengguna).Error; err != nil {
			return err
		}
		otp.IDPengguna = pengguna.IDPengguna
		return tx.Create(&otp).Error
	})
	if err != nil {
		if isUniqueViolation(err) {
			utils.Error(c, http.StatusConflict, "Email sudah terdaftar")
			return
		}
		utils.Error(c, http.StatusInternalServerError, "Gagal menyimpan data registrasi")
		return
	}

	if err := utils.SendOTPEmail(pengguna.Email, pengguna.Nama, kode); err != nil {
		utils.Error(c, http.StatusInternalServerError, "Registrasi tersimpan, tetapi kode verifikasi gagal dikirim")
		return
	}
	utils.Success(c, http.StatusCreated, "Registrasi berhasil. Periksa email untuk kode verifikasi", nil)
}

func VerifikasiOTP(c *gin.Context) {
	var request verifikasiOTPRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		utils.Error(c, http.StatusBadRequest, "Format data verifikasi tidak valid")
		return
	}
	request.Email = strings.TrimSpace(request.Email)
	if !emailValid(request.Email) || len(request.Kode) != 6 {
		utils.Error(c, http.StatusBadRequest, "Email atau kode OTP tidak valid")
		return
	}

	var hasilPesan string
	var hasilStatus int
	err := config.DB.Transaction(func(tx *gorm.DB) error {
		var pengguna models.Pengguna
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("email = ?", request.Email).First(&pengguna).Error; err != nil {
			return err
		}
		if pengguna.StatusAkun == models.StatusAkunAktif {
			hasilStatus = http.StatusConflict
			hasilPesan = "Akun sudah diverifikasi"
			return nil
		}
		if pengguna.StatusAkun != models.StatusAkunBelumVerifikasi {
			hasilStatus = http.StatusForbidden
			hasilPesan = "Akun tidak dapat diverifikasi"
			return nil
		}

		var otp models.OTPVerifikasi
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id_pengguna = ? AND sudah_dipakai = ?", pengguna.IDPengguna, false).
			Order("created_at DESC").First(&otp).Error; err != nil {
			return err
		}
		if time.Now().After(otp.Kadaluarsa) {
			otp.SudahDipakai = true
			if err := tx.Save(&otp).Error; err != nil {
				return err
			}
			hasilStatus = http.StatusUnprocessableEntity
			hasilPesan = "Kode OTP sudah kedaluwarsa"
			return nil
		}
		if !utils.CheckOTP(otp.KodeOTP, request.Kode) {
			otp.PercobaanSalah++
			if otp.PercobaanSalah >= 5 {
				otp.SudahDipakai = true
			}
			if err := tx.Save(&otp).Error; err != nil {
				return err
			}
			hasilStatus = http.StatusUnprocessableEntity
			hasilPesan = "Kode OTP salah"
			if otp.PercobaanSalah >= 5 {
				hasilPesan = "Batas percobaan OTP tercapai. Minta kode baru"
			}
			return nil
		}

		otp.SudahDipakai = true
		if err := tx.Save(&otp).Error; err != nil {
			return err
		}
		return tx.Model(&pengguna).Update("status_akun", models.StatusAkunAktif).Error
	})
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			utils.Error(c, http.StatusUnprocessableEntity, "Email atau kode OTP tidak valid")
			return
		}
		utils.Error(c, http.StatusInternalServerError, "Gagal memverifikasi kode OTP")
		return
	}
	if hasilPesan != "" {
		utils.Error(c, hasilStatus, hasilPesan)
		return
	}
	utils.Success(c, http.StatusOK, "Akun berhasil diverifikasi", nil)
}

func KirimUlangOTP(c *gin.Context) {
	var request kirimUlangOTPRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		utils.Error(c, http.StatusBadRequest, "Format data permintaan OTP tidak valid")
		return
	}
	request.Email = strings.TrimSpace(request.Email)
	if !emailValid(request.Email) {
		utils.Error(c, http.StatusBadRequest, "Format email tidak valid")
		return
	}

	var pengguna models.Pengguna
	if err := config.DB.Where("email = ?", request.Email).First(&pengguna).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			utils.Error(c, http.StatusNotFound, "Akun tidak ditemukan")
			return
		}
		utils.Error(c, http.StatusInternalServerError, "Gagal mencari akun")
		return
	}
	if pengguna.StatusAkun != models.StatusAkunBelumVerifikasi {
		utils.Error(c, http.StatusConflict, "Akun tidak memerlukan verifikasi OTP")
		return
	}

	kode := utils.GenerateOTP()
	waktuSekarang := time.Now()
	otpBaru := models.OTPVerifikasi{
		IDPengguna: pengguna.IDPengguna,
		KodeOTP:    utils.HashOTP(kode),
		Kadaluarsa: waktuSekarang.Add(time.Duration(config.Cfg.OTPExpireMinutes) * time.Minute),
		CreatedAt:  waktuSekarang,
	}
	err := config.DB.Transaction(func(tx *gorm.DB) error {
		var otpTerakhir models.OTPVerifikasi
		err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id_pengguna = ?", pengguna.IDPengguna).
			Order("created_at DESC").First(&otpTerakhir).Error
		if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		if err == nil && waktuSekarang.Sub(otpTerakhir.CreatedAt) < time.Minute {
			return errCooldownOTP
		}

		if err := tx.Model(&models.OTPVerifikasi{}).
			Where("id_pengguna = ? AND sudah_dipakai = ?", pengguna.IDPengguna, false).
			Update("sudah_dipakai", true).Error; err != nil {
			return err
		}
		return tx.Create(&otpBaru).Error
	})
	if errors.Is(err, errCooldownOTP) {
		utils.Error(c, http.StatusTooManyRequests, "Tunggu minimal 60 detik sebelum meminta OTP baru")
		return
	}
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal membuat kode OTP baru")
		return
	}
	if err := utils.SendOTPEmail(pengguna.Email, pengguna.Nama, kode); err != nil {
		utils.Error(c, http.StatusInternalServerError, "Kode OTP tersimpan, tetapi gagal dikirim")
		return
	}

	utils.Success(c, http.StatusOK, "Kode OTP baru berhasil dikirim", nil)
}

func Login(c *gin.Context) {
	var request loginRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		utils.Error(c, http.StatusBadRequest, "Format data login tidak valid")
		return
	}
	request.Email = strings.TrimSpace(request.Email)
	if !emailValid(request.Email) || request.Password == "" {
		utils.Error(c, http.StatusBadRequest, "Email atau password tidak valid")
		return
	}

	var pengguna models.Pengguna
	if err := config.DB.Where("email = ?", request.Email).First(&pengguna).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			utils.Error(c, http.StatusUnauthorized, "Email atau password salah")
			return
		}
		utils.Error(c, http.StatusInternalServerError, "Gagal memeriksa akun")
		return
	}
	if !utils.CheckPassword(pengguna.Password, request.Password) {
		utils.Error(c, http.StatusUnauthorized, "Email atau password salah")
		return
	}
	if pengguna.StatusAkun == models.StatusAkunNonaktif {
		utils.Error(c, http.StatusForbidden, "Akun dinonaktifkan oleh admin")
		return
	}
	if pengguna.StatusAkun == models.StatusAkunBelumVerifikasi {
		utils.Error(c, http.StatusForbidden, "Akun belum diverifikasi")
		return
	}

	kirimTokenLogin(c, pengguna)
}

func LoginGoogle(c *gin.Context) {
	if config.Cfg == nil || strings.TrimSpace(config.Cfg.GoogleClientID) == "" {
		utils.Error(c, http.StatusServiceUnavailable, "Login Google belum dikonfigurasi")
		return
	}

	var request loginGoogleRequest
	if err := c.ShouldBindJSON(&request); err != nil || strings.TrimSpace(request.IDToken) == "" {
		utils.Error(c, http.StatusBadRequest, "Token login Google tidak valid")
		return
	}

	payload, err := idtoken.Validate(
		c.Request.Context(),
		strings.TrimSpace(request.IDToken),
		config.Cfg.GoogleClientID,
	)
	if err != nil {
		utils.Error(c, http.StatusUnauthorized, "Token Google tidak valid atau sudah kedaluwarsa")
		return
	}

	email, emailOK := payload.Claims["email"].(string)
	emailVerified, verifiedOK := payload.Claims["email_verified"].(bool)
	if !emailOK || !verifiedOK || !emailVerified || strings.TrimSpace(payload.Subject) == "" {
		utils.Error(c, http.StatusUnauthorized, "Akun Google tidak memiliki email terverifikasi")
		return
	}
	email = strings.ToLower(strings.TrimSpace(email))
	if !emailValid(email) || utf8.RuneCountInString(email) > 255 {
		utils.Error(c, http.StatusUnauthorized, "Email akun Google tidak valid")
		return
	}

	nama, _ := payload.Claims["name"].(string)
	nama = strings.TrimSpace(nama)
	if nama == "" {
		nama = strings.SplitN(email, "@", 2)[0]
	}
	if namaRune := []rune(nama); len(namaRune) > 150 {
		nama = string(namaRune[:150])
	}

	var pengguna models.Pengguna
	err = config.DB.Transaction(func(tx *gorm.DB) error {
		err := tx.Where("email = ?", email).First(&pengguna).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			rawPassword := make([]byte, 32)
			if _, err := rand.Read(rawPassword); err != nil {
				return err
			}
			passwordHash, err := utils.HashPassword(base64.RawURLEncoding.EncodeToString(rawPassword))
			if err != nil {
				return err
			}

			pengguna = models.Pengguna{
				Nama:       nama,
				Email:      email,
				Password:   passwordHash,
				Role:       models.RolWarga,
				StatusAkun: models.StatusAkunAktif,
				CreatedAt:  time.Now(),
			}
			if err := tx.Clauses(clause.OnConflict{
				Columns:   []clause.Column{{Name: "email"}},
				DoNothing: true,
			}).Create(&pengguna).Error; err != nil {
				return err
			}
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
				Where("email = ?", email).First(&pengguna).Error; err != nil {
				return err
			}
		} else if err != nil {
			return err
		} else if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			First(&pengguna, "id_pengguna = ?", pengguna.IDPengguna).Error; err != nil {
			return err
		}

		if pengguna.Role != models.RolWarga {
			return errGoogleRoleNotAllowed
		}
		switch pengguna.StatusAkun {
		case models.StatusAkunAktif:
			return nil
		case models.StatusAkunBelumVerifikasi:
			if err := tx.Model(&pengguna).Update("status_akun", models.StatusAkunAktif).Error; err != nil {
				return err
			}
			pengguna.StatusAkun = models.StatusAkunAktif
			return nil
		default:
			return errGoogleAccountBlocked
		}
	})
	if errors.Is(err, errGoogleRoleNotAllowed) {
		utils.Error(c, http.StatusForbidden, "Login Google hanya tersedia untuk akun warga")
		return
	}
	if errors.Is(err, errGoogleAccountBlocked) {
		utils.Error(c, http.StatusForbidden, "Akun dinonaktifkan oleh admin")
		return
	}
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal memproses login Google")
		return
	}

	kirimTokenLogin(c, pengguna)
}

func kirimTokenLogin(c *gin.Context, pengguna models.Pengguna) {
	token, err := utils.GenerateToken(pengguna.IDPengguna, pengguna.Role)
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal membuat token autentikasi")
		return
	}
	utils.Success(c, http.StatusOK, "Login berhasil", gin.H{
		"token": token,
		"pengguna": gin.H{
			"id_pengguna": pengguna.IDPengguna,
			"nama":        pengguna.Nama,
			"email":       pengguna.Email,
			"role":        pengguna.Role,
			"status_akun": pengguna.StatusAkun,
			"id_desa":     pengguna.IDDesa,
		},
	})
}

func UbahProfil(c *gin.Context) {
	var request ubahProfilRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		utils.Error(c, http.StatusBadRequest, "Format perubahan profil tidak valid")
		return
	}

	request.Nama = strings.TrimSpace(request.Nama)
	request.NomorHP = strings.TrimSpace(request.NomorHP)
	if request.Nama == "" || utf8.RuneCountInString(request.Nama) > 150 {
		utils.Error(c, http.StatusBadRequest, "Nama wajib diisi dan maksimal 150 karakter")
		return
	}
	jumlahDigit := 0
	for _, karakter := range request.NomorHP {
		switch {
		case karakter >= '0' && karakter <= '9':
			jumlahDigit++
		case karakter == '+' || karakter == ' ' || karakter == '-' || karakter == '(' || karakter == ')':
		default:
			utils.Error(c, http.StatusBadRequest, "Nomor HP hanya boleh berisi angka dan tanda +, -, atau kurung")
			return
		}
	}
	if request.NomorHP != "" && (jumlahDigit < 10 || jumlahDigit > 15 || len(request.NomorHP) > 30) {
		utils.Error(c, http.StatusBadRequest, "Nomor HP harus berisi 10 sampai 15 angka")
		return
	}

	var pengguna models.Pengguna
	if err := config.DB.First(
		&pengguna,
		"id_pengguna = ?",
		middleware.IDPenggunaDariContext(c),
	).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			utils.Error(c, http.StatusNotFound, "Akun tidak ditemukan")
			return
		}
		utils.Error(c, http.StatusInternalServerError, "Gagal mengambil data akun")
		return
	}

	perubahan := map[string]any{
		"nama":     request.Nama,
		"nomor_hp": request.NomorHP,
	}
	if pengguna.Role == models.RolWarga {
		if request.IDDesa == nil || *request.IDDesa == 0 {
			utils.Error(c, http.StatusBadRequest, "Desa wajib dipilih untuk akun warga")
			return
		}
		var desa models.Desa
		if err := config.DB.First(&desa, "id_desa = ?", *request.IDDesa).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				utils.Error(c, http.StatusNotFound, "Desa tidak ditemukan")
				return
			}
			utils.Error(c, http.StatusInternalServerError, "Gagal memeriksa desa")
			return
		}
		perubahan["id_desa"] = *request.IDDesa
	} else if request.IDDesa != nil {
		utils.Error(c, http.StatusForbidden, "Desa akun pemerintah hanya dapat ditetapkan oleh admin")
		return
	}

	if err := config.DB.Model(&pengguna).Updates(perubahan).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal menyimpan perubahan profil")
		return
	}
	if err := config.DB.Preload("Desa").First(&pengguna, "id_pengguna = ?", pengguna.IDPengguna).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Profil tersimpan, tetapi gagal memuat data terbaru")
		return
	}
	utils.Success(c, http.StatusOK, "Profil berhasil diperbarui", pengguna)
}

func Me(c *gin.Context) {
	idPengguna := middleware.IDPenggunaDariContext(c)
	var pengguna models.Pengguna
	if err := config.DB.Preload("Desa").
		First(&pengguna, "id_pengguna = ?", idPengguna).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			utils.Error(c, http.StatusNotFound, "Akun tidak ditemukan")
			return
		}
		utils.Error(c, http.StatusInternalServerError, "Gagal mengambil data akun")
		return
	}
	utils.Success(c, http.StatusOK, "Data akun berhasil diambil", pengguna)
}

func DaftarDesa(c *gin.Context) {
	var desa []models.Desa
	if err := config.DB.Order("nama_desa ASC").Find(&desa).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal mengambil daftar desa")
		return
	}
	utils.Success(c, http.StatusOK, "Daftar desa berhasil diambil", desa)
}

func DaftarJenisKerusakanHandler(c *gin.Context) {
	kueri := strings.ToLower(strings.TrimSpace(c.Query("q")))
	type kelompokJenis struct {
		Kelompok string                  `json:"kelompok"`
		Jenis    []models.JenisKerusakan `json:"jenis"`
	}

	kelompok := make([]kelompokJenis, 0)
	indexKelompok := make(map[string]int)
	for _, jenis := range models.DaftarJenisKerusakan {
		if kueri != "" && !strings.Contains(strings.ToLower(jenis.Label), kueri) {
			continue
		}
		index, exists := indexKelompok[jenis.Kelompok]
		if !exists {
			index = len(kelompok)
			indexKelompok[jenis.Kelompok] = index
			kelompok = append(kelompok, kelompokJenis{
				Kelompok: jenis.Kelompok,
				Jenis:    make([]models.JenisKerusakan, 0),
			})
		}
		kelompok[index].Jenis = append(kelompok[index].Jenis, jenis)
	}
	utils.Success(c, http.StatusOK, "Daftar jenis kerusakan berhasil diambil", kelompok)
}

var errCooldownOTP = errors.New("jeda permintaan OTP belum terpenuhi")

func emailValid(email string) bool {
	alamat, err := mail.ParseAddress(email)
	return err == nil && alamat.Address == email
}

func isUniqueViolation(err error) bool {
	if err == nil {
		return false
	}
	return strings.Contains(strings.ToLower(err.Error()), "duplicate") ||
		strings.Contains(strings.ToLower(err.Error()), "unique constraint")
}
