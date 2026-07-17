import { ImageResponse } from "next/og";
import { prisma } from "@/server/db";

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

const BAND_COLORS: Record<Band, { fg: string; bg: string }> = {
  Strong: { fg: PINE_DEEP, bg: PINE_TINT },
  Solid: { fg: PINE, bg: PINE_TINT },
  Developing: { fg: AMBER, bg: AMBER_TINT },
  "Needs reps": { fg: AMBER, bg: AMBER_TINT },
};

const FAMILY_LABEL: Record<string, string> = {
  discovery: "Discovery & probing",
  listening: "Reading the room",
  action: "Driving to action",
  prioritization: "Prioritization",
  pressure_comm: "Communicating under pressure",
};

interface ProfileShape {
  styleFingerprint: { label: string };
  competencyMatrix: { family: string; band: Band }[];
}

// Shareable PM profile card — style label + competency bands, zero numbers.
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ assessmentId: string }> },
) {
  const { assessmentId } = await params;
  const assessment = await prisma.assessment.findUnique({
    where: { id: assessmentId },
    select: { status: true, profile: true },
  });
  if (!assessment || assessment.status !== "COMPLETED" || !assessment.profile) {
    return new Response("Not found", { status: 404 });
  }
  const profile = assessment.profile as unknown as ProfileShape;
  const label = profile.styleFingerprint?.label ?? "PM";
  const rows = (profile.competencyMatrix ?? []).slice(0, 5);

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
          <div style={{ fontSize: 24, color: INK_SOFT }}>PM Profile</div>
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
          <div style={{ display: "flex", flexDirection: "column", height: 120, marginBottom: 20 }}>
            <div style={{ display: "flex", fontSize: 30, color: INK_SOFT }}>You lead like a</div>
            <div style={{ display: "flex", fontSize: 46, color: INK, fontWeight: 700, lineHeight: 1.15 }}>
              {label}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {rows.map((c) => {
              const color = BAND_COLORS[c.band] ?? BAND_COLORS.Developing;
              return (
                <div
                  key={c.family}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontSize: 24,
                    color: INK,
                  }}
                >
                  <span>{FAMILY_LABEL[c.family] ?? c.family}</span>
                  <span
                    style={{
                      display: "flex",
                      backgroundColor: color.bg,
                      color: color.fg,
                      fontWeight: 700,
                      fontSize: 20,
                      padding: "5px 16px",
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
          Take the assessment. Find out how you lead.
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
