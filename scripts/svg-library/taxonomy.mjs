/** Categories, search aliases and subject matching shared by the importer and the index builder. */

// Search words added to an item when its title contains the key as a whole word.
export const ALIASES = {
  car: ["automobile", "vehicle", "transport"],
  home: ["house", "residence"],
  house: ["home", "residence"],
  mail: ["email", "envelope", "message"],
  envelope: ["email", "mail", "message"],
  chart: ["graph", "analytics", "statistics"],
  search: ["magnifier", "find"],
  magnifying: ["search", "find", "magnifier"],
  settings: ["gear", "cog"],
  gear: ["settings", "cog"],
  cog: ["settings", "gear"],
  user: ["person", "profile", "account"],
  download: ["save", "export"],
  upload: ["import"],
  delete: ["trash", "remove"],
  trash: ["delete", "remove", "bin"],
  phone: ["telephone", "call"],
  photo: ["image", "picture"],
  image: ["photo", "picture"],
  lock: ["secure", "password"],
  bell: ["notification", "alert"],
  heart: ["love", "like", "favourite"],
  calendar: ["date", "schedule"],
  clock: ["time", "hour"],
  bus: ["vehicle", "transport"],
  train: ["railway", "transport"],
  bicycle: ["bike", "cycling"],
  bike: ["bicycle", "cycling"],
  airplane: ["plane", "flight"],
  plane: ["airplane", "flight"],
  wheelchair: ["accessibility", "disability"],
  money: ["cash", "payment"],
  cart: ["shopping", "basket", "trolley"],
  school: ["education", "learning"],
  graduation: ["education", "university", "degree"],
  book: ["reading", "library"],
  map: ["location", "directions"],
  hospital: ["health", "clinic", "medical"],
};

export const words = (text) => text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
export function aliasesFor(title) {
  const present = new Set(words(title));
  return [...new Set([...present].flatMap((word) => ALIASES[word] ?? []))].filter((alias) => !present.has(alias));
}

// The first matching rule wins, so specific subjects come before general ones.
const NAME_RULES = [
  ["UI states", "maximize minimize download upload save import export eject lock unlock shield menu settings toggle login logout reply loader spinner cursor scan copy selection toolbar"],
  ["Abstract & decorative", "christianity zodiac pyramid dome octagon hexagon pentagon triangle cylinder cone cuboid hemisphere parallelogram spiral squircle scribble"],
  ["Accessibility", "wheelchair accessibility accessible ear braille deaf captions subtitles hearing sign-language person-standing person-arms-spread crutches glasses eyeglasses speech contrast text-size"],
  ["Animals", "bird cat dog fish horse rabbit rat snail squirrel turtle worm butterfly cow paw bee shrimp panda pig spider deer bug-beetle origami"],
  ["Winter & holidays", "christmas snowman snowflake pumpkin gift giftbox mistletoe easter halloween sleigh party balloon balloons confetti candy-cane fireworks sparkler"],
  ["Weather", "cloud cloudy rain snow storm sun sunrise sunset sunny wind windy tornado thermometer umbrella rainbow lightning haze fog mist drizzle hail moon"],
  ["Data visualization", "chart graph presentation-chart trend trending kanban histogram"],
  ["Food & drink", "apple banana bread cake candy carrot cheese cherry cherries chef coffee cookie cooking croissant cup donut drumstick egg fork fries grape grains hamburger ice-cream lemon lollipop martini meat milk mug onigiri orange orange-slice pepper pizza popcorn popsicle salad sandwich shrimp soup tea utensils vegan wheat wine beer bowl knife bean beef ham hop popsicle torus dessert microwave oven refrigerator toaster"],
  ["Plants & nature", "tree plant leaf leafy flower clover cactus acorn mushroom sprout seedling mountain mountains rose shell shrub waves trees evergreen lotus potted-plant campfire flame fire volcano feather"],
  ["Transport & travel", "car bus train truck bicycle bike airplane plane boat ship sailboat scooter motorcycle tram taxi van ambulance tractor helicopter rocket fuel luggage suitcase backpack tent caravan steering anchor jeep subway cable-car parachute motorbike engine passport ticket"],
  ["Commerce & finance", "cart basket shopping store storefront coin coins money wallet bank bitcoin currency credit-card receipt piggy invoice cash dollar euro pound yen rupee tag tags barcode percent handbag tote hand-coins cardholder vault scales banknote landmark gem"],
  ["Science & education", "graduation school book books student exam atom dna microscope flask telescope test-tube test-tubes chalkboard brain magnet planet calculator ruler library notebook university backpack beaker pi sigma lectern"],
  ["Communication", "mail envelope chat message messages phone megaphone inbox send mailbox contact voicemail translate paper-plane telegram"],
  ["Files & documents", "file files folder folders document clipboard note notes archive article newspaper notepad paperclip scroll sticky-note book-text stamp signature"],
  ["Maps & infrastructure", "map compass globe bridge building buildings hospital factory road signpost traffic traffic-cone lighthouse castle church mosque synagogue barn warehouse navigation gps city crane construction barricade milestone fence hotel"],
  ["Media", "camera music play video film headphones microphone mic speaker radio playlist vinyl guitar piano drum image images record television tv disc cassette clapperboard podcast equalizer metronome"],
  ["Development & technology", "code terminal git database server cpu robot bot bug laptop desktop keyboard mouse usb hard-drive router wifi bluetooth circuit binary container webhook braces brackets"],
];
const RULES = NAME_RULES.map(([category, list]) => [category, list.split(" ")]);

