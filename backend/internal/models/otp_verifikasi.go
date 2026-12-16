package models

import "time"

type OTPVerifikasi struct {
	IDOTP          uint      `gorm:"column:id_otp;primaryKey;autoIncrement" json:"id_otp"`
	IDPengguna     uint      `gorm:"column:id_pengguna;not null" json:"id_pengguna"`
	KodeOTP        string    `gorm:"column:kode_otp;size:255;not null" json:"-"`
	Kadaluarsa     time.Time `gorm:"column:kadaluarsa;not null" json:"kadaluarsa"`
	SudahDipakai   bool      `gorm:"column:sudah_dipakai;not null;default:false" json:"sudah_dipakai"`
	PercobaanSalah uint      `gorm:"column:percobaan_salah;not null;default:0" json:"percobaan_salah"`
	CreatedAt      time.Time `gorm:"column:created_at;not null" json:"created_at"`
}

func (OTPVerifikasi) TableName() string {
	return "otp_verifikasi"
}
