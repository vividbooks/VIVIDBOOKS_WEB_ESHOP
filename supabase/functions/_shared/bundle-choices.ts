/**
 * Volitelné varianty uvnitř standardního balíčku (např. typ Písanek v „Balíčku prvňáčka“)
 * a pravidlo „každý N-tý balíček zdarma“ (T-512).
 *
 * Čistá logika bez závislostí — sdílí ji web (`src/utils/bundlePricing.ts`, stránka balíčku,
 * košík) i Edge funkce (`checkout-pricing.ts`), aby se klient a server nikdy nerozešly.
 *
 * Data v záznamu balíčku (KV `product-bundles`), obě pole volitelná:
 * - `choiceGroups` — skupiny výběru. `replaces` = id z `productIds`, která se nahradí
 *   `productIds` zvolené možnosti. Výchozí možnost je ta, jejíž `productIds` jsou celé
 *   v `productIds` balíčku.
 * - `freeEveryN` — každý N-tý balíček zdarma (15 → při 15 ks se platí 14, při 30 ks 28).
 *
 * Instance v košíku: `${base}#paid:${comboKey}` (placené sady) a `${base}#free:${comboKey}`
 * (sady zdarma, ceny 0). Všechny instance jedné objednávky balíčku sdílejí `base`.
 */

export type BundleChoiceOption = {
  key: string;
  label: string;
  hint?: string;
  productIds: string[];
};

export type BundleChoiceGroup = {
  key: string;
  label: string;
  replaces: string[];
  options: BundleChoiceOption[];
};

export type BundleChoiceSource = {
  productIds?: string[] | null;
  choiceGroups?: unknown;
  freeEveryN?: unknown;
};

/** Jedna kombinace možností napříč skupinami (u jedné skupiny = jedna možnost). */
export type BundleVariantCombo = {
  /** Klíč kombinace (u jedné skupiny klíč možnosti, jinak `a+b`). U balíčku bez výběru `zakladni`. */
  key: string;
  label: string;
  hint?: string;
  /** groupKey → optionKey */
  selection: Record<string, string>;
  /** Skutečné produkty jedné sady v pořadí balíčku (po nahrazení). */
  productIds: string[];
  isDefault: boolean;
};

export const BUNDLE_PAID_MARK = '#paid:';
export const BUNDLE_FREE_MARK = '#free:';
export const BUNDLE_DEFAULT_COMBO_KEY = 'zakladni';
/** Pojistka proti kombinatorické explozi (víc skupin × víc možností). */
const MAX_COMBOS = 48;
const KEY_RE = /^[a-z0-9_-]{1,40}$/i;

/** Společný základ instance (část před `#`). Pro starší instance bez `#` vrací celé id. */
export function bundleInstanceBase(instanceId: string | undefined | null): string {
  const s = typeof instanceId === 'string' ? instanceId : '';
  const i = s.indexOf('#');
  return i >= 0 ? s.slice(0, i) : s;
}

export function isFreeBundleInstanceId(instanceId: string | undefined | null): boolean {
  return typeof instanceId === 'string' && instanceId.includes(BUNDLE_FREE_MARK);
}

function strList(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.map((x) => (typeof x === 'string' || typeof x === 'number' ? String(x).trim() : '')).filter(Boolean);
}

/**
 * Platné skupiny výběru. Neplatné skupiny/možnosti se tiše vynechají (balíček pak funguje
 * jako dřív s pevným obsahem):
 * - `replaces` neprázdné, všechna id v `productIds`, bez překryvu s jinou skupinou;
 * - možnost má platný klíč (písmena, čísla, `_`, `-`), neprázdné `productIds` bez duplicit
 *   a bez id, která v balíčku zůstávají pevně;
 * - skupina má aspoň jednu platnou možnost.
 */
