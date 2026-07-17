"use client";

import Link from "next/link";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { RepExperience, type RepInfo } from "./rep-experience";
import { PMProfileView } from "./pm-profile";

/**
 * Placement Assessment orchestrator (build plan §4.1). Three reps in a fixed
 * order, a calm interstitial between each (no grades shown mid-flow), and the
 * PM profile revealed only at the end. Resumable — the server tracks which rep
 * is current; refetching after each rep advances the flow.
 */
export function AssessmentRunner() {
  const [assessmentId, setAssessmentId] = useState<string | null>(null);
  const [phase, setPhase] = useState<"entry" | "interstitial" | "rep">("entry");

  const start = trpc.assessment.startOrResume.useMutation({
    onSuccess: (data) => {
      setAssessmentId(data.id);
      // Resume: if a rep is in progress or pending, go straight in.
      setPhase(data.status === "COMPLETED" ? "rep" : "interstitial");
    },
  });

  if (!assessmentId) {
    return (
      <EntryCard
        starting={start.isPending}
        error={start.error?.message ?? null}
        onStart={() => start.mutate()}
      />
    );
  }

  return (
    <AssessmentFlow
      assessmentId={assessmentId}
      phase={phase}
      setPhase={setPhase}
    />
  );
}

function AssessmentFlow({
  assessmentId,
  phase,
  setPhase,
}: {
  assessmentId: string;
  phase: "entry" | "interstitial" | "rep";
  setPhase: (p: "entry" | "interstitial" | "rep") => void;
}) {
  const state = trpc.assessment.get.useQuery({ assessmentId });

  if (state.isLoading || !state.data) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-24 text-center text-ink-soft">
        Loading your assessment…
      </main>
    );
  }

  const { steps, currentStepIndex, status, total } = state.data;

  if (status === "COMPLETED") {
    return <PMProfileView assessmentId={assessmentId} />;
  }
  if (status === "EXPIRED") {
    return (
      <main className="mx-auto max-w-lg px-6 py-24 text-center rise-in">
        <h1 className="font-display text-3xl mb-4">This assessment expired.</h1>
        <p className="text-ink-soft mb-8">
          Assessments run for 7 days. Start a fresh one when you&apos;re ready.
        </p>
        <Link
          href="/assessment"
          className="rounded-xl bg-pine text-paper-raised font-semibold px-8 py-4"
        >
          Start over
        </Link>
      </main>
    );
  }

  const current = currentStepIndex >= 0 ? steps[currentStepIndex] : null;
  if (!current) {
    // All reps done but profile not yet built — grading is finishing.
    return (
      <main className="mx-auto max-w-lg px-6 py-24 text-center text-ink-soft rise-in">
        <p className="font-display text-2xl text-pine-deep mb-2">
          All three conversations done.
        </p>
        <p>Building your PM profile… this takes a few seconds.</p>
        <button
          onClick={() => state.refetch()}
          className="mt-6 text-sm font-semibold text-pine hover:underline"
        >
          Refresh
        </button>
      </main>
    );
  }

  if (phase === "interstitial") {
    return (
      <Interstitial
        stepNumber={currentStepIndex + 1}
        total={total}
        agentName={current.agentName}
        repTitle={current.title}
        isFirst={currentStepIndex === 0}
        onBegin={() => setPhase("rep")}
      />
    );
  }

  // Run the current rep. On completion, advance: refetch state, show interstitial.
  return (
    <RepExperienceLoader
      slug={current.slug}
      assessmentId={assessmentId}
      onRepComplete={async () => {
        await state.refetch();
        setPhase("interstitial");
      }}
    />
  );
}

/** Loads full rep info for a slug, then renders RepExperience in assessment mode. */
function RepExperienceLoader({
  slug,
  assessmentId,
  onRepComplete,
}: {
  slug: string;
  assessmentId: string;
  onRepComplete: () => void;
}) {
  const rep = trpc.rep.bySlug.useQuery({ slug });
  if (rep.isLoading || !rep.data) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-24 text-center text-ink-soft">
        Loading the next conversation…
      </main>
    );
  }
  const d = rep.data;
  const info: RepInfo = {
    id: d.id,
    slug: d.slug,
    title: d.title,
    scenarioSetup: d.scenarioSetup,
    userRole: d.userRole,
    objective: d.objective,
    turnBudget: d.turnBudget,
    criteria: d.rubric,
    agentName: d.agents[0]?.name ?? "Agent",
    agentRole: d.agents[0]?.role ?? "",
  };
  return (
    <RepExperience
      key={slug}
      rep={info}
      assessmentId={assessmentId}
      onRepComplete={onRepComplete}
    />
  );
}

