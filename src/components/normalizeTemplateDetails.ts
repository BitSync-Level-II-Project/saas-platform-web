import type { TemplateDetails } from "./templateTypes";

type RawTemplateDetails = Partial<TemplateDetails> & {
  warehouse?: unknown;
};

export function normalizeTemplateDetails(
  details?: RawTemplateDetails | null,
): TemplateDetails {
  const rawIndustry =
    typeof details?.industry === "string" ? details.industry : "";
  const industry =
    rawIndustry === "warehouse" ? "facility-operations" : rawIndustry;
  const site =
    typeof details?.site === "string" && details.site.trim() !== ""
      ? details.site
      : typeof details?.warehouse === "string"
        ? details.warehouse
        : "";

  return {
    name: typeof details?.name === "string" ? details.name : "",
    industry,
    process: typeof details?.process === "string" ? details.process : "",
    site,
    description:
      typeof details?.description === "string" ? details.description : "",
  };
}
