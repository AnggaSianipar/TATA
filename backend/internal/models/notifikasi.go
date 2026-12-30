package models

import (
	"fmt"
	"time"

	"gorm.io/gorm"
)

type Notifikasi struct {
	IDNotifikasi uint      `gorm:"column:id_notifikasi;type:int unsigned;primaryKey;autoIncrement" json:"id_notifikasi"`
	IDPengguna   uint      `gorm:"column:id_pengguna;type:int unsigned;not null" json:"id_pengguna"`
	IDLaporan    uint      `gorm:"column:id_laporan;type:int unsigned;not null" json:"id_laporan"`
	Judul        string    `gorm:"column:judul;size:180;not null" json:"judul"`
	Pesan        string    `gorm:"column:pesan;type:text;not null" json:"pesan"`
	SudahDibaca  bool      `gorm:"column:sudah_dibaca;not null;default:false" json:"sudah_dibaca"`
	CreatedAt    time.Time `gorm:"column:created_at;not null" json:"created_at"`
	Laporan      *Laporan  `gorm:"foreignKey:IDLaporan;references:IDLaporan" json:"laporan,omitempty"`
}

func (Notifikasi) TableName() string {
	return "notifikasi"
}

func BuatNotifikasiLaporanBaru(db *gorm.DB, laporan *Laporan) error {
	if db == nil || laporan == nil {
		return gorm.ErrInvalidData
	}

	var idPengguna []uint
	if err := db.Model(&Pengguna{}).
		Where("role = ? AND status_akun = ?", RolAdmin, StatusAkunAktif).
		Pluck("id_pengguna", &idPengguna).Error; err != nil {
		return err
	}

	return simpanNotifikasi(db, idPengguna, laporan, "Laporan baru "+laporan.NomorTiket,
		"Laporan baru menunggu validasi admin untuk desa yang dipilih.")
}

func BuatNotifikasiLaporanTertunda(db *gorm.DB, pengguna *Pengguna) error {
	if db == nil || pengguna == nil {
		return gorm.ErrInvalidData
	}

	query := db.Model(&Laporan{})
	switch pengguna.Role {
	case RolAdmin:
		query = query.Where("status = ?", StatusMenungguValidasiFoto)
	case RolPerangkatDesa:
		if pengguna.IDDesa == nil {
			return nil
		}
		pernahDiteruskan := db.Model(&RiwayatStatus{}).
			Select("id_laporan").
			Where("status = ?", StatusMenungguTinjauanCamat)
		query = query.
			Where("id_desa = ? AND status IN ?", *pengguna.IDDesa, []string{StatusMenungguCekDesa, StatusDiproses}).
			Where("id_laporan NOT IN (?)", pernahDiteruskan)
	case RolCamat:
		pernahDiteruskan := db.Model(&RiwayatStatus{}).
			Select("id_laporan").
			Where("status = ?", StatusMenungguTinjauanCamat)
		query = query.Where(
			"id_laporan IN (?) AND status IN ?",
			pernahDiteruskan,
			[]string{StatusMenungguTinjauanCamat, StatusDiproses},
		)
	case RolWarga:
		query = query.Where("id_pengguna = ? AND status <> ?", pengguna.IDPengguna, StatusMenungguValidasiFoto)
	default:
		return nil
	}

	var laporan []Laporan
	if err := query.Order("tanggal_laporan DESC").Find(&laporan).Error; err != nil {
		return err
	}
	for i := range laporan {
		judul, pesan := teksNotifikasiTertunda(pengguna.Role, &laporan[i])
		if err := simpanNotifikasi(db, []uint{pengguna.IDPengguna}, &laporan[i], judul, pesan); err != nil {
			return err
		}
	}
	return nil
}

func SeedNotifikasiLaporanAktif(db *gorm.DB) error {
	if db == nil {
		return gorm.ErrInvalidDB
	}

	var jumlah int64
	if err := db.Model(&Notifikasi{}).Count(&jumlah).Error; err != nil {
		return err
	}
	if jumlah > 0 {
		return nil
	}

	var pengguna []Pengguna
	if err := db.Where("status_akun = ?", StatusAkunAktif).Find(&pengguna).Error; err != nil {
		return err
	}
	for i := range pengguna {
		if err := BuatNotifikasiLaporanTertunda(db, &pengguna[i]); err != nil {
			return err
		}
	}
	return nil
}

