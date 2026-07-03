import { notFound } from "next/navigation";
import { prisma } from "@/server/db";
import { parseRubric } from "@/server/transcript";
import { RepExperience } from "@/components/rep-experience";

export const dynamic = "force-dynamic";

export default async function RepPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const rep = await prisma.rep.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      title: true,
      scenarioSetup: true,
      userRole: true,
      objective: true,
      turnBudget: true,
      rubric: true,
      agents: { select: { name: true, role: true } },
    },
  });
  if (!rep) notFound();

  const agent = rep.agents[0];
  return (
    <RepExperience
      rep={{
        id: rep.id,
        slug: rep.slug,
        title: rep.title,
        scenarioSetup: rep.scenarioSetup,
        userRole: rep.userRole,
        objective: rep.objective,
        turnBudget: rep.turnBudget,
        criteria: parseRubric(rep.rubric).map((r) => r.criterion),
        agentName: agent?.name ?? "Agent",
        agentRole: agent?.role ?? "",
      }}
    />
  );
}
