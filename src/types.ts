import type { DashboardVariableName } from "./constants.js";

export interface VariableExtractionResult {
  name: DashboardVariableName;
  found: boolean;
  // Parsed JS value (object/array/primitive) when extraction succeeded.
  value?: unknown;
  // Populated only when found is false or parsing failed.
  error?: string;
}

export interface DashboardFetchResult {
  fetchedAt: string; // ISO timestamp of when we fetched the page
  sourceUrl: string;
  httpStatus: number;
  variables: VariableExtractionResult[];
}

export class DashboardAuthError extends Error {
  constructor(status: number) {
    super(
      `Cloudflare Access rejected the request (HTTP ${status}). The service ` +
        `token may be missing, invalid, expired, or not scoped to this ` +
        `application. Check CF_ACCESS_CLIENT_ID / CF_ACCESS_CLIENT_SECRET.`
    );
    this.name = "DashboardAuthError";
  }
}
