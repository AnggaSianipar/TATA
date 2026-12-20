"use client";

// Antrean camat: ringkasan jumlah per status, daftar laporan yang diteruskan dari desa, detail foto, dan tindak lanjut.
import { useCallback, useEffect, useState } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { RingkasanLaporan } from "@/components/dashboard/RingkasanLaporan";
import { Card } from "@/components/ui/Card";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api";
const FILE_BASE_URL = API_BASE_URL.replace(/\/api\/?$/, "");

// Backend hanya menerima satu status per permintaan, jadi tiap tab memakai satu status.
const TABS = [
  { value: "menunggu_tinjauan_camat", label: "Perlu tindak lanjut" },
  { value: "diproses", label: "Ditangani kecamatan" },
  { value: "selesai", label: "Selesai" },
  { value: "ditolak", label: "Ditolak" },
] as const;

type StatusValue = (typeof TABS)[number]["value"];

const LABEL_STATUS: Record<string, string> = {
  menunggu_tinjauan_camat: "Menunggu tinjauan camat",
  diproses: "Ditangani kecamatan",
  selesai: "Selesai",
  ditolak: "Ditolak",
};

type Foto = { path_foto: string };

type Laporan = {
  id_laporan: number;
  nomor_tiket: string;
  jenis_kerusakan: string;
  deskripsi_kerusakan: string;
  latitude: number;
  longitude: number;
  tanggal_laporan: string;
  status: string;
  desa?: { nama_desa: string } | null;
  foto?: Foto[] | null;
};

type KelompokKerusakan = {
  kelompok: string;
  jenis: { kode: string; label: string }[];
};

function formatTanggal(iso: string) {
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function CamatPage() {
  const [status, setStatus] = useState<StatusValue>("menunggu_tinjauan_camat");
  const [items, setItems] = useState<Laporan[]>([]);
  const [labelJenis, setLabelJenis] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState<Laporan | null>(null);
  const [alasan, setAlasan] = useState("");

  const muat = useCallback(async () => {
    const token = sessionStorage.getItem("tata_token");
    if (!token) {
      setError("Sesi login tidak ditemukan. Silakan login ulang.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ status, page: "1", limit: "20" });
      const [res, resJenis] = await Promise.all([
        fetch(`${API_BASE_URL}/camat/laporan?${params}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE_URL}/jenis-kerusakan`).catch(() => null),
      ]);

      if (resJenis?.ok) {
        const dataJenis = await resJenis.json().catch(() => null);
        const peta: Record<string, string> = {};
        ((dataJenis?.data ?? []) as KelompokKerusakan[]).forEach((kelompok) =>
          kelompok.jenis.forEach((jenis) => {
            peta[jenis.kode] = jenis.label;
          }),
        );
        setLabelJenis(peta);
      }

      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(json?.message ?? "Daftar laporan tidak dapat dimuat.");
        return;
      }
      setItems(Array.isArray(json?.data?.items) ? json.data.items : []);
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    muat();
  }, [muat]);

  const namaJenis = (kode: string) => labelJenis[kode] ?? kode;

  function gantiTab(value: StatusValue) {
    setStatus(value);
    setSelected(null);
    setAlasan("");
    setNotice("");
    setError("");
  }

  async function ubahStatus(tujuan: "diproses" | "selesai" | "ditolak") {
    if (!selected) return;
    const token = sessionStorage.getItem("tata_token");
    if (!token) {
      setError("Sesi login tidak ditemukan. Silakan login ulang.");
      return;
    }
    if (tujuan === "ditolak" && !alasan.trim()) {
      setError("Alasan wajib diisi jika laporan ditolak.");
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(
        `${API_BASE_URL}/camat/laporan/${selected.id_laporan}/status`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status: tujuan,
            alasan: tujuan === "ditolak" ? alasan.trim() : "",
          }),
        },
      );
      const json = await res.json().catch(() => null);

      if (!res.ok) {
        setError(json?.message ?? "Perubahan status gagal disimpan.");
        return;
      }

      setNotice(`Laporan ${selected.nomor_tiket} diubah menjadi ${LABEL_STATUS[tujuan]}.`);
      setSelected(null);
      setAlasan("");
      await muat();
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <DashboardShell active="camat" role="camat">
      <main className="w-full max-w-[1200px] px-8 py-8 max-[900px]:px-5 max-[900px]:py-6">
        <RingkasanLaporan
          base="camat"
          cards={[
            { label: "Perlu tindak lanjut", status: "menunggu_tinjauan_camat" },
            { label: "Ditangani kecamatan", status: "diproses" },
            { label: "Selesai", status: "selesai" },
          ]}
        />

        <div>
          <h1 className="font-display text-[32px] font-bold leading-10 text-deep">
            Dashboard camat
          </h1>
          <p className="mt-1 text-base text-slate-600">
            {items.length} laporan pada tab ini. Tindak lanjuti laporan yang membutuhkan dukungan kecamatan.
          </p>
        </div>

        <div
          className="mt-6 flex gap-1 overflow-x-auto"
          role="tablist"
          aria-label="Filter status laporan camat"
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
            ) : items.length === 0 ? (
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
                    {items.map((item) => (
                      <tr
                        key={item.id_laporan}
                        onClick={() => {
                          setSelected(item);
                          setAlasan("");
                          setError("");
                          setNotice("");
                        }}
                        className={`cursor-pointer border-b border-slate-100 last:border-0 hover:bg-slate-50 ${
                          selected?.id_laporan === item.id_laporan ? "bg-toba/[.06]" : ""
                        }`}
                      >
                        <td className="px-4 py-4 font-semibold text-toba">{item.nomor_tiket}</td>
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
                  <p className="font-mono font-bold text-deep">{selected.nomor_tiket}</p>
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

              <p className="mt-4 text-sm text-slate-600">
                Status: {LABEL_STATUS[selected.status] ?? selected.status}
              </p>

              {selected.status === "menunggu_tinjauan_camat" ? (
                <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => ubahStatus("diproses")}
                    className="h-11 w-full rounded-lg bg-deep font-semibold text-white disabled:opacity-50"
                  >
                    {busy ? "Menyimpan..." : "Tangani di kecamatan"}
                  </button>

                  <label className="block text-sm font-semibold">
                    Alasan jika ditolak
                    <textarea
                      className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-[15px] outline-none focus:border-toba"
                      rows={3}
                      value={alasan}
                      onChange={(event) => setAlasan(event.target.value)}
                      placeholder="Contoh: Laporan sudah ditangani desa sebelumnya."
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busy || !alasan.trim()}
                    onClick={() => ubahStatus("ditolak")}
                    className="h-11 w-full rounded-lg border border-red-300 font-semibold text-red-700 disabled:opacity-50"
                  >
                    Tolak laporan
                  </button>
                </div>
              ) : selected.status === "diproses" ? (
                <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => ubahStatus("selesai")}
                    className="h-11 w-full rounded-lg bg-deep font-semibold text-white disabled:opacity-50"
                  >
                    {busy ? "Menyimpan..." : "Tandai selesai"}
                  </button>
                </div>
              ) : (
                <p className="mt-5 border-t border-slate-100 pt-4 text-sm text-slate-600">
                  Laporan ini tidak memerlukan tindakan lagi dari kecamatan.
                </p>
              )}
            </Card>
          )}
        </div>
      </main>
    </DashboardShell>
  );
}