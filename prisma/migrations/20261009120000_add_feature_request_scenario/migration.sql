-- AlterTable
ALTER TABLE "InterviewSession" ADD COLUMN     "reframe" TEXT,
ADD COLUMN     "scenario" TEXT NOT NULL DEFAULT 'DISCOVERY';
