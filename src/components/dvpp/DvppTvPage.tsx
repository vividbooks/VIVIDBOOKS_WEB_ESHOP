/**
 * DVPPTV — „Netflix pro učitele“ (docs/dvpptv/STRATEGIE.md).
 *
 * Úvodní stránka nad stávající knihovnou DVPP zdarma: seriály po předmětech (dvpptvSeries.ts),
 * kanály, připravované seriály (Český jazyk, povinná školení), pravidlo „zdarma pro sborovnu“
 * s kalkulačkou milníku, sekce pro ředitele, pro fakulty a neziskovky, FAQ.
 * Přehrávání, přihlášení, sborovna a osvědčení jsou stávající stránky /knihovna/*, /sborovna, /pro-reditele.
 *
 * Běží na /tv a na kořeni domény dvpptv.cz (CatalogLayout).
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Award, Building2, CalendarClock, ChevronDown, GraduationCap, Play, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { SEOHead, faqJsonLd } from '../SEOHead';
import { captureAttribution, dvppApi, getDvppSession, type DvppCatalog, type DvppCatalogVideo } from '../../utils/dvppApi';
import { DVPP_FONT, dvppToneVars } from './DvppShell';
import { CARD_W, VideoTile, thumbOf } from './DvppLibraryPage';
import {
  TV_CHANNELS, allCatalogVideos, resolveTvSeries, staffroomTargetFor,
  type TvChannel, type TvSeries,
} from './dvpptvSeries';

const BG = '#07071A';
const ACCENT = '#FF4F7B';
const ACCENT2 = '#7B5CFF';

const FAQ = [
  {
    q: 'Je to opravdu zdarma?',
    a: 'Ano. Tři záznamy si pustí každý po přihlášení e-mailem. Celou knihovnu má zdarma každý učitel, jehož škola má na DVPPTV sborovnu: stačí, když se přidá zhruba třetina kolegů (u malých škol čtyři), nebo když ředitel rozešle školní kód. Zákaznické školy Vividbooks mají vše odemčené rovnou.',
  },
  {
    q: 'Uzná mi ředitel osvědčení ze záznamu?',
    a: 'Po zhlédnutí dílu a krátkém ověřovacím dotazníku dostanete osvědčení s rozsahem, lektorem a obsahem podle § 10 vyhlášky č. 317/2005 Sb. Akreditace průběžného DVPP už od roku 2023 neexistuje, o uznání vzdělávání rozhoduje ředitel školy. Řediteli můžete ukázat i souhrnný výkaz hodin za celou sborovnu.',
  },
  {
    q: 'Proč chcete, aby se přidali kolegové?',
    a: 'Protože DVPPTV dáváme zdarma školám, ne jednotlivcům. Kolegy nezveme my: pošlete jim odkaz nebo QR kód sami, nebo školní kód rozešle ředitel. Každý se přihlašuje svým e-mailem a sám potvrzuje, co od nás chce dostávat.',
  },
  {
    q: 'Co se stane s mými údaji?',
    a: 'E-mail potřebujeme k přihlášení a k vystavení osvědčení. Novinky a pozvánky na webináře posíláme jen s vaším souhlasem a odhlásit se jde jedním kliknutím. Údaje neprodáváme ani nepředáváme dál. Pokud se odhlásíte, vaše škola má 30 dní, než by o odemčení přišla.',
  },
  {
    q: 'Jsme malotřídka. Má to pro nás smysl?',
    a: 'Právě pro vás. Školám do deseti pedagogů stačí, když se přidají čtyři. A záznamy jsou z předmětové didaktiky, kterou na malé škole často učí jeden člověk všechno.',
  },
  {
    q: 'Kdy budou BOZP a další povinná školení?',
    a: 'Připravujeme je ve Vividboardu s odborně způsobilou osobou v prevenci rizik, aby měla školení test a záznam, který obstojí při kontrole. Sborovny s odemčenou knihovnou je dostanou jako první. Hlasujte v knihovně, co chcete nejdřív.',
  },
];

export function DvppTvPage() {
  const [catalog, setCatalog] = useState<DvppCatalog | null>(null);
  const [error, setError] = useState(false);
  const loggedIn = !!getDvppSession();

  useEffect(() => {
    captureAttribution();
    let cancelled = false;
    dvppApi.catalog().then((c) => { if (!cancelled) setCatalog(c); }).catch(() => { if (!cancelled) setError(true); });
    void dvppApi.event('visit', { page: 'dvpptv' });
    return () => { cancelled = true; };
  }, []);

  const series = useMemo(() => (catalog ? resolveTvSeries(catalog) : []), [catalog]);
  const total = useMemo(() => (catalog ? allCatalogVideos(catalog).length : 0), [catalog]);
  const featured = series[0]?.episodes[0] ?? null;
  /** Na zeď plakátů první dva díly každého seriálu (pestré barvy předmětů). */
  const wall = useMemo(() => series.flatMap((x) => x.episodes.slice(0, 2)).filter((v) => thumbOf(v)), [series]);
  const guest = !catalog?.me;

  return (
    <div className="min-h-screen" style={{ ...dvppToneVars('dark'), ['--dvpp-bg' as string]: BG, fontFamily: DVPP_FONT, background: BG, color: '#fff' }}>
      <SEOHead
        title="DVPPTV · Netflix pro učitele. Webináře s osvědčením DVPP zdarma"
        exactTitle
        description="Seriály webinářů pro učitele ZŠ s osvědčením DVPP, aplikace do hodiny a povinná školení. Zdarma pro celou sborovnu."
        path="/tv"
        jsonLd={faqJsonLd(FAQ.map((f) => ({ question: f.q, answer: f.a })))}
      />
      <TvHeader loggedIn={loggedIn} />
      <Hero featured={featured} wall={wall} total={total} seriesCount={series.length} guest={guest} />
      <ChannelBar series={series} />

      <main id="seriały" className="pb-10">
        {error ? <p className="px-4 py-10 text-center text-white/70 md:px-10">Knihovnu se teď nepodařilo načíst. Zkuste to prosím za chvíli.</p> : null}
        {!catalog && !error ? <RowsSkeleton /> : null}
        {TV_CHANNELS.map((ch) => (
          <ChannelBlock key={ch.key} channel={ch} series={series.filter((s) => s.channel === ch.key)} guest={guest} />
        ))}
      </main>

      <SchoolSection />
      <DirectorsSection />
      <PartnersSection />
      <FaqSection />
      <TvFooter />
    </div>
  );
}

