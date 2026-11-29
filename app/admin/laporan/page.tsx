"use client";

import { useEffect, useMemo, useState } from "react";
import { Eye, FileText, Hourglass, ShieldAlert, CircleCheck, X } from "lucide-react";
import TopBar from "../components/TopBar";
import { api } from "@/lib/api";
import { markReportsSeen } from "@/lib/adminNotifications";
import { useLanguage } from "@/lib/i18n";

type ReportStatus = "pending" | "resolved" | "dismissed";

type ReportRecord = {
  id: string;
  product_name: string;
  reason: string;
  description: string | null;
  status: ReportStatus;
  created_at: string;
  reporter: string | null;
};

const statusStyles: Record<ReportStatus, string> = {
  pending: "bg-[#FDECEC] text-[#E11D48]",
  resolved: "bg-[#E8F0FE] text-[#2563EB]",
  dismissed: "bg-slate-100 text-slate-500",
};

const statusKeys: Record<ReportStatus, string> = {
  pending: "report.statusPending",
  resolved: "report.statusResolved",
  dismissed: "report.statusDismissed",
};

const PAGE_SIZE = 10;

function StatusBadge({ status }: { status: ReportStatus }) {
  const { t } = useLanguage();
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[status] ?? statusStyles.pending}`}>
      {t(statusKeys[status] ?? statusKeys.pending)}
    </span>
  );
}

export default function AdminLaporan() {
  const { t } = useLanguage();
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ReportRecord | null>(null);
  const [updating, setUpdating] = useState(false);

  async function load() {
    const data = await api<{ reports: ReportRecord[] }>("/api/reports");
    const list = data.reports || [];
    setReports(list);
    markReportsSeen(list.map((report) => report.id));
  }

  useEffect(() => {
    let active = true;
    void api<{ reports: ReportRecord[] }>("/api/reports")
      .then((data) => {
        if (!active) return;
        const list = data.reports || [];
        setReports(list);
        markReportsSeen(list.map((report) => report.id));
      })
      .catch(() => {
        if (active) setReports([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const reportTypes = useMemo(
    () => [...new Set(reports.map((report) => report.reason).filter(Boolean))],
    [reports]
  );
  const filtered = useMemo(
    () =>
      reports.filter((report) => {
        if (statusFilter !== "all" && report.status !== statusFilter) return false;
        if (typeFilter !== "all" && report.reason !== typeFilter) return false;
        return true;
      }),
    [reports, statusFilter, typeFilter]
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const total = reports.length;
  const pending = reports.filter((report) => report.status === "pending").length;
  const resolved = reports.filter((report) => report.status === "resolved").length;
  const stats = [
    { label: t("admin.totalReports"), value: total, icon: FileText, wrap: "bg-[#DBEAFE] text-[#2563EB]" },
    { label: t("admin.newReports"), value: pending, icon: ShieldAlert, wrap: "bg-[#FDECEC] text-[#E11D48]" },
    { label: t("admin.inProgress"), value: 0, icon: Hourglass, wrap: "bg-[#FFEDD5] text-[#C2410C]" },
    { label: t("admin.done"), value: resolved, icon: CircleCheck, wrap: "bg-[#E0F2FE] text-[#0284C7]" },
  ];

  async function updateStatus(status: ReportStatus) {
    if (!selected || updating) return;
    setUpdating(true);
    try {
      await api(`/api/reports/${encodeURIComponent(selected.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await load();
      setSelected(null);
    } finally {
      setUpdating(false);
    }
  }

  return (
    <div className="min-h-full bg-admin-canvas">
      <TopBar breadcrumb={t("admin.userReports")} />
      <div className="px-8 pb-10 pt-7">
        <h1 className="text-[28px] font-bold tracking-tight text-admin-ink">{t("admin.reportManagement")}</h1>
        <p className="mt-1 text-sm text-admin-muted">{t("admin.reportsSubtitle")}</p>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {stats.map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.label} className="rounded-2xl bg-white p-5 shadow-card">
                <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${s.wrap}`}>
                  <Icon size={18} />
                </div>
                <p className="text-sm text-admin-muted">{s.label}</p>
                <p className="mt-1 text-2xl font-bold text-admin-ink">{s.value}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-5 rounded-2xl bg-white p-5 shadow-card">
          <div className="mb-4 flex flex-wrap items-center justify-end gap-3">
            <div className="flex gap-2">
              <select
                aria-label={t("admin.allStatus")}
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
                className="h-11 rounded-xl border border-[#E4E8F1] bg-white px-3 text-sm font-medium"
              >
                <option value="all">{t("admin.allStatus")}</option>
                <option value="pending">{t("report.statusPending")}</option>
                <option value="resolved">{t("report.statusResolved")}</option>
                <option value="dismissed">{t("report.statusDismissed")}</option>
              </select>
              <select
                aria-label={t("admin.allTypes")}
                value={typeFilter}
                onChange={(event) => {
                  setTypeFilter(event.target.value);
                  setPage(1);
                }}
                className="h-11 rounded-xl border border-[#E4E8F1] bg-white px-3 text-sm font-medium"
              >
                <option value="all">{t("admin.allTypes")}</option>
                {reportTypes.map((reason) => (
                  <option key={reason} value={reason}>{reason}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#EEF1F6]">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-[#EEF3FA] text-[13px] text-admin-ink">
                  <th className="px-4 py-3 font-semibold">{t("admin.reportId")}</th>
                  <th className="px-4 py-3 font-semibold">{t("admin.reporter")}</th>
                  <th className="px-4 py-3 font-semibold">{t("admin.subject")}</th>
                  <th className="px-4 py-3 font-semibold">{t("admin.date")}</th>
                  <th className="px-4 py-3 font-semibold">{t("admin.status")}</th>
                  <th className="px-4 py-3 font-semibold">{t("admin.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {paged.length ? (
                  paged.map((report) => {
                    const status: ReportStatus = statusStyles[report.status] ? report.status : "pending";
                    return (
                      <tr key={report.id} className="border-t border-[#F1F4F8]">
                        <td className="px-4 py-4 font-semibold text-admin-ink">#{report.id.slice(0, 8).toUpperCase()}</td>
                        <td className="px-4 py-4 text-admin-ink">{report.reporter || "-"}</td>
                        <td className="px-4 text-admin-ink">
                          <span className="font-medium">{report.product_name}</span>
                          <span className="mt-0.5 block text-xs text-admin-muted">{report.reason}</span>
                        </td>
                        <td className="px-4 text-admin-muted">
                          {new Date(report.created_at).toLocaleDateString("id-ID", {
                            day: "2-digit", month: "short", year: "numeric",
                          })}
                        </td>
                        <td className="px-4"><StatusBadge status={status} /></td>
                        <td className="px-4">
                          <button
                            type="button"
                            onClick={() => setSelected(report)}
                            aria-label={`${t("admin.view")} ${report.id}`}
                            className="text-admin-muted hover:text-admin-ink"
                          >
                            <Eye size={16} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-sm text-admin-muted">{t("report.empty")}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-5 flex items-center justify-between text-sm text-admin-muted">
            <span>{t("admin.showingReports", { shown: filtered.length, total })}</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                disabled={currentPage <= 1}
                className="rounded-lg border border-[#E4E8F1] px-4 py-2 disabled:cursor-not-allowed disabled:text-slate-300"
              >
                {t("admin.previous")}
              </button>
              <button
                type="button"
                onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                disabled={currentPage >= totalPages}
                className="rounded-lg border border-[#E4E8F1] px-4 py-2 disabled:cursor-not-allowed disabled:text-slate-300"
              >
                {t("admin.next")}
              </button>
            </div>
          </div>
        </div>
      </div>

      {selected ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-admin-ink">#{selected.id.slice(0, 8).toUpperCase()}</h2>
                <p className="mt-1 text-sm text-admin-muted">{selected.product_name}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} aria-label="Tutup" className="text-admin-muted">
                <X size={18} />
              </button>
            </div>
            <dl className="mt-5 space-y-3 text-sm">
              <div><dt className="font-semibold text-admin-ink">{t("admin.reporter")}</dt><dd className="text-admin-muted">{selected.reporter || "-"}</dd></div>
              <div><dt className="font-semibold text-admin-ink">{t("admin.allTypes")}</dt><dd className="text-admin-muted">{selected.reason}</dd></div>
              <div><dt className="font-semibold text-admin-ink">{t("admin.date")}</dt><dd className="text-admin-muted">{new Date(selected.created_at).toLocaleString("id-ID")}</dd></div>
              <div><dt className="font-semibold text-admin-ink">{t("admin.status")}</dt><dd><StatusBadge status={selected.status} /></dd></div>
              <div><dt className="font-semibold text-admin-ink">Deskripsi</dt><dd className="whitespace-pre-wrap text-admin-muted">{selected.description || "-"}</dd></div>
            </dl>
            {selected.status === "pending" ? (
              <div className="mt-6 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void updateStatus("resolved")}
                  disabled={updating}
                  className="rounded-lg bg-admin-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Tandai selesai
                </button>
                <button
                  type="button"
                  onClick={() => void updateStatus("dismissed")}
                  disabled={updating}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-admin-ink disabled:opacity-50"
                >
                  Abaikan
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
