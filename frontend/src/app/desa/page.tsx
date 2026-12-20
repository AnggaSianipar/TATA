"use client";

// Antrean perangkat desa: ringkasan jumlah per status, daftar laporan dari API, detail foto, dan verifikasi.
import { useCallback, useEffect, useState } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { RingkasanLaporan } from "@/components/dashboard/RingkasanLaporan";
import { Card } from "@/components/ui/Card";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api";
const FILE_BASE_URL = API_BASE_URL.replace(/\/api\/?$/, "");

const LABEL_STATUS: Record<string, string> = {
  menunggu_cek_desa: "Menunggu cek desa",
  diproses: "Diproses",
  menunggu_tinjauan_camat: "Menunggu tinjauan camat",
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

export default function DesaPage() {
  const [items, setItems] = useState<Laporan[]>([]);
  const [labelJenis, setLabelJenis] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState<Laporan | null>(null);
  const [ditanganiDesa, setDitanganiDesa] = useState<boolean | null>(null);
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
      const [res, resJenis] = await Promise.all([
        fetch(`${API_BASE_URL}/petugas-desa/laporan`, {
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
  }, []);

  useEffect(() => {
    muat();
  }, [muat]);

  const namaJenis = (kode: string) => labelJenis[kode] ?? kode;

  function pilihLaporan(item: Laporan) {
    setSelected(item);
    setDitanganiDesa(null);
    setAlasan("");
    setError("");
    setNotice("");
  }

  async function kirimVerifikasi(valid: boolean) {
    if (!selected) return;
    const token = sessionStorage.getItem("tata_token");
    if (!token) {
      setError("Sesi login tidak ditemukan. Silakan login ulang.");
      return;
    }

    let body: Record<string, unknown>;
    if (valid) {
      if (ditanganiDesa === null) {
        setError("Pilih dulu: ditangani desa, atau diteruskan ke camat.");
        return;
      }
      body = { valid: true, ditangani_desa: ditanganiDesa };
    } else {
      if (!alasan.trim()) {
        setError("Alasan wajib diisi jika laporan ditolak.");
        return;
      }
      body = { valid: false, alasan: alasan.trim() };
    }

    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(
        `${API_BASE_URL}/petugas-desa/laporan/${selected.id_laporan}/verifikasi`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        },
      );
      const json = await res.json().catch(() => null);

      if (!res.ok) {
        setError(json?.message ?? "Verifikasi gagal disimpan.");
        return;
      }

      const hasil = !valid
        ? "ditolak"
        : ditanganiDesa
          ? "ditangani desa"
          : "diteruskan ke camat";
      setNotice(`Laporan ${selected.nomor_tiket} ${hasil}.`);
      setSelected(null);
      setDitanganiDesa(null);
      setAlasan("");
      await muat();
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setBusy(false);
    }
  }

  const bisaVerifikasi = selected?.status === "menunggu_cek_desa";

  return (
    <DashboardShell active="desa" role="desa">
      <main className="w-full max-w-[1200px] px-8 py-8 max-[900px]:px-5 max-[900px]:py-6">
        <RingkasanLaporan
          base="petugas-desa"
          cards={[
            { label: "Laporan masuk", status: "menunggu_cek_desa" },
            { label: "Dalam proses", status: "diproses" },
            { label: "Selesai", status: "selesai" },
          ]}
        />

        <div>
          <h1 className="font-display text-[32px] font-bold leading-10 text-deep">
            Dashboard perangkat desa
          </h1>
          <p className="mt-1 text-base text-slate-600">
            {items.length} laporan di wilayah desa. Periksa lokasi dan foto sebelum menindaklanjuti.
          </p>
        </div>

        {notice && (
          <p className="mt-6 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
            {notice}
          </p>
        )}
        {error && (
          <p className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_380px]">
          <Card className="overflow-hidden p-0">
            {loading ? (
              <p className="p-10 text-center text-slate-600">Memuat laporan...</p>
            ) : items.length === 0 ? (
              <p className="p-10 text-center text-slate-600">
                Belum ada laporan untuk ditampilkan.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[15px]">
                  <thead className="border-b border-slate-200 bg-slate-50 text-sm text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Tiket</th>
                      <th className="px-3 py-3 font-semibold">Jenis</th>
                      <th className="px-3 py-3 font-semibold">Tanggal</th>
                      <th className="px-3 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr
                        key={item.id_laporan}
                        onClick={() => pilihLaporan(item)}
                        className={`cursor-pointer border-b border-slate-100 last:border-0 hover:bg-slate-50 ${
                          selected?.id_laporan === item.id_laporan ? "bg-toba/[.06]" : ""
                        }`}
                      >
                        <td className="px-4 py-4 font-semibold text-toba">
                          {item.nomor_tiket}
                        </td>
                        <td className="px-3 py-4">{namaJenis(item.jenis_kerusakan)}</td>
                        <td className="whitespace-nowrap px-3 py-4">
                          {formatTanggal(item.tanggal_laporan)}
                        </td>
                        <td className="px-3 py-4">
                          {LABEL_STATUS[item.status] ?? item.status}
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

              {bisaVerifikasi ? (
                <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                  <p className="text-sm font-semibold">Laporan ini ditangani siapa?</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDitanganiDesa(true)}
                      className={`h-11 rounded-lg border text-sm font-semibold ${
                        ditanganiDesa === true
                          ? "border-deep bg-deep text-white"
                          : "border-slate-300 text-slate-700"
                      }`}
                    >
                      Ditangani desa
                    </button>
                    <button
                      type="button"
                      onClick={() => setDitanganiDesa(false)}
                      className={`h-11 rounded-lg border text-sm font-semibold ${
                        ditanganiDesa === false
                          ? "border-deep bg-deep text-white"
                          : "border-slate-300 text-slate-700"
                      }`}
                    >
                      Teruskan ke camat
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => kirimVerifikasi(true)}
                    className="h-11 w-full rounded-lg bg-deep font-semibold text-white disabled:opacity-50"
                  >
                    {busy ? "Menyimpan..." : "Simpan verifikasi"}
                  </button>

                  <label className="block text-sm font-semibold">
                    Alasan jika ditolak
                    <textarea
                      className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-[15px] outline-none focus:border-toba"
                      rows={3}
                      value={alasan}
                      onChange={(event) => setAlasan(event.target.value)}
                      placeholder="Contoh: Lokasi tidak sesuai dengan foto."
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busy || !alasan.trim()}
                    onClick={() => kirimVerifikasi(false)}
                    className="h-11 w-full rounded-lg border border-red-300 font-semibold text-red-700 disabled:opacity-50"
                  >
                    Tolak laporan
                  </button>
                </div>
              ) : (
                <p className="mt-5 border-t border-slate-100 pt-4 text-sm text-slate-600">
                  Laporan ini tidak sedang menunggu pemeriksaan desa.
                </p>
              )}
            </Card>
          )}
        </div>
      </main>
    </DashboardShell>
  );
}