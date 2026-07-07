import { createTRPCClient, httpLink } from "@trpc/client";
import superjson from "superjson";
import type { AppRouter } from "../src/server/routers/_app";

/**
 * Scripted end-to-end smoke test: runs one full rep through the real HTTP
 * stack (guest session, turn loop, server-side budget, grading) against a
 * running dev server. Costs real tokens (6 agent turns + 1 coach grade).
 *
 *   npx tsx scripts/e2e-rep.ts [baseUrl]
 */
const BASE_URL = process.argv[2] ?? "http://localhost:3001";

// Minimal cookie jar: the guest session cookie is set on the first mutation.
let cookie = "";
const fetchWithCookies: typeof fetch = async (input, init) => {
  const headers = new Headers(init?.headers);
  if (cookie) headers.set("cookie", cookie);
  const res = await fetch(input, { ...init, headers });
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) cookie = setCookie.split(";")[0];
  return res;
};

const client = createTRPCClient<AppRouter>({
  links: [
    httpLink({
      url: `${BASE_URL}/api/trpc`,
      transformer: superjson,
      fetch: fetchWithCookies,
    }),
  ],
});

// A rapport-first run that walks Amanda's disclosure ladder — mirrors the
// original real-user transcript style.
const SCRIPTED_TURNS = [
  "hey Amanda, got a sec before you drop? no stress at all — I've just noticed the integration's been 'almost there' for a few standups and I want to make sure I understand what's actually going on. what's the piece that's stuck?",
  "gotcha. what's making the testing slow though? is there something specific you're waiting on?",
  "that sounds frustrating. who are you waiting on? honestly, if another team is involved that's not on you — I'd genuinely rather know so I can help.",
  "ok so let me make sure I've got this right: you asked Platform for sandbox creds almost two weeks ago, pinged twice, and it's still sitting in their queue — and meanwhile you've been building against a mock?",
  "this is exactly the kind of thing I should be escalating, not you — it's a priority call between teams, not a favor. I'll message the Platform EM today and frame it as a checkout-launch dependency. nobody's throwing anyone under the bus.",
  "so here's the plan: I escalate today and push for creds by Friday, you keep building against the mock so we lose zero time, and you ping me the moment they land. I'll update the launch thread so the slip is visible. sound right?",
];

function fail(msg: string): never {
  console.error(`\n❌ E2E FAILED: ${msg}`);
  process.exit(1);
}

const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

async function main() {
  console.log(`E2E rep run against ${BASE_URL}\n`);

  const reps = await client.rep.list.query();
  const rep = reps.find((r) => r.slug === "slipping-standup");
  if (!rep) fail("rep 'slipping-standup' not found — did you run db:seed?");
  console.log(`Rep: ${rep.title} (budget ${rep.turnBudget})`);

  let attempt = await client.attempt.start.mutate({ repId: rep.id });
  if (!cookie) fail("no guest session cookie was set on first mutation");
  if (attempt.userTurns !== 0 && attempt.status === "IN_PROGRESS") {
    console.log(`(resuming in-flight attempt at turn ${attempt.userTurns})`);
  }
  console.log(`Attempt: ${attempt.id}\n`);

  for (let i = attempt.userTurns; i < rep.turnBudget; i++) {
    const message = SCRIPTED_TURNS[i];
    console.log(`— PM (turn ${i + 1}): ${message}`);
    attempt = await client.attempt.sendTurn.mutate({
      attemptId: attempt.id,
      message,
    });
    const last = attempt.transcript[attempt.transcript.length - 1];
    if (last.role === "agent") console.log(`— ${last.name}: ${last.content}\n`);
  }

  // Budget exhaustion must have auto-advanced to grading.
  if (attempt.status !== "COMPLETED") {
    fail(`expected COMPLETED after final turn, got ${attempt.status}`);
  }
  const feedback = attempt.feedback;
  if (!feedback) fail("attempt completed but has no feedback");

  // Turn budget must reject a 7th message server-side.
  try {
    await client.attempt.sendTurn.mutate({
      attemptId: attempt.id,
      message: "one more thing…",
    });
    fail("server accepted a turn past the budget");
  } catch {
    console.log("✓ server rejected a message past the turn budget");
  }

  // Citation credibility: every quote must be a verbatim substring of the turn.
  const userTurns = new Map(
    attempt.transcript.filter((e) => e.role === "user").map((e) => [e.turn, e.content]),
  );
  for (const c of feedback.criteria) {
    const turnText = userTurns.get(c.citedTurn);
    if (!turnText || !normalize(turnText).includes(normalize(c.quote))) {
      fail(`criterion "${c.criterion}" cites a non-verbatim quote: "${c.quote}"`);
    }
  }
  console.log(`✓ all ${feedback.criteria.length} citations verified verbatim`);

  // No numbers may appear in the score card (build plan §2.5, Gate 1).
  const cardText = JSON.stringify(feedback);
  const numberLeak = cardText.match(/\b\d{1,3}\s*\/\s*100\b|"score"\s*:\s*\d/);
  if (numberLeak) fail(`score card leaked a number: ${numberLeak[0]}`);
  console.log("✓ no numeric scores present in the score card");

  console.log(`\nHeadline: ${feedback.headline}`);
  console.log(`Style: ${feedback.styleLine}`);
  console.log(
    `Landed on ${feedback.counterpartName}: ${feedback.trajectory.label} (shutdown=${feedback.trajectory.shutdownDetected})`,
  );
  for (const c of feedback.criteria) {
    console.log(`  ${c.criterion}: ${c.band} — "${c.quote.slice(0, 55)}…"`);
  }
  console.log(`\nFocus: ${feedback.focusLine}`);
  console.log("\n✅ E2E rep run passed");
}

main().catch((e) => fail(e instanceof Error ? e.stack ?? e.message : String(e)));
