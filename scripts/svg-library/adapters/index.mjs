import { openGit } from "./git.mjs";
import { openIconify } from "./iconify.mjs";
import { openNpm } from "./npm.mjs";
import { openPatternMonster } from "./pattern-monster.mjs";

/**
 * An adapter opens a source and returns:
 *   list(variant)  items as { path, sourceUrl, load(), loadStill?(), sourceName?, title?, tags?, categories?, blobSha? }
 *   read(path)     a file next to the artwork, such as the licence
 *   provenance     fields that every item from this source shares
 */
export const ADAPTERS = { git: openGit, npm: openNpm, iconify: openIconify, "pattern-monster": openPatternMonster };
export const openSource = (source, options) => ADAPTERS[source.adapter ?? source.sourceType](source, options);
