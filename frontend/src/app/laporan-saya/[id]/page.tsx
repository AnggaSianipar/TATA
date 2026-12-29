"use client";

// Detail laporan milik warga: data laporan, foto, dan riwayat status dari API.
import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { LocationMap } from "@/components/map/LocationMap";
import { Card } from "@/components/ui/Card";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api";
const FILE_BASE_URL = API_BASE_URL.replace(/\/api\/?$/, "");

const LABEL_STATUS: Record<string, string> = {
  menunggu_validasi_foto: "Menunggu validasi foto",
  menunggu_cek_desa: "Menunggu cek desa",
  menunggu_tinjauan_camat: "Menunggu tinjauan camat",
  diproses: "Diproses",
  selesai: "Selesai",
  ditolak: "Ditolak",
};

type Foto = { path_foto: string; status_validasi: string };
type Riwayat = {
  status: string;
  alasan: string | null;
  tanggal_perubahan: string;
};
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
  riwayat?: Riwayat[] | null;
};
type KelompokKerusakan = {
  kelompok: string;
  jenis: { kode: string; label: string }[];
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

function DetailLaporanSayaPage() {
  const params = useParams<{ id: string }>();
  const [laporan, setLaporan] = useState<Laporan | null>(null);
  const [labelJenis, setLabelJenis] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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
          fetch(`${API_BASE_URL}/laporan/${params.id}`, {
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
          setError(json?.message ?? "Laporan tidak dapat dimuat.");
          return;
        }
        setLaporan(json?.data ?? null);
      } catch {
        setError("Tidak dapat terhubung ke server.");
      } finally {
        setLoading(false);
      }
    }
    muat();
  }, [params.id]);

  const namaJenis = (kode: string) => labelJenis[kode] ?? kode;

  return (
    <DashboardShell active="laporan-saya">
      <main className="w-full max-w-[1200px] px-8 py-8 max-[900px]:px-5 max-[900px]:py-6">
        <Link
          href="/laporan-saya"
          className="inline-flex min-h-11 items-center rounded-lg px-2 text-[15px] font-semibold text-toba hover:bg-toba/10"
        >
          ← Laporan saya
        </Link>

        {loading && <p className="mt-6 text-slate-600">Memuat laporan...</p>}

        {error && (
          <p className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {laporan && (
          <div className="mt-4 grid items-start gap-6 lg:grid-cols-[1fr_360px]">
            <Card className="p-6">
              <p className="font-mono text-xl font-bold text-deep">
                {laporan.nomor_tiket}
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Dikirim {formatTanggal(laporan.tanggal_laporan)}
              </p>

              <dl className="mt-6 grid gap-4 text-[15px] sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-slate-600">Jenis kerusakan</dt>
                  <dd className="font-semibold">{namaJenis(laporan.jenis_kerusakan)}</dd>
                </div>
                <div>
                  <dt className="text-sm text-slate-600">Desa</dt>
                  <dd className="font-semibold">{laporan.desa?.nama_desa ?? "-"}</dd>
                </div>
                <div>
                  <dt className="text-sm text-slate-600">Status</dt>
                  <dd className="font-semibold">
                    {LABEL_STATUS[laporan.status] ?? laporan.status}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-slate-600">Koordinat</dt>
                  <dd className="font-mono">
                    {laporan.latitude}, {laporan.longitude}
                  </dd>
                </div>
              </dl>

              <div className="mt-6 border-t border-slate-100 pt-4">
                <p className="text-sm text-slate-600">Deskripsi</p>
                <p className="mt-1 text-[15px]">{laporan.deskripsi_kerusakan}</p>
              </div>

              <div className="mt-6 border-t border-slate-100 pt-4">
                <h2 className="font-display text-lg font-semibold text-deep">
                  Lokasi laporan
                </h2>
                <LocationMap
                  latitude={laporan.latitude}
                  longitude={laporan.longitude}
                  title={`Peta lokasi laporan ${laporan.nomor_tiket}`}
                />
              </div>
            </Card>

            <div className="flex flex-col gap-6">
              <Card className="p-5">
                <h2 className="font-display text-lg font-semibold text-deep">Foto</h2>
                {laporan.foto && laporan.foto.length > 0 ? (
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {laporan.foto.map((foto) => (
                      <a
                        key={foto.path_foto}
                        href={`${FILE_BASE_URL}/uploads/${foto.path_foto}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`${FILE_BASE_URL}/uploads/${foto.path_foto}`}
                          alt={`Foto ${laporan.nomor_tiket}`}
                          className="h-28 w-full rounded-lg object-cover"
                        />
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-slate-600">Belum ada foto.</p>
                )}
              </Card>

              <Card className="p-5">
                <h2 className="font-display text-lg font-semibold text-deep">
                  Riwayat status
                </h2>
                {laporan.riwayat && laporan.riwayat.length > 0 ? (
                  <ol className="mt-4 space-y-4">
                    {laporan.riwayat.map((item, index) => (
                      <li key={`${item.tanggal_perubahan}-${index}`} className="text-[15px]">
                        <p className="font-semibold">
                          {LABEL_STATUS[item.status] ?? item.status}
                        </p>
                        <p className="text-sm text-slate-600">
                          {formatTanggal(item.tanggal_perubahan)}
                        </p>
                        {item.alasan && (
                          <p className="mt-1 text-sm text-slate-700">
                            Alasan: {item.alasan}
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-2 text-sm text-slate-600">Belum ada riwayat.</p>
                )}
              </Card>
            </div>
          </div>
        )}
      </main>
    </DashboardShell>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<p className="p-8 text-slate-600">Memuat laporan...</p>}>
      <DetailLaporanSayaPage />
    </Suspense>
  );
}