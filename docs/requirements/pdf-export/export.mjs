import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import GithubSlugger from "github-slugger";
import MarkdownIt from "markdown-it";
import { chromium } from "playwright";

const requirements = path.resolve(import.meta.dirname, "..");
const repository = path.resolve(requirements, "../..");
const publicRepository = "https://github.com/lecongminhnhut/AuraTune_G10";
const model = path.join(requirements, "use-case-model.md");
const useCases = path.join(requirements, "use-cases");
const { values, positionals } = parseArgs({
  options: { groups: { type: "string" }, check: { type: "boolean" }, "chromium-executable": { type: "string" } },
  allowPositionals: true,
});
if (positionals.length > 1) throw new Error("Expected at most one published commit SHA.");
const targeted = values.groups !== undefined;
const groupIds = targeted ? values.groups.split(",").map(id => id.trim()) : ["100", "120"];
if (groupIds.some(id => !/^\d{3}$/.test(id)) || new Set(groupIds).size !== groupIds.length) {
  throw new Error("Use distinct three-digit group IDs, e.g. --groups=090,110");
}
const groups = groupIds.map(id => {
  const matches = readdirSync(useCases, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && entry.name.startsWith(`${id}-`));
  if (matches.length !== 1) throw new Error(`Expected one use-case directory for group ${id}`);
  return matches[0].name;
});
const imageTypes = new Map([
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".webp", "image/webp"],
  [".gif", "image/gif"],
  [".svg", "image/svg+xml"],
]);

const markdown = new MarkdownIt();
const validateLink = markdown.validateLink;
// Let the export report file URLs as errors instead of printing their Markdown syntax.
markdown.validateLink = href => /^file:/i.test(href) || validateLink(href);
const renderFence = markdown.renderer.rules.fence;
const isMermaid = token => token.type === "fence" && /^mermaid(?:\s|$)/.test(token.info.trim());
markdown.renderer.rules.fence = (tokens, index, ...args) => {
  const token = tokens[index];
  return isMermaid(token)
    ? `<figure class="diagram">${markdown.utils.escapeHtml(token.content)}</figure>`
    : renderFence(tokens, index, ...args);
};

const git = (...args) => execFileSync("git", args, {
  cwd: repository,
  encoding: "utf8",
  maxBuffer: 8 * 1024 * 1024,
});
const revision = git("rev-parse", "--verify", `${positionals[0] ?? "origin/main"}^{commit}`).trim();
const published = new Map(git("ls-tree", "-rzt", revision).split("\0").filter(Boolean).map(entry => {
  const [metadata, filename] = entry.split("\t", 2);
  return [filename, metadata.split(" ")[1]];
}));
const publishedHeadings = new Map();
const mermaidBundle = fileURLToPath(new URL("./mermaid.min.js", import.meta.resolve("mermaid")));
const renderStyle = readFileSync(new URL("./print.css", import.meta.url), "utf8");

function headingIds(tokens) {
  const slugger = new GithubSlugger();
  const ids = new Set();
  for (const [index, token] of tokens.entries()) {
    if (token.type !== "heading_open") continue;
    const heading = tokens[index + 1].children
      .filter(child => ["text", "code_inline", "image"].includes(child.type))
      .map(child => child.content).join("");
    const id = slugger.slug(heading);
    token.attrSet("id", id);
    ids.add(id);
  }
  return ids;
}

function resolveLocal(file, reference) {
  const [encodedPath, encodedFragment = ""] = reference.split("#", 2);
  const target = encodedPath ? path.resolve(path.dirname(file), decodeURIComponent(encodedPath)) : file;
  const relative = path.relative(repository, target).split(path.sep).join("/");
  if (path.isAbsolute(relative) || relative === ".." || relative.startsWith("../")) {
    throw new Error(`Target is outside the repository: ${reference}`);
  }
  return { target, relative, fragment: decodeURIComponent(encodedFragment) };
}

