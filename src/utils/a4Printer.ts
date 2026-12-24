/**
 * Utilitaire d'impression A4 par IFRAME STRICTEMENT ISOLÉE.
 *
 * Pourquoi une iframe dédiée ?
 * - Le Back-Office (~9 pages de hauteur) est TOTALEMENT absent du document imprimé.
 * - Zéro interférence avec `position: fixed`, `visibility: hidden`, `max-h-[96vh]` ou les modales.
 * - Zéro conflit avec les règles `@page` thermiques 80mm / 58mm ou d'autres modales.
 * - Mesure exacte à la largeur A4 réelle dans l'iframe + mise à l'échelle proportionnelle (`zoom`)
 *   + verrouillage strict à EXACTEMENT 1 seule et unique page A4 (`1 / 1`).
 */

const STALE_STYLE_IDS = [
  'a4-single-print-style',
  'hotelia-global-print-style',
  'hotelia-print-style',
  'dynamic-partial-pay-style',
  'dynamic-pos-print-style',
  'global-thermal-print-style'
];

const FRAME_ID = 'a4-single-print-isolation-frame';
const PORTAL_ID = 'a4-single-print-portal';
const STYLE_ID = 'a4-single-print-style';
const PX_PER_MM = 3.7795275591;
let lastA4PrintAt = 0;

export interface SingleA4PrintOptions {
  title?: string;
  marginMm?: number;
  fitSinglePage?: boolean;
  minScale?: number;
}

/**
 * Nettoie tous les conteneurs, iframes et styles d'impression dynamiques résiduels.
 */
export function cleanupStalePrintStyles(): void {
  if (typeof document === 'undefined') return;

  for (const id of STALE_STYLE_IDS) {
    const el = document.getElementById(id);
    if (el) el.remove();
  }

  const prevFrame = document.getElementById(FRAME_ID);
  if (prevFrame) prevFrame.remove();

  const portal = document.getElementById(PORTAL_ID);
  if (portal) portal.remove();

  const thermalTarget = document.getElementById('global-thermal-print-target');
  if (thermalTarget) thermalTarget.remove();

  document.body.classList.remove('printing-thermal');
}

/**
 * Retire toute règle `@page { ... }` d'un bloc CSS afin qu'aucune feuille hôte
 * (ex: 80mm ou marges différentes) ne vienne contredire le format A4 unique.
 */
function stripAtPageRules(cssText: string): string {
  return cssText.replace(/@page\b[^{]*\{[^}]*\}/gi, '');
}

/**
 * Prépare un clone propre de l'élément à imprimer (sans IDs dupliqués, sans scroll/max-height,
 * sans boutons ni contrôles `.no-print` / `.print:hidden`).
 */
function prepareCleanClone(sourceEl: HTMLElement): HTMLElement {
  const clone = sourceEl.cloneNode(true) as HTMLElement;
  clone.removeAttribute('id');

  clone.classList.remove(
    'hidden',
    'thermal-ticket-container',
    'max-h-screen',
    'max-h-80',
    'max-h-96',
    'max-h-[96vh]',
    'max-h-[92vh]',
    'max-h-[90vh]',
    'max-h-[85vh]',
    'overflow-hidden',
    'overflow-y-auto',
    'overflow-x-auto',
    'overflow-auto',
    'min-h-screen',
    'min-h-full',
    'h-screen',
    'h-full',
    'max-w-sm',
    'max-w-md',
    'max-w-xs'
  );
  clone.classList.add('a4-single-print-content');

  // Supprimer les id dupliqués à l'intérieur du clone pour éviter tout ciblage thermique (#...)
  clone.querySelectorAll('[id]').forEach((node) => {
    node.removeAttribute('id');
  });

  // Retirer les classes de limitation de hauteur / scroll sur les enfants clonés
  clone.querySelectorAll('.overflow-y-auto, .overflow-auto, .overflow-hidden, .min-h-screen, .h-screen').forEach((node) => {
    node.classList.remove(
      'overflow-y-auto',
      'overflow-auto',
      'overflow-hidden',
      'min-h-screen',
      'h-screen',
      'max-h-80',
      'max-h-96',
      'max-h-[96vh]',
      'max-h-[92vh]',
      'max-h-[90vh]',
      'max-h-[85vh]'
    );
  });

  // Retirer explicitement les contrôles non imprimables
  clone.querySelectorAll('.no-print, .print\\:hidden').forEach((node) => {
    node.remove();
  });

  return clone;
}

