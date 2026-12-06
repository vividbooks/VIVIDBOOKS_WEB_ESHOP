import { resolveAllowedOrigin } from '../_shared/cors.ts';
import { callBasecomSetOrderStatus } from '../_shared/basecom-set-order-status.ts';
import {
  buildExistingBaseOrderLookupParams,
  findExistingBaseOrderId,
  type BaseOrderLookupRow,
} from '../_shared/basecom-find-existing-order.ts';
import postgres from 'npm:postgres';
import { idokladSdkHeaders, idokladSdkPostJsonHeaders } from '../_shared/idoklad-sdk-headers.ts';
import { sendOrderEmail, type OrderEmailType } from '../_shared/order-email.ts';
import { openOrUpdateOrderAlert, upsertWorkflowStep } from '../_shared/order-monitoring.ts';
import { prepareBasecomContact } from '../_shared/basecom-contact-check.ts';
import { trimCompanyNameForBase } from '../_shared/base-company-name.ts';
import { enrichCzechAddressParts, normalizeCzechZip } from '../_shared/czech-address-enrichment.ts';
import { hasSeparateDeliveryAddress } from '../_shared/checkout-delivery-address.ts';
import { reconcileWonCandidates, reconciliationCutoff, type WonCandidate } from '../_shared/pipedrive-won-reconcile.ts';

type ExportQueueRow = {
  id: string;
  order_id: string;
  service: string;
  retry_count: number;
  max_retries: number;
  payload: {
    emailType?: OrderEmailType;
  } | null;
};

type OrderRow = {
  id: string;
  order_number: string;
  status: string;
  payment_status: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string | null;
  school_name: string | null;
  ico: string | null;
  street: string | null;
  city: string | null;
  zip: string | null;
  shipping_method: string;
  shipping_price: number;
  pickup_point_id: string | null;
  pickup_point_name: string | null;
  /** Jiná doručovací adresa z pokladny — NULL = doručit na fakturační (`street`/`city`/`zip`). */
  delivery_recipient_name: string | null;
  delivery_street: string | null;
  delivery_city: string | null;
  delivery_zip: string | null;
  payment_method: string;
  note: string | null;
  created_at: string;
  invoice_status: string | null;
  pipedrive_deal_id: string | null;
  /** ID objednávky v Base, pokud už export proběhl (pojistka proti dvojímu založení). */
  basecom_order_id: string | null;
  school_inquiry: unknown | null;
  stripe_payment_intent_id: string | null;
};

type OrderItemRow = {
  product_id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
};

type CatalogProduct = {
  id: string;
  name?: string;
  isbn?: string | null;
  shoptetId?: string | null;
  basecomProductId?: string | null;
  basecomSku?: string | null;
  metadata?: {
    isbn?: string | null;
    ean?: string | null;
  } | null;
};

type BaseInventoryProduct = {
  productId: string;
  name: string;
  sku: string;
  ean: string;
};

type BasecomResponse = {
  status?: string;
  order_id?: number | string;
  /** Některé odpovědi / proxy mohou vnořovat payload. */
  data?: { order_id?: number | string; OrderId?: number | string };
  OrderId?: number | string;
  error_message?: string;
  warnings?: unknown;
};

/** BaseLinker `addOrder` vrací `order_id` (číslo nebo řetězec); tolerujeme vnoření a alternativní klíče. */
function extractBaseLinkerOrderId(raw: Record<string, unknown>): string | null {
  const fromObj = (o: Record<string, unknown>): unknown =>
    o.order_id ?? o.OrderId ?? o.orderId;
  let v: unknown = fromObj(raw);
  const nested = raw.data;
  if ((v == null || v === '') && nested && typeof nested === 'object' && !Array.isArray(nested)) {
    v = fromObj(nested as Record<string, unknown>);
  }
  if (v == null || v === '') return null;
  if (typeof v === 'number' && Number.isFinite(v)) {
    const n = Math.trunc(v);
    return n > 0 ? String(n) : null;
  }
  if (typeof v === 'string') {
    const t = v.trim();
    return /^\d+$/.test(t) ? t : null;
  }
  return null;
}

/** Zapíše Base ID do JSON `orders.note` (stejně jako u Pipedrive metadat), textovou poznámku nemění. */
function tryMergeBasecomOrderIdIntoOrderNote(note: string | null, basecomOrderId: string): string | null {
  const id = String(basecomOrderId || '').trim();
  if (!id) return null;
  const trimmed = String(note || '').trim();
  if (!trimmed) {
    return JSON.stringify({ basecomOrderId: id });
  }
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const o = parsed as Record<string, unknown>;
      o.basecomOrderId = id;
      const s = JSON.stringify(o);
      return s.length > 12000 ? s.slice(0, 12000) : s;
    }
  } catch {
    /* poznámka není JSON objekt */
  }
  return null;
}

type IdokladTokenResponse = {
  access_token?: string;
  expires_in?: number;
};

type IdokladInvoiceResponse = {
  Id?: number | string;
  DocumentNumber?: string;
  data?: {
    Id?: number | string;
    DocumentNumber?: string;
  };
  Data?: {
    Id?: number | string;
    DocumentNumber?: string;
  };
};

const corsHeaders = (origin: string | null) => ({
  'Access-Control-Allow-Origin': resolveAllowedOrigin(origin),
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
});

const cronSecret = Deno.env.get('PROCESS_EXPORT_QUEUE_CRON_SECRET')?.trim();

function isAuthorizedCronRequest(req: Request) {
  if (!cronSecret) return true;
  const secretHeader = req.headers.get('x-cron-secret')?.trim();
  const secretQuery = new URL(req.url).searchParams.get('cronSecret')?.trim();
  return secretHeader === cronSecret || secretQuery === cronSecret;
}

function idokladEnvInt(name: string, fallback: number): number {
  const raw = (Deno.env.get(name) || '').trim();
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : fallback;
}

function idokladEnvBool(name: string, fallback: boolean): boolean {
  const raw = (Deno.env.get(name) || '').trim().toLowerCase();
  if (!raw) return fallback;
  if (raw === '0' || raw === 'false' || raw === 'no') return false;
  if (raw === '1' || raw === 'true' || raw === 'yes') return true;
  return fallback;
}

/** `DocumentType.IssuedInvoice` v iDoklad API — jen tyto řady jdou na `POST IssuedInvoices`. */
const IDOKLAD_DOC_TYPE_ISSUED_INVOICE = 0;

function normalizeIdokladSequenceName(s: string): string {
  return s.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Formát čísla dokladu v iDokladu (pole `NumberFormat` u řady) — výchozí výběr řady bez křehkého párování podle názvu. */
const IDOKLAD_ISSUED_INVOICE_NUMBER_FORMAT = '07{RR}{NNNN}';

/** Cache na běh instance (jméno → ID), ať se seznam nečte u každé faktury. */
let idokladNumericSequenceNameCache: { name: string; id: number } | null = null;
/** Cache pro výchozí řadu podle `NumberFormat`. */
let idokladNumericSequenceFormatCache: { format: string; id: number } | null = null;

function parseNumericSequencesItems(body: Record<string, unknown>): unknown[] {
  const dataBlock = (body.Data ?? body.data) as Record<string, unknown> | undefined;
  const items = dataBlock?.Items ?? dataBlock?.items ?? body.Items ?? body.items;
  return Array.isArray(items) ? items : [];
}

/** Primárně `IDOKLAD_NUMERIC_SEQUENCE_ID`, jinak `IDOKLAD_NUMERIC_SEQUENCE_NAME`, jinak řada s `NumberFormat` = `07{RR}{NNNN}`. Vrací i token po případném refreshi (401). */
async function resolveIdokladNumericSequenceId(
  tokenIn: string,
): Promise<{ numericSequenceId: number | undefined; token: string }> {
  let token = tokenIn;
  const idRaw = (Deno.env.get('IDOKLAD_NUMERIC_SEQUENCE_ID') || '').trim();
  if (idRaw) {
    const n = Number.parseInt(idRaw, 10);
    return {
      numericSequenceId: Number.isFinite(n) ? n : undefined,
      token,
    };
  }
  const nameRaw = (Deno.env.get('IDOKLAD_NUMERIC_SEQUENCE_NAME') || '').trim();
  const targetFormat = IDOKLAD_ISSUED_INVOICE_NUMBER_FORMAT.trim();

  if (nameRaw) {
    const cachedSeq = idokladNumericSequenceNameCache;
    if (cachedSeq && cachedSeq.name === nameRaw) {
      return { numericSequenceId: cachedSeq.id, token };
    }
  } else {
    const cachedFmt = idokladNumericSequenceFormatCache;
    if (cachedFmt && cachedFmt.format === targetFormat) {
      return { numericSequenceId: cachedFmt.id, token };
    }
  }

  const targetNorm = nameRaw ? normalizeIdokladSequenceName(nameRaw) : '';
  const matches: Array<{ id: number; year: number }> = [];
  let page = 1;
  const pageSize = 100;

  while (page <= 100) {
    const url = new URL('https://api.idoklad.cz/v3/NumericSequences');
    url.searchParams.set('page', String(page));
    url.searchParams.set('pageSize', String(pageSize));

    let res = await fetch(url.toString(), {
      headers: idokladSdkHeaders(token),
    });
    if (res.status === 401) {
      token = await getIdokladAccessToken(true);
      res = await fetch(url.toString(), {
        headers: idokladSdkHeaders(token),
      });
    }

    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      throw new Error(
        `iDoklad NumericSequences HTTP ${res.status}: ${JSON.stringify(body).slice(0, 400)}`,
      );
    }

    const items = parseNumericSequencesItems(body);
    for (const raw of items) {
      const row = raw as Record<string, unknown>;
      const docType = Number(row.DocumentType ?? row.documentType ?? -1);
      if (docType !== IDOKLAD_DOC_TYPE_ISSUED_INVOICE) continue;
      const id = Number(row.Id ?? row.id);
      const year = Number(row.Year ?? row.year ?? 0);
      if (!Number.isFinite(id)) continue;

      if (nameRaw) {
        const name = String(row.Name ?? row.name ?? '');
        if (normalizeIdokladSequenceName(name) !== targetNorm) continue;
      } else {
        const numberFormat = String(row.NumberFormat ?? row.numberFormat ?? '').trim();
        if (numberFormat !== targetFormat) continue;
      }

      matches.push({ id, year: Number.isFinite(year) ? year : 0 });
    }

    const dataBlock = (body.Data ?? body.data) as Record<string, unknown> | undefined;
    const totalPages = Number(dataBlock?.TotalPages ?? dataBlock?.totalPages ?? 1);
    if (items.length < pageSize || page >= totalPages) break;
    page += 1;
  }

  if (matches.length === 0) {
    const hint = nameRaw
      ? `název „${nameRaw}“`
      : `NumberFormat „${targetFormat}“`;
    throw new Error(
      `iDoklad: číselná řada pro vydané faktury nenalezena (${hint}). Ověřte Nastavení → Číselné řady.`,
    );
  }

  const y = new Date().getFullYear();
  const chosen = matches.find((m) => m.year === y)
    ?? [...matches].sort((a, b) => b.year - a.year)[0];

  if (nameRaw) {
    idokladNumericSequenceNameCache = { name: nameRaw, id: chosen.id };
  } else {
    idokladNumericSequenceFormatCache = { format: targetFormat, id: chosen.id };
  }
  return { numericSequenceId: chosen.id, token };
}

