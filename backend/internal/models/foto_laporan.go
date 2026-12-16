package models

import "time"

const (
	ValidasiMenunggu = "menunggu"
	ValidasiValid    = "valid"
	ValidasiDitolak  = "ditolak"
)

type FotoLaporan struct {
	IDFoto         uint       `gorm:"column:id_foto;primaryKey;autoIncrement" json:"id_foto"`
	IDLaporan      uint       `gorm:"column:id_laporan;not null" json:"id_laporan"`
	PathFoto       string     `gorm:"column:path_foto;size:255;not null" json:"path_foto"`
	StatusValidasi string     `gorm:"column:status_validasi;type:enum('menunggu','valid','ditolak');not null;default:menunggu" json:"status_validasi"`
	IDAdmin        *uint      `gorm:"column:id_admin" json:"id_admin"`
	TglValidasi    *time.Time `gorm:"column:tgl_validasi" json:"tgl_validasi"`
}

func (FotoLaporan) TableName() string {
	return "foto_laporan"
}
