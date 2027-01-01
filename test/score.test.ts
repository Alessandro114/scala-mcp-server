import { describe, it, expect, beforeAll, afterAll } from "vitest";
import http from "node:http";
import { handleScore, isLegalEntity, fromDomain, bucketOf, looksLikeTaxId } from "../src/score/http.js";

const rows = [
  { id: "11111111-1111-1111-1111-111111111111", name: "Acme S.p.A.", country: "IT", revenue: 100, score: 70, grade: "B", show: false, tax_id: "IT1", address: "via x", phone: "1" },
  { id: "22222222-2222-2222-2222-222222222222", name: "MARIO ROSSI", country: "IT", tax_id: "RSSMRA80A01H501U" },
];
const seen: { path: string; key?: string }[] = [];
let backend: http.Server, server: http.Server, url = "";
const listen = (s: http.Server) => new Promise<string>((r) => s.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${(s.address() as { port: number }).port}`)));
const read = (r: http.IncomingMessage) => new Promise<unknown>((ok) => { let s = ""; r.on("data", (c) => (s += c)); r.on("end", () => ok(s ? JSON.parse(s) : undefined)); });

beforeAll(async () => {
  process.env.SCORE_OUT_PER_SEC = "100";
  backend = http.createServer((req, res) => {
    seen.push({ path: req.url!.split("?")[0], key: req.headers["x-api-key"] as string | undefined });
    const body = req.url!.startsWith("/api/v1/company/") ? { company: rows[1] } : { results: rows, credits_remaining: 9 };
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(body));
  });
  process.env.SCORE_URL = await listen(backend);
  server = http.createServer(async (req, res) => {
    if (!(await handleScore(req, res, new URL(req.url!, "http://x"), read))) { res.writeHead(404); res.end(); }
  });
  url = (await listen(server)) + "/score/mcp";
});
afterAll(() => { backend.close(); server.close(); });

const call = async (name: string, args: object, headers: Record<string, string> = {}) => {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...headers }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) });
  const j = (await r.json()) as { result: { content: { text: string }[]; isError?: boolean } };
  return { text: j.result.content[0].text, isError: !!j.result.isError };
};

describe("score mcp", () => {
  it("anonymous search: identity only, no people, free endpoint", async () => {
    const r = await call("search_companies", { query: "acme" }, { "X-Real-IP": "a" });
    const j = JSON.parse(r.text);
    expect(j.results.map((x: { name: string }) => x.name)).toEqual(["Acme S.p.A."]);
    expect(r.text).not.toMatch(/revenue|tax_id|address|phone|MARIO|score"|grade/);
    expect(seen.at(-1)).toEqual({ path: "/api/search", key: undefined });
  });
  it("with a key: v1 with figures, still no tax id or contacts", async () => {
    const r = await call("search_companies", { query: "acme" }, { "X-API-Key": "sk_test_12345678", "X-Real-IP": "b" });
    expect(JSON.parse(r.text).results[0].revenue).toBe(100);
    expect(r.text).not.toMatch(/tax_id|address|phone/);
    expect(seen.at(-1)).toEqual({ path: "/api/v1/search", key: "sk_test_12345678" });
  });
  it("get_company refuses a person record and needs a key", async () => {
    expect((await call("get_company", { id: rows[1].id }, { "X-Real-IP": "c" })).isError).toBe(true);
    const r = await call("get_company", { id: rows[1].id }, { Authorization: "Bearer sk_test_12345678", "X-Real-IP": "c" });
    expect(r.isError).toBe(true);
    expect(r.text).not.toContain("MARIO");
  });
  it("anonymous limit per address, not bypassed by X-Forwarded-For", async () => {
    let last = { isError: false, text: "" };
    for (let i = 0; i < 6; i++) last = await call("search_companies", { query: "acme" }, { "X-Real-IP": "d", "X-Forwarded-For": `9.9.9.${i}` });
    expect(last.isError).toBe(true);
    expect(last.text).toContain("free-key");
  });
  it("people stay out", () => {
    for (const r of [{ name: "Rossi Mario", employees: 125 }, { name: "DUPONT JEAN", legal_form: "1000", employees: 50 }, { name: "Mario Rossi e.K.", employees: 60 },
      { name: "Rossi Mario - SA" }, { name: "Rossi Mario (SA)" }, { name: "Rossi Mario Group" }, { name: "John Smith & Company" }, { name: "Rossi Mario SA", country: "IT" }, { name: "Rossi Mario, SA", country: "IT" }]) expect([r.name, isLegalEntity(r)]).toEqual([r.name, false]);
    for (const name of ["Siemens Aktiengesellschaft", "ACME SOCIETA' A RESPONSABILITA' LIMITATA", "Nestle SA", "Ferrero SpA", "Volvo AB"]) expect([name, isLegalEntity({ name })]).toEqual([name, true]);
  });
  it("no tax id search without a key, even through the domain", async () => {
    const before = seen.length;
    for (const a of [{ query: "IT00051570893" }, { domain: "IT00051570893.com" }, { query: "RSSMRA80A01H501U" }, { query: "000 515 708 93" }])
      expect((await call("search_companies", a, { "X-Real-IP": "e" + Math.random() })).isError).toBe(true);
    expect(seen.length).toBe(before);
    expect(looksLikeTaxId("3M Company")).toBe(false);
  });
  it("one address cannot flood upstream with a key", async () => {
    const before = seen.length;
    for (let i = 0; i < 40; i++) await call("get_usage", {}, { "X-API-Key": "sk_invented_123456", "X-Real-IP": "f" });
    expect(seen.length - before).toBe(30);
    expect(isLegalEntity({ name: "FERRERO", legal_form: "SA" })).toBe(true);
  });
  it("one bucket per IPv6 /64", () => {
    expect(bucketOf("2001:db8:1:2:aaaa::1")).toBe(bucketOf("2001:db8:1:2::ffff"));
    expect(bucketOf("2001:db8:1:3::1")).not.toBe(bucketOf("2001:db8:1:2::1"));
  });
  it("entity filter and domain", () => {
    expect(isLegalEntity({ name: "TESLA, INC." })).toBe(true);
    expect(isLegalEntity({ name: "Bianchi Luca", country: "IT" })).toBe(false);
    expect(isLegalEntity({ name: "Rossi Mario & C. s.n.c.", country: "IT" })).toBe(false);
    expect(isLegalEntity({ name: "Müller", legal_form: "Einzelunternehmen" })).toBe(false);
    expect(fromDomain("https://www.ferrero.co.uk/x")).toBe("ferrero");
  });
});
