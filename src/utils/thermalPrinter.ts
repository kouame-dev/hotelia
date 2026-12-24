/**
 * Utilitaire d'impression thermique ultra-fiable pour imprimantes de caisse (80mm & 58mm)
 * Compatible ESC/POS : Epson, Xprinter, Star Micronics, Sunmi, Bixolon, etc.
 * Résout les problèmes de pages blanches, d'iframe sandboxing, de styles manquants et de découpe de rouleau.
 */
import { jsPDF } from 'jspdf';

export interface ThermalReceiptItem {
  name: string;
  qty: number;
  unitPrice: number;
  total: number;
}

export interface ThermalReceiptData {
  hotelName?: string;
  subtitle?: string;
  address?: string;
  phone?: string;
  ticketTitle?: string; // Ex: "TICKET DE CAISSE", "PRÉ-ADDITION"
  ticketNumber?: string;
  dateStr?: string;
  timeStr?: string;
  cashierName?: string;
  customerName?: string;
  tableNumber?: string | number;
  roomNumber?: string;
  items: ThermalReceiptItem[];
  subtotal?: number;
  discount?: number;
  taxRate?: number; // 0%
  taxAmount?: number; // 0
  totalNet: number;
  paymentMethod?: string;
  amountReceived?: number;
  changeReturned?: number;
  remainingDue?: number;
  depositDeducted?: number;
  footerMessage?: string;
  rollWidth?: '80mm' | '58mm';
}

/**
 * Style standardisé universel pour toutes les impressions thermiques (80mm / 58mm)
 * Optimisé pour une lisibilité maximale :
 * - Police sans-serif nette (aucun Times New Roman fin ni Courier pâle)
 * - Tailles de caractères nettement agrandies et contrastées en noir pur (#000000)
 * - Reçu parfaitement centré sur le rouleau 80mm avec marges équilibrées (4mm gauche/droite)
 */
