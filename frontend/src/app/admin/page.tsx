"use client";

// Antrean admin: daftar laporan dari API, ringkasan jumlah per status, detail foto, dan validasi foto.
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { RingkasanLaporan } from "@/components/dashboard/RingkasanLaporan";
import { Card } from "@/components/ui/Card";
import { StatusBadge as StatusBadgeUI } from "@/components/ui/StatusBadge";
import type { Status } from "@/components/ui/StatusBadge";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api";
const FILE_BASE_URL = API_BASE_URL.replace(/\/api\/?$/, "");
const LIMIT = 6;

// Daftar laporan tetap memakai status saat ini; tab diteruskan menggabungkan riwayat status.
const TABS = [
  { value: "menunggu_validasi_foto", label: "Menunggu validasi" },
  { value: "diteruskan", label: "Sudah diteruskan" },
  { value: "ditolak", label: "Ditolak" },
  { value: "semua", label: "Semua" },
] as const;

type StatusValue = (typeof TABS)[number]["value"];

const STATUS_DITERUSKAN = [
  "menunggu_cek_desa",
  "menunggu_tinjauan_camat",
  "diproses",
  "selesai",
];

const STATUS_SEMUA = [
  "menunggu_validasi_foto",
  ...STATUS_DITERUSKAN,
  "ditolak",
];

const LABEL_STATUS: Record<string, string> = {
  menunggu_validasi_foto: "Menunggu validasi foto",
  menunggu_cek_desa: "Menunggu cek desa",
  menunggu_tinjauan_camat: "Menunggu tinjauan camat",
  diproses: "Diproses",
  selesai: "Selesai",
  ditolak: "Ditolak",
};

const STATUS_UI: Record<string, Status> = {
  menunggu_validasi_foto: "menunggu",
  menunggu_cek_desa: "diteruskan",
  menunggu_tinjauan_camat: "diteruskan",
  diproses: "proses",
  selesai: "selesai",
  ditolak: "ditolak",
};

type Foto = { path_foto: string };
type Desa = { id_desa: number; nama_desa: string };
type Riwayat = {
  id_riwayat: number;
  status: string;
  alasan: string | null;
  tanggal_perubahan: string;
  pengubah?: { nama: string } | null;
};

type Laporan = {
  id_laporan: number;
  id_desa: number;
  nomor_tiket: string;
  jenis_kerusakan: string;
  deskripsi_kerusakan: string;
  latitude: number;
  longitude: number;
  tanggal_laporan: string;
  status: string;
  desa?: Desa | null;
  pelapor?: { nama: string } | null;
  foto?: Foto[] | null;
  riwayat?: Riwayat[] | null;
};

type DesaPilihan = { id_desa: number; nama_desa: string };

type KelompokKerusakan = {
  kelompok: string;
  jenis: { kode: string; label: string }[];
};

function ambilToken() {
  return sessionStorage.getItem("tata_token");
}

