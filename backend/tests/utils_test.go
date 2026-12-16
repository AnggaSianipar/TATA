package tests

import (
	"fmt"
	"regexp"
	"testing"
	"time"

	"TATA-backend/config"
	"TATA-backend/internal/models"
	"TATA-backend/internal/utils"

	"github.com/stretchr/testify/require"
)

func TestPasswordAndOTPUtilities(t *testing.T) {
	passwordHash, err := utils.HashPassword("password-123")
	require.NoError(t, err)
	require.NotEqual(t, "password-123", passwordHash)
	require.True(t, utils.CheckPassword(passwordHash, "password-123"))
	require.False(t, utils.CheckPassword(passwordHash, "password-salah"))

	kode := utils.GenerateOTP()
	require.Regexp(t, regexp.MustCompile(`^[0-9]{6}$`), kode)

	otpHash := utils.HashOTP(kode)
	require.NotEqual(t, kode, otpHash)
	require.True(t, utils.CheckOTP(otpHash, kode))
	require.False(t, utils.CheckOTP(otpHash, "000000"))
}

func TestGenerateAndParseToken(t *testing.T) {
	tokenString, err := utils.GenerateToken(42, models.RolWarga)
	require.NoError(t, err)

	claims, err := utils.ParseToken(tokenString)
	require.NoError(t, err)
	require.Equal(t, uint(42), claims.IDPengguna)
	require.Equal(t, models.RolWarga, claims.Role)

	_, err = utils.ParseToken("token-tidak-valid")
	require.Error(t, err)
}

func TestGenerateNomorTiket(t *testing.T) {
	prepareTest(t)

	nomor, err := utils.GenerateNomorTiket(config.DB)
	require.NoError(t, err)
	require.Regexp(t, regexp.MustCompile(`^TATA-[0-9]{8}-[0-9]{4}$`), nomor)

	now := time.Now().Format("20060102")
	pengguna, _ := createTestUser(t, models.RolWarga, models.StatusAkunAktif, desaIDPointer(testDesaID(t)))
	laporan := createTestReport(t, pengguna.IDPengguna, testDesaID(t), models.StatusMenungguValidasiFoto)
	laporan.NomorTiket = fmt.Sprintf("TATA-%s-0001", now)
	require.NoError(t, config.DB.Model(&laporan).Update("nomor_tiket", laporan.NomorTiket).Error)

	nomorBerikutnya, err := utils.GenerateNomorTiket(config.DB)
	require.NoError(t, err)
	require.Equal(t, fmt.Sprintf("TATA-%s-0002", now), nomorBerikutnya)
}

func desaIDPointer(id uint) *uint {
	return &id
}