export function normalizeBundleChoiceGroups(bundle: BundleChoiceSource | null | undefined): BundleChoiceGroup[] {
  if (!bundle || !Array.isArray(bundle.choiceGroups)) return [];
  const base = strList(bundle.productIds);
  const baseSet = new Set(base);
  const claimed = new Set<string>();
  const candidates: BundleChoiceGroup[] = [];
  const seenGroupKeys = new Set<string>();

  for (const raw of bundle.choiceGroups as unknown[]) {
    if (!raw || typeof raw !== 'object') continue;
    const g = raw as Record<string, unknown>;
    const key = typeof g.key === 'string' ? g.key.trim() : '';
    if (!KEY_RE.test(key) || seenGroupKeys.has(key)) continue;
    const replaces = [...new Set(strList(g.replaces))];
    if (replaces.length === 0) continue;
    if (!replaces.every((id) => baseSet.has(id))) continue;
    if (replaces.some((id) => claimed.has(id))) continue;
    const options: BundleChoiceOption[] = [];
    const seenOpt = new Set<string>();
    for (const rawOpt of Array.isArray(g.options) ? g.options : []) {
      if (!rawOpt || typeof rawOpt !== 'object') continue;
      const o = rawOpt as Record<string, unknown>;
      const okey = typeof o.key === 'string' ? o.key.trim() : '';
      if (!KEY_RE.test(okey) || seenOpt.has(okey)) continue;
      const pids = strList(o.productIds);
      if (pids.length === 0 || new Set(pids).size !== pids.length) continue;
      const label = typeof o.label === 'string' && o.label.trim() ? o.label.trim() : okey;
      const hint = typeof o.hint === 'string' && o.hint.trim() ? o.hint.trim() : undefined;
      seenOpt.add(okey);
      options.push({ key: okey, label, ...(hint ? { hint } : {}), productIds: pids });
    }
    if (options.length === 0) continue;
    seenGroupKeys.add(key);
    for (const id of replaces) claimed.add(id);
    candidates.push({
      key,
      label: typeof g.label === 'string' && g.label.trim() ? g.label.trim() : key,
      replaces,
      options,
    });
  }

  /** Možnost nesmí obsahovat id, které v balíčku zůstává pevně (vznikl by duplicitní řádek). */
  const fixed = new Set(base.filter((id) => !claimed.has(id)));
  const out: BundleChoiceGroup[] = [];
  for (const g of candidates) {
    const options = g.options.filter((o) => o.productIds.every((id) => !fixed.has(id)));
    if (options.length > 0) out.push({ ...g, options });
  }
  return out;
}

/** Každý N-tý balíček zdarma; 0 = pravidlo vypnuté (platí jen celé N ≥ 2). */
export function normalizeFreeEveryN(bundle: BundleChoiceSource | null | undefined): number {
  const n = Number(bundle?.freeEveryN);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 2) return 0;
  return n;
}

/** Počet balíčků zdarma z celkového počtu (zdarma se počítají do celku: 15 → 1, 29 → 1, 30 → 2). */
export function freeBundleCount(totalSets: number, freeEveryN: number): number {
  const t = Math.max(0, Math.floor(Number(totalSets) || 0));
  if (!freeEveryN || freeEveryN < 2) return 0;
  return Math.floor(t / freeEveryN);
}

/** Kolik balíčků ještě přidat, aby byl další zdarma (0 = pravidlo vypnuté). */
export function bundlesUntilNextFree(totalSets: number, freeEveryN: number): number {
  if (!freeEveryN || freeEveryN < 2) return 0;
  const t = Math.max(0, Math.floor(Number(totalSets) || 0));
  const rest = t % freeEveryN;
  return freeEveryN - rest;
}

function defaultOptionKey(group: BundleChoiceGroup, baseSet: Set<string>): string {
  const hit = group.options.find((o) => o.productIds.every((id) => baseSet.has(id)));
  return (hit ?? group.options[0]).key;
}

