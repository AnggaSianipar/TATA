package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"

	"github.com/joho/godotenv"
)

type Config struct {
	AppPort          int
	DBHost           string
	DBPort           int
	DBUser           string
	DBPassword       string
	DBName           string
	JWTSecret        string
	JWTExpireHours   int
	SMTPHost         string
	SMTPPort         int
	SMTPUser         string
	SMTPPassword     string
	SMTPFrom         string
	OTPExpireMinutes int
	OTPDevMode       bool
	UploadDir        string
	MaxUploadMB      int
	CORSOrigin       string
	AdminEmail       string
	AdminPassword    string
	CamatEmail       string
	CamatPassword    string
	GoogleClientID   string
}

var Cfg *Config

func Load() error {
	if err := godotenv.Load(); err != nil && !os.IsNotExist(err) {
		return fmt.Errorf("gagal membaca .env: %w", err)
	}

	requiredString := func(name string, allowEmpty bool) (string, error) {
		value, exists := os.LookupEnv(name)
		if !exists {
			return "", fmt.Errorf("variabel wajib %s belum diisi", name)
		}
		if !allowEmpty && strings.TrimSpace(value) == "" {
			return "", fmt.Errorf("variabel wajib %s tidak boleh kosong", name)
		}
		return value, nil
	}

	optionalString := func(name, fallback string) string {
		value, exists := os.LookupEnv(name)
		if !exists {
			return fallback
		}
		return value
	}

	readInt := func(name string, fallback int, required bool) (int, error) {
		raw, exists := os.LookupEnv(name)
		if !exists {
			if required {
				return 0, fmt.Errorf("variabel wajib %s belum diisi", name)
			}
			return fallback, nil
		}

		value, err := strconv.Atoi(raw)
		if err != nil {
			return 0, fmt.Errorf("variabel %s harus berupa bilangan bulat", name)
		}
		return value, nil
	}

	readPositiveInt := func(name string, fallback int, required bool) (int, error) {
		value, err := readInt(name, fallback, required)
		if err != nil {
			return 0, err
		}
		if value <= 0 {
			return 0, fmt.Errorf("variabel %s harus lebih besar dari 0", name)
		}
		return value, nil
	}

	appPort, err := readPositiveInt("APP_PORT", 8080, false)
	if err != nil {
		return err
	}
	if appPort > 65535 {
		return fmt.Errorf("variabel APP_PORT tidak boleh lebih besar dari 65535")
	}

	dbHost, err := requiredString("DB_HOST", false)
	if err != nil {
		return err
	}
	dbPort, err := readPositiveInt("DB_PORT", 0, true)
	if err != nil {
		return err
	}
	if dbPort > 65535 {
		return fmt.Errorf("variabel DB_PORT tidak boleh lebih besar dari 65535")
	}
	dbUser, err := requiredString("DB_USER", false)
	if err != nil {
		return err
	}
	dbPassword, err := requiredString("DB_PASSWORD", true)
	if err != nil {
		return err
	}
	dbName, err := requiredString("DB_NAME", false)
	if err != nil {
		return err
	}
	jwtSecret, err := requiredString("JWT_SECRET", false)
	if err != nil {
		return err
	}
	jwtExpireHours, err := readPositiveInt("JWT_EXPIRE_HOURS", 24, false)
	if err != nil {
		return err
	}
	otpExpireMinutes, err := readPositiveInt("OTP_EXPIRE_MINUTES", 10, false)
	if err != nil {
		return err
	}
	maxUploadMB, err := readPositiveInt("MAX_UPLOAD_MB", 5, false)
	if err != nil {
		return err
	}

	otpDevMode := false
	if raw, exists := os.LookupEnv("OTP_DEV_MODE"); exists {
		otpDevMode, err = strconv.ParseBool(raw)
		if err != nil {
			return fmt.Errorf("variabel OTP_DEV_MODE harus true atau false")
		}
	}

	smtpHost := optionalString("SMTP_HOST", "smtp.gmail.com")
	smtpPort, err := readPositiveInt("SMTP_PORT", 587, false)
	if err != nil {
		return err
	}
	if smtpPort > 65535 {
		return fmt.Errorf("variabel SMTP_PORT tidak boleh lebih besar dari 65535")
	}

	smtpUser := optionalString("SMTP_USER", "")
	smtpPassword := optionalString("SMTP_PASSWORD", "")
	smtpFrom := optionalString("SMTP_FROM", "")
	if !otpDevMode {
		if smtpUser, err = requiredString("SMTP_USER", false); err != nil {
			return err
		}
		if smtpPassword, err = requiredString("SMTP_PASSWORD", false); err != nil {
			return err
		}
		if smtpFrom, err = requiredString("SMTP_FROM", false); err != nil {
			return err
		}
	}

	adminEmail, err := requiredString("ADMIN_EMAIL", false)
	if err != nil {
		return err
	}
	adminPassword, err := requiredString("ADMIN_PASSWORD", false)
	if err != nil {
		return err
	}
	camatEmail, err := requiredString("CAMAT_EMAIL", false)
	if err != nil {
		return err
	}
	camatPassword, err := requiredString("CAMAT_PASSWORD", false)
	if err != nil {
		return err
	}

	Cfg = &Config{
		AppPort:          appPort,
		DBHost:           dbHost,
		DBPort:           dbPort,
		DBUser:           dbUser,
		DBPassword:       dbPassword,
		DBName:           dbName,
		JWTSecret:        jwtSecret,
		JWTExpireHours:   jwtExpireHours,
		SMTPHost:         smtpHost,
		SMTPPort:         smtpPort,
		SMTPUser:         smtpUser,
		SMTPPassword:     smtpPassword,
		SMTPFrom:         smtpFrom,
		OTPExpireMinutes: otpExpireMinutes,
		OTPDevMode:       otpDevMode,
		UploadDir:        optionalString("UPLOAD_DIR", "uploads"),
		MaxUploadMB:      maxUploadMB,
		CORSOrigin:       optionalString("CORS_ORIGIN", "http://localhost:3000"),
		AdminEmail:       adminEmail,
		AdminPassword:    adminPassword,
		CamatEmail:       camatEmail,
		CamatPassword:    camatPassword,
		GoogleClientID:   optionalString("GOOGLE_CLIENT_ID", ""),
	}
	return nil
}
