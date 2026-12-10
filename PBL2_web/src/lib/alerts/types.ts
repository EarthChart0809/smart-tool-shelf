export const ALERT_TYPES = [
  "RETURN_OVERDUE", // 返却忘れ
  "DRAWER_OPEN", // 引き出しの開けっ放し
  "SENSOR_OFFLINE", // センサー通信異常
] as const;

export type AlertType = (typeof ALERT_TYPES)[number];

export function isAlertType(value: unknown): value is AlertType {
  return (
    typeof value === "string" && (ALERT_TYPES as readonly string[]).includes(value)
  );
}

// 文面の材料。種類ごとに使う項目が違う
export interface AlertParams {
  toolName?: string;
  userName?: string;
  drawerNo?: number;
  eventAt?: string | null; // 貸出日時 / 引き出しが開いた時刻 / 最後の通信時刻(ISO形式)
  elapsedMinutes?: number; // 通知を作った時点での経過時間(分)
}

export const ALERT_STATUS = {
  ACTIVE: "ACTIVE",
  RESOLVED: "RESOLVED",
} as const;