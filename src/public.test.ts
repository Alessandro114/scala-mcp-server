// Test della porta pubblica (gateway senza login) e delle annotazioni delle scritture.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type http from "node:http";
import type { AddressInfo } from "node:net";

let remote: http.Server;
let base = "";

before(async () => {
  process.env.MCP_REMOTE = "1";
  process.env.MCP_NO_LISTEN = "1";
  process.env.SCALA_API_URL = "http://127.0.0.1:9"; // nessun backend: la porta pubblica non deve chiamarlo
  process.env.MCP_PUBLIC_URL = "https://mcp.test.example";
  process.env.MCP_PUBLIC_RATE_PER_MIN = "40";
  const m = await import("./remote.js");
  remote = m.httpServer;
  await new Promise<void>((r) => remote.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(remote.address() as AddressInfo).port}`;
});
after(() => { remote.close(); });

const H = { "Content-Type": "application/json", Accept: "application/json, text/event-stream" };
const rpc = (method: string, params: unknown = {}, id = 1) =>
  fetch(`${base}/public/mcp`, { method: "POST", headers: H, body: JSON.stringify({ jsonrpc: "2.0", id, method, params }) });
const call = async (name: string, args: unknown = {}) =>
  ((await (await rpc("tools/call", { name, arguments: args })).json()) as { result: { isError?: boolean; content: { text: string }[] } }).result;

test("/public/mcp: nessun login, elenco strumenti tutti di sola lettura con i quattro hint", async () => {
  const r = await rpc("tools/list");
  assert.equal(r.status, 200);
  const tools = ((await r.json()) as { result: { tools: { name: string; title: string; annotations: Record<string, unknown> }[] } }).result.tools;
  assert.deepEqual(tools.map((t) => t.name).sort(), ["get_pricing", "get_product", "list_products", "read_doc", "search_docs"]);
  for (const t of tools) {
    assert.ok(t.title, t.name);
    assert.ok(t.name.length <= 63);
    assert.deepEqual(t.annotations, { title: t.title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }, t.name);
  }
});

test("/public/mcp: prezzi veri e fonte; strumento sconosciuto e id sconosciuto sono errori puliti", async () => {
  const p = await call("get_pricing");
  assert.match(p.content[0].text, /EUR 29\/month/);
  assert.match(p.content[0].text, /300 conversations/);
  assert.doesNotMatch(p.content[0].text, /SOLO SARA/i);
  assert.equal((await call("get_product", { id: "nope" })).isError, true);
  assert.equal((await call("read_doc", { id: "../etc/passwd" })).isError, true);
  assert.equal((await call("delete_everything")).isError, true);
  assert.equal((await call("search_docs", { query: "   " })).isError, true);
});

test("search_docs: limit rispettato (1..10) e trova OKTAVUS", async () => {
  const r = await call("search_docs", { query: "oktavus whatsapp price", limit: 1 });
  const j = JSON.parse(r.content[0].text) as { hits: { id: string; source: string }[] };
  assert.equal(j.hits.length, 1);
  assert.ok(j.hits[0].source);
  const many = JSON.parse((await call("search_docs", { query: "S.C.A.L.A. gateway pricing oktavus score", limit: 999 })).content[0].text) as { hits: unknown[] };
  assert.ok(many.hits.length <= 10);
});

test("GET /public/mcp: 405; browser CORS ok sul pubblico", async () => {
  const r = await fetch(`${base}/public/mcp`);
  assert.equal(r.status, 405);
  const o = await fetch(`${base}/v1/products`, { method: "OPTIONS" });
  assert.equal(o.status, 204);
  assert.equal(o.headers.get("access-control-allow-origin"), "*");
});

test("/llms.txt, /openapi.json, /v1/*, favicon", async () => {
  const l = await fetch(`${base}/llms.txt`);
  assert.equal(l.status, 200);
  const t = await l.text();
  assert.match(t, /https:\/\/mcp\.test\.example\/public\/mcp/);
  assert.doesNotMatch(t, /SOLO SARA/i);
  const o = (await (await fetch(`${base}/openapi.json`)).json()) as { openapi: string; paths: Record<string, unknown> };
  assert.equal(o.openapi, "3.1.0");
  assert.ok("/v1/docs/search" in o.paths);
  assert.equal((await fetch(`${base}/v1/docs/search`)).status, 400);
  const s = (await (await fetch(`${base}/v1/docs/search?q=pricing&limit=2`)).json()) as { hits: { id: string }[] };
  assert.ok(s.hits.length >= 1 && s.hits.length <= 2);
  assert.equal((await fetch(`${base}/v1/products/oktavus`)).status, 200);
  assert.equal((await fetch(`${base}/v1/products/zzz`)).status, 404);
  assert.equal((await fetch(`${base}/v1/docs/..%2Fx`)).status, 404);
  for (const f of ["/favicon.ico", "/favicon.png"]) {
    const r = await fetch(`${base}${f}`);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("content-type"), "image/png");
    assert.equal(Buffer.from(await r.arrayBuffer()).subarray(1, 4).toString(), "PNG");
  }
});

test("la porta /mcp autenticata non cambia: senza token resta 401 con resource_metadata", async () => {
  const r = await fetch(`${base}/mcp`, { method: "POST", headers: H, body: "{}" });
  assert.equal(r.status, 401);
  assert.match(r.headers.get("www-authenticate") || "", /resource_metadata=/);
});

test("knowledge: nessuna voce 'staged' viene mai servita; senza voci pubblicate ask_method non esiste", async () => {
  const k = await import("./public/knowledge.js");
  const staged = [{ id: "x", title: "T", product: "academy", source: "s", retrieved: "2026-12-21", body: "secret fragmentation", status: "staged" as const, tier: "free" as const, origin: "book" as const }];
  assert.equal(k.publishedKnowledge(staged).length, 0);
  const r = await k.handleKnowledgeTool("ask_method", { query: "fragmentation" }, staged);
  assert.equal(r?.isError, true);
  assert.equal(k.knowledgeTools.length, 0);
  const pub = [{ ...staged[0], status: "published" as const }];
  const ok = await k.handleKnowledgeTool("ask_method", { query: "fragmentation" }, pub);
  assert.match(ok!.content[0].text, /"from": "book"/);
});

test("annotazioni oneste: le scritture non sono mai readOnly; update/cancel/send/run sono destructive; create no", async () => {
  const { withAnnotations } = await import("./annotations.js");
  const a = Object.fromEntries(withAnnotations([
    { name: "crm_create_contact" }, { name: "crm_update_contact" }, { name: "booking_cancel" }, { name: "invoice_send" },
    { name: "workflow_run" }, { name: "crm_pipeline" },
  ]).map((t) => [t.name, t.annotations]));
  for (const n of ["crm_create_contact", "crm_update_contact", "booking_cancel", "invoice_send", "workflow_run"]) assert.equal(a[n].readOnlyHint, false, n);
  assert.equal(a.crm_create_contact.destructiveHint, false);
  for (const n of ["crm_update_contact", "booking_cancel", "invoice_send", "workflow_run"]) assert.equal(a[n].destructiveHint, true, n);
  assert.equal(a.invoice_send.openWorldHint, true);
  assert.equal(a.crm_pipeline.readOnlyHint, true);
});

test("limite per IP sulla porta pubblica: oltre il tetto 429 con Retry-After", async () => {
  let last = 0;
  for (let i = 0; i < 60; i++) { const r = await fetch(`${base}/v1/products`); last = r.status; if (last === 429) { assert.equal(r.headers.get("retry-after"), "60"); break; } }
  assert.equal(last, 429);
});
