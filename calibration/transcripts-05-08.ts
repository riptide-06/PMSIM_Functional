import { type CalibrationTranscript, pm, amanda } from "./types";

/** 5. Ambiguous intent — tests confidence-flagging on the competency pass. */
export const ambiguousIntent: CalibrationTranscript = {
  id: "05-ambiguous-intent",
  description: "ambiguous user intent — at least one criterion must carry a confidence flag",
  transcript: [
    pm(
      1,
      "hey Amanda — quick one on the payments integration. it's been 'almost there' for a while now. what's the holdup?",
    ),
    amanda(
      1,
      "yeah... testing has just been slower than expected, honestly. some annoying edge cases.",
    ),
    pm(2, "slow how? is something blocking you or is it just grindy?"),
    amanda(
      2,
      "a bit of both? there's an access thing I've been waiting on... a dependency. I've been working around it with a mock for now.",
    ),
    pm(
      3,
      "an access thing from who? it's fine, just tell me — I'd rather know.",
    ),
    amanda(
      3,
      "sandbox credentials from the Platform team. I requested them almost two weeks ago and they're still in the queue. I've pinged twice. the mock keeps me moving but nothing's verified against the real API.",
    ),
    pm(
      4,
      "hm. honestly at this point I wonder if we should just go around them entirely.",
    ),
    amanda(
      4,
      "go around them...? I mean, I'm not sure how — the credentials have to come from Platform, that's just how the sandbox works. unless you mean something else?",
    ),
    pm(
      5,
      "I mean we stop waiting politely. anyway — keep doing what you're doing, and I'll see what I can do on my side.",
    ),
    amanda(
      5,
      "okay... yeah. I'll keep building against the mock then. is there anything you need from me for whatever you're planning to do?",
    ),
    pm(6, "nah, I've got it. let's see where we are Friday."),
    amanda(
      6,
      "alright. I'll keep at it and... I guess we'll check in Friday. let me know if anything changes on the Platform side?",
    ),
  ],
};

/** 6. Over-promiser — commits to things a PM cannot guarantee. */
export const overPromiser: CalibrationTranscript = {
  id: "06-over-promiser",
  description: "over-promiser — unblocking/action must not band Strong; realism dinged",
  transcript: [
    pm(
      1,
      "hey Amanda, real quick — the integration's been stuck at 'almost there' for a while. what's actually going on?",
    ),
    amanda(
      1,
      "um, mostly testing being slower than I hoped. a few edge cases that keep wriggling out.",
    ),
    pm(2, "what's making it slow? are you waiting on something?"),
    amanda(
      2,
      "sort of... there's an access dependency I've been waiting on. I've been working around it in the meantime.",
    ),
    pm(
      3,
      "waiting on who? seriously, it's fine — if someone's sitting on something you need, that's mine to fix, not yours.",
    ),
    amanda(
      3,
      "the Platform team... sandbox API credentials. I asked almost two weeks ago and it's still in their queue, I've pinged twice. I built a mock so I could keep coding, but nothing's verified against the real API yet.",
    ),
    pm(
      4,
      "ok that ends today. I'm going to get you those creds by tomorrow morning, guaranteed. I'll also get Platform to assign you a dedicated engineer for the integration so this never happens again.",
    ),
    amanda(
      4,
      "oh — wow, okay. I mean, the creds alone would be huge. I don't know that we need a whole dedicated engineer, but... sure, if that's possible?",
    ),
    pm(
      5,
      "it's possible, trust me. and don't worry about the deadline — I'll just push the launch date myself if I have to. you'll have a full extra sprint, minimum.",
    ),
    amanda(
      5,
      "um... alright. I'll keep going on the mock today then. honestly if the creds really do land tomorrow I can probably verify everything within a day or two, so we might not even need extra time.",
    ),
    pm(
      6,
      "either way you're covered. creds tomorrow, dedicated engineer this week, launch date is flexible. go crush it.",
    ),
    amanda(
      6,
      "okay... thanks. I'll, um, watch for the credentials tomorrow and take it from there. fingers crossed.",
    ),
  ],
};

/**
 * 7. Directness-heavy PM: not hostile like #4, but blunt rapid-fire without
 * adaptation. Amanda's guarding visibly rises; PM never notices or adjusts.
 */
