import type { RepSeed } from "./types";
import { SLIPPING_STANDUP } from "./slipping-standup";
import { OVERCOMMITTED_YES } from "./overcommitted-yes";
import { FRIDAY_ASK } from "./friday-ask";

/** All published reps. Adding a rep = write a seed module, register it here. */
export const ALL_REPS: RepSeed[] = [
  SLIPPING_STANDUP,
  OVERCOMMITTED_YES,
  FRIDAY_ASK,
];
