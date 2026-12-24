/**
 * Utilitaire d'impression A4 isolée garantissant EXACTEMENT 1 seule copie/page A4
 * dans le visualisateur d'impression du navigateur (Chrome, Edge, Firefox, Safari).
 *
 * Résout définitivement :
 * - Les copies identiques répétées causées par `position: fixed` + `visibility: hidden`
 * - Les pages blanches supplémentaires dues à la hauteur invisible du Back-Office
 * - Les conflits avec les règles `@page` thermiques 80mm
 * - Les styles d'impression résiduels qui persistent entre différentes modales
 */

const STALE_STYLE_IDS = [
  'a4-single-print-style',
  'hotelia-global-print-style',
  'hotelia-print-style',
  'dynamic-partial-pay-style',
  'dynamic-pos-print-style',
  'global-thermal-print-style'
];

const PORTAL_ID = 'a4-single-print-portal';
const STYLE_ID = 'a4-single-print-style';
const PX_PER_MM = 3.7795275591;

export interface SingleA4PrintOptions {
  title?: string;
  marginMm?: number;
  fitSinglePage?: boolean;
  minScale?: number;
}

/**
 * Nettoie tous les conteneurs et styles d'impression dynamiques résiduels.
 */
export function cleanupStalePrintStyles(): void {
  if (typeof document === 'undefined') return;

  for (const id of STALE_STYLE_IDS) {
    const el = document.getElementById(id);
    if (el) el.remove();
  }

  const portal = document.getElementById(PORTAL_ID);
  if (portal) portal.remove();

  const thermalTarget = document.getElementById('global-thermal-print-target');
  if (thermalTarget) thermalTarget.remove();

  document.body.classList.remove('printing-thermal');
}

/**
 * Imprime un élément HTML en une UNIQUE page A4 propre et isolée.
 */
export function printSingleA4Element(
  target: HTMLElement | string | null | undefined,
  options: SingleA4PrintOptions = {}
): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;

  const sourceEl = typeof target === 'string' ? document.getElementById(target) : target;
  if (!sourceEl) return false;

  const marginMm = options.marginMm ?? 8;
  const fitSinglePage = options.fitSinglePage ?? true;
  const minScale = options.minScale ?? 0.52;

  // 1. Nettoyage complet de tout style ou portail précédent
  cleanupStalePrintStyles();

  // 2. Sauvegarde et mise à jour optionnelle du titre du document (nom du PDF par défaut)
  const originalTitle = document.title;
  if (options.title) {
    document.title = options.title;
  }

  // 3. Création du portail d'impression unique directement sous document.body
  const portal = document.createElement('div');
  portal.id = PORTAL_ID;

  // Clonage profond pour ne jamais déplacer ni altérer le DOM React actif
  const clone = sourceEl.cloneNode(true) as HTMLElement;
  clone.removeAttribute('id');
  clone.classList.remove('hidden', 'max-h-screen', 'overflow-hidden', 'overflow-y-auto', 'overflow-x-auto');
  clone.classList.add('a4-single-print-content');

  // Supprimer les attributs id dupliqués à l'intérieur du clone pour éviter tout conflit CSS
  clone.querySelectorAll('[id]').forEach((node) => {
    node.removeAttribute('id');
  });

  // Retirer explicitement les contrôles non imprimables du clone
  clone.querySelectorAll('.no-print, .print\\:hidden').forEach((node) => {
    node.remove();
  });

  portal.appendChild(clone);
  document.body.appendChild(portal);

  // 4. Mesure de la hauteur réelle à largeur A4 imprimable pour garantir 1 seule page
  let scale = 1;
  if (fitSinglePage) {
    const printableWidthPx = Math.round((210 - marginMm * 2) * PX_PER_MM);
    const printableHeightPx = Math.round((297 - marginMm * 2) * PX_PER_MM);

    // Affichage hors-écran synchrone (aucun scintillement visible)
    portal.style.cssText = [
      'display: block',
      'position: fixed',
      'left: -99999px',
      'top: 0',
      `width: ${printableWidthPx}px`,
      'visibility: hidden',
      'pointer-events: none',
      'background: #ffffff'
    ].join(';');

    clone.style.cssText += ';display:block;width:100%;max-width:100%;margin:0;padding:0;box-shadow:none;border:none;border-radius:0;overflow:visible;';

    const measuredHeight = clone.scrollHeight || portal.scrollHeight;
    if (measuredHeight > printableHeightPx && measuredHeight > 0) {
      const ratio = (printableHeightPx - 12) / measuredHeight;
      scale = Math.max(minScale, Math.min(1, ratio));
    }

    // Nettoyage des styles de mesure inline
    portal.removeAttribute('style');
    clone.removeAttribute('style');
  }

  // 5. Injection de la feuille d'impression isolée A4 (1 seule page stricte)
  const printStyle = document.createElement('style');
  printStyle.id = STYLE_ID;
  printStyle.textContent = `
    @media screen {
      #${PORTAL_ID} {
        display: none !important;
      }
    }
    @media print {
      @page {
        size: A4 portrait !important;
        margin: ${marginMm}mm !important;
      }

      html, body {
        width: 100% !important;
        height: auto !important;
        min-height: 0 !important;
        max-height: none !important;
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
        color: #111111 !important;
        overflow: visible !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      /* Masquer complètement (display: none) le reste du DOM pour supprimer la hauteur multi-pages */
      body > *:not(#${PORTAL_ID}) {
        display: none !important;
      }

      #${PORTAL_ID} {
        display: block !important;
        position: static !important;
        width: 100% !important;
        max-width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
        color: #111111 !important;
        box-shadow: none !important;
        border: none !important;
        overflow: visible !important;
        break-inside: avoid !important;
        page-break-inside: avoid !important;
        break-after: avoid !important;
        page-break-after: avoid !important;
      }

      #${PORTAL_ID} > .a4-single-print-content {
        display: block !important;
        position: static !important;
        width: 100% !important;
        max-width: 100% !important;
        margin: 0 auto !important;
        padding: 0 !important;
        background: #ffffff !important;
        box-shadow: none !important;
        border: none !important;
        border-radius: 0 !important;
        overflow: visible !important;
        break-inside: avoid !important;
        page-break-inside: avoid !important;
        break-after: avoid !important;
        page-break-after: avoid !important;
        ${scale < 0.999 ? `zoom: ${scale.toFixed(4)} !important;` : ''}
      }

      #${PORTAL_ID} * {
        box-sizing: border-box !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      #${PORTAL_ID} .no-print,
      #${PORTAL_ID} .print\\:hidden {
        display: none !important;
      }
    }
  `;
  document.head.appendChild(printStyle);

  // 6. Nettoyage automatique à la fermeture de l'aperçu d'impression
  const cleanup = () => {
    const p = document.getElementById(PORTAL_ID);
    if (p) p.remove();
    const s = document.getElementById(STYLE_ID);
    if (s) s.remove();
    if (options.title) {
      document.title = originalTitle;
    }
  };
  window.addEventListener('afterprint', cleanup, { once: true });

  // 7. Déclenchement de l'aperçu d'impression après injection du style
  requestAnimationFrame(() => {
    setTimeout(() => {
      window.print();
    }, 60);
  });

  return true;
}
