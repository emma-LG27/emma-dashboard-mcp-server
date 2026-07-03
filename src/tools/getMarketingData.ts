import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { DASHBOARD_VARIABLES } from "../constants.js";
import { fetchDashboardData } from "../services/dashboardClient.js";
import { DashboardAuthError } from "../types.js";

const GetMarketingDataInputSchema = z
  .object({
    variables: z
      .array(z.enum(DASHBOARD_VARIABLES))
      .min(1)
      .optional()
      .describe(
        "Which embedded variables to fetch. Omit to fetch all five: " +
          "trends, subchTrends, kpiData, SESS, perf."
      ),
  })
  .strict();

type GetMarketingDataInput = z.infer<typeof GetMarketingDataInputSchema>;

export function registerDashboardTools(server: McpServer): void {
  server.registerTool(
    "emma_dashboard_get_marketing_data",
    {
      title: "Get Emma IT Marketing Dashboard Data",
      description: `Fetches the live Emma IT marketing dashboard (emma-dashboard.pages.dev) and returns its embedded data.

The dashboard is a single static HTML page with no backend API — its data lives inline as JS variables inside a <script> block. This tool fetches the current deployed page through Cloudflare Access (using a service token configured server-side) and parses out the requested variables.

Args:
  - variables (array, optional): Subset of ["trends", "subchTrends", "kpiData", "SESS", "perf"] to fetch. Omit to fetch all five.

Returns:
  JSON with:
  {
    "fetchedAt": string,       // ISO timestamp of this fetch
    "sourceUrl": string,       // the dashboard URL fetched
    "httpStatus": number,
    "variables": [
      {
        "name": string,        // variable name
        "found": boolean,      // whether it was located and parsed
        "value": any,          // present only if found=true
        "error": string        // present only if found=false
      }
    ]
  }

Notes:
  - This reflects whatever was last deployed to the dashboard. It does NOT write or modify anything — publishing updates still happens via the existing wrangler pages deploy / Git flow.
  - If a variable comes back with found=false, the dashboard's internal structure may have changed since this tool was built — check the error message and consider re-inspecting the page's script block.

Error Handling:
  - Throws if Cloudflare Access rejects the request (expired/invalid service token) — tell the user to check the token, not to retry blindly.
  - Throws on network failure or non-200/401/403 HTTP status.`,
      inputSchema: GetMarketingDataInputSchema.shape,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: false, // dashboard content can change between calls
        openWorldHint: true,
      },
    },
    async (params: GetMarketingDataInput) => {
      try {
        const result = await fetchDashboardData(params.variables ?? DASHBOARD_VARIABLES);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
          structuredContent: result as unknown as Record<string, unknown>,
        };
      } catch (err) {
        if (err instanceof DashboardAuthError) {
          return {
            content: [{ type: "text", text: `Error: ${err.message}` }],
            isError: true,
          };
        }
        const message = err instanceof Error ? err.message : String(err);
        return {
          content: [{ type: "text", text: `Error fetching dashboard data: ${message}` }],
          isError: true,
        };
      }
    }
  );
}
