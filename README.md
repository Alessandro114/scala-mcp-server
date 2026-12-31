<p align="center">
  <img src="https://get-scala.com/scala-logo.svg" width="80" alt="SCALA">
</p>

<h1 align="center">S.C.A.L.A. MCP Server</h1>

<p align="center">
  <strong>Run your entire business from Claude. 31 tools. 20 industries. 249M company records.</strong>
</p>

<p align="center">
  <a href="https://github.com/Alessandro114/scala-mcp-server/actions/workflows/ci.yml"><img src="https://github.com/Alessandro114/scala-mcp-server/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/Alessandro114/scala-mcp-server/actions/workflows/ci.yml"><img src="https://img.shields.io/badge/coverage-100%25-brightgreen" alt="Coverage"></a>
  <a href="https://modelcontextprotocol.io"><img src="https://img.shields.io/badge/MCP-compatible-purple" alt="MCP"></a>
  <a href="https://www.npmjs.com/package/scala-mcp-server"><img src="https://img.shields.io/npm/v/scala-mcp-server" alt="npm version"></a>
  <a href="https://www.npmjs.com/package/scala-mcp-server"><img src="https://img.shields.io/npm/dm/scala-mcp-server" alt="npm downloads"></a>
  <a href="https://github.com/Alessandro114/scala-mcp-server/blob/main/LICENSE"><img src="https://img.shields.io/github/license/Alessandro114/scala-mcp-server" alt="License"></a>
  <a href="https://smithery.ai/server/Alessandro114/scala-mcp-server"><img src="https://smithery.ai/badge/Alessandro114/scala-mcp-server" alt="Smithery"></a>
  <a href="https://glama.ai/mcp/servers/Alessandro114/scala-mcp-server"><img src="https://glama.ai/mcp/servers/Alessandro114/scala-mcp-server/badges/score.svg" alt="Glama Score"></a>
</p>

---

