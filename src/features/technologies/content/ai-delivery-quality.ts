import { reviewedOn, type Technology } from "../schema";

export const AI_DELIVERY_QUALITY: Technology[] = [
  {
    slug: "model-context-protocol",
    name: "Model Context Protocol (MCP)",
    category: "ai",
    kind: "AI integration protocol",
    summary: "MCP is an open protocol that lets AI applications use outside tools and data through one common interface, so each connection is not built from scratch.",
    overview: [
      "An MCP server offers things an AI application can use: tools it can call, resources it can read and prompts it can reuse. An application that speaks the protocol can work with any such server.",
      "MCP standardises the connection. It does not decide whether a tool is safe, whether the model picks the right one, or whether the person agreed. Those stay the job of whoever builds the application and the server.",
    ],
    problem: "Connecting several AI applications to several systems means a custom integration for each pair. With a shared protocol, a system is wrapped once and an application learns to connect once.",
    howItWorks: {
      intro: "Three roles take part: the host application, a client inside it, and the server that offers tools.",
      steps: [
        { title: "The client asks what is offered", text: "It requests the list of tools, each with a name, a description and an input schema." },
        { title: "The model proposes a call", text: "The host passes the descriptions to the model, which may suggest a tool and its arguments." },
        { title: "The host decides", text: "It can ask the person to approve, refuse the call or apply a policy. The model does not act directly." },
        { title: "The server runs the tool", text: "It checks the input, does the work with its own permissions and returns a result." },
      ],
    },
    useCases: [
      "Letting a coding assistant query documentation or an issue tracker",
      "Giving several AI applications the same controlled access to one system",
      "Offering a small set of safe, read-only lookups over internal data",
    ],
    strengths: [
      "One server can work with many AI applications",
      "Tool inputs are described by a schema that can be checked",
      "An open specification, with official libraries in several languages",
    ],
    limitations: [
      "The specification is still changing in ways that affect existing servers",
      "Every connected tool adds text to the model's context, which costs money and attention",
      "Text returned by a tool can carry instructions meant to mislead the model",
    ],
    useWhen: [
      "More than one AI application should use the same capability",
      "You want a clear boundary where permissions and logging can live",
      "The people using it already work in an application that supports MCP",
    ],
    avoidWhen: [
      "Your own program calls one model and one API. An ordinary function is simpler",
      "You cannot say who approves an action, or how to undo it",
    ],
    gettingStarted: [
      { title: "Try a server someone else maintains", text: "Connect a well-known read-only server to an application you already use, and watch which calls it makes." },
      { title: "Install the TypeScript library", text: "The server package follows the current specification. Older tutorials use a different package name.", command: "npm install @modelcontextprotocol/server zod" },
      { title: "Test with the Inspector", text: "It lets you call a server by hand, without a model.", command: "npx @modelcontextprotocol/inspector" },
    ],
    examples: [
      {
        id: "mcp-read-only-tool",
        title: "A server with one read-only tool",
        explanation: "The input is limited to known values and the answer comes from fixed data, so the tool can do very little harm. Over standard input and output, logs must go to `console.error`, because printed text would corrupt the messages.",
        language: "typescript",
        code: String.raw`import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";

const OPENING_TIMES = {
  library: "Monday to Friday, 9am to 5pm",
  workshop: "Saturday, 10am to 2pm",
} as const;

function createServer() {
  const server = new McpServer({ name: "opening-times", version: "1.0.0" });

  server.registerTool(
    "get_opening_times",
    {
      description: "Read the public opening times for one venue",
      inputSchema: z.object({ venue: z.enum(["library", "workshop"]) }),
      annotations: { readOnlyHint: true },
    },
    async ({ venue }) => ({
      content: [{ type: "text", text: OPENING_TIMES[venue] }],
    }),
  );

  return server;
}

serveStdio(createServer);
console.error("Opening times server is ready");`,
        check: { status: "ran", note: "Run on Node.js 24 with server package 2.6. Listing, a valid call and a rejected call were checked, without a model." },
      },
    ],
    mistakes: [
      { mistake: "Giving a server a powerful account", fix: "Create credentials that can do only what the tools need. Start read-only and add writing one tool at a time." },
      { mistake: "Trusting text that a tool returns", fix: "A web page or ticket can contain instructions aimed at the model. Treat results as untrusted, and require approval for anything that sends, pays, deletes or publishes." },
      { mistake: "Exposing every API endpoint as a tool", fix: "Too many similar tools confuse the model. Offer a few that match real tasks, with clear descriptions." },
    ],
    alternatives: [
      { name: "Direct function calling", when: "One application, one model provider and a few functions you own." },
      { name: "A command-line tool", when: "A coding agent can already run commands and an existing tool does the job." },
      { name: "REST APIs", slug: "rest", when: "The caller is ordinary software, not a model choosing what to do." },
    ],
    worksWith: ["typescript", "nodejs", "python", "json", "retrieval-augmented-generation"],
    checklist: [
      "Explain the host, client and server roles",
      "Build one read-only tool with a strict input schema",
      "Call it from the Inspector with valid and invalid input",
      "List what the server's credentials allow",
      "Decide which actions need a person to approve them",
    ],
    faqs: [
      { question: "Is MCP only for Claude?", answer: "No. Anthropic created it, and it is now an open specification that applications from several companies support. What a given application supports varies, so check before you build." },
      { question: "Is MCP safe?", answer: "The protocol does not make a tool safe. Risk depends on what the server can do, who wrote it and which actions need approval. Install servers with the same care as any software that runs with your access." },
      { question: "What is the difference between MCP and an API?", answer: "An API is made for programmers who read its documentation. MCP describes capabilities so that an AI application can discover them while running. Many MCP servers are thin layers over an existing API." },
    ],
    version: {
      checked: "Specification 2026-07-28",
      text: "This revision made the protocol stateless: it removed the opening handshake and protocol-level sessions, and moved long-running tasks into an extension. Check which revision your library and host application support.",
      sourceUrl: "https://modelcontextprotocol.io/specification/2026-07-28/changelog",
    },
    references: [
      { name: "MCP: introduction", url: "https://modelcontextprotocol.io/docs/2026-07-28/getting-started/intro", type: "official" },
      { name: "MCP: build a server", url: "https://modelcontextprotocol.io/docs/2026-07-28/develop/build-server", type: "official" },
      { name: "MCP: security best practices", url: "https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices", type: "official" },
      { name: "OWASP: prompt injection", url: "https://genai.owasp.org/llmrisk/llm01-prompt-injection/", type: "community" },
    ],
    related: {
      tools: [{ slug: "json-formatter", why: "Read the messages a server sends and receives" }],
      paths: [],
      careers: ["backend-developer", "security-engineer"],
      terms: ["ai-agent", "large-language-model", "prompt-injection", "api"],
      editorial: ["rest-vs-graphql"],
    },
    seo: { title: "Model Context Protocol (MCP) explained simply", keywords: ["what is MCP", "Model Context Protocol explained", "MCP server example", "is MCP safe"] },
    ...reviewedOn("2026-12-24", "2027-03-24", "P0"),
    featured: true,
  },
  {
    slug: "retrieval-augmented-generation",
    name: "Retrieval-augmented generation (RAG)",
    category: "ai",
    kind: "AI application pattern",
    summary: "RAG finds relevant passages in your own documents and gives them to a language model with the question, so answers can draw on sources you control.",
    overview: [
      "A language model knows only what it was trained on. RAG adds a search step: find the passages that relate to a question, put them in the prompt, and ask the model to answer from them and cite them.",
      "It is mostly a search problem. If the right passage is not found, the best model cannot use it. Teams that measure retrieval separately from the wording of the answer improve much faster.",
    ],
    problem: "Policies change, documents are private, and a model may answer confidently from old or invented information. Retraining a model for every edit is slow and expensive. RAG lets you update the documents and show readers where an answer came from.",
    howItWorks: {
      intro: "The first two steps happen before anyone asks a question. The others happen every time.",
      steps: [
        { title: "Split the documents", text: "Break them at natural points, such as headings, and keep the title and address with each piece." },
        { title: "Index the pieces", text: "Store the text for keyword search, and often a vector that represents its meaning." },
        { title: "Find passages", text: "Search with the question, apply the reader's permissions and keep the best few." },
        { title: "Answer from them", text: "Ask the model to use only those passages, to cite them, and to say when they do not contain the answer." },
        { title: "Check", text: "Compare results with a set of real questions whose correct sources you already know." },
      ],
    },
    useCases: [
      "Answering staff questions from policies and guidance",
      "Helping support teams find the right article",
      "Searching research where people word things differently",
    ],
    strengths: [
      "Changing a document changes the answer, without training a model",
      "Answers can link to sources, so people can check them",
      "Access rules can be applied before the model sees any text",
    ],
    limitations: [
      "The model can still misread or go beyond the passages",
      "Poor or contradictory documents give poor or contradictory answers",
      "It adds an index, a pipeline and an evaluation set to maintain",
    ],
    useWhen: [
      "Answers must come from documents that change",
      "People need to see and check the source",
      "You can put together a set of test questions with known answers",
    ],
    avoidWhen: [
      "Good search with clear results already solves the problem. Try this first",
      "A wrong answer could harm someone and nobody will check it",
    ],
    gettingStarted: [
      { title: "Collect 30 real questions", text: "For each one, note the document that answers it. Remove personal details. This becomes your test set." },
      { title: "Measure plain search first", text: "Count how often the right document is in the top five results. This is the figure to beat." },
      { title: "Add vectors only if they help", text: "If people use different words from your documents, add semantic search and measure again. PostgreSQL with pgvector is enough for many projects." },
    ],
    examples: [
      {
        id: "rag-measure-retrieval",
        title: "Measure whether search finds the right source",
        explanation: "This small keyword search is a baseline, and `recall_at` is the part to keep. It reports how often the correct document appears in the first few results, so any change to the system can be compared fairly.",
        language: "python",
        code: String.raw`import math
import re
from collections import Counter

DOCS = {
    "leave": "Annual leave requests need five days notice.",
    "expenses": "Claim travel expenses within thirty days with receipts.",
    "remote": "Remote working must be agreed with your manager.",
}
TESTS = [
    ("How much notice for annual leave?", "leave"),
    ("When do I claim travel receipts?", "expenses"),
    ("Can I work from home?", "remote"),
]

def words(text: str) -> list[str]:
    return re.findall(r"[a-z]+", text.lower())

INDEX = {name: Counter(words(text)) for name, text in DOCS.items()}

def weight(word: str) -> float:
    found = sum(word in counts for counts in INDEX.values())
    return math.log((1 + len(INDEX)) / (1 + found))

def search(question: str, limit: int) -> list[str]:
    scores = {
        name: sum(counts[w] * weight(w) for w in words(question))
        for name, counts in INDEX.items()
    }
    ranked = sorted(scores, key=scores.get, reverse=True)
    return [name for name in ranked if scores[name] > 0][:limit]

def recall_at(limit: int) -> float:
    hits = sum(answer in search(question, limit) for question, answer in TESTS)
    return hits / len(TESTS)

print(f"{recall_at(1):.2f}")  # 0.67
print(search("Can I work from home?", 1))  # []`,
        check: { status: "ran", note: "Run on Python 3.11. The third question fails because the document says 'remote', not 'home'. That gap is what semantic search is for." },
      },
    ],
    mistakes: [
      { mistake: "Judging the system by reading a few answers", fix: "Keep a fixed test set. Score whether the right passage was found separately from whether the answer used it properly." },
      { mistake: "Filtering by permission after the answer is written", fix: "By then the model has already seen the text. Apply access rules inside the search, using the identity of the person asking." },
      { mistake: "Sending personal data to an outside model by default", fix: "Leave personal records out of the index. If they are truly needed, settle the legal basis and where processing happens before you build." },
    ],
    alternatives: [
      { name: "Ordinary search", when: "People are happy to read the source themselves. It is cheaper and cannot invent anything." },
      { name: "Long context", when: "The documents are few and short enough to include in full each time." },
      { name: "Fine-tuning", when: "You need to change the model's style or format. It is a poor way to teach facts that change." },
    ],
    worksWith: ["postgresql", "python", "model-context-protocol"],
    checklist: [
      "Write a test set with known sources",
      "Measure keyword search as a baseline",
      "Show citations that open the exact source",
      "Return 'I could not find this' when nothing matches",
      "Apply permissions before retrieval, and test that they hold",
    ],
    faqs: [
      { question: "Do I need a vector database?", answer: "Often not. Keyword search may be enough, and PostgreSQL can store vectors with the pgvector extension. Consider a dedicated product when you have measured a limit." },
      { question: "Does RAG stop a model making things up?", answer: "It reduces the risk and makes checking possible, but does not remove it. Show sources, allow the system to say it does not know, and keep a person involved where mistakes matter." },
      { question: "How large should each piece be?", answer: "There is no universal size. Start with natural sections of a few paragraphs, then use your test set to compare. A piece should make sense when read alone." },
    ],
    version: {
      checked: "Pattern, not a product",
      text: "The term comes from a 2020 research paper. Models, embedding tools and prices change quickly, so repeat your own measurements when you change any of them.",
      sourceUrl: "https://arxiv.org/abs/2005.11401",
    },
    references: [
      { name: "Lewis and others (2020): the original RAG paper", url: "https://arxiv.org/abs/2005.11401", type: "research" },
      { name: "pgvector: vector search for PostgreSQL", url: "https://github.com/pgvector/pgvector", type: "official" },
      { name: "OWASP: vector and embedding weaknesses", url: "https://genai.owasp.org/llmrisk/llm082025-vector-and-embedding-weaknesses/", type: "community" },
      { name: "PostgreSQL: full text search", url: "https://www.postgresql.org/docs/current/textsearch.html", type: "official" },
    ],
    related: {
      tools: [{ slug: "text-cleaner", why: "Tidy copied text before you split it into passages" }],
      paths: [],
      careers: ["data-engineer", "backend-developer"],
      terms: ["large-language-model", "embedding", "prompt-injection"],
      editorial: ["choosing-a-database-for-a-web-app"],
    },
    seo: { title: "RAG explained: how to build and measure it", keywords: ["what is RAG", "retrieval-augmented generation explained", "RAG evaluation", "do I need a vector database"] },
    ...reviewedOn("2026-12-24", "2027-03-24", "P0"),
    featured: true,
  },
  {
    slug: "docker",
    name: "Docker",
    category: "delivery",
    kind: "Container platform",
    summary: "Docker packages an application with everything it needs into an image, then runs that image the same way on a laptop, a test server or in production.",
    overview: [
      "A container is an ordinary process that the operating system keeps apart from others. An image is the read-only package it starts from: your code, its libraries and a small file system.",
      "Containers are not small virtual machines. They share the host's kernel, which is why they start quickly and why their isolation is weaker than that of a separate machine.",
    ],
    problem: "'It works on my machine' usually means two machines differ in ways nobody wrote down. A Dockerfile writes them down. Anyone can rebuild the same environment, and a new version replaces the old one whole, with nothing patched in place.",
    howItWorks: {
      intro: "Building and running are separate. You build an image once and run it in many places.",
      steps: [
        { title: "Write a Dockerfile", text: "Each instruction describes a step: a base image, files to copy, commands to run." },
        { title: "Build layers", text: "Steps are cached. If nothing a step depends on has changed, Docker reuses the result." },
        { title: "Push to a registry", text: "The image is stored under a name and can be fetched by any machine with access." },
        { title: "Run a container", text: "Docker starts an isolated process from the image, with the ports, volumes and settings you give it." },
      ],
    },
    useCases: [
      "Running databases and other services locally without installing them",
      "Giving a team the same development and test environment",
      "Shipping one tested package to any host that runs containers",
    ],
    strengths: [
      "The environment is written down and versioned with the code",
      "Rolling back means running the previous image",
      "Almost every hosting provider accepts container images",
    ],
    limitations: [
      "Images need rebuilding to pick up security fixes",
      "On macOS and Windows it runs through a Linux virtual machine, which can slow file access",
      "It does not manage many machines. That is what an orchestrator is for",
    ],
    useWhen: [
      "Your application needs specific system packages or versions",
      "You run several services together in development",
      "You want to be able to move between hosts",
    ],
    avoidWhen: [
      "The site is static, or your host builds directly from Git and that works",
      "Nobody has time to keep base images updated",
    ],
    gettingStarted: [
      { title: "Run something ready-made", text: "This starts a web server on port 8080 and removes it when you stop.", command: "docker run --rm -p 8080:80 nginx" },
      { title: "Build your own image", text: "Put a Dockerfile beside your code, then build and name the image.", command: "docker build -t my-app ." },
      { title: "Exclude what does not belong", text: "Add a `.dockerignore` file listing `node_modules`, `.git` and `.env`, so they are never copied into an image." },
    ],
    examples: [
      {
        id: "docker-node-image",
        title: "A small Node.js image that does not run as root",
        explanation: "Dependencies are installed in a first stage and copied into a clean second one. Package files are copied before the source, so editing code does not reinstall everything. The process runs as an ordinary user.",
        language: "dockerfile",
        code: String.raw`FROM node:24-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY . .
USER node
EXPOSE 3000
CMD ["node", "server.js"]`,
        check: { status: "not-run", note: "Checked against Docker's best-practice guide, but not built. The Docker service was not running during the review." },
      },
    ],
    mistakes: [
      { mistake: "Putting secrets in the image", fix: "Anyone who can fetch the image can read its layers, even if a later step deletes the file. Pass secrets when the container runs, or use build secrets." },
      { mistake: "Relying on the `latest` tag", fix: "It moves, so two builds of the same file can differ. Name a version, and update it on purpose with a tool that opens a pull request." },
      { mistake: "Storing data inside the container", fix: "It disappears when the container is removed. Use a volume or an external database, and back that up." },
    ],
    alternatives: [
      { name: "Podman", when: "You prefer containers with no central background service, or want rootless use by default." },
      { name: "A platform that builds from Git", when: "You have one web application and would rather not maintain an image." },
    ],
    worksWith: ["kubernetes", "nodejs", "python", "postgresql", "redis", "git"],
    checklist: [
      "Explain the difference between an image and a container",
      "Write a `.dockerignore` file and check what it excludes",
      "Build an image that runs as an ordinary user",
      "Keep data in a volume and prove it survives a restart",
      "Update a base image and rebuild",
    ],
    faqs: [
      { question: "Is Docker free?", answer: "Docker Engine is open source. Docker Desktop is free for personal use, education, non-commercial open source, and small businesses with fewer than 250 employees and less than $10 million in yearly revenue. Larger organisations need a paid plan." },
      { question: "Do I need Kubernetes if I use Docker?", answer: "No. Many applications run well as one or a few containers on a single server or a managed service. Look at Kubernetes when you run many services and need automatic placement and recovery." },
      { question: "Are containers secure?", answer: "They separate processes, but share the host's kernel. Run as an ordinary user, keep images small and patched, and do not treat a container as a safe place for untrusted code." },
    ],
    version: {
      checked: "Docker Engine 29",
      text: "Docker Engine and Docker Desktop have separate versions and licences. Check the Desktop terms if your organisation is close to the size limits.",
      sourceUrl: "https://docs.docker.com/subscription-billing/desktop-license/",
    },
    references: [
      { name: "Docker: what is a container?", url: "https://docs.docker.com/learn/content/what-is-a-container/", type: "official" },
      { name: "Docker: building best practices", url: "https://docs.docker.com/build/building/best-practices/", type: "official" },
      { name: "Docker Desktop licence", url: "https://docs.docker.com/subscription-billing/desktop-license/", type: "official" },
    ],
    related: {
      tools: [],
      paths: ["devops-web-developers", "full-stack-javascript"],
      careers: ["devops-engineer", "backend-developer", "site-reliability-engineer"],
      terms: ["container", "deployment", "ci-cd"],
      editorial: ["rolling-vs-blue-green-deployment", "docker-vs-podman", "devops-roadmap", "monolith-vs-microservices"],
    },
    seo: { title: "Docker explained: images, containers and pitfalls", keywords: ["what is Docker", "Docker image vs container", "Dockerfile best practices", "is Docker free"] },
    ...reviewedOn("2026-12-24", "2027-06-24", "P0"),
    featured: true,
  },
  {
    slug: "kubernetes",
    name: "Kubernetes",
    category: "delivery",
    kind: "Container orchestrator",
    summary: "Kubernetes runs containers across a group of machines. You declare what should be running, and it keeps working to make that true.",
    overview: [
      "With Kubernetes you do not start containers by hand. You describe the result you want, such as three copies of this version, and controllers start, replace and move containers until reality matches.",
      "It solves real problems for organisations with many services and people to look after them. For one application and a small team, it usually brings more to maintain than it removes.",
    ],
    problem: "Once you have dozens of containers on several machines, someone has to decide where each runs, restart what fails, move work off a broken machine and update without downtime. Kubernetes turns those jobs into a system that never stops checking.",
    howItWorks: {
      intro: "Everything in Kubernetes is a loop: compare the desired state with the actual state, then act on the difference.",
      steps: [
        { title: "You submit a description", text: "A YAML file says which image to run, how many copies and what resources each needs." },
        { title: "The control plane stores it", text: "The API server checks the request and records the desired state." },
        { title: "The scheduler picks machines", text: "It places each pod, a group of one or more containers, on a node with enough room." },
        { title: "Controllers keep watch", text: "If a pod or machine fails, they create replacements until the numbers match again." },
      ],
    },
    useCases: [
      "Many services that are released independently",
      "Workloads that must keep running when a machine fails",
      "A shared platform used by several product teams",
    ],
    strengths: [
      "Recovers from many failures without a person stepping in",
      "The same descriptions work across cloud providers, with some adjustments",
      "A large ecosystem for networking, monitoring and deployment",
    ],
    limitations: [
      "There is a lot to learn before it is safe to operate",
      "Clusters need regular upgrades, because each version has limited support",
      "Default settings are not enough for a secure production cluster",
    ],
    useWhen: [
      "You run many services and already feel the cost of managing them",
      "Someone has time and responsibility for the platform",
      "A managed service from your provider is available",
    ],
    avoidWhen: [
      "You have one or two applications. A managed container or platform service does the job",
      "The main reason is that larger companies use it",
    ],
    gettingStarted: [
      { title: "Learn containers first", text: "Be comfortable building, running and debugging a container before adding a cluster." },
      { title: "Use a local cluster", text: "Tools such as kind run a small cluster inside containers on your own machine.", command: "kind create cluster" },
      { title: "Deploy, break and watch", text: "Apply a deployment, delete one of its pods and watch a replacement appear.", command: "kubectl get pods --watch" },
    ],
    examples: [
      {
        id: "kubernetes-deployment",
        title: "A deployment with health checks and resource limits",
        explanation: "The readiness probe keeps traffic away from a copy that is not ready. Requests tell the scheduler how much room to reserve, and the memory limit stops one faulty copy from starving its neighbours.",
        language: "yaml",
        code: String.raw`apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 3
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      securityContext:
        runAsNonRoot: true
        runAsUser: 1000
      containers:
        - name: web
          image: registry.example.org/web:1.4.2
          ports:
            - containerPort: 3000
          readinessProbe:
            httpGet:
              path: /health
              port: 3000
          resources:
            requests:
              cpu: 100m
              memory: 128Mi
            limits:
              memory: 256Mi`,
        check: { status: "not-run", note: "Fields were checked against the Kubernetes documentation. The image name is a placeholder and no cluster was used." },
      },
    ],
    mistakes: [
      { mistake: "Leaving out resource requests", fix: "The scheduler then places pods blindly and some machines are overloaded. Set requests from measured use, and a memory limit." },
      { mistake: "Treating Secrets as encrypted", fix: "Values are only base64 encoded by default. Turn on encryption at rest, restrict who can read them, or use an outside secret store." },
      { mistake: "Making the liveness check depend on the database", fix: "If the database slows down, every copy restarts at once and makes things worse. Check only whether the process itself is stuck." },
    ],
    alternatives: [
      { name: "Docker on one server", slug: "docker", when: "A handful of containers fit on one machine and short maintenance windows are acceptable." },
      { name: "A managed container service", when: "You want containers and scaling without running a cluster." },
      { name: "HashiCorp Nomad", when: "You need scheduling across machines with fewer moving parts." },
    ],
    worksWith: ["docker", "git"],
    checklist: [
      "Explain pods, deployments and services in your own words",
      "Add a readiness probe and watch it work",
      "Set requests and limits from real measurements",
      "Roll a release back",
      "Plan an upgrade and say who is responsible for it",
    ],
    faqs: [
      { question: "Do I need Kubernetes?", answer: "Probably not for a single product with a small team. Consider it when managing many services by hand is a measurable cost and someone can own the platform." },
      { question: "Is Kubernetes the same as Docker?", answer: "No. Docker builds images and runs containers on one machine. Kubernetes coordinates containers across many machines, and can run images built with Docker." },
    ],
    version: {
      checked: "Kubernetes 1.38",
      text: "Minor versions arrive about three times a year, and each receives roughly one year of patches. Staying supported means upgrading at least once a year, and testing each time.",
      sourceUrl: "https://kubernetes.io/releases/",
    },
    references: [
      { name: "Kubernetes: overview", url: "https://kubernetes.io/docs/concepts/overview/", type: "official" },
      { name: "Kubernetes: deployments", url: "https://kubernetes.io/docs/concepts/workloads/controllers/deployment/", type: "official" },
      { name: "Kubernetes: managing resources", url: "https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/", type: "official" },
      { name: "Kubernetes: secrets", url: "https://kubernetes.io/docs/concepts/configuration/secret/", type: "official" },
    ],
    related: {
      tools: [],
      paths: ["devops-web-developers"],
      careers: ["devops-engineer", "site-reliability-engineer"],
      terms: ["container", "platform-team", "observability", "rollback"],
      editorial: ["rolling-vs-blue-green-deployment", "monolith-vs-microservices", "devops-vs-sre", "devops-roadmap"],
    },
    seo: { title: "Kubernetes explained, and when you do not need it", keywords: ["what is Kubernetes", "do I need Kubernetes", "Kubernetes vs Docker", "Kubernetes readiness probe"] },
    ...reviewedOn("2026-12-24", "2027-06-24", "P1"),
    featured: false,
  },
  {
    slug: "git",
    name: "Git",
    category: "delivery",
    kind: "Version control",
    summary: "Git records the history of a project as a series of snapshots, so people can work at the same time, see why something changed and undo mistakes.",
    overview: [
      "Git keeps the complete history of a project on every contributor's machine. You record a set of changes as a commit, group commits on branches, and combine branches when the work is ready.",
      "Git is the tool. GitHub, GitLab and similar services host Git repositories and add reviews, issues and automation. You can use Git with none of them.",
    ],
    problem: "Copies called final, final-2 and final-really do not tell you what changed, who changed it or which one is live. Two people editing the same folder overwrite each other. Git gives every change an author, a reason and a way back.",
    howItWorks: {
      intro: "Most confusion comes from not knowing where a change currently is. There are four places.",
      steps: [
        { title: "Working folder", text: "The files you edit. Changes here are not recorded yet." },
        { title: "Staging area", text: "The changes you have chosen for the next commit, using `git add`." },
        { title: "Local history", text: "A commit stores a snapshot and points to the one before it. A branch is a movable name for a commit." },
        { title: "Remote repository", text: "`git push` sends commits to a shared copy, and `git fetch` brings other people's work back." },
      ],
    },
    useCases: [
      "Any code that will change more than once",
      "Reviewing work before it is released",
      "Documentation and configuration kept as text",
      "Finding which change introduced a fault",
    ],
    strengths: [
      "Committed work is hard to lose",
      "Branches are cheap, so experiments are safe",
      "Works offline, because the full history is local",
    ],
    limitations: [
      "Command names are inconsistent and take time to learn",
      "Large binary files make a repository slow without extra tools",
      "Secrets that were committed stay in history after you delete the file",
    ],
    useWhen: [
      "You write code, alone or with others",
      "You need to know why something was changed",
      "Releases should be repeatable from a known point",
    ],
    avoidWhen: [
      "The files are mainly large images, video or design files. Use storage made for them",
      "Several non-technical people need to edit a document at once. A shared document is kinder",
    ],
    gettingStarted: [
      { title: "Tell Git who you are", text: "This appears on every commit. Use an address you are happy to make public.", command: "git config --global user.email \"you@example.org\"" },
      { title: "Start a repository", text: "Run this inside your project folder.", command: "git init" },
      { title: "Make small commits", text: "Look at the changes first, then record one idea at a time, with a message that gives the reason.", command: "git diff" },
    ],
    examples: [
      {
        id: "git-bisect",
        title: "Find the commit that broke something",
        explanation: "Bisect searches the history by halves. Give it one good commit, one bad commit and a command that fails when the fault is present. Among 1,000 commits it needs about 10 checks.",
        language: "bash",
        code: String.raw`# The fault is here now, but was not in v1.4.0
git bisect start HEAD v1.4.0

# Git checks out commits and runs the command on each one
git bisect run npm test

# It prints the first bad commit. Return to where you were:
git bisect reset`,
        check: { status: "ran", note: "Run on a small test repository with Git 2.53, using a script in place of `npm test`. It found the planted fault." },
      },
    ],
    mistakes: [
      { mistake: "Force-pushing to a shared branch", fix: "It can erase other people's commits. Protect the main branch, and on your own branch use `--force-with-lease`, which stops if someone else has pushed." },
      { mistake: "Deleting a secret and thinking it is gone", fix: "It is still in the history and may have been copied. Replace the secret first, then clean the history if you need to." },
      { mistake: "Making one large commit at the end of the week", fix: "It is hard to review and hard to undo. Commit each finished idea, and open a pull request early." },
    ],
    alternatives: [
      { name: "Mercurial", when: "You join a project that already uses it. The ideas are close to Git's." },
      { name: "Perforce Helix Core", when: "You have very large binary files and need locking, as many game studios do." },
    ],
    worksWith: ["docker", "nodejs", "playwright", "kubernetes"],
    checklist: [
      "Say where a change is: folder, staging, local history or remote",
      "Undo an unstaged change, a staged change and a commit",
      "Resolve a merge conflict on purpose",
      "Write a commit message that gives the reason",
      "Recover a deleted branch with the reflog",
    ],
    faqs: [
      { question: "What is the difference between Git and GitHub?", answer: "Git is the version control program on your computer. GitHub is a website that hosts Git repositories and adds pull requests, issues and automation." },
      { question: "Should I merge or rebase?", answer: "Merging keeps history as it happened. Rebasing rewrites your commits on top of newer work, which reads more simply. A safe rule is to rebase only commits that nobody else has." },
      { question: "How do I undo the last commit?", answer: "If you have not pushed, `git reset --soft HEAD~1` removes the commit and keeps your changes. If others may have it, use `git revert`, which adds a new commit that reverses it." },
    ],
    version: {
      checked: "Git 2.x",
      text: "The commands on this page have been stable for years. `git switch` and `git restore`, added in 2019, are clearer replacements for two uses of `git checkout`.",
      sourceUrl: "https://git-scm.com/docs/git-switch",
    },
    references: [
      { name: "Pro Git (free book)", url: "https://git-scm.com/book/en/v2", type: "official" },
      { name: "Git reference", url: "https://git-scm.com/docs", type: "official" },
      { name: "git bisect", url: "https://git-scm.com/docs/git-bisect", type: "official" },
    ],
    related: {
      tools: [{ slug: "markdown-previewer", why: "Preview a README or pull request description before you publish it" }],
      paths: ["web-foundations", "full-stack-javascript", "devops-web-developers"],
      careers: ["frontend-developer", "backend-developer", "devops-engineer"],
      terms: ["pull-request", "code-review", "continuous-integration"],
      editorial: ["web-development-roadmap", "devops-roadmap"],
    },
    seo: { title: "Git explained: commits, branches and undoing", keywords: ["what is Git", "Git vs GitHub", "git merge vs rebase", "undo last commit"] },
    ...reviewedOn("2026-12-24", "2027-12-24", "P0"),
    featured: true,
  },
  {
    slug: "playwright",
    name: "Playwright",
    category: "quality",
    kind: "Browser testing",
    summary: "Playwright controls real browser engines to test a website as a visitor would use it: opening pages, clicking, typing and checking what appears.",
    overview: [
      "Playwright drives Chromium, Firefox and WebKit from one test. It waits for elements to be ready before acting, which removes much of the guesswork that made older browser tests unreliable.",
      "Browser tests give strong evidence and cost the most to run and maintain. Use them for the journeys that must never break, and test the details closer to the code.",
    ],
    problem: "Unit tests can all pass while the sign-up button is hidden behind a banner. Only a real browser shows that the pieces work together. Checking by hand before every release is slow, so it slips.",
    howItWorks: {
      intro: "Each test gets a fresh browser context, similar to a new private window, so tests do not affect each other.",
      steps: [
        { title: "Open a clean context", text: "No cookies or storage carry over from other tests." },
        { title: "Find elements as people do", text: "Locators look for a role and name, such as a button called Save." },
        { title: "Wait, then act", text: "Playwright checks that the element is visible, stable and enabled before it clicks." },
        { title: "Assert with retries", text: "Checks such as `toBeVisible` keep trying until they pass or run out of time." },
        { title: "Record what happened", text: "A trace keeps screenshots, network calls and steps for tests that fail." },
      ],
    },
    useCases: [
      "Protecting key journeys such as sign-up, donation or checkout",
      "Checking the same behaviour in three browser engines",
      "Running automated accessibility checks on real pages",
    ],
    strengths: [
      "Automatic waiting removes a common cause of unreliable tests",
      "Traces show exactly what the browser did when a test failed",
      "Locators based on roles encourage accessible markup",
    ],
    limitations: [
      "Slower and more costly to run than unit tests",
      "WebKit in Playwright is close to Safari but is not Safari on a real iPhone",
      "Automated checks find only some accessibility problems",
    ],
    useWhen: [
      "A broken journey would harm people or the organisation",
      "You support more than one browser",
      "You have a test environment with safe, made-up data",
    ],
    avoidWhen: [
      "You are testing a calculation. A unit test is faster and clearer",
      "The interface changes daily and nobody has agreed how it should behave",
    ],
    gettingStarted: [
      { title: "Set up a project", text: "This adds a configuration, an example test and the browsers.", command: "npm init playwright@latest" },
      { title: "Write one important journey", text: "Choose the task that matters most to your users, and test only the normal route at first." },
      { title: "Run it and read the trace", text: "The interface mode shows each step and lets you go back through it.", command: "npx playwright test --ui" },
    ],
    examples: [
      {
        id: "playwright-form-error",
        title: "Check that a form explains its error",
        explanation: "The test finds fields by their labels, so it fails if a label is missing. It also checks that the message is linked to the field and that focus moves there, which matters to people using a keyboard or screen reader.",
        language: "typescript",
        code: String.raw`import { expect, test } from "@playwright/test";

test("explains what to fix when the email is missing", async ({ page }) => {
  await page.goto("/newsletter");

  await page.getByRole("button", { name: "Sign up" }).click();

  const email = page.getByLabel("Email address");
  await expect(email).toBeFocused();
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await expect(email).toHaveAccessibleDescription(/enter an email address/i);
});`,
        check: { status: "not-run", note: "The page `/newsletter` is made up. Method names were checked against the Playwright documentation." },
      },
    ],
    mistakes: [
      { mistake: "Adding fixed waits such as `waitForTimeout(3000)`", fix: "They are too long on a fast day and too short on a slow one. Wait for the thing you need by asserting that it is visible." },
      { mistake: "Selecting elements by CSS class", fix: "Classes change with the design. Use `getByRole` and `getByLabel`, which follow what a person perceives." },
      { mistake: "Testing with real people's data", fix: "Create invented accounts for tests. Screenshots and traces are often kept and shared, so real details would spread." },
    ],
    alternatives: [
      { name: "Cypress", when: "Your team already knows it and its way of running tests suits your application." },
      { name: "Testing Library with Vitest", when: "You want to test a component's behaviour without a full browser." },
      { name: "Selenium", when: "You need a language or a browser that Playwright does not cover." },
    ],
    worksWith: ["typescript", "nodejs", "react", "nextjs", "git"],
    checklist: [
      "Test one critical journey from start to finish",
      "Use only role and label locators in a test",
      "Open the trace of a failed test and explain the failure",
      "Add an automated accessibility check, then test by keyboard as well",
      "Run the tests on every pull request",
    ],
    faqs: [
      { question: "How many browser tests should I have?", answer: "Enough to cover the journeys you could not release without. If a failure would not stop a release, a cheaper test is probably a better place for it." },
      { question: "Can Playwright prove my site is accessible?", answer: "No. Automated tools find some problems, such as missing labels. You still need keyboard testing, a screen reader and, best of all, testing with disabled people." },
    ],
    version: {
      checked: "Playwright 1.66",
      text: "Each release is tied to particular browser versions, so update the package and its browsers together with `npx playwright install`.",
      sourceUrl: "https://playwright.dev/docs/intro",
    },
    references: [
      { name: "Playwright: installation", url: "https://playwright.dev/docs/intro", type: "official" },
      { name: "Playwright: best practices", url: "https://playwright.dev/docs/best-practices", type: "official" },
      { name: "Playwright: accessibility testing", url: "https://playwright.dev/docs/accessibility-testing", type: "official" },
    ],
    related: {
      tools: [{ slug: "contrast-checker", why: "Check colour pairs by hand, which complements automated tests" }],
      paths: ["frontend-javascript", "full-stack-javascript"],
      careers: ["software-qa-engineer", "frontend-developer"],
      terms: ["accessibility", "continuous-integration", "acceptance-criteria"],
      editorial: ["unit-vs-integration-vs-end-to-end-tests", "how-to-test-website-accessibility", "frontend-developer-roadmap"],
    },
    seo: { title: "Playwright explained: reliable browser testing", keywords: ["what is Playwright", "Playwright vs Cypress", "Playwright best practices", "Playwright accessibility testing"] },
    ...reviewedOn("2026-12-24", "2027-06-24", "P1"),
    featured: false,
  },
];
