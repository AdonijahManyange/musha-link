CREATE TYPE "StudentAgeRange" AS ENUM (
  'AGE_13_17',
  'AGE_18_24',
  'AGE_25_34',
  'AGE_35_44',
  'AGE_45_54',
  'AGE_55_64',
  'AGE_65_PLUS'
);

ALTER TABLE "StudentProfile"
RENAME COLUMN "genderAnalyticsConsent" TO "demographicsAnalyticsConsent";

ALTER TABLE "StudentProfile"
ADD COLUMN "ageRangeForAnalytics" "StudentAgeRange";

CREATE INDEX "StudentProfile_demographicsAnalyticsConsent_idx"
ON "StudentProfile"("demographicsAnalyticsConsent");

ALTER TABLE "Listing"
ADD COLUMN "publishedAt" TIMESTAMP(3);

UPDATE "Listing"
SET "publishedAt" = "createdAt"
WHERE "status" = 'PUBLISHED' AND "publishedAt" IS NULL;
