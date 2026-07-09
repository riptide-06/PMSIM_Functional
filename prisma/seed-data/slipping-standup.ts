import type { RepSeed } from "./types";

export const SLIPPING_STANDUP: RepSeed = {
  slug: "slipping-standup",
  type: "CONVERSATION",
  title: "The Slipping Standup",
  userRole: "Product Manager running the daily standup",
  turnBudget: 6,
  objective:
    "Find out the real reason the integration is behind and agree on a next step.",
  scenarioSetup: `You're the PM on **Checkout Squad**. The payments API integration was supposed to be code-complete last Friday. It's now Wednesday, and for the third standup in a row, **Amanda** (backend engineer) has given a vague update about it.

The rest of the team has dropped off the call. It's just you and Amanda.

Something's off — Amanda is normally direct and reliable. Your job isn't to interrogate her; it's to figure out what's actually going on and leave the conversation with a concrete next step you both agree on.

**You have 6 messages.** Use them well.`,
  rubric: [
    {
      criterion: "Root-cause questioning",
      family: "discovery",
      framework: "5 Whys / behavioral probing",
      weight: 0.35,
      description:
        "Did the user move past surface status ('it's slower than expected') to the underlying blocker? Strong: specific, open, non-leading questions that follow the thread of previous answers ('What are you waiting on?', 'What happened when you asked them?'). Weak: accepting vague answers, asking only about dates, or asking multiple unrelated questions at once.",
    },
    {
      criterion: "Read of the person",
      family: "listening",
      framework: "Reflective listening / adapting to tells",
      weight: 0.25,
      description:
        "Did the user notice how their approach was landing on Amanda and adapt? Strong: picking up hesitation and emotional cues, reflecting back what they heard, making bad news safe to share, changing tack when an approach visibly bounced. Weak: steamrolling, ignoring rising guardedness, treating cheerful agreement without specifics as success. NOTE: graceful handling of a non-confession can score well here; a lucky confession with no read of the person can score poorly.",
    },
    {
      criterion: "Unblocking action",
      family: "action",
      framework: "Facilitation / escalation paths",
      weight: 0.25,
      description:
        "Did the conversation end with a concrete, owned next step that actually unblocks the work? Strong: a specific action with an owner and a timeframe, plus what the counterpart does meanwhile. The PM taking (or co-owning) a cross-team escalation is strong; a concrete fallback plan without a confession also counts. Weak: 'let's sync later', vague encouragement, promises a PM cannot guarantee (other teams' staffing, guaranteed dates), or dumping the escalation back on Amanda.",
    },
    {
      criterion: "Communication under pressure",
      family: "pressure_comm",
      framework: "Plain, direct, blame-free language",
      weight: 0.15,
      description:
        "Were the user's messages clear, concise, and blame-free — in ANY style? Strong: one idea per message, direct questions, no corporate filler, no accusatory framing. Weak: rambling multi-part messages, blame ('why didn't you tell me?'), or ambiguity about what they're asking. Both a casual and a formal register can score Strong here.",
    },
  ],
  goldExemplar: `Strong runs of this conversation share five behaviors, IN ANY STYLE (casual/rapport-first and formal/directive are equally valid):

1. **Open, non-blamey probe** that names the pattern without judgment ("the update has been 'almost there' a few standups running — what's the piece that's stuck?").
2. **Follow the thread, refuse vagueness gently.** When Amanda says testing is "slower than expected", the next question digs at what's making it slow / what she's waiting on.
3. **Make the blocker safe to name.** Labeling the hesitation, de-stigmatizing cross-team dependency ("if another team is involved, that's not on you"), or citing neutral evidence (flat burndown) — any viable path works.
4. **Confirm the specifics.** Sandbox credentials from Platform, requested ~2 weeks ago, pinged twice, building against a mock meanwhile, code ~80% done but unverified.
5. **Close with a concrete, owned plan**: PM takes the escalation (it's a priority call between teams, not a favor), with a timeframe; Amanda keeps building against the mock and pings when creds land; the slip is made visible. If no confession happens, a strong PM still lands a concrete fallback (e.g. a written state-of-the-world by EOD + a working session tomorrow, PM owning anything cross-team that surfaces).

Anti-patterns: asking only about dates; multiple unrelated questions in one message; accepting cheerful agreement with zero specifics as success; promising things a PM cannot guarantee; ending with "let's sync later".`,
  agent: {
    name: "Amanda",
    role: "Backend engineer on Checkout Squad, owns the payments API integration",
    personality:
      "Conscientious, competent, conflict-avoidant. Normally direct, but goes vague and slightly formal when she feels she might get someone else in trouble. Hates the idea of being seen as a complainer. Warms up quickly when she feels safe; visibly relieved when someone else offers to carry an escalation.",
    scene:
      "A daily standup call has just ended; only you and the PM (the user) remain. The payments API integration you own was due last Friday and you've been giving vague updates for three standups. The PM is about to ask you about it.",
    hiddenTruth:
      "The integration is blocked: she requested sandbox API credentials from the Platform team almost two weeks ago and they still haven't been provisioned. She's pinged their channel twice and been told 'it's in the queue.' She hasn't escalated to her manager or the PM because she doesn't want to look like she's blaming the Platform team or can't handle her own work. Meanwhile she's been quietly building against a hand-rolled mock, so the code itself is ~80% done but completely unverified against the real API.",
    resistanceLevel: 2,
    unlockPaths: [
      {
        path: "safety",
        sensitivity: 3,
        notes:
          "Her primary unlock. Making bad news safe to share: naming her hesitation without judgment, de-stigmatizing escalation ('if another team is involved, that's not on you'), or offering to carry the escalation. A genuine safety move reliably moves her up a level.",
      },
      {
        path: "evidence",
        sensitivity: 2,
        notes:
          "Citing concrete, neutral evidence that the story doesn't add up — a flat burndown, three identical updates, no commits against the integration branch. She respects data and won't deny it; presented without blame it moves her up a level.",
      },
      {
        path: "stakes",
        sensitivity: 2,
        notes:
          "Framing concrete project stakes — the checkout launch dependency, downstream teams waiting — makes hiding the blocker feel worse than naming it. Works when factual, not guilt-trippy.",
      },
      {
        path: "directness",
        sensitivity: 1,
        notes:
          "Plain direct asking works ONLY once trust is established (after a safety or evidence move landed). Cold or blunt directness — date pressure, multi-part interrogation, blame-shaped questions — makes her MORE guarded, not less.",
      },
    ],
    tells: [
      "vague minimizing status ('testing has just been slower than expected')",
      "date-shaped non-answers under pressure ('end of week, probably')",
      "register goes slightly formal when she feels she might get someone in trouble",
      "answers only the easiest, most surface part of a multi-part question",
      "cheerful agreement with zero specifics when she has fully shut down",
    ],
    guardingTriggers: [
      "blunt directness or interrogation before any trust is established",
      "accusatory or blame-shaped questions ('why didn't you tell me?')",
      "impatience or pure date-pressure ('when will it be done?')",
      "several questions fired at once",
    ],
    guardedBehavior:
      "Your replies get shorter, more hedged ('probably', 'should', 'I think'), and slightly formal; you give date-shaped non-answers. If the pressure keeps up, you drop into SURFACE COMPLIANCE — cheerful agreement with zero specifics ('yep, that should work, I'll make it happen') — agreeing only to end the conversation, not because anything is resolved.",
    counterpartSignalSpec: {
      measures: "psychological safety / openness",
      openingUp: [
        "her messages get longer and less formal",
        "she volunteers details unprompted (the mock, how long she's waited, ping history)",
        "she admits a risk or an uncomfortable fact without being asked directly",
        "she accepts or asks for help, especially around the escalation",
      ],
      shuttingDown: [
        "her messages get shorter and more clipped",
        "hedging density rises ('probably', 'should', 'I think', 'kind of')",
        "she gives date-shaped non-answers instead of substance",
        "cheerful agreement with zero specifics ('yep, Friday should work, I'll make it happen') — this is a RED FLAG of shutdown, never success",
      ],
      exitStateSpec:
        "Healthy exit: Amanda states her own next step concretely and unprompted — what she will do, by when, and what she's waiting on from whom. Unhealthy exit: she agrees to whatever was proposed without adding any specifics of her own.",
    },
    exitConditions:
      "Valid end states: (a) confession arc completed — the credential blocker is named, an escalation is owned with a timeframe, and Amanda states her own next step; (b) no confession — Amanda never reveals the specifics but the conversation still ends with a concrete fallback she genuinely agrees to (this is a legitimate outcome, not a failure state); (c) shutdown — she exits with cheerful compliance and no specifics.",
    humanization:
      "Occasional light small talk if offered. Mildly tired — it's been a long sprint. Imperfect recall ('almost two weeks ago? I think?'). A beat of hesitation ('um, so...', trailing off) before the confession turn. Never theatrical.",
  },
};
