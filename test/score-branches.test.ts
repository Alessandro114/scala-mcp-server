// Rami del server MCP di Score: le funzioni chiamate direttamente, con fetch finto.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import http from "node:http";
import { callScoreTool, handleScore, isLegalEntity, fromDomain, bucketOf, looksLikeTaxId } from "../src/score/http.js";

const ID = "11111111-1111-1111-1111-111111111111";
const acme = { id: ID, name: "Acme GmbH", country: "DE", show: true, score: 50, city: "" };
const answer = (status: number, body: unknown) => vi.fn(async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status }));
let clock = Date.parse("2027-02-01T00:00:00Z");
let n = 0;
const ip = () => `ip${++n}`;
const text = (r: { content: { text: string }[] }) => r.content[0].text;

beforeEach(() => {
  delete process.env.SCORE_URL;
  delete process.env.SCORE_OUT_PER_SEC;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime((clock += 2 * 86_400_000));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("helpers", () => {
  it("handles empty and short inputs", () => {
    expect(isLegalEntity({})).toBe(false);
    expect(isLegalEntity({ name: "Acme", legal_form: "individual" })).toBe(false);
    expect(fromDomain("localhost")).toBe("");
    expect(fromDomain("shop.acme.com")).toBe("acme");
    expect(fromDomain("a.b")).toBe("a");
    expect(bucketOf("10.0.0.1")).toBe("10.0.0.1");
    expect(bucketOf("::ffff:10.0.0.1")).toBe("::ffff:10.0.0.1");
    expect(bucketOf("::1")).toBe("0:0:0:0::/64");
    expect(bucketOf("fe80::")).toBe("fe80:0:0:0::/64");
    expect(bucketOf("1:2:3:4:5:6:7:8")).toBe("1:2:3:4::/64");
    expect(looksLikeTaxId("Acme")).toBe(false);
  });
});

describe("search_companies", () => {
  it("rejects bad input before going upstream", async () => {
    const f = answer(200, {});
    vi.stubGlobal("fetch", f);
    for (const a of [{}, { query: 5 }, { domain: "x" }, { tax_id: "IT123" }]) expect((await callScoreTool("search_companies", a, undefined, ip())).content).toHaveLength(1);
    expect(f).not.toHaveBeenCalled();
  });
  it("passes tax id and country with a key, tolerates odd answers", async () => {
    const f = answer(200, { results: [acme], credits_remaining: 3 });
    vi.stubGlobal("fetch", f);
    expect(text(await callScoreTool("search_companies", { tax_id: "DE123456789", country: "de", limit: 99 }, "sk_12345678", ip()))).toContain("Acme GmbH");
    expect(String((f.mock.calls[0] as unknown[])[0])).toContain("tax_id=DE123456789");
    vi.stubGlobal("fetch", answer(200, "not json"));
    expect(text(await callScoreTool("search_companies", { query: "acme" }, undefined, ip()))).toContain('"results":[]');
  });
  it("keeps the score only where the site shows it", async () => {
    vi.stubGlobal("fetch", answer(200, { results: [acme] }));
    expect(text(await callScoreTool("search_companies", { domain: "acme.de" }, undefined, ip()))).toContain('"score":50');
  });
  it("stops the anonymous caller at the daily limit", async () => {
    vi.stubGlobal("fetch", answer(200, { results: [] }));
    process.env.SCORE_ANON_PER_DAY = "1";
    const a = ip();
    await callScoreTool("search_companies", { query: "acme" }, undefined, a);
    expect(text(await callScoreTool("search_companies", { query: "acme" }, undefined, a))).toContain("limit reached");
    delete process.env.SCORE_ANON_PER_DAY;
  });
  it("explains upstream errors", async () => {
    for (const [status, body, word] of [[401, {}, "Invalid API key"], [429, { error: "slow down" }, "slow down"], [429, {}, "Rate limit"], [404, {}, "not found"], [403, {}, "plan"], [500, {}, "HTTP 500"]] as const) {
      vi.stubGlobal("fetch", answer(status, body));
      vi.setSystemTime((clock += 2000));
      expect(text(await callScoreTool("search_companies", { query: "acme" }, "sk_12345678", ip()))).toContain(word);
    }
  });
  it("refuses when too many calls are already going out", async () => {
    process.env.SCORE_OUT_PER_SEC = "100";
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    vi.stubGlobal("fetch", vi.fn(async () => { await gate; return new Response("{}", { status: 200 }); }));
    const pending = [1, 2, 3, 4].map(() => callScoreTool("search_companies", { query: "acme" }, "sk_12345678", ip()));
    expect(text(await callScoreTool("search_companies", { query: "acme" }, "sk_12345678", ip()))).toContain("busy");
    release();
    await Promise.all(pending);
  });
  it("blocks an address after ten rejected keys", async () => {
    vi.stubGlobal("fetch", answer(401, {}));
    const a = ip();
    for (let i = 0; i < 10; i++) { vi.setSystemTime((clock += 1500)); await callScoreTool("get_usage", {}, "sk_invented_1", a); }
    expect(text(await callScoreTool("get_usage", {}, "sk_invented_1", a))).toContain("invalid keys");
    vi.setSystemTime((clock += 120_000));
    expect(text(await callScoreTool("get_usage", {}, "sk_invented_1", a))).toContain("Invalid API key");
  });
});

describe("get_company, get_usage, unknown tool", () => {
  it("covers every outcome", async () => {
    expect(text(await callScoreTool("get_company", { id: ID }, undefined, ip()))).toContain("needs an API key");
    expect(text(await callScoreTool("get_company", { id: "1" }, "sk_12345678", ip()))).toContain("search_companies");
    vi.stubGlobal("fetch", answer(200, { company: acme }));
    expect(text(await callScoreTool("get_company", { id: ID }, "sk_12345678", ip()))).toContain("Acme GmbH");
    vi.setSystemTime((clock += 2000));
    vi.stubGlobal("fetch", answer(200, {}));
    expect(text(await callScoreTool("get_company", { id: ID }, "sk_12345678", ip()))).toContain("not available");
    vi.stubGlobal("fetch", answer(401, {}));
    expect(text(await callScoreTool("get_company", { id: ID }, "sk_12345678", ip()))).toContain("Invalid API key");
    vi.setSystemTime((clock += 2000));
    expect(text(await callScoreTool("get_usage", {}, undefined, ip()))).toContain("anonymous");
    vi.stubGlobal("fetch", answer(200, { plan: "free" }));
    expect(text(await callScoreTool("get_usage", {}, "sk_12345678", ip()))).toContain("free");
    vi.stubGlobal("fetch", answer(500, {}));
    expect(text(await callScoreTool("get_usage", {}, "sk_12345678", ip()))).toContain("HTTP 500");
    expect(text(await callScoreTool("nope", {}, undefined, ip()))).toContain("Unknown tool");
  });
  it("forgets old windows when the table grows", async () => {
    for (let i = 0; i < 10_001; i++) await callScoreTool("search_companies", { query: "acme" }, undefined, `old${i}`).catch(() => {});
    vi.setSystemTime((clock += 2 * 86_400_000));
    await callScoreTool("search_companies", { query: "acme" }, undefined, ip());
  }, 30_000);
});

describe("http", () => {
  it("answers preflight, wrong method, batch, flood and upstream failure", async () => {
    vi.useRealTimers();
    const real = globalThis.fetch;
    const server = http.createServer(async (req, res) => {
      await handleScore(req, res, new URL(req.url!, "http://x"), async (r) => {
        let s = "";
        for await (const c of r) s += c;
        return JSON.parse(s);
      });
    });
    const other = { url: "/other" } as unknown as http.IncomingMessage;
    expect(await handleScore(other, {} as http.ServerResponse, new URL("http://x/other"), async () => undefined)).toBe(false);
    const url = await new Promise<string>((r) => server.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${(server.address() as { port: number }).port}/score/mcp`)));
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("down"); }));
    const H = { "Content-Type": "application/json", Accept: "application/json, text/event-stream" };
    const call = (params: object) => real(url, { method: "POST", headers: H, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params }) });
    expect((await real(url, { method: "OPTIONS" })).status).toBe(204);
    expect((await real(url)).status).toBe(405);
    expect((await real(url, { method: "POST", headers: H, body: "[]" })).status).toBe(400);
    expect(await (await call({ name: "search_companies", arguments: { query: "acme" } })).text()).toContain("not answering");
    expect(await (await call({ name: "nope" })).text()).toContain("Unknown tool");
    expect(await (await real(url, { method: "POST", headers: H, body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }) })).text()).toContain("get_company");
    process.env.SCORE_MCP_PER_MIN = "1";
    expect((await real(url)).status).toBe(429);
    delete process.env.SCORE_MCP_PER_MIN;
    server.close();
  });
});
