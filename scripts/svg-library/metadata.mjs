/** Reads names, tags and categories from the files each source ships next to its artwork. */
import { basename } from "node:path";

const cleanList = (text = "") => text.replace(/["'[\]]/g, "").split(",").map((tag) => tag.trim()).filter(Boolean);
const spaced = (text) => text.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();

export const READERS = {
  none: () => () => ({}),
  tabler: (opened) => ({ name }) => {
    const path = `icons/outline/${name}.svg`;
    const text = opened.exists(path) ? opened.read(path).toString("utf8") : "";
    return { tags: cleanList(text.match(/^tags: \[([^\]]*)\]/m)?.[1]), categories: cleanList(text.match(/^category: (.*)$/m)?.[1]) };
  },
  lucide(opened) {
    const load = (name) => (opened.exists(`icons/${name}.json`) ? JSON.parse(opened.read(`icons/${name}.json`)) : {});
    const categories = (name, seen = new Set()) => (seen.has(name) ? [] : (seen.add(name), (load(name).categories ?? []).flatMap((value) => (value.startsWith("$extends:") ? categories(value.slice(9), seen) : [value]))));
    return ({ name }) => {
      const item = load(name);
      return { tags: item.tags ?? [], categories: categories(name), deprecated: item.deprecated === true, names: (item.aliases ?? []).map((alias) => alias.name ?? alias) };
    };
  },
  phosphor(opened) {
    const items = new Map(opened.read("src/icons.ts").toString("utf8").split(/\n  \{\n/).slice(1).map((block) => [block.match(/name: "([^"]+)"/)?.[1], {
      tags: [...(block.match(/\n    tags: \[([^\]]*)\]/)?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((match) => match[1]).filter((tag) => !tag.startsWith("*")),
      categories: [...block.matchAll(/IconCategory\.(\w+)/g)].map((match) => match[1].toLowerCase()),
    }]));
    return ({ name }) => items.get(name) ?? {};
  },
  healthicons(opened) {
    const items = new Map(JSON.parse(opened.read("public/icons/meta-data.json")).map((item) => [item.path, item]));
    return ({ relative }) => {
      const item = items.get(relative.replace(/\.svg$/, ""));
      return item ? { title: item.title, tags: item.tags.filter((tag) => !tag.includes(":")), categories: [item.category] } : { deprecated: true };
    };
  },
  carbonPictograms(opened) {
    const categories = new Map();
    let current = "";
    for (const line of opened.read("categories.yml").toString("utf8").split("\n")) {
      const group = line.match(/^  - name: (.+)$/)?.[1];
      const member = line.match(/^      - (\S+)$/)?.[1];
      if (group) current = group;
      if (member) categories.set(member, [...(categories.get(member) ?? []), current]);
    }
    const old = new Set([...opened.read("deprecated.yml").toString("utf8").matchAll(/^  - name: (\S+)$/gm)].map((match) => match[1]));
    return ({ file }) => ({ categories: categories.get(file) ?? [], deprecated: old.has(file) || !categories.has(file) });
  },
  // Two naming styles: "Ice Cream Stick 2.svg" and "AppleTree-Wood-V-M-Grass600.svg" (subject, material, direction, size, colour).
  kitbitz: () => ({ file, path }) => {
    const kit = path.split("/")[1].replace("-kit", "");
    const subject = file.split(/-(?=[A-Z][a-z]+-)/)[0].replace(/-\d+$/, "");
    const title = spaced(subject).replace(/\d+\b/g, " ").replace(/\b(teal|red|green|blue|yellow|orange|pink|purple|brown|grey|gray|white|black|small|medium|large|big|tiny|tall|detailed|vertical|horizontal|slanted|wide|top|bottom|left|right|front|back|side|down|up|face|short|long|multi|single|basic|dark|light|round|square|squared|[a-z])\b/gi, "").replace(/\s+/g, " ").trim();
    const parts = /=|^-|\b(road|path|tile|platform|wall|floor|connector|panel|shutter|elevation|crossing|curve|cable|fence|barricade|link|junction|corner|roof|terrace|pillar|column|gallows|skull|bone|gun|cannon|bomb|rifle|noose|coffin|grave|staked|hanging|moss|crack|sign|line|frame|window|door|pool|ground|block|brick|beam|plank|pipe|duct|vent|ac|airco|neon|turn|half|part|piece|shadow|group|puddle|rooftop|cannister|frame|section|pattern|floorboard|bracket|grip|step|rectangle|tubing|drain|entrance|terrain|railroad|crate|dynamite|unit|end|en|connection|segment|stair|rail|support|base|handle|lid|slab|organic|roun|desigual|holder|stand)s?\b/i;
    return { title: title.charAt(0).toUpperCase() + title.slice(1).toLowerCase(), tags: ["illustration", kit], categories: [kit], deprecated: title.length < 3 || parts.test(spaced(file)) };
  },
};

/** Spelling mistakes in the sources' own file names. IDs and links keep the original spelling. */
const SPELLING = { labtop: "laptop", databse: "database", forbiden: "forbidden", clound: "cloud", reciept: "receipt", strucutre: "structure", trashbag: "trash bag", lollypop: "lollipop", hanglamp: "hanging lamp", piata: "pi\u00f1ata", earpod: "earphone", earpods: "earphones", bigben: "big ben", chocolote: "chocolate", halffull: "half full", castledoor: "castle door", barrell: "barrel", cilindric: "cylindrical", haybale: "hay bale", macha: "matcha", meduim: "medium" };
export const fixSpelling = (text) => text.replace(/[A-Za-z]+/g, (word) => { const right = SPELLING[word.toLowerCase()]; return right ? (/^[A-Z]/.test(word) ? right[0].toUpperCase() + right.slice(1) : right) : word; });

/** One lower-case, hyphenated name for any file name. */
export const slug = (text) => spaced(basename(text, ".svg")).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
