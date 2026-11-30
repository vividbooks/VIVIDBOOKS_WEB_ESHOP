/**
 * Bestsellery = sešity s více než 2 000 prodanými kusy za posledních 12 měsíců
 * (Kabinet, registr_workbook_orders, stav 29. 11. 2026). Při změně prodejů přepočítat.
 */
type Rule = { cat: RegExp; series?: RegExp; grade: number; part?: number };
const RULES: Rule[] = [
  ...[1, 2].flatMap((g) => [1, 2].map((part) => ({ cat: /^Prvouka$/, grade: g, part }))),
  ...[6, 7].flatMap((g) => [1, 2].map((part) => ({ cat: /^Matematika 2/, series: /krok za krokem/i, grade: g, part }))),
  ...[6, 7].flatMap((g) => [1, 2].map((part) => ({ cat: /^Matematika 2/, series: /pro všechny/i, grade: g, part }))),
  ...[6, 7].map((g) => ({ cat: /^Fyzika$/, series: /^Fyzika – pracovní sešit pro/i, grade: g })),
];

export const BESTSELLER_NOTE = 'Přes 2 000 prodaných kusů za poslední rok';

export function isBestseller(p: { name?: string; category?: string; type?: string }): boolean {
  if (p.type !== 'workbook') return false;
  const name = String(p.name || '');
  const cat = String(p.category || '').trim();
  const grade = Number(name.match(/(\d)\.\s*ročník/i)?.[1]);
  const part = Number(name.match(/(\d)\.\s*díl/i)?.[1]) || undefined;
  return RULES.some((r) => r.cat.test(cat) && (!r.series || r.series.test(name)) && r.grade === grade && (r.part == null || r.part === part));
}
