package handlers

import (
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"

	"TATA-backend/config"
	"TATA-backend/internal/middleware"
	"TATA-backend/internal/models"
	"TATA-backend/internal/utils"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type validasiFotoRequest struct {
	Valid           *bool  `json:"valid"`
	Alasan          string `json:"alasan"`
	NonaktifkanAkun bool   `json:"nonaktifkan_akun"`
}

type buatPenggunaRequest struct {
	Nama     string `json:"nama"`
	Email    string `json:"email"`
	Password string `json:"password"`
	Role     string `json:"role"`
	IDDesa   *uint  `json:"id_desa"`
}

type ubahStatusPenggunaRequest struct {
	StatusAkun string `json:"status_akun"`
	Alasan     string `json:"alasan"`
}

type hasilBerpaginasi struct {
	Items any   `json:"items"`
	Page  int   `json:"page"`
	Limit int   `json:"limit"`
	Total int64 `json:"total"`
}

func DaftarLaporanAdmin(c *gin.Context) {
	page, limit, offset := utils.ParsePagination(c)
	status := strings.TrimSpace(c.Query("status"))
	if status == "" {
		status = models.StatusMenungguValidasiFoto
	}
	if !statusLaporanValid(status) {
		utils.Error(c, http.StatusBadRequest, "Status laporan tidak valid")
		return
	}

	query := config.DB.Model(&models.Laporan{}).Where("status = ?", status)
	var total int64
	if err := query.Count(&total).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal menghitung laporan")
		return
	}

	var items []models.Laporan
	if err := query.Preload("Desa").Preload("Foto").
		Order("tanggal_laporan ASC").Limit(limit).Offset(offset).Find(&items).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal mengambil daftar laporan")
		return
	}
	utils.Success(c, http.StatusOK, "Daftar laporan berhasil diambil", hasilBerpaginasi{
		Items: items, Page: page, Limit: limit, Total: total,
	})
}

func DetailLaporanAdmin(c *gin.Context) {
	idLaporan, ok := parseID(c, "id")
	if !ok {
		return
	}
	laporan, err := models.AmbilDetailLaporan(config.DB, idLaporan)
	if errors.Is(err, gorm.ErrRecordNotFound) {
		utils.Error(c, http.StatusNotFound, "Laporan tidak ditemukan")
		return
	}
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal mengambil detail laporan")
		return
	}
	utils.Success(c, http.StatusOK, "Detail laporan berhasil diambil", laporan)
}

func ValidasiFotoAdmin(c *gin.Context) {
	idLaporan, ok := parseID(c, "id")
	if !ok {
		return
	}
	var request validasiFotoRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		utils.Error(c, http.StatusBadRequest, "Format validasi foto tidak valid")
		return
	}
	if request.Valid == nil {
		utils.Error(c, http.StatusBadRequest, "Status validasi foto wajib diisi")
		return
	}
	request.Alasan = strings.TrimSpace(request.Alasan)
	if !*request.Valid && request.Alasan == "" {
		utils.Error(c, http.StatusBadRequest, "Alasan wajib diisi jika foto ditolak")
		return
	}
	if *request.Valid && request.NonaktifkanAkun {
		utils.Error(c, http.StatusBadRequest, "Akun hanya dapat dinonaktifkan saat foto ditolak")
		return
	}

	var laporan models.Laporan
	if err := config.DB.First(&laporan, "id_laporan = ?", idLaporan).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			utils.Error(c, http.StatusNotFound, "Laporan tidak ditemukan")
			return
		}
		utils.Error(c, http.StatusInternalServerError, "Gagal mengambil laporan")
		return
	}
	if laporan.Status != models.StatusMenungguValidasiFoto {
		utils.Error(c, http.StatusConflict, "Laporan tidak menunggu validasi foto")
		return
	}

	idAdmin := middleware.IDPenggunaDariContext(c)
	waktuValidasi := time.Now()
	statusFoto := models.ValidasiDitolak
	statusLaporan := models.StatusDitolak
	if *request.Valid {
		statusFoto = models.ValidasiValid
		statusLaporan = models.StatusMenungguCekDesa
	}

	err := config.DB.Transaction(func(tx *gorm.DB) error {
		var foto []models.FotoLaporan
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id_laporan = ?", idLaporan).Find(&foto).Error; err != nil {
			return err
		}
		if len(foto) == 0 {
			return gorm.ErrRecordNotFound
		}

		if err := tx.Model(&models.FotoLaporan{}).
			Where("id_laporan = ?", idLaporan).
			Updates(map[string]any{
				"status_validasi": statusFoto,
				"id_admin":        idAdmin,
				"tgl_validasi":    waktuValidasi,
			}).Error; err != nil {
			return err
		}
		if err := models.UbahStatusLaporan(tx, &laporan, statusLaporan, idAdmin, request.Alasan); err != nil {
			return err
		}
		if !*request.Valid && request.NonaktifkanAkun {
			return tx.Model(&models.Pengguna{}).
				Where("id_pengguna = ? AND role = ?", laporan.IDPengguna, models.RolWarga).
				Update("status_akun", models.StatusAkunNonaktif).Error
		}
		return nil
	})
	if errors.Is(err, gorm.ErrRecordNotFound) {
		utils.Error(c, http.StatusNotFound, "Foto laporan tidak ditemukan")
		return
	}
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal menyimpan hasil validasi foto")
		return
	}
	utils.Success(c, http.StatusOK, "Validasi foto berhasil disimpan", nil)
}

