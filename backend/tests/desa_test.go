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

func TestPetugasDesaTidakDapatMelihatLaporanDesaLain(t *testing.T) {
	prepareTest(t)

	idDesaLaporan := testDesaID(t)
	var desaLain models.Desa
	require.NoError(t, config.DB.Where("id_desa <> ?", idDesaLaporan).First(&desaLain).Error)

	pelapor, _ := createTestUser(t, models.RolWarga, models.StatusAkunAktif, &idDesaLaporan)
	petugas, _ := createTestUser(t, models.RolPerangkatDesa, models.StatusAkunAktif, &desaLain.IDDesa)
	laporan := createTestReport(t, pelapor.IDPengguna, idDesaLaporan, models.StatusMenungguCekDesa)

	response := kirimRequest(
		http.MethodGet,
		"/api/petugas-desa/laporan/"+strconv.FormatUint(uint64(laporan.IDLaporan), 10),
		nil,
		tokenTestUser(t, petugas),
	)
	require.Equal(t, http.StatusNotFound, response.Code)
}

func TestPetugasDesaDapatMeneruskanLaporanKeCamat(t *testing.T) {
	prepareTest(t)

	idDesa := testDesaID(t)
	pelapor, _ := createTestUser(t, models.RolWarga, models.StatusAkunAktif, &idDesa)
	petugas, _ := createTestUser(t, models.RolPerangkatDesa, models.StatusAkunAktif, &idDesa)
	laporan := createTestReport(t, pelapor.IDPengguna, idDesa, models.StatusMenungguCekDesa)

	body := `{"valid":true,"ditangani_desa":false}`
	response := kirimRequest(
		http.MethodPatch,
		"/api/petugas-desa/laporan/"+strconv.FormatUint(uint64(laporan.IDLaporan), 10)+"/verifikasi",
		strings.NewReader(body),
		tokenTestUser(t, petugas),
	)
	require.Equal(t, http.StatusOK, response.Code)
	require.Contains(t, response.Body.String(), models.StatusMenungguTinjauanCamat)
}
