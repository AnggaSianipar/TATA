"use client";

// Antrean perangkat desa: daftar laporan dari API dan detail foto. Aksi verifikasi menyusul.
import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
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
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Laporan | null>(null);

  useEffect(() => {
    async function muat() {
      const token = sessionStorage.getItem("tata_token");
      if (!token) {
        setError("Sesi login tidak ditemukan. Silakan login ulang.");
        setLoading(false);
        return;
      }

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
    }
    muat();
  }, []);

  const namaJenis = (kode: string) => labelJenis[kode] ?? kode;

  return (
    <DashboardShell active="desa" role="desa">
      <main className="w-full max-w-[1200px] px-8 py-8 max-[900px]:px-5 max-[900px]:py-6">
        <div>
          <h1 className="font-display text-[32px] font-bold leading-10 text-deep">
            Dashboard perangkat desa
          </h1>
          <p className="mt-1 text-base text-slate-600">
            {items.length} laporan di wilayah desa. Periksa lokasi dan foto sebelum menindaklanjuti.
          </p>
        </div>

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
                        onClick={() => setSelected(item)}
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

              <p className="mt-5 border-t border-slate-100 pt-4 text-sm text-slate-600">
                Status: {LABEL_STATUS[selected.status] ?? selected.status}
              </p>
            </Card>
          )}
        </div>
      </main>
    </DashboardShell>
  );
}