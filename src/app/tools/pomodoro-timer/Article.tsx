import type { ReactNode } from "react";

const USES: [string, string][] = [
  ["Studying", "Try Study 45 / 15 or Exam revision 30 / 5. Name the topic as your task, so your history shows what you covered."],
  ["Coding", "Deep work 50 / 10 leaves room to load a problem into your head. Code review 20 / 5 suits reading a pull request."],
  ["Writing", "Writing sprint 40 / 8 keeps drafting and editing apart. Write in one session and edit in the next."],
  ["Design", "Creative flow 90 / 20 gives long, quiet blocks for sketching, layout or editing."],
  ["Office work", "Admin batch 25 / 5 puts email, invoices and approvals into one block instead of all day."],
  ["Starting something small", "Low-friction 12 / 6 is for days when beginning is the hard part. One short session is enough."],
];

const QUESTIONS: [string, ReactNode][] = [
  ["What is the Pomodoro technique?", "You work on one thing for a set time, usually 25 minutes, then take a short break of about 5 minutes. After four focus sessions you take a longer break. The lengths are a starting point, not a rule."],
  ["Can I change the session lengths?", "Yes. Open Settings to set focus, short break and long break minutes, and how many sessions come before a long break. You can save your own presets. A session you have already started keeps its length."],
  ["What happens if I close or reload the page?", "Your timer, tasks, settings and history come back when you open the page again in the same browser. If a session finished while you were away, it is recorded once, at the time it ended. If you were not working, you can take it out."],
  ["Will I hear an alert if I am in another tab?", "Usually, yes, as long as the page stays open and you pressed Start in it. You can also turn on notifications. A closed page, a locked phone, battery saving or a do not disturb mode can stop or delay alerts, so do not rely on them for anything critical."],
  ["Can I use it in two tabs?", "Yes. Tabs in the same browser share one timer, so you can pause it from either, and each session is counted once. It does not sync between devices or browsers."],
  ["Where is my information kept?", "In this browser only. Nothing you type here is uploaded. Clearing your browser data removes it, so download a backup from Settings if you want to keep it. A shared cycle link holds only the session lengths."],
  ["How much history does it keep?", "Your latest 2,000 sessions. A session counts on the day it ended, using your device's current time zone. Skipped sessions are listed, but they do not add to your focus time or goal."],
];

const h2 = "mb-3 text-xl font-bold text-[var(--color-text-primary)]";
const h3 = "font-bold text-[var(--color-text-primary)]";

export default function PomodoroTimerArticle() {
  return (
    <div className="max-w-3xl space-y-8 text-base leading-7 text-[var(--color-text-secondary)]">
      <section>
        <h2 className={h2}>How to use it</h2>
        <ol className="list-decimal space-y-2 pl-6">
          <li>Press <strong>Start focus</strong>. The timer is ready with 25 minutes of focus and 5 minute breaks.</li>
          <li>Work on one thing until it ends. Add a task first if you want your history to show what you did.</li>
          <li>Take your break. Stand up, look away from the screen or get a drink.</li>
          <li>Repeat. A longer break comes after every four focus sessions, unless you change it.</li>
        </ol>
      </section>

      <section>
        <h2 className={h2}>Ways people can use it</h2>
        <dl className="grid gap-4 sm:grid-cols-2">
          {USES.map(([title, text]) => <div key={title}><dt className={h3}>{title}</dt><dd>{text}</dd></div>)}
        </dl>
        <p className="mt-4">Longer is not better by default. Choose the shortest session that fits the work, and go up from there if it feels comfortable. If a goal becomes a source of pressure, lower it or ignore it.</p>
      </section>

      <section>
        <h2 className={h2}>Questions</h2>
        <div className="space-y-5">
          {QUESTIONS.map(([question, answer]) => <div key={question}><h3 className={h3}>{question}</h3><p>{answer}</p></div>)}
        </div>
      </section>

      <section>
        <h2 className={h2}>How it keeps time</h2>
        <p>The timer stores the moment a session should end and works out the time left from your device&apos;s clock. That keeps it accurate when a browser slows down background tabs. If your device sleeps, that time still counts, because the session has a fixed end. If your device&apos;s clock is moved forward by hand, the timer treats that as time passing.</p>
      </section>
    </div>
  );
}
