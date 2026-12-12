import { useState } from 'react';
import { Link } from 'react-router';
import { ChevronDown, Pencil, Trash2 } from 'lucide-react';
import type { CartItem } from '../../contexts/CartContext';
import {
  bundleInstanceBase,
  isFreeBundleInstanceId,
} from '../../../supabase/functions/_shared/bundle-choices.ts';
import { BookCoverThumb } from './BookCoverThumb';

/**
 * Košík: řádky jedné objednávky balíčku (všechny instance se stejným základem id) se zobrazí
 * jako jeden blok s počtem balíčků a cenou (T-512). Počty po řádcích měnit nejde — sada by se
 * rozbila a server by objednávku odmítl; úprava vede zpět na stránku balíčku.
 */

export type CartBundleVariantSummary = { label: string; sets: number; free: number };

export type CartDisplayEntry =
  | { kind: 'item'; key: string; item: CartItem }
  | {
    kind: 'bundle';
    key: string;
    bundleId: string;
    title: string;
    /** Libovolné id instance z objednávky — pro `removeBundleOrder`. */
    instanceId: string;
    lines: CartItem[];
    /** Počet balíčků (u akce po kusech počet kusů). */
    sets: number;
    freeSets: number;
    /** Každá instance má jediný řádek → akce po kusech (10+1), ne sady. */
    pieceMode: boolean;
    totalHaler: number;
    variants: CartBundleVariantSummary[];
    content: Array<{ productId: string; productName: string; quantity: number; imageUrl?: string }>;
  };

export function groupCartItemsForDisplay(
  items: readonly CartItem[],
  lineKey: (item: CartItem) => string,
): CartDisplayEntry[] {
  const out: CartDisplayEntry[] = [];
  const groups = new Map<string, CartItem[]>();
  for (const item of items) {
    if (!item.bundleId || !item.bundleInstanceId) {
      out.push({ kind: 'item', key: lineKey(item), item });
      continue;
    }
    const key = `bundle::${item.bundleId}::${bundleInstanceBase(item.bundleInstanceId)}`;
    const existing = groups.get(key);
    if (existing) {
      existing.push(item);
      continue;
    }
    groups.set(key, [item]);
    /** Pořadí v košíku podle prvního řádku skupiny; obsah doplníme níže. */
    out.push({ kind: 'item', key, item });
  }

  return out.map((entry) => {
    const lines = groups.get(entry.key);
    if (!lines) return entry;
    const byInstance = new Map<string, CartItem[]>();
    for (const l of lines) {
      const arr = byInstance.get(l.bundleInstanceId!) ?? [];
      arr.push(l);
      byInstance.set(l.bundleInstanceId!, arr);
    }
    let sets = 0;
    let freeSets = 0;
    const variants = new Map<string, CartBundleVariantSummary>();
    for (const [instanceId, instLines] of byInstance) {
      const k = Math.min(...instLines.map((l) => l.quantity));
      const free = isFreeBundleInstanceId(instanceId);
      sets += k;
      if (free) freeSets += k;
      const label = instLines[0]?.bundleVariantLabel?.trim() || '';
      if (label) {
        const v = variants.get(label) ?? { label, sets: 0, free: 0 };
        v.sets += k;
        if (free) v.free += k;
        variants.set(label, v);
      }
    }
    const pieceMode = [...byInstance.values()].every((l) => l.length === 1);
    const content = new Map<string, { productId: string; productName: string; quantity: number; imageUrl?: string }>();
    for (const l of lines) {
      const c = content.get(l.productId) ?? { productId: l.productId, productName: l.productName, quantity: 0, imageUrl: l.imageUrl };
      c.quantity += l.quantity;
      content.set(l.productId, c);
    }
    return {
      kind: 'bundle' as const,
      key: entry.key,
      bundleId: String(lines[0].bundleId),
      title: lines[0].bundleTitle || 'Balíček',
      instanceId: String(lines[0].bundleInstanceId),
      lines,
      sets,
      freeSets,
      pieceMode,
      totalHaler: lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0),
      variants: [...variants.values()],
      content: [...content.values()],
    };
  });
}

function balickyText(n: number): string {
  if (n === 1) return '1 balíček';
  if (n >= 2 && n <= 4) return `${n} balíčky`;
  return `${n} balíčků`;
}

function formatPrice(amountInHaler: number): string {
  return `${(amountInHaler / 100).toLocaleString('cs-CZ', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} Kč`;
}

