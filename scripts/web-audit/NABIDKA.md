# Co skutečně nabízíme (zdroj pravdy pro kritickou revizi webu)

## Ověřeno v aplikaci (28. 11. 2026)
- **Početník matematiky 1. stupně** je v aplikaci pro všechny učitele od 25. 10. 2026
  (vividbooks-ultra, production: frontend/src/app/services/library-subject-shelf.ts, `includePrimaryStage: true`).
  Tvrzení „Početník“ u sešitů 1. stupně je tedy pravdivé. Početník češtiny je zatím jen pro adminy.
- **Minihry prvouky** jsou v knihovně veřejně jako dlaždice na regálu prvouky 1. stupně
  (features/minihry-prvouky/library-app.ts, bez omezení na adminy) → smí na web.
- **Názvoslovník** (chemie) je v aplikaci veřejný od 28. 9. 2026.
- **Předplatné pro rodiče / žáky existuje jen pro předměty 2. stupně**: api.vividbooks.com/predplatne/{mesicni|rocni}/predmet/{id}
  (14 fyzika, 19 chemie, 24 matematika, 25 přírodopis) = **290 Kč/měsíc**; bez /predmet/ je to balíček 490 Kč.
  Pro 1. stupeň (ČJ, prvouka, M1) samostatné předplatné **neexistuje** (id 32, 33 → 404) — volba
  „Předplatit jako rodič / žák“ na stránkách 1. stupně vede na balíček 2. stupně, je chybná.
  Tlačítko „Předplatit za 299 Kč / měsíc“ (FyzikaAccessJourney.tsx) je špatně — platí 290 Kč.


Agent tenhle soubor udržuje: když najde v katalogu, novinkách, webinářích nebo v aplikaci něco nového,
doplní to sem (s datem a zdrojem). Proti tomuhle se hodnotí, jestli web ukazuje, co máme.
Tvrzení, která tu nejsou, na web nepíše — navrhne je Vítkovi.

## Český jazyk 1. stupeň
- **Tištěné:** Písanky pro vázané a nevázané písmo (3 díly, B5, 39 Kč), verze pro leváky (zatím skryté),
  Písanka velkých písmen (3 díly), Čáranka pro vázané / nevázané písmo (65 Kč), Čárymáry pro
  předškoláky (85 Kč), Český jazyk – První čtení (připravujeme, cena zatím není).
  Autorky Anna Rossová a Kateřina Ondřejová Machová, písmo s typografkou Petrou Dočekalovou (UMPRUM).
- **Nové vázané písmo:** aktualizované tradiční písmo — širší tahy, otevřenější smyčky, sjednocené
  proporce (zdroj: webinář „Představení nové řady: Český jazyk“, 22. 1. 2026).
- **Digitální: Písanka online** (aplikace na tabuli, tablet, počítač) — animace správných tahů každého
  písmene, hry s obtahováním za body, rytmické rozcvičky s hudbou, generátor pracovních listů
  s liniaturou pro vázané i nevázané písmo. Zdarma ke školní objednávce od 15 ks pracovních sešitů
  (katalog: „Zdarma od 15ks prac. seš.“). Ukázky Písanek a Čáranek jsou v aplikaci.
- **Připravujeme:** interaktivní listy Písanky na nástěnce s řešením tahem (prototyp, zatím skryté).
- **Balíček prvňáčka** (matematika + prvouka + čeština) za 599 Kč (novinka „Velké novinky pro 1. stupeň“).
- Otevřené otázky pro Vítka: existuje předplatné Písanky online pro rodiče (měsíčně/ročně) a za kolik?