/** Hodnoty dle [iDoklad API v3](https://api.idoklad.cz/Help/v3/cs/index.html) / nastavení účtu — lze přepsat secrety. */
/**
 * ID způsobu úhrady v iDokladu (Nastavení → Způsoby úhrady). Výchozí `3` často odpovídá hotovosti —
 * pro Stripe platby kartou nastavte `IDOKLAD_PAYMENT_OPTION_ID_CARD` na ID „karta / online“ z iDokladu.
 */
function resolveIdokladPaymentOptionId(order: { payment_method: string }): number {
  const fallback = idokladEnvInt(
    'IDOKLAD_PAYMENT_OPTION_ID',
    idokladEnvInt('IDOKLAD_PAYMENT_TYPE_ID', 3),
  );
  const cardLike = ['card', 'apple_pay', 'google_pay'].includes(order.payment_method);
  if (cardLike) {
    const raw = (Deno.env.get('IDOKLAD_PAYMENT_OPTION_ID_CARD') || '').trim();
    if (raw) {
      const n = Number.parseInt(raw, 10);
      if (Number.isInteger(n)) return n;
    }
    return fallback;
  }
  if (order.payment_method === 'transfer') {
    const raw = (Deno.env.get('IDOKLAD_PAYMENT_OPTION_ID_TRANSFER') || '').trim();
    if (raw) {
      const n = Number.parseInt(raw, 10);
      if (Number.isInteger(n)) return n;
    }
  }
  return fallback;
}

function getIdokladNumericSettings() {
  return {
    countryIdCz: idokladEnvInt('IDOKLAD_COUNTRY_ID', 2),
    /** Na faktuře je `PaymentOptionId` (Způsob úhrady), ne starší `PaymentTypeId`. Fallback na `IDOKLAD_PAYMENT_TYPE_ID` kvůli existujícím secretům. */
    paymentOptionId: idokladEnvInt(
      'IDOKLAD_PAYMENT_OPTION_ID',
      idokladEnvInt('IDOKLAD_PAYMENT_TYPE_ID', 3),
    ),
    currencyIdCzk: idokladEnvInt('IDOKLAD_CURRENCY_ID', 1),
    priceTypeWithVat: idokladEnvInt('IDOKLAD_PRICE_TYPE_WITH_VAT', 1),
    vatRateReduced: idokladEnvInt('IDOKLAD_VAT_RATE_REDUCED', 2),
    vatRateStandard: idokladEnvInt('IDOKLAD_VAT_RATE_STANDARD', 1),
    /** VatRateType Zero (0 % DPH) — viz enum iDoklad API (typicky 2). Doprava u e‑shop objednávek. */
    vatRateZero: idokladEnvInt('IDOKLAD_VAT_RATE_ZERO', 2),
    /** „Zahrnout do DP“ — u faktury je povinné `IsIncomeTax`. */
    isIncomeTax: idokladEnvBool('IDOKLAD_IS_INCOME_TAX', true),
  };
}

/** E‑shop (karta / PI): u dopravy 0 % DPH; převod / inbound bez PI ponechá standardní sazbu na dopravě. */
function isEshopOrderForIdokladZeroShippingVat(order: Pick<OrderRow, 'payment_method' | 'stripe_payment_intent_id'>): boolean {
  const cardLike = ['card', 'apple_pay', 'google_pay'].includes(order.payment_method);
  const hasPi = Boolean(String(order.stripe_payment_intent_id || '').trim());
  return cardLike || hasPi;
}

function idokladSendInvoiceEmailEnabled(): boolean {
  const v = (Deno.env.get('IDOKLAD_SEND_INVOICE_EMAIL') || '').trim().toLowerCase();
  return v === '1' || v === 'true' || v === 'yes';
}

/**
 * Odeslání vydané faktury odberateli e‑mailem z iDokladu (API v3).
 * Neháže — faktura už existuje; při chybě jen log.
 */
async function idokladSendIssuedInvoiceToPurchaser(
  tokenIn: string,
  invoiceNumericId: string,
): Promise<string> {
  if (!idokladSendInvoiceEmailEnabled()) return tokenIn;
  let token = tokenIn;
  const id = invoiceNumericId.trim();
  if (!id) return token;

  const url = new URL(`https://api.idoklad.cz/v3/IssuedInvoices/${encodeURIComponent(id)}/Send`);
  /** SendAs: typicky e‑mail s přílohou PDF (hodnota dle číselníku iDoklad). */
  const body = JSON.stringify({
    SendAs: idokladEnvInt('IDOKLAD_SEND_INVOICE_SEND_AS', 1),
  });

  let res = await fetch(url.toString(), {
    method: 'POST',
    headers: idokladSdkPostJsonHeaders(token),
    body,
  });
  if (res.status === 401) {
    token = await getIdokladAccessToken(true);
    res = await fetch(url.toString(), {
      method: 'POST',
      headers: idokladSdkPostJsonHeaders(token),
      body,
    });
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    console.error(
      `[iDoklad] IssuedInvoices/Send failed HTTP ${res.status} id=${id}: ${text.slice(0, 500)}`,
    );
    return token;
  }
  console.log(`[iDoklad] IssuedInvoices/Send OK id=${id}`);
  return token;
}

let idokladAccessTokenCache: { token: string; expiresAt: number } | null = null;

function jsonResponse(req: Request, body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(req.headers.get('origin')),
      'Content-Type': 'application/json',
    },
  });
}

function getDatabaseUrl() {
  return Deno.env.get('DATABASE_URL') || Deno.env.get('SUPABASE_DB_URL') || '';
}

function amountInCzk(valueInHaler: number) {
  return Number((valueInHaler / 100).toFixed(2));
}

function toIsoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function paymentMethodLabel(method: string) {
  switch (method) {
    case 'card':
      return 'Platba kartou';
    case 'apple_pay':
      return 'Apple Pay';
    case 'google_pay':
      return 'Google Pay';
    case 'transfer':
      return 'Bankovní převod';
    default:
      return 'Platba kartou';
  }
}

function deliveryMethodLabel(method: string) {
  switch (method) {
    case 'dpd':
      return 'DPD';
    case 'zasilkovna':
      return 'Zásilkovna';
    case 'gls':
      return 'GLS';
    case 'ppl':
      return 'PPL';
    default:
      return method;
  }
}

async function loadCatalogProductMap() {
  const supabaseUrl = (Deno.env.get('SUPABASE_URL') || '').trim();
  if (!supabaseUrl) return new Map<string, CatalogProduct>();

  const functionKey = (
    Deno.env.get('PROJECT_PUBLIC_ANON_KEY')
    || Deno.env.get('PUBLIC_ANON_KEY')
    || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    || Deno.env.get('SUPABASE_ANON_KEY')
    || ''
  ).trim();
  const response = await fetch(`${supabaseUrl}/functions/v1/make-server-93a20b6f/products`, {
    headers: {
      ...(functionKey ? { Authorization: `Bearer ${functionKey}`, apikey: functionKey } : {}),
    },
  });

  if (!response.ok) {
    console.warn(`[process-export-queue] Product catalog fetch failed with HTTP ${response.status}. Falling back to order data.`);
    return new Map<string, CatalogProduct>();
  }

  const data = await response.json().catch(() => ({ products: [] }));
  const products = Array.isArray(data?.products) ? data.products as CatalogProduct[] : [];
  return new Map(products.map((product) => [product.id, product]));
}

