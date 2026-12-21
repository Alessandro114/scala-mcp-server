// Porta PUBBLICA del gateway: nessun login, solo lettura, limite per indirizzo.
//   POST /public/mcp        MCP (Streamable HTTP, stateless) con gli strumenti di tools.ts
//   GET  /llms.txt          indice per le macchine
//   GET  /openapi.json      OpenAPI 3.1 delle rotte REST qui sotto
//   GET  /v1/products, /v1/products/{id}, /v1/pricing, /v1/docs/search?q=, /v1/docs/{id}
//   GET  /favicon.ico, /favicon.png
// La porta autenticata /mcp (dati dell'utente) non passa di qui e non cambia.
import http from "node:http";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { publicTools, handlePublicTool, productList, pricing } from "./tools.js";
import { DOCS } from "./corpus.js";
import { getDoc, getProduct, limiteRicerca, searchDocs } from "./search.js";
import { ICON_PNG } from "./icon.js";

const RATE_PER_MIN = parseInt(process.env.MCP_PUBLIC_RATE_PER_MIN || "60", 10);
const finestre = new Map<string, { inizio: number; n: number }>();
function entro(ip: string): boolean {
  const ora = Date.now();
  const f = finestre.get(ip);
  if (!f || ora - f.inizio > 60_000) {
    if (finestre.size > 5000) finestre.clear();
    finestre.set(ip, { inizio: ora, n: 1 });
    return true;
  }
  f.n += 1;
  return f.n <= RATE_PER_MIN;
}

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Protocol-Version" };

function send(res: http.ServerResponse, status: number, body: string | Buffer, type: string, extra: Record<string, string> = {}) {
  res.writeHead(status, { "Content-Type": type, "Content-Length": Buffer.byteLength(body), ...CORS, ...extra });
  res.end(body);
}
const sendJson = (res: http.ServerResponse, status: number, body: unknown, extra: Record<string, string> = {}) =>
  send(res, status, JSON.stringify(body), "application/json; charset=utf-8", { "Cache-Control": "public, max-age=300", ...extra });

export function llmsTxt(publicUrl: string): string {
  return [
    "# S.C.A.L.A. gateway (mcp.get-scala.com)",
    "",
    "> One gateway for the S.C.A.L.A. ecosystem (OKTAVUS, S.C.A.L.A. AI OS, Score, Academy). Public, read-only documentation and product information with no login; your own account data behind OAuth. The MCP server code is open source (MIT).",
    "",
    "## Connect",
    `- Public MCP (no login, read-only): ${publicUrl}/public/mcp (Streamable HTTP)`,
    `- Account MCP (OAuth 2.1, read-only, your own S.C.A.L.A. data): ${publicUrl}/mcp`,
    `- OpenAPI for the public REST routes: ${publicUrl}/openapi.json`,
    "",
    "## Public tools",
    "- list_products, get_product, get_pricing, search_docs, read_doc",
    "",
    "## Facts you can cite (source: pages on get-scala.com and oktavus.app, read 2026-12-21)",
    "- OKTAVUS: EUR 29/month, up to 300 conversations a month, 5-day free trial with no card, WhatsApp only, VAT number required.",
    "- Growth EUR 97/month; Scale EUR 197/month; Enterprise custom. Prices exclude applicable taxes.",
    "- S.C.A.L.A. is not the Scala programming language and not Scala digital signage.",
    "",
    "## Docs",
    ...DOCS.map((d) => `- ${publicUrl}/v1/docs/${d.id}: ${d.title}`),
    "",
    "## Links",
    "- Website: https://get-scala.com",
    "- Source code: https://github.com/Alessandro114/scala-mcp-server",
    "- Privacy: https://get-scala.com/en/privacy",
    "",
  ].join("\n");
}

export function openapi(publicUrl: string) {
  const idParam = (d: string) => [{ name: "id", in: "path", required: true, description: d, schema: { type: "string" } }];
  const ok = (d: string) => ({ "200": { description: d, content: { "application/json": { schema: { type: "object" } } } } });
  return {
    openapi: "3.1.0",
    info: {
      title: "S.C.A.L.A. gateway public API",
      version: "1.0.0",
      description: "Public, read-only, no login. Product information, public list prices and documentation of the S.C.A.L.A. ecosystem. Rate limited per IP. Account data is served only by the OAuth-protected MCP endpoint, not by this API.",
      license: { name: "MIT", url: "https://github.com/Alessandro114/scala-mcp-server/blob/main/LICENSE" },
    },
    servers: [{ url: publicUrl }],
    paths: {
      "/v1/products": { get: { operationId: "listProducts", summary: "List products", responses: ok("Products") } },
      "/v1/products/{id}": { get: { operationId: "getProduct", summary: "One product", parameters: idParam("Product id"), responses: { ...ok("Product"), "404": { description: "Unknown product" } } } },
      "/v1/pricing": { get: { operationId: "getPricing", summary: "Public list prices", responses: ok("Prices and source") } },
      "/v1/docs/search": { get: { operationId: "searchDocs", summary: "Search documentation", parameters: [
        { name: "q", in: "query", required: true, schema: { type: "string", maxLength: 300 } },
        { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 10, default: 5 } },
      ], responses: { ...ok("Hits"), "400": { description: "Missing q" } } } },
      "/v1/docs/{id}": { get: { operationId: "readDoc", summary: "One documentation page", parameters: idParam("Page id"), responses: { ...ok("Page"), "404": { description: "Unknown page" } } } },
    },
  };
}

