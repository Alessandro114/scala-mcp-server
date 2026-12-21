// Ricerca testuale minimale sul corpus pubblico (nessuna dipendenza, nessun embedding, nessuna chiamata esterna).
import { DOCS, PRODUCTS, type Doc } from "./corpus.js";

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
const tokens = (s: string) => norm(s).split(/[^a-z0-9.€]+/).filter((t) => t.length > 1);

export type Hit = { id: string; title: string; product: string; source: string; score: number; snippet: string };

export function limiteRicerca(v: unknown, def = 5, max = 10): number {
  const n = typeof v === "number" ? v : typeof v === "string" ? parseInt(v, 10) : NaN;
  return Number.isFinite(n) ? Math.min(Math.max(Math.trunc(n), 1), max) : def;
}

function snippet(d: Doc, q: string[]): string {
  const paras = d.body.split("\n\n");
  let best = paras[0], bestN = -1;
  for (const p of paras) {
    const t = new Set(tokens(p));
    const n = q.filter((w) => t.has(w)).length;
    if (n > bestN) { best = p; bestN = n; }
  }
  return best.length > 300 ? best.slice(0, 297) + "..." : best;
}

export function searchDocs(query: string, limit = 5, docs: Doc[] = DOCS): Hit[] {
  const q = [...new Set(tokens(query))].slice(0, 12);
  if (!q.length) return [];
  return docs
    .map((d) => {
      const titolo = new Set(tokens(d.title));
      const corpo = tokens(d.body);
      let score = 0;
      for (const w of q) {
        if (titolo.has(w)) score += 5;
        score += Math.min(corpo.filter((t) => t === w).length, 4);
      }
      return { d, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.d.id.localeCompare(b.d.id))
    .slice(0, limit)
    .map(({ d, score }) => ({ id: d.id, title: d.title, product: d.product, source: d.source, score, snippet: snippet(d, q) }));
}

export const getDoc = (id: string) => DOCS.find((d) => d.id === id);
export const getProduct = (id: string) => PRODUCTS.find((p) => p.id === id);
