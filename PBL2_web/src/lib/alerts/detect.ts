import { prisma } from "@/lib/prisma";
import { getAlertSettings } from "./settings";
import {
  createAlertOnce,
  resolveAlertByKey,
  resolveAlertsByPrefix,
} from "./service";
import {
  RETURN_OVERDUE_PREFIX,
  returnOverdueKey,
  drawerOpenKey,
  drawerOpenPrefix,
  SENSOR_OFFLINE_PREFIX,
  sensorOfflineKey,
} from "./keys";

// 1回の検知で作る通知の上限(過去分が一斉に通知されるのを防ぐ)。残りは次回に回る
const MAX_NEW_ALERTS_PER_RUN = 10;

// 返却済みなのに「警告中」のままになっている通知を解消する
async function resolveReturnedAlerts() {
  const active = await prisma.alert.findMany({
    where: {
      type: "RETURN_OVERDUE",
      status: "ACTIVE",
      dedupeKey: { startsWith: RETURN_OVERDUE_PREFIX },
    },
    select: { dedupeKey: true },
  });

  const rentalIds = active
    .map((alert) => Number(alert.dedupeKey.slice(RETURN_OVERDUE_PREFIX.length)))
    .filter((id) => Number.isInteger(id));

  if (rentalIds.length === 0) return 0;

  const stillOut = await prisma.rental.findMany({
    where: { id: { in: rentalIds }, returnedAt: null },
    select: { id: true },
  });

  const stillOutIds = new Set(stillOut.map((rental) => rental.id));

  let resolved = 0;

  for (const rentalId of rentalIds) {
    if (!stillOutIds.has(rentalId)) {
      resolved += await resolveAlertByKey(returnOverdueKey(rentalId));
    }
  }

  return resolved;
}

export async function checkReturnOverdue(now = new Date()) {
  const settings = await getAlertSettings();
  const limit = new Date(now.getTime() - settings.returnOverdueMinutes * 60_000);

  // 1. 検知: 未返却で、貸出から設定時間を過ぎているもの(返却済みは対象外)
  const overdue = await prisma.rental.findMany({
    where: { returnedAt: null, borrowedAt: { lte: limit } },
    include: { user: true, tool: true },
    orderBy: { borrowedAt: "asc" },
  });

  // すでに通知を作った貸出は除く(解消済みのものも含む)
  const existing = await prisma.alert.findMany({
    where: { dedupeKey: { in: overdue.map((rental) => returnOverdueKey(rental.id)) } },
    select: { dedupeKey: true },
  });

  const existingKeys = new Set(existing.map((alert) => alert.dedupeKey));

  const targets = overdue.filter(
    (rental) => !existingKeys.has(returnOverdueKey(rental.id)),
  );

  const batch = targets.slice(0, MAX_NEW_ALERTS_PER_RUN);

  let created = 0;

  for (const rental of batch) {
    const result = await createAlertOnce({
      type: "RETURN_OVERDUE",
      dedupeKey: returnOverdueKey(rental.id),
      params: {
        toolName: rental.tool.name,
        userName: rental.user.name,
        eventAt: rental.borrowedAt.toISOString(),
        elapsedMinutes: Math.floor(
          (now.getTime() - rental.borrowedAt.getTime()) / 60_000,
        ),
      },
    });

    if (result.created) created++;
  }

  // 2. 解消: 返却された貸出の警告を解消する
  const resolved = await resolveReturnedAlerts();

  return {
    thresholdMinutes: settings.returnOverdueMinutes,
    overdueCount: overdue.length,
    created,
    pending: targets.length - batch.length,
    resolved,
  };
}

export async function checkDrawerOpen(now = new Date()) {
  const settings = await getAlertSettings();
  const openLimitMs = settings.drawerOpenSeconds * 1000;

  // センサーからの最後の通信がこれより古いと、開閉の情報が古くて不明。
  // そのときは判定しない(通信異常と「開けっ放し」を混同しないため)
  const freshLimitMs = settings.sensorOfflineSeconds * 1000;

  const drawers = await prisma.drawerState.findMany({
    orderBy: { boxId: "asc" },
  });

  let openCount = 0;
  let created = 0;
  let resolved = 0;
  let staleSkipped = 0;

  for (const drawer of drawers) {
    const isFresh = now.getTime() - drawer.lastSeenAt.getTime() <= freshLimitMs;

    if (!isFresh) {
      staleSkipped++;
      continue;
    }

    // 閉じている引き出しの警告は解消する(取りこぼし対策)
    if (!drawer.isOpen) {
      resolved += await resolveAlertsByPrefix(drawerOpenPrefix(drawer.boxId));
      continue;
    }

    openCount++;

    // 開いた時刻が記録されていない場合(この機能を入れる前から開いていた等)は、
    // 今を起点にして数え始める
    if (!drawer.openedAt) {
      await prisma.drawerState.update({
        where: { boxId: drawer.boxId },
        data: { openedAt: now },
      });
      continue;
    }

    const openMs = now.getTime() - drawer.openedAt.getTime();

    if (openMs < openLimitMs) continue;

    const result = await createAlertOnce({
      type: "DRAWER_OPEN",
      dedupeKey: drawerOpenKey(drawer.boxId, drawer.openedAt),
      params: {
        drawerNo: drawer.boxId,
        eventAt: drawer.openedAt.toISOString(),
        elapsedMinutes: Math.floor(openMs / 60_000),
      },
    });

    if (result.created) created++;
  }

  return {
    thresholdSeconds: settings.drawerOpenSeconds,
    openCount,
    created,
    resolved,
    staleSkipped,
  };
}

export async function checkSensorOffline(now = new Date()) {
  const settings = await getAlertSettings();
  const limitMs = settings.sensorOfflineSeconds * 1000;

  const latest = await prisma.drawerState.aggregate({
    _max: { lastSeenAt: true },
  });

  const lastSeenAt = latest._max.lastSeenAt;

  // 一度も通信がない = 監視するセンサーがまだ無い。通知しない
  if (!lastSeenAt) {
    return {
      thresholdSeconds: settings.sensorOfflineSeconds,
      monitored: false,
      offline: false,
      created: 0,
      resolved: 0,
    };
  }

  const silentMs = now.getTime() - lastSeenAt.getTime();

  // 通信が届いている → 警告中の通信異常を解消する
  if (silentMs <= limitMs) {
    const resolved = await resolveAlertsByPrefix(SENSOR_OFFLINE_PREFIX);

    return {
      thresholdSeconds: settings.sensorOfflineSeconds,
      monitored: true,
      offline: false,
      created: 0,
      resolved,
    };
  }

  const result = await createAlertOnce({
    type: "SENSOR_OFFLINE",
    dedupeKey: sensorOfflineKey(lastSeenAt),
    params: {
      eventAt: lastSeenAt.toISOString(),
      elapsedMinutes: Math.floor(silentMs / 60_000),
    },
  });

  return {
    thresholdSeconds: settings.sensorOfflineSeconds,
    monitored: true,
    offline: true,
    created: result.created ? 1 : 0,
    resolved: 0,
  };
}