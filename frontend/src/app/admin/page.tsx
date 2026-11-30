"use client";

// Halaman antrean admin untuk mencari dan memfilter laporan warga.
import { useMemo, useState } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";

const reports = [
  {
    ticket: "TATA-0139",
    reporter: "Rotua Sitorus",
    village: "Lumban Rau",
    category: "Jembatan",
    date: "9 Nov 2026",
  },
  {
    ticket: "TATA-0140",
    reporter: "Binsar Pardede",
    village: "Sibuea",
    category: "Jembatan",
    date: "9 Nov 2026",
  },
  {
    ticket: "TATA-0141",
    reporter: "Maria Tambunan",
    village: "Tampahan",
    category: "Fasilitas umum",
    date: "10 Nov 2026",
  },
  {
    ticket: "TATA-0144",
    reporter: "Togar Hutapea",
    village: "Meat",
    category: "Jalan",
    date: "13 Nov 2026",
  },
  {
    ticket: "TATA-0146",
    reporter: "Hotman Simanjuntak",
    village: "Sibuea",
    category: "Penerangan jalan",
    date: "14 Nov 2026",
  },
] as const;

const tabs = [
  { value: "menunggu", label: "Menunggu validasi", count: "5" },
  { value: "diteruskan", label: "Sudah diteruskan", count: "11" },
  { value: "ditolak", label: "Ditolak", count: "1" },
  { value: "semua", label: "Semua", count: "17" },
] as const;

const villages = ["Lumban Rau", "Sibuea", "Tampahan", "Meat"] as const;
const categories = [
  "Jalan",
  "Jembatan",
  "Fasilitas umum",
  "Penerangan jalan",
] as const;

type ActiveTab = (typeof tabs)[number]["value"];

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("menunggu");
  const [query, setQuery] = useState("");
  const [village, setVillage] = useState("Semua desa");
  const [category, setCategory] = useState("Semua jenis");

  const filteredReports = useMemo(() => {
    const searchTerm = query.trim().toLowerCase();

    return reports.filter((report) => {
      const matchesSearch =
        !searchTerm ||
        Object.values(report).some((value) =>
          value.toLowerCase().includes(searchTerm),
        );
      const matchesVillage =
        village === "Semua desa" || report.village === village;
      const matchesCategory =
        category === "Semua jenis" || report.category === category;

      return matchesSearch && matchesVillage && matchesCategory;
    });
  }, [category, query, village]);

  return (
    <DashboardShell active="admin" role="admin">
      <main className="w-full max-w-[1200px] px-8 py-8 max-[900px]:px-5 max-[900px]:py-6">
        <PageHeading />
        <ReportTabs activeTab={activeTab} onSelect={setActiveTab} />
        <ReportFilters
          query={query}
          village={village}
          category={category}
          onQueryChange={setQuery}
          onVillageChange={setVillage}
          onCategoryChange={setCategory}
        />
        <Card className="mt-4 overflow-hidden p-0">
          <ReportsTable reports={filteredReports} />
          <MobileReportList reports={filteredReports} />
          {filteredReports.length === 0 && (
            <p className="p-10 text-center text-slate-600">
              Tidak ada laporan yang sesuai filter.
            </p>
          )}
        </Card>
        <PaginationSummary total={filteredReports.length} />
      </main>
    </DashboardShell>
  );
}

function PageHeading() {
  return (
    <div>
      <h1 className="font-display text-[32px] font-bold leading-10 text-deep">
        Laporan masuk
      </h1>
      <p className="mt-1 text-base text-slate-600">
        5 laporan menunggu validasi. Laporan terlama ditampilkan paling atas.
      </p>
    </div>
  );
}

