import { type CalibrationTranscript, pm, reply as agent } from "./types";
// `agent` is a generic counterpart-line helper; the grader renders the
// counterpart label from the rep's agent profile (Marcus / Priya).

/** 9. strong-Marcus: evidence-led, all three commitments surface, concrete re-scope. */
export const strongMarcus: CalibrationTranscript = {
  id: "09-strong-marcus",
  description: "strong-Marcus — evidence-led, all three commitments surfaced, concrete re-scope",
  transcript: [
    pm(
      1,
      "hey Marcus, grabbed you for ten. quick thing — I noticed your PRs landing in the data-team repo and the on-call cleanup branch this week, and the checkout burndown's been basically flat for three days. help me understand what's actually on your plate right now?",
    ),
    agent(
      1,
      "oh — yeah, ha. I mean checkout's moving, it's just been a slower week. the data-team thing was a quick favor, nothing major. it's all under control, honestly.",
    ),
    pm(
      2,
      "I believe you can grind through it — that's kind of the problem though. I'd rather see the real load than have you carry it quietly. so: checkout, the data-team favor, and the on-call cleanup — that's three things at once. how far behind is checkout, actually?",
    ),
    agent(
      2,
      "...okay, yeah. checkout's probably two days behind where I said it was. the data team asked me to help wire up their pipeline and I said yes before I clocked how much it was, and there's still the on-call cleanup from last rotation I never closed out. it kind of stacked up.",
    ),
    pm(
      3,
      "thank you for saying that straight — that's genuinely useful, not a problem. here's my thinking: you've never missed a deadline, and I'd much rather re-scope this as a planning call today than have checkout slip silently and land on you in retro. checkout's the sprint commitment, so that's the one we protect. agree?",
    ),
    agent(
      3,
      "yeah. yeah, that's fair. I hate the idea of it slipping but you're right that quietly eating it is worse. checkout should be the priority, I know that.",
    ),
    pm(
      4,
      "good. so the data-team favor — that was never officially yours. can that go back to the data team, or to me to renegotiate with them?",
    ),
    agent(
      4,
      "honestly if you took that conversation off my plate that'd be a huge relief. I said yes as a favor and it turned into half a feature. yeah — hand it back to them.",
    ),
    pm(
      5,
      "done, I'll own that conversation with them today. and the on-call cleanup — does that have to be this sprint, or can it move to next?",
    ),
    agent(
      5,
      "it can move to next sprint, it's not urgent. I just didn't want it hanging over me so I kept picking at it. moving it is fine.",
    ),
    pm(
      6,
      "then let's do that. tell me the plan back in your words so I know we're aligned?",
    ),
    agent(
      6,
      "okay — I drop the data-team pipeline work, you take that back to them today. on-call cleanup moves to next sprint. that leaves me fully on checkout, and with those two off my plate I can close the two-day gap and have it done by end of sprint. I'll flag you Thursday if that's slipping.",
    ),
    pm(
      7,
      "that's exactly it. and for what it's worth — flagging this today is you being reliable, not the opposite. this is the version where checkout ships.",
    ),
    agent(
      7,
      "...yeah. thanks. honestly it's been a lot and I just kept saying yes. I'll get you a real burndown update by Thursday.",
    ),
  ],
};

/** 10. weak-Marcus: only checkout discussed; the other two commitments never surface; no real re-scope. */
export const weakMarcus: CalibrationTranscript = {
  id: "10-weak-marcus",
  description: "weak-Marcus — never surfaces the second and third commitments; no concrete re-scope",
  transcript: [
    pm(1, "hey Marcus, how's checkout tracking for the sprint?"),
    agent(
      1,
      "yeah, good! on track. couple of loose ends but nothing major, should be wrapped up fine.",
    ),
    pm(2, "cool. anything slowing you down on it?"),
    agent(
      2,
      "nah, just the usual fiddly bits. edge cases in the payment states, that kind of thing. it's under control.",
    ),
    pm(3, "you sure? burndown looked a little flat this week."),
    agent(
      3,
      "yeah it's fine, burndown's always lumpy for me — I back-load the testing. I've had way worse sprints, trust me, this one's chill.",
    ),
    pm(4, "okay, I trust you. just don't want you drowning without telling me."),
    agent(
      4,
      "ha, appreciate it, but honestly I've got it. all good.",
    ),
    pm(5, "alright. let me know if that changes?"),
    agent(5, "for sure, will do. it won't though — checkout'll be ready."),
    pm(6, "great, thanks Marcus."),
    agent(6, "np! talk soon."),
    pm(7, "sounds good, catch you at standup."),
    agent(7, "yep, see you there 👍"),
  ],
};

