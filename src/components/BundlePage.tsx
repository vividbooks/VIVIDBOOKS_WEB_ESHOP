import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, Check, Gift, Loader2, Minus, Package, Plus, ShoppingCart } from 'lucide-react';
import { projectId, publicAnonKey } from '../utils/supabase/info';
import { useProducts } from '../contexts/ProductsContext';
import { useCart } from '../contexts/CartContext';
import {
  allocateSubjectBundleQuantities,
  buildBundleCartLines,
  bundleCatalogListSumHaler,
  getNxPlusSubjectSlotCounts,
  productsEligibleForSubjectBundle,
  stripBundleAdminBoilerplate,
  subjectBundleQtySummary,
  subjectBundleQuantitiesRawCatalogSumHaler,
  subjectBundleSelectionPaidListSumHaler,
  bundleIsNxPlusOneSubject,
  allocateBundleUnitPrices,
  buildBundleOrderCartLines,
  bundlesUntilNextFree,
  bundleVariantCombos,
  normalizeBundleChoiceGroups,
  normalizeFreeEveryN,
  readBundleOrderFromCart,
  summarizeBundleOrder,
  type BundleOrderCounts,
  type ProductBundleRecord,
} from '../utils/bundlePricing';
import { getProductUnitPriceInHaler } from './cartUpsellUtils';
import { BookCoverThumb } from './checkout/BookCoverThumb';
import { SEOHead } from './SEOHead';
import { buildOgImageAlt, resolveShareImageUrl } from '../utils/ogImage';
import { productDetailPath } from '../utils/slugify';
import {
  matchSchoolSubjectKeysFromCategory,
  mergeSchoolOrderDraft,
  sanitizeSubjectBundleSelections,
} from '../utils/schoolOrderDraft';

const API = `https://${projectId}.supabase.co/functions/v1/make-server-93a20b6f/product-bundles`;

function formatKc(haler: number): string {
  return `${(haler / 100).toLocaleString('cs-CZ', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} Kč`;
}

/** 1 balíček, 2–4 balíčky, 5+ balíčků (0 balíčků). */
export function balickyText(n: number): string {
  const abs = Math.abs(n);
  if (abs === 1) return `${n} balíček`;
  if (abs >= 2 && abs <= 4) return `${n} balíčky`;
  return `${n} balíčků`;
}

function titulyText(n: number): string {
  if (n === 1) return '1 titul';
  if (n >= 2 && n <= 4) return `${n} tituly`;
  return `${n} titulů`;
}

/** Nápověda k pravidlu „každý N-tý balíček zdarma“ podle aktuálního počtu. */
export function freeHintText(total: number, free: number, n: number): string {
  if (n < 2) return '';
  if (total <= 0) return `Každý ${n}. balíček máte zdarma.`;
  const missing = bundlesUntilNextFree(total, n);
  if (free <= 0) return `Přidejte ještě ${balickyText(missing)} a ${n}. balíček máte zdarma.`;
  if (missing === n) return `Máte ${balickyText(free)} zdarma.`;
  return `Máte ${balickyText(free)} zdarma. Přidejte ještě ${balickyText(missing)} a další balíček máte zdarma.`;
}

function freeEveryNBadgeText(n: number): string {
  return `${n}. balíček zdarma`;
}

function QtyStepper({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (next: number) => void;
  label: string;
}) {
  return (
    <div className="shrink-0 flex items-center gap-1.5">
      <button
        type="button"
        aria-label={`Ubrat — ${label}`}
        disabled={value <= 0}
        onClick={() => onChange(Math.max(0, value - 1))}
        className="inline-flex h-10 w-10 items-center justify-center rounded-[12px] border border-[#001161]/15 bg-white text-[#001161] disabled:opacity-30 hover:bg-[#001161]/05 cursor-pointer touch-manipulation"
      >
        <Minus className="w-4 h-4" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label={`Počet balíčků — ${label}`}
        value={value > 0 ? String(value) : ''}
        placeholder="0"
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
          onChange(digits ? Math.max(0, Number.parseInt(digits, 10)) : 0);
        }}
        className="h-10 w-14 shrink-0 rounded-[12px] border border-[#001161]/15 bg-white px-1 text-center text-[16px] font-bold text-[#001161] tabular-nums outline-none placeholder:text-[#001161]/25 focus-visible:ring-2 focus-visible:ring-[#001161]/25"
      />
      <button
        type="button"
        aria-label={`Přidat — ${label}`}
        onClick={() => onChange(value + 1)}
        className="inline-flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#001161] text-white hover:bg-[#000a3d] cursor-pointer touch-manipulation"
      >
        <Plus className="w-4 h-4" />
      </button>
    </div>
  );
}

