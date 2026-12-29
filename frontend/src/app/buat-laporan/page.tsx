"use client";

// Form membuat laporan: mengambil desa dan jenis kerusakan dari API, lalu mengirim laporan ke backend.
import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import "leaflet/dist/leaflet.css";

import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api";

const MapPicker = dynamic(() => import("./MapPicker"), {
  ssr: false,
});

type MapPoint = {
  lat: string;
  lng: string;
};

type Desa = {
  id_desa: number;
  nama_desa: string;
};

type ProfilWarga = {
  role: string;
  id_desa: number | null;
  desa?: Desa | null;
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

  const [kerusakanList, setKerusakanList] = useState<KelompokKerusakan[]>([]);
  const [village, setVillage] = useState<number | null>(null);
  const [villageName, setVillageName] = useState("");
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
      const token = sessionStorage.getItem("tata_token");
      if (!token) {
        setError("Sesi login tidak ditemukan. Silakan login ulang.");
        return;
      }

      try {
        const [resProfil, resKerusakan] = await Promise.all([
          fetch(`${API_BASE_URL}/auth/me`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${API_BASE_URL}/jenis-kerusakan`),
        ]);
        const dataProfil = await resProfil.json().catch(() => null);
        const dataKerusakan = await resKerusakan.json();
        if (!resProfil.ok) {
          throw new Error(dataProfil?.message ?? "Data profil tidak dapat dimuat.");
        }
        if (!resKerusakan.ok) {
          throw new Error(dataKerusakan?.message ?? "Daftar kerusakan tidak dapat dimuat.");
        }
        const profil = dataProfil?.data as ProfilWarga | undefined;
        if (profil?.role !== "warga") {
          throw new Error("Fitur buat laporan hanya tersedia untuk akun warga.");
        }
        if (!profil.id_desa || !profil.desa?.nama_desa) {
          throw new Error("Desa akun belum diatur. Lengkapi desa pada halaman Profil terlebih dahulu.");
        }
        setVillage(profil.id_desa);
        setVillageName(profil.desa.nama_desa);
        setKerusakanList(dataKerusakan.data ?? []);
      } catch (caughtError) {
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Data formulir tidak dapat dimuat. Pastikan backend berjalan.",
        );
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
    confirmed
  );

  // Mengambil lokasi GPS perangkat
  function useGps() {
    if (!navigator.geolocation) {
      window.alert("Perangkat tidak mendukung GPS.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPoint({
          lat: coords.latitude.toFixed(7),
          lng: coords.longitude.toFixed(7),
        });
      },
      () => {
        window.alert(
          "Lokasi tidak dapat diakses. Silakan tandai lokasi pada peta."
        );
      }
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
              description="Laporan akan diteruskan ke desa yang terdaftar pada profil akun Anda."
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Desa tujuan laporan">
                  <input
                    className="form-input bg-slate-100 text-slate-600"
                    value={villageName}
                    readOnly
                    placeholder="Memuat desa dari profil..."
                  />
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
                    setFiles(
                      Array.from(event.target.files ?? []).slice(0, 5)
                    )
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
              <div className="mt-5 overflow-hidden rounded-xl">

                <MapPicker
                  selectedPosition={
                    point
                      ? [Number(point.lat), Number(point.lng)]
                      : null
                  }
                  onLocationSelect={(lat, lng) => {
                    setPoint({
                      lat: lat.toFixed(7),
                      lng: lng.toFixed(7),
                    });
                  }}
                />

              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-4">
                <dl className="flex gap-6">
                  <div>
                    <dt className="text-sm text-slate-600">Latitude</dt>
                    <dd className="font-mono font-bold">
                      {point?.lat ?? "—"}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-sm text-slate-600">Longitude</dt>
                    <dd className="font-mono font-bold">
                      {point?.lng ?? "—"}
                    </dd>
                  </div>
                </dl>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={useGps}
                >
                  ⌖ Gunakan lokasi saya
                </Button>
              </div>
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
    {
      label: "Desa dan jenis kerusakan",
      complete: Boolean(village && category),
    },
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
            className={`flex items-center gap-3 ${item.complete ? "text-ink" : ""
              }`}
          >
            <span
              className={`grid h-6 w-6 place-items-center rounded-full border ${item.complete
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
          onChange={(event) =>
            onConfirmationChange(event.target.checked)
          }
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
      className={`flex flex-col gap-1.5 text-[15px] font-semibold ${full ? "sm:col-span-2" : ""
        }`}
    >
      {label}
      {children}

      {hint && (
        <span className="text-sm font-normal text-slate-600">
          {hint}
        </span>
      )}
    </label>
  );
}