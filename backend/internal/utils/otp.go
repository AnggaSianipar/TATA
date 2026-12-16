package utils

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"fmt"
	"math/big"
)

func GenerateOTP() string {
	value, err := rand.Int(rand.Reader, big.NewInt(1000000))
	if err != nil {
		panic(fmt.Errorf("gagal membuat OTP: %w", err))
	}
	return fmt.Sprintf("%06d", value.Int64())
}

func HashOTP(kode string) string {
	hash := sha256.Sum256([]byte(kode))
	return fmt.Sprintf("%x", hash)
}

func CheckOTP(hash, kode string) bool {
	hashMasukan := HashOTP(kode)
	return subtle.ConstantTimeCompare([]byte(hash), []byte(hashMasukan)) == 1
}
