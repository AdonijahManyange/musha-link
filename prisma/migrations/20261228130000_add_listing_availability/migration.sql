CREATE TYPE "ListingAvailabilityOption" AS ENUM (
  'MALE_SHARING',
  'FEMALE_SHARING',
  'MALE_FEMALE_SHARING',
  'MALE_SINGLE',
  'FEMALE_SINGLE',
  'FULLY_BOOKED'
);

ALTER TABLE "Listing"
ADD COLUMN "availabilityOption" "ListingAvailabilityOption",
ADD COLUMN "spacesAvailable" INTEGER;
