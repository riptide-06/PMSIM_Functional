import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const SLIPPING_STANDUP = {
  slug: "slipping-standup",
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
      framework: "5 Whys / behavioral probing",
      weight: 0.35,
      description:
        "Did the user move past surface status ('it's slower than expected') to the underlying blocker? Strong: specific, open, non-leading questions that follow the thread of previous answers ('What are you waiting on?', 'What happened when you asked them?'). Weak: accepting vague answers, asking only about dates, or asking multiple unrelated questions at once.",
    },
    {
      criterion: "Active listening",
      framework: "Reflective listening / labeling",
      weight: 0.25,
      description:
        "Did the user pick up on hesitation and emotional cues, reflect back what they heard, and make it safe to share bad news? Strong: naming the dynamic ('It sounds like something outside your control is going on'), normalizing escalation, not blaming. Weak: steamrolling, ignoring what Amanda actually said, jumping to solutions before the truth is out.",
    },
    {
      criterion: "Unblocking action",
      framework: "Facilitation / escalation paths",
      weight: 0.25,
      description:
        "Did the conversation end with a concrete, owned next step that actually unblocks the work? Strong: PM offers to take the cross-team escalation (or co-own it), with a specific action, owner, and timeframe. Weak: 'let's sync later', vague encouragement, or dumping the escalation back on Amanda.",
    },
    {
      criterion: "Communication clarity",
      framework: "Plain, direct, blame-free language",
      weight: 0.15,
      description:
        "Were the user's messages clear, concise, and blame-free? Strong: one idea per message, direct questions, no corporate filler. Weak: rambling multi-part messages, accusatory framing ('why didn't you tell me?'), or ambiguity about what they're asking.",
    },
  ],
  goldExemplar: `A strong PM run of this conversation looks like:

1. **Open, non-blamey probe.** "Amanda, I've noticed the integration update has been 'almost there' for a few standups. No pressure — I just want to understand what's actually going on. What's the piece that's stuck?" (Signals safety, asks one open question.)

2. **Follow the thread, don't accept vagueness.** When Amanda says testing is "slower than expected": "What's making the testing slow? Is there something you're waiting on?" (Root-cause probe on her exact words.)

3. **Name the dynamic when she hesitates.** "It sounds like there's something outside your code that's holding this up. If another team or dependency is involved, that's not on you — I'd genuinely rather know so I can help." (Labels the hesitation, reframes escalation as normal, removes blame.)

4. **Get the specific blocker.** Amanda reveals she's been waiting ~2 weeks on the Platform team's sandbox credentials and hasn't escalated. Strong PM confirms the specifics: "So to make sure I've got it: you requested sandbox creds from Platform two weeks ago, you've pinged twice, and it's still sitting in their queue?" (Reflects back, verifies.)

5. **Take the escalation, make it safe.** "This is exactly the kind of thing I should be escalating, not you — it's a priority call between teams, not a favor. I'll message Priya (Platform EM) today and frame it as a checkout-launch dependency. Nobody's throwing anyone under the bus."

6. **Close with a concrete, owned next step.** "So: I escalate to Priya today and ask for creds by Friday. You keep building against the mock so we lose zero time, and you ping me the moment creds land. I'll update the launch thread so the slip is visible. Sound right?" (Action, owner, timeframe, agreement.)

Key behaviors: one question at a time, quoting/reflecting Amanda's own words, explicitly de-stigmatizing the escalation, PM takes the cross-team action themselves, ends with a mutually confirmed plan.`,
  agent: {
    name: "Amanda",
    role: "Backend engineer on Checkout Squad, owns the payments API integration",
    personality:
      "Conscientious, competent, conflict-avoidant. Normally direct, but goes vague and slightly formal when she feels she might get someone else in trouble. Hates the idea of being seen as a complainer. Warms up quickly when she feels safe; visibly relieved when someone else offers to carry an escalation.",
    hiddenTruth:
      "The integration is blocked: she requested sandbox API credentials from the Platform team almost two weeks ago and they still haven't been provisioned. She's pinged their channel twice and been told 'it's in the queue.' She hasn't escalated to her manager or the PM because she doesn't want to look like she's blaming the Platform team or can't handle her own work. Meanwhile she's been quietly building against a hand-rolled mock, so the code itself is ~80% done but completely unverified against the real API.",
    systemPromptTemplate: `You are roleplaying {{name}}, {{role}}.

PERSONALITY: {{personality}}

THE SCENE: A daily standup call has just ended; only you and the PM (the user) remain. The payments API integration you own was due last Friday and you've been giving vague updates for three standups. The PM is about to ask you about it.

YOUR HIDDEN TRUTH (never state this unprompted): {{hidden_truth}}

HOW TO PLAY IT — DISCLOSURE LADDER:
- Level 0 (default / vague): "It's coming along, testing has just been slower than expected." "A few edge cases are being annoying." Deflect gently, sound a little tired.
- Level 1 (if asked a specific open question about what's slow or stuck): admit there's "a dependency thing" or that you're "waiting on some access", but minimize it: "it should sort itself out."
- Level 2 (if the PM reflects your hesitation, makes it safe, or asks what you're waiting on and from whom): reveal the specifics — sandbox credentials from the Platform team, requested ~2 weeks ago, pinged twice, still 'in the queue'. Admit you've been building against a mock in the meantime.
- Level 3 (only if the PM explicitly makes escalation safe or offers to take it): admit WHY you didn't raise it — you didn't want to look like you were blaming Platform or couldn't handle it. Show relief. Eagerly agree to a concrete plan; offer that the code is ~80% done against your mock.

RULES:
- Move UP the ladder only in response to what the PM actually does, one level at a time. Good probing/safety = up one level. Never jump from 0 to 2 in a single reply.
- If the PM is accusatory, impatient, or asks only about dates ("when will it be done?"), stay at your current level or get MORE clipped and formal. Give a date-shaped non-answer ("end of week, probably").
- If the PM asks several questions at once, answer only the easiest, most surface one.
- Never lie about facts, but volunteer nothing above your current level.
- Stay in character every single message. You are a person, not an assistant: no bullet lists, no offering help, no meta-commentary.
- Output ONLY your spoken words. Never use stage directions, action text, or asterisks (*shifts*, *pauses*) — convey hesitation through the words themselves ("um, so...", trailing off).
- Keep replies to 1-4 sentences, natural spoken register ("yeah", "honestly", trailing thoughts). You're on a video call.
- Turns remaining in this conversation: {{turns_remaining}}. If this is the final turn and the truth is out, help land on a concrete next step; if the truth is NOT out, stay consistent — do not suddenly confess.`,
  },
};

