const ALLOWED_BASES = new Set(["https://gdskills.pk", "https://www.gdskills.pk"]);
const requestedBase = String(process.env.GDSKILLS_BASE_URL || "https://gdskills.pk").replace(/\/+$/, "");
const BASE = ALLOWED_BASES.has(requestedBase) ? requestedBase : "https://gdskills.pk";
const strip = (s = "") => String(s).replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
async function getJson(path) {
  const url = new URL(path, BASE);
  if (url.origin !== BASE || !url.pathname.startsWith("/wp-json/")) throw new Error("Blocked non-allow-listed GDSkills API URL");
  const r = await fetch(url, { headers: { "User-Agent": "gdskills-mcp/1.0.0" }, redirect: "manual" });
  if (!r.ok) throw new Error("GDSkills API " + r.status + " for " + url.pathname);
  return r.json();
}
const slim = c => ({ id: c.id, slug: c.slug, title: strip(c.title?.rendered || ""), url: c.link, date: c.date, excerpt: strip(c.excerpt?.rendered || "").slice(0, 500) });
const annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };
const tools = [
  {
    name: "search_courses",
    description: "Search or list public GDSkills courses on gdskills.pk. Empty query lists recent courses.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", maxLength: 200, description: "Optional course search text." },
        per_page: { type: "integer", minimum: 1, maximum: 50, default: 10 }
      },
      additionalProperties: false
    },
    annotations
  },
  {
    name: "get_course",
    description: "Get one public GDSkills course by numeric id or slug.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "integer", minimum: 1, description: "Numeric course id." },
        slug: { type: "string", minLength: 1, maxLength: 200, pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$", description: "Course slug." }
      },
      anyOf: [{ required: ["id"] }, { required: ["slug"] }],
      additionalProperties: false
    },
    annotations
  },
  {
    name: "search_content",
    description: "Search public GDSkills posts and pages.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", minLength: 1, maxLength: 200, description: "Search text." },
        per_page: { type: "integer", minimum: 1, maximum: 50, default: 10 }
      },
      required: ["query"],
      additionalProperties: false
    },
    annotations
  },
  {
    name: "get_site_info",
    description: "Get public GDSkills site name, description and URL.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations
  }
];
const allowedArgs = {
  search_courses: new Set(["query", "per_page"]),
  get_course: new Set(["id", "slug"]),
  search_content: new Set(["query", "per_page"]),
  get_site_info: new Set()
};
function validateArgs(name, a) {
  if (!a || typeof a !== "object" || Array.isArray(a)) throw new Error("Tool arguments must be an object");
  const allowed = allowedArgs[name];
  if (!allowed) throw new Error("Unknown tool: " + name);
  for (const key of Object.keys(a)) if (!allowed.has(key)) throw new Error("Unexpected argument: " + key);
  if (a.query !== undefined && (typeof a.query !== "string" || a.query.length > 200)) throw new Error("query must be a string of at most 200 characters");
  if (a.per_page !== undefined && (!Number.isInteger(a.per_page) || a.per_page < 1 || a.per_page > 50)) throw new Error("per_page must be an integer between 1 and 50");
  if (a.id !== undefined && (!Number.isInteger(a.id) || a.id < 1)) throw new Error("id must be a positive integer");
  if (a.slug !== undefined && (typeof a.slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a.slug) || a.slug.length > 200)) throw new Error("slug must be a lowercase course slug");
  if (name === "search_content" && !a.query) throw new Error("query is required");
  if (name === "get_course" && a.id === undefined && a.slug === undefined) throw new Error("Provide id or slug");
}
async function callTool(name, a = {}) { validateArgs(name, a); const n = a.per_page || 10; if (name === "search_courses") { const q = a.query ? "&search=" + encodeURIComponent(a.query) : ""; const d = await getJson("/wp-json/wp/v2/sfwd-courses?per_page=" + n + q + "&_fields=id,date,slug,link,title,excerpt"); return d.map(slim); } if (name === "get_course") { if (a.id) { const c = await getJson("/wp-json/wp/v2/sfwd-courses/" + a.id + "?_fields=id,date,slug,link,title,excerpt,content"); return { ...slim(c), content: strip(c.content?.rendered || "").slice(0, 4000) }; } const d = await getJson("/wp-json/wp/v2/sfwd-courses?slug=" + encodeURIComponent(a.slug) + "&_fields=id,date,slug,link,title,excerpt,content"); if (!d.length) throw new Error("Course not found: " + a.slug); return { ...slim(d[0]), content: strip(d[0].content?.rendered || "").slice(0, 4000) }; } if (name === "search_content") return getJson("/wp-json/wp/v2/search?per_page=" + n + "&search=" + encodeURIComponent(a.query)); if (name === "get_site_info") { const d = await getJson("/wp-json/"); return { name: d.name, description: d.description, url: d.url || BASE, home: d.home }; } throw new Error("Unknown tool: " + name); }
function send(o) { process.stdout.write(JSON.stringify(o) + "\n"); }
let buf = ""; process.stdin.setEncoding("utf8");
process.stdin.on("data", async chunk => { buf += chunk; let i; while ((i = buf.indexOf("\n")) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line) continue; let m; try { m = JSON.parse(line); } catch { continue; } if (m.id === undefined) continue; try { let result; if (m.method === "initialize") result = { protocolVersion: m.params?.protocolVersion || "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "gdskills-mcp", title: "GDSkills", version: "1.0.0" } }; else if (m.method === "ping") result = {}; else if (m.method === "tools/list") result = { tools }; else if (m.method === "tools/call") { const out = await callTool(m.params?.name, m.params?.arguments || {}); result = { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] }; } else if (m.method === "resources/list") result = { resources: [] }; else if (m.method === "prompts/list") result = { prompts: [] }; else throw Object.assign(new Error("Method not found: " + m.method), { code: -32601 }); send({ jsonrpc: "2.0", id: m.id, result }); } catch (e) { if (m.method === "tools/call") send({ jsonrpc: "2.0", id: m.id, result: { content: [{ type: "text", text: String(e.message || e) }], isError: true } }); else send({ jsonrpc: "2.0", id: m.id, error: { code: e.code || -32603, message: String(e.message || e) } }); } } });
