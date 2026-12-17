// What the chatbot knows: a plain-text sheet about Jam, her projects and her
// résumé, written to dist/bot-context.json on every build. The chat worker
// (chat-worker/) fetches it from the live site, so the bot stays in step with
// Notion without redeploying the worker. Everything in it is already public
// on the site.

const MAX_PROJECT_CHARS = 5000;
const MAX_TOTAL_CHARS = 60000;

const plain = (rich = []) => rich.map((t) => t.plain_text).join("").trim();

// Notion blocks as plain text: headings become "### " (under a project's
// "## " name), list items "- ".
export function blocksToText(blocks = [], depth = 0) {
  const lines = [];
  for (const b of blocks) {
    const d = b[b.type] || {};
    const t = plain(d.rich_text);
    const pad = "  ".repeat(depth);
    switch (b.type) {
      case "heading_1":
      case "heading_2":
      case "heading_3":
        if (t) lines.push("", `### ${t}`);
        break;
      case "bulleted_list_item":
      case "numbered_list_item":
      case "to_do":
        if (t) lines.push(`${pad}- ${t}`);
        break;
      case "image":
      case "video":
        if (plain(d.caption)) lines.push(`(${b.type}: ${plain(d.caption)})`);
        break;
      case "code":
      case "divider":
        break;
      default:
        if (t) lines.push(t);
    }
    if (b.children) lines.push(blocksToText(b.children, depth + 1));
  }
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

// The site's pages the bot can link to, by path from the site's root. The
// phone chat shows a link to one of these as a button with its title.
export function sitePages(config, projects) {
  const pages = [{ path: "", title: "The menu of projects" }];
  if (config.about?.pageId) {
    pages.push({ path: "about/", title: `About ${config.name}` });
    pages.push({ path: "about/#resume", title: `${config.name}'s résumé` });
  }
  for (const p of projects) pages.push({ path: `projects/${p.slug}/`, title: `${p.title} case study` });
  return pages;
}

const clip = (s, n) => (s.length > n ? s.slice(0, n) + " …" : s);

export function buildBotContext(config, { projects, pages = [], projectText, resumeRows = [], aboutText = "", siteUrl = "" }) {
  const url = (p) => (siteUrl ? new URL(p, siteUrl).href : p);
  const out = [];

  out.push(`# About ${config.name}`);
  out.push(config.intro);
  for (const s of config.about?.call?.steps || []) out.push(s.bubble);
  if (aboutText) out.push(aboutText);

  // Facts for the bot that aren't printed on the site (site.config.mjs, chat.notes).
  const notes = config.chat?.notes || [];
  if (notes.length) {
    out.push("", "# More about me (from my résumé)");
    for (const n of notes) out.push(`- ${n}`);
  }

  out.push("", "# Pages on the site");
  for (const pg of pages) out.push(`- ${pg.title}: ${url(pg.path)}`);

  out.push("", "# Contact");
  for (const c of config.menu?.contact || []) out.push(`- ${c.text}${/^https?:/.test(c.href) ? ` (${c.href})` : ""}`);

  if (resumeRows.length) {
    out.push("", "# Résumé");
    const sections = [...new Set(resumeRows.map((r) => r.section || "Other"))];
    for (const section of sections) {
      out.push("", `## ${section}`);
      for (const r of resumeRows.filter((x) => (x.section || "Other") === section)) {
        out.push(`- ${[r.title, r.note, r.meta].filter(Boolean).join(" | ")}${r.description ? `: ${r.description}` : ""}`);
      }
    }
  }

  out.push("", "# Projects");
  for (const p of projects) {
    out.push("", `## ${p.title}`);
    const facts = [
      p.summary,
      p.category && `Category: ${config.categories?.[p.category]?.label || p.category}`,
      p.year && `Year: ${p.year}`,
      p.role && `Role: ${p.role}`,
      p.tools.length && `Tools: ${p.tools.join(", ")}`,
      `Case study: ${url(`projects/${p.slug}/`)}`,
      p.link && `Link: ${p.link}`,
    ].filter(Boolean);
    out.push(...facts);
    const body = projectText.get(p.slug);
    if (body) out.push(clip(body, MAX_PROJECT_CHARS));
  }

  return { built: new Date().toISOString(), name: config.name, pages, text: clip(out.join("\n").trim(), MAX_TOTAL_CHARS) };
}
