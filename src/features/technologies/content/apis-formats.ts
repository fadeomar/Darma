import { reviewedOn, type Technology } from "../schema";

export const APIS_FORMATS: Technology[] = [
  {
    slug: "rest",
    name: "REST APIs",
    category: "apis-formats",
    kind: "API style",
    summary: "REST is a way of designing web APIs around resources and standard HTTP methods, so that browsers, caches and other tools already understand them.",
    overview: [
      "A REST-style API gives each thing a URL and uses HTTP's own vocabulary to act on it: GET to read, POST to create, PUT or PATCH to change, DELETE to remove. Status codes say what happened.",
      "REST began as a description of the web's architecture, not a standard to comply with. Most APIs called RESTful follow some of its ideas. Being predictable matters more than winning the argument about purity.",
    ],
    problem: "Without shared conventions, every API invents its own names, errors and rules, and each client has to learn them. HTTP already defines how to read, change, cache and refuse things. REST puts those definitions to use.",
    howItWorks: {
      intro: "Each request carries everything needed to answer it, which lets any server or cache along the way handle it.",
      steps: [
        { title: "The client names a resource", text: "A URL such as `/events/42` identifies a thing, not an action." },
        { title: "The method states the intent", text: "GET must not change anything. PUT and DELETE can be repeated safely. POST makes no such promise." },
        { title: "The server checks and acts", text: "It confirms who is asking, whether they may, and whether the input is valid, in that order." },
        { title: "The response explains the result", text: "A status code, headers and a body tell the client what happened and whether it can be cached." },
      ],
    },
    useCases: [
      "Public APIs that many unknown clients will call",
      "Ordinary create, read, update and delete features",
      "Content that benefits from caching in browsers and content delivery networks",
    ],
    strengths: [
      "Works with every language, browser and command-line tool",
      "HTTP caching works without any extra machinery",
      "Easy to explore, log and debug",
    ],
    limitations: [
      "A screen that needs several resources may need several requests",
      "Responses often carry fields a particular client does not use",
      "There is no built-in schema, so you have to write and maintain a description",
    ],
    useWhen: [
      "Other people will use your API and you want the fewest surprises",
      "Your data maps naturally to resources",
      "Caching responses would save real work",
    ],
    avoidWhen: [
      "Many different clients each need a different slice of heavily connected data. Consider GraphQL",
      "Both sides must send messages at any time. Consider WebSockets",
    ],
    gettingStarted: [
      { title: "List the resources", text: "Write the nouns first, then the URLs. Use plural names and avoid verbs in the path." },
      { title: "Agree one error format", text: "RFC 9457 defines a standard JSON shape for problems. Using it saves inventing your own." },
      { title: "Describe it with OpenAPI", text: "A machine-readable description can produce documentation, client code and tests." },
    ],
    examples: [
      {
        id: "rest-problem-response",
        title: "Create a resource, and refuse one clearly",
        explanation: "Success returns 201 and the address of the new booking. The failure uses the RFC 9457 problem format and names the field, so a client can place the message beside the right input. The key lets a client retry without booking twice.",
        language: "http",
        code: String.raw`POST /events/42/bookings HTTP/1.1
Content-Type: application/json
Idempotency-Key: 5f0c2c1e-6a53-4f0e-9a53-3b0f6f1f0d11

{ "places": 2 }

HTTP/1.1 201 Created
Location: /bookings/981
Content-Type: application/json

{ "id": 981, "eventId": 42, "places": 2, "status": "held" }


POST /events/42/bookings HTTP/1.1
Content-Type: application/json

{ "places": 0 }

HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json

{
  "type": "https://example.org/problems/invalid-booking",
  "title": "The booking could not be created",
  "status": 422,
  "errors": [{ "field": "places", "detail": "Enter 1 or more" }]
}`,
        check: { status: "not-run", note: "This is a message format, not a program. Fields and status codes were checked against RFC 9110 and RFC 9457." },
      },
    ],
    mistakes: [
      { mistake: "Returning 200 with an error message inside", fix: "Clients, caches and monitoring all read the status code. Use the 400 range for a request that must change and the 500 range for a fault on your side." },
      { mistake: "Changing data in response to a GET", fix: "Browsers, link previews and crawlers send GET requests freely. Anything that changes state needs POST, PUT, PATCH or DELETE." },
      { mistake: "Trusting the identifier in the URL", fix: "Being signed in does not mean someone may read record 981. Check access to that specific record on every request." },
    ],
    alternatives: [
      { name: "GraphQL", slug: "graphql", when: "Clients need to choose their own fields across connected data." },
      { name: "gRPC", when: "Services you control talk to each other and you want strict contracts and streaming." },
      { name: "Webhooks", when: "You need to tell another system that something happened, so it does not have to keep asking." },
    ],
    worksWith: ["json", "nodejs", "python", "typescript", "postgresql"],
    checklist: [
      "Name URLs as resources and choose methods by meaning",
      "Return a suitable status code for five different failures",
      "Add pagination before a list grows large",
      "Check permission for the specific record",
      "Publish an OpenAPI description and keep it tested",
    ],
    faqs: [
      { question: "What is the difference between PUT and PATCH?", answer: "PUT replaces the whole resource with what you send. PATCH applies a partial change. PUT is defined as safe to repeat. PATCH is not, unless you design it that way." },
      { question: "Should I put a version in the URL?", answer: "It is a common and visible choice, for example `/v1/events`. More important is a promise not to break existing clients: adding fields is usually safe, while removing or renaming them is not." },
      { question: "Is 401 or 403 right when access is refused?", answer: "Use 401 when the server does not know who is asking. Use 403 when it knows, and the answer is no. Some APIs return 404 so as not to reveal that a private record exists." },
    ],
    version: {
      checked: "RFC 9110 and OpenAPI 3.2",
      text: "REST has no version. HTTP semantics were brought together in RFC 9110 in 2022, and RFC 9457 replaced the older problem format, RFC 7807, in 2023.",
      sourceUrl: "https://www.rfc-editor.org/rfc/rfc9110.html",
    },
    references: [
      { name: "RFC 9110: HTTP semantics", url: "https://www.rfc-editor.org/rfc/rfc9110.html", type: "standards" },
      { name: "RFC 9457: problem details for HTTP APIs", url: "https://www.rfc-editor.org/rfc/rfc9457.html", type: "standards" },
      { name: "OpenAPI Specification", url: "https://spec.openapis.org/oas/latest.html", type: "standards" },
      { name: "Roy Fielding's dissertation: REST", url: "https://ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm", type: "research" },
    ],
    related: {
      tools: [
        { slug: "json-formatter", why: "Read a response body and find a syntax error" },
        { slug: "url-encoder-decoder", why: "Encode query values that contain spaces or symbols" },
        { slug: "uuid-generator", why: "Create an idempotency key while testing" },
      ],
      paths: ["full-stack-javascript"],
      careers: ["backend-developer", "full-stack-developer"],
      terms: ["api", "idempotency", "authorization", "webhook"],
      editorial: ["idempotency-keys-for-safe-retries", "rest-vs-graphql", "full-stack-javascript-roadmap"],
    },
    seo: { title: "REST APIs explained: methods, errors and design", keywords: ["what is a REST API", "PUT vs PATCH", "401 vs 403", "REST API error format"] },
    ...reviewedOn("2026-12-24", "2027-12-24", "P0"),
    featured: true,
  },
  {
    slug: "graphql",
    name: "GraphQL",
    category: "apis-formats",
    kind: "API query language",
    summary: "GraphQL lets a client ask an API for exactly the fields it needs, across related data, in one request, checked against a published schema.",
    overview: [
      "A GraphQL API publishes a schema: a typed description of everything a client can ask for. Clients send a query that mirrors the shape of the answer they want, and receive those fields and no others.",
      "The freedom given to clients becomes work for the server. Caching, permissions and cost control need deliberate design, because one endpoint now accepts a very wide range of requests.",
    ],
    problem: "When a phone app, a website and a partner all use one API, each needs different data. Fixed responses send too much to some and force others to make several calls. GraphQL moves the choice of fields to the client, within limits the schema sets.",
    howItWorks: {
      intro: "The server runs a query field by field. That explains both its flexibility and its most common performance problem.",
      steps: [
        { title: "The client sends a query", text: "It names fields and nested objects, usually as a POST to a single endpoint." },
        { title: "The server validates it", text: "Unknown fields or wrong types are refused before any of your code runs." },
        { title: "Resolvers fetch each field", text: "A resolver is a function that returns the data for one field, from any source." },
        { title: "Results are assembled", text: "The response has the shape of the query. It can hold both data and errors at once." },
      ],
    },
    useCases: [
      "Several clients with different needs on one set of data",
      "Combining several backend services behind one schema",
      "Screens that show heavily connected data",
    ],
    strengths: [
      "Clients get what they ask for and can evolve without new endpoints",
      "The schema gives documentation, validation and generated types",
      "Fields can be marked as deprecated while old clients keep working",
    ],
    limitations: [
      "Ordinary HTTP caching does not work without extra design",
      "A simple resolver design can run one database query per item",
      "Public endpoints need limits on depth and cost to prevent abuse",
    ],
    useWhen: [
      "Different clients keep asking for different versions of the same endpoint",
      "The data is a web of relationships that people explore",
      "The team can own the schema as a product",
    ],
    avoidWhen: [
      "You have one client and a handful of simple resources",
      "Most responses are public and would benefit from ordinary caching",
    ],
    gettingStarted: [
      { title: "Write the schema first", text: "Model the ideas your clients use, not your database tables." },
      { title: "Run one query locally", text: "The reference JavaScript implementation can run a query without a server.", command: "npm install graphql" },
      { title: "Set limits before going public", text: "Add a maximum depth, page sizes and a time limit, and check permissions in your business logic." },
    ],
    examples: [
      {
        id: "graphql-batching",
        title: "Fetch related records in one go",
        explanation: "Each book asks for its author separately. The loader collects the ids requested in the same moment and makes one lookup, not three. This is the usual answer to the N+1 problem. Libraries such as DataLoader do it more completely.",
        language: "javascript",
        code: String.raw`import { buildSchema, graphql } from "graphql";

const schema = buildSchema(${"`"}
  type Author { id: ID!, name: String! }
  type Book { title: String!, author: Author! }
  type Query { books: [Book!]! }
${"`"});

const authors = { 1: "Author One", 2: "Author Two" };
let lookups = 0;

function createAuthorLoader() {
  let queue = [];
  return (id) =>
    new Promise((resolve) => {
      queue.push({ id, resolve });
      if (queue.length > 1) return;
      setTimeout(() => {
        const batch = queue;
        queue = [];
        lookups += 1; // one query for the whole batch
        for (const item of batch) item.resolve({ id: item.id, name: authors[item.id] });
      });
    });
}

const loadAuthor = createAuthorLoader();
const book = (title, authorId) => ({ title, author: () => loadAuthor(authorId) });
const rootValue = { books: () => [book("A", 1), book("B", 2), book("C", 1)] };

const source = "{ books { title author { name } } }";
const result = await graphql({ schema, source, rootValue });

console.log(result.data.books.length, lookups); // 3 1`,
        check: { status: "ran", note: "Run with graphql 17.1 on Node.js 24." },
      },
    ],
    mistakes: [
      { mistake: "Fetching each related record on its own", fix: "Batch the ids requested together into one query. Create the loader for each request, so one person's data is never cached for another." },
      { mistake: "Assuming the schema handles permissions", fix: "The schema says what can be asked, not by whom. Check access where the data is loaded, so every route to it is covered." },
      { mistake: "Watching only the HTTP status", fix: "A response can be 200 and still hold errors. Record the `errors` list and the operation name." },
    ],
    alternatives: [
      { name: "REST APIs", slug: "rest", when: "Resources are simple, responses can be cached, or outside developers will use the API." },
      { name: "tRPC", when: "One TypeScript team owns both sides and wants shared types without a schema language." },
    ],
    worksWith: ["react", "nodejs", "typescript", "postgresql"],
    checklist: [
      "Design a schema around what clients do",
      "Find and fix an N+1 query",
      "Add pagination to a list field",
      "Limit query depth and page size",
      "Deprecate a field without breaking a client",
    ],
    faqs: [
      { question: "Is GraphQL faster than REST?", answer: "It can cut round trips and response size. It can also be slower if resolvers make many small queries or caching is lost. Measure the screens you care about." },
      { question: "Does GraphQL replace my database?", answer: "No. It is a layer in front of whatever holds the data. A resolver can call a database, a REST API or a file." },
    ],
    version: {
      checked: "graphql 17 (JavaScript)",
      text: "The language is defined by a specification with dated editions. Servers and clients release on their own timetables, so check which edition and which optional features yours supports.",
      sourceUrl: "https://spec.graphql.org/",
    },
    references: [
      { name: "Learn GraphQL", url: "https://graphql.org/learn/", type: "official" },
      { name: "GraphQL: security", url: "https://graphql.org/learn/security/", type: "official" },
      { name: "GraphQL Specification", url: "https://spec.graphql.org/", type: "standards" },
    ],
    related: {
      tools: [{ slug: "json-formatter", why: "Read a nested response and find the field you need" }],
      paths: [],
      careers: ["backend-developer", "full-stack-developer", "frontend-developer"],
      terms: ["api", "authorization", "caching"],
      editorial: ["rest-vs-graphql"],
    },
    seo: { title: "GraphQL explained: queries, N+1 and trade-offs", keywords: ["what is GraphQL", "GraphQL N+1 problem", "when to use GraphQL", "GraphQL security"] },
    ...reviewedOn("2026-12-24", "2027-12-24", "P1"),
    featured: false,
  },
  {
    slug: "json",
    name: "JSON",
    category: "apis-formats",
    kind: "Data format",
    summary: "JSON is a text format for exchanging structured data. It has six kinds of value, strict syntax and support in nearly every programming language.",
    overview: [
      "JSON describes data with objects, arrays, strings, numbers, booleans and null. It looks like JavaScript, but it is a separate, stricter format that any language can read.",
      "It succeeded because it is small. The same smallness is the source of most problems: there is no date type, no comments, and no promise about how large a number can be.",
    ],
    problem: "Programs written in different languages need to exchange data without agreeing on classes or memory layouts. JSON gives them a common, readable text form that people can also inspect while debugging.",
    howItWorks: {
      intro: "Moving data between programs always involves the same four steps. Skipping the third is a common cause of bugs.",
      steps: [
        { title: "Serialise", text: "One program turns its data into text, for example with `JSON.stringify`." },
        { title: "Transfer", text: "The text travels as UTF-8, usually with the media type `application/json`." },
        { title: "Validate", text: "The receiver checks that the text parses and that the result has the expected shape." },
        { title: "Use", text: "Values become native types. Dates and very large numbers need an agreed text form." },
      ],
    },
    useCases: [
      "Request and response bodies in web APIs",
      "Configuration files for tools",
      "Structured log lines, one object per line",
      "Structured output from language models",
    ],
    strengths: [
      "Readable by people and supported nearly everywhere",
      "Strict syntax leaves little room for different interpretations",
      "Maps directly to the objects and lists in most languages",
    ],
    limitations: [
      "There is no comment syntax, which makes it awkward for configuration",
      "There are no types for dates, money or binary data",
      "Large integers lose precision in JavaScript and some other languages",
    ],
    useWhen: [
      "You exchange data between a browser and a server",
      "People need to read or debug the data",
      "Records are nested, or their fields vary",
    ],
    avoidWhen: [
      "People edit the file often. YAML or TOML allow comments",
      "You move large tables of numbers. A columnar format such as Parquet is far smaller",
    ],
    gettingStarted: [
      { title: "Learn the strict rules", text: "Use double quotes for keys and text, no trailing commas and no comments." },
      { title: "Check a file from the command line", text: "Node.js can parse a file and will point at the first error.", command: "node -e \"JSON.parse(require('fs').readFileSync('data.json','utf8'))\"" },
      { title: "Describe the shape", text: "Write a JSON Schema, or a schema in your own language, for any data that other people send you." },
    ],
    examples: [
      {
        id: "json-large-numbers",
        title: "See a large identifier change silently",
        explanation: "JavaScript stores numbers as 64-bit floating point, which is exact only up to 9,007,199,254,740,991. The text is valid JSON, but the parsed value is wrong. Sending large identifiers as strings avoids it.",
        language: "javascript",
        code: String.raw`const text = '{"id": 9007199254740993}';

console.log(JSON.parse(text).id);
// 9007199254740992 (the last digit has changed)

console.log(JSON.parse('{"id": "9007199254740993"}').id);
// 9007199254740993 (safe, because it is text)

// Dates have no type of their own, so agree a format.
console.log(JSON.stringify({ at: new Date(0), note: undefined }));
// {"at":"1970-01-01T00:00:00.000Z"} (undefined was dropped)`,
        check: { status: "ran", note: "Run on Node.js 24. The output matches the comments." },
      },
    ],
    mistakes: [
      { mistake: "Building JSON by joining strings", fix: "One quote or line break inside a value breaks it. Build an object and let the language serialise it." },
      { mistake: "Parsing without handling failure", fix: "Networks return HTML error pages and cut-off bodies. Catch the error and say what you were trying to read." },
      { mistake: "Pasting live data into an online formatter", fix: "Remove personal details and secrets first, or use a tool that works only in your browser. Tokens in a pasted response still work." },
    ],
    alternatives: [
      { name: "YAML", when: "People write the file by hand and need comments. Take care with its automatic type conversion." },
      { name: "TOML", when: "You need a simple configuration file with sections." },
      { name: "Protocol Buffers", when: "You control both sides and need small messages with a strict schema." },
    ],
    worksWith: ["rest", "typescript", "nodejs", "python", "mongodb"],
    checklist: [
      "List the six kinds of JSON value",
      "Explain why a large identifier should be sent as text",
      "Agree a date format and write it down",
      "Validate incoming data against a schema",
      "Handle a response that is not JSON at all",
    ],
    faqs: [
      { question: "Can JSON have comments?", answer: "No. Some tools accept a variation, often called JSONC or JSON5, but a standard parser will reject it. Check what your tool supports before adding any." },
      { question: "Why does my JSON fail to parse?", answer: "The usual causes are single quotes, a trailing comma, an unescaped line break, or an HTML error page where JSON was expected. Look at the first few characters of the text before anything else." },
      { question: "Is JSON the same as a JavaScript object?", answer: "No. JSON is text. A JavaScript object is a value in memory, and can hold functions, dates and undefined, none of which JSON can represent." },
    ],
    version: {
      checked: "RFC 8259",
      text: "The format is stable and has no versions. RFC 8259, published in 2017, is the current internet standard. JSON Schema is a separate project with its own dated releases.",
      sourceUrl: "https://www.rfc-editor.org/rfc/rfc8259.html",
    },
    references: [
      { name: "RFC 8259: the JSON data interchange format", url: "https://www.rfc-editor.org/rfc/rfc8259.html", type: "standards" },
      { name: "MDN: JSON", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON", type: "official" },
      { name: "JSON Schema", url: "https://json-schema.org/", type: "standards" },
    ],
    related: {
      tools: [
        { slug: "json-formatter", why: "Format JSON and find the character that breaks it" },
        { slug: "json-to-typescript", why: "Generate TypeScript types from a sample" },
        { slug: "base64-encoder-decoder", why: "Encode small binary values, which JSON cannot hold directly" },
      ],
      paths: ["web-foundations", "full-stack-javascript"],
      careers: ["frontend-developer", "backend-developer"],
      terms: ["api"],
      editorial: ["rest-vs-graphql"],
    },
    seo: { title: "JSON explained: rules, common errors and limits", keywords: ["what is JSON", "why does my JSON fail to parse", "JSON large numbers", "JSON comments"] },
    ...reviewedOn("2026-12-24", "2027-12-24", "P1"),
    featured: false,
  },
  {
    slug: "regular-expressions",
    name: "Regular expressions",
    category: "apis-formats",
    kind: "Text pattern language",
    summary: "Regular expressions describe patterns in text. They are useful for finding, checking and rewriting strings, and easy to make unreadable or unsafe.",
    overview: [
      "A regular expression, or regex, is a compact description of what some text looks like. Editors, command-line tools and nearly every programming language can search with one.",
      "They are at their best with small, regular structures: a date, a reference number, repeated spaces. They are the wrong tool for nested formats such as HTML, and for deciding whether an email address really exists.",
    ],
    problem: "Checking characters one at a time takes many lines of code for a simple idea such as 'two letters, then four digits'. A pattern says it in a few characters, and the same knowledge carries across tools.",
    howItWorks: {
      intro: "Most languages use a backtracking engine. Knowing how it retries explains both greedy matching and slow patterns.",
      steps: [
        { title: "Start at the first position", text: "The engine tries to match the pattern from the first character." },
        { title: "Take as much as possible", text: "Quantifiers such as `*` and `+` are greedy, so they grab everything they can." },
        { title: "Step back when stuck", text: "If the rest does not match, the engine gives characters back and tries again." },
        { title: "Move along or report", text: "If every option fails, it moves one position forward. Otherwise it returns the match and its groups." },
      ],
    },
    useCases: [
      "Finding and replacing text across a project",
      "Checking the format of a reference or postcode before a real lookup",
      "Pulling fields out of consistent log lines",
    ],
    strengths: [
      "Compact, and available in almost every editor and language",
      "Named groups make extracted values easy to understand",
      "Quick to try out against sample text",
    ],
    limitations: [
      "Patterns become hard to read as they grow",
      "Syntax and features differ between languages",
      "Some patterns take a very long time on hostile input",
    ],
    useWhen: [
      "The text has a simple, regular structure",
      "You are making a one-off change across many files",
      "You can list examples that should and should not match",
    ],
    avoidWhen: [
      "The format is nested, such as HTML or JSON. Use a parser",
      "An ordinary function such as `startsWith` or `split` says the same thing more clearly",
    ],
    gettingStarted: [
      { title: "Collect examples first", text: "Write down several strings that should match and several that should not. They become your tests." },
      { title: "Learn a small core", text: "Character classes, `+`, `*`, `?`, groups and the anchors `^` and `$` cover most daily use." },
      { title: "Build in small steps", text: "Add one piece at a time in a tester and watch what stops matching." },
    ],
    examples: [
      {
        id: "regex-named-groups",
        title: "Extract parts of a reference with named groups",
        explanation: "The anchors make sure the whole string matches, not just part of it. Naming the groups means the code still works if someone adds another group later.",
        language: "javascript",
        code: String.raw`const REFERENCE = /^(?<team>[A-Z]{2})-(?<year>\d{4})-(?<number>\d+)$/;

function parseReference(text) {
  const match = REFERENCE.exec(text.trim());
  return match ? { ...match.groups } : null;
}

console.log(parseReference("QA-2026-118"));
// { team: 'QA', year: '2026', number: '118' }

console.log(parseReference("see QA-2026-118"));
// null`,
        check: { status: "ran", note: "Run on Node.js 24. The output matches the comments." },
      },
    ],
    mistakes: [
      { mistake: "Leaving out the anchors when validating", fix: "Without `^` and `$`, a pattern passes if it matches anywhere in the text. Anchor both ends, or use a function that matches the whole string." },
      { mistake: "Nesting quantifiers, as in `(a+)+`", fix: "On text that almost matches, the engine may try a huge number of combinations and freeze the program. Rewrite the pattern so each character can match in only one way, and limit input length." },
      { mistake: "Rejecting real names and addresses", fix: "Names contain spaces, hyphens, apostrophes and letters from many scripts. Check that a name is present, and confirm an email address by sending a message to it." },
    ],
    alternatives: [
      { name: "String functions", when: "You are looking for fixed text, or splitting on one character." },
      { name: "A parser", when: "The format has nesting, quoting or escapes, as HTML, CSV and JSON do." },
    ],
    worksWith: ["nodejs", "python", "typescript"],
    checklist: [
      "Write five strings that should match and five that should not",
      "Explain the difference between `.*` and `.*?`",
      "Use a named group in a real script",
      "Rewrite a pattern that contains nested quantifiers",
      "Leave a comment with an example match beside every pattern",
    ],
    faqs: [
      { question: "Why does my pattern match too much?", answer: "Quantifiers are greedy, so `.*` runs to the end and then steps back. Add `?` to make it lazy or, better, name what you want to exclude, as in `[^\"]*`." },
      { question: "Are regular expressions the same in every language?", answer: "The core is similar, but details differ: named group syntax, lookbehind, Unicode handling and flags. Test in the language you will use." },
      { question: "Can I check an email address with a regex?", answer: "Only roughly. A simple check for text, an @ sign and a domain catches typing mistakes. Only a delivered message proves that the address works." },
    ],
    version: {
      checked: "ECMAScript, checked on Node.js 24",
      text: "There is no single standard. This page follows JavaScript. Python, PCRE and the RE2 family differ in features, and RE2-based engines avoid runaway backtracking altogether.",
      sourceUrl: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions",
    },
    references: [
      { name: "MDN: regular expressions guide", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions", type: "official" },
      { name: "OWASP: regular expression denial of service", url: "https://community.owasp.org/attacks/Regular_expression_Denial_of_Service_-_ReDoS", type: "community" },
      { name: "Python: regular expression operations", url: "https://docs.python.org/3/library/re.html", type: "official" },
    ],
    related: {
      tools: [
        { slug: "regex-tester", why: "Build a pattern step by step and see each match and group" },
        { slug: "text-cleaner", why: "Handle common clean-up jobs without writing a pattern" },
      ],
      paths: ["frontend-javascript"],
      careers: ["software-qa-engineer", "backend-developer", "data-engineer"],
      terms: [],
      editorial: [],
    },
    seo: { title: "Regular expressions explained with safe examples", keywords: ["regular expressions explained", "regex named groups", "regex greedy vs lazy", "catastrophic backtracking"] },
    ...reviewedOn("2026-12-24", "2027-12-24", "P1"),
    featured: false,
  },
];
