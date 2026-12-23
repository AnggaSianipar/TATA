package handlers

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"TATA-backend/config"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/require"
)

func kirimPermintaanLoginGoogle(
	t *testing.T,
	clientID string,
	body string,
) *httptest.ResponseRecorder {
	t.Helper()

	konfigurasiSebelumnya := config.Cfg
	config.Cfg = &config.Config{GoogleClientID: clientID}
	t.Cleanup(func() {
		config.Cfg = konfigurasiSebelumnya
	})

	router := gin.New()
	router.POST("/auth/google", LoginGoogle)
	request := httptest.NewRequest(
		http.MethodPost,
		"/auth/google",
		strings.NewReader(body),
	)
	request.Header.Set("Content-Type", "application/json")
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	return response
}

func TestLoginGoogleMemerlukanClientID(t *testing.T) {
	gin.SetMode(gin.TestMode)

	response := kirimPermintaanLoginGoogle(t, "", `{"id_token":"token"}`)

	require.Equal(t, http.StatusServiceUnavailable, response.Code)
	require.Contains(t, response.Body.String(), `"status":"error"`)
}

func TestLoginGoogleMemerlukanToken(t *testing.T) {
	gin.SetMode(gin.TestMode)

	response := kirimPermintaanLoginGoogle(t, "client-id", `{}`)

	require.Equal(t, http.StatusBadRequest, response.Code)
	require.Contains(t, response.Body.String(), `"status":"error"`)
}