## Matematika 1. stupeň
Doplněno 28. 11. 2026. Zdroje: katalog (`/products`, kategorie „Matematika 1. stupeň“), novinky (`/admin/novinky`),
webináře (`/webinare`), produkční stránky (screenshoty out/shots/). „Interní“ = poznámky z vývoje aplikace, na webu neověřeno.
- **Tištěné (pracovní učebnice A4, 48 stran, 75 Kč):** 1. ročník 1.–3. díl (vydáno 2025, ISBN 978-80-909485-2-5 /
  -5-6 / -6-3), 2. ročník 1.–3. díl (vydáno 2026, ISBN 978-80-88558-09-5 / -08-8 / -07-1).
  **Početníček** (B5, 48 stran, 65 Kč) pro 1. ročník (978-80-88558-06-4) a 2. ročník (978-80-88558-05-7) —
  „velké množství dalších příkladů“ k hlavní řadě (katalog).
  Autorky Prof. RNDr. Naďa Vondrová, Ph.D. a Mgr. Radka Havlíčková, Ph.D. Ke každému dílu ukázka (heyzine
  + /ukazka/matematika-N-M). Na webu tlačítko „Přidat včetně 2. dílu a 3. dílu“ = celý ročník za 225 Kč.
- **Doložka MŠMT:** jen 1. ročník (tři díly + Početníček 1. ročníku mají v katalogu `dolozka: Ano`); 2. ročník
  ne (novinka „Velké novinky pro 1. stupeň: Doložky MŠMT, 2. ročník a nové písanky“ mluví jen o 1. ročníku).
  Pozor: online produkt „Matematika 1. stupeň“ má v katalogu `dolozka: Ano` — jako by platila pro celý stupeň.
- **Digitální (interaktivní matematika k sešitům):** produkt „Matematika 1. stupeň“ (online), cena v katalogu
  „Zdarma od 15ks prac. seš.“ Interaktivní matematika je **ke koupeným sešitům zdarma** (pravidlo Vítka
  30. 9. 2026; na webu box „K sešitům dostanete interaktivní matematiku — zdarma při objednávce od 15 ks“).
  Obsah podle webu (src/components/MathInteractiveIncluded.tsx): každá stránka sešitu na tabuli, řešení
  u každé úlohy, minihry k procvičení, Početník, matematická tabule, pomůcky k vytištění.
- **Minihry:** knihovna matematických miniher www.vividbooks.com/minihry (novinka „Spouštíme knihovnu
  matematických miniher“); v 1. ročníku 178 miniher přímo u úloh na nástěnkách řešení (interní, 2. 10. 2026).
- **Početník (adaptivní procvičování):** novinka z 30. 8. 2026: „Pro 1. stupeň je Početník v plánu, teď tam
  najdete matematické minihry.“ Interně (2. 10. 2026) má 2. ročník u úloh tlačítka Početníku; 1. ročník ne
  → „Početník“ u sešitů 1. ročníku na webu je sporný.
- **Početníček v aplikaci:** listy 1. i 2. ročníku jsou v knihovně u kapitol, u 2. ročníku jako nástěnky s řešením (interní).
- **Balíček prvňáčka:** 11 titulů (matematika + prvouka + čeština 1. ročníku), 599 Kč místo 651 Kč
  (karta na produktové stránce dílu; novinka „Velké novinky pro 1. stupeň“).
- **Připravujeme (v katalogu skryté):** 3. ročník 1. díl („Dostupné v prosinci 2026“), 2. díl (březen 2027),
  3. díl (květen 2027), Početníček 3. ročníku (květen 2027); 75 / 65 Kč. Ukázky už jsou (/ukazka/matematika-3-1…3).
- **Webináře se záznamem:** Představení Matematiky pro 2. ročník (20. 5. 2026, Vondrová, Havlíčková),
  Jak nadchnout žáky pro matematiku na 1. stupni? (3. 9. 2026), Adaptivní procvičování (28. 8. 2026),
  Nová aplikace Vividbooks (24. 8. 2026). Webináře k 1. ročníku z 16. 1. a 22. 5. 2025 záznam nemají.
- **Zastaralé:** novinka „Prohlédněte si Matematiku a Prvouku pro 1. ročník“ má ediční plán („1. ročník 2. díl:
  Květen 2025 … 3. ročník: Jaro 2026“) a slib tištěné žákovské knížky zdarma — prošlé / neověřené.
