package handlers

import (
	"errors"
	"net/http"
	"strings"

	"TATA-backend/config"
	"TATA-backend/internal/middleware"
	"TATA-backend/internal/models"
	"TATA-backend/internal/utils"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type ubahStatusCamatRequest struct {
	Status string `json:"status"`
	Alasan string `json:"alasan"`
}

func DaftarLaporanCamat(c *gin.Context) {
	page, limit, offset := utils.ParsePagination(c)
	status := strings.TrimSpace(c.Query("status"))
	if status == "" {
		status = models.StatusMenungguTinjauanCamat
	}
	switch status {
	case models.StatusMenungguTinjauanCamat,
		models.StatusDiproses,
		models.StatusSelesai,
		models.StatusDitolak:
	default:
		utils.Error(c, http.StatusBadRequest, "Status laporan tidak valid untuk camat")
		return
	}

	pernahDiteruskan := config.DB.Model(&models.RiwayatStatus{}).
		Select("id_laporan").
		Where("status = ?", models.StatusMenungguTinjauanCamat)
	query := config.DB.Model(&models.Laporan{}).
		Where("id_laporan IN (?)", pernahDiteruskan).
		Where("status = ?", status)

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
	utils.Success(c, http.StatusOK, "Daftar laporan camat berhasil diambil", hasilBerpaginasi{
		Items: items, Page: page, Limit: limit, Total: total,
	})
}

func DetailLaporanCamat(c *gin.Context) {
	idLaporan, ok := parseID(c, "id")
	if !ok {
		return
	}
	pernahDiteruskan, err := models.PernahDiteruskanKeCamat(config.DB, idLaporan)
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal memeriksa riwayat laporan")
		return
	}
	if !pernahDiteruskan {
		utils.Error(c, http.StatusNotFound, "Laporan tidak ditemukan")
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

func UbahStatusLaporanCamat(c *gin.Context) {
	idLaporan, ok := parseID(c, "id")
	if !ok {
		return
	}
	var request ubahStatusCamatRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		utils.Error(c, http.StatusBadRequest, "Format perubahan status tidak valid")
		return
	}
	request.Alasan = strings.TrimSpace(request.Alasan)
	if request.Status != models.StatusDiproses &&
		request.Status != models.StatusSelesai &&
		request.Status != models.StatusDitolak {
		utils.Error(c, http.StatusBadRequest, "Status tujuan tidak valid")
		return
	}
	if request.Status == models.StatusDitolak && request.Alasan == "" {
		utils.Error(c, http.StatusBadRequest, "Alasan wajib diisi jika laporan ditolak")
		return
	}

	var laporan models.Laporan
	err := config.DB.First(&laporan, "id_laporan = ?", idLaporan).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		utils.Error(c, http.StatusNotFound, "Laporan tidak ditemukan")
		return
	}
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal mengambil laporan")
		return
	}

	pernahDiteruskan, err := models.PernahDiteruskanKeCamat(config.DB, idLaporan)
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal memeriksa riwayat laporan")
		return
	}
	if !pernahDiteruskan {
		utils.Error(c, http.StatusNotFound, "Laporan tidak ditemukan")
		return
	}

	if laporan.Status == models.StatusMenungguTinjauanCamat {
		if request.Status != models.StatusDiproses &&
			request.Status != models.StatusSelesai &&
			request.Status != models.StatusDitolak {
			utils.Error(c, http.StatusConflict, "Perubahan status tidak diizinkan")
			return
		}
	} else if laporan.Status == models.StatusDiproses {
		if request.Status != models.StatusSelesai {
			utils.Error(c, http.StatusConflict, "Laporan yang diproses camat hanya dapat diselesaikan")
			return
		}
	} else {
		utils.Error(c, http.StatusConflict, "Status laporan tidak dapat diubah oleh camat")
		return
	}

	if err := models.UbahStatusLaporan(
		config.DB,
		&laporan,
		request.Status,
		middleware.IDPenggunaDariContext(c),
		request.Alasan,
	); err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal mengubah status laporan")
		return
	}
	utils.Success(c, http.StatusOK, "Status laporan berhasil diubah", laporan)
}
