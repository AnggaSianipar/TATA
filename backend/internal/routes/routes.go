package routes

import (
	"net/http"

	"TATA-backend/config"
	"TATA-backend/internal/handlers"
	"TATA-backend/internal/middleware"
	"TATA-backend/internal/models"
	"TATA-backend/internal/utils"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

func Setup() *gin.Engine {
	router := gin.New()
	router.Use(
		gin.Logger(),
		gin.Recovery(),
		cors.New(cors.Config{
			AllowOrigins:     []string{config.Cfg.CORSOrigin},
			AllowMethods:     []string{http.MethodGet, http.MethodPost, http.MethodPatch, http.MethodOptions},
			AllowHeaders:     []string{"Authorization", "Content-Type"},
			AllowCredentials: true,
		}),
	)
	router.Static("/uploads", config.Cfg.UploadDir)

	api := router.Group("/api")
	api.GET("/health", func(c *gin.Context) {
		utils.Success(c, http.StatusOK, "Server aktif", gin.H{"status": "ok"})
	})
	api.GET("/desa", handlers.DaftarDesa)
	api.GET("/jenis-kerusakan", handlers.DaftarJenisKerusakanHandler)

	auth := api.Group("/auth")
	auth.POST("/registrasi", handlers.Registrasi)
	auth.POST("/verifikasi-otp", handlers.VerifikasiOTP)
	auth.POST("/kirim-ulang-otp", handlers.KirimUlangOTP)
	auth.POST("/login", handlers.Login)
	auth.POST("/google", handlers.LoginGoogle)
	auth.GET("/me", middleware.AuthRequired(), handlers.Me)
	auth.PATCH("/me", middleware.AuthRequired(), handlers.UbahProfil)

	notifikasi := api.Group("/notifikasi")
	notifikasi.Use(middleware.AuthRequired())
	notifikasi.GET("", handlers.DaftarNotifikasi)
	notifikasi.PATCH("/dibaca-semua", handlers.TandaiSemuaNotifikasiDibaca)
	notifikasi.PATCH("/:id/dibaca", handlers.TandaiNotifikasiDibaca)

	laporan := api.Group("/laporan")
	laporan.Use(middleware.AuthRequired(), middleware.RoleRequired(models.RolWarga))
	laporan.POST("", handlers.BuatLaporan)
	laporan.GET("", handlers.DaftarLaporanWarga)
	laporan.GET("/:id", handlers.DetailLaporanWarga)

	admin := api.Group("/admin")
	admin.Use(middleware.AuthRequired(), middleware.RoleRequired(models.RolAdmin))
	admin.GET("/laporan", handlers.DaftarLaporanAdmin)
	admin.GET("/laporan/:id", handlers.DetailLaporanAdmin)
	admin.PATCH("/laporan/:id/validasi-foto", handlers.ValidasiFotoAdmin)
	admin.GET("/pengguna", handlers.DaftarPenggunaAdmin)
	admin.POST("/pengguna", handlers.BuatPenggunaAdmin)
	admin.PATCH("/pengguna/:id/status", handlers.UbahStatusPenggunaAdmin)

	desa := api.Group("/petugas-desa")
	desa.Use(middleware.AuthRequired(), middleware.RoleRequired(models.RolPerangkatDesa))
	desa.GET("/laporan", handlers.DaftarLaporanDesa)
	desa.GET("/laporan/:id", handlers.DetailLaporanDesa)
	desa.PATCH("/laporan/:id/verifikasi", handlers.VerifikasiLaporanDesa)
	desa.PATCH("/laporan/:id/status", handlers.UbahStatusLaporanDesa)

	camat := api.Group("/camat")
	camat.Use(middleware.AuthRequired(), middleware.RoleRequired(models.RolCamat))
	camat.GET("/laporan", handlers.DaftarLaporanCamat)
	camat.GET("/laporan/:id", handlers.DetailLaporanCamat)
	camat.PATCH("/laporan/:id/status", handlers.UbahStatusLaporanCamat)

	return router
}
