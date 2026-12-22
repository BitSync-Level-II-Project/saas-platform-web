import type { SavedTemplateDraft, TemplateField } from "./templateTypes";

export const TIMED_STATION = "STATION_PHOTO_5X5";

export function stationDraft(): SavedTemplateDraft {
  const fields: TemplateField[] = [];
  for (let i = 1; i <= 5; i++) {
    fields.push(
      { id: "photo_" + i, type: "photo", label: "Photo " + i, required: true },
      { id: "captured_" + i, type: "date-time", label: "Captured " + i + " (UTC)", required: true },
    );
  }
  // No API write until the author clicks Save or Publish.
  return {
    id: "new-station-preset",
    schemaVersion: 1,
    status: "draft",
    savedAt: new Date().toISOString(),
    details: {
      name: TIMED_STATION,
      industry: "facility-operations",
      process: "",
      site: "",
      description: "Five automatic photos, five seconds apart. One inspection for supervisor review.",
    },
    fields,
  };
}

export function checkStationFields(name: string, fields: TemplateField[]) {
  const expected = stationDraft().fields;
  if (name !== TIMED_STATION || fields.length !== expected.length ||
      fields.some((f, i) => !f.required || f.type !== expected[i].type || f.id !== expected[i].id)) {
    throw new Error("Keep the station name and five required photo and time pairs in their original order.");
  }
}