const buildThermalCss = (rollWidth: '80mm' | '58mm' = '80mm') => {
  const is58 = rollWidth === '58mm';
  const paperWidth = is58 ? '58mm' : '80mm';
  const contentWidth = is58 ? '50mm' : '72mm';
  const baseFontSize = is58 ? '12px' : '14px';
  const microFontSize = is58 ? '11px' : '12.5px';
  const xsFontSize = is58 ? '11.5px' : '13.5px';
  const smFontSize = is58 ? '13px' : '15.5px';
  const baseHeadingSize = is58 ? '14.5px' : '17.5px';
  const lgHeadingSize = is58 ? '16px' : '19px';

  return `
  @page {
    margin: 0;
    size: ${paperWidth} auto;
  }

  *, *::before, *::after {
    box-sizing: border-box !important;
  }

  html {
    width: ${paperWidth} !important;
    height: auto !important;
    min-height: 0 !important;
    margin: 0 auto !important;
    padding: 0 !important;
    background: #ffffff !important;
  }

  body {
    width: ${paperWidth} !important;
    max-width: ${paperWidth} !important;
    height: auto !important;
    min-height: 0 !important;
    margin: 0 auto !important;
    padding: 3mm 0 4mm 0 !important;
    font-family: 'Segoe UI', 'Roboto', 'Arial', 'Helvetica Neue', 'Liberation Sans', sans-serif !important;
    font-size: ${baseFontSize} !important;
    font-weight: 700 !important;
    line-height: 1.42 !important;
    letter-spacing: 0.015em !important;
    font-variant-numeric: tabular-nums !important;
    text-align: center !important;
    background: #ffffff !important;
    color: #000000 !important;
    break-after: avoid !important;
    page-break-after: avoid !important;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  /* Conteneur centré avec marges latérales symétriques sur 80mm / 58mm */
  .ticket-container {
    display: block !important;
    width: ${contentWidth} !important;
    max-width: ${contentWidth} !important;
    margin: 0 auto !important;
    padding: 0 !important;
    background: #ffffff !important;
    color: #000000 !important;
    font-weight: 700 !important;
    text-align: center !important;
    break-inside: avoid !important;
    page-break-inside: avoid !important;
    break-after: avoid !important;
    page-break-after: avoid !important;
  }

  /* Neutraliser toute largeur fixe d'aperçu écran (ex: width: 360px) qui déborde sur 80mm */
  .ticket-container > *,
  #thermal-ticket-content,
  #pos-thermal-ticket-screen,
  #restaurant-ticket-preview-box,
  #partial-payments-thermal,
  .thermal-ticket-container {
    display: block !important;
    width: 100% !important;
    max-width: 100% !important;
    min-width: 0 !important;
    margin: 0 auto !important;
    padding: 0 !important;
    border: none !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    background: #ffffff !important;
    color: #000000 !important;
    font-family: 'Segoe UI', 'Roboto', 'Arial', 'Helvetica Neue', 'Liberation Sans', sans-serif !important;
    font-size: ${baseFontSize} !important;
    font-weight: 700 !important;
    line-height: 1.42 !important;
    overflow: visible !important;
    max-height: none !important;
    break-inside: avoid !important;
    page-break-inside: avoid !important;
    break-after: avoid !important;
    page-break-after: avoid !important;
  }

  /* Forcer une police nette, grasse (700) et noire sur TOUS les éléments (écrase Times New Roman global et gris pâles) */
  .ticket-container *,
  .ticket-container .font-mono,
  .ticket-container .font-serif,
  .ticket-container .font-sans,
  .ticket-container .font-normal,
  .ticket-container .font-medium,
  .ticket-container .font-semibold {
    font-family: 'Segoe UI', 'Roboto', 'Arial', 'Helvetica Neue', 'Liberation Sans', sans-serif !important;
    font-variant-numeric: tabular-nums !important;
    font-weight: 700 !important;
    color: #000000 !important;
    border-color: #000000 !important;
    text-shadow: none !important;
  }

  /* Agrandissement lisible des classes de texte Tailwind sur papier thermique */
  .ticket-container .text-\\[9px\\],
  .ticket-container .text-\\[10px\\],
  .ticket-container .text-\\[11px\\] {
    font-size: ${microFontSize} !important;
    line-height: 1.38 !important;
  }
  .ticket-container .text-xs {
    font-size: ${xsFontSize} !important;
    line-height: 1.4 !important;
  }
  .ticket-container .text-sm {
    font-size: ${smFontSize} !important;
    line-height: 1.38 !important;
  }
  .ticket-container .text-base {
    font-size: ${baseHeadingSize} !important;
    line-height: 1.3 !important;
  }
  .ticket-container .text-lg,
  .ticket-container .text-xl {
    font-size: ${lgHeadingSize} !important;
    line-height: 1.25 !important;
  }

  /* Poids extra-gras (800) sur les titres, totaux et mentions importantes pour un rendu thermique parfaitement visible */
  .ticket-container .font-bold,
  .ticket-container .font-extrabold,
  .ticket-container .font-black,
  .ticket-container strong,
  .ticket-container b,
  .ticket-container h1,
  .ticket-container h2,
  .ticket-container h3,
  .ticket-container .ticket-header *,
  .ticket-container .total-section * {
    font-weight: 800 !important;
  }

  /* Centrage du ticket et de ses sections principales */
  .center,
  .text-center,
  .ticket-header,
  .ticket-footer {
    text-align: center !important;
  }

  .total-section {
    text-align: center !important;
  }

  /* Lignes libellé / montant équilibrées sur toute la largeur centrée */
  .flex { display: flex !important; }
  .justify-between {
    justify-content: space-between !important;
    align-items: baseline !important;
    gap: 6px !important;
    text-align: left !important;
  }
  .justify-between > *:last-child {
    text-align: right !important;
    flex-shrink: 0 !important;
  }
  .justify-center { justify-content: center !important; }
  .items-center { align-items: center !important; }
  .items-start { align-items: flex-start !important; }
  .flex-col { flex-direction: column !important; }
  .text-right { text-align: right !important; }
  .text-left { text-align: left !important; }
  .uppercase { text-transform: uppercase !important; }
  .truncate {
    overflow: visible !important;
    text-overflow: clip !important;
    white-space: normal !important;
    max-width: none !important;
  }

  /* Séparateurs francs et bien lisibles */
  .border-b { border-bottom: 1.5px solid #000000 !important; }
  .border-t { border-top: 1.5px solid #000000 !important; }
  .border-dashed { border-style: dashed !important; }

  /* Espacements aérés */
  .space-y-0\\.5 > * + * { margin-top: 3px !important; }
  .space-y-1 > * + * { margin-top: 5px !important; }
  .space-y-1\\.5 > * + * { margin-top: 7px !important; }
  .space-y-2 > * + * { margin-top: 9px !important; }
  .space-y-3 > * + * { margin-top: 12px !important; }
  .py-0\\.5 { padding-top: 2px !important; padding-bottom: 2px !important; }
  .py-1 { padding-top: 4px !important; padding-bottom: 4px !important; }
  .py-2 { padding-top: 8px !important; padding-bottom: 8px !important; }
  .pb-2 { padding-bottom: 8px !important; }
  .pt-1 { padding-top: 5px !important; }
  .w-full { width: 100% !important; }

  /* Fonds pastel neutralisés pour ne pas salir le papier thermique */
  .bg-stone-50,
  .bg-stone-100,
  .bg-amber-50,
  .bg-emerald-50,
  .bg-emerald-100 {
    background-color: #ffffff !important;
  }

  img, svg {
    margin-left: auto !important;
    margin-right: auto !important;
  }

  img {
    max-width: 70% !important;
    height: auto !important;
    filter: grayscale(100%) contrast(220%) !important;
    margin-bottom: 6px !important;
    display: block !important;
  }

  /* Masquer boutons ou éléments non imprimables */
  .no-print, .print\\:hidden {
    display: none !important;
  }
`;
};

