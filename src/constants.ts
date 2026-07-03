// The live dashboard URL. This is a single static HTML file with the
// marketing data embedded in inline <script> variables — there is no
// backend API. Reading data means fetching this page and parsing the
// script block.
export const DASHBOARD_URL = "https://emma-dashboard.pages.dev/";

// The JS variable names embedded in the dashboard's <script> block that
// hold the marketing data we care about. Confirmed from the handover doc:
// trends, subchTrends, kpiData, SESS, perf.
export const DASHBOARD_VARIABLES = [
  "trends",
  "subchTrends",
  "kpiData",
  "SESS",
  "perf",
] as const;

export type DashboardVariableName = (typeof DASHBOARD_VARIABLES)[number];

// Guard against ever returning an enormous blob to the model — if a
// variable's raw text is bigger than this, we still try to parse it, but
// we truncate what we echo back in error messages.
export const MAX_ECHO_CHARS = 500;