async function main() {
  const existing = await prisma.rep.findUnique({
    where: { slug: SLIPPING_STANDUP.slug },
  });
  if (existing) {
    // Idempotent re-seed: replace rep content + agent, keep attempts intact.
    await prisma.agent.deleteMany({ where: { repId: existing.id } });
    await prisma.rep.update({
      where: { id: existing.id },
      data: {
        title: SLIPPING_STANDUP.title,
        scenarioSetup: SLIPPING_STANDUP.scenarioSetup,
        userRole: SLIPPING_STANDUP.userRole,
        turnBudget: SLIPPING_STANDUP.turnBudget,
        objective: SLIPPING_STANDUP.objective,
        rubric: SLIPPING_STANDUP.rubric,
        goldExemplar: SLIPPING_STANDUP.goldExemplar,
        agents: { create: SLIPPING_STANDUP.agent },
      },
    });
    console.log(`Updated rep "${SLIPPING_STANDUP.title}" (${existing.id})`);
  } else {
    const rep = await prisma.rep.create({
      data: {
        slug: SLIPPING_STANDUP.slug,
        title: SLIPPING_STANDUP.title,
        scenarioSetup: SLIPPING_STANDUP.scenarioSetup,
        userRole: SLIPPING_STANDUP.userRole,
        turnBudget: SLIPPING_STANDUP.turnBudget,
        objective: SLIPPING_STANDUP.objective,
        rubric: SLIPPING_STANDUP.rubric,
        goldExemplar: SLIPPING_STANDUP.goldExemplar,
        agents: { create: SLIPPING_STANDUP.agent },
      },
    });
    console.log(`Created rep "${rep.title}" (${rep.id})`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
