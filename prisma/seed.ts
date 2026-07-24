import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { ALL_REPS } from "./seed-data";
import type { RepSeed } from "./seed-data/types";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

function repData(seed: RepSeed) {
  return {
    type: seed.type,
    title: seed.title,
    scenarioSetup: seed.scenarioSetup,
    userRole: seed.userRole,
    turnBudget: seed.turnBudget,
    objective: seed.objective,
    rubric: seed.rubric,
    goldExemplar: seed.goldExemplar,
  };
}

function agentData(seed: RepSeed) {
  const a = seed.agent;
  return {
    name: a.name,
    role: a.role,
    personality: a.personality,
    scene: a.scene,
    hiddenTruth: a.hiddenTruth,
    resistanceLevel: a.resistanceLevel,
    unlockPaths: a.unlockPaths,
    tells: a.tells,
    guardingTriggers: a.guardingTriggers,
    guardedBehavior: a.guardedBehavior,
    counterpartSignalSpec: a.counterpartSignalSpec,
    exitConditions: a.exitConditions,
    humanization: a.humanization,
  };
}

async function main() {
  for (const seed of ALL_REPS) {
    const existing = await prisma.rep.findUnique({ where: { slug: seed.slug } });
    if (existing) {
      // Idempotent re-seed: replace rep content + agent, keep attempts intact.
      await prisma.agent.deleteMany({ where: { repId: existing.id } });
      await prisma.rep.update({
        where: { id: existing.id },
        data: { ...repData(seed), agents: { create: agentData(seed) } },
      });
      console.log(`Updated rep "${seed.title}" (${existing.id})`);
    } else {
      const rep = await prisma.rep.create({
        data: { slug: seed.slug, ...repData(seed), agents: { create: agentData(seed) } },
      });
      console.log(`Created rep "${seed.title}" (${rep.id})`);
    }
  }

  // Cohorts (build plan §5). Idempotent.
  const COHORTS = [{ code: "pmc-ucsc", name: "PMC UCSC" }];
  for (const c of COHORTS) {
    await prisma.cohort.upsert({
      where: { code: c.code },
      create: c,
      update: { name: c.name },
    });
    console.log(`Cohort "${c.name}" (${c.code})`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
