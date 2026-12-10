"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useApiError, useT } from "@/lib/i18n/client";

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
    return <p className="p-6 text-gray-500">{t("common.loading")}</p>;
  }

  return (
    <main className="mx-auto max-w-xl p-6">
      <div className="mb-2 flex items-center justify-between">
        <h1 className="text-3xl font-bold">{t("alertSettings.title")}</h1>
        <Link href="/admin/alerts" className="text-sm text-blue-700 underline">
          {t("alertSettings.back")}
        </Link>
      </div>

      <p className="mb-6 text-sm text-gray-500">
        {t("alertSettings.description")}
      </p>

      <div className="space-y-6 rounded-lg border bg-white p-5 shadow">
        <div>
          <label className="mb-1 block text-sm font-bold">
            {t("alertSettings.returnOverdue")}
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="0.5"
              step="0.5"
              value={returnHours}
              onChange={(e) => setReturnHours(e.target.value)}
              className="w-28 rounded border p-2"
            />
            <span className="text-sm text-gray-600">
              {t("alertSettings.unitHours")}
            </span>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-bold">
            {t("alertSettings.drawerOpen")}
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="0.5"
              step="0.5"
              value={drawerMinutes}
              onChange={(e) => setDrawerMinutes(e.target.value)}
              className="w-28 rounded border p-2"
            />
            <span className="text-sm text-gray-600">
              {t("alertSettings.unitMinutes")}
            </span>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-bold">
            {t("alertSettings.sensorOffline")}
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="0.5"
              step="0.5"
              value={sensorMinutes}
              onChange={(e) => setSensorMinutes(e.target.value)}
              className="w-28 rounded border p-2"
            />
            <span className="text-sm text-gray-600">
              {t("alertSettings.unitMinutes")}
            </span>
          </div>
          <p className="mt-1 text-xs text-gray-500">
            {t("alertSettings.sensorOfflineHelp")}
          </p>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        {message && <p className="text-sm text-green-700">{message}</p>}

        <button
          onClick={handleSave}
          disabled={saving}
          className="rounded bg-blue-700 px-4 py-2 text-sm text-white disabled:opacity-50"
        >
          {t("alertSettings.save")}
        </button>
      </div>
    </main>
  );
}