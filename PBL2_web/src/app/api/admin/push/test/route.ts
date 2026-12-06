import { NextRequest, NextResponse, after } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/authorization";
import { sendPushToUser } from "@/lib/push";
import { getTranslator } from "@/lib/i18n/server";
import { toLocale } from "@/lib/i18n/config";

// 10秒待ってから送るため、関数の実行時間に余裕を持たせる
export const maxDuration = 30;

const ALLOWED_DELAYS = [0, 10];

function authErrorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "認証エラー";
  const status = message === "ログインしてください" ? 401 : 403;
  return NextResponse.json({ success: false, message }, { status });
}

export async function POST(request: NextRequest) {
  let admin;

  try {
    admin = await requireAdmin();
  } catch (error) {
    return authErrorResponse(error);
  }

  const body = await request.json().catch(() => null);
  const delaySeconds = Number(body?.delaySeconds ?? 0);

  if (!ALLOWED_DELAYS.includes(delaySeconds)) {
    return NextResponse.json(
      { success: false, message: "不正なリクエストです。" },
      { status: 400 },
    );
  }

  const subscriptionCount = await prisma.pushSubscription.count({
    where: { userId: admin.id },
  });

  if (subscriptionCount === 0) {
    return NextResponse.json(
      {
        success: false,
        code: "NO_SUBSCRIPTION",
        message: "登録された端末がありません。",
      },
      { status: 400 },
    );
  }

  // 通知の文面は、受け取る管理者に保存された表示言語で作る
  const t = getTranslator(toLocale(admin.language));

  const payload = {
    title: t("push.testNotificationTitle"),
    body: t("push.testNotificationBody"),
    url: "/admin/profile",
    tag: "push-test",
  };

  const send = () =>
    sendPushToUser(admin.id, payload, { ttl: 60, urgency: "high" });

  if (delaySeconds > 0) {
    // レスポンスを先に返し、その後でサーバー側が待って送信する
    after(async () => {
      await new Promise((resolve) => setTimeout(resolve, delaySeconds * 1000));

      try {
        const result = await send();
        console.log("[push:test] 遅延送信の結果", result);
      } catch (error) {
        console.error("[push:test] 遅延送信に失敗しました", error);
      }
    });

    return NextResponse.json({ success: true, scheduled: true });
  }

  try {
    const result = await send();
    console.log("[push:test] 結果", result);

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("[push:test] 送信に失敗しました", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : "送信に失敗しました。",
      },
      { status: 500 },
    );
  }
}