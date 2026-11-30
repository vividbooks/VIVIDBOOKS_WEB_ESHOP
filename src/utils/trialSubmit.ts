import { trackWebEvent } from './webAnalytics';
import { apiUrl } from './publicSiteUrl';
import { projectId, publicAnonKey } from './supabase/info';
import { readCookieConsent } from '../lib/cookieConsentStorage';
import { teacherSubjectsForLegacyTrialApi } from './trialSubjectOptions';

/** AJAX varianta `/web/free-trial` — JsonResponse místo redirect (handleWebhookAjax). */
export const FREE_TRIAL_AJAX_URL = apiUrl('/web/free-trial-ajax');

const TRIAL_PIPEDRIVE_UPSELL_URL =
  `https://${projectId}.supabase.co/functions/v1/make-server-93a20b6f/trial-active-subscription-pipedrive`;

const TRIAL_PIPEDRIVE_REREQUEST_URL =
  `https://${projectId}.supabase.co/functions/v1/make-server-93a20b6f/trial-email-used-pipedrive`;

const TRIAL_PIPEDRIVE_EXISTING_ACTIVE_URL =
  `https://${projectId}.supabase.co/functions/v1/make-server-93a20b6f/trial-existing-active-pipedrive`;

const TRIAL_PIPEDRIVE_OPEN_DEAL_URL =
  `https://${projectId}.supabase.co/functions/v1/make-server-93a20b6f/trial-open-deal-pipedrive`;

const TRIAL_PIPEDRIVE_PERSON_FIELDS_URL =
  `https://${projectId}.supabase.co/functions/v1/make-server-93a20b6f/trial-person-fields-pipedrive`;

export type FreeTrialFields = {
  name: string;
  email: string;
  phone: string;
  position: string;
  schoolName: string;
  vat: string;
  gdpr: boolean;
  newsletter: boolean;
  teacherSubjects: string[];
  schoolStages: string[];
};

/** Rozdělení „Jméno Příjmení“ pro API (FirstName / LastName / FullName). */
export function splitFullNameForTrial(full: string): { firstName: string; lastName: string; fullName: string } {
  const t = full.trim();
  if (!t) return { firstName: '', lastName: '', fullName: '' };
  const parts = t.split(/\s+/);
  if (parts.length === 1) return { firstName: parts[0], lastName: '', fullName: t };
  return { firstName: parts[0] ?? '', lastName: parts.slice(1).join(' '), fullName: t };
}

/**
 * Parametry přesně podle API (velikost písmen).
 * Checkbox-NL: při souhlasu s newsletterem hodnota `yes`.
 */
export function buildFreeTrialFormBody(fields: FreeTrialFields): URLSearchParams {
  const p = new URLSearchParams();
  const { firstName, lastName, fullName } = splitFullNameForTrial(fields.name);

  p.append('FirstName', firstName);
  p.append('LastName', lastName);
  p.append('FullName', fullName);
  p.append('Email', fields.email);
  p.append('Phone', fields.phone);
  p.append('flexdatalist-School', fields.schoolName);
  p.append('School', fields.schoolName);
  p.append('Position', fields.position);
  p.append('Whence', '');
  p.append('Region', '');
  if (fields.newsletter) {
    p.append('Checkbox-NL', 'yes');
  }
  p.append('CountryCode', 'cz');
  p.append('CountryCodeSelect', '');
  p.append('Version', '');
  p.append('Dealer', '');
  p.append('Vat', fields.vat);

  // Starý systém dějepis a zeměpis nezná — posílají se mu jako „Jiné (2. stupeň)".
  teacherSubjectsForLegacyTrialApi(fields.teacherSubjects).forEach((v) => p.append('TeacherSubjects', v));
  fields.schoolStages.forEach((v) => p.append('SchoolStages', v));

  return p;
}

/** Výsledek odeslání — kódy i u `success: false` při aktivním trialu školy. */
export type FreeTrialSubmitResult =
  | {
      status: 'codes';
      studentCode: string;
      teacherCode: string;
      kind: 'created' | 'existing_trial';
      /** Konec trialu (ISO). Plní jen Kabinet, legacy `free-trial-ajax` ho nevrací. */
      endsOn?: string;
    }
  | { status: 'thank_only' }
  | {
      status: 'error';
      message: string;
      /** Legacy API `reason` — pro bohatší UI (kontakt obchodníka). */
      code?: 'email_used_in_school' | 'active_subscription_trial' | 'generic';
    };