func DaftarPenggunaAdmin(c *gin.Context) {
	page, limit, offset := utils.ParsePagination(c)
	query := config.DB.Model(&models.Pengguna{})

	role := strings.TrimSpace(c.Query("role"))
	if role != "" {
		switch role {
		case models.RolWarga, models.RolAdmin, models.RolPerangkatDesa, models.RolCamat:
			query = query.Where("role = ?", role)
		default:
			utils.Error(c, http.StatusBadRequest, "Role tidak valid")
			return
		}
	}
	statusAkun := strings.TrimSpace(c.Query("status_akun"))
	if statusAkun != "" {
		switch statusAkun {
		case models.StatusAkunBelumVerifikasi, models.StatusAkunAktif, models.StatusAkunNonaktif:
			query = query.Where("status_akun = ?", statusAkun)
		default:
			utils.Error(c, http.StatusBadRequest, "Status akun tidak valid")
			return
		}
	}
	if kueri := strings.TrimSpace(c.Query("q")); kueri != "" {
		pola := "%" + kueri + "%"
		query = query.Where("nama LIKE ? OR email LIKE ?", pola, pola)
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal menghitung pengguna")
		return
	}
	var items []models.Pengguna
	if err := query.Preload("Desa").Order("created_at DESC").
		Limit(limit).Offset(offset).Find(&items).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal mengambil daftar pengguna")
		return
	}
	utils.Success(c, http.StatusOK, "Daftar pengguna berhasil diambil", hasilBerpaginasi{
		Items: items, Page: page, Limit: limit, Total: total,
	})
}

func BuatPenggunaAdmin(c *gin.Context) {
	var request buatPenggunaRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		utils.Error(c, http.StatusBadRequest, "Format data pengguna tidak valid")
		return
	}
	request.Nama = strings.TrimSpace(request.Nama)
	request.Email = strings.TrimSpace(request.Email)
	if request.Nama == "" || !emailValid(request.Email) || len(request.Password) < 8 {
		utils.Error(c, http.StatusBadRequest, "Nama, email, dan password minimal 8 karakter wajib valid")
		return
	}
	if request.Role != models.RolPerangkatDesa && request.Role != models.RolCamat {
		utils.Error(c, http.StatusBadRequest, "Admin hanya dapat membuat akun perangkat desa atau camat")
		return
	}

	var idDesa *uint
	if request.Role == models.RolPerangkatDesa {
		if request.IDDesa == nil || *request.IDDesa == 0 {
			utils.Error(c, http.StatusBadRequest, "Perangkat desa wajib memiliki desa")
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
		idDesa = request.IDDesa
	} else if request.IDDesa != nil {
		utils.Error(c, http.StatusBadRequest, "Akun camat tidak boleh memiliki desa")
		return
	}

	passwordHash, err := utils.HashPassword(request.Password)
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal memproses password")
		return
	}
	pengguna := models.Pengguna{
		Nama:       request.Nama,
		Email:      request.Email,
		Password:   passwordHash,
		Role:       request.Role,
		StatusAkun: models.StatusAkunAktif,
		IDDesa:     idDesa,
		CreatedAt:  time.Now(),
	}
	err = config.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&pengguna).Error; err != nil {
			return err
		}
		return models.BuatNotifikasiLaporanTertunda(tx, &pengguna)
	})
	if err != nil {
		if isUniqueViolation(err) {
			utils.Error(c, http.StatusConflict, "Email sudah terdaftar")
			return
		}
		utils.Error(c, http.StatusInternalServerError, "Gagal membuat pengguna")
		return
	}
	utils.Success(c, http.StatusCreated, "Pengguna berhasil dibuat", pengguna)
}

func UbahStatusPenggunaAdmin(c *gin.Context) {
	idPengguna, ok := parseID(c, "id")
	if !ok {
		return
	}
	var request ubahStatusPenggunaRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		utils.Error(c, http.StatusBadRequest, "Format perubahan status akun tidak valid")
		return
	}
	if request.StatusAkun != models.StatusAkunAktif && request.StatusAkun != models.StatusAkunNonaktif {
		utils.Error(c, http.StatusBadRequest, "Status akun hanya boleh aktif atau nonaktif")
		return
	}

	var pengguna models.Pengguna
	if err := config.DB.First(&pengguna, "id_pengguna = ?", idPengguna).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			utils.Error(c, http.StatusNotFound, "Pengguna tidak ditemukan")
			return
		}
		utils.Error(c, http.StatusInternalServerError, "Gagal mengambil pengguna")
		return
	}
	if pengguna.Role != models.RolWarga {
		utils.Error(c, http.StatusForbidden, "Admin hanya dapat mengubah status akun warga")
		return
	}
	if pengguna.StatusAkun == models.StatusAkunBelumVerifikasi {
		utils.Error(c, http.StatusConflict, "Akun yang belum diverifikasi tidak dapat diubah statusnya")
		return
	}
	if pengguna.IDPengguna == middleware.IDPenggunaDariContext(c) &&
		request.StatusAkun == models.StatusAkunNonaktif {
		utils.Error(c, http.StatusForbidden, "Admin tidak dapat menonaktifkan akunnya sendiri")
		return
	}

	if err := config.DB.Model(&pengguna).Update("status_akun", request.StatusAkun).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal mengubah status akun")
		return
	}
	pengguna.StatusAkun = request.StatusAkun
	utils.Success(c, http.StatusOK, "Status akun berhasil diubah", pengguna)
}

func parseID(c *gin.Context, parameter string) (uint, bool) {
	id, err := strconv.ParseUint(c.Param(parameter), 10, 32)
	if err != nil || id == 0 {
		utils.Error(c, http.StatusBadRequest, "ID tidak valid")
		return 0, false
	}
	return uint(id), true
}
