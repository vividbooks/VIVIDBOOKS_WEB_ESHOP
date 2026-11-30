/**
 * Kontroly obsahu při úpravě v adminu (checklist marketingového agenta).
 * Běží živě nad rozpracovaným záznamem — neblokují uložení, jen upozorní.
 * Stejná pravidla hlídá týdenní audit (scripts/web-audit).
 */

export type CheckLevel = 'chyba' | 'pozor' | 'tip';
export type ContentCheck = { level: CheckLevel; text: string };

const PLACEHOLDER = /\[(CENA|TEXT|DOPLNIT|TODO)\]|\bTODO\b|lorem ipsum|xxx+/i;
const plain = (v: unknown) => String(v ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

function imageChecks(url: unknown, label: string): ContentCheck[] {
  const u = String(url ?? '').trim();
  if (!u) return [{ level: 'chyba', text: `Chybí ${label}.` }];
  const out: ContentCheck[] = [];
  if (/website-files\.com|webflow/i.test(u)) out.push({ level: 'pozor', text: `${label} leží na Webflow — po zrušení Webflow zmizí. Nahraj ho znovu do galerie.` });
  if (/^http:\/\//i.test(u)) out.push({ level: 'pozor', text: `${label} se načítá přes http, ne https.` });
  return out;
}

function pastDates(text: string, now = new Date()): string[] {
  const hits: string[] = [];
  for (const m of text.matchAll(/\b(?:do|od|platí do|nejpozději do)\s+(\d{1,2})\.\s*(\d{1,2})\.\s*(20\d\d)/gi)) {
    if (new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) < now) hits.push(m[0]);
  }
  return hits;
}

export function isbnValid(raw: string): boolean {
  const d = String(raw).replace(/[^0-9X]/gi, '');
  if (d.length === 13) {
    let t = 0;
    for (let i = 0; i < 12; i++) t += Number(d[i]) * (i % 2 ? 3 : 1);
    return (10 - (t % 10)) % 10 === Number(d[12]);
  }
  if (d.length === 10) {
    let t = 0;
    for (let i = 0; i < 10; i++) t += (d[i].toUpperCase() === 'X' ? 10 : Number(d[i])) * (10 - i);
    return t % 11 === 0;
  }
  return false;
}

/** Webinář: před termínem registrace, po termínu záznam, certifikát, kvíz. */
export function checkWebinar(w: Record<string, any>, now = new Date()): ContentCheck[] {
  const out: ContentCheck[] = [];
  const date = w.year && w.monthNum && w.day ? new Date(Number(w.year), Number(w.monthNum) - 1, Number(w.day)) : null;
  const past = w.isPast || (date ? date.getTime() + 24 * 3600e3 < now.getTime() : false);
  if (!plain(w.title)) out.push({ level: 'chyba', text: 'Chybí název.' });
  if (!date) out.push({ level: 'chyba', text: 'Chybí datum (den, měsíc, rok).' });
  if (!plain(w.lecturer)) out.push({ level: 'pozor', text: 'Chybí lektor.' });
  if (plain(w.description).length < 120) out.push({ level: 'pozor', text: 'Krátký popis — napiš, co se učitel dozví a pro koho je webinář.' });
  out.push(...imageChecks(w.coverImage, 'Obrázek webináře'));
  if (date && !past) {
    if (!String(w.zoomLink || '').trim()) out.push({ level: 'pozor', text: 'Chybí odkaz na připojení (Zoom/Meet).' });
    if (w.isPast) out.push({ level: 'chyba', text: 'Webinář teprve bude, ale je označený jako proběhlý.' });
  }
  if (past) {
    if (!String(w.recordingUrl || w.youtubeUrl || '').trim()) out.push({ level: 'chyba', text: 'Webinář proběhl, ale nemá záznam (recordingUrl / YouTube).' });
    if (!w.isPast && date && date < now) out.push({ level: 'pozor', text: 'Datum je v minulosti — označ webinář jako proběhlý.' });
    if (!String(w.certificateUrl || '').trim() && w.certificateLinkMode !== 'none') out.push({ level: 'tip', text: 'Bez certifikátu o účasti — doplň, pokud ho účastníci dostávají.' });
    if (!Array.isArray(w.postWebinarQuizQuestions) || !w.postWebinarQuizQuestions.length) out.push({ level: 'tip', text: 'Bez kvízu po webináři.' });
  }
  for (const d of pastDates(plain(w.description), now)) out.push({ level: 'pozor', text: `V popisu je prošlý termín „${d}“.` });
  return out;
}

/** Článek blogu nebo novinka. */
export function checkArticle(a: Record<string, any>, now = new Date()): ContentCheck[] {
  const out: ContentCheck[] = [];
  const title = plain(a.title);
  if (!title) out.push({ level: 'chyba', text: 'Chybí titulek.' });
  else if (title.length > 70) out.push({ level: 'tip', text: `Titulek má ${title.length} znaků — Google ukáže zhruba 60.` });
  const excerpt = plain(a.excerpt);
  if (!excerpt) out.push({ level: 'chyba', text: 'Chybí perex — použije se jako popis pro Google a sdílení.' });
  else if (excerpt.length < 70) out.push({ level: 'pozor', text: 'Perex je krátký (pod 70 znaků).' });
  else if (excerpt.length > 300) out.push({ level: 'tip', text: 'Perex je dlouhý — pro Google se ořízne na ~160 znaků.' });
  out.push(...imageChecks(a.coverImage, 'Úvodní obrázek'));
  const body = JSON.stringify(a.content ?? '') + String(a.contentHtml ?? '');
  const webflowImgs = (body.match(/website-files\.com/g) || []).length;
  if (webflowImgs) out.push({ level: 'pozor', text: `V textu je ${webflowImgs}× obrázek z Webflow — po zrušení Webflow zmizí.` });
  if (PLACEHOLDER.test(body) || PLACEHOLDER.test(title)) out.push({ level: 'chyba', text: 'V textu zůstal zástupný text ([TEXT], TODO, lorem…).' });
  for (const d of pastDates(plain(body), now).slice(0, 3)) out.push({ level: 'tip', text: `Termín „${d}“ už proběhl — u aktuality je to v pořádku, u stálého článku zvaž úpravu.` });
  if (!String(a.date || '').trim()) out.push({ level: 'pozor', text: 'Chybí datum.' });
  return out;
}

/** Produkt v katalogu. `siblings` = ostatní produkty (pro kontrolu ISBN a řady). */
export function checkProduct(p: Record<string, any>, siblings: Record<string, any>[] = []): ContentCheck[] {
  const out: ContentCheck[] = [];
  const name = String(p.name || '').trim();
  const price = String(p.price || '').trim();
  if (!name) out.push({ level: 'chyba', text: 'Chybí název.' });
  if (name !== String(p.name || '')) out.push({ level: 'tip', text: 'Název má mezeru na začátku nebo konci.' });
  if (/\d\.díl/.test(name)) out.push({ level: 'tip', text: 'V názvu „1.díl“ bez mezery — jinde používáme „1. díl“.' });
  if (/ - \d\. díl/.test(name)) out.push({ level: 'tip', text: 'V názvu je spojovník „-“, jinde pomlčka „–“.' });
  if (!price || PLACEHOLDER.test(price)) out.push({ level: 'chyba', text: 'Chybí cena.' });
  if (p.type === 'workbook' && !Number(p.priceAmount)) out.push({ level: 'chyba', text: 'Chybí číselná cena (priceAmount) — bez ní nejde do košíku ani do Googlu.' });
  if (/zdarma/i.test(price) && p.type !== 'online') out.push({ level: 'pozor', text: 'Cena „Zdarma“ u fyzického produktu — opravdu?' });
  if (p.type === 'online') {
    if (p.priceYearly && /měsíc/i.test(p.priceYearly)) out.push({ level: 'chyba', text: `Roční cena uvádí „/měsíc“: ${p.priceYearly}` });
    if (p.priceMonthly && /rok/i.test(p.priceMonthly)) out.push({ level: 'chyba', text: `Měsíční cena uvádí „/rok“: ${p.priceMonthly}` });
  }
  if (!String(p.category || '').trim()) out.push({ level: 'chyba', text: 'Chybí kategorie — produkt se neukáže na stránce předmětu.' });
  out.push(...imageChecks(p.image, 'Obrázek produktu'));
  const desc = plain(p.description);
  if (desc.length < 120) out.push({ level: 'pozor', text: 'Krátký popis (pod 120 znaků) — co to je, pro koho, co obsahuje.' });
  if (PLACEHOLDER.test(desc)) out.push({ level: 'chyba', text: 'V popisu zůstal zástupný text.' });
  if (p.type === 'workbook') {
    const isbn = String(p.isbn || '').trim();
    if (!isbn) out.push({ level: 'chyba', text: 'Chybí ISBN.' });
    else {
      if (!isbnValid(isbn)) out.push({ level: 'chyba', text: `ISBN ${isbn} má špatnou kontrolní číslici.` });
      const key = isbn.replace(/[^0-9X]/gi, '');
      const dup = siblings.find((s) => s.id !== p.id && !s.unpublished && String(s.isbn || '').replace(/[^0-9X]/gi, '') === key);
      if (dup) out.push({ level: 'chyba', text: `Stejné ISBN má i „${String(dup.name).trim()}“.` });
    }
    for (const [f, label] of [['pocetStranek', 'počet stran'], ['format', 'formát'], ['rokVydani', 'rok vydání'], ['autori', 'autoři']] as const) {
      if (!String(p[f] ?? '').trim()) out.push({ level: 'pozor', text: `Chybí ${label}.` });
    }
    if (!String(p.previewLink || '').trim() && !String(p.flipbookLink || '').trim()) out.push({ level: 'chyba', text: 'Chybí ukázka (náhled ani listovačka).' });
    if (String(p.dolozka || '').trim() && !/\d{4}/.test(String(p.dolozka))) out.push({ level: 'tip', text: 'U doložky MŠMT doplň číslo jednací a datum platnosti (doložka platí 6 let).' });
  }
  const note = String(p.note || '');
  if (/dostupn/i.test(note)) out.push({ level: 'tip', text: `Štítek „${note}“ — po vydání ho nezapomeň odstranit.` });
  return out;
}
