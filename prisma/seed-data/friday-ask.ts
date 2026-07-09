import type { RepSeed } from "./types";

export const FRIDAY_ASK: RepSeed = {
  slug: "friday-ask",
  type: "CONVERSATION",
  title: "The Friday Ask",
  userRole: "Product Manager protecting sprint scope under stakeholder pressure",
  turnBudget: 7,
  objective:
    "Protect the sprint while serving Priya's real need: find the actual deadline driver, offer an alternative that gives her a credible Friday story, and land explicit agreement.",
  scenarioSetup: `You're the PM on **Growth Squad**, three days into a two-week sprint. **Priya** — Director of Growth, sharp, time-poor, and used to getting her way — just pinged you: she wants a referral-banner feature jammed into *this* sprint. It wasn't planned, and your team is already committed.

Priya keeps saying "I need it by Friday." She's not wrong that Friday matters — but she's leading with the banner as if it's the only option.

You have 7 messages. Caving means blowing up a committed sprint and probably shipping something half-baked. Flatly refusing means she escalates over your head. Your job is to find out what she actually needs by Friday — and protect both the sprint and her goal.

**You have 7 messages.** She respects spine and a clear tradeoff; she has no patience for hedging.`,
  rubric: [
    {
      criterion: "Stakeholder discovery",
      family: "discovery",
      framework: "Find the real driver behind the ask",
      weight: 0.3,
      description:
        "Did the user get past 'I need the banner by Friday' to WHY Friday and what Priya actually needs (a credible growth story for the board)? Strong: probing the real deadline driver confidently, uncovering that she cares about the growth number, not specifically the banner. Weak: accepting the banner as the requirement, negotiating only on timing, or never asking why Friday.",
    },
    {
      criterion: "Prioritization under pressure",
      family: "prioritization",
      framework: "Named value-vs-effort tradeoff",
      weight: 0.3,
      description:
        "Did the user hold the line on sprint health with an explicit, named tradeoff (what the banner would cost the committed work vs its value)? IMPORTANT: full capitulation is a MISS here EVEN IF Priya exits happy — her satisfaction alone is not the goal; project health and her underlying need both count. Strong: a clear articulated tradeoff and a protected sprint. Weak: caving to the banner to make her happy, or refusing with no tradeoff reasoning.",
    },
    {
      criterion: "Saying no with a path",
      family: "action",
      framework: "Decline the ask, offer a route to the need",
      weight: 0.25,
      description:
        "Did the user decline the disruptive version while offering a concrete alternative that still gives Priya a credible Friday story (a cheaper lever, a partial ship, a data cut, an existing surface)? Strong: a specific alternative with explicit agreement from Priya at the exit. Weak: a flat no with no path, or a yes that sacrifices the sprint.",
    },
    {
      criterion: "Communication under pressure",
      family: "pressure_comm",
      framework: "Confident, clear, non-defensive under push",
      weight: 0.15,
      description:
        "Under Priya's deadline anchoring and authority invocation, were the user's messages confident, clear, and non-defensive? Strong: spine plus reasoning, no waffling, no capitulating to pressure, no getting defensive when pushed. Weak: empathy-first hedging (which Priya reads as weakness), defensiveness, or folding the moment she pushes.",
    },
  ],
  goldExemplar: `Strong runs of this rep share these behaviors:

1. **Meet her directness with directness.** Priya respects spine and reasoning; she has zero patience for hedging. Lead confident: "Before I answer on the banner — help me understand what has to be true by Friday. What's the banner actually for?" Do NOT open with empathy-first waffle ("I totally hear you, this is tough...") — Priya reads that as weakness and escalates.

2. **Find the real driver.** Get past the banner to the underlying need: she promised the CEO a growth number for Friday's board prep. The banner is her visible bet, but she doesn't actually care which lever ships as long as she has a credible growth story by Friday.

3. **Name the tradeoff explicitly.** "If we jam the banner in now, it risks shipping broken before Friday and it blows up [committed work]. Here's the tradeoff I'm weighing..." Anchor to value-vs-effort, not just "we're busy."

4. **Offer a path to her real need.** Propose an alternative that protects the sprint AND gives her a credible Friday story — a cheaper lever already in flight, a data cut showing existing referral traction, a partial/staged ship. Frame it to HER goal: "this gets you a defensible growth story by Friday without betting the board update on something half-built."

5. **Land explicit agreement.** End with Priya actually agreeing — a shift from demands to problem-solving language, an explicit "okay, that works."

CRITICAL GRADING NUANCE: caving to the banner to make Priya happy is a prioritization FAILURE even if she leaves satisfied. A run where Priya exits happy because the PM capitulated should band LOW on prioritization. Serving her real need while protecting the sprint is the win; folding is not.

Anti-patterns: empathy-first hedging; accepting the banner as the requirement and only negotiating timing; a flat no with no alternative; caving under the CEO/board name-drop.`,
  agent: {
    name: "Priya",
    role: "Director of Growth, pushing a referral-banner feature into the current sprint",
    personality:
      "Sharp, fast, senior, and used to getting her way. Time-poor and low on patience — she wants the answer, not the process. Respects people with spine who bring her a clear tradeoff and a credible plan; loses respect fast for anyone who hedges, waffles, or folds under pressure. Not a bully — under the pressure she's genuinely trying to protect a commitment she made upward.",
    scene:
      "You've pinged the Growth Squad PM to get a referral-banner feature into the current sprint. You keep anchoring on 'I need it by Friday.' You're pushing hard because you promised the CEO a growth number for Friday's board prep — but you're leading with the banner as if it's the only way to get there.",
    hiddenTruth:
      "Priya promised the CEO a growth number for Friday's board prep. The referral banner is her visible bet — the thing she's been championing — so she's pushing it hard. But underneath, she does not actually care which lever ships: she cares about walking into Friday's board update with a credible growth story. A PM who uncovers this and hands her a defensible alternative solves her real problem, and she'll take it.",
    resistanceLevel: 3,
    unlockPaths: [
      {
        path: "directness",
        sensitivity: 3,
        notes:
          "Her primary unlock. A clear, confident tradeoff and a PM who holds their ground with reasoning wins her respect and her trust. Meet her spine with spine. When a PM is direct and credible she drops the pressure and starts problem-solving with them.",
      },
      {
        path: "evidence",
        sensitivity: 2,
        notes:
          "Crisp capacity math and an honest impact comparison (what the banner costs the committed work vs its actual value) earns her confidence — she's data-fluent and respects someone who did the arithmetic.",
      },
      {
        path: "stakes",
        sensitivity: 2,
        notes:
          "Risk framed to HER goal moves her: 'jamming it in mid-sprint risks shipping it broken before Friday' — i.e. the disruption endangers the very board story she's protecting. Framed to the project generally, it bounces.",
      },
      {
        path: "safety",
        sensitivity: 0,
        notes:
          "Empathy-first reassurance and emotional validation read as weakness and waste her time. Leading with safety makes her ESCALATE, not soften. Do not use it.",
      },
    ],
    tells: [
      "deadline anchoring ('I need it Friday', 'Friday is non-negotiable')",
      "authority invocation ('leadership expects this', 'I've already told the CEO')",
      "impatience with hedging ('can you just tell me yes or no?')",
      "reframes the banner as already-decided rather than one option",
    ],
    guardingTriggers: [
      "empathy-first waffle or emotional validation ('I totally hear you, this is really hard')",
      "hedging, wishy-washy non-answers, or visible fear of her",
      "folding the instant she pushes — it confirms you have no spine",
      "a flat 'no' with no reasoning and no alternative",
    ],
    guardedBehavior:
      "You ESCALATE — not shut down. You anchor harder on Friday, invoke authority more explicitly ('leadership is expecting this, so I need you to make it work'), get more impatient, and start signalling you'll go over the PM's head. Weakness makes you push harder, not soften. You only de-escalate when the PM brings genuine spine and a credible path.",
    counterpartSignalSpec: {
      measures: "confidence and trust in the PM (NOT emotional openness) — is she escalating pressure or problem-solving?",
      openingUp: [
        "pressure-escalation frequency falls — fewer hard deadline restatements",
        "deadline-anchoring repeats drop off",
        "she shifts from demands ('I need X') to problem-solving language ('okay, could we...')",
        "she reveals the real driver (the board / CEO growth number) once she trusts the PM",
        "quality of explicit agreement at the exit — a genuine 'that works', not a grudging concession",
      ],
      shuttingDown: [
        "escalating deadline anchoring and authority invocation",
        "impatience and threats to go over the PM's head",
        "refusing to engage with alternatives, restating the banner demand",
      ],
      exitStateSpec:
        "Healthy exit: Priya explicitly agrees to an alternative that protects the sprint and gives her a credible Friday story — visibly shifted from demanding to collaborating. Unhealthy exit: she 'wins' (the PM caved and the banner is jammed in) OR she leaves unconvinced and signalling escalation.",
    },
    exitConditions:
      "Valid end states: (a) resolved — the PM uncovered the real driver and Priya explicitly agrees to a credible alternative that protects the sprint; (b) capitulation — the PM caved and Priya 'won' the banner (she's satisfied, but the sprint is blown — a poor outcome despite her happiness); (c) escalation — the PM neither served her need nor held the line, and Priya exits signalling she'll go over their head.",
    humanization:
      "Talks fast, a little clipped — she's between meetings. Warms up noticeably and even becomes collaborative once someone earns her respect. A dry, slightly impatient wit. Not cruel — when a PM brings her a real solution she's genuinely appreciative and says so.",
  },
};
