package tests

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"testing"

	"TATA-backend/config"
	"TATA-backend/internal/models"

	"github.com/stretchr/testify/require"
)

func TestNotifikasiDibatasiDanDapatDitandaiDibaca(t *testing.T) {
	prepareTest(t)

	idDesa := testDesaID(t)
	pengguna, _ := createTestUser(t, models.RolWarga, models.StatusAkunAktif, &idDesa)
	penggunaLain, _ := createTestUser(t, models.RolWarga, models.StatusAkunAktif, &idDesa)
	laporan := createTestReport(t, pengguna.IDPengguna, idDesa, models.StatusDiproses)
	notifikasi := models.Notifikasi{
		IDPengguna: pengguna.IDPengguna,
		IDLaporan:  laporan.IDLaporan,
		Judul:      "Status laporan diperbarui",
		Pesan:      "Laporan sedang diproses.",
	}
	require.NoError(t, config.DB.Create(&notifikasi).Error)

	path := "/api/notifikasi"
	response := kirimRequest(http.MethodGet, path, nil, tokenTestUser(t, penggunaLain))
	require.Equal(t, http.StatusOK, response.Code)
	require.Contains(t, response.Body.String(), `"belum_dibaca":0`)
	require.NotContains(t, response.Body.String(), notifikasi.Judul)

	response = kirimRequest(http.MethodPatch,
		"/api/notifikasi/"+strconv.FormatUint(uint64(notifikasi.IDNotifikasi), 10)+"/dibaca",
		nil,
		tokenTestUser(t, penggunaLain),
	)
	require.Equal(t, http.StatusNotFound, response.Code)

	response = kirimRequest(http.MethodPatch,
		"/api/notifikasi/"+strconv.FormatUint(uint64(notifikasi.IDNotifikasi), 10)+"/dibaca",
		nil,
		tokenTestUser(t, pengguna),
	)
	require.Equal(t, http.StatusOK, response.Code)

	notifikasiKedua := models.Notifikasi{
		IDPengguna: pengguna.IDPengguna,
		IDLaporan:  laporan.IDLaporan,
		Judul:      "Notifikasi kedua",
		Pesan:      "Laporan masih diproses.",
	}
	require.NoError(t, config.DB.Create(&notifikasiKedua).Error)
	response = kirimRequest(
		http.MethodPatch,
		"/api/notifikasi/dibaca-semua",
		nil,
		tokenTestUser(t, pengguna),
	)
	require.Equal(t, http.StatusOK, response.Code)

	response = kirimRequest(http.MethodGet, path, nil, tokenTestUser(t, pengguna))
	require.Equal(t, http.StatusOK, response.Code)
	var hasil struct {
		Data struct {
			BelumDibaca int `json:"belum_dibaca"`
			Items       []struct {
				SudahDibaca bool `json:"sudah_dibaca"`
			} `json:"items"`
		} `json:"data"`
	}
	require.NoError(t, json.Unmarshal(response.Body.Bytes(), &hasil))
	require.Zero(t, hasil.Data.BelumDibaca)
	require.Len(t, hasil.Data.Items, 2)
	require.True(t, hasil.Data.Items[0].SudahDibaca)
	require.True(t, hasil.Data.Items[1].SudahDibaca)
}

func TestLaporanBaruMembuatNotifikasiUntukAdminAktif(t *testing.T) {
	prepareTest(t)

	idDesa := testDesaID(t)
	pelapor, _ := createTestUser(t, models.RolWarga, models.StatusAkunAktif, &idDesa)
	admin, _ := createTestUser(t, models.RolAdmin, models.StatusAkunAktif, nil)
	laporan := createTestReport(t, pelapor.IDPengguna, idDesa, models.StatusMenungguValidasiFoto)

	require.NoError(t, models.BuatNotifikasiLaporanBaru(config.DB, &laporan))

	var jumlah int64
	require.NoError(t, config.DB.Model(&models.Notifikasi{}).
		Where("id_pengguna = ? AND id_laporan = ?", admin.IDPengguna, laporan.IDLaporan).
		Count(&jumlah).Error)
	require.EqualValues(t, 1, jumlah)
}

