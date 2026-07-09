-- AlterTable
ALTER TABLE "Agent" ADD COLUMN     "guardedBehavior" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "guardingTriggers" JSONB NOT NULL DEFAULT '[]';
