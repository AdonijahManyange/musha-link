CREATE TYPE "AccountStatus" AS ENUM ('ACTIVE', 'SUSPENDED');
CREATE TYPE "AccountStatusAction" AS ENUM ('SUSPEND', 'REACTIVATE');

ALTER TABLE "User"
ADD COLUMN "accountStatus" "AccountStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN "suspendedAt" TIMESTAMP(3),
ADD COLUMN "suspensionReason" TEXT;

CREATE TABLE "UserAccountEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "action" "AccountStatusAction" NOT NULL,
    "reason" TEXT NOT NULL,
    "affectedListingIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserAccountEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "UserAccountEvent_userId_createdAt_idx"
ON "UserAccountEvent"("userId", "createdAt");

CREATE INDEX "UserAccountEvent_adminId_createdAt_idx"
ON "UserAccountEvent"("adminId", "createdAt");

ALTER TABLE "UserAccountEvent"
ADD CONSTRAINT "UserAccountEvent_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "UserAccountEvent"
ADD CONSTRAINT "UserAccountEvent_adminId_fkey"
FOREIGN KEY ("adminId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
