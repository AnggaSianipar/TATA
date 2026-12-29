package handlers

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"math"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"TATA-backend/config"
	"TATA-backend/internal/middleware"
	"TATA-backend/internal/models"
	"TATA-backend/internal/utils"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type laporanBerpaginasi struct {
	Items []models.Laporan `json:"items"`
	Page  int              `json:"page"`
	Limit int              `json:"limit"`
	Total int64            `json:"total"`
}

type fotoTersimpan struct {
	namaFile string
	lokasi   string
}

func BuatLaporan(c *gin.Context) {
	idPengguna := middleware.IDPenggunaDariContext(c)
	if idPengguna == 0 {
		utils.Error(c, http.StatusUnauthorized, "Autentikasi diperlukan")
		return
	}

	jenis := strings.TrimSpace(c.PostForm("jenis_kerusakan"))
	deskripsi := strings.TrimSpace(c.PostForm("deskripsi_kerusakan"))
	tujuan := strings.TrimSpace(c.PostForm("tujuan_laporan"))
	idDesa, err := strconv.ParseUint(c.PostForm("id_desa"), 10, 32)
	if err != nil || idDesa == 0 {
		utils.Error(c, http.StatusBadRequest, "ID desa tidak valid")
		return
	}
	var pengguna models.Pengguna
	if err := config.DB.Select("id_pengguna", "id_desa").
		First(&pengguna, "id_pengguna = ?", idPengguna).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal memeriksa desa akun")
		return
	}
	if pengguna.IDDesa == nil {
		utils.Error(c, http.StatusConflict, "Desa akun warga belum diatur. Lengkapi profil terlebih dahulu.")
		return
	}
	if uint(idDesa) != *pengguna.IDDesa {
		utils.Error(c, http.StatusForbidden, "Laporan hanya dapat dikirim ke desa yang terdaftar pada profil akun")
		return
	}
	latitude, err := strconv.ParseFloat(c.PostForm("latitude"), 64)
	if err != nil || math.IsNaN(latitude) || math.IsInf(latitude, 0) || latitude < -90 || latitude > 90 {
		utils.Error(c, http.StatusBadRequest, "Latitude tidak valid")
		return
	}
	longitude, err := strconv.ParseFloat(c.PostForm("longitude"), 64)
	if err != nil || math.IsNaN(longitude) || math.IsInf(longitude, 0) || longitude < -180 || longitude > 180 {
		utils.Error(c, http.StatusBadRequest, "Longitude tidak valid")
		return
	}
	if !models.IsJenisKerusakanValid(jenis) {
		utils.Error(c, http.StatusBadRequest, "Jenis kerusakan tidak valid")
		return
	}
	if deskripsi == "" || (jenis == "lainnya" && utf8.RuneCountInString(deskripsi) < 20) {
		utils.Error(c, http.StatusBadRequest, "Deskripsi wajib diisi; jenis lainnya memerlukan minimal 20 karakter")
		return
	}
	if tujuan != models.TujuanDesa && tujuan != models.TujuanKecamatan {
		utils.Error(c, http.StatusBadRequest, "Tujuan laporan tidak valid")
		return
	}

	var desa models.Desa
	if err := config.DB.First(&desa, "id_desa = ?", uint(idDesa)).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			utils.Error(c, http.StatusNotFound, "Desa tidak ditemukan")
			return
		}
		utils.Error(c, http.StatusInternalServerError, "Gagal memeriksa desa")
		return
	}

	form, err := c.MultipartForm()
	if err != nil {
		utils.Error(c, http.StatusBadRequest, "Data laporan harus menggunakan multipart/form-data")
		return
	}
	fileHeaders := form.File["foto"]
	if len(fileHeaders) < 1 || len(fileHeaders) > 5 {
		utils.Error(c, http.StatusBadRequest, "Unggah 1 sampai 5 foto")
		return
	}

	fileTersimpan := make([]fotoTersimpan, 0, len(fileHeaders))
	hapusSemuaFile := func() {
		for _, file := range fileTersimpan {
			_ = os.Remove(file.lokasi)
		}
	}
	for _, fileHeader := range fileHeaders {
		file, err := simpanFoto(fileHeader)
		if err != nil {
			hapusSemuaFile()
			utils.Error(c, http.StatusBadRequest, err.Error())
			return
		}
		fileTersimpan = append(fileTersimpan, file)
	}

	berhasilDisimpan := false
	defer func() {
		if !berhasilDisimpan {
			hapusSemuaFile()
		}
	}()

	for percobaan := 0; percobaan < 3; percobaan++ {
		nomorTiket, err := utils.GenerateNomorTiket(config.DB)
		if err != nil {
			utils.Error(c, http.StatusInternalServerError, "Gagal membuat nomor tiket")
			return
		}

		waktuLaporan := time.Now()
		laporan := models.Laporan{
			NomorTiket:         nomorTiket,
			IDPengguna:         idPengguna,
			IDDesa:             uint(idDesa),
			JenisKerusakan:     jenis,
			DeskripsiKerusakan: deskripsi,
			Latitude:           latitude,
			Longitude:          longitude,
			TujuanLaporan:      tujuan,
			Status:             models.StatusMenungguValidasiFoto,
			TanggalLaporan:     waktuLaporan,
		}

		err = config.DB.Transaction(func(tx *gorm.DB) error {
			if err := tx.Create(&laporan).Error; err != nil {
				return err
			}
			for _, file := range fileTersimpan {
				foto := models.FotoLaporan{
					IDLaporan:      laporan.IDLaporan,
					PathFoto:       file.namaFile,
					StatusValidasi: models.ValidasiMenunggu,
				}
				if err := tx.Create(&foto).Error; err != nil {
					return err
				}
			}
			riwayat := models.RiwayatStatus{
				IDLaporan:        laporan.IDLaporan,
				IDPengguna:       idPengguna,
				Status:           models.StatusMenungguValidasiFoto,
				TanggalPerubahan: waktuLaporan,
			}
			if err := tx.Create(&riwayat).Error; err != nil {
				return err
			}
			return models.BuatNotifikasiLaporanBaru(tx, &laporan)
		})
		if err != nil {
			if isUniqueViolation(err) && percobaan < 2 {
				continue
			}
			if isUniqueViolation(err) {
				utils.Error(c, http.StatusConflict, "Gagal membuat nomor tiket unik. Silakan coba kembali")
				return
			}
			utils.Error(c, http.StatusInternalServerError, "Gagal menyimpan laporan")
			return
		}

		berhasilDisimpan = true
		detail, err := models.AmbilDetailLaporan(config.DB, laporan.IDLaporan)
		if err != nil {
			utils.Error(c, http.StatusInternalServerError, "Laporan tersimpan, tetapi detailnya gagal diambil")
			return
		}
		utils.Success(c, http.StatusCreated, "Laporan berhasil dibuat", detail)
		return
	}
}

