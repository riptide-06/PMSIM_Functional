import { prisma } from "./db";

/**
 * Product telemetry (build plan §4.3). Fire-and-forget event logging — a
 * telemetry write must never break or slow a user action, so failures are
 * swallowed and the write is not awaited by callers on the hot path.
 */
export type TelemetryName =
  | "rep_started"
  | "rep_completed"
  | "score_shared"
  | "assessment_started"
  | "assessment_completed"
  | "outcome_reported";

export function logEvent(
  name: TelemetryName,
  userId: string | null,
  props: Record<string, unknown> = {},
): void {
  // Intentionally not awaited by callers; catch so a logging failure is inert.
  void prisma.telemetryEvent
    .create({
      data: {
        name,
        userId: userId ?? undefined,
        props: JSON.parse(JSON.stringify(props)),
      },
    })
    .catch((err) => {
      console.error(`[telemetry] failed to log ${name}:`, err);
    });
}
