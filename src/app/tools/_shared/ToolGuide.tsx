import { Card } from "@/components/ui/Card";

export function ToolGuide({ uses, steps, limits }: { uses: string[]; steps: string[]; limits: string }) {
  return (
    <div className="grid gap-8 text-[var(--color-text-secondary)]">
      <section aria-labelledby="tool-uses">
        <h2 id="tool-uses" className="mb-3 text-2xl font-bold text-[var(--color-text-primary)]">Common use cases</h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          {uses.map((use) => <Card key={use} as="li" variant="article" padding="sm">{use}</Card>)}
        </ul>
      </section>
      <section aria-labelledby="tool-steps">
        <h2 id="tool-steps" className="mb-3 text-2xl font-bold text-[var(--color-text-primary)]">How to use</h2>
        <ol className="list-decimal space-y-2 pl-6">
          {steps.map((step) => <li key={step}>{step}</li>)}
        </ol>
        <p className="mt-4">{limits}</p>
      </section>
    </div>
  );
}
