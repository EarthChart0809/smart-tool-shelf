import { prisma } from "@/lib/prisma";

export async function getAlertSettings() {
  const existing = await prisma.alertSettings.findUnique({ where: { id: 1 } });

  if (existing) return existing;

  // 初回だけ、初期値の行を作る
  return prisma.alertSettings.upsert({
    where: { id: 1 },
    create: { id: 1 },
    update: {},
  });
}