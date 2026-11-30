# Audit webu (marketingový agent)

Agent prochází produkční web www.vividbooks.com a katalog produktů a hledá neúplné, zastaralé
nebo nejednotně prezentované informace. Výsledek ukládá do KV (`web_audit_latest`), odkud ho čte
marketingový agent v adminu (`/admin/marketing-agent`) a stránka „Audit webu“.

Spuštění:

```bash
node scripts/web-audit/audit.mjs            # audit, výstup do scripts/web-audit/out/
WEB_AUDIT_TOKEN=… node scripts/web-audit/audit.mjs --upload   # + nahraje do adminu (token = ASISTENT_WEB_TOKEN, nebo ADMIN_JWT)
```

## Mapa prezentace

`presence.mjs` vykreslí web v prohlížeči (Playwright) a zapíše, na kterých stránkách je odkaz na který
produkt a jakou cenu karta ukazuje (`out/presence.md`). S `--products` projde i každou produktovou
stránku: cena a ISBN musí být vidět, placený produkt nesmí ukazovat „Zdarma“, stránka nesmí přesměrovat.

## Co hlídá

Pravidla jsou v `rules.mjs`, každé má `id`, závažnost (`kritické` / `důležité` / `drobnost`)
a návod, jak nález opravit. Skupiny:

1. **Produkt – obchodní údaje**: chybějící nebo zástupná cena (`[CENA]`), „Zdarma“ u placeného
   produktu, cena v JSON-LD ≠ cena v katalogu, prošlý štítek dostupnosti („Dostupné v …“ v minulosti),
   veřejný produkt bez obrázku.
2. **Produkt – obsah**: chybějící nebo krátký popis, zástupné texty (`[TEXT]`, `TODO`, `lorem`),
   chybějící specifikace u tištěných titulů (počet stran, formát, ISBN, rok vydání),
   nejednotný název řady (pracovní sešit / pracovní učebnice / učebnice), překlepy z kontrolního slovníku.
3. **Stránky – SEO a sdílení**: HTTP chyba, titulek bez diakritiky (náhradní ze slugu), obecný
   meta popis, chybějící `og:image`, víc nebo žádné `h1`, duplicitní titulky.
4. **Odkazy**: nefunkční odkazy na ukázky (`/ukazka/…`), na aplikaci a na PDF.
5. **Aktuálnost**: prošlé termíny („do 30. 9. 2025“), minulý školní rok, sliby do minulosti
   („připravujeme … 2025“) na stránkách i v textech produktů, sitemap `lastmod` starší než 60 dní.
6. **Údaje produktu do hloubky**: kontrolní číslice a duplicity ISBN, rok vydání a počet stran,
   chybějící ukázka, zápis cen předplatného („/měsíc“ u roční ceny), autoři ve více podobách,
   doložka MŠMT jen u části řady, pořadí roků vydání mezi díly, nejednotné názvy („1.díl“, spojovník).
7. **Cena pro Google**: Product schema s cenou 0 Kč u produktu, který zdarma není (`cena-jsonld-nula`).

Lokální build: `(cd build && python3 -m http.server 4599) & AUDIT_SITE=http://localhost:4599 node scripts/web-audit/audit.mjs`.
Týdenní běh agenta: `AGENT.md`.

## Co smí opravit sám

- Data katalogu jen v jasných případech (sjednocení formátu ceny, oprava překlepu ze slovníku,
  doplnění údaje, který je jinde v katalogu prokazatelně stejný — např. díl 2 téhož titulu).
- Kód webu jen v pracovní větvi; do produkce až po „pushni“.
- Ceny, nové texty a tvrzení o produktu nikdy nevymýšlí — dá je do návrhů ke schválení.

## Návrh dalších kontrol (research 28. 11. 2026)

Seřazeno podle přínosu. Ověřeno na našem webu, kde je uvedeno číslo.

1. **Platnost doložek MŠMT** — doložka platí 6 let (Věstník MŠMT uvádí datum konce). V katalogu je jen
   „Ano“. Doplnit číslo jednací a datum platnosti, agent pak hlídá konec platnosti a tvrzení
   „s doložkou“ na webu, v článcích a v mailech.
2. **Ceny napříč kanály** — web × Stripe (měsíční/roční předplatné) × košík × objednávka × katalog PDF.
   Agent projde koupi až po platební bránu (bez zaplacení) a porovná částky.
3. **Webináře** — 94 ze 118 proběhlých webinářů nemá záznam (z toho i letošní: Matematika pro všechny,
   Český jazyk, Rýsování). Hlídat: proběhlý bez záznamu, budoucí bez registrace, registrace otevřená po termínu.
4. **Závislost na Webflow** — 187 obrázků blogu, novinek a webinářů a 85 odkazů v katalogu leží
   na CDN Webflow (zatím všechny fungují). Po zrušení Webflow zmizí → přestěhovat do vlastního úložiště
   a hlídat dostupnost.
5. **Data pro Google (merchant listing)** — Product schema nemá `isbn`/`gtin13`, `shippingDetails`
   ani `hasMerchantReturnPolicy`; Google je pro nákupní výsledky vyžaduje nebo silně doporučuje.
6. **Aktuálnost obsahu** — nejnovější článek blogu je ze 14. 9. 2026; tvrzení „v souladu s RVP 2025“
   po odložení revize RVP; čísla typu „používá X škol“; akce a slevy po termínu; titulní slidy.
7. **Konzistence sdělení** — stejný produkt má všude stejný název, řadu, ročník a cenu (karta,
   detail, košík, mail, PDF katalog); kontakty (telefon, e-mail, IČ) všude stejné.
8. **Technika** — rozbité obrázky a ukázky (flipbook, PDF), přesměrování, `noindex` omylem,
   kanonické adresy, rychlost a mobil (Core Web Vitals), alt texty.
9. **Měření** — na cestě nákupu se odpalují události (view_item, add_to_cart, purchase).

## Rubrika revize prezentace

Každá stránka se hodnotí proti `NABIDKA.md` (co skutečně máme) a proti nejlepší stránce webu
(digitální učebnice 2. stupně). Otázky:

1. **Je za 5 vteřin jasné, co to je a pro koho?** Nadpis říká, co dostanu (ne jen „Český jazyk 1. stupeň“).
2. **Ukazuje to, co máme?** Hlavní obrázek / video je skutečný produkt (aplikace, sešit), ne zástupný
   obrázek. Všechno důležité z NABIDKA.md je na stránce; nic, co nemáme, tam není.
3. **Cena a podmínky srozumitelně.** Bez zkratek („prac. seš.“), bez „Zdarma“ tam, kde to platí jen
   za podmínky, kterou nevysvětlíme. Volby nákupu dávají smysl pro tenhle produkt.
4. **Výzvy k akci sedí.** Hlavní tlačítko vede tam, kam má zákazník jít (vyzkoušet, objednat, ukázka).
5. **Aktuálnost.** Nové věci (písmo, aplikace, díly, doložky, webináře se záznamem) jsou vidět;
   staré a překonané ne.
6. **Jednotnost.** Stejná struktura a vizuální jazyk jako u ostatních předmětů; stejné názvy řad.
7. **Důkazy.** Ukázka, video, reference učitelů, autoři, doložka — co máme, má být vidět.

Verdikt: **v pořádku** / **doladit** (drobné úpravy textu nebo dat) / **předělat** (stará verze,
neukazuje produkt). U „předělat“ vždy návrh struktury a čekání na Vítkovo ano.