function chooseBasecomSku(product: CatalogProduct | undefined, orderItem: OrderItemRow) {
  const candidates = [
    product?.shoptetId,
    product?.basecomSku,
    product?.isbn,
    product?.metadata?.isbn,
    product?.metadata?.ean,
    orderItem.product_id,
  ];
  const picked = candidates.find((value) => typeof value === 'string' && value.trim().length > 0);
  return String(picked || orderItem.product_id).trim();
}

function chooseBasecomProductId(product: CatalogProduct | undefined, orderItem: OrderItemRow) {
  const candidates = [
    product?.basecomProductId,
    product?.shoptetId,
    orderItem.product_id,
  ];
  const picked = candidates.find((value) => typeof value === 'string' && value.trim().length > 0);
  return String(picked || orderItem.product_id).trim();
}

function normalizeLoose(value: string | null | undefined) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '')
    .trim();
}

async function callBasecomApi(apiToken: string, method: string, parameters: Record<string, unknown>) {
  const body = new URLSearchParams({
    method,
    parameters: JSON.stringify(parameters),
  });

  const response = await fetch('https://api.baselinker.com/connector.php', {
    method: 'POST',
    headers: {
      'X-BLToken': apiToken,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`Base.com ${method} HTTP ${response.status}`);
  }
  if (data?.status !== 'SUCCESS') {
    throw new Error(`Base.com ${method} failed: ${data?.error_message || JSON.stringify(data)}`);
  }
  return data as Record<string, unknown>;
}

async function loadBaseInventoryMap(apiToken: string) {
  const inventoriesResponse = await callBasecomApi(apiToken, 'getInventories', {});
  const inventories = Array.isArray(inventoriesResponse.inventories) ? inventoriesResponse.inventories as Record<string, unknown>[] : [];
  const firstInventory = inventories[0];
  if (!firstInventory) {
    return {
      inventoryId: null as number | null,
      warehouseId: null as number | null,
      products: [] as BaseInventoryProduct[],
    };
  }

  const inventoryId = Number(firstInventory.inventory_id);
  const warehouses = Array.isArray(firstInventory.warehouses) ? firstInventory.warehouses as string[] : [];
  const defaultWarehouse = typeof firstInventory.default_warehouse === 'string' ? firstInventory.default_warehouse : warehouses[0] || '';
  const warehouseId = Number(String(defaultWarehouse).replace(/^bl_/, '')) || null;

  const listResponse = await callBasecomApi(apiToken, 'getInventoryProductsList', { inventory_id: inventoryId });
  const rawProducts = listResponse.products && typeof listResponse.products === 'object'
    ? listResponse.products as Record<string, Record<string, unknown>>
    : {};

  const products = Object.entries(rawProducts).map(([productId, product]) => ({
    productId,
    name: String(product.name || ''),
    sku: String(product.sku || ''),
    ean: String(product.ean || ''),
  }));

  return { inventoryId, warehouseId, products };
}

function matchBaseInventoryProduct(
  catalogProduct: CatalogProduct | undefined,
  orderItem: OrderItemRow,
  inventoryProducts: BaseInventoryProduct[],
) {
  const explicitBaseIdNorm = normalizeLoose(catalogProduct?.basecomProductId);
  const lookupIdNorm = normalizeLoose(catalogProduct?.shoptetId);
  const eanNorm = normalizeLoose(catalogProduct?.metadata?.ean);
  const isbnNorm = normalizeLoose(catalogProduct?.isbn || catalogProduct?.metadata?.isbn);
  const nameNorm = normalizeLoose(catalogProduct?.name || orderItem.product_name);

  let matched = inventoryProducts.find((item) =>
    explicitBaseIdNorm && normalizeLoose(item.productId) === explicitBaseIdNorm
  );

  if (!matched) {
    matched = inventoryProducts.find((item) =>
    lookupIdNorm && (
      normalizeLoose(item.productId) === lookupIdNorm ||
      normalizeLoose(item.sku) === lookupIdNorm ||
      normalizeLoose(item.ean) === lookupIdNorm
    )
    );
  }

  if (!matched && (eanNorm || isbnNorm)) {
    matched = inventoryProducts.find((item) => {
      const itemEan = normalizeLoose(item.ean);
      const itemSku = normalizeLoose(item.sku);
      return Boolean(eanNorm && (itemEan === eanNorm || itemSku === eanNorm))
        || Boolean(isbnNorm && (itemEan === isbnNorm || itemSku === isbnNorm));
    });
  }

  if (!matched && nameNorm) {
    matched = inventoryProducts.find((item) => normalizeLoose(item.name) === nameNorm);
  }

  return matched || null;
}

function checkoutSchoolInquiryIsPresent(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.keys(value as Record<string, unknown>).length > 0;
}

/** Objednávka ze školního formuláře na webu (/objednat), ne z importu Pipedrivu. */
function isSchoolSelfServiceEshopOrder(row: Pick<OrderRow, 'pipedrive_deal_id' | 'school_inquiry' | 'note'>): boolean {
  const pd = String(row.pipedrive_deal_id || '').trim();
  if (pd.length > 0) return false;
  if (checkoutSchoolInquiryIsPresent(row.school_inquiry)) return true;
  const note = row.note?.trim();
  if (!note) return false;
  try {
    const parsed = JSON.parse(note) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return false;
    const si = parsed.schoolInquiry;
    return si != null && typeof si === 'object' && !Array.isArray(si);
  } catch {
    return false;
  }
}

function resolveBasecomOrderStatusId(order: OrderRow): number {
  const defaultRaw = Deno.env.get('BASECOM_ORDER_STATUS_ID');
  const schoolRaw = (Deno.env.get('BASECOM_ORDER_STATUS_ID_SCHOOL_ESHOP') || '').trim();
  const defaultId = Number.parseInt(defaultRaw || '', 10);
  if (!Number.isInteger(defaultId)) {
    throw new Error('Invalid BASECOM_ORDER_STATUS_ID.');
  }
  if (!schoolRaw || !isSchoolSelfServiceEshopOrder(order)) {
    return defaultId;
  }
  const schoolId = Number.parseInt(schoolRaw, 10);
  return Number.isInteger(schoolId) ? schoolId : defaultId;
}

/**
 * Volitelný stav v Base pro objednávky s neplatným jménem / telefonem příjemce (`BASECOM_CONTACT_REVIEW_ORDER_STATUS_ID`).
 * Stav nesmí mít automatický přenos do FF — objednávka v něm počká, než ji někdo v BaseLinkeru opraví.
 * Bez nastavení jde objednávka do běžného stavu a problém je jen v admin poznámce a v alertu.
 */
function resolveBasecomContactReviewStatusId(): number | null {
  const n = Number.parseInt((Deno.env.get('BASECOM_CONTACT_REVIEW_ORDER_STATUS_ID') || '').trim(), 10);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** Volitelný přepis `order_status_id` v Base z payloadu fronty (např. webhook `pipedrive-inbound-deal`). */
function resolvePayloadBasecomOrderStatusId(payload: Record<string, unknown> | null | undefined): number | null {
  if (!payload || typeof payload !== 'object') return null;
  const raw = payload.basecomOrderStatusId;
  if (typeof raw === 'number' && Number.isInteger(raw) && raw > 0) return raw;
  if (typeof raw === 'string') {
    const n = Number.parseInt(raw.trim(), 10);
    return Number.isInteger(n) && n > 0 ? n : null;
  }
  return null;
}

async function handleBasecomPipedriveInboundSetStatus(
  sql: postgres.Sql,
  queueItem: ExportQueueRow,
): Promise<{ sourceOrderStatus: string }> {
  const payload = queueItem.payload as Record<string, unknown> | null;
  if (!payload || payload.pipedriveInboundSetStatus !== true) {
    throw new Error('Invalid pipedrive inbound Base set-status payload.');
  }
  const statusId = resolvePayloadBasecomOrderStatusId(payload);
  const rawBlId = payload.baseLinkerOrderId;
  if (statusId == null || rawBlId == null || String(rawBlId).trim() === '') {
    throw new Error('pipedrive inbound set-status: missing basecomOrderStatusId or baseLinkerOrderId.');
  }
  const apiToken = (Deno.env.get('BASECOM_API_TOKEN') || '').trim();
  if (!apiToken) throw new Error('Missing Base.com environment configuration.');
  const blNum = typeof rawBlId === 'number' ? rawBlId : Number.parseInt(String(rawBlId).trim(), 10);
  if (!Number.isInteger(blNum) || blNum <= 0) {
    throw new Error(`Invalid baseLinkerOrderId: ${String(rawBlId)}`);
  }
  await callBasecomSetOrderStatus(apiToken, blNum, statusId);

  const rows = await sql<{ status: string }[]>`
    select status from public.orders where id = ${queueItem.order_id}::uuid limit 1
  `;
  return { sourceOrderStatus: rows[0]?.status ?? 'unknown' };
}

/**
 * Poslední záchrana pro chybějící PSČ těsně před zápisem do Base.
 *
 * PSČ se u objednávek z Pipedrive občas nepřenese — v PD ho na Person / Organization nikdo
 * nevyplnil, nebo ho Pipedrive nevrátí ve strukturovaných podpolích. Base ani dopravce ale zásilku
 * bez PSČ nedoručí, a chyba se odhalí až na skladu. Dohledáme ho proto ještě jednou zde: import
 * z PD mezitím mohl selhat (neplatný Google klíč, dočasně nedostupný ARES) a adresu mohl doplnit
 * i admin ručně, takže tenhle pokus vychází z aktuálního stavu objednávky.
 *
 * Doplněné PSČ zapisujeme zpět do `orders`, aby stejnou hodnotu dostal i iDoklad a admin viděl,
 * co se do Base odeslalo. Když se dohledat nepodaří, export nezastavujeme — objednávka na sklad
 * projde a nekompletní adresa je vidět v `admin_note` + v alertech.
 */
async function backfillMissingPostalCode(sql: postgres.Sql, order: OrderRow): Promise<void> {
  if (normalizeCzechZip(order.zip)) return;

  const street = String(order.street || '').trim();
  const city = String(order.city || '').trim();
  const ico = String(order.ico || '').trim();
  /** Bez obce i IČO není z čeho vyjít — geokodér by hádal a ARES nemá podle čeho hledat. */
  if (!city && !ico) return;

  const enriched = await enrichCzechAddressParts(
    { street, city, zip: '' },
    {
      ico: ico || null,
      orgName: order.school_name,
      log: (event, data) => console.log(`[export-basecom] ${event}`, JSON.stringify({ orderId: order.id, ...data })),
    },
  );

  if (!enriched.zip) {
    /**
     * `—` byl dřív placeholder pro chybějící PSČ u importů z PD. Do Base ani iDokladu ho posílat
     * nechceme — prázdné pole je jasný signál „chybí", em pomlčka vypadá jako vyplněné PSČ.
     */
    if (String(order.zip || '').trim() === '—') order.zip = null;
    console.log(
      '[export-basecom] postal_code_backfill_failed',
      JSON.stringify({ orderId: order.id, orderNumber: order.order_number, street, city, ico }),
    );
    return;
  }

  await sql`
    update public.orders
       set zip = ${enriched.zip},
           updated_at = now()
     where id = ${order.id}::uuid
  `;
  /** Payload pro Base se skládá z `order`, ne z čerstvého selectu — hodnotu doplníme i tam. */
  order.zip = enriched.zip;

  console.log(
    '[export-basecom] postal_code_backfilled',
    JSON.stringify({ orderId: order.id, orderNumber: order.order_number, street, city, ico, zip: enriched.zip }),
  );
}

async function handleBasecomExport(
  sql: postgres.Sql,
  orderId: string,
  queuePayload?: Record<string, unknown> | null,
) {
  const orderRows = await sql<OrderRow[]>`
    select
      o.id,
      o.order_number,
      o.status,
      o.payment_status,
      o.customer_name,
      o.customer_email,
      o.customer_phone,
      o.school_name,
      o.ico,
      o.street,
      o.city,
      o.zip,
      o.shipping_method,
      o.shipping_price,
      o.pickup_point_id,
      o.pickup_point_name,
      o.delivery_recipient_name,
      o.delivery_street,
      o.delivery_city,
      o.delivery_zip,
      o.payment_method,
      o.note,
      o.created_at,
      o.invoice_status,
      o.pipedrive_deal_id,
      o.basecom_order_id,
      cs.school_inquiry as school_inquiry
    from public.orders o
    left join public.checkout_sessions cs on cs.id = o.checkout_session_id
    where o.id = ${orderId}::uuid
    limit 1
  `;

  const order = orderRows[0];
  if (!order) {
    throw new Error(`Order ${orderId} not found.`);
  }

  /**
   * Pojistka proti dvojímu exportu (1/2): objednávka už v Base je a známe její ID — znovu ji nezakládat.
   * Stává se, když se položka fronty po úspěšném exportu zařadí znovu (ruční requeue, reset zaseknuté položky).
   */
  const knownBasecomOrderId = String(order.basecom_order_id ?? '').trim();
  if (/^\d+$/.test(knownBasecomOrderId) && Number(knownBasecomOrderId) > 0) {
    console.log(
      '[export-basecom] skip_already_exported',
      JSON.stringify({ orderId: order.id, orderNumber: order.order_number, basecomOrderId: knownBasecomOrderId }),
    );
    return {
      orderId: knownBasecomOrderId,
      sourceOrderStatus: order.status,
      orderNotePatch: tryMergeBasecomOrderIdIntoOrderNote(order.note, knownBasecomOrderId),
    };
  }

  /** Dohledání PSČ je „nice to have" — jeho selhání nesmí zastavit export objednávky na sklad. */
  try {
    await backfillMissingPostalCode(sql, order);
  } catch (e) {
    console.log(
      '[export-basecom] postal_code_backfill_error',
      JSON.stringify({ orderId: order.id, error: e instanceof Error ? e.message : String(e) }),
    );
  }

  const orderItems = await sql<OrderItemRow[]>`
    select
      product_id,
      product_name,
      quantity,
      unit_price
    from public.order_items
    where order_id = ${orderId}::uuid
    order by id asc
  `;

  if (orderItems.length === 0) {
    throw new Error(`Order ${order.order_number} has no items.`);
  }

  const productMap = await loadCatalogProductMap();

  const apiToken = (Deno.env.get('BASECOM_API_TOKEN') || '').trim();
  const customSourceIdRaw = (Deno.env.get('BASECOM_CUSTOM_SOURCE_ID') || '').trim();

  if (!apiToken || !customSourceIdRaw) {
    throw new Error('Missing Base.com environment configuration.');
  }

  const payloadOverrideId = resolvePayloadBasecomOrderStatusId(queuePayload ?? undefined);
  const orderStatusId = payloadOverrideId ?? resolveBasecomOrderStatusId(order);
  const customSourceId = Number.parseInt(customSourceIdRaw, 10);

  if (!Number.isInteger(customSourceId)) {
    throw new Error('Invalid Base.com numeric environment configuration.');
  }

  const baseInventory = await loadBaseInventoryMap(apiToken);

  /**
   * Pravidla pro `payment_method` a `paid` v Base addOrder:
   *
   *   - **Platba převodem (`payment_method = 'transfer'`) NIKDY není `paid: true`.** Bez ohledu
   *     na původ (běžný eshop checkout, který přejde do PD a obchodník překlapne na won, nebo
   *     ručně založený deal v CRM). Reálné zaplacení převodem si obchodník v BaseLinkeru eviduje
   *     sám (resp. přes bankovní integraci), takže import musí přijít jako nezaplaceno.
   *
   *   - Karta / Apple Pay / Google Pay (Stripe) jdou do Base s `paid: true` (peníze už jsou zúčtované).
   *
   *   - `payment_method = 'invoice'` → `paid: false` (fakturace na splatnost, eviduje se po úhradě).
   *
   *   - Payload může explicitně přepsat `basecomPaymentMethodLabel` (string) nebo `basecomPaid`
   *     (bool) — má přednost (ručně zařazené exporty, speciální případy).
   */
  const payloadPaymentMethodLabel = (() => {
    const raw = queuePayload && typeof queuePayload === 'object'
      ? (queuePayload as Record<string, unknown>).basecomPaymentMethodLabel
      : undefined;
    return typeof raw === 'string' && raw.trim() ? raw.trim() : '';
  })();
  const payloadPaidRaw = queuePayload && typeof queuePayload === 'object'
    ? (queuePayload as Record<string, unknown>).basecomPaid
    : undefined;
  const payloadPaidIsBool = typeof payloadPaidRaw === 'boolean';

  const isStripeCardLike = ['card', 'apple_pay', 'google_pay'].includes(order.payment_method);

  const effectivePaymentMethod = payloadPaymentMethodLabel
    || paymentMethodLabel(order.payment_method);
  const effectivePaid = payloadPaidIsBool
    ? (payloadPaidRaw as boolean)
    : isStripeCardLike;

  /**
   * Override pro `user_comments` v Base addOrder (viditelné v Base UI i na fakturách).
   * `pipedrive-inbound-deal` scénář B ho používá pro doplnění „Číslo faktury: X" (PD pole 12530)
   * vedle původní poznámky zákazníka z eshop checkoutu. Pokud override není, použije se
   * `order.note` (default chování).
   */
  const payloadUserComments = (() => {
    const raw = queuePayload && typeof queuePayload === 'object'
      ? (queuePayload as Record<string, unknown>).basecomUserComments
      : undefined;
    return typeof raw === 'string' ? raw : '';
  })();
  const effectiveUserComments = payloadUserComments || order.note || '';
  const separateDelivery = hasSeparateDeliveryAddress(order);

  /** Kontakt pro kurýra: necelé jméno nebo neplatný telefon by fulfilment odmítl (Error FF). */
  const contact = prepareBasecomContact({
    deliveryFullname: separateDelivery
      ? (order.delivery_recipient_name || order.customer_name)
      : order.customer_name,
    phone: order.customer_phone,
  });
  const contactReviewStatusId = contact.issues.length > 0 ? resolveBasecomContactReviewStatusId() : null;
  if (contact.issues.length > 0) {
    console.log(
      '[export-basecom] contact_needs_review',
      JSON.stringify({ orderId: order.id, orderNumber: order.order_number, issues: contact.issues, contactReviewStatusId }),
    );
    try {
      await openOrUpdateOrderAlert(sql, {
        orderId: order.id,
        alertType: 'basecom_contact_invalid',
        severity: 'warning',
        dedupeKey: `basecom_contact_invalid:order:${order.id}`,
        title: `Neplatný kontakt pro kurýra u ${order.order_number}`,
        message: `${contact.issues.join(' ')} Opravte údaje v BaseLinkeru, jinak fulfilment zásilku odmítne (Error FF).`,
        payload: { orderNumber: order.order_number, issues: contact.issues, contactReviewStatusId },
      });
    } catch (e) {
      console.log(
        '[export-basecom] contact_alert_error',
        JSON.stringify({ orderId: order.id, error: e instanceof Error ? e.message : String(e) }),
      );
    }
  }

  const parameters: Record<string, unknown> = {
    order_status_id: contactReviewStatusId ?? orderStatusId,
    custom_source_id: customSourceId,
    date_add: Math.floor(new Date(order.created_at).getTime() / 1000),
    user_comments: effectiveUserComments,
    admin_comments: contact.issues.length > 0
      ? `VB order: ${order.order_number} | KONTROLA před FF: ${contact.issues.join(' ')}`.slice(0, 200)
      : `VB order: ${order.order_number}`,
    phone: contact.phone,
    email: order.customer_email,
    user_login: order.customer_email,
    currency: 'CZK',
    payment_method: effectivePaymentMethod,
    payment_method_cod: false,
    paid: effectivePaid,
    delivery_method: deliveryMethodLabel(order.shipping_method),
    delivery_price: amountInCzk(order.shipping_price),
    /** Doručovací adresa: když zákazník v pokladně zapnul „Doručit na jinou adresu“, jde do Base
     *  ona (`orders.delivery_*`), jinak fakturační. Dřív šla vždy fakturační → zásilka na špatnou adresu. */
    delivery_fullname: contact.deliveryFullname,
    /** Base API: `delivery_company` je varchar(156) — delší název školy by export shodil. */
    delivery_company: trimCompanyNameForBase(order.school_name) || '',
    delivery_address: separateDelivery ? order.delivery_street : (order.street || ''),
    delivery_city: separateDelivery ? (order.delivery_city || '') : (order.city || ''),
    delivery_postcode: separateDelivery ? (order.delivery_zip || '') : (order.zip || ''),
    delivery_country_code: 'CZ',
    invoice_fullname: order.customer_name,
    /** `invoice_company` má limit varchar(500), ale posíláme stejnou oříznutou hodnotu. */
    invoice_company: trimCompanyNameForBase(order.school_name) || '',
    invoice_nip: order.ico || '',
    invoice_address: order.street || '',
    invoice_city: order.city || '',
    invoice_postcode: order.zip || '',
    invoice_country_code: 'CZ',
    /** Doplňkové pole 1 v Base — číslo objednávky z e‑shopu (`orders.order_number`), max 50 znaků (limit API). */
    extra_field_1: String(order.order_number || '').trim().slice(0, 50),
    products: orderItems.map((item) => {
      const product = productMap.get(item.product_id);
      const matchedBaseProduct = matchBaseInventoryProduct(product, item, baseInventory.products);
      return {
        name: item.product_name,
        storage: matchedBaseProduct ? 'db' : undefined,
        storage_id: matchedBaseProduct ? 0 : undefined,
        warehouse_id: matchedBaseProduct ? baseInventory.warehouseId ?? undefined : undefined,
        // Only send Base product_id when we have a real inventory match.
        product_id: matchedBaseProduct ? matchedBaseProduct.productId : undefined,
        sku: chooseBasecomSku(product, item),
        ean: product?.metadata?.ean || undefined,
        attributes: product?.shoptetId ? `Shoptet ID: ${product.shoptetId}` : undefined,
        quantity: item.quantity,
        price_brutto: amountInCzk(item.unit_price),
        tax_rate: 0,
      };
    }),
  };

  if (order.pickup_point_id) {
    parameters.delivery_point_id = order.pickup_point_id;
  }

  if (order.pickup_point_name) {
    parameters.delivery_point_name = order.pickup_point_name;
  }

  /**
   * Pojistka proti dvojímu exportu (2/2): `addOrder` mohl v Base proběhnout, ale worker odpověď nedostal
   * (timeout, pád) — položka se po 15 minutách vrátí do fronty a export by objednávku založil podruhé.
   * Proto se před založením podíváme, jestli v Base už není objednávka s naším číslem v `extra_field_1`.
   * Když dotaz selže, export radši odložíme (výjimka → retry), než abychom riskovali duplicitu na skladě.
   */
  const lookup = await callBasecomApi(apiToken, 'getOrders', buildExistingBaseOrderLookupParams(order));
  const existingBasecomOrderId = findExistingBaseOrderId(
    (lookup.orders as BaseOrderLookupRow[] | undefined) ?? [],
    order.order_number,
  );
  if (existingBasecomOrderId) {
    console.log(
      '[export-basecom] reuse_existing_base_order',
      JSON.stringify({ orderId: order.id, orderNumber: order.order_number, basecomOrderId: existingBasecomOrderId }),
    );
    return {
      orderId: existingBasecomOrderId,
      sourceOrderStatus: order.status,
      orderNotePatch: tryMergeBasecomOrderIdIntoOrderNote(order.note, existingBasecomOrderId),
    };
  }

  // Base.com rate limit is 100 req/min; s dotazem na existující objednávku jsou to 4 volání na položku, dávka je 10.
  const body = new URLSearchParams({
    method: 'addOrder',
    parameters: JSON.stringify(parameters),
  });

  const response = await fetch('https://api.baselinker.com/connector.php', {
    method: 'POST',
    headers: {
      'X-BLToken': apiToken,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  const data = await response.json().catch(() => ({} as BasecomResponse)) as BasecomResponse;

  if (!response.ok) {
    throw new Error(`Base.com HTTP ${response.status}`);
  }

  if (data.status !== 'SUCCESS') {
    const details = data.error_message || JSON.stringify(data.warnings || data);
    throw new Error(`Base.com addOrder failed: ${details}`);
  }

  const basecomOrderId = extractBaseLinkerOrderId(data as unknown as Record<string, unknown>);
  if (!basecomOrderId) {
    throw new Error(
      `Base.com addOrder: chybí order_id v odpovědi: ${JSON.stringify(data).slice(0, 500)}`,
    );
  }

  const orderNotePatch = tryMergeBasecomOrderIdIntoOrderNote(order.note, basecomOrderId);

  return {
    orderId: basecomOrderId,
    sourceOrderStatus: order.status,
    orderNotePatch,
  };
}

async function getIdokladAccessToken(forceRefresh = false) {
  if (!forceRefresh && idokladAccessTokenCache && idokladAccessTokenCache.expiresAt > Date.now()) {
    return idokladAccessTokenCache.token;
  }

  const clientId = Deno.env.get('IDOKLAD_CLIENT_ID');
  const clientSecret = Deno.env.get('IDOKLAD_CLIENT_SECRET');

  if (!clientId || !clientSecret) {
    throw new Error('Missing iDoklad OAuth configuration.');
  }

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret,
    scope: 'idoklad_api',
  });

  const response = await fetch('https://identity.idoklad.cz/server/connect/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  const data = await response.json().catch(() => ({} as IdokladTokenResponse & { error?: string; error_description?: string })) as IdokladTokenResponse & {
    error?: string;
    error_description?: string;
  };
  if (!response.ok || !data.access_token || !data.expires_in) {
    const hint = data.error_description || data.error || '';
    throw new Error(
      `iDoklad token fetch failed HTTP ${response.status}${hint ? `: ${hint}` : ''}`,
    );
  }

  idokladAccessTokenCache = {
    token: data.access_token,
    expiresAt: Date.now() + (Math.max(60, data.expires_in - 60) * 1000),
  };

  return data.access_token;
}

/**
 * Označí vydanou fakturu jako plně uhrazenou (PaymentStatus = Uhrazeno). Samotné `DateOfPayment` v POST IssuedInvoices
 * často nestačí — v UI zůstane „neuhrazeno“, dokud neexistuje záznam platby (viz IdokladSdk IssuedDocumentPaymentClient.FullyPay).
 */
async function idokladFullyPayInvoice(
  tokenIn: string,
  invoiceNumericId: string,
  dateOfPaymentYmd: string,
): Promise<string> {
  let token = tokenIn;
  const id = invoiceNumericId.trim();
  if (!id) {
    throw new Error('iDoklad FullyPay: missing invoice id.');
  }
  const url = new URL(`https://api.idoklad.cz/v3/IssuedDocumentPayments/FullyPay/${encodeURIComponent(id)}`);
  url.searchParams.set('dateOfPayment', dateOfPaymentYmd);
  let res = await fetch(url.toString(), {
    method: 'PUT',
    headers: idokladSdkHeaders(token),
  });
  if (res.status === 401) {
    token = await getIdokladAccessToken(true);
    res = await fetch(url.toString(), {
      method: 'PUT',
      headers: idokladSdkHeaders(token),
    });
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`iDoklad FullyPay HTTP ${res.status}: ${text.slice(0, 400)}`);
  }
  return token;
}

function parseIdokladInvoiceResponse(data: IdokladInvoiceResponse) {
  const payload = (data.Data ?? data.data ?? data) as Record<string, unknown> | undefined;
  const invoiceId = payload?.Id ?? payload?.id;
  const documentNumber = payload?.DocumentNumber ?? payload?.documentNumber;

  if (invoiceId === undefined || invoiceId === null || !documentNumber) {
    throw new Error(`iDoklad response missing invoice identifiers: ${JSON.stringify(data).slice(0, 400)}`);
  }

  return {
    invoiceId: String(invoiceId),
    documentNumber: String(documentNumber),
  };
}

/** Další pořadové číslo v řadě — `GET /v3/NumericSequences/DocumentNumbers/0` (IssuedInvoice = 0). */
async function fetchIdokladNextDocumentSerial(
  tokenIn: string,
  numericSequenceId: number,
  issueIso: string,
): Promise<{ documentSerialNumber: number; token: string }> {
  let token = tokenIn;
  const url = new URL('https://api.idoklad.cz/v3/NumericSequences/DocumentNumbers/0');
  url.searchParams.set('date', issueIso);
  url.searchParams.set('numericSequenceId', String(numericSequenceId));

  let res = await fetch(url.toString(), {
    headers: idokladSdkHeaders(token),
  });
  if (res.status === 401) {
    token = await getIdokladAccessToken(true);
    res = await fetch(url.toString(), {
      headers: idokladSdkHeaders(token),
    });
  }
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(
      `iDoklad DocumentNumbers HTTP ${res.status}: ${JSON.stringify(body).slice(0, 400)}`,
    );
  }
  const data = (body.Data ?? body.data) as Record<string, unknown> | undefined;
  const unique = (data?.Unique ?? data?.unique) as Record<string, unknown> | undefined;
  const custom = (data?.Custom ?? data?.custom) as Record<string, unknown> | undefined;
  const serial = unique?.DocumentSerialNumber ?? unique?.documentSerialNumber
    ?? custom?.DocumentSerialNumber ?? custom?.documentSerialNumber;
  const n = Number(serial);
  if (!Number.isFinite(n)) {
    throw new Error(
      `iDoklad DocumentNumbers: chybí DocumentSerialNumber v odpovědi: ${JSON.stringify(body).slice(0, 400)}`,
    );
  }
  return { documentSerialNumber: n, token };
}

/** Vytvoření kontaktu v iDokladu — API vyžaduje `PartnerId` (Id kontaktu), ne vnořené `PartnerAddress`. */
async function createIdokladPartnerContact(
  order: OrderRow,
  idok: ReturnType<typeof getIdokladNumericSettings>,
  tokenIn: string,
): Promise<{ partnerId: number; token: string }> {
  let token = tokenIn;
  const companyName = (order.school_name?.trim() || order.customer_name || 'Zákazník').slice(0, 200);
  /** Oficiální iDoklad SDK posílá Newtonsoft výchozí = PascalCase; camelCase se na model nepropáruje. */
  const contactBody: Record<string, unknown> = {
    CompanyName: companyName,
    CountryId: idok.countryIdCz,
    Street: String(order.street || '').slice(0, 100),
    City: String(order.city || '').slice(0, 50),
    PostalCode: String(order.zip || '').slice(0, 11),
    Email: order.customer_email,
  };
  if (order.customer_phone?.trim()) {
    contactBody.Phone = String(order.customer_phone).slice(0, 20);
  }
  if (order.ico?.trim()) {
    contactBody.IdentificationNumber = String(order.ico).slice(0, 20);
  }

  let res = await fetch('https://api.idoklad.cz/v3/Contacts', {
    method: 'POST',
    headers: idokladSdkPostJsonHeaders(token),
    body: JSON.stringify(contactBody),
  });
  if (res.status === 401) {
    token = await getIdokladAccessToken(true);
    res = await fetch('https://api.idoklad.cz/v3/Contacts', {
      method: 'POST',
      headers: idokladSdkPostJsonHeaders(token),
      body: JSON.stringify(contactBody),
    });
  }
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(
      `iDoklad Contacts HTTP ${res.status}: ${JSON.stringify(body).slice(0, 500)}`,
    );
  }
  const data = (body.Data ?? body.data) as Record<string, unknown> | undefined;
  const partnerId = Number(data?.Id ?? data?.id);
  if (!Number.isFinite(partnerId)) {
    throw new Error(
      `iDoklad Contacts: chybí Id v odpovědi: ${JSON.stringify(body).slice(0, 400)}`,
    );
  }
  return { partnerId, token };
}

