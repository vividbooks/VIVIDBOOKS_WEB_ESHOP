import React from 'react';
import { Link } from 'react-router';

/**
 * Patička webu (Vítek 7. 12. 2026: stránku Vividbooks v kostce „dáme do patičky“).
 * Jen textové odkazy ve stylu bočního menu — žádná nová grafika. Odkazy pomáhají i vyhledávačům
 * a AI asistentům najít stránky s fakty, katalogem a kontaktem z každé stránky webu.
 */
const COLUMNS: { title: string; links: { label: string; to: string }[] }[] = [
  {
    title: 'Vividbooks',
    links: [
      { label: 'Vividbooks v kostce', to: '/o-vividbooks' },
      { label: 'Katalog 2027/2028', to: '/katalog' },
      { label: 'Nové RVP', to: '/nove-rvp' },
      { label: 'Digitální učebnice', to: '/aplikace' },
    ],
  },
  {
    title: 'Pro učitele',
    links: [
      { label: 'Vyzkoušet zdarma', to: '/vyzkousejte' },
      { label: 'DVPP webináře', to: '/dvpp-webinare' },
      { label: 'Záznamy webinářů', to: '/webinare' },
      { label: 'Novinky a blog', to: '/novinky' },
    ],
  },
  {
    title: 'Pro školy',
    links: [
      { label: 'Objednávka pro školu', to: '/objednat' },
      { label: 'Akce', to: '/akce' },
      { label: 'Další produkty', to: '/dalsi-produkty' },
      { label: 'Kontakt', to: '/kontakt' },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mx-3 mb-3 mt-10 rounded-[28px] bg-[#f8f9fc] px-6 py-8 font-['Fenomen_Sans',sans-serif] text-[#001161] md:mx-6 md:px-10">
      <nav aria-label="Patička" className="grid gap-6 sm:grid-cols-3">
        {COLUMNS.map((col) => (
          <div key={col.title}>
            <p className="text-[12px] font-extrabold uppercase tracking-[0.12em] text-[#001161]/50">{col.title}</p>
            <ul className="mt-3 flex flex-col gap-2 text-[15px]">
              {col.links.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="hover:underline underline-offset-2">{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <p className="mt-8 border-t border-[#001161]/10 pt-5 text-[13px] text-[#001161]/60">
        © {new Date().getFullYear()} Vividbooks s.r.o. ·{' '}
        <a href="tel:+420602227674" className="hover:underline">+420 602 227 674</a> ·{' '}
        <a href="mailto:hello@vividbooks.com" className="hover:underline">hello@vividbooks.com</a>
      </p>
    </footer>
  );
}
