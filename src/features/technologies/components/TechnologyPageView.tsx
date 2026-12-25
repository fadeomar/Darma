import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowDown, ArrowRight, CheckCircle2, ChevronDown, ExternalLink, XCircle } from "lucide-react";
import { DetailHero, DetailSectionNav, type DetailSectionNavItem } from "@/components/details";
import { Badge, Card } from "@/components/ui";
import { getEditorialPage } from "@/features/editorial/catalog";
import { getLearningPath } from "@/features/learning-paths";
import { getTechCareersBySlugs } from "@/features/tech-careers";
import { getGlossaryTermsBySlugs } from "@/features/tech-glossary";
import { getPublicTools } from "@/features/tools/registry";
import { absoluteUrl } from "@/features/tools/seo";
import { getTechnologiesBySlugs, getTechnologyCategoryLabel } from "../catalog";
import type { Technology } from "../schema";
import { CodeExample } from "./CodeExample";
import { RichText } from "./RichText";

const sectionClass = "mx-auto max-w-[var(--container-wide)] scroll-mt-28 px-4 pb-12 sm:px-6 lg:px-8";
const h2Class = "text-2xl font-black tracking-[-0.03em] text-[var(--color-text-primary)] sm:text-3xl";
const bodyClass = "text-sm leading-7 text-[var(--color-text-secondary)]";
const linkCardClass = "block h-full rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-base)] p-4 transition hover:border-[var(--color-primary-border)] focus:outline-none focus-visible:shadow-[var(--focus-ring)]";
const detailsClass = "group rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-base)] open:border-[var(--color-primary-border)]";
const summaryClass = "flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-[var(--radius-lg)] px-5 py-4 text-base font-black text-[var(--color-text-primary)] focus-visible:shadow-[var(--focus-ring)] focus-visible:outline-none";

const REFERENCE_LABEL = { official: "Official", standards: "Standard", research: "Research", community: "Community" };

const formatDate = (value: string, month: "long" | "short" = "long") => new Intl.DateTimeFormat("en-GB", { year: "numeric", month, day: "numeric", timeZone: "UTC" }).format(new Date(value));

function MarkedList({ items, tone }: { items: string[]; tone: "good" | "careful" }) {
  const Icon = tone === "good" ? CheckCircle2 : XCircle;
  return <ul className="mt-4 space-y-3">{items.map((item) => <li key={item} className={`flex items-start gap-2 ${bodyClass}`}><Icon className={`mt-1.5 h-4 w-4 shrink-0 ${tone === "good" ? "text-[var(--color-success-text)]" : "text-[var(--color-warning-text)]"}`} aria-hidden /><span><RichText text={item} /></span></li>)}</ul>;
}

function Disclosure({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className={detailsClass}>
      <summary className={summaryClass}><span><RichText text={title} /></span><ChevronDown className="h-5 w-5 shrink-0 transition group-open:rotate-180 motion-reduce:transition-none" aria-hidden /></summary>
      <div className={`border-t border-[var(--color-border-subtle)] px-5 pb-5 pt-4 ${bodyClass}`}>{children}</div>
    </details>
  );
}

function RelatedGroup({ title, items }: { title: string; items: Array<{ href: string; label: string; text: string }> }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="text-lg font-black text-[var(--color-text-primary)]">{title}</h3>
      <ul className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{items.map((item) => <li key={item.href}><Link href={item.href} className={linkCardClass}><span className="block text-sm font-black text-[var(--color-text-primary)]">{item.label}</span><span className="mt-1 block text-sm leading-6 text-[var(--color-text-secondary)]">{item.text}</span></Link></li>)}</ul>
    </div>
  );
}

