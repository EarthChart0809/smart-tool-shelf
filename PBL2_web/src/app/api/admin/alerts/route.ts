import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/authorization";
import { NextRequest, NextResponse } from "next/server";

function authErrorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "認証エラー";
  const status = message === "ログインしてください" ? 401 : 403;
  return NextResponse.json({ success: false, message }, { status });
}

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
  } catch (error) {
    return authErrorResponse(error);
  }

  const status = request.nextUrl.searchParams.get("status");
  const where = status === "ACTIVE" || status === "RESOLVED" ? { status } : {};

  const [alerts, activeCount, settings] = await Promise.all([
    prisma.alert.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.alert.count({ where: { status: "ACTIVE" } }),
    prisma.alertSettings.findUnique({ where: { id: 1 } }),
  ]);

  const lastCronRunAt = settings?.lastCronRunAt ?? null;

  return NextResponse.json({
    alerts,
    activeCount,
    lastCronRunAt,
    // 自動実行が最後に動いてから何分経ったか(一度も動いていなければ null)
    cronAgeMinutes: lastCronRunAt
      ? Math.floor((Date.now() - lastCronRunAt.getTime()) / 60_000)
      : null,
  });
}