"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc";

/** Join a cohort by code + set a display name (build plan §5). */
export function CohortJoin({
  initialCohortName,
  initialCohortCode,
}: {
  initialCohortName?: string | null;
  initialCohortCode?: string | null;
}) {
  const [code, setCode] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [joined, setJoined] = useState<{ name: string; code: string } | null>(
    initialCohortName && initialCohortCode
      ? { name: initialCohortName, code: initialCohortCode }
      : null,
  );

  const setCohort = trpc.user.setCohort.useMutation({
    onSuccess: (data) => setJoined(data),
  });

  if (joined) {
    return (
      <div className="rounded-2xl border border-line bg-paper-raised p-6">
        <p className="text-xs font-semibold tracking-[0.18em] uppercase text-ink-soft mb-2">
          Your cohort
        </p>
        <div className="flex items-center justify-between gap-4">
          <p className="font-display text-xl">{joined.name}</p>
          <a
            href={`/cohort/${joined.code}`}
            className="text-sm font-semibold text-pine hover:underline"
          >
            View cohort →
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-line bg-paper-raised p-6">
      <p className="text-xs font-semibold tracking-[0.18em] uppercase text-ink-soft mb-1">
        Join a cohort
      </p>
      <p className="text-sm text-ink-soft mb-4">
        Practicing with a group? Enter your cohort code to show up on the roster.
      </p>
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="Your name (e.g. Tarun N.)"
          maxLength={80}
          className="flex-1 rounded-xl border border-line bg-paper px-4 py-2.5 text-sm focus:outline-none focus:border-pine"
        />
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Cohort code"
          maxLength={64}
          className="sm:w-40 rounded-xl border border-line bg-paper px-4 py-2.5 text-sm focus:outline-none focus:border-pine"
        />
        <button
          onClick={() => setCohort.mutate({ code, displayName })}
          disabled={setCohort.isPending || !code.trim() || !displayName.trim()}
          className="rounded-xl bg-pine text-paper-raised font-semibold px-5 py-2.5 text-sm transition-colors hover:bg-pine-deep disabled:opacity-50"
        >
          {setCohort.isPending ? "Joining…" : "Join"}
        </button>
      </div>
      {setCohort.error && (
        <p className="mt-2 text-sm text-red-700">{setCohort.error.message}</p>
      )}
    </div>
  );
}
