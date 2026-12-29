package config

import (
	"fmt"

	"TATA-backend/internal/models"

	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

var DB *gorm.DB

func ConnectDB() error {
	if Cfg == nil {
		return fmt.Errorf("konfigurasi belum dimuat")
	}

	dsn := fmt.Sprintf(
		"%s:%s@tcp(%s:%d)/%s?charset=utf8mb4&parseTime=True&loc=Local",
		Cfg.DBUser,
		Cfg.DBPassword,
		Cfg.DBHost,
		Cfg.DBPort,
		Cfg.DBName,
	)

	db, err := gorm.Open(mysql.Open(dsn), &gorm.Config{})
	if err != nil {
		return fmt.Errorf("gagal terhubung ke database: %w", err)
	}

	DB = db
	return nil
}

func MigrateSchema() error {
	if DB == nil {
		return fmt.Errorf("koneksi database belum tersedia")
	}
	if !DB.Migrator().HasColumn(&models.Pengguna{}, "NomorHP") {
		if err := DB.Migrator().AddColumn(&models.Pengguna{}, "NomorHP"); err != nil {
			return fmt.Errorf("gagal menambahkan nomor HP ke profil: %w", err)
		}
	}
	if err := DB.AutoMigrate(&models.Notifikasi{}); err != nil {
		return fmt.Errorf("gagal menyiapkan tabel notifikasi: %w", err)
	}
	return nil
}
