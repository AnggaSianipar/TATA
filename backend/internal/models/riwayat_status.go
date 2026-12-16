package models

import "time"

type RiwayatStatus struct {
	IDRiwayat        uint      `gorm:"column:id_riwayat;primaryKey;autoIncrement" json:"id_riwayat"`
	IDLaporan        uint      `gorm:"column:id_laporan;not null;index" json:"id_laporan"`
	IDPengguna       uint      `gorm:"column:id_pengguna;not null" json:"id_pengguna"`
	Status           string    `gorm:"column:status;size:50;not null" json:"status"`
	Alasan           *string   `gorm:"column:alasan;type:text" json:"alasan"`
	TanggalPerubahan time.Time `gorm:"column:tanggal_perubahan;not null" json:"tanggal_perubahan"`
	Pengubah         *Pengguna `gorm:"foreignKey:IDPengguna;references:IDPengguna" json:"pengubah,omitempty"`
}

func (RiwayatStatus) TableName() string {
	return "riwayat_status"
}
