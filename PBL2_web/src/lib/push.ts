import { sendNotification, setVapidDetails } from "web-push";
import { prisma } from "@/lib/prisma";

export interface PushPayload {
  title: string;
  body: string;
  url?: string; // 通知をタップしたときに開く画面(同じサイト内)
  tag?: string; // 同じtagの通知は上書きされる
}

export interface PushOptions {
  ttl?: number; // 端末がオフラインのとき、何秒まで配信を待つか
  urgency?: "very-low" | "low" | "normal" | "high";
}

interface TargetSubscription {
  id: number;
  endpoint: string;
  p256dh: string;
  auth: string;
}

let configured = false;

function ensureConfigured() {
  if (configured) return;

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;

  if (!publicKey || !privateKey || !subject) {
    throw new Error(
      "VAPIDの環境変数(NEXT_PUBLIC_VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY / VAPID_SUBJECT)が設定されていません。",
    );
  }

  setVapidDetails(subject, publicKey, privateKey);
  configured = true;
}

export async function sendPush(
  subscriptions: TargetSubscription[],
  payload: PushPayload,
  options: PushOptions = {},
) {
  ensureConfigured();

  const body = JSON.stringify(payload);

  const results = await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        await sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: { p256dh: subscription.p256dh, auth: subscription.auth },
          },
          body,
          {
            TTL: options.ttl ?? 3600,
            urgency: options.urgency ?? "normal",
          },
        );

        return "sent" as const;
      } catch (error) {
        const statusCode = (error as { statusCode?: number }).statusCode;

        // 404 / 410: 端末側で購読が無効になっている → DBから削除する
        if (statusCode === 404 || statusCode === 410) {
          await prisma.pushSubscription
            .delete({ where: { id: subscription.id } })
            .catch(() => {});

          return "removed" as const;
        }

        console.error("[push] 送信に失敗しました", statusCode, error);
        return "failed" as const;
      }
    }),
  );

  return {
    sent: results.filter((result) => result === "sent").length,
    removed: results.filter((result) => result === "removed").length,
    failed: results.filter((result) => result === "failed").length,
  };
}

export async function sendPushToUser(
  userId: string,
  payload: PushPayload,
  options?: PushOptions,
) {
  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });

  return sendPush(subscriptions, payload, options);
}