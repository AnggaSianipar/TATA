"use client";

// Antrean admin: daftar laporan dari API, ringkasan jumlah per status, detail foto, dan validasi foto.
import { useCallback, useEffect, useMemo, useState } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { RingkasanLaporan } from "@/components/dashboard/RingkasanLaporan";
import { Card } from "@/components/ui/Card";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api";
const FILE_BASE_URL = API_BASE_URL.replace(/\/api\/?$/, "");
const LIMIT = 10;

// Backend hanya menerima satu status per permintaan, jadi tiap tab memakai satu status.
const TABS = [
  { value: "menunggu_validasi_foto", label: "Menunggu validasi" },
  { value: "menunggu_cek_desa", label: "Sudah diteruskan" },
  { value: "ditolak", label: "Ditolak" },
] as const;

type StatusValue = (typeof TABS)[number]["value"];

type Foto = { path_foto: string };
type Desa = { nama_desa: string };

type Laporan = {
  id_laporan: number;
  nomor_tiket: string;
  jenis_kerusakan: string;
  deskripsi_kerusakan: string;
  latitude: number;
  longitude: number;
  tanggal_laporan: string;
  status: string;
  desa?: Desa | null;
  foto?: Foto[] | null;
};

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

export default function AdminPage() {
  const [status, setStatus] = useState<StatusValue>("menunggu_validasi_foto");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<Laporan[]>([]);
  const [total, setTotal] = useState(0);
  const [labelJenis, setLabelJenis] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState<Laporan | null>(null);
  const [alasan, setAlasan] = useState("");

  useEffect(() => {
    fetch(`${API_BASE_URL}/jenis-kerusakan`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const peta: Record<string, string> = {};
        ((json?.data ?? []) as KelompokKerusakan[]).forEach((kelompok) =>
          kelompok.jenis.forEach((jenis) => {
            peta[jenis.kode] = jenis.label;
          }),
        );
        setLabelJenis(peta);
      })
      .catch(() => setLabelJenis({}));
  }, []);

  const muatLaporan = useCallback(async () => {
    const token = ambilToken();
    if (!token) {
      setError("Sesi login tidak ditemukan. Silakan login ulang.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        status,
        page: String(page),
        limit: String(LIMIT),
      });
      const res = await fetch(`${API_BASE_URL}/admin/laporan?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json().catch(() => null);

      if (!res.ok) {
        setError(json?.message ?? "Daftar laporan tidak dapat dimuat.");
        return;
      }

      setItems(Array.isArray(json?.data?.items) ? json.data.items : []);
      setTotal(json?.data?.total ?? 0);
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, [status, page]);

  useEffect(() => {
    muatLaporan();
  }, [muatLaporan]);

  const namaJenis = (kode: string) => labelJenis[kode] ?? kode;

  const tampil = useMemo(() => {
    const cari = query.trim().toLowerCase();
    if (!cari) return items;
    return items.filter(
      (item) =>
        item.nomor_tiket.toLowerCase().includes(cari) ||
        (item.desa?.nama_desa ?? "").toLowerCase().includes(cari) ||
        namaJenis(item.jenis_kerusakan).toLowerCase().includes(cari),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, query, labelJenis]);

  const totalHalaman = Math.max(1, Math.ceil(total / LIMIT));
  const bisaValidasi = selected?.status === "menunggu_validasi_foto";

  function gantiTab(value: StatusValue) {
    setStatus(value);
    setPage(1);
    setSelected(null);
    setAlasan("");
    setNotice("");
  }

  async function kirimValidasi(valid: boolean) {
    if (!selected) return;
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
        `${API_BASE_URL}/admin/laporan/${selected.id_laporan}/validasi-foto`,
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
          ? `Laporan ${selected.nomor_tiket} valid dan diteruskan ke desa.`
          : `Laporan ${selected.nomor_tiket} ditolak.`,
      );
      setSelected(null);
      setAlasan("");
      await muatLaporan();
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
          base="admin"
          cards={[
            { label: "Antrean validasi", status: "menunggu_validasi_foto" },
            { label: "Diteruskan ke desa", status: "menunggu_cek_desa" },
            { label: "Ditolak", status: "ditolak" },
          ]}
        />

        <div>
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
                className={`inline-flex min-h-11 shrink-0 items-center rounded-lg px-3.5 text-[15px] font-semibold ${
                  aktif ? "bg-deep text-white" : "text-slate-600 hover:bg-toba/10"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="mt-3">
          <input
            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-4 text-base outline-none focus:border-toba focus:ring-4 focus:ring-toba/15"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cari tiket, desa, atau jenis kerusakan"
            aria-label="Cari laporan"
          />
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

        <div className="mt-4 grid items-start gap-6 lg:grid-cols-[1fr_380px]">
          <Card className="overflow-hidden p-0">
            {loading ? (
              <p className="p-10 text-center text-slate-600">Memuat laporan...</p>
            ) : tampil.length === 0 ? (
              <p className="p-10 text-center text-slate-600">
                Tidak ada laporan pada tab ini.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[15px]">
                  <thead className="border-b border-slate-200 bg-slate-50 text-sm text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Tiket</th>
                      <th className="px-3 py-3 font-semibold">Desa</th>
                      <th className="px-3 py-3 font-semibold">Jenis</th>
                      <th className="px-3 py-3 font-semibold">Tanggal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tampil.map((item) => (
                      <tr
                        key={item.id_laporan}
                        onClick={() => {
                          setSelected(item);
                          setAlasan("");
                          setError("");
                          setNotice("");
                        }}
                        className={`cursor-pointer border-b border-slate-100 last:border-0 hover:bg-slate-50 ${
                          selected?.id_laporan === item.id_laporan
                            ? "bg-toba/[.06]"
                            : ""
                        }`}
                      >
                        <td className="px-4 py-4 font-semibold text-toba">
                          {item.nomor_tiket}
                        </td>
                        <td className="px-3 py-4">{item.desa?.nama_desa ?? "-"}</td>
                        <td className="px-3 py-4">{namaJenis(item.jenis_kerusakan)}</td>
                        <td className="whitespace-nowrap px-3 py-4">
                          {formatTanggal(item.tanggal_laporan)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {selected && (
            <Card className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono font-bold text-deep">
                    {selected.nomor_tiket}
                  </p>
                  <p className="text-sm text-slate-600">
                    {namaJenis(selected.jenis_kerusakan)} · {selected.desa?.nama_desa ?? "-"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="text-sm font-semibold text-toba"
                >
                  Tutup
                </button>
              </div>

              <p className="mt-4 text-[15px]">{selected.deskripsi_kerusakan}</p>
              <p className="mt-2 font-mono text-sm text-slate-600">
                {selected.latitude}, {selected.longitude}
              </p>

              {selected.foto && selected.foto.length > 0 && (
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {selected.foto.map((foto) => (
                    <a
                      key={foto.path_foto}
                      href={`${FILE_BASE_URL}/uploads/${foto.path_foto}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`${FILE_BASE_URL}/uploads/${foto.path_foto}`}
                        alt={`Foto ${selected.nomor_tiket}`}
                        className="h-24 w-full rounded-lg object-cover"
                      />
                    </a>
                  ))}
                </div>
              )}

              {bisaValidasi ? (
                <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => kirimValidasi(true)}
                    className="h-11 w-full rounded-lg bg-deep font-semibold text-white disabled:opacity-50"
                  >
                    {busy ? "Menyimpan..." : "Foto valid"}
                  </button>

                  <label className="block text-sm font-semibold">
                    Alasan jika ditolak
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
                    onClick={() => kirimValidasi(false)}
                    className="h-11 w-full rounded-lg border border-red-300 font-semibold text-red-700 disabled:opacity-50"
                  >
                    Tolak laporan
                  </button>
                </div>
              ) : (
                <p className="mt-5 border-t border-slate-100 pt-4 text-sm text-slate-600">
                  Laporan ini sudah diproses, jadi tidak bisa divalidasi lagi.
                </p>
              )}
            </Card>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
          <span>
            Halaman {page} dari {totalHalaman}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="h-11 rounded-lg px-4 font-semibold text-slate-600 disabled:opacity-40"
            >
              ‹ Sebelumnya
            </button>
            <button
              type="button"
              disabled={page >= totalHalaman}
              onClick={() => setPage((p) => p + 1)}
              className="h-11 rounded-lg px-4 font-semibold text-slate-600 disabled:opacity-40"
            >
              Berikutnya ›
            </button>
          </div>
        </div>
      </main>
    </DashboardShell>
  );
}