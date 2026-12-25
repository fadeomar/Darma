/**
 * Step-by-step pictures of how something works.
 * These are teaching models. Each one says what it leaves out, so nobody mistakes it for a live system.
 */
export type WalkthroughStep = { actor: string; text: string; tone?: "problem" | "good" };
export type WalkthroughScenario = { id: string; label: string; outcome: string; steps: WalkthroughStep[] };
export type Walkthrough = { title: string; intro: string; leavesOut: string; scenarios: WalkthroughScenario[] };

export const WALKTHROUGHS = {
  "safe-retry": {
    title: "Follow a booking when the reply is lost",
    intro: "Compare what happens with and without a key. The person does the same thing both times.",
    leavesOut: "It leaves out two requests arriving at the same moment, which the next section covers.",
    scenarios: [
      { id: "no-key", label: "Without a key", outcome: "Two bookings for one person.", steps: [
        { actor: "App", text: "Sends the booking." },
        { actor: "Server", text: "Saves booking 1." },
        { actor: "Network", text: "The connection drops, so the reply never arrives.", tone: "problem" },
        { actor: "App", text: "Tries again, because it cannot tell what happened." },
        { actor: "Server", text: "Sees a new request and saves booking 2.", tone: "problem" },
      ] },
      { id: "with-key", label: "With a key", outcome: "One booking, and the person sees it.", steps: [
        { actor: "App", text: "Creates a key and sends it with the booking." },
        { actor: "Server", text: "Saves booking 1 and the key in one transaction." },
        { actor: "Network", text: "The connection drops, so the reply never arrives.", tone: "problem" },
        { actor: "App", text: "Tries again with the same key." },
        { actor: "Server", text: "Finds the key and returns booking 1.", tone: "good" },
      ] },
      { id: "worker-crash", label: "Background job", outcome: "The job is delivered twice, but its work is done once.", steps: [
        { actor: "Queue", text: "Delivers job 7 to a worker." },
        { actor: "Worker", text: "Saves the work and the job number together." },
        { actor: "Worker", text: "Crashes before it can say it has finished.", tone: "problem" },
        { actor: "Queue", text: "Hears nothing, so it delivers job 7 again." },
        { actor: "Worker", text: "Finds job 7 already recorded and only confirms it.", tone: "good" },
      ] },
    ],
  },
  "index-lookup": {
    title: "Follow the same query three ways",
    intro: "The query asks for bookings at venue 12 from day 200, in date order. The table has 10,000 rows for 100 venues.",
    leavesOut: "Real databases store indexes as trees of pages and may choose differently. Check the plan, not this picture.",
    scenarios: [
      { id: "scan", label: "No index", outcome: "Correct, but it reads the whole table.", steps: [
        { actor: "Database", text: "Reads all 10,000 rows.", tone: "problem" },
        { actor: "Database", text: "Keeps the rows for venue 12 from day 200." },
        { actor: "Database", text: "Sorts them by day as a separate step." },
        { actor: "Result", text: "Returns the matching bookings." },
      ] },
      { id: "good-order", label: "Index on venue, day", outcome: "Reads only the part it needs, already in order.", steps: [
        { actor: "Index", text: "Jumps to venue 12.", tone: "good" },
        { actor: "Index", text: "Moves to day 200, because days are sorted within each venue.", tone: "good" },
        { actor: "Index", text: "Reads forward until venue 12 ends. No sort is needed." },
        { actor: "Result", text: "Returns the same bookings." },
      ] },
      { id: "wrong-order", label: "Index on day, venue", outcome: "Helps a little. Much of the index is still read.", steps: [
        { actor: "Index", text: "Jumps to day 200." },
        { actor: "Index", text: "Reads every venue for each later day.", tone: "problem" },
        { actor: "Database", text: "Throws away the entries that are not venue 12." },
        { actor: "Result", text: "Returns the same bookings, after more work." },
      ] },
    ],
  },
  "record-permission": {
    title: "Follow one request through both checks",
    intro: "Two people are signed in correctly. Only one of them owns the note.",
    leavesOut: "It leaves out shared notes, staff access and audit records.",
    scenarios: [
      { id: "owner", label: "The owner asks", outcome: "The note is returned.", steps: [
        { actor: "Browser", text: "Asks for note 1 with a session cookie." },
        { actor: "Sign-in check", text: "The session is valid and belongs to account A." },
        { actor: "Permission check", text: "Account A owns note 1.", tone: "good" },
        { actor: "Server", text: "Returns the note." },
      ] },
      { id: "someone-else", label: "Someone else asks", outcome: "Nothing is returned, and nothing is revealed.", steps: [
        { actor: "Browser", text: "Changes the number in the address and asks for note 1." },
        { actor: "Sign-in check", text: "The session is valid and belongs to account B." },
        { actor: "Permission check", text: "Account B does not own note 1.", tone: "good" },
        { actor: "Server", text: "Answers 404, the same as for a note that does not exist." },
      ] },
      { id: "missing", label: "The check is missing", outcome: "Sign-in worked, and the note still leaked.", steps: [
        { actor: "Browser", text: "Changes the number in the address and asks for note 1." },
        { actor: "Sign-in check", text: "The session is valid and belongs to account B." },
        { actor: "Server", text: "Loads note 1 without asking who owns it.", tone: "problem" },
        { actor: "Browser", text: "Shows account B a private note.", tone: "problem" },
      ] },
    ],
  },
  "release-strategies": {
    title: "Follow a release, including one that goes wrong",
    intro: "Four copies of a service are running version 1. You want them to run version 2.",
    leavesOut: "It leaves out database changes, open connections and caches, which the sections below cover.",
    scenarios: [
      { id: "rolling", label: "Rolling", outcome: "Everyone moves over gradually. Both versions run for a while.", steps: [
        { actor: "Platform", text: "Starts one copy of version 2 beside the four old ones." },
        { actor: "Readiness check", text: "The new copy answers, so it receives some traffic.", tone: "good" },
        { actor: "Platform", text: "Stops one old copy and starts the next new one." },
        { actor: "Visitors", text: "Some see version 1 and some see version 2 during the change." },
        { actor: "Platform", text: "Repeats until all four copies run version 2." },
      ] },
      { id: "blue-green", label: "Blue-green", outcome: "Everyone moves at once, and the old version stays ready.", steps: [
        { actor: "Platform", text: "Starts four copies of version 2 (green) beside version 1 (blue)." },
        { actor: "Team", text: "Tests green while visitors still use blue." },
        { actor: "Router", text: "Sends all new requests to green.", tone: "good" },
        { actor: "Team", text: "Watches errors, with blue still running." },
        { actor: "Platform", text: "Removes blue when the team is confident." },
      ] },
      { id: "rolling-fails", label: "Rolling, new version fails", outcome: "The release stops early. Most copies were never changed.", steps: [
        { actor: "Platform", text: "Starts one copy of version 2." },
        { actor: "Readiness check", text: "The new copy cannot reach the database, so it is not ready.", tone: "problem" },
        { actor: "Platform", text: "Sends it no traffic and does not continue.", tone: "good" },
        { actor: "Visitors", text: "Keep using version 1." },
        { actor: "Team", text: "Reads the logs, rolls back and fixes the cause." },
      ] },
      { id: "blue-green-fails", label: "Blue-green, fault found late", outcome: "A quick switch back, but new records may need care.", steps: [
        { actor: "Router", text: "Sends all new requests to green." },
        { actor: "Visitors", text: "Everyone meets the fault at once.", tone: "problem" },
        { actor: "Router", text: "Sends requests back to blue, which is still running.", tone: "good" },
        { actor: "Team", text: "Checks records that green wrote, because blue must be able to read them." },
      ] },
    ],
  },
} satisfies Record<string, Walkthrough>;

export type WalkthroughId = keyof typeof WALKTHROUGHS;
export const WALKTHROUGH_IDS = Object.keys(WALKTHROUGHS) as [WalkthroughId, ...WalkthroughId[]];
