package tests

import (
	"net/http"
	"strconv"
	"strings"
	"testing"
	"time"

	"TATA-backend/config"
	"TATA-backend/internal/models"

	"github.com/stretchr/testify/require"
)

func TestCamatMemprosesLaporanYangDiteruskan(t *testing.T) {
	prepareTest(t)

	idDesa := testDesaID(t)
	pelapor, _ := createTestUser(t, models.RolWarga, models.StatusAkunAktif, &idDesa)
	camat, _ := createTestUser(t, models.RolCamat, models.StatusAkunAktif, nil)
	laporan := createTestReport(t, pelapor.IDPengguna, idDesa, models.StatusMenungguTinjauanCamat)

	riwayat := models.RiwayatStatus{
		IDLaporan:        laporan.IDLaporan,
		IDPengguna:       pelapor.IDPengguna,
		Status:           models.StatusMenungguTinjauanCamat,
		TanggalPerubahan: time.Now(),
	}
	require.NoError(t, config.DB.Create(&riwayat).Error)

	path := "/api/camat/laporan/" + strconv.FormatUint(uint64(laporan.IDLaporan), 10) + "/status"
	response := kirimRequest(
		http.MethodPatch,
		path,
		strings.NewReader(`{"status":"diproses"}`),
		tokenTestUser(t, camat),
	)
	require.Equal(t, http.StatusOK, response.Code)

	var laporanTersimpan models.Laporan
	require.NoError(t, config.DB.First(&laporanTersimpan, laporan.IDLaporan).Error)
	require.Equal(t, models.StatusDiproses, laporanTersimpan.Status)
}

func TestCamatTidakDapatMenolakTanpaAlasan(t *testing.T) {
	prepareTest(t)

	idDesa := testDesaID(t)
	pelapor, _ := createTestUser(t, models.RolWarga, models.StatusAkunAktif, &idDesa)
	camat, _ := createTestUser(t, models.RolCamat, models.StatusAkunAktif, nil)
	laporan := createTestReport(t, pelapor.IDPengguna, idDesa, models.StatusMenungguTinjauanCamat)

	riwayat := models.RiwayatStatus{
		IDLaporan:        laporan.IDLaporan,
		IDPengguna:       pelapor.IDPengguna,
		Status:           models.StatusMenungguTinjauanCamat,
		TanggalPerubahan: time.Now(),
	}
	require.NoError(t, config.DB.Create(&riwayat).Error)

	path := "/api/camat/laporan/" + strconv.FormatUint(uint64(laporan.IDLaporan), 10) + "/status"
	response := kirimRequest(
		http.MethodPatch,
		path,
		strings.NewReader(`{"status":"ditolak"}`),
		tokenTestUser(t, camat),
	)
	require.Equal(t, http.StatusBadRequest, response.Code)
}
