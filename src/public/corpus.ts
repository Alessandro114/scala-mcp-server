// Corpus PUBBLICO del gateway: solo fatti gia' pubblicati sulle pagine pubbliche di S.C.A.L.A.
// Regole (piano hub MCP 21/12): niente cifre senza fonte; ogni voce porta `source` (URL o file) e `retrieved`;
// niente dati personali, niente contenuti dei clienti, niente testo del libro (vedi knowledge.ts).
// Fonte di verita' dei prezzi: https://get-scala.com/llms.txt (letta il 2026-12-21) e https://oktavus.app (letta il 2026-12-21).
// Quando una pagina pubblica cambia, si aggiorna QUI e si rilascia: nessuna lettura dal web a runtime.

export const RETRIEVED = "2026-12-21";

export type Doc = {
  id: string;
  title: string;
  product: string; // id prodotto o "ecosystem"
  source: string;
  retrieved: string;
  body: string;
};

export type Product = {
  id: string;
  name: string;
  audience: string;
  summary: string;
  url: string;
  status: "available" | "coming_soon";
  price: string | null;
  source: string;
};

export const PRODUCTS: Product[] = [
  {
    id: "oktavus",
    name: "OKTAVUS",
    audience: "Freelancers and sole traders with a VAT number",
    summary:
      "AI assistant that answers your clients' WhatsApp messages. WhatsApp only. Connect your own WhatsApp Business API number (setup assisted by us) or link a number with a QR code (not an official integration; WhatsApp may suspend the number). Replies are written by an AI assistant. Official number through OKTAVUS: coming soon.",
    url: "https://oktavus.app",
    status: "available",
    price: "EUR 29/month, up to 300 conversations a month, 5-day free trial with no card",
    source: "https://oktavus.app ; https://get-scala.com/llms.txt",
  },
  {
    id: "scala-ai-os",
    name: "S.C.A.L.A. AI OS",
    audience: "Small and medium businesses, freelancers, multi-site enterprises",
    summary:
      "AI operating system for business: CRM, the SARA AI assistant and 22 industry verticals in one platform. Plans: Growth, Scale, Enterprise.",
    url: "https://get-scala.com",
    status: "available",
    price: "Growth EUR 97/month (14-day free trial); Scale EUR 197/month; Enterprise custom",
    source: "https://get-scala.com/llms.txt",
  },
  {
    id: "score",
    name: "S.C.A.L.A. Score",
    audience: "Developers, analysts and sales teams who need company data",
    summary:
      "Company database with search by name or tax/VAT id, available through an API. Financial fields are returned only for FR, NO, LT, EE, LV and CO, where the data licence is confirmed; other countries carry a licence note instead. A free API key is available.",
    url: "https://score.get-scala.com",
    status: "available",
    price: null,
    source: "scala-mcp-server package description and src/tools/score.ts (this repository); https://score.get-scala.com/builders",
  },
  {
    id: "academy",
    name: "S.C.A.L.A. Academy",
    audience: "Anyone who wants to understand the fragmentation problem and the S.C.A.L.A. method",
    summary: "Learning content from S.C.A.L.A. and the entry point to the ecosystem.",
    url: "https://academy.get-scala.com",
    status: "available",
    price: null,
    source: "https://academy.get-scala.com",
  },
];

