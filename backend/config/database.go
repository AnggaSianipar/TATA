package config

import (
	"fmt"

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
