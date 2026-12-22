// "MCP del sapere" (libro, Academy, metodo). STATO: meccanismo pronto, CONTENUTO NON PUBBLICATO.
//
// Regola (piano hub 1c): serve solo testo che Ale ha scritto E ha autorizzato a pubblicare; ogni risposta cita la fonte
// ("dal libro" / "dall'Academy"); mai dati personali; il testo completo del libro e' a pagamento e non passa di qui.
// Una voce viene servita SOLO se status === "published". Le voci "staged" non sono mai esposte, ne' cercabili.
// Finche' nessuna voce e' "published" lo strumento ask_method NON e' registrato (lista strumenti identica a prima).
// Pubblicare una voce = cambiare status in "published" in un commit rivisto: decisione di Ale (a bottoni, in batch).
import { searchDocs, limiteRicerca } from "./search.js";
import type { Doc } from "./corpus.js";

export type Tier = "free";
export type KnowledgeEntry = Doc & { status: "staged" | "published"; tier: Tier; origin: "book" | "academy" | "method" };

export const KNOWLEDGE: KnowledgeEntry[] = [];

export const publishedKnowledge = (all: KnowledgeEntry[] = KNOWLEDGE) => all.filter((e) => e.status === "published" && e.tier === "free");

export const knowledgeTools = publishedKnowledge().length
  ? [{
      name: "ask_method", title: "Ask Ale's method",
      description: "Short answers with citations from the published free parts of The Fragmentation Tax, the Academy and the S.C.A.L.A. method: glossary and key concepts. Every hit names its source (book, Academy or method). The full text of the book and the course materials are not served here.",
      inputSchema: { type: "object" as const, properties: { query: { type: "string", description: "Concept or question, in English" }, limit: { type: "number", description: "Max hits (1-5, default 3)" } }, required: ["query"] },
      annotations: { title: "Ask Ale's method", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    }]
  : [];

export async function handleKnowledgeTool(name: string, args: Record<string, unknown>, all: KnowledgeEntry[] = KNOWLEDGE) {
  if (name !== "ask_method") return null;
  const pub = publishedKnowledge(all);
  const q = typeof args.query === "string" ? args.query.trim().slice(0, 300) : "";
  if (!pub.length || !q) return { content: [{ type: "text" as const, text: "No published content for this query." }], isError: true as const };
  const hits = searchDocs(q, limiteRicerca(args.limit, 3, 5), pub).map((h) => ({ ...h, from: pub.find((e) => e.id === h.id)!.origin }));
  return { content: [{ type: "text" as const, text: JSON.stringify({ query: q, hits }, null, 2) }] };
}
