"use client";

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

export default function AdminAlertsPage() {
  const t = useT();
  const apiError = useApiError();
  const { locale } = useI18n();

  const [filter, setFilter] = useState<Filter>("ACTIVE");
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [activeCount, setActiveCount] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [testMessage, setTestMessage] = useState("");
  const [testError, setTestError] = useState("");

  const load = useCallback(async () => {
    const query = filter === "ALL" ? "" : `?status=${filter}`;
    const response = await fetch(`/api/admin/alerts${query}`, {
      cache: "no-store",
    });

    if (!response.ok) return;

    const data = await response.json();
    setAlerts(data.alerts);
    setActiveCount(data.activeCount);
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

  const runTest = async (payload: Record<string, string>) => {
    setTestError("");
    setTestMessage("");

    const response = await fetch("/api/admin/alerts/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      setTestError(apiError(response.status, data));
      return;
    }

    if (payload.action === "dedupe") {
      setTestMessage(
        t("alerts.testDedupeResult", {
          first: t(data.first ? "alerts.created" : "alerts.skipped"),
          second: t(data.second ? "alerts.created" : "alerts.skipped"),
        }),
      );
    } else {
      setTestMessage(t("alerts.testDone"));
    }

    await load();
  };

    const runDetection = async () => {
    setTestError("");
    setTestMessage("");

    const response = await fetch("/api/admin/alerts/run", { method: "POST" });
    const data = await response.json().catch(() => null);

    if (!response.ok) {
      setTestError(apiError(response.status, data));
      return;
    }

    const result = data.returnOverdue;

        const returnResult = data.returnOverdue;
    const drawerResult = data.drawerOpen;

    setTestMessage(
      [
        t("alerts.runResult", {
          overdue: returnResult.overdueCount,
          created: returnResult.created,
          resolved: returnResult.resolved,
          pending: returnResult.pending,
        }),
        t("alerts.runResultDrawer", {
          open: drawerResult.openCount,
          created: drawerResult.created,
          resolved: drawerResult.resolved,
          stale: drawerResult.staleSkipped,
        }),
      ].join("\n"),
    );

    await load();
  };

  const tabs: { value: Filter; label: string }[] = [
    { value: "ACTIVE", label: `${t("alerts.tabActive")} (${activeCount})` },
    { value: "RESOLVED", label: t("alerts.tabResolved") },
    { value: "ALL", label: t("alerts.tabAll") },
  ];

  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="mb-6 text-3xl font-bold">{t("alerts.title")}</h1>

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

      <details className="mt-8 rounded-lg border bg-white p-4">
        <summary className="cursor-pointer text-sm font-bold">
          {t("alerts.testTitle")}
        </summary>

        <p className="mb-3 mt-2 text-xs text-gray-500">
          {t("alerts.testHelp")}
        </p>

        <div className="flex flex-wrap gap-2">
                      <button
            onClick={runDetection}
            className="rounded bg-blue-700 px-3 py-2 text-xs text-white"
          >
            {t("alerts.runDetection")}
          </button>
          <button
            onClick={() => runTest({ action: "create", type: "RETURN_OVERDUE" })}
            className="rounded bg-gray-700 px-3 py-2 text-xs text-white"
          >
            {t("alerts.testCreateReturn")}
          </button>

          <button
            onClick={() => runTest({ action: "create", type: "DRAWER_OPEN" })}
            className="rounded bg-gray-700 px-3 py-2 text-xs text-white"
          >
            {t("alerts.testCreateDrawer")}
          </button>

          <button
            onClick={() => runTest({ action: "create", type: "SENSOR_OFFLINE" })}
            className="rounded bg-gray-700 px-3 py-2 text-xs text-white"
          >
            {t("alerts.testCreateSensor")}
          </button>

          <button
            onClick={() => runTest({ action: "dedupe" })}
            className="rounded bg-purple-700 px-3 py-2 text-xs text-white"
          >
            {t("alerts.testDedupe")}
          </button>

          <button
            onClick={() => runTest({ action: "resolve" })}
            className="rounded bg-green-700 px-3 py-2 text-xs text-white"
          >
            {t("alerts.testResolve")}
          </button>

          <button
            onClick={() => runTest({ action: "cleanup" })}
            className="rounded bg-red-700 px-3 py-2 text-xs text-white"
          >
            {t("alerts.testCleanup")}
          </button>
        </div>

        {testError && <p className="mt-3 text-sm text-red-600">{testError}</p>}
        {testMessage && (
          <p className="mt-3 whitespace-pre-line mt-3 text-sm text-green-700">{testMessage}</p>
        )}
      </details>
    </main>
  );
}