export function TechnologyPageView({ technology: item }: { technology: Technology }) {
  const url = absoluteUrl(`/technologies/${item.slug}`);
  const worksWith = getTechnologiesBySlugs(item.worksWith);
  const publicTools = getPublicTools();
  const tools = item.related.tools.flatMap(({ slug, why }) => { const tool = publicTools.find((candidate) => candidate.id === slug); return tool ? [{ href: tool.href, label: tool.title, text: why }] : []; });
  const guides = item.related.editorial.flatMap((slug) => { const page = getEditorialPage(slug); return page ? [{ href: `/${page.kind === "guide" ? "guides" : "comparisons"}/${page.slug}`, label: page.shortTitle, text: page.summary }] : []; });
  const paths = item.related.paths.flatMap((slug) => { const path = getLearningPath(slug); return path ? [{ href: `/learning-paths/${path.slug}`, label: path.title, text: path.summary }] : []; });
  const careers = getTechCareersBySlugs(item.related.careers).map((career) => ({ href: `/tech-careers/${career.slug}`, label: career.title, text: career.summary }));
  const terms = getGlossaryTermsBySlugs(item.related.terms);
  const hasRelated = Boolean(tools.length || guides.length || paths.length || careers.length || terms.length);
  const reviewed = item.review.status === "maintainer-reviewed";
  const reviewLabel = reviewed ? "Reviewed by a maintainer" : "Sources checked";

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TechArticle",
        "@id": `${url}#article`,
        headline: item.seo.title,
        description: item.summary,
        url,
        mainEntityOfPage: url,
        datePublished: item.publishedAt,
        dateModified: item.updatedAt,
        inLanguage: "en-GB",
        about: { "@type": "Thing", name: item.name, sameAs: item.references[0].url },
        author: { "@type": "Organization", name: "Darma", url: absoluteUrl("/about") },
        publisher: { "@type": "Organization", name: "Darma", url: absoluteUrl("/") },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Tech Atlas", item: absoluteUrl("/tech-atlas") },
          { "@type": "ListItem", position: 2, name: "Technologies", item: absoluteUrl("/technologies") },
          { "@type": "ListItem", position: 3, name: item.name, item: url },
        ],
      },
    ],
  };

  return (
    <div className="pb-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className="mx-auto max-w-[var(--container-wide)] px-4 pt-6 sm:px-6 lg:px-8">
        <ol className="flex flex-wrap items-center gap-2 text-sm text-[var(--color-text-secondary)]">
          <li><Link href="/tech-atlas" className="underline-offset-4 hover:underline">Tech Atlas</Link></li>
          <li aria-hidden>/</li>
          <li><Link href="/technologies" className="underline-offset-4 hover:underline">Technologies</Link></li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="font-semibold text-[var(--color-text-primary)]">{item.name}</li>
        </ol>
      </nav>

      <DetailHero
        variant="guide"
        backHref="/technologies"
        backLabel="All technologies"
        eyebrow={getTechnologyCategoryLabel(item.category)}
        badges={[{ label: item.kind, tone: "soft" }, { label: reviewLabel, tone: reviewed ? "success" : "outline" }]}
        title={item.name}
        description={item.summary}
        metrics={[
          { value: item.examples.length, label: item.examples.length === 1 ? "code example" : "code examples" },
          { value: item.gettingStarted.length, label: "first steps" },
          { value: item.alternatives.length, label: "alternatives" },
          { value: item.references.length, label: "sources" },
        ]}
        actions={[
          { href: "#fit", label: "Is it right for me?", tone: "primary" },
          { href: "#get-started", label: "Get started", tone: "secondary" },
        ]}
        signals={[
          { label: "Version checked", value: item.version.checked },
          { label: "Last checked", value: formatDate(item.review.lastReviewed, "short") },
        ]}
        asideTitle="Common uses"
        asideItems={item.useCases}
      />

      <DetailSectionNav
        items={[
          { id: "overview", label: "Overview" },
          { id: "how-it-works", label: "How it works" },
          { id: "fit", label: "When to use it" },
          { id: "get-started", label: "Get started" },
          { id: "examples", label: "Examples" },
          { id: "mistakes", label: "Common mistakes" },
          { id: "alternatives", label: "Alternatives" },
          { id: "checklist", label: "Checklist" },
          { id: "questions", label: "Questions" },
          ...(hasRelated ? [{ id: "related", label: "Related" }] : []),
          { id: "sources", label: "Sources" },
        ] satisfies DetailSectionNavItem[]}
        label={`${item.name} sections`}
      />

      <section id="overview" className={`${sectionClass} pt-10`}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,380px)]">
          <div>
            <h2 className={h2Class}>What {item.name} is</h2>
            <div className="mt-4 max-w-3xl space-y-4 text-base leading-8 text-[var(--color-text-secondary)]">{item.overview.map((text) => <p key={text}><RichText text={text} /></p>)}</div>
            <h3 className="mt-7 text-xl font-black text-[var(--color-text-primary)]">The problem it solves</h3>
            <p className="mt-3 max-w-3xl text-base leading-8 text-[var(--color-text-secondary)]">{item.problem}</p>
          </div>
          <Card padding="lg" className="self-start">
            <h3 className="text-lg font-black text-[var(--color-text-primary)]">Versions and support</h3>
            <p className="mt-2 text-sm font-bold text-[var(--color-text-primary)]">Checked: {item.version.checked}</p>
            <p className={`mt-2 ${bodyClass}`}><RichText text={item.version.text} /></p>
            <a href={item.version.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-[var(--color-primary-text-strong)] underline underline-offset-4">Check the current version<ExternalLink className="h-4 w-4" aria-hidden /><span className="sr-only">(opens in a new tab)</span></a>
          </Card>
        </div>
      </section>

      <section id="how-it-works" className={sectionClass}>
        <h2 className={h2Class}>How it works</h2>
        <p className="mt-3 max-w-3xl text-base leading-8 text-[var(--color-text-secondary)]">{item.howItWorks.intro}</p>
        <ol className="mt-6 flex flex-col gap-2 lg:flex-row lg:items-stretch">
          {item.howItWorks.steps.map((step, index) => (
            <li key={step.title} className="flex min-w-0 flex-1 flex-col gap-2 lg:flex-row lg:items-center">
              <div className="h-full w-full rounded-[var(--radius-lg)] border-2 border-[var(--color-primary-border)] bg-[var(--color-surface-base)] p-4">
                <span className="font-mono text-xs font-black text-[var(--color-primary-text-strong)]" aria-hidden>{index + 1}</span>
                <h3 className="mt-1 text-base font-black text-[var(--color-text-primary)]">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--color-text-secondary)]"><RichText text={step.text} /></p>
              </div>
              {index < item.howItWorks.steps.length - 1 ? <><ArrowDown className="mx-auto h-5 w-5 shrink-0 text-[var(--color-primary-text-strong)] lg:hidden" aria-hidden /><ArrowRight className="hidden h-5 w-5 shrink-0 text-[var(--color-primary-text-strong)] lg:block" aria-hidden /></> : null}
            </li>
          ))}
        </ol>
      </section>

      <section id="fit" className={sectionClass}>
        <h2 className={h2Class}>When to use it, and when not to</h2>
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <Card padding="lg" className="border-[var(--color-success-border)]"><h3 className="text-xl font-black text-[var(--color-text-primary)]">Choose it when</h3><MarkedList items={item.useWhen} tone="good" /></Card>
          <Card padding="lg" className="border-[var(--color-warning-border)]"><h3 className="text-xl font-black text-[var(--color-text-primary)]">Look elsewhere when</h3><MarkedList items={item.avoidWhen} tone="careful" /></Card>
          <Card padding="lg"><h3 className="text-xl font-black text-[var(--color-text-primary)]">What it does well</h3><MarkedList items={item.strengths} tone="good" /></Card>
          <Card padding="lg"><h3 className="text-xl font-black text-[var(--color-text-primary)]">What it costs you</h3><MarkedList items={item.limitations} tone="careful" /></Card>
        </div>
      </section>

      <section id="get-started" className={sectionClass}>
        <h2 className={h2Class}>Get started</h2>
        <ol className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
          {item.gettingStarted.map((step, index) => (
            <li key={step.title}><Card padding="lg" className="h-full">
              <h3 className="text-base font-black text-[var(--color-text-primary)]">{index + 1}. {step.title}</h3>
              <p className={`mt-2 ${bodyClass}`}><RichText text={step.text} /></p>
              {step.command ? <pre tabIndex={0} role="region" aria-label={`Command: ${step.title}`} className="mt-3 overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] p-3 text-sm text-[var(--color-text-primary)] focus-visible:shadow-[var(--focus-ring)] focus-visible:outline-none"><code>{step.command}</code></pre> : null}
            </Card></li>
          ))}
        </ol>
      </section>

      <section id="examples" className={sectionClass}>
        <h2 className={h2Class}>Practical examples</h2>
        <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5">{item.examples.map((example) => <CodeExample key={example.id} example={example} />)}</div>
      </section>

      <section id="mistakes" className={sectionClass}>
        <h2 className={h2Class}>Common mistakes and how to avoid them</h2>
        <div className="mt-5 space-y-3">{item.mistakes.map((entry) => <Disclosure key={entry.mistake} title={entry.mistake}><p className="max-w-3xl"><RichText text={entry.fix} /></p></Disclosure>)}</div>
      </section>

      <section id="alternatives" className={sectionClass}>
        <h2 className={h2Class}>Alternatives and what it works with</h2>
        <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
          <Card padding="lg">
            <h3 className="text-xl font-black text-[var(--color-text-primary)]">Consider instead</h3>
            <dl className="mt-4 space-y-4">{item.alternatives.map((entry) => <div key={entry.name} className="border-l-2 border-[var(--color-primary-border)] pl-4"><dt className="text-sm font-black text-[var(--color-text-primary)]">{entry.slug ? <Link href={`/technologies/${entry.slug}`} className="underline underline-offset-4">{entry.name}</Link> : entry.name}</dt><dd className={`mt-1 ${bodyClass}`}>{entry.when}</dd></div>)}</dl>
          </Card>
          <Card padding="lg">
            <h3 className="text-xl font-black text-[var(--color-text-primary)]">Often used with {item.name}</h3>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">{worksWith.map((entry) => <li key={entry.slug}><Link href={`/technologies/${entry.slug}`} className={linkCardClass}><span className="block text-sm font-black text-[var(--color-text-primary)]">{entry.name}</span><span className="mt-1 block text-sm text-[var(--color-text-secondary)]">{entry.kind}</span></Link></li>)}</ul>
          </Card>
        </div>
      </section>

      <section id="checklist" className={sectionClass}>
        <Card padding="lg" className="border-[var(--color-primary-border)]">
          <h2 className={h2Class}>Before you rely on it</h2>
          <ul className="mt-5 grid gap-x-8 gap-y-3 md:grid-cols-2">{item.checklist.map((entry) => <li key={entry} className={`flex items-start gap-3 ${bodyClass}`}><span className="mt-1.5 h-4 w-4 shrink-0 rounded border-2 border-[var(--color-border-strong)]" aria-hidden /><span><RichText text={entry} /></span></li>)}</ul>
        </Card>
      </section>

      <section id="questions" className={sectionClass}>
        <h2 className={h2Class}>Questions people ask</h2>
        <div className="mt-5 space-y-3">{item.faqs.map((entry) => <Disclosure key={entry.question} title={entry.question}><p className="max-w-3xl"><RichText text={entry.answer} /></p></Disclosure>)}</div>
      </section>

      {hasRelated ? (
        <section id="related" className={sectionClass}>
          <h2 className={h2Class}>Keep going in Darma</h2>
          <div className="mt-5 space-y-7">
            <RelatedGroup title="Guides and comparisons" items={guides} />
            <RelatedGroup title="Tools you can use now" items={tools} />
            <RelatedGroup title="Learning paths" items={paths} />
            <RelatedGroup title="Careers that use it" items={careers} />
            {terms.length ? <div><h3 className="text-lg font-black text-[var(--color-text-primary)]">Terms to know</h3><ul className="mt-3 flex flex-wrap gap-2">{terms.map((term) => <li key={term.slug}><Link href={`/tech-glossary#${term.slug}`} className="inline-flex min-h-10 items-center rounded-[var(--radius-full)] border border-[var(--color-border-default)] bg-[var(--color-surface-base)] px-4 text-sm font-semibold text-[var(--color-text-secondary)] transition hover:border-[var(--color-primary-border)] hover:text-[var(--color-primary-text-strong)]">{term.term}</Link></li>)}</ul></div> : null}
          </div>
        </section>
      ) : null}

      <section id="sources" className={sectionClass}>
        <Card padding="lg">
          <h2 className={h2Class}>Sources and review</h2>
          <p className={`mt-3 max-w-3xl ${bodyClass}`}>
            {reviewed ? "A maintainer has reviewed this page." : "The facts on this page were checked against the sources below. A second person has not reviewed it yet."} Last checked on <time dateTime={item.review.lastReviewed}>{formatDate(item.review.lastReviewed)}</time>. Next check due by <time dateTime={item.review.nextReviewBy}>{formatDate(item.review.nextReviewBy)}</time>. <Link href="/contribute" className="font-bold text-[var(--color-primary-text-strong)] underline underline-offset-4">Tell us if something is wrong</Link>.
          </p>
          <ul className="mt-5 grid gap-3 md:grid-cols-2">{item.references.map((reference) => <li key={reference.url}><a href={reference.url} target="_blank" rel="noopener noreferrer" className={`${linkCardClass} flex items-center justify-between gap-3`}><span><span className="block text-sm font-bold text-[var(--color-text-primary)]">{reference.name}</span><Badge variant="outline" className="mt-2">{REFERENCE_LABEL[reference.type]}</Badge></span><ExternalLink className="h-4 w-4 shrink-0" aria-hidden /><span className="sr-only">(opens in a new tab)</span></a></li>)}</ul>
        </Card>
      </section>
    </div>
  );
}