export const DOCS: Doc[] = [
  {
    id: "overview",
    title: "What S.C.A.L.A. is",
    product: "ecosystem",
    source: "https://get-scala.com/llms.txt",
    retrieved: RETRIEVED,
    body: [
      "S.C.A.L.A. AI OS is an AI operating system for SMBs and freelancers. It combines a CRM, the SARA AI assistant and 22 industry verticals in one platform, in English (default), Italian, Spanish, Portuguese, German and French.",
      "S.C.A.L.A. stands for Strategy, Confirmation, Activation, Leverage, Acceleration.",
      "Disambiguation: S.C.A.L.A. AI OS (get-scala.com) is a distinct product. It is not the Scala digital signage software and not the Scala programming language.",
      "Company: BINDA ALESSANDRO (sole proprietorship), Corso Ventidue Marzo 4, Milano, Italy. Founder: Alessandro Binda. Founded 2026. Contact: ale@get-scala.com.",
    ].join("\n\n"),
  },
  {
    id: "pricing",
    title: "Pricing (public list prices)",
    product: "ecosystem",
    source: "https://get-scala.com/llms.txt ; https://oktavus.app",
    retrieved: RETRIEVED,
    body: [
      "OKTAVUS: EUR 29/month. Up to 300 conversations a month. 5-day free trial, no card; if you do not add a card at the end of the trial the subscription closes and you pay nothing. A VAT number is required. WhatsApp only. Optional OKTAVUS Voice add-on: EUR 9.90/month (OKTAVUS subscribers only).",
      "Growth: EUR 97/month. Full AI OS with CRM, all verticals, the SARA assistant, analytics, email automation and OCR document scanning. Up to 500 CRM contacts included. 14-day free trial.",
      "Scale: EUR 197/month. Everything in Growth plus up to 50,000 CRM contacts, Balance Sheet Analyzer, WhatsApp Connect included, multi-branch management and director dashboard.",
      "Enterprise: custom pricing, for businesses with 50K+ contacts. SSO (SAML 2.0 and OIDC), custom integrations. The 99.5% uptime figure is a target, not a guarantee.",
      "Add-ons: WhatsApp Connect EUR 19/month (included in Scale); WhatsApp Business API EUR 39/month; Voice AI EUR 29/month.",
      "Prices are list prices excluding applicable taxes. Always check https://get-scala.com/en/pricing for the current page.",
    ].join("\n\n"),
  },
  {
    id: "oktavus",
    title: "OKTAVUS: how it works",
    product: "oktavus",
    source: "https://oktavus.app",
    retrieved: RETRIEVED,
    body: [
      "OKTAVUS answers your clients' WhatsApp messages with an AI assistant. For businesses and professionals with a VAT number.",
      "Three ways to connect WhatsApp: (1) your own WhatsApp Business API (Meta Cloud API) number, setup assisted by us - available today; (2) a number linked with a QR code - available today, but not an official WhatsApp integration, WhatsApp may suspend the number, so use a dedicated number; it replies to every one-to-one chat that reaches that number; (3) an official number through the WhatsApp Business Platform with signup inside OKTAVUS - coming soon, not available yet.",
      "How it works: sign up with email and VAT number; connect your number; OKTAVUS replies when a client writes.",
      "Replies are written by an automated assistant based on artificial intelligence. Example behaviour for regulated professions: it gives no medical or legal advice, invents nothing about the practice, and refers the client to contact the practice directly.",
    ].join("\n\n"),
  },
  {
    id: "sara",
    title: "SARA, the AI assistant",
    product: "scala-ai-os",
    source: "https://get-scala.com/llms.txt",
    retrieved: RETRIEVED,
    body:
      "SARA (Smart AI Resource Assistant) works on WhatsApp, Telegram and voice. She responds to customers 24/7 in their language (EN, IT, ES, PT, DE, FR), books appointments, qualifies leads and sends follow-ups. In the app she is included in Growth and Scale; OKTAVUS is the standalone WhatsApp product built on her.",
  },
  {
    id: "verticals",
    title: "Industry verticals",
    product: "scala-ai-os",
    source: "https://get-scala.com/llms.txt",
    retrieved: RETRIEVED,
    body:
      "22 industry verticals are in the app catalog. Examples with a dedicated page on get-scala.com: PropertyOS (real estate), StudioOS (architecture and engineering), AgencyOS (marketing agencies), DineOS (restaurants), MotorOS (auto dealers), PraxisOS (professional studios), TravelOS (travel agencies), CleanOS (cleaning services), ShopOS (retail), WellnessOS (wellness centers), LandIQ (construction), ProjectOS (project management), ReputationOS (reputation management), ServiceOS (facility management), FranchiseOS (franchise networks).",
  },
  {
    id: "score",
    title: "S.C.A.L.A. Score: company data API",
    product: "score",
    source: "scala-mcp-server src/tools/score.ts and package description; https://score.get-scala.com/builders",
    retrieved: RETRIEVED,
    body: [
      "Score is a company database reachable through an API: search by name prefix or tax/VAT id, optional ISO 2-letter country filter, full profile by company id.",
      "Licences: financial fields (revenue, employees, net income) are returned only for FR, NO, LT, EE, LV and CO, where the data licence is confirmed. For all other countries the record carries financials_withheld='licence_not_confirmed'. Keep the data_licences field of the output when displaying or redistributing data (attribution required).",
      "Access: a free API key from https://score.get-scala.com/builders. The open-source local MCP server (npm package scala-mcp-server) and the score-mcp-quickstart package expose search_companies, lookup_company, list_countries and check_credits using your own key. These live-data tools are not on this public gateway.",
    ].join("\n\n"),
  },
  {
    id: "gateway",
    title: "mcp.get-scala.com: the gateway",
    product: "ecosystem",
    source: "this repository, docs/GATEWAY.md",
    retrieved: RETRIEVED,
    body: [
      "One host, two doors. (1) https://mcp.get-scala.com/public/mcp: public, read-only, no login, no API key. Documentation, product catalogue and public prices. Rate limited per IP. (2) https://mcp.get-scala.com/mcp: your own S.C.A.L.A. account data (CRM, finance, SARA, vertical KPIs, workflows), read-only, OAuth 2.1 sign-in, Growth, Scale or Enterprise plan or the trial.",
      "Open source: the MCP server code is MIT licensed at https://github.com/Alessandro114/scala-mcp-server. The hosted gateway with OAuth, limits and real data is the paid service; the Score database, the SARA engine and customer data are not part of the open-source repositories.",
      "Machine-readable entry points: https://mcp.get-scala.com/llms.txt and https://mcp.get-scala.com/openapi.json.",
    ].join("\n\n"),
  },
  {
    id: "fragmentation-tax",
    title: "The Fragmentation Tax (book): what it is",
    product: "academy",
    source: "The-Fragmentation-Tax-Free-Sample.pdf, copyright page",
    retrieved: RETRIEVED,
    body:
      "The Fragmentation Tax - What Your Business Pays, in Money and in People, When Its Systems Don't Connect. By Alessandro Binda, first edition November 2026, part of The S.C.A.L.A. Method. The full edition is 124 pages; a free sample of 18 pages (cover, contents, A Note on Evidence, Introduction) is distributed by the author. This gateway does not serve the book text.",
  },
];
