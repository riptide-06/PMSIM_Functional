import { ImageResponse } from "next/og";
import { prisma } from "@/server/db";
import type { ScoredGrade } from "@/server/grader";

export const dynamic = "force-dynamic";

const PAPER = "#f6f3ec";
const RAISED = "#fffdf8";
const INK = "#22312c";
const INK_SOFT = "#5b6b64";
const PINE = "#2f6b4f";
const PINE_DEEP = "#234f3b";
const AMBER = "#b9762a";
const LINE = "#ddd6c8";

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

  const feedback = attempt.feedback as unknown as ScoredGrade;
  const overall = Math.round(attempt.overallScore ?? feedback.overallScore);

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
            marginBottom: 36,
          }}
        >
          <div
            style={{
              fontSize: 26,
              letterSpacing: 6,
              color: PINE,
              fontWeight: 700,
            }}
          >
            SCRUMLABS
          </div>
          <div style={{ fontSize: 24, color: INK_SOFT }}>PM interview rep</div>
        </div>

        <div
          style={{
            display: "flex",
            flex: 1,
            backgroundColor: RAISED,
            borderRadius: 28,
            border: `2px solid ${LINE}`,
            padding: 48,
            gap: 56,
            alignItems: "center",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                fontSize: 168,
                lineHeight: 1,
                color: PINE_DEEP,
                fontWeight: 700,
              }}
            >
              {/* Satori requires text children to be strings, not numbers */}
              {String(overall)}
            </div>
            <div style={{ fontSize: 28, color: INK_SOFT }}>/ 100</div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              gap: 22,
            }}
          >
            <div
              style={{
                fontSize: 44,
                color: INK,
                fontWeight: 700,
                marginBottom: 8,
              }}
            >
              {attempt.rep.title}
            </div>
            {feedback.criteria.slice(0, 4).map((c) => (
              <div
                key={c.criterion}
                style={{ display: "flex", flexDirection: "column", gap: 6 }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: 24,
                    color: INK,
                  }}
                >
                  <span>{c.criterion}</span>
                  <span style={{ color: PINE_DEEP, fontWeight: 700 }}>{c.score}</span>
                </div>
                <div
                  style={{
                    display: "flex",
                    height: 14,
                    backgroundColor: LINE,
                    borderRadius: 7,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      width: `${Math.max(2, Math.min(100, c.score))}%`,
                      backgroundColor: c.score >= 60 ? PINE : AMBER,
                      borderRadius: 7,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            marginTop: 32,
            fontSize: 24,
            color: INK_SOFT,
          }}
        >
          Think you can beat it? Run the rep.
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