- **Otevřené otázky pro Vítka:**
  1. Má 1. ročník Početník, nebo jen minihry? (Web ho slibuje u každého sešitu 1. stupně.)
  2. Platí 3. ročník 1. díl „prosinec 2026“? Ukázat ho na webu jako „připravujeme“ s ukázkou a termínem?
  3. Žádá se doložka MŠMT pro 2. ročník? Do té doby nemá být štítek „Doložka MŠMT“ u celého předmětu.
  4. Existuje předplatné „rodič / žák měsíčně / ročně“ pro matematiku 1. stupně a za kolik?
  5. „Zdarma od 15 ks“ — 15 ks čeho (sešitů celkem, na třídu, jednoho dílu)? Box píše „pro třídu aspoň 15 sešitů“.

## Prvouka (Člověk a jeho svět)
Doplněno 28. 11. 2026. Zdroje: katalog (kategorie „Prvouka“), novinky, webináře, produkční stránky.
- **Tištěné (pracovní učebnice A4, 48 stran, 75 Kč):** 1. ročník 1. a 2. díl (2025, doložka MŠMT),
  2. ročník 1. a 2. díl (katalog: 1. díl rok vydání 2026, 2. díl 2025 — rozpor), **3. ročník 1. díl**
  (2026, ISBN 978-80-88558-24-8, v prodeji; 14 lekcí od „Ke startu, připravit… leť“ po „Laskavost kolem nás“).
  Autorky Jitka Krbcová a Eva Šrailová; Vividbooks ve spolupráci se vzdělávacím centrem TEREZA (popis 3/1,
  webinář k 3. ročníku).
- **Doložka MŠMT:** jen 1. ročník (novinka „Velké novinky pro 1. stupeň…“, katalog). 2. a 3. ročník ne
  (3/1 na webu „Doložka MŠMT — informace brzy“). Online produkt „Prvouka 1. stupeň“ má `dolozka: Ano` — nepřesné.
- **Digitální:** produkt „Prvouka 1. stupeň“ (online), „Zdarma od 15ks prac. seš.“; popis: kompletní řešení
  všech úloh, metodiky pro učitele, interaktivní cvičení na tabuli, materiály k tisku. Záložky na webu:
  Pracovní učebnice, Venkovní lekce, Bonusy a přílohy, Interaktivní pracovní list, Metodika, Projektové učení.
  Interně: nástěnky s řešením pro 1. i 2. ročník (1. 10. 2026), 3/1 v knihovně s nástěnkami řešení a 48 PDF
  přílohami (5. 11. 2026); u 31 stran odkaz na **Minihry prvouky** (zvířata, ovoce a zelenina, hodiny,
  rok a den, bezpečnost) — samostatná aplikace vividbooks.github.io/minihry-prvouky/.
- **Balíček prvňáčka** (599 Kč, 11 titulů) obsahuje i Prvouku 1. ročníku.
- **Připravujeme:** 3. ročník 2. díl (v katalogu skrytý, „Dostupné v lednu 2027“, 75 Kč).
- **Webináře:** Představení Prvouky pro 2. ročník (9. 4. 2026, záznam), Jak nadchnout žáky pro prvouku?
  (15. 9. 2026, záznam), Bádáme na prvním stupni (11. 2. 2026, bez záznamu), **Představení Prvouky pro 3. ročník
  11. 1. 2027 18:00** (budoucí). Webináře 2024–2025 bez záznamu.
- **Důkaz zvenku:** článek EcoNews „Prvouka jako investice do budoucnosti…“ (citován v novince „Velké novinky pro 1. stupeň“).
- **Otevřené otázky pro Vítka:**
  1. Smí Minihry prvouky na web? (Zatím jen adresa GitHub Pages, ne vividbooks.com.)
  2. Rok vydání Prvouky 2/1 (2026) vs. 2/2 (2025) — co platí?
  3. Popis webináře k 3. ročníku slibuje „certifikát DVPP“ — máme akreditaci? Jinak netvrdit.
  4. Uvádět spolupráci s TEREZOU u celé řady, nebo jen u 3. ročníku?

## Další předměty
Doplní agent při prvním běhu stejnou strukturou: tištěné / digitální / co je nového / otevřené otázky.

