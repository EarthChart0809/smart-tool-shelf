import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAction } from "@/lib/audit";
import { NextRequest, NextResponse } from "next/server";

function authErrorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "認証エラー";
  const status = message === "ログインしてください" ? 401 : 403;
  return NextResponse.json({ success: false, message }, { status });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  let currentAdmin;

  try {
    currentAdmin = await requireAdmin();
  } catch (error) {
    return authErrorResponse(error);
  }

  const { id } = await params;

  if (id === currentAdmin.id) {
    return NextResponse.json(
      {
        success: false,
        code: "CANNOT_DELETE_SELF",
        message: "自分自身は削除できません。",
      },
      { status: 400 },
    );
  }

  const supabaseAdmin = createAdminClient();

  const { error } = await supabaseAdmin.auth.admin.deleteUser(id);

  if (error) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 400 },
    );
  }

  await prisma.userProfile.delete({ where: { id } });

  await logAction({
    actorType: "ADMIN",
    actorId: currentAdmin.id,
    actorName: currentAdmin.name,
    action: "ADMIN_DELETE",
    targetType: "UserProfile",
    targetId: id,
  });

  return NextResponse.json({ success: true });
}