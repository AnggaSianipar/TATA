package models

import (
	"time"

	"gorm.io/gorm"
)

const (
	StatusMenungguValidasiFoto  = "menunggu_validasi_foto"
	StatusDitolak               = "ditolak"
	StatusMenungguCekDesa       = "menunggu_cek_desa"
	StatusMenungguTinjauanCamat = "menunggu_tinjauan_camat"
	StatusDiproses              = "diproses"
	StatusSelesai               = "selesai"
)

const (
	TujuanDesa      = "desa"
	TujuanKecamatan = "kecamatan"
)

type JenisKerusakan struct {
	Kode     string `json:"kode"`
	Label    string `json:"label"`
	Kelompok string `json:"kelompok"`
}

var DaftarJenisKerusakan = []JenisKerusakan{
	{Kode: "jalan_berlubang", Label: "Jalan berlubang", Kelompok: "Jalan & Jembatan"},
	{Kode: "jalan_retak", Label: "Jalan retak / aspal terkelupas", Kelompok: "Jalan & Jembatan"},
	{Kode: "jalan_amblas", Label: "Jalan amblas", Kelompok: "Jalan & Jembatan"},
	{Kode: "jalan_longsor", Label: "Badan jalan longsor / terkikis", Kelompok: "Jalan & Jembatan"},
	{Kode: "jalan_rabat_tanah", Label: "Rabat beton / jalan tanah rusak", Kelompok: "Jalan & Jembatan"},
	{Kode: "jembatan_rusak", Label: "Jembatan rusak", Kelompok: "Jalan & Jembatan"},
	{Kode: "gorong_rusak", Label: "Gorong-gorong rusak / tersumbat", Kelompok: "Jalan & Jembatan"},
	{Kode: "pagar_pengaman_rusak", Label: "Rambu / pagar pengaman jalan rusak", Kelompok: "Jalan & Jembatan"},
	{Kode: "drainase_rusak", Label: "Drainase / selokan rusak atau tersumbat", Kelompok: "Drainase & Air"},
	{Kode: "talud_rusak", Label: "Talud / tanggul penahan rusak", Kelompok: "Drainase & Air"},
	{Kode: "irigasi_rusak", Label: "Saluran irigasi rusak", Kelompok: "Drainase & Air"},
	{Kode: "air_bersih_rusak", Label: "Jaringan air bersih rusak", Kelompok: "Drainase & Air"},
	{Kode: "banjir_genangan", Label: "Banjir / genangan air", Kelompok: "Drainase & Air"},
	{Kode: "pju_rusak", Label: "Lampu penerangan jalan rusak / mati", Kelompok: "Fasilitas Umum"},
	{Kode: "kantor_desa_rusak", Label: "Kantor / balai desa rusak", Kelompok: "Fasilitas Umum"},
	{Kode: "sekolah_rusak", Label: "Bangunan sekolah rusak", Kelompok: "Fasilitas Umum"},
	{Kode: "puskesmas_rusak", Label: "Puskesmas / posyandu rusak", Kelompok: "Fasilitas Umum"},
	{Kode: "pasar_rusak", Label: "Pasar rusak", Kelompok: "Fasilitas Umum"},
	{Kode: "balai_warga_rusak", Label: "Balai warga / fasilitas umum rusak", Kelompok: "Fasilitas Umum"},
	{Kode: "mck_rusak", Label: "MCK / toilet umum rusak", Kelompok: "Fasilitas Umum"},
	{Kode: "dermaga_rusak", Label: "Dermaga / tambatan perahu rusak", Kelompok: "Fasilitas Umum"},
	{Kode: "wisata_rusak", Label: "Fasilitas wisata rusak", Kelompok: "Fasilitas Umum"},
	{Kode: "tanah_longsor", Label: "Tanah longsor", Kelompok: "Bencana & Gangguan"},
	{Kode: "pohon_tumbang", Label: "Pohon tumbang menutup jalan", Kelompok: "Bencana & Gangguan"},
	{Kode: "bencana_lainnya", Label: "Dampak bencana alam lainnya", Kelompok: "Bencana & Gangguan"},
	{Kode: "lainnya", Label: "Lainnya (jelaskan di deskripsi)", Kelompok: "Lainnya"},
}