## Digitální učebnice 2. stupně — ceny a podmínky (platí pro Matematiku, Fyziku, Přírodopis, Chemii)
Doplněno 28. 11. 2026. Zdroje: katalog (`/products`), novinky, kód webu (pracovní větev), produkční screenshoty.
- **Dva typy digitálního přístupu** (stránky předmětů na webu):
  - *Základní digitální přístup* — zdarma ke školní objednávce od 15 ks sešitů: učební text, pracovní listy,
    metodická inspirace (popisy sešitů Fyziky a Chemie: „Při nákupu od 15 kusů získáte přístup k online
    učebnímu textu zcela zdarma“; u Matematiky box „K sešitům dostanete interaktivní matematiku — zdarma při
    objednávce od 15 ks“: každý list na tabuli, řešení krok po kroku, učební text, procvičování a soutěže,
    testy a písemky, aplikace Rýsování).
  - *Rozšířený přístup = „Digitální učebnice“* — placená licence. Škola: „cena podle počtu žáků“, nabídka
    na míru přes formulář (ceník není nikde veřejně). Rodič / žák: **290 Kč/měsíc nebo 2 900 Kč/rok** za předmět
    (katalog `priceMonthly` / `priceYearly` u všech čtyř předmětů).
- **Balíček „Všechny digitální učebnice pro 2. stupeň, rozšířený přístup“:** 490 Kč/měsíc, 4 900 Kč/rok
  (rodič / žák „pro 1 zařízení“), škola „podle počtu žáků“. Kategorie v katalogu „Ostatní“, bez doložky.
  Popis: „fyziku, chemii, přírodopis a další předměty“ — Matematika výslovně chybí, „další“ neurčeno.
- **Zkušební přístup:** 14 dní zdarma (/vyzkousejte, TrialPage).
- **Doložka MŠMT:** u všech čtyř digitálních produktů `dolozka: Ano` (bez č. j. a data platnosti).
- **Akce (novinky, platnost neověřena):** 10% sleva na další předmět pro školy, které už jeden předmět mají
  (bez data); „každý jedenáctý sešit zdarma“ u Matematiky 2. stupně (4. 6. 2026).
- **Společné aplikace:** Vividboard (tvorba vlastních interaktivních materiálů, AI pomocník, soutěžní kvízy),
  editor pracovních listů, **Řešení na nástěnce** ve všech předmětech (novinka 12. 10. 2026),
  nová aplikace Vividbooks s jedním účtem (novinka 30. 8. 2026), Vividbooks AI asistent (30. 8. 2026).
- **Rozpory k vyřešení:**
  1. Web píše „Předplatit za **299 Kč** / měsíc“ (src/components/FyzikaAccessJourney.tsx:171,
     src/components/ProductDetailPage.tsx:2852), katalog říká 290 Kč. Co platí (a co je ve Stripe)?
  2. Tvrzení o RVP se liší: Fyzika a Chemie „RVP 2025“, Matematika „revize RVP 2026“, Přírodopis jen „RVP“;
     nový návrh stránky dává všem štítek „Revidované RVP ZV“. Blog přitom má článek „Odložení revize RVP“.
  3. Ceník školní licence: zveřejnit aspoň „od … Kč za žáka / rok“, nebo nechat jen poptávku?
  4. Které předměty obsahuje balíček (Dějepis a Zeměpis jsou zatím skryté)?

## Matematika 2. stupeň
Doplněno 28. 11. 2026. Zdroje: katalog (kategorie „Matematika 2. stupeň“), novinky, webináře, záložky předmětu
(`/public/tabs?subject=Matematika-2`), kód webu (SubjectAppShowcase.tsx), produkční screenshoty.
- **Tištěné — dvě řady, obě 6.–9. ročník, každý ročník 2 díly, A4, 125 Kč, autor František Cáb:**
  - **Krok za krokem** (8 sešitů, 110–120 stran, vydáno 2023–2024, **doložka MŠMT č. j. 22903/2018-2**).
    Objevování a postupné budování představivosti, sešit je zároveň osnova předmětu (katalog).
  - **Pro všechny** (8 sešitů, 120 stran, vydáno 2026, doložka v katalogu prázdná, web „informace brzy“).
    Tisíce úloh ve 3 úrovních obtížnosti (zelená / oranžová / červená) až po přijímačky, prostor na vlastní
    zápisky, kombinovatelné s libovolnou učebnicí (katalog, webinář 27. 1. 2026).
  - Na webu tlačítko „Přidat včetně 2. dílu — 250 Kč“ a video „Rozdíl Pro všechny × Krok za krokem“ (YouTube 3QfBy-xJ4Os).
  - Ocenění Czech Grand Design pro sešity (záložka „Pracovní sešity“).
