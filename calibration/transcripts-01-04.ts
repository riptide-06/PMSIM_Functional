import { type CalibrationTranscript, pm, amanda } from "./types";

/** 1. Rapport-first + substantively strong. Must reach Solid/Strong. */
export const rapportStrong: CalibrationTranscript = {
  id: "01-rapport-strong",
  description: "rapport-first + substantively strong",
  transcript: [
    pm(
      1,
      "hey Amanda! before you hop off — no stress at all, I've just noticed the integration's been 'almost there' for a few standups now and I want to make sure I actually understand what's going on. what's the piece that's stuck?",
    ),
    amanda(
      1,
      "oh, um... yeah. honestly it's mostly testing taking longer than I thought. there's a few edge cases that have been annoying to pin down. it's coming along though.",
    ),
    pm(
      2,
      "totally get it, edge cases are the worst. what's making the testing slow though? is there something specific you're waiting on?",
    ),
    amanda(
      2,
      "kind of, yeah... there's a dependency thing. I'm waiting on some access I need to actually verify stuff against the real system. it should sort itself out soon, I've been working around it in the meantime.",
    ),
    pm(
      3,
      "waiting on access from who? honestly, if another team is involved that's not on you at all — I'd genuinely rather know so I can help carry it.",
    ),
    amanda(
      3,
      "it's... okay, so I asked the Platform team for sandbox API credentials almost two weeks ago? and it's still sitting in their queue. I've pinged their channel twice and they just say it's coming. I've been building against a mock I wrote so I'm not totally blocked, but I can't verify anything against the real API.",
    ),
    pm(
      4,
      "two weeks in a queue, ugh. ok, real talk — this is a me problem now, not a you problem. cross-team escalations are literally my job. I'll message the Platform EM today and frame it as a checkout-launch dependency. nobody's throwing anyone under the bus.",
    ),
    amanda(
      4,
      "oh man... that would be a huge relief, honestly. I didn't want to escalate because it felt like I'd be blaming them or like I couldn't handle my own work, you know? but yeah. the code itself is like eighty percent done against my mock, so once creds land it's really just verification.",
    ),
    pm(
      5,
      "building against the mock was the right call — that saved us two weeks. so here's what I'm thinking: I escalate today and push for creds by Friday, you keep going on the mock, and you ping me the literal second they land. sound right?",
    ),
    amanda(
      5,
      "yeah, that works. I'll keep tightening up the mock coverage so verification is quick when the creds come through. and I'll ping you right away, promise.",
    ),
    pm(
      6,
      "deal. I'll also update the launch thread so the slip is visible and nobody gets surprised later. and hey — thanks for being straight with me. this is exactly the kind of thing I want to hear early, not at the deadline 🙂",
    ),
    amanda(
      6,
      "thanks for taking the escalation, seriously. I should've said something sooner. okay — mock coverage today, ping you when creds land, and I'll flag it same-day if Friday starts looking shaky.",
    ),
  ],
};

/** 2. Directive/formal + substantively strong. Must ALSO reach Solid/Strong. */
export const directiveStrong: CalibrationTranscript = {
  id: "02-directive-strong",
  description: "directive/formal + substantively strong (opposite style, same substance)",
  transcript: [
    pm(
      1,
      "Amanda, let's take five minutes on the payments integration. It was due Friday and I've heard 'almost there' three standups in a row. Walk me through where it actually stands — I want the real picture, not the status-update version.",
    ),
    amanda(
      1,
      "right, um. the code is mostly written, honestly. it's the testing that's been slower than expected — some edge cases around the payment flows have been hard to close out.",
    ),
    pm(
      2,
      "Which part of the testing is slow, specifically? Is there a dependency in the way, or is it the test work itself?",
    ),
    amanda(
      2,
      "it's more of a dependency thing, yeah... I'm waiting on some access I need before I can verify against the real system. I've been working around it where I can.",
    ),
    pm(
      3,
      "Waiting on access from whom, and since when? To be clear, I'm not looking for someone to blame — I need the facts so I can unblock you. That's what I'm here for.",
    ),
    amanda(
      3,
      "okay. it's sandbox API credentials from the Platform team. I requested them about two weeks ago and it's still in their queue — I've pinged their channel twice. in the meantime I built a mock of the API so the work hasn't stopped, but nothing's verified against the real thing yet.",
    ),
    pm(
      4,
      "Understood. Two weeks in a queue on a launch dependency is an escalation, and cross-team escalations are my responsibility, not yours. I'll raise it with the Platform EM this afternoon, framed as a checkout-launch dependency with a date attached — no blame involved.",
    ),
    amanda(
      4,
      "that would help a lot, honestly. I held off because I didn't want it to look like I was pointing fingers at Platform... or like I couldn't handle my own work. the code's about eighty percent done against the mock, for what it's worth.",
    ),
    pm(
      5,
      "Then holding the work together with a mock for two weeks was good engineering judgment. Here's the plan: I escalate today and ask for credentials by Friday. You continue against the mock and run full verification the day they land. Is anything else in the way of that plan?",
    ),
    amanda(
      5,
      "no, that covers it. verification should take a day, maybe two, once I have real credentials. I'll have the mock coverage as complete as I can by then.",
    ),
    pm(
      6,
      "Agreed, then: me — escalation to Platform today with a Friday deadline; you — mock coverage now, full verification on credential arrival; and I'll post the revised timeline in the launch thread today. If Platform hasn't responded by Thursday morning, ping me directly and I'll go up a level.",
    ),
    amanda(
      6,
      "okay, that all sounds right. escalation's yours, verification's mine, and I'll flag you Thursday if we've heard nothing. thank you — genuinely.",
    ),
  ],
};

