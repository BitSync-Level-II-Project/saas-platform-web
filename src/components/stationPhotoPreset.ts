import type { TemplateField } from "./templateTypes";

export const DEFAULT_TIMED_INTERVAL_SECONDS = 5;
export const MIN_TIMED_INTERVAL_SECONDS = 1;
export const MAX_TIMED_INTERVAL_SECONDS = 3600;

export function isTimedStationPhotoField(field: TemplateField): boolean {
  return field.type === "photo" && field.intervalSeconds != null;
}

export function isTimedStationTemplate(
  fields: readonly TemplateField[],
  name?: string,
): boolean {
  return fields.some(isTimedStationPhotoField) || name === "STATION_PHOTO_5X5";
}

export function isValidIntervalSeconds(value: number | null | undefined): boolean {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= MIN_TIMED_INTERVAL_SECONDS &&
    value <= MAX_TIMED_INTERVAL_SECONDS
  );
}

export function createTimedPhotoPair(fields: readonly TemplateField[]): {
  photoField: TemplateField;
  timeField: TemplateField;
} {
  const existingIds = new Set(fields.map((field) => field.id));
  const timedPhotos = fields.filter(isTimedStationPhotoField);
  const lastInterval = timedPhotos[timedPhotos.length - 1]?.intervalSeconds;
  const intervalSeconds = isValidIntervalSeconds(lastInterval)
    ? lastInterval!
    : DEFAULT_TIMED_INTERVAL_SECONDS;

  let index = timedPhotos.length + 1;
  while (existingIds.has(`photo_${index}`) || existingIds.has(`captured_${index}`)) {
    index += 1;
  }

  return {
    photoField: {
      id: `photo_${index}`,
      type: "photo",
      label: `Photo ${index}`,
      required: true,
      intervalSeconds,
    },
    timeField: {
      id: `captured_${index}`,
      type: "date-time",
      label: `Captured ${index} (UTC)`,
      required: true,
    },
  };
}

export function validateTimedStationFields(
  fields: readonly TemplateField[],
): string[] {
  const timedPhotos = fields.filter(isTimedStationPhotoField);
  if (timedPhotos.length === 0) {
    return [];
  }

  const errors: string[] = [];
  const dateTimes = fields.filter((field) => field.type === "date-time");

  if (timedPhotos.length + dateTimes.length !== fields.length) {
    errors.push(
      "Timed station templates can only contain Station Photo + Time and Date / Time fields.",
    );
  }

  if (fields.some((field) => !field.required)) {
    errors.push("All fields in a timed station template must be required.");
  }

  if (timedPhotos.length !== dateTimes.length) {
    errors.push(
      "Each timed station photo must have a matching Date / Time field.",
    );
  }

  timedPhotos.forEach((field, index) => {
    if (!isValidIntervalSeconds(field.intervalSeconds)) {
      const name = field.label.trim() || `Timed Photo ${index + 1}`;
      errors.push(
        `${name}: Enter a whole number of seconds between ${MIN_TIMED_INTERVAL_SECONDS} and ${MAX_TIMED_INTERVAL_SECONDS}.`,
      );
    }
  });

  return errors;
}
