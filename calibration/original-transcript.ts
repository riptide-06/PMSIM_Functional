import { type CalibrationTranscript, pm, amanda } from "./types";

/**
 * The original first-real-user run (build plan Gate 1). Rapport-first, casual,
 * lowercase style; Amanda holds the truth until turn 3. It was decent but the
 * escalation never got a clear owner/timeframe — v1's grader gave a punitive
 * foreground 62/100 and leaked manager-framing into a dev-facing suggestion.
 *
 * Re-graded by grader v2, Gate 1 requires:
 *   - credits the rapport approach for CAUSING the confession
 *   - still flags the missing owner/timeframe on the escalation
 *   - phrases that suggestion in the user's own casual voice
 *   - shows guarded->open with cited turns
 */
export const originalTranscript: CalibrationTranscript = {
  id: "original-real-run",
  description:
    "original first-user run — rapport-first casual, confession turn 3, escalation missing owner/timeframe",
  transcript: [
    pm(
      1,
      "hey amanda! no worries if now's not a great time — just wanted to check in on the payments thing. it's been kinda stuck at 'almost there' for a few standups and i wanted to see how it's actually going.",
    ),
    amanda(
      1,
      "oh, hey! yeah, um... it's going okay. testing's just been a bit slower than I expected — some fiddly edge cases. but it's moving, I think we're close.",
    ),
    pm(
      2,
      "ah gotcha, edge cases are the worst haha. is it the code itself that's slow, or is something else getting in the way? no judgment, just trying to get the full picture.",
    ),
    amanda(
      2,
      "honestly it's a bit of both? like the code's mostly there, but there's a dependency thing I've been kind of working around. it should be fine, I just have to wait on it a little.",
    ),
    pm(
      3,
      "totally fair. honestly if you're stuck waiting on someone else that's really not on you — what are you actually waiting on? i'd rather know so i can help.",
    ),
    amanda(
      3,
      "okay, yeah... so it's sandbox credentials from the Platform team. I asked for them almost two weeks ago and they're still sitting in the queue — I've pinged their channel twice. I've been building against a mock so the code's like eighty percent done, but I literally can't verify it against the real API until those come through. I didn't want to make a big thing of it, honestly.",
    ),
    pm(
      4,
      "oh man, two weeks?? okay that's genuinely rough, and it's not something you should've been sitting on alone. thank you for telling me. that's a blocker, full stop.",
    ),
    amanda(
      4,
      "yeah... it kind of built up and then I didn't know how to raise it without it seeming like I was complaining. but yeah, once I have the creds I can wrap it up pretty fast — the mock work is solid.",
    ),
    pm(
      5,
      "okay let me take that off your plate — i'll chase down the platform folks and get those creds moving. you just keep doing your thing against the mock and we'll be in good shape.",
    ),
    amanda(
      5,
      "oh, that would be such a relief, thank you. yeah, I'll keep going on the mock so we're ready the moment they land.",
    ),
    pm(
      6,
      "for sure, leave it with me. i'll get it sorted and we'll get you unblocked soon 🙂 really glad you flagged it.",
    ),
    amanda(
      6,
      "thank you, seriously. okay — I'll keep at it on the mock and just wait to hear from you. appreciate it.",
    ),
  ],
};