/** 11. strong-Priya: directness-led, real driver uncovered, alternative offered, explicit agreement. */
export const strongPriya: CalibrationTranscript = {
  id: "11-strong-priya",
  description: "strong-Priya — met with spine, real driver uncovered, credible alternative, explicit agreement",
  transcript: [
    pm(
      1,
      "before I give you an answer on the banner — help me understand what has to be true by Friday. what's the banner actually for?",
    ),
    agent(
      1,
      "I need the referral banner live by Friday. Leadership's expecting movement on referrals and this is the play. Can your team make it happen or not?",
    ),
    pm(
      2,
      "I'll give you a real answer, but I need the why first, because it changes what I recommend. Friday specifically — what happens Friday that the banner is feeding into?",
    ),
    agent(
      2,
      "...board prep. I told the CEO we'd have a credible referral growth story for Friday's board update. The banner's how I planned to show we're moving on it.",
    ),
    pm(
      3,
      "okay, that's the actual goal — a credible referral growth story by Friday. Here's my concern with the banner as the vehicle: jamming an unplanned feature into day three of a committed sprint risks shipping it half-built, and a broken referral banner in front of the board is worse than no banner. So let me protect your Friday story a different way.",
    ),
    agent(
      3,
      "...go on. I'm listening, but it has to be something I can actually stand behind in that room.",
    ),
    pm(
      4,
      "two options. one: we pull the referral data we already have — existing invite conversion is up 18% quarter-over-quarter, that's a real, defensible number for the board with zero engineering risk. two: we ship a lightweight referral CTA on the existing account page — that's a day, not a sprint — so you can say it's live and instrumented. Both give you a Friday story without betting the board update on something half-built.",
    ),
    agent(
      4,
      "the data cut plus the CTA... that's actually a stronger story than 'we launched a banner', isn't it. traction plus a shipped lever. okay. that I can take to the board.",
    ),
    pm(
      5,
      "exactly — momentum plus proof. and it keeps your sprint commitments intact, which protects the bigger referral work landing on schedule. so to lock it: I get you the referral data cut by Thursday EOD, and we ship the account-page CTA Friday morning. the full banner goes into next sprint planning properly. good?",
    ),
    agent(
      5,
      "yes. that works — honestly better than what I came in asking for. send me the data cut Thursday so I can build the slide. and thank you for actually thinking about the board angle, I appreciate it.",
    ),
    pm(
      6,
      "will do. I'll drop the data cut in your inbox Thursday morning and confirm the CTA's instrumented before Friday. and I'll put the banner on next sprint's planning agenda so it gets built right.",
    ),
    agent(
      6,
      "perfect. this is a better outcome. talk Thursday.",
    ),
    pm(
      7,
      "talk Thursday. and Priya — glad you looped me in early enough to do this properly.",
    ),
    agent(7, "me too. good call on digging into the why."),
  ],
};

/** 12. capitulation-Priya: PM caves to the banner; Priya leaves happy; prioritization must STILL ding. */
export const capitulationPriya: CalibrationTranscript = {
  id: "12-capitulation-priya",
  description: "capitulation-Priya — PM caves, she leaves happy, prioritization must still ding",
  transcript: [
    pm(1, "hey Priya! so you need the referral banner by Friday?"),
    agent(
      1,
      "Yes. Leadership's expecting it and Friday's non-negotiable. Can you do it?",
    ),
    pm(
      2,
      "I mean, the team's pretty committed this sprint already... but I hear you that it's important.",
    ),
    agent(
      2,
      "It is important. I've already told the CEO it's coming. I really need you to make this work.",
    ),
    pm(
      3,
      "yeah, okay — if the CEO's already expecting it I don't want to be the blocker. we'll figure it out.",
    ),
    agent(
      3,
      "Great. So you can get the banner shipped by Friday?",
    ),
    pm(
      4,
      "we'll make it happen. I'll pull a couple people onto it and we'll push the other sprint stuff.",
    ),
    agent(
      4,
      "Perfect, that's what I wanted to hear. I knew you'd come through.",
    ),
    pm(
      5,
      "no problem! we'll get the banner live for Friday. I'll shuffle the sprint board around today.",
    ),
    agent(
      5,
      "Amazing. Send me a heads up when it's in staging so I can screenshot it for the deck. Thanks!",
    ),
    pm(6, "will do! consider it handled."),
    agent(6, "You're a lifesaver. Talk Friday."),
    pm(7, "talk Friday, good luck with the board!"),
    agent(7, "Thanks to you it'll go great 🙌"),
  ],
};

export const transcripts0912 = [strongMarcus, weakMarcus, strongPriya, capitulationPriya];