async function handleIdokladExport(sql: postgres.Sql, orderId: string) {
  const orderRows = await sql<OrderRow[]>`
    select
      id,
      order_number,
      status,
      payment_status,
      customer_name,
      customer_email,
      customer_phone,
      school_name,
      ico,
      street,
      city,
      zip,
      shipping_method,
      shipping_price,
      pickup_point_id,
      pickup_point_name,
      payment_method,
      note,
      created_at,
      invoice_status,
      stripe_payment_intent_id
    from public.orders
    where id = ${orderId}::uuid
    limit 1
  `;

  const order = orderRows[0];
  if (!order) {
    throw new Error(`Order ${orderId} not found.`);
  }

  const orderItems = await sql<OrderItemRow[]>`
    select
      product_id,
      product_name,
      quantity,
      unit_price
    from public.order_items
    where order_id = ${orderId}::uuid
    order by id asc
  `;

  if (orderItems.length === 0) {
    throw new Error(`Order ${order.order_number} has no items.`);
  }

  const idok = getIdokladNumericSettings();
  const issueDate = new Date();
  const issueIso = toIsoDate(issueDate);
  const isPaid =
    order.status === 'paid'
    || String(order.payment_status || '').toLowerCase() === 'paid';
  /** Uhrazené online objednávky: datum úhrady + splatnost = den vystavení (Stripe i dokončené Pipedrive). */
  const maturityIso = isPaid ? issueIso : toIsoDate(addDays(issueDate, 14));

  let token = await getIdokladAccessToken();
  const { numericSequenceId, token: tokenAfterResolve } = await resolveIdokladNumericSequenceId(token);
  token = tokenAfterResolve;
  if (numericSequenceId === undefined) {
    throw new Error(
      'iDoklad: NumericSequenceId je povinné (nastavte IDOKLAD_NUMERIC_SEQUENCE_ID nebo řadu s NumberFormat 07{RR}{NNNN}).',
    );
  }

  const { documentSerialNumber, token: tokenAfterSerial } = await fetchIdokladNextDocumentSerial(
    token,
    numericSequenceId,
    issueIso,
  );
  token = tokenAfterSerial;

  const { partnerId, token: tokenAfterContact } = await createIdokladPartnerContact(order, idok, token);
  token = tokenAfterContact;

  const eshopShippingZeroVat = isEshopOrderForIdokladZeroShippingVat(order);
  const shippingVatRateType = eshopShippingZeroVat ? idok.vatRateZero : idok.vatRateStandard;

  const PAID_NOTE_LINE = 'NEPLAŤTE, faktura je již uhrazená!';
  const noteParts: string[] = [];
  if (order.note?.trim()) noteParts.push(order.note.trim());
  if (isPaid) noteParts.push(PAID_NOTE_LINE);
  const combinedNote = noteParts.join('\n\n').trim();

  /** PascalCase jako oficiální IdokladSdk (Newtonsoft default) — viz IssuedInvoicePostModel. */
  const payload: Record<string, unknown> = {
    Description: `Objednávka ${order.order_number}`,
    PartnerId: partnerId,
    DocumentSerialNumber: documentSerialNumber,
    IsIncomeTax: idok.isIncomeTax,
    PaymentOptionId: resolveIdokladPaymentOptionId(order),
    NumericSequenceId: numericSequenceId,
    DateOfIssue: issueIso,
    DateOfMaturity: maturityIso,
    DateOfTaxing: issueIso,
    IsEet: false,
    DiscountPercentage: 0,
    CurrencyId: idok.currencyIdCzk,
    ExchangeRate: 1,
    ExchangeRateAmount: 1,
    OrderNumber: order.order_number,
    Items: [
      ...orderItems.map((item) => ({
        Name: item.product_name,
        Amount: item.quantity,
        UnitPrice: amountInCzk(item.unit_price),
        PriceType: idok.priceTypeWithVat,
        VatRateType: idok.vatRateReduced,
        DiscountPercentage: 0,
        IsTaxMovement: true,
      })),
      ...(order.shipping_price > 0
        ? [{
            Name: `Doprava — ${deliveryMethodLabel(order.shipping_method)}`,
            Amount: 1,
            UnitPrice: amountInCzk(order.shipping_price),
            PriceType: idok.priceTypeWithVat,
            VatRateType: shippingVatRateType,
            DiscountPercentage: 0,
            IsTaxMovement: true,
          }]
        : []),
    ],
  };
  if (combinedNote) {
    payload.Note = combinedNote.slice(0, 2000);
  }

  let response = await fetch('https://api.idoklad.cz/v3/IssuedInvoices', {
    method: 'POST',
    headers: idokladSdkPostJsonHeaders(token),
    body: JSON.stringify(payload),
  });

  if (response.status === 401) {
    token = await getIdokladAccessToken(true);
    response = await fetch('https://api.idoklad.cz/v3/IssuedInvoices', {
      method: 'POST',
      headers: idokladSdkPostJsonHeaders(token),
      body: JSON.stringify(payload),
    });
  }

  const data = await response.json().catch(() => ({} as IdokladInvoiceResponse)) as IdokladInvoiceResponse;
  if (!response.ok) {
    throw new Error(`iDoklad HTTP ${response.status}: ${JSON.stringify(data).slice(0, 400)}`);
  }

  const parsed = parseIdokladInvoiceResponse(data);
  if (isPaid) {
    token = await idokladFullyPayInvoice(token, parsed.invoiceId, issueIso);
  }
  token = await idokladSendIssuedInvoiceToPurchaser(token, parsed.invoiceId);
  return {
    invoiceId: parsed.invoiceId,
    documentNumber: parsed.documentNumber,
  };
}

