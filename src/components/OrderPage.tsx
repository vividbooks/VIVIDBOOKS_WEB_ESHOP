import React, { Fragment, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { CLOVEK_A_JEHO_SVET, catalogGroupMembers, catalogGroupOf, catalogSubjectRank } from '../utils/catalogGroups';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router';
import { motion, AnimatePresence } from 'motion/react';
import { privacyPolicyUrl } from '../utils/publicSiteUrl';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  AlertCircle,
  Search,
  Building2,
  Loader2,
  Minus,
  Plus,
  Truck,
  User,
  Home,
  MapPin,
  Phone,
} from 'lucide-react';
import { useProducts } from '../contexts/ProductsContext';
import { useCart } from '../contexts/CartContext';
import { useOrderNav } from '../contexts/OrderNavContext';
import { SEOHead } from './SEOHead';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './ui/tooltip';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { projectId, publicAnonKey } from '../utils/supabase/info';
import { parseSchoolAddress } from '../utils/parseSchoolAddress';
import { CheckoutSummaryCard } from './checkout/CheckoutSummaryCard';
import { formatPrice } from './checkout/formatPrice';
import { Elements } from '@stripe/react-stripe-js';
import { useStripePublishableKey } from '../utils/stripe/useStripePublishableKey';
import { PaymentMethodSection } from './checkout/PaymentMethodCards';
import { StripePaymentSubmitForm } from './checkout/StripePaymentSubmitForm';
import { CheckoutWalletQrPanel } from './checkout/CheckoutWalletQrPanel';
import { getProductUnitPriceInHaler, getProductVariantId } from './cartUpsellUtils';
import {
  allocateSubjectBundleQuantities,
  bundleIsNxPlusOneSubject,
  bundleWorkbookSlotCountForSchoolOrder,
  bundlesUntilNextFree,
  freeBundleCount,
  normalizeBundleChoiceGroups,
  normalizeFreeEveryN,
  subjectBundleQtySummary,
  subjectBundleSelectionPaidListSumHaler,
  type ProductBundleRecord,
} from '../utils/bundlePricing';
import { flashInvalidField } from '../utils/formFieldHighlight';
import { publicAssetUrl } from '../utils/publicAssetUrl';
import {
  clearSchoolOrderDraft,
  hasSchoolOrderDraft,
  readSchoolOrderDraft,
  sanitizeSubjectBundleSelections,
  writeSchoolOrderDraft,
} from '../utils/schoolOrderDraft';
import { AddressStreetAutocomplete } from './AddressStreetAutocomplete';
import {
  isValidEmailFormat,
  EMAIL_FORMAT_HINT_CS,
  EMAIL_MX_REJECT_CS,
} from '../utils/emailValidation';
import {
  loadSavedCheckoutAddresses,
  rememberCheckoutAddress,
  type SavedCheckoutAddress,
} from '../utils/checkoutSavedAddresses';
import { loadSavedDvppContacts, type SavedDvppContact } from '../utils/dvppSavedContacts';
import { isValidCZSKPostalCode, POSTAL_CODE_HINT_CS } from '../utils/postalCodeCZSK';
import { hasStreetWithHouseNumber, STREET_NUMBER_HINT_CS } from '../utils/streetHouseNumberCZ';
import { checkoutTextInputClass } from '../utils/formFieldClasses';
import { appPath } from '../utils/appBaseUrl';
import { buildThankYouUrlAfterPayment, storePaymentIntentTrackingToken } from '../utils/checkoutThankYouRedirect';
import { usePacketaApiKey } from '../utils/packeta/usePacketaApiKey';
import { pushSchoolOrderStep, pushSchoolOrderSubmit } from '../utils/dataLayerEcommerce';
import { checkCzechPhone, isValidCzechPhone, PHONE_CZ_COURIER_NOTE_SCHOOL } from '../utils/phoneCZ';
import { checkFullName, isValidFullName } from '../utils/personName';
import { useVividbooksPresence } from '@/lib/vividbooksPresence';
import { MathInteractiveMeter } from './MathInteractiveIncluded';

const FF = { fontFamily: "'Fenomen Sans', sans-serif" } as const;

const CREATE_PAYMENT_INTENT_URL = `https://${projectId}.supabase.co/functions/v1/create-payment-intent`;
const RESUME_CHECKOUT_URL = `https://${projectId}.supabase.co/functions/v1/resume-checkout`;
const MAKE_SERVER_FN = `https://${projectId}.supabase.co/functions/v1/make-server-93a20b6f`;

const SCHOOL_ORDER_STEPS = [
  { id: 1 as const, label: 'Co objedn\u00e1v\u00e1te' },
  { id: 2 as const, label: 'Po\u010dty' },
  { id: 3 as const, label: '\u00dadaje' },
  { id: 4 as const, label: 'Doprava' },
  { id: 5 as const, label: 'Platba' },
  { id: 6 as const, label: 'Potvrzen\u00ed' },
];

type SchoolOrderStep = typeof SCHOOL_ORDER_STEPS[number]['id'];

const SCHOOL_ORDER_STEP_SLUGS: Record<SchoolOrderStep, string> = {
  1: 'selection',
  2: 'counts',
  3: 'details',
  4: 'shipping',
  5: 'payment',
  6: 'confirmation',
};

const SCHOOL_ORDER_STEP_EVENT_NAMES: Record<SchoolOrderStep, string> = {
  1: 'school_order_selection',
  2: 'school_order_counts',
  3: 'school_details',
  4: 'shipping',
  5: 'payment',
  6: 'confirmation',
};

function schoolOrderStepFromSearch(search: URLSearchParams): SchoolOrderStep | null {
  const raw = search.get('step')?.trim().toLowerCase();
  if (!raw) return null;
  if (/^[1-6]$/.test(raw)) return Number(raw) as SchoolOrderStep;
  const entry = Object.entries(SCHOOL_ORDER_STEP_SLUGS).find(([, slug]) => slug === raw);
  return entry ? (Number(entry[0]) as SchoolOrderStep) : null;
}

/* ── Subject definitions ─────────────────────────────────────── */
const SUBJECTS_2 = [
  { key: 'Matematika 2. stupe\u0148', label: 'Matematika' },
  { key: 'Fyzika',                 label: 'Fyzika' },
  { key: 'P\u0159\u00edrodopis',   label: 'P\u0159\u00edrodopis' },
  { key: 'Chemie',                 label: 'Chemie' },
];
const SUBJECTS_1 = [
  { key: 'Matematika 1. stupe\u0148', label: 'Matematika' },
  { key: 'Prvouka',                   label: 'Prvouka' },
  { key: '\u010cesk\u00fd jazyk',      label: '\u010cesk\u00fd jazyk' },
];

const FORM_TYPES = [
  { key: 'digital',   label: 'Digit\u00e1ln\u00ed u\u010debnici',          color: '#FDE68A', textColor: '#92400E' },
  { key: 'workbook',  label: 'Pracovn\u00ed se\u0161ity a u\u010debnice',   color: '#FDE68A', textColor: '#92400E' },
  { key: 'vividboard',label: 'N\u00e1stroj Vividboard',                    color: '#FECACA', textColor: '#991B1B' },
] as const;

type FormTypeKey = typeof FORM_TYPES[number]['key'];

/* ── Positions ───────────────────────────────────────────────── */
const POSITIONS = [
  'U\u010ditel/ka na Z\u0160',
  'U\u010ditel/ka na S\u0160',
  '\u0158editel/ka \u0161koly',
  'Z\u00e1stupce/kyn\u011b \u0159editele',
  'V\u00fdchovn\u00fd poradce',
  'Metodik/\u010dka',
  'Hospod\u00e1\u0159',
  'Jin\u00e9',
];

/* ── License duration options ────────────────────────────────── */
const LICENSE_YEARS = [1, 2, 3];

/** Pro školní objednávky nabízíme pouze PPL (cena v haléřích). */
type SchoolShippingMethod = 'dpd' | 'zasilkovna' | 'gls' | 'ppl';
const SHIPPING_OPTIONS: Array<{ id: SchoolShippingMethod; label: string; price: number }> = [
  { id: 'ppl', label: 'PPL', price: 9900 },
];

const PACKETA_WIDGET_URL = 'https://widget.packeta.com/v6/www/js/library.js';

/** Info při kombinaci tiskovin + digitální licence (kroky s dopravou zůstávají). */
const DIGITAL_WITH_PRINT_INFO =
  'Na digit\u00e1ln\u00ed licenci v\u00e1m za\u0161leme kalkulaci p\u0159esn\u011b pro va\u0161i \u0161kolu. Digit\u00e1ln\u00ed licence se v tomto formul\u00e1\u0159i neplat\u00ed \u2014 domluv\u00edme ji s v\u00e1mi zvl\u00e1\u0161\u0165.';

/** Stejné položky jako v pokladně — u karty i Stripe Payment Element jako v pokladně. */
type SchoolPaymentPref = 'apple_pay' | 'google_pay' | 'card' | 'transfer';
const SCHOOL_PAYMENT_OPTIONS: Array<{
  id: SchoolPaymentPref;
  label: string;
  description: string;
  priceLabel: string;
}> = [
  {
    id: 'transfer',
    label: 'Na fakturu (převodem)',
    description: 'Fakturu vystavíme na školu podle vyplněných údajů.',
    priceLabel: 'Zdarma',
  },
  {
    id: 'apple_pay',
    label: 'Apple Pay',
    description:
      'Na iPhonu přímo v prohlížeči. U široké obrazovky zobrazíme QR — platbu dokončíte v telefonu.',
    priceLabel: 'Zdarma',
  },
  {
    id: 'google_pay',
    label: 'Google Pay',
    description:
      'Na Androidu přímo v prohlížeči. U široké obrazovky zobrazíme QR — platbu dokončíte v telefonu.',
    priceLabel: 'Zdarma',
  },
  {
    id: 'card',
    label: 'Online platba kartou',
    description: 'Zaplatíte hned kartou.',
    priceLabel: 'Zdarma',
  },
];

/* ── Input class ─────────────────────────────────────────────── */
const INPUT_CLS = "w-full bg-white border border-[#001161]/10 rounded-[12px] px-4 py-3 text-[15px] text-[#001161] placeholder-[#001161]/40 outline-none focus:border-[#5B4FD8] focus:ring-2 focus:ring-[#5B4FD8]/15 transition-all";

interface Product {
  id: string; name: string; price: string; priceType: string;
  category: string; type: string; image: string | null; note?: string;
  shoptetId?: string | null; basecomSku?: string | null;
}

interface DeliveryAddressState {
  recipientName: string;
  deliveryStreet: string;
  deliveryCity: string;
  deliveryZip: string;
}

/* ── Presentational bits musí být mimo OrderPage: jinak je při každém setState
    nová funkce komponenty → React remountuje řádky → sekání a „zpožděné“ kliky ── */
function OrderStepper({ value, onChange, min = 0, max = 9999, step = 1, unit = '' }: {
  value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; unit?: string;
}) {
  return (
    <div className="flex w-full max-w-[220px] items-center justify-center gap-2 sm:w-auto sm:max-w-none sm:justify-end sm:gap-1">
      <button type="button" onClick={() => onChange(Math.max(min, value - step))}
        className="size-10 bg-[#26356B] hover:bg-[#001161] rounded-lg flex items-center justify-center text-white cursor-pointer transition-colors shrink-0 sm:size-9 touch-manipulation">
        <Minus className="w-4 h-4" />
      </button>
      <div className="min-w-[4.5rem] flex-1 text-center font-['Fenomen_Sans',sans-serif] font-bold text-[15px] text-[#001161] sm:min-w-[80px] sm:flex-none">
        {value}{unit ? `\u00a0${unit}` : ''}
      </div>
      <button type="button" onClick={() => onChange(Math.min(max, value + step))}
        className="size-10 bg-[#26356B] hover:bg-[#001161] rounded-lg flex items-center justify-center text-white cursor-pointer transition-colors shrink-0 sm:size-9 touch-manipulation">
        <Plus className="w-4 h-4" />
      </button>
    </div>
  );
}

function OrderCheckboxRow({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-[14px] transition-all cursor-pointer text-left border-2 sm:px-4 ${
        active ? 'bg-[#001161]/6 border-[#001161]/20' : 'bg-white border-transparent hover:border-[#001161]/10 hover:bg-[#001161]/3'
      }`}
    >
      <span
        className={`w-5 h-5 rounded-[6px] flex items-center justify-center shrink-0 border-2 transition-all ${
          active ? 'bg-[#001161] border-[#001161]' : 'bg-transparent border-[#001161]/25'
        }`}
      >
        {active && (
          <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
          </svg>
        )}
      </span>
      <span style={FF} className="min-w-0 flex-1 text-[15px] text-[#001161] leading-tight sm:text-[16px]">
        {label}
      </span>
    </button>
  );
}

const SIDEBAR_CHK =
  'h-[15px] w-[15px] shrink-0 rounded-[3px] border border-[#001161]/30 bg-white text-[#001161] accent-[#001161] focus:outline-none focus:ring-2 focus:ring-[#001161]/15 focus:ring-offset-1';

/** Jednoduchý řádek v sidebaru — checkbox + text, volitelně odsazený pod skupinou */
function OrderSidebarCheckboxRow({
  active,
  label,
  onClick,
  nested,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  nested?: boolean;
}) {
  return (
    <label
      className={`flex items-center gap-2.5 cursor-pointer rounded-lg py-1.5 pr-2 transition-colors hover:bg-[#001161]/[0.05] ${
        nested ? 'pl-1' : 'pl-2'
      }`}
    >
      <input
        type="checkbox"
        checked={active}
        onChange={() => onClick()}
        className={SIDEBAR_CHK}
      />
      <span
        style={FF}
        className="text-[13px] leading-snug text-[#001161] select-none [font-weight:600]"
      >
        {label}
      </span>
    </label>
  );
}

/** Hlavička stupně s checkboxem — vybere / odznačí celý stupeň (s fallbackem alespoň jeden předmět) */
function OrderSidebarGradeHeader({
  title,
  groupKeys,
  selectedKeys,
  onToggleGroup,
}: {
  title: string;
  groupKeys: string[];
  selectedKeys: string[];
  onToggleGroup: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const allSelected = groupKeys.length > 0 && groupKeys.every((k) => selectedKeys.includes(k));
  const someSelected = groupKeys.some((k) => selectedKeys.includes(k));

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.indeterminate = someSelected && !allSelected;
  }, [someSelected, allSelected]);

  return (
    <label className="flex items-center gap-2.5 cursor-pointer select-none pb-1 border-b border-[#001161]/[0.08]">
      <input
        ref={inputRef}
        type="checkbox"
        checked={allSelected}
        onChange={onToggleGroup}
        className={SIDEBAR_CHK}
      />
      <span style={FF} className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#001161]/70">
        {title}
      </span>
    </label>
  );
}

/** Nadpis sekce bez checkboxu (Forma) — zarovnání s nadpisy stupňů (prázdný sloupec místo checkboxu) */
function OrderSidebarSectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 pb-1 border-b border-[#001161]/[0.08] mb-2">
      <span className="w-[15px] shrink-0" aria-hidden />
      <span style={FF} className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#001161]/70">
        {children}
      </span>
    </div>
  );
}

function OrderInlineCheckboxPill({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-2 px-3 py-2 rounded-[12px] border transition-all cursor-pointer ${
        active ? 'bg-[#001161] text-white border-[#001161]' : 'bg-white/80 text-[#001161] border-[#001161]/10 hover:border-[#001161]/20'
      }`}
    >
      <span
        className={`w-4 h-4 rounded-[5px] flex items-center justify-center shrink-0 border ${
          active ? 'bg-white border-white text-[#001161]' : 'bg-transparent border-[#001161]/25 text-transparent'
        }`}
      >
        <Check className="w-3 h-3" />
      </span>
      <span style={FF} className="text-[13px] font-semibold leading-none whitespace-nowrap">
        {label}
      </span>
    </button>
  );
}

function workbookQuantitiesRecordsEqual(a: Record<string, number>, b: Record<string, number>) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if ((a[k] ?? 0) !== (b[k] ?? 0)) return false;
  }
  return true;
}