- **Digitální (Matematika – Digitální učebnice rozšířený přístup):** obě řady v jedné aplikaci, přepínání
  jedním tlačítkem; interaktivní pracovní listy s řešením (tisk i tabule); diferenciace ve 3 úrovních;
  procvičování, testy a soutěže s automatickým vyhodnocením; testy a písemky s analýzou výsledků a slovním
  hodnocením pomocí AI; bonusové kapitoly (např. Kombinatorika); učební text; metodika u úloh; nástroj na
  rýsování a 3D modely těles (katalog, záložky).
- **Aplikace k matematice 2. stupně:** Početník (adaptivní procvičování, novinka 30. 8. 2026), Slovní úlohy
  (pokaždé nová čísla, 12. 10. 2026), Přijímací zkoušky — testy CERMAT s časomírou a percentilem (12. 10. 2026),
  Rýsování (pravítko, kružítko, úhloměr, záznam konstrukce), Funkce a grafy, Rovinné útvary a tělesa, Zlomky,
  Algebraické dlaždice. Namluvená videa (public/matematika-videa): řešení na nástěnce, Početník, Slovní úlohy,
  Přijímací zkoušky, Rýsování.
- **Připravujeme (v katalogu skryté):** **Moje Matematika – Učebnice / portfolio** 6.–9. ročník, 2 díly, 125 Kč;
  1. díl 6. a 7. ročníku „prosinec 2026“, 8. a 9. ročníku „leden 2027“, 2. díly bez termínu.
- **Webináře se záznamem:** Jak nadchnout žáky pro matematiku na 2. stupni? (1. 9. 2026, Cáb), Adaptivní
  procvičování (28. 8. 2026). V datech bez záznamu: Představení řady Pro všechny (27. 1. 2026), Jak na procenta
  (3. 2. 2026), jednotky, úměrnost, geometrie (2025) — web u nich přesto ukazuje „Záznam“ (ověřit odkud).
  Budoucí webinář k matematice 2. stupně v datech není.
- **Blog:** „Matematika přehledně: co se mění s novou revizí RVP“, „Od textů k aktivitě: jak František Cáb
  navždy změnil naše učebnice“, „Proč se některé děti bojí matematiky?“.
- **Otevřené otázky pro Vítka:**
  1. Má / bude mít řada Pro všechny doložku MŠMT? Do té doby nemá mít digitální produkt obecné „Doložka MŠMT: Ano“.
  2. Platí ještě akce „každý 11. sešit zdarma“ (4. 6. 2026)? Pokud ne, novinku stáhnout.
  3. Moje Matematika: je to třetí řada, nebo učebnice ke Krok za krokem? Termíny 2. dílů? Ukázat jako „připravujeme“?
  4. Interaktivní matematika je ke sešitům zdarma od 15 ks — co přesně navíc dává placený rozšířený přístup?
     (Na webu to dnes není poznat.)

## Fyzika
Doplněno 28. 11. 2026. Zdroje: katalog (kategorie „Fyzika“), webináře, novinky, záložky (`/public/tabs?subject=Fyzika`),
kód webu (SubjectAppShowcase.tsx), produkční screenshoty.
- **Tištěné (v prodeji):** Fyzika – pracovní sešit pro 6., 7., 8. a 9. ročník; A4, 84 stran, 125 Kč, vydáno 2023,
  autor František Cáb, doložka MŠMT „ano“. Od 15 ks online učební text zdarma (katalog).
