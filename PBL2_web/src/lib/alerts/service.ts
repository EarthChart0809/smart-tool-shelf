import type { Alert } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { sendPush } from "@/lib/push";
import { getTranslator } from "@/lib/i18n/server";
import { toLocale, type Locale } from "@/lib/i18n/config";
import { describeAlert } from "./describe";
import { ALERT_STATUS, type AlertParams, type AlertType } from "./types";

// 端末がオフラインでも、この時間内ならつながった時点で配信される
const ALERT_PUSH_TTL_SECONDS = 6 * 60 * 60;

// 全管理者の登録端末へ、それぞれの表示言語でプッシュ通知を送る
export async function dispatchAlertPush(alert: Alert) {
  const subscriptions = await prisma.pushSubscription.findMany({
    select: {
      id: true,
      endpoint: true,
      p256dh: true,
      auth: true,
      user: { select: { language: true } },
    },
  });

  const byLocale = new Map<Locale, typeof subscriptions>();

  for (const subscription of subscriptions) {
    const locale = toLocale(subscription.user.language);
    const list = byLocale.get(locale) ?? [];
    list.push(subscription);
    byLocale.set(locale, list);
  }

  let sent = 0;
  let failed = 0;

  for (const [locale, targets] of byLocale) {
    const t = getTranslator(locale);
    const { title, body } = describeAlert(alert, t, locale);

    const result = await sendPush(
      targets,
      { title, body, url: "/admin/alerts", tag: alert.dedupeKey },
      { ttl: ALERT_PUSH_TTL_SECONDS, urgency: "high" },
    );

    sent += result.sent;
    failed += result.failed;
  }

  await prisma.alert.update({
    where: { id: alert.id },
    data: { pushedAt: new Date(), pushSent: sent, pushFailed: failed },
  });
}

// 同じ dedupeKey の通知がすでにあれば、何もしない(= 重複して作らない)
export async function createAlertOnce(input: {
  type: AlertType;
  dedupeKey: string;
  params: AlertParams;
}): Promise<{ created: boolean; alertId?: number }> {
  const result = await prisma.alert.createMany({
    data: [
      {
        type: input.type,
        dedupeKey: input.dedupeKey,
        params: JSON.stringify(input.params),
      },
    ],
    // DB側のユニーク制約で判定するので、検知処理が同時に走っても1件しか作られない
    skipDuplicates: true,
  });

  if (result.count === 0) {
    return { created: false };
  }

  const alert = await prisma.alert.findUnique({
    where: { dedupeKey: input.dedupeKey },
  });

  if (!alert) {
    return { created: true };
  }

  // プッシュの失敗で、通知の履歴まで失われないようにする
  try {
    await dispatchAlertPush(alert);
  } catch (error) {
    console.error("[alert] プッシュ送信に失敗しました", error);
  }

  return { created: true, alertId: alert.id };
}

// 警告状態の解消(返却された・引き出しが閉じた・通信が復旧した、など)
export async function resolveAlertByKey(dedupeKey: string) {
  const result = await prisma.alert.updateMany({
    where: { dedupeKey, status: ALERT_STATUS.ACTIVE },
    data: { status: ALERT_STATUS.RESOLVED, resolvedAt: new Date() },
  });

  return result.count;
}

export async function resolveAlertsByPrefix(prefix: string) {
  const result = await prisma.alert.updateMany({
    where: { dedupeKey: { startsWith: prefix }, status: ALERT_STATUS.ACTIVE },
    data: { status: ALERT_STATUS.RESOLVED, resolvedAt: new Date() },
  });

  return result.count;
}