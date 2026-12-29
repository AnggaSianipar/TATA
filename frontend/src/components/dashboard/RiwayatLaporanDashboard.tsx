"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card } from "@/components/ui/Card";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api";
const BATAS_HALAMAN = 6;

type PeranRiwayat = "desa" | "camat";
type RiwayatStatus = {
  id_riwayat: number;
  status: string;
  alasan: string | null;
  tanggal_perubahan: string;
  pengubah?: { nama: string } | null;
};
type LaporanRiwayat = {
  id_laporan: number;
  nomor_tiket: string;
  jenis_kerusakan: string;
  deskripsi_kerusakan: string;
  tanggal_laporan: string;
  status: string;
  desa?: { nama_desa: string } | null;
  riwayat?: RiwayatStatus[] | null;
};
type FilterRiwayat = {
  value: string;
  label: string;
  statuses: string[];
};

const KONFIGURASI: Record<
  PeranRiwayat,
  {
    title: string;
    description: string;
    listEndpoint: string;
    detailEndpoint: string;
    activeKey: "riwayat-desa" | "riwayat-camat";
    statuses: string[];
    filters: FilterRiwayat[];
  }
> = {
  desa: {
    title: "Riwayat penanganan",
    description:
      "Laporan yang sudah ditangani, diteruskan, atau ditolak oleh perangkat desa.",
    listEndpoint: "petugas-desa/laporan",
    detailEndpoint: "petugas-desa/laporan",
    activeKey: "riwayat-desa",
    statuses: ["diproses", "selesai", "menunggu_tinjauan_camat", "ditolak"],
    filters: [
      {
        value: "semua",
        label: "Semua",
        statuses: ["diproses", "selesai", "menunggu_tinjauan_camat", "ditolak"],
      },
      { value: "diproses", label: "Dalam proses", statuses: ["diproses"] },
      { value: "selesai", label: "Selesai", statuses: ["selesai"] },
      {
        value: "diteruskan",
        label: "Diteruskan ke camat",
        statuses: ["menunggu_tinjauan_camat"],
      },
      { value: "ditolak", label: "Ditolak", statuses: ["ditolak"] },
    ],
  },
  camat: {
    title: "Riwayat",
    description: "Catatan perubahan status laporan yang ditangani kecamatan.",
    listEndpoint: "camat/laporan",
    detailEndpoint: "camat/laporan",
    activeKey: "riwayat-camat",
    statuses: ["diproses", "selesai", "ditolak"],
    filters: [
      {
        value: "semua",
        label: "Semua",
        statuses: ["diproses", "selesai", "ditolak"],
      },
      {
        value: "diproses",
        label: "Ditangani kecamatan",
        statuses: ["diproses"],
      },
      { value: "selesai", label: "Selesai", statuses: ["selesai"] },
      { value: "ditolak", label: "Ditolak", statuses: ["ditolak"] },
    ],
  },
};

const LABEL_STATUS: Record<string, string> = {
  menunggu_validasi_foto: "Menunggu validasi admin",
  menunggu_cek_desa: "Menunggu cek desa",
  menunggu_tinjauan_camat: "Diteruskan ke camat",
  diproses: "Dalam proses",
  selesai: "Selesai diperbaiki",
  ditolak: "Ditolak",
};

const KETERANGAN_STATUS: Record<string, string> = {
  diproses: "Penanganan laporan sedang berjalan.",
  selesai: "Perbaikan laporan ditandai selesai.",
  menunggu_tinjauan_camat: "Laporan diteruskan ke pihak kecamatan.",
  ditolak: "Laporan ditolak pada tahap tindak lanjut.",
};

const KELAS_STATUS: Record<string, string> = {
  menunggu_validasi_foto: "bg-amber-100 text-amber-800",
  menunggu_cek_desa: "bg-amber-100 text-amber-800",
  menunggu_tinjauan_camat: "bg-sky-100 text-sky-800",
  diproses: "bg-teal-100 text-teal-800",
  selesai: "bg-green-100 text-green-800",
  ditolak: "bg-red-100 text-red-800",
};

