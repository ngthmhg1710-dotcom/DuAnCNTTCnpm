-- AlterTable
ALTER TABLE "Activity" ADD COLUMN "registrable" BOOLEAN NOT NULL DEFAULT true;
-- Hoạt động online có sẵn trước đây không đăng ký trên hệ thống.
UPDATE "Activity" SET "registrable" = false WHERE "online" = true;
