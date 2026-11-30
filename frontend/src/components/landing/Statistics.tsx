// Ringkasan angka laporan dan distribusi laporan berdasarkan desa.
import { Card } from "@/components/ui/Card";

const villages = [
  { name: "Tangga Batu Timur", width: "100%", count: "8" },
  { name: "Tangga Batu Barat", width: "37.5%", count: "3" },
  { name: "Meat", width: "25%", count: "2" },
  { name: "Tampahan", width: "25%", count: "2" },
  { name: "Gurgur Aek Raja", width: "12.5%", count: "1" },
  { name: "Lintong Nihuta", width: "0%", count: "0" },
] as const;

const summaryStats = [
  { label: "Laporan masuk", value: "129", meta: "sejak Januari" },
  { label: "Sedang diproses", value: "7", meta: "desa & kecamatan" },
  { label: "Selesai diperbaiki", value: "41", meta: "32% dari total" },
] as const;

const statusLegend = [
  { label: "Menunggu", color: "bg-amber-400" },
  { label: "Diteruskan", color: "bg-sky-400" },
  { label: "Dalam proses", color: "bg-teal-400" },
  { label: "Selesai", color: "bg-green-500" },
  { label: "Ditolak", color: "bg-red-400" },
] as const;

const statusSegments = [
  { color: "bg-amber-400", width: "flex-[5]" },
  { color: "bg-red-400", width: "flex-[1]" },
  { color: "bg-sky-400", width: "flex-[2]" },
  { color: "bg-red-400", width: "flex-[1]" },
  { color: "bg-teal-400", width: "flex-[1]" },
  { color: "bg-sky-400", width: "flex-[2]" },
  { color: "bg-teal-400", width: "flex-[2]" },
  { color: "bg-green-500", width: "flex-[3]" },
];

export function Statistics() {
  return (
    <section id="statistik" className="py-20">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 lg:grid-cols-[619fr_477fr]">
        <div>
          <h2 className="font-display text-3xl font-bold text-deep">Statistik laporan</h2>
          <p className="mt-3 text-lg leading-7 text-slate-600">
            Data terbuka dan diperbarui otomatis setiap kali status berubah.
            Periode 2026.
          </p>
          <div className="mt-8 grid overflow-hidden rounded-xl border border-slate-200 bg-white md:grid-cols-3">
            {summaryStats.map((stat, index) => (
              <div
                key={stat.label}
                className={`border-slate-200 p-6 ${
                  index < summaryStats.length - 1 ? "border-b" : ""
                } ${index > 0 ? "md:border-l" : ""} ${
                  index === summaryStats.length - 1 ? "md:border-b-0" : ""
                }`}
              >
                <p className="text-[15px] text-slate-600">{stat.label}</p>
                <p className="mt-1 font-display text-4xl font-bold text-deep">
                  {stat.value}
                </p>
                <p className="mt-1 text-sm text-slate-600">{stat.meta}</p>
              </div>
            ))}
          </div>
          <div className="mt-6">
            <p className="font-semibold">Sebaran status laporan aktif</p>
            <div className="mt-2 flex h-3 overflow-hidden rounded-full">
              {statusSegments.map((segment, index) => (
                <span
                  key={`${segment.color}-${index}`}
                  className={`${segment.width} ${segment.color}`}
                />
              ))}
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
              {statusLegend.map((status) => (
                <li
                  key={status.label}
                  className="flex items-center gap-1.5"
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${status.color}`}
                  />
                  {status.label}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <Card className="p-6">
          <h3 className="font-display text-lg font-semibold text-deep">Laporan per desa</h3>
          <ul className="mt-5 flex flex-col gap-3.5">
            {villages.map((village) => (
              <li
                key={village.name}
                className="grid grid-cols-[120px_1fr_24px] items-center gap-3 text-[15px]"
              >
                <span>{village.name}</span>
                <span className="h-2 overflow-hidden rounded-full bg-mist">
                  <span
                    className="block h-full rounded-full bg-toba"
                    style={{ width: village.width }}
                  />
                </span>
                <span className="text-right font-semibold">{village.count}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </section>
  );
}
