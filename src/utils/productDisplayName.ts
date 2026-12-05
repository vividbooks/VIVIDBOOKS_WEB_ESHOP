/**
 * Názvy řad zatím jen v tomto designu webu (data katalogu se nemění, admin je dál ukládá po staru):
 * - Krok za krokem fyziky a chemie = „Pracovní učebnice krok za krokem“ (matematika a dějepis zůstávají pracovní sešit),
 * Vítek 27. 11. 2026. Řady Moje/Můj… zůstávají „Učebnice / portfolio“ (Vítek 5. 12. 2026).
 */
export function displayProductName(p: { name?: string; category?: string }): string | undefined {
  const name = p?.name;
  if (!name) return name;
  const cat = String(p.category || '').toLowerCase();
  let out = name;
  if (/fyzik|chemi/.test(cat)) out = out.replace(/Pracovní sešit krok za krokem/i, 'Pracovní učebnice krok za krokem');
  // Člověk a jeho svět 4. ročník a Informatika 4: pracovní učebnice, ne pracovní sešit (Vítek 28. 11. 2026).
  if (/^(vlastivěda|přírodověda|informatika)$/.test(cat.trim())) out = out.replace(/Pracovní sešit/, 'Pracovní učebnice');
  return out;
}
