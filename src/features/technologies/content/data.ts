import { reviewedOn, type Technology } from "../schema";

export const DATA: Technology[] = [
  {
    slug: "postgresql",
    name: "PostgreSQL",
    category: "data",
    kind: "Relational database",
    summary: "PostgreSQL is an open-source relational database. It enforces rules about your data, handles many users at once, and stores JSON, text search and more.",
    overview: [
      "PostgreSQL stores data in tables and lets you ask questions of it with SQL. You describe the rules once, such as 'every order belongs to a customer', and the database refuses anything that breaks them.",
      "It is a dependable first choice for most web applications, because it covers ordinary needs well and has room for unusual ones. You can often add search, JSON documents or vector similarity before you need a second system.",
    ],
    problem: "Application code changes often and several programs may write to the same data. If the rules live only in that code, one bug or one forgotten script leaves records that contradict each other. A relational database keeps the rules beside the data, where every program has to follow them.",
    howItWorks: {
      intro: "A query passes through a few stages. Knowing them helps you read a query plan and see why something is slow.",
      steps: [
        { title: "Parse and check", text: "The server checks the SQL, the table names and your permissions." },
        { title: "Plan", text: "The planner estimates the cost of different routes, such as scanning a table or using an index, and picks one." },
        { title: "Execute on a snapshot", text: "Each statement sees a consistent view of the data, so readers and writers rarely block each other." },
        { title: "Record changes in the log", text: "Changes reach the write-ahead log before a commit is confirmed, so they survive a crash." },
      ],
    },
    useCases: [
      "Accounts, orders, bookings and other records that relate to each other",
      "Reports that join and total data in ways nobody planned at the start",
      "Applications that mix structured fields with some flexible JSON",
      "Location data with PostGIS, or similarity search with pgvector",
    ],
    strengths: [
      "Constraints and transactions keep data correct when code is wrong",
      "One system can cover relational data, JSON, text search and queues at modest scale",
      "A permissive licence, clear documentation and many hosting options",
    ],
    limitations: [
      "Changing a large busy table needs care, because some changes lock it",
      "Each connection has a cost, so many small serverless functions need a connection pooler",
      "Spreading writes over several machines needs extensions or a different product",
    ],
    useWhen: [
      "Your data has relationships and rules that must always hold",
      "You do not yet know every question you will ask of the data",
      "You want one well-understood system and no specialist databases",
    ],
    avoidWhen: [
      "The data belongs to one device or one small program. SQLite needs no server",
      "You only need a fast temporary cache. Redis or Valkey is built for that",
    ],
    gettingStarted: [
      { title: "Start a local server", text: "This runs a disposable copy in a container. The password is for local use only.", command: "docker run --name pg -e POSTGRES_PASSWORD=local-only -p 5432:5432 -d postgres:19" },
      { title: "Open a prompt", text: "Use `\\dt` to list tables and `\\q` to leave.", command: "docker exec -it pg psql -U postgres" },
      { title: "Learn the query plan early", text: "Put `EXPLAIN ANALYZE` in front of a slow SELECT. It runs the query and shows where the time went." },
    ],
    examples: [
      {
        id: "postgresql-constraints",
        title: "Let the database protect the data",
        explanation: "The table allows only known statuses and positive amounts, and a booking must point to a real event. The query counts places per event, including events with none, which is why it uses a left join.",
        language: "sql",
        code: String.raw`CREATE TABLE events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title text NOT NULL
);

CREATE TABLE bookings (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id bigint NOT NULL REFERENCES events (id),
  places integer NOT NULL CHECK (places > 0),
  status text NOT NULL CHECK (status IN ('held', 'confirmed', 'cancelled'))
);

-- PostgreSQL does not index foreign keys for you.
CREATE INDEX bookings_event_id_idx ON bookings (event_id);

INSERT INTO events (title) VALUES ('Open day'), ('Workshop');
INSERT INTO bookings (event_id, places, status)
VALUES (1, 2, 'confirmed'), (1, 3, 'confirmed'), (1, 1, 'cancelled');

SELECT e.title, coalesce(sum(b.places), 0) AS places_confirmed
FROM events e
LEFT JOIN bookings b ON b.event_id = e.id AND b.status = 'confirmed'
GROUP BY e.id
ORDER BY e.id;
-- Open day | 5
-- Workshop | 0`,
        check: { status: "ran", note: "Run on PGlite, a PostgreSQL build for JavaScript. A row with zero places was rejected as expected." },
      },
    ],
    mistakes: [
      { mistake: "Joining user input into an SQL string", fix: "Pass values as parameters through your driver. This prevents SQL injection, and escaping by hand is not a safe substitute." },
      { mistake: "Adding indexes by guesswork", fix: "Each index slows writes and takes space. Look at the plan for a real slow query, add the index it needs, then check that it is used." },
      { mistake: "Counting a backup that was never restored", fix: "Practise a restore on a spare server and time it. Until then you do not know whether the backup works or how long recovery takes." },
    ],
    alternatives: [
      { name: "SQLite", slug: "sqlite", when: "One application on one machine owns the data." },
      { name: "MongoDB", slug: "mongodb", when: "You read and write whole documents whose shape varies, and rarely join across them." },
      { name: "MySQL", when: "Your host, team or existing software already depends on it. It is also a capable relational database." },
    ],
    worksWith: ["nodejs", "python", "redis", "graphql", "retrieval-augmented-generation", "docker"],
    checklist: [
      "Design tables with primary keys, foreign keys and constraints",
      "Write a join and explain why it is inner or left",
      "Wrap two related changes in one transaction",
      "Read a query plan and find the slowest step",
      "Restore a backup into an empty database",
    ],
    faqs: [
      { question: "Is PostgreSQL free for commercial use?", answer: "Yes. The PostgreSQL Licence is a permissive open-source licence. You pay for hosting and time, not for the database." },
      { question: "Can PostgreSQL store JSON?", answer: "Yes. The `jsonb` type can be queried and indexed. Use it for parts of a record that really do vary, and keep the fields you filter, join or validate as ordinary columns." },
      { question: "When should I add another database?", answer: "When you can measure a need PostgreSQL does not meet. Each extra system needs backups, monitoring, security updates and someone who understands it." },
    ],
    version: {
      checked: "PostgreSQL 19",
      text: "A new major version arrives about once a year, and each is supported for five years. Moving between major versions needs a planned upgrade. Minor releases carry only fixes, so apply them promptly.",
      sourceUrl: "https://www.postgresql.org/support/versioning/",
    },
    references: [
      { name: "PostgreSQL documentation", url: "https://www.postgresql.org/docs/current/", type: "official" },
      { name: "PostgreSQL: indexes", url: "https://www.postgresql.org/docs/current/indexes.html", type: "official" },
      { name: "PostgreSQL: using EXPLAIN", url: "https://www.postgresql.org/docs/current/using-explain.html", type: "official" },
      { name: "PostgreSQL: versioning policy", url: "https://www.postgresql.org/support/versioning/", type: "official" },
    ],
    related: {
      tools: [
        { slug: "uuid-generator", why: "Create sample identifiers when testing a table that uses UUID keys" },
        { slug: "json-formatter", why: "Check a document before storing it in a jsonb column" },
      ],
      paths: ["full-stack-javascript"],
      careers: ["backend-developer", "data-engineer", "full-stack-developer"],
      terms: ["database-index", "database-transaction", "backend-service"],
      editorial: ["database-indexes-explained", "postgresql-vs-mongodb", "choosing-a-database-for-a-web-app", "full-stack-javascript-roadmap"],
    },
    seo: { title: "PostgreSQL explained: strengths, limits and SQL", keywords: ["what is PostgreSQL", "when to use PostgreSQL", "PostgreSQL constraints example", "PostgreSQL JSON"] },
    ...reviewedOn("2026-12-24", "2027-06-24", "P0"),
    featured: true,
  },
  {
    slug: "sqlite",
    name: "SQLite",
    category: "data",
    kind: "Embedded database",
    summary: "SQLite is a small relational database that runs inside your program and keeps everything in one file. There is no server to install, secure or restart.",
    overview: [
      "Most databases are programs you connect to. SQLite is a library your program includes. It reads and writes one ordinary file, and still gives you SQL, transactions and indexes.",
      "Its makers describe it as competing with opening a file, not with server databases. That is the best way to think about it: use it wherever you were about to invent a file format.",
    ],
    problem: "Desktop tools, phone apps, tests and small sites need structured storage, but running a database server for them adds installation, passwords and maintenance out of all proportion. SQLite gives them real queries and safe writes with nothing to operate.",
    howItWorks: {
      intro: "There is no network and no separate process, which removes both delay and a whole class of failure.",
      steps: [
        { title: "Your program calls a function", text: "A query is a direct call into the library, not a message to a server." },
        { title: "SQL becomes a small program", text: "SQLite compiles each statement into bytecode and runs it on an internal virtual machine." },
        { title: "Pages are read from one file", text: "Tables and indexes are stored as trees of pages inside the database file." },
        { title: "One writer commits at a time", text: "In write-ahead logging mode, readers can continue while a single writer adds changes." },
      ],
    },
    useCases: [
      "Mobile, desktop and command-line applications",
      "Small and medium websites on one server",
      "Automated tests that need a quick real database",
      "Sharing a dataset as a single file that anyone can query",
    ],
    strengths: [
      "Nothing to install or administer beyond the library",
      "Very fast for reads, because there is no network trip",
      "In the public domain, and stable enough to use as a long-term file format",
    ],
    limitations: [
      "Only one write can happen at a time in each database file",
      "Column types are flexible by default, so wrong types can be stored unless a table is STRICT",
      "It is not suited to a file on a network share or to several servers writing together",
    ],
    useWhen: [
      "One application on one machine owns the data",
      "Reads greatly outnumber writes",
      "You want to avoid the work of running a database server",
    ],
    avoidWhen: [
      "Several servers must write to the same data",
      "Your host deletes local files on each deployment, as many container platforms do",
    ],
    gettingStarted: [
      { title: "Check whether you have it", text: "Many systems and languages already include SQLite. Python has a module in its standard library.", command: "python -c \"import sqlite3; print(sqlite3.sqlite_version)\"" },
      { title: "Turn on write-ahead logging", text: "Run `PRAGMA journal_mode = WAL;` once per database file so that readers do not block the writer." },
      { title: "Turn on foreign keys", text: "Run `PRAGMA foreign_keys = ON;` for every connection. SQLite does not enforce them otherwise." },
    ],
    examples: [
      {
        id: "sqlite-node-strict",
        title: "Use SQLite from Node.js with strict types",
        explanation: "The `STRICT` keyword makes SQLite reject a value of the wrong type. Values are passed as parameters, never joined into the SQL text.",
        language: "javascript",
        code: String.raw`import { DatabaseSync } from "node:sqlite";

const db = new DatabaseSync(":memory:"); // use a file path to keep the data
db.exec("PRAGMA foreign_keys = ON");
db.exec(${"`"}
  CREATE TABLE tasks (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1))
  ) STRICT
${"`"});

const add = db.prepare("INSERT INTO tasks (title) VALUES (?)");
add.run("Write the tests");
add.run("Check the contrast");

const open = db.prepare("SELECT title FROM tasks WHERE done = 0 ORDER BY id");
console.log(open.all().map((task) => task.title));
// [ 'Write the tests', 'Check the contrast' ]`,
        check: { status: "ran", note: "Run on Node.js 24, where the module prints an experimental warning." },
      },
    ],
    mistakes: [
      { mistake: "Assuming foreign keys are enforced", fix: "They are off by default for compatibility. Turn them on for each connection, before the first query." },
      { mistake: "Copying the database file while it is being written", fix: "The copy may be damaged. Use the backup API or `VACUUM INTO`, which produce a consistent file." },
      { mistake: "Treating 'database is locked' as a fault in SQLite", fix: "Two writers met. Set a busy timeout, keep write transactions short, and avoid doing slow work inside one." },
    ],
    alternatives: [
      { name: "PostgreSQL", slug: "postgresql", when: "Several servers or services write to the same data, or you need roles and network access." },
      { name: "IndexedDB", when: "The data must live in a web browser without adding a library." },
      { name: "DuckDB", when: "You also want one local file, but the work is analysing large tables, not recording transactions." },
    ],
    worksWith: ["nodejs", "python"],
    checklist: [
      "Create a STRICT table with a constraint",
      "Turn on write-ahead logging and foreign keys",
      "Run several inserts in one transaction and compare the time",
      "Back up a database that is in use",
      "Explain when one writer at a time becomes a problem",
    ],
    faqs: [
      { question: "Can SQLite run a real website?", answer: "Yes, on a single server. The SQLite project says any site with fewer than 100,000 hits a day should work fine, and calls that a cautious figure. Heavy simultaneous writing is the real limit." },
      { question: "Is SQLite only for testing?", answer: "No. It is used in production inside phones, browsers and desktop software. Be careful testing on SQLite if production uses PostgreSQL, though, because their types and features differ." },
    ],
    version: {
      checked: "SQLite 3.55",
      text: "The file format has stayed backwards compatible since version 3 arrived in 2004. STRICT tables need 3.37 or later. The Node.js module is marked as a release candidate, so pin your Node.js version if you depend on it.",
      sourceUrl: "https://nodejs.org/api/sqlite.html",
    },
    references: [
      { name: "SQLite: appropriate uses", url: "https://www.sqlite.org/whentouse.html", type: "official" },
      { name: "SQLite: write-ahead logging", url: "https://www.sqlite.org/wal.html", type: "official" },
      { name: "SQLite: STRICT tables", url: "https://www.sqlite.org/stricttables.html", type: "official" },
      { name: "Node.js SQLite module", url: "https://nodejs.org/api/sqlite.html", type: "official" },
    ],
    related: {
      tools: [],
      paths: ["full-stack-javascript"],
      careers: ["backend-developer", "mobile-developer"],
      terms: ["database-transaction", "database-index"],
      editorial: ["database-indexes-explained", "choosing-a-database-for-a-web-app", "choosing-a-stack-for-a-small-web-product"],
    },
    seo: { title: "SQLite explained: when one file is enough", keywords: ["when to use SQLite", "SQLite vs PostgreSQL", "SQLite in production", "SQLite database is locked"] },
    ...reviewedOn("2026-12-24", "2027-12-24", "P1"),
    featured: false,
  },
  {
    slug: "mongodb",
    name: "MongoDB",
    category: "data",
    kind: "Document database",
    summary: "MongoDB stores records as JSON-like documents. Related data can sit together in one record, which suits applications that read and write whole objects.",
    overview: [
      "MongoDB keeps documents in collections. A document can hold lists and nested objects, so an article and its sections can be one record where a relational design would use several tables.",
      "Flexible does not mean there is no design. You move the decisions from tables to access patterns: what is read together should usually be stored together. Getting that right matters as much as a relational schema does.",
    ],
    problem: "Some data has a natural shape that splits awkwardly into rows: product catalogues where every category has different fields, form submissions, content with nested blocks. Storing the whole object avoids rebuilding it from many tables on every read.",
    howItWorks: {
      intro: "The document is the unit of storage and of safety. Most design advice follows from that.",
      steps: [
        { title: "The application sends a document", text: "Drivers convert native objects to BSON, a binary format with more types than JSON, such as dates." },
        { title: "Optional validation runs", text: "A collection can carry schema rules that reject documents missing required fields." },
        { title: "One document changes as a unit", text: "An update to a single document fully happens or does not happen, however many fields it touches." },
        { title: "The change is replicated", text: "A replica set copies it to other members, and one of them can take over if the primary fails." },
      ],
    },
    useCases: [
      "Catalogues where items have very different attributes",
      "Content management with nested blocks",
      "Event or device data stored as self-contained records",
    ],
    strengths: [
      "Records match the objects used in application code",
      "Replication and spreading data across machines are built in",
      "Fields can be added without a migration that locks a table",
    ],
    limitations: [
      "Copying data between documents means you must keep the copies in step",
      "Queries across collections are possible but less natural than SQL joins",
      "The server uses the SSPL licence, which the Open Source Initiative does not recognise as open source",
    ],
    useWhen: [
      "You usually load and save one whole object",
      "Records in the same collection really do differ in shape",
      "You know your main read patterns already",
    ],
    avoidWhen: [
      "The data is mostly relationships, such as people, orders, payments and permissions",
      "You chose it only to avoid designing a schema. The design work returns later and costs more",
    ],
    gettingStarted: [
      { title: "Run a local server", text: "This starts a disposable copy with no password, so keep it on your own machine.", command: "docker run --name mongo -p 127.0.0.1:27017:27017 -d mongo" },
      { title: "Open the shell", text: "Use `show dbs` to list databases.", command: "docker exec -it mongo mongosh" },
      { title: "List your queries first", text: "Write down the screens and jobs that read data and how often. Design documents to serve those, then add indexes to match." },
    ],
    examples: [
      {
        id: "mongodb-validation",
        title: "Add rules to a flexible collection",
        explanation: "Validation keeps the fields every record needs while leaving room for others. The index matches the most common query, which finds published articles by date.",
        language: "javascript",
        code: String.raw`// Run in mongosh
db.createCollection("articles", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["title", "status", "publishedAt"],
      properties: {
        title: { bsonType: "string", minLength: 1 },
        status: { enum: ["draft", "published"] },
        publishedAt: { bsonType: ["date", "null"] },
      },
    },
  },
});

db.articles.createIndex({ status: 1, publishedAt: -1 });

db.articles.insertOne({
  title: "Choosing a database",
  status: "published",
  publishedAt: new Date(),
  sections: [{ heading: "Start with the questions", minutes: 2 }],
});

db.articles.find({ status: "published" }).sort({ publishedAt: -1 }).limit(10);`,
        check: { status: "not-run", note: "Checked against the MongoDB documentation, but not run. No MongoDB server was available during the review." },
      },
    ],
    mistakes: [
      { mistake: "Letting a list inside a document grow without limit", fix: "Documents have a maximum size of 16 MB and slow down well before that. Store unbounded items, such as comments, as their own documents." },
      { mistake: "Copying a relational design table by table", fix: "You keep the joins and lose the constraints. Group data by how it is read, or choose a relational database." },
      { mistake: "Passing request data straight into a query", fix: "An attacker can send an object such as `{ \"$ne\": null }` where you expect text. Check types before building the query." },
    ],
    alternatives: [
      { name: "PostgreSQL", slug: "postgresql", when: "Relationships and rules matter. Its jsonb type covers a moderate amount of flexible data." },
      { name: "Firestore", when: "You want a hosted document store with live updates to phones and browsers, and accept being tied to one provider." },
    ],
    worksWith: ["nodejs", "json", "docker"],
    checklist: [
      "Decide whether to embed or reference, and give the reason",
      "Add validation to a collection",
      "Create an index for a real query and confirm it is used",
      "Explain what is safe to change without a transaction",
      "Turn on authentication before exposing a server to a network",
    ],
    faqs: [
      { question: "Does MongoDB support transactions?", answer: "Yes, across several documents and collections. A change to a single document is already atomic, so good document design reduces how often you need one." },
      { question: "Is MongoDB schemaless?", answer: "The database does not demand a schema, but your code always assumes one. Write it down, and enforce the important parts with validation." },
      { question: "Is MongoDB open source?", answer: "Its server code is public, under the Server Side Public License. The Open Source Initiative has not approved that licence. If your organisation has a licence policy, check it first." },
    ],
    version: {
      checked: "MongoDB 9.0",
      text: "Support periods differ between yearly major releases and the smaller releases between them. For a server you run yourself, check the end date before choosing a version.",
      sourceUrl: "https://www.mongodb.com/legal/support-policy/lifecycles",
    },
    references: [
      { name: "MongoDB: data modelling", url: "https://www.mongodb.com/docs/manual/data-modeling/", type: "official" },
      { name: "MongoDB: schema validation", url: "https://www.mongodb.com/docs/manual/core/schema-validation/", type: "official" },
      { name: "MongoDB: transactions", url: "https://www.mongodb.com/docs/manual/core/transactions/", type: "official" },
      { name: "MongoDB: SSPL questions and answers", url: "https://www.mongodb.com/legal/licensing/server-side-public-license/faq", type: "official" },
    ],
    related: {
      tools: [{ slug: "json-formatter", why: "Format and check a sample document while you design its shape" }],
      paths: [],
      careers: ["backend-developer", "data-engineer"],
      terms: ["database-index", "database-transaction"],
      editorial: ["postgresql-vs-mongodb", "choosing-a-database-for-a-web-app"],
    },
    seo: { title: "MongoDB explained: when documents fit your data", keywords: ["what is MongoDB", "when to use MongoDB", "MongoDB schema design", "is MongoDB open source"] },
    ...reviewedOn("2026-12-24", "2027-06-24", "P1"),
    featured: false,
  },
  {
    slug: "redis",
    name: "Redis",
    category: "data",
    kind: "In-memory data store",
    summary: "Redis keeps data in memory for very fast access. Teams use it for caching, sessions, rate limits and queues, usually next to a main database.",
    overview: [
      "Redis stores values under keys and keeps them in memory. The values can be more than text: lists, sets, sorted sets, hashes and streams each come with operations that run on the server.",
      "It usually supports another database. A good test is to ask what would happen if Redis lost everything right now. If the answer is 'the site slows down for a while', you are using it as intended.",
    ],
    problem: "Some work is repeated constantly: the same popular query, the same session lookup, the same check on how often someone has tried to sign in. Doing it in the main database spends its capacity on answers that hardly change. A shared in-memory store takes that load away.",
    howItWorks: {
      intro: "The most common pattern is called cache-aside. The application stays in charge and Redis holds copies.",
      steps: [
        { title: "Look in the cache", text: "The application asks Redis for a key such as `guide:42`." },
        { title: "On a miss, ask the database", text: "The main database remains the source of truth and answers the first request." },
        { title: "Store it with an expiry", text: "The result is saved with a time limit, so an old copy cannot live for ever." },
        { title: "Remove it on change", text: "When the record is updated, the application deletes the key and the next read fetches a new copy." },
      ],
    },
    useCases: [
      "Caching the results of slow or popular queries",
      "Sessions shared by several web servers",
      "Rate limiting sign-in attempts and API calls",
      "Leaderboards and counters, using sorted sets",
    ],
    strengths: [
      "Very low delay, because data is served from memory",
      "Commands run one at a time, so a counter can be updated safely by many clients",
      "Expiry is built in for every key",
    ],
    limitations: [
      "The data has to fit in memory, which costs more than disk",
      "Depending on settings, the most recent writes can be lost in a crash",
      "Cached copies go stale, and deciding when to remove them is hard",
    ],
    useWhen: [
      "You have measured a slow, repeated read",
      "Several servers need to share short-lived state",
      "Losing the data would be a nuisance, not a disaster",
    ],
    avoidWhen: [
      "A better index would make the query fast enough. Try that first",
      "You have a single server, where a small cache inside the process may do",
    ],
    gettingStarted: [
      { title: "Run it locally", text: "Bind it to your own machine. An open Redis server on the internet is quickly found and abused.", command: "docker run --name redis -p 127.0.0.1:6379:6379 -d redis" },
      { title: "Try a key that expires", text: "Set a value for 60 seconds, then watch the time run down with TTL.", command: "docker exec -it redis redis-cli SET greeting hello EX 60" },
      { title: "Choose what happens when memory is full", text: "Set a memory limit and an eviction policy on purpose. For a pure cache, `allkeys-lru` is a common starting point." },
    ],
    examples: [
      {
        id: "redis-cache-aside",
        title: "The cache-aside pattern, separate from any client library",
        explanation: "The function needs only `get` and `set`, so it can be tested without a server. If the cache fails, it carries on to the database, because a cache should never be able to take the site down.",
        language: "typescript",
        code: String.raw`interface Cache {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
}

async function cached<T>(
  cache: Cache,
  key: string,
  ttlSeconds: number,
  load: () => Promise<T>,
): Promise<T> {
  try {
    const hit = await cache.get(key);
    if (hit !== null) return JSON.parse(hit) as T;
  } catch {
    // Cache unavailable: carry on to the source of truth.
  }

  const value = await load();
  await cache.set(key, JSON.stringify(value), ttlSeconds).catch(() => {});
  return value;
}

// A stand-in for Redis, so the pattern can run anywhere.
const store = new Map<string, string>();
const memory: Cache = {
  get: async (key) => store.get(key) ?? null,
  set: async (key, value) => void store.set(key, value),
};

let queries = 0;
const loadGuide = async () => ({ id: 42, reads: ++queries });

await cached(memory, "guide:42", 60, loadGuide);
await cached(memory, "guide:42", 60, loadGuide);
console.log(queries); // 1`,
        check: { status: "ran", note: "Type-checked and run on Node.js 24 with the in-memory stand-in, not with a Redis server." },
      },
    ],
    mistakes: [
      { mistake: "Caching without an expiry", fix: "Give every cached key a time limit, even a long one. It caps how long a missed deletion can show old data." },
      { mistake: "Letting many requests rebuild the same expired key", fix: "Add a little randomness to expiry times and let one request do the rebuild while others wait or use the old value." },
      { mistake: "Running `KEYS *` on a live server", fix: "It blocks every other command while it walks the whole keyspace. Use `SCAN`, which works in small steps." },
    ],
    alternatives: [
      { name: "Valkey", when: "You want a compatible server under a permissive open-source licence, governed by the Linux Foundation." },
      { name: "Memcached", when: "You only need a simple cache of text or binary values." },
      { name: "PostgreSQL", slug: "postgresql", when: "The load is modest. A well-indexed table can handle sessions or a queue without another system." },
    ],
    worksWith: ["postgresql", "nodejs", "python", "docker"],
    checklist: [
      "Explain what happens to your application if Redis disappears",
      "Set an expiry on every cached key",
      "Remove a cached value when its source changes",
      "Pick an eviction policy and give the reason",
      "Build a rate limiter using a counter and an expiry",
    ],
    faqs: [
      { question: "Can Redis be my main database?", answer: "It can save data to disk, so it is possible. You would give up relational queries and constraints, pay for memory, and need to understand how each persistence setting can lose writes. For most applications it works better as a companion." },
      { question: "What is the difference between Redis and Valkey?", answer: "Valkey was started from Redis in 2024 after Redis changed its licence. They share most commands, and each has since added features of its own. Check your client library and host before switching." },
      { question: "Is Redis open source again?", answer: "Since Redis 8 you can choose the AGPLv3, which is a recognised open-source licence, or one of two source-available licences. Ask whoever handles licences whether the AGPL suits your use." },
    ],
    version: {
      checked: "Redis 8.12",
      text: "Licensing depends on version: from Redis 8 you choose between RSALv2, SSPLv1 and AGPLv3. Older tutorials may describe different terms.",
      sourceUrl: "https://redis.io/legal/licenses/",
    },
    references: [
      { name: "Redis: develop with Redis", url: "https://redis.io/docs/latest/develop/", type: "official" },
      { name: "Redis: key eviction", url: "https://redis.io/docs/latest/develop/reference/eviction/", type: "official" },
      { name: "Redis: persistence", url: "https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/", type: "official" },
      { name: "Redis licences", url: "https://redis.io/legal/licenses/", type: "official" },
      { name: "Valkey project", url: "https://valkey.io/", type: "official" },
    ],
    related: {
      tools: [],
      paths: [],
      careers: ["backend-developer", "site-reliability-engineer"],
      terms: ["caching", "backend-service"],
      editorial: ["choosing-a-database-for-a-web-app"],
    },
    seo: { title: "Redis explained: caching patterns and pitfalls", keywords: ["what is Redis used for", "Redis cache-aside pattern", "Redis vs Valkey", "Redis licence"] },
    ...reviewedOn("2026-12-24", "2027-06-24", "P1"),
    featured: false,
  },
];