An [MCP server](https://modelcontextprotocol.io) that turns Claude into a full business operating system. Manage your CRM, send invoices, book appointments, chat with your AI assistant, run workflows, and look up company records worldwide — all without leaving your AI conversation.

## Connect in 1 minute

**1. No account, no key** (products, prices, docs search):

```bash
claude mcp add --transport http scala-gateway https://mcp.get-scala.com/public/mcp
```

**2. Company data** (free key, 50 calls a month: https://score.get-scala.com/builders):

```bash
claude mcp add score -e SCORE_API_KEY=your-key -- npx -y score-mcp-quickstart
```

**3. Your S.C.A.L.A. account, read-only** (sign in with your account): add `https://mcp.get-scala.com/mcp` as a custom connector. [Details](docs/claude-connector.md).

## Quick Start

```bash
npx -y scala-mcp-server
```

One command. Set your API key and go:

```bash
SCALA_API_KEY=your-key npx -y scala-mcp-server
```

> Get a free API key at [app.get-scala.com](https://app.get-scala.com) — 14-day trial, no credit card.

---

## What You Can Do

### CRM & Sales Pipeline
> "Show my sales pipeline"
> "Create a contact for Maria Rossi at Ferrero"
> "Move the Johnson deal to 'proposal' stage"
> "Show the timeline for contact abc-123"

### Bookings & Appointments
> "What slots are available tomorrow at 2pm?"
> "Book a consultation for Marco next Thursday at 10am"
> "Cancel booking #456"

### Invoicing
> "List all overdue invoices"
> "Create an invoice for the Q3 consulting work — EUR 4,500"
> "Send invoice #789 to the client"

### SARA AI Assistant
> "Ask SARA what happened with customer complaints this week"
> "Show me SARA's business insights"
> "What alerts does SARA have for me?"

### Financial Analytics
> "What's my business health score?"
> "Show cash flow for the last 6 months"
> "Give me a financial summary"

### 20 Industry Verticals
> "Show restaurant KPIs — covers, avg ticket, food cost"
> "List all vehicles in the dealership inventory"
> "What are this month's real estate commissions?"
> "Show studio project milestones"

### Company Intelligence (249M company records)
> "Find the French company with SIREN 552032534"
> "Look up a French company by its SIREN/VAT id"
> "Compare two Norwegian companies by name"
> "Find the company with tax id IT00159560366"

### Workflow Automation
> "List all active workflows"
> "Run the weekly report workflow"
> "Show workflow success rates"

---

## Setup

### Smithery (Recommended)

```bash
npx @smithery/cli mcp add Alessandro114/scala-mcp-server --config '{"scalaApiKey":"your-key"}'
```

### Claude Desktop

Add to your `claude_desktop_config.json`:

<details>
<summary><strong>macOS</strong>: <code>~/Library/Application Support/Claude/claude_desktop_config.json</code></summary>

```json
{
  "mcpServers": {
    "scala": {
      "command": "npx",
      "args": ["-y", "scala-mcp-server"],
      "env": {
        "SCALA_API_KEY": "your-api-key"
      }
    }
  }
}
```
</details>

<details>
<summary><strong>Windows</strong>: <code>%APPDATA%\Claude\claude_desktop_config.json</code></summary>

```json
{
  "mcpServers": {
    "scala": {
      "command": "npx",
      "args": ["-y", "scala-mcp-server"],
      "env": {
        "SCALA_API_KEY": "your-api-key"
      }
    }
  }
}
```
</details>

### Claude Code

```bash
claude mcp add scala -e SCALA_API_KEY=your-key -- npx -y scala-mcp-server
```

### Any MCP Client

```bash
SCALA_API_KEY=your-key npx -y scala-mcp-server
```

---

## Tools (31)

### Company Intelligence
| Tool | Description | Credits |
|------|-------------|---------|
| `search_companies` | Search by name prefix or tax/VAT id (+ country filter); coverage varies by country | 1 |
| `lookup_company` | Full company profile by id from search | 1 |
| `list_countries` | Countries available in the Score database | 0 (not verified) |
| `check_credits` | Remaining credits for the Score key | 0 |

> **Data coverage and licences.** Identification data (name, tax id, address, status, sector) is returned where available; licence status differs per country and is reported in `data_licences` (some countries are marked `to_verify` — check before redistributing). **Financials (revenue, employees, net income) are returned only for FR, NO, LT, EE, LV, CO**, where the data licence is confirmed (~766k filed accounts, measured 14/10/2026). For every other country the record has `financials_withheld: "licence_not_confirmed"` — no revenue is provided. Where financials exist, `revenue_type` is `reported` (filed accounts) or `estimated` (model estimate). Keep the `data_licences` field of the output when you display or redistribute data (attribution required, e.g. CO is CC BY-SA 4.0).
>
> **Score credentials.** Company tools call `https://score.get-scala.com/api/v1` (override with `SCORE_API_URL`) with the `X-API-Key` header, using `SCORE_API_KEY` (falls back to `SCALA_API_KEY`). Free key (50 calls/month, no card): https://score.get-scala.com/builders

### CRM
| Tool | Description |
|------|-------------|
| `crm_list_contacts` | List/search contacts with pipeline stage filter |
| `crm_create_contact` | Create contact with name, email, company, tags |
| `crm_update_contact` | Update any contact field |
| `crm_pipeline` | Pipeline view grouped by stage |
| `crm_contact_timeline` | Full activity timeline for a contact |

### Bookings
| Tool | Description |
|------|-------------|
| `booking_get_slots` | Available time slots for a business |
| `booking_create` | Create booking with auto-confirmation email |
| `booking_cancel` | Cancel a booking |

### Invoicing
| Tool | Description |
|------|-------------|
| `invoice_list` | List invoices with status filter |
| `invoice_create` | Create invoice (multi-provider) |
| `invoice_send` | Email invoice to customer |
| `invoice_get_pdf` | Get invoice PDF |

### SARA AI
| Tool | Description |
|------|-------------|
| `sara_chat` | Chat with SARA about your business |
| `sara_conversations` | List conversation history |
| `sara_insights` | AI-generated business insights |
| `sara_alerts` | Active business alerts |
| `sara_proactive` | Proactive AI suggestions |

### Finance
| Tool | Description |
|------|-------------|
| `finance_summary` | Revenue, expenses, profit overview |
| `finance_health_score` | Business health score (0-100) |
| `finance_cash_flow` | Cash flow by period |

### Industry Verticals (19)
| Tool | Description |
|------|-------------|
| `vertical_kpis` | KPIs for any vertical (DineOS, PropertyOS, etc.) |
| `vertical_list_data` | List records from any vertical table |
| `vertical_create_record` | Create records in any vertical |
| `vertical_access` | Check active modules |

### Workflows
| Tool | Description |
|------|-------------|
| `workflow_list` | List automation workflows |
| `workflow_run` | Execute a workflow |
| `workflow_stats` | Workflow statistics |

---

## Resources

The server exposes static resources that Claude can read for context:

| Resource | URI | Description |
|----------|-----|-------------|
| Pricing | `scala://pricing` | Current plans, enterprise tiers, add-ons |
| Verticals | `scala://verticals` | All 20 industry modules with features |
| Capabilities | `scala://capabilities` | Full platform feature list |

---

## Prompts

Pre-built prompt templates for common workflows:

| Prompt | Description |
|--------|-------------|
| `enterprise_pitch` | Generate a tailored enterprise pitch |
| `business_analysis` | Comprehensive business intelligence report |
| `onboarding_guide` | Personalized onboarding checklist |

---

## Supported Verticals

| Module | Industry |
|--------|----------|
| DineOS | Restaurants & F&B |
| PropertyOS | Real Estate |
| AgencyOS | Marketing Agencies |
| MotorOS | Car Dealerships |
| TravelOS | Travel Agencies |
| StudioOS | Architecture & Engineering |
| BeautyOS | Beauty & Wellness |
| CleanOS | Cleaning & Facility Management |
| ShopOS | Retail |
| WellnessOS | Fitness & Wellness |
| DermalyOS | Dermatology & Medical |
| ServiceOS | Field Services |
| ProjectOS | Project Management |
| NetworkOS | MLM & Referral |
| PraxisOS | Medical Practices |
| TrichoOS | Hair & Trichology |
| ReputationOS | Reputation Management |
| AdOS | Advertising |
| LandIQ | Real Estate Development |

---

## Architecture

```
Your AI  <-->  MCP Protocol  <-->  scala-mcp-server  <-->  S.C.A.L.A. API
                                        |
                              31 tools + 3 resources + 3 prompts
                                        |
                    CRM - Invoicing - Bookings - SARA AI - Finance
                    Workflows - 20 Verticals - 249M Company Records
```

## Ecosystem

- **[enrich-companies (npm)](https://www.npmjs.com/package/enrich-companies)** — CLI to enrich CSV files with company data
- **[enrich-companies (PyPI)](https://pypi.org/project/enrich-companies/)** — Same tool, Python version
- **[scala-score (PyPI)](https://pypi.org/project/scala-score/)** — Python SDK
- **[world-company-database](https://github.com/Alessandro114/world-company-database)** — Curated list of 40+ free company databases
- **[Score API Docs](https://alessandro114.github.io/score-api-docs/)** — REST API documentation
- **[n8n Integration](https://github.com/Alessandro114/n8n-nodes-scala)** — n8n workflow nodes

## Claude Plugin Skills

The server includes 5 pre-built skills for Claude Code (in `skills/`):

| Skill | What it does |
|-------|-------------|
| `/scala:daily-briefing` | Morning briefing — alerts, invoices, pipeline, KPIs, AI suggestions |
| `/scala:business-health` | Health score + cash flow + recommendations |
| `/scala:competitor-intel` | Competitor research from the Score company database |
| `/scala:prospect-research` | Pre-meeting company deep dive + talking points |
| `/scala:invoice-chase` | Overdue invoices grouped 30/60/90+ days + send reminders |

## Public gateway (no sign-in)

A read-only MCP endpoint with product information, list prices and documentation search. No account, no API key, rate-limited per IP.

```bash
claude mcp add --transport http scala-gateway https://mcp.get-scala.com/public/mcp
```

Any client that takes a remote URL:

```json
{ "mcpServers": { "scala-gateway": { "url": "https://mcp.get-scala.com/public/mcp" } } }
```

Also served without sign-in: `https://mcp.get-scala.com/llms.txt`, `/openapi.json` and `/v1/*` (REST). The authenticated connector (`/mcp`, OAuth, read-only) is separate. See `docs/GATEWAY.md`.

## Remote server (Claude connector)

Besides the stdio server above (`npx scala-mcp-server`, one user per process, key from `SCALA_API_KEY`, all 31 tools), this repository also ships a **remote, read-only** MCP server: Streamable HTTP, OAuth 2.0 + PKCE handled by the S.C.A.L.A. backend, 14 read-only tools, no resources or prompts. It is the same code started with `MCP_REMOTE=1` (`npm run start:remote`, image built from `Dockerfile.remote`). In remote mode no credential is ever read from the environment: every request carries its own token.

- Connector page for users: [docs/claude-connector.md](docs/claude-connector.md) (address `https://mcp.get-scala.com/mcp`)
- Operations and design: [docs/REMOTE.md](docs/REMOTE.md)

## Development

```bash
git clone https://github.com/Alessandro114/scala-mcp-server.git
cd scala-mcp-server
npm install
npm run dev    # Run with tsx (hot reload)
npm run build  # Compile TypeScript
```

## Part of the S.C.A.L.A. ecosystem

One ecosystem for running a small business with AI: SARA answers customers, Score tells you who a company is, and the MCP servers let your AI assistant use them.

| If you want to | Use |
|---|---|
| Self-host an AI agent on WhatsApp | [SARA](https://github.com/Alessandro114/sara) (open source) |
| A hosted WhatsApp assistant for sole traders | [OKTAVUS](https://oktavus.app) |
| Look up a company | [Score](https://score.get-scala.com) |
| Look up companies from your AI assistant | [score-mcp-quickstart](https://github.com/Alessandro114/score-mcp-quickstart) |
| Use your S.C.A.L.A. account from your AI assistant | [scala-mcp-server](https://github.com/Alessandro114/scala-mcp-server) |

Everything else: [get-scala.com](https://get-scala.com). Measured cases on running a company with AI, by email: [The Automated Company](https://get-scala.com/en/newsletter?utm_source=github&utm_medium=readme&utm_campaign=scala-mcp-server) (free).

## License

[MIT](LICENSE) — Copyright (c) 2026 Alessandro Binda / S.C.A.L.A. AI OS

## Data coverage

S.C.A.L.A. Score holds about 249 million company records from public registries and open data in 264 countries (home page of [score.get-scala.com](https://score.get-scala.com): "Data from official registries in 264 countries · 249,353,619 companies", checked 03/11/2026). Not all records have financial data, and coverage varies by country: revenue, employees and score are shown only where the source publishes them. Always check each field before relying on it.
