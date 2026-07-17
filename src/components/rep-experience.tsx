"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { MarkdownLite } from "./markdown-lite";
import { ScoreCard } from "./score-card";

export interface RepInfo {
  id: string;
  slug: string;
  title: string;
  scenarioSetup: string;
  userRole: string;
  objective: string;
  turnBudget: number;
  criteria: string[];
  agentName: string;
  agentRole: string;
}

interface TranscriptEntry {
  role: "user" | "agent";
  name: string;
  content: string;
  turn: number;
}

interface AttemptState {
  id: string;
  status: string;
  transcript: TranscriptEntry[];
  userTurns: number;
}

export function RepExperience({
  rep,
  assessmentId,
  onRepComplete,
}: {
  rep: RepInfo;
  /** When set, this rep runs as part of a placement assessment. */
  assessmentId?: string;
  /** In assessment mode, called when the rep completes — instead of showing
   *  the score card (grades are withheld until the assessment is done). */
  onRepComplete?: () => void;
}) {
  const [attempt, setAttempt] = useState<AttemptState | null>(null);
  const [grading, setGrading] = useState(false);
  const inAssessment = Boolean(assessmentId);
  const completed = attempt?.status === "COMPLETED";

  const start = trpc.attempt.start.useMutation({
    onSuccess: (data) => setAttempt(data as AttemptState),
  });

  // In assessment mode, signal completion to the orchestrator once (it owns the
  // interstitial + advance); the score card is withheld until the end.
  const notified = useRef(false);
  useEffect(() => {
    if (inAssessment && completed && !notified.current) {
      notified.current = true;
      onRepComplete?.();
    }
  }, [inAssessment, completed, onRepComplete]);

  if (!attempt) {
    return (
      <IntroScreen
        rep={rep}
        starting={start.isPending}
        error={start.error?.message ?? null}
        inAssessment={inAssessment}
        onStart={() => start.mutate({ repId: rep.id, assessmentId })}
      />
    );
  }

  if (completed) {
    if (inAssessment) {
      // Brief holding screen; the orchestrator takes over on the next tick.
      return (
        <main className="mx-auto w-full max-w-lg px-6 py-24 flex-1 text-center text-ink-soft">
          Conversation complete — moving on…
        </main>
      );
    }
    return <ScoreCard rep={rep} attemptId={attempt.id} />;
  }

  return (
    <Runner
      rep={rep}
      attempt={attempt}
      grading={grading}
      setGrading={setGrading}
      onUpdate={setAttempt}
    />
  );
}

/* ------------------------------- Intro ---------------------------------- */

function IntroScreen({
  rep,
  starting,
  error,
  inAssessment,
  onStart,
}: {
  rep: RepInfo;
  starting: boolean;
  error: string | null;
  inAssessment?: boolean;
  onStart: () => void;
}) {
  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-14 flex-1 rise-in">
      {!inAssessment && (
        <Link
          href="/"
          className="text-sm font-semibold text-ink-soft hover:text-pine transition-colors"
        >
          ← All reps
        </Link>
      )}

      <h1 className="font-display text-4xl mt-6 mb-8">{rep.title}</h1>

      <div className="rounded-2xl border border-line bg-paper-raised p-7 mb-5">
        <p className="text-xs font-semibold tracking-[0.18em] uppercase text-ink-soft mb-3">
          The situation
        </p>
        <MarkdownLite text={rep.scenarioSetup} className="text-[15px] text-ink" />
      </div>

      <div className="rounded-2xl bg-pine-tint border border-pine/25 p-7 mb-5">
        <p className="text-xs font-semibold tracking-[0.18em] uppercase text-pine-deep mb-2">
          Your objective
        </p>
        <p className="font-display text-xl text-pine-deep leading-snug">
          {rep.objective}
        </p>
        <p className="mt-4 text-sm text-pine-deep/80">
          You have <strong>{rep.turnBudget} messages</strong>. The objective stays
          pinned at the top the whole time — you can&apos;t lose track.
        </p>
      </div>

      <div className="rounded-2xl border border-line bg-paper-raised p-7 mb-8">
        <p className="text-xs font-semibold tracking-[0.18em] uppercase text-ink-soft mb-3">
          You&apos;ll be graded on
        </p>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {rep.criteria.map((c) => (
            <li key={c} className="flex items-center gap-2 text-sm text-ink">
              <span className="h-1.5 w-1.5 rounded-full bg-pine shrink-0" />
              {c}
            </li>
          ))}
        </ul>
      </div>

      <button
        onClick={onStart}
        disabled={starting}
        className="w-full rounded-xl bg-pine text-paper-raised font-semibold text-lg py-4 transition-all hover:bg-pine-deep disabled:opacity-60 shadow-[0_10px_25px_-10px_rgba(35,79,59,0.5)]"
      >
        {starting ? "Setting up…" : `Start — ${rep.agentName} is on the call`}
      </button>
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      <p className="mt-4 text-center text-sm text-ink-soft">
        Take a breath. There&apos;s no wrong first message — this is practice.
      </p>
    </main>
  );
}

