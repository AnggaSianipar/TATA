"use client";

// Form membuat laporan: mengambil desa dan jenis kerusakan dari API, lalu mengirim laporan ke backend.
import { useEffect, useState } from "react";
import type { FormEvent, MouseEvent, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api";

type MapPoint = {
  x: number;
  y: number;
  lat: string;
  lng: string;
};

type Desa = {
  id_desa: number;
  nama_desa: string;
};

type JenisKerusakan = {
  kode: string;
  label: string;
};

type KelompokKerusakan = {
  kelompok: string;
  jenis: JenisKerusakan[];
};

export default function BuatLaporanPage() {
  const router = useRouter();

  const [desaList, setDesaList] = useState<Desa[]>([]);
  const [kerusakanList, setKerusakanList] = useState<KelompokKerusakan[]>([]);
  const [village, setVillage] = useState<number | null>(null);
  const [category, setCategory] = useState("");
  const [tujuan, setTujuan] = useState<"desa" | "kecamatan">("desa");
  const [landmark, setLandmark] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [point, setPoint] = useState<MapPoint | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function muatPilihan() {
      try {
        const [resDesa, resKerusakan] = await Promise.all([
          fetch(`${API_BASE_URL}/desa`),
          fetch(`${API_BASE_URL}/jenis-kerusakan`),
        ]);
        const dataDesa = await resDesa.json();
        const dataKerusakan = await resKerusakan.json();
        setDesaList(dataDesa.data ?? []);
        setKerusakanList(dataKerusakan.data ?? []);
      } catch {
        setError("Daftar desa atau jenis kerusakan tidak dapat dimuat. Pastikan backend berjalan.");
      }
    }
    muatPilihan();
  }, []);

  const isComplete = Boolean(
    village &&
      category &&
      landmark.trim() &&
      description.trim() &&
      files.length &&
      point &&
      confirmed,
  );

  function setMapPoint(event: MouseEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    const latitude = (2.375 - (y / bounds.height) * 0.06).toFixed(4);
    const longitude = (99.09 + (x / bounds.width) * 0.08).toFixed(4);

    setPoint({ x, y, lat: latitude, lng: longitude });
  }

  function useGps() {
    if (!navigator.geolocation) {
      window.alert("Perangkat tidak mendukung GPS.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        setPoint({
          x: 0,
          y: 0,
          lat: coords.latitude.toFixed(4),
          lng: coords.longitude.toFixed(4),
        }),
      () =>
        window.alert("Lokasi tidak dapat diakses. Silakan tandai titik di peta."),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isComplete || !point || village === null) return;

    const token = sessionStorage.getItem("tata_token");
    if (!token) {
      setError("Sesi login tidak ditemukan. Silakan login ulang.");
      return;
    }

    const body = new FormData();
    files.forEach((file) => body.append("foto", file));
    body.append("id_desa", String(village));
    body.append("jenis_kerusakan", category);
    body.append("deskripsi_kerusakan", description.trim());
    body.append("tujuan_laporan", tujuan);
    body.append("latitude", point.lat);
    body.append("longitude", point.lng);

    setSubmitting(true);
    setError("");

    try {
      const res = await fetch(`${API_BASE_URL}/laporan`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body,
      });
      const result = await res.json().catch(() => null);

      if (!res.ok) {
        setError(result?.message ?? "Laporan gagal dikirim. Coba lagi.");
        return;
      }

      router.push("/laporan-saya");
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <DashboardShell active="buat-laporan">
      <main className="w-full max-w-[1200px] px-8 py-8 max-[900px]:px-5 max-[900px]:py-6">
        <a
          href="/beranda"
          className="inline-flex min-h-11 items-center rounded-lg px-2 text-[15px] font-semibold text-toba hover:bg-toba/10"
        >
          ← Beranda
        </a>
        <div className="mt-2">
          <h1 className="font-display text-[32px] font-bold leading-10 text-deep">
            Buat laporan
          </h1>
          <p className="mt-1 max-w-3xl text-base text-slate-600">
            Isi tiga bagian di bawah ini. Laporan akan diperiksa admin kecamatan
            sebelum diteruskan ke desa.
          </p>
        </div>

        <form
          className="mt-6 grid items-start gap-6 xl:grid-cols-[616fr_320fr]"
          onSubmit={handleSubmit}
        >
          <div className="flex min-w-0 flex-col gap-6">
            <FormSection
              number="1"
              title="Apa dan di mana kerusakannya?"
              description="Pilih desa dan jenis kerusakan yang paling sesuai."
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Desa">
                  <select
                    className="form-input"
                    value={village ?? ""}
                    onChange={(event) =>
                      setVillage(event.target.value ? Number(event.target.value) : null)
                    }
                    required
                  >
                    <option value="" disabled>
                      Pilih desa
                    </option>
                    {desaList.map((desa) => (
                      <option key={desa.id_desa} value={desa.id_desa}>
                        {desa.nama_desa}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Jenis kerusakan">
                  <select
                    className="form-input"
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    required
                  >
                    <option value="" disabled>
                      Pilih jenis kerusakan
                    </option>
                    {kerusakanList.map((kelompok) => (
                      <optgroup key={kelompok.kelompok} label={kelompok.kelompok}>
                        {kelompok.jenis.map((jenis) => (
                          <option key={jenis.kode} value={jenis.kode}>
                            {jenis.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </Field>

                <Field label="Tujuan laporan" hint="Pilih desa jika cukup ditangani di tingkat desa.">
                  <select
                    className="form-input"
                    value={tujuan}
                    onChange={(event) =>
                      setTujuan(event.target.value as "desa" | "kecamatan")
                    }
                  >
                    <option value="desa">Desa</option>
                    <option value="kecamatan">Kecamatan</option>
                  </select>
                </Field>

                <Field
                  label="Patokan lokasi"
                  hint="Contoh: Tikungan menuju Pasar Tampahan, depan Gereja HKBP."
                  full
                >
                  <input
                    className="form-input"
                    value={landmark}
                    onChange={(event) => setLandmark(event.target.value)}
                    placeholder="Tulis patokan yang mudah dikenali"
                    required
                  />
                </Field>

                <Field
                  label={`Deskripsi kerusakan (${description.length}/500)`}
                  hint="Jelaskan ukuran, tingkat bahaya, dan sejak kapan."
                  full
                >
                  <textarea
                    className="form-input min-h-32 resize-y py-2.5 leading-6"
                    maxLength={500}
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="Contoh: Lubang sekitar 2 meter, dalam 20 cm. Sudah ada pengendara motor yang jatuh."
                    required
                  />
                </Field>
              </div>
            </FormSection>

            <FormSection
              number="2"
              title="Foto kerusakan"
              description="Unggah 1–5 foto. Foto yang jelas mempercepat validasi."
            >
              <label className="mt-5 flex cursor-pointer flex-col items-center rounded-xl border-[1.6px] border-dashed border-slate-300 bg-white px-5 py-8 text-center hover:border-toba hover:bg-mist">
                <span
                  className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-toba/10 text-2xl text-toba"
                  aria-hidden="true"
                >
                  ▧
                </span>
                <span className="font-semibold">Tarik foto ke sini</span>
                <span className="mt-1 text-sm text-slate-600">
                  JPG atau PNG, maksimal 10 MB per foto, hingga 5 foto
                </span>
                <span className="mt-4 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">
                  Pilih dari galeri atau kamera
                </span>
                <input
                  className="sr-only"
                  type="file"
                  accept="image/jpeg,image/png"
                  multiple
                  onChange={(event) =>
                    setFiles(Array.from(event.target.files ?? []).slice(0, 5))
                  }
                />
                <span className="mt-3 text-sm text-toba" aria-live="polite">
                  {files.length
                    ? `${files.length} foto dipilih: ${files
                        .map((file) => file.name)
                        .join(", ")}`
                    : ""}
                </span>
              </label>
            </FormSection>

            <FormSection
              number="3"
              title="Tandai titik lokasi"
              description="Ketuk peta tepat di lokasi kerusakan, atau gunakan GPS ponsel Anda."
            >
              <MapSelector
                point={point}
                onMapClick={setMapPoint}
                onUseGps={useGps}
              />
            </FormSection>
          </div>

          <ReportSummary
            village={village}
            category={category}
            landmark={landmark}
            description={description}
            hasPhotos={files.length > 0}
            hasLocation={Boolean(point)}
            confirmed={confirmed}
            isComplete={isComplete}
            submitting={submitting}
            error={error}
            onConfirmationChange={setConfirmed}
          />
        </form>
      </main>
    </DashboardShell>
  );
}

function MapSelector({
  point,
  onMapClick,
  onUseGps,
}: {
  point: MapPoint | null;
  onMapClick: (event: MouseEvent<HTMLDivElement>) => void;
  onUseGps: () => void;
}) {
  return (
    <>
      <div
        className="relative mt-5 h-96 cursor-crosshair overflow-hidden rounded-xl border border-slate-200 bg-[#e7eee6] bg-[linear-gradient(#cfe3d2_1px,transparent_1px),linear-gradient(90deg,#cfe3d2_1px,transparent_1px)] bg-[size:32px_32px]"
        onClick={onMapClick}
        role="application"
        aria-label="Peta interaktif"
      >
        <span className="absolute left-12 top-7 font-display text-sm text-sky-700/70">
          Danau Toba
        </span>
        <span className="absolute left-[17%] top-[20%] text-xs font-semibold text-slate-600">
          Meat
        </span>
        <span className="absolute left-[30%] top-[31%] text-xs font-semibold text-slate-600">
          Gurgur Aek Raja
        </span>
        <span className="absolute left-[35%] top-[62%] text-xs font-semibold text-slate-600">
          Lumban Rau
        </span>
        <span className="absolute left-[52%] top-1/2 text-xs font-semibold text-slate-600">
          Lintong Nihuta
        </span>
        <span className="absolute left-[68%] top-[78%] text-xs font-semibold text-slate-600">
          Tampahan
        </span>
        <span className="absolute left-[80%] top-[40%] text-xs font-semibold text-slate-600">
          Sibuea
        </span>

        {!point && (
          <span className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-white/95 px-3 py-1.5 text-center text-sm font-semibold text-deep shadow">
            Ketuk peta untuk menandai lokasi kerusakan
          </span>
        )}
        {point && point.x !== 0 && (
          <span
            className="absolute h-7 w-5 -translate-x-1/2 -translate-y-full rounded-full bg-ulos text-center text-white shadow"
            style={{ left: point.x, top: point.y }}
          >
            ●
          </span>
        )}

        <div className="absolute right-2 top-2 flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white">
          <button
            type="button"
            className="grid h-11 w-11 place-items-center text-xl"
            onClick={(event) => event.stopPropagation()}
            aria-label="Perbesar peta"
          >
            +
          </button>
          <button
            type="button"
            className="grid h-11 w-11 place-items-center border-t border-slate-200 text-xl"
            onClick={(event) => event.stopPropagation()}
            aria-label="Perkecil peta"
          >
            −
          </button>
        </div>

        <span className="absolute bottom-2 right-2 rounded bg-white/80 px-1.5 py-0.5 text-[10px] text-slate-600">
          Area Google Maps · Kec. Tampahan
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-3">
        <dl className="flex gap-6">
          <div>
            <dt className="text-sm text-slate-600">Latitude</dt>
            <dd className="font-mono font-bold">{point?.lat ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-sm text-slate-600">Longitude</dt>
            <dd className="font-mono font-bold">{point?.lng ?? "—"}</dd>
          </div>
        </dl>
        <Button type="button" variant="secondary" onClick={onUseGps}>
          ⌖ Gunakan lokasi saya
        </Button>
      </div>
    </>
  );
}

function ReportSummary({
  village,
  category,
  landmark,
  description,
  hasPhotos,
  hasLocation,
  confirmed,
  isComplete,
  submitting,
  error,
  onConfirmationChange,
}: {
  village: number | null;
  category: string;
  landmark: string;
  description: string;
  hasPhotos: boolean;
  hasLocation: boolean;
  confirmed: boolean;
  isComplete: boolean;
  submitting: boolean;
  error: string;
  onConfirmationChange: (confirmed: boolean) => void;
}) {
  const checklist = [
    { label: "Desa dan jenis kerusakan", complete: Boolean(village && category) },
    {
      label: "Patokan dan deskripsi",
      complete: Boolean(landmark.trim() && description.trim()),
    },
    { label: "Foto kerusakan", complete: hasPhotos },
    { label: "Titik lokasi di peta", complete: hasLocation },
  ];

  return (
    <Card className="sticky top-[88px] p-5 max-xl:static">
      <h2 className="font-display text-lg font-semibold text-deep">
        Ringkasan
      </h2>
      <ul className="mt-4 flex flex-col gap-3 text-[15px] text-slate-600">
        {checklist.map((item) => (
          <li
            key={item.label}
            className={`flex items-center gap-3 ${
              item.complete ? "text-ink" : ""
            }`}
          >
            <span
              className={`grid h-6 w-6 place-items-center rounded-full border ${
                item.complete
                  ? "border-toba bg-toba text-white"
                  : "border-slate-300"
              }`}
            >
              {item.complete ? "✓" : ""}
            </span>
            {item.label}
          </li>
        ))}
      </ul>

      <label className="mt-5 flex gap-3 border-t border-slate-100 pt-4">
        <input
          type="checkbox"
          className="mt-1 h-5 w-5 accent-toba"
          checked={confirmed}
          onChange={(event) => onConfirmationChange(event.target.checked)}
          required
        />
        <span>
          <span className="block font-semibold">Laporan ini benar</span>
          <span className="block text-sm text-slate-600">
            Foto dan lokasi sesuai keadaan sebenarnya.
          </span>
        </span>
      </label>

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <Button
        type="submit"
        className="mt-4 w-full"
        disabled={!isComplete || submitting}
      >
        {submitting ? "Mengirim..." : "Kirim laporan"}
      </Button>
      <p className="mt-3 text-center text-sm text-slate-600">
        Nomor tiket terbit otomatis setelah dikirim.
      </p>
    </Card>
  );
}

function FormSection({
  number,
  title,
  description,
  children,
}: {
  number: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex items-start gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-toba font-display text-sm font-semibold text-white">
          {number}
        </span>
        <div>
          <h2 className="font-display text-lg font-semibold text-deep">
            {title}
          </h2>
          <p className="text-[15px] text-slate-600">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function Field({
  label,
  hint,
  full,
  children,
}: {
  label: ReactNode;
  hint?: string;
  full?: boolean;
  children: ReactNode;
}) {
  return (
    <label
      className={`flex flex-col gap-1.5 text-[15px] font-semibold ${
        full ? "sm:col-span-2" : ""
      }`}
    >
      {label}
      {children}
      {hint && (
        <span className="text-sm font-normal text-slate-600">{hint}</span>
      )}
    </label>
  );
}