-- CreateTable
CREATE TABLE "AlertSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "returnOverdueMinutes" INTEGER NOT NULL DEFAULT 480,
    "drawerOpenSeconds" INTEGER NOT NULL DEFAULT 120,
    "sensorOfflineSeconds" INTEGER NOT NULL DEFAULT 60,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AlertSettings_pkey" PRIMARY KEY ("id")
);