function ReportTabs({
  activeTab,
  onSelect,
}: {
  activeTab: ActiveTab;
  onSelect: (tab: ActiveTab) => void;
}) {
  return (
    <div
      className="mt-6 flex gap-1 overflow-x-auto"
      role="tablist"
      aria-label="Filter antrean"
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.value;

        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelect(tab.value)}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3.5 text-[15px] font-semibold transition-colors ${
              isActive
                ? "bg-deep text-white"
                : "text-slate-600 hover:bg-toba/10"
            }`}
          >
            {tab.label}
            <span
              className={`rounded-full px-1.5 text-xs ${
                isActive
                  ? "bg-white/20 text-white"
                  : "bg-slate-200 text-slate-700"
              }`}
            >
              {tab.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function ReportFilters({
  query,
  village,
  category,
  onQueryChange,
  onVillageChange,
  onCategoryChange,
}: {
  query: string;
  village: string;
  category: string;
  onQueryChange: (value: string) => void;
  onVillageChange: (value: string) => void;
  onCategoryChange: (value: string) => void;
}) {
  return (
    <div className="mt-3 grid gap-3 md:grid-cols-[1fr_200px_220px]">
      <label className="relative">
        <span className="sr-only">Cari tiket, pelapor, atau lokasi</span>
        <span
          className="absolute left-3 top-2.5 text-xl text-slate-500"
          aria-hidden="true"
        >
          ⌕
        </span>
        <input
          className="h-11 w-full rounded-lg border border-slate-300 bg-white px-10 text-base outline-none focus:border-toba focus:ring-4 focus:ring-toba/15"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Cari tiket, pelapor, atau lokasi"
        />
      </label>

      <select
        className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-base outline-none focus:border-toba focus:ring-4 focus:ring-toba/15"
        value={village}
        onChange={(event) => onVillageChange(event.target.value)}
        aria-label="Filter desa"
      >
        <option>Semua desa</option>
        {villages.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>

      <select
        className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-base outline-none focus:border-toba focus:ring-4 focus:ring-toba/15"
        value={category}
        onChange={(event) => onCategoryChange(event.target.value)}
        aria-label="Filter jenis"
      >
        <option>Semua jenis</option>
        {categories.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </div>
  );
}

type Report = (typeof reports)[number];

function ReportsTable({ reports: visibleReports }: { reports: Report[] }) {
  return (
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full text-left text-[15px]">
        <caption className="sr-only">Antrean laporan masuk</caption>
        <thead className="border-b border-slate-200 bg-slate-50 text-sm text-slate-600">
          <tr>
            <th className="px-4 py-3 font-semibold">Tiket</th>
            <th className="px-3 py-3 font-semibold">Pelapor</th>
            <th className="px-3 py-3 font-semibold">Desa</th>
            <th className="px-3 py-3 font-semibold">Jenis</th>
            <th className="px-3 py-3 font-semibold">Tanggal</th>
            <th className="px-3 py-3 font-semibold">Status</th>
            <th className="w-12 px-2 py-3">
              <span className="sr-only">Buka</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {visibleReports.map((report, index) => (
            <tr
              key={report.ticket}
              className={`border-b border-slate-100 last:border-0 hover:bg-slate-50 ${
                index === 0 ? "bg-toba/[.06]" : ""
              }`}
            >
              <td className="px-4 py-4 font-semibold text-toba">
                {report.ticket}
              </td>
              <td className="px-3 py-4">{report.reporter}</td>
              <td className="px-3 py-4">{report.village}</td>
              <td className="px-3 py-4">{report.category}</td>
              <td className="whitespace-nowrap px-3 py-4">{report.date}</td>
              <td className="px-3 py-4">
                <StatusBadge status="menunggu">
                  Menunggu Validasi Admin
                </StatusBadge>
              </td>
              <td className="px-2 py-4 text-xl text-toba">›</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MobileReportList({
  reports: visibleReports,
}: {
  reports: Report[];
}) {
  return (
    <div className="divide-y divide-slate-100 md:hidden">
      {visibleReports.map((report) => (
        <article key={report.ticket} className="space-y-2 p-4">
          <div className="flex items-center justify-between">
            <strong className="text-toba">{report.ticket}</strong>
            <span className="text-xl text-toba" aria-hidden="true">
              ›
            </span>
          </div>
          <p>
            {report.reporter} · {report.village}
          </p>
          <p className="text-sm text-slate-600">
            {report.category} · {report.date}
          </p>
          <StatusBadge status="menunggu">Menunggu Validasi Admin</StatusBadge>
        </article>
      ))}
    </div>
  );
}

function PaginationSummary({ total }: { total: number }) {
  return (
    <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
      <span>
        Menampilkan {total > 0 ? 1 : 0}–{total} dari {total} laporan
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="text-2xl text-slate-400"
          aria-label="Halaman sebelumnya"
        >
          ‹
        </button>
        <span className="grid h-11 w-11 place-items-center rounded-lg bg-toba font-semibold text-white">
          1
        </span>
        <button
          type="button"
          className="text-2xl text-slate-400"
          aria-label="Halaman berikutnya"
        >
          ›
        </button>
      </div>
    </div>
  );
}
