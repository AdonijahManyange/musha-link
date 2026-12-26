CREATE TYPE "StudentGenderForAnalytics" AS ENUM (
  'WOMAN',
  'MAN',
  'NON_BINARY',
  'ANOTHER_IDENTITY',
  'PREFER_NOT_TO_SAY'
);

ALTER TABLE "StudentProfile"
ADD COLUMN "genderForAnalytics" "StudentGenderForAnalytics",
ADD COLUMN "genderAnalyticsConsent" BOOLEAN NOT NULL DEFAULT false;
