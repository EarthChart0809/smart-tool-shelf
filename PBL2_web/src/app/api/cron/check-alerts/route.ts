import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { runAlertChecks } from "@/lib/alerts/run";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function isAuthorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization");

  // 未設定のときは全て拒否する(設定漏れで無認証にならないように)
  if (!secret || !header) return false;

  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);

  return a.length === b.length && timingSafeEqual(a, b);
}

async function handle(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false }, { status: 401 });
  }

    try {
    const result = await runAlertChecks();

    // 自動実行が動いていることを記録する(画面で、止まっていないかを確認できる)
    await prisma.alertSettings.updateMany({
      where: { id: 1 },
      data: { lastCronRunAt: new Date() },
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("[cron] 検知に失敗しました", error);

    return NextResponse.json(
      { success: false, message: "検知に失敗しました。" },
      { status: 500 },
    );
  }
}

export const GET = handle;
export const POST = handle;