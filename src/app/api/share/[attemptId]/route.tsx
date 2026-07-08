import { ImageResponse } from "next/og";
import { prisma } from "@/server/db";
import type { ScoreCard } from "@/server/grader";

export const dynamic = "force-dynamic";

const PAPER = "#f6f3ec";
const RAISED = "#fffdf8";
const INK = "#22312c";
const INK_SOFT = "#5b6b64";
const PINE = "#2f6b4f";
const PINE_DEEP = "#234f3b";
const PINE_TINT = "#e4efe7";
const AMBER = "#b9762a";
const AMBER_TINT = "#f3e6d3";
const LINE = "#ddd6c8";

type Band = "Needs reps" | "Developing" | "Solid" | "Strong";

// Shareable card shows headline + bands only — zero numbers (build plan §2.5).
const BAND_COLORS: Record<Band, { fg: string; bg: string }> = {
  Strong: { fg: PINE_DEEP, bg: PINE_TINT },
  Solid: { fg: PINE, bg: PINE_TINT },
  Developing: { fg: AMBER, bg: AMBER_TINT },
  "Needs reps": { fg: AMBER, bg: AMBER_TINT },
};

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ attemptId: string }> },
) {
  const { attemptId } = await params;
  const attempt = await prisma.repAttempt.findUnique({
    where: { id: attemptId },
    include: { rep: { select: { title: true } } },
  });
  if (!attempt || attempt.status !== "COMPLETED" || !attempt.feedback) {
    return new Response("Not found", { status: 404 });
  }

  const fb = attempt.feedback as unknown as ScoreCard;

  // Keep the card headline short so it fits the fixed headline region (satori
  // mis-measures a tall wrapping text node, so the region has an explicit
  // height below and the text must not exceed ~2 lines). Prefer first sentence.
  const firstSentence = fb.headline.split(/(?<=[.!?])\s+/)[0] ?? fb.headline;
  const headline =
    firstSentence.length > 90
      ? firstSentence.slice(0, 87).trimEnd() + "…"
      : firstSentence;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: PAPER,
          padding: 56,
          fontFamily: "Georgia, serif",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 28,
          }}
        >
          <div style={{ fontSize: 26, letterSpacing: 6, color: PINE, fontWeight: 700 }}>
            SCRUMLABS
          </div>
          <div style={{ fontSize: 24, color: INK_SOFT }}>{attempt.rep.title}</div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            backgroundColor: RAISED,
            borderRadius: 28,
            border: `2px solid ${LINE}`,
            padding: 48,
            justifyContent: "space-between",
          }}
        >
          {/* Headline takeaway — explicit height reserves space (satori mis-measures
              a tall wrapping text node, so a marginBottom alone lets bands overlap). */}
          <div
            style={{
              display: "flex",
              height: 150,
              alignItems: "flex-start",
              fontSize: 38,
              color: INK,
              fontWeight: 700,
              lineHeight: 1.25,
              marginBottom: 24,
            }}
          >
            {headline}
          </div>

          {/* Bands only — no numbers */}
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {fb.criteria.slice(0, 4).map((c) => {
              const color = BAND_COLORS[c.band];
              return (
                <div
                  key={c.criterion}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontSize: 26,
                    color: INK,
                  }}
                >
                  <span>{c.criterion}</span>
                  <span
                    style={{
                      display: "flex",
                      backgroundColor: color.bg,
                      color: color.fg,
                      fontWeight: 700,
                      fontSize: 22,
                      padding: "6px 18px",
                      borderRadius: 999,
                    }}
                  >
                    {c.band}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            marginTop: 28,
            fontSize: 24,
            color: INK_SOFT,
          }}
        >
          Practice the rep. Find out how you lead.
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
