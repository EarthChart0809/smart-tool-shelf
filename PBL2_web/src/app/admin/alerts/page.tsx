"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useApiError, useI18n, useT } from "@/lib/i18n/client";
import { describeAlert } from "@/lib/alerts/describe";
import { formatDateTime } from "@/lib/i18n/format";

interface AlertItem {
  id: number;
  type: string;
  params: string;
  status: "ACTIVE" | "RESOLVED";
  createdAt: string;
  resolvedAt: string | null;
  pushedAt: string | null;
  pushSent: number;
  pushFailed: number;
}

type Filter = "ACTIVE" | "RESOLVED" | "ALL";

// 自動実行は1分ごとなので、これだけ更新されなければ止まっているとみなす
const CRON_STALE_MINUTES = 5;

export default function AdminAlertsPage() {
  const t = useT();
  const apiError = useApiError();
  const { locale } = useI18n();

  const [filter, setFilter] = useState<Filter>("ACTIVE");
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [activeCount, setActiveCount] = useState(0);
  const [lastCronRunAt, setLastCronRunAt] = useState<string | null>(null);
  const [cronAgeMinutes, setCronAgeMinutes] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);

  const [running, setRunning] = useState(false);
  const [runMessage, setRunMessage] = useState("");
  const [runError, setRunError] = useState("");

  const load = useCallback(async () => {
    const query = filter === "ALL" ? "" : `?status=${filter}`;
    const response = await fetch(`/api/admin/alerts${query}`, {
      cache: "no-store",
    });

    if (!response.ok) return;

    const data = await response.json();
    setAlerts(data.alerts);
    setActiveCount(data.activeCount);
    setLastCronRunAt(data.lastCronRunAt);
    setCronAgeMinutes(data.cronAgeMinutes);
    setLoaded(true);
  }, [filter]);

  useEffect(() => {
    load();

    const timer = setInterval(() => {
      if (!document.hidden) load();
    }, 15000);

    return () => clearInterval(timer);
  }, [load]);

  const pushStatusText = (alert: AlertItem) => {
    if (!alert.pushedAt) return t("alerts.pushPending");

    if (alert.pushSent === 0 && alert.pushFailed === 0) {
      return t("alerts.pushNoDevice");
    }

    if (alert.pushSent > 0 && alert.pushFailed === 0) {
      return t("alerts.pushSent", { count: alert.pushSent });
    }

    if (alert.pushSent > 0) {
      return t("alerts.pushSentWithFailed", {
        count: alert.pushSent,
        failed: alert.pushFailed,
      });
    }

    return t("alerts.pushAllFailed");
  };

  const runDetection = async () => {
    setRunError("");
    setRunMessage("");
    setRunning(true);

    try {
      const response = await fetch("/api/admin/alerts/run", { method: "POST" });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        setRunError(apiError(response.status, data));
        return;
      }

      const returnResult = data.returnOverdue;
      const drawerResult = data.drawerOpen;
      const sensorResult = data.sensorOffline;

      const sensorStatus = !sensorResult.monitored
        ? t("alerts.sensorStatusNone")
        : sensorResult.offline
          ? t("alerts.sensorStatusOffline")
          : t("alerts.sensorStatusOk");

      setRunMessage(
        [
          t("alerts.runResultSensor", {
            status: sensorStatus,
            created: sensorResult.created,
            resolved: sensorResult.resolved,
          }),
          t("alerts.runResultDrawer", {
            open: drawerResult.openCount,
            created: drawerResult.created,
            resolved: drawerResult.resolved,
            stale: drawerResult.staleSkipped,
          }),
          t("alerts.runResult", {
            overdue: returnResult.overdueCount,
            created: returnResult.created,
            resolved: returnResult.resolved,
            pending: returnResult.pending,
          }),
        ].join("\n"),
      );

      await load();
    } catch {
      setRunError(t("errors.network"));
    } finally {
      setRunning(false);
    }
  };

  const cronIsStale =
    cronAgeMinutes === null || cronAgeMinutes >= CRON_STALE_MINUTES;

  const tabs: { value: Filter; label: string }[] = [
    { value: "ACTIVE", label: `${t("alerts.tabActive")} (${activeCount})` },
    { value: "RESOLVED", label: t("alerts.tabResolved") },
    { value: "ALL", label: t("alerts.tabAll") },
  ];

  return (
    <main className="mx-auto max-w-3xl p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">{t("alerts.title")}</h1>

        <div className="flex items-center gap-3">
          <Link
            href="/admin/alerts/settings"
            className="text-sm text-blue-700 underline"
          >
            {t("alerts.settingsLink")}
          </Link>

          <button
            onClick={runDetection}
            disabled={running}
            className="rounded bg-blue-700 px-4 py-2 text-sm text-white disabled:opacity-50"
          >
            {t("alerts.runDetection")}
          </button>
        </div>
      </div>

      {loaded && (
        <div
          className={`mb-4 rounded-lg border p-3 text-sm ${
            cronIsStale
              ? "border-orange-300 bg-orange-50 text-orange-800"
              : "bg-white text-gray-600"
          }`}
        >
          <p>
            {t("alerts.lastCron")}:{" "}
            {lastCronRunAt
              ? formatDateTime(lastCronRunAt, locale)
              : t("alerts.lastCronNever")}
          </p>

          {cronIsStale && (
            <p className="mt-1 font-bold">
              {cronAgeMinutes === null
                ? t("alerts.cronNeverWarning")
                : t("alerts.cronStaleWarning", { minutes: cronAgeMinutes })}
            </p>
          )}
        </div>
      )}

      {runError && <p className="mb-4 text-sm text-red-600">{runError}</p>}
      {runMessage && (
        <p className="mb-4 whitespace-pre-line rounded-lg border bg-white p-3 text-sm text-green-700">
          {runMessage}
        </p>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setFilter(tab.value)}
            className={`rounded px-4 py-2 text-sm ${
              filter === tab.value
                ? "bg-blue-700 text-white"
                : "border bg-white text-gray-700"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {!loaded && <p className="text-gray-500">{t("common.loading")}</p>}

      {loaded && alerts.length === 0 && (
        <p className="rounded-lg border bg-white p-6 text-center text-gray-500">
          {t("alerts.empty")}
        </p>
      )}

      <div className="space-y-3">
        {alerts.map((alert) => {
          const { title, body } = describeAlert(alert, t, locale);
          const isActive = alert.status === "ACTIVE";

          return (
            <div
              key={alert.id}
              className={`rounded-lg border p-4 shadow ${
                isActive ? "border-red-300 bg-red-50" : "bg-white"
              }`}
            >
              <div className="mb-1 flex items-center justify-between gap-3">
                <p className="font-bold">{title}</p>

                <span
                  className={`shrink-0 rounded px-2 py-0.5 text-xs ${
                    isActive
                      ? "bg-red-600 text-white"
                      : "bg-gray-200 text-gray-700"
                  }`}
                >
                  {isActive
                    ? t("alerts.statusActive")
                    : t("alerts.statusResolved")}
                </span>
              </div>

              <p className="mb-2 text-sm">{body}</p>

              <div className="space-y-0.5 text-xs text-gray-500">
                <p>
                  {t("alerts.occurredAt")}:{" "}
                  {formatDateTime(alert.createdAt, locale)}
                </p>

                {alert.resolvedAt && (
                  <p>
                    {t("alerts.resolvedAt")}:{" "}
                    {formatDateTime(alert.resolvedAt, locale)}
                  </p>
                )}

                <p>{pushStatusText(alert)}</p>
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}