/* ─────────────────────────────────────────────────────────────── */
export function OrderPage() {
  const navigate   = useNavigate();
  const location   = useLocation();
  const [searchParams] = useSearchParams();
  const { products, isLoading } = useProducts();
  const { items, addItem, updateQuantity: updateCartQuantity, removeItem } = useCart();
  const { step, setStep, submitting, setSubmitting, registerStep1Guard, tryAdvanceFromStep1 } = useOrderNav();
  const [draftHydrated, setDraftHydrated] = useState(false);

  const prevPathRef = useRef<string>('');
  useEffect(() => {
    if (location.pathname === '/objednat' && prevPathRef.current !== '/objednat') {
      const requestedStep = schoolOrderStepFromSearch(searchParams);
      const savedDraft = readSchoolOrderDraft();
      const canOpenRequestedStep =
        requestedStep != null &&
        (requestedStep === 1 || items.length > 0 || hasSchoolOrderDraft(savedDraft));
      setStep(canOpenRequestedStep ? requestedStep : 1);
    }
    prevPathRef.current = location.pathname;
  }, [items.length, location.pathname, searchParams, setStep]);

  useEffect(() => {
    if (location.pathname !== '/objednat') return;
    const stepSlug = SCHOOL_ORDER_STEP_SLUGS[step];
    if (searchParams.get('step') === stepSlug) return;
    const next = new URLSearchParams(searchParams);
    next.set('step', stepSlug);
    navigate(`${location.pathname}?${next.toString()}${location.hash}`, { replace: true });
  }, [location.hash, location.pathname, navigate, searchParams, step]);

  const [flowError, setFlowError] = useState('');

  useEffect(() => {
    setFlowError('');
  }, [step]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const media = window.matchMedia('(min-width: 1024px)');
    const apply = () => setIsDesktopPaymentView(media.matches);
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, []);

  const { publishableKey, stripePromise, stripePkLoading } = useStripePublishableKey();
  const { packetaApiKey, packetaKeyLoading, ensurePacketaApiKey } = usePacketaApiKey();

  /* ── pre-select from location state / URL param ── */
  const preselectedCategory =
    (location.state as { category?: string } | null)?.category ??
    searchParams.get('predmet') ?? null;

  /* ── sidebar filter state ── */
  const allSubjectKeys = [...SUBJECTS_2.map(s => s.key), ...SUBJECTS_1.map(s => s.key)];

  const initSubjects = () => {
    if (preselectedCategory) {
      const match = allSubjectKeys.find(k => k.toLowerCase().includes(preselectedCategory.toLowerCase()) || preselectedCategory.toLowerCase().includes(k.toLowerCase().split(' ')[0]));
      return match ? [match] : allSubjectKeys;
    }
    return allSubjectKeys;
  };

  const [selSubjects, setSelSubjects] = useState<string[]>([]);
  const [selTypes, setSelTypes]       = useState<FormTypeKey[]>([]);

  /** Bez tiskovin — jen digitální licence a/nebo Vividboard → po údajích rovnou odeslat, bez dopravy/platby/shrnutí. */
  const isDigitalServicesOnly = useMemo(
    () => !selTypes.includes('workbook') && (selTypes.includes('digital') || selTypes.includes('vividboard')),
    [selTypes],
  );
  /** Tiskoviny + digitál → doprava/platba zůstávají; digitální licence se kalkuluje zvlášť. */
  const showDigitalPlusPrintNotice = useMemo(
    () => selTypes.includes('workbook') && selTypes.includes('digital'),
    [selTypes],
  );
  const visibleOrderSteps = useMemo(
    () => (isDigitalServicesOnly ? SCHOOL_ORDER_STEPS.filter((s) => s.id <= 3) : SCHOOL_ORDER_STEPS),
    [isDigitalServicesOnly],
  );

  useEffect(() => {
    if (isDigitalServicesOnly && step > 3) {
      setStep(3);
    }
  }, [isDigitalServicesOnly, step, setStep]);

  /* ── product quantities ── */
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [schoolBundleQtyById, setSchoolBundleQtyById] = useState<Record<string, number>>({});
  /** Jedna sada předmětového balíčku: productId → ks (nx_plus_one_subject). */
  const [schoolSubjectBundleSelectionsById, setSchoolSubjectBundleSelectionsById] = useState<
    Record<string, Record<string, number>>
  >({});
  const [publicProductBundles, setPublicProductBundles] = useState<ProductBundleRecord[]>([]);
  const appliedSchoolBundleNavKeysRef = useRef<Set<string>>(new Set());
  const appliedSchoolSubjectBundleNavKeysRef = useRef<Set<string>>(new Set());
  const schoolSubjectBundleSelectionsRef = useRef(schoolSubjectBundleSelectionsById);
  schoolSubjectBundleSelectionsRef.current = schoolSubjectBundleSelectionsById;

  /* ── digital / vividboard ── */
  const [students2, setStudents2]   = useState(100);
  const [licYears, setLicYears]     = useState(1);
  const [digitalSubjects, setDigitalSubjects] = useState<string[]>([]);
  /** Pořadí předmětů jako u pilulek licence (2. st. → 1. st.). */
  const orderedSchoolSubjectKeys = useMemo(
    () => [...SUBJECTS_2.map((s) => s.key), ...SUBJECTS_1.map((s) => s.key)],
    [],
  );
  const [vividboardCount, setVividboardCount] = useState(1);
  const [shipping, setShipping] = useState<{
    method: SchoolShippingMethod;
    price: number;
    pickupPointId?: string;
    pickupPointName?: string;
    pickupPointStreet?: string;
    pickupPointCity?: string;
    pickupPointZip?: string;
  }>({ method: 'ppl', price: 9900 });
  const [paymentMethod, setPaymentMethod] = useState<SchoolPaymentPref>('transfer');
  const [packetaLoading, setPacketaLoading] = useState(false);
  const [packetaError, setPacketaError] = useState('');
  const [schoolShippingError, setSchoolShippingError] = useState('');
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [paymentIntentId, setPaymentIntentId] = useState<string | null>(null);
  const [schoolPaymentIntentLoading, setSchoolPaymentIntentLoading] = useState(false);
  const [schoolPaymentIntentError, setSchoolPaymentIntentError] = useState('');
  const [schoolPaymentResumeToken, setSchoolPaymentResumeToken] = useState<string | null>(null);
  const [thankYouTrackingToken, setThankYouTrackingToken] = useState<string | null>(null);
  const [isDesktopPaymentView, setIsDesktopPaymentView] = useState(false);
  const lastSchoolPaymentKeyRef = useRef<string | null>(null);
  const schoolPaymentIntentFetchRef = useRef<AbortController | null>(null);

  /* ── contact form ── */
  const [form, setForm] = useState({
    name: '', email: '', phone: '', position: '', gdpr: false, newsletter: false,
    schoolName: '', ico: '', street: '', city: '', zip: '',
  });

  /**
   * Kdo je přihlášený v aplikaci učebnic (cookie na `.vividbooks.com`). Slouží jen k
   * předvyplnění prázdných polí — objednávka se pořád identifikuje tím, co je ve formuláři.
   */
  const appPresence = useVividbooksPresence();
  useEffect(() => {
    if (!appPresence) return;
    setForm((prev) => {
      const next = {
        ...prev,
        name: prev.name || appPresence.name,
        email: prev.email || appPresence.email || '',
        schoolName: prev.schoolName || appPresence.school || '',
      };
      const unchanged =
        next.name === prev.name && next.email === prev.email && next.schoolName === prev.schoolName;
      return unchanged ? prev : next;
    });
  }, [appPresence]);

  /** Škola s IČO platí jen na fakturu — stejně jako pokladna e-shopu (CheckoutPage).
   *  Server (create-payment-intent) kartu pro IČO odmítá, dřív tu proto byla předvybraná karta,
   *  která skončila chybou a zašedlým „Pokračovat“. */
  const hasSchoolIco = form.ico.trim().replace(/\s/g, '').length > 0;
  const schoolPaymentOptionsVisible = useMemo(
    () => SCHOOL_PAYMENT_OPTIONS.filter((o) => (hasSchoolIco ? o.id === 'transfer' : o.id !== 'transfer')),
    [hasSchoolIco],
  );

  useEffect(() => {
    if (hasSchoolIco && paymentMethod !== 'transfer') {
      setPaymentMethod('transfer');
    } else if (!hasSchoolIco && paymentMethod === 'transfer') {
      setPaymentMethod('card');
    }
  }, [paymentMethod, hasSchoolIco]);

  const [hasSeparateDeliveryAddress, setHasSeparateDeliveryAddress] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState<DeliveryAddressState>({
    recipientName: '',
    deliveryStreet: '',
    deliveryCity: '',
    deliveryZip: '',
  });
  const [submitted,  setSubmitted]  = useState(false);
  const [formError,  setFormError]  = useState('');
  /** Které pole kontaktu označit červeně po validateContactStep / MX (id jako `order-field-street`). */
  const [contactInvalidFieldId, setContactInvalidFieldId] = useState<string | null>(null);
  const clearContactFormError = useCallback(() => {
    setFormError('');
    setContactInvalidFieldId(null);
  }, []);
  const [savedAddresses, setSavedAddresses] = useState<SavedCheckoutAddress[]>([]);
  const [savedDvppIdentities, setSavedDvppIdentities] = useState<SavedDvppContact[]>([]);
  const [emailMxHint, setEmailMxHint] = useState('');
  const [emailMxChecking, setEmailMxChecking] = useState(false);
  const [continueEmailMx, setContinueEmailMx] = useState(false);
  const emailMxDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applySavedCheckoutAddress = useCallback((a: SavedCheckoutAddress) => {
    setForm((prev) => ({
      ...prev,
      street: a.street,
      city: a.city,
      zip: a.zip,
    }));
    clearContactFormError();
  }, [clearContactFormError]);

  const applySavedToDelivery = useCallback((a: SavedCheckoutAddress) => {
    setDeliveryAddress((prev) => ({
      ...prev,
      deliveryStreet: a.street,
      deliveryCity: a.city,
      deliveryZip: a.zip,
    }));
    clearContactFormError();
  }, [clearContactFormError]);

  /* ── school autocomplete ── */
  const [schoolResults, setSchoolResults] = useState<{ ico: string; name: string; address?: string }[]>([]);
  const [schoolOpen,    setSchoolOpen]    = useState(false);
  const [schoolBusy,    setSchoolBusy]    = useState(false);
  const schoolRef  = useRef<HTMLDivElement>(null);
  const schoolTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const schoolAddressFetchSeq = useRef(0);

  useEffect(() => {
    const draft = readSchoolOrderDraft();
    if (draft) {
      if (draft.selSubjects.length > 0) setSelSubjects(draft.selSubjects);
      if (draft.selTypes.length > 0) setSelTypes(draft.selTypes as FormTypeKey[]);
      if (draft.students2 > 0) setStudents2(draft.students2);
      if (draft.licYears > 0) setLicYears(draft.licYears);
      if (draft.digitalSubjects.length > 0) setDigitalSubjects(draft.digitalSubjects);
      if (draft.vividboardCount > 0) setVividboardCount(draft.vividboardCount);
      const bq = draft.bundleQuantities;
      if (bq && typeof bq === 'object') {
        const next: Record<string, number> = {};
        for (const [k, v] of Object.entries(bq)) {
          const n = Math.floor(Number(v));
          if (n > 0) next[k] = n;
        }
        if (Object.keys(next).length > 0) setSchoolBundleQtyById(next);
      }
      const sb = draft.subjectBundleSelections;
      if (sb && typeof sb === 'object') {
        const cleaned = sanitizeSubjectBundleSelections(sb);
        if (Object.keys(cleaned).length > 0) setSchoolSubjectBundleSelectionsById(cleaned);
      }
    }
    setDraftHydrated(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch(`${MAKE_SERVER_FN}/product-bundles`, { headers: { Authorization: `Bearer ${publicAnonKey}` } })
      .then((r) => (r.ok ? r.json() : { bundles: [] }))
      .then((j) => {
        if (!cancelled) setPublicProductBundles(Array.isArray(j.bundles) ? j.bundles : []);
      })
      .catch(() => {
        if (!cancelled) setPublicProductBundles([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setSavedAddresses(loadSavedCheckoutAddresses());
    setSavedDvppIdentities(loadSavedDvppContacts());
  }, []);

  useEffect(() => {
    const email = form.email.trim();
    if (!email) {
      setEmailMxHint('');
      setEmailMxChecking(false);
      return;
    }
    if (!isValidEmailFormat(email)) {
      setEmailMxHint('');
      setEmailMxChecking(false);
      return;
    }
    if (emailMxDebounceRef.current) clearTimeout(emailMxDebounceRef.current);
    setEmailMxChecking(true);
    setEmailMxHint('');
    emailMxDebounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(
          `${MAKE_SERVER_FN}/validate-email?email=${encodeURIComponent(email)}`,
          { headers: { Authorization: `Bearer ${publicAnonKey}` } },
        );
        const data = (await res.json()) as { ok?: boolean; message?: string };
        if (data.ok) {
          setEmailMxHint('');
        } else {
          setEmailMxHint(typeof data.message === 'string' ? data.message : EMAIL_MX_REJECT_CS);
        }
      } catch {
        setEmailMxHint('');
      } finally {
        setEmailMxChecking(false);
      }
    }, 480);
    return () => {
      if (emailMxDebounceRef.current) clearTimeout(emailMxDebounceRef.current);
    };
  }, [form.email]);

  useEffect(() => {
    const add = (location.state as { addSchoolBundle?: { id: string } } | null)?.addSchoolBundle;
    if (!add?.id) return;
    const k = location.key;
    if (appliedSchoolBundleNavKeysRef.current.has(k)) return;
    appliedSchoolBundleNavKeysRef.current.add(k);
    setSchoolBundleQtyById((prev) => ({ ...prev, [add.id]: (prev[add.id] || 0) + 1 }));
    setSelTypes((prev) => (prev.includes('workbook') ? prev : [...prev, 'workbook']));
    navigate(`${location.pathname}${location.search}`, { replace: true, state: {} });
  }, [location.state, location.key, location.pathname, location.search, navigate]);

  useEffect(() => {
    const add = (location.state as { addSchoolSubjectBundle?: { bundleId: string; quantities: Record<string, number> } } | null)?.addSchoolSubjectBundle;
    if (!add?.bundleId) return;
    const k = location.key;
    if (appliedSchoolSubjectBundleNavKeysRef.current.has(k)) return;
    appliedSchoolSubjectBundleNavKeysRef.current.add(k);
    const cleanedMap = sanitizeSubjectBundleSelections({ [add.bundleId]: add.quantities });
    const cleaned = cleanedMap[add.bundleId];
    if (!cleaned || Object.keys(cleaned).length === 0) {
      navigate(`${location.pathname}${location.search}`, { replace: true, state: {} });
      return;
    }
    const existing = schoolSubjectBundleSelectionsRef.current[add.bundleId];
    const same = !existing || workbookQuantitiesRecordsEqual(existing, cleaned);
    setSchoolBundleQtyById((qPrev) => ({
      ...qPrev,
      [add.bundleId]: same ? (qPrev[add.bundleId] || 0) + 1 : 1,
    }));
    setSchoolSubjectBundleSelectionsById((prev) => ({ ...prev, [add.bundleId]: cleaned }));
    setSelTypes((prev) => (prev.includes('workbook') ? prev : [...prev, 'workbook']));
    navigate(`${location.pathname}${location.search}`, { replace: true, state: {} });
  }, [location.state, location.key, location.pathname, location.search, navigate]);

  const SCHOOL_SEARCH_FN = `https://${projectId}.supabase.co/functions/v1/make-server-93a20b6f/school-search`;

  const applySchoolAddressFromIco = useCallback(async (icoRaw: string) => {
    const icoDigits = String(icoRaw ?? '').replace(/\D/g, '');
    if (icoDigits.length < 6) return;

    const seq = ++schoolAddressFetchSeq.current;
    try {
      const res = await fetch(
        `${SCHOOL_SEARCH_FN}?ico=${encodeURIComponent(icoDigits)}`,
        { headers: { Authorization: `Bearer ${publicAnonKey}` } },
      );
      const data = await res.json().catch(() => ({}));
      const result = Array.isArray(data.results) ? data.results[0] : undefined;
      if (seq !== schoolAddressFetchSeq.current || !result) return;

      const parsedAddress = parseSchoolAddress(result.address, result.ico);
      setForm((p) => ({
        ...p,
        schoolName: result.name || p.schoolName,
        ico: result.ico ? String(result.ico).replace(/\D/g, '').slice(0, 10) : p.ico,
        street: parsedAddress.street || p.street,
        city: parsedAddress.city || p.city,
        zip: parsedAddress.zip || p.zip,
      }));
    } catch {
      // best-effort
    }
  }, []);

  const applySavedDvppIdentity = useCallback(
    (c: SavedDvppContact) => {
      const icoDigits = c.ico.replace(/\D/g, '').slice(0, 10);
      setSchoolResults([]);
      setSchoolOpen(false);
      setForm((prev) => ({
        ...prev,
        name: c.name.trim(),
        email: c.email.trim(),
        schoolName: c.schoolName.trim(),
        ico: icoDigits,
      }));
      clearContactFormError();
      void applySchoolAddressFromIco(icoDigits);
    },
    [applySchoolAddressFromIco, clearContactFormError],
  );

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (schoolRef.current && !schoolRef.current.contains(e.target as Node)) setSchoolOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const fetchSchools = async (q: string) => {
    if (q.trim().length < 2) { setSchoolResults([]); setSchoolOpen(false); return; }
    setSchoolBusy(true);
    try {
      const res = await fetch(
        `${SCHOOL_SEARCH_FN}?q=${encodeURIComponent(q)}`,
        { headers: { Authorization: `Bearer ${publicAnonKey}` } }
      );
      const data = await res.json();
      setSchoolResults(data.results || []);
      setSchoolOpen((data.results || []).length > 0);
    } catch { setSchoolResults([]); }
    finally { setSchoolBusy(false); }
  };

  const handleSchoolInput = (v: string) => {
    setForm(p => ({ ...p, schoolName: v }));
    if (schoolTimer.current) clearTimeout(schoolTimer.current);
    schoolTimer.current = setTimeout(() => fetchSchools(v), 350);
    clearContactFormError();
  };

  useEffect(() => {
    const icoDigits = form.ico.replace(/\D/g, '');
    if (icoDigits.length < 6) return;

    const timer = window.setTimeout(() => {
      void applySchoolAddressFromIco(form.ico);
    }, 450);

    return () => window.clearTimeout(timer);
  }, [form.ico, applySchoolAddressFromIco]);

  const selectSchool = (s: { ico: string; name: string; address?: string }) => {
    const parsedAddress = parseSchoolAddress(s.address, s.ico);
    const icoStr = String(s.ico ?? '').trim();
    setForm(p => ({
      ...p,
      schoolName: s.name,
      ico: icoStr.replace(/\D/g, '').slice(0, 10),
      street: parsedAddress.street || p.street,
      city: parsedAddress.city || p.city,
      zip: parsedAddress.zip || p.zip,
    }));
    setSchoolOpen(false); setSchoolResults([]);
    void applySchoolAddressFromIco(icoStr);
  };

  /* ── computed products ── */
  const workbooks = useMemo(
    () => products.filter(p => p.type === 'workbook' && !p.hideFromCatalog && p.handedness !== 'left'),
    [products],
  );
  const workbookProductIds = useMemo(() => new Set(workbooks.map((p) => String(p.id))), [workbooks]);
  const productBundlesById = useMemo(() => {
    const m: Record<string, ProductBundleRecord> = {};
    for (const b of publicProductBundles) {
      if (b?.id) m[String(b.id)] = b;
    }
    return m;
  }, [publicProductBundles]);
  const productsByCategory = useMemo(
    () =>
      workbooks.reduce<Record<string, Product[]>>((acc, p) => {
        // Prvouka, Vlastivěda a Přírodověda jako jedna skupina „Člověk a jeho svět“ (jen zobrazení).
        const cat = catalogGroupOf(p.category || 'Ostatn\u00ed');
        if (!acc[cat]) acc[cat] = [];
        acc[cat].push(p);
        return acc;
      }, {}),
    [workbooks],
  );

  const CAT_ORDER = useMemo(
    () => [
      'Matematika 2. stupe\u0148', 'Matematika 1. stupe\u0148',
      'Fyzika', 'P\u0159\u00edrodopis', 'Chemie', '\u010cesk\u00fd jazyk', CLOVEK_A_JEHO_SVET,
    ],
    [],
  );
  const sortedCats = useMemo(
    () =>
      [
        ...CAT_ORDER.filter(c => productsByCategory[c]),
        ...Object.keys(productsByCategory).filter(c => !CAT_ORDER.includes(c)),
      ].filter(c => selSubjects.length === 0 || catalogGroupMembers(c).some(m => selSubjects.includes(m))),
    [CAT_ORDER, productsByCategory, selSubjects],
  );

  useEffect(() => {
    const nextQuantities: Record<string, number> = {};
    items.forEach((item) => {
      if (workbookProductIds.has(String(item.productId))) {
        nextQuantities[String(item.productId)] = item.quantity;
      }
    });
    setQuantities((prev) => (workbookQuantitiesRecordsEqual(prev, nextQuantities) ? prev : nextQuantities));
  }, [items, workbookProductIds]);

  useEffect(() => {
    if (!draftHydrated) return;
    const bundleQuantities = Object.fromEntries(
      Object.entries(schoolBundleQtyById).filter(([, q]) => (q || 0) > 0),
    );
    const subjectBundleSelections = Object.fromEntries(
      Object.entries(schoolSubjectBundleSelectionsById).filter(([bid]) => (schoolBundleQtyById[bid] || 0) > 0),
    );
    const nextDraft = {
      selSubjects,
      selTypes,
      students2,
      licYears,
      digitalSubjects,
      vividboardCount,
      ...(Object.keys(bundleQuantities).length > 0 ? { bundleQuantities } : {}),
      ...(Object.keys(subjectBundleSelections).length > 0 ? { subjectBundleSelections } : {}),
    };
    const noBundles = Object.keys(bundleQuantities).length === 0;
    const noSubjectSel = Object.keys(subjectBundleSelections).length === 0;
    if (
      selSubjects.length === 0 &&
      selTypes.length === 0 &&
      students2 === 100 &&
      licYears === 1 &&
      digitalSubjects.length === 0 &&
      vividboardCount === 1 &&
      noBundles &&
      noSubjectSel
    ) {
      clearSchoolOrderDraft();
      return;
    }
    writeSchoolOrderDraft(nextDraft);
  }, [
    digitalSubjects,
    draftHydrated,
    licYears,
    schoolBundleQtyById,
    schoolSubjectBundleSelectionsById,
    selSubjects,
    selTypes,
    students2,
    vividboardCount,
  ]);

  const syncWorkbookQuantity = useCallback((product: Product, quantity: number) => {
    const nextQuantity = Math.max(0, Math.floor(quantity));
    const variantId = getProductVariantId(product);
    const existing = items.find((item) => item.productId === String(product.id) && item.variantId === variantId);

    if (existing) {
      if (nextQuantity === 0) {
        removeItem(String(product.id), variantId);
      } else {
        updateCartQuantity(String(product.id), variantId, nextQuantity);
      }
      return;
    }

    if (nextQuantity === 0) return;

    addItem({
      productId: String(product.id),
      productName: product.name,
      variantId,
      quantity: nextQuantity,
      unitPrice: getProductUnitPriceInHaler(product),
      imageUrl: product.image || undefined,
      itemGroup: product.category || product.merchCategory || product.type || undefined,
    });
  }, [items, addItem, updateCartQuantity, removeItem]);

  const updateQty = (id: string, delta: number) => {
    const product = products.find((item) => item.id === id);
    if (!product) return;
    syncWorkbookQuantity(product as Product, (quantities[id] || 0) + delta);
  };

  const setQtyInput = (id: string, value: string) => {
    const product = products.find((item) => item.id === id);
    if (!product) return;
    syncWorkbookQuantity(product as Product, parseInt(value.replace(/\D/g, '')) || 0);
  };

  const updateSchoolBundleQty = useCallback((bundleId: string, delta: number) => {
    setSchoolBundleQtyById((prev) => {
      const cur = prev[bundleId] || 0;
      const next = Math.max(0, Math.floor(cur + delta));
      const out = { ...prev };
      if (next <= 0) {
        delete out[bundleId];
        setSchoolSubjectBundleSelectionsById((sPrev) => {
          const sn = { ...sPrev };
          delete sn[bundleId];
          return sn;
        });
      } else out[bundleId] = next;
      return out;
    });
  }, []);

  const setSchoolBundleQtyInput = useCallback((bundleId: string, value: string) => {
    const v = Math.max(0, Math.floor(parseInt(value.replace(/\D/g, ''), 10) || 0));
    setSchoolBundleQtyById((prev) => {
      const out = { ...prev };
      if (v <= 0) {
        delete out[bundleId];
        setSchoolSubjectBundleSelectionsById((sPrev) => {
          const sn = { ...sPrev };
          delete sn[bundleId];
          return sn;
        });
      } else out[bundleId] = v;
      return out;
    });
  }, []);

  const activeSchoolBundleLines = useMemo(
    () =>
      Object.entries(schoolBundleQtyById)
        .filter(([, q]) => (q || 0) > 0)
        .map(([bundleId, qty]) => ({
          bundleId,
          qty,
          bundle: productBundlesById[bundleId],
        })),
    [schoolBundleQtyById, productBundlesById],
  );

  /* ── product sort: krok za krokem → pro všechny → ostatní, pak ročník desc ── */
  const sortProducts = (prods: Product[]) => {
    const getGrade = (name: string) => {
      const m = name.match(/pro\s+(\d+)\.\s*ro/i);
      return m ? parseInt(m[1]) : 0;
    };
    const getSeries = (name: string) => {
      if (/krok za krokem/i.test(name)) return 0;
      if (/pro v[\u0161s]echny/i.test(name)) return 1;
      return 2;
    };
    return [...prods].sort((a, b) => {
      const sr = catalogSubjectRank(a.category) - catalogSubjectRank(b.category);
      if (sr !== 0) return sr;
      const sd = getSeries(a.name) - getSeries(b.name);
      if (sd !== 0) return sd;
      return getGrade(b.name) - getGrade(a.name);
    });
  };

  /* ── součty sešitů — jednotná cena z pole `price` v administraci ── */
  const workbookIndividualTotalKc = Object.entries(quantities).reduce((sum, [id, qty]) => {
    if (!qty) return sum;
    const p = products.find((x) => String(x.id) === String(id));
    return p ? sum + Math.round(getProductUnitPriceInHaler(p) / 100) * qty : sum;
  }, 0);
  const workbookIndividualPcs = Object.values(quantities).reduce((s, q) => s + (q || 0), 0);
  const workbookBundleSubtotalHalers = Object.entries(schoolBundleQtyById).reduce((sum, [bundleId, qty]) => {
    if (!qty) return sum;
    const b = productBundlesById[bundleId];
    if (!b) return sum;
    if (bundleIsNxPlusOneSubject(b)) {
      const sel = schoolSubjectBundleSelectionsById[bundleId];
      const oneSetHaler = sel ? subjectBundleSelectionPaidListSumHaler(products, b, sel) : 0;
      return sum + oneSetHaler * qty;
    }
    /** Každý N-tý balíček zdarma (T-512) — platí se jen placené sady. */
    const paidSets = qty - freeBundleCount(qty, normalizeFreeEveryN(b));
    return sum + Math.max(0, Math.round(b.bundlePriceHaler)) * paidSets;
  }, 0);
  const workbookBundlePcs = Object.entries(schoolBundleQtyById).reduce((s, [bundleId, qty]) => {
    if (!qty) return s;
    const b = productBundlesById[bundleId];
    if (!b) return s + qty;
    if (bundleIsNxPlusOneSubject(b)) {
      const sel = schoolSubjectBundleSelectionsById[bundleId];
      const per = sel
        ? Object.values(sel).reduce((n, q) => n + Math.max(0, Math.floor(Number(q) || 0)), 0)
        : bundleWorkbookSlotCountForSchoolOrder(b, workbookProductIds);
      return s + qty * Math.max(1, per);
    }
    const per = bundleWorkbookSlotCountForSchoolOrder(b, workbookProductIds);
    return s + qty * per;
  }, 0);
  const workbookTotal = workbookIndividualTotalKc + Math.round(workbookBundleSubtotalHalers / 100);
  const workbookItems = workbookIndividualPcs + workbookBundlePcs;
  const hasSchoolWorkbookSelection = workbookIndividualPcs > 0
    || Object.values(schoolBundleQtyById).some((q) => (q || 0) > 0);

  /** Shrnutí vpravo: pouze tato školní objednávka (ne celý B2C košík), v haléřích pro formatPrice. */
  const orderSummaryWorkbookSubtotalHalers = workbookIndividualTotalKc * 100 + workbookBundleSubtotalHalers;
  const showShippingInOrderSummary = step >= 4 && !isDigitalServicesOnly;
  const orderSummaryShippingHalers = showShippingInOrderSummary ? shipping.price : 0;
  const orderSummaryGrandHalers = orderSummaryWorkbookSubtotalHalers + orderSummaryShippingHalers;
  const schoolTrackingItems = useMemo(() => {
    const workbookCartItems = items.filter((item) => workbookProductIds.has(String(item.productId)));
    const bundleItems = Object.entries(schoolBundleQtyById)
      .filter(([, qty]) => (qty || 0) > 0)
      .map(([bundleId, quantity]) => {
        const bundle = productBundlesById[bundleId];
        if (!bundle) return null;
        const selection = schoolSubjectBundleSelectionsById[bundleId];
        const unitPrice = bundleIsNxPlusOneSubject(bundle) && selection
          ? Math.max(1, subjectBundleSelectionPaidListSumHaler(products, bundle, selection))
          : Math.max(1, Math.round(bundle.bundlePriceHaler));
        return {
          productId: `bundle:${bundleId}`,
          productName: bundle.title,
          quantity,
          unitPrice,
          itemGroup: 'school_bundle',
          bundleId: bundle.id,
          bundleTitle: bundle.title,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item != null);
    return [...workbookCartItems, ...bundleItems];
  }, [
    items,
    productBundlesById,
    products,
    schoolBundleQtyById,
    schoolSubjectBundleSelectionsById,
    workbookProductIds,
  ]);

  /** Každý krok se měří jednou při vstupu — dřív se událost posílala znovu při každém +/−,
   *  znaku v IČO nebo doběhnutí načítání (41 lidí → 386 událostí kroku 2). */
  const lastTrackedStepRef = useRef<number | null>(null);
  useEffect(() => {
    if (lastTrackedStepRef.current === step) return;
    /* První render má vždy krok 1; kdo přišel rovnou na ?step=counts apod., krok 1 neviděl. */
    if (
      lastTrackedStepRef.current === null &&
      step === 1 &&
      schoolOrderStepFromSearch(searchParams) != null &&
      schoolOrderStepFromSearch(searchParams) !== 1
    ) {
      return;
    }
    lastTrackedStepRef.current = step;
    const checkoutOption =
      step === 1
        ? selTypes.join(',') || undefined
        : step === 3
          ? (form.ico.trim() ? 'school' : undefined)
          : step === 4
            ? shipping.method
            : step === 5
              ? paymentMethod
              : undefined;
    const valueHaler = step >= 4 ? orderSummaryGrandHalers : orderSummaryWorkbookSubtotalHalers;
    pushSchoolOrderStep({
      step,
      stepName: SCHOOL_ORDER_STEP_EVENT_NAMES[step],
      items: schoolTrackingItems,
      valueHaler,
      checkoutOption,
    });
  }, [
    form.ico,
    orderSummaryGrandHalers,
    orderSummaryWorkbookSubtotalHalers,
    paymentMethod,
    schoolTrackingItems,
    selTypes,
    shipping.method,
    step,
  ]);

  const canPrepareSchoolCardPayment = useMemo(() => {
    if (isDigitalServicesOnly || !hasSchoolWorkbookSelection) return false;
    if (!form.schoolName.trim() || !form.ico.trim()) return false;
    if (!isValidFullName(form.name) || !isValidCzechPhone(form.phone, { allowLandline: true })) return false;
    if (!form.email.trim() || !isValidEmailFormat(form.email.trim())) return false;
    if (
      !hasStreetWithHouseNumber(form.street)
      || !form.city.trim()
      || !isValidCZSKPostalCode(form.zip)
    ) {
      return false;
    }
    if (hasSeparateDeliveryAddress) {
      if (deliveryAddress.recipientName.trim() && !isValidFullName(deliveryAddress.recipientName)) return false;
      if (
        !hasStreetWithHouseNumber(deliveryAddress.deliveryStreet)
        || !deliveryAddress.deliveryCity.trim()
        || !isValidCZSKPostalCode(deliveryAddress.deliveryZip)
      ) {
        return false;
      }
    }
    if (shipping.method === 'zasilkovna' && !shipping.pickupPointId) return false;
    return true;
  }, [
    isDigitalServicesOnly,
    hasSchoolWorkbookSelection,
    form.schoolName,
    form.ico,
    form.name,
    form.phone,
    form.email,
    form.street,
    form.city,
    form.zip,
    hasSeparateDeliveryAddress,
    deliveryAddress.recipientName,
    deliveryAddress.deliveryStreet,
    deliveryAddress.deliveryCity,
    deliveryAddress.deliveryZip,
    shipping.method,
    shipping.pickupPointId,
  ]);

  const validateStep2Fields = useCallback(() => {
    setFlowError('');
    if (selTypes.includes('workbook') && !hasSchoolWorkbookSelection) {
      setFlowError('U tiskovin zadejte alespo\u0148 jeden kus, nebo formu zru\u0161te v prvn\u00edm kroku.');
      setTimeout(() => flashInvalidField(document.getElementById('order-field-step2-workbooks')), 0);
      return false;
    }
    if (selTypes.includes('vividboard') && vividboardCount < 1) {
      setFlowError('Zadejte po\u010det licenc\u00ed Vividboard.');
      setTimeout(() => flashInvalidField(document.getElementById('order-field-step2-vividboard')), 0);
      return false;
    }
    return true;
  }, [selTypes, hasSchoolWorkbookSelection, vividboardCount]);

  const validateContactStep = useCallback(() => {
    const fail = (msg: string, fieldId: string) => {
      setFormError(msg);
      setContactInvalidFieldId(fieldId);
      setTimeout(() => flashInvalidField(document.getElementById(fieldId)), 0);
      return false;
    };
    if (!form.schoolName.trim()) return fail('Vypl\u0148te n\u00e1zev \u0161koly.', 'order-field-schoolName');
    if (!form.ico.trim()) return fail('Vypl\u0148te I\u010cO \u0161koly.', 'order-field-ico');
    const nameCheck = checkFullName(form.name);
    if (!nameCheck.ok) return fail(nameCheck.error, 'order-field-name');
    if (!form.email.trim()) return fail('Vypl\u0148te e-mail.', 'order-field-email');
    if (!isValidEmailFormat(form.email.trim())) return fail(EMAIL_FORMAT_HINT_CS, 'order-field-email');
    /** Škola smí zadat i pevnou linku (sekretariát), jen se ověří, že číslo v ČR existuje. */
    const phoneCheck = checkCzechPhone(form.phone, { allowLandline: true });
    if (!phoneCheck.ok) return fail(phoneCheck.error, 'order-field-phone');
    if (!form.position.trim()) return fail('Vyberte funkci / pozici u \u0161koly.', 'order-field-position');
    if (!form.street.trim()) return fail('Vypl\u0148te faktura\u010dn\u00ed adresu \u0161koly.', 'order-field-street');
    if (!hasStreetWithHouseNumber(form.street)) return fail(STREET_NUMBER_HINT_CS, 'order-field-street');
    if (!form.city.trim()) return fail('Vypl\u0148te faktura\u010dn\u00ed adresu \u0161koly.', 'order-field-city');
    if (!form.zip.trim()) return fail('Vypl\u0148te PS\u010c.', 'order-field-zip');
    if (!isValidCZSKPostalCode(form.zip)) return fail(POSTAL_CODE_HINT_CS, 'order-field-zip');
    if (hasSeparateDeliveryAddress) {
      if (deliveryAddress.recipientName.trim()) {
        const recipientCheck = checkFullName(deliveryAddress.recipientName);
        if (!recipientCheck.ok) return fail(recipientCheck.error, 'order-field-recipientName');
      }
      if (!deliveryAddress.deliveryStreet.trim()) return fail('Vypl\u0148te doru\u010dovac\u00ed adresu.', 'order-field-deliveryStreet');
      if (!hasStreetWithHouseNumber(deliveryAddress.deliveryStreet)) {
        return fail(STREET_NUMBER_HINT_CS, 'order-field-deliveryStreet');
      }
      if (!deliveryAddress.deliveryCity.trim()) return fail('Vypl\u0148te doru\u010dovac\u00ed adresu.', 'order-field-deliveryCity');
      if (!deliveryAddress.deliveryZip.trim()) return fail('Vypl\u0148te doru\u010dovac\u00ed PS\u010c.', 'order-field-deliveryZip');
      if (!isValidCZSKPostalCode(deliveryAddress.deliveryZip)) return fail(POSTAL_CODE_HINT_CS, 'order-field-deliveryZip');
    }
    if (!form.gdpr) {
      return fail('Souhlas se zpracov\u00e1n\u00edm osobn\u00edch \u00fadaj\u016f je povinn\u00fd.', 'order-field-gdpr');
    }
    clearContactFormError();
    return true;
  }, [form, hasSeparateDeliveryAddress, deliveryAddress, clearContactFormError]);

  /** Stejné tělo jako POST /orders (make-server) — pro převod i po zaplacení kartou (stripe-webhook). */
  const buildSchoolOrdersPayload = useCallback((paymentPreference: SchoolPaymentPref) => ({
    customer: { ...form },
    deliveryAddress: hasSeparateDeliveryAddress ? { ...deliveryAddress } : null,
    digital: selTypes.includes('digital')
      ? { students2, students1: 0, licYears, scopeNote: '', subjects: digitalSubjects }
      : null,
    vividboard: selTypes.includes('vividboard') ? { count: vividboardCount } : null,
    workbooks: selTypes.includes('workbook') ? {
      items: [
        ...Object.entries(quantities)
          .filter(([, qty]) => qty > 0)
          .map(([id, qty]) => {
            const p = products.find((x) => String(x.id) === String(id));
            return { id, name: p?.name, price: p?.price, quantity: qty };
          }),
        ...Object.entries(schoolBundleQtyById)
          .filter(([, qty]) => (qty || 0) > 0)
          .map(([bundleId, quantity]) => {
            const b = productBundlesById[bundleId];
            if (!b) return null;
            const unitKc = Math.max(0, Math.round(b.bundlePriceHaler / 100));
            const sel = schoolSubjectBundleSelectionsById[bundleId];
            const subjectOneHaler = sel && bundleIsNxPlusOneSubject(b)
              ? subjectBundleSelectionPaidListSumHaler(products, b, sel)
              : 0;
            const priceLabel = bundleIsNxPlusOneSubject(b)
              ? `${Math.max(0, Math.round(subjectOneHaler / 100))},-`
              : `${unitKc},-`;
            const breakdown = bundleIsNxPlusOneSubject(b)
              ? (() => {
                  if (!sel) return (b.bundleSubjectLabels || []).slice();
                  return Object.entries(sel)
                    .map(([pid, q]) => {
                      const n = Math.max(0, Math.floor(Number(q) || 0));
                      if (n <= 0) return null;
                      const p = products.find((x) => String(x.id) === String(pid));
                      const nm = p?.name || pid;
                      return n > 1 ? `${n}× ${nm}` : nm;
                    })
                    .filter((x): x is string => x != null)
                    .sort((a, b) => a.localeCompare(b, 'cs'));
                })()
              : (b.productIds || [])
                .map((pid) => products.find((x) => String(x.id) === String(pid))?.name)
                .filter(Boolean) as string[];
            const freeSets = bundleIsNxPlusOneSubject(b) ? 0 : freeBundleCount(quantity, normalizeFreeEveryN(b));
            const freeNote = freeSets > 0
              ? ` (z toho ${freeSets} zdarma – každý ${normalizeFreeEveryN(b)}. balíček)`
              : '';
            const name = bundleIsNxPlusOneSubject(b)
              ? (breakdown.length
                ? `${b.title} — ${breakdown.join('; ')}`
                : `${b.title} (${b.paidItemCount ?? '?'}+${b.freeItemCount ?? '?'})`)
              : breakdown.length
                ? `${b.title}${freeNote} — ${breakdown.join('; ')}`
                : `${b.title}${freeNote}`;
            return {
              id: `bundle:${bundleId}`,
              name,
              price: priceLabel,
              quantity,
              bundleId,
              bundleTitle: b.title,
            };
          })
          .filter((row): row is NonNullable<typeof row> => row != null),
      ],
      bundles: Object.entries(schoolBundleQtyById)
        .filter(([, qty]) => (qty || 0) > 0)
        .map(([bundleId, quantity]) => {
          const b = productBundlesById[bundleId];
          if (!b) return null;
          const sel = schoolSubjectBundleSelectionsById[bundleId];
          const breakdown = bundleIsNxPlusOneSubject(b)
            ? (sel
              ? Object.entries(sel).flatMap(([pid, q]) => {
                  const n = Math.max(0, Math.floor(Number(q) || 0));
                  if (n <= 0) return [];
                  const p = products.find((x) => String(x.id) === String(pid));
                  return [{ id: String(pid), name: n > 1 ? `${n}× ${p?.name || pid}` : (p?.name || pid) }];
                }).sort((a, b) => String(a.name).localeCompare(String(b.name), 'cs'))
              : (b.bundleSubjectLabels || []).map((label) => ({ id: `subject:${label}`, name: label })))
            : (b.productIds || []).map((pid) => {
              const p = products.find((x) => String(x.id) === String(pid));
              return { id: String(pid), name: p?.name };
            });
          const oneSetHaler = bundleIsNxPlusOneSubject(b) && sel
            ? subjectBundleSelectionPaidListSumHaler(products, b, sel)
            : Math.max(0, Math.round(b.bundlePriceHaler));
          const freeSets = bundleIsNxPlusOneSubject(b) ? 0 : freeBundleCount(quantity, normalizeFreeEveryN(b));
          return {
            bundleId,
            title: b.title,
            quantity,
            bundlePriceHaler: oneSetHaler,
            ...(freeSets > 0 ? { freeQuantity: freeSets } : {}),
            lines: breakdown,
          };
        })
        .filter((row): row is NonNullable<typeof row> => row != null),
      total: workbookTotal,
      totalItems: workbookItems,
    } : null,
    subjects: selSubjects,
    types: selTypes,
    hasSeparateDeliveryAddress,
    shipping: {
      method: shipping.method,
      price: shipping.price,
      pickupPointId: shipping.pickupPointId,
      pickupPointName: shipping.pickupPointName,
      pickupPointStreet: shipping.pickupPointStreet,
      pickupPointCity: shipping.pickupPointCity,
      pickupPointZip: shipping.pickupPointZip,
    },
    paymentPreference,
  }), [
    form,
    hasSeparateDeliveryAddress,
    deliveryAddress,
    selTypes,
    students2,
    licYears,
    digitalSubjects,
    vividboardCount,
    quantities,
    products,
    workbookTotal,
    workbookItems,
    selSubjects,
    shipping,
    schoolBundleQtyById,
    schoolSubjectBundleSelectionsById,
    productBundlesById,
  ]);

  const schoolWantsOnlinePayment =
    paymentMethod === 'card' ||
    paymentMethod === 'apple_pay' ||
    paymentMethod === 'google_pay';

  useEffect(() => {
    if (step !== 5 || !schoolWantsOnlinePayment) {
      schoolPaymentIntentFetchRef.current?.abort();
      schoolPaymentIntentFetchRef.current = null;
      setClientSecret(null);
      setPaymentIntentId(null);
      setSchoolPaymentResumeToken(null);
      setThankYouTrackingToken(null);
      setSchoolPaymentIntentError('');
      lastSchoolPaymentKeyRef.current = null;
      return;
    }
    if (!canPrepareSchoolCardPayment) {
      schoolPaymentIntentFetchRef.current?.abort();
      schoolPaymentIntentFetchRef.current = null;
      setClientSecret(null);
      setPaymentIntentId(null);
      setSchoolPaymentResumeToken(null);
      setThankYouTrackingToken(null);
      setSchoolPaymentIntentError('');
      lastSchoolPaymentKeyRef.current = null;
      return;
    }

    const paymentItems = [
      ...Object.entries(quantities)
        .filter(([, qty]) => qty > 0)
        .map(([id, qty]) => {
          const p = products.find((x) => String(x.id) === String(id));
          if (!p) return null;
          const variantId = getProductVariantId(p);
          const line = items.find((it) => it.productId === String(id) && it.variantId === variantId);
          const unitPrice = line?.unitPrice ?? getProductUnitPriceInHaler(p);
          const variant = line?.variantName?.trim();
          return {
            productId: String(id),
            productName: p.name,
            quantity: qty,
            unitPrice,
            ...(variant ? { variant } : {}),
          };
        })
        .filter((row): row is NonNullable<typeof row> => row != null),
      ...Object.entries(schoolBundleQtyById)
        .filter(([, qty]) => (qty || 0) > 0)
        .map(([bundleId, quantity]) => {
          const b = productBundlesById[bundleId];
          if (!b) return null;
          const sel = schoolSubjectBundleSelectionsById[bundleId];
          const unitPrice = bundleIsNxPlusOneSubject(b) && sel
            ? Math.max(1, subjectBundleSelectionPaidListSumHaler(products, b, sel))
            : Math.max(1, Math.round(b.bundlePriceHaler));
          const row = {
            productId: `bundle:${bundleId}`,
            productName: b.title,
            quantity,
            unitPrice,
            bundleId: b.id,
            bundleTitle: b.title,
          };
          /** Každý N-tý balíček zdarma (T-512): placené sady + samostatný řádek zdarma s cenou 0. */
          const freeSets = bundleIsNxPlusOneSubject(b) ? 0 : freeBundleCount(quantity, normalizeFreeEveryN(b));
          if (freeSets <= 0) return [row];
          return [
            { ...row, quantity: quantity - freeSets },
            { ...row, productName: `${b.title} – zdarma`, quantity: freeSets, unitPrice: 0 },
          ];
        })
        .filter((rows): rows is NonNullable<typeof rows> => rows != null)
        .flat(),
    ];

    if (paymentItems.length === 0) {
      setClientSecret(null);
      setPaymentIntentId(null);
      setSchoolPaymentResumeToken(null);
      setThankYouTrackingToken(null);
      return;
    }

    const schoolInquiry = buildSchoolOrdersPayload(paymentMethod);

    const payload = {
      items: paymentItems,
      shipping: {
        method: shipping.method,
        price: shipping.price,
        pickupPointId: shipping.pickupPointId,
        pickupPointName: shipping.pickupPointName,
        differentAddress: hasSeparateDeliveryAddress,
        deliveryAddress: hasSeparateDeliveryAddress
          ? {
            recipientName: deliveryAddress.recipientName.trim() || form.name.trim(),
            street: deliveryAddress.deliveryStreet.trim(),
            city: deliveryAddress.deliveryCity.trim(),
            zip: deliveryAddress.deliveryZip.trim(),
          }
          : undefined,
      },
      customer: {
        email: form.email.trim(),
        name: form.name.trim(),
        phone: form.phone.trim(),
        schoolName: form.schoolName.trim() || undefined,
        ico: form.ico.trim() || undefined,
        street: form.street.trim(),
        city: form.city.trim(),
        zip: form.zip.trim(),
      },
      schoolInquiry,
      checkoutPaymentMethod: paymentMethod,
    };

    const paymentKey = JSON.stringify(payload);
    if (lastSchoolPaymentKeyRef.current === paymentKey && clientSecret) return;

    lastSchoolPaymentKeyRef.current = paymentKey;
    schoolPaymentIntentFetchRef.current?.abort();
    const ac = new AbortController();
    schoolPaymentIntentFetchRef.current = ac;
    setSchoolPaymentIntentLoading(true);
    setSchoolPaymentIntentError('');

    fetch(CREATE_PAYMENT_INTENT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${publicAnonKey}`,
      },
      body: JSON.stringify(payload),
      signal: ac.signal,
    })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data.error || 'Nepodařilo se připravit platbu.');
        }
        setClientSecret(data.clientSecret ?? null);
        setPaymentIntentId(data.paymentIntentId ?? null);
        setSchoolPaymentResumeToken(typeof data.resumeToken === 'string' ? data.resumeToken : null);
        {
          const apiPi = typeof data.paymentIntentId === 'string' ? data.paymentIntentId : '';
          const apiTt = typeof data.trackingToken === 'string' ? data.trackingToken.trim() : '';
          setThankYouTrackingToken(apiTt || null);
          if (apiPi && apiTt) storePaymentIntentTrackingToken(apiPi, apiTt);
        }
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === 'AbortError') return;
        setClientSecret(null);
        setPaymentIntentId(null);
        setSchoolPaymentResumeToken(null);
        setThankYouTrackingToken(null);
        setSchoolPaymentIntentError(error instanceof Error ? error.message : 'Nepodařilo se připravit platbu.');
      })
      .finally(() => {
        if (schoolPaymentIntentFetchRef.current === ac) schoolPaymentIntentFetchRef.current = null;
        setSchoolPaymentIntentLoading(false);
      });
    return () => {
      ac.abort();
    };
  }, [
    step,
    paymentMethod,
    schoolWantsOnlinePayment,
    canPrepareSchoolCardPayment,
    quantities,
    products,
    items,
    shipping.method,
    shipping.price,
    shipping.pickupPointId,
    shipping.pickupPointName,
    hasSeparateDeliveryAddress,
    deliveryAddress.recipientName,
    deliveryAddress.deliveryStreet,
    deliveryAddress.deliveryCity,
    deliveryAddress.deliveryZip,
    form.email,
    form.name,
    form.phone,
    form.schoolName,
    form.ico,
    form.street,
    form.city,
    form.zip,
    clientSecret,
    buildSchoolOrdersPayload,
    schoolBundleQtyById,
    schoolSubjectBundleSelectionsById,
    productBundlesById,
  ]);

  const schoolDesktopWalletQrActive =
    step === 5 &&
    !isDigitalServicesOnly &&
    hasSchoolWorkbookSelection &&
    isDesktopPaymentView &&
    (paymentMethod === 'apple_pay' || paymentMethod === 'google_pay') &&
    Boolean(schoolPaymentResumeToken);

  const schoolShowStripePaymentElement =
    Boolean(clientSecret && stripePromise) &&
    !(
      isDesktopPaymentView &&
      (paymentMethod === 'apple_pay' || paymentMethod === 'google_pay')
    );

  useEffect(() => {
    if (!schoolDesktopWalletQrActive || !schoolPaymentResumeToken) return;
    let cancelled = false;
    const tick = async () => {
      try {
        const response = await fetch(RESUME_CHECKOUT_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${publicAnonKey}`,
          },
          body: JSON.stringify({ token: schoolPaymentResumeToken }),
        });
        const data = await response.json().catch(() => ({}));
        if (cancelled) return;
        if (data.status === 'already_paid') {
          const num = typeof data.orderNumber === 'string' ? data.orderNumber : '';
          const piFromApi = typeof data.paymentIntentId === 'string' ? data.paymentIntentId : '';
          const pi = (piFromApi || paymentIntentId || '').trim();
          const tt = typeof data.trackingToken === 'string' ? data.trackingToken : '';
          if (pi && tt) storePaymentIntentTrackingToken(pi, tt);
          window.location.replace(buildThankYouUrlAfterPayment(num || undefined, pi || undefined));
        }
      } catch {
        /* ignore */
      }
    };
    const id = window.setInterval(tick, 4000);
    void tick();
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [schoolDesktopWalletQrActive, schoolPaymentResumeToken, paymentIntentId]);

  const maxOrderStep = isDigitalServicesOnly ? 3 : 6;
  const canGoBack = step > 1;
  const canGoForward = step < maxOrderStep;

  const goBack = () => {
    if (!canGoBack) return;
    setStep((Math.max(1, step - 1)) as 1 | 2 | 3 | 4 | 5 | 6);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goForward = async () => {
    if (!canGoForward) return;
    if (step === 1 && !tryAdvanceFromStep1()) return;
    if (step === 2 && !validateStep2Fields()) return;
    if (step === 3) {
      if (!validateContactStep()) return;
      setContinueEmailMx(true);
      try {
        const res = await fetch(
          `${MAKE_SERVER_FN}/validate-email?email=${encodeURIComponent(form.email.trim())}`,
          { headers: { Authorization: `Bearer ${publicAnonKey}` } },
        );
        const data = (await res.json()) as { ok?: boolean; message?: string };
        if (!data.ok) {
          const msg = typeof data.message === 'string' ? data.message : EMAIL_MX_REJECT_CS;
          setFormError(msg);
          setEmailMxHint(msg);
          setContactInvalidFieldId('order-field-email');
          setTimeout(() => flashInvalidField(document.getElementById('order-field-email')), 0);
          return;
        }
        clearContactFormError();
        setEmailMxHint('');
        rememberCheckoutAddress({
          street: form.street,
          city: form.city,
          zip: form.zip,
        });
        if (hasSeparateDeliveryAddress) {
          rememberCheckoutAddress({
            street: deliveryAddress.deliveryStreet,
            city: deliveryAddress.deliveryCity,
            zip: deliveryAddress.deliveryZip,
          });
        }
        setSavedAddresses(loadSavedCheckoutAddresses());
      } catch {
        setFormError('E-mail se nepodařilo ověřit. Zkuste to znovu za chvíli.');
        setContactInvalidFieldId('order-field-email');
        return;
      } finally {
        setContinueEmailMx(false);
      }
    }
    if (step === 4) {
      if (shipping.method === 'zasilkovna' && !shipping.pickupPointId) {
        setSchoolShippingError('Vyberte výdejní místo Zásilkovny.');
        setTimeout(() => flashInvalidField(document.getElementById('school-order-packeta')), 0);
        return;
      }
      setSchoolShippingError('');
    }
    if (
      step === 5
      && (paymentMethod === 'card' || paymentMethod === 'apple_pay' || paymentMethod === 'google_pay')
      && !isDigitalServicesOnly
      && hasSchoolWorkbookSelection
    ) {
      if (stripePkLoading) {
        setFormError('Chvilku strpení, načítá se platební rozhraní…');
        return;
      }
      if (!publishableKey) {
        setFormError('Online platba není k dispozici. Zvolte prosím jinou metodu nebo kontaktujte podporu.');
        return;
      }
      if (
        isDesktopPaymentView &&
        (paymentMethod === 'apple_pay' || paymentMethod === 'google_pay')
      ) {
        setFormError(
          'Na široké obrazovce dokončíte platbu přes QR kód v telefonu. Po zaplacení vás přesměruje poděkování — tuto záložku nechte otevřenou nebo později ji obnovte.',
        );
        return;
      }
      setFormError(
        'U online platby nejdřív vyplňte platební formulář níže a klikněte na „Zaplatit“. Po úspěchu vás přesměrujeme na poděkování (stejně jako v pokladně).',
      );
      return;
    }
    setStep((Math.min(maxOrderStep, step + 1)) as 1 | 2 | 3 | 4 | 5 | 6);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /* ── submit ── */
  const doSubmit = async () => {
    if (!validateStep2Fields()) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!validateContactStep()) return;

    setContinueEmailMx(true);
    try {
      const res = await fetch(
        `${MAKE_SERVER_FN}/validate-email?email=${encodeURIComponent(form.email.trim())}`,
        { headers: { Authorization: `Bearer ${publicAnonKey}` } },
      );
      const data = (await res.json()) as { ok?: boolean; message?: string };
      if (!data.ok) {
        const msg = typeof data.message === 'string' ? data.message : EMAIL_MX_REJECT_CS;
        setFormError(msg);
        setEmailMxHint(msg);
        setContactInvalidFieldId('order-field-email');
        setTimeout(() => flashInvalidField(document.getElementById('order-field-email')), 0);
        return;
      }
      clearContactFormError();
      setEmailMxHint('');
      rememberCheckoutAddress({
        street: form.street,
        city: form.city,
        zip: form.zip,
      });
      if (hasSeparateDeliveryAddress) {
        rememberCheckoutAddress({
          street: deliveryAddress.deliveryStreet,
          city: deliveryAddress.deliveryCity,
          zip: deliveryAddress.deliveryZip,
        });
      }
      setSavedAddresses(loadSavedCheckoutAddresses());
    } catch {
      setFormError('E-mail se nepodařilo ověřit. Zkuste to znovu za chvíli.');
      setContactInvalidFieldId('order-field-email');
      return;
    } finally {
      setContinueEmailMx(false);
    }

    setSubmitting(true);
    clearContactFormError();
    try {
      const payload = buildSchoolOrdersPayload(paymentMethod);
      const res = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-93a20b6f/orders`,
        { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${publicAnonKey}` }, body: JSON.stringify(payload) }
      );
      if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.error || 'Chyba'); }
      try {
        pushSchoolOrderSubmit({
          kind: isDigitalServicesOnly || !hasSchoolWorkbookSelection ? 'poptavka' : 'faktura',
          items: schoolTrackingItems,
          valueHaler: hasSchoolWorkbookSelection ? orderSummaryGrandHalers : 0,
        });
      } catch {
        /* měření nesmí rozbít odeslání */
      }
      setSubmitted(true);
      clearSchoolOrderDraft();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      console.error('Order submit error:', err);
      setFormError(err.message || 'Nastala chyba p\u0159i odes\u00edl\u00e1n\u00ed. Zkuste to znovu.');
      setContactInvalidFieldId(null);
    } finally { setSubmitting(false); }
  };

  const handleSubmit = (e: React.FormEvent) => { e.preventDefault(); doSubmit(); };

  useEffect(() => {
    registerStep1Guard(() => {
      setFlowError('');
      if (selTypes.length === 0) {
        setFlowError('Vyberte alespo\u0148 jednu formu (digit\u00e1ln\u00ed u\u010debnice, tiskoviny nebo Vividboard).');
        setTimeout(() => flashInvalidField(document.getElementById('order-field-step1-forms')), 0);
        return false;
      }
      if (selSubjects.length === 0) {
        setFlowError('Vyberte alespo\u0148 jeden p\u0159edm\u011bt.');
        setTimeout(() => flashInvalidField(document.getElementById('order-field-step1-subjects')), 0);
        return false;
      }
      return true;
    });
    return () => registerStep1Guard(null);
  }, [selTypes, selSubjects, registerStep1Guard]);

  /* ── toggle subject ── */
  const toggleSubject = useCallback((key: string) => {
    setSelSubjects(prev =>
      prev.includes(key) ? (prev.length > 1 ? prev.filter(k => k !== key) : prev) : [...prev, key]
    );
  }, []);

  const keysStupeň2 = useMemo(() => SUBJECTS_2.map((s) => s.key), []);
  const keysStupeň1 = useMemo(() => SUBJECTS_1.map((s) => s.key), []);

  /** Označí všechny předměty stupně / odznačí skupinu (musí zůstat ≥1 předmět celkově) */
  const toggleSubjectGroup = useCallback((grade: '1' | '2') => {
    const groupKeys = grade === '2' ? keysStupeň2 : keysStupeň1;
    const otherFirst = grade === '2' ? keysStupeň1[0] : keysStupeň2[0];
    setSelSubjects((prev) => {
      const allInGroup = groupKeys.every((k) => prev.includes(k));
      if (allInGroup) {
        let next = prev.filter((k) => !groupKeys.includes(k));
        if (next.length === 0) next = [otherFirst];
        return next;
      }
      return Array.from(new Set([...prev, ...groupKeys]));
    });
  }, [keysStupeň1, keysStupeň2]);

  const toggleType = useCallback((key: FormTypeKey) => {
    setSelTypes(prev =>
      prev.includes(key) ? (prev.length > 1 ? prev.filter(k => k !== key) : prev) : [...prev, key]
    );
  }, []);

  const toggleDigitalSubject = useCallback((key: string) => {
    setDigitalSubjects(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  }, []);

  /** V kroku „Počty“ předvyplnit „Předměty pro licenci“ z kroku „Co objednáváte“; po ruční úpravě jen oříznout podle stále vybraných předmětů. */
  useEffect(() => {
    if (step !== 2 || !selTypes.includes('digital')) return;
    setDigitalSubjects((prev) => {
      const allowed = new Set(selSubjects);
      const fromStep1 = orderedSchoolSubjectKeys.filter((k) => allowed.has(k));
      if (fromStep1.length === 0) return prev;
      if (prev.length === 0) return fromStep1;
      const narrowed = orderedSchoolSubjectKeys.filter((k) => prev.includes(k) && allowed.has(k));
      const next = narrowed.length > 0 ? narrowed : fromStep1;
      if (next.length === prev.length && next.every((k, i) => prev[i] === k)) return prev;
      return next;
    });
  }, [step, selTypes, selSubjects, orderedSchoolSubjectKeys]);

  const handleSchoolShippingMethodChange = useCallback((method: SchoolShippingMethod) => {
    const option = SHIPPING_OPTIONS.find((item) => item.id === method) ?? SHIPPING_OPTIONS[0];
    setShipping((prev) => ({
      ...prev,
      method,
      price: option.price,
      ...(method === 'zasilkovna'
        ? {}
        : {
            pickupPointId: undefined,
            pickupPointName: undefined,
            pickupPointStreet: undefined,
            pickupPointCity: undefined,
            pickupPointZip: undefined,
          }),
    }));
    setSchoolShippingError('');
    setPacketaError('');
  }, []);

  const handleSchoolPacketaPick = useCallback(async () => {
    setPacketaError('');
    if (packetaKeyLoading) {
      setPacketaError('Načítám klíč pro widget Zásilkovny. Zkuste to prosím za chvíli.');
      return;
    }
    const apiKey = packetaApiKey || await ensurePacketaApiKey();
    if (!apiKey) {
      setPacketaError('Chybí Packeta API key pro widget Zásilkovny.');
      return;
    }
    setPacketaLoading(true);
    if (typeof window === 'undefined' || !window.Packeta?.Widget) {
      setPacketaLoading(false);
      setPacketaError('Widget Zásilkovny se zatím nenačetl. Zkuste to prosím znovu.');
      return;
    }
    window.Packeta.Widget.pick(
      apiKey,
      (point) => {
        setPacketaLoading(false);
        if (!point) return;
        setShipping((prev) => ({
          ...prev,
          pickupPointId: String(point.id),
          pickupPointName: point.name,
          pickupPointStreet: point.street,
          pickupPointCity: point.city,
          pickupPointZip: point.zip,
        }));
        setSchoolShippingError('');
      },
      { country: 'cz' },
    );
  }, [ensurePacketaApiKey, packetaApiKey, packetaKeyLoading]);

  useEffect(() => {
    if (shipping.method !== 'zasilkovna') return;
    if (typeof window === 'undefined' || window.Packeta) return;
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${PACKETA_WIDGET_URL}"]`);
    if (existing) return;
    const script = document.createElement('script');
    script.src = PACKETA_WIDGET_URL;
    script.async = true;
    document.body.appendChild(script);
  }, [shipping.method]);

  const sidebarSlot = typeof document !== 'undefined' ? document.getElementById('order-sidebar-slot') : null;
  const orderSummaryMobileSlot =
    typeof document !== 'undefined' ? document.getElementById('order-summary-slot-mobile') : null;
  const sidebarContent = useMemo(
    () => (
    <div className="space-y-5">
      <div className="px-1">
        <p className="font-['Cooper_Light',serif] text-[#001161] text-[21px] leading-tight">
          {'Co objednáváte'}
        </p>
        <p style={FF} className="mt-1.5 text-[11px] text-[#001161]/50 leading-relaxed">
          {'Při zadávání počtů můžete výběr rovnou upravovat i vlevo.'}
        </p>
      </div>

      <div className="space-y-3">
        <div className="rounded-[14px] border border-[#001161]/[0.08] bg-white/70 p-3 shadow-[0_1px_0_rgba(0,17,97,0.04)]">
          <OrderSidebarGradeHeader
            title="2. stupeň"
            groupKeys={keysStupeň2}
            selectedKeys={selSubjects}
            onToggleGroup={() => toggleSubjectGroup('2')}
          />
          <div className="mt-2.5 ml-0.5 space-y-0.5 border-l-2 border-[#001161]/10 pl-3">
            {SUBJECTS_2.map((s) => (
              <OrderSidebarCheckboxRow
                key={`sidebar-${s.key}`}
                active={selSubjects.includes(s.key)}
                label={s.label}
                nested
                onClick={() => toggleSubject(s.key)}
              />
            ))}
          </div>
        </div>

        <div className="rounded-[14px] border border-[#001161]/[0.08] bg-white/70 p-3 shadow-[0_1px_0_rgba(0,17,97,0.04)]">
          <OrderSidebarGradeHeader
            title="1. stupeň"
            groupKeys={keysStupeň1}
            selectedKeys={selSubjects}
            onToggleGroup={() => toggleSubjectGroup('1')}
          />
          <div className="mt-2.5 ml-0.5 space-y-0.5 border-l-2 border-[#001161]/10 pl-3">
            {SUBJECTS_1.map((s) => (
              <OrderSidebarCheckboxRow
                key={`sidebar-${s.key}`}
                active={selSubjects.includes(s.key)}
                label={s.label}
                nested
                onClick={() => toggleSubject(s.key)}
              />
            ))}
          </div>
        </div>

        <div className="rounded-[14px] border border-[#001161]/[0.08] bg-white/70 p-3 pt-3.5 shadow-[0_1px_0_rgba(0,17,97,0.04)]">
          <OrderSidebarSectionTitle>{'Forma'}</OrderSidebarSectionTitle>
          <div className="mt-1 ml-0.5 space-y-0.5 border-l-2 border-[#001161]/10 pl-3">
            {FORM_TYPES.map((ft) => (
              <OrderSidebarCheckboxRow
                key={`sidebar-${ft.key}`}
                active={selTypes.includes(ft.key)}
                label={ft.label}
                nested
                onClick={() => toggleType(ft.key)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
    ),
    [selSubjects, selTypes, toggleSubject, toggleType, keysStupeň1, keysStupeň2, toggleSubjectGroup],
  );

  /* ── success screen ── */
  if (submitted) {
    return (
      <div className="min-h-screen bg-[#f8f9fc] flex items-center justify-center px-6">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
          className="max-w-[480px] w-full bg-[#F0F2F8] rounded-[28px] px-8 py-12 flex flex-col items-center text-center gap-5">
          <CheckCircle className="w-16 h-16 text-green-500" />
          <h2 className="font-['Cooper_Light',serif] text-[#001161] text-[30px]">{'D\u011bkujeme!'}</h2>
          <p style={FF} className="text-[#001161]/70 text-[15px] leading-relaxed">
            {isDigitalServicesOnly
              ? 'Va\u0161e popt\u00e1vka na digit\u00e1ln\u00ed licence \u010di slu\u017eby byla odesl\u00e1na. N\u00e1\u0161 obchodn\u00edk se v\u00e1m brzy ozve s nab\u00eddkou na m\u00edru.'
              : 'Va\u0161e nez\u00e1vazn\u00e1 popt\u00e1vka byla \u00fasp\u011b\u0161n\u011b odesl\u00e1na. Brzy se v\u00e1m ozveme s cenovou nab\u00eddkou na m\u00edru.'}
          </p>
          <button onClick={() => navigate('/')}
            className="bg-[#001161] hover:bg-[#001161]/85 text-white font-['Fenomen_Sans',sans-serif] font-bold text-[15px] px-8 py-3 rounded-xl cursor-pointer transition-all hover:scale-105">
            {'Zp\u011bt do katalogu'}
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8f9fc]">
      <SEOHead
        title="Objednávka pro školu"
        path="/objednat"
        description="Objednejte pracovní sešity a digitální učebnice Vividbooks pro vaši školu."
      />
      {sidebarSlot && step === 2 && createPortal(sidebarContent, sidebarSlot)}
      {sidebarSlot && step >= 3 &&
        createPortal(
          <CheckoutSummaryCard
            itemCount={workbookItems}
            subtotal={orderSummaryWorkbookSubtotalHalers}
            shippingTotal={orderSummaryShippingHalers}
            total={orderSummaryGrandHalers}
            showShipping={showShippingInOrderSummary}
          />,
          sidebarSlot,
        )}
      {orderSummaryMobileSlot && step >= 3 &&
        createPortal(
          <CheckoutSummaryCard
            itemCount={workbookItems}
            subtotal={orderSummaryWorkbookSubtotalHalers}
            shippingTotal={orderSummaryShippingHalers}
            total={orderSummaryGrandHalers}
            showShipping={showShippingInOrderSummary}
          />,
          orderSummaryMobileSlot,
        )}

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-5 sm:py-8 md:py-12">
        <div className="mb-5 sm:mb-8 md:mb-10 pt-1 sm:pt-2 flex flex-col gap-2 sm:gap-3 xl:flex-row xl:items-start xl:justify-between xl:gap-6">
          <h1 className="font-['Cooper_Light',serif] text-[#001161] text-[30px] sm:text-[40px] xl:text-[56px] leading-none min-w-0">
            Objednávka pro školu
          </h1>
          <div className="shrink-0 xl:max-w-[min(100%,18rem)] xl:pt-1 xl:text-right flex flex-col gap-1 items-start xl:items-end">
            <p style={FF} className="text-[12px] font-semibold text-[#001161]/75 leading-snug">
              {'Pot\u0159ebujete poradit?'}
            </p>
            <Link
              to="/kontakt"
              className="inline-flex items-center gap-2 font-['Fenomen_Sans',sans-serif] text-[13px] font-bold text-[#001161] hover:text-[#ff6a35] transition-colors no-underline"
            >
              <Phone className="w-4 h-4 shrink-0 opacity-85" aria-hidden />
              <span>{'Zavolejte: +420\u00a0602\u00a0227\u00a0674'}</span>
            </Link>
          </div>
        </div>

        {/* Mobil: místo šesti dlaždic pod sebou jen „Krok X z N“ a lišta — výběr je hned na první obrazovce. */}
        {(() => {
          const idx = Math.max(0, visibleOrderSteps.findIndex((s) => s.id === step));
          const current = visibleOrderSteps[idx];
          return (
            <div className="sm:hidden mb-5" aria-label="Postup objednávky">
              <div className="flex items-baseline justify-between gap-3 mb-2">
                <p style={FF} className="text-[14px] font-bold text-[#001161]">
                  {current?.label}
                </p>
                <p style={FF} className="text-[12px] font-semibold text-[#001161]/55 shrink-0">
                  {`Krok ${idx + 1} z ${visibleOrderSteps.length}`}
                </p>
              </div>
              <div className="flex gap-1.5">
                {visibleOrderSteps.map((s, i) => (
                  <span
                    key={s.id}
                    className={`h-1.5 flex-1 rounded-full ${
                      i < idx ? 'bg-[#16a34a]' : i === idx ? 'bg-[#001161]' : 'bg-[#001161]/10'
                    }`}
                  />
                ))}
              </div>
            </div>
          );
        })()}

        <div
          className={`hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-8 ${
            visibleOrderSteps.length > 3 ? 'xl:grid-cols-6' : 'xl:grid-cols-3'
          }`}
        >
          {visibleOrderSteps.map((s) => {
            const isActive = s.id === step;
            const isCompleted = s.id < step;
            const isDisabled = s.id > step;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  if (!isDisabled) setStep(s.id);
                }}
                disabled={isDisabled}
                className={`rounded-[18px] border px-3 py-3 md:px-4 md:py-3.5 text-left transition-all flex items-center gap-3 ${
                  isActive
                    ? 'border-[#001161] bg-[#001161] text-white'
                    : isCompleted
                      ? 'border-[#16a34a]/20 bg-[#f0fdf4] text-[#166534]'
                      : 'border-[#001161]/10 bg-white text-[#001161]'
                } ${isDisabled ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <span
                  className={`inline-flex shrink-0 items-center justify-center w-7 h-7 rounded-full text-[12px] font-bold ${
                    isActive
                      ? 'bg-white text-[#001161]'
                      : isCompleted
                        ? 'bg-[#16a34a] text-white'
                        : 'bg-[#f1f3f8] text-[#001161]'
                  }`}
                >
                  {isCompleted ? <Check className="w-4 h-4" /> : s.id}
                </span>
                <span
                  className={`font-['Fenomen_Sans',sans-serif] text-[13px] md:text-[14px] font-bold leading-tight min-w-0 ${
                    isActive ? 'text-white' : isCompleted ? 'text-[#166534]' : 'text-[#001161]'
                  }`}
                >
                  {s.label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="max-w-3xl space-y-6">
          {step === 1 && (
            <div className="rounded-[24px] border border-[#001161]/10 bg-white overflow-hidden">
              <div className="px-4 pt-5 pb-6 sm:px-6 md:px-8 md:pt-6 md:pb-8">
                <h2 className="font-['Cooper_Light',serif] text-[#001161] text-[30px] leading-tight mb-1.5">
                  {'Co objedn\u00e1v\u00e1te'}
                </h2>
                <p className="font-['Fenomen_Sans',sans-serif] text-[14px] text-[#001161]/60 leading-relaxed mb-6">
                  {'Vyberte p\u0159edm\u011bty a formu. V dal\u0161\u00edm kroku zad\u00e1te po\u010dty podobn\u011b jako v ko\u0161\u00edku e-shopu.'}
                </p>
                {flowError && (
                  <div className="mb-6 flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-[16px] px-4 py-3">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                    <p style={FF} className="text-[#92400e] text-[14px] leading-snug">{flowError}</p>
                  </div>
                )}
                <div className="space-y-4 sm:space-y-6">
                  <div id="order-field-step1-subjects" className="rounded-[18px] bg-[#f8f9fc] p-3.5 sm:p-5 md:p-6">
                    <p style={FF} className="text-[#001161]/50 text-[12px] font-bold uppercase tracking-widest mb-3 sm:text-[13px] sm:mb-4">
                      {'Jak\u00fd p\u0159edm\u011bt?'}
                    </p>
                    <div className="space-y-4 sm:space-y-5">
                      <div>
                        <p style={FF} className="text-[#001161]/40 text-[11px] font-bold uppercase tracking-widest mb-2 px-1 sm:text-[12px]">
                          {'2. stupe\u0148'}
                        </p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {SUBJECTS_2.map((s) => (
                            <OrderCheckboxRow
                              key={s.key}
                              active={selSubjects.includes(s.key)}
                              label={s.label}
                              onClick={() => toggleSubject(s.key)}
                            />
                          ))}
                        </div>
                      </div>
                      <div>
                        <p style={FF} className="text-[#001161]/40 text-[11px] font-bold uppercase tracking-widest mb-2 px-1 sm:text-[12px]">
                          {'1. stupe\u0148'}
                        </p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {SUBJECTS_1.map((s) => (
                            <OrderCheckboxRow
                              key={s.key}
                              active={selSubjects.includes(s.key)}
                              label={s.label}
                              onClick={() => toggleSubject(s.key)}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div id="order-field-step1-forms" className="rounded-[18px] bg-[#f8f9fc] p-3.5 sm:p-5 md:p-6">
                    <p style={FF} className="text-[#001161]/50 text-[12px] font-bold uppercase tracking-widest mb-3 sm:text-[13px] sm:mb-4">
                      {'V jak\u00e9 form\u011b?'}
                    </p>
                    <div className="flex flex-col gap-2">
                      {FORM_TYPES.map((ft) => (
                        <OrderCheckboxRow
                          key={ft.key}
                          active={selTypes.includes(ft.key)}
                          label={ft.label}
                          onClick={() => toggleType(ft.key)}
                        />
                      ))}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 mt-8 pt-6 border-t border-[#001161]/10">
                  <button
                    type="button"
                    onClick={() => navigate(-1)}
                    className="inline-flex items-center gap-2 px-4 py-3 rounded-[14px] border border-[#001161]/10 bg-white text-[#001161] font-['Fenomen_Sans',sans-serif] text-[14px] font-bold cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    {'Zp\u011bt'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!tryAdvanceFromStep1()) return;
                      setStep(2);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-[14px] bg-[#001161] text-white font-['Fenomen_Sans',sans-serif] text-[14px] font-bold cursor-pointer"
                  >
                    {'Po\u010dty'}
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <motion.div
              key="step-pocty"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="rounded-[24px] border border-[#001161]/10 bg-white overflow-hidden">
                <div className="px-4 sm:px-6 md:px-8 pt-5 pb-6 md:pt-6 md:pb-8">
                  <h2 className="font-['Cooper_Light',serif] text-[#001161] text-[26px] sm:text-[30px] leading-tight mb-1.5">
                    {'Počty'}
                  </h2>
                  <p className="font-['Fenomen_Sans',sans-serif] text-[14px] text-[#001161]/60 leading-relaxed mb-4">
                    {'Zadejte, kolik kusů chcete objednat. Cenu vidíte u každé položky.'}
                  </p>

                  {flowError && (
                    <div className="mb-5 flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-[16px] px-4 py-3">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      <p style={FF} className="text-[#92400e] text-[14px] leading-snug">{flowError}</p>
                    </div>
                  )}

                  <div className="flex flex-col gap-5">
                    <AnimatePresence initial={false}>
                      {selTypes.includes('digital') && (
                        <motion.div key="digital" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
                          <div className="bg-[#FEF9C3] rounded-[20px] p-4 sm:p-6">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[#001161] text-[20px]">ℹ️</span>
                              <h2 className="font-['Fenomen_Sans',sans-serif] font-black text-[#001161] text-[18px] sm:text-[22px]">{'Digitální učebnice'}</h2>
                            </div>
                            <p style={FF} className="text-[#001161]/60 text-[13px] mb-4">
                              {'Vyberte předměty licence, orientační počet žáků na 2. stupni a délku licence.'}
                            </p>
                            <div className="mb-4">
                              <p style={FF} className="text-[#001161]/45 text-[11px] font-bold uppercase tracking-widest mb-2">
                                {'Předměty pro licenci'}
                              </p>
                              <div className="flex flex-wrap gap-2">
                                {orderedSchoolSubjectKeys.map((key) => {
                                  const subject =
                                    SUBJECTS_2.find((s) => s.key === key) ||
                                    SUBJECTS_1.find((s) => s.key === key);
                                  if (!subject) return null;
                                  return (
                                    <OrderInlineCheckboxPill
                                      key={`digital-${subject.key}`}
                                      active={digitalSubjects.includes(subject.key)}
                                      label={subject.label}
                                      onClick={() => toggleDigitalSubject(subject.key)}
                                    />
                                  );
                                })}
                              </div>
                            </div>
                            <div className="flex flex-col gap-3">
                              <div className="flex flex-col gap-3 rounded-[12px] bg-white/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-3">
                                <span style={FF} className="text-[#001161] text-[14px] font-semibold min-w-0 pr-2">{'Počet žáků na 2. stupni'}</span>
                                <OrderStepper value={students2} onChange={setStudents2} step={10} />
                              </div>
                              <div className="flex flex-col gap-3 rounded-[12px] bg-white/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-3">
                                <span style={FF} className="text-[#001161] text-[14px] font-semibold min-w-0 pr-2">{'Preferovaná délka licence'}</span>
                                <OrderStepper value={licYears} onChange={setLicYears} min={1} max={3} unit={licYears === 1 ? 'rok' : licYears < 5 ? 'roky' : 'let'} />
                              </div>
                            </div>
                            <p style={FF} className="text-[#001161]/65 text-[13px] leading-snug mt-4 pt-1 border-t border-[#001161]/10">
                              {
                                'Podle vyplněných informací se vám ozve obchodní zástupce, který vám zašle nabídku na míru a domluví další kroky.'
                              }
                            </p>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <AnimatePresence initial={false}>
                      {selTypes.includes('workbook') && (
                        <motion.div key="workbook" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
                          <div id="order-field-step2-workbooks" className="bg-[#F0F2F8] rounded-[20px] p-4 sm:p-6">
                            <h2 className="font-['Fenomen_Sans',sans-serif] font-black text-[#001161] text-[18px] sm:text-[22px] mb-4">{'Pracovní sešity'}</h2>

                            {isLoading && products.length === 0 ? (
                              <div className="flex justify-center py-8">
                                <Loader2 className="w-8 h-8 text-[#001161]/40 animate-spin" />
                              </div>
                            ) : sortedCats.length === 0 && activeSchoolBundleLines.length === 0 ? (
                              <p style={FF} className="text-[#001161]/50 text-[14px] text-center py-6">{'Vyberte předměty v prvním kroku (Co objednáváte).'}</p>
                            ) : (
                              <TooltipProvider>
                                {activeSchoolBundleLines.length > 0 && (
                                  <div className="mb-6">
                                    <p style={FF} className="text-[#001161]/45 text-[11px] font-bold uppercase tracking-widest mb-3">
                                      {'Zvýhodněné balíčky'}
                                    </p>
                                    <div className="flex flex-col gap-1.5">
                                      {activeSchoolBundleLines.map(({ bundleId, qty, bundle }) => {
                                        const active = qty > 0;
                                        const subjSel = schoolSubjectBundleSelectionsById[bundleId];
                                        const isSubjectBundle = bundleIsNxPlusOneSubject(bundle);
                                        const subjectOneHaler = bundle && isSubjectBundle && subjSel
                                          ? subjectBundleSelectionPaidListSumHaler(products, bundle, subjSel)
                                          : 0;
                                        const unitKc = bundle
                                          ? (isSubjectBundle
                                            ? Math.max(0, Math.round(subjectOneHaler / 100))
                                            : Math.max(0, Math.round(bundle.bundlePriceHaler / 100)))
                                          : 0;
                                        const breakdown = bundle
                                          ? (isSubjectBundle && subjSel
                                            ? Object.entries(subjSel)
                                              .map(([pid, q]) => {
                                                const n = Math.max(0, Math.floor(Number(q) || 0));
                                                if (n <= 0) return null;
                                                const p = products.find((x) => String(x.id) === String(pid));
                                                if (!p || p.type !== 'workbook') return null;
                                                return p;
                                              })
                                              .filter((p): p is Product => Boolean(p))
                                              .sort((a, b) => a.name.localeCompare(b.name, 'cs'))
                                            : (bundle.productIds || [])
                                              .map((pid) => products.find((x) => String(x.id) === String(pid)))
                                              .filter((p): p is Product => Boolean(p && p.type === 'workbook')))
                                          : [];
                                        const title = bundle?.title || `Balíček (${bundleId})`;
                                        const nInBundle = (() => {
                                          if (isSubjectBundle && subjSel) {
                                            const n = Object.values(subjSel).reduce(
                                              (s, q) => s + Math.max(0, Math.floor(Number(q) || 0)),
                                              0,
                                            );
                                            if (n > 0) return n;
                                          }
                                          if (bundle && !isSubjectBundle) {
                                            return Math.max(
                                              1,
                                              (bundle.productIds || []).filter((pid) => workbookProductIds.has(String(pid))).length
                                                || (bundle.productIds || []).length,
                                            );
                                          }
                                          if (bundle && isSubjectBundle) {
                                            return bundleWorkbookSlotCountForSchoolOrder(bundle, workbookProductIds);
                                          }
                                          return 1;
                                        })();
                                        const schoolFreeEveryN = bundle && !isSubjectBundle ? normalizeFreeEveryN(bundle) : 0;
                                        const schoolFreeSets = freeBundleCount(qty, schoolFreeEveryN);
                                        const schoolHasChoices = bundle && !isSubjectBundle
                                          ? normalizeBundleChoiceGroups(bundle).length > 0
                                          : false;
                                        const lineTotalKc = unitKc * (qty - schoolFreeSets);
                                        const lineKs = qty * nInBundle;
                                        const lineTotalFmt = String(lineTotalKc).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
                                        const subjectAggSel =
                                          isSubjectBundle && subjSel && qty > 0
                                            ? Object.fromEntries(
                                              Object.entries(subjSel).map(([k, v]) => [
                                                k,
                                                Math.max(0, Math.floor(Number(v) || 0)) * qty,
                                              ]),
                                            )
                                            : null;
                                        const subjectPcsSplit =
                                          bundle && isSubjectBundle && subjectAggSel
                                            && Object.keys(subjectAggSel).length > 0
                                            ? subjectBundleQtySummary(bundle, subjectAggSel)
                                            : null;
                                        const subjectAlloc =
                                          bundle && isSubjectBundle && subjectAggSel
                                            && Object.keys(subjectAggSel).length > 0
                                            ? allocateSubjectBundleQuantities(products, bundle, subjectAggSel)
                                            : null;
                                        const paidFreeByProduct = subjectAlloc
                                          ? subjectAlloc.reduce(
                                            (acc, u) => {
                                              const m = u.isFree ? acc.free : acc.paid;
                                              m.set(u.productId, (m.get(u.productId) || 0) + 1);
                                              return acc;
                                            },
                                            {
                                              paid: new Map<string, number>(),
                                              free: new Map<string, number>(),
                                            },
                                          )
                                          : null;
                                        return (
                                          <div key={bundleId} className="flex flex-col">
                                            <div className="flex flex-col gap-3 sm:flex-row sm:gap-2 sm:items-stretch">
                                              <div className={`min-w-0 flex-1 rounded-[8px] px-3 py-3 transition-colors ${active ? 'bg-[#c8d7f7]' : 'bg-white/80'}`}>
                                                <p style={FF} className="text-[#001161] text-[15.5px] font-bold leading-snug">{title}</p>
                                                <p style={FF} className="text-[#001161]/45 text-[11px] font-bold uppercase tracking-widest mt-2 mb-1">
                                                  {'Obsah balíčku'}
                                                </p>
                                                {breakdown.length > 0 ? (
                                                  <ul style={FF} className="text-[#001161]/75 text-[13px] leading-snug list-disc pl-4 space-y-0.5">
                                                    {breakdown.map((p) => {
                                                      const lineQty = isSubjectBundle && subjSel
                                                        ? Math.max(0, Math.floor(Number(subjSel[String(p.id)]) || 0))
                                                        : 1;
                                                      const pid = String(p.id);
                                                      const nPaid = paidFreeByProduct?.paid.get(pid) ?? 0;
                                                      const nFree = paidFreeByProduct?.free.get(pid) ?? 0;
                                                      if (isSubjectBundle && subjSel && paidFreeByProduct && (nPaid > 0 || nFree > 0)) {
                                                        return (
                                                          <Fragment key={p.id}>
                                                            {nPaid > 0 ? (
                                                              <li>{`${nPaid}× ${p.name} — placené`}</li>
                                                            ) : null}
                                                            {nFree > 0 ? (
                                                              <li>{`${nFree}× ${p.name} — zdarma`}</li>
                                                            ) : null}
                                                          </Fragment>
                                                        );
                                                      }
                                                      const lineQtyTotal = isSubjectBundle && subjSel ? lineQty * qty : lineQty;
                                                      return (
                                                        <li key={p.id}>
                                                          {lineQtyTotal > 1 ? `${lineQtyTotal}× ` : ''}{p.name}
                                                        </li>
                                                      );
                                                    })}
                                                  </ul>
                                                ) : isSubjectBundle && bundle ? (
                                                  <ul style={FF} className="text-[#001161]/75 text-[13px] leading-snug list-disc pl-4 space-y-0.5">
                                                    {(bundle.bundleSubjectLabels || []).map((l) => (
                                                      <li key={l}>{l}</li>
                                                    ))}
                                                  </ul>
                                                ) : (
                                                  <p style={FF} className="text-[#001161]/50 text-[12px] leading-snug">
                                                    {bundle ? 'Načítám názvy tiskovin…' : 'Balíček se načítá z katalogu…'}
                                                  </p>
                                                )}
                                                {schoolFreeEveryN > 0 && (
                                                  <p style={FF} className="mt-2 text-[12.5px] leading-snug text-[#7a4a00] font-semibold">
                                                    {schoolFreeSets > 0
                                                      ? `Každý ${schoolFreeEveryN}. balíček zdarma: máte ${schoolFreeSets}× zdarma.`
                                                      : (() => {
                                                        const k = bundlesUntilNextFree(qty, schoolFreeEveryN);
                                                        const noun = k === 1 ? 'balíček' : k >= 2 && k <= 4 ? 'balíčky' : 'balíčků';
                                                        return `Přidejte ještě ${k} ${noun} a ${schoolFreeEveryN}. balíček máte zdarma.`;
                                                      })()}
                                                  </p>
                                                )}
                                                {schoolHasChoices && bundle && (
                                                  <p style={FF} className="mt-1.5 text-[12px] leading-snug text-[#001161]/60">
                                                    {'Písanky pro nevázané písmo nebo pro leváky vyberete na '}
                                                    <Link to={`/balicek/${encodeURIComponent(bundle.slug || bundle.id)}`} className="underline font-semibold text-[#001161]">
                                                      {'stránce balíčku'}
                                                    </Link>
                                                    {' (objednávka přes košík).'}
                                                  </p>
                                                )}
                                              </div>
                                              <div className="flex w-full min-w-0 gap-2 sm:w-auto sm:shrink-0">
                                              <div className={`w-[min(104px,32%)] shrink-0 rounded-[8px] px-2 py-3 flex flex-col items-center justify-center sm:w-[80px] ${active ? 'bg-[#c8d7f7]' : 'bg-white/80'}`}>
                                                <p style={FF} className="text-[#001161] text-[15.5px] font-semibold leading-none whitespace-nowrap">
                                                  {unitKc > 0 ? `${String(unitKc).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')},−` : '—'}
                                                </p>
                                                <span style={FF} className="text-[8px] text-[#001161]/45 font-bold uppercase tracking-tighter mt-1 text-center leading-tight">
                                                  {'za bal.'}
                                                </span>
                                              </div>
                                              <div className={`min-w-0 flex-1 rounded-[10px] px-1.5 py-2 flex items-center justify-between gap-2 sm:w-[164px] sm:flex-none sm:shrink-0 sm:gap-1.5 ${active ? 'bg-[#c8d7f7]' : 'bg-white/80'}`}>
                                                <button type="button" onClick={() => updateSchoolBundleQty(bundleId, -1)} className="size-10 bg-[#26356B] rounded-[6px] flex items-center justify-center text-white cursor-pointer shrink-0 hover:bg-[#001161] transition-colors text-[16px] touch-manipulation sm:size-8 sm:h-9">{'−'}</button>
                                                <div className={`min-w-0 flex-1 rounded-[6px] border-2 ${active ? 'border-[#001161]/30 bg-white/60' : 'border-[#001161]/15 bg-white/40'} flex items-center justify-center h-10 sm:h-9`}>
                                                  <input
                                                    type="text"
                                                    inputMode="numeric"
                                                    placeholder="0"
                                                    value={qty || ''}
                                                    onChange={(e) => setSchoolBundleQtyInput(bundleId, e.target.value)}
                                                    className="w-full min-w-0 bg-transparent text-center text-[#001161] text-[16px] font-['Fenomen_Sans',sans-serif] font-bold focus:outline-none border-none p-0 placeholder:text-[#001161]/25"
                                                  />
                                                </div>
                                                <button type="button" onClick={() => updateSchoolBundleQty(bundleId, 1)} className="size-10 bg-[#26356B] rounded-[6px] flex items-center justify-center text-white cursor-pointer shrink-0 hover:bg-[#001161] transition-colors text-[16px] touch-manipulation sm:size-8 sm:h-9">+</button>
                                              </div>
                                              </div>
                                            </div>
                                            {qty > 0 && (
                                              <div className="mt-2 flex flex-col gap-2 rounded-[8px] bg-[#c8d7f7]/40 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                                                <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
                                                  <p style={FF} className="text-[#001161] text-[13px] font-semibold truncate">
                                                    {'Celkem '}{title}{':'}
                                                  </p>
                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      setSchoolBundleQtyById((prev) => {
                                                        const n = { ...prev };
                                                        delete n[bundleId];
                                                        return n;
                                                      });
                                                      setSchoolSubjectBundleSelectionsById((prev) => {
                                                        const n = { ...prev };
                                                        delete n[bundleId];
                                                        return n;
                                                      });
                                                    }}
                                                    className="text-[#001161]/50 text-[11px] underline font-['Fenomen_Sans',sans-serif] cursor-pointer shrink-0"
                                                  >
                                                    {'Smazat'}
                                                  </button>
                                                </div>
                                                <div className="flex shrink-0 flex-wrap items-baseline gap-3 sm:gap-4">
                                                  <p style={FF} className="text-[#001161] text-[13px] font-bold">{lineTotalFmt}{',−'}</p>
                                                  {subjectPcsSplit && subjectPcsSplit.total > 0 ? (
                                                    <p style={FF} className="text-[#001161] text-[13px]">
                                                      <span className="font-semibold">
                                                        {subjectPcsSplit.paidPieces}
                                                        {' ks placených'}
                                                      </span>
                                                      {subjectPcsSplit.freePieces > 0 ? (
                                                        <>
                                                          {' + '}
                                                          <span className="font-semibold text-emerald-800">
                                                            {subjectPcsSplit.freePieces}
                                                            {' ks zdarma'}
                                                          </span>
                                                        </>
                                                      ) : null}
                                                    </p>
                                                  ) : (
                                                    <p style={FF} className="text-[#001161] text-[13px]">
                                                      {lineKs}{' ks'}
                                                      {schoolFreeSets > 0 ? (
                                                        <span className="font-semibold text-emerald-800">
                                                          {` · ${schoolFreeSets}× balíček zdarma`}
                                                        </span>
                                                      ) : null}
                                                    </p>
                                                  )}
                                                </div>
                                              </div>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                    <div className="h-px bg-[#001161]/8 mt-5 mb-1" />
                                  </div>
                                )}
                                {sortedCats.map(cat => {
                                  const catProds = sortProducts(productsByCategory[cat] || []);
                                  const catItems = catProds.reduce((s, p) => s + (quantities[p.id] || 0), 0);
                                  const catTotal = catProds.reduce((s, p) => {
                                    const qty = quantities[p.id] || 0;
                                    return qty > 0 ? s + parseInt(p.price.replace(/\D/g, ''), 10) * qty : s;
                                  }, 0);
                                  return (
                                    <div key={cat} className="mb-5">
                                      <p style={FF} className="text-[#001161] text-[15px] font-bold text-center mb-3">{cat}</p>
                                      <div className="flex flex-col gap-1.5">
                                        {catProds.flatMap((p, i) => {
                                          const getSeriesLabel = (n: string) =>
                                            /krok za krokem/i.test(n) ? 'Krok za krokem' :
                                            /pro v[\u0161s]echny/i.test(n) ? 'Pro všechny' : null;
                                          const series = getSeriesLabel(p.name);
                                          const prevSeries = i > 0 ? getSeriesLabel(catProds[i - 1].name) : undefined;
                                          const showHeader = series !== null && series !== prevSeries;
                                          const qty = quantities[p.id] || 0;
                                          const active = qty > 0;
                                          const rowItems: React.ReactNode[] = [];
                                          if (showHeader) rowItems.push(
                                            <div key={`hdr-${p.id}`} className="flex items-center gap-2 mt-2 mb-0.5 px-1">
                                              <span style={FF} className="text-[10px] font-bold text-[#001161]/35 uppercase tracking-widest whitespace-nowrap">{series}</span>
                                              <div className="flex-1 h-px bg-[#001161]/10" />
                                            </div>
                                          );
                                          rowItems.push(
                                            /* Telefon: název přes celou šířku, pod ním cena, rychlé volby po třídách a velký stepper. */
                                            <div key={`m-${p.id}`} className={`sm:hidden rounded-[12px] px-3 py-3 ${active ? 'bg-[#c8d7f7]' : 'bg-white/80'}`}>
                                              <p style={FF} className="text-[#001161] text-[14.5px] leading-snug">{p.name}</p>
                                              <div className="mt-2.5 flex items-center justify-between gap-2">
                                                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                                  <span style={FF} className="text-[14px] font-bold text-[#001161] whitespace-nowrap">
                                                    {p.price.replace(',-', '')}{',− Kč'}
                                                  </span>
                                                  {p.note && (
                                                    <span style={FF} className="rounded-md bg-[#FF9900] px-1.5 py-0.5 text-[9px] font-bold leading-none text-white">
                                                      {p.note}
                                                    </span>
                                                  )}
                                                </div>
                                                <div className="flex shrink-0 items-center gap-1.5">
                                                  <button type="button" aria-label="Ubrat kus" onClick={() => updateQty(p.id, -1)} className="size-10 bg-[#26356B] rounded-[10px] flex items-center justify-center text-white text-[18px] touch-manipulation">{'−'}</button>
                                                  <input
                                                    type="text"
                                                    inputMode="numeric"
                                                    pattern="[0-9]*"
                                                    aria-label={`Počet kusů: ${p.name}`}
                                                    placeholder="0"
                                                    value={quantities[p.id] || ''}
                                                    onChange={e => setQtyInput(p.id, e.target.value)}
                                                    onFocus={e => e.currentTarget.select()}
                                                    className={`h-10 w-[60px] rounded-[10px] border-2 text-center text-[17px] font-bold text-[#001161] font-['Fenomen_Sans',sans-serif] focus:outline-none focus:border-[#5B4FD8] placeholder:text-[#001161]/25 ${active ? 'border-[#001161]/30 bg-white' : 'border-[#001161]/15 bg-white/70'}`}
                                                  />
                                                  <button type="button" aria-label="Přidat kus" onClick={() => updateQty(p.id, 1)} className="size-10 bg-[#26356B] rounded-[10px] flex items-center justify-center text-white text-[18px] touch-manipulation">+</button>
                                                </div>
                                              </div>
                                              {!active && (
                                                <div className="mt-2 flex gap-1.5">
                                                  {[25, 50].map((n) => (
                                                    <button
                                                      key={n}
                                                      type="button"
                                                      onClick={() => setQtyInput(p.id, String(n))}
                                                      style={FF}
                                                      className="rounded-full border border-[#001161]/15 bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#001161] touch-manipulation"
                                                    >
                                                      {n === 25 ? '1 třída · 25 ks' : '2 třídy · 50 ks'}
                                                    </button>
                                                  ))}
                                                </div>
                                              )}
                                            </div>,
                                            <div key={p.id} className="hidden items-stretch sm:flex sm:gap-2">
                                              <Tooltip>
                                                <TooltipTrigger asChild>
                                                  <div className={`min-w-0 rounded-[8px] px-2.5 py-2.5 cursor-default transition-colors sm:flex-1 sm:px-3 sm:py-3 ${active ? 'bg-[#c8d7f7]' : 'bg-white/80'}`}>
                                                    <p style={FF} className="line-clamp-2 text-[#001161] text-[13px] leading-[1.12] sm:text-[15.5px] sm:leading-snug">{p.name}</p>
                                                    <div className="mt-1 flex items-center gap-1.5 sm:hidden">
                                                      <span style={FF} className="text-[11px] font-bold leading-none text-[#001161]/55">
                                                        {p.price.replace(',-', '')}
                                                        {',−'}
                                                      </span>
                                                      {p.note && (
                                                        <span style={FF} className="rounded-md bg-[#FF9900] px-1.5 py-0.5 text-[7.5px] font-bold leading-none text-white">
                                                          {p.note}
                                                        </span>
                                                      )}
                                                    </div>
                                                  </div>
                                                </TooltipTrigger>
                                                <TooltipContent side="right" className="p-4 bg-white border border-gray-100 rounded-[12px] shadow-2xl hidden md:block">
                                                  {p.image && <ImageWithFallback src={p.image} alt={p.name} className="w-[100px] h-auto object-contain drop-shadow-xl" />}
                                                </TooltipContent>
                                              </Tooltip>
                                              <div
                                                className={`hidden w-full shrink-0 rounded-[8px] px-1 py-2 flex-col items-center justify-center gap-1 self-stretch sm:flex sm:min-w-[104px] sm:max-w-[148px] sm:w-auto sm:px-2 sm:py-2.5 sm:gap-1.5 ${active ? 'bg-[#c8d7f7]' : 'bg-white/80'}`}
                                              >
                                                <p style={FF} className="text-[#001161] text-[12.5px] sm:text-[15.5px] font-semibold leading-none text-center whitespace-nowrap">
                                                  {p.price.replace(',-', '')}
                                                  {',−'}
                                                </p>
                                                {p.note && (
                                                  <span
                                                    style={FF}
                                                    className="w-full text-center text-[7.5px] sm:text-[10px] leading-snug bg-[#FF9900] text-white px-1 py-1 rounded-md font-bold shadow-sm sm:px-2 sm:py-1.5 sm:rounded-lg"
                                                  >
                                                    {p.note}
                                                  </span>
                                                )}
                                              </div>
                                              <div className={`min-w-0 rounded-[10px] px-1 py-1.5 flex items-center justify-between gap-1 sm:w-[164px] sm:flex-none sm:shrink-0 sm:px-1.5 sm:py-2 sm:gap-1.5 ${active ? 'bg-[#c8d7f7]' : 'bg-white/80'}`}>
                                                <button type="button" onClick={() => updateQty(p.id, -1)} className="size-8 bg-[#26356B] rounded-[6px] flex items-center justify-center text-white cursor-pointer shrink-0 hover:bg-[#001161] transition-colors text-[16px] touch-manipulation sm:size-8 sm:h-9">{'−'}</button>
                                                <div className={`min-w-0 flex-1 rounded-[6px] border-2 ${active ? 'border-[#001161]/30 bg-white/60' : 'border-[#001161]/15 bg-white/40'} flex items-center justify-center h-8 sm:h-9`}>
                                                  <input type="text" inputMode="numeric" placeholder="0"
                                                    value={quantities[p.id] || ''}
                                                    onChange={e => setQtyInput(p.id, e.target.value)}
                                                    className="w-full min-w-0 bg-transparent text-center text-[#001161] text-[14px] font-['Fenomen_Sans',sans-serif] font-bold focus:outline-none border-none p-0 placeholder:text-[#001161]/25 sm:text-[16px]" />
                                                </div>
                                                <button type="button" onClick={() => updateQty(p.id, 1)} className="size-8 bg-[#26356B] rounded-[6px] flex items-center justify-center text-white cursor-pointer shrink-0 hover:bg-[#001161] transition-colors text-[16px] touch-manipulation sm:size-8 sm:h-9">+</button>
                                              </div>
                                            </div>
                                          );
                                          return rowItems;
                                        })}
                                      </div>
                                      {catItems > 0 && (
                                        <div className="mt-2 flex flex-col gap-2 rounded-[8px] bg-[#c8d7f7]/40 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                                          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                                            <p style={FF} className="text-[#001161] text-[13px] font-semibold">{'Celkem ' + cat.split(' ')[0] + ':'}</p>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                (productsByCategory[cat] || []).forEach((prod) => {
                                                  if ((quantities[prod.id] || 0) > 0) syncWorkbookQuantity(prod as Product, 0);
                                                });
                                              }}
                                              className="text-[#001161]/50 text-[11px] underline font-['Fenomen_Sans',sans-serif] cursor-pointer"
                                            >
                                              {'Smazat'}
                                            </button>
                                          </div>
                                          <div className="flex flex-wrap items-baseline gap-3 sm:gap-4">
                                            <p style={FF} className="text-[#001161] text-[13px] font-bold">{catTotal}{',−'}</p>
                                            <p style={FF} className="text-[#001161] text-[13px]">{catItems} ks</p>
                                          </div>
                                        </div>
                                      )}
                                      {cat.toLowerCase().includes('matematik') && (
                                        <MathInteractiveMeter count={catItems} className="mt-2" />
                                      )}
                                      <div className="h-px bg-[#001161]/8 mt-4" />
                                    </div>
                                  );
                                })}
                                {workbookItems > 0 && (
                                  <div className="flex flex-col gap-1 border-t-2 border-[#001161] pt-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                                    <p style={FF} className="text-[#001161] text-[15px] font-bold">{'Celkem sešity'}</p>
                                    <p style={FF} className="text-[#001161] text-[14px] font-bold sm:text-[15px]">{workbookTotal}{',− Kč'} ({workbookItems} ks)</p>
                                  </div>
                                )}
                              </TooltipProvider>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <AnimatePresence initial={false}>
                      {selTypes.includes('vividboard') && (
                        <motion.div key="vividboard" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
                          <div id="order-field-step2-vividboard" className="bg-[#FEE2E2] rounded-[20px] p-4 sm:p-6">
                            <h2 className="font-['Fenomen_Sans',sans-serif] font-black text-[#991B1B] text-[18px] sm:text-[22px] mb-2">{'Nástroj Vividboard'}</h2>
                            <p style={FF} className="text-[#991B1B]/70 text-[13px] mb-5">{'Interaktivní tabule pro učitele — počet tříd nebo učitelských účtů.'}</p>
                            <div className="flex flex-col gap-3 rounded-[12px] bg-white/60 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-3">
                              <span style={FF} className="text-[#991B1B] text-[14px] font-semibold min-w-0 pr-2">{'Počet licencí'}</span>
                              <OrderStepper value={vividboardCount} onChange={setVividboardCount} min={1} />
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={goBack}
                  disabled={!canGoBack}
                  className="inline-flex w-full items-center justify-center gap-2 px-4 py-3.5 rounded-[14px] border border-[#001161]/10 bg-white text-[#001161] font-['Fenomen_Sans',sans-serif] text-[14px] font-bold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer touch-manipulation sm:w-auto"
                >
                  <ChevronLeft className="w-4 h-4" />
                  {'Zpět'}
                </button>
                <button
                  type="button"
                  onClick={() => void goForward()}
                  disabled={continueEmailMx}
                  className="inline-flex w-full items-center justify-center gap-2 px-5 py-3.5 rounded-[14px] bg-[#001161] text-white font-['Fenomen_Sans',sans-serif] text-[14px] font-bold cursor-pointer touch-manipulation sm:w-auto disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {'Pokračovat'}
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              {/* Telefon: součet a „Pokračovat“ pořád na očích (dřív byl součet až pod celým seznamem). */}
              {workbookItems > 0 && (
                <>
                  <div className="h-20 sm:hidden" aria-hidden />
                  <div className="sm:hidden fixed inset-x-0 bottom-0 z-50 border-t border-[#001161]/10 bg-white/95 backdrop-blur px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,17,97,0.08)]">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p style={FF} className="text-[12px] text-[#001161]/60 leading-tight">{`${workbookItems} ks`}</p>
                        <p style={FF} className="text-[17px] font-bold text-[#001161] leading-tight whitespace-nowrap">{`${workbookTotal},− Kč`}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void goForward()}
                        disabled={continueEmailMx}
                        className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[14px] bg-[#001161] text-white font-['Fenomen_Sans',sans-serif] text-[15px] font-bold touch-manipulation disabled:opacity-40"
                      >
                        {'Pokračovat'}
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          )}

          {step === 3 && (
            <motion.div key="step-udaje" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="space-y-6">
              <div className="rounded-[24px] border border-[#001161]/10 bg-white p-6 md:p-8">
                <h2 className="font-['Cooper_Light',serif] text-[#001161] text-[30px] leading-tight mb-6">
                  {'Údaje'}
                </h2>

                {isDigitalServicesOnly && (
                  <div className="mb-6 flex items-start gap-3 rounded-[16px] border border-[#001161]/10 bg-[#f0f4ff] px-4 py-3">
                    <span className="text-[18px] shrink-0 leading-none mt-0.5" aria-hidden>ℹ️</span>
                    <p style={FF} className="text-[#001161]/80 text-[13px] leading-snug">
                      {'Po odesl\u00e1n\u00ed se v\u00e1m ozve n\u00e1\u0161 obchodn\u00edk s nab\u00eddkou na m\u00edru (digit\u00e1ln\u00ed licence / Vividboard). Dopravu a platbu v tomto kroku nevyb\u00edr\u00e1te.'}
                    </p>
                  </div>
                )}

                {showDigitalPlusPrintNotice && (
                  <div className="mb-6 flex items-start gap-3 rounded-[16px] border border-amber-200/80 bg-amber-50/90 px-4 py-3">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <p style={FF} className="text-[#92400e] text-[13px] leading-snug">{DIGITAL_WITH_PRINT_INFO}</p>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
                  <div className="relative rounded-[18px] border px-5 pt-4 pb-0 text-left overflow-hidden min-h-[132px] border-[#001161] bg-[#f8f9fc] shadow-[0_12px_30px_rgba(0,17,97,0.08)]">
                    <div className="min-h-[116px] pr-[140px] pb-4">
                      <p className="font-['Fenomen_Sans',sans-serif] text-[14px] font-bold text-[#001161]">
                        {'Nakupuji jako škola'}
                      </p>
                      <p className="font-['Fenomen_Sans',sans-serif] text-[12px] text-[#001161]/50 mt-1">
                        {'IČO, škola a fakturační údaje organizace'}
                      </p>
                    </div>
                    <div className="absolute right-5 bottom-0 shrink-0 transition-all duration-200 origin-bottom scale-110">
                      <img
                        src={publicAssetUrl('checkout/customer-school.png')}
                        alt="Škola"
                        className="block object-contain object-bottom w-[106px] h-[106px]"
                      />
                    </div>
                  </div>
                </div>

                <div className="rounded-[20px] bg-[#f8f9fc] p-5 mb-6">
                  <p className="font-['Fenomen_Sans',sans-serif] text-[12px] uppercase tracking-[0.15em] text-[#001161]/40 mb-4">
                    {'Informace o škole'}
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label id="order-field-schoolName" className="block md:col-span-2">
                      <span className="block font-['Fenomen_Sans',sans-serif] text-[13px] font-bold text-[#001161] mb-2">
                        {'Název školy *'}
                      </span>
                      <div ref={schoolRef} className="relative">
                        <input
                          type="text"
                          value={form.schoolName}
                          onChange={(event) => handleSchoolInput(event.target.value)}
                          onFocus={() => { if (schoolResults.length > 0) setSchoolOpen(true); }}
                          placeholder="Začněte psát název školy"
                          className={`${checkoutTextInputClass(contactInvalidFieldId === 'order-field-schoolName')} pr-11`}
                          autoComplete="off"
                        />
                        <div className="absolute right-4 top-1/2 -translate-y-1/2 text-[#001161]/30 pointer-events-none">
                          {schoolBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                        </div>

                        {schoolOpen && schoolResults.length > 0 && (
                          <div className="absolute z-20 mt-2 w-full overflow-hidden rounded-[18px] border border-[#001161]/10 bg-white shadow-xl">
                            <div className="max-h-[260px] overflow-y-auto py-1">
                              {schoolResults.map((school, index) => (
                                <button
                                  key={`${school.ico}-${index}`}
                                  type="button"
                                  onClick={() => selectSchool(school)}
                                  className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-[#f8f9fc]"
                                >
                                  <Building2 className="w-4 h-4 text-[#001161]/30 mt-0.5 shrink-0" />
                                  <div className="min-w-0">
                                    <p className="font-['Fenomen_Sans',sans-serif] text-[14px] font-bold text-[#001161] leading-tight">
                                      {school.name}
                                    </p>
                                    <p className="font-['Fenomen_Sans',sans-serif] text-[12px] text-[#001161]/50 mt-1">
                                      {school.address ? `${school.address} · ` : ''}{`IČO: ${school.ico}`}
                                    </p>
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </label>

                    <label id="order-field-ico" className="block">
                      <span className="block font-['Fenomen_Sans',sans-serif] text-[13px] font-bold text-[#001161] mb-2">
                        {'IČO školy *'}
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={10}
                        value={form.ico}
                        onChange={(event) => {
                          setForm((prev) => ({ ...prev, ico: event.target.value.replace(/\D/g, '').slice(0, 10) }));
                          clearContactFormError();
                        }}
                        className={checkoutTextInputClass(contactInvalidFieldId === 'order-field-ico')}
                      />
                    </label>

                    <div className="rounded-[14px] border border-[#001161]/10 bg-white px-4 py-3 flex items-center">
                      <p className="font-['Fenomen_Sans',sans-serif] text-[13px] text-[#001161]/55">
                        {'Po výběru školy se zkusí předvyplnit adresa. Údaje pak můžete ručně upravit.'}
                      </p>
                    </div>

                    {savedDvppIdentities.length > 0 && (
                      <div className="md:col-span-2 rounded-[14px] border border-[#001161]/10 bg-white px-4 py-3">
                        <p className="font-['Fenomen_Sans',sans-serif] text-[12px] font-bold text-[#001161]/55 mb-2">
                          {'Uložené identity (z dotazníku DVPP)'}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {savedDvppIdentities.map((c, i) => (
                            <button
                              key={`dvpp-id-${c.savedAt}-${i}`}
                              type="button"
                              onClick={() => applySavedDvppIdentity(c)}
                              title={`${c.email}\n${c.schoolName}${c.ico ? ` · IČO ${c.ico}` : ''}`}
                              className="inline-flex max-w-full items-center rounded-[8px] border border-[#001161]/12 bg-[#f8f9fc] px-3.5 py-1.5 font-['Fenomen_Sans',sans-serif] text-[13px] font-semibold text-[#001161] transition-colors hover:border-[#5b4fd8]/45 hover:bg-[#fafaff]"
                            >
                              {c.name.trim() || c.email}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    { key: 'name', label: 'Jméno a příjmení *', placeholder: 'Např. Jana Nováková', autoComplete: 'name' },
                    { key: 'email', label: 'E-mail *', type: 'email' },
                    { key: 'phone', label: 'Telefon *', type: 'tel', placeholder: 'Např. 739 056 178', autoComplete: 'tel' },
                  ].map((field) => (
                    <label key={field.key} id={`order-field-${field.key}`} className="block">
                      <span className="block font-['Fenomen_Sans',sans-serif] text-[13px] font-bold text-[#001161] mb-2">
                        {field.label}
                      </span>
                      {field.key === 'email' ? (
                        <div className="relative">
                          <input
                            type="email"
                            value={form.email}
                            onChange={(event) => {
                              setForm((prev) => ({ ...prev, email: event.target.value }));
                              clearContactFormError();
                            }}
                            className={`${checkoutTextInputClass(
                              !!(contactInvalidFieldId === 'order-field-email' || emailMxHint),
                            )} pr-10`}
                          />
                          {(emailMxChecking || continueEmailMx) && (
                            <Loader2
                              className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#001161]/35"
                              aria-hidden
                            />
                          )}
                        </div>
                      ) : (
                        <input
                          type={field.type ?? 'text'}
                          inputMode={field.type === 'tel' ? 'tel' : undefined}
                          autoComplete={field.autoComplete}
                          placeholder={field.placeholder}
                          value={form[field.key as keyof typeof form] as string}
                          onChange={(event) => {
                            setForm((prev) => ({ ...prev, [field.key]: event.target.value }));
                            clearContactFormError();
                          }}
                          className={checkoutTextInputClass(
                            contactInvalidFieldId === `order-field-${field.key}`,
                          )}
                        />
                      )}
                      {field.key === 'email' && emailMxHint ? (
                        <span className="block mt-2 font-['Fenomen_Sans',sans-serif] text-[12px] text-[#dc2626]">
                          {emailMxHint}
                        </span>
                      ) : null}
                      {field.key === 'phone' ? (
                        <span className="block mt-2 font-['Fenomen_Sans',sans-serif] text-[12px] leading-snug text-[#001161]/60">
                          {PHONE_CZ_COURIER_NOTE_SCHOOL}
                        </span>
                      ) : null}
                    </label>
                  ))}

                  {savedAddresses.length > 0 && (
                    <div className="md:col-span-2 rounded-[14px] border border-[#001161]/10 bg-[#f8f9fc] px-4 py-3">
                      <p className="font-['Fenomen_Sans',sans-serif] text-[12px] font-bold text-[#001161]/55 mb-2">
                        {'Uložené adresy v tomto prohlížeči'}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {savedAddresses.map((a, i) => (
                          <button
                            key={`${a.savedAt}-${i}`}
                            type="button"
                            onClick={() => applySavedCheckoutAddress(a)}
                            className="max-w-full rounded-[12px] border border-[#001161]/12 bg-white px-3 py-2 text-left font-['Fenomen_Sans',sans-serif] text-[12px] text-[#001161] leading-snug hover:border-[#5b4fd8]/50 hover:bg-[#fafaff] transition-colors"
                          >
                            <span className="line-clamp-2">
                              {a.street}
                              {', '}
                              {a.city} {a.zip}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <label id="order-field-street" className="block">
                    <span className="block font-['Fenomen_Sans',sans-serif] text-[13px] font-bold text-[#001161] mb-2">
                      {'Ulice a číslo *'}
                    </span>
                    <AddressStreetAutocomplete
                      id="order-field-street-input"
                      value={form.street}
                      invalid={contactInvalidFieldId === 'order-field-street'}
                      onChange={(v) => {
                        setForm((prev) => ({ ...prev, street: v }));
                        clearContactFormError();
                      }}
                      onResolved={(parts) => {
                        setForm((prev) => ({
                          ...prev,
                          street: parts.street,
                          city: parts.city,
                          zip: parts.zip,
                        }));
                        clearContactFormError();
                      }}
                    />
                  </label>

                  {[
                    { key: 'city', label: 'Město *' },
                    { key: 'zip', label: 'PSČ *' },
                  ].map((field) => (
                    <label key={field.key} id={`order-field-${field.key}`} className="block">
                      <span className="block font-['Fenomen_Sans',sans-serif] text-[13px] font-bold text-[#001161] mb-2">
                        {field.label}
                      </span>
                      <input
                        type="text"
                        value={form[field.key as keyof typeof form] as string}
                        onChange={(event) => {
                          setForm((prev) => ({ ...prev, [field.key]: event.target.value }));
                          clearContactFormError();
                        }}
                        className={checkoutTextInputClass(
                          contactInvalidFieldId === `order-field-${field.key}`,
                        )}
                      />
                    </label>
                  ))}
                </div>

                <label id="order-field-position" className="block mt-4">
                  <span className="block font-['Fenomen_Sans',sans-serif] text-[13px] font-bold text-[#001161] mb-2">
                    {'Funkce / pozice u \u0161koly *'}
                  </span>
                  <select
                    value={form.position}
                    onChange={(event) => {
                      setForm((prev) => ({ ...prev, position: event.target.value }));
                      clearContactFormError();
                    }}
                    className={`${checkoutTextInputClass(contactInvalidFieldId === 'order-field-position')} cursor-pointer`}
                  >
                    <option value="">{'Vyberte\u2026'}</option>
                    {POSITIONS.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </label>

                <div className="mt-6 rounded-[20px] border-2 border-[#5B4FD8]/30 bg-[#5B4FD8]/[0.05] p-5 shadow-sm">
                  <button
                    type="button"
                    onClick={() => {
                      setHasSeparateDeliveryAddress((prev) => !prev);
                      clearContactFormError();
                    }}
                    className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <div className="flex items-start gap-3">
                      <span className={`inline-flex items-center justify-center w-11 h-11 rounded-[14px] ${hasSeparateDeliveryAddress ? 'bg-[#5B4FD8] text-white' : 'bg-[#5B4FD8]/12 text-[#5B4FD8]'}`}>
                        <Truck className="w-5 h-5" />
                      </span>
                      <div>
                        <p className="font-['Fenomen_Sans',sans-serif] text-[14px] font-bold text-[#5B4FD8]">
                          {'Doručovací adresa je jiná než fakturační'}
                        </p>
                        <p className="font-['Fenomen_Sans',sans-serif] text-[12px] text-[#001161]/70 mt-1">
                          {'Použijte, pokud objednávku fakturujete na školu, ale chcete ji doručit jinam.'}
                        </p>
                      </div>
                    </div>
                    <span className={`relative inline-flex h-7 w-12 rounded-full transition-colors ${hasSeparateDeliveryAddress ? 'bg-[#5B4FD8]' : 'bg-[#5B4FD8]/20'}`}>
                      <span className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${hasSeparateDeliveryAddress ? 'translate-x-5' : 'translate-x-0'}`} />
                    </span>
                  </button>

                  {hasSeparateDeliveryAddress && (
                    <div className="mt-5 space-y-4">
                      {savedAddresses.length > 0 && (
                        <div className="rounded-[14px] border border-[#001161]/10 bg-[#f8f9fc] px-4 py-3">
                          <p className="font-['Fenomen_Sans',sans-serif] text-[12px] font-bold text-[#001161]/55 mb-2">
                            {'Uložené adresy — doručení'}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {savedAddresses.map((a, i) => (
                              <button
                                key={`d-${a.savedAt}-${i}`}
                                type="button"
                                onClick={() => applySavedToDelivery(a)}
                                className="max-w-full rounded-[12px] border border-[#001161]/12 bg-white px-3 py-2 text-left font-['Fenomen_Sans',sans-serif] text-[12px] text-[#001161] leading-snug hover:border-[#5b4fd8]/50 hover:bg-[#fafaff] transition-colors"
                              >
                                <span className="line-clamp-2">
                                  {a.street}
                                  {', '}
                                  {a.city} {a.zip}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {[
                        { key: 'recipientName', label: 'Jméno a příjmení příjemce', icon: User, placeholder: 'Např. Jana Nováková (kabinet napište do poznámky)' },
                        { key: 'deliveryStreet', label: 'Doručovací ulice a číslo *', icon: Home },
                        { key: 'deliveryCity', label: 'Doručovací město *', icon: MapPin },
                        { key: 'deliveryZip', label: 'Doručovací PSČ *', icon: MapPin },
                      ].map((field) => {
                        const Icon = field.icon;
                        const isDeliveryStreet = field.key === 'deliveryStreet';
                        return (
                          <label key={field.key} id={`order-field-${field.key}`} className="block">
                            <span className="block font-['Fenomen_Sans',sans-serif] text-[13px] font-bold text-[#001161] mb-2">
                              {field.label}
                            </span>
                            {isDeliveryStreet ? (
                              <AddressStreetAutocomplete
                                id="order-field-deliveryStreet-input"
                                value={deliveryAddress.deliveryStreet}
                                invalid={contactInvalidFieldId === 'order-field-deliveryStreet'}
                                onChange={(v) => {
                                  setDeliveryAddress((prev) => ({ ...prev, deliveryStreet: v }));
                                  clearContactFormError();
                                }}
                                onResolved={(parts) => {
                                  setDeliveryAddress((prev) => ({
                                    ...prev,
                                    deliveryStreet: parts.street,
                                    deliveryCity: parts.city,
                                    deliveryZip: parts.zip,
                                  }));
                                  clearContactFormError();
                                }}
                                leftIcon={<Icon className="h-4 w-4" />}
                              />
                            ) : (
                              <div className="relative">
                                <input
                                  type="text"
                                  value={deliveryAddress[field.key as keyof DeliveryAddressState]}
                                  onChange={(event) => {
                                    setDeliveryAddress((prev) => ({ ...prev, [field.key]: event.target.value }));
                                    clearContactFormError();
                                  }}
                                  placeholder={field.placeholder}
                                  className={`${checkoutTextInputClass(
                                    contactInvalidFieldId === `order-field-${field.key}`,
                                  )} pl-11`}
                                />
                                <Icon className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#001161]/30" />
                              </div>
                            )}
                          </label>
                        );
                      })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-6 space-y-3">
                  <label
                    id="order-field-gdpr"
                    className={`flex items-start gap-3 cursor-pointer rounded-[14px] py-1 ${
                      contactInvalidFieldId === 'order-field-gdpr' ? 'ring-2 ring-red-500/35 ring-offset-2' : ''
                    }`}
                  >
                    <div onClick={() => {
                      setForm(p => ({ ...p, gdpr: !p.gdpr }));
                      clearContactFormError();
                    }}
                      className={`mt-0.5 w-5 h-5 rounded flex items-center justify-center border-2 shrink-0 transition-all ${form.gdpr ? 'bg-[#5B4FD8] border-[#5B4FD8]' : 'bg-white border-[#001161]/20'}`}>
                      {form.gdpr && <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
                    </div>
                    <span style={FF} className="text-[13px] text-[#001161]/70 leading-snug" onClick={() => {
                      setForm(p => ({ ...p, gdpr: !p.gdpr }));
                      clearContactFormError();
                    }}>
                      {'Souhlasím se zpracováním osobních údajů. * '}
                      <a href={privacyPolicyUrl()} target="_blank" rel="noopener noreferrer" className="underline text-[#5B4FD8] hover:opacity-75 whitespace-nowrap" onClick={e => e.stopPropagation()}>{'Zásady'}</a>
                    </span>
                  </label>

                  <label className="flex items-start gap-3 cursor-pointer py-1">
                    <div onClick={() => setForm(p => ({ ...p, newsletter: !p.newsletter }))}
                      className={`mt-0.5 w-5 h-5 rounded flex items-center justify-center border-2 shrink-0 transition-all ${form.newsletter ? 'bg-[#5B4FD8] border-[#5B4FD8]' : 'bg-white border-[#001161]/20'}`}>
                      {form.newsletter && <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
                    </div>
                    <span style={FF} className="text-[13px] text-[#001161]/70 leading-snug" onClick={() => setForm(p => ({ ...p, newsletter: !p.newsletter }))}>
                      {'Souhlasím se zasíláním novinek ze světa Vividbooks.'}
                    </span>
                  </label>
                </div>

                {formError && (
                  <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 mt-6">
                    <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                    <p style={FF} className="text-red-600 text-[13px]">{formError}</p>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <button type="button" onClick={goBack} className="inline-flex items-center gap-2 px-4 py-3 rounded-[14px] border border-[#001161]/10 bg-white text-[#001161] font-['Fenomen_Sans',sans-serif] text-[14px] font-bold cursor-pointer">
                  <ChevronLeft className="w-4 h-4" />
                  {'Zpět'}
                </button>
                {isDigitalServicesOnly ? (
                  <button
                    type="button"
                    disabled={submitting || continueEmailMx}
                    onClick={() => void doSubmit()}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[14px] bg-[#FF8C00] hover:bg-[#e67d00] disabled:opacity-60 text-white font-['Fenomen_Sans',sans-serif] text-[14px] font-bold cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                        {'Odesílám...'}
                      </>
                    ) : (
                      'Odeslat poptávku — digitální licence / služby'
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void goForward()}
                    disabled={continueEmailMx}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-[14px] bg-[#001161] text-white font-['Fenomen_Sans',sans-serif] text-[14px] font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {'Pokračovat'}
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </motion.div>
          )}

          {step === 4 && (
            <motion.div key="step-doprava" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="space-y-6">
              <div className="rounded-[24px] border border-[#001161]/10 bg-white p-6 md:p-8">
                <h2 className="font-['Cooper_Light',serif] text-[#001161] text-[30px] leading-tight mb-6">
                  {'Doprava'}
                </h2>
                {showDigitalPlusPrintNotice && (
                  <div className="mb-5 flex items-start gap-3 rounded-[16px] border border-amber-200/80 bg-amber-50/90 px-4 py-3">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <p style={FF} className="text-[#92400e] text-[13px] leading-snug">{DIGITAL_WITH_PRINT_INFO}</p>
                  </div>
                )}
                <div className="space-y-3">
                  {SHIPPING_OPTIONS.map((option) => (
                    <label
                      key={option.id}
                      className={`flex items-center justify-between gap-4 rounded-[18px] border px-4 py-4 transition-all cursor-pointer ${
                        shipping.method === option.id
                          ? 'border-[#001161] bg-[#f8f9fc]'
                          : 'border-[#001161]/10 bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="school-shipping-method"
                          checked={shipping.method === option.id}
                          onChange={() => handleSchoolShippingMethodChange(option.id)}
                        />
                        <div>
                          <p className="font-['Fenomen_Sans',sans-serif] text-[14px] font-bold text-[#001161]">{option.label}</p>
                          <p className="font-['Fenomen_Sans',sans-serif] text-[13px] text-[#001161]/55 mt-1">{formatPrice(option.price)}</p>
                        </div>
                      </div>
                      <Truck className="w-5 h-5 text-[#001161]/30" />
                    </label>
                  ))}
                </div>

                {shipping.method === 'zasilkovna' && (
                  <div id="school-order-packeta" className="mt-6 rounded-[20px] bg-[#f8f9fc] p-5">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div>
                        <p className="font-['Fenomen_Sans',sans-serif] text-[14px] font-bold text-[#001161]">
                          {'Výdejní místo Zásilkovny'}
                        </p>
                        <p className="font-['Fenomen_Sans',sans-serif] text-[13px] text-[#001161]/55 mt-1">
                          {shipping.pickupPointName
                            ? `${shipping.pickupPointName}${shipping.pickupPointStreet ? `, ${shipping.pickupPointStreet}` : ''}${shipping.pickupPointCity ? `, ${shipping.pickupPointCity}` : ''}${shipping.pickupPointZip ? ` ${shipping.pickupPointZip}` : ''}`
                            : 'Zatím není vybráno'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleSchoolPacketaPick}
                        disabled={packetaLoading}
                        className="inline-flex items-center gap-2 px-4 py-3 rounded-[14px] bg-[#001161] text-white font-['Fenomen_Sans',sans-serif] text-[14px] font-bold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {packetaLoading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            {'Načítám widget...'}
                          </>
                        ) : (
                          <>
                            <MapPin className="w-4 h-4" />
                            {'Vybrat výdejní místo'}
                          </>
                        )}
                      </button>
                    </div>
                    {packetaError && (
                      <p className="mt-3 font-['Fenomen_Sans',sans-serif] text-[12px] text-[#dc2626]">{packetaError}</p>
                    )}
                    {schoolShippingError && (
                      <p className="mt-3 font-['Fenomen_Sans',sans-serif] text-[12px] text-[#dc2626]">{schoolShippingError}</p>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-3">
                <button type="button" onClick={goBack} className="inline-flex items-center gap-2 px-4 py-3 rounded-[14px] border border-[#001161]/10 bg-white text-[#001161] font-['Fenomen_Sans',sans-serif] text-[14px] font-bold cursor-pointer">
                  <ChevronLeft className="w-4 h-4" />
                  {'Zpět'}
                </button>
                <button
                  type="button"
                  onClick={() => void goForward()}
                  disabled={continueEmailMx}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-[14px] bg-[#001161] text-white font-['Fenomen_Sans',sans-serif] text-[14px] font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {'Pokračovat'}
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}

          {step === 5 && (
            <motion.div key="step-platba" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="space-y-6">
              <PaymentMethodSection
                description={
                  !hasSchoolWorkbookSelection || isDigitalServicesOnly
                    ? 'Platbu u školní poptávky domluvíme po odeslání. Níže zvolte preferovanou metodu.'
                    : paymentMethod === 'transfer'
                      ? 'Škola zaplatí převodem na fakturu. Zboží odešleme po přijetí objednávky.'
                      : paymentMethod === 'card'
                        ? 'Zaplatíte hned kartou. Na fakturu zvolte první možnost.'
                        : (paymentMethod === 'apple_pay' || paymentMethod === 'google_pay') &&
                            isDesktopPaymentView
                          ? 'Na širší obrazovce zobrazíme QR — platbu dokončíte v telefonu; tato záložka po zaplacení přesměruje na poděkování.'
                          : 'Platba přes Stripe na tomto zařízení (včetně peněženky, pokud ji prohlížeč nabídne).'
                }
                options={schoolPaymentOptionsVisible}
                selectedId={paymentMethod}
                onSelect={(id) => setPaymentMethod(id as SchoolPaymentPref)}
                notice={showDigitalPlusPrintNotice ? (
                  <div className="mb-5 flex items-start gap-3 rounded-[16px] border border-amber-200/80 bg-amber-50/90 px-4 py-3">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <p style={FF} className="text-[#92400e] text-[13px] leading-snug">{DIGITAL_WITH_PRINT_INFO}</p>
                  </div>
                ) : undefined}
              >
                {schoolWantsOnlinePayment && hasSchoolWorkbookSelection && !isDigitalServicesOnly && (
                  <>
                    {!publishableKey && !stripePkLoading && (
                      <p className="font-['Fenomen_Sans',sans-serif] text-[13px] text-[#dc2626] mb-4">
                        {
                          'Chybí platný Stripe publishable key (pk_test_… / pk_live_…). Vite: VITE_STRIPE_PUBLISHABLE_KEY; Supabase Secrets: STRIPE_PUBLISHABLE_KEY nebo VITE_STRIPE_PUBLISHABLE_KEY + nasazený make-server.'
                        }
                      </p>
                    )}
                    {stripePkLoading && (
                      <p className="font-['Fenomen_Sans',sans-serif] text-[13px] text-[#001161]/55 mb-4">
                        {'Načítám platební klíč…'}
                      </p>
                    )}
                    {!canPrepareSchoolCardPayment && (
                      <p className="font-['Fenomen_Sans',sans-serif] text-[13px] text-[#001161]/60 mb-4">
                        {'Pro zobrazení platebního formuláře zkontrolujte údaje a dopravu v předchozích krocích (včetně výdejního místa u Zásilkovny).'}
                      </p>
                    )}
                    {schoolPaymentIntentLoading && (
                      <div className="inline-flex items-center gap-2 rounded-[8px] bg-[#f8f9fc] px-4 py-2 font-['Fenomen_Sans',sans-serif] text-[13px] text-[#001161]/65 mb-4">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        {'Připravuji platební formulář...'}
                      </div>
                    )}
                    {schoolPaymentIntentError && (
                      <p className="mb-4 font-['Fenomen_Sans',sans-serif] text-[13px] text-[#dc2626]">
                        {schoolPaymentIntentError}
                      </p>
                    )}
                    {schoolDesktopWalletQrActive && schoolPaymentResumeToken && (
                      <CheckoutWalletQrPanel
                        resumeToken={schoolPaymentResumeToken}
                        walletKind={paymentMethod === 'apple_pay' ? 'apple_pay' : 'google_pay'}
                      />
                    )}
                    {schoolShowStripePaymentElement && stripePromise && (
                      <Elements
                        key={clientSecret}
                        stripe={stripePromise}
                        options={{
                          clientSecret,
                          loader: 'auto',
                          appearance: {
                            theme: 'stripe',
                            variables: {
                              colorPrimary: '#001161',
                              borderRadius: '14px',
                            },
                          },
                        }}
                      >
                        <StripePaymentSubmitForm
                          total={orderSummaryGrandHalers}
                          onError={setSchoolPaymentIntentError}
                          thankYouTrackingToken={thankYouTrackingToken}
                        />
                      </Elements>
                    )}
                    {paymentIntentId && schoolShowStripePaymentElement && (
                      <p className="mt-4 font-['Fenomen_Sans',sans-serif] text-[12px] text-[#001161]/45">
                        {`PaymentIntent: ${paymentIntentId}`}
                      </p>
                    )}
                  </>
                )}
              </PaymentMethodSection>

              <div className="flex items-center justify-between gap-3">
                <button type="button" onClick={goBack} className="inline-flex items-center gap-2 px-4 py-3 rounded-[14px] border border-[#001161]/10 bg-white text-[#001161] font-['Fenomen_Sans',sans-serif] text-[14px] font-bold cursor-pointer">
                  <ChevronLeft className="w-4 h-4" />
                  {'Zpět'}
                </button>
                <button
                  type="button"
                  onClick={() => void goForward()}
                  disabled={
                    continueEmailMx
                    || ((paymentMethod === 'card' ||
                      paymentMethod === 'apple_pay' ||
                      paymentMethod === 'google_pay') &&
                      !isDigitalServicesOnly
                      && hasSchoolWorkbookSelection
                      && (stripePkLoading || Boolean(publishableKey)))
                  }
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-[14px] bg-[#001161] text-white font-['Fenomen_Sans',sans-serif] text-[14px] font-bold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  {'Pokračovat'}
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              {schoolWantsOnlinePayment && !isDigitalServicesOnly && hasSchoolWorkbookSelection && publishableKey && (
                <p style={FF} className="text-[12px] text-[#001161]/50 text-center -mt-2">
                  {schoolDesktopWalletQrActive
                    ? 'Po naskenování QR dokončíte platbu v telefonu. Po zaplacení přesměrujeme i tuto záložku na poděkování (nechte ji otevřenou).'
                    : 'U platby kartou použijte tlačítko „Zaplatit“ výše. Kdo platí na fakturu, zvolí „Na fakturu (převodem)“.'}
                </p>
              )}
            </motion.div>
          )}

          {step === 6 && (
            <motion.div key="step-potvrzeni" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="space-y-6">
              <div className="bg-[#EEF1FA] border border-[#001161]/10 rounded-[24px] px-6 py-5">
                <div className="flex items-center justify-between mb-4">
                  <p style={FF} className="text-[#001161] text-[14px] font-black uppercase tracking-widest">{'Potvrzení'}</p>
                  <button type="button" onClick={() => { setStep(1); window.scrollTo({ top: 0, behavior: 'smooth' }); }} style={FF}
                    className="text-[12px] text-[#5B4FD8] hover:text-[#4c2db3] underline cursor-pointer transition-colors flex items-center gap-1">
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" /></svg>
                    {'Upravit výběr'}
                  </button>
                </div>
                <div className="flex flex-col gap-2.5">
                  <div className="bg-white rounded-[14px] px-4 py-3">
                    <p style={FF} className="text-[11px] font-bold text-[#001161]/40 uppercase tracking-widest mb-2">{'Předměty a formy'}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {selSubjects.map(sk => {
                        const s2 = SUBJECTS_2.find(s => s.key === sk);
                        const s1 = SUBJECTS_1.find(s => s.key === sk);
                        const found = s2 || s1;
                        if (!found) return null;
                        return <span key={sk} style={FF} className="inline-flex items-center gap-1 text-[12px] font-semibold px-2.5 py-1 rounded-xl bg-[#001161]/10 text-[#001161]">{found.label}</span>;
                      })}
                      {selTypes.map(type => {
                        const found = FORM_TYPES.find(item => item.key === type);
                        if (!found) return null;
                        return <span key={type} style={FF} className="inline-flex items-center gap-1 text-[12px] font-semibold px-2.5 py-1 rounded-xl bg-white text-[#001161] border border-[#001161]/10">{found.label}</span>;
                      })}
                    </div>
                  </div>
                  {selTypes.includes('digital') && (
                    <div className="bg-[#FEF9C3]/70 rounded-[14px] px-4 py-3">
                      <p style={FF} className="text-[#001161] text-[13px] font-bold">{'Digitální učebnice'}</p>
                      <p style={FF} className="text-[#001161]/55 text-[12px] mt-0.5">{students2}{' žáků (2. st.) · '}{licYears}{licYears === 1 ? '\u00a0rok' : '\u00a0roky'}</p>
                      {digitalSubjects.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {digitalSubjects.map((subjectKey) => {
                            const found = [...SUBJECTS_2, ...SUBJECTS_1].find((subject) => subject.key === subjectKey);
                            if (!found) return null;
                            return (
                              <span key={subjectKey} style={FF} className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-xl bg-white/80 text-[#001161] border border-[#001161]/10">
                                {found.label}
                              </span>
                            );
                          })}
                        </div>
                      )}
                      {showDigitalPlusPrintNotice && (
                        <p style={FF} className="text-[#92400e] text-[12px] mt-3 leading-snug border-t border-[#001161]/10 pt-3">
                          {DIGITAL_WITH_PRINT_INFO}
                        </p>
                      )}
                    </div>
                  )}
                  {selTypes.includes('workbook') && hasSchoolWorkbookSelection && (
                    <div className="bg-[#F0F2F8] rounded-[14px] px-4 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <p style={FF} className="text-[#001161] text-[13px] font-bold">{'Pracovní sešity'}</p>
                        <span style={FF} className="text-[13px] font-bold text-[#001161]">{workbookItems}{' ks · '}{workbookTotal}{',− Kč'}</span>
                      </div>
                    </div>
                  )}
                  <div className="bg-white rounded-[14px] px-4 py-3">
                    <p style={FF} className="text-[11px] font-bold text-[#001161]/40 uppercase tracking-widest mb-2">{'Škola a doručení'}</p>
                    <p style={FF} className="text-[#001161] text-[13px] font-semibold">{form.schoolName || 'Bez názvu školy'}</p>
                    <p style={FF} className="text-[#001161]/55 text-[12px] mt-1">{form.name}{form.position ? ` · ${form.position}` : ''}</p>
                    <p style={FF} className="text-[#001161]/55 text-[12px] mt-1">{form.email}{form.phone ? ` · ${form.phone}` : ''}</p>
                    <p style={FF} className="text-[#001161]/55 text-[12px] mt-2">
                      {(SHIPPING_OPTIONS.find((option) => option.id === shipping.method)?.label ?? shipping.method)}
                      {shipping.method === 'zasilkovna' && shipping.pickupPointName && (
                        <>
                          <br />
                          <span className="text-[#001161]/70">
                            {shipping.pickupPointName}
                            {shipping.pickupPointStreet ? `, ${shipping.pickupPointStreet}` : ''}
                            {shipping.pickupPointCity ? `, ${shipping.pickupPointCity}` : ''}
                            {shipping.pickupPointZip ? ` ${shipping.pickupPointZip}` : ''}
                          </span>
                        </>
                      )}
                    </p>
                    <p style={FF} className="text-[#001161]/55 text-[12px] mt-1">
                      {'Platba: '}
                      {(SCHOOL_PAYMENT_OPTIONS.find((option) => option.id === paymentMethod)?.label ?? paymentMethod)}
                    </p>
                  </div>
                </div>
              </div>

              <form onSubmit={handleSubmit} noValidate>
                {formError && (
                  <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 mb-4">
                    <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                    <p style={FF} className="text-red-600 text-[13px]">{formError}</p>
                  </div>
                )}
                <div className="flex items-center justify-between gap-3">
                  <button type="button" onClick={goBack} className="inline-flex items-center gap-2 px-4 py-3 rounded-[14px] border border-[#001161]/10 bg-white text-[#001161] font-['Fenomen_Sans',sans-serif] text-[14px] font-bold cursor-pointer">
                    <ChevronLeft className="w-4 h-4" />
                    {'Zpět'}
                  </button>
                  <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 px-5 py-3 rounded-[14px] bg-[#FF8C00] hover:bg-[#e67d00] disabled:opacity-60 text-white font-['Fenomen_Sans',sans-serif] text-[14px] font-bold cursor-pointer">
                    {submitting ? <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />{'Odesílám...'}</> : 'Odeslat objednávku'}
                  </button>
                </div>
              </form>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
