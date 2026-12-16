package tests

import (
	"net/http"
	"strconv"
	"strings"
	"testing"

	"TATA-backend/config"
	"TATA-backend/internal/models"

	"github.com/stretchr/testify/require"
)

func TestAdminMemvalidasiFotoLaporan(t *testing.T) {
	prepareTest(t)

	idDesa := testDesaID(t)
	pelapor, _ := createTestUser(t, models.RolWarga, models.StatusAkunAktif, &idDesa)
	admin, _ := createTestUser(t, models.RolAdmin, models.StatusAkunAktif, nil)
	laporan := createTestReport(t, pelapor.IDPengguna, idDesa, models.StatusMenungguValidasiFoto)

	foto := models.FotoLaporan{
		IDLaporan:      laporan.IDLaporan,
		PathFoto:       "tes.png",
		StatusValidasi: models.ValidasiMenunggu,
	}
	require.NoError(t, config.DB.Create(&foto).Error)

	path := "/api/admin/laporan/" + strconv.FormatUint(uint64(laporan.IDLaporan), 10) + "/validasi-foto"
	response := kirimRequest(http.MethodPatch, path, strings.NewReader(`{"valid":true}`), tokenTestUser(t, admin))
	require.Equal(t, http.StatusOK, response.Code)

	var laporanTersimpan models.Laporan
	require.NoError(t, config.DB.First(&laporanTersimpan, laporan.IDLaporan).Error)
	require.Equal(t, models.StatusMenungguCekDesa, laporanTersimpan.Status)

	var fotoTersimpan models.FotoLaporan
	require.NoError(t, config.DB.First(&fotoTersimpan, foto.IDFoto).Error)
	require.Equal(t, models.ValidasiValid, fotoTersimpan.StatusValidasi)
}

func TestAdminHarusMemberiAlasanSaatMenolakFoto(t *testing.T) {
	prepareTest(t)

	idDesa := testDesaID(t)
	pelapor, _ := createTestUser(t, models.RolWarga, models.StatusAkunAktif, &idDesa)
	admin, _ := createTestUser(t, models.RolAdmin, models.StatusAkunAktif, nil)
	laporan := createTestReport(t, pelapor.IDPengguna, idDesa, models.StatusMenungguValidasiFoto)

	path := "/api/admin/laporan/" + strconv.FormatUint(uint64(laporan.IDLaporan), 10) + "/validasi-foto"
	response := kirimRequest(http.MethodPatch, path, strings.NewReader(`{"valid":false}`), tokenTestUser(t, admin))
	require.Equal(t, http.StatusBadRequest, response.Code)
}