/** Produkty jedné sady pro daný výběr (pořadí: na místě prvního nahrazovaného id). */
export function resolveBundleProductIds(
  bundle: BundleChoiceSource,
  selection: Record<string, string>,
  groups: BundleChoiceGroup[] = normalizeBundleChoiceGroups(bundle),
): string[] | null {
  const base = strList(bundle.productIds);
  if (groups.length === 0) return base;
  const baseSet = new Set(base);
  const groupById = new Map<string, BundleChoiceGroup>();
  for (const g of groups) for (const id of g.replaces) groupById.set(id, g);
  const emitted = new Set<string>();
  const out: string[] = [];
  for (const id of base) {
    const g = groupById.get(id);
    if (!g) {
      out.push(id);
      continue;
    }
    if (emitted.has(g.key)) continue;
    emitted.add(g.key);
    const optKey = selection[g.key] ?? defaultOptionKey(g, baseSet);
    const opt = g.options.find((o) => o.key === optKey);
    if (!opt) return null;
    out.push(...opt.productIds);
  }
  return out;
}

/** Všechny kombinace variant balíčku (bez skupin výběru jediná „základní“). */
export function bundleVariantCombos(bundle: BundleChoiceSource | null | undefined): BundleVariantCombo[] {
  if (!bundle) return [];
  const base = strList(bundle.productIds);
  const groups = normalizeBundleChoiceGroups(bundle);
  if (groups.length === 0) {
    return [{ key: BUNDLE_DEFAULT_COMBO_KEY, label: '', selection: {}, productIds: base, isDefault: true }];
  }
  const baseSet = new Set(base);
  const defaults = Object.fromEntries(groups.map((g) => [g.key, defaultOptionKey(g, baseSet)]));
  let partial: Array<{ selection: Record<string, string>; labels: string[]; hints: string[]; keys: string[] }> = [
    { selection: {}, labels: [], hints: [], keys: [] },
  ];
  for (const g of groups) {
    const next: typeof partial = [];
    for (const p of partial) {
      for (const o of g.options) {
        next.push({
          selection: { ...p.selection, [g.key]: o.key },
          labels: [...p.labels, o.label],
          hints: o.hint ? [...p.hints, o.hint] : p.hints,
          keys: [...p.keys, o.key],
        });
        if (next.length > MAX_COMBOS) break;
      }
      if (next.length > MAX_COMBOS) break;
    }
    partial = next.slice(0, MAX_COMBOS);
  }
  const out: BundleVariantCombo[] = [];
  for (const p of partial) {
    const productIds = resolveBundleProductIds(bundle, p.selection, groups);
    if (!productIds) continue;
    out.push({
      key: p.keys.join('+'),
      label: p.labels.join(' · '),
      ...(p.hints.length ? { hint: p.hints.join(' ') } : {}),
      selection: p.selection,
      productIds,
      isDefault: groups.every((g) => p.selection[g.key] === defaults[g.key]),
    });
  }
  return out;
}

/** Kombinace, jejíž produkty přesně odpovídají množině id (každé právě jednou), jinak `null`. */
export function matchBundleCombo(
  combos: BundleVariantCombo[],
  productIds: string[],
): BundleVariantCombo | null {
  const ids = productIds.map((x) => String(x));
  const set = new Set(ids);
  if (set.size !== ids.length) return null;
  for (const c of combos) {
    if (c.productIds.length !== set.size) continue;
    if (c.productIds.every((id) => set.has(id))) return c;
  }
  return null;
}

/**
 * Rozdělí kusy zdarma mezi varianty: nejdřív varianta s nejvyšším počtem (při shodě dřívější),
 * když nestačí, pokračuje další. Vrací comboKey → počet zdarma.
 */
export function distributeFreeBundles(
  counts: Array<{ key: string; qty: number }>,
  freeCount: number,
): Record<string, number> {
  const out: Record<string, number> = {};
  let left = Math.max(0, Math.floor(freeCount));
  const order = counts
    .map((c, i) => ({ ...c, qty: Math.max(0, Math.floor(c.qty)), i }))
    .filter((c) => c.qty > 0)
    .sort((a, b) => (b.qty - a.qty) || (a.i - b.i));
  for (const c of order) {
    if (left <= 0) break;
    const take = Math.min(left, c.qty);
    out[c.key] = take;
    left -= take;
  }
  return out;
}
