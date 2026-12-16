package utils

import (
	"fmt"
	"time"

	"TATA-backend/internal/models"

	"gorm.io/gorm"
)

func GenerateNomorTiket(db *gorm.DB) (string, error) {
	if db == nil {
		return "", gorm.ErrInvalidDB
	}

	tanggal := time.Now().Format("20060102")
	prefix := "TATA-" + tanggal + "-"

	var nomorUrut int64
	err := db.Model(&models.Laporan{}).
		Select("COALESCE(MAX(CAST(SUBSTRING_INDEX(nomor_tiket, '-', -1) AS UNSIGNED)), 0)").
		Where("nomor_tiket LIKE ?", prefix+"%").
		Scan(&nomorUrut).Error
	if err != nil {
		return "", fmt.Errorf("gagal membuat nomor tiket: %w", err)
	}

	return fmt.Sprintf("%s%04d", prefix, nomorUrut+1), nil
}
