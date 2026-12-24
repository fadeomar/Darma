import type { ReactNode } from "react";
import { CheckCircle2, Expand, Gamepad2, Play, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui";
import type { GameDefinition } from "../domain/game";
import { GameThumbnail } from "./GameThumbnail";
import { GameExperienceFrame } from "../engine/GameExperienceFrame";
import { ReactionTimerPro } from "../playables/reaction-timer";
import { TetrisGame } from "../playables/tetris";
import { ChessMiniGame } from "../playables/chess-mini";
import { FloppyBirdGame } from "../playables/floppy-bird";
import { BridgeMasterGame } from "../playables/bridge-master";
import { MathSprintGame } from "../playables/math-sprint";
import { ColorBrainRushGame } from "../playables/color-brain-rush";
import { ColorSwitchGame } from "../playables/color-switch";
import { MinesweeperGame } from "../playables/minesweeper";
import { SudokuMiniGame } from "../playables/sudoku-mini";
import { SnakeGame } from "../playables/snake";
import { TicTacToeGame } from "../playables/tic-tac-toe";
import { ConnectFourGame } from "../playables/connect-four";
import { DotConnectGame } from "../playables/dot-connect";
import { MemoryCardsGame } from "../playables/memory-cards";
import { WordMatchGame } from "../playables/word-match";
import { TypingSpeedGame } from "../playables/typing-speed";
import { StaticGameEmbed } from "../playables/static-embed";
import { PacmanCanvasGame } from "../playables/pacman-canvas";
import { EndlessRunnerGame } from "../playables/endless-runner";
import { NeonCoreDefenseGame } from "../playables/neon-core-defense";

/**
 * Polished player area. Real game components can be lazy-loaded later and passed
 * as `children`; until then this shell still feels intentional and useful.
 */
function GamePlayerContent({
  game,
  children,
}: {
  game: GameDefinition;
  children?: ReactNode;
}) {

  if (game.slug === "gridland") {
    return (
      <StaticGameEmbed
        game={game}
        src="/darma-games/gridland/index.html"
        minHeight={760}
        variant="immersive"
        bridge={{
          source: "darma-gridland-runtime",
          gameId: "gridland",
          version: 1,
        }}
        focusHint="Match tiles to gather resources by day and survive at night. The original game menu controls sound, saves, and import/export."
      />
    );
  }

  if (game.slug === "2048") {
    return (
      <StaticGameEmbed
        game={game}
        src="/darma-games/2048/index.html"
        minHeight={640}
        focusHint="Use arrow keys on desktop, or swipe inside the board on touch devices. Click inside the game first if the keyboard does not respond."
      />
    );
  }

  if (game.slug === "hextris") {
    return (
      <StaticGameEmbed
        game={game}
        src="/darma-games/hextris/index.html"
        minHeight={700}
        focusHint="Use Left/Right or A/D to rotate the hexagon. On mobile, swipe or tap inside the game after it loads."
      />
    );
  }

  if (game.slug === "snake") {
    return <SnakeGame game={game} />;
  }

  if (game.slug === "tic-tac-toe") {
    return <TicTacToeGame game={game} />;
  }

  if (game.slug === "connect-four") {
    return <ConnectFourGame game={game} />;
  }

  if (game.slug === "dot-connect") {
    return <DotConnectGame game={game} />;
  }

  if (game.slug === "memory-cards") {
    return <MemoryCardsGame game={game} />;
  }

  if (game.slug === "word-match") {
    return <WordMatchGame game={game} />;
  }

  if (game.slug === "typing-speed") {
    return <TypingSpeedGame game={game} />;
  }

  if (game.slug === "reaction-timer") {
    return <ReactionTimerPro game={game} />;
  }

  if (game.slug === "tetris") {
    return <TetrisGame game={game} />;
  }

  if (game.slug === "chess-mini") {
    return <ChessMiniGame game={game} />;
  }

  if (game.slug === "bridge-master") {
    return <BridgeMasterGame game={game} />;
  }

  if (game.slug === "floppy-bird") {
    return <FloppyBirdGame game={game} />;
  }

  if (game.slug === "math-sprint") {
    return <MathSprintGame game={game} />;
  }

  if (game.slug === "color-brain-rush") {
    return <ColorBrainRushGame game={game} />;
  }

  if (game.slug === "color-switch") {
    return <ColorSwitchGame game={game} />;
  }

  if (game.slug === "minesweeper") {
    return <MinesweeperGame game={game} />;
  }

  if (game.slug === "sudoku-mini") {
    return <SudokuMiniGame game={game} />;
  }

  if (game.slug === "pacman-canvas") {
    return <PacmanCanvasGame game={game} />;
  }

  if (game.slug === "endless-runner") {
    return <EndlessRunnerGame game={game} />;
  }

  if (game.slug === "neon-core-defense") {
    return <NeonCoreDefenseGame game={game} />;
  }

  return (
    <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-overlay)] shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-subtle)] px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <p className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-[var(--color-text-tertiary)]">
            Browser player
          </p>
          <h2 className="truncate text-base font-black tracking-[-0.02em] text-[var(--color-text-primary)]">
            {game.title}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="soft">No signup</Badge>
          <Badge variant="outline">Browser-only</Badge>
        </div>
      </div>

      {children ? (
        children
      ) : (
        <div className="relative">
          <GameThumbnail game={game} aspect="4/3" size="lg" className="min-h-[320px] opacity-95 sm:min-h-[420px]" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-black/35 to-black/65" />
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
            <span className="inline-flex h-16 w-16 items-center justify-center rounded-[var(--radius-full)] border border-white/35 bg-white/20 text-white shadow-2xl backdrop-blur-md">
              <Gamepad2 className="h-8 w-8" aria-hidden />
            </span>
            <div className="mt-4 max-w-md">
              <p className="text-2xl font-black tracking-[-0.03em] text-white">Ready for the playable build</p>
              <p className="mt-2 text-sm leading-6 text-white/85">
                This dedicated player shell is prepared for a lazy-loaded game component. The catalog stays fast while the playable version can be mounted here later.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-full)] border border-white/25 bg-white/15 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-md">
                <Play className="h-3.5 w-3.5" aria-hidden />
                Play area
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-full)] border border-white/25 bg-white/15 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-md">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                Privacy-first
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-full)] border border-white/25 bg-white/15 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-md">
                <Expand className="h-3.5 w-3.5" aria-hidden />
                Responsive shell
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-2 border-t border-[var(--color-border-subtle)] bg-[var(--color-surface-base)] px-4 py-3 text-xs font-semibold text-[var(--color-text-secondary)] sm:grid-cols-3 sm:px-5">
        <span className="inline-flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-[var(--color-primary-text-strong)]" aria-hidden />
          No account required
        </span>
        <span className="inline-flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-[var(--color-primary-text-strong)]" aria-hidden />
          Lightweight by default
        </span>
        <span className="inline-flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-[var(--color-primary-text-strong)]" aria-hidden />
          Playable shell ready
        </span>
      </div>
    </div>
  );
}


export function GamePlayerShell({
  game,
  children,
}: {
  game: GameDefinition;
  children?: ReactNode;
}) {
  return (
    <GameExperienceFrame game={game}>
      <GamePlayerContent game={game}>{children}</GamePlayerContent>
    </GameExperienceFrame>
  );
}
