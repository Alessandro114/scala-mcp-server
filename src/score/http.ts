// MCP remoto di S.C.A.L.A. Score: POST /score/mcp (Streamable HTTP, stateless, sola lettura).
// Senza chiave: solo ricerca (identita' dell'impresa, senza cifre), con limiti per indirizzo e totali.
// Con chiave Score (X-API-Key o Authorization: Bearer): API v1, crediti e licenze restano quelli di Score.
// Dati personali: escono solo campi in elenco chiuso e solo schede riconoscibili come persone giuridiche
// (le ditte individuali e i nomi di persona restano fuori). Nessuna chiave viene letta dall'ambiente.
import http from "node:http";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

const base = () => (process.env.SCORE_URL || "https://score.get-scala.com").replace(/\/$/, "");
const num = (name: string, def: number) => parseInt(process.env[name] || String(def), 10);

const FIELDS = ["id", "name", "country", "city", "province", "legal_form", "sector", "sector_desc", "founded", "employees",
  "revenue", "revenue_type", "revenue_confidence", "revenue_min", "revenue_max", "net_income", "total_assets", "equity",
  "financial_year", "score", "grade", "lei", "source", "attribution", "financials_withheld"] as const;
const IDENTITY = ["id", "name", "country", "city", "sector_desc", "score", "grade", "attribution"] as const;

