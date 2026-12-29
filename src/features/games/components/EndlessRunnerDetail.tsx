import Link from "next/link";
import {
  ArrowDown,
  ChevronRight,
  Gamepad2,
  Heart,
  Keyboard,
  MonitorSmartphone,
  Pause,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Card } from "@/components/ui";
import type { GameDefinition } from "../domain/game";
import { FavoriteGameButton } from "./FavoriteGameButton";
import { GamePlayerShell } from "./GamePlayerShell";
import { RelatedGames } from "./RelatedGames";

function ActionRow({
  icon: Icon,
  title,
  shortcut,
  children,
}: {
  icon: LucideIcon;
  title: string;
  shortcut: string;
  children: React.ReactNode;
}) {
  return (
    <li className="grid gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-base)] p-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-primary-soft)] text-[var(--color-primary-text-strong)]">
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-black text-[var(--color-text-primary)]">{title}</p>
        <p className="mt-0.5 text-xs leading-5 text-[var(--color-text-secondary)]">{children}</p>
      </div>
      <kbd className="w-fit rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] px-2 py-1 font-mono text-xs font-black uppercase tracking-[0.08em] text-[var(--color-text-secondary)] shadow-[var(--shadow-xs)]">
        {shortcut}
      </kbd>
    </li>
  );
}

function RuleItem({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-base)] text-[var(--color-primary-text-strong)]">
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <div>
        <p className="text-sm font-black text-[var(--color-text-primary)]">{title}</p>
        <p className="mt-1 text-sm leading-6 text-[var(--color-text-secondary)]">{children}</p>
      </div>
    </li>
  );
}

export function EndlessRunnerDetail({ game, allGames }: { game: GameDefinition; allGames: GameDefinition[] }) {
  return (
    <div className="game-page-shell runner-page mx-auto w-full max-w-[1520px] px-3 py-6 sm:px-5 sm:py-8 lg:px-7">
      <nav aria-label="Breadcrumb" className="mb-4">
        <ol className="flex flex-wrap items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-[0.08em] text-[var(--color-text-tertiary)]">
          <li>
            <Link
              href="/games"
              className="rounded-[var(--radius-sm)] transition hover:text-[var(--color-text-primary)] focus:outline-none focus-visible:shadow-[var(--focus-ring)]"
            >
              Games
            </Link>
          </li>
          <ChevronRight className="h-3 w-3" aria-hidden />
          <li aria-current="page" className="text-[var(--color-text-secondary)]">
            {game.title}
          </li>
        </ol>
      </nav>

      <header className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-black tracking-[-0.04em] text-[var(--color-text-primary)] sm:text-4xl">{game.title}</h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--color-text-secondary)] sm:text-base">
            Jump what is on the ground, slide under what hangs or flies. Three lives, no account.
          </p>
        </div>
        <FavoriteGameButton game={game} className="min-h-11 px-5 text-base" />
      </header>

      <section id="player" className="scroll-mt-24" aria-label="Play Endless Runner">
        <GamePlayerShell game={game} />
      </section>

      <section className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]" aria-label="Endless Runner guide">
        <Card as="article" variant="default" padding="lg">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-xs font-black uppercase tracking-[0.12em] text-[var(--color-primary-text-strong)]">Controls</p>
              <h2 className="mt-1 text-xl font-black tracking-[-0.03em] text-[var(--color-text-primary)]">Choose the right move</h2>
            </div>
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-primary-soft)] text-[var(--color-primary-text-strong)]">
              <Keyboard className="h-5 w-5" aria-hidden />
            </span>
          </div>
          <ul className="mt-4 grid gap-2">
            <ActionRow icon={Zap} title="Jump" shortcut="Space / ↑ / W">
              Clears rocks, crates, stakes and logs. A press just before landing still counts.
            </ActionRow>
            <ActionRow icon={ArrowDown} title="Slide" shortcut="↓ / S">
              Passes under birds and hanging branches. Tap for a short slide or hold for up to a second.
            </ActionRow>
            <ActionRow icon={ArrowDown} title="Fast-fall" shortcut="↓ / S in air">
              Lands you sooner. Keep holding to go straight into a slide.
            </ActionRow>
            <ActionRow icon={Pause} title="Pause" shortcut="P / Esc">
              Freezes everything, even in mid-jump. Leaving the tab pauses the run for you.
            </ActionRow>
          </ul>
        </Card>

        <Card as="article" variant="default" padding="lg">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-xs font-black uppercase tracking-[0.12em] text-[var(--color-primary-text-strong)]">Run rules</p>
              <h2 className="mt-1 text-xl font-black tracking-[-0.03em] text-[var(--color-text-primary)]">How a run works</h2>
            </div>
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-primary-soft)] text-[var(--color-primary-text-strong)]">
              <Trophy className="h-5 w-5" aria-hidden />
            </span>
          </div>
          <ul className="mt-5 space-y-5">
            <RuleItem icon={Heart} title="Three lives">
              A hit costs one life and gives you a shield for a second and a half.
            </RuleItem>
            <RuleItem icon={Sparkles} title="Score">
              One point per metre, 25 for each coin and 50 for every 250 metres. They always add up.
            </RuleItem>
            <RuleItem icon={Target} title="Speed">
              It rises in steps and stops rising after two and a half minutes. There is always room to land before the next move.
            </RuleItem>
            <RuleItem icon={RotateCcw} title="Instant retry">
              Run again straight away. Your best score and last five runs stay in this browser.
            </RuleItem>
          </ul>
        </Card>
      </section>

      <details className="runner-more-details mt-5 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-overlay)] shadow-[var(--shadow-xs)]">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left focus:outline-none focus-visible:shadow-[var(--focus-ring)] sm:px-6">
          <span>
            <span className="font-mono text-xs font-black uppercase tracking-[0.12em] text-[var(--color-primary-text-strong)]">More</span>
            <span className="mt-1 block text-base font-black text-[var(--color-text-primary)]">About, devices and privacy</span>
          </span>
          <span className="runner-details-chevron inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface-base)] text-[var(--color-text-secondary)]">
            <ChevronRight className="h-4 w-4" aria-hidden />
          </span>
        </summary>
        <div className="grid gap-5 border-t border-[var(--color-border-subtle)] p-5 sm:p-6 lg:grid-cols-3">
          <div>
            <div className="flex items-center gap-2">
              <Gamepad2 className="h-4 w-4 text-[var(--color-primary-text-strong)]" aria-hidden />
              <h3 className="text-sm font-black text-[var(--color-text-primary)]">About the game</h3>
            </div>
            <p className="mt-2 text-sm leading-6 text-[var(--color-text-secondary)]">{game.longDescription}</p>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <MonitorSmartphone className="h-4 w-4 text-[var(--color-primary-text-strong)]" aria-hidden />
              <h3 className="text-sm font-black text-[var(--color-text-primary)]">Best experience</h3>
            </div>
            <p className="mt-2 text-sm leading-6 text-[var(--color-text-secondary)]">
              Use a keyboard on a computer, or the Jump and Slide buttons on a touch screen. On a phone, turning it sideways gives a bigger view. Fullscreen is in the bar above the game where the browser supports it.
            </p>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--color-primary-text-strong)]" aria-hidden />
              <h3 className="text-sm font-black text-[var(--color-text-primary)]">Private by default</h3>
            </div>
            <p className="mt-2 text-sm leading-6 text-[var(--color-text-secondary)]">{game.privacyNote}</p>
          </div>
        </div>
      </details>

      <div className="mt-9">
        <RelatedGames base={game} all={allGames} />
      </div>
    </div>
  );
}
