export const LISTING_AVAILABILITY_OPTIONS = [
  { value: "MALE_SHARING", label: "Male sharing" },
  { value: "FEMALE_SHARING", label: "Female sharing" },
  { value: "MALE_FEMALE_SHARING", label: "Male/Female sharing" },
  { value: "MALE_SINGLE", label: "Male single" },
  { value: "FEMALE_SINGLE", label: "Female single" },
  { value: "FULLY_BOOKED", label: "Fully booked" },
] as const;

export type ListingAvailabilityOption =
  (typeof LISTING_AVAILABILITY_OPTIONS)[number]["value"];

type NormalizedAvailability =
  | {
      valid: true;
      availabilityOption: ListingAvailabilityOption | null;
      spacesAvailable: number | null;
    }
  | { valid: false; error: string };

export function normalizeListingAvailability(
  option: unknown,
  spaces: unknown,
  required = false
): NormalizedAvailability {
  const hasOption =
    typeof option === "string" && option.length > 0;
  const hasSpaces =
    spaces !== null && spaces !== undefined && spaces !== "";

  if (!hasOption) {
    if (required) {
      return {
        valid: false,
        error: "Please select an availability option.",
      };
    }

    if (hasSpaces) {
      return {
        valid: false,
        error: "Select an availability option before entering spaces.",
      };
    }

    return {
      valid: true,
      availabilityOption: null,
      spacesAvailable: null,
    };
  }

  const selectedOption = LISTING_AVAILABILITY_OPTIONS.find(
    (item) => item.value === option
  );

  if (!selectedOption) {
    return {
      valid: false,
      error: "Please select a valid availability option.",
    };
  }

  if (selectedOption.value === "FULLY_BOOKED") {
    return {
      valid: true,
      availabilityOption: selectedOption.value,
      spacesAvailable: 0,
    };
  }

  const normalizedSpaces =
    typeof spaces === "number"
      ? spaces
      : typeof spaces === "string" && spaces.trim()
        ? Number(spaces)
        : Number.NaN;

  if (!Number.isInteger(normalizedSpaces) || normalizedSpaces < 1) {
    return {
      valid: false,
      error: "Enter a whole number of available spaces greater than zero.",
    };
  }

  return {
    valid: true,
    availabilityOption: selectedOption.value,
    spacesAvailable: normalizedSpaces,
  };
}

export function formatListingAvailability(
  option: string | null | undefined,
  spaces: number | null | undefined
) {
  if (!option) return null;

  const selectedOption = LISTING_AVAILABILITY_OPTIONS.find(
    (item) => item.value === option
  );

  if (!selectedOption) return null;
  if (selectedOption.value === "FULLY_BOOKED") return "Fully booked";
  if (spaces === null || spaces === undefined) return selectedOption.label;

  return `${selectedOption.label} · ${spaces} ${
    spaces === 1 ? "space" : "spaces"
  } left`;
}
