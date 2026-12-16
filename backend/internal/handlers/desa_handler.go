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

type verifikasiDesaRequest struct {
	Valid         *bool  `json:"valid"`
	Alasan        string `json:"alasan"`
	DitanganiDesa *bool  `json:"ditangani_desa"`
}

type ubahStatusDesaRequest struct {
	Status string `json:"status"`
}

func DaftarLaporanDesa(c *gin.Context) {
	petugas, ok := ambilPetugasDesa(c)
	if !ok {
		return
	}

	page, limit, offset := utils.ParsePagination(c)
	query := config.DB.Model(&models.Laporan{}).Where("id_desa = ?", *petugas.IDDesa)
	status := strings.TrimSpace(c.Query("status"))
	if status == "" {
		status = models.StatusMenungguCekDesa
	}
	if !statusLaporanValid(status) {
		utils.Error(c, http.StatusBadRequest, "Status laporan tidak valid")
		return
	}
	query = query.Where("status = ?", status)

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
	utils.Success(c, http.StatusOK, "Daftar laporan desa berhasil diambil", hasilBerpaginasi{
		Items: items, Page: page, Limit: limit, Total: total,
	})
}

func DetailLaporanDesa(c *gin.Context) {
	petugas, ok := ambilPetugasDesa(c)
	if !ok {
		return
	}
	idLaporan, ok := parseID(c, "id")
	if !ok {
		return
	}

	var ringkas models.Laporan
	err := config.DB.Select("id_laporan", "id_desa").
		First(&ringkas, "id_laporan = ?", idLaporan).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		utils.Error(c, http.StatusNotFound, "Laporan tidak ditemukan")
		return
	}
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal memeriksa laporan")
		return
	}
	if ringkas.IDDesa != *petugas.IDDesa {
		utils.Error(c, http.StatusNotFound, "Laporan tidak ditemukan")
		return
	}

	laporan, err := models.AmbilDetailLaporan(config.DB, idLaporan)
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal mengambil detail laporan")
		return
	}
	utils.Success(c, http.StatusOK, "Detail laporan berhasil diambil", laporan)
}

func VerifikasiLaporanDesa(c *gin.Context) {
	petugas, ok := ambilPetugasDesa(c)
	if !ok {
		return
	}
	idLaporan, ok := parseID(c, "id")
	if !ok {
		return
	}
	var request verifikasiDesaRequest
	if err := c.ShouldBindJSON(&request); err != nil || request.Valid == nil {
		utils.Error(c, http.StatusBadRequest, "Data verifikasi tidak valid")
		return
	}

	request.Alasan = strings.TrimSpace(request.Alasan)
	statusBaru := models.StatusDitolak
	if !*request.Valid {
		if request.Alasan == "" {
			utils.Error(c, http.StatusBadRequest, "Alasan wajib diisi jika laporan ditolak")
			return
		}
	} else {
		if request.DitanganiDesa == nil {
			utils.Error(c, http.StatusBadRequest, "Pilih apakah laporan ditangani oleh desa")
			return
		}
		if *request.DitanganiDesa {
			statusBaru = models.StatusDiproses
		} else {
			statusBaru = models.StatusMenungguTinjauanCamat
		}
	}

	var laporan models.Laporan
	err := config.DB.Where("id_laporan = ? AND id_desa = ?", idLaporan, *petugas.IDDesa).
		First(&laporan).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		utils.Error(c, http.StatusNotFound, "Laporan tidak ditemukan")
		return
	}
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal mengambil laporan")
		return
	}
	if laporan.Status != models.StatusMenungguCekDesa {
		utils.Error(c, http.StatusConflict, "Laporan tidak menunggu pemeriksaan desa")
		return
	}

	err = models.UbahStatusLaporan(
		config.DB,
		&laporan,
		statusBaru,
		middleware.IDPenggunaDariContext(c),
		request.Alasan,
	)
	if errors.Is(err, gorm.ErrRecordNotFound) {
		utils.Error(c, http.StatusNotFound, "Laporan tidak ditemukan")
		return
	}
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal menyimpan hasil verifikasi")
		return
	}
	utils.Success(c, http.StatusOK, "Verifikasi laporan berhasil disimpan", laporan)
}

func UbahStatusLaporanDesa(c *gin.Context) {
	petugas, ok := ambilPetugasDesa(c)
	if !ok {
		return
	}
	idLaporan, ok := parseID(c, "id")
	if !ok {
		return
	}
	var request ubahStatusDesaRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		utils.Error(c, http.StatusBadRequest, "Format perubahan status tidak valid")
		return
	}
	if request.Status != models.StatusSelesai {
		utils.Error(c, http.StatusBadRequest, "Perangkat desa hanya dapat mengubah status menjadi selesai melalui endpoint ini")
		return
	}

	var laporan models.Laporan
	err := config.DB.Where("id_laporan = ? AND id_desa = ?", idLaporan, *petugas.IDDesa).
		First(&laporan).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		utils.Error(c, http.StatusNotFound, "Laporan tidak ditemukan")
		return
	}
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal mengambil laporan")
		return
	}
	if laporan.Status != models.StatusDiproses {
		utils.Error(c, http.StatusConflict, "Hanya laporan yang sedang diproses desa yang dapat diselesaikan")
		return
	}

	pernahDiteruskan, err := models.PernahDiteruskanKeCamat(config.DB, idLaporan)
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal memeriksa riwayat laporan")
		return
	}
	if pernahDiteruskan {
		utils.Error(c, http.StatusConflict, "Laporan yang pernah diteruskan ke camat tidak dapat diselesaikan oleh desa")
		return
	}

	if err := models.UbahStatusLaporan(
		config.DB,
		&laporan,
		models.StatusSelesai,
		middleware.IDPenggunaDariContext(c),
		"",
	); err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal menyelesaikan laporan")
		return
	}
	utils.Success(c, http.StatusOK, "Laporan berhasil diselesaikan", laporan)
}

func ambilPetugasDesa(c *gin.Context) (models.Pengguna, bool) {
	idPengguna := middleware.IDPenggunaDariContext(c)
	var petugas models.Pengguna
	err := config.DB.Select("id_pengguna", "id_desa").
		First(&petugas, "id_pengguna = ?", idPengguna).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		utils.Error(c, http.StatusUnauthorized, "Akun perangkat desa tidak ditemukan")
		return models.Pengguna{}, false
	}
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal memeriksa akun perangkat desa")
		return models.Pengguna{}, false
	}
	if petugas.IDDesa == nil {
		utils.Error(c, http.StatusForbidden, "Akun perangkat desa belum terhubung ke desa")
		return models.Pengguna{}, false
	}
	return petugas, true
}
