package tests

import (
	"bytes"
	"encoding/json"
	"net/http"
	"testing"

	"TATA-backend/config"
	"TATA-backend/internal/models"
	"TATA-backend/internal/utils"

	"github.com/stretchr/testify/require"
)

func TestLoginDanMe(t *testing.T) {
	prepareTest(t)

	pengguna, password := createTestUser(t, models.RolWarga, models.StatusAkunAktif, desaIDPointer(testDesaID(t)))
	payload, err := json.Marshal(map[string]string{
		"email":    pengguna.Email,
		"password": password,
	})
	require.NoError(t, err)

	response := kirimRequest(http.MethodPost, "/api/auth/login", bytes.NewReader(payload), "")
	require.Equal(t, http.StatusOK, response.Code)
	assertJSONStatus(t, response, "success")

	var login struct {
		Data struct {
			Token string `json:"token"`
		} `json:"data"`
	}
	require.NoError(t, json.Unmarshal(response.Body.Bytes(), &login))
	require.NotEmpty(t, login.Data.Token)

	responseMe := kirimRequest(http.MethodGet, "/api/auth/me", nil, login.Data.Token)
	require.Equal(t, http.StatusOK, responseMe.Code)
	assertJSONStatus(t, responseMe, "success")
	require.NotContains(t, responseMe.Body.String(), pengguna.Password)
}

func TestLoginMenolakAkunNonaktifDanPasswordSalah(t *testing.T) {
	prepareTest(t)

	pengguna, password := createTestUser(t, models.RolWarga, models.StatusAkunNonaktif, desaIDPointer(testDesaID(t)))
	payload, err := json.Marshal(map[string]string{
		"email":    pengguna.Email,
		"password": password,
	})
	require.NoError(t, err)

	response := kirimRequest(http.MethodPost, "/api/auth/login", bytes.NewReader(payload), "")
	require.Equal(t, http.StatusForbidden, response.Code)
	require.Contains(t, response.Body.String(), "Akun dinonaktifkan oleh admin")

	payload, err = json.Marshal(map[string]string{
		"email":    pengguna.Email,
		"password": "password-salah",
	})
	require.NoError(t, err)

	response = kirimRequest(http.MethodPost, "/api/auth/login", bytes.NewReader(payload), "")
	require.Equal(t, http.StatusUnauthorized, response.Code)
	require.Contains(t, response.Body.String(), "Email atau password salah")
}

func TestRegistrasiMenolakPasswordPendek(t *testing.T) {
	prepareTest(t)

	payload := []byte(`{
        "nama":"Warga Tes",
        "email":"warga@example.com",
        "password":"pendek",
        "id_desa":1
    }`)
	response := kirimRequest(http.MethodPost, "/api/auth/registrasi", bytes.NewReader(payload), "")
	require.Equal(t, http.StatusBadRequest, response.Code)
	assertJSONStatus(t, response, "error")

	var jumlah int64
	require.NoError(t, config.DB.Model(&models.Pengguna{}).Count(&jumlah).Error)
	require.Zero(t, jumlah)
}

func TestPasswordHashTidakDikembalikanLogin(t *testing.T) {
	prepareTest(t)

	pengguna, password := createTestUser(t, models.RolWarga, models.StatusAkunAktif, desaIDPointer(testDesaID(t)))
	payload, err := json.Marshal(map[string]string{
		"email":    pengguna.Email,
		"password": password,
	})
	require.NoError(t, err)

	response := kirimRequest(http.MethodPost, "/api/auth/login", bytes.NewReader(payload), "")
	require.Equal(t, http.StatusOK, response.Code)
	require.NotContains(t, response.Body.String(), pengguna.Password)
	require.NotContains(t, response.Body.String(), utils.HashOTP(password))
}
