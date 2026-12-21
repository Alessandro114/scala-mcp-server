# mcp.get-scala.com — the gateway

One host, two doors. Read-only everywhere.

| Door | URL | Login | What you get |
|---|---|---|---|
| Public | `https://mcp.get-scala.com/public/mcp` | none | Product catalogue, public list prices, documentation search and read. Rate limited per IP (default 60 requests/minute, `MCP_PUBLIC_RATE_PER_MIN`). |
| Account | `https://mcp.get-scala.com/mcp` | OAuth 2.1 | Your own S.C.A.L.A. data: CRM, finance, SARA, vertical KPIs, workflows (14 read-only tools, see `REMOTE.md`). |

Machine-readable entry points: `/llms.txt`, `/openapi.json` (REST routes `/v1/products`, `/v1/pricing`, `/v1/docs/search`, `/v1/docs/{id}`), `/favicon.png`.

## Public tools
`list_products`, `get_product`, `get_pricing`, `search_docs`, `read_doc`. All carry `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, `openWorldHint: false`.

## Where the content comes from
`src/public/corpus.ts`. Every page has a `source` and a `retrieved` date; the facts come from the public pages of get-scala.com and oktavus.app. Nothing is read from the web at runtime, and no database, backend or customer data is touched. When a public page changes, update `corpus.ts` and release.

## Knowledge tier ("Ask Ale's method")
`src/public/knowledge.ts`. The mechanism exists; **no content is published**. An entry is served only if `status: "published"` and `tier: "free"`; the `ask_method` tool is not even registered while no entry is published. The full text of the book and the course materials are never served from here. Publishing an entry is the author's decision.

## Open and closed
Open (this repository, MIT): the MCP server, the gateway code, the public corpus, the OpenAPI. Closed: the Score database, the SARA engine, the multi-tenant backend, customer data, pricing engine, keys. The hosted gateway (OAuth, limits, real data) is the paid service.

## Deploy notes (operator)
The image copies only `src/` (the corpus and the icon are TypeScript modules, so no Dockerfile change is needed). nginx for `mcp.get-scala.com` must forward the new paths to the container in addition to `/mcp`, `/healthz` and the OAuth discovery routes: `= /llms.txt`, `= /openapi.json`, `= /favicon.ico`, `= /favicon.png`, `= /public/mcp`, `/v1/`. Release the container first, then nginx; rollback is the previous image tag plus the previous nginx file.
