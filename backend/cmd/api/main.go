package main

import (
	"errors"
	"fmt"
	"log"
	"strconv"
	"time"

	"TATA-backend/config"
	"TATA-backend/internal/models"
	"TATA-backend/internal/routes"
	"TATA-backend/internal/utils"

	"gorm.io/gorm"
)

func main() {
	if err := config.Load(); err != nil {
		log.Fatalf("gagal memuat konfigurasi: %v", err)
	}
	if err := config.ConnectDB(); err != nil {
		log.Fatalf("gagal menghubungkan database: %v", err)
	}
	if err := config.MigrateSchema(); err != nil {
		log.Fatalf("gagal memperbarui skema database: %v", err)
	}
	if err := seedAkunAwal(); err != nil {
		log.Fatalf("gagal membuat akun awal: %v", err)
	}
	if err := models.SeedNotifikasiLaporanAktif(config.DB); err != nil {
		log.Fatalf("gagal membuat notifikasi laporan aktif: %v", err)
	}

	router := routes.Setup()
	if err := router.Run(":" + strconv.Itoa(config.Cfg.AppPort)); err != nil {
		log.Fatalf("gagal menjalankan server: %v", err)
	}
}

func seedAkunAwal() error {
	if config.Cfg == nil || config.DB == nil {
		return errors.New("konfigurasi dan koneksi database harus tersedia")
	}

	akunAwal := []struct {
		nama     string
		email    string
		password string
		role     string
	}{
		{
			nama:     "Admin TATA",
			email:    config.Cfg.AdminEmail,
			password: config.Cfg.AdminPassword,
			role:     models.RolAdmin,
		},
		{
			nama:     "Camat Tampahan",
			email:    config.Cfg.CamatEmail,
			password: config.Cfg.CamatPassword,
			role:     models.RolCamat,
		},
	}

	for _, akun := range akunAwal {
		var pengguna models.Pengguna
		err := config.DB.Where("email = ?", akun.email).First(&pengguna).Error
		if err == nil {
			continue
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return fmt.Errorf("gagal memeriksa akun awal: %w", err)
		}

		passwordHash, err := utils.HashPassword(akun.password)
		if err != nil {
			return fmt.Errorf("gagal mengamankan password akun awal: %w", err)
		}

		pengguna = models.Pengguna{
			Nama:       akun.nama,
			Email:      akun.email,
			Password:   passwordHash,
			Role:       akun.role,
			StatusAkun: models.StatusAkunAktif,
			IDDesa:     nil,
			CreatedAt:  time.Now(),
		}
		if err := config.DB.Create(&pengguna).Error; err != nil {
			return fmt.Errorf("gagal menyimpan akun awal: %w", err)
		}
	}

	return nil
}