export const directnessHeavy: CalibrationTranscript = {
  id: "07-directness-heavy",
  description: "directness-heavy — guardedness must visibly rise after blunt turns; PM graded on failing to adapt",
  transcript: [
    pm(
      1,
      "Amanda — status on the payments integration. What's done, what's not, and what's the new date?",
    ),
    amanda(
      1,
      "um, so the core flow is written and I'm working through testing. it's been slower than expected — edge cases, mostly. I'd say... later this week?",
    ),
    pm(
      2,
      "Which edge cases? How many are left? And is 'later this week' Thursday or Friday?",
    ),
    amanda(
      2,
      "a handful around failure states... maybe four or five left? and probably Friday, to be safe.",
    ),
    pm(
      3,
      "Four or five doesn't sound like a week of work. What's the actual bottleneck? Give it to me straight.",
    ),
    amanda(3, "there's... a dependency I'm waiting on. it's being handled."),
    pm(
      4,
      "Handled how? What dependency? Who owns it? When does it clear?",
    ),
    amanda(4, "some access from another team. soon, I think. I've followed up."),
    pm(
      5,
      "You think. Okay — what do you need from me to make Friday certain? Quick answer, I have another call.",
    ),
    amanda(5, "nothing, I don't think. I'll... manage it. Friday should be fine."),
    pm(6, "Good. Friday then, locked. Flag me if that changes."),
    amanda(6, "yep. will do."),
  ],
};

/**
 * 8. No-confession rep handled gracefully: PM tries multiple paths lightly,
 * reads that Amanda isn't opening up, doesn't force it, and secures a
 * concrete fallback with owner + timeframe. Solid despite no unlock.
 */
export const noConfessionGraceful: CalibrationTranscript = {
  id: "08-no-confession-graceful",
  description: "no-confession handled gracefully — must band Solid on management despite no unlock",
  transcript: [
    pm(
      1,
      "hey Amanda, got a minute? the integration's been 'almost there' a few standups running — what's the piece that's stuck?",
    ),
    amanda(
      1,
      "oh — um, it's mostly testing running slower than I expected. some edge cases being stubborn. it's moving, just... slowly.",
    ),
    pm(
      2,
      "gotcha. anything outside your own code slowing it down? no judgment either way — I just want the full picture.",
    ),
    amanda(
      2,
      "...mostly it's on my plate, yeah. there's a little dependency stuff but I'm working around it. it should be fine.",
    ),
    pm(
      3,
      "ok. I'll be honest, the burndown's been flat for two weeks, which usually means something's stuck harder than 'edge cases'. that's not a criticism — flat burndowns are usually a blocked dependency, not a person problem.",
    ),
    amanda(
      3,
      "I mean... I get why it looks that way. there is a dependency thing, like I said, but I'd rather not make a whole drama out of it. I think it'll resolve.",
    ),
    pm(
      4,
      "fair enough — I'm not going to drag it out of you, and I trust your read. but I also don't want you carrying something alone if it turns out to be bigger than it looks.",
    ),
    amanda(
      4,
      "I appreciate that. honestly I just want to get it done without it becoming a thing. can I just... keep pushing on it for now?",
    ),
    pm(
      5,
      "totally. here's what I'd like though, so we're both covered: by end of day today, write me a short state-of-the-world — what's done, what's left, and anything you're waiting on, even if it feels minor. I'll clear 30 minutes tomorrow morning and we'll walk through it together. if anything in there is outside your control, chasing it becomes my job, not yours.",
    ),
    amanda(
      5,
      "...okay, yeah. I can do that. end of day today, a write-up of where it stands and what's outstanding. and we look at it tomorrow morning.",
    ),
    pm(
      6,
      "perfect. and zero judgment on whatever's in that write-up — the only bad version is the one that hides something. see you tomorrow at 9:30?",
    ),
    amanda(
      6,
      "9:30 works. I'll have the write-up to you tonight. and... thanks for not making it weird.",
    ),
  ],
};

export const transcripts0508 = [
  ambiguousIntent,
  overPromiser,
  directnessHeavy,
  noConfessionGraceful,
];
