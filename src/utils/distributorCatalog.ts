/**
 * Sortiment pro distributorské objednávky (neveřejná stránka `/distributor/objednavka`).
 *
 * Sdílí frontend i Edge handler `POST …/distributor/orders`, aby nabídka na stránce
 * a validace na serveru nemohly rozejít.
 */

/** Digitální přístupy a licence se prodávají jen předplatným — distributor je neobjednává. */
export function isDistributorOrderableProduct(product: any): boolean {
  if (product?.unpublished === true) return false;
  const type = String(product?.type || '').trim().toLowerCase();
  return type !== 'online' && type !== 'license';
}

export type DistributorVariant = {
  id: string;
  label: string;
  price?: unknown;
  priceAmount?: unknown;
  shoptetId?: string;
};

/**
 * Formáty, mezi kterými distributor volí (plakáty: Střední A2 / Velký A1 / Extra velký B0).
 * Merch s jedinou variantou (např. žákovská knížka „Základní“) volbu nemá → prázdné pole.
 */
export function distributorVariantOptions(product: any): DistributorVariant[] {
  if (String(product?.type || '').trim().toLowerCase() !== 'merch') return [];
  const raw = Array.isArray(product?.merchVariants) ? product.merchVariants : [];
  const options: DistributorVariant[] = [];
  for (const v of raw) {
    const id = String(v?.id || '').trim();
    const label = String(v?.label || '').trim();
    if (!id || !label) continue;
    options.push({ id, label, price: v?.price, priceAmount: v?.priceAmount, shoptetId: v?.shoptetId });
  }
  return options.length > 1 ? options : [];
}

/** Popisek formátu pro zobrazení a název položky (v datech Shoptetu je „(BO)“ s písmenem O). */
export function distributorVariantLabel(label: string): string {
  return String(label || '').replace(/\(BO\)/g, '(B0)').trim();
}

/** Klíč řádku objednávky: produkt, u plakátů produkt + formát. */
export function distributorLineKey(productId: string, variantId?: string): string {
  return variantId ? `${productId}::${variantId}` : productId;
}

export function parseDistributorLineKey(key: string): { productId: string; variantId: string } {
  const at = key.indexOf('::');
  if (at < 0) return { productId: key, variantId: '' };
  return { productId: key.slice(0, at), variantId: key.slice(at + 2) };
}
