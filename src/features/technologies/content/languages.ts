import { reviewedOn, type Technology } from "../schema";

export const LANGUAGES: Technology[] = [
  {
    slug: "typescript",
    name: "TypeScript",
    category: "languages",
    kind: "Typed JavaScript",
    summary: "TypeScript adds a static type system to JavaScript. It finds many mistakes before the code runs, then disappears: what ships is still JavaScript.",
    overview: [
      "TypeScript is JavaScript with a way to describe the shape of your data. You write annotations such as `price: number`, a compiler checks that every use agrees with them, and then the annotations are removed.",
      "The types exist only while you are developing. They do not change how the program behaves, make it faster, or check data arriving from a network. That one fact explains most of the surprises people meet.",
    ],
    problem: "JavaScript lets you read a property that does not exist, pass arguments in the wrong order, or forget that a value can be missing. You find out when a user reaches that line. As a codebase grows past what one person can remember, those gaps become the main cost of changing it.",
    howItWorks: {
      intro: "Checking types and producing JavaScript are two separate jobs. Many projects let a fast build tool do the second and run the checker as its own step.",
      steps: [
        { title: "You write .ts files", text: "Ordinary JavaScript plus annotations, interfaces and type aliases where they add information." },
        { title: "The compiler infers types", text: "Most local variables need no annotation. TypeScript works the type out from the value assigned." },
        { title: "The checker compares shapes", text: "Compatibility depends on structure, not name: any object with the right properties is accepted." },
        { title: "Types are erased", text: "The output is plain JavaScript for a browser, Node.js or any other runtime. No type survives to run time." },
      ],
    },
    useCases: [
      "Applications that several people change over months or years",
      "Shared libraries, where types double as documentation in the editor",
      "Contracts between a frontend and an API",
      "Large refactors, where the compiler lists every place that must change",
    ],
    strengths: [
      "Editor completion and safe renaming work across the whole project",
      "Adoption can be gradual, one file at a time, with JavaScript alongside",
      "Union types make states such as loading, error and success explicit",
    ],
    limitations: [
      "Types are not checked at run time, so external data still needs validating",
      "Advanced type-level code can be harder to read than the bug it prevents",
      "Types for some third-party packages are missing, late or wrong",
    ],
    useWhen: [
      "The project will outlive its first version",
      "More than one person works on the code",
      "You depend on APIs whose responses have a known shape",
    ],
    avoidWhen: [
      "You are writing a throwaway script of a few lines",
      "You are still learning what functions, arrays and objects do. Learn JavaScript first, then add types",
    ],
    gettingStarted: [
      { title: "Install it in the project", text: "Keep the version in package.json so everyone checks with the same compiler.", command: "npm install --save-dev typescript" },
      { title: "Create a configuration", text: "This writes a tsconfig.json with comments explaining each option.", command: "npx tsc --init" },
      { title: "Check without building", text: "Run this in your editor and in continuous integration. It reports errors and writes no files.", command: "npx tsc --noEmit" },
    ],
    examples: [
      {
        id: "typescript-union-state",
        title: "Model a request so impossible states cannot be written",
        explanation: "Three separate booleans allow nonsense such as loading and failed at the same time. A union with a shared `status` field allows only the states you list, and TypeScript narrows the type inside each branch.",
        language: "typescript",
        code: String.raw`type RequestState =
  | { status: "loading" }
  | { status: "failed"; message: string }
  | { status: "ready"; items: string[] };

function describe(state: RequestState): string {
  switch (state.status) {
    case "loading":
      return "Loading";
    case "failed":
      return "Could not load: " + state.message;
    case "ready":
      return state.items.length + " items";
  }
}

console.log(describe({ status: "ready", items: ["a", "b"] }));
// 2 items`,
        check: { status: "ran", note: "Type-checked with TypeScript 7.1 and run on Node.js 24." },
      },
      {
        id: "typescript-unknown-input",
        title: "Check data that comes from outside",
        explanation: "`JSON.parse` returns `any`, which switches checking off. Treating the result as `unknown` forces you to prove its shape before using it. In a real project a schema library does this with less code.",
        language: "typescript",
        code: String.raw`type User = { id: number; name: string };

function isUser(value: unknown): value is User {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "number" &&
    "name" in value &&
    typeof value.name === "string"
  );
}

const input: unknown = JSON.parse('{"id":7,"name":"Sample user"}');

if (isUser(input)) {
  console.log(input.name); // Sample user
} else {
  console.error("Unexpected response shape");
}`,
        check: { status: "ran", note: "Type-checked with TypeScript 7.1 and run on Node.js 24." },
      },
    ],
    mistakes: [
      { mistake: "Using `as User` on an API response", fix: "A type assertion silences the checker without checking anything. Validate the value once, at the boundary, and trust the type afterwards." },
      { mistake: "Reaching for `any` when a type is awkward", fix: "Use `unknown` instead. It accepts any value too, but makes you narrow it before use, so the uncertainty stays visible." },
      { mistake: "Assuming a fast build means the types are correct", fix: "Many build tools strip types without checking them. Run `tsc --noEmit` as its own step in continuous integration." },
    ],
    alternatives: [
      { name: "JavaScript with JSDoc comments", when: "You want type checking from the same compiler but no separate file type or build step." },
      { name: "Plain JavaScript", when: "The code is small, short-lived, or a place to learn the language itself." },
    ],
    worksWith: ["nodejs", "react", "nextjs", "playwright", "json"],
    checklist: [
      "Explain the difference between `any` and `unknown`",
      "Model a value that can be missing, and handle both cases",
      "Write a discriminated union and switch over it",
      "Validate one API response before using it",
      "Run the type checker in continuous integration",
    ],
    faqs: [
      { question: "Should I learn JavaScript or TypeScript first?", answer: "Start with JavaScript until functions, arrays, objects and promises feel familiar. TypeScript describes those things, so it makes more sense once you know what is being described. The gap can be weeks, not years." },
      { question: "Can Node.js run TypeScript directly?", answer: "Yes, for code that uses only erasable syntax. Current Node.js releases remove the annotations and run what is left. They do not check the types, so you still need the compiler for that." },
      { question: "Does TypeScript make an application faster?", answer: "No. The types are removed before the code runs. What it can speed up is the work of changing the application safely." },
    ],
    version: {
      checked: "TypeScript 7.1",
      text: "`strict` has been on by default since TypeScript 6.0. TypeScript 7 replaced the compiler with a native one, so check that any tool using the old compiler API supports it before you upgrade.",
      sourceUrl: "https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/",
    },
    references: [
      { name: "The TypeScript Handbook", url: "https://www.typescriptlang.org/docs/handbook/intro.html", type: "official" },
      { name: "TSConfig reference", url: "https://www.typescriptlang.org/tsconfig/", type: "official" },
      { name: "Node.js: running TypeScript natively", url: "https://nodejs.org/learn/typescript/run-natively", type: "official" },
    ],
    related: {
      tools: [{ slug: "json-to-typescript", why: "Turn a sample API response into a starting set of types" }],
      paths: ["frontend-javascript", "full-stack-javascript"],
      careers: ["frontend-developer", "full-stack-developer", "backend-developer"],
      terms: ["type-safety", "refactoring", "api"],
      editorial: ["frontend-developer-roadmap", "full-stack-javascript-roadmap"],
    },
    seo: { title: "TypeScript explained: types, examples and pitfalls", keywords: ["what is TypeScript", "TypeScript vs JavaScript", "TypeScript unknown vs any", "TypeScript discriminated union"] },
    ...reviewedOn("2026-12-24", "2027-06-24", "P0"),
    featured: true,
  },
  {
    slug: "python",
    name: "Python",
    category: "languages",
    kind: "General-purpose language",
    summary: "Python is a readable general-purpose language used for automation, web services, data analysis and machine learning, with a large library ecosystem.",
    overview: [
      "Python favours code that reads close to plain English. Indentation marks blocks, the standard library covers most everyday jobs, and a small script can grow into a package without changing language.",
      "Its reach comes from its libraries. Much numerical and machine learning work is written in Python on the surface and runs in compiled code underneath, which is why a language that is slow at tight loops is still the usual choice for heavy computation.",
    ],
    problem: "Many tasks need a program but not a big one: rename a folder of files, clean a spreadsheet, call an API every night, test an idea against data. Python keeps the distance between the idea and a working result short, and still works when the script becomes a service.",
    howItWorks: {
      intro: "The common implementation, CPython, compiles your source to bytecode and interprets it. Knowing where the time goes tells you when Python will be fast enough.",
      steps: [
        { title: "Source becomes bytecode", text: "CPython compiles each module the first time it is imported and caches the result." },
        { title: "The interpreter runs it", text: "Values carry their type with them, so types are checked as each operation happens." },
        { title: "Libraries do heavy work", text: "Packages such as NumPy hand loops to compiled code, so one Python call can process millions of values." },
        { title: "Environments isolate packages", text: "Each project gets its own virtual environment, so two projects can use different versions." },
      ],
    },
    useCases: [
      "Scripts that automate repeated file, text or API work",
      "Data cleaning, analysis and reporting",
      "Training and running machine learning models",
      "Web services, with frameworks such as Django and FastAPI",
    ],
    strengths: [
      "Readable syntax that newcomers can follow early on",
      "Mature libraries for data, science and machine learning",
      "A broad standard library, so small jobs often need no packages",
    ],
    limitations: [
      "Pure Python loops are slow compared with compiled languages",
      "The default build runs one thread of Python code at a time, so CPU-heavy work needs processes, native libraries or the free-threaded build",
      "Packaging has several overlapping tools, which confuses newcomers",
    ],
    useWhen: [
      "The work involves data, automation or machine learning",
      "Clear code matters more than raw speed",
      "A well-kept Python library already solves the hard part",
    ],
    avoidWhen: [
      "The code must run in a browser, where JavaScript is the native choice",
      "You need predictable low latency in CPU-bound code",
    ],
    gettingStarted: [
      { title: "Create an isolated environment", text: "Do this for every project. It keeps packages away from the Python your operating system uses.", command: "python -m venv .venv" },
      { title: "Activate it", text: "On Windows PowerShell run `.venv\\Scripts\\Activate.ps1`. On macOS and Linux use the command below.", command: "source .venv/bin/activate" },
      { title: "Install and record packages", text: "Write down exact versions so another person can recreate the environment.", command: "python -m pip install httpx && python -m pip freeze > requirements.txt" },
    ],
    examples: [
      {
        id: "python-csv-summary",
        title: "Total a CSV by category using only the standard library",
        explanation: "`csv.DictReader` gives each row as a dictionary, and `defaultdict` starts every new category at zero. Money uses `Decimal`, because binary floating point cannot store most decimal fractions exactly.",
        language: "python",
        code: String.raw`import csv
import io
from collections import defaultdict
from decimal import Decimal

data = io.StringIO("""category,amount
travel,12.50
food,7.20
travel,3.10
""")

totals: defaultdict[str, Decimal] = defaultdict(Decimal)
for row in csv.DictReader(data):
    totals[row["category"]] += Decimal(row["amount"])

for category, total in sorted(totals.items()):
    print(f"{category}: {total}")
# food: 7.20
# travel: 15.60`,
        check: { status: "ran", note: "Run on Python 3.11. It uses no version-specific features." },
      },
    ],
    mistakes: [
      { mistake: "Using a list or dictionary as a default argument", fix: "The default is created once and shared by every call. Use `None` as the default and create the list inside the function." },
      { mistake: "Installing packages into the system Python", fix: "Create a virtual environment for each project. Upgrades in one place then cannot break another, or a tool your system relies on." },
      { mistake: "Expecting type hints to be enforced", fix: "Python ignores them when running. Use a checker such as mypy or Pyright, or a library such as Pydantic when you need checks at run time." },
    ],
    alternatives: [
      { name: "TypeScript", slug: "typescript", when: "The product is mostly a web interface and sharing one language across browser and server matters." },
      { name: "Go", when: "You are building network services or command-line tools and want one compiled file with simple concurrency." },
      { name: "R", when: "The work is mainly statistics and your team already analyses and publishes in R." },
    ],
    worksWith: ["postgresql", "sqlite", "docker", "retrieval-augmented-generation", "json"],
    checklist: [
      "Create and activate a virtual environment without looking it up",
      "Read a file, transform it and write the result",
      "Explain why default arguments should not be mutable",
      "Write a test and run it",
      "Handle one expected error without hiding the others",
    ],
    faqs: [
      { question: "Is Python too slow for production?", answer: "Usually not. Most web and automation work spends its time waiting on databases and networks, not running Python. Measure first. If one CPU-heavy part is the bottleneck, move that part to a compiled library." },
      { question: "Which Python version should I use?", answer: "Use a version that still gets fixes and that your main libraries support. The newest release is fine for learning. For production, one version behind is a common cautious choice." },
      { question: "Do I need to learn Python for AI work?", answer: "It helps, because most machine learning tools treat it as their first language. If you only call a hosted model over HTTP, any language will do." },
    ],
    version: {
      checked: "Python 3.15",
      text: "A new version arrives every October and is supported for about five years. A free-threaded build without the global interpreter lock has existed since 3.13, but some packages with compiled extensions are not ready for it.",
      sourceUrl: "https://devguide.python.org/versions/",
    },
    references: [
      { name: "The Python tutorial", url: "https://docs.python.org/3/tutorial/index.html", type: "official" },
      { name: "venv: virtual environments", url: "https://docs.python.org/3/library/venv.html", type: "official" },
      { name: "Status of Python versions", url: "https://devguide.python.org/versions/", type: "official" },
      { name: "Python support for free threading", url: "https://docs.python.org/3/howto/free-threading-python.html", type: "official" },
    ],
    related: {
      tools: [
        { slug: "regex-tester", why: "Try a text pattern before using it in a script. Check the syntax, as Python and JavaScript differ slightly" },
        { slug: "json-formatter", why: "Inspect an API response before writing the code that parses it" },
      ],
      paths: [],
      careers: ["data-engineer", "backend-developer"],
      terms: ["api", "test-driven-development"],
      editorial: ["choosing-a-stack-for-a-small-web-product"],
    },
    seo: { title: "Python explained: uses, trade-offs and first steps", keywords: ["what is Python used for", "Python virtual environment", "is Python slow", "Python mutable default argument"] },
    ...reviewedOn("2026-12-24", "2027-06-24", "P1"),
    featured: true,
  },
];