/* ------------------------------- Runner ---------------------------------- */

function Runner({
  rep,
  attempt,
  grading,
  setGrading,
  onUpdate,
}: {
  rep: RepInfo;
  attempt: AttemptState;
  grading: boolean;
  setGrading: (v: boolean) => void;
  onUpdate: (a: AttemptState) => void;
}) {
  const [draft, setDraft] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const turnsUsed = attempt.userTurns;
  const turnsRemaining = rep.turnBudget - turnsUsed;
  const currentTurn = Math.min(turnsUsed + 1, rep.turnBudget);

  const sendTurn = trpc.attempt.sendTurn.useMutation({
    onSuccess: (data) => {
      onUpdate(data as AttemptState);
      setGrading(false);
    },
    onError: () => setGrading(false),
  });
  const finish = trpc.attempt.finish.useMutation({
    onSuccess: (data) => {
      onUpdate(data as AttemptState);
      setGrading(false);
    },
    onError: () => setGrading(false),
  });

  const busy = sendTurn.isPending || finish.isPending;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [attempt.transcript.length, busy]);

  // The textarea is disabled while the agent replies; put the cursor back
  // when it re-enables so the user can just keep typing.
  useEffect(() => {
    if (!busy && turnsRemaining > 0) inputRef.current?.focus();
  }, [busy, turnsRemaining]);

  function send() {
    const message = draft.trim();
    if (!message || busy || turnsRemaining <= 0) return;
    if (turnsRemaining === 1) setGrading(true); // final turn → grading follows
    sendTurn.mutate({ attemptId: attempt.id, message });
    setDraft("");
  }

  return (
    <div className="flex flex-col flex-1 min-h-0 h-dvh">
      {/* ------ The rails: where am I, what's my objective, turns left ------ */}
      <header className="sticky top-0 z-10 border-b border-line bg-paper-raised/95 backdrop-blur px-6 py-4">
        <div className="mx-auto max-w-2xl">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-[0.18em] uppercase text-ink-soft">
                {rep.title}
              </p>
              <p className="font-display text-lg text-pine-deep leading-snug truncate">
                {rep.objective}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-xs font-semibold text-ink-soft mb-1.5">
                Message {currentTurn} of {rep.turnBudget}
              </p>
              <div className="flex gap-1.5 justify-end">
                {Array.from({ length: rep.turnBudget }, (_, i) => (
                  <span
                    key={i}
                    className={`h-2 w-2 rounded-full transition-colors ${
                      i < turnsUsed ? "bg-pine" : "bg-line"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ------------------------- Transcript ------------------------- */}
      <div className="flex-1 overflow-y-auto px-6 py-8">
        <div className="mx-auto max-w-2xl space-y-6">
          {attempt.transcript.length === 0 && (
            <div className="rounded-2xl border border-dashed border-line bg-paper-raised/60 p-6 text-center rise-in">
              <p className="text-ink font-medium mb-1">
                The team dropped off the call. It&apos;s just you and{" "}
                {rep.agentName} now.
              </p>
              <p className="text-sm text-ink-soft">
                Say something to open the conversation — a good first move is a
                calm, open question.
              </p>
            </div>
          )}

          {attempt.transcript.map((entry, i) =>
            entry.role === "user" ? (
              <div key={i} className="flex justify-end rise-in">
                <div className="max-w-[85%]">
                  <p className="text-xs font-semibold text-ink-soft text-right mb-1">
                    You
                  </p>
                  <div className="rounded-2xl rounded-tr-sm bg-pine text-paper-raised px-5 py-3.5 leading-relaxed whitespace-pre-wrap">
                    {entry.content}
                  </div>
                </div>
              </div>
            ) : (
              <div key={i} className="flex justify-start rise-in">
                <div className="max-w-[85%]">
                  <p className="text-xs font-semibold text-ink-soft mb-1">
                    {entry.name}
                  </p>
                  <div className="rounded-2xl rounded-tl-sm border border-line bg-paper-raised px-5 py-3.5 leading-relaxed whitespace-pre-wrap">
                    {entry.content}
                  </div>
                </div>
              </div>
            ),
          )}

          {busy && !grading && (
            <div className="flex justify-start rise-in">
              <div className="rounded-2xl rounded-tl-sm border border-line bg-paper-raised px-5 py-4 flex gap-1.5">
                <span className="typing-dot h-2 w-2 rounded-full bg-ink-soft" />
                <span className="typing-dot h-2 w-2 rounded-full bg-ink-soft" />
                <span className="typing-dot h-2 w-2 rounded-full bg-ink-soft" />
              </div>
            </div>
          )}

          {grading && (
            <div className="rounded-2xl bg-pine-tint border border-pine/25 p-6 text-center rise-in">
              <p className="font-display text-lg text-pine-deep mb-1">
                Rep complete — your coach is reviewing the transcript…
              </p>
              <p className="text-sm text-pine-deep/80">
                Scoring each criterion against your actual words. ~30 seconds.
              </p>
            </div>
          )}

          {(sendTurn.error || finish.error) && !busy && (
            <p className="text-center text-sm text-red-700">
              {sendTurn.error?.message ?? finish.error?.message} — try again.
            </p>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* --------------------------- Input --------------------------- */}
      <footer className="border-t border-line bg-paper-raised px-6 py-4">
        <div className="mx-auto max-w-2xl">
          {turnsRemaining === 1 && !busy && (
            <p className="mb-2 text-sm font-medium text-amber">
              Last message — try to land a concrete next step.
            </p>
          )}
          <div className="flex items-end gap-3">
            <textarea
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              rows={2}
              maxLength={2000}
              placeholder={`Message ${rep.agentName}…`}
              disabled={busy || turnsRemaining <= 0}
              className="flex-1 resize-none rounded-xl border border-line bg-paper px-4 py-3 leading-relaxed placeholder:text-ink-soft/60 focus:outline-none focus:border-pine focus:ring-2 focus:ring-pine/20 disabled:opacity-60"
            />
            <button
              onClick={send}
              disabled={busy || !draft.trim() || turnsRemaining <= 0}
              className="rounded-xl bg-pine text-paper-raised font-semibold px-6 py-3 transition-colors hover:bg-pine-deep disabled:opacity-50"
            >
              Send
            </button>
          </div>
          {turnsUsed >= 1 && turnsRemaining > 1 && (
            <button
              onClick={() => {
                setGrading(true);
                finish.mutate({ attemptId: attempt.id });
              }}
              disabled={busy}
              className="mt-2 text-xs font-medium text-ink-soft hover:text-pine transition-colors disabled:opacity-50"
            >
              Done early? End the rep &amp; get your feedback →
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
