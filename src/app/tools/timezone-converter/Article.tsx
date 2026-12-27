import type { ReactNode } from "react";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-3 text-xl font-bold text-[var(--color-text-primary)]">{title}</h3>
      {children}
    </section>
  );
}

function Code({ children }: { children: ReactNode }) {
  return <code className="break-words rounded bg-[var(--color-surface-subtle)] px-1.5 py-0.5 font-mono text-xs">{children}</code>;
}

export default function TimezoneConverterArticle() {
  return (
    <div className="space-y-7 text-sm leading-7 text-[var(--color-text-secondary)]">
      <Section title="How to use the studio">
        <ol className="list-decimal space-y-2 pl-5">
          <li>Set a date, a local time and the city it belongs to. Choose Now for the current moment.</li>
          <li>Add the cities you want to compare. Search by city, country or a time-zone name such as <Code>Asia/Gaza</Code>.</li>
          <li>Read the local time in each city. If the date differs from yours, it is marked as a day earlier or later.</li>
          <li>For a meeting, set its length and working hours, then open Find meeting times and choose a suggestion.</li>
          <li>Open Share &amp; export for a calendar event, spreadsheet, report or ZIP.</li>
        </ol>
      </Section>

      <Section title="Find a time that suits more people">
        <p>
          The studio checks whether the whole meeting falls within working hours in each city, then ranks nearby times. You can
          search 2 to 24 hours either side of your chosen time, every 15, 30 or 60 minutes. Give a city its own hours if its team works a
          different day. For a night shift, set an end time that is earlier than the start.
        </p>
        <p className="mt-3">
          When no time suits everyone, compare who would be outside their hours in each suggestion. Taking turns with the awkward time is often fairer
          than always asking the same people.
        </p>
      </Section>

      <Section title="When the clocks change">
        <p>
          When clocks go forward, some local times never happen. When they go back, some happen twice. The studio tells you
          when a time does not exist, and asks you to choose the earlier or later one when it occurs twice. You cannot copy or export the meeting until you have chosen.
          A meeting that runs through a clock change shows the UTC offset at its start and end.
        </p>
      </Section>

      <Section title="Convert a whole schedule">
        <p>
          Paste one event per line as <Code>Label | YYYY-MM-DD HH:mm Area/City</Code>, or paste label, date and time, and zone columns from a
          spreadsheet. Open an event to see its time in every city. Lines that cannot be read stay in the list with the reason.
        </p>
        <p className="mt-3">
          If an event&apos;s time occurs twice, the earlier one is used until you choose. You can also add the word <Code>earlier</Code> or <Code>later</Code> to
          the end of the line. Schedules longer than 500 events are split into parts, and each part is exported on its own.
        </p>
      </Section>

      <Section title="Files you can download">
        <ul className="list-disc space-y-1 pl-5">
          <li>ICS calendar event, which shows each person the time in their own zone.</li>
          <li>CSV files for the city comparison and the converted schedule.</li>
          <li>Markdown report and JSON audit of the plan, results and checks.</li>
          <li>JavaScript example for developers.</li>
          <li>ZIP with all of the above.</li>
        </ul>
      </Section>

      <Section title="Accuracy and privacy">
        <p>
          Your dates, titles and schedules are processed in your browser and are not uploaded. Results use the time-zone data built into
          your browser. Governments sometimes change clock rules at short notice, so check important future times again nearer the date.
          Working hours are a guide and do not show whether someone is free.
        </p>
      </Section>
    </div>
  );
}
