package tests

import (
	"bytes"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strconv"
	"testing"

	"TATA-backend/config"
	"TATA-backend/internal/models"

	"github.com/stretchr/testify/require"
)

func TestBuatDanDaftarLaporanWarga(t *testing.T) {
	prepareTest(t)

	idDesa := testDesaID(t)
	pengguna, _ := createTestUser(t, models.RolWarga, models.StatusAkunAktif, &idDesa)
	token := tokenTestUser(t, pengguna)

	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	require.NoError(t, writer.WriteField("jenis_kerusakan", "jalan_berlubang"))
	require.NoError(t, writer.WriteField("deskripsi_kerusakan", "Jalan berlubang di dekat kantor desa"))
	require.NoError(t, writer.WriteField("tujuan_laporan", models.TujuanDesa))
	require.NoError(t, writer.WriteField("id_desa", strconv.FormatUint(uint64(idDesa), 10)))
	require.NoError(t, writer.WriteField("latitude", "-2.25"))
	require.NoError(t, writer.WriteField("longitude", "99.1"))

	fileWriter, err := writer.CreateFormFile("foto", "jalan.png")
	require.NoError(t, err)
	_, err = fileWriter.Write([]byte{
		0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A,
		0x00, 0x00, 0x00, 0x0D, 'I', 'H', 'D', 'R',
	})
	require.NoError(t, err)
	require.NoError(t, writer.Close())

	request := httptest.NewRequest(http.MethodPost, "/api/laporan", &body)
	request.Header.Set("Content-Type", writer.FormDataContentType())
	request.Header.Set("Authorization", "Bearer "+token)
	response := httptest.NewRecorder()
	testRouter.ServeHTTP(response, request)

	require.Equal(t, http.StatusCreated, response.Code)
	assertJSONStatus(t, response, "success")

	var jumlah int64
	require.NoError(t, config.DB.Model(&models.Laporan{}).
		Where("id_pengguna = ?", pengguna.IDPengguna).Count(&jumlah).Error)
	require.EqualValues(t, 1, jumlah)

	listResponse := kirimRequest(http.MethodGet, "/api/laporan?page=1&limit=10", nil, token)
	require.Equal(t, http.StatusOK, listResponse.Code)
	require.Contains(t, listResponse.Body.String(), `"items"`)
}

func TestWargaTidakDapatMengirimLaporanKeDesaLain(t *testing.T) {
	prepareTest(t)

	idDesaAkun := testDesaID(t)
	var desaLain models.Desa
	require.NoError(t, config.DB.Where("id_desa <> ?", idDesaAkun).First(&desaLain).Error)
	pengguna, _ := createTestUser(t, models.RolWarga, models.StatusAkunAktif, &idDesaAkun)

	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	require.NoError(t, writer.WriteField("id_desa", strconv.FormatUint(uint64(desaLain.IDDesa), 10)))
	require.NoError(t, writer.Close())

	request := httptest.NewRequest(http.MethodPost, "/api/laporan", &body)
	request.Header.Set("Content-Type", writer.FormDataContentType())
	request.Header.Set("Authorization", "Bearer "+tokenTestUser(t, pengguna))
	response := httptest.NewRecorder()
	testRouter.ServeHTTP(response, request)

	require.Equal(t, http.StatusForbidden, response.Code)
	require.Contains(t, response.Body.String(), "desa yang terdaftar pada profil akun")
}

func TestDetailLaporanHanyaUntukPemilik(t *testing.T) {
	prepareTest(t)

	idDesa := testDesaID(t)
	pemilik, _ := createTestUser(t, models.RolWarga, models.StatusAkunAktif, &idDesa)
	penggunaLain, _ := createTestUser(t, models.RolWarga, models.StatusAkunAktif, &idDesa)
	laporan := createTestReport(t, pemilik.IDPengguna, idDesa, models.StatusMenungguValidasiFoto)

	response := kirimRequest(
		http.MethodGet,
		"/api/laporan/"+strconv.FormatUint(uint64(laporan.IDLaporan), 10),
		nil,
		tokenTestUser(t, penggunaLain),
	)
	require.Equal(t, http.StatusNotFound, response.Code)
	assertJSONStatus(t, response, "error")
}