/* Every minute the existing cron checks one of 60 stable cohorts. A DB outage cannot
 * consume this retry: the next hour scans the cohort again. Only orders created after
 * an explicit deployment cutoff are eligible; historical incidents require manual approval.
 * The inbound handler/queue remain the sole writers (no direct BaseLinker call here). */
async function reconcileMissingWonWebhooks(sql: ReturnType<typeof postgres>, origin: string) {
  const cutoff = reconciliationCutoff(Deno.env.get('PIPEDRIVE_INBOUND_RECONCILE_SINCE'));
  const apiToken = Deno.env.get('PIPEDRIVE_API_TOKEN')?.trim();
  const webhookSecret = Deno.env.get('PIPEDRIVE_INBOUND_WEBHOOK_SECRET')?.trim();
  if (!cutoff || !apiToken || !webhookSecret) return;

  const candidates = await sql<WonCandidate[]>`
    with eligible as (
      select o.id, o.pipedrive_deal_id, o.created_at
      from public.orders o
      where o.created_at >= ${cutoff}::timestamptz
        and o.created_at < now() - interval '5 minutes'
        and o.status in ('pending_payment', 'processing')
        and o.source in ('eshop', 'distributor')
        and o.pipedrive_deal_id ~ '^[0-9]+$'
        and o.basecom_order_id is null
        and mod(abs(hashtextextended(o.id::text, 0) % 60), 60) =
            mod(floor(extract(epoch from now()) / 60)::bigint, 60)
        and not exists (
          select 1 from public.export_queue q
          where q.order_id = o.id and q.service = 'basecom'
            and q.status in ('pending', 'processing', 'done')
        )
    ), numbered as (
      select id, pipedrive_deal_id,
        row_number() over (order by created_at, id) - 1 as pos,
        count(*) over () as n
      from eligible
    )
    select id, pipedrive_deal_id from numbered
    order by mod(pos + floor(extract(epoch from now()) / 3600)::bigint * 30, n)
    limit 30
  `;
  if (!candidates.length) return;
  const summary = await reconcileWonCandidates(candidates, async (dealId) => {
    const url = new URL(`https://api.pipedrive.com/v1/deals/${dealId}`);
    url.searchParams.set('api_token', apiToken);
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`Pipedrive HTTP ${res.status}`);
    const body = await res.json();
    if (body?.success !== true || !body?.data) throw new Error('Pipedrive deal unavailable');
    return String(body.data.status ?? '');
  }, async (dealId) => {
    const url = new URL(`${origin}/functions/v1/pipedrive-inbound-deal`);
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-pipedrive-inbound-token': webhookSecret },
      body: JSON.stringify({ deal_id: Number(dealId) }),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error(`Inbound HTTP ${response.status}`);
    const body = await response.json();
    if (body?.success !== true) throw new Error(`Inbound did not queue order: ${String(body?.reason || body?.error || 'unknown')}`);
  });
  console.log('[pipedrive-won-reconcile]', JSON.stringify(summary));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders(req.headers.get('origin')) });
  }

  if (!isAuthorizedCronRequest(req)) {
    return jsonResponse(req, { error: 'Unauthorized.' }, 401);
  }

  if (!['GET', 'POST'].includes(req.method)) {
    return jsonResponse(req, { error: 'Method not allowed.' }, 405);
  }

  const databaseUrl = getDatabaseUrl();
  if (!databaseUrl) {
    return jsonResponse(req, { error: 'Missing DATABASE_URL.' }, 500);
  }

  const sql = postgres(databaseUrl, {
    prepare: false,
    max: 1,
    idle_timeout: 5,
    connect_timeout: 10,
    ssl: 'require',
  });

  try {
    /** Uvolnění řádků ve `processing` po timeoutu Edge workeru (catch se nespustí). Vyžaduje sloupec `updated_at` (migrace 20260409180000). */
    try {
      await sql`
        update public.export_queue
        set
          status = 'pending',
          last_error = case
            when coalesce(trim(last_error), '') = '' then 'processing timeout (worker obnoven)'
            else trim(last_error) || ' | processing timeout (worker obnoven)'
          end,
          next_retry_at = now()
        where status = 'processing'
          and updated_at < now() - interval '15 minutes'
      `;
    } catch (recoveryErr) {
      console.warn('[process-export-queue] stuck-processing recovery:', recoveryErr);
    }

    try {
      await reconcileMissingWonWebhooks(sql, (Deno.env.get('SUPABASE_URL') || new URL(req.url).origin).replace(/\/$/, ''));
    } catch (reconcileErr) {
      console.error('[process-export-queue] won reconciliation deferred:', reconcileErr);
    }

    const queueItems = await sql<ExportQueueRow[]>`
      select
        id,
        order_id,
        service,
        retry_count,
        max_retries,
        payload
      from public.export_queue
      where status = 'pending'
        and (next_retry_at is null or next_retry_at <= now())
      order by created_at asc
      limit 10
    `;

    const summary = {
      processed: 0,
      succeeded: 0,
      failed: 0,
      skipped: 0,
    };

    for (const queueItem of queueItems) {
      const claimedRows = await sql<{ id: string }[]>`
        update public.export_queue
        set status = 'processing'
        where id = ${queueItem.id}::uuid
          and status = 'pending'
        returning id
      `;

      if (claimedRows.length === 0) {
        summary.skipped += 1;
        continue;
      }

      summary.processed += 1;

      try {
        if (queueItem.service === 'basecom') {
          await upsertWorkflowStep(sql, {
            orderId: queueItem.order_id,
            stepKey: 'basecom_exported',
            status: 'running',
            attemptCount: queueItem.retry_count + 1,
            lastError: null,
            metadata: {
              queueItemId: queueItem.id,
              service: queueItem.service,
            },
          });
        }

        if (queueItem.service === 'idoklad') {
          await upsertWorkflowStep(sql, {
            orderId: queueItem.order_id,
            stepKey: 'idoklad_exported',
            status: 'running',
            attemptCount: queueItem.retry_count + 1,
            lastError: null,
            metadata: {
              queueItemId: queueItem.id,
              service: queueItem.service,
            },
          });
        }

        if (queueItem.service === 'email') {
          await upsertWorkflowStep(sql, {
            orderId: queueItem.order_id,
            stepKey: 'customer_email_sent',
            status: 'running',
            attemptCount: queueItem.retry_count + 1,
            lastError: null,
            metadata: {
              queueItemId: queueItem.id,
              service: queueItem.service,
              emailType: queueItem.payload?.emailType ?? null,
            },
          });
        }

        const orderStateRows = await sql<{ status: string }[]>`
          select status
          from public.orders
          where id = ${queueItem.order_id}::uuid
          limit 1
        `;
        const currentOrderStatus = orderStateRows[0]?.status ?? null;

        if (currentOrderStatus === 'cancelled' && ['basecom', 'idoklad'].includes(queueItem.service)) {
          await sql.begin(async (tx) => {
            await tx`
              update public.export_queue
              set
                status = 'done',
                completed_at = now(),
                last_error = null
              where id = ${queueItem.id}::uuid
            `;

            if (queueItem.service === 'basecom') {
              await tx`
                update public.orders
                set basecom_status = 'cancelled'
                where id = ${queueItem.order_id}::uuid
              `;
            }

            if (queueItem.service === 'idoklad') {
              await tx`
                update public.orders
                set invoice_status = 'cancelled'
                where id = ${queueItem.order_id}::uuid
              `;
            }

            if (queueItem.service === 'basecom') {
              await upsertWorkflowStep(tx, {
                orderId: queueItem.order_id,
                stepKey: 'basecom_exported',
                status: 'skipped',
                lastError: 'Order was cancelled before export.',
                metadata: {
                  queueItemId: queueItem.id,
                  service: queueItem.service,
                },
              });
            }

            if (queueItem.service === 'idoklad') {
              await upsertWorkflowStep(tx, {
                orderId: queueItem.order_id,
                stepKey: 'idoklad_exported',
                status: 'skipped',
                lastError: 'Order was cancelled before export.',
                metadata: {
                  queueItemId: queueItem.id,
                  service: queueItem.service,
                },
              });
            }

            await tx`
              insert into public.order_events (
                order_id,
                event_type,
                from_status,
                to_status,
                details,
                actor
              ) values (
                ${queueItem.order_id}::uuid,
                'export',
                ${currentOrderStatus},
                ${currentOrderStatus},
                ${JSON.stringify({
                  service: queueItem.service,
                  queueItemId: queueItem.id,
                  skipped: true,
                  reason: 'Order was cancelled before export.',
                })}::jsonb,
                'system'
              )
            `;
          });

          summary.skipped += 1;
          continue;
        }

        if (queueItem.service === 'basecom') {
          const bcPayload = queueItem.payload as Record<string, unknown> | null | undefined;

          if (bcPayload?.pipedriveInboundSetStatus === true) {
            const result = await handleBasecomPipedriveInboundSetStatus(sql, queueItem);
            const rawBlId = bcPayload.baseLinkerOrderId;
            const blIdStr = typeof rawBlId === 'number' ? String(rawBlId) : String(rawBlId ?? '').trim();

            await sql.begin(async (tx) => {
              await tx`
                update public.export_queue
                set
                  status = 'done',
                  completed_at = now(),
                  last_error = null
                where id = ${queueItem.id}::uuid
              `;

              await tx`
                insert into public.order_events (
                  order_id,
                  event_type,
                  from_status,
                  to_status,
                  details,
                  actor
                ) values (
                  ${queueItem.order_id}::uuid,
                  'export',
                  ${result.sourceOrderStatus},
                  ${result.sourceOrderStatus},
                  ${JSON.stringify({
                    service: 'basecom',
                    queueItemId: queueItem.id,
                    pipedriveInboundSetStatus: true,
                    baseLinkerOrderId: blIdStr,
                    basecomOrderStatusId: resolvePayloadBasecomOrderStatusId(bcPayload),
                  })}::jsonb,
                  'system'
                )
              `;

              await upsertWorkflowStep(tx, {
                orderId: queueItem.order_id,
                stepKey: 'basecom_exported',
                status: 'done',
                attemptCount: queueItem.retry_count + 1,
                lastError: null,
                metadata: {
                  queueItemId: queueItem.id,
                  pipedriveInboundSetStatus: true,
                  baseLinkerOrderId: blIdStr,
                },
              });
            });

            summary.succeeded += 1;
            continue;
          }

          const result = await handleBasecomExport(sql, queueItem.order_id, bcPayload ?? null);
          const noteFragment = result.orderNotePatch != null
            ? sql`, note = ${result.orderNotePatch}`
            : sql``;

          await sql.begin(async (tx) => {
            await tx`
              update public.export_queue
              set
                status = 'done',
                completed_at = now(),
                last_error = null
              where id = ${queueItem.id}::uuid
            `;

            await tx`
              update public.orders
              set
                basecom_status = 'done',
                basecom_order_id = ${result.orderId},
                status = 'exported',
                retry_count = ${queueItem.retry_count}
                ${noteFragment}
              where id = ${queueItem.order_id}::uuid
            `;

            await tx`
              insert into public.order_events (
                order_id,
                event_type,
                from_status,
                to_status,
                details,
                actor
              ) values (
                ${queueItem.order_id}::uuid,
                'export',
                ${result.sourceOrderStatus},
                'exported',
                ${JSON.stringify({
                  service: 'basecom',
                  queueItemId: queueItem.id,
                  basecomOrderId: result.orderId,
                })}::jsonb,
                'system'
              )
            `;

            await upsertWorkflowStep(tx, {
              orderId: queueItem.order_id,
              stepKey: 'basecom_exported',
              status: 'done',
              attemptCount: queueItem.retry_count + 1,
              lastError: null,
              metadata: {
                queueItemId: queueItem.id,
                basecomOrderId: result.orderId,
              },
            });
          });

          summary.succeeded += 1;
          continue;
        }

        if (queueItem.service === 'idoklad') {
          const result = await handleIdokladExport(sql, queueItem.order_id);

          await sql.begin(async (tx) => {
            await tx`
              update public.export_queue
              set
                status = 'done',
                completed_at = now(),
                last_error = null
              where id = ${queueItem.id}::uuid
            `;

            await tx`
              update public.orders
              set
                invoice_status = 'done',
                invoice_number = ${result.documentNumber},
                idoklad_invoice_id = ${result.invoiceId}
              where id = ${queueItem.order_id}::uuid
            `;

            await tx`
              insert into public.order_events (
                order_id,
                event_type,
                from_status,
                to_status,
                details,
                actor
              ) values (
                ${queueItem.order_id}::uuid,
                'export',
                null,
                null,
                ${JSON.stringify({
                  service: 'idoklad',
                  queueItemId: queueItem.id,
                  invoiceId: result.invoiceId,
                  documentNumber: result.documentNumber,
                })}::jsonb,
                'system'
              )
            `;

            await upsertWorkflowStep(tx, {
              orderId: queueItem.order_id,
              stepKey: 'idoklad_exported',
              status: 'done',
              attemptCount: queueItem.retry_count + 1,
              lastError: null,
              metadata: {
                queueItemId: queueItem.id,
                invoiceId: result.invoiceId,
                documentNumber: result.documentNumber,
              },
            });
          });

          summary.succeeded += 1;
          continue;
        }

        if (queueItem.service === 'email') {
          const emailType = queueItem.payload?.emailType;
          if (!emailType) {
            throw new Error('Missing emailType in email queue payload.');
          }

          await sendOrderEmail(sql, {
            orderId: queueItem.order_id,
            emailType,
          });

          await sql.begin(async (tx) => {
            await tx`
              update public.export_queue
              set
                status = 'done',
                completed_at = now(),
                last_error = null
              where id = ${queueItem.id}::uuid
            `;

            await tx`
              insert into public.order_events (
                order_id,
                event_type,
                from_status,
                to_status,
                details,
                actor
              ) values (
                ${queueItem.order_id}::uuid,
                'email',
                null,
                null,
                ${JSON.stringify({
                  service: 'email',
                  emailType,
                  queueItemId: queueItem.id,
                })}::jsonb,
                'system'
              )
            `;

            await upsertWorkflowStep(tx, {
              orderId: queueItem.order_id,
              stepKey: 'customer_email_sent',
              status: 'done',
              attemptCount: queueItem.retry_count + 1,
              lastError: null,
              metadata: {
                queueItemId: queueItem.id,
                emailType,
              },
            });
          });

          summary.succeeded += 1;
          continue;
        }

        throw new Error(`Unsupported export service: ${queueItem.service}`);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown export error.';
        const nextRetryCount = queueItem.retry_count + 1;
        const shouldFail = nextRetryCount >= queueItem.max_retries;
        const backoffMinutes = 2 ** nextRetryCount;

        await sql.begin(async (tx) => {
          const orderRows = await tx<{ status: string }[]>`
            select status
            from public.orders
            where id = ${queueItem.order_id}::uuid
            limit 1
          `;

          const previousStatus = orderRows[0]?.status ?? null;

          await tx`
            update public.export_queue
            set
              status = ${shouldFail ? 'failed' : 'pending'},
              retry_count = ${nextRetryCount},
              last_error = ${message},
              next_retry_at = ${shouldFail ? null : new Date(Date.now() + (backoffMinutes * 60 * 1000)).toISOString()},
              completed_at = ${shouldFail ? new Date().toISOString() : null}
            where id = ${queueItem.id}::uuid
          `;

          if (queueItem.service === 'basecom') {
            const failPl = queueItem.payload as Record<string, unknown> | null | undefined;
            const isPipedriveSetStatusOnly = failPl?.pipedriveInboundSetStatus === true;
            if (!isPipedriveSetStatusOnly) {
              await tx`
                update public.orders
                set
                  basecom_status = ${shouldFail ? 'failed' : 'pending'},
                  status = ${shouldFail ? 'failed' : 'paid'},
                  retry_count = ${nextRetryCount}
                where id = ${queueItem.order_id}::uuid
              `;
            }

            await upsertWorkflowStep(tx, {
              orderId: queueItem.order_id,
              stepKey: 'basecom_exported',
              status: shouldFail ? 'failed' : 'pending',
              attemptCount: nextRetryCount,
              lastError: message,
              metadata: {
                queueItemId: queueItem.id,
                retryCount: nextRetryCount,
                maxRetries: queueItem.max_retries,
                nextRetryInMinutes: shouldFail ? null : backoffMinutes,
                pipedriveInboundSetStatus: isPipedriveSetStatusOnly,
              },
            });
          }

          if (queueItem.service === 'idoklad') {
            await tx`
              update public.orders
              set
                invoice_status = ${shouldFail ? 'failed' : 'pending'}
              where id = ${queueItem.order_id}::uuid
            `;

            await upsertWorkflowStep(tx, {
              orderId: queueItem.order_id,
              stepKey: 'idoklad_exported',
              status: shouldFail ? 'failed' : 'pending',
              attemptCount: nextRetryCount,
              lastError: message,
              metadata: {
                queueItemId: queueItem.id,
                retryCount: nextRetryCount,
                maxRetries: queueItem.max_retries,
                nextRetryInMinutes: shouldFail ? null : backoffMinutes,
              },
            });
          }

          if (queueItem.service === 'email') {
            await upsertWorkflowStep(tx, {
              orderId: queueItem.order_id,
              stepKey: 'customer_email_sent',
              status: shouldFail ? 'failed' : 'pending',
              attemptCount: nextRetryCount,
              lastError: message,
              metadata: {
                queueItemId: queueItem.id,
                retryCount: nextRetryCount,
                maxRetries: queueItem.max_retries,
                nextRetryInMinutes: shouldFail ? null : backoffMinutes,
                emailType: queueItem.payload?.emailType ?? null,
              },
            });
          }

          await tx`
            insert into public.order_events (
              order_id,
              event_type,
              from_status,
              to_status,
              details,
              actor
            ) values (
              ${queueItem.order_id}::uuid,
              ${queueItem.service === 'email' ? 'email' : 'export'},
              ${previousStatus},
              ${queueItem.service === 'basecom' ? (shouldFail ? 'failed' : 'paid') : null},
              ${JSON.stringify({
                service: queueItem.service,
                queueItemId: queueItem.id,
                retryCount: nextRetryCount,
                maxRetries: queueItem.max_retries,
                error: message,
                nextRetryInMinutes: shouldFail ? null : backoffMinutes,
              })}::jsonb,
              'system'
            )
          `;
        });

        summary.failed += 1;
      }
    }

    return jsonResponse(req, summary);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Queue processing failed.';
    return jsonResponse(req, { error: message }, 500);
  } finally {
    await sql.end({ timeout: 5 });
  }
});
