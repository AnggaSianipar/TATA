package middleware

import (
	"net/http"

	"TATA-backend/internal/utils"

	"github.com/gin-gonic/gin"
)

func RoleRequired(roles ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		role := RoleDariContext(c)
		if role == "" {
			utils.Error(c, http.StatusUnauthorized, "Autentikasi diperlukan")
			c.Abort()
			return
		}

		for _, roleDiizinkan := range roles {
			if role == roleDiizinkan {
				c.Next()
				return
			}
		}

		utils.Error(c, http.StatusForbidden, "Anda tidak memiliki akses")
		c.Abort()
	}
}
