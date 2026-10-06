-- AlterTable
ALTER TABLE "InterviewSession" ADD COLUMN     "durationMinutes" INTEGER;

-- AlterTable
ALTER TABLE "Scorecard" ADD COLUMN     "depthAssessment" JSONB;