export const UNIFIED_THERMAL_CSS = buildThermalCss('80mm');

/**
 * Retire toute règle @page de la feuille hôte lors du clonage dans l'iframe thermique
 */
function stripHostAtPageRules(cssText: string): string {
  return cssText.replace(/@page\b[^{]*\{[^}]*\}/gi, '');
}

let lastThermalPrintAt = 0;

/**
 * Lance l'impression isolée via une iframe dédiée avec police agrandie, contraste pur et centrage 80mm/58mm
 * Garantie 1 seule et unique copie / page dans Chrome.
 */
export function printThermalTicket(
  content: HTMLElement | string,
  rollWidth: '80mm' | '58mm' = '80mm',
  title: string = 'Ticket de Caisse'
) {
  const now = Date.now();
  if (now - lastThermalPrintAt < 600) return;
  lastThermalPrintAt = now;

  const htmlContent = typeof content === 'string' ? content : content.outerHTML;
  const thermalCss = buildThermalCss(rollWidth);

  // 1. Impression via iframe isolée avec style thermique prioritaire
  try {
    const frameId = 'thermal-print-isolation-frame';
    const existingFrame = document.getElementById(frameId);
    if (existingFrame) {
      existingFrame.remove();
    }

    const paperWidth = rollWidth === '58mm' ? '58mm' : '80mm';
    const frame = document.createElement('iframe');
    frame.id = frameId;
    frame.setAttribute('aria-hidden', 'true');
    frame.style.position = 'fixed';
    frame.style.left = '-10000px';
    frame.style.top = '0';
    frame.style.width = paperWidth;
    frame.style.height = '10px';
    frame.style.border = 'none';
    frame.style.opacity = '0';
    frame.style.pointerEvents = 'none';
    frame.style.zIndex = '-9999';
    document.body.appendChild(frame);

    const frameWin = frame.contentWindow;
    const frameDoc = frameWin?.document;
    if (!frameWin || !frameDoc) {
      fallbackPrintDirect(content, rollWidth);
      return;
    }

    const safeTitle = title.replace(/[<>"']/g, '');

    frameDoc.open();
    frameDoc.write(`<!DOCTYPE html>
<html lang="fr">
  <head>
    <meta charset="utf-8">
    <base href="${window.location.href}" />
    <title>${safeTitle}</title>
  </head>
  <body>
    <div class="ticket-container">
      ${htmlContent}
    </div>
  </body>
</html>`);
    frameDoc.close();

    // Copier les styles de la page hôte (sans @page A4 ni styles d'impression dynamiques)
    try {
      const excludedIds = new Set([
        'a4-single-print-style',
        'hotelia-global-print-style',
        'hotelia-print-style',
        'dynamic-partial-pay-style',
        'dynamic-pos-print-style',
        'global-thermal-print-style'
      ]);
      const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'));
      styles.forEach((s) => {
        if (s.id && excludedIds.has(s.id)) return;
        try {
          if (s.tagName === 'STYLE') {
            const cleaned = stripHostAtPageRules(s.textContent || '');
            if (!cleaned.trim()) return;
            const styleClone = frameDoc.createElement('style');
            styleClone.textContent = cleaned;
            frameDoc.head.appendChild(styleClone);
          } else {
            frameDoc.head.appendChild(s.cloneNode(true));
          }
        } catch {
          // Ignore stylesheet clone errors
        }
      });
    } catch {
      // Ignore
    }

    // Réappliquer la feuille thermique en TOUT DERNIER pour garantir police, taille et centrage 80mm/58mm
    const finalThermalStyle = frameDoc.createElement('style');
    finalThermalStyle.id = 'final-thermal-style';
    finalThermalStyle.textContent = thermalCss;
    frameDoc.head.appendChild(finalThermalStyle);

    // Retirer tout style inline `width`/`font-size` et toute classe `hidden` sur le nœud racine cloné
    const rootNode = frameDoc.querySelector('.ticket-container > *') as HTMLElement | null;
    if (rootNode) {
      rootNode.classList.remove('hidden', 'overflow-y-auto', 'overflow-auto', 'max-h-80', 'max-h-96');
      rootNode.style.removeProperty('width');
      rootNode.style.removeProperty('max-width');
      rootNode.style.removeProperty('font-size');
      rootNode.style.removeProperty('padding');
      rootNode.style.removeProperty('margin');
      rootNode.style.setProperty('display', 'block', 'important');
    }

    const cleanup = () => {
      frame.remove();
    };
    frameWin.addEventListener('afterprint', cleanup, { once: true });

    // Déclenchement temporisé pour garantir le chargement des styles et polices
    setTimeout(() => {
      try {
        frameWin.focus();
        frameWin.print();
      } catch (err) {
        console.warn('Impression iframe impossible, bascule vers impression directe :', err);
        cleanup();
        fallbackPrintDirect(content, rollWidth);
      }
    }, 250);
  } catch (e) {
    console.error('Erreur lancement impression thermique:', e);
    fallbackPrintDirect(content, rollWidth);
  }
}

/**
 * Fallback direct via conteneur dédié sur document.body
 * Masque tout le contenu sauf ce conteneur, parfaitement centré sur 80mm/58mm
 */
export function fallbackPrintDirect(content: HTMLElement | string, rollWidth: '80mm' | '58mm' = '80mm') {
  const containerId = 'global-thermal-print-target';
  const styleId = 'global-thermal-print-style';
  const paperWidth = rollWidth === '58mm' ? '58mm' : '80mm';
  const contentWidth = rollWidth === '58mm' ? '50mm' : '72mm';
  const baseFontSize = rollWidth === '58mm' ? '12px' : '14px';

  // Nettoyage préalable
  document.getElementById(containerId)?.remove();
  document.getElementById(styleId)?.remove();

  // Création du conteneur d'impression dédié
  const container = document.createElement('div');
  container.id = containerId;
  const inner = document.createElement('div');
  inner.className = 'ticket-container';
  if (typeof content === 'string') {
    inner.innerHTML = content;
  } else {
    const cloned = content.cloneNode(true) as HTMLElement;
    cloned.classList.remove('hidden', 'overflow-y-auto', 'overflow-auto', 'max-h-80', 'max-h-96');
    cloned.style.setProperty('display', 'block', 'important');
    inner.appendChild(cloned);
  }
  container.appendChild(inner);
  document.body.appendChild(container);

  // Injection du style print d'isolation
  const printStyle = document.createElement('style');
  printStyle.id = styleId;
  printStyle.textContent = `
    @media screen {
      #${containerId} {
        display: none !important;
      }
    }
    @media print {
      @page {
        margin: 0;
        size: ${paperWidth} auto;
      }

      html, body {
        width: ${paperWidth} !important;
        margin: 0 auto !important;
        padding: 0 !important;
        background: #ffffff !important;
        color: #000000 !important;
      }

      body > *:not(#${containerId}) {
        display: none !important;
      }

      #${containerId} {
        display: block !important;
        position: static !important;
        width: ${paperWidth} !important;
        max-width: ${paperWidth} !important;
        margin: 0 auto !important;
        padding: 3mm 0 6mm 0 !important;
        font-family: 'Segoe UI', 'Roboto', 'Arial', 'Helvetica Neue', 'Liberation Sans', sans-serif !important;
        font-size: ${baseFontSize} !important;
        font-weight: 700 !important;
        line-height: 1.42 !important;
        color: #000000 !important;
        background: #ffffff !important;
        text-align: center !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      #${containerId} .ticket-container {
        width: ${contentWidth} !important;
        max-width: ${contentWidth} !important;
        margin: 0 auto !important;
        padding: 0 !important;
        font-weight: 700 !important;
      }

      #${containerId} * {
        font-family: 'Segoe UI', 'Roboto', 'Arial', 'Helvetica Neue', 'Liberation Sans', sans-serif !important;
        font-variant-numeric: tabular-nums !important;
        font-weight: 700 !important;
        color: #000000 !important;
        border-color: #000000 !important;
      }

      #${containerId} .font-bold,
      #${containerId} .font-extrabold,
      #${containerId} strong,
      #${containerId} b {
        font-weight: 800 !important;
      }

      #${containerId} .center,
      #${containerId} .ticket-header,
      #${containerId} .ticket-footer,
      #${containerId} .total-section {
        text-align: center !important;
      }
    }
  `;
  document.head.appendChild(printStyle);

  const cleanup = () => {
    try {
      document.getElementById(containerId)?.remove();
      document.getElementById(styleId)?.remove();
    } catch {}
  };

  window.addEventListener('afterprint', cleanup, { once: true });

  setTimeout(() => {
    window.print();
  }, 100);
}

/**
 * Génère et télécharge un fichier PDF vectoriel 80mm continu haute précision
 */
export function downloadThermalReceiptPdf(data: ThermalReceiptData, filename?: string) {
  const rollWidth = data.rollWidth === '58mm' ? 58 : 80;
  const itemsCount = data.items?.length || 1;

  // Calcul dynamique de la hauteur du rouleau
  let baseHeight = 104 + itemsCount * 10.5;
  if (data.discount && data.discount > 0) baseHeight += 5.5;
  if (data.depositDeducted && data.depositDeducted > 0) baseHeight += 5.5;
  if (data.changeReturned && data.changeReturned > 0) baseHeight += 5.5;
  if (data.remainingDue && data.remainingDue > 0) baseHeight += 5.5;
  const totalHeightMm = Math.max(145, baseHeight + 28);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [rollWidth, totalHeightMm]
  });

  const is58 = rollWidth === 58;
  const centerX = rollWidth / 2;
  const marginX = 4;
  const rightX = rollWidth - marginX;
  const contentWidth = rollWidth - marginX * 2;
  const bodySize = is58 ? 8 : 9;
  const smallSize = is58 ? 7.5 : 8.5;
  const titleSize = is58 ? 10 : 11.5;
  const totalSize = is58 ? 10.5 : 12;

  doc.setTextColor(0, 0, 0);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.35);

  // 1. En-tête Hôtel & Établissement (centré)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(titleSize);
  const hotelLines = doc.splitTextToSize(
    (data.hotelName || 'HÔTEL REFUGE BANANERAIE DE BONGOUANOU').toUpperCase(),
    contentWidth
  );
  let y = 8;
  hotelLines.forEach((line: string) => {
    doc.text(line, centerX, y, { align: 'center' });
    y += 4.6;
  });

  // Utiliser 'bold' sur tout le ticket PDF thermique pour une impression nette sur rouleau 80mm
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(smallSize);
  doc.text(data.subtitle || 'RESTAURANT & BAR LOUNGE', centerX, y, { align: 'center' });
  y += 4;
  const addrLines = doc.splitTextToSize(data.address || "Bongouanou, Côte d'Ivoire", contentWidth);
  addrLines.forEach((line: string) => {
    doc.text(line, centerX, y, { align: 'center' });
    y += 3.8;
  });
  doc.setFont('helvetica', 'bold');
  doc.text(`Tél: ${data.phone || '+225 07 00 00 00'}`, centerX, y, { align: 'center' });
  y += 3.5;

  // Ligne pointillée
  doc.setLineDashPattern([1.2, 1], 0);
  doc.line(marginX, y, rightX, y);
  doc.setLineDashPattern([], 0);
  y += 4.5;

  // 2. Titre & Références Ticket
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(is58 ? 9 : 10);
  doc.text(data.ticketTitle || 'TICKET POINT DE VENTE', centerX, y, { align: 'center' });
  y += 5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(bodySize);

  if (data.ticketNumber) {
    doc.text(`N° Commande / Ticket : ${data.ticketNumber}`, marginX, y);
    y += 4.5;
  }
  if (data.tableNumber) {
    doc.text(`Table : Table ${data.tableNumber}`, marginX, y);
    y += 4.5;
  }
  if (data.dateStr) {
    doc.text(`Date : ${data.dateStr}${data.timeStr ? ` à ${data.timeStr}` : ''}`, marginX, y);
    y += 4.5;
  }
  if (data.cashierName) {
    doc.text(`Serveur / Caisse : ${data.cashierName}`, marginX, y);
    y += 4.5;
  }
  if (data.customerName) {
    doc.setFont('helvetica', 'bold');
    const clientLine = doc.splitTextToSize(
      `Client : ${data.customerName}${data.roomNumber ? ` (Ch. ${data.roomNumber})` : ''}`,
      contentWidth
    );
    clientLine.forEach((line: string) => {
      doc.text(line, marginX, y);
      y += 4.3;
    });
  }

  // 3. Tableau des Articles
  doc.line(marginX, y, rightX, y);
  y += 4;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(bodySize);
  doc.text('ARTICLE', marginX, y);
  doc.text('TOTAL', rightX, y, { align: 'right' });
  y += 2.2;
  doc.line(marginX, y, rightX, y);
  y += 4.5;

  (data.items || []).forEach((it) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(bodySize);
    const nameLine = `${it.qty}x ${it.name}`.slice(0, is58 ? 20 : 28);
    doc.text(nameLine, marginX, y);
    doc.text(`${it.total.toLocaleString('fr-FR')} FCFA`, rightX, y, { align: 'right' });
    y += 3.8;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(smallSize);
    doc.text(`PU: ${it.unitPrice.toLocaleString('fr-FR')} FCFA`, marginX + 2, y);
    y += 4.6;
  });

  // 4. Totaux & Déductions
  doc.setLineDashPattern([1.2, 1], 0);
  doc.line(marginX, y, rightX, y);
  doc.setLineDashPattern([], 0);
  y += 4.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(bodySize);

  if (data.subtotal !== undefined) {
    doc.text('Total Brut Articles :', marginX, y);
    doc.text(`${data.subtotal.toLocaleString('fr-FR')} FCFA`, rightX, y, { align: 'right' });
    y += 4.5;
  }

  if (data.discount && data.discount > 0) {
    doc.setFont('helvetica', 'bold');
    doc.text('Remise Accordée :', marginX, y);
    doc.text(`-${data.discount.toLocaleString('fr-FR')} FCFA`, rightX, y, { align: 'right' });
    y += 4.5;
  }

  if (data.depositDeducted && data.depositDeducted > 0) {
    doc.setFont('helvetica', 'bold');
    doc.text('Acompte Déduit :', marginX, y);
    doc.text(`-${data.depositDeducted.toLocaleString('fr-FR')} FCFA`, rightX, y, { align: 'right' });
    y += 4.5;
  }

  doc.text('Taxe de Séjour (0%) :', marginX, y);
  doc.text('0 FCFA', rightX, y, { align: 'right' });
  y += 4.5;

  // Ligne de total net
  doc.setLineWidth(0.5);
  doc.line(marginX, y, rightX, y);
  doc.setLineWidth(0.35);
  y += 5.2;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(totalSize);
  doc.text('NET À PAYER :', marginX, y);
  doc.text(`${data.totalNet.toLocaleString('fr-FR')} FCFA`, rightX, y, { align: 'right' });
  y += 5.8;

  // 5. Règlements
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(bodySize);
  if (data.paymentMethod) {
    doc.text(`Règlement : ${data.paymentMethod}`, marginX, y);
    y += 4.2;
  }
  if (data.amountReceived !== undefined && data.amountReceived > 0) {
    doc.text(`Montant Reçu : ${data.amountReceived.toLocaleString('fr-FR')} FCFA`, marginX, y);
    y += 4.2;
  }
  if (data.changeReturned && data.changeReturned > 0) {
    doc.setFont('helvetica', 'bold');
    doc.text(`Monnaie Rendue : ${data.changeReturned.toLocaleString('fr-FR')} FCFA`, marginX, y);
    y += 4.2;
  }
  if (data.remainingDue && data.remainingDue > 0) {
    doc.setFont('helvetica', 'bold');
    doc.text(`Solde Restant Dû : ${data.remainingDue.toLocaleString('fr-FR')} FCFA`, marginX, y);
    y += 4.2;
  }

  // 6. Pied de Page (centré)
  y += 3;
  doc.setLineDashPattern([1.2, 1], 0);
  doc.line(marginX, y, rightX, y);
  doc.setLineDashPattern([], 0);
  y += 5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(smallSize);
  const footerLines = doc.splitTextToSize(
    data.footerMessage || 'Merci de votre visite et bon appétit !',
    contentWidth
  );
  footerLines.forEach((line: string) => {
    doc.text(line, centerX, y, { align: 'center' });
    y += 4;
  });
  doc.setFont('helvetica', 'bold');
  doc.text('Hôtel Refuge de bongouanou', centerX, y, { align: 'center' });

  const finalName = filename || `Ticket_${data.ticketNumber || 'Caisse'}_80mm.pdf`;
  doc.save(finalName);
  return finalName;
}
