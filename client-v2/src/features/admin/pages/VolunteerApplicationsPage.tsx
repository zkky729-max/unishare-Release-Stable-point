
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  getAdminVolunteerApplications,
  updateAdminVolunteerApplicationStatus,
  issueAdminVolunteerInvitation,
} from "../api/adminVolunteer";

import type {
  AdminVolunteerApplication,
  VolunteerApplicationStatus,
} from "../api/adminVolunteer";

// =====================================================
// CONSTANTS
// =====================================================

const STATUS_LABELS: Record<
  VolunteerApplicationStatus,
  string
> = {
  pending: "قيد الانتظار",
  reviewing: "قيد المراجعة",
  accepted: "مقبول",
  rejected: "مرفوض",
};

const STATUS_STYLES: Record<
  VolunteerApplicationStatus,
  string
> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  reviewing: "bg-blue-50 text-blue-700 border-blue-200",
  accepted: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
};

// =====================================================
// HELPERS
// =====================================================

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("ar-DZ", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

// =====================================================
// COMPONENT
// =====================================================

export default function VolunteerApplicationsPage() {
  const [applications, setApplications] = useState<
    AdminVolunteerApplication[]
  >([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    VolunteerApplicationStatus | "all"
  >("all");

  const [selectedApplication, setSelectedApplication] =
    useState<AdminVolunteerApplication | null>(null);

  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [invitationLoadingId, setInvitationLoadingId] =
    useState<string | null>(null);

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // =====================================================
  // LOAD APPLICATIONS
  // =====================================================

  const refresh = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);

      const data = await getAdminVolunteerApplications("all");

      setApplications(data);

      setSelectedApplication((current) => {
        if (!current) return null;

        return (
          data.find((item) => item.id === current.id) ?? null
        );
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "تعذر تحميل طلبات التطوع."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // =====================================================
  // STATISTICS
  // =====================================================

  const stats = useMemo(() => {
    return {
      total: applications.length,
      pending: applications.filter(
        (item) => item.status === "pending"
      ).length,
      reviewing: applications.filter(
        (item) => item.status === "reviewing"
      ).length,
      accepted: applications.filter(
        (item) => item.status === "accepted"
      ).length,
      rejected: applications.filter(
        (item) => item.status === "rejected"
      ).length,
    };
  }, [applications]);

  // =====================================================
  // FILTER APPLICATIONS
  // =====================================================

  const filteredApplications = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return applications.filter((application) => {
      const matchesStatus =
        statusFilter === "all" ||
        application.status === statusFilter;

      const matchesSearch =
        !normalizedSearch ||
        [
          application.full_name,
          application.email,
          application.phone ?? "",
          application.location,
          application.specialty ?? "",
          application.participation_type,
        ]
          .join(" ")
          .toLowerCase()
          .includes(normalizedSearch);

      return matchesStatus && matchesSearch;
    });
  }, [applications, search, statusFilter]);

  // =====================================================
  // UPDATE STATUS
  // =====================================================

  async function handleStatusChange(
    application: AdminVolunteerApplication,
    status: VolunteerApplicationStatus
  ) {
    if (application.status === status) {
      return;
    }

    const confirmed = window.confirm(
      `هل تريد تغيير حالة طلب ${application.full_name} إلى "${STATUS_LABELS[status]}"؟`
    );

    if (!confirmed) {
      return;
    }

    try {
      setUpdatingId(application.id);
      setActionError(null);
      setActionSuccess(null);

      const updated =
        await updateAdminVolunteerApplicationStatus(
          application.id,
          status
        );

      setApplications((current) =>
        current.map((item) =>
          item.id === updated.id ? updated : item
        )
      );

      setSelectedApplication((current) =>
        current?.id === updated.id ? updated : current
      );
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "تعذر تحديث حالة الطلب."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  // =====================================================
  // ISSUE VOLUNTEER INVITATION
  // =====================================================

  async function handleIssueInvitation(
    application: AdminVolunteerApplication
  ) {
    if (application.status !== "accepted") {
      return;
    }

    if (invitationLoadingId) {
      return;
    }

    const confirmed = window.confirm(
      `هل تريد إصدار وإرسال دعوة تسجيل إلى ${application.full_name} عبر البريد:\n${application.email}؟`
    );

    if (!confirmed) {
      return;
    }

    try {
      setInvitationLoadingId(application.id);
      setActionError(null);
      setActionSuccess(null);

      await issueAdminVolunteerInvitation(application.id);

      setActionSuccess(
        `تم إصدار الدعوة وإرسالها بنجاح إلى ${application.email}.`
      );

      await refresh();
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "تعذر إصدار دعوة التسجيل."
      );
    } finally {
      setInvitationLoadingId(null);
    }
  }

  // =====================================================
  // LOADING
  // =====================================================

  if (loading) {
    return (
      <div
        dir="rtl"
        className="flex min-h-[400px] items-center justify-center p-10"
      >
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" />

          <p className="mt-4 text-sm font-medium text-slate-500">
            جاري تحميل طلبات التطوع...
          </p>
        </div>
      </div>
    );
  }

  // =====================================================
  // ERROR
  // =====================================================

  if (error) {
    return (
      <div dir="rtl" className="p-6">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
          <h2 className="text-lg font-black text-red-800">
            حدث خطأ أثناء تحميل طلبات التطوع
          </h2>

          <p className="mt-2 text-sm leading-6 text-red-700">
            {error}
          </p>

          <button
            type="button"
            onClick={() => void refresh()}
            className="mt-4 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-red-700"
          >
            إعادة المحاولة
          </button>
        </div>
      </div>
    );
  }

  // =====================================================
  // PAGE
  // =====================================================

  return (
    <div
      dir="rtl"
      className="min-h-full space-y-6 p-6"
    >
      {/* HEADER */}

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-950">
            طلبات التطوع
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            مراجعة طلبات الانضمام إلى فريق UniShare وإدارة حالاتها
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refresh()}
          className="rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800"
        >
          تحديث البيانات
        </button>
      </div>

      {/* STATISTICS */}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[
          {
            label: "إجمالي الطلبات",
            value: stats.total,
            style: "border-slate-200",
          },
          {
            label: "قيد الانتظار",
            value: stats.pending,
            style: "border-amber-200",
          },
          {
            label: "قيد المراجعة",
            value: stats.reviewing,
            style: "border-blue-200",
          },
          {
            label: "مقبولة",
            value: stats.accepted,
            style: "border-emerald-200",
          },
          {
            label: "مرفوضة",
            value: stats.rejected,
            style: "border-red-200",
          },
        ].map((item) => (
          <div
            key={item.label}
            className={`rounded-2xl border ${item.style} bg-white p-5 shadow-sm`}
          >
            <p className="text-sm font-medium text-slate-500">
              {item.label}
            </p>

            <p className="mt-2 text-3xl font-black text-slate-950">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* FILTERS */}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-4">
          <h2 className="text-base font-black text-slate-900">
            البحث والتصفية
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            ابحث بالاسم أو البريد أو التخصص، أو صفّ الطلبات حسب حالتها
          </p>
        </div>

        <div className="flex flex-col gap-4 lg:flex-row">
          <div className="flex-1">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="ابحث عن متطوع..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
            />
          </div>

          <div className="w-full lg:w-64">
            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(
                  event.target.value as
                    | VolunteerApplicationStatus
                    | "all"
                )
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
            >
              <option value="all">جميع الحالات</option>
              <option value="pending">قيد الانتظار</option>
              <option value="reviewing">قيد المراجعة</option>
              <option value="accepted">مقبول</option>
              <option value="rejected">مرفوض</option>
            </select>
          </div>
        </div>
      </div>

      {/* ACTION FEEDBACK */}

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {actionError}
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
        >
          {actionSuccess}
        </div>
      )}

      {/* APPLICATIONS TABLE */}

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-slate-950">
              قائمة الطلبات
            </h2>

            <p className="text-sm text-slate-500">
              {filteredApplications.length} طلب
            </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {filteredApplications.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-bold text-slate-700">
                لا توجد طلبات مطابقة
              </p>

              <p className="mt-2 text-sm text-slate-500">
                جرّب تغيير كلمات البحث أو حالة الطلب.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px] text-right">
                <thead className="bg-slate-50">
                  <tr className="text-xs font-bold text-slate-500">
                    <th className="px-5 py-4">المتطوع</th>
                    <th className="px-5 py-4">التخصص</th>
                    <th className="px-5 py-4">نوع المشاركة</th>
                    <th className="px-5 py-4">تاريخ الطلب</th>
                    <th className="px-5 py-4">الحالة</th>
                    <th className="px-5 py-4">الإجراءات</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredApplications.map((application) => (
                    <tr
                      key={application.id}
                      className="transition hover:bg-slate-50"
                    >
                      <td className="px-5 py-4">
                        <p className="font-bold text-slate-900">
                          {application.full_name}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {application.email}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-600">
                        {application.specialty || "غير محدد"}
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-600">
                        {application.participation_type}
                      </td>

                      <td className="px-5 py-4 text-xs text-slate-500">
                        {formatDate(application.created_at)}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${STATUS_STYLES[application.status]}`}
                        >
                          {STATUS_LABELS[application.status]}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedApplication(application)
                            }
                            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
                          >
                            التفاصيل
                          </button>

                          {application.status === "accepted" && (
                            <button
                              type="button"
                              disabled={
                                invitationLoadingId !== null ||
                                updatingId === application.id
                              }
                              onClick={() =>
                                void handleIssueInvitation(application)
                              }
                              className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {invitationLoadingId === application.id
                                ? "جاري الإرسال..."
                                : "إرسال دعوة"}
                            </button>
                          )}

                          <select
                            aria-label={`تغيير حالة طلب ${application.full_name}`}
                            value={application.status}
                            disabled={
                              updatingId === application.id ||
                              invitationLoadingId === application.id
                            }
                            onChange={(event) =>
                              void handleStatusChange(
                                application,
                                event.target.value as VolunteerApplicationStatus
                              )
                            }
                            className="max-w-36 rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs outline-none focus:border-blue-500 disabled:opacity-50"
                          >
                            <option value="pending">قيد الانتظار</option>
                            <option value="reviewing">قيد المراجعة</option>
                            <option value="accepted">مقبول</option>
                            <option value="rejected">مرفوض</option>
                          </select>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* APPLICATION DETAILS */}

      {selectedApplication && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => setSelectedApplication(null)}
        >
          <div
            dir="rtl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="volunteer-dialog-title"
            onClick={(event) => event.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="volunteer-dialog-title"
                  className="text-xl font-black text-slate-950"
                >
                  تفاصيل طلب التطوع
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  {selectedApplication.full_name}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedApplication(null)}
                aria-label="إغلاق"
                className="rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {[
                ["الاسم الكامل", selectedApplication.full_name],
                ["البريد الإلكتروني", selectedApplication.email],
                ["رقم الهاتف", selectedApplication.phone],
                ["الموقع", selectedApplication.location],
                ["المستوى التعليمي", selectedApplication.education],
                ["التخصص", selectedApplication.specialty],
                ["نوع المشاركة", selectedApplication.participation_type],
                ["التوفر", selectedApplication.availability],
                ["المهارات", selectedApplication.skills],
                ["الخبرة", selectedApplication.experience],
                ["رابط الأعمال", selectedApplication.portfolio],
                ["مجال الاهتمام", selectedApplication.project_interest],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-xl border border-slate-100 bg-slate-50 p-4"
                >
                  <p className="text-xs font-bold text-slate-500">
                    {label}
                  </p>

                  <p className="mt-2 break-words text-sm font-medium text-slate-900">
                    {value || "غير محدد"}
                  </p>
                </div>
              ))}

              <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 sm:col-span-2">
                <p className="text-xs font-bold text-slate-500">
                  الفرق المختارة
                </p>

                <p className="mt-2 text-sm font-medium text-slate-900">
                  {selectedApplication.selected_teams?.length
                    ? selectedApplication.selected_teams.join("، ")
                    : "لم يتم تحديد فرق"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 sm:col-span-2">
                <p className="text-xs font-bold text-slate-500">
                  الدافع للانضمام
                </p>

                <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-900">
                  {selectedApplication.motivation}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse justify-between gap-3 sm:flex-row sm:items-center">
              <p className="text-xs text-slate-500">
                تاريخ التقديم: {formatDate(selectedApplication.created_at)}
              </p>

              <div className="flex flex-wrap gap-2">
                {selectedApplication.status === "accepted" && (
                  <button
                    type="button"
                    disabled={
                      invitationLoadingId !== null ||
                      updatingId === selectedApplication.id
                    }
                    onClick={() =>
                      void handleIssueInvitation(selectedApplication)
                    }
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {invitationLoadingId === selectedApplication.id
                      ? "جاري إرسال الدعوة..."
                      : "إرسال دعوة التسجيل"}
                  </button>
                )}

                {(
                  ["pending", "reviewing", "accepted", "rejected"] as const
                ).map((status) => (
                  <button
                    key={status}
                    type="button"
                    disabled={
                      updatingId === selectedApplication.id ||
                      invitationLoadingId === selectedApplication.id ||
                      selectedApplication.status === status
                    }
                    onClick={() =>
                      void handleStatusChange(
                        selectedApplication,
                        status
                      )
                    }
                    className={`rounded-lg border px-3 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${STATUS_STYLES[status]}`}
                  >
                    {STATUS_LABELS[status]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
