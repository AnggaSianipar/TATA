// Menampilkan contoh laporan terbaru dan kategori kerusakan.
import Image from "next/image";
import { StatusBadge } from "@/components/ui/StatusBadge";

const reports = [
  {
    id: "TATA-0145",
    meta: "Lumban Rau · 12 Nov 2026",
    title: "Jalan lintas depan SD Negeri 173",
    status: "diteruskan",
    statusLabel: "Diteruskan ke Perangkat Desa",
    image: "/images/jalan-rusak.jpg",
  },
  {
    id: "TATA-0143",
    meta: "Lumban Rau · 11 Nov 2026",
    title: "Parit samping Balai Desa Lumban Rau",
    status: "diteruskan",
    statusLabel: "Diteruskan ke Perangkat Desa",
    image: "/images/jalan-rusak.jpg",
  },
  {
    id: "TATA-0142",
    meta: "Lumban Rau · 12 Nov 2026",
    title: "Tikungan menuju Pasar Tampahan",
    status: "proses",
    statusLabel: "Ditangani Desa – Dalam Proses",
    image: "/images/jalan-rusak.jpg",
  },
  {
    id: "TATA-0131",
    meta: "Lumban Rau · 2 Nov 2026",
    title: "Jalan Dusun I dekat Sopo Godang",
    status: "ditolak",
    statusLabel: "Ditolak Perangkat Desa",
    image: "/images/jalan-rusak.jpg",
  },
  {
    id: "TATA-0128",
    meta: "Sibuea · 28 Okt 2026",
    title: "Jembatan Sibuea di atas Aek Bolon",
    status: "diteruskan",
    statusLabel: "Diteruskan ke Camat",
    image: "/images/jembatan-rusak.jpg",
  },
] as const;

const categories = [
  {
    name: "Jalan",
    description: "Lubang, retak, longsor badan jalan",
    highlight: "Paling banyak dilaporkan · 46 laporan",
    icon: "⌂",
  },
  {
    name: "Jembatan",
    description: "Lantai jebol, pagar patah, fondasi tergerus",
    icon: "◇",
  },
  {
    name: "Drainase",
    description: "Parit tersumbat, gorong-gorong ambruk",
    icon: "≋",
  },
  {
    name: "Fasilitas umum",
    description: "Trotoar, balai desa, tambatan perahu",
    icon: "□",
  },
  {
    name: "Penerangan jalan",
    description: "Lampu padam, tiang miring, kabel putus",
    icon: "✦",
  },
];

export function ReportsAndCategories() {
  return (
    <section className="border-y border-slate-200 bg-white py-20">
      <div className="mx-auto grid w-full max-w-6xl gap-14 px-5 lg:grid-cols-[600fr_480fr]">
        <div>
          <h2 className="font-display text-3xl font-semibold text-deep">Laporan terbaru</h2>
          <p className="mt-2 text-[15px] text-slate-600">Identitas pelapor tidak ditampilkan untuk publik.</p>
          <ul className="mt-6 divide-y divide-slate-100 border-y border-slate-100">
            {reports.map((report) => (
              <li key={report.id} className="flex gap-4 py-4">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg">
                  <Image
                    src={report.image}
                    alt=""
                    fill
                    sizes="64px"
                    className="object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-sm text-slate-600">
                    <strong className="text-toba">{report.id}</strong> ·{" "}
                    {report.meta}
                  </p>
                  <p className="truncate font-semibold">{report.title}</p>
                  <StatusBadge status={report.status}>
                    {report.statusLabel}
                  </StatusBadge>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="font-display text-3xl font-semibold text-deep">Kategori kerusakan</h2>
          <p className="mt-2 text-[15px] text-slate-600">Pilih yang paling sesuai saat membuat laporan.</p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {categories.map((category, index) => (
              <li
                key={category.name}
                className={`rounded-xl border border-slate-200 p-4 ${
                  index === 0
                    ? "flex items-center gap-4 bg-mist sm:col-span-2"
                    : ""
                }`}
              >
                <span
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-toba/10 text-xl"
                  aria-hidden="true"
                >
                  {category.icon}
                </span>
                <div>
                  <h3 className="font-display text-lg font-semibold text-deep">
                    {category.name}
                  </h3>
                  <p className="text-sm text-slate-600">
                    {category.description}
                  </p>
                  {category.highlight && (
                    <p className="mt-1 text-sm font-semibold text-toba">
                      {category.highlight}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