// Forme societarie. Le sigle corte (SA, AG, AB, AS, SE, KG, NV, BV) valgono solo in fondo al nome: "- SA" e' una provincia.
const ENTITY_END = /(?<![-(]\s?)(?<=[\s,.])(s\.?p\.?a|s\.?r\.?l\.?s?|s\.?a\.?s|s\.?a|s\.?l\.?u?|sarl|eurl|sasu|gmbh|ag|kg|se|b\.?v|n\.?v|a\/s|aps|ab|oy|oyj|asa|sp\.? ?z ?o\.? ?o|s\.?r\.?o|d\.?o\.?o|kft|zrt|ood|eood|kk|ltda)\.?$/i;
const ENTITY_ANY = /(^|[\s,.\-(])(s\.?p\.?a|s\.?r\.?l|gmbh|ltd|limited|llc|llp|plc|inc|incorporated|corporation|corp|aktiengesellschaft|societa'? per azioni|società per azioni|responsabilita'? limitata|responsabilità limitata)(?=$|[\s,.)\-'])/i;
const SOLE_TRADER = /individual|sole (trader|propriet)|proprietorship|einzel|autonom|autónom|persona (natural|f[ií]sica)|personne physique|eenmanszaak|enkeltmand|fyzick|jednoosobow|индивидуал|фоп|(^|\s)e\.? ?(k|kfm|kfr|u)\.?$/i;
const IT_PARTNERSHIP = /(^|[\s,.\-])(s\.?n\.?c|s\.?a\.?s)\.?(?=$|[\s,.)\-])/i;

// legal_form che e' solo la sigla
const FORM_ONLY = /^\s*(s\.?a\.?|s\.?a\.?s\.?|ag|kg|ab|as|a\/s|n\.?v\.?|b\.?v\.?|s\.?e\.?)\s*$/i;

type Row = Record<string, unknown>;

export function isLegalEntity(r: Row): boolean {
  const name = String(r.name ?? "").trim();
  const form = String(r.legal_form ?? "");
  if (!name || SOLE_TRADER.test(form) || SOLE_TRADER.test(name)) return false;
  if (String(r.country ?? "").toUpperCase() === "IT" && IT_PARTNERSHIP.test(name)) return false;
  // in Italia "Rossi Mario SA" e "Rossi Mario, SA" possono essere la provincia di Salerno
  if (String(r.country ?? "").toUpperCase() === "IT" && /[\s,]SA$/.test(name) && !ENTITY_ANY.test(name)) return false;
  return ENTITY_END.test(name) || ENTITY_ANY.test(name) || ENTITY_ANY.test(form) || FORM_ONLY.test(form);
}

function pick(r: Row, fields: readonly string[]): Row {
  const o: Row = {};
  for (const f of fields) if (r[f] !== null && r[f] !== undefined && r[f] !== "") o[f] = r[f];
  if (r.id) o.url = `${base()}/company/${encodeURIComponent(String(r.id))}`;
  return o;
}

const windows = new Map<string, { start: number; n: number }>();
function within(bucket: string, max: number, ms: number): boolean {
  const now = Date.now();
  const w = windows.get(bucket);
  if (!w || now - w.start > ms) {
    if (windows.size > 20000) for (const [k, v] of windows) if (now - v.start > 86_400_000) windows.delete(k);
    windows.set(bucket, { start: now, n: 1 });
    return true;
  }
  return ++w.n <= max;
}

// Un client IPv6 ha di norma un intero /64: si conta il prefisso, non il singolo indirizzo.
export function bucketOf(ip: string): string {
  if (!ip.includes(":") || ip.startsWith("::ffff:")) return ip;
  const [head, tail] = ip.split("::");
  const h = head ? head.split(":") : [];
  const t = tail ? tail.split(":") : [];
  const full = tail === undefined ? h : [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill("0"), ...t];
  return full.slice(0, 4).map((x) => parseInt(x || "0", 16).toString(16)).join(":") + "::/64";
}

// Un codice fiscale o una partita IVA: senza chiave non si cerca (a monte diventerebbe una ricerca per codice).
export function looksLikeTaxId(q: string): boolean {
  const c = q.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return /^[A-Z]{0,3}\d{5,}[A-Z0-9]{0,4}$/.test(c) || /^[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]$/.test(c);
}

// Tutte le richieste verso Score escono da un solo indirizzo, condiviso con altri servizi e limitato a monte:
// tetto complessivo al secondo e in parallelo, anche per chi ha la chiave.
let running = 0;
async function outbound<T>(fn: () => Promise<T>): Promise<T | null> {
  if (running >= num("SCORE_OUT_PARALLEL", 4) || !within("out", num("SCORE_OUT_PER_SEC", 3), 1000)) return null;
  running++;
  try { return await fn(); } finally { running--; }
}

const FREE_KEY = "Get a free key (50 calls a month) at https://score.get-scala.com/api/free-key and send it as the X-API-Key header.";

export const scoreTools = [
  {
    name: "search_companies",
    description: "Search companies in S.C.A.L.A. Score by name (prefix match), by web domain (matched on the name taken from the domain, not a verified domain link) or, with an API key, by tax/VAT id. Without a key: name, country, city, sector, score and page URL. With a key: also figures, where the source licence allows. revenue_type 'estimated' is a model estimate, not a filing.",
    inputSchema: { type: "object", properties: {
      query: { type: "string", minLength: 2, maxLength: 120, description: "Company name, for example 'Ferrero'" },
      domain: { type: "string", maxLength: 120, description: "Web domain, for example 'ferrero.com'" },
      tax_id: { type: "string", maxLength: 40, description: "Tax or VAT id (API key required)" },
      country: { type: "string", minLength: 2, maxLength: 2, description: "ISO 3166-1 alpha-2, for example 'IT'" },
      limit: { type: "integer", minimum: 1, maximum: 10, default: 5 },
    }, additionalProperties: false },
    annotations: { title: "Search companies", readOnlyHint: true, openWorldHint: true },
  },
  {
    name: "get_company",
    description: "Company profile by the id returned by search_companies: sector, employees, revenue with its type and source, score. API key required, 1 credit. No contact persons or other data on individuals.",
    inputSchema: { type: "object", properties: { id: { type: "string", maxLength: 64 } }, required: ["id"], additionalProperties: false },
    annotations: { title: "Get company", readOnlyHint: true, openWorldHint: true },
  },
  {
    name: "get_usage",
    description: "Plan and remaining credits of the API key in use. Free of charge.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { title: "API usage", readOnlyHint: true, openWorldHint: false },
  },
];

const ok = (v: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(v) }] });
const fail = (text: string) => ({ content: [{ type: "text" as const, text }], isError: true as const });