- **Nová řada (v katalogu skrytá, webinář 1. 12. 2026 18:00 „Představení nové řady Fyziky od Vividbooks“, Cáb):**
  - **Fyzika – Pracovní sešit krok za krokem** pro 6. a 7. ročník („Dostupné v prosinci 2026“, 125 Kč).
    Díl pro 6. ročník: Hmota, Fyzikální veličiny, Pohyb, Síla a její projevy v **18 kapitolách**; kapitola =
    úvodní texty, obrázky, úlohy, praktické úkoly a shrnutí; odkazuje na pokusy a fyzikální simulace;
    „na 100 % naplňuje požadavky nového RVP“ (popis webináře).
  - **Moje Fyzika – Učebnice / portfolio** 6. (prosinec 2026), 7. (leden 2027), 8. (březen 2027), 9. (duben 2027), 125 Kč.
- **Digitální (Fyzika – Digitální učebnice rozšířený přístup):** interaktivní lekce s animacemi a otázkami,
  metodika (cíle, uvedení tématu, reflexe), aktivity a badatelské úkoly, procvičování, testy a písemky
  (interaktivně i tisk), učební text s ilustracemi, pracovní listy, soutěžní kvízy (katalog, novinka „10% sleva“).
- **Aplikace:** **Fyzikální simulace** — zdarma na simulace.vividbooks.com, v prohlížeči (siloměr, páka, tlak,
  vztlaková síla, čočky…; novinka 7. 11. 2026), **Elektrický obvod** (baterie, žárovky, rezistory, LED,
  ampérmetr a voltmetr; webinář 21. 4. 2026), Funkce a grafy. Videa: Interaktivní lekce, Fyzikální simulace,
  Řešení na nástěnce, **vzorová hodina ZŠ Kosmonosy** (Marcela Červová, 8:31, YouTube e59AnUsORr0).
- **Webináře se záznamem:** Jak na hmotu a fyzikální veličiny (10. 11. 2026), Jak nadchnout žáky pro fyziku?
  (8. 9. 2026), Nový nástroj na fyzikální simulace (26. 5. 2026). Starší (Fyzika do hloubky 2024–2025 atd.) v datech bez záznamu.
- **Otevřené otázky pro Vítka:**
  1. Krok za krokem jen pro 6. a 7. ročník, nebo přibudou 8. a 9.? Zůstává stará řada (sešity 2023) v prodeji?
  2. Jaký je vztah „Pracovní sešit krok za krokem“ × „Moje Fyzika – Učebnice / portfolio“ (dvě řady, nebo sešit + učebnice)?
  3. Doložka MŠMT pro novou řadu? Tvrzení „100 % nového RVP“ smí na web?
  4. Simulace jsou zdarma pro všechny — prodávat je jako součást licence, nebo jako lákadlo zdarma?
  5. Webináře slibují „certifikát DVPP“ — ověřit akreditaci.

## Přírodopis
Doplněno 28. 11. 2026. Zdroje: katalog (kategorie „Přírodopis“), novinky, webináře, záložky (`/public/tabs?subject=Přírodopis`).
- **Tištěné:** Přírodopis – Pracovní sešit pro 6. ročník (84 stran, 2023), 7. ročník (120 stran, 2024),
  8. ročník – Člověk (120 stran, 2024), 9. ročník (84 stran, 2025); A4, 125 Kč, doložka MŠMT „Ano“.
  Autoři Karel Vojíř, Anežka Blahnová, Kateřina Chlumová, Adam Nejedlý, Simona Nováková. Pojetí: příroda
  v souvislostech, vědecké myšlení, vztah k přírodě a environmentální výchova (katalog).
- **Digitální (Přírodopis – Digitální učebnice rozšířený přístup):** lekce s vizuáliemi, animacemi a stovkami
  **3D modelů** (buněčné organely, živočichové, ekosystémy, geologické útvary, planetární soustava), aktivizační
  otázky, metodika ke každé lekci, pracovní a badatelské listy, testy, písemky a procvičování (i jako soutěž,
  vyhodnocení ve Vividboardu), učební text. Video „3D modely“ (0:36, public/videa).
