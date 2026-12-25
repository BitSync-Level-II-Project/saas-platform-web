import type { TemplateField } from "./templateTypes.ts";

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

function findUnitRange(
  fields: readonly TemplateField[],
  index: number,
): [start: number, length: number] {
  const field = fields[index];
  if (!field) return [index, 0];

  if (
    isTimedStationPhotoField(field) &&
    fields[index + 1]?.type === "date-time"
  ) {
    return [index, 2];
  }

  if (
    field.type === "date-time" &&
    index > 0 &&
    isTimedStationPhotoField(fields[index - 1])
  ) {
    return [index - 1, 2];
  }

  return [index, 1];
}

export function canMoveTemplateField(
  fields: readonly TemplateField[],
  index: number,
  direction: "up" | "down",
): boolean {
  const [start, length] = findUnitRange(fields, index);
  if (length === 0) return false;
  return direction === "up" ? start > 0 : start + length < fields.length;
}

export function moveTemplateField(
  fields: readonly TemplateField[],
  fieldId: string,
  direction: "up" | "down",
): TemplateField[] {
  const index = fields.findIndex((field) => field.id === fieldId);
  if (index === -1) return [...fields];

  const [start, length] = findUnitRange(fields, index);
  if (direction === "up") {
    if (start <= 0) return [...fields];
    const [prevStart, prevLength] = findUnitRange(fields, start - 1);
    return [
      ...fields.slice(0, prevStart),
      ...fields.slice(start, start + length),
      ...fields.slice(prevStart, prevStart + prevLength),
      ...fields.slice(start + length),
    ];
  }

  const end = start + length;
  if (end >= fields.length) return [...fields];
  const [, nextLength] = findUnitRange(fields, end);
  return [
    ...fields.slice(0, start),
    ...fields.slice(end, end + nextLength),
    ...fields.slice(start, end),
    ...fields.slice(end + nextLength),
  ];
}

export function deleteTemplateField(
  fields: readonly TemplateField[],
  fieldId: string,
): { fields: TemplateField[]; removedIds: Set<string> } {
  const index = fields.findIndex((field) => field.id === fieldId);
  if (index === -1) {
    return { fields: [...fields], removedIds: new Set() };
  }

  const [start, length] = findUnitRange(fields, index);
  const removedIds = new Set(
    fields.slice(start, start + length).map((field) => field.id),
  );
  return {
    fields: fields.filter((field) => !removedIds.has(field.id)),
    removedIds,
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
  } else {
    for (let i = 0; i < fields.length; i += 2) {
      if (
        !isTimedStationPhotoField(fields[i]) ||
        fields[i + 1]?.type !== "date-time"
      ) {
        errors.push(
          "Each timed station photo must stay paired immediately before its Date / Time field.",
        );
        break;
      }
    }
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