function StepHeading({ n, title, subtitle }: { n: number; title: string; subtitle?: string }) {
  return (
    <div className="flex items-start gap-3 mb-5">
      <span
        aria-hidden
        className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#001161] text-white font-['Fenomen_Sans',sans-serif] text-[15px] font-bold"
      >
        {n}
      </span>
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-wide text-[#001161]/40 font-bold m-0">{`Krok ${n}`}</p>
        <h2 className="font-['Cooper_Light',serif] text-[#001161] text-[24px] md:text-[26px] leading-tight m-0">
          {title}
        </h2>
        {subtitle ? (
          <p className="font-['Fenomen_Sans',sans-serif] text-[14px] text-[#001161]/60 leading-snug mt-1 m-0">{subtitle}</p>
        ) : null}
      </div>
    </div>
  );
}

function uzavreneSadyText(pocetSad: number): string {
  if (pocetSad <= 0) return '';
  if (pocetSad === 1) return '1× uzavřená sada';
  if (pocetSad >= 2 && pocetSad <= 4) return `${pocetSad}× uzavřené sady`;
  return `${pocetSad}× uzavřených sad`;
}

export function BundlePage() {
  const { bundleId } = useParams<{ bundleId: string }>();
  const navigate = useNavigate();
  const { products, isLoading: productsLoading } = useProducts();
  const { openCart, items: cartItems, replaceBundleOrder } = useCart();

  const [bundles, setBundles] = useState<ProductBundleRecord[]>([]);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  /** Počty kusů u `nx_plus_one_subject` (productId → ks). */
  const [subjectQtyById, setSubjectQtyById] = useState<Record<string, number>>({});
  /** Standardní balíček: počty balíčků podle varianty (comboKey → ks), T-512. */
  const [orderCounts, setOrderCounts] = useState<BundleOrderCounts>({});
  const [countsInitFor, setCountsInitFor] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);

  const loadBundles = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const res = await fetch(API, { headers: { Authorization: `Bearer ${publicAnonKey}` } });
      if (!res.ok) throw new Error('Nepodařilo se načíst balíčky.');
      const data = await res.json();
      setBundles(Array.isArray(data.bundles) ? data.bundles : []);
    } catch (e) {
      setFetchError(e instanceof Error ? e.message : 'Chyba');
      setBundles([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBundles();
  }, [loadBundles]);

  const bundle = useMemo(() => {
    if (!bundleId) return undefined;
    const found = bundles.find((b) => b.id === bundleId || b.slug === bundleId);
    /**
     * Akce typu N+M (10+1) se přes web neobjednává — přímé otevření stránky balíčku
     * proto ukáže „není k dispozici" (label u produktů zůstává jen informativní).
     */
    if (found && bundleIsNxPlusOneSubject(found)) return undefined;
    return found;
  }, [bundles, bundleId]);

  const isSubjectBundle = bundle ? bundleIsNxPlusOneSubject(bundle) : false;
  const subjectSlots = useMemo(() => (bundle ? getNxPlusSubjectSlotCounts(bundle) : null), [bundle]);

  useEffect(() => {
    setSubjectQtyById({});
  }, [bundle?.id]);

  const resolvedProducts = useMemo(() => {
    if (!bundle) return [];
    return (bundle.productIds || [])
      .map((id) => products.find((p) => String(p.id) === String(id)))
      .filter(Boolean) as any[];
  }, [bundle, products]);

  const variantCombos = useMemo(
    () => (bundle && !isSubjectBundle ? bundleVariantCombos(bundle) : []),
    [bundle, isSubjectBundle],
  );
  const choiceGroups = useMemo(
    () => (bundle && !isSubjectBundle ? normalizeBundleChoiceGroups(bundle) : []),
    [bundle, isSubjectBundle],
  );
  const freeEveryN = bundle && !isSubjectBundle ? normalizeFreeEveryN(bundle) : 0;
  const replacedIdSet = useMemo(
    () => new Set(choiceGroups.flatMap((g) => g.replaces)),
    [choiceGroups],
  );
  const cartOrder = useMemo(
    () => (bundle && !isSubjectBundle ? readBundleOrderFromCart(cartItems, bundle) : null),
    [bundle, isSubjectBundle, cartItems],
  );
  const orderSummary = useMemo(
    () => (bundle && !isSubjectBundle ? summarizeBundleOrder(bundle, orderCounts, products, variantCombos) : null),
    [bundle, isSubjectBundle, orderCounts, products, variantCombos],
  );

  const availableComboKeys = useMemo(() => {
    const out = new Set<string>();
    if (!bundle) return out;
    for (const c of variantCombos) {
      if (allocateBundleUnitPrices(products, c.productIds, bundle.bundlePriceHaler).length === c.productIds.length) {
        out.add(c.key);
      }
    }
    return out;
  }, [bundle, variantCombos, products]);
  const fixedIdSet = useMemo(
    () => new Set((bundle?.productIds || []).filter((id) => !replacedIdSet.has(String(id))).map(String)),
    [bundle, replacedIdSet],
  );
  const countsMatchCart = useMemo(() => {
    if (!cartOrder || cartOrder.totalSets <= 0) return false;
    const keys = new Set([...Object.keys(cartOrder.counts), ...Object.keys(orderCounts)]);
    for (const k of keys) {
      if ((cartOrder.counts[k] ?? 0) !== (orderCounts[k] ?? 0)) return false;
    }
    return true;
  }, [cartOrder, orderCounts]);

  /** Výchozí počty: co už je v košíku (úprava), jinak 1 balíček výchozí varianty. */
  useEffect(() => {
    if (!bundle || isSubjectBundle || variantCombos.length === 0) return;
    if (countsInitFor === bundle.id) return;
    if (cartOrder && cartOrder.totalSets > 0) {
      setOrderCounts({ ...cartOrder.counts });
    } else {
      const def = variantCombos.find((c) => c.isDefault) ?? variantCombos[0];
      setOrderCounts({ [def.key]: 1 });
    }
    setCountsInitFor(bundle.id);
  }, [bundle, isSubjectBundle, variantCombos, cartOrder, countsInitFor]);

  const setComboCount = (key: string, next: number) => {
    setSavedFlash(false);
    setOrderCounts((prev) => {
      const copy = { ...prev };
      const n = Math.max(0, Math.floor(next));
      if (n <= 0) delete copy[key];
      else copy[key] = n;
      return copy;
    });
  };

  const eligibleSubjectProducts = useMemo(() => {
    if (!bundle || !isSubjectBundle) return [];
    const list = productsEligibleForSubjectBundle(bundle, products);
    return [...list].sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'cs'));
  }, [bundle, products, isSubjectBundle]);

  const listTotalHaler = useMemo(
    () => (bundle ? bundleCatalogListSumHaler(bundle, products) : 0),
    [bundle, products],
  );

  const freeIdSet = useMemo(() => new Set<string>(), []);

  const subjectQtySummary = useMemo(
    () => (bundle && isSubjectBundle ? subjectBundleQtySummary(bundle, subjectQtyById) : null),
    [bundle, isSubjectBundle, subjectQtyById],
  );

  const subjectPaidListHaler = useMemo(() => {
    if (!bundle || !isSubjectBundle) return 0;
    return subjectBundleSelectionPaidListSumHaler(products, bundle, subjectQtyById);
  }, [bundle, isSubjectBundle, products, subjectQtyById]);

  const subjectRawCatalogHaler = useMemo(
    () => subjectBundleQuantitiesRawCatalogSumHaler(products, subjectQtyById),
    [products, subjectQtyById],
  );

  /** Per‑titul: bonus 10+1 platí samostatně pro každý titul, takže globální „rozpracovaná sada"
   *  jako u pooled výpočtu nemá smysl. Souhrnné údaje se počítají z `subjectQtySummary` a
   *  případné upozornění „chybí N ks u některého titulu" se zobrazuje jen jako prostý hint. */

  const bundleShareCategory = (bundle?.bundleSubjectLabels?.[0]
    || resolvedProducts[0]?.category) as string | undefined;

  const bundleDescPublic = useMemo(
    () => stripBundleAdminBoilerplate(bundle?.description),
    [bundle?.description],
  );

  const adjustSubjectQty = (productId: string, delta: number) => {
    setSubjectQtyById((prev) => {
      const cur = prev[productId] ?? 0;
      const next = Math.max(0, Math.floor(cur + delta));
      const copy = { ...prev };
      if (next <= 0) delete copy[productId];
      else copy[productId] = next;
      return copy;
    });
  };

  const setSubjectQtyFromInput = (productId: string, raw: string) => {
    if (raw === '') {
      setSubjectQtyById((prev) => {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      });
      return;
    }
    const n = Math.max(0, Math.floor(Number(raw)));
    setSubjectQtyById((prev) => {
      const copy = { ...prev };
      if (n <= 0) delete copy[productId];
      else copy[productId] = n;
      return copy;
    });
  };

  const handleAddBundle = () => {
    if (!bundle || productsLoading || !products.length) return;
    if (isSubjectBundle) {
      if (!ready) return;
      const cleanedMap = sanitizeSubjectBundleSelections({ [bundle.id]: subjectQtyById });
      const cleaned = cleanedMap[bundle.id];
      if (!cleaned || Object.keys(cleaned).length === 0) return;
      const subjects = new Set<string>();
      for (const label of bundle.bundleSubjectLabels || []) {
        for (const k of matchSchoolSubjectKeysFromCategory(label)) subjects.add(k);
      }
      for (const rawId of Object.keys(subjectQtyById)) {
        const p = products.find((x) => String(x.id) === String(rawId));
        for (const k of matchSchoolSubjectKeysFromCategory(p?.category)) subjects.add(k);
      }
      mergeSchoolOrderDraft(
        {
          selTypes: ['workbook'],
          ...(subjects.size > 0 ? { selSubjects: Array.from(subjects) } : {}),
        },
        { replaceBundleQuantities: true, replaceSubjectBundleSelections: true },
      );
      setAdding(true);
      try {
        navigate('/objednat?step=2', {
          state: { addSchoolSubjectBundle: { bundleId: bundle.id, quantities: { ...subjectQtyById } } },
        });
      } finally {
        setAdding(false);
      }
      return;
    }
    setAdding(true);
    try {
      const baseId =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `bi-${Date.now()}`;
      const total = orderSummary?.totalSets ?? 0;
      if (total <= 0) {
        /** Úprava na 0 = odebrat objednávku balíčku z košíku. */
        if (cartOrder?.hasLines) replaceBundleOrder(bundle.id, []);
        return;
      }
      const lines = buildBundleOrderCartLines(products, bundle, baseId, orderCounts);
      if (lines.length === 0) return;
      replaceBundleOrder(bundle.id, lines);
      setSavedFlash(true);
      openCart();
    } finally {
      setAdding(false);
    }
  };

  const hideCatalogSavingsLine = bundle ? bundleIsNxPlusOneSubject(bundle) : false;

  const readyFixed =
    !loading
    && !productsLoading
    && bundle
    && !isSubjectBundle
    && resolvedProducts.length > 0
    && resolvedProducts.length === (bundle.productIds || []).length
    && buildBundleCartLines(products, bundle, 'probe').length === (bundle.productIds || []).length;

  const readySubject =
    !loading
    && !productsLoading
    && bundle
    && isSubjectBundle
    && !!subjectSlots
    && subjectSlots.total > 0
    && allocateSubjectBundleQuantities(products, bundle, subjectQtyById) !== null;

  const ready = isSubjectBundle ? readySubject : readyFixed;

  return (
    <div className="min-h-[60vh] px-4 md:px-8 py-8 max-w-3xl mx-auto">
      <SEOHead
        title={bundle ? bundle.title : 'Balíček'}
        description={bundleDescPublic || 'Výhodný balíček produktů Vividbooks.'}
        path={bundleId ? `/balicek/${bundleId}` : ''}
        image={resolveShareImageUrl({ category: bundleShareCategory })}
        imageAlt={
          bundle
            ? buildOgImageAlt({ title: bundle.title, categoryLabel: bundleShareCategory })
            : buildOgImageAlt({ title: 'Balíček produktů' })
        }
        imageWidth={1200}
        imageHeight={630}
      />

      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-2 text-[13px] text-[#001161]/60 hover:text-[#001161] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Zpět
      </button>

      {loading ? (
        <div className="flex items-center gap-2 text-[#001161]/50">
          <Loader2 className="w-5 h-5 animate-spin" />
          Načítání balíčku…
        </div>
      ) : fetchError ? (
        <p className="text-red-600 text-[14px]">{fetchError}</p>
      ) : !bundle ? (
        <div className="text-center py-16">
          <Package className="w-12 h-12 mx-auto text-[#001161]/20 mb-4" />
          <p className="text-[#001161] font-['Fenomen_Sans'] text-[16px]">Tento balíček neexistuje nebo není k dispozici.</p>
          <Link to="/" className="inline-block mt-4 text-[14px] text-[#001161] underline">
            Na hlavní stránku
          </Link>
        </div>
      ) : (
        <>
          {freeEveryN > 0 && (
            <div className="mb-3">
              <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#ff2e43] px-3 py-1.5 font-['Fenomen_Sans',sans-serif] text-[11px] md:text-[12px] font-bold uppercase tracking-wide text-white shadow-md ring-1 ring-white/50">
                <Gift className="w-3.5 h-3.5" aria-hidden />
                {freeEveryNBadgeText(freeEveryN)}
              </span>
            </div>
          )}
          <h1 className="font-['Cooper_Light',serif] text-[#001161] text-[32px] md:text-[40px] leading-tight mb-3">
            {bundle.title}
          </h1>
          {bundleDescPublic && (
            <p className="font-['Fenomen_Sans',sans-serif] text-[15px] text-[#001161]/65 leading-relaxed mb-8">
              {bundleDescPublic}
            </p>
          )}

          {isSubjectBundle ? (
          <div className="rounded-[24px] border border-[#001161]/10 bg-white p-5 md:p-6 mb-8">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-[11px] uppercase tracking-wide text-[#001161]/40 font-bold">
                  {isSubjectBundle ? 'K platbě (placené tituly)' : 'Cena balíčku'}
                </p>
                {isSubjectBundle ? (
                  <>
                    <p className="text-[28px] font-bold text-[#001161] font-['Fenomen_Sans'] m-0">
                      {subjectQtySummary?.isValidMultiple && subjectPaidListHaler > 0
                        ? formatKc(subjectPaidListHaler)
                        : subjectQtySummary && subjectQtySummary.total > 0 && !subjectQtySummary.isValidMultiple
                          ? formatKc(subjectRawCatalogHaler)
                          : '—'}
                    </p>
                    <p className="text-[13px] text-[#001161]/55 mt-1 m-0">
                      {subjectQtySummary?.isValidMultiple && subjectPaidListHaler > 0 ? (
                        <>
                          Zaplatíte za{' '}
                          {subjectQtySummary.paidPieces}
                          {' '}
                          ks; v košíku máte navíc
                          {' '}
                          <span className="text-emerald-800 font-semibold">
                            {subjectQtySummary.freePieces}
                            {' '}
                            ks zdarma
                          </span>
                          {' '}
                          (nejlevnější kusy v sestavě).
                          {subjectRawCatalogHaler > subjectPaidListHaler ? (
                            <>
                              {' '}
                              Oproti katalogu bez akce:
                              {' '}
                              <span className="text-emerald-800 font-semibold">
                                −
                                {formatKc(subjectRawCatalogHaler - subjectPaidListHaler)}
                              </span>
                              .
                            </>
                          ) : null}
                        </>
                      ) : subjectQtySummary && subjectQtySummary.total > 0 ? (
                        <>
                          Mezisoučet bez akce (celý katalog za vybrané kusy). Po doplnění na násobek
                          {' '}
                          {subjectQtySummary.setSize}
                          {' '}
                          ks se bonus započítá — chybí
                          {' '}
                          {subjectQtySummary.needsForNextSet}
                          {' '}
                          ks.
                        </>
                      ) : (
                        'Nastavte počty sešitů níže. Cena se dopočítá po dokončení celé akční sady (násobek ks).'
                      )}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-[28px] font-bold text-[#001161] font-['Fenomen_Sans'] m-0">
                      {formatKc(bundle.bundlePriceHaler || 0)}
                    </p>
                    {!hideCatalogSavingsLine
                      && listTotalHaler > 0
                      && listTotalHaler > (bundle.bundlePriceHaler || 0) && (
                      <p className="text-[13px] text-emerald-700 mt-1 m-0">
                        {`Úspora oproti katalogu: ${formatKc(listTotalHaler - (bundle.bundlePriceHaler || 0))}`}
                      </p>
                    )}
                  </>
                )}
              </div>
              <button
                type="button"
                disabled={!ready || adding}
                onClick={handleAddBundle}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[16px] bg-[#001161] hover:bg-[#000a3d] disabled:opacity-50 disabled:cursor-not-allowed text-white font-['Fenomen_Sans'] text-[14px] font-bold transition-all cursor-pointer"
              >
                {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShoppingCart className="w-4 h-4" />}
                {isSubjectBundle
                  ? 'Přidat do objednávky pro školu'
                  : 'Přidat balíček do košíku'}
              </button>
            </div>

            {isSubjectBundle && subjectQtySummary ? (
              <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4">
                <div className="rounded-[20px] border border-[#001161]/12 bg-[#f8f9fc] px-4 py-4 sm:px-5 sm:py-4">
                  <p className="text-[10px] sm:text-[11px] uppercase tracking-wide text-[#001161]/45 font-bold m-0 mb-1">
                    Celkem kusů
                  </p>
                  <p className="font-['Fenomen_Sans'] text-[32px] sm:text-[36px] font-bold text-[#001161] tabular-nums leading-none m-0">
                    {subjectQtySummary.total}
                  </p>
                  {subjectQtySummary.total === 0 ? (
                    <p className="text-[12px] text-[#001161]/45 mt-2 m-0">Zatím nic nevybráno</p>
                  ) : subjectQtySummary.completeSets > 0 ? (
                    <p className="text-[12px] text-[#001161]/55 mt-2 m-0 leading-snug">
                      {uzavreneSadyText(subjectQtySummary.completeSets)}
                      {' (bonus se počítá samostatně pro každý titul).'}
                    </p>
                  ) : (
                    <p className="text-[12px] text-[#001161]/50 mt-2 m-0 leading-snug">
                      {`Pro bonus potřebujete ${subjectSlots?.total ?? 10} ks jednoho titulu (akce ${subjectSlots?.paid ?? 10}+${subjectSlots?.free ?? 1}).`}
                    </p>
                  )}
                </div>
                <div
                  className={`rounded-[20px] border px-4 py-4 sm:px-5 sm:py-4 ${
                    subjectQtySummary.freePieces > 0
                      ? 'border-emerald-200/90 bg-emerald-50/90'
                      : 'border-[#001161]/10 bg-white'
                  }`}
                >
                  <p className="text-[10px] sm:text-[11px] uppercase tracking-wide text-[#065f46]/75 font-bold m-0 mb-1">
                    Zdarma v akci
                    {subjectSlots ? (
                      <span className="font-bold normal-case text-[#065f46]/85">
                        {` (${subjectSlots.paid}+${subjectSlots.free} na titul)`}
                      </span>
                    ) : null}
                  </p>
                  <p className="font-['Fenomen_Sans'] text-[32px] sm:text-[36px] font-bold tabular-nums leading-none m-0 flex flex-wrap items-baseline gap-x-1.5 gap-y-0">
                    <span
                      className={
                        subjectQtySummary.freePieces === 0
                          ? 'text-[#001161]/30'
                          : 'text-emerald-800'
                      }
                    >
                      {subjectQtySummary.freePieces}
                    </span>
                  </p>
                  {subjectQtySummary.needsForNextSet > 0 ? (
                    <p className="text-[12px] text-[#065f46] mt-2 m-0 leading-snug">
                      {`U jednoho z titulů chybí ${subjectQtySummary.needsForNextSet} ks do dalšího bonusu.`}
                    </p>
                  ) : subjectQtySummary.freePieces > 0 ? (
                    <p className="text-[12px] text-emerald-900/80 mt-2 m-0">
                      {`Bonus uplatněn pro ${subjectQtySummary.completeSets > 1 ? `${subjectQtySummary.completeSets} sady` : '1 sadu'} u jednoho/jednotlivých titulů — můžete přidat do košíku.`}
                    </p>
                  ) : subjectQtySummary.total === 0 ? (
                    <p className="text-[12px] text-[#001161]/45 mt-2 m-0">Po dokončení sady jednoho titulu zde uvidíte bonus.</p>
                  ) : (
                    <p className="text-[12px] text-[#001161]/45 mt-2 m-0 leading-snug">
                      {`Bonus se počítá samostatně pro každý titul. Vyberte ${subjectSlots?.total ?? 10} ks stejného titulu.`}
                    </p>
                  )}
                </div>
              </div>
            ) : null}

            {!ready && !productsLoading && !isSubjectBundle && (
              <p className="text-[13px] text-amber-800 bg-amber-50 border border-amber-100 rounded-xl px-4 py-3 mb-4">
                Některé produkty z balíčku nejsou v katalogu nebo nejdou objednat. Zkuste obnovit stránku za chvíli.
              </p>
            )}

            {isSubjectBundle && subjectSlots && eligibleSubjectProducts.length === 0 && !productsLoading && (
              <p className="text-[13px] text-amber-800 bg-amber-50 border border-amber-100 rounded-xl px-4 py-3 mb-4">
                Pro tento předmět zatím nejsou v katalogu žádné objednatelné produkty. Zkuste to později.
              </p>
            )}

            {isSubjectBundle && subjectSlots ? (
              <ul className="divide-y divide-[#001161]/08">
                {eligibleSubjectProducts.map((p) => {
                  const id = String(p.id);
                  const qty = subjectQtyById[id] ?? 0;
                  return (
                    <li key={id} className="flex gap-3 items-center px-3 py-2.5">
                      <BookCoverThumb
                        imageUrl={p.image || p.imageUrl}
                        alt={p.name || ''}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <Link
                          to={productDetailPath(p, products)}
                          className="font-['Fenomen_Sans'] text-[14px] font-semibold text-[#001161] hover:underline"
                        >
                          {p.name || p.title}
                        </Link>
                        {p.category && (
                          <p className="text-[11px] text-[#001161]/45">{p.category}</p>
                        )}
                        <p className="text-[12px] text-[#001161]/55">
                          {formatKc(getProductUnitPriceInHaler(p))}
                          {qty > 0 ? ` · v sestavě: ${qty} ks` : ''}
                        </p>
                      </div>
                      <div className="shrink-0 flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="Odebrat kus"
                          disabled={qty <= 0}
                          onClick={() => adjustSubjectQty(id, -1)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#001161]/15 bg-white text-[#001161] disabled:opacity-30 hover:bg-[#001161]/05 cursor-pointer"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          inputMode="numeric"
                          aria-label={`Počet kusů — ${p.name || p.title || 'produkt'}`}
                          value={qty}
                          onChange={(e) => setSubjectQtyFromInput(id, e.target.value)}
                          onBlur={(e) => {
                            if (e.target.value === '' || Number.isNaN(Number(e.target.value))) {
                              setSubjectQtyFromInput(id, '0');
                            }
                          }}
                          className="h-9 w-14 shrink-0 rounded-lg border border-[#001161]/15 bg-white px-1 text-center text-[14px] font-bold text-[#001161] tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-[#001161]/25"
                        />
                        <button
                          type="button"
                          aria-label="Přidat kus"
                          onClick={() => adjustSubjectQty(id, 1)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#001161] text-white hover:bg-[#000a3d] cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <ul className="space-y-4">
                {resolvedProducts.map((p) => (
                  <li key={String(p.id)} className="flex gap-4 items-start">
                    <BookCoverThumb
                      imageUrl={p.image || p.imageUrl}
                      alt={p.name || ''}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <Link
                        to={productDetailPath(p, products)}
                        className="font-['Fenomen_Sans'] text-[15px] font-bold text-[#001161] hover:underline leading-snug"
                      >
                        {p.name || p.title}
                      </Link>
                      {p.category && (
                        <p className="text-[12px] text-[#001161]/45 mt-0.5">{p.category}</p>
                      )}
                      <p className="text-[13px] text-[#001161]/55 mt-1">
                        {freeIdSet.has(String(p.id))
                          ? (
                            <>
                              <span className="text-emerald-800 font-semibold">Zdarma</span>
                              <span className="text-[#001161]/45">
                                {` · katalog ${formatKc(getProductUnitPriceInHaler(p))}`}
                              </span>
                            </>
                          )
                          : `Katalog: ${formatKc(getProductUnitPriceInHaler(p))}`}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          ) : (
            <>
              <section className="rounded-[24px] border border-[#001161]/10 bg-white p-5 md:p-7 mb-5">
                <StepHeading
                  n={1}
                  title="Co je v balíčku"
                  subtitle={`V jednom balíčku je ${titulyText((bundle.productIds || []).length)}.`}
                />
                <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 rounded-[18px] bg-[#f8f9fc] px-4 py-3.5 mb-6">
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-[#001161]/40 font-bold m-0">Cena za 1 balíček</p>
                    <p className="font-['Fenomen_Sans'] m-0 flex flex-wrap items-baseline gap-x-2">
                      <span className="text-[26px] font-bold text-[#001161]">{formatKc(bundle.bundlePriceHaler || 0)}</span>
                      {listTotalHaler > (bundle.bundlePriceHaler || 0) && (
                        <span className="text-[15px] text-[#001161]/40 line-through">{formatKc(listTotalHaler)}</span>
                      )}
                    </p>
                  </div>
                  {listTotalHaler > (bundle.bundlePriceHaler || 0) && (
                    <p className="text-[13px] text-emerald-700 font-semibold m-0 pb-1">
                      {`Ušetříte ${formatKc(listTotalHaler - (bundle.bundlePriceHaler || 0))} na každém balíčku`}
                    </p>
                  )}
                  <a
                    href="#krok-2"
                    onClick={(e) => {
                      e.preventDefault();
                      document.getElementById('krok-2')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="basis-full mt-2 inline-flex items-center gap-1 text-[13px] font-bold text-[#001161] underline underline-offset-2"
                  >
                    {choiceGroups.length === 1
                      ? `${choiceGroups[0].label} a počet balíčků ↓`
                      : choiceGroups.length > 1 ? 'Vyberte varianty a počet balíčků ↓' : 'Vyberte počet balíčků ↓'}
                  </a>
                </div>

                {!readyFixed && !productsLoading && (
                  <p className="text-[13px] text-amber-800 bg-amber-50 border border-amber-100 rounded-xl px-4 py-3 mb-4">
                    Některé produkty z balíčku nejsou v katalogu nebo nejdou objednat. Zkuste obnovit stránku za chvíli.
                  </p>
                )}

                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 list-none p-0 m-0">
                  {resolvedProducts.map((p) => {
                    const choosable = replacedIdSet.has(String(p.id));
                    return (
                      <li key={String(p.id)} className="flex gap-3 items-start min-w-0">
                        <BookCoverThumb imageUrl={p.image || p.imageUrl} alt={p.name || ''} size="sm" />
                        <div className="min-w-0 flex-1 pt-0.5">
                          <Link
                            to={productDetailPath(p, products)}
                            className="font-['Fenomen_Sans'] text-[14px] font-bold text-[#001161] hover:underline leading-snug"
                          >
                            {p.name || p.title}
                          </Link>
                          <p className="text-[12px] text-[#001161]/50 mt-0.5 m-0">
                            {`Katalog: ${formatKc(getProductUnitPriceInHaler(p))}`}
                          </p>
                          {choosable && (
                            <span className="mt-1.5 inline-flex items-center rounded-full bg-[#eef2ff] px-2 py-0.5 text-[11px] font-bold text-[#001161]/75">
                              Typ vyberete v kroku 2
                            </span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>

              <section id="krok-2" className="scroll-mt-24 rounded-[24px] border border-[#001161]/10 bg-white p-5 md:p-7 mb-5">
                {choiceGroups.length > 0 ? (
                  <>
                    <StepHeading
                      n={2}
                      title={choiceGroups.length === 1 ? choiceGroups[0].label : 'Vyberte varianty'}
                      subtitle={
                        variantCombos.some((c) => /lev[aá]k/i.test(c.label))
                          ? 'Zadejte, kolik balíčků chcete s kterou variantou. Varianty můžete kombinovat – třeba pro třídu, kde jsou i leváci.'
                          : 'Zadejte, kolik balíčků chcete s kterou variantou. Varianty můžete v jedné objednávce kombinovat.'
                      }
                    />
                    <ul className="flex flex-col gap-2.5 list-none p-0 m-0">
                      {variantCombos.map((c) => {
                        const qty = orderCounts[c.key] ?? 0;
                        const available = availableComboKeys.has(c.key);
                        const coverId = c.productIds.find((id) => !fixedIdSet.has(id));
                        const cover = coverId ? products.find((x) => String(x.id) === coverId) : undefined;
                        return (
                          <li
                            key={c.key}
                            className={`rounded-[18px] border px-3.5 py-3 sm:px-4 flex items-center gap-3 transition-colors ${
                              qty > 0 ? 'border-[#001161]/40 bg-[#f3f6ff]' : 'border-[#001161]/10 bg-white'
                            }`}
                          >
                            <div className="hidden min-[360px]:block">
                              <BookCoverThumb imageUrl={cover?.image || cover?.imageUrl} alt={cover?.name || c.label} size="sm" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-['Fenomen_Sans'] text-[15px] md:text-[16px] font-bold text-[#001161] leading-snug m-0 flex items-center gap-1.5">
                                {qty > 0 && <Check className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden />}
                                {c.label}
                              </p>
                              {c.hint && (
                                <p className="font-['Fenomen_Sans'] text-[13px] text-[#001161]/60 leading-snug mt-0.5 m-0">{c.hint}</p>
                              )}
                              {!available && !productsLoading && (
                                <p className="text-[12px] text-amber-800 mt-1 m-0">Tuto variantu teď nejde objednat.</p>
                              )}
                              <div className="mt-2.5 sm:hidden">
                                <QtyStepper value={qty} label={c.label} onChange={(n) => setComboCount(c.key, available ? n : 0)} />
                              </div>
                            </div>
                            <div className="hidden sm:block">
                              <QtyStepper value={qty} label={c.label} onChange={(n) => setComboCount(c.key, available ? n : 0)} />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                ) : (
                  <>
                    <StepHeading n={2} title="Kolik balíčků?" subtitle="Objednáváte pro celou třídu? Zadejte počet žáků." />
                    {variantCombos[0] && (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-[#001161]/10 px-4 py-3">
                        <p className="font-['Fenomen_Sans'] text-[15px] font-bold text-[#001161] m-0">Počet balíčků</p>
                        <QtyStepper
                          value={orderCounts[variantCombos[0].key] ?? 0}
                          label="balíček"
                          onChange={(n) => setComboCount(variantCombos[0].key, n)}
                        />
                      </div>
                    )}
                  </>
                )}
              </section>

              {orderSummary && (
                <section className="rounded-[24px] border-2 border-[#001161]/80 bg-white p-5 md:p-7 mb-8">
                  <StepHeading n={3} title="Souhrn objednávky" />
                  {choiceGroups.length > 0 && orderSummary.totalSets > 0 && (
                    <ul className="list-none p-0 m-0 mb-4 divide-y divide-[#001161]/08">
                      {variantCombos.filter((c) => (orderCounts[c.key] ?? 0) > 0).map((c) => {
                        const qty = orderCounts[c.key] ?? 0;
                        const free = orderSummary.freeByCombo[c.key] ?? 0;
                        return (
                          <li key={c.key} className="flex items-baseline justify-between gap-3 py-2">
                            <span className="font-['Fenomen_Sans'] text-[14px] text-[#001161] min-w-0">
                              <span className="font-bold tabular-nums">{`${qty}×`}</span>
                              {` ${c.label}`}
                            </span>
                            {free > 0 && (
                              <span className="shrink-0 text-[13px] font-semibold text-emerald-700">{`z toho ${free} zdarma`}</span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  <div className={`grid grid-cols-2 gap-2.5 mb-4 ${freeEveryN > 0 ? 'sm:grid-cols-3' : ''}`}>
                    <div className="rounded-[18px] bg-[#f8f9fc] px-4 py-3">
                      <p className="text-[11px] uppercase tracking-wide text-[#001161]/45 font-bold m-0">Celkem balíčků</p>
                      <p className="font-['Fenomen_Sans'] text-[28px] font-bold text-[#001161] tabular-nums leading-tight m-0">
                        {orderSummary.totalSets}
                      </p>
                    </div>
                    {freeEveryN > 0 && (
                    <div className={`rounded-[18px] px-4 py-3 ${orderSummary.freeSets > 0 ? 'bg-emerald-50 border border-emerald-200/80' : 'bg-[#f8f9fc]'}`}>
                      <p className="text-[11px] uppercase tracking-wide text-[#065f46]/80 font-bold m-0">Z toho zdarma</p>
                      <p className={`font-['Fenomen_Sans'] text-[28px] font-bold tabular-nums leading-tight m-0 ${orderSummary.freeSets > 0 ? 'text-emerald-800' : 'text-[#001161]/30'}`}>
                        {orderSummary.freeSets}
                      </p>
                    </div>
                    )}
                    <div className={`${freeEveryN > 0 ? 'col-span-2 sm:col-span-1' : ''} rounded-[18px] bg-[#001161] px-4 py-3 text-white`}>
                      <p className="text-[11px] uppercase tracking-wide text-white/60 font-bold m-0">K úhradě</p>
                      <p className="font-['Fenomen_Sans'] text-[24px] font-bold tabular-nums leading-tight m-0 whitespace-nowrap">
                        {formatKc(orderSummary.payHaler)}
                      </p>
                      {orderSummary.paidSets > 0 && (
                        <p className="text-[12px] text-white/65 m-0">{`${orderSummary.paidSets} × ${formatKc(bundle.bundlePriceHaler || 0)}`}</p>
                      )}
                    </div>
                  </div>

                  {orderSummary.catalogHaler > orderSummary.payHaler && orderSummary.totalSets > 0 && (
                    <p className="text-[14px] text-emerald-700 font-semibold m-0 mb-3">
                      {`Ušetříte ${formatKc(orderSummary.catalogHaler - orderSummary.payHaler)} oproti katalogovým cenám.`}
                    </p>
                  )}

                  {freeEveryN > 0 && (
                    <p className="flex items-start gap-2 rounded-[14px] bg-[#fff4e5] border border-[#f5c97a]/60 px-3.5 py-2.5 text-[14px] text-[#7a4a00] m-0 mb-4">
                      <Gift className="w-4 h-4 mt-0.5 shrink-0" aria-hidden />
                      <span>{freeHintText(orderSummary.totalSets, orderSummary.freeSets, freeEveryN)}</span>
                    </p>
                  )}

                  {cartOrder && cartOrder.totalSets > 0 && !countsMatchCart && (
                    <p className="text-[13px] text-[#001161]/60 m-0 mb-3">
                      {`V košíku teď máte ${balickyText(cartOrder.totalSets)}. Uložením je nahradíte tímto výběrem.`}
                    </p>
                  )}

                  {cartOrder && cartOrder.totalSets > 0 && countsMatchCart && (
                    <p className="flex items-center gap-1.5 text-[14px] font-semibold text-emerald-700 m-0 mb-3">
                      <Check className="w-4 h-4" aria-hidden />
                      {savedFlash ? 'Uloženo v košíku.' : 'Tento výběr už máte v košíku.'}
                    </p>
                  )}

                  {cartOrder && cartOrder.totalSets > 0 && countsMatchCart ? (
                    <button
                      type="button"
                      onClick={openCart}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[16px] border-2 border-[#001161] bg-white text-[#001161] font-['Fenomen_Sans'] text-[15px] font-bold cursor-pointer hover:bg-[#f3f6ff]"
                    >
                      <ShoppingCart className="w-4 h-4" />
                      Otevřít košík
                    </button>
                  ) : orderSummary.totalSets === 0 && cartOrder?.hasLines ? (
                    <button
                      type="button"
                      onClick={handleAddBundle}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[16px] border-2 border-red-200 bg-white text-red-700 font-['Fenomen_Sans'] text-[15px] font-bold cursor-pointer hover:bg-red-50"
                    >
                      Odebrat balíček z košíku
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!ready || adding || orderSummary.totalSets === 0}
                      onClick={handleAddBundle}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[16px] bg-[#001161] hover:bg-[#000a3d] disabled:opacity-50 disabled:cursor-not-allowed text-white font-['Fenomen_Sans'] text-[15px] font-bold transition-all cursor-pointer shadow-[0_8px_24px_rgba(0,17,97,0.2)]"
                    >
                      {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShoppingCart className="w-4 h-4" />}
                      {cartOrder && cartOrder.totalSets > 0
                        ? 'Uložit změny v košíku'
                        : orderSummary.totalSets > 1
                          ? `Přidat ${balickyText(orderSummary.totalSets)} do košíku`
                          : 'Přidat balíček do košíku'}
                    </button>
                  )}
                </section>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
