package middleware

import (
	"errors"
	"net/http"
	"strings"

	"TATA-backend/config"
	"TATA-backend/internal/models"
	"TATA-backend/internal/utils"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

const (
	contextIDPengguna = "id_pengguna"
	contextRole       = "role"
)

func AuthRequired() gin.HandlerFunc {
	return func(c *gin.Context) {
		header := c.GetHeader("Authorization")
		parts := strings.Fields(header)
		if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") {
			utils.Error(c, http.StatusUnauthorized, "Token autentikasi tidak ditemukan")
			c.Abort()
			return
		}

		claims, err := utils.ParseToken(parts[1])
		if err != nil {
			utils.Error(c, http.StatusUnauthorized, "Token autentikasi tidak valid atau kedaluwarsa")
			c.Abort()
			return
		}
		if config.DB == nil {
			utils.Error(c, http.StatusInternalServerError, "Koneksi database belum tersedia")
			c.Abort()
			return
		}

		var pengguna models.Pengguna
		err = config.DB.
			Select("id_pengguna", "status_akun").
			First(&pengguna, "id_pengguna = ?", claims.IDPengguna).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			utils.Error(c, http.StatusUnauthorized, "Akun tidak ditemukan")
			c.Abort()
			return
		}
		if err != nil {
			utils.Error(c, http.StatusInternalServerError, "Gagal memeriksa status akun")
			c.Abort()
			return
		}
		if pengguna.StatusAkun != models.StatusAkunAktif {
			utils.Error(c, http.StatusForbidden, "Akun tidak aktif")
			c.Abort()
			return
		}

		c.Set(contextIDPengguna, claims.IDPengguna)
		c.Set(contextRole, claims.Role)
		c.Next()
	}
}

func IDPenggunaDariContext(c *gin.Context) uint {
	value, exists := c.Get(contextIDPengguna)
	if !exists {
		return 0
	}
	idPengguna, ok := value.(uint)
	if !ok {
		return 0
	}
	return idPengguna
}

func RoleDariContext(c *gin.Context) string {
	value, exists := c.Get(contextRole)
	if !exists {
		return ""
	}
	role, ok := value.(string)
	if !ok {
		return ""
	}
	return role
}
