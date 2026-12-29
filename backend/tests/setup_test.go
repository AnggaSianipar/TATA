package tests

import (
	"fmt"
	"io"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"TATA-backend/config"
	"TATA-backend/internal/models"
	"TATA-backend/internal/routes"
	"TATA-backend/internal/utils"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
	"github.com/stretchr/testify/require"
)

var testRouter *gin.Engine
var testUserSequence atomic.Uint64

func TestMain(m *testing.M) {
	if err := setupTestEnvironment(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}

	if err := clearTestData(); err != nil {
		fmt.Fprintln(os.Stderr, "gagal membersihkan database tes:", err)
		os.Exit(1)
	}

	exitCode := m.Run()

	if err := clearTestData(); err != nil {
		fmt.Fprintln(os.Stderr, "gagal membersihkan database tes:", err)
		exitCode = 1
	}
	os.Exit(exitCode)
}

func setupTestEnvironment() error {
	_ = godotenv.Load(filepath.Join("..", ".env"))

	testDBName := strings.TrimSpace(os.Getenv("TEST_DB_NAME"))
	if testDBName == "" {
		return fmt.Errorf("TEST_DB_NAME wajib berisi nama database khusus tes")
	}
	if !strings.HasSuffix(strings.ToLower(testDBName), "_test") {
		return fmt.Errorf("TEST_DB_NAME harus diakhiri _test agar database non-tes tidak terhapus")
	}
	if err := os.Setenv("DB_NAME", testDBName); err != nil {
		return fmt.Errorf("gagal mengatur database tes")
	}

	setTestDefault := func(name, value string) error {
		if strings.TrimSpace(os.Getenv(name)) != "" {
			return nil
		}
		return os.Setenv(name, value)
	}
	for name, value := range map[string]string{
		"JWT_SECRET":     "secret-khusus-pengujian",
		"ADMIN_EMAIL":    "admin-test@example.com",
		"ADMIN_PASSWORD": "admin-test-password",
		"CAMAT_EMAIL":    "camat-test@example.com",
		"CAMAT_PASSWORD": "camat-test-password",
		"OTP_DEV_MODE":   "true",
	} {
		if err := setTestDefault(name, value); err != nil {
			return fmt.Errorf("gagal menyiapkan konfigurasi tes")
		}
	}

	if err := config.Load(); err != nil {
		return fmt.Errorf("konfigurasi tes tidak valid: %w", err)
	}
	if err := config.ConnectDB(); err != nil {
		return fmt.Errorf("gagal terhubung ke database tes: %w", err)
	}

	schema, err := os.ReadFile(filepath.Join("..", "database", "schema.sql"))
	if err != nil {
		return fmt.Errorf("gagal membaca skema database tes: %w", err)
	}
	if err := jalankanPernyataanSQL(string(schema)); err != nil {
		return fmt.Errorf("gagal menyiapkan skema database tes: %w", err)
	}
	if err := config.MigrateSchema(); err != nil {
		return fmt.Errorf("gagal memperbarui skema database tes: %w", err)
	}

	seed, err := os.ReadFile(filepath.Join("..", "database", "seed.sql"))
	if err != nil {
		return fmt.Errorf("gagal membaca data desa untuk tes: %w", err)
	}
	if err := jalankanPernyataanSQL(string(seed)); err != nil {
		return fmt.Errorf("gagal menyiapkan data desa untuk tes: %w", err)
	}
	if err := models.SeedNotifikasiLaporanAktif(config.DB); err != nil {
		return fmt.Errorf("gagal menyiapkan notifikasi laporan tes: %w", err)
	}

	gin.SetMode(gin.TestMode)
	testRouter = routes.Setup()
	return nil
}

func jalankanPernyataanSQL(script string) error {
	for _, statement := range strings.Split(script, ";") {
		statement = strings.TrimSpace(statement)
		if statement == "" {
			continue
		}
		if err := config.DB.Exec(statement).Error; err != nil {
			return err
		}
	}
	return nil
}

func clearTestData() error {
	for _, table := range []string{
		"notifikasi",
		"otp_verifikasi",
		"riwayat_status",
		"foto_laporan",
		"laporan",
		"pengguna",
	} {
		if err := config.DB.Exec("DELETE FROM " + table).Error; err != nil {
			return err
		}
	}
	return nil
}

func prepareTest(t *testing.T) {
	t.Helper()
	require.NoError(t, clearTestData())
}

func kirimRequest(method, path string, body io.Reader, token string) *httptest.ResponseRecorder {
	request := httptest.NewRequest(method, path, body)
	if body != nil {
		request.Header.Set("Content-Type", "application/json")
	}
	if token != "" {
		request.Header.Set("Authorization", "Bearer "+token)
	}
	response := httptest.NewRecorder()
	testRouter.ServeHTTP(response, request)
	return response
}

func createTestUser(t *testing.T, role, status string, idDesa *uint) (models.Pengguna, string) {
	t.Helper()

	plainPassword := "test-password-123"
	passwordHash, err := utils.HashPassword(plainPassword)
	require.NoError(t, err)

	pengguna := models.Pengguna{
		Nama:       "Pengguna Tes",
		Email:      fmt.Sprintf("pengguna-%d@example.com", testUserSequence.Add(1)),
		Password:   passwordHash,
		Role:       role,
		StatusAkun: status,
		IDDesa:     idDesa,
		CreatedAt:  time.Now(),
	}
	require.NoError(t, config.DB.Create(&pengguna).Error)
	return pengguna, plainPassword
}

func tokenTestUser(t *testing.T, pengguna models.Pengguna) string {
	t.Helper()
	token, err := utils.GenerateToken(pengguna.IDPengguna, pengguna.Role)
	require.NoError(t, err)
	return token
}

func testDesaID(t *testing.T) uint {
	t.Helper()
	var desa models.Desa
	require.NoError(t, config.DB.Order("id_desa ASC").First(&desa).Error)
	return desa.IDDesa
}

func createTestReport(t *testing.T, ownerID, desaID uint, status string) models.Laporan {
	t.Helper()

	laporan := models.Laporan{
		NomorTiket:         fmt.Sprintf("TATA-TEST-%d", testUserSequence.Add(1)),
		IDPengguna:         ownerID,
		IDDesa:             desaID,
		JenisKerusakan:     "jalan_berlubang",
		DeskripsiKerusakan: "Kerusakan jalan untuk pengujian",
		Latitude:           -2.2500000,
		Longitude:          99.1000000,
		TujuanLaporan:      models.TujuanDesa,
		Status:             status,
		TanggalLaporan:     time.Now(),
	}
	require.NoError(t, config.DB.Create(&laporan).Error)
	return laporan
}

func assertJSONStatus(t *testing.T, response *httptest.ResponseRecorder, want string) {
	t.Helper()
	require.Contains(t, response.Body.String(), `"status":"`+want+`"`)
}
