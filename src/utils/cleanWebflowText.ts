/**
 * Texty z Webflow nesou neviditelné znaky (zero-width joiner `‍`, nbsp) na jinak prázdných
 * řádcích — s `whitespace-pre-line` z nich jsou zbytečné mezery. Odstraní je a sloučí
 * víc prázdných řádků za sebou do jednoho.
 */
export function cleanWebflowText(text: string | null | undefined): string {
  return String(text ?? '')
    .replace(/[​-‍⁠﻿]/g, '')
    .split('\n')
    .map((line) => (line.replace(/ /g, ' ').trim() === '' ? '' : line.replace(/\s+$/, '')))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
