"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useApiError, useT } from "@/lib/i18n/client";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowLeft,
  faClockRotateLeft,
  faDoorOpen,
  faWifi,
  type IconDefinition,
} from "@fortawesome/free-solid-svg-icons";

// 入力欄は小数を許す(例: 0.5時間)ので、見た目の桁数を整える
const toDisplay = (value: number) => String(Number(value.toFixed(2)));

export default function AlertSettingsPage() {
  const t = useT();
  const apiError = useApiError();

  const [returnHours, setReturnHours] = useState("");
  const [drawerMinutes, setDrawerMinutes] = useState("");
  const [sensorMinutes, setSensorMinutes] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      const response = await fetch("/api/admin/alerts/settings", {
        cache: "no-store",
      });

      if (!response.ok) return;

      const data = await response.json();

      setReturnHours(toDisplay(data.returnOverdueMinutes / 60));
      setDrawerMinutes(toDisplay(data.drawerOpenSeconds / 60));
      setSensorMinutes(toDisplay(data.sensorOfflineSeconds / 60));
      setLoaded(true);
    };

    load();
  }, []);

  const handleSave = async () => {
    setError("");
    setMessage("");
    setSaving(true);

    try {
      const response = await fetch("/api/admin/alerts/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          returnOverdueMinutes: Math.round(Number(returnHours) * 60),
          drawerOpenSeconds: Math.round(Number(drawerMinutes) * 60),
          sensorOfflineSeconds: Math.round(Number(sensorMinutes) * 60),
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        setError(apiError(response.status, data));
        return;
      }

      setMessage(t("alertSettings.saved"));
    } catch {
      setError(t("errors.network"));
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) {
    return (
      <p className="text-muted flex items-center justify-center gap-2 py-24 text-sm">
        <span className="spinner" />
        {t("common.loading")}
      </p>
    );
  }

  // 3つの判定時間（入力欄の並び）
  const rows: {
    icon: IconDefinition;
    label: string;
    help?: string;
    value: string;
    onChange: (value: string) => void;
    unit: string;
  }[] = [
    {
      icon: faClockRotateLeft,
      label: t("alertSettings.returnOverdue"),
      value: returnHours,
      onChange: setReturnHours,
      unit: t("alertSettings.unitHours"),
    },
    {
      icon: faDoorOpen,
      label: t("alertSettings.drawerOpen"),
      value: drawerMinutes,
      onChange: setDrawerMinutes,
      unit: t("alertSettings.unitMinutes"),
    },
    {
      icon: faWifi,
      label: t("alertSettings.sensorOffline"),
      help: t("alertSettings.sensorOfflineHelp"),
      value: sensorMinutes,
      onChange: setSensorMinutes,
      unit: t("alertSettings.unitMinutes"),
    },
  ];

  return (
    <main className="container-app max-w-3xl py-8">
      <Link
        href="/admin/alerts"
        className="text-muted hover:text-foreground inline-flex items-center gap-2 text-sm"
      >
        <FontAwesomeIcon icon={faArrowLeft} />
        {t("alertSettings.back")}
      </Link>

      <h1 className="page-title mt-4">{t("alertSettings.title")}</h1>
      <p className="page-desc">{t("alertSettings.description")}</p>

      <section className="panel mt-6">
        {rows.map((row) => (
          <div
            key={row.label}
            className="panel-row flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 items-start gap-3">
              <span className="icon-tile icon-tile-neutral">
                <FontAwesomeIcon icon={row.icon} />
              </span>
              <div className="min-w-0">
                <p className="font-bold">{row.label}</p>
                {row.help && (
                  <p className="text-muted mt-0.5 text-xs">{row.help}</p>
                )}
              </div>
            </div>

            <div className="flex flex-none items-center gap-2 pl-14 sm:pl-0">
              <input
                type="number"
                min="0.5"
                step="0.5"
                value={row.value}
                onChange={(e) => row.onChange(e.target.value)}
                className="input input-sm w-24 text-right"
                aria-label={row.label}
              />
              <span className="text-muted w-10 text-sm">{row.unit}</span>
            </div>
          </div>
        ))}

        <div className="panel-body flex flex-wrap items-center gap-3 border-t border-[var(--line)]">
          <button
            onClick={handleSave}
            disabled={saving}
            className="btn btn-primary"
          >
            {saving && <span className="spinner" />}
            {t("alertSettings.save")}
          </button>
          {error && <p className="banner banner-error flex-1">{error}</p>}
          {message && <p className="banner banner-ok flex-1">{message}</p>}
        </div>
      </section>
    </main>
  );
}
