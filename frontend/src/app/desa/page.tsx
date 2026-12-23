"use client";

// Antrean perangkat desa: ringkasan jumlah per status, daftar laporan dari API, detail foto, dan verifikasi.
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { RingkasanLaporan } from "@/components/dashboard/RingkasanLaporan";
import { Card } from "@/components/ui/Card";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api";
const FILE_BASE_URL = API_BASE_URL.replace(/\/api\/?$/, "");

const TABS = [
  { value: "menunggu_cek_desa", label: "Perlu verifikasi" },
  { value: "diproses", label: "Dalam proses" },
  { value: "selesai", label: "Selesai" },
  { value: "ditolak", label: "Ditolak" },
] as const;

type StatusValue = (typeof TABS)[number]["value"];

const LABEL_STATUS: Record<string, string> = {
  menunggu_cek_desa: "Menunggu cek desa",
  diproses: "Diproses",
  menunggu_tinjauan_camat: "Menunggu tinjauan camat",
  selesai: "Selesai",
  ditolak: "Ditolak",
};

const KELAS_STATUS: Record<string, string> = {
  menunggu_cek_desa: "bg-amber-100 text-amber-800",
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
  pelapor?: { nama: string } | null;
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

export default function DesaPage() {
  const [status, setStatus] = useState<StatusValue>("menunggu_cek_desa");
  const [items, setItems] = useState<Laporan[]>([]);
  const [labelJenis, setLabelJenis] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState<Laporan | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [ditanganiDesa, setDitanganiDesa] = useState<boolean | null>(null);
  const [alasan, setAlasan] = useState("");
  const [summaryVersion, setSummaryVersion] = useState(0);
  const detailRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function muat() {
      const token = sessionStorage.getItem("tata_token");
      try {
        const params = new URLSearchParams({ status, page: "1", limit: "20" });
        const [res, resJenis] = await Promise.all([
          fetch(`${API_BASE_URL}/petugas-desa/laporan?${params}`, {
            headers: { Authorization: `Bearer ${token ?? ""}` },
          }),
          fetch(`${API_BASE_URL}/jenis-kerusakan`).catch(() => null),
        ]);

        const json = await res.json().catch(() => null);
        if (!res.ok) {
          if (!cancelled) {
            setError(
              !token
                ? "Sesi login tidak ditemukan. Silakan login ulang."
                : json?.message ?? "Daftar laporan tidak dapat dimuat.",
            );
          }

          return;
        }

        if (resJenis?.ok) {
          const dataJenis = await resJenis.json().catch(() => null);
          const peta: Record<string, string> = {};
          ((dataJenis?.data ?? []) as KelompokKerusakan[]).forEach((kelompok) =>
            kelompok.jenis.forEach((jenis) => {
              peta[jenis.kode] = jenis.label;
            }),
          );
          if (!cancelled) setLabelJenis(peta);
        }

        if (!cancelled) {
          setItems(Array.isArray(json?.data?.items) ? json.data.items : []);
          setError("");
        }
      } catch {
        if (!cancelled) setError("Tidak dapat terhubung ke server.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void muat();
    return () => {
      cancelled = true;
    };
  }, [status]);

  const namaJenis = (kode: string) => labelJenis[kode] ?? kode;

  async function pilihLaporan(item: Laporan) {
    detailRequest.current?.abort();
    const controller = new AbortController();
    detailRequest.current = controller;
    setSelected(item);
    setDetailLoading(true);
    setDitanganiDesa(null);
    setAlasan("");
    setError("");
    setNotice("");

    const token = sessionStorage.getItem("tata_token");
    if (!token) {
      setError("Sesi login tidak ditemukan. Silakan login ulang.");
      detailRequest.current = null;
      setDetailLoading(false);
      return;
    }

    try {
      const res = await fetch(
        `${API_BASE_URL}/petugas-desa/laporan/${item.id_laporan}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        },
      );
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(json?.message ?? "Detail laporan tidak dapat dimuat.");
        return;
      }
      setSelected(json?.data ?? item);
    } catch (caughtError) {
      if (
        caughtError instanceof DOMException &&
        caughtError.name === "AbortError"
      ) {
        return;
      }
      setError("Tidak dapat terhubung ke server.");
    } finally {
      if (detailRequest.current === controller) {
        detailRequest.current = null;
        setDetailLoading(false);
      }
    }
  }

  function kembaliKeDaftar() {
    detailRequest.current?.abort();
    detailRequest.current = null;
    setSelected(null);
    setDetailLoading(false);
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
      setSummaryVersion((version) => version + 1);
      setItems((current) =>
        current.filter((item) => item.id_laporan !== selected.id_laporan),
      );
      setSelected(null);
      setDitanganiDesa(null);
      setAlasan("");
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setBusy(false);
    }
  }

  async function tandaiSelesai() {
    if (!selected) return;
    const token = sessionStorage.getItem("tata_token");
    if (!token) {
      setError("Sesi login tidak ditemukan. Silakan login ulang.");
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(
        `${API_BASE_URL}/petugas-desa/laporan/${selected.id_laporan}/status`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: "selesai" }),
        },
      );
      const json = await res.json().catch(() => null);

      if (!res.ok) {
        setError(json?.message ?? "Laporan gagal ditandai selesai.");
        return;
      }

      setNotice(`Laporan ${selected.nomor_tiket} selesai ditangani.`);
      setSummaryVersion((version) => version + 1);
      setItems((current) =>
        current.filter((item) => item.id_laporan !== selected.id_laporan),
      );
      setSelected(null);
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setBusy(false);
    }
  }

  function gantiTab(value: StatusValue) {
    detailRequest.current?.abort();
    detailRequest.current = null;
    setStatus(value);
    setSelected(null);
    setNotice("");
    setError("");
    setItems([]);
    setLoading(true);
  }

  return (
    <DashboardShell active="desa" role="desa">
      <main className="w-full max-w-[1200px] px-8 py-8 max-[900px]:px-5 max-[900px]:py-6">
        {selected ? (
          <DetailLaporanDesa
            laporan={selected}
            loading={detailLoading}
            busy={busy}
            error={error}
            ditanganiDesa={ditanganiDesa}
            alasan={alasan}
            namaJenis={namaJenis}
            onBack={kembaliKeDaftar}
            onPilihPenanganan={setDitanganiDesa}
            onAlasanChange={setAlasan}
            onVerifikasi={kirimVerifikasi}
            onSelesaikan={tandaiSelesai}
          />
        ) : (
          <>
            <RingkasanLaporan
              key={summaryVersion}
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
                {items.length} laporan pada tab ini. Periksa lokasi dan foto sebelum menindaklanjuti.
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

            <div
              className="mt-6 flex gap-1 overflow-x-auto"
              role="tablist"
              aria-label="Filter status laporan desa"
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

            <div className="mt-6 space-y-4">
              {loading ? (
                <Card className="p-10 text-center text-slate-600">
                  Memuat laporan...
                </Card>
              ) : items.length === 0 ? (
                <Card className="p-10 text-center text-slate-600">
                  Tidak ada laporan pada tab ini.
                </Card>
              ) : (
                <ul className="flex flex-col gap-3">
                  {items.map((item) => (
                    <li key={item.id_laporan}>
                      <Card className="overflow-hidden p-0">
                        <button
                          type="button"
                          onClick={() => void pilihLaporan(item)}
                          className="w-full p-5 text-left hover:bg-slate-50"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono font-bold text-deep">
                              {item.nomor_tiket}
                            </span>
                            <StatusBadge status={item.status} />
                          </div>
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[15px] text-slate-600">
                            <span>{namaJenis(item.jenis_kerusakan)}</span>
                            <span className="text-sm">
                              {formatTanggal(item.tanggal_laporan)}
                            </span>
                          </div>
                        </button>
                      </Card>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </main>
    </DashboardShell>
  );
}

type DetailLaporanDesaProps = {
  laporan: Laporan;
  loading: boolean;
  busy: boolean;
  error: string;
  ditanganiDesa: boolean | null;
  alasan: string;
  namaJenis: (kode: string) => string;
  onBack: () => void;
  onPilihPenanganan: (ditanganiDesa: boolean) => void;
  onAlasanChange: (alasan: string) => void;
  onVerifikasi: (valid: boolean) => Promise<void>;
  onSelesaikan: () => Promise<void>;
};

function DetailLaporanDesa({
  laporan,
  loading,
  busy,
  error,
  ditanganiDesa,
  alasan,
  namaJenis,
  onBack,
  onPilihPenanganan,
  onAlasanChange,
  onVerifikasi,
  onSelesaikan,
}: DetailLaporanDesaProps) {
  const riwayat = [...(laporan.riwayat ?? [])].reverse();

  return (
    <section>
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-11 items-center rounded-lg px-2 text-[15px] font-semibold text-toba hover:bg-toba/10"
      >
        ← Kembali ke laporan desa
      </button>

      {loading ? (
        <Card className="mt-4 p-10 text-center text-slate-600">
          Memuat detail laporan...
        </Card>
      ) : (
        <>
          {error && (
            <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
              {error}
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-deep">
                {laporan.nomor_tiket}
              </h1>
              <p className="mt-1 text-[15px] text-slate-600">
                {namaJenis(laporan.jenis_kerusakan)} · {laporan.desa?.nama_desa ?? "-"}
              </p>
            </div>
            <StatusBadge status={laporan.status} />
          </div>

          <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(320px,0.7fr)]">
            <div className="space-y-5">
              <Card className="p-5">
                <h2 className="font-display text-lg font-semibold text-deep">
                  Lokasi untuk pengecekan lapangan
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Pratinjau area laporan dan koordinat yang dikirim warga.
                </p>
                <PetaLokasi
                  latitude={laporan.latitude}
                  longitude={laporan.longitude}
                />
              </Card>

              <Card className="p-5">
                <h2 className="font-display text-lg font-semibold text-deep">
                  Foto kerusakan ({laporan.foto?.length ?? 0})
                </h2>
                {laporan.foto && laporan.foto.length > 0 ? (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {laporan.foto.map((foto) => (
                      <a
                        key={foto.path_foto}
                        href={`${FILE_BASE_URL}/uploads/${foto.path_foto}`}
                        target="_blank"
                        rel="noreferrer"
                        className="block overflow-hidden rounded-lg border border-slate-200"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`${FILE_BASE_URL}/uploads/${foto.path_foto}`}
                          alt={`Foto kerusakan laporan ${laporan.nomor_tiket}`}
                          className="aspect-[4/3] w-full object-cover"
                        />
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-slate-600">
                    Belum ada foto kerusakan.
                  </p>
                )}
              </Card>

              <Card className="p-5">
                <h2 className="font-display text-lg font-semibold text-deep">
                  Informasi laporan
                </h2>
                <dl className="mt-4 grid gap-4 text-[15px] sm:grid-cols-2">
                  <InfoLaporan label="Jenis kerusakan">
                    {namaJenis(laporan.jenis_kerusakan)}
                  </InfoLaporan>
                  <InfoLaporan label="Desa">
                    {laporan.desa?.nama_desa ?? "-"}
                  </InfoLaporan>
                  <InfoLaporan label="Pelapor">
                    {laporan.pelapor?.nama ?? "Tidak tersedia"}
                  </InfoLaporan>
                  <InfoLaporan label="Tanggal laporan">
                    {formatTanggalJam(laporan.tanggal_laporan)}
                  </InfoLaporan>
                </dl>
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <p className="text-sm text-slate-600">Deskripsi warga</p>
                  <p className="mt-1 whitespace-pre-wrap text-[15px]">
                    {laporan.deskripsi_kerusakan}
                  </p>
                </div>
              </Card>
            </div>

            <aside className="space-y-5">
              <Card className="p-5">
                <h2 className="font-display text-lg font-semibold text-deep">
                  Tindak lanjut desa
                </h2>
                <div className="mt-4 rounded-lg border border-slate-200 bg-mist p-4">
                  <StatusBadge status={laporan.status} />
                  <p className="mt-2 text-sm text-slate-600">
                    {laporan.status === "menunggu_cek_desa"
                      ? "Periksa foto dan lokasi, lalu tentukan tindak lanjut laporan."
                      : laporan.status === "diproses"
                        ? "Jika perbaikan oleh desa sudah selesai, tandai laporan selesai."
                        : laporan.status === "menunggu_tinjauan_camat"
                          ? "Laporan sudah diteruskan ke camat untuk ditindaklanjuti."
                          : "Tidak ada tindakan lanjutan yang diperlukan dari desa."}
                  </p>
                </div>

                {laporan.status === "menunggu_cek_desa" ? (
                  <div className="mt-5 space-y-3">
                    <p className="text-sm font-semibold">
                      Pilih tindak lanjut laporan
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                      <button
                        type="button"
                        aria-pressed={ditanganiDesa === true}
                        onClick={() => onPilihPenanganan(true)}
                        className={`min-h-11 rounded-lg border px-3 text-sm font-semibold ${
                          ditanganiDesa === true
                            ? "border-deep bg-deep text-white"
                            : "border-slate-300 text-slate-700"
                        }`}
                      >
                        Ditangani desa
                      </button>
                      <button
                        type="button"
                        aria-pressed={ditanganiDesa === false}
                        onClick={() => onPilihPenanganan(false)}
                        className={`min-h-11 rounded-lg border px-3 text-sm font-semibold ${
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
                      disabled={busy || ditanganiDesa === null}
                      onClick={() => void onVerifikasi(true)}
                      className="h-11 w-full rounded-lg bg-deep font-semibold text-white disabled:opacity-50"
                    >
                      {busy ? "Menyimpan..." : "Simpan tindak lanjut"}
                    </button>

                    <label className="block border-t border-slate-100 pt-4 text-sm font-semibold">
                      Alasan jika ditolak
                      <textarea
                        className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-[15px] font-normal outline-none focus:border-toba"
                        rows={3}
                        value={alasan}
                        onChange={(event) => onAlasanChange(event.target.value)}
                        placeholder="Jelaskan alasan penolakan laporan."
                      />
                    </label>
                    <button
                      type="button"
                      disabled={busy || !alasan.trim()}
                      onClick={() => void onVerifikasi(false)}
                      className="h-11 w-full rounded-lg border border-red-300 font-semibold text-red-700 disabled:opacity-50"
                    >
                      Tolak laporan
                    </button>
                  </div>
                ) : laporan.status === "diproses" ? (
                  <div className="mt-5 space-y-3">
                    <p className="text-sm text-slate-600">
                      Jika laporan sebelumnya diteruskan ke camat, penyelesaian dilakukan
                      oleh camat.
                    </p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onSelesaikan()}
                      className="h-11 w-full rounded-lg bg-deep font-semibold text-white disabled:opacity-50"
                    >
                      {busy ? "Menyimpan..." : "Tandai selesai"}
                    </button>
                  </div>
                ) : null}
              </Card>

              <Card className="p-5">
                <h2 className="font-display text-lg font-semibold text-deep">
                  Riwayat status
                </h2>
                {riwayat.length > 0 ? (
                  <ol className="mt-4 space-y-4">
                    {riwayat.map((item) => (
                      <li
                        key={item.id_riwayat}
                        className="border-l-2 border-toba/20 pl-4"
                      >
                        <StatusBadge status={item.status} />
                        <p className="mt-1 text-sm text-slate-600">
                          {formatTanggalJam(item.tanggal_perubahan)}
                        </p>
                        {item.pengubah?.nama && (
                          <p className="text-sm text-slate-600">
                            Oleh {item.pengubah.nama}
                          </p>
                        )}
                        {item.alasan && (
                          <p className="mt-1 text-sm text-slate-700">
                            Catatan: {item.alasan}
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-2 text-sm text-slate-600">
                    Belum ada riwayat perubahan status.
                  </p>
                )}
              </Card>
            </aside>
          </div>
        </>
      )}
    </section>
  );
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold ${
        KELAS_STATUS[status] ?? "bg-slate-100 text-slate-700"
      }`}
    >
      {LABEL_STATUS[status] ?? status}
    </span>
  );
}

function InfoLaporan({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <dt className="text-sm text-slate-600">{label}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}

function PetaLokasi({
  latitude,
  longitude,
}: {
  latitude: number;
  longitude: number;
}) {
  // Marker mengikuti rentang koordinat yang dipakai oleh pemilih lokasi laporan.
  const left = Math.min(92, Math.max(8, ((longitude - 99.09) / 0.08) * 100));
  const top = Math.min(88, Math.max(12, ((2.375 - latitude) / 0.06) * 100));

  return (
    <>
      <div
        className="relative mt-4 h-64 overflow-hidden rounded-xl border border-slate-200 bg-mist"
        role="img"
        aria-label={`Pratinjau lokasi laporan pada koordinat ${latitude}, ${longitude}`}
      >
        <svg
          viewBox="0 0 800 280"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <path
            d="M0 0h210c-22 52-14 90 14 128 35 48 30 92-8 152H0z"
            fill="var(--color-toba)"
            fillOpacity=".08"
          />
          <path
            d="M-20 220C140 164 230 254 365 184S604 110 830 166"
            fill="none"
            stroke="white"
            strokeWidth="24"
          />
          <path
            d="M-20 220C140 164 230 254 365 184S604 110 830 166"
            fill="none"
            stroke="var(--color-deep)"
            strokeOpacity=".12"
            strokeWidth="2"
          />
          <path
            d="M100 -20c80 82 110 130 210 145s150 50 235 175"
            fill="none"
            stroke="white"
            strokeWidth="13"
          />
          <path
            d="M160 300c72-88 162-128 284-146s207-5 380-105"
            fill="none"
            stroke="white"
            strokeWidth="9"
          />
          <path
            d="M270 0c-10 68 18 105 93 131s97 57 112 149"
            fill="none"
            stroke="var(--color-toba)"
            strokeOpacity=".12"
            strokeWidth="3"
          />
        </svg>
        <span className="absolute left-[27%] top-[25%] text-xs font-semibold text-deep/70">
          Gurgur Aek Raja
        </span>
        <span className="absolute left-[62%] top-[67%] text-xs font-semibold text-deep/70">
          Tampahan
        </span>
        <span
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${left}%`, top: `${top}%` }}
        >
          <span className="grid h-9 w-9 place-items-center rounded-full border-4 border-white bg-ulos font-bold text-white shadow">
            •
          </span>
        </span>
        <span className="absolute bottom-2 right-2 rounded bg-white/90 px-2 py-1 text-xs font-semibold text-deep">
          Titik laporan
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <InfoLaporan label="Latitude">{latitude.toFixed(4)}</InfoLaporan>
        <InfoLaporan label="Longitude">{longitude.toFixed(4)}</InfoLaporan>
      </dl>
    </>
  );
}