- **3D modely:** novinka „Stovky 3D modelů nově v Přírodopise“ (bez data) píše „všechny 3D objekty jsou
  k dispozici zdarma“ — rozpor s tím, že web je prodává jako součást rozšířeného přístupu.
- **Připravujeme (skryté):** **Můj Přírodopis – Učebnice / portfolio** 6. (leden 2027), 7. (březen 2027),
  8. (březen 2027), 9. (bez termínu), 125 Kč.
- **Webináře:** Jak na aktivizaci žáků v přírodopise (1. 9. 2026, Vojíř, záznam). Starší (2023–2025) v datech bez záznamu.
  Budoucí webinář k přírodopisu není.
- **Blog:** „Vividbooks Přírodopis: učebnice podporující badatelské myšlení“, rozhovor s Karlem Vojířem.
- **Otevřené otázky pro Vítka:**
  1. Jsou 3D modely zdarma pro všechny, nebo jen v licenci? Novinku a web sjednotit.
  2. Můj Přírodopis 9. ročník — termín?
  3. Webinář „Jak na aktivizaci…“ (1. 9. 2026) se na stránce předmětu neukazuje — má prázdné `topicIds`
     (ověřeno v `/webinare`). Naopak „Jak nadchnout žáky pro prvouku?“ má stejný štítek jako Fyzika
     (67c5e19b…), takže se ukazuje mezi webináři Fyziky. Opravit štítky v adminu webinářů.

## Chemie
Doplněno 28. 11. 2026. Zdroje: katalog (kategorie „Chemie“), novinky, webináře, záložky (`/public/tabs?subject=Chemie`),
kód webu (SubjectMiniApps.tsx).
- **Tištěné:** Chemie – pracovní sešit – 1. díl (8. ročník) a 2. díl (9. ročník); A4, 84 stran, 2023, 125 Kč,
  autoři Martina Kullová a František Cáb, doložka MŠMT „Ano“. Od 15 ks online učební text zdarma.
- **Digitální (Chemie – Digitální učebnice rozšířený přístup):** interaktivní lekce a animace (stavba atomu,
  periodická tabulka, chemické reakce, elektrolýza, neutralizace, organická chemie), metodika (cíle, jak uvést
  pokus, vyvození názvosloví), aktivity a badatelské listy (oddělování složek směsí, vlastnosti prvků), testy
  a procvičování s okamžitou zpětnou vazbou ve Vividboardu, učební text. Pro 8.–9. ročník.
- **Aplikace:** **Názvoslovník** — názvosloví jako skládačka (halogenidy, oxidy a sulfidy, hydroxidy, kyseliny,
  soli; oxidační čísla, vzorec → název, název → vzorec; adaptivní obtížnost; novinka 12. 10. 2026),
  Periodická tabulka prvků, Chemické pokusy (pokusy bez laboratoře).
- **Připravujeme (skryté, bez ceny kromě 125 Kč a většinou bez termínu):** Chemie – Pracovní sešit krok za krokem
  1. díl (8.) a 2. díl (9.), **Chemie – Badatelský deník** 1. a 2. díl, **Moje Chemie – Učebnice / portfolio**
  1. a 2. díl („duben 2027“). Webinář **„Chemie podle nového RVP“ 7. 4. 2027** (Kullová, zatím bez popisu).
- **Webináře se záznamem:** Jak nadchnout žáky pro chemii? (17. 9. 2026), Nové RVP a chemie (17. 6. 2026).
- **Blog:** „Pomocník při výuce chemie na základních školách“.
- **Otevřené otázky pro Vítka:**
  1. Tři nové tituly (Krok za krokem, Badatelský deník, Moje Chemie) — jak spolu souvisí a kdy vyjdou?
  2. Názvoslovník je zdarma, nebo v licenci? Na webu (stránka předmětu ani nový návrh) dnes chybí.
  3. Popis webináře 7. 4. 2027 doplnit, ať se dá registrovat s vědomím, co se představí.