async function upstream(path: string, params: Record<string, string>, key?: string): Promise<{ status: number; body: Row }> {
  const u = new URL(base() + path);
  for (const [k, v] of Object.entries(params)) if (v) u.searchParams.set(k, v);
  const out = await outbound(async () => {
    const r = await fetch(u, { headers: { "User-Agent": "scala-score-mcp/1.0", ...(key ? { "X-API-Key": key } : {}) }, signal: AbortSignal.timeout(20_000), redirect: "error" });
    return { status: r.status, body: (await r.json().catch(() => ({}))) as Row };
  });
  return out ?? { status: 429, body: { error: "The server is busy, retry in a few seconds." } };
}
const upstreamError = (s: number, b: Row) =>
  fail(s === 401 ? `Invalid API key. ${FREE_KEY}` : s === 429 ? String(b.error || "Rate limit reached, retry later.") : s === 404 ? "Company not found." : s === 403 ? "Not available on this plan." : `Score is not answering (HTTP ${s}). Retry later.`);

export function fromDomain(domain: string): string {
  const host = domain.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").split(/[/?#]/)[0].replace(/^www\./, "");
  const parts = host.split(".");
  if (parts.length < 2) return "";
  const i = parts.length > 2 && /^(co|com|org|net|ac)$/.test(parts[parts.length - 2]) ? parts.length - 3 : parts.length - 2;
  return parts[i] ?? "";
}

export async function callScoreTool(name: string, a: Row, key: string | undefined, ip: string) {
  // chiavi inventate: dopo 10 rifiuti in un minuto l'indirizzo non arriva piu' a monte
  if (key && (windows.get(`bad:${ip}`)?.n ?? 0) >= 10 && Date.now() - windows.get(`bad:${ip}`)!.start < 60_000) return fail("Too many invalid keys. Retry in a minute.");
  // con la chiave (vera o inventata) un solo indirizzo non deve occupare il tetto comune verso Score
  if (key && !within(`keyed:${ip}`, num("SCORE_KEYED_PER_MIN", 30), 60_000)) return fail("Too many calls. Retry in a minute.");
  const str = (k: string, max: number) => (typeof a[k] === "string" ? (a[k] as string).trim().slice(0, max) : "");
  if (name === "search_companies") {
    const taxId = str("tax_id", 40);
    const fromDom = str("query", 120) ? "" : fromDomain(str("domain", 120));
    const q = str("query", 120) || fromDom;
    const country = str("country", 2).toUpperCase();
    const limit = Math.max(1, Math.min(Math.trunc(Number(a.limit)) || 5, 10));
    if (taxId && !key) return fail(`Search by tax id needs an API key. ${FREE_KEY}`);
    if (!taxId && q.length < 2) return fail("Give 'query' (at least 2 characters) or a 'domain' such as example.com.");
    if (!key) {
      if (looksLikeTaxId(q) || looksLikeTaxId(str("domain", 120))) return fail(`Search by tax id needs an API key. ${FREE_KEY}`);
      if (!within(`anon-m:${ip}`, num("SCORE_ANON_PER_MIN", 5), 60_000) || !within(`anon-d:${ip}`, num("SCORE_ANON_PER_DAY", 25), 86_400_000) || !within("anon-all", num("SCORE_ANON_TOTAL_PER_DAY", 1000), 86_400_000))
        return fail(`Free anonymous limit reached. ${FREE_KEY}`);
    }
    // si chiedono piu' righe di quelle restituite perche' il filtro sulle persone ne toglie
    const params = { q: taxId ? "" : q, tax_id: taxId, country, limit: String(limit * 4) };
    const r = await upstream(key ? "/api/v1/search" : "/api/search", params, key);
    if (r.status === 401) within(`bad:${ip}`, 10, 60_000);
    if (r.status !== 200) return upstreamError(r.status, r.body);
    const rows = (Array.isArray(r.body.results) ? (r.body.results as Row[]) : []).filter(isLegalEntity).slice(0, limit);
    return ok({
      // senza chiave il punteggio esce solo dove il sito stesso lo mostra (show)
      results: rows.map((x) => pick(key || x.show === true ? x : { ...x, score: null, grade: null }, key ? FIELDS : IDENTITY)),
      ...(fromDom ? { matched_by: `name '${fromDom}' derived from the domain; check that it is the right company` } : {}),
      ...(key ? { credits_remaining: r.body.credits_remaining, data_licences: r.body.data_licences, attribution: r.body.attribution } : { note: `Identity only. For figures: ${FREE_KEY}` }),
      source: `${base()}/sources`,
    });
  }
  if (name === "get_company") {
    if (!key) return fail(`get_company needs an API key. ${FREE_KEY}`);
    const id = str("id", 64);
    if (!/^[0-9a-f-]{36}$/i.test(id)) return fail("Use the id returned by search_companies.");
    const r = await upstream(`/api/v1/company/${id}`, {}, key);
    if (r.status === 401) within(`bad:${ip}`, 10, 60_000);
    if (r.status !== 200) return upstreamError(r.status, r.body);
    const c = (r.body.company ?? {}) as Row;
    if (!isLegalEntity(c)) return fail("This record is not available here: only legal entities are served, not records that may identify a person.");
    return ok({ company: pick(c, FIELDS), credits_remaining: r.body.credits_remaining, data_licences: r.body.data_licences });
  }
  if (name === "get_usage") {
    if (!key) return ok({ plan: "anonymous", search_per_minute: num("SCORE_ANON_PER_MIN", 5), search_per_day: num("SCORE_ANON_PER_DAY", 25), note: FREE_KEY });
    const r = await upstream("/api/v1/usage", {}, key);
    if (r.status === 401) within(`bad:${ip}`, 10, 60_000);
    if (r.status !== 200) return upstreamError(r.status, r.body);
    return ok(pick(r.body, ["plan", "credits_total", "credits_used", "credits_remaining", "resets_at"]));
  }
  return fail(`Unknown tool: ${name}`);
}

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, X-API-Key, Mcp-Protocol-Version" };

