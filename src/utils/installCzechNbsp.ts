/**
 * Česká typografie na celém webu: jednoznakové slovo (a, v, s, z, k, u, o, i, A, V…) nesmí zůstat
 * na konci řádku — mezeru za ním nahradíme pevnou (Vítek 29. 11. 2026: „nikdy v textu nesmí být
 * jednoznakovka na konci řádku“).
 *
 * Texty přicházejí z mnoha míst (CMS, katalog, komponenty), proto se to dělá jednou nad hotovým DOMem:
 * projdou se textové uzly a sleduje se, co React dopíše. Admin a editovatelná pole se nechávají být.
 */
const LETTER = 'a-zA-ZáéíóúýčďěňřšťžůÁÉÍÓÚÝČĎĚŇŘŠŤŽŮ';
const RE = new RegExp(`(?<=^|[\\s(„"'\\u00A0])([${LETTER}]) (?=\\S)`, 'g');
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CODE', 'PRE', 'NOSCRIPT', 'SVG']);

function skipNode(node: Node): boolean {
  for (let el = node.parentElement; el; el = el.parentElement) {
    if (SKIP.has(el.tagName.toUpperCase()) || el.isContentEditable) return true;
  }
  return false;
}

function fixText(node: Text) {
  const v = node.nodeValue;
  if (!v || v.indexOf(' ') < 0) return;
  const next = v.replace(RE, '$1 ');
  if (next !== v && !skipNode(node)) node.nodeValue = next;
}

function fixTree(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) {
    fixText(root as Text);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) fixText(n as Text);
}

const inAdmin = () => typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');

export function installCzechNbsp() {
  if (typeof window === 'undefined' || typeof MutationObserver === 'undefined') return;
  try {
    RE.test('a b');
  } catch {
    return; // prohlížeč bez lookbehind — radši nic než chyba
  }
  const start = () => {
    if (!inAdmin()) fixTree(document.body);
    new MutationObserver((records) => {
      if (inAdmin()) return;
      for (const r of records) {
        if (r.type === 'characterData') fixText(r.target as Text);
        else r.addedNodes.forEach((n) => fixTree(n));
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  };
  if (document.body) start();
  else window.addEventListener('DOMContentLoaded', start, { once: true });
}