type Laporan struct {
	IDLaporan          uint            `gorm:"column:id_laporan;primaryKey;autoIncrement" json:"id_laporan"`
	NomorTiket         string          `gorm:"column:nomor_tiket;size:32;not null;uniqueIndex" json:"nomor_tiket"`
	IDPengguna         uint            `gorm:"column:id_pengguna;not null;index" json:"id_pengguna"`
	IDDesa             uint            `gorm:"column:id_desa;not null;index" json:"id_desa"`
	JenisKerusakan     string          `gorm:"column:jenis_kerusakan;size:50;not null" json:"jenis_kerusakan"`
	DeskripsiKerusakan string          `gorm:"column:deskripsi_kerusakan;type:text;not null" json:"deskripsi_kerusakan"`
	Latitude           float64         `gorm:"column:latitude;type:decimal(10,7);not null" json:"latitude"`
	Longitude          float64         `gorm:"column:longitude;type:decimal(10,7);not null" json:"longitude"`
	TujuanLaporan      string          `gorm:"column:tujuan_laporan;type:enum('desa','kecamatan');not null" json:"tujuan_laporan"`
	Status             string          `gorm:"column:status;type:enum('menunggu_validasi_foto','ditolak','menunggu_cek_desa','menunggu_tinjauan_camat','diproses','selesai');not null" json:"status"`
	TanggalLaporan     time.Time       `gorm:"column:tanggal_laporan;not null" json:"tanggal_laporan"`
	Pelapor            *Pengguna       `gorm:"foreignKey:IDPengguna;references:IDPengguna" json:"pelapor,omitempty"`
	Desa               *Desa           `gorm:"foreignKey:IDDesa;references:IDDesa" json:"desa,omitempty"`
	Foto               []FotoLaporan   `gorm:"foreignKey:IDLaporan;references:IDLaporan" json:"foto,omitempty"`
	Riwayat            []RiwayatStatus `gorm:"foreignKey:IDLaporan;references:IDLaporan" json:"riwayat,omitempty"`
}

func (Laporan) TableName() string {
	return "laporan"
}

func IsJenisKerusakanValid(kode string) bool {
	for _, jenis := range DaftarJenisKerusakan {
		if jenis.Kode == kode {
			return true
		}
	}
	return false
}

func AmbilDetailLaporan(db *gorm.DB, idLaporan uint) (*Laporan, error) {
	var laporan Laporan
	err := db.
		Preload("Pelapor").
		Preload("Desa").
		Preload("Foto").
		Preload("Riwayat", func(query *gorm.DB) *gorm.DB {
			return query.Order("tanggal_perubahan ASC")
		}).
		Preload("Riwayat.Pengubah").
		First(&laporan, "id_laporan = ?", idLaporan).Error
	if err != nil {
		return nil, err
	}
	return &laporan, nil
}

func UbahStatusLaporan(db *gorm.DB, laporan *Laporan, statusBaru string, idPengubah uint, alasan string) error {
	if db == nil {
		return gorm.ErrInvalidDB
	}
	if laporan == nil {
		return gorm.ErrInvalidData
	}

	err := db.Transaction(func(tx *gorm.DB) error {
		result := tx.Model(&Laporan{}).
			Where("id_laporan = ?", laporan.IDLaporan).
			Update("status", statusBaru)
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return gorm.ErrRecordNotFound
		}

		var nilaiAlasan *string
		if alasan != "" {
			nilaiAlasan = &alasan
		}

		riwayat := RiwayatStatus{
			IDLaporan:        laporan.IDLaporan,
			IDPengguna:       idPengubah,
			Status:           statusBaru,
			Alasan:           nilaiAlasan,
			TanggalPerubahan: time.Now(),
		}
		if err := tx.Create(&riwayat).Error; err != nil {
			return err
		}
		return buatNotifikasiPerubahanLaporan(tx, laporan, statusBaru)
	})
	if err != nil {
		return err
	}

	laporan.Status = statusBaru
	return nil
}

func PernahDiteruskanKeCamat(db *gorm.DB, idLaporan uint) (bool, error) {
	var jumlah int64
	err := db.Model(&RiwayatStatus{}).
		Where("id_laporan = ? AND status = ?", idLaporan, StatusMenungguTinjauanCamat).
		Count(&jumlah).Error
	return jumlah > 0, err
}