func DaftarLaporanWarga(c *gin.Context) {
	idPengguna := middleware.IDPenggunaDariContext(c)
	if idPengguna == 0 {
		utils.Error(c, http.StatusUnauthorized, "Autentikasi diperlukan")
		return
	}

	page, limit, offset := utils.ParsePagination(c)
	query := config.DB.Model(&models.Laporan{}).Where("id_pengguna = ?", idPengguna)
	if status := strings.TrimSpace(c.Query("status")); status != "" {
		if !statusLaporanValid(status) {
			utils.Error(c, http.StatusBadRequest, "Status laporan tidak valid")
			return
		}
		query = query.Where("status = ?", status)
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal menghitung laporan")
		return
	}

	var items []models.Laporan
	if err := query.Preload("Desa").Preload("Foto").
		Order("tanggal_laporan DESC").Limit(limit).Offset(offset).Find(&items).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal mengambil daftar laporan")
		return
	}
	utils.Success(c, http.StatusOK, "Daftar laporan berhasil diambil", laporanBerpaginasi{
		Items: items, Page: page, Limit: limit, Total: total,
	})
}

func DetailLaporanWarga(c *gin.Context) {
	idPengguna := middleware.IDPenggunaDariContext(c)
	if idPengguna == 0 {
		utils.Error(c, http.StatusUnauthorized, "Autentikasi diperlukan")
		return
	}
	idLaporan, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil || idLaporan == 0 {
		utils.Error(c, http.StatusBadRequest, "ID laporan tidak valid")
		return
	}

	var pemilik models.Laporan
	err = config.DB.Select("id_laporan", "id_pengguna").
		First(&pemilik, "id_laporan = ?", uint(idLaporan)).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		utils.Error(c, http.StatusNotFound, "Laporan tidak ditemukan")
		return
	}
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal memeriksa laporan")
		return
	}
	if pemilik.IDPengguna != idPengguna {
		utils.Error(c, http.StatusNotFound, "Laporan tidak ditemukan")
		return
	}

	laporan, err := models.AmbilDetailLaporan(config.DB, uint(idLaporan))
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