function EntryCard({
  starting,
  error,
  onStart,
}: {
  starting: boolean;
  error: string | null;
  onStart: () => void;
}) {
  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-16 flex-1 rise-in">
      <Link
        href="/"
        className="text-sm font-semibold text-ink-soft hover:text-pine transition-colors"
      >
        ← Home
      </Link>
      <h1 className="font-display text-5xl leading-[1.08] mt-6 mb-5">
        Placement Assessment
      </h1>
      <p className="text-lg text-ink-soft leading-relaxed mb-8 max-w-md">
        Three conversations, about 25 minutes. Find out how you lead — your
        style, the people you read well, and what to practice next.
      </p>

      <div className="rounded-2xl border border-line bg-paper-raised p-7 mb-8">
        <p className="text-xs font-semibold tracking-[0.18em] uppercase text-ink-soft mb-4">
          How it works
        </p>
        <ul className="space-y-3 text-[15px]">
          <li className="flex gap-3">
            <span className="text-pine font-bold">1.</span>
            Three back-to-back conversations with different people — a stuck
            engineer, an overloaded senior dev, and a pushy stakeholder.
          </li>
          <li className="flex gap-3">
            <span className="text-pine font-bold">2.</span>
            No scores in between — revealing them mid-flow just makes everyone
            tense. You get the full read at the end.
          </li>
          <li className="flex gap-3">
            <span className="text-pine font-bold">3.</span>
            A PM profile: your style, which counterparts you handle well, your
            gaps, and your next two reps.
          </li>
        </ul>
      </div>

      <button
        onClick={onStart}
        disabled={starting}
        className="w-full rounded-xl bg-pine text-paper-raised font-semibold text-lg py-4 transition-all hover:bg-pine-deep disabled:opacity-60 shadow-[0_10px_25px_-10px_rgba(35,79,59,0.5)]"
      >
        {starting ? "Setting up…" : "Begin the assessment"}
      </button>
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      <p className="mt-4 text-center text-sm text-ink-soft">
        You can pause and come back — it stays open for 7 days.
      </p>
    </main>
  );
}

function Interstitial({
  stepNumber,
  total,
  agentName,
  repTitle,
  isFirst,
  onBegin,
}: {
  stepNumber: number;
  total: number;
  agentName: string;
  repTitle: string;
  isFirst: boolean;
  onBegin: () => void;
}) {
  return (
    <main className="mx-auto w-full max-w-lg px-6 py-24 flex-1 text-center rise-in">
      <div className="flex justify-center gap-2 mb-8">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={`h-2 w-8 rounded-full ${
              i < stepNumber - 1 ? "bg-pine" : i === stepNumber - 1 ? "bg-amber" : "bg-line"
            }`}
          />
        ))}
      </div>
      {!isFirst && (
        <p className="text-xs font-semibold tracking-[0.18em] uppercase text-ink-soft mb-3">
          Rep {stepNumber - 1} of {total} complete
        </p>
      )}
      <h1 className="font-display text-3xl mb-3">
        {isFirst ? "First up" : "Next up"}: {repTitle}
      </h1>
      <p className="text-ink-soft leading-relaxed mb-8">
        A conversation with <span className="font-medium text-ink">{agentName}</span>.
        {isFirst ? " Take a breath — there's no wrong first move." : " Take a breath."}
      </p>
      <button
        onClick={onBegin}
        className="rounded-xl bg-pine text-paper-raised font-semibold px-8 py-4 transition-colors hover:bg-pine-deep"
      >
        {isFirst ? "Start" : "Continue"} → {agentName} is ready
      </button>
      <p className="mt-6 text-xs text-ink-soft">
        {stepNumber} of {total}
      </p>
    </main>
  );
}
