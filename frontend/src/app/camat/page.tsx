"use client";

// Antrean camat: ringkasan jumlah per status, daftar laporan yang diteruskan dari desa, detail foto, dan tindak lanjut.
import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { RingkasanLaporan } from "@/components/dashboard/RingkasanLaporan";
import { LocationMap } from "@/components/map/LocationMap";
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
  menunggu_validasi_foto: "Menunggu validasi admin",
  menunggu_cek_desa: "Menunggu cek desa",
  menunggu_tinjauan_camat: "Menunggu tinjauan camat",
  diproses: "Ditangani kecamatan",
  selesai: "Selesai",
  ditolak: "Ditolak",
};

const STATUS_CLASS: Record<string, string> = {
  menunggu_tinjauan_camat: "bg-sky-100 text-sky-800",
  diproses: "bg-teal-100 text-teal-800",
  selesai: "bg-green-100 text-green-800",
  ditolak: "bg-red-100 text-red-800",
};

type Foto = { path_foto: string; status_validasi?: string };
type Riwayat = {
  id_riwayat: number;
  status: string;
  alasan: string | null;
  tanggal_perubahan: string;
  pengubah?: { nama: string } | null;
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
  pelapor?: { nama: string; email?: string } | null;
  foto?: Foto[] | null;
  riwayat?: Riwayat[] | null;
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

function formatTanggalJam(iso: string) {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function LabelStatus({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
        STATUS_CLASS[status] ?? "bg-slate-100 text-slate-700"
      }`}
    >
      {LABEL_STATUS[status] ?? status}
    </span>
  );
}

type DetailLaporanCamatProps = {
  laporan: Laporan;
  namaJenis: (kode: string) => string;
  loading: boolean;
  busy: boolean;
  error: string;
  notice: string;
  alasan: string;
  onAlasanChange: (value: string) => void;
  onBack: () => void;
  onUbahStatus: (tujuan: "diproses" | "selesai" | "ditolak") => void;
};

function DetailLaporanCamat({
  laporan,
  namaJenis,
  loading,
  busy,
  error,
  notice,
  alasan,
  onAlasanChange,
  onBack,
  onUbahStatus,
}: DetailLaporanCamatProps) {
  const [fotoAktif, setFotoAktif] = useState(0);
  const foto = laporan.foto?.[fotoAktif];

  return (
    <section>
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-11 items-center rounded-lg px-2 text-[15px] font-semibold text-toba hover:bg-toba/10"
      >
        ← Kembali ke laporan eskalasi
      </button>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-deep sm:text-[28px]">
            {laporan.nomor_tiket}
          </h1>
          <p className="mt-1 text-[15px] text-slate-600">
            {namaJenis(laporan.jenis_kerusakan)} ·{" "}
            {laporan.desa?.nama_desa ?? "Desa tidak diketahui"}
          </p>
        </div>
        <LabelStatus status={laporan.status} />
      </div>

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.8fr)]">
        <div className="space-y-5">
          <Card className="overflow-hidden p-3">
            {foto ? (
              <>
                <a
                  href={`${FILE_BASE_URL}/uploads/${foto.path_foto}`}
                  target="_blank"
                  rel="noreferrer"
                  className="block overflow-hidden rounded-lg bg-deep"
                  title="Buka foto ukuran asli"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`${FILE_BASE_URL}/uploads/${foto.path_foto}`}
                    alt={`Foto laporan ${laporan.nomor_tiket}`}
                    className="max-h-[440px] min-h-64 w-full object-contain"
                  />
                </a>
                <p className="mt-2 text-xs text-slate-500">
                  Foto {fotoAktif + 1} dari {laporan.foto?.length ?? 0} · Klik
                  foto untuk membuka ukuran asli
                </p>
                {laporan.foto && laporan.foto.length > 1 && (
                  <div className="mt-3 flex gap-2 overflow-x-auto">
                    {laporan.foto.map((item, index) => (
                      <button
                        key={item.path_foto}
                        type="button"
                        onClick={() => setFotoAktif(index)}
                        aria-pressed={fotoAktif === index}
                        className={`h-16 w-20 shrink-0 overflow-hidden rounded-md border-2 ${
                          fotoAktif === index
                            ? "border-toba"
                            : "border-transparent"
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`${FILE_BASE_URL}/uploads/${item.path_foto}`}
                          alt={`Pilih foto ${index + 1}`}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="grid min-h-64 place-items-center rounded-lg bg-mist text-sm text-slate-600">
                Laporan ini belum memiliki foto.
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="font-display text-lg font-semibold text-deep">
              Titik lokasi
            </h2>
            <LocationMap
              latitude={laporan.latitude}
              longitude={laporan.longitude}
              title={`Peta lokasi laporan ${laporan.nomor_tiket}`}
            />
          </Card>

          <Card className="p-5">
            <h2 className="font-display text-lg font-semibold text-deep">
              Informasi laporan
            </h2>
            <p className="mt-3 whitespace-pre-wrap text-[15px] leading-6 text-ink">
              {laporan.deskripsi_kerusakan}
            </p>
            <dl className="mt-4 grid gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2">
              <InfoCamat label="Jenis kerusakan">
                {namaJenis(laporan.jenis_kerusakan)}
              </InfoCamat>
              <InfoCamat label="Desa">
                {laporan.desa?.nama_desa ?? "-"}
              </InfoCamat>
              <InfoCamat label="Pelapor">
                {laporan.pelapor?.nama ?? "Tidak tersedia"}
              </InfoCamat>
              <InfoCamat label="Tanggal laporan">
                {formatTanggalJam(laporan.tanggal_laporan)}
              </InfoCamat>
              <InfoCamat label="Jumlah foto">
                {laporan.foto?.length ?? 0}
              </InfoCamat>
              <InfoCamat label="Koordinat">
                {laporan.latitude.toFixed(6)}, {laporan.longitude.toFixed(6)}
              </InfoCamat>
            </dl>
          </Card>
        </div>

        <aside className="space-y-5">
          <Card className="p-5">
            <h2 className="font-display text-lg font-semibold text-deep">
              Tindak lanjut kecamatan
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Periksa laporan dan catatan dari perangkat desa sebelum menentukan
              tindak lanjut di tingkat kecamatan.
            </p>
            {loading && (
              <p className="mt-3 text-sm text-slate-600">
                Memuat detail dan catatan laporan...
              </p>
            )}
            {laporan.status === "menunggu_tinjauan_camat" ? (
              <div className="mt-4 space-y-3">
                <button
                  type="button"
                  disabled={busy || loading}
                  onClick={() => onUbahStatus("diproses")}
                  className="min-h-11 w-full rounded-lg bg-toba px-4 text-sm font-semibold text-white hover:bg-deep disabled:opacity-50"
                >
                  {busy ? "Menyimpan..." : "Tangani di kecamatan"}
                </button>
                <label className="block text-sm font-semibold text-deep">
                  Alasan penolakan
                  <textarea
                    className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-[15px] font-normal outline-none focus:border-toba focus:ring-4 focus:ring-toba/15"
                    rows={3}
                    value={alasan}
                    onChange={(event) => onAlasanChange(event.target.value)}
                    placeholder="Jelaskan alasan laporan tidak dapat ditindaklanjuti."
                  />
                </label>
                <button
                  type="button"
                  disabled={busy || loading || !alasan.trim()}
                  onClick={() => onUbahStatus("ditolak")}
                  className="min-h-11 w-full rounded-lg bg-ulos px-4 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {busy ? "Menyimpan..." : "Tolak laporan"}
                </button>
              </div>
            ) : laporan.status === "diproses" ? (
              <button
                type="button"
                disabled={busy || loading}
                onClick={() => onUbahStatus("selesai")}
                className="mt-4 min-h-11 w-full rounded-lg bg-toba px-4 text-sm font-semibold text-white hover:bg-deep disabled:opacity-50"
              >
                {busy ? "Menyimpan..." : "Tandai selesai"}
              </button>
            ) : (
              <p className="mt-4 rounded-lg bg-mist p-3 text-sm text-slate-600">
                Laporan ini tidak memerlukan tindakan lanjutan dari kecamatan.
              </p>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="font-display text-lg font-semibold text-deep">
              Riwayat status
            </h2>
            {laporan.riwayat && laporan.riwayat.length > 0 ? (
              <ol className="mt-4 space-y-4 border-l border-toba/25 pl-4">
                {laporan.riwayat.map((entry) => (
                  <li key={entry.id_riwayat} className="relative text-sm">
                    <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-toba ring-1 ring-toba/30" />
                    <LabelStatus status={entry.status} />
                    <p className="mt-1 text-xs text-slate-500">
                      {formatTanggalJam(entry.tanggal_perubahan)}
                      {entry.pengubah?.nama ? ` · ${entry.pengubah.nama}` : ""}
                    </p>
                    {entry.alasan && (
                      <p className="mt-1 whitespace-pre-wrap text-slate-600">
                        {entry.alasan}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-2 text-sm text-slate-600">
                Riwayat status belum tersedia.
              </p>
            )}
          </Card>
        </aside>
      </div>
    </section>
  );
}

function InfoCamat({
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

export default function CamatPage() {
  const [status, setStatus] = useState<StatusValue>("menunggu_tinjauan_camat");
  const [items, setItems] = useState<Laporan[]>([]);
  const [labelJenis, setLabelJenis] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState<Laporan | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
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
    void Promise.resolve().then(muat);
  }, [muat]);

  useEffect(() => {
    const parameterLaporan = new URLSearchParams(window.location.search).get("laporan");
    if (!parameterLaporan) return;
    const idLaporan = Number(parameterLaporan);
    if (!Number.isSafeInteger(idLaporan) || idLaporan <= 0) {
      void Promise.resolve().then(() =>
        setError("Tautan notifikasi tidak memuat ID laporan yang valid."),
      );
      window.history.replaceState({}, "", window.location.pathname);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    async function bukaLaporan() {
      setDetailLoading(true);
      const token = sessionStorage.getItem("tata_token");
      if (!token) {
        setError("Sesi login tidak ditemukan. Silakan login ulang.");
        setDetailLoading(false);
        return;
      }

      try {
        const response = await fetch(
          `${API_BASE_URL}/camat/laporan/${idLaporan}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          },
        );
        const json = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(json?.message ?? "Laporan dari notifikasi tidak dapat dibuka.");
        }
        if (!cancelled) setSelected(json?.data ?? null);
      } catch (caughtError) {
        if (
          caughtError instanceof DOMException &&
          caughtError.name === "AbortError"
        ) {
          return;
        }
        if (!cancelled) {
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : "Tidak dapat membuka laporan dari notifikasi.",
          );
        }
      } finally {
        if (!cancelled) setDetailLoading(false);
        window.history.replaceState({}, "", window.location.pathname);
      }
    }

    void Promise.resolve().then(bukaLaporan);
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  const namaJenis = (kode: string) => labelJenis[kode] ?? kode;

  function gantiTab(value: StatusValue) {
    setStatus(value);
    setSelected(null);
    setAlasan("");
    setNotice("");
    setError("");
  }

  async function pilihLaporan(item: Laporan) {
    setSelected(item);
    setDetailLoading(true);
    setAlasan("");
    setError("");
    setNotice("");
    const token = sessionStorage.getItem("tata_token");
    if (!token) {
      setError("Sesi login tidak ditemukan. Silakan login ulang.");
      setDetailLoading(false);
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE_URL}/camat/laporan/${item.id_laporan}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const json = await response.json().catch(() => null);
      if (!response.ok) {
        setError(json?.message ?? "Detail laporan tidak dapat dimuat.");
        return;
      }
      setSelected((current) =>
        current?.id_laporan === item.id_laporan
          ? { ...item, ...json?.data }
          : current,
      );
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setDetailLoading(false);
    }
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

  if (selected) {
    return (
      <DashboardShell active="camat" role="camat">
        <main className="w-full max-w-[1200px] px-8 py-6 max-[900px]:px-5 max-[900px]:py-5">
          <DetailLaporanCamat
            laporan={selected}
            namaJenis={namaJenis}
            loading={detailLoading}
            busy={busy}
            error={error}
            notice={notice}
            alasan={alasan}
            onAlasanChange={setAlasan}
            onBack={() => {
              setSelected(null);
              setError("");
              setNotice("");
            }}
            onUbahStatus={(tujuan) => void ubahStatus(tujuan)}
          />
        </main>
      </DashboardShell>
    );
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

        <div className="mt-4">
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
                        onClick={() => void pilihLaporan(item)}
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            void pilihLaporan(item);
                          }
                        }}
                        className="cursor-pointer border-b border-slate-100 last:border-0 hover:bg-slate-50"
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

        </div>
      </main>
    </DashboardShell>
  );
}