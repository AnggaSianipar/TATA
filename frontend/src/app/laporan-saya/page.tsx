"use client";

// Halaman laporan warga: mengambil daftar laporan dan daftar jenis kerusakan dari API, dengan tab status, pencarian, dan link ke detail.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { Button } from "@/components/ui/Button";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api";

const STATUS_TABS = ["Semua", "Menunggu", "Diproses", "Selesai", "Ditolak"];

// Label ramah untuk setiap status dari backend.
const LABEL_STATUS: Record<string, string> = {
  menunggu_validasi_foto: "Menunggu validasi foto",
  menunggu_cek_desa: "Menunggu cek desa",
  menunggu_tinjauan_camat: "Menunggu tinjauan camat",
  diproses: "Diproses",
  selesai: "Selesai",
  ditolak: "Ditolak",
};

type Laporan = {
  id_laporan: number;
  nomor_tiket: string;
  jenis_kerusakan: string;
  status: string;
};

type JenisKerusakan = {
  kode: string;
  label: string;
};

type KelompokKerusakan = {
  kelompok: string;
  jenis: JenisKerusakan[];
};

export default function LaporanSayaPage() {
  const [laporan, setLaporan] = useState<Laporan[]>([]);
  const [labelJenis, setLabelJenis] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState(STATUS_TABS[0]);
  const [query, setQuery] = useState("");

  useEffect(() => {
    async function muatLaporan() {
      const token = sessionStorage.getItem("tata_token");
      if (!token) {
        setError("Sesi login tidak ditemukan. Silakan login ulang.");
        setLoading(false);
        return;
      }

      try {
        const [res, resJenis] = await Promise.all([
          fetch(`${API_BASE_URL}/laporan`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${API_BASE_URL}/jenis-kerusakan`).catch(() => null),
        ]);

        // Label jenis kerusakan bersifat tambahan; kalau gagal, kode tetap ditampilkan.
        if (resJenis?.ok) {
          const dataJenis = await resJenis.json().catch(() => null);
          const peta: Record<string, string> = {};
          (dataJenis?.data ?? []).forEach((kelompok: KelompokKerusakan) => {
            kelompok.jenis.forEach((jenis) => {
              peta[jenis.kode] = jenis.label;
            });
          });
          setLabelJenis(peta);
        }

        const json = await res.json().catch(() => null);

        if (!res.ok) {
          setError(json?.message ?? "Laporan tidak dapat dimuat.");
          return;
        }

        setLaporan(Array.isArray(json?.data?.items) ? json.data.items : []);
      } catch {
        setError("Tidak dapat terhubung ke server.");
      } finally {
        setLoading(false);
      }
    }
    muatLaporan();
  }, []);

  const searchTerm = query.trim().toLowerCase();

  const namaJenis = (kode: string) => labelJenis[kode] ?? kode;
  const namaStatus = (status: string) => LABEL_STATUS[status] ?? status;

  // Tab status dicocokkan dengan kata kunci di status asli dari backend.
  const countByTab = useMemo(() => {
    const counts: Record<string, number> = {};
    STATUS_TABS.forEach((tab) => {
      counts[tab] =
        tab === "Semua"
          ? laporan.length
          : laporan.filter((item) =>
              item.status.toLowerCase().includes(tab.toLowerCase()),
            ).length;
    });
    return counts;
  }, [laporan]);

  const filtered = useMemo(() => {
    return laporan.filter((item) => {
      const cocokTab =
        activeTab === "Semua" ||
        item.status.toLowerCase().includes(activeTab.toLowerCase());
      const cocokCari =
        !searchTerm ||
        item.nomor_tiket.toLowerCase().includes(searchTerm) ||
        namaJenis(item.jenis_kerusakan).toLowerCase().includes(searchTerm);
      return cocokTab && cocokCari;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [laporan, activeTab, searchTerm, labelJenis]);

  return (
    <DashboardShell active="laporan-saya">
      <main className="w-full max-w-[1200px] px-8 py-8 max-[900px]:px-5 max-[900px]:py-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-[32px] font-bold leading-10 text-deep">
              Laporan saya
            </h1>
            <p className="mt-1 text-base text-slate-600">
              {laporan.length} laporan dikirim sejak bergabung.
            </p>
          </div>
          <Button href="/buat-laporan">＋ Buat laporan</Button>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <StatusTabs
            tabs={STATUS_TABS}
            activeTab={activeTab}
            counts={countByTab}
            onChange={setActiveTab}
          />
          <SearchInput value={query} onChange={setQuery} />
        </div>

        {error && (
          <p className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {loading ? (
          <p className="mt-6 text-slate-600">Memuat laporan...</p>
        ) : filtered.length === 0 ? (
          <EmptyState
            title={
              searchTerm
                ? `Tidak ada laporan untuk “${query.trim()}”`
                : "Anda belum pernah melapor"
            }
            description="Laporan yang Anda kirim akan muncul di sini beserta statusnya."
            buttonLabel="Buat laporan"
          />
        ) : (
          <ul className="mt-6 flex flex-col gap-3">
            {filtered.map((item) => (
              <li key={item.id_laporan}>
                <Link
                  href={`/laporan-saya/${item.id_laporan}`}
                  className="block rounded-xl border border-slate-200 bg-white p-5 hover:border-toba"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-deep">
                      {item.nomor_tiket}
                    </span>
                    <span className="rounded-full bg-toba/10 px-3 py-1 text-sm font-semibold text-toba">
                      {namaStatus(item.status)}
                    </span>
                  </div>
                  <p className="mt-2 text-[15px] text-slate-600">
                    {namaJenis(item.jenis_kerusakan)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </DashboardShell>
  );
}

/* ---------- Tab status ---------- */

type StatusTabsProps = {
  tabs: string[];
  activeTab: string;
  counts: Record<string, number>;
  onChange: (tab: string) => void;
};

function StatusTabs({ tabs, activeTab, counts, onChange }: StatusTabsProps) {
  return (
    <div
      className="flex gap-1 overflow-x-auto"
      role="tablist"
      aria-label="Filter status laporan"
    >
      {tabs.map((tab) => {
        const isActive = tab === activeTab;

        return (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab)}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3.5 text-[15px] font-semibold ${
              isActive
                ? "bg-deep text-white"
                : "text-slate-600 hover:bg-toba/10"
            }`}
          >
            {tab}{" "}
            <span
              className={`rounded-full px-1.5 text-xs ${
                isActive
                  ? "bg-white/20 text-white"
                  : "bg-slate-200 text-slate-700"
              }`}
            >
              {counts[tab] ?? 0}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Kolom pencarian ---------- */

type SearchInputProps = {
  value: string;
  onChange: (value: string) => void;
};

function SearchInput({ value, onChange }: SearchInputProps) {
  return (
    <label className="relative w-80 max-w-full">
      <span className="sr-only">Cari nomor tiket atau jenis kerusakan</span>
      <span className="absolute left-3 top-2.5 text-lg text-slate-500">⌕</span>
      <input
        className="h-11 w-full rounded-lg border border-slate-300 bg-white px-10 text-base outline-none focus:border-toba focus:ring-4 focus:ring-toba/15"
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Cari nomor tiket atau jenis kerusakan"
      />
    </label>
  );
}