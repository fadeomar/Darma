"use client";

import dynamic from "next/dynamic";
import type { Lab } from "../schema";

// Split by type, so a guide loads only the lab it shows. All of them are still rendered on the server.
const WalkthroughLab = dynamic(() => import("./WalkthroughLab").then((module) => module.WalkthroughLab));
const PracticeLab = dynamic(() => import("./PracticeLab").then((module) => module.PracticeLab));
const SearchRaceLab = dynamic(() => import("./SearchRaceLab").then((module) => module.SearchRaceLab));
const TokenLab = dynamic(() => import("./TokenLab").then((module) => module.TokenLab));

export function LabBlock({ lab }: { lab: Lab }) {
  switch (lab.type) {
    case "walkthrough": return <WalkthroughLab id={lab.id} />;
    case "practice": return <PracticeLab id={lab.id} />;
    case "search-race": return <SearchRaceLab />;
    case "tokens": return <TokenLab />;
  }
}