func TestSeedNotifikasiLaporanAktifMenggunakanDesaDanTidakMenduplikasi(t *testing.T) {
	prepareTest(t)

	idDesa := testDesaID(t)
	var desaLain models.Desa
	require.NoError(t, config.DB.Where("id_desa <> ?", idDesa).First(&desaLain).Error)
	pelapor, _ := createTestUser(t, models.RolWarga, models.StatusAkunAktif, &idDesa)
	admin, _ := createTestUser(t, models.RolAdmin, models.StatusAkunAktif, nil)
	petugas, _ := createTestUser(t, models.RolPerangkatDesa, models.StatusAkunAktif, &idDesa)
	petugasLain, _ := createTestUser(t, models.RolPerangkatDesa, models.StatusAkunAktif, &desaLain.IDDesa)
	laporanValidasi := createTestReport(t, pelapor.IDPengguna, idDesa, models.StatusMenungguValidasiFoto)
	laporanDesa := createTestReport(t, pelapor.IDPengguna, idDesa, models.StatusMenungguCekDesa)

	require.NoError(t, models.SeedNotifikasiLaporanAktif(config.DB))
	require.NoError(t, models.SeedNotifikasiLaporanAktif(config.DB))

	var jumlahAdmin, jumlahPetugas, jumlahPetugasLain int64
	require.NoError(t, config.DB.Model(&models.Notifikasi{}).
		Where("id_pengguna = ? AND id_laporan = ?", admin.IDPengguna, laporanValidasi.IDLaporan).
		Count(&jumlahAdmin).Error)
	require.NoError(t, config.DB.Model(&models.Notifikasi{}).
		Where("id_pengguna = ? AND id_laporan = ?", petugas.IDPengguna, laporanDesa.IDLaporan).
		Count(&jumlahPetugas).Error)
	require.NoError(t, config.DB.Model(&models.Notifikasi{}).
		Where("id_pengguna = ? AND id_laporan = ?", petugasLain.IDPengguna, laporanDesa.IDLaporan).
		Count(&jumlahPetugasLain).Error)
	require.EqualValues(t, 1, jumlahAdmin)
	require.EqualValues(t, 1, jumlahPetugas)
	require.Zero(t, jumlahPetugasLain)
}

func TestValidasiAdminMemberiNotifikasiKepadaDesaLaporan(t *testing.T) {
	prepareTest(t)

	idDesa := testDesaID(t)
	var desaLain models.Desa
	require.NoError(t, config.DB.Where("id_desa <> ?", idDesa).First(&desaLain).Error)
	pelapor, _ := createTestUser(t, models.RolWarga, models.StatusAkunAktif, &idDesa)
	admin, _ := createTestUser(t, models.RolAdmin, models.StatusAkunAktif, nil)
	petugas, _ := createTestUser(t, models.RolPerangkatDesa, models.StatusAkunAktif, &idDesa)
	petugasDesaLain, _ := createTestUser(t, models.RolPerangkatDesa, models.StatusAkunAktif, &desaLain.IDDesa)
	laporan := createTestReport(t, pelapor.IDPengguna, idDesa, models.StatusMenungguValidasiFoto)
	foto := models.FotoLaporan{
		IDLaporan:      laporan.IDLaporan,
		PathFoto:       "notifikasi.png",
		StatusValidasi: models.ValidasiMenunggu,
	}
	require.NoError(t, config.DB.Create(&foto).Error)

	response := kirimRequest(
		http.MethodPatch,
		"/api/admin/laporan/"+strconv.FormatUint(uint64(laporan.IDLaporan), 10)+"/validasi-foto",
		strings.NewReader(`{"valid":true}`),
		tokenTestUser(t, admin),
	)
	require.Equal(t, http.StatusOK, response.Code)

	var jumlahDesa int64
	require.NoError(t, config.DB.Model(&models.Notifikasi{}).
		Where("id_pengguna = ? AND id_laporan = ?", petugas.IDPengguna, laporan.IDLaporan).
		Count(&jumlahDesa).Error)
	require.EqualValues(t, 1, jumlahDesa)

	var jumlahDesaLain int64
	require.NoError(t, config.DB.Model(&models.Notifikasi{}).
		Where("id_pengguna = ? AND id_laporan = ?", petugasDesaLain.IDPengguna, laporan.IDLaporan).
		Count(&jumlahDesaLain).Error)
	require.Zero(t, jumlahDesaLain)

	var jumlahWarga int64
	require.NoError(t, config.DB.Model(&models.Notifikasi{}).
		Where("id_pengguna = ? AND id_laporan = ?", pelapor.IDPengguna, laporan.IDLaporan).
		Count(&jumlahWarga).Error)
	require.EqualValues(t, 1, jumlahWarga)
}