function formatTanggal(iso: string) {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function waktuTerakhir(laporan: LaporanRiwayat, statuses: string[]) {
  const riwayat = (laporan.riwayat ?? []).filter((item) =>
    statuses.includes(item.status),
  );
  return riwayat[riwayat.length - 1]?.tanggal_perubahan ?? laporan.tanggal_laporan;
}

function LabelStatus({
  status,
  peran,
}: {
  status: string;
  peran: PeranRiwayat;
}) {
  const label =
    status === "diproses"
      ? peran === "desa"
        ? "Ditangani desa · Dalam proses"
        : "Ditangani kecamatan · Dalam proses"
      : LABEL_STATUS[status] ?? status;

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
        KELAS_STATUS[status] ?? "bg-slate-100 text-slate-700"
      }`}
    >
      {label}
    </span>
  );
}

export function RiwayatLaporanDashboard({ peran }: { peran: PeranRiwayat }) {
  const config = KONFIGURASI[peran];
  const [filter, setFilter] = useState("semua");
  const [page, setPage] = useState(1);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [laporan, setLaporan] = useState<LaporanRiwayat[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function muatRiwayat() {
      const token = sessionStorage.getItem("tata_token");
      if (!token) {
        await Promise.resolve();
        if (!cancelled) {
          setError("Sesi login tidak ditemukan. Silakan login ulang.");
          setLoading(false);
        }
        return;
      }

      const headers = { Authorization: `Bearer ${token}` };
      const statusesFilter =
        config.filters.find((item) => item.value === filter)?.statuses ??
        config.statuses;

      try {
        const hasilJumlah = await Promise.all(
          config.statuses.map(async (status) => {
            const params = new URLSearchParams({
              status,
              page: "1",
              limit: "1",
            });
            const response = await fetch(
              `${API_BASE_URL}/${config.listEndpoint}?${params}`,
              { headers },
            );
            const json = await response.json().catch(() => null);
            if (!response.ok) {
              throw new Error(json?.message ?? "Jumlah riwayat gagal dimuat.");
            }
            return [status, Number(json?.data?.total ?? 0)] as const;
          }),
        );
        if (cancelled) return;

        const jumlahPerStatus = Object.fromEntries(hasilJumlah) as Record<
          string,
          number
        >;
        setCounts(jumlahPerStatus);

        const totalFilter = statusesFilter.reduce(
          (sum, status) => sum + (jumlahPerStatus[status] ?? 0),
          0,
        );
        setTotal(totalFilter);
        const batasAmbil = Math.min(page * BATAS_HALAMAN, 50);

        const daftarPerStatus = await Promise.all(
          statusesFilter.map(async (status) => {
            const jumlah = jumlahPerStatus[status] ?? 0;
            if (!jumlah) return [] as LaporanRiwayat[];

            const halamanTerakhir = Math.max(1, Math.ceil(jumlah / batasAmbil));
            const params = new URLSearchParams({
              status,
              page: String(halamanTerakhir),
              limit: String(batasAmbil),
            });
            const response = await fetch(
              `${API_BASE_URL}/${config.listEndpoint}?${params}`,
              { headers },
            );
            const json = await response.json().catch(() => null);
            if (!response.ok) {
              throw new Error(json?.message ?? "Daftar riwayat gagal dimuat.");
            }
            return Array.isArray(json?.data?.items)
              ? (json.data.items as LaporanRiwayat[])
              : [];
          }),
        );
        const ringkasan = daftarPerStatus.flat();
        const detailLaporan = await Promise.all(
          ringkasan.map(async (item) => {
            const response = await fetch(
              `${API_BASE_URL}/${config.detailEndpoint}/${item.id_laporan}`,
              { headers },
            );
            const json = await response.json().catch(() => null);
            if (!response.ok) {
              throw new Error(
                json?.message ??
                  `Riwayat ${item.nomor_tiket} tidak dapat dimuat.`,
              );
            }
            return { ...item, ...json?.data } as LaporanRiwayat;
          }),
        );

        if (cancelled) return;
        detailLaporan.sort(
          (a, b) =>
            new Date(waktuTerakhir(b, config.statuses)).getTime() -
            new Date(waktuTerakhir(a, config.statuses)).getTime(),
        );
        setLaporan(
          detailLaporan.slice((page - 1) * BATAS_HALAMAN, page * BATAS_HALAMAN),
        );
        setError("");
      } catch (caughtError) {
        if (!cancelled) {
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : "Tidak dapat terhubung ke server.",
          );
          setLaporan([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void muatRiwayat();
    return () => {
      cancelled = true;
    };
  }, [config, filter, page]);

  function gantiFilter(value: string) {
    setFilter(value);
    setPage(1);
    setLoading(true);
    setError("");
  }

  const totalHalaman = Math.max(1, Math.ceil(total / BATAS_HALAMAN));

  return (
    <DashboardShell
      active={config.activeKey}
      role={peran === "desa" ? "desa" : "camat"}
    >
      <main className="w-full max-w-[1200px] px-8 py-8 max-[900px]:px-5 max-[900px]:py-6">
        <a
          href={peran === "desa" ? "/desa" : "/camat"}
          className="inline-flex min-h-11 items-center rounded-lg px-2 text-[15px] font-semibold text-toba hover:bg-toba/10"
        >
          ← Kembali ke {peran === "desa" ? "laporan desa" : "laporan eskalasi"}
        </a>
        <div className="mt-3">
          <h1 className="font-display text-2xl font-bold text-deep sm:text-[32px]">
            {config.title}
          </h1>
          <p className="mt-1 text-[15px] text-slate-600">
            {config.description}
          </p>
        </div>

        <div
          className="mt-5 flex gap-1 overflow-x-auto border-b border-slate-200"
          role="tablist"
          aria-label="Filter riwayat laporan"
        >
          {config.filters.map((item) => {
            const aktif = filter === item.value;
            const jumlah = item.statuses.reduce(
              (sum, status) => sum + (counts[status] ?? 0),
              0,
            );
            return (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={aktif}
                onClick={() => gantiFilter(item.value)}
                className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-t-lg px-3.5 text-sm font-semibold ${
                  aktif ? "bg-deep text-white" : "text-slate-600 hover:bg-toba/10"
                }`}
              >
                {item.label}
                <span
                  className={`rounded-full px-1.5 text-xs ${
                    aktif
                      ? "bg-white/20 text-white"
                      : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {jumlah}
                </span>
              </button>
            );
          })}
        </div>

        {error && (
          <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}

        <Card className="mt-4 overflow-hidden p-0">
          {loading ? (
            <p className="p-10 text-center text-slate-600">
              Memuat riwayat penanganan...
            </p>
          ) : laporan.length === 0 ? (
            <p className="p-10 text-center text-slate-600">
              Belum ada riwayat untuk kategori ini.
            </p>
          ) : (
            <ol className="divide-y divide-slate-100">
              {laporan.map((item) => {
                const riwayatPeran = (item.riwayat ?? []).filter((entry) =>
                  config.statuses.includes(entry.status),
                );
                const terbaru = riwayatPeran[riwayatPeran.length - 1];
                return (
                  <li
                    key={item.id_laporan}
                    className="grid gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_auto]"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-bold text-toba">
                        {item.nomor_tiket}
                      </p>
                      <p className="mt-1 font-semibold text-deep">
                        {item.jenis_kerusakan.replaceAll("_", " ")} ·{" "}
                        {item.desa?.nama_desa ?? "-"}
                      </p>
                      <p className="mt-1 text-sm text-slate-600">
                        {item.deskripsi_kerusakan}
                      </p>
                      <p className="mt-2 text-xs text-slate-500">
                        {terbaru
                          ? `Perubahan terakhir ${formatTanggal(terbaru.tanggal_perubahan)}`
                          : `Laporan dibuat ${formatTanggal(item.tanggal_laporan)}`}
                        {terbaru?.pengubah?.nama
                          ? ` · ${terbaru.pengubah.nama}`
                          : ""}
                      </p>

                      {riwayatPeran.length > 0 && (
                        <ol className="mt-4 space-y-3 border-l border-toba/25 pl-4">
                          {riwayatPeran.map((entry) => (
                            <li
                              key={entry.id_riwayat}
                              className="relative text-sm"
                            >
                              <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-toba ring-1 ring-toba/30" />
                              <div className="flex flex-wrap items-center gap-2">
                                <LabelStatus status={entry.status} peran={peran} />
                                <span className="text-xs text-slate-500">
                                  {formatTanggal(entry.tanggal_perubahan)}
                                  {entry.pengubah?.nama
                                    ? ` · ${entry.pengubah.nama}`
                                    : ""}
                                </span>
                              </div>
                              <p className="mt-1 whitespace-pre-wrap text-slate-600">
                                {entry.alasan ??
                                  KETERANGAN_STATUS[entry.status] ??
                                  "Perubahan status laporan dicatat."}
                              </p>
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>
                    <div className="sm:pt-1">
                      <LabelStatus status={item.status} peran={peran} />
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </Card>

        <div className="mt-4 flex items-center justify-between gap-3 text-sm text-slate-600">
          <span>
            {total
              ? `Menampilkan ${(page - 1) * BATAS_HALAMAN + 1}–${Math.min(page * BATAS_HALAMAN, total)} dari ${total} laporan`
              : "0 laporan"}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => {
                setLoading(true);
                setPage((current) => current - 1);
              }}
              className="h-10 rounded-lg px-3 font-semibold disabled:opacity-40"
              aria-label="Halaman sebelumnya"
            >
              ‹
            </button>
            <span className="font-semibold text-deep">
              {page} / {totalHalaman}
            </span>
            <button
              type="button"
              disabled={page >= totalHalaman || loading}
              onClick={() => {
                setLoading(true);
                setPage((current) => current + 1);
              }}
              className="h-10 rounded-lg px-3 font-semibold disabled:opacity-40"
              aria-label="Halaman berikutnya"
            >
              ›
            </button>
          </div>
        </div>
      </main>
    </DashboardShell>
  );
}