export function parseTrialCodes(data: Record<string, unknown> | null): { student: string; teacher: string } | null {
  if (!data) return null;
  const s = data.studentCode;
  const t = data.teacherCode;
  if (typeof s === 'string' && s.trim() && typeof t === 'string' && t.trim()) {
    return { student: s.trim(), teacher: t.trim() };
  }
  return null;
}

export function parseFreeTrialError(data: Record<string, unknown> | null): {
  message: string;
  code: 'email_used_in_school' | 'active_subscription_trial' | 'generic';
  /** Doslovný `reason` z API — posílá se do poznámky obchodu v Pipedrive. */
  rawReason: string;
} {
  const reason = typeof data?.reason === 'string' ? data.reason : '';
  if (reason === 'Email is used yet.') {
    return {
      code: 'email_used_in_school',
      rawReason: reason,
      message:
        'Tento e-mail je u vaší školy už v systému Vividbooks. Nový přístup z formuláře nezískáte — obraťte se na kolegy ve škole nebo na vášeho obchodního zástupce. Brzy vás bude kontaktovat náš obchodní zástupce a navrhne další postup.',
    };
  }
  if (reason === 'You have active subscription trial yet.') {
    return {
      code: 'active_subscription_trial',
      rawReason: reason,
      message: 'Vaše škola už má aktivní předplatné. Brzy vás bude kontaktovat náš obchodní zástupce a navrhne další postup.',
    };
  }
  if (reason) return { code: 'generic', rawReason: reason, message: reason };
  const m = data?.message ?? data?.error ?? data?.detail ?? data?.title;
  return {
    code: 'generic',
    rawReason: '',
    message: typeof m === 'string' ? m : 'Požadavek se nezdařil.',
  };
}

export function freeTrialErrorMessage(data: Record<string, unknown> | null): string {
  return parseFreeTrialError(data).message;
}

/**
 * Společné fire-and-forget volání edge endpointů pro trial flow do Pipedrive.
 *
 * Dva scénáře — liší se pipeline / stage / default owner / poznámka aktivity,
 * label je stejný (option 359 na poli 12463 = „Trial web (interactive) - 2.0"):
 *
 *   - `trial-active-subscription-pipedrive` — když legacy API vrátí
 *     `active_subscription_trial` (škola už má aktivní předplatné). Pipeline 7
 *     `CZ-Sales-Upsell-CZ2`, stage 40 `Kontaktováno [CZ2]`.
 *
 *   - `trial-email-used-pipedrive` — když legacy API vrátí `email_used_in_school`
 *     (uživatel/škola už trial v Vividbooks adminu má, žádá o kód znovu).
 *     Pipeline 6 `CZ-Sales-Akvizice-CZ1`, stage 37 `Lead / Prospekt [CZ1]`.
 *     Default owner Gabriela Švédová, když organizace nemá current_deal_owner.
 *
 * Volání je „nejlepší úsilí" — chyba se neeskaluje na UI, jen zaloguje do konzole.
 */