const SOURCE_RULES = [
  ["People & emotions", ["people & body", "smileys & emotion", "emotions", "people", "userspeople", "family", "familyromance", "messageschatsmileys"]],
  ["Animals", ["animals", "animals & nature"]],
  ["Sports & games", ["sport", "sports", "gaming", "games", "game", "activities", "entertainment", "entertainmenteventshobbies"]],
  ["Weather", ["weather"]],
  ["Food & drink", ["food", "food-beverage", "food & drink", "fooddrink", "fooddrinks", "foods"]],
  ["Health & medicine", ["healthcare", "life science", "healthbeauty", "health & medicine", "blood", "body", "conditions", "contraceptives", "diagnostics", "medications", "ppe", "specialties", "zoonoses", "exercise", "nutrition"]],
  ["Winter & holidays", ["winter", "halloween"]],
  ["Space & science fiction", ["space", "cyberpunk"]],
  ["Plants & nature", ["nature", "sustainability", "ecology", "ecologynature"]],
  ["Interior & furniture", ["interior", "home"]],
  ["Maps & infrastructure", ["buildings", "building structure", "buildingconstruction", "constructionrealestate", "city", "places", "government", "public service", "location"]],
  ["Transport & travel", ["vehicles", "transportation", "travel", "travel & places", "transportlandmark", "maptravel", "supply chain", "shippingdelivery", "travelrating"]],
  ["Data visualization", ["charts", "data analytics", "graphs"]],
  ["Commerce & finance", ["e-commerce", "finance", "commerce", "shopping", "currencies", "retail", "moneybusiness", "businessmoney", "moneypaymentsfinance", "shoppingecommerce", "shoppingshipping", "business", "businessproducts"]],
  ["Science & education", ["education", "science", "math", "medical", "health", "schoolscience", "electronics", "industry", "manufacturing"]],
  ["Communication", ["communication", "mail", "emails", "emailmessages", "emailphone", "phone", "phonesmobiledevices"]],
  ["Files & documents", ["document", "files", "file", "office", "filesfolders", "workoffice", "workofficecompanies", "workplace", "content"]],
  ["Maps & infrastructure", ["map", "navigation", "mapsnavigation", "mapwayfinding", "wayfinding"]],
  ["Media", ["media", "multimedia", "photography", "imagesphotography", "imagesaudio", "audiovideo", "musicaudio", "musicvideoentertainment"]],
  ["Development & technology", ["development", "computers", "database", "version control", "devices", "connectivity", "ai", "cloud", "networking", "systems", "blockchain", "data storage", "design and development", "device interaction", "internet of things", "security", "computercoding", "technologycomputer", "computersdeviceselectronics", "programingappswebsites", "internetnetworksservers", "internetwebsite"]],
  ["Abstract & decorative", ["shapes", "design", "designimages", "badges", "symbols"]],
  ["Objects & transport", ["objects", "culture", "cultureholidays", "medieval", "western", "pirate", "ruins", "lifestyle"]],
];