function TvLogo() {
  return (
    <span className="inline-flex items-center gap-1.5 text-[22px] font-black tracking-tight text-white">
      DVPP
      <span className="rounded-md px-1.5 py-0.5 text-[15px] leading-none text-white" style={{ background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT2})` }}>TV</span>
    </span>
  );
}

function TvHeader({ loggedIn }: { loggedIn: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 backdrop-blur" style={{ background: 'rgba(7,7,26,0.82)' }}>
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-4 py-3 md:px-10">
        <Link to="/tv" className="no-underline" aria-label="DVPPTV úvod"><TvLogo /></Link>
        <nav className="hidden items-center gap-1 text-[14px] font-bold md:flex">
          <a href="#serialy" className="rounded-[10px] px-3 py-1.5 text-white/85 no-underline hover:bg-white/10">Seriály</a>
          <a href="#pro-skoly" className="rounded-[10px] px-3 py-1.5 text-white/85 no-underline hover:bg-white/10">Zdarma pro školy</a>
          <a href="#pro-reditele" className="rounded-[10px] px-3 py-1.5 text-white/85 no-underline hover:bg-white/10">Pro ředitele</a>
          <a href="#natocte-s-nami" className="rounded-[10px] px-3 py-1.5 text-white/85 no-underline hover:bg-white/10">Natočte s námi</a>
        </nav>
        <Link
          to={loggedIn ? '/knihovna' : '/knihovna/prihlaseni?next=%2Fknihovna'}
          className="inline-flex items-center gap-1.5 rounded-[10px] bg-white px-4 py-2 text-[13px] font-bold text-[#07071A] no-underline hover:bg-white/90"
        >
          <Users className="h-3.5 w-3.5" /> {loggedIn ? 'Moje knihovna' : 'Přihlásit se'}
        </Link>
      </div>
    </header>
  );
}

function Hero({ featured, wall, total, seriesCount, guest }: { featured: DvppCatalogVideo | null; wall: DvppCatalogVideo[]; total: number; seriesCount: number; guest: boolean }) {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0">
        {/* Zeď plakátů jako na landing Netflixu: první díly seriálů, natočené a ztlumené, ať nekonkurují nadpisu. */}
        <div className="absolute -right-24 -top-20 grid w-[1100px] rotate-[-8deg] grid-cols-4 gap-3 opacity-45 md:-right-10 md:opacity-60" aria-hidden>
          {wall.slice(0, 16).map((v) => (
            <img key={v.id} src={thumbOf(v)} alt="" loading="lazy" className="aspect-video w-full rounded-[14px] object-cover" />
          ))}
        </div>
        <div className="absolute inset-0" style={{ background: `linear-gradient(90deg, ${BG} 0%, ${BG} 30%, rgba(7,7,26,0.88) 50%, rgba(7,7,26,0.45) 80%, rgba(7,7,26,0.3) 100%)` }} />
        <div className="absolute inset-x-0 bottom-0 h-40" style={{ background: `linear-gradient(0deg, ${BG}, transparent)` }} />
        <div className="absolute -left-40 -top-40 h-[480px] w-[480px] rounded-full opacity-30 blur-3xl" style={{ background: ACCENT2 }} />
      </div>
      <div className="relative mx-auto max-w-[1400px] px-4 pb-16 pt-14 md:px-10 md:pb-24 md:pt-24">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[12px] font-bold text-white/80">
          <Sparkles className="h-3.5 w-3.5" style={{ color: ACCENT }} /> Netflix pro učitele
        </span>
        <h1 className="mt-4 max-w-[680px] text-[38px] font-black leading-[1.05] md:text-[60px]">
          Webináře, které vás posunou. <span style={{ color: ACCENT }}>Zdarma pro celou sborovnu.</span>
        </h1>
        <p className="mt-5 max-w-[560px] text-[17px] leading-relaxed text-white/80 md:text-[19px]">
          Seriály od učitelů a didaktiků pro učitele: matematika, čeština, přírodní vědy, 1. stupeň, AI i vedení školy.
          Po každém dílu osvědčení DVPP. A k tomu aplikace do hodiny a povinná školení.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          {featured ? (
            <Link
              to={`/knihovna/zaznam/${encodeURIComponent(featured.id)}`}
              className="inline-flex items-center gap-2 rounded-[12px] bg-white px-6 py-3 text-[16px] font-bold text-[#07071A] no-underline hover:bg-white/90"
            >
              <Play className="h-4 w-4" fill="currentColor" /> {guest ? 'Pustit ukázku' : 'Přehrát'}
            </Link>
          ) : null}
          <a href="#pro-skoly" className="inline-flex items-center gap-2 rounded-[12px] px-6 py-3 text-[16px] font-bold text-white no-underline" style={{ background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT2})` }}>
            <Users className="h-4 w-4" /> Odemknout pro naši školu
          </a>
        </div>
        <dl className="mt-10 grid max-w-[640px] grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            [total ? String(total) : '80+', 'záznamů'],
            [seriesCount ? String(seriesCount) : '11', 'seriálů'],
            ['DVPP', 'osvědčení po dílu'],
            ['0 Kč', 'pro sborovny'],
          ].map(([n, l]) => (
            <div key={l} className="rounded-[14px] border border-white/10 bg-white/5 px-3 py-2.5">
              <dt className="text-[22px] font-black tabular-nums">{n}</dt>
              <dd className="text-[12px] text-white/65">{l}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function ChannelBar({ series }: { series: TvSeries[] }) {
  const has = new Set(series.map((s) => s.channel));
  return (
    <div className="sticky top-[57px] z-30 border-y border-white/10 backdrop-blur" style={{ background: 'rgba(7,7,26,0.9)' }}>
      <div className="mx-auto flex max-w-[1400px] gap-2 overflow-x-auto px-4 py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:px-10">
        {TV_CHANNELS.filter((c) => has.has(c.key) || c.upcoming).map((c) => (
          <a key={c.key} href={`#kanal-${c.key}`} className="shrink-0 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-[13px] font-bold text-white/90 no-underline hover:bg-white/15">
            <span aria-hidden>{c.emoji}</span> {c.title}
          </a>
        ))}
      </div>
    </div>
  );
}

function ChannelBlock({ channel, series, guest }: { channel: TvChannel; series: TvSeries[]; guest: boolean }) {
  if (!series.length && !channel.upcoming?.length) return null;
  return (
    <section id={`kanal-${channel.key}`} className="scroll-mt-32 pt-10">
      <h2 className="mb-1 px-4 text-[13px] font-bold uppercase tracking-[0.14em] text-white/50 md:px-10">
        <span aria-hidden>{channel.emoji}</span> {channel.title}
      </h2>
      {series.map((s) => <SeriesRow key={s.id} series={s} guest={guest} />)}
      {channel.upcoming?.length ? <UpcomingRow channel={channel} /> : null}
    </section>
  );
}

function SeriesRow({ series, guest }: { series: TvSeries; guest: boolean }) {
  return (
    <div className="mb-4">
      <div className="flex items-stretch gap-3 overflow-x-auto px-4 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:px-10">
        <div
          className="flex shrink-0 flex-col justify-between rounded-[20px] p-5 text-[#07071A]"
          style={{ width: CARD_W, background: series.color }}
        >
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] opacity-60">Seriál · {series.host}</div>
            <h3 className="mt-1.5 text-[22px] font-black leading-tight">{series.title}</h3>
            <p className="mt-2 text-[13px] leading-snug opacity-80">{series.pitch}</p>
          </div>
          <div className="mt-4 flex items-center gap-2 text-[12px] font-bold">
            <span className="rounded-full bg-black/10 px-2 py-0.5">{episodesLabel(series.episodes.length)}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-black/10 px-2 py-0.5"><Award className="h-3 w-3" /> ≈ {series.hours} h DVPP</span>
          </div>
        </div>
        {series.episodes.map((v) => <VideoTile key={v.id} video={v} guest={guest} />)}
      </div>
    </div>
  );
}

function episodesLabel(n: number): string {
  return `${n} ${n === 1 ? 'díl' : n >= 2 && n <= 4 ? 'díly' : 'dílů'}`;
}

function UpcomingRow({ channel }: { channel: TvChannel }) {
  return (
    <div className="mb-4">
      <div className="flex items-stretch gap-3 overflow-x-auto px-4 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:px-10">
        <div className="flex shrink-0 flex-col justify-between rounded-[20px] border border-dashed border-white/25 p-5" style={{ width: CARD_W }}>
          <div>
            <div className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: ACCENT }}>
              <CalendarClock className="h-3.5 w-3.5" /> Připravujeme
            </div>
            <h3 className="mt-1.5 text-[22px] font-black leading-tight">{channel.title}</h3>
            <p className="mt-2 text-[13px] leading-snug text-white/70">
              {channel.key === 'povinna-skoleni'
                ? 'Školení, za která škola jinak platí. Ve Vividboardu, s testem a záznamem o školení. Pro sborovny zdarma.'
                : 'Natáčíme s didaktiky z pedagogických fakult a s učiteli z praxe. Řekněte nám, co chcete vidět první.'}
            </p>
          </div>
          <Link to="/knihovna#hlasovani" className="mt-4 text-[13px] font-bold no-underline" style={{ color: ACCENT }}>Hlasovat o tématech →</Link>
        </div>
        {channel.upcoming!.map((u) => (
          <div key={u.title} className="flex shrink-0 flex-col justify-end rounded-[20px] p-4" style={{ width: CARD_W, minHeight: 190, background: `linear-gradient(160deg, ${channel.color}33, rgba(255,255,255,0.04))`, border: '1px solid rgba(255,255,255,0.08)' }}>
            <span className="mb-auto inline-flex w-fit rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold text-white/70">Brzy</span>
            <h4 className="text-[17px] font-extrabold leading-snug">{u.title}</h4>
            <p className="mt-1 text-[12px] text-white/60">{u.note}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function RowsSkeleton() {
  return (
    <div className="space-y-8 px-4 pt-10 md:px-10" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex gap-3 overflow-hidden">
          {[0, 1, 2, 3, 4].map((j) => <div key={j} className="h-[200px] shrink-0 animate-pulse rounded-[20px] bg-white/5" style={{ width: CARD_W }} />)}
        </div>
      ))}
    </div>
  );
}

function SchoolSection() {
  const [teachers, setTeachers] = useState(24);
  const target = staffroomTargetFor(teachers);
  return (
    <section id="pro-skoly" className="scroll-mt-24 border-t border-white/10">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-16 md:grid-cols-[1.1fr_1fr] md:px-10 md:py-20">
        <div>
          <span className="text-[13px] font-bold uppercase tracking-[0.14em]" style={{ color: ACCENT }}>Zdarma pro školy</span>
          <h2 className="mt-2 text-[32px] font-black leading-tight md:text-[42px]">Když se přidá vaše sborovna, má to celá škola zdarma.</h2>
          <ol className="mt-7 space-y-5">
            {[
              ['Přihlaste se e-mailem', 'Bez hesla, odkaz přijde do schránky. Vyberete svou školu a hned máte tři záznamy.'],
              ['Založte sborovnu a pošlete odkaz kolegům', 'Do WhatsAppu, Teams, e-mailem nebo jako QR kód na nástěnku. Uvidíte, kolik vás ještě chybí.'],
              ['Odemčeno pro všechny', 'Jakmile se přidá potřebný počet kolegů, má celou knihovnu každý učitel vaší školy. Ředitel může odemknout rovnou školním kódem.'],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full text-[15px] font-black" style={{ background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT2})` }}>{i + 1}</span>
                <div>
                  <div className="text-[17px] font-extrabold">{t}</div>
                  <p className="mt-0.5 text-[14px] leading-relaxed text-white/70">{d}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/knihovna/prihlaseni?next=%2Fsborovna" className="inline-flex items-center gap-2 rounded-[12px] bg-white px-5 py-3 text-[15px] font-bold text-[#07071A] no-underline">
              <Users className="h-4 w-4" /> Založit sborovnu
            </Link>
            <Link to="/pro-reditele" className="inline-flex items-center gap-2 rounded-[12px] border border-white/20 px-5 py-3 text-[15px] font-bold text-white no-underline hover:bg-white/10">
              <Building2 className="h-4 w-4" /> Jsem ředitel/ka
            </Link>
          </div>
        </div>
        <div className="rounded-[24px] border border-white/10 bg-white/5 p-6 md:p-8">
          <div className="text-[15px] font-bold text-white/80">Kolik vás musí být?</div>
          <label className="mt-5 block text-[13px] text-white/60" htmlFor="tv-teachers">Počet pedagogů ve škole: <b className="text-white">{teachers}</b></label>
          <input
            id="tv-teachers" type="range" min={3} max={80} value={teachers}
            onChange={(e) => setTeachers(Number(e.target.value))}
            className="mt-2 w-full accent-[#FF4F7B]"
          />
          <div className="mt-6 flex items-end gap-3">
            <span className="text-[64px] font-black leading-none tabular-nums" style={{ color: ACCENT }}>{target}</span>
            <span className="pb-2 text-[15px] leading-snug text-white/75">kolegů stačí,<br />aby to měl zdarma každý</span>
          </div>
          <div className="mt-5 flex flex-wrap gap-1.5" aria-hidden>
            {Array.from({ length: Math.min(teachers, 80) }).map((_, i) => (
              <span key={i} className="size-3.5 rounded-full" style={{ background: i < target ? ACCENT : 'rgba(255,255,255,0.14)' }} />
            ))}
          </div>
          <p className="mt-6 text-[13px] leading-relaxed text-white/55">
            Do 10 pedagogů 4, do 25 pedagogů 8, do 50 pedagogů 12, větší školy 16. Počítají se kolegové, kteří se sami přihlásili a pustili si aspoň jeden záznam.
            Nechcete zvát? Napište nám, škola může mít DVPPTV i za roční poplatek.
          </p>
        </div>
      </div>
    </section>
  );
}

function DirectorsSection() {
  const items = [
    { icon: ShieldCheck, t: 'Povinná školení bez faktury', d: 'BOZP, požární ochrana, GDPR. Připravujeme je ve Vividboardu s odborně způsobilou osobou, s testem a záznamem o školení.' },
    { icon: Award, t: 'Výkaz DVPP za celý sbor', d: 'Kdo co absolvoval a kolik hodin. Do výroční zprávy, k šablonám i pro ČŠI, jedním klikem.' },
    { icon: Users, t: 'Jeden kód pro celou školu', d: 'Rozešlete školní kód sborovně a knihovna je odemčená hned, bez čekání na milník.' },
  ];
  return (
    <section id="pro-reditele" className="scroll-mt-24 border-t border-white/10" style={{ background: 'linear-gradient(180deg, rgba(123,92,255,0.10), transparent)' }}>
      <div className="mx-auto max-w-[1200px] px-4 py-16 md:px-10 md:py-20">
        <span className="text-[13px] font-bold uppercase tracking-[0.14em]" style={{ color: ACCENT }}>Pro ředitele</span>
        <h2 className="mt-2 max-w-[760px] text-[32px] font-black leading-tight md:text-[42px]">Vzdělávání celé sborovny na jednom místě. A ušetřené peníze za školení.</h2>
        <div className="mt-9 grid gap-4 md:grid-cols-3">
          {items.map(({ icon: Icon, t, d }) => (
            <div key={t} className="rounded-[20px] border border-white/10 bg-white/5 p-6">
              <Icon className="h-7 w-7" style={{ color: ACCENT }} />
              <div className="mt-3 text-[18px] font-extrabold">{t}</div>
              <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">{d}</p>
            </div>
          ))}
        </div>
        <Link to="/pro-reditele" className="mt-8 inline-flex items-center gap-2 rounded-[12px] bg-white px-5 py-3 text-[15px] font-bold text-[#07071A] no-underline">
          <Building2 className="h-4 w-4" /> Získat školní kód
        </Link>
      </div>
    </section>
  );
}

function PartnersSection() {
  return (
    <section id="natocte-s-nami" className="scroll-mt-24 border-t border-white/10">
      <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-16 md:grid-cols-2 md:px-10 md:py-20">
        <div>
          <span className="text-[13px] font-bold uppercase tracking-[0.14em]" style={{ color: ACCENT }}>Natočte s námi</span>
          <h2 className="mt-2 text-[32px] font-black leading-tight md:text-[40px]">Pro pedagogické fakulty, neziskovky a učitele, kteří mají co říct.</h2>
          <p className="mt-4 text-[16px] leading-relaxed text-white/75">
            Zveme didaktiky, výzkumníky a učitele z praxe. Natočíme to s vámi, postaráme se o střih, upoutávku i osvědčení
            a dostaneme to k desítkám tisíc učitelů. Vy dodáte to nejdůležitější: zkušenost.
          </p>
        </div>
        <div className="grid gap-3">
          {[
            { icon: GraduationCap, t: 'Fakulty a katedry didaktiky', d: 'Seriál k předmětu nebo k výzkumu, studenti jako asistenti natáčení, data o tom, co učitele zajímá.' },
            { icon: Sparkles, t: 'Neziskové organizace', d: 'Wellbeing, čtenářství, inkluze, mediální výchova. Vaše téma v kanálu, který učitelé opravdu sledují.' },
            { icon: Users, t: 'Učitelé a ředitelé z praxe', d: 'Máte hodinu, která funguje? Přijďte ji ukázat jako host seriálu.' },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="flex gap-4 rounded-[18px] border border-white/10 bg-white/5 p-5">
              <Icon className="h-6 w-6 shrink-0" style={{ color: ACCENT }} />
              <div>
                <div className="text-[16px] font-extrabold">{t}</div>
                <p className="mt-0.5 text-[14px] text-white/70">{d}</p>
              </div>
            </div>
          ))}
          <a href="mailto:hello@vividbooks.com?subject=DVPPTV%20%E2%80%93%20chceme%20nat%C3%A1%C4%8Det" className="mt-1 inline-flex w-fit items-center gap-2 rounded-[12px] px-5 py-3 text-[15px] font-bold text-white no-underline" style={{ background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT2})` }}>
            Napsat nám
          </a>
        </div>
      </div>
    </section>
  );
}

function FaqSection() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section className="border-t border-white/10">
      <div className="mx-auto max-w-[860px] px-4 py-16 md:px-10 md:py-20">
        <h2 className="text-[30px] font-black md:text-[38px]">Časté otázky</h2>
        <div className="mt-6 divide-y divide-white/10 rounded-[20px] border border-white/10">
          {FAQ.map((f, i) => (
            <div key={f.q}>
              <button
                type="button"
                onClick={() => setOpen(open === i ? null : i)}
                aria-expanded={open === i}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[16px] font-bold text-white"
              >
                {f.q}
                <ChevronDown className={`h-5 w-5 shrink-0 transition-transform ${open === i ? 'rotate-180' : ''}`} />
              </button>
              {open === i ? <p className="px-5 pb-5 text-[15px] leading-relaxed text-white/75">{f.a}</p> : null}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function TvFooter() {
  return (
    <footer className="border-t border-white/10">
      <div className="mx-auto flex max-w-[1400px] flex-col justify-between gap-5 px-4 py-10 md:flex-row md:items-center md:px-10">
        <div>
          <TvLogo />
          <p className="mt-2 max-w-[520px] text-[13px] text-white/55">
            DVPPTV provozuje Vividbooks s.r.o. Osvědčení podle § 10 vyhlášky č. 317/2005 Sb., o uznání rozhoduje ředitel školy.
          </p>
        </div>
        <div className="flex flex-wrap gap-4 text-[13px] font-bold text-white/70">
          <Link to="/knihovna" className="no-underline hover:text-white" style={{ color: 'inherit' }}>Knihovna</Link>
          <Link to="/pro-reditele" className="no-underline hover:text-white" style={{ color: 'inherit' }}>Pro ředitele</Link>
          <a href="https://www.vividbooks.com/webinare" className="no-underline hover:text-white" style={{ color: 'inherit' }}>Živé webináře</a>
          <a href="https://www.vividbooks.com/cs/kontakt" className="no-underline hover:text-white" style={{ color: 'inherit' }}>Kontakt</a>
          <a href="https://www.vividbooks.com" className="no-underline hover:text-white" style={{ color: 'inherit' }}>Vividbooks.com</a>
        </div>
      </div>
    </footer>
  );
}