export function BundleCartGroup({
  entry,
  variant,
  onRemove,
  onEdit,
}: {
  entry: Extract<CartDisplayEntry, { kind: 'bundle' }>;
  variant: 'drawer' | 'page';
  onRemove: () => void;
  /** Volitelně (např. zavřít košík) před přechodem na stránku balíčku. */
  onEdit?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const page = variant === 'page';
  const countLabel = entry.pieceMode ? `${entry.sets} ks` : balickyText(entry.sets);
  const cover = entry.lines.find((l) => l.imageUrl)?.imageUrl;

  return (
    <div
      className={page
        ? 'rounded-[18px] border border-[#001161]/12 bg-[#f8f9fc] p-3 sm:p-4'
        : 'py-3 border-b border-[#001161]/6 last:border-none'}
    >
      <div className="flex items-start gap-2.5 sm:gap-3">
        <BookCoverThumb imageUrl={cover} alt={entry.title} size={page ? 'md' : 'sm'} />
        <div className="flex-1 min-w-0">
          <p className={`font-['Fenomen_Sans',sans-serif] uppercase tracking-wide text-[#001161]/40 font-bold ${page ? 'text-[11px]' : 'text-[9px]'}`}>
            Balíček
          </p>
          <p className={`font-['Fenomen_Sans',sans-serif] font-bold text-[#001161] leading-snug ${page ? 'text-[16px]' : 'text-[13px]'}`}>
            {entry.title}
          </p>
          <p className={`font-['Fenomen_Sans',sans-serif] text-[#001161]/65 mt-0.5 ${page ? 'text-[14px]' : 'text-[12px]'}`}>
            <span className="font-bold text-[#001161]">{countLabel}</span>
            {entry.freeSets > 0 && (
              <span className="text-emerald-700 font-semibold">
                {entry.pieceMode ? ` · z toho ${entry.freeSets} ks zdarma` : ` · z toho ${entry.freeSets} zdarma`}
              </span>
            )}
          </p>
          {entry.variants.length > 0 && (
            <ul className={`list-none p-0 m-0 mt-1 ${page ? 'text-[13px]' : 'text-[11px]'} text-[#001161]/60 font-['Fenomen_Sans',sans-serif]`}>
              {entry.variants.map((v) => (
                <li key={v.label}>{`${v.sets}× ${v.label}`}</li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
            <div className="flex items-center gap-1">
              <Link
                to={`/balicek/${encodeURIComponent(entry.bundleId)}`}
                onClick={onEdit}
                className={`inline-flex items-center gap-1 rounded-[10px] bg-white border border-[#001161]/12 px-2.5 font-['Fenomen_Sans',sans-serif] font-bold text-[#001161] no-underline hover:bg-[#eef2ff] ${page ? 'h-8 text-[13px]' : 'h-7 text-[11px]'}`}
              >
                <Pencil className="w-3 h-3" />
                Upravit
              </Link>
              <button
                type="button"
                onClick={onRemove}
                className={`flex items-center justify-center rounded-[10px] text-[#001161]/35 hover:text-red-600 hover:bg-red-50 transition-all cursor-pointer ${page ? 'w-8 h-8' : 'w-7 h-7'}`}
                aria-label={`Odebrat balíček ${entry.title} z košíku`}
              >
                <Trash2 className={page ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
              </button>
            </div>
            <span className={`font-['Fenomen_Sans',sans-serif] font-bold text-[#001161] ${page ? 'text-[15px]' : 'text-[12px]'}`}>
              {formatPrice(entry.totalHaler)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className={`mt-1.5 inline-flex items-center gap-1 font-['Fenomen_Sans',sans-serif] text-[#001161]/55 hover:text-[#001161] cursor-pointer ${page ? 'text-[13px]' : 'text-[11px]'}`}
          >
            {open ? 'Skrýt obsah' : 'Zobrazit obsah'}
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
          {open && (
            <ul className={`list-none p-0 m-0 mt-1.5 space-y-0.5 font-['Fenomen_Sans',sans-serif] text-[#001161]/70 ${page ? 'text-[13px]' : 'text-[11px]'}`}>
              {entry.content.map((c) => (
                <li key={c.productId} className="flex gap-1.5">
                  <span className="font-bold tabular-nums shrink-0">{`${c.quantity}×`}</span>
                  <span className="min-w-0">{c.productName}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