/** Gestisce le rotte pubbliche; ritorna true se ha risposto. */
export async function handlePublic(
  req: http.IncomingMessage, res: http.ServerResponse, url: URL, ip: string, publicUrl: string,
  leggiCorpo: (r: http.IncomingMessage) => Promise<unknown>,
): Promise<boolean> {
  const p = url.pathname;
  const pubblica = p === "/llms.txt" || p === "/openapi.json" || p === "/favicon.ico" || p === "/favicon.png" || p.startsWith("/v1/") || p === "/public/mcp";
  if (!pubblica) return false;

  if (req.method === "OPTIONS") { res.writeHead(204, { ...CORS, "Access-Control-Max-Age": "600" }); res.end(); return true; }
  if (!entro(ip)) { sendJson(res, 429, { error: "rate_limited" }, { "Retry-After": "60", "Cache-Control": "no-store" }); return true; }

  if (p === "/public/mcp") {
    if (req.method !== "POST") { sendJson(res, 405, { error: "method_not_allowed" }, { Allow: "POST, OPTIONS", "Cache-Control": "no-store" }); return true; }
    const body = await leggiCorpo(req);
    const server = new Server({ name: "scala-gateway-public", version: "1.0.0" }, { capabilities: { tools: {} } });
    server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: publicTools }));
    server.setRequestHandler(CallToolRequestSchema, async (r) => {
      const known = publicTools.some((t) => t.name === r.params.name);
      if (!known) return { content: [{ type: "text" as const, text: `Unknown tool: ${r.params.name}` }], isError: true as const };
      try { return await handlePublicTool(r.params.name, (r.params.arguments ?? {}) as Record<string, unknown>); }
      catch (e) { return { content: [{ type: "text" as const, text: `Error: ${e instanceof Error ? e.message : String(e)}` }], isError: true as const }; }
    });
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on("close", () => { void transport.close(); void server.close(); });
    await server.connect(transport);
    await transport.handleRequest(req, res, body);
    return true;
  }

  if (req.method !== "GET" && req.method !== "HEAD") { sendJson(res, 405, { error: "method_not_allowed" }, { Allow: "GET, HEAD, OPTIONS", "Cache-Control": "no-store" }); return true; }

  if (p === "/favicon.ico" || p === "/favicon.png") { send(res, 200, ICON_PNG, "image/png", { "Cache-Control": "public, max-age=86400" }); return true; }
  if (p === "/llms.txt") { send(res, 200, llmsTxt(publicUrl), "text/plain; charset=utf-8", { "Cache-Control": "public, max-age=300" }); return true; }
  if (p === "/openapi.json") { sendJson(res, 200, openapi(publicUrl)); return true; }

  if (p === "/v1/products") { sendJson(res, 200, { products: productList() }); return true; }
  if (p === "/v1/pricing") { sendJson(res, 200, pricing()); return true; }
  if (p === "/v1/docs/search") {
    const q = (url.searchParams.get("q") || "").trim().slice(0, 300);
    if (!q) { sendJson(res, 400, { error: "missing_q" }, { "Cache-Control": "no-store" }); return true; }
    sendJson(res, 200, { query: q, hits: searchDocs(q, limiteRicerca(url.searchParams.get("limit"))) });
    return true;
  }
  let m = /^\/v1\/products\/([a-z0-9-]{1,40})$/.exec(p);
  if (m) { const x = getProduct(m[1]); if (x) sendJson(res, 200, x); else sendJson(res, 404, { error: "not_found" }, { "Cache-Control": "no-store" }); return true; }
  m = /^\/v1\/docs\/([a-z0-9-]{1,40})$/.exec(p);
  if (m) { const d = getDoc(m[1]); if (d) sendJson(res, 200, { id: d.id, title: d.title, source: d.source, retrieved: d.retrieved, text: d.body }); else sendJson(res, 404, { error: "not_found" }, { "Cache-Control": "no-store" }); return true; }
  sendJson(res, 404, { error: "not_found" }, { "Cache-Control": "no-store" });
  return true;
}