function pdfLink(file, href, ids) {
  if (/^https?:\/\//i.test(href)) {
    const host = new URL(href).hostname.replace(/\.$/, "");
    if (["localhost", "0.0.0.0", "[::]", "[::1]"].includes(host) ||
        host.endsWith(".localhost") || host.startsWith("127.") || host.startsWith("[::ffff:7f")) {
      throw new Error(`Use a public URL in place of ${href}`);
    }
    return href;
  }
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) {
    throw new Error(`Use a repository-relative link or a public web URL in place of ${href}`);
  }

  const { target, relative, fragment } = resolveLocal(file, href);
  if (target === file) {
    const id = fragment || ids.values().next().value;
    if (!ids.has(id)) throw new Error(`Missing heading: ${href}`);
    return `#${encodeURIComponent(id)}`;
  }

  const type = published.get(relative);
  if (type !== "blob" && type !== "tree") {
    throw new Error(`Link target is absent from ${revision}: ${relative}`);
  }
  if (fragment && type === "blob" && path.extname(relative) === ".md") {
    if (!publishedHeadings.has(relative)) {
      const content = git("show", `${revision}:${relative}`);
      publishedHeadings.set(relative, headingIds(markdown.parse(content, {})));
    }
    if (!publishedHeadings.get(relative).has(fragment)) {
      throw new Error(`Missing heading in the published target: ${href}`);
    }
  }
  const route = type === "tree" ? "tree" : "blob";
  const encodedPath = relative.split("/").map(encodeURIComponent).join("/");
  const hash = fragment ? `#${encodeURIComponent(fragment)}` : "";
  return `${publicRepository}/${route}/${revision}/${encodedPath}${hash}`;
}

function checkModelIds(tokens) {
  let inGroupDiagrams = false;
  const definitions = [];
  const references = [];
  for (const [index, token] of tokens.entries()) {
    if (token.type === "heading_open" && token.tag === "h2") {
      inGroupDiagrams = /Group use-case diagrams$/i.test(tokens[index + 1].content);
    }
    if (isMermaid(token)) {
      const ids = token.content.match(/\bUC-\d{3}-\d{3}\b/g) ?? [];
      (inGroupDiagrams ? definitions : references).push(...ids);
    }
  }
  const fileIds = readdirSync(useCases, { withFileTypes: true, recursive: true })
    .filter(entry => entry.isFile() && /^UC-.*\.md$/.test(entry.name))
    .map(entry => {
      const id = /^UC-\d{3}-\d{3}(?=-|\.md$)/.exec(entry.name)?.[0];
      if (!id) throw new Error(`Invalid use-case filename: ${entry.name}`);
      return id;
    });

  const files = new Set(fileIds);
  const diagrams = new Set(definitions);
  const problems = {
    "Missing from the group diagrams": fileIds.filter(id => !diagrams.has(id)),
    "Missing a specification file": [...definitions, ...references].filter(id => !files.has(id)),
    "Duplicate group diagram IDs": definitions.filter((id, index) => definitions.indexOf(id) !== index),
    "Duplicate specification IDs": fileIds.filter((id, index) => fileIds.indexOf(id) !== index),
  };
  const errors = Object.entries(problems).filter(([, ids]) => ids.length)
    .map(([problem, ids]) => `${problem}: ${[...new Set(ids)].sort().join(", ")}`);
  if (errors.length) throw new Error(errors.join("\n"));
  console.log(`Model: ${files.size} matching use-case IDs, ${references.length} references outside group diagrams.`);
}

