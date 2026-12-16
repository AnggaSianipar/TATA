package utils

import (
	"errors"
	"fmt"
	"html"
	"log"

	"TATA-backend/config"

	"gopkg.in/gomail.v2"
)

func SendOTPEmail(toEmail, nama, kode string) error {
	if config.Cfg == nil {
		return errors.New("konfigurasi belum dimuat")
	}
	if config.Cfg.OTPDevMode {
		log.Printf("OTP mode pengembangan: %s", kode)
		return nil
	}
	if config.Cfg.SMTPUser == "" || config.Cfg.SMTPPassword == "" || config.Cfg.SMTPFrom == "" {
		return errors.New("konfigurasi SMTP belum lengkap")
	}

	pesan := gomail.NewMessage()
	pesan.SetHeader("From", config.Cfg.SMTPFrom)
	pesan.SetHeader("To", toEmail)
	pesan.SetHeader("Subject", "Kode verifikasi akun TATA")
	pesan.SetBody(
		"text/html",
		fmt.Sprintf(
			"<p>Halo %s,</p><p>Kode verifikasi akun TATA Anda adalah <strong>%s</strong>.</p><p>Kode ini bersifat pribadi.</p>",
			html.EscapeString(nama),
			html.EscapeString(kode),
		),
	)

	dialer := gomail.NewDialer(
		config.Cfg.SMTPHost,
		config.Cfg.SMTPPort,
		config.Cfg.SMTPUser,
		config.Cfg.SMTPPassword,
	)
	if err := dialer.DialAndSend(pesan); err != nil {
		return fmt.Errorf("gagal mengirim email OTP: %w", err)
	}
	return nil
}
