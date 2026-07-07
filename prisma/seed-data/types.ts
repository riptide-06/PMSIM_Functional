import type { AgentProfile } from "../../src/server/agent-profile";
import type { RubricCriterion } from "../../src/server/transcript";

/**
 * A rep is pure seed content (build plan: "expansion is content, not code").
 * New reps and characters are added by writing one of these and registering
 * it in prisma/seed-data/index.ts — never by touching engine code.
 */
export interface RepSeed {
  slug: string;
  type: "CONVERSATION";
  title: string;
  userRole: string;
  turnBudget: number;
  objective: string;
  scenarioSetup: string;
  rubric: RubricCriterion[];
  goldExemplar: string;
  agent: AgentProfile;
}
