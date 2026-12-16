package utils

import (
	"errors"
	"fmt"
	"time"

	"TATA-backend/config"

	"github.com/golang-jwt/jwt/v5"
)

type Claims struct {
	IDPengguna uint   `json:"id_pengguna"`
	Role       string `json:"role"`
	jwt.RegisteredClaims
}

func GenerateToken(idPengguna uint, role string) (string, error) {
	if config.Cfg == nil {
		return "", errors.New("konfigurasi belum dimuat")
	}

	now := time.Now()
	claims := Claims{
		IDPengguna: idPengguna,
		Role:       role,
		RegisteredClaims: jwt.RegisteredClaims{
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(time.Duration(config.Cfg.JWTExpireHours) * time.Hour)),
		},
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString([]byte(config.Cfg.JWTSecret))
}

func ParseToken(tokenString string) (*Claims, error) {
	if config.Cfg == nil {
		return nil, errors.New("konfigurasi belum dimuat")
	}

	claims := &Claims{}
	token, err := jwt.ParseWithClaims(
		tokenString,
		claims,
		func(token *jwt.Token) (any, error) {
			if token.Method != jwt.SigningMethodHS256 {
				return nil, fmt.Errorf("metode penandatanganan token tidak valid")
			}
			return []byte(config.Cfg.JWTSecret), nil
		},
		jwt.WithValidMethods([]string{jwt.SigningMethodHS256.Alg()}),
	)
	if err != nil {
		return nil, err
	}
	if !token.Valid {
		return nil, errors.New("token tidak valid")
	}
	return claims, nil
}
