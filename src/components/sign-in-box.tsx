"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc";

export function SignInBox() {
  const [email, setEmail] = useState("");
  const request = trpc.auth.requestMagicLink.useMutation();

  return (
    <div className="rounded-2xl border border-line bg-paper-raised p-7">
      <h2 className="font-display text-xl mb-1">Save your history</h2>
      <p className="text-sm text-ink-soft mb-4">
        Enter your email and we&apos;ll send a sign-in link. Your reps so far
        come with you.
      </p>

      {request.data?.sent ? (
        <div className="text-sm">
          <p className="font-medium text-pine-deep mb-2">
            Check your email for the sign-in link.
          </p>
          {request.data.devLink && (
            <p className="text-ink-soft break-all">
              Dev mode — no email is actually sent.{" "}
              <a href={request.data.devLink} className="text-pine underline">
                Click here to sign in
              </a>
              .
            </p>
          )}
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (email.trim()) request.mutate({ email: email.trim() });
          }}
          className="flex gap-3"
        >
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@school.edu"
            className="flex-1 rounded-xl border border-line bg-paper px-4 py-3 placeholder:text-ink-soft/60 focus:outline-none focus:border-pine focus:ring-2 focus:ring-pine/20"
          />
          <button
            type="submit"
            disabled={request.isPending}
            className="rounded-xl bg-pine text-paper-raised font-semibold px-6 py-3 hover:bg-pine-deep transition-colors disabled:opacity-60"
          >
            {request.isPending ? "Sending…" : "Send link"}
          </button>
        </form>
      )}
      {request.error && (
        <p className="mt-2 text-sm text-red-700">{request.error.message}</p>
      )}
    </div>
  );
}
