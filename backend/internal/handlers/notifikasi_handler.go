package handlers

import (
	"errors"
	"net/http"

	"TATA-backend/config"
	"TATA-backend/internal/middleware"
	"TATA-backend/internal/models"
	"TATA-backend/internal/utils"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func DaftarNotifikasi(c *gin.Context) {
	idPengguna := middleware.IDPenggunaDariContext(c)

	var belumDibaca int64
	if err := config.DB.Model(&models.Notifikasi{}).
		Where("id_pengguna = ? AND sudah_dibaca = ?", idPengguna, false).
		Count(&belumDibaca).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal menghitung notifikasi")
		return
	}

	var items []models.Notifikasi
	if err := config.DB.Preload("Laporan").Preload("Laporan.Desa").
		Where("id_pengguna = ?", idPengguna).
		Order("created_at DESC").
		Limit(20).
		Find(&items).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal mengambil notifikasi")
		return
	}
	utils.Success(c, http.StatusOK, "Notifikasi berhasil diambil", gin.H{
		"items":        items,
		"belum_dibaca": belumDibaca,
	})
}

func TandaiNotifikasiDibaca(c *gin.Context) {
	idNotifikasi, ok := parseID(c, "id")
	if !ok {
		return
	}

	idPengguna := middleware.IDPenggunaDariContext(c)
	var notifikasi models.Notifikasi
	err := config.DB.Where("id_notifikasi = ? AND id_pengguna = ?", idNotifikasi, idPengguna).
		First(&notifikasi).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		utils.Error(c, http.StatusNotFound, "Notifikasi tidak ditemukan")
		return
	}
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal memeriksa notifikasi")
		return
	}
	if !notifikasi.SudahDibaca {
		if err := config.DB.Model(&notifikasi).Update("sudah_dibaca", true).Error; err != nil {
			utils.Error(c, http.StatusInternalServerError, "Gagal menandai notifikasi sebagai dibaca")
			return
		}
	}
	utils.Success(c, http.StatusOK, "Notifikasi ditandai sudah dibaca", nil)
}

func TandaiSemuaNotifikasiDibaca(c *gin.Context) {
	if err := config.DB.Model(&models.Notifikasi{}).
		Where("id_pengguna = ? AND sudah_dibaca = ?",
			middleware.IDPenggunaDariContext(c), false).
		Update("sudah_dibaca", true).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal menandai semua notifikasi sebagai dibaca")
		return
	}
	utils.Success(c, http.StatusOK, "Semua notifikasi ditandai sudah dibaca", nil)
}