function formatTanggal(iso: string) {
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTanggalJam(iso: string) {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function StatusBadgeLaporan({ status }: { status: string }) {
  return (
    <StatusBadgeUI status={STATUS_UI[status] ?? "menunggu"}>
      {LABEL_STATUS[status] ?? status}
    </StatusBadgeUI>
  );
}

function InfoAdmin({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <dt className="text-slate-600">{label}</dt>
      <dd className="font-semibold text-deep">{children}</dd>
    </div>
  );
}

export default function AdminPage() {
  const [status, setStatus] = useState<StatusValue>("menunggu_validasi_foto");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<Laporan[]>([]);
  const [total, setTotal] = useState(0);
  const [labelJenis, setLabelJenis] = useState<Record<string, string>>({});
  const [desaList, setDesaList] = useState<DesaPilihan[]>([]);
  const [query, setQuery] = useState("");
  const [filterDesa, setFilterDesa] = useState("");
  const [filterJenis, setFilterJenis] = useState("");
  const [tabCounts, setTabCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState<Laporan | null>(null);
  const [showReview, setShowReview] = useState(false);
  const [alasan, setAlasan] = useState("");
  const [summaryVersion, setSummaryVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function muatPilihan() {
      try {
        const [resDesa, resJenis] = await Promise.all([
          fetch(`${API_BASE_URL}/desa`),
          fetch(`${API_BASE_URL}/jenis-kerusakan`),
        ]);
        if (!resDesa.ok || !resJenis.ok) {
          throw new Error("Daftar filter desa dan jenis tidak dapat dimuat.");
        }
        const [dataDesa, dataJenis] = await Promise.all([
          resDesa.json(),
          resJenis.json(),
        ]);
        const peta: Record<string, string> = {};
        ((dataJenis?.data ?? []) as KelompokKerusakan[]).forEach((kelompok) =>
          kelompok.jenis.forEach((jenis) => {
            peta[jenis.kode] = jenis.label;
          }),
        );
        if (!cancelled) {
          setDesaList(dataDesa?.data ?? []);
          setLabelJenis(peta);
        }
      } catch {
        if (!cancelled) {
          setError("Daftar filter desa dan jenis tidak dapat dimuat.");
        }
      }
    }

    void muatPilihan();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function muatLaporan() {
      const token = ambilToken();
      try {
        const groupedTab = status === "diteruskan" || status === "semua";
        const statuses =
          status === "diteruskan"
            ? STATUS_DITERUSKAN
            : status === "semua"
              ? STATUS_SEMUA
              : [status];
        const results = await Promise.all(
          statuses.map(async (filterStatus) => {
            const params = new URLSearchParams({
              status: filterStatus,
              page: groupedTab ? "1" : String(page),
              limit: String(groupedTab ? page * LIMIT : LIMIT),
            });
            const res = await fetch(`${API_BASE_URL}/admin/laporan?${params}`, {
              headers: { Authorization: `Bearer ${token ?? ""}` },
            });
            const json = await res.json().catch(() => null);

            if (!res.ok) {
              throw new Error(
                !token
                  ? "Sesi login tidak ditemukan. Silakan login ulang."
                  : json?.message ?? "Daftar laporan tidak dapat dimuat.",
              );
            }

            return {
              items: Array.isArray(json?.data?.items) ? json.data.items : [],
              total: Number(json?.data?.total ?? 0),
            };
          }),
        );

        const laporan = results.flatMap((result) => result.items);
        if (groupedTab) {
          laporan.sort(
            (left, right) =>
              new Date(left.tanggal_laporan).getTime() -
              new Date(right.tanggal_laporan).getTime(),
          );
        }

        const awal = groupedTab ? (page - 1) * LIMIT : 0;
        const halamanLaporan = groupedTab
          ? laporan.slice(awal, awal + LIMIT)
          : laporan;
        const detailLaporan = await Promise.all(
          halamanLaporan.map(async (item) => {
            const res = await fetch(
              `${API_BASE_URL}/admin/laporan/${item.id_laporan}`,
              { headers: { Authorization: `Bearer ${token ?? ""}` } },
            );
            const json = await res.json().catch(() => null);
            if (!res.ok) {
              throw new Error(
                json?.message ?? `Detail ${item.nomor_tiket} tidak dapat dimuat.`,
              );
            }
            return { ...item, ...json?.data } as Laporan;
          }),
        );

        if (!cancelled) {
          setItems(detailLaporan);
          setSelected(detailLaporan[0] ?? null);
          setShowReview(false);
          setAlasan("");
          setTotal(results.reduce((sum, result) => sum + result.total, 0));
          setError("");
        }
      } catch (caughtError) {
        if (!cancelled) {
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : "Tidak dapat terhubung ke server.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void muatLaporan();
    return () => {
      cancelled = true;
    };
  }, [status, page, summaryVersion]);

  useEffect(() => {
    let cancelled = false;

    async function muatJumlahTab() {
      const token = ambilToken();
      if (!token) return;

      try {
        const results = await Promise.all(
          STATUS_SEMUA.map(async (filterStatus) => {
            const params = new URLSearchParams({
              status: filterStatus,
              page: "1",
              limit: "1",
            });
            const res = await fetch(`${API_BASE_URL}/admin/laporan?${params}`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            const json = await res.json().catch(() => null);
            if (!res.ok) {
              throw new Error(
                json?.message ?? "Jumlah laporan tidak dapat dimuat.",
              );
            }
            return [filterStatus, Number(json?.data?.total ?? 0)] as const;
          }),
        );
        if (cancelled) return;

        const jumlah = Object.fromEntries(results) as Record<string, number>;
        setTabCounts({
          menunggu_validasi_foto: jumlah.menunggu_validasi_foto,
          diteruskan: STATUS_DITERUSKAN.reduce(
            (sum, filterStatus) => sum + jumlah[filterStatus],
            0,
          ),
          ditolak: jumlah.ditolak,
          semua: STATUS_SEMUA.reduce(
            (sum, filterStatus) => sum + jumlah[filterStatus],
            0,
          ),
        });
      } catch {
        if (!cancelled) setError("Jumlah laporan tidak dapat dimuat.");
      }
    }

    void muatJumlahTab();
    return () => {
      cancelled = true;
    };
  }, [summaryVersion]);

  const namaJenis = (kode: string) => labelJenis[kode] ?? kode;

  const tampil = useMemo(() => {
    const cari = query.trim().toLowerCase();
    return items.filter(
      (item) => {
        const cocokCari =
          !cari ||
          item.nomor_tiket.toLowerCase().includes(cari) ||
          (item.pelapor?.nama ?? "").toLowerCase().includes(cari) ||
          (item.desa?.nama_desa ?? "").toLowerCase().includes(cari) ||
          `${item.latitude} ${item.longitude}`.includes(cari) ||
          namaJenis(item.jenis_kerusakan).toLowerCase().includes(cari);
        const cocokDesa = !filterDesa || String(item.id_desa) === filterDesa;
        const cocokJenis = !filterJenis || item.jenis_kerusakan === filterJenis;
        return cocokCari && cocokDesa && cocokJenis;
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, query, filterDesa, filterJenis, labelJenis]);

  const activeReport =
    tampil.find((item) => item.id_laporan === selected?.id_laporan) ??
    tampil[0] ??
    null;
  const totalHalaman = Math.max(1, Math.ceil(total / LIMIT));
  const bisaValidasi = activeReport?.status === "menunggu_validasi_foto";

  function gantiTab(value: StatusValue) {
    setStatus(value);
    setPage(1);
    setItems([]);
    setTotal(0);
    setSelected(null);
    setShowReview(false);
    setAlasan("");
    setNotice("");
    setError("");
    setLoading(true);
  }

  function pilihLaporan(item: Laporan) {
    setSelected(item);
    setShowReview(false);
    setAlasan("");
    setError("");
    setNotice("");
  }

  async function kirimValidasi(valid: boolean) {
    if (!activeReport) return;
    const token = ambilToken();
    if (!token) {
      setError("Sesi login tidak ditemukan. Silakan login ulang.");
      return;
    }
    if (!valid && !alasan.trim()) {
      setError("Alasan wajib diisi jika foto ditolak.");
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(
        `${API_BASE_URL}/admin/laporan/${activeReport.id_laporan}/validasi-foto`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(
            valid ? { valid: true } : { valid: false, alasan: alasan.trim() },
          ),
        },
      );
      const json = await res.json().catch(() => null);

      if (!res.ok) {
        setError(json?.message ?? "Validasi gagal disimpan.");
        return;
      }

      setNotice(
        valid
          ? `Laporan ${activeReport.nomor_tiket} valid dan diteruskan ke desa.`
          : `Laporan ${activeReport.nomor_tiket} ditolak.`,
      );
      setSelected(null);
      setShowReview(false);
      setAlasan("");
      setLoading(true);
      setSummaryVersion((version) => version + 1);
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <DashboardShell active="admin" role="admin">
      <main className="w-full max-w-[1200px] px-8 py-8 max-[900px]:px-5 max-[900px]:py-6">
        <RingkasanLaporan
          key={summaryVersion}
          base="admin"
          cards={[
            { label: "Antrean validasi", status: "menunggu_validasi_foto" },
            {
              label: "Diteruskan ke desa",
              status: "diteruskan",
              statuses: STATUS_DITERUSKAN,
            },
            { label: "Ditolak", status: "ditolak" },
          ]}
        />

        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="font-display text-[32px] font-bold leading-10 text-deep">
            Laporan masuk
          </h1>
          <p className="mt-1 text-base text-slate-600">
            {total} laporan pada tab ini. Laporan terlama ditampilkan paling atas.
          </p>
        </div>

        <div
          className="mt-6 flex gap-1 overflow-x-auto"
          role="tablist"
          aria-label="Filter antrean"
        >
          {TABS.map((tab) => {
            const aktif = tab.value === status;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={aktif}
                onClick={() => gantiTab(tab.value)}
                className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3.5 text-[15px] font-semibold ${
                  aktif ? "bg-deep text-white" : "text-slate-600 hover:bg-toba/10"
                }`}
              >
                {tab.label}
                <span
                  className={`rounded-full px-1.5 text-xs ${
                    aktif ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {tabCounts[tab.value] ?? "…"}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 grid gap-2 md:grid-cols-[minmax(220px,1fr)_180px_180px]">
          <input
            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-4 text-base outline-none focus:border-toba focus:ring-4 focus:ring-toba/15"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Cari tiket, pelapor, atau lokasi"
            aria-label="Cari laporan"
          />
          <select
            className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-[15px] outline-none focus:border-toba"
            value={filterDesa}
            onChange={(event) => setFilterDesa(event.target.value)}
            aria-label="Filter desa"
          >
            <option value="">Semua desa</option>
            {desaList.map((desa) => (
              <option key={desa.id_desa} value={desa.id_desa}>
                {desa.nama_desa}
              </option>
            ))}
          </select>
          <select
            className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-[15px] outline-none focus:border-toba"
            value={filterJenis}
            onChange={(event) => setFilterJenis(event.target.value)}
            aria-label="Filter jenis kerusakan"
          >
            <option value="">Semua jenis</option>
            {Object.entries(labelJenis).map(([kode, label]) => (
              <option key={kode} value={kode}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {notice && (
          <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
            {notice}
          </p>
        )}
        {error && (
          <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.8fr)]">
          <div>
            <Card className="overflow-hidden p-0">
              {loading ? (
                <p className="p-10 text-center text-slate-600">
                  Memuat laporan...
                </p>
              ) : tampil.length === 0 ? (
                <p className="p-10 text-center text-slate-600">
                  Tidak ada laporan yang cocok dengan filter.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-3 font-semibold">Tiket</th>
                        <th className="px-3 py-3 font-semibold">Pelapor</th>
                        <th className="px-3 py-3 font-semibold">Desa</th>
                        <th className="px-3 py-3 font-semibold">Tanggal</th>
                        <th className="px-3 py-3 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tampil.map((item) => {
                        const aktif = activeReport?.id_laporan === item.id_laporan;
                        return (
                          <tr
                            key={item.id_laporan}
                            onClick={() => pilihLaporan(item)}
                            className={`cursor-pointer border-b border-slate-100 last:border-0 hover:bg-slate-50 ${
                              aktif ? "bg-toba/[.06]" : ""
                            }`}
                          >
                            <td className="px-3 py-3 font-mono font-bold text-toba">
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  pilihLaporan(item);
                                }}
                                aria-pressed={aktif}
                                className="text-left hover:underline focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-toba"
                              >
                                {item.nomor_tiket}
                              </button>
                            </td>
                            <td className="px-3 py-3">
                              {item.pelapor?.nama ?? "—"}
                            </td>
                            <td className="px-3 py-3">
                              {item.desa?.nama_desa ?? "-"}
                            </td>
                            <td className="whitespace-nowrap px-3 py-3">
                              {formatTanggal(item.tanggal_laporan)}
                            </td>
                            <td className="px-3 py-3">
                              <StatusBadgeLaporan status={item.status} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
              <span>
                {tampil.length
                  ? `Menampilkan ${(page - 1) * LIMIT + 1}–${(page - 1) * LIMIT + tampil.length} dari ${total} laporan`
                  : `0 laporan pada halaman ini · ${total} total`}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => {
                    setSelected(null);
                    setShowReview(false);
                    setItems([]);
                    setLoading(true);
                    setPage((current) => current - 1);
                  }}
                  className="h-10 rounded-lg px-3 font-semibold text-slate-600 disabled:opacity-40"
                  aria-label="Halaman sebelumnya"
                >
                  ‹
                </button>
                <span className="min-w-10 text-center font-semibold text-deep">
                  {page} / {totalHalaman}
                </span>
                <button
                  type="button"
                  disabled={page >= totalHalaman}
                  onClick={() => {
                    setSelected(null);
                    setShowReview(false);
                    setItems([]);
                    setLoading(true);
                    setPage((current) => current + 1);
                  }}
                  className="h-10 rounded-lg px-3 font-semibold text-slate-600 disabled:opacity-40"
                  aria-label="Halaman berikutnya"
                >
                  ›
                </button>
              </div>
            </div>
          </div>

          <aside>
            {activeReport ? (
              <Card className="overflow-hidden p-0 lg:sticky lg:top-24">
                {activeReport.foto?.[0] ? (
                  <a
                    href={`${FILE_BASE_URL}/uploads/${activeReport.foto[0].path_foto}`}
                    target="_blank"
                    rel="noreferrer"
                    className="block"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`${FILE_BASE_URL}/uploads/${activeReport.foto[0].path_foto}`}
                      alt={`Foto laporan ${activeReport.nomor_tiket}`}
                      className="h-44 w-full object-cover"
                    />
                  </a>
                ) : (
                  <div className="grid h-44 place-items-center bg-mist text-sm text-slate-600">
                    Belum ada foto laporan
                  </div>
                )}

                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-mono font-bold text-toba">
                      {activeReport.nomor_tiket}
                    </p>
                    <span className="text-xs text-slate-600">
                      {activeReport.foto?.length ?? 0} foto
                    </span>
                  </div>
                  <h2 className="mt-2 font-display text-lg font-semibold text-deep">
                    {namaJenis(activeReport.jenis_kerusakan)}
                  </h2>
                  <p className="mt-1 line-clamp-3 text-sm text-slate-600">
                    {activeReport.deskripsi_kerusakan}
                  </p>

                  <dl className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-sm">
                    <InfoAdmin label="Pelapor">
                      {activeReport.pelapor?.nama ?? "Tidak tersedia"}
                    </InfoAdmin>
                    <InfoAdmin label="Lokasi">
                      {activeReport.desa?.nama_desa ?? "-"} ·{" "}
                      {activeReport.latitude.toFixed(4)},{" "}
                      {activeReport.longitude.toFixed(4)}
                    </InfoAdmin>
                    <InfoAdmin label="Diunggah">
                      {formatTanggalJam(activeReport.tanggal_laporan)}
                    </InfoAdmin>
                  </dl>

                  <button
                    type="button"
                    onClick={() => setShowReview((visible) => !visible)}
                    className="mt-4 min-h-11 w-full rounded-lg bg-deep px-4 text-sm font-semibold text-white hover:bg-toba"
                  >
                    {showReview ? "Tutup detail" : "Periksa foto dan detail"}
                  </button>

                  {showReview && (
                    <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="font-display font-semibold text-deep">
                          Detail dan validasi
                        </h3>
                        <StatusBadgeLaporan status={activeReport.status} />
                      </div>

                      {activeReport.foto && activeReport.foto.length > 1 && (
                        <div className="grid grid-cols-2 gap-2">
                          {activeReport.foto.slice(1).map((foto) => (
                            <a
                              key={foto.path_foto}
                              href={`${FILE_BASE_URL}/uploads/${foto.path_foto}`}
                              target="_blank"
                              rel="noreferrer"
                              className="overflow-hidden rounded-lg border border-slate-200"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={`${FILE_BASE_URL}/uploads/${foto.path_foto}`}
                                alt={`Foto laporan ${activeReport.nomor_tiket}`}
                                className="aspect-[4/3] w-full object-cover"
                              />
                            </a>
                          ))}
                        </div>
                      )}

                      <p className="font-mono text-xs text-slate-600">
                        Koordinat: {activeReport.latitude},{" "}
                        {activeReport.longitude}
                      </p>

                      {bisaValidasi ? (
                        <div className="space-y-3">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void kirimValidasi(true)}
                            className="h-11 w-full rounded-lg bg-deep font-semibold text-white disabled:opacity-50"
                          >
                            {busy ? "Menyimpan..." : "Foto valid, teruskan ke desa"}
                          </button>

                          <label className="block text-sm font-semibold">
                            Alasan jika foto ditolak
                            <textarea
                              className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-[15px] outline-none focus:border-toba"
                              rows={3}
                              value={alasan}
                              onChange={(event) => setAlasan(event.target.value)}
                              placeholder="Contoh: Foto tidak menunjukkan kerusakan."
                            />
                          </label>
                          <button
                            type="button"
                            disabled={busy || !alasan.trim()}
                            onClick={() => void kirimValidasi(false)}
                            className="h-11 w-full rounded-lg border border-red-300 font-semibold text-red-700 disabled:opacity-50"
                          >
                            Tolak laporan
                          </button>
                        </div>
                      ) : (
                        <p className="text-sm text-slate-600">
                          Laporan ini sudah diproses, jadi tidak bisa divalidasi
                          lagi.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            ) : (
              <Card className="p-8 text-center text-sm text-slate-600">
                Pilih laporan untuk melihat foto dan detailnya.
              </Card>
            )}
          </aside>
        </div>
      </main>
    </DashboardShell>
  );
}