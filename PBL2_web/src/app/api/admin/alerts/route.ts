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

  const [alerts, activeCount] = await Promise.all([
    prisma.alert.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.alert.count({ where: { status: "ACTIVE" } }),
  ]);

  return NextResponse.json({ alerts, activeCount });
}