function reply(res: http.ServerResponse, status: number, body: unknown, extra: Record<string, string> = {}) {
  const s = JSON.stringify(body);
  res.writeHead(status, { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(s), "Cache-Control": "no-store", ...CORS, ...extra });
  res.end(s);
}

// L'indirizzo per i limiti: X-Real-IP lo sovrascrive nginx; X-Forwarded-For e cf-connecting-ip li puo' scrivere il client.
function clientIp(req: http.IncomingMessage): string {
  const s = req.socket.remoteAddress || "?";
  const x = req.headers["x-real-ip"];
  return /^(::1|(::ffff:)?127\.0\.0\.1)$/.test(s) && typeof x === "string" && x ? x.slice(0, 64) : s;
}

/** Gestisce /score/mcp; ritorna true se ha risposto. */
export async function handleScore(req: http.IncomingMessage, res: http.ServerResponse, url: URL, leggiCorpo: (r: http.IncomingMessage) => Promise<unknown>): Promise<boolean> {
  if (url.pathname !== "/score/mcp") return false;
  if (req.method === "OPTIONS") { res.writeHead(204, { ...CORS, "Access-Control-Max-Age": "600" }); res.end(); return true; }
  const ip = bucketOf(clientIp(req));
  if (!within(`http:${ip}`, num("SCORE_MCP_PER_MIN", 60), 60_000)) { reply(res, 429, { error: "rate_limited" }, { "Retry-After": "60" }); return true; }
  if (req.method !== "POST") { reply(res, 405, { error: "method_not_allowed" }, { Allow: "POST, OPTIONS" }); return true; }
  const bearer = /^Bearer\s+(\S{8,200})$/i.exec(req.headers.authorization || "")?.[1];
  const header = req.headers["x-api-key"];
  const key = (typeof header === "string" && /^[\x21-\x7e]{8,200}$/.test(header) ? header : undefined) || bearer;
  const body = await leggiCorpo(req);
  // un lotto JSON-RPC moltiplicherebbe le chiamate per richiesta: non serve a nessun client
  if (Array.isArray(body)) { reply(res, 400, { error: "batch_not_supported" }); return true; }
  const server = new Server({ name: "scala-score", version: "1.0.0" }, { capabilities: { tools: {} } });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: scoreTools }));
  server.setRequestHandler(CallToolRequestSchema, async (r) => {
    try { return await callScoreTool(r.params.name, (r.params.arguments ?? {}) as Row, key, ip); }
    catch { return fail("Score is not answering. Retry later."); }
  });
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  res.on("close", () => { void transport.close(); void server.close(); });
  for (const [k, v] of Object.entries(CORS)) res.setHeader(k, v);
  await server.connect(transport);
  await transport.handleRequest(req, res, body);
  return true;
}