/**
 * Fallback si l'iframe venait à être bloquée par un navigateur très restrictif.
 */
function fallbackPrintSingleA4Portal(
  sourceEl: HTMLElement,
  options: {
    title?: string;
    marginMm: number;
    printableWidthMm: number;
    printableHeightMm: number;
    printableWidthPx: number;
    printableHeightPx: number;
    fitSinglePage: boolean;
    minScale: number;
  }
): void {
  const originalTitle = document.title;
  if (options.title) {
    document.title = options.title;
  }

  const portal = document.createElement('div');
  portal.id = PORTAL_ID;
  const clone = prepareCleanClone(sourceEl);
  portal.appendChild(clone);
  document.body.appendChild(portal);

  let scale = 1;
  if (options.fitSinglePage) {
    portal.style.cssText = `display:block;position:fixed;left:-99999px;top:0;width:${options.printableWidthPx}px;visibility:hidden;pointer-events:none;background:#fff;`;
    const measuredHeight = Math.max(clone.scrollHeight, clone.offsetHeight, Math.ceil(clone.getBoundingClientRect().height));
    const ratio = measuredHeight > 0 ? (options.printableHeightPx * 0.94) / measuredHeight : 1;
    if (ratio < 1) {
      scale = Math.max(options.minScale, ratio);
    }
    portal.removeAttribute('style');
  }

  const printStyle = document.createElement('style');
  printStyle.id = STYLE_ID;
  printStyle.textContent = `
    @page {
      size: A4 portrait;
      margin: ${options.marginMm}mm;
    }
    @media screen {
      #${PORTAL_ID} { display: none !important; }
    }
    @media print {
      html, body {
        width: 100% !important;
        height: auto !important;
        max-height: ${Math.max(170, options.printableHeightMm - 6)}mm !important;
        margin: 0 !important;
        padding: 0 !important;
        overflow: hidden !important;
        background: #ffffff !important;
        break-after: avoid !important;
        page-break-after: avoid !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      body > *:not(#${PORTAL_ID}) {
        display: none !important;
      }
      #${PORTAL_ID} {
        display: block !important;
        width: 100% !important;
        max-width: ${options.printableWidthMm}mm !important;
        height: auto !important;
        max-height: ${Math.max(170, options.printableHeightMm - 6)}mm !important;
        margin: 0 auto !important;
        padding: 0 !important;
        overflow: hidden !important;
        background: #ffffff !important;
        break-inside: avoid !important;
        page-break-inside: avoid !important;
        break-after: avoid !important;
        page-break-after: avoid !important;
      }
      #${PORTAL_ID} > .a4-single-print-content {
        display: block !important;
        width: 100% !important;
        max-width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
        box-shadow: none !important;
        border: none !important;
        border-radius: 0 !important;
        ${scale < 0.999 ? `zoom: ${scale.toFixed(4)} !important;` : ''}
      }
    }
  `;
  document.head.appendChild(printStyle);

  const cleanup = () => {
    document.getElementById(PORTAL_ID)?.remove();
    document.getElementById(STYLE_ID)?.remove();
    if (options.title) document.title = originalTitle;
  };
  window.addEventListener('afterprint', cleanup, { once: true });

  requestAnimationFrame(() => {
    setTimeout(() => window.print(), 60);
  });
}

/**
 * Imprime un élément HTML sur EXACTEMENT 1 seule et unique page A4 via une iframe isolée.
 */