// Names whose words point the rules above at the wrong category.
const EXACT = Object.fromEntries([
  ["Accessibility", "blind cane"], ["Communication", "at"], ["Animals", "mouse mouse-face"], ["Objects & transport", "oil-drum mouse-trap"], ["Sports & games", "flying-disc"], ["Winter & holidays", "candy-cane present wrapped-present"], ["Data visualization", "tree-diagram account-tree"], ["Maps & infrastructure", "fire-hydrant fire-hydrant-underground fire-station"], ["Plants & nature", "sugar-cane"], ["Weather", "thermometer-snowflake"], ["Plants & nature", "mountain-snow"],
  ["Transport & travel", "fire-truck manual-gearbox"], ["Files & documents", "file-cloud trademark"], ["Media", "library-music photo-library video-library half-note stereo-glasses videotape projector projector-screen-chart"],
  ["Development & technology", "cloud-sync monitor-cloud radar diff"], ["UI states", "tree-view person hand"],
  ["Food & drink", "brandy cheers jar"], ["Interior & furniture", "couch dresser wardrobe seat towel toilet toothbrush shower ladder broom lockers heater chair ironing"],
  ["Objects & transport", "fire-extinguisher cigarette pipe shovel yarn anvil pickaxe screwdriver leather hammer"], ["Commerce & finance", "trolley cap beanie pants sneaker"], ["Maps & infrastructure", "garage houses"],
  ["Science & education", "skull"], ["Abstract & decorative", "empty transgender astroid peace hash asterisk cross pentagram hat-glasses"],
].flatMap(([category, list]) => list.split(" ").map((name) => [name, category])));

// Source categories that hold too many kinds of thing to go before the name.
const BROAD = new Set(["animals & nature", "travel & places", "objects", "symbols", "activities", "places", "content", "workoffice", "entertainment", "family", "culture", "cultureholidays", "public service", "government"]);

/**
 * Rules, in order: a category fixed for the source, exact names, then names and the source's own categories.
 * "source-first" trusts the source's categories before the name. "named-only" returns null when no name rule fits.
 */
export function categoryFor(name, sourceCategories = [], rule = {}) {
  if (rule.fixed) return rule.fixed;
  const own = sourceCategories.map((value) => rule.map?.[value.toLowerCase()]).find(Boolean);
  if (own) return own;
  if (Object.hasOwn(EXACT, name)) return EXACT[name];
  const tokens = name.split("-");
  const has = (word) => (word.includes("-") ? `-${name}-`.includes(`-${word}-`) : tokens.includes(word));
  const byName = RULES.find(([, words]) => words.some(has))?.[0];
  const upstream = new Set(sourceCategories.map((value) => value.toLowerCase()));
  const bySource = SOURCE_RULES.find(([, words]) => words.some((word) => upstream.has(word)))?.[0];
  if (rule.mode === "named-only") return byName ?? null;
  const trusted = rule.mode === "source-first" && ![...upstream].some((value) => BROAD.has(value));
  return (trusted ? bySource ?? byName : byName ?? bySource) ?? rule.default ?? "UI states";
}

/** The same subject may appear once per look: a line icon and a colour drawing of a car are both useful. */
export function lookOf({ collection, style }) {
  if (collection === "carbon-pictograms") return "pictogram";
  if (style === "line" || style === "solid") return "icon";
  if (style === "colour" || style === "hand-drawn") return "colour";
  return style;
}

// Different icon sets name the same drawing differently. One subject is imported once.
const SAME_SUBJECT = {
  "magnifying glass": "search", envelope: "mail", house: "home", gear: "settings", "gear six": "settings", cog: "settings",
  "graduation cap": "academic cap", "airplane": "plane", "airplane tilt": "plane", bicycle: "bike", photo: "image", picture: "image",
  "x mark": "x", close: "x", "map pin": "location pin", "bug ant": "bug", "bug beetle": "bug", "rocket launch": "rocket",
  "computer desktop": "monitor", desktop: "monitor", "device phone mobile": "smartphone", "device mobile": "smartphone",
  "device tablet": "tablet", "light bulb": "lightbulb", bulb: "lightbulb", "paint brush": "paintbrush", brush: "paintbrush",
  "musical note": "music", "music note": "music", "building storefront": "storefront", store: "storefront", "building library": "bank",
  "building bank": "bank", landmark: "bank", "shopping cart": "cart", trash: "delete", beaker: "flask", "paper airplane": "send",
  "paper plane": "send", "paper plane tilt": "send", flame: "fire", "finger print": "fingerprint", "cpu chip": "cpu", "circle stack": "database",
  "video camera": "video", "speaker wave": "speaker high", banknotes: "money", banknote: "money",
  "chart bar": "bar chart", "chart pie": "pie chart", "command line": "terminal", "code bracket": "code",
  automobile: "car", "globe alt": "globe", world: "globe", earth: "globe", "lock closed": "lock", mic: "microphone", captions: "subtitles",
  "information circle": "info", "arrow trending up": "trending up", "arrow trending down": "trending down", "trend up": "trending up", "trend down": "trending down",
  "air balloon": "hot air balloon", "party popper": "confetti", "fork knife": "utensils", "tools kitchen": "utensils", "tree evergreen": "evergreen",
  tooth: "dental", eyeglasses: "glasses", "barbell": "dumbbell", "speaker": "speaker high", "volume": "speaker high", hamburger: "burger", "sun horizon": "sunset",
  "pizza slice": "pizza", "hard hat": "helmet", "traffic signal": "traffic light", "traffic lights": "traffic light", "layout kanban": "kanban", "square kanban": "kanban", "hand thumb up": "thumb up", "hand thumb down": "thumb down",
};
const singular = (word) => (/[^aeiou]ies$/.test(word) ? `${word.slice(0, -3)}y` : word.length > 3 && /[^s]s$/.test(word) ? word.slice(0, -1) : word);
export function subjectKey(name) {
  // Drawing-style words do not change what the picture shows.
  const plain = words(name).filter((word) => !["simple", "outline", "filled", "fill", "alt"].includes(word));
  const phrase = plain.join(" ");
  return words(SAME_SUBJECT[phrase] ?? phrase).map(singular).sort().join(" ");
}

