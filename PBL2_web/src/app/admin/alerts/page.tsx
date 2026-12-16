"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useApiError, useI18n, useT } from "@/lib/i18n/client";
import { describeAlert } from "@/lib/alerts/describe";
import { formatDateTime } from "@/lib/i18n/format";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBell,
  faClockRotateLeft,
  faDoorOpen,
  faGear,
  faRotate,
  faTriangleExclamation,
  faWifi,
  type IconDefinition,
} from "@fortawesome/free-solid-svg-icons";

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

// 通知の種類ごとのアイコン（返却忘れ・開けっ放し・通信異常）
const TYPE_ICONS: Record<string, IconDefinition> = {
  RETURN_OVERDUE: faClockRotateLeft,
  DRAWER_OPEN: faDoorOpen,
  SENSOR_OFFLINE: faWifi,
};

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
    <main className="container-app max-w-4xl py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">{t("alerts.title")}</h1>
          {loaded && !cronIsStale && (
            <p className="page-desc">
              {t("alerts.lastCron")}:{" "}
              {lastCronRunAt
                ? formatDateTime(lastCronRunAt, locale)
                : t("alerts.lastCronNever")}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/alerts/settings"
            className="btn btn-outline btn-sm"
          >
            <FontAwesomeIcon icon={faGear} />
            {t("alerts.settingsLink")}
          </Link>
          <button
            onClick={runDetection}
            disabled={running}
            className="btn btn-outline btn-sm"
          >
            <FontAwesomeIcon icon={faRotate} spin={running} />
            {t("alerts.runDetection")}
          </button>
        </div>
      </div>

      {/* 自動検知が止まっているときだけ目立たせる */}
      {loaded && cronIsStale && (
        <div className="banner banner-warn mt-6 items-start">
          <FontAwesomeIcon icon={faTriangleExclamation} className="mt-0.5" />
          <div>
            <p className="font-bold">
              {cronAgeMinutes === null
                ? t("alerts.cronNeverWarning")
                : t("alerts.cronStaleWarning", { minutes: cronAgeMinutes })}
            </p>
            <p className="mt-0.5 text-xs">
              {t("alerts.lastCron")}:{" "}
              {lastCronRunAt
                ? formatDateTime(lastCronRunAt, locale)
                : t("alerts.lastCronNever")}
            </p>
          </div>
        </div>
      )}

      {runError && <p className="banner banner-error mt-4">{runError}</p>}
      {runMessage && (
        <p className="banner banner-ok mt-4 whitespace-pre-line">
          {runMessage}
        </p>
      )}

      <div className="tabs mt-6" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            role="tab"
            aria-selected={filter === tab.value}
            onClick={() => setFilter(tab.value)}
            className={`tab ${filter === tab.value ? "tab-active" : ""}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <section className="panel mt-4">
        {!loaded && (
          <p className="panel-body text-muted flex items-center justify-center gap-2 text-sm">
            <span className="spinner" />
            {t("common.loading")}
          </p>
        )}

        {loaded && alerts.length === 0 && (
          <div className="panel-body text-muted flex flex-col items-center gap-2 py-10 text-sm">
            <FontAwesomeIcon
              icon={faBell}
              className="text-2xl text-[var(--muted-2)]"
            />
            {t("alerts.empty")}
          </div>
        )}

        <ul>
          {alerts.map((alert) => {
            const { title, body } = describeAlert(alert, t, locale);
            const isActive = alert.status === "ACTIVE";

            return (
              <li key={alert.id} className="panel-row flex gap-3.5">
                <span
                  className={`icon-tile ${isActive ? "" : "icon-tile-neutral"}`}
                >
                  <FontAwesomeIcon icon={TYPE_ICONS[alert.type] ?? faBell} />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold">{title}</p>
                    <span
                      className={`badge ${isActive ? "badge-out" : "badge-muted"}`}
                    >
                      {isActive
                        ? t("alerts.statusActive")
                        : t("alerts.statusResolved")}
                    </span>
                  </div>

                  <p className="mt-0.5 text-sm">{body}</p>

                  <p className="text-muted mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs">
                    <span>
                      {t("alerts.occurredAt")}:{" "}
                      {formatDateTime(alert.createdAt, locale)}
                    </span>
                    {alert.resolvedAt && (
                      <span>
                        {t("alerts.resolvedAt")}:{" "}
                        {formatDateTime(alert.resolvedAt, locale)}
                      </span>
                    )}
                    <span>{pushStatusText(alert)}</span>
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
