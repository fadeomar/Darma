// Collects what a publisher says about a resource, for a person to review. It decides nothing itself.
// Usage: npm run resources:evidence -- --out=evidence.json [--budget=55]. Run it again to continue.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { load } from "cheerio";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = Object.fromEntries(process.argv.slice(2).map((arg) => { const [key, ...rest] = arg.replace(/^--/, "").split("="); return [key, rest.join("=")]; }));
if (!args.out) throw new Error("Say where to save the evidence with --out=file.json");
const deadline = Date.now() + (Number(args.budget) || 55) * 1000;
const WORKERS = 10;
const PER_HOST = 2;

const catalog = ["resources.catalog.json", "curated-resources.json"].flatMap((file) => JSON.parse(fs.readFileSync(path.join(ROOT, "src/features/resources", file), "utf8")));
const evidence = fs.existsSync(args.out) ? JSON.parse(fs.readFileSync(args.out, "utf8")) : {};
const queue = catalog.filter((item) => item.review.status !== "archived" && (args.all !== undefined || item.review.status === "review-needed") && !evidence[item.id]?.title && (evidence[item.id]?.tries ?? 0) < 3);

const clean = (text, max = 220) => (text ?? "").replace(/\s+/g, " ").trim().slice(0, max);
async function read(url) {
  const response = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140 Safari/537.36", "accept-language": "en" }, signal: AbortSignal.timeout(20_000) });
  return { status: response.status, url: response.url, html: (await response.text()).slice(0, 1_500_000) };
}

function facts(html, base) {
  const $ = load(html);
  const meta = (name) => $(`meta[name="${name}"], meta[property="${name}"]`).first().attr("content");
  const links = $("a[href]").toArray().map((node) => { try { return { href: new URL($(node).attr("href"), base).href, text: clean($(node).text(), 40) }; } catch { return null; } }).filter(Boolean);
  const repositories = {};
  for (const { href } of links) { const match = href.match(/^https?:\/\/(?:www\.)?github\.com\/([\w.-]+\/[\w.-]+)(?:[/?#]|$)/i); if (match && !/^(sponsors|orgs|features|topics|login)\//i.test(match[1])) repositories[match[1].replace(/\.git$/, "")] = (repositories[match[1].replace(/\.git$/, "")] ?? 0) + 1; }
  const copyright = $("footer").text().match(/(?:©|\(c\)|Copyright)[^|\n]{0,80}/i)?.[0] ?? $("body").text().match(/(?:©|Copyright ©)[^|\n]{0,80}/i)?.[0];
  $("script,style,noscript,svg,nav,header,footer").remove();
  return {
    title: clean($("title").first().text() || meta("og:title"), 140), description: clean(meta("description") || meta("og:description"), 260), site: clean(meta("og:site_name"), 60), author: clean(meta("author"), 60),
    copyright: clean(copyright, 90), repositories: Object.entries(repositories).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name]) => name),
    pricing: links.find(({ href, text }) => /\/(pricing|plans|premium|pro)\/?($|[?#])/i.test(href) || /^(pricing|plans)$/i.test(text))?.href ?? null, text: clean($("main").text() || $("body").text(), 320),
  };
}

const hosts = new Map();
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function worker() {
  while (queue.length && Date.now() < deadline) {
    const index = queue.findIndex((item) => (hosts.get(new URL(item.url).host) ?? 0) < PER_HOST);
    if (index < 0) { await pause(100); continue; }
    const [item] = queue.splice(index, 1);
    const host = new URL(item.url).host;
    hosts.set(host, (hosts.get(host) ?? 0) + 1);
    const entry = { url: item.url, tries: (evidence[item.id]?.tries ?? 0) + 1, checkedAt: new Date().toISOString() };
    try {
      const page = await read(item.url);
      Object.assign(entry, { status: page.status, finalUrl: page.url }, page.status === 200 ? facts(page.html, page.url) : {});
      if (entry.pricing) try { const plans = await read(entry.pricing); const $ = load(plans.html); $("script,style,noscript,svg,nav,header,footer").remove(); entry.pricingText = [...new Set(clean($("body").text(), 20_000).match(/[^.!?]{0,60}(?:\bfree\b|[$€£]\s?\d)[^.!?]{0,60}/gi) ?? [])].slice(0, 3).map((part) => clean(part, 130)); } catch { /* The page itself is still useful. */ }
    } catch (error) { entry.error = String(error?.cause?.code ?? error?.name); }
    evidence[item.id] = entry;
    hosts.set(host, hosts.get(host) - 1);
  }
}
await Promise.all(Array.from({ length: WORKERS }, worker));

fs.writeFileSync(args.out, `${JSON.stringify(evidence, null, 1)}\n`);
const read200 = Object.values(evidence).filter((item) => item.title).length;
console.log(`Evidence for ${read200} resources. ${queue.length} not tried yet, ${Object.keys(evidence).length - read200} could not be read.`);
