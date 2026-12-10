import type { MessageKey } from "@/lib/i18n/messages";
import type { TranslateParams } from "@/lib/i18n/translate";
import type { Locale } from "@/lib/i18n/config";
import { formatDateTime } from "@/lib/i18n/format";
import { isAlertType, type AlertParams, type AlertType } from "./types";

type Translate = (key: MessageKey, params?: TranslateParams) => string;

const TEXT_KEYS = {
  RETURN_OVERDUE: {
    title: "alert.RETURN_OVERDUE.title",
    body: "alert.RETURN_OVERDUE.body",
  },
  DRAWER_OPEN: {
    title: "alert.DRAWER_OPEN.title",
    body: "alert.DRAWER_OPEN.body",
  },
  SENSOR_OFFLINE: {
    title: "alert.SENSOR_OFFLINE.title",
    body: "alert.SENSOR_OFFLINE.body",
  },
} as const satisfies Record<AlertType, { title: MessageKey; body: MessageKey }>;

export function formatDuration(totalMinutes: number, t: Translate): string {
  const minutes = Math.max(0, Math.round(totalMinutes));

  if (minutes < 1) return t("duration.lessThanMinute");

  const h = Math.floor(minutes / 60);
  const m = minutes % 60;

  if (h > 0 && m > 0) return t("duration.hm", { h, m });
  if (h > 0) return t("duration.h", { h });

  return t("duration.m", { m });
}

export function describeAlert(
  alert: { type: string; params: string },
  t: Translate,
  locale: Locale,
): { title: string; body: string } {
  let params: AlertParams = {};

  try {
    params = JSON.parse(alert.params) as AlertParams;
  } catch {
    // 壊れたデータでも画面が落ちないよう、空として扱う
  }

  if (!isAlertType(alert.type)) {
    return { title: alert.type, body: "" };
  }

  const keys = TEXT_KEYS[alert.type];

  // センサーから一度も通信がなかった場合
  if (alert.type === "SENSOR_OFFLINE" && !params.eventAt) {
    return {
      title: t(keys.title),
      body: t("alert.SENSOR_OFFLINE.bodyNever"),
    };
  }

  return {
    title: t(keys.title),
    body: t(keys.body, {
      tool: params.toolName ?? "-",
      user: params.userName ?? "-",
      drawer: params.drawerNo ?? "-",
      eventAt: formatDateTime(params.eventAt, locale),
      elapsed: formatDuration(params.elapsedMinutes ?? 0, t),
    }),
  };
}