export function printSingleA4Element(
  target: HTMLElement | string | null | undefined,
  options: SingleA4PrintOptions = {}
): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;

  const now = Date.now();
  if (now - lastA4PrintAt < 600) return false;
  lastA4PrintAt = now;

  const sourceEl = typeof target === 'string' ? document.getElementById(target) : target;
  if (!sourceEl) return false;

  const marginMm = options.marginMm ?? 8;
  const fitSinglePage = options.fitSinglePage ?? true;
  const minScale = options.minScale ?? 0.35;

  const printableWidthMm = Math.max(120, 210 - marginMm * 2);
  // 4mm de marge de sécurité sous 297mm pour empêcher toute création de page 2 fantôme
  const printableHeightMm = Math.max(180, 297 - marginMm * 2 - 4);
  const printableWidthPx = Math.round(printableWidthMm * PX_PER_MM);
  const printableHeightPx = Math.floor(printableHeightMm * PX_PER_MM);

  // 1. Nettoyage complet des impressions précédentes
  cleanupStalePrintStyles();

  try {
    // 2. Création d'une iframe vierge dimensionnée à la largeur exacte d'une page A4 imprimable
    const frame = document.createElement('iframe');
    frame.id = FRAME_ID;
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = [
      'position: fixed',
      'left: -10000px',
      'top: 0',
      `width: ${printableWidthPx}px`,
      'height: 10px',
      'border: 0',
      'margin: 0',
      'padding: 0',
      'opacity: 0',
      'pointer-events: none',
      'z-index: -9999',
      'background: #ffffff'
    ].join(';');
    document.body.appendChild(frame);

    const frameWin = frame.contentWindow;
    const frameDoc = frameWin?.document;
    if (!frameWin || !frameDoc) {
      frame.remove();
      fallbackPrintSingleA4Portal(sourceEl, {
        title: options.title,
        marginMm,
        printableWidthMm,
        printableHeightMm,
        printableWidthPx,
        printableHeightPx,
        fitSinglePage,
        minScale
      });
      return true;
    }

    const docTitle = (options.title || document.title || 'Document_A4').replace(/[<>"']/g, '');

    frameDoc.open();
    frameDoc.write(`<!DOCTYPE html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <base href="${window.location.href}" />
    <title>${docTitle}</title>
  </head>
  <body>
    <div class="a4-single-sheet"></div>
  </body>
</html>`);
    frameDoc.close();

    // 3. Copie propre des styles de l'application (en retirant tout @page et tout style d'impression dynamique)
    const excludedIds = new Set(STALE_STYLE_IDS);
    const pendingStyles: Promise<void>[] = [];

    document.querySelectorAll('link[rel="stylesheet"], style').forEach((node) => {
      if (node.id && excludedIds.has(node.id)) return;

      if (node.tagName === 'LINK') {
        const link = node as HTMLLinkElement;
        if (!link.href) return;
        const clonedLink = frameDoc.createElement('link');
        clonedLink.rel = 'stylesheet';
        clonedLink.href = link.href;
        if (link.crossOrigin) clonedLink.crossOrigin = link.crossOrigin;

        const loaded = new Promise<void>((resolve) => {
          clonedLink.onload = () => resolve();
          clonedLink.onerror = () => resolve();
        });
        pendingStyles.push(loaded);
        frameDoc.head.appendChild(clonedLink);
      } else if (node.tagName === 'STYLE') {
        const rawCss = node.textContent || '';
        const cleanedCss = stripAtPageRules(rawCss);
        if (!cleanedCss.trim()) return;
        const clonedStyle = frameDoc.createElement('style');
        clonedStyle.textContent = cleanedCss;
        frameDoc.head.appendChild(clonedStyle);
      }
    });

    // 4. Styles de base A4 injectés dans l'iframe AVANT la mesure
    const baseStyle = frameDoc.createElement('style');
    baseStyle.id = 'a4-frame-base-style';
    baseStyle.textContent = `
      @page {
        size: A4 portrait;
        margin: ${marginMm}mm;
      }
      *, *::before, *::after {
        box-sizing: border-box !important;
      }
      html, body {
        width: 100% !important;
        height: auto !important;
        min-height: 0 !important;
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
        color: #111111 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .a4-single-sheet {
        display: block !important;
        width: 100% !important;
        max-width: ${printableWidthMm}mm !important;
        margin: 0 auto !important;
        padding: 0 !important;
        background: #ffffff !important;
        overflow: visible !important;
      }
      .a4-single-print-content {
        display: block !important;
        position: static !important;
        width: 100% !important;
        max-width: 100% !important;
        height: auto !important;
        max-height: none !important;
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
        box-shadow: none !important;
        border: none !important;
        border-radius: 0 !important;
        overflow: visible !important;
      }
      .no-print, .print\\:hidden {
        display: none !important;
      }
    `;
    frameDoc.head.appendChild(baseStyle);

    // 5. Insertion du SEUL document cloné dans l'iframe (aucun Back-Office présent !)
    const sheet = frameDoc.querySelector('.a4-single-sheet') as HTMLElement;
    const clone = prepareCleanClone(sourceEl);
    sheet.appendChild(clone);

    // 6. Attendre feuilles de style et images (avec garde-fou de 700ms max)
    const imagePromises: Promise<void>[] = [];
    clone.querySelectorAll('img').forEach((img) => {
      if (!img.complete) {
        imagePromises.push(
          new Promise<void>((resolve) => {
            img.addEventListener('load', () => resolve(), { once: true });
            img.addEventListener('error', () => resolve(), { once: true });
          })
        );
      }
    });

    const waitAssets = Promise.race([
      Promise.all([...pendingStyles, ...imagePromises]).then(() => undefined),
      new Promise<void>((resolve) => setTimeout(resolve, 700))
    ]);

    waitAssets.then(() => {
      // Double RAF pour laisser le moteur de rendu calculer la géométrie finale exacte
      frameWin.requestAnimationFrame(() => {
        frameWin.requestAnimationFrame(() => {
          // 7. Mesure précise de la hauteur/largeur réelles dans l'iframe à taille A4
          let scale = 1;
          if (fitSinglePage) {
            const measuredHeight = Math.max(
              clone.scrollHeight,
              clone.offsetHeight,
              Math.ceil(clone.getBoundingClientRect().height),
              sheet.scrollHeight
            );
            const measuredWidth = Math.max(clone.scrollWidth, printableWidthPx);

            // Tampon de 10% sous la hauteur imprimable pour éviter tout débordement / 2e page Chrome
            const heightRatio = measuredHeight > 0 ? (printableHeightPx * 0.90) / measuredHeight : 1;
            const widthRatio = measuredWidth > printableWidthPx ? (printableWidthPx * 0.98) / measuredWidth : 1;
            const rawRatio = Math.min(heightRatio, widthRatio, 1);

            if (rawRatio < 1) {
              scale = Math.max(minScale, rawRatio);
            }
          }

          // 8. Verrouillage final strict sur 1 seule et unique page A4
          const safeMaxHeightMm = Math.max(170, printableHeightMm - 6);
          const lockStyle = frameDoc.createElement('style');
          lockStyle.textContent = `
            @page {
              size: A4 portrait;
              margin: ${marginMm}mm;
            }
            @media print {
              html, body {
                width: 100% !important;
                height: auto !important;
                max-height: ${safeMaxHeightMm}mm !important;
                margin: 0 !important;
                padding: 0 !important;
                overflow: hidden !important;
                background: #ffffff !important;
                break-before: avoid !important;
                page-break-before: avoid !important;
                break-after: avoid !important;
                page-break-after: avoid !important;
              }
              .a4-single-sheet {
                width: 100% !important;
                max-width: ${printableWidthMm}mm !important;
                height: auto !important;
                max-height: ${safeMaxHeightMm}mm !important;
                margin: 0 auto !important;
                padding: 0 !important;
                overflow: hidden !important;
                break-before: avoid !important;
                page-break-before: avoid !important;
                break-inside: avoid !important;
                page-break-inside: avoid !important;
                break-after: avoid !important;
                page-break-after: avoid !important;
              }
              .a4-single-print-content {
                ${scale < 0.999 ? `zoom: ${scale.toFixed(4)} !important;` : ''}
                break-inside: avoid !important;
                page-break-inside: avoid !important;
                break-after: avoid !important;
                page-break-after: avoid !important;
              }
            }
          `;
          frameDoc.head.appendChild(lockStyle);

          // Ajuster le titre du document parent brièvement pour le nom de fichier PDF
          const originalTitle = document.title;
          if (options.title) {
            document.title = options.title;
          }

          const cleanup = () => {
            if (options.title) document.title = originalTitle;
            frame.remove();
          };
          frameWin.addEventListener('afterprint', cleanup, { once: true });

          try {
            frameWin.focus();
            frameWin.print();
          } catch {
            cleanup();
            fallbackPrintSingleA4Portal(sourceEl, {
              title: options.title,
              marginMm,
              printableWidthMm,
              printableHeightMm,
              printableWidthPx,
              printableHeightPx,
              fitSinglePage,
              minScale
            });
          }
        });
      });
    });

    return true;
  } catch {
    fallbackPrintSingleA4Portal(sourceEl, {
      title: options.title,
      marginMm,
      printableWidthMm,
      printableHeightMm,
      printableWidthPx,
      printableHeightPx,
      fitSinglePage,
      minScale
    });
    return true;
  }
}
