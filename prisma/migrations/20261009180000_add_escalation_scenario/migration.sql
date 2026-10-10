-- AlterTable
-- IF NOT EXISTS: other scenarios add the same column, so either can land first.
ALTER TABLE "InterviewSession" ADD COLUMN IF NOT EXISTS "scenario" TEXT NOT NULL DEFAULT 'DISCOVERY';
ALTER TABLE "InterviewSession" ADD COLUMN     "brief" JSONB;

-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "temperature" INTEGER;

-- AlterTable
ALTER TABLE "Scorecard" ADD COLUMN     "scenarioAssessment" JSONB,
ALTER COLUMN "storyBasedQuestions" DROP NOT NULL,
ALTER COLUMN "resistingSolutioning" DROP NOT NULL,
ALTER COLUMN "followingEmotionalCues" DROP NOT NULL,
ALTER COLUMN "uncoveringLatentNeeds" DROP NOT NULL,
ALTER COLUMN "questionNeutrality" DROP NOT NULL,
ALTER COLUMN "listeningAndBuilding" DROP NOT NULL;
