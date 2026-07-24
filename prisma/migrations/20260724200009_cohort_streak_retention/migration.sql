-- AlterTable
ALTER TABLE "User" ADD COLUMN     "cohortCode" TEXT,
ADD COLUMN     "displayName" TEXT,
ADD COLUMN     "lastRepDay" TEXT,
ADD COLUMN     "longestStreak" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "streakCount" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "Cohort" (
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Cohort_pkey" PRIMARY KEY ("code")
);

-- CreateIndex
CREATE INDEX "User_cohortCode_idx" ON "User"("cohortCode");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_cohortCode_fkey" FOREIGN KEY ("cohortCode") REFERENCES "Cohort"("code") ON DELETE SET NULL ON UPDATE CASCADE;
