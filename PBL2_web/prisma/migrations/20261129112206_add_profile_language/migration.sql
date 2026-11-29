-- AlterTable
ALTER TABLE "UserProfile" ADD COLUMN     "language" TEXT NOT NULL DEFAULT 'ja';

-- 保存できる言語コードを制限する(言語を追加するときはこの制約も作り直す)
ALTER TABLE "UserProfile"
  ADD CONSTRAINT "UserProfile_language_check"
  CHECK ("language" IN ('ja', 'en', 'th'));