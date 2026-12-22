// Strumenti del gateway PUBBLICO (nessun login): sola lettura sul corpus curato di corpus.ts.
// Ogni strumento porta title + readOnlyHint=true + destructiveHint=false + idempotentHint=true + openWorldHint=false.
import { DOCS, PRODUCTS, RETRIEVED } from "./corpus.js";
import { getDoc, getProduct, limiteRicerca, searchDocs } from "./search.js";
import { knowledgeTools, handleKnowledgeTool } from "./knowledge.js";

const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;
const obj = (properties: Record<string, unknown> = {}, required: string[] = []) =>
  ({ type: "object" as const, properties, ...(required.length ? { required } : {}) });

export const publicTools = [
  {
    name: "list_products", title: "List S.C.A.L.A. products",
    description: "List the S.C.A.L.A. ecosystem products (OKTAVUS, S.C.A.L.A. AI OS, Score, Academy) with audience, one-line summary, public URL and list price where one is published.",
    inputSchema: obj(), annotations: { title: "List S.C.A.L.A. products", ...RO },
  },
  {
    name: "get_product", title: "Get one product",
    description: "Details of one product by id (from list_products): summary, status, public list price, source.",
    inputSchema: obj({ id: { type: "string", description: "Product id, e.g. oktavus, scala-ai-os, score, academy" } }, ["id"]),
    annotations: { title: "Get one product", ...RO },
  },
  {
    name: "get_pricing", title: "Public list prices",
    description: "Public list prices of the S.C.A.L.A. products and add-ons, with the source page. Prices exclude applicable taxes.",
    inputSchema: obj(), annotations: { title: "Public list prices", ...RO },
  },
  {
    name: "search_docs", title: "Search the documentation",
    description: "Search the public S.C.A.L.A. documentation (what the products are, pricing, OKTAVUS, SARA, Score licences, how to connect). Returns up to `limit` hits with id, title, source and a snippet; use read_doc for the full page.",
    inputSchema: obj({
      query: { type: "string", description: "What to look for, in English" },
      limit: { type: "number", description: "Max hits (1-10, default 5)" },
    }, ["query"]),
    annotations: { title: "Search the documentation", ...RO },
  },
  {
    name: "read_doc", title: "Read a documentation page",
    description: "Full text of one documentation page by id (from search_docs), with its source and the date it was read from the public site.",
    inputSchema: obj({ id: { type: "string", description: "Page id, e.g. pricing, oktavus, gateway" } }, ["id"]),
    annotations: { title: "Read a documentation page", ...RO },
  },
  ...knowledgeTools,
];

const text = (v: unknown) => ({ content: [{ type: "text" as const, text: typeof v === "string" ? v : JSON.stringify(v, null, 2) }] });
const bad = (t: string) => ({ content: [{ type: "text" as const, text: t }], isError: true as const });

export const productList = () => PRODUCTS.map(({ id, name, audience, summary, url, status, price }) => ({ id, name, audience, summary, url, status, price }));
export const pricing = () => ({
  retrieved: RETRIEVED,
  source: "https://get-scala.com/llms.txt ; https://oktavus.app",
  note: "List prices excluding applicable taxes. Check https://get-scala.com/en/pricing for the current page.",
  doc: getDoc("pricing")?.body,
});

export async function handlePublicTool(name: string, args: Record<string, unknown>) {
  const k = await handleKnowledgeTool(name, args);
  if (k) return k;
  switch (name) {
    case "list_products": return text({ products: productList() });
    case "get_product": {
      const p = typeof args.id === "string" ? getProduct(args.id.trim()) : undefined;
      return p ? text(p) : bad(`Unknown product. Valid ids: ${PRODUCTS.map((x) => x.id).join(", ")}`);
    }
    case "get_pricing": return text(pricing());
    case "search_docs": {
      const q = typeof args.query === "string" ? args.query.trim().slice(0, 300) : "";
      if (!q) return bad("Provide a non-empty query.");
      return text({ query: q, hits: searchDocs(q, limiteRicerca(args.limit)) });
    }
    case "read_doc": {
      const d = typeof args.id === "string" ? getDoc(args.id.trim()) : undefined;
      return d ? text({ id: d.id, title: d.title, source: d.source, retrieved: d.retrieved, text: d.body }) : bad(`Unknown page. Valid ids: ${DOCS.map((x) => x.id).join(", ")}`);
    }
    default: return bad(`Unknown tool: ${name}`);
  }
}