func simpanFoto(header *multipart.FileHeader) (fotoTersimpan, error) {
	ekstensi := strings.ToLower(filepath.Ext(header.Filename))
	tipeBerdasarkanEkstensi := map[string]string{
		".jpg":  "image/jpeg",
		".jpeg": "image/jpeg",
		".png":  "image/png",
	}
	tipeDiizinkan, exists := tipeBerdasarkanEkstensi[ekstensi]
	if !exists {
		return fotoTersimpan{}, fmt.Errorf("foto hanya boleh berformat JPG, JPEG, atau PNG")
	}

	batasUkuran := int64(config.Cfg.MaxUploadMB) * 1024 * 1024
	if header.Size <= 0 || header.Size > batasUkuran {
		return fotoTersimpan{}, fmt.Errorf("ukuran setiap foto tidak boleh melebihi %d MB", config.Cfg.MaxUploadMB)
	}

	src, err := header.Open()
	if err != nil {
		return fotoTersimpan{}, fmt.Errorf("gagal membaca foto")
	}
	defer src.Close()

	prefix := make([]byte, 512)
	jumlahPrefix, err := io.ReadFull(src, prefix)
	if err != nil && err != io.EOF && err != io.ErrUnexpectedEOF {
		return fotoTersimpan{}, fmt.Errorf("gagal membaca isi foto")
	}
	prefix = prefix[:jumlahPrefix]
	if http.DetectContentType(prefix) != tipeDiizinkan {
		return fotoTersimpan{}, fmt.Errorf("format isi foto tidak sesuai dengan ekstensi")
	}

	namaAcak := make([]byte, 16)
	if _, err := rand.Read(namaAcak); err != nil {
		return fotoTersimpan{}, fmt.Errorf("gagal membuat nama file foto")
	}
	namaFile := hex.EncodeToString(namaAcak) + ekstensi
	if err := os.MkdirAll(config.Cfg.UploadDir, 0755); err != nil {
		return fotoTersimpan{}, fmt.Errorf("folder unggahan tidak dapat disiapkan")
	}
	lokasi := filepath.Join(config.Cfg.UploadDir, namaFile)

	dst, err := os.OpenFile(lokasi, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return fotoTersimpan{}, fmt.Errorf("gagal menyimpan foto")
	}
	simpanBerhasil := false
	defer func() {
		if !simpanBerhasil {
			_ = dst.Close()
			_ = os.Remove(lokasi)
		}
	}()

	if _, err := dst.Write(prefix); err != nil {
		return fotoTersimpan{}, fmt.Errorf("gagal menyimpan foto")
	}
	jumlahSisa, err := io.Copy(dst, io.LimitReader(src, batasUkuran-int64(len(prefix))+1))
	if err != nil {
		return fotoTersimpan{}, fmt.Errorf("gagal menyimpan foto")
	}
	if int64(len(prefix))+jumlahSisa > batasUkuran {
		return fotoTersimpan{}, fmt.Errorf("ukuran setiap foto tidak boleh melebihi %d MB", config.Cfg.MaxUploadMB)
	}
	if err := dst.Close(); err != nil {
		return fotoTersimpan{}, fmt.Errorf("gagal menyimpan foto")
	}

	simpanBerhasil = true
	return fotoTersimpan{namaFile: namaFile, lokasi: lokasi}, nil
}

func statusLaporanValid(status string) bool {
	switch status {
	case models.StatusMenungguValidasiFoto,
		models.StatusDitolak,
		models.StatusMenungguCekDesa,
		models.StatusMenungguTinjauanCamat,
		models.StatusDiproses,
		models.StatusSelesai:
		return true
	default:
		return false
	}
}