func buatNotifikasiPerubahanLaporan(db *gorm.DB, laporan *Laporan, status string) error {
	judulWarga := fmt.Sprintf("Status laporan %s diperbarui", laporan.NomorTiket)
	pesanWarga := fmt.Sprintf("Status laporan Anda sekarang: %s.", labelStatusNotifikasi(status))
	if err := simpanNotifikasi(db, []uint{laporan.IDPengguna}, laporan, judulWarga, pesanWarga); err != nil {
		return err
	}

	switch status {
	case StatusMenungguCekDesa:
		var petugas []uint
		if err := db.Model(&Pengguna{}).
			Where("role = ? AND status_akun = ? AND id_desa = ?",
				RolPerangkatDesa, StatusAkunAktif, laporan.IDDesa).
			Pluck("id_pengguna", &petugas).Error; err != nil {
			return err
		}
		judul := fmt.Sprintf("Laporan %s menunggu pemeriksaan desa", laporan.NomorTiket)
		return simpanNotifikasi(db, petugas, laporan, judul,
			"Laporan baru telah divalidasi admin dan menunggu pemeriksaan perangkat desa.")
	case StatusMenungguTinjauanCamat:
		var camat []uint
		if err := db.Model(&Pengguna{}).
			Where("role = ? AND status_akun = ?", RolCamat, StatusAkunAktif).
			Pluck("id_pengguna", &camat).Error; err != nil {
			return err
		}
		judul := fmt.Sprintf("Eskalasi %s diteruskan ke kecamatan", laporan.NomorTiket)
		return simpanNotifikasi(db, camat, laporan, judul,
			"Perangkat desa meneruskan laporan untuk ditindaklanjuti di tingkat kecamatan.")
	}

	return nil
}

func teksNotifikasiTertunda(role string, laporan *Laporan) (string, string) {
	switch role {
	case RolAdmin:
		return "Laporan baru " + laporan.NomorTiket,
			"Laporan menunggu validasi foto oleh admin."
	case RolPerangkatDesa:
		if laporan.Status == StatusDiproses {
			return "Laporan " + laporan.NomorTiket + " sedang ditangani desa",
				"Penanganan laporan oleh perangkat desa masih berlangsung."
		}
		return "Laporan " + laporan.NomorTiket + " menunggu pemeriksaan desa",
			"Laporan menunggu pemeriksaan perangkat desa."
	case RolCamat:
		if laporan.Status == StatusDiproses {
			return "Laporan " + laporan.NomorTiket + " sedang ditangani kecamatan",
				"Penanganan laporan oleh pihak kecamatan masih berlangsung."
		}
		return "Eskalasi " + laporan.NomorTiket + " menunggu tindak lanjut",
			"Laporan yang diteruskan desa menunggu tindak lanjut kecamatan."
	default:
		return fmt.Sprintf("Status laporan %s diperbarui", laporan.NomorTiket),
			fmt.Sprintf("Status laporan Anda sekarang: %s.", labelStatusNotifikasi(laporan.Status))
	}
}

func labelStatusNotifikasi(status string) string {
	switch status {
	case StatusDitolak:
		return "ditolak"
	case StatusMenungguCekDesa:
		return "menunggu pemeriksaan desa"
	case StatusMenungguTinjauanCamat:
		return "diteruskan ke camat"
	case StatusDiproses:
		return "sedang diproses"
	case StatusSelesai:
		return "selesai diperbaiki"
	default:
		return status
	}
}

func simpanNotifikasi(
	db *gorm.DB,
	idPengguna []uint,
	laporan *Laporan,
	judul string,
	pesan string,
) error {
	if len(idPengguna) == 0 {
		return nil
	}

	unik := make(map[uint]struct{}, len(idPengguna))
	notifikasi := make([]Notifikasi, 0, len(idPengguna))
	for _, id := range idPengguna {
		if id == 0 {
			continue
		}
		if _, ada := unik[id]; ada {
			continue
		}
		unik[id] = struct{}{}
		notifikasi = append(notifikasi, Notifikasi{
			IDPengguna: id,
			IDLaporan:  laporan.IDLaporan,
			Judul:      judul,
			Pesan:      pesan,
			CreatedAt:  time.Now(),
		})
	}
	if len(notifikasi) == 0 {
		return nil
	}
	return db.Create(&notifikasi).Error
}
