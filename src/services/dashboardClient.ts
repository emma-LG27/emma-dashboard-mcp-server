import { DASHBOARD_URL, DASHBOARD_VARIABLES } from "../constants.js";
import { extractVariable } from "./jsExtractor.js";
import { DashboardAuthError, type DashboardFetchResult } from "../types.js";

function getServiceTokenHeaders(): Record<string, string> {
  const clientId = process.env.CF_ACCESS_CLIENT_ID;
  const clientSecret = process.env.CF_ACCESS_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error(
      "Missing CF_ACCESS_CLIENT_ID / CF_ACCESS_CLIENT_SECRET environment " +
        "variables. These must be set as secrets on whatever host runs this " +
        "server — never hardcoded in source."
    );
  }

  return {
    "CF-Access-Client-Id": clientId,
    "CF-Access-Client-Secret": clientSecret,
  };
}

/**
 * Fetches the live dashboard page and extracts the known marketing data
 * variables from its inline script block.
 *
 * @param variableNames Optional subset of DASHBOARD_VARIABLES to extract.
 *   Defaults to all of them.
 */
export async function fetchDashboardData(
  variableNames: readonly string[] = DASHBOARD_VARIABLES
): Promise<DashboardFetchResult> {
  const response = await fetch(DASHBOARD_URL, {
    headers: {
      ...getServiceTokenHeaders(),
      Accept: "text/html",
    },
  });

  if (response.status === 401 || response.status === 403) {
    throw new DashboardAuthError(response.status);
  }

  if (!response.ok) {
    throw new Error(
      `Dashboard fetch failed with HTTP ${response.status} ${response.statusText}`
    );
  }

  const html = await response.text();

  const variables = variableNames.map((name) => {
    const { value, error } = extractVariable(html, name);
    return {
      name: name as (typeof DASHBOARD_VARIABLES)[number],
      found: value !== undefined,
      ...(value !== undefined ? { value } : {}),
      ...(error ? { error } : {}),
    };
  });

  return {
    fetchedAt: new Date().toISOString(),
    sourceUrl: DASHBOARD_URL,
    httpStatus: response.status,
    variables,
  };
}
