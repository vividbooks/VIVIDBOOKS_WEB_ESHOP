export function rotatedWonPosition(position: number, count: number, hour: number): number {
  if (!Number.isInteger(position) || !Number.isInteger(count) || count <= 0 || position < 0 || position >= count) {
    throw new Error('Invalid cohort position');
  }
  return (position + (hour % count) * 30) % count;
}

export type WonCandidate = { id: string; pipedrive_deal_id: string };

/** Only an explicit won status from the current Pipedrive deal can authorize replay.
 * A transient API failure is NOT an open/lost deal; retry on the next scheduled scan. */
export async function reconcileWonCandidates(
  candidates: WonCandidate[],
  getStatus: (dealId: string) => Promise<string>,
  replay: (dealId: string) => Promise<void>,
): Promise<{ checked: number; replayed: number; failed: number }> {
  const summary = { checked: 0, replayed: 0, failed: 0 };
  for (const candidate of candidates) {
    summary.checked++;
    try {
      if ((await getStatus(candidate.pipedrive_deal_id)).toLowerCase() !== 'won') continue;
      await replay(candidate.pipedrive_deal_id);
      summary.replayed++;
    } catch (error) {
      summary.failed++;
      console.error('[pipedrive-won-reconcile] retry next scan', {
        orderId: candidate.id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return summary;
}

/** No historical replay by default: a deployment must explicitly opt in with a UTC cutoff.
 * This ensures an old unexported order (including one awaiting manual duplicate review)
 * cannot unexpectedly reach the warehouse just because the safety net was deployed. */
export function reconciliationCutoff(value: string | undefined): string | null {
  const raw = (value || '').trim();
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(raw)) return null;
  const millis = Date.parse(raw);
  return Number.isFinite(millis) && new Date(millis).toISOString().replace('.000Z', 'Z') === raw
    ? new Date(millis).toISOString()
    : null;
}
