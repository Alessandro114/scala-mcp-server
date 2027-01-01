# S.C.A.L.A. Score MCP server

Remote, read-only MCP server for company data. Streamable HTTP, no install.

URL: `https://mcp.get-scala.com/score/mcp`

## Connect

Claude Code:

    claude mcp add --transport http scala-score https://mcp.get-scala.com/score/mcp

Cursor (`mcp.json`):

    { "mcpServers": { "scala-score": { "url": "https://mcp.get-scala.com/score/mcp" } } }

Cline (`cline_mcp_settings.json`):

    { "mcpServers": { "scala-score": { "type": "streamableHttp", "url": "https://mcp.get-scala.com/score/mcp" } } }

With a key, add the header `X-API-Key`. Free key, 50 calls a month: https://score.get-scala.com/api/free-key

## Tools

- `search_companies`: by name, by web domain, or by tax/VAT id (key).
- `get_company`: profile by id (key).
- `get_usage`: limits or remaining credits.

## Without a key

Name, country, city, sector, score and page link. 5 searches a minute and 25 a day per address, and a shared daily cap.

## What to know

- A domain is matched on the name taken from it. It is not a verified link between the domain and the company.
- Check `revenue_type`: `estimated` is a model estimate, not a filed figure.
- Only records recognisable as legal entities are returned. Sole traders, personal names, tax codes, addresses and contacts are not served, so some real companies are missing.
- Sources and licences: https://score.get-scala.com/sources
