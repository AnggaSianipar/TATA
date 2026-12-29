package models

import "time"

const (
	RolWarga         = "warga"
	RolAdmin         = "admin"
	RolPerangkatDesa = "perangkat_desa"
	RolCamat         = "camat"
)

const (
	StatusAkunBelumVerifikasi = "belum_verifikasi"
	StatusAkunAktif           = "aktif"
	StatusAkunNonaktif        = "nonaktif"
)

type Pengguna struct {
	IDPengguna uint      `gorm:"column:id_pengguna;primaryKey;autoIncrement" json:"id_pengguna"`
	Nama       string    `gorm:"column:nama;size:150;not null" json:"nama"`
	Email      string    `gorm:"column:email;size:255;not null;uniqueIndex" json:"email"`
	Password   string    `gorm:"column:password;size:255;not null" json:"-"`
	NomorHP    string    `gorm:"column:nomor_hp;size:30;not null;default:''" json:"nomor_hp"`
	Role       string    `gorm:"column:role;type:enum('warga','admin','perangkat_desa','camat');not null" json:"role"`
	StatusAkun string    `gorm:"column:status_akun;type:enum('belum_verifikasi','aktif','nonaktif');not null;default:belum_verifikasi" json:"status_akun"`
	IDDesa     *uint     `gorm:"column:id_desa" json:"id_desa"`
	CreatedAt  time.Time `gorm:"column:created_at;not null" json:"created_at"`
	Desa       *Desa     `gorm:"foreignKey:IDDesa;references:IDDesa" json:"desa,omitempty"`
}

func (Pengguna) TableName() string {
	return "pengguna"
}
