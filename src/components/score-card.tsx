"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { MarkdownLite } from "./markdown-lite";
import type { RepInfo } from "./rep-experience";

/** The four bands, ordered. No numbers anywhere in this component (build plan §2.5). */
type Band = "Needs reps" | "Developing" | "Solid" | "Strong";

const BAND_STYLES: Record<Band, { dot: string; chip: string; label: string }> = {
  Strong: { dot: "bg-pine", chip: "bg-pine-tint text-pine-deep border-pine/30", label: "Strong" },
  Solid: { dot: "bg-pine/70", chip: "bg-pine-tint/70 text-pine-deep border-pine/25", label: "Solid" },
  Developing: { dot: "bg-amber", chip: "bg-amber-tint/70 text-amber border-amber/30", label: "Developing" },
  "Needs reps": { dot: "bg-amber/70", chip: "bg-amber-tint/50 text-amber border-amber/25", label: "Needs reps" },
};

const TRAJECTORY_COPY: Record<string, string> = {
  guarded_to_open: "opened up over the conversation",
  open_to_shutdown: "started open, then closed off",
  flat: "stayed guarded throughout",
  mixed: "a mixed picture",
};

function BandChip({ band }: { band: Band }) {
  const s = BAND_STYLES[band];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${s.chip}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export function ScoreCard({ rep, attemptId }: { rep: RepInfo; attemptId: string }) {
  const [copied, setCopied] = useState(false);
  const { data, isLoading, error } = trpc.attempt.get.useQuery({ attemptId });
  const logShare = trpc.attempt.logShare.useMutation();

  if (isLoading) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-24 text-center text-ink-soft">
        Loading your score card…
      </main>
    );
  }
  if (error || !data?.feedback) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-24 text-center text-red-700">
        Couldn&apos;t load feedback{error ? `: ${error.message}` : ""}.
      </main>
    );
  }

  const fb = data.feedback;
  const shareUrl = `/api/share/${attemptId}`;

  async function share() {
    logShare.mutate({ attemptId });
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
        {rep.title} — score card
      </p>

      {/* 1. Headline takeaway */}
      <div className="rounded-2xl border border-line bg-paper-raised p-8 mb-5">
        <p className="font-display text-2xl leading-snug mb-4">{fb.headline}</p>
        {/* 2. Style line */}
        <div className="flex items-start gap-3 text-sm text-ink-soft">
          <span className="mt-0.5 shrink-0 rounded-full bg-pine-tint px-2.5 py-0.5 text-xs font-semibold text-pine-deep">
            {fb.styleLabel}
          </span>
          <p className="leading-relaxed">{fb.styleLine}</p>
        </div>
      </div>

      {/* 3. How it landed on the counterpart — visually distinct, no fake feeling-quotes */}
      <div className="rounded-2xl border-2 border-pine/25 bg-pine-tint/40 p-7 mb-5">
        <p className="text-xs font-semibold tracking-[0.18em] uppercase text-pine-deep mb-2">
          How it landed on {fb.counterpartName}
        </p>
        <p className="font-display text-lg text-pine-deep mb-1">
          {fb.counterpartName} {TRAJECTORY_COPY[fb.trajectory.label] ?? fb.trajectory.label}.
        </p>
        <p className="text-sm text-pine-deep/80 mb-4">{fb.trajectory.exitStateNote}</p>

        {fb.trajectory.shutdownDetected && (
          <div className="mb-4 rounded-xl border border-amber/40 bg-amber-tint/60 px-4 py-2.5 text-sm text-amber">
            ⚠️ {fb.counterpartName} ended in surface compliance — cheerful agreement with
            no specifics. That reads as shutting down, not buy-in.
          </div>
        )}

        <div className="space-y-2.5">
          {fb.trajectory.evidence.map((e, i) => (
            <div key={i} className="rounded-xl bg-paper-raised/70 px-4 py-3">
              <p className="text-xs font-semibold text-pine-deep mb-1">
                {fb.counterpartName}, message {e.turn}
              </p>
              <p className="text-[15px] italic leading-relaxed text-ink mb-1.5">
                &ldquo;{e.quote}&rdquo;
              </p>
              <p className="text-sm text-ink-soft">{e.observation}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Per-criterion bands with cited moments + style-matched suggestions */}
      <div className="space-y-4 mb-5">
        {fb.criteria.map((c) => (
          <div key={c.criterion} className="rounded-2xl border border-line bg-paper-raised p-7">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 className="font-display text-xl">{c.criterion}</h3>
              <BandChip band={c.band} />
            </div>

            <div className="border-l-[3px] border-amber bg-amber-tint/60 rounded-r-xl px-4 py-3 mb-3">
              <p className="text-xs font-semibold text-amber mb-1">
                You said (message {c.citedTurn})
              </p>
              <p className="text-[15px] italic leading-relaxed">&ldquo;{c.quote}&rdquo;</p>
            </div>

            <p className="text-[15px] leading-relaxed mb-3">{c.why}</p>

            {c.confidenceFlag && (
              <p className="mb-3 rounded-xl bg-line/30 px-4 py-2.5 text-sm text-ink-soft">
                <span className="font-semibold">One caveat:</span> {c.confidenceFlag}
              </p>
            )}

            <div className="border-l-[3px] border-pine bg-pine-tint/70 rounded-r-xl px-4 py-3">
              <p className="text-xs font-semibold text-pine-deep mb-1">Next time, try</p>
              <p className="text-[15px] leading-relaxed text-pine-deep">
                &ldquo;{c.nextTimeTry}&rdquo;
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* 5. Focus for next rep */}
      <div className="rounded-2xl border border-line bg-paper-raised p-7 mb-5">
        <p className="text-xs font-semibold tracking-[0.18em] uppercase text-ink-soft mb-2">
          Focus for your next rep
        </p>
        <p className="font-display text-lg leading-snug">{fb.focusLine}</p>
      </div>

      {/* Gold exemplar replay — revealed only after completion */}
      {data.rep.goldExemplar && (
        <details className="rounded-2xl border border-line bg-paper-raised p-7 mb-8 group">
          <summary className="cursor-pointer font-display text-xl list-none flex items-center justify-between">
            How a strong PM would&apos;ve run this
            <span className="text-ink-soft text-sm group-open:rotate-90 transition-transform">
              →
            </span>
          </summary>
          <MarkdownLite text={data.rep.goldExemplar} className="mt-4 text-[15px] text-ink-soft" />
        </details>
      )}

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-3">
        <button
          onClick={share}
          className="flex-1 rounded-xl bg-pine text-paper-raised font-semibold py-4 transition-colors hover:bg-pine-deep"
        >
          {copied ? "Link copied! 📋" : "Share your bands"}
        </button>
        <a
          href={`/rep/${rep.slug}`}
          className="flex-1 rounded-xl border-2 border-pine text-pine-deep font-semibold py-4 text-center transition-colors hover:bg-pine-tint"
        >
          Run it again
        </a>
      </div>
      <p className="mt-4 text-center text-sm text-ink-soft">
        Same scenario, fresh {fb.counterpartName}. A different approach lands differently.
      </p>
    </main>
  );
}