async function postTrialPipedriveSync(
  url: string,
  label: string,
  fields: FreeTrialFields,
  /** Odpověď legacy API — server ji cituje v české poznámce obchodu. */
  legacy?: { reason?: string; message?: string },
): Promise<void> {
  try {
    const { fullName } = splitFullNameForTrial(fields.name);
    const body = {
      schoolName: fields.schoolName,
      ico: fields.vat,
      name: fullName || fields.name,
      email: fields.email,
      phone: fields.phone,
      position: fields.position,
      /** Předměty (učitel) a stupně (zástupce) — server z nich nastaví pole osoby 9095 / 9099. */
      teacherSubjects: fields.teacherSubjects,
      schoolStages: fields.schoolStages,
      /** Doslovný `reason` z `/web/free-trial-ajax` a hláška, kterou viděl zákazník
       *  — do poznámky obchodu („proč se nevygenerovaly kódy"). */
      legacyReason: legacy?.reason ?? '',
      legacyMessage: legacy?.message ?? '',
    };
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${publicAnonKey}`,
      },
      body: JSON.stringify(body),
      keepalive: true,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      console.warn(
        `[${label}] HTTP ${res.status}: ${text.slice(0, 200)}`,
      );
    }
  } catch (error) {
    console.warn(`[${label}] error:`, error);
  }
}

export function notifyTrialActiveSubscriptionToPipedrive(
  fields: FreeTrialFields,
  legacy?: { reason?: string; message?: string },
): Promise<void> {
  return postTrialPipedriveSync(TRIAL_PIPEDRIVE_UPSELL_URL, 'trial-pipedrive-upsell', fields, legacy);
}

export function notifyTrialEmailUsedToPipedrive(
  fields: FreeTrialFields,
  legacy?: { reason?: string; message?: string },
): Promise<void> {
  return postTrialPipedriveSync(TRIAL_PIPEDRIVE_REREQUEST_URL, 'trial-pipedrive-rerequest', fields, legacy);
}

/**
 * Škola **aktuálně má** aktivní trial (legacy vrátila existující kódy) — pošle
 * aktivitu do akviziční pipeline (6/37) s notou „Škola aktuálně má trial a žádá
 * si o další." Volá se ze `submitFreeTrialAjax` po detekci `kind: 'existing_trial'`.
 */
export function notifyTrialExistingActiveToPipedrive(fields: FreeTrialFields): Promise<void> {
  return postTrialPipedriveSync(
    TRIAL_PIPEDRIVE_EXISTING_ACTIVE_URL,
    'trial-pipedrive-existing-active',
    fields,
  );
}

/**
 * Škola má v CRM **rozjednaný obchod** (`pdStatus === 'in_progress'`) a přesto
 * vyplnila trial formulář. I tady musí vzniknout deal (pipeline 6/37) — když už
 * pro organizaci existuje otevřený trial deal, server jen přidá aktivitu
 * (deduplikace v `syncTrialPipedriveDeal`).
 */
export function notifyTrialOpenDealToPipedrive(fields: FreeTrialFields): Promise<void> {
  return postTrialPipedriveSync(
    TRIAL_PIPEDRIVE_OPEN_DEAL_URL,
    'trial-pipedrive-open-deal',
    fields,
  );
}

/**
 * Po **úspěšném** založení trialu (legacy API vrátilo přístupové kódy, `kind:
 * 'created'`). Legacy API už v Pipedrive založilo deal i osobu, ale nenastaví
 * custom pole osoby — server přes tento endpoint dohraje pozici (9093), předmět
 * (9095) a stupeň (9099). Nezakládá žádný deal (aby nevznikl duplikát).
 */
export function notifyTrialCreatedPersonFieldsToPipedrive(fields: FreeTrialFields): Promise<void> {
  return postTrialPipedriveSync(
    TRIAL_PIPEDRIVE_PERSON_FIELDS_URL,
    'trial-pipedrive-person-fields',
    fields,
  );
}

export async function submitFreeTrialAjax(fields: FreeTrialFields): Promise<FreeTrialSubmitResult> {
  const result = await submitFreeTrialAjaxInner(fields);
  try {
    trackWebEvent({ event: result.status === 'error' ? 'trial_error' : 'trial_submit', path: window.location.pathname, props: { status: result.status } });
  } catch { /* měření nesmí rozbít registraci */ }
  return result;
}

async function submitFreeTrialAjaxInner(fields: FreeTrialFields): Promise<FreeTrialSubmitResult> {
  const body = buildFreeTrialFormBody(fields);
  const res = await fetch(FREE_TRIAL_AJAX_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      Accept: 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: body.toString(),
    mode: 'cors',
    redirect: 'manual',
  });

  if (res.type === 'opaqueredirect' || [301, 302, 303, 307, 308].includes(res.status)) {
    return { status: 'thank_only' };
  }

  const rawText = await res.text();
  let data: Record<string, unknown> | null = null;
  if (rawText.trim()) {
    try {
      data = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      data = null;
    }
  }

  if (res.ok && !data) {
    return { status: 'thank_only' };
  }

  if (!res.ok) {
    const err = parseFreeTrialError(data);
    triggerTrialPipedriveSync(err.code, fields, { reason: err.rawReason, message: err.message });
    return {
      status: 'error',
      code: err.code,
      message: err.message || `Chyba serveru (${res.status}).`,
    };
  }

  const codes = parseTrialCodes(data);
  const success = data?.success === true;

  if (success && codes) {
    /** Trial úspěšně založen — fire-and-forget dohrání custom polí osoby v Pipedrive
     *  (pozice 9093, předmět 9095, stupeň 9099). Deal/osobu už vytvořilo legacy API. */
    void notifyTrialCreatedPersonFieldsToPipedrive(fields);
    return { status: 'codes', studentCode: codes.student, teacherCode: codes.teacher, kind: 'created' };
  }
  if (success && !codes) {
    return { status: 'thank_only' };
  }

  if (codes) {
    /** Škola aktuálně má aktivní trial — fire-and-forget zápis do Pipedrive
     *  (akviziční pipeline, aktivita „Aktuálně aktivní trial"). */
    void notifyTrialExistingActiveToPipedrive(fields);
    return { status: 'codes', studentCode: codes.student, teacherCode: codes.teacher, kind: 'existing_trial' };
  }

  const err = parseFreeTrialError(data);
  triggerTrialPipedriveSync(err.code, fields, { reason: err.rawReason, message: err.message });
  return { status: 'error', code: err.code, message: err.message };
}

/**
 * Routing fire-and-forget Pipedrive volání podle reason code z legacy
 * `/web/free-trial-ajax`:
 *
 *  - `active_subscription_trial` → upsell pipeline (CZ-Sales-Upsell-CZ2)
 *  - `email_used_in_school`      → akviziční pipeline (CZ-Sales-Akvizice-CZ1)
 *
 *  Generic / nejasné chyby Pipedrive nevolají (např. „request failed").
 */
function triggerTrialPipedriveSync(
  code: 'email_used_in_school' | 'active_subscription_trial' | 'generic',
  fields: FreeTrialFields,
  /** Doslovná odpověď API + hláška pro zákazníka — do poznámky obchodu. */
  legacy?: { reason?: string; message?: string },
): void {
  if (code === 'active_subscription_trial') {
    void notifyTrialActiveSubscriptionToPipedrive(fields, legacy);
    return;
  }
  if (code === 'email_used_in_school') {
    void notifyTrialEmailUsedToPipedrive(fields, legacy);
  }
}

/* ═══════════════════════ Kabinet (registr) ═══════════════════════
 *
 * Druhá cesta trialu. Formulář posílá stejná pole, ale na vlastní server
 * (`/trial-request`), který je přepošle Kabinetu s tajemstvím. O trialu
 * rozhoduje Kabinet nad všemi školami se stejným IČO, kódem nebo e-mailem;
 * když smí, založí ho u sebe a předá do starého systému.
 *
 * Do Pipedrive odsud **nic neposíláme**. Deal, ownera i CTA aktivity dělá
 * dál Make scénář „Trial form", který spouští starý systém — kdybychom
 * volali `trial-*-pipedrive` jako u legacy cesty, vznikl by obchod dvakrát.
 */

/**
 * Most na Kabinet je samostatná Edge funkce `kabinet-trial` (nasazená 3. 9. 2026).
 * Doplňuje tajemství, vynucuje `reason: 'web'` a `override: false`, a hlavně
 * **maže kódy školy z odpovědí**, u kterých trial nevznikl — z veřejného webu
 * je nesmí dostat nikdo, kdo jen zná IČO. Proto sem, ne přes `make-server`.
 */
const KABINET_TRIAL_BASE = `https://${projectId}.supabase.co/functions/v1/kabinet-trial`;

const KABINET_TRIAL_REQUEST_URL = `${KABINET_TRIAL_BASE}/request`;

export const KABINET_TRIAL_CHECK_URL = `${KABINET_TRIAL_BASE}/check`;

/** Tělo pro Kabinet — nová jména polí; aliasy ze starého formuláře umí taky. */
export function buildKabinetTrialBody(fields: FreeTrialFields): Record<string, unknown> {
  const { firstName, lastName, fullName } = splitFullNameForTrial(fields.name);
  // Atribuce: přenést click ID / UTM z URL nebo localStorage, aby trial/licence
  // mohly být přiřazeny ke kampani (offline konverze).
  let gclid: string | null = null;
  let gbraid: string | null = null;
  let wbraid: string | null = null;
  let utmSource: string | null = null;
  let utmMedium: string | null = null;
  let utmCampaign: string | null = null;
  let utmContent: string | null = null;
  let utmTerm: string | null = null;
  let anonId: string | null = null;
  let consentMarketing: boolean | null = null;
  try {
    const p = new URLSearchParams(window.location.search);
    gclid = p.get('gclid');
    gbraid = p.get('gbraid');
    wbraid = p.get('wbraid');
    utmSource = p.get('utm_source');
    utmMedium = p.get('utm_medium');
    utmCampaign = p.get('utm_campaign');
    utmContent = p.get('utm_content');
    utmTerm = p.get('utm_term');
    anonId = localStorage.getItem('vb_id');
    const consent = readCookieConsent();
    consentMarketing = consent?.marketing === true;
  } catch { /* ignore */ }
  return {
    reason: 'web',
    ico: fields.vat,
    schoolName: fields.schoolName,
    email: fields.email,
    firstName,
    lastName,
    fullName,
    phone: fields.phone,
    position: fields.position,
    subjects: fields.teacherSubjects,
    schoolStages: fields.schoolStages,
    newsletter: fields.newsletter,
    country: 'cz',
    gclid,
    gbraid,
    wbraid,
    utm_source: utmSource,
    utm_medium: utmMedium,
    utm_campaign: utmCampaign,
    utm_content: utmContent,
    utm_term: utmTerm,
    anon_id: anonId,
    consent_marketing: consentMarketing,
  };
}

/**
 * Odeslání trialu přes Kabinet.
 *
 * Odpověď Kabinetu nese vedle vlastních polí (`status`, `code`, `endsOn`)
 * i `success` a `reason` v přesném znění starého API, takže `parseTrialCodes`
 * a `parseFreeTrialError` fungují beze změny a UI se nemusí přepisovat.
 */
export async function submitTrialViaKabinet(fields: FreeTrialFields): Promise<FreeTrialSubmitResult> {
  const res = await fetch(KABINET_TRIAL_REQUEST_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${publicAnonKey}`,
    },
    body: JSON.stringify(buildKabinetTrialBody(fields)),
  });

  const rawText = await res.text();
  let data: Record<string, unknown> | null = null;
  if (rawText.trim()) {
    try {
      data = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      data = null;
    }
  }

  const status = typeof data?.status === 'string' ? data.status : '';
  const endsOn = typeof data?.endsOn === 'string' ? data.endsOn : undefined;
  const codes = parseTrialCodes(data);

  /** Kabinet ani starý systém trial nezaložily — nabídnout opakování, ne „děkujeme“. */
  if (status === 'failed' || res.status >= 500) {
    const message =
      typeof data?.message === 'string' && data.message.trim()
        ? data.message
        : 'Registrace se teď nepodařila. Zkuste to prosím za chvíli znovu.';
    return { status: 'error', code: 'generic', message };
  }

  if ((status === 'created' || status === 'extended') && codes) {
    return { status: 'codes', studentCode: codes.student, teacherCode: codes.teacher, kind: 'created', endsOn };
  }

  /** Škole trial už běží — Kabinet vrací její kódy, ukážeme je místo chyby. */
  if (status === 'rejected' && codes) {
    return { status: 'codes', studentCode: codes.student, teacherCode: codes.teacher, kind: 'existing_trial', endsOn };
  }

  if (status === 'created' || status === 'extended') {
    return { status: 'thank_only' };
  }

  const err = parseFreeTrialError(data);
  return { status: 'error', code: err.code, message: err.message };
}

/** Která cesta trialu se použije. `kabinet` = výchozí (škola vzniká s IČO v registru), `legacy` = původní přes starý systém. */
export type TrialBackend = 'legacy' | 'kabinet';

/** Jedno místo, kterým formuláře odesílají trial. */
export function submitTrial(fields: FreeTrialFields, backend: TrialBackend = 'kabinet'): Promise<FreeTrialSubmitResult> {
  return backend === 'kabinet' ? submitTrialViaKabinet(fields) : submitFreeTrialAjax(fields);
}

/**
 * Která cesta se použije pro danou adresu.
 *
 * `/vyzkousejte-kabinet` jede přes Kabinet, `/vyzkousejte` beze změny přes
 * starý systém. Parametrem `?backend=kabinet|legacy` se to dá přebít, aby šlo
 * obojí vyzkoušet na jedné adrese.
 */
export function resolveTrialBackend(pathname: string, search?: string): TrialBackend {
  const override = new URLSearchParams(search ?? '').get('backend');
  if (override === 'kabinet' || override === 'legacy') return override;
  // Starý systém IČO ke škole neukládá → v registru vznikala škola bez IČO (duplicita skutečné školy).
  // Výchozí je proto Kabinet; `?backend=legacy` zůstává jako nouzový návrat.
  void pathname;
  return 'kabinet';
}
