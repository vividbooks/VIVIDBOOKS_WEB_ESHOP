import { reconcileWonCandidates, reconciliationCutoff, rotatedWonPosition } from './pipedrive-won-reconcile.ts';

function assertEqual(actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

Deno.test('no historical replay without an explicit valid UTC cutoff', () => {
  assertEqual(reconciliationCutoff(undefined), null);
  assertEqual(reconciliationCutoff('2026-11-31T00:00:00Z'), null);
  assertEqual(reconciliationCutoff('2026-12-01T00:00:00+01:00'), null);
  assertEqual(reconciliationCutoff('2026-12-01T00:00:00Z'), '2026-12-01T00:00:00.000Z');
});

Deno.test('more than 30 open deals cannot starve a won candidate in the next cohort page', () => {
  const count = 61;
  const firstHour = Math.floor(Date.now() / 3600000);
  const visited = new Set<number>();
  for (let hour = firstHour; hour < firstHour + count; hour++) {
    const page = Array.from({ length: count }, (_, pos) => ({
      pos, rank: rotatedWonPosition(pos, count, hour),
    })).sort((a, b) => a.rank - b.rank).slice(0, 30);
    for (const row of page) visited.add(row.pos);
    if (visited.size === count) break;
  }
  assertEqual(visited.size, count);
});

Deno.test('won reconciliation replays only verified won, retries failures on the next scan', async () => {
  const candidates = [
    { id: 'one', pipedrive_deal_id: '1' },
    { id: 'two', pipedrive_deal_id: '2' },
    { id: 'three', pipedrive_deal_id: '3' },
  ];
  const delivered: string[] = [];
  let attempt = 0;
  const getStatus = async (dealId: string) => {
    if (dealId === '1') return 'open';
    if (dealId === '3') throw new Error('Pipedrive temporarily unavailable');
    return 'won';
  };
  const replay = async (dealId: string) => {
    attempt++;
    if (attempt === 1) throw new Error('database unavailable');
    delivered.push(dealId);
  };
  assertEqual(await reconcileWonCandidates(candidates, getStatus, replay), {
    checked: 3, replayed: 0, failed: 2,
  });
  assertEqual(await reconcileWonCandidates(candidates, getStatus, replay), {
    checked: 3, replayed: 1, failed: 1,
  });
  assertEqual(delivered, ['2']);
});
