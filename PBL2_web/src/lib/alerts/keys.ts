export const RETURN_OVERDUE_PREFIX = "RETURN_OVERDUE:rental:";
export const SENSOR_OFFLINE_PREFIX = "SENSOR_OFFLINE:";

// 最後の通信時刻をキーに含めるので、「別の通信途絶」は別の通知になる
export function sensorOfflineKey(lastSeenAt: Date) {
  return `${SENSOR_OFFLINE_PREFIX}${lastSeenAt.getTime()}`;
}

// 同じ貸出には同じキーになるので、通知が重複して作られない
export function returnOverdueKey(rentalId: number) {
  return `${RETURN_OVERDUE_PREFIX}${rentalId}`;
}

export function drawerOpenPrefix(boxId: number) {
  // 末尾の ":" で、引き出し1と10のような番号の前方一致を防ぐ
  return `DRAWER_OPEN:drawer:${boxId}:`;
}

// 開いた時刻をキーに含めるので、「別の開放イベント」は別の通知になる
export function drawerOpenKey(boxId: number, openedAt: Date) {
  return `${drawerOpenPrefix(boxId)}${openedAt.getTime()}`;
}