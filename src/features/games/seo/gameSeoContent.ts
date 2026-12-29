/**
 * Optional search and sharing content, keyed by game slug.
 *
 * Kept apart from the registry on purpose: registry entries are serialised to
 * the client on every game listing, and none of this is needed there.
 */

export type GameGuideSection = {
  title: string;
  paragraphs?: string[];
  list?: string[];
};

export type GameSeoContent = {
  /** 1200x630 image of the real game, under public/. */
  socialImage: { src: string; width: number; height: number; alt: string };
  /** Visible on the game page, below the player. */
  guide: GameGuideSection[];
  /** ISO date of the last meaningful change to the page. */
  updatedAt: string;
};

const GAME_SEO_CONTENT: Record<string, GameSeoContent> = {
  "endless-runner": {
    socialImage: {
      src: "/games/endless-runner/social.jpg",
      width: 1200,
      height: 630,
      alt: "Endless Runner: a fox explorer jumps a rock on a forest trail, following a curve of coins.",
    },
    updatedAt: "2026-12-29",
    // EndlessRunnerDetail has its own controls and rules sections.
    guide: [],
  },
  "bridge-master": {
    socialImage: {
      src: "/games/bridge-master/social.jpg",
      width: 1200,
      height: 630,
      alt: "Bridge Master: an explorer crosses a wooden bridge between two stone platforms in a misty valley.",
    },
    updatedAt: "2026-12-24",
    guide: [
      {
        title: "What is Bridge Master?",
        paragraphs: [
          "Bridge Master is a free online stick bridge game about timing and precision. Each turn asks one question: how long should the bridge be? There are no levels to unlock and no time limit, so you can stop after one crossing or keep going for a higher score.",
          "It runs in your browser. There is nothing to download and no account to create.",
        ],
      },
      {
        title: "How the bridge works",
        list: [
          "The bridge grows at a steady speed for as long as you hold.",
          "When you release, it drops flat and your explorer walks across.",
          "If the end rests on the next platform, you cross and the next gap appears.",
          "If it is too short or too long, your explorer falls and the round ends.",
        ],
      },
      {
        title: "Scoring and best score",
        list: [
          "A safe crossing scores 1 point.",
          "Landing the end of the bridge on the gold mark is a perfect crossing and scores 2 points.",
          "Platforms and the gold mark get narrower until you reach 30 points, then stay at that size.",
          "Early platforms are the widest, so they are the best place to practise perfect crossings.",
          "Your best score is saved in this browser only.",
        ],
      },
      {
        title: "Controls on mobile and desktop",
        list: [
          "Phone or tablet: press and hold the scene, then lift your finger.",
          "Mouse: hold the left button, then let go.",
          "Keyboard: hold Space or the Up arrow, then let go. Enter starts a round and P pauses.",
          "If holding is difficult, open Settings and choose “Tap to start, tap to stop”.",
        ],
      },
    ],
  },
};

export function getGameSeoContent(slug: string): GameSeoContent | undefined {
  return GAME_SEO_CONTENT[slug];
}