function prepare(file) {
  const env = {};
  const tokens = markdown.parse(readFileSync(file, "utf8"), env);
  const ids = headingIds(tokens);
  if (file === model) checkModelIds(tokens);
  let images = 0;
  for (const token of tokens) {
    for (const child of token.children ?? []) {
      if (child.type === "link_open") child.attrSet("href", pdfLink(file, child.attrGet("href"), ids));
      if (child.type === "image") {
        const source = child.attrGet("src");
        if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(source)) {
          throw new Error(`Use a repository image for the PDF: ${source}`);
        }
        const { target } = resolveLocal(file, source);
        const mimeType = imageTypes.get(path.extname(target).toLowerCase());
        if (!mimeType) throw new Error(`Unsupported image: ${source}`);
        const image = readFileSync(target).toString("base64");
        child.attrSet("src", `data:${mimeType};base64,${image}`);
        images += 1;
      }
    }
  }
  const title = markdown.utils.escapeHtml(tokens.find(token => token.type === "inline")?.content ?? "");
  const body = markdown.renderer.render(tokens, markdown.options, env);
  return {
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title>
<style>${renderStyle}</style></head><body>${body}</body></html>`,
    diagrams: tokens.filter(isMermaid).length,
    images,
  };
}

async function render(page, { html, diagrams, images }) {
  // A fresh document for each PDF keeps Mermaid state and heading destinations local to that PDF.
  await page.goto("about:blank");
  await page.setContent(html);
  if (diagrams) {
    await page.addScriptTag({ path: mermaidBundle });
    await page.locator("figure.diagram").evaluateAll(async figures => {
      window.mermaid.initialize({
        startOnLoad: false,
        theme: "neutral",
        securityLevel: "strict",
        htmlLabels: false,
        flowchart: { nodeSpacing: 32, rankSpacing: 36 },
      });
      for (const [index, figure] of figures.entries()) {
        const { svg } = await window.mermaid.render(`mermaid-${index + 1}`, figure.textContent);
        figure.innerHTML = svg;
        const diagram = figure.querySelector("svg");
        const { width, height } = diagram.viewBox.baseVal;
        if (!width || !height) throw new Error(`Mermaid diagram ${index + 1} is empty`);
        diagram.style.width = `${Math.min(width, 800 * width / height)}px`;
      }
    });
  }
  await page.evaluate(async expected => {
    for (const table of document.querySelectorAll("table")) {
      const headers = table.tHead?.rows[0]?.cells;
      if (headers?.length === 5 && headers[0].textContent === "UC ID" &&
          headers[4].textContent === "Specification") {
        table.classList.add("use-case-catalog");
      }
    }
    if (document.images.length !== expected) throw new Error("Missing images in rendered document");
    await Promise.all(Array.from(document.images, image => image.decode()));
    await document.fonts.ready;
  }, images);
  return page.pdf({
    preferCSSPageSize: true,
    printBackground: true,
    tagged: true,
    outline: true,
    displayHeaderFooter: true,
    headerTemplate: "<span></span>",
    footerTemplate: '<div style="width:100%;text-align:center;color:#4b5563;font:9px sans-serif"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
  });
}

// Group-only exports preserve the model and all other generated PDFs, while still
// checking the model catalog against the current use-case files.
if (targeted) checkModelIds(markdown.parse(readFileSync(model, "utf8"), {}));
const sources = [...(targeted ? [] : [model]), ...groups.flatMap(group => {
  const directory = path.join(useCases, group);
  return readdirSync(directory).filter(name => name.endsWith(".md")).sort()
    .map(name => path.join(directory, name));
})];
const publicRef = await fetch(`https://raw.githubusercontent.com/lecongminhnhut/AuraTune_G10/${revision}/README.md`, {
  method: "HEAD",
  signal: AbortSignal.timeout(20_000),
});
if (!publicRef.ok) throw new Error(`GitHub did not serve commit ${revision} anonymously (HTTP ${publicRef.status}).`);

if (values.check) {
  for (const source of sources) {
    const filename = path.relative(repository, source);
    try {
      const { diagrams, images } = prepare(source);
      console.log(`${filename}: ${diagrams} Mermaid diagrams, ${images} images checked`);
    } catch (cause) {
      throw new Error(`PDF preflight failed for ${filename}: ${cause.message}`, { cause });
    }
  }
  console.log(`Preflight passed for ${sources.length} documents with links to ${revision}. No PDF files written.`);
  process.exit(0);
}

const browser = await chromium.launch(values["chromium-executable"]
  ? { executablePath: values["chromium-executable"] }
  : {});
const exports = [];
try {
  const page = await browser.newPage({ offline: true });
  for (const source of sources) {
    const filename = path.relative(repository, source);
    try {
      const document = prepare(source);
      const pdf = await render(page, document);
      const destination = source.replace(/\.md$/, ".pdf");
      exports.push({ destination, pdf });
      console.log(`${filename}: ${document.diagrams} Mermaid diagrams, ${document.images} embedded images`);
    } catch (cause) {
      throw new Error(`PDF export failed for ${filename}: ${cause.message}`, { cause });
    }
  }
} finally {
  await browser.close();
}

for (const { destination, pdf } of exports) writeFileSync(destination, pdf);
console.log(`Exported ${exports.length} PDFs with links to ${revision}.`);
