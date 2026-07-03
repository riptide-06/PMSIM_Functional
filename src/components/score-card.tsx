"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { MarkdownLite } from "./markdown-lite";
import type { RepInfo } from "./rep-experience";

function scoreColor(score: number) {
  if (score >= 85) return "bg-pine";
  if (score >= 60) return "bg-pine/70";
  if (score >= 40) return "bg-amber";
  return "bg-amber/70";
}

function scoreLabel(score: number) {
  if (score >= 85) return "Strong PM territory";
  if (score >= 60) return "Solid — clear places to sharpen";
  if (score >= 40) return "Getting there — the truth stayed buried";
  return "Rough rep — exactly why we practice";
}

export function ScoreCard({ rep, attemptId }: { rep: RepInfo; attemptId: string }) {
  const [copied, setCopied] = useState(false);
  const { data, isLoading, error } = trpc.attempt.get.useQuery({ attemptId });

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

  const { feedback } = data;
  const overall = data.overallScore ?? feedback.overallScore;
  const shareUrl = `/api/share/${attemptId}`;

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
        {rep.title} — score card
      </p>

      {/* Overall */}
      <div className="rounded-2xl border border-line bg-paper-raised p-8 mb-5 flex items-center gap-8">
        <div className="shrink-0">
          <p className="font-display text-7xl leading-none text-pine-deep">
            {Math.round(overall)}
          </p>
          <p className="text-xs font-semibold text-ink-soft mt-1 text-center">/ 100</p>
        </div>
        <div className="min-w-0">
          <p className="font-display text-2xl mb-1">{scoreLabel(overall)}</p>
          <p className="text-sm text-ink-soft leading-relaxed">{feedback.summary}</p>
        </div>
      </div>

      {/* Criterion bars */}
      <div className="rounded-2xl border border-line bg-paper-raised p-7 mb-5">
        <p className="text-xs font-semibold tracking-[0.18em] uppercase text-ink-soft mb-4">
          By criterion
        </p>
        <div className="space-y-4">
          {feedback.criteria.map((c) => (
            <div key={c.criterion}>
              <div className="flex justify-between text-sm mb-1.5">
                <span className="font-medium">{c.criterion}</span>
                <span className="font-semibold text-pine-deep">{c.score}</span>
              </div>
              <div className="h-2.5 rounded-full bg-line/60 overflow-hidden">
                <div
                  className={`bar-grow h-full rounded-full ${scoreColor(c.score)}`}
                  style={{ width: `${c.score}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Cited-moment feedback */}
      <div className="space-y-4 mb-5">
        {feedback.criteria.map((c) => (
          <div
            key={c.criterion}
            className="rounded-2xl border border-line bg-paper-raised p-7"
          >
            <div className="flex items-baseline justify-between gap-4 mb-4">
              <h3 className="font-display text-xl">{c.criterion}</h3>
              <span className="shrink-0 text-sm font-bold text-pine-deep">
                {c.score}/100
              </span>
            </div>

            <div className="border-l-[3px] border-amber bg-amber-tint/60 rounded-r-xl px-4 py-3 mb-3">
              <p className="text-xs font-semibold text-amber mb-1">
                You said (message {c.citedTurn})
              </p>
              <p className="text-[15px] italic leading-relaxed">
                &ldquo;{c.quote}&rdquo;
              </p>
            </div>

            <p className="text-[15px] leading-relaxed mb-3">{c.assessment}</p>

            <div className="border-l-[3px] border-pine bg-pine-tint/70 rounded-r-xl px-4 py-3">
              <p className="text-xs font-semibold text-pine-deep mb-1">
                A strong PM might have said
              </p>
              <p className="text-[15px] leading-relaxed text-pine-deep">
                &ldquo;{c.strongerMove}&rdquo;
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Gold exemplar replay */}
      {data.rep.goldExemplar && (
        <details className="rounded-2xl border border-line bg-paper-raised p-7 mb-8 group">
          <summary className="cursor-pointer font-display text-xl list-none flex items-center justify-between">
            How a strong PM would&apos;ve run this
            <span className="text-ink-soft text-sm group-open:rotate-90 transition-transform">
              →
            </span>
          </summary>
          <MarkdownLite
            text={data.rep.goldExemplar}
            className="mt-4 text-[15px] text-ink-soft"
          />
        </details>
      )}

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-3">
        <button
          onClick={share}
          className="flex-1 rounded-xl bg-pine text-paper-raised font-semibold py-4 transition-colors hover:bg-pine-deep"
        >
          {copied ? "Link copied! 📋" : "Share score"}
        </button>
        {/* Full reload so the rep experience remounts with a fresh attempt */}
        <a
          href={`/rep/${rep.slug}`}
          className="flex-1 rounded-xl border-2 border-pine text-pine-deep font-semibold py-4 text-center transition-colors hover:bg-pine-tint"
        >
          Run it again
        </a>
      </div>
      <p className="mt-4 text-center text-sm text-ink-soft">
        Same scenario, fresh Amanda. See if you can beat {Math.round(overall)}.
      </p>
    </main>
  );
}
