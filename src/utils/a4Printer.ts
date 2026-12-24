/**
 * Utilitaire d'impression A4 isolée garantissant STRICTEMENT 1 seule et unique page A4
 * dans le visualisateur d'impression du navigateur (Chrome, Edge, Firefox, Safari).
 *
 * Correctifs clés :
 * - Aucun `!important` invalide dans `@page` (Chrome ignore la règle si `!important` est présent)
 * - Masquage complet (`display: none`) du reste du document
 * - Calcul précis de la hauteur réelle avec facteur de sécurité + mise à l'échelle proportionnelle (`zoom`)
 * - Verrouillage strict `max-height` à la zone imprimable d'une unique page A4 (`overflow: hidden`)
 *   rendant mathématiquement impossible la génération de 2, 3 ou 9 pages.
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
 * Imprime un élément HTML sur EXACTEMENT 1 seule et unique page A4.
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
  const minScale = options.minScale ?? 0.35;

  const printableWidthMm = Math.max(120, 210 - marginMm * 2);
  // 2mm de marge de sécurité sous la hauteur A4 (297mm) pour empêcher tout débordement de page
  const printableHeightMm = Math.max(180, 297 - marginMm * 2 - 2);
  const printableWidthPx = Math.round(printableWidthMm * PX_PER_MM);
  const printableHeightPx = Math.floor(printableHeightMm * PX_PER_MM);

  // 1. Nettoyage complet de tout style ou portail précédent
  cleanupStalePrintStyles();

  // 2. Sauvegarde et mise à jour optionnelle du titre du document
  const originalTitle = document.title;
  if (options.title) {
    document.title = options.title;
  }

  // 3. Création du portail d'impression unique directement sous document.body
  const portal = document.createElement('div');
  portal.id = PORTAL_ID;

  // Clonage profond sans altérer le DOM React actif
  const clone = sourceEl.cloneNode(true) as HTMLElement;
  const originalInlineStyle = clone.getAttribute('style') || '';

  clone.removeAttribute('id');
  clone.classList.remove(
    'hidden',
    'thermal-ticket-container',
    'max-h-screen',
    'max-h-80',
    'max-h-96',
    'max-h-[92vh]',
    'max-h-[90vh]',
    'max-h-[85vh]',
    'overflow-hidden',
    'overflow-y-auto',
    'overflow-x-auto',
    'overflow-auto',
    'max-w-sm',
    'max-w-md',
    'max-w-xs'
  );
  clone.classList.add('a4-single-print-content');

  // Supprimer les id dupliqués à l'intérieur du clone pour éviter tout conflit CSS thermique (80mm)
  clone.querySelectorAll('[id]').forEach((node) => {
    node.removeAttribute('id');
  });

  // Retirer les classes de limitation de hauteur / scroll sur les enfants clonés
  clone.querySelectorAll('.overflow-y-auto, .overflow-auto, .overflow-hidden').forEach((node) => {
    node.classList.remove('overflow-y-auto', 'overflow-auto', 'overflow-hidden', 'max-h-80', 'max-h-96', 'max-h-[92vh]', 'max-h-[90vh]');
  });

  // Retirer explicitement les contrôles non imprimables du clone
  clone.querySelectorAll('.no-print, .print\\:hidden').forEach((node) => {
    node.remove();
  });

  portal.appendChild(clone);
  document.body.appendChild(portal);

  // 4. Mesure de la hauteur réelle à largeur A4 imprimable pour ajustement strict sur 1 seule page
  let scale = 1;
  if (fitSinglePage) {
    portal.style.cssText = [
      'display: block',
      'position: fixed',
      'left: -99999px',
      'top: 0',
      `width: ${printableWidthPx}px`,
      'height: auto',
      'max-height: none',
      'visibility: hidden',
      'pointer-events: none',
      'background: #ffffff',
      'overflow: visible'
    ].join(';');

    clone.style.cssText = `${originalInlineStyle};display:block;width:100%;max-width:100%;height:auto;max-height:none;margin:0;padding:0;box-shadow:none;border:none;border-radius:0;overflow:visible;`;

    const measuredHeight = Math.max(
      clone.scrollHeight,
      clone.offsetHeight,
      Math.ceil(clone.getBoundingClientRect().height),
      portal.scrollHeight
    );

    const measuredWidth = Math.max(
      clone.scrollWidth,
      printableWidthPx
    );

    // Prendre le facteur le plus restrictif entre hauteur et largeur, avec tampon de 6% pour la différence écran/impression
    const heightRatio = measuredHeight > 0 ? (printableHeightPx * 0.94) / measuredHeight : 1;
    const widthRatio = measuredWidth > printableWidthPx ? (printableWidthPx * 0.98) / measuredWidth : 1;
    const rawRatio = Math.min(heightRatio, widthRatio, 1);

    if (rawRatio < 1) {
      scale = Math.max(minScale, rawRatio);
    }

    // Restaure les styles propres du clone et retire les styles de mesure du portail
    portal.removeAttribute('style');
    if (originalInlineStyle) {
      clone.setAttribute('style', originalInlineStyle);
    } else {
      clone.removeAttribute('style');
    }
  }

  // 5. Injection de la feuille d'impression isolée A4 (sans `!important` invalide dans `@page`)
  const printStyle = document.createElement('style');
  printStyle.id = STYLE_ID;
  printStyle.textContent = `
    @page {
      size: A4 portrait;
      margin: ${marginMm}mm;
    }

    @media screen {
      #${PORTAL_ID} {
        display: none !important;
      }
    }

    @media print {
      html {
        width: 100% !important;
        height: ${printableHeightMm}mm !important;
        max-height: ${printableHeightMm}mm !important;
        margin: 0 !important;
        padding: 0 !important;
        overflow: hidden !important;
        background: #ffffff !important;
      }

      body {
        width: 100% !important;
        height: ${printableHeightMm}mm !important;
        max-height: ${printableHeightMm}mm !important;
        min-height: 0 !important;
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
        color: #111111 !important;
        overflow: hidden !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      /* Masquer totalement le reste de l'application */
      body > *:not(#${PORTAL_ID}) {
        display: none !important;
        height: 0 !important;
        max-height: 0 !important;
        overflow: hidden !important;
      }

      /* Conteneur strictement verrouillé à 1 seule page A4 */
      #${PORTAL_ID} {
        display: block !important;
        position: relative !important;
        width: 100% !important;
        max-width: ${printableWidthMm}mm !important;
        height: auto !important;
        max-height: ${printableHeightMm}mm !important;
        margin: 0 auto !important;
        padding: 0 !important;
        background: #ffffff !important;
        color: #111111 !important;
        box-shadow: none !important;
        border: none !important;
        overflow: hidden !important;
        page-break-before: avoid !important;
        break-before: avoid !important;
        page-break-after: avoid !important;
        break-after: avoid !important;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }

      #${PORTAL_ID} > .a4-single-print-content {
        display: block !important;
        position: relative !important;
        width: 100% !important;
        max-width: 100% !important;
        height: auto !important;
        max-height: none !important;
        margin: 0 auto !important;
        padding: 0 !important;
        background: #ffffff !important;
        box-shadow: none !important;
        border: none !important;
        border-radius: 0 !important;
        overflow: visible !important;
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

  // 7. Lancement de l'aperçu d'impression après peinture du style
  requestAnimationFrame(() => {
    setTimeout(() => {
      window.print();
    }, 80);
  });

  return true;
}