// "Pig off" or "Folder x" is a small change to a drawing, not a new subject.
const MODIFIERS = new Set("off slash x plus minus check cancel up down left right edit pin share heart star bolt cog code dollar exclamation pause question search dot sparkle dashed bitcoin user clock lock ai in out half open".split(" "));
export function isVariation(name, names) {
  const tokens = name.split("-");
  if (tokens.some((token) => /^\d+[a-z]?$/.test(token))) return true;
  return tokens.length > 1 && MODIFIERS.has(tokens.at(-1)) && names.has(tokens.slice(0, -1).join("-"));
}

export const COLLECTIONS = {
  doodle: { name: "Open Doodles", style: "hand-drawn" },
  flowbite: { name: "Flowbite Illustrations", style: "illustration" },
  hero: { name: "Hero Patterns", style: "pattern" },
  meteocons: { name: "Meteocons", style: "colour" },
  kitbitz: { name: "Kitbitz", style: "illustration" },
  fluent: { name: "Fluent Emoji", style: "colour" },
  loaders: { name: "SVG Loaders", style: "motion" },
  gravity: { name: "Gravity UI", style: "illustration" },
  "line-md": { name: "Line MD", style: "motion" },
  "pattern-monster": { name: "Pattern Monster", style: "pattern" },
  "vega-lite": { name: "Vega-Lite", style: "chart" },
  "learning-examples": { name: "Learning examples", style: "illustration" },
  "mdn-examples": { name: "MDN examples", style: "illustration" },
  heroicons: { name: "Heroicons", style: "line" },
  "tabler-icons": { name: "Tabler Icons", style: "line" },
  bioicons: { name: "Bioicons", style: "illustration" },
  lucide: { name: "Lucide", style: "line" },
  phosphor: { name: "Phosphor", style: "line" },
  "game-icons": { name: "Game-icons.net", style: "solid" },
  healthicons: { name: "Health Icons", style: "solid" },
  "carbon-pictograms": { name: "Carbon Pictograms", style: "line" },
  "fluent-emoji": { name: "Fluent Emoji (flat)", style: "colour" },
  iconito: { name: "Iconito Food", style: "colour" },
  "fluent-color": { name: "Fluent UI colour", style: "colour" },
  "svg-spinners": { name: "SVG Spinners", style: "motion" },
  "streamline-freehand": { name: "Streamline Freehand", style: "hand-drawn" },
  "streamline-kameleon": { name: "Streamline Kameleon", style: "colour" },
  "streamline-ultimate": { name: "Streamline Ultimate", style: "colour" },
  "streamline-stickies": { name: "Streamline Stickies", style: "colour" },
  maki: { name: "Maki", style: "solid" },
  temaki: { name: "Temaki", style: "solid" },
  "material-symbols": { name: "Material Symbols", style: "line" },
  "bootstrap-icons": { name: "Bootstrap Icons", style: "line" },
  iconoir: { name: "Iconoir", style: "line" },
  octicons: { name: "Octicons", style: "line" },
};

/** Variant and style for items imported before those fields existed. */
export function derivedStyle(entry) {
  const variant = entry.variant
    ?? (entry.collection === "tabler-icons" ? "outline" : undefined)
    ?? (entry.collection === "heroicons" ? (/^heroicons-(solid|mini|micro)-/.test(entry.id) ? "filled" : "outline") : undefined);
  const style = entry.style ?? (variant === "filled" ? "solid" : COLLECTIONS[entry.collection]?.style ?? "illustration");
  return { variant, style };
}
