/*
  Warnings:

  - You are about to drop the column `systemPromptTemplate` on the `Agent` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "RepType" AS ENUM ('CONVERSATION', 'ARTIFACT');

-- AlterTable
ALTER TABLE "Agent" DROP COLUMN "systemPromptTemplate",
ADD COLUMN     "counterpartSignalSpec" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "exitConditions" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "humanization" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "resistanceLevel" INTEGER NOT NULL DEFAULT 2,
ADD COLUMN     "scene" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "tells" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "unlockPaths" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "Rep" ADD COLUMN     "type" "RepType" NOT NULL DEFAULT 'CONVERSATION';

-- AlterTable
ALTER TABLE "RepAttempt" ADD COLUMN     "criterionBands" JSONB,
ADD COLUMN     "internalScores" JSONB,
ADD COLUMN     "styleProfile" JSONB,
ADD COLUMN     "trajectory" JSONB;
