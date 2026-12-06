import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/authorization";
import { NextRequest, NextResponse } from "next/server";

function authErrorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "認証エラー";
  const status = message === "ログインしてください" ? 401 : 403;
  return NextResponse.json({ success: false, message }, { status });
}

// 自分が登録した端末の一覧
export async function GET() {
  let admin;

  try {
    admin = await requireAdmin();
  } catch (error) {
    return authErrorResponse(error);
  }

  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId: admin.id },
    orderBy: { createdAt: "desc" },
    select: { id: true, endpoint: true, userAgent: true, createdAt: true },
  });

  return NextResponse.json(subscriptions);
}

// 端末の登録(同じendpointなら上書き)
export async function POST(request: NextRequest) {
  let admin;

  try {
    admin = await requireAdmin();
  } catch (error) {
    return authErrorResponse(error);
  }

  const body = await request.json().catch(() => null);

  const endpoint = body?.endpoint;
  const p256dh = body?.keys?.p256dh;
  const auth = body?.keys?.auth;

  if (
    typeof endpoint !== "string" ||
    !endpoint.startsWith("https://") ||
    typeof p256dh !== "string" ||
    !p256dh ||
    typeof auth !== "string" ||
    !auth
  ) {
    return NextResponse.json(
      {
        success: false,
        code: "INVALID_SUBSCRIPTION",
        message: "通知の登録情報が正しくありません。",
      },
      { status: 400 },
    );
  }

  const userAgent = request.headers.get("user-agent");

  // 同じ端末で別の管理者がログインし直した場合も、
  // 現在ログイン中の管理者のものとして付け替える
  await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { userId: admin.id, endpoint, p256dh, auth, userAgent },
    update: { userId: admin.id, p256dh, auth, userAgent },
  });

  return NextResponse.json({ success: true });
}

// 端末の登録解除(自分の分だけ)
export async function DELETE(request: NextRequest) {
  let admin;

  try {
    admin = await requireAdmin();
  } catch (error) {
    return authErrorResponse(error);
  }

  const body = await request.json().catch(() => null);
  const endpoint = body?.endpoint;

  if (typeof endpoint !== "string") {
    return NextResponse.json(
      {
        success: false,
        code: "INVALID_SUBSCRIPTION",
        message: "通知の登録情報が正しくありません。",
      },
      { status: 400 },
    );
  }

  await prisma.pushSubscription.deleteMany({
    where: { endpoint, userId: admin.id },
  });

  return NextResponse.json({ success: true });
}