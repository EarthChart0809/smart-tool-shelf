import { prisma } from "@/lib/prisma";

export async function getAlertSettings() {
  return prisma.alertSettings.upsert({
    where: { id: 1 },
    create: { id: 1 },
    update: {},
  });
}