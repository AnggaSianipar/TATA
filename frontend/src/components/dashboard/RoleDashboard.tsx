// Dashboard ringkas yang digunakan bersama oleh admin, desa, dan camat.
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card } from "@/components/ui/Card";

type Role = "admin" | "desa" | "camat";
type SummaryCard = {
  label: string;
  value: string;
  description: string;
};

type DashboardContent = {
  title: string;
  greeting: string;
  description: string;
  cards: SummaryCard[];
};

const DASHBOARD_CONTENT: Record<Role, DashboardContent> = {
  admin: {
    title: "Dashboard admin",
    greeting: "Kelola laporan warga",
    description: "Periksa kelayakan foto dan teruskan laporan ke perangkat desa.",
    cards: [
      { label: "Antrean validasi", value: "0", description: "Laporan menunggu pemeriksaan" },
      { label: "Diteruskan hari ini", value: "0", description: "Laporan ke perangkat desa" },
      { label: "Akun warga", value: "0", description: "Akun terdaftar" },
    ],
  },
  desa: {
    title: "Dashboard perangkat desa",
    greeting: "Pantau laporan di wilayah desa",
    description: "Periksa lokasi, tangani laporan, atau teruskan ke camat.",
    cards: [
      { label: "Laporan masuk", value: "0", description: "Menunggu pengecekan lokasi" },
      { label: "Dalam proses", value: "0", description: "Sedang ditangani desa" },
      { label: "Selesai bulan ini", value: "0", description: "Laporan selesai diperbaiki" },
    ],
  },
  camat: {
    title: "Dashboard camat",
    greeting: "Pantau eskalasi laporan",
    description: "Tindak lanjuti laporan yang membutuhkan dukungan kecamatan.",
    cards: [
      { label: "Laporan eskalasi", value: "0", description: "Menunggu tindak lanjut" },
      { label: "Dalam proses", value: "0", description: "Ditangani kecamatan" },
      { label: "Selesai bulan ini", value: "0", description: "Laporan selesai diperbaiki" },
    ],
  },
};

export function RoleDashboard({ role }: { role: Role }) {
  const content = DASHBOARD_CONTENT[role];

  return (
    <DashboardShell active={role} role={role}>
      <main className="w-full max-w-[1200px] px-8 py-8 max-[900px]:px-5 max-[900px]:py-6">
        <div>
          <h1 className="font-display text-[32px] font-bold leading-10 text-deep">
            {content.title}
          </h1>
          <p className="mt-1 text-base text-slate-600">
            {content.greeting}. {content.description}
          </p>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {content.cards.map((card) => (
            <Card key={card.label} className="p-6">
              <p className="text-[15px] text-slate-600">{card.label}</p>
              <p className="mt-1 font-display text-4xl font-bold text-deep">
                {card.value}
              </p>
              <p className="mt-1 text-sm text-slate-600">{card.description}</p>
            </Card>
          ))}
        </div>

        <Card className="mt-6 p-8 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-toba/10 text-2xl text-toba">
            ▧
          </div>
          <h2 className="mt-4 font-display text-xl font-semibold text-deep">
            Belum ada data untuk ditampilkan
          </h2>
          <p className="mx-auto mt-1 max-w-md text-[15px] leading-6 text-slate-600">
            Data akan muncul setelah backend dan database tersambung.
          </p>
        </Card>
      </main>
    </DashboardShell>
  );
}
