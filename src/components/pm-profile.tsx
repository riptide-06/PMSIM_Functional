"use client";

import { useState } from "react";
import Link from "next/link";
import { trpc } from "@/lib/trpc";

/** Mirrors PMProfile from src/server/profile.ts (stored as JSON). */
type Band = "Needs reps" | "Developing" | "Solid" | "Strong";
interface PMProfile {
  styleFingerprint: {
    warmth: string;
    structure: string;
    label: string;
    perRep: {
      repSlug: string;
      repTitle: string;
      label: string;
      register: string;
      evidence: { turn: number; quote: string }[];
    }[];
  };
  competencyMatrix: { family: string; band: Band; sampleCount: number }[];
  counterpartRead: {
    strengths: { counterpartType: string; agentName: string; band: Band; note: string }[];
    gaps: { counterpartType: string; agentName: string; band: Band; note: string }[];
    signatureInsight: string;
  };
  focusPlan: { repSlug: string; repTitle: string; why: string }[];
}

const FAMILY_LABEL: Record<string, string> = {
  discovery: "Discovery & probing",
  listening: "Reading the room",
  action: "Driving to action",
  prioritization: "Prioritization",
  pressure_comm: "Communicating under pressure",
};

const BAND_STYLE: Record<Band, { dot: string; chip: string }> = {
  Strong: { dot: "bg-pine", chip: "bg-pine-tint text-pine-deep border-pine/30" },
  Solid: { dot: "bg-pine/70", chip: "bg-pine-tint/70 text-pine-deep border-pine/25" },
  Developing: { dot: "bg-amber", chip: "bg-amber-tint/70 text-amber border-amber/30" },
  "Needs reps": { dot: "bg-amber/70", chip: "bg-amber-tint/50 text-amber border-amber/25" },
};

function BandChip({ band }: { band: Band }) {
  const s = BAND_STYLE[band];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${s.chip}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {band}
    </span>
  );
}

export function PMProfileView({ assessmentId }: { assessmentId: string }) {
  const [copied, setCopied] = useState(false);
  const { data, isLoading } = trpc.assessment.get.useQuery({ assessmentId });

  if (isLoading) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-24 text-center text-ink-soft">
        Loading your profile…
      </main>
    );
  }
  const profile = data?.profile as PMProfile | null | undefined;
  if (!profile) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-24 text-center text-ink-soft">
        Your profile isn&apos;t ready yet — grading may still be finishing.
      </main>
    );
  }

  const shareUrl = `/api/profile-share/${assessmentId}`;
  async function share() {
    const absolute = new URL(shareUrl, window.location.origin).toString();
    try {
      await navigator.clipboard.writeText(absolute);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.open(absolute, "_blank");
    }
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-14 flex-1 rise-in">
      <p className="text-xs font-semibold tracking-[0.18em] uppercase text-ink-soft mb-2">
        Your PM Profile
      </p>

      {/* Style fingerprint */}
      <div className="rounded-2xl border border-line bg-paper-raised p-8 mb-5">
        <p className="font-display text-3xl leading-tight mb-3">
          You lead like a {profile.styleFingerprint.label}.
        </p>
        <div className="flex flex-wrap gap-2 mb-4">
          <span className="rounded-full bg-pine-tint px-3 py-1 text-xs font-semibold text-pine-deep">
            {profile.styleFingerprint.warmth}
          </span>
          <span className="rounded-full bg-pine-tint px-3 py-1 text-xs font-semibold text-pine-deep">
            {profile.styleFingerprint.structure}
          </span>
        </div>
        <div className="space-y-2">
          {profile.styleFingerprint.perRep.map((r) => (
            <p key={r.repSlug} className="text-sm text-ink-soft">
              <span className="font-medium text-ink">{r.repTitle}:</span> ran it as{" "}
              {r.label} ({r.register}).
            </p>
          ))}
        </div>
      </div>

      {/* Counterpart read — the signature insight */}
      <div className="rounded-2xl border-2 border-pine/25 bg-pine-tint/40 p-7 mb-5">
        <p className="text-xs font-semibold tracking-[0.18em] uppercase text-pine-deep mb-3">
          Who you read well
        </p>
        <p className="font-display text-lg text-pine-deep leading-snug mb-5">
          {profile.counterpartRead.signatureInsight}
        </p>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <p className="text-xs font-semibold text-pine-deep mb-2">Strengths</p>
            <div className="space-y-2">
              {profile.counterpartRead.strengths.map((s) => (
                <div key={s.counterpartType} className="rounded-xl bg-paper-raised/70 px-4 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm text-ink">{s.note}</span>
                    <BandChip band={s.band} />
                  </div>
                </div>
              ))}
              {profile.counterpartRead.strengths.length === 0 && (
                <p className="text-sm text-ink-soft">Run more reps to surface these.</p>
              )}
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-amber mb-2">Gaps</p>
            <div className="space-y-2">
              {profile.counterpartRead.gaps.map((g) => (
                <div key={g.counterpartType} className="rounded-xl bg-paper-raised/70 px-4 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm text-ink">{g.note}</span>
                    <BandChip band={g.band} />
                  </div>
                </div>
              ))}
              {profile.counterpartRead.gaps.length === 0 && (
                <p className="text-sm text-ink-soft">No clear gaps yet — nice.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Competency matrix by family */}
      <div className="rounded-2xl border border-line bg-paper-raised p-7 mb-5">
        <p className="text-xs font-semibold tracking-[0.18em] uppercase text-ink-soft mb-4">
          Competencies
        </p>
        <div className="space-y-3">
          {profile.competencyMatrix.map((c) => (
            <div key={c.family} className="flex items-center justify-between gap-4">
              <span className="text-[15px] font-medium">
                {FAMILY_LABEL[c.family] ?? c.family}
              </span>
              <BandChip band={c.band} />
            </div>
          ))}
        </div>
      </div>

      {/* Focus plan */}
      <div className="rounded-2xl border border-line bg-paper-raised p-7 mb-5">
        <p className="text-xs font-semibold tracking-[0.18em] uppercase text-ink-soft mb-4">
          Your next two reps
        </p>
        <div className="space-y-3">
          {profile.focusPlan.map((f) => (
            <Link
              key={f.repSlug}
              href={`/rep/${f.repSlug}`}
              className="group block rounded-xl border border-line bg-paper px-5 py-4 transition-colors hover:border-pine"
            >
              <p className="font-display text-lg group-hover:text-pine-deep transition-colors">
                {f.repTitle}
              </p>
              <p className="text-sm text-ink-soft mt-1">{f.why}</p>
            </Link>
          ))}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <button
          onClick={share}
          className="flex-1 rounded-xl bg-pine text-paper-raised font-semibold py-4 transition-colors hover:bg-pine-deep"
        >
          {copied ? "Link copied! 📋" : "Share your profile"}
        </button>
        <Link
          href="/"
          className="flex-1 rounded-xl border-2 border-pine text-pine-deep font-semibold py-4 text-center transition-colors hover:bg-pine-tint"
        >
          Practice a rep
        </Link>
      </div>
    </main>
  );
}
