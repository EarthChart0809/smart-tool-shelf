import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authorization";
import { runAlertChecks } from "@/lib/alerts/run";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : "認証エラー";
    const status = message === "ログインしてください" ? 401 : 403;
    return NextResponse.json({ success: false, message }, { status });
  }

  try {
    const result = await runAlertChecks();
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("[alerts] 検知に失敗しました", error);

    return NextResponse.json(
      { success: false, message: "検知に失敗しました。" },
      { status: 500 },
    );
  }
}