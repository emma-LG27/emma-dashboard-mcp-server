# emma-dashboard-mcp-server

A minimal MCP server that gives Claude **read-only** access to the live
Emma IT marketing dashboard (`https://emma-dashboard.pages.dev/`).

## What this does — and doesn't — do

The dashboard is a single static HTML file deployed to Cloudflare Pages,
protected by Cloudflare Access (Zero Trust). It has **no backend API**:
its marketing data (`trends`, `subchTrends`, `kpiData`, `SESS`, `perf`)
lives inline inside a `<script>` block in the HTML itself.

This server:
- Fetches that page through Cloudflare Access using a **service token**
  (server-to-server auth, no human login involved)
- Parses the five embedded JS variables out of the script block
- Exposes them to Claude as one read tool: `emma_dashboard_get_marketing_data`

This server does **not** publish or update the dashboard. Publishing a new
version still happens the way it does today (`wrangler pages deploy`,
Cloudflare Pages UI, or Git integration). Writing was intentionally left
out of scope — see "Future: write support" below.

## Prerequisites

- Node.js 18+
- A Cloudflare Access **Service Token** for the `emma-dashboard.pages.dev`
  application (Client ID + Client Secret), created by a Cloudflare Zero
  Trust admin under **Access → Service Auth → Create Service Token**

## Setup

```bash
npm install
cp .env.example .env
# Edit .env and fill in CF_ACCESS_CLIENT_ID / CF_ACCESS_CLIENT_SECRET
npm run build
```

## Running locally

```bash
# Export the env vars (or use a tool like `dotenv-cli` / `direnv`)
export CF_ACCESS_CLIENT_ID="..."
export CF_ACCESS_CLIENT_SECRET="..."
npm start
```

The server listens on `http://localhost:3000/mcp` (Streamable HTTP transport).

Test it's alive:
```bash
curl http://localhost:3000/health
```

## Deploying

This is a plain Node/Express app — deploy it anywhere that runs Node
(Render, Fly.io, a small VPS, etc.) and set `CF_ACCESS_CLIENT_ID` /
`CF_ACCESS_CLIENT_SECRET` as encrypted environment secrets on that
platform, never in source control.

**If you'd prefer Cloudflare Workers** (since the dashboard already lives
there): the current code uses Node's `express` + the MCP SDK's
`StreamableHTTPServerTransport`, which isn't Workers-native. Porting to
Workers would mean swapping to `hono` or a raw `fetch` handler and using
Cloudflare's Workers-compatible MCP bindings (`@cloudflare/workers-mcp` or
the `agents` SDK's `McpAgent`) — worth doing later if you want everything
on one platform, but not required to get this working now.

## Connecting to Claude

1. Deploy the server so it has a public HTTPS URL, e.g. `https://your-host.example.com/mcp`
2. In Claude: **Settings → Connectors → Add custom connector**
3. Enter the server URL
4. Once connected, ask Claude things like:
   > "Pull the current marketing dashboard data"
   > "What does `kpiData` look like right now?"

## First run: expect to iterate on the parser

The variable names (`trends`, `subchTrends`, `kpiData`, `SESS`, `perf`)
are confirmed, but their **internal shape** isn't yet known. The first
real call to `emma_dashboard_get_marketing_data` will surface the actual
structure — from there, the mapping into the Confluence weekly page's
Marketing section (Influencer, Top 5, TV, Search, Paid Social, Affiliates,
CRM, Organic) can be built on top of the real data shape.

If the dashboard's HTML structure changes (e.g. variable names change, or
they move from `var x = {...}` to some other pattern), the extractor in
`src/services/jsExtractor.ts` may need small adjustments — it does
brace-matching + safe evaluation of the literal text, not a fixed regex,
so it should tolerate most formatting changes as long as the variable
names stay the same.

## Future: write support

Publishing a new dashboard version needs a **different credential** — a
Cloudflare API token with Pages edit rights, not the Zero Trust service
token used here — and is a bigger, less reversible action (a full site
deploy, not a data write). Worth treating as a separate project with an
explicit confirmation step before Claude ever triggers a deploy.
