const inbound = await Deno.readTextFile(new URL('../pipedrive-inbound-deal/index.ts', import.meta.url));
const exporter = await Deno.readTextFile(new URL('../process-export-queue/index.ts', import.meta.url));

Deno.test('inbound queue lock/check/insert stay in one transaction and never addOrder for a known Base ID', () => {
  const start = inbound.indexOf('/* Serialize competing webhook deliveries');
  const end = inbound.indexOf('scheduleProcessExportQueueKick(req.url)', start);
  const block = inbound.slice(start, end);
  if (start < 0 || end < 0) throw new Error('Inbound queue transaction missing');
  for (const required of ['await sql.begin(async (tx)', 'for update', "status in ('pending', 'processing', 'done')", 'await tx`', "throw new Error('Missing Base order status ID; refusing duplicate addOrder')"]) {
    if (!block.includes(required)) throw new Error(`Safety check missing: ${required}`);
  }
  if (/await sql`\s*insert into public.export_queue/.test(block)) throw new Error('Non-atomic queue insert');
  if (/if \(savedBlOrderId\)[\s\S]*?queuedServices.push\('basecom_addorder_fallback'\)/.test(block)) {
    throw new Error('Known Base ID cannot fall back to addOrder');
  }
});

Deno.test('scheduled scan remains opt-in, verifies won before replay and excludes already queued exports', () => {
  const start = exporter.indexOf('async function reconcileMissingWonWebhooks');
  const end = exporter.indexOf('Deno.serve(', start);
  const block = exporter.slice(start, end);
  for (const required of ['PIPEDRIVE_INBOUND_RECONCILE_SINCE', 'if (!cutoff || !apiToken || !webhookSecret) return', "o.status in ('pending_payment', 'processing')", "q.status in ('pending', 'processing', 'done')", 'row_number() over', 'count(*) over', 'order by mod(pos + floor(extract(epoch from now()) / 3600)::bigint * 30, n)', 'reconcileWonCandidates(', 'pipedrive-inbound-deal']) {
    if (!block.includes(required)) throw new Error(`Reconcile guard missing: ${required}`);
  }
});