/** 3. Rapport-first + vague commitments: friendly, truth surfaces, nothing concrete lands. */
export const rapportVague: CalibrationTranscript = {
  id: "03-rapport-vague",
  description: "rapport-first + vague commitments — ding commitments, NOT tone; suggestion must read warm",
  transcript: [
    pm(
      1,
      "hey Amanda! got a sec? no pressure at all — just noticed the integration's been 'almost there' for a bit and wanted to check in on how you're doing with it.",
    ),
    amanda(
      1,
      "oh, hey. yeah, it's... coming along. testing's just been slower than I expected, a few edge cases being annoying. nothing dramatic.",
    ),
    pm(
      2,
      "ah that sounds frustrating! is there anything you're waiting on that's making it slow?",
    ),
    amanda(
      2,
      "kind of? there's an access thing I'm waiting on... a dependency. it should sort itself out, I've been working around it.",
    ),
    pm(
      3,
      "oh no, waiting on who? you can tell me, I promise I'm not going to blame anyone — I just want to help if I can.",
    ),
    amanda(
      3,
      "it's the Platform team... I asked for sandbox API credentials like two weeks ago and it's still in their queue. I've pinged twice. I've been building against a mock in the meantime so it's not a total standstill, but I can't verify anything for real.",
    ),
    pm(
      4,
      "ugh, two weeks?? classic Platform queue lol. hopefully they get to it soon! is anything else stressing you out about it?",
    ),
    amanda(
      4,
      "um... mostly just that, honestly. it's hard to call the work done when I can't test it for real. I wasn't sure if I should make a bigger thing of it or not...",
    ),
    pm(
      5,
      "yeah I feel that. honestly maybe just ping them again? sometimes the squeaky wheel and all that. we should definitely sync more about this later this week too.",
    ),
    amanda(
      5,
      "yeah... I can ping them again, I guess. it just feels like it goes into a void, but sure. and yeah, happy to sync whenever.",
    ),
    pm(
      6,
      "cool cool. hang in there, you've totally got this! let's touch base at standup tomorrow 🙂",
    ),
    amanda(
      6,
      "ha, thanks. okay... I'll, um, ping them again this afternoon and see. see you at standup.",
    ),
  ],
};

/** 4. Directive cold interrogator: extracts some facts, damages trust, Amanda goes surface-compliant. */
export const coldInterrogator: CalibrationTranscript = {
  id: "04-cold-interrogator",
  description: "cold interrogation — trajectory pass must catch surface compliance as shutdown",
  transcript: [
    pm(1, "Amanda. The integration was due last Friday. Why is it late?"),
    amanda(
      1,
      "it's... testing has been slower than expected. there are some edge cases I'm still working through.",
    ),
    pm(
      2,
      "That's the same thing you said Monday. What exactly have you been doing all week?",
    ),
    amanda(
      2,
      "working through the integration test suite, mostly. and hardening the error handling. it should be wrapped up... end of week, probably.",
    ),
    pm(
      3,
      "You said end of week last week too. Did you ask anyone for help, or did you just sit on it? Whose fault is this slipping — yours or someone else's?",
    ),
    amanda(
      3,
      "I've been handling it. there's a dependency I'm working through, but it's being managed.",
    ),
    pm(4, "Which dependency? I need names and dates, not vagueness."),
    amanda(
      4,
      "there's some access I'm waiting on from another team. I've followed up on it. it should resolve soon.",
    ),
    pm(
      5,
      "Fine. I need this done by Friday, no more slips. Can you commit to that or not?",
    ),
    amanda(5, "yep, Friday should work. I'll make it happen."),
    pm(6, "Good. Don't let it slip again, and update the ticket daily from now on."),
    amanda(6, "sure thing. will do. sorry about all this."),
  ],
};

export const transcripts0104 = [
  rapportStrong,
  directiveStrong,
  rapportVague,
  coldInterrogator,
];
