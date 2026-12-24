import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Printer,
  FileDown,
  FileText,
  Receipt,
  Building2,
  Calendar,
  User,
  Clock,
  CheckCircle2,
  CreditCard,
  Percent,
  Sparkles,
  ZoomIn,
  ZoomOut,
  Maximize2
} from 'lucide-react';
import { PosSale } from '../../types.ts';
import { useHotelData } from '../../context/HotelDataContext.tsx';
import { useHotelSettings } from '../../context/SettingsContext.tsx';
import { printThermalTicket } from '../../utils/thermalPrinter.ts';
import { printSingleA4Element } from '../../utils/a4Printer.ts';
import { jsPDF } from 'jspdf';

interface PosInvoiceModalProps {
  sale: PosSale;
  onClose: () => void;
  onConfirmSale?: () => void;
  initialFormat?: 'thermal' | 'a4';
}

export const PosInvoiceModal: React.FC<PosInvoiceModalProps> = ({
  sale,
  onClose,
  onConfirmSale,
  initialFormat = 'thermal'
}) => {
  const { thermalPrinterConfig } = useHotelData();
  const { settings } = useHotelSettings();
  const [activeFormat, setActiveFormat] = useState<'thermal' | 'a4'>(initialFormat);
  const [activePrintFormat, setActivePrintFormat] = useState<'thermal' | 'a4'>(initialFormat);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [printSuccessAlert, setPrintSuccessAlert] = useState<string | null>(null);
  const [previewZoom, setPreviewZoom] = useState<number>(100);

  const formatPrice = (amount: number) => {
    return `${amount.toLocaleString('fr-FR')} ${settings.currency}`;
  };

  const isProvisional = sale.id === 'provisional-preview' || sale.numeroTicket.startsWith('PROV-');
  const montantVerseEffectif = sale.montantVerse !== undefined
    ? sale.montantVerse
    : Math.max(sale.montantEncaisse, sale.totalGlobal > 0 && sale.resteAPayer === 0 ? sale.totalGlobal : sale.montantEncaisse);
  const monnaieRendue = sale.monnaieRendue !== undefined
    ? sale.monnaieRendue
    : Math.max(0, montantVerseEffectif - sale.totalGlobal);
  const netEncaisseCaisse = sale.montantEncaisse > 0 ? Math.min(sale.montantEncaisse, sale.totalGlobal) : Math.min(montantVerseEffectif, sale.totalGlobal);

  // 1. Impression ultra-fiable : thermique 80mm via flux dédié ou A4
  const handlePrint = (formatToPrint: 'thermal' | 'a4' = activeFormat) => {
    setActivePrintFormat(formatToPrint);
    setActiveFormat(formatToPrint);

    const rollWidth = (thermalPrinterConfig.largeurPapier === '58mm' || thermalPrinterConfig.width === '58mm') ? '58mm' : '80mm';

    if (formatToPrint === 'thermal') {
      const el = document.getElementById('pos-thermal-ticket-screen') || document.getElementById('pos-print-portal-root');
      if (el) {
        printThermalTicket(el, rollWidth);
        setPrintSuccessAlert(`Ticket de caisse thermique #${sale.numeroTicket} envoyé à l'imprimante (${rollWidth}).`);
        setTimeout(() => setPrintSuccessAlert(null), 4000);
        return;
      }
    }

    // Attendre le rendu A4 dans le portail puis imprimer strictement sur 1 seule page A4
    setTimeout(() => {
      const portalRoot = document.getElementById('pos-print-portal-root');
      const a4Node = (portalRoot?.firstElementChild as HTMLElement | null) || portalRoot;
      if (a4Node) {
        const printed = printSingleA4Element(a4Node, {
          title: `Facture_POS_${sale.numeroTicket}`,
          marginMm: 8,
          fitSinglePage: true
        });
        if (printed) {
          setPrintSuccessAlert(`Facture A4 #${sale.numeroTicket} envoyée à l'imprimante.`);
          setTimeout(() => setPrintSuccessAlert(null), 4000);
        }
      }
    }, 100);
  };

  // 2. Génération et téléchargement PDF via jsPDF (Thermique 80mm ou A4 Facture)
  const handleExportPdf = () => {
    try {
      setIsGeneratingPdf(true);

      // --- FORMAT 1 : TICKET THERMIQUE 80MM CONTINU ---
      if (activeFormat === 'thermal') {
        const rollWidth = (thermalPrinterConfig.largeurPapier === '58mm' || thermalPrinterConfig.width === '58mm') ? 58 : 80;
        let baseHeight = 90 + (sale.items?.length || 1) * 9;
        if (sale.remise > 0) baseHeight += 5;
        if (monnaieRendue > 0) baseHeight += 5;
        if (sale.resteAPayer > 0) baseHeight += 5;
        const estimatedHeight = Math.max(135, baseHeight + 25);

        const doc = new jsPDF({
          orientation: 'portrait',
          unit: 'mm',
          format: [rollWidth, estimatedHeight]
        });

        const centerX = rollWidth / 2;
        const marginX = 4;
        const rightX = rollWidth - marginX;

        // En-tête
        doc.setFont('courier', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(0, 0, 0);
        doc.text(settings.appName || 'HÔTEL REFUGE BANANERAIE DE BONGOUANOU', centerX, 8, { align: 'center' });

        doc.setFont('courier', 'normal');
        doc.setFontSize(7.5);
        doc.text('RESTAURANT & BAR LOUNGE', centerX, 12, { align: 'center' });
        doc.text(settings.address || "Bongouanou, Côte d'Ivoire", centerX, 16, { align: 'center' });
        doc.text(`Tél: ${settings.phone || '+225 07 00 00 00'}`, centerX, 20, { align: 'center' });

        // Ligne de séparation
        doc.setLineDashPattern([1, 1], 0);
        doc.line(marginX, 23, rightX, 23);
        doc.setLineDashPattern([], 0);

        // Informations Ticket
        doc.setFont('courier', 'bold');
        doc.setFontSize(8.5);
        doc.text(`TICKET POINT DE VENTE #${sale.numeroTicket}`, centerX, 27, { align: 'center' });

        doc.setFont('courier', 'normal');
        doc.setFontSize(7.5);
        doc.text(`Date : ${sale.date} à ${sale.heure}`, marginX, 32);
        doc.text(`Caisse : ${sale.serveurNom}`, marginX, 36);
        if (sale.clientNom) {
          doc.text(`Client : ${sale.clientNom}${sale.chambreNumero ? ` (Ch. ${sale.chambreNumero})` : ''}`, marginX, 40);
        }

        // Ligne d'en-tête articles
        doc.line(marginX, 43, rightX, 43);
        doc.setFont('courier', 'bold');
        doc.text('ARTICLE', marginX, 46);
        doc.text('TOTAL', rightX, 46, { align: 'right' });
        doc.line(marginX, 48, rightX, 48);

        // Liste des articles
        let y = 52;
        doc.setFont('courier', 'normal');
        sale.items.forEach((item) => {
          doc.setFont('courier', 'bold');
          doc.text(`${item.quantite}x ${item.nom}`.slice(0, 22), marginX, y);
          doc.text(formatPrice(item.totalLigne), rightX, y, { align: 'right' });
          y += 3.5;
          doc.setFont('courier', 'normal');
          doc.setFontSize(6.5);
          doc.text(`   PU: ${formatPrice(item.prixUnitaire)}`, marginX, y);
          doc.setFontSize(7.5);
          y += 4;
        });

        // Totaux
        doc.setLineDashPattern([1, 1], 0);
        doc.line(marginX, y, rightX, y);
        doc.setLineDashPattern([], 0);
        y += 4;

        doc.text('Sous-total Brut :', marginX, y);
        doc.text(formatPrice(sale.totalPartiel), rightX, y, { align: 'right' });
        y += 4;

        if (sale.remise > 0) {
          doc.text('Remise accordée :', marginX, y);
          doc.text(`-${formatPrice(sale.remise)}`, rightX, y, { align: 'right' });
          y += 4;
        }

        // Taxe de séjour / TVA 0%
        doc.text('Taxe de Séjour (0%) :', marginX, y);
        doc.text('0 FCFA', rightX, y, { align: 'right' });
        y += 4;

        doc.setFont('courier', 'bold');
        doc.setFontSize(9.5);
        doc.line(marginX, y, rightX, y);
        y += 4.5;
        doc.text('NET À PAYER :', marginX, y);
        doc.text(formatPrice(sale.totalGlobal), rightX, y, { align: 'right' });
        y += 5;

        doc.setFont('courier', 'normal');
        doc.setFontSize(7.5);
        doc.text(`Règlement : ${sale.modePaiement}`, marginX, y);
        y += 3.5;
        doc.text(`Montant Perçu : ${formatPrice(sale.montantEncaisse)}`, marginX, y);
        y += 3.5;

        if (monnaieRendue > 0) {
          doc.setFont('courier', 'bold');
          doc.text(`Monnaie Rendue : ${formatPrice(monnaieRendue)}`, marginX, y);
          doc.setFont('courier', 'normal');
          y += 3.5;
        }

        if (sale.resteAPayer > 0) {
          doc.setFont('courier', 'bold');
          doc.text(`Reste Dû : ${formatPrice(sale.resteAPayer)}`, marginX, y);
          doc.setFont('courier', 'normal');
          y += 3.5;
        }

        y += 3;
        doc.setLineDashPattern([1, 1], 0);
        doc.line(marginX, y, rightX, y);
        doc.setLineDashPattern([], 0);
        y += 5;

        doc.setFontSize(7);
        doc.text(thermalPrinterConfig.messageBas || 'Merci pour votre visite et à très bientôt !', centerX, y, { align: 'center' });
        y += 3.5;
        doc.text('Hôtel Refuge de bongouanou', centerX, y, { align: 'center' });

        const fileName = `Ticket_POS_${sale.numeroTicket}_${rollWidth}mm.pdf`;
        doc.save(fileName);

        setPrintSuccessAlert(`Ticket thermique "${fileName}" téléchargé avec succès !`);
        setTimeout(() => setPrintSuccessAlert(null), 4000);
        return;
      }

      // --- FORMAT 2 : FACTURE A4 STANDARD ---
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const goldPrimary = [197, 168, 128]; // #C5A880
      const darkSlate = [28, 27, 24]; // #1C1B18
      const grayText = [100, 100, 100];
      const lightBg = [248, 246, 242];

      // En-tête Hôtel
      doc.setFillColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      doc.rect(0, 0, 210, 38, 'F');

      doc.setTextColor(goldPrimary[0], goldPrimary[1], goldPrimary[2]);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      doc.text(settings.appName || 'HÔTEL REFUGE BANANERAIE DE BONGOUANOU', 14, 16);

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(
        `${settings.address || "Bongouanou, Région du Moronou, Côte d'Ivoire"}  •  Tél: ${settings.phone || '+225 07 00 00 00'}  •  contact@refugebananeraie-bongouanou.ci`,
        14,
        24
      );

      doc.setTextColor(goldPrimary[0], goldPrimary[1], goldPrimary[2]);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('FACTURE POINT DE VENTE & RESTAURATION', 14, 32);

      // Références Facture & Client
      let currentY = 48;

      // Cadre gauche: Info Facture
      doc.setFillColor(lightBg[0], lightBg[1], lightBg[2]);
      doc.roundedRect(14, currentY, 86, 32, 2, 2, 'F');

      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('DÉTAILS DU TICKET / FACTURE', 18, currentY + 7);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(grayText[0], grayText[1], grayText[2]);
      doc.text(`N° Facture : `, 18, currentY + 14);
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'bold');
      doc.text(`FAC-POS-${sale.numeroTicket}`, 42, currentY + 14);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(grayText[0], grayText[1], grayText[2]);
      doc.text(`Date & Heure : `, 18, currentY + 20);
      doc.setTextColor(0, 0, 0);
      doc.text(`${sale.date} à ${sale.heure}`, 42, currentY + 20);

      doc.setTextColor(grayText[0], grayText[1], grayText[2]);
      doc.text(`Serveur / Caisse : `, 18, currentY + 26);
      doc.setTextColor(0, 0, 0);
      doc.text(`${sale.serveurNom}`, 45, currentY + 26);

      // Cadre droite: Info Client
      doc.setFillColor(lightBg[0], lightBg[1], lightBg[2]);
      doc.roundedRect(110, currentY, 86, 32, 2, 2, 'F');

      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('INFORMATIONS CLIENT', 114, currentY + 7);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(grayText[0], grayText[1], grayText[2]);
      doc.text(`Client : `, 114, currentY + 14);
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'bold');
      doc.text(`${sale.clientNom}`, 130, currentY + 14);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(grayText[0], grayText[1], grayText[2]);
      doc.text(`Affectation : `, 114, currentY + 20);
      doc.setTextColor(0, 0, 0);
      doc.text(sale.chambreNumero ? `Chambre Résident ${sale.chambreNumero}` : 'Client de passage / Comptoir', 135, currentY + 20);

      doc.setTextColor(grayText[0], grayText[1], grayText[2]);
      doc.text(`Règlement : `, 114, currentY + 26);
      doc.setTextColor(0, 0, 0);
      doc.text(`${sale.modePaiement}`, 135, currentY + 26);

      // Tableau des articles
      let tableY = 90;

      doc.setFillColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      doc.rect(14, tableY, 182, 8, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text('DÉSIGNATION ARTICLE', 18, tableY + 5.5);
      doc.text('QTÉ', 110, tableY + 5.5, { align: 'center' });
      doc.text('P.U TTC', 140, tableY + 5.5, { align: 'right' });
      doc.text('TOTAL TTC', 188, tableY + 5.5, { align: 'right' });

      let lineY = tableY + 8;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(30, 30, 30);
      doc.setFontSize(8.5);

      sale.items.forEach((item, index) => {
        if (index % 2 === 1) {
          doc.setFillColor(248, 248, 248);
          doc.rect(14, lineY, 182, 7.5, 'F');
        }

        doc.text(item.nom, 18, lineY + 5);
        doc.text(String(item.quantite), 110, lineY + 5, { align: 'center' });
        doc.text(`${item.prixUnitaire.toLocaleString('fr-FR')} ${settings.currency}`, 140, lineY + 5, {
          align: 'right'
        });
        doc.setFont('helvetica', 'bold');
        doc.text(`${item.totalLigne.toLocaleString('fr-FR')} ${settings.currency}`, 188, lineY + 5, {
          align: 'right'
        });
        doc.setFont('helvetica', 'normal');

        lineY += 7.5;
      });

      doc.setDrawColor(200, 200, 200);
      doc.line(14, lineY + 2, 196, lineY + 2);

      // Bloc Récapitulatif & Totaux
      const totalBoxY = Math.max(lineY + 10, 160);

      // Notes éventuelles
      if (sale.notes) {
        doc.setFillColor(lightBg[0], lightBg[1], lightBg[2]);
        doc.roundedRect(14, totalBoxY, 95, 32, 2, 2, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
        doc.text('OBSERVATIONS / INSTRUCTIONS :', 18, totalBoxY + 6);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(grayText[0], grayText[1], grayText[2]);
        const splitNotes = doc.splitTextToSize(sale.notes, 88);
        doc.text(splitNotes, 18, totalBoxY + 12);
      }

      // Totaux financiers
      doc.setFillColor(lightBg[0], lightBg[1], lightBg[2]);
      doc.roundedRect(120, totalBoxY, 76, 44, 2, 2, 'F');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(grayText[0], grayText[1], grayText[2]);
      doc.text('Sous-Total Brut :', 124, totalBoxY + 7);
      doc.setTextColor(0, 0, 0);
      doc.text(`${sale.totalPartiel.toLocaleString('fr-FR')} ${settings.currency}`, 188, totalBoxY + 7, {
        align: 'right'
      });

      if (sale.remise > 0) {
        doc.setTextColor(200, 40, 40);
        doc.text('Remise Accordée :', 124, totalBoxY + 13);
        doc.text(`-${sale.remise.toLocaleString('fr-FR')} ${settings.currency}`, 188, totalBoxY + 13, {
          align: 'right'
        });
      }

      doc.setDrawColor(200, 200, 200);
      doc.line(124, totalBoxY + 16, 188, totalBoxY + 16);

      // Net TTC
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      doc.text('TOTAL NET TTC :', 124, totalBoxY + 23);
      doc.setTextColor(goldPrimary[0], goldPrimary[1], goldPrimary[2]);
      doc.text(`${sale.totalGlobal.toLocaleString('fr-FR')} ${settings.currency}`, 188, totalBoxY + 23, {
        align: 'right'
      });

      // Encaissement & Solde
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(0, 120, 60);
      doc.text(`Montant Perçu (${sale.modePaiement}) :`, 124, totalBoxY + 30);
      doc.text(`${sale.montantEncaisse.toLocaleString('fr-FR')} ${settings.currency}`, 188, totalBoxY + 30, { align: 'right' });

      if (monnaieRendue > 0) {
        doc.setTextColor(0, 120, 60);
        doc.setFont('helvetica', 'bold');
        doc.text('Monnaie Rendue :', 124, totalBoxY + 36);
        doc.text(`${monnaieRendue.toLocaleString('fr-FR')} ${settings.currency}`, 188, totalBoxY + 36, { align: 'right' });
      } else if (sale.resteAPayer > 0) {
        doc.setTextColor(200, 40, 40);
        doc.setFont('helvetica', 'bold');
        doc.text(sale.chambreNumero ? 'Reste Dû (Chambre) :' : 'Reste Dû / En compte :', 124, totalBoxY + 36);
        doc.text(`${sale.resteAPayer.toLocaleString('fr-FR')} ${settings.currency}`, 188, totalBoxY + 36, { align: 'right' });
      }

      // Mentions bas de page
      const footerY = 245;
      doc.setDrawColor(220, 220, 220);
      doc.line(14, footerY, 196, footerY);

      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8);
      doc.setTextColor(grayText[0], grayText[1], grayText[2]);
      doc.text(
        thermalPrinterConfig.messageBas || 'Merci pour votre confiance et à très bientôt chez HOTELIA !',
        105,
        footerY + 6,
        { align: 'center' }
      );
      doc.text('Document généré par le Système Point de Vente & Caisse Intégrée.', 105, footerY + 11, {
        align: 'center'
      });

      // Cadres signatures
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      doc.text('Signature / Visa Caisse :', 24, footerY + 22);
      doc.line(24, footerY + 35, 75, footerY + 35);

      doc.text('Signature Client :', 135, footerY + 22);
      doc.line(135, footerY + 35, 185, footerY + 35);

      const fileName = `Facture_POS_${sale.numeroTicket}.pdf`;
      doc.save(fileName);

      setPrintSuccessAlert(`Fichier PDF "${fileName}" généré et téléchargé avec succès !`);
      setTimeout(() => setPrintSuccessAlert(null), 4000);
    } catch (err) {
      console.error('Erreur lors de la génération du PDF POS:', err);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <>
      {/* ================= 1. MODALE À L'ÉCRAN (APERÇU INTERACTIF) ================= */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-xs overflow-y-auto">
        <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-4xl max-h-[95vh] flex flex-col shadow-2xl overflow-hidden my-auto">
          {/* TOP HEADER DU MODAL */}
          <div className="px-4 sm:px-6 py-3.5 bg-stone-950 border-b border-stone-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                <Receipt className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm sm:text-base font-bold text-white">
                    Facture Point de Vente #{sale.numeroTicket}
                  </h3>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-amber-500 text-stone-950">
                    {sale.chambreNumero ? `Chambre ${sale.chambreNumero}` : 'Comptoir'}
                  </span>
                </div>
                <p className="text-[11px] text-stone-400">
                  {sale.clientNom} • {sale.date} à {sale.heure} • {sale.serveurNom}
                </p>
              </div>
            </div>

            {/* SÉLECTEUR DE FORMAT & ACTIONS */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Format toggle: Thermique vs A4 */}
              <div className="bg-stone-900 p-1 rounded-xl border border-stone-800 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveFormat('thermal')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activeFormat === 'thermal'
                      ? 'bg-amber-500 text-stone-950 shadow-sm'
                      : 'text-stone-400 hover:text-white'
                  }`}
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Thermique (80mm)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveFormat('a4')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activeFormat === 'a4'
                      ? 'bg-[#C5A880] text-stone-950 shadow-sm'
                      : 'text-stone-400 hover:text-white'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Format A4</span>
                </button>
              </div>

              {/* Contrôles de Zoom de l'aperçu */}
              <div className="hidden sm:flex items-center gap-1 bg-stone-900 border border-stone-800 rounded-xl p-1 text-stone-300">
                <button
                  type="button"
                  onClick={() => setPreviewZoom((prev) => Math.max(70, prev - 15))}
                  className="p-1 hover:bg-stone-800 rounded text-stone-400 hover:text-white cursor-pointer"
                  title="Zoom arrière"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[10px] font-mono px-1 font-bold">{previewZoom}%</span>
                <button
                  type="button"
                  onClick={() => setPreviewZoom((prev) => Math.min(140, prev + 15))}
                  className="p-1 hover:bg-stone-800 rounded text-stone-400 hover:text-white cursor-pointer"
                  title="Zoom avant"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewZoom(100)}
                  className="p-1 hover:bg-stone-800 rounded text-stone-400 hover:text-white cursor-pointer"
                  title="Réinitialiser le zoom"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Export PDF */}
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={isGeneratingPdf}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
                title="Exporter et télécharger la facture POS en PDF"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>{isGeneratingPdf ? 'Génération...' : 'PDF'}</span>
              </button>

              {/* Bouton d'impression du format actif */}
              <button
                type="button"
                onClick={() => handlePrint(activeFormat)}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-stone-950 font-bold text-xs shadow-lg shadow-amber-950/30 transition-all cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>
                  {activeFormat === 'thermal' ? 'Imprimer 80mm' : 'Imprimer A4'}
                </span>
              </button>

              {/* Fermer */}
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl text-stone-400 hover:text-white hover:bg-stone-800 transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* BANNIÈRE DE VALIDATION POUR APERÇU TICKET / VALIDER ACOMPTE */}
          {isProvisional && onConfirmSale && (
            <div className="px-4 sm:px-6 py-3 bg-amber-500/15 border-b border-amber-500/30 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
                <div>
                  <div className="text-xs font-bold text-amber-300">
                    {sale.resteAPayer > 0 ? 'Aperçu Ticket & Validation Acompte' : 'Aperçu Ticket & Validation Encaissement'}
                  </div>
                  <div className="text-[11px] text-stone-400">
                    Vérifiez le ticket ci-dessous avant d'enregistrer et d'imprimer
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-1.5 rounded-xl border border-stone-700 bg-stone-900 text-stone-300 hover:text-white text-xs font-semibold transition-all cursor-pointer"
                >
                  Modifier Panier
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onConfirmSale();
                    onClose();
                  }}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-stone-950 font-bold text-xs shadow-lg shadow-amber-950/40 transition-all cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {sale.resteAPayer > 0
                      ? `Valider Acompte (${formatPrice(netEncaisseCaisse)}) • Reste: ${formatPrice(sale.resteAPayer)}`
                      : `Valider l'Encaissement Total (${formatPrice(sale.totalGlobal)})`}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* ALERTE DE SUCCÈS D'IMPRESSION OU EXPORT */}
          {printSuccessAlert && (
            <div className="px-5 py-2.5 bg-emerald-950/90 border-b border-emerald-800 text-emerald-300 text-xs flex items-center justify-between animate-in fade-in duration-150 shrink-0">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{printSuccessAlert}</span>
              </div>
              <button
                type="button"
                onClick={() => setPrintSuccessAlert(null)}
                className="text-stone-400 hover:text-white text-xs cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {/* ================= CONTENU SCROLLABLE : APERÇUS ÉCRAN ================= */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-stone-950/90 flex justify-center items-start">
            <div
              style={{
                transform: `scale(${previewZoom / 100})`,
                transformOrigin: 'top center',
                transition: 'transform 0.15s ease-out'
              }}
              className="w-full flex justify-center"
            >
              {/* ================= FORMAT 1 : TICKET THERMIQUE (80MM) ================= */}
              {activeFormat === 'thermal' && (
                <div className="w-full max-w-[340px] mx-auto flex flex-col items-center">
                  <div className="text-[11px] text-stone-300 font-semibold mb-2 flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-stone-900 border border-stone-700 text-amber-400 font-bold">
                      Rouleau {thermalPrinterConfig.largeurPapier || '80mm'}
                    </span>
                    <span>•</span>
                    <span>Aperçu Réel Ticket</span>
                  </div>

                  <div
                    id="pos-thermal-ticket-screen"
                    className="thermal-ticket-container mx-auto bg-white text-black rounded-2xl shadow-2xl p-5 text-[14px] leading-snug space-y-3 border-2 border-stone-800"
                    style={{
                      width: (thermalPrinterConfig.largeurPapier === '58mm' || thermalPrinterConfig.width === '58mm') ? '260px' : '320px',
                      maxWidth: '100%',
                      fontFamily: "'Segoe UI', 'Roboto', 'Arial', 'Helvetica Neue', 'Liberation Sans', sans-serif",
                      fontVariantNumeric: 'tabular-nums'
                    }}
                  >
                    {/* En-tête Ticket */}
                    <div className="ticket-header center border-b-2 border-dashed border-black pb-3 text-center space-y-1">
                      <div className="font-extrabold text-[15px] uppercase tracking-wide text-black leading-tight">
                        {thermalPrinterConfig.enteteHaut || 'HÔTEL REFUGE BANANERAIE DE BONGOUANOU'}
                      </div>
                      <div className="text-[12.5px] font-medium text-black">
                        {thermalPrinterConfig.adresseHotel || "Bongouanou, Région du Moronou, Côte d'Ivoire"}
                      </div>
                      <div className="text-[12.5px] font-semibold text-black">
                        Tél: {thermalPrinterConfig.telephoneHotel || '+225 07 00 00 00'}
                      </div>
                      <div className="mt-2 text-[13.5px] font-extrabold text-black border-y-2 border-black py-1 uppercase">
                        TICKET POINT DE VENTE #{sale.numeroTicket}
                      </div>
                      <div className="text-[12.5px] font-medium text-black mt-1">
                        Date: {sale.date} à {sale.heure}
                      </div>
                      <div className="text-[12.5px] font-medium text-black">Caisse/Serveur: {sale.serveurNom}</div>
                      <div className="text-[13.5px] text-black font-bold mt-1 border border-black py-1 px-2 rounded">
                        Client: {sale.clientNom}
                        {sale.chambreNumero && ` (Chambre ${sale.chambreNumero})`}
                      </div>
                    </div>

                    {/* Articles */}
                    <div className="space-y-2 py-1 border-b-2 border-dashed border-black">
                      <div className="flex justify-between text-[13px] font-extrabold text-black pb-1 border-b border-black">
                        <span>ARTICLE</span>
                        <span>TOTAL</span>
                      </div>
                      {sale.items.map((it, idx) => (
                        <div key={idx} className="flex justify-between items-start gap-2 text-[13.5px] leading-snug text-black">
                          <div className="break-words min-w-0 flex-1 text-left">
                            <span className="font-extrabold">{it.quantite}x</span> <span className="font-semibold">{it.nom}</span>
                            <span className="block text-[12px] font-medium text-black">
                              PU: {formatPrice(it.prixUnitaire)}
                            </span>
                          </div>
                          <div className="font-extrabold whitespace-nowrap text-right pt-0.5 text-black">
                            {formatPrice(it.totalLigne)}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Totaux & Règlements */}
                    <div className="total-section space-y-1.5 text-[13.5px] border-b-2 border-dashed border-black pb-3 text-black">
                      <div className="flex justify-between font-semibold">
                        <span>Total Brut :</span>
                        <span>{formatPrice(sale.totalPartiel)}</span>
                      </div>
                      {sale.remise > 0 && (
                        <div className="flex justify-between font-bold">
                          <span>Remise accordée :</span>
                          <span>-{formatPrice(sale.remise)}</span>
                        </div>
                      )}
                      <div className="flex justify-between font-extrabold text-[16px] pt-2 border-t-2 border-black text-black">
                        <span>TOTAL NET TTC :</span>
                        <span>{formatPrice(sale.totalGlobal)}</span>
                      </div>
                      <div className="flex justify-between text-[13px] pt-1">
                        <span className="font-semibold">Mode Règlement :</span>
                        <span className="font-extrabold uppercase text-black">{sale.modePaiement}</span>
                      </div>
                      <div className="flex justify-between text-[13px]">
                        <span className="font-semibold">Espèces Reçues / Versé :</span>
                        <span className="font-extrabold text-black">{formatPrice(montantVerseEffectif)}</span>
                      </div>

                      {monnaieRendue > 0 && (
                        <div className="flex justify-between text-[13.5px] font-extrabold text-black border border-black px-2 py-1 rounded">
                          <span>Monnaie Rendue :</span>
                          <span>{formatPrice(monnaieRendue)}</span>
                        </div>
                      )}

                      <div className="flex justify-between text-[13.5px] font-extrabold text-black pt-0.5">
                        <span>Net Encaissé :</span>
                        <span>{formatPrice(netEncaisseCaisse)}</span>
                      </div>

                      {sale.resteAPayer > 0 && (
                        <div className="flex justify-between text-[13.5px] font-extrabold text-black border-2 border-black px-2 py-1 rounded">
                          <span>
                            {sale.chambreNumero ? `Reste (Chambre ${sale.chambreNumero}) :` : 'Reste Dû (Acompte) :'}
                          </span>
                          <span>{formatPrice(sale.resteAPayer)}</span>
                        </div>
                      )}
                    </div>

                    {/* Pied de ticket */}
                    <div className="ticket-footer center text-[12.5px] text-black pt-1 space-y-1 text-center">
                      <p className="font-bold text-black">
                        {thermalPrinterConfig.messageBas || 'Merci de votre visite et à très bientôt !'}
                      </p>
                      <p className="font-semibold text-black">Hôtel Refuge de bongouanou</p>
                    </div>
                  </div>

                  {/* Boutons d'action rapides sous le ticket */}
                  <div className="w-full mt-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handlePrint('thermal')}
                      className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs transition-all cursor-pointer shadow-lg shadow-amber-500/20"
                    >
                      <Printer className="w-4 h-4" />
                      <span>Imprimer Ticket Thermique</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportPdf}
                      className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-all cursor-pointer shadow-md"
                    >
                      <FileDown className="w-4 h-4" />
                      <span>PDF</span>
                    </button>
                  </div>
                </div>
              )}

              {/* ================= FORMAT 2 : FACTURE A4 RESTAURANT & BAR ================= */}
              {activeFormat === 'a4' && (
                <div className="w-full max-w-3xl">
                  <div className="bg-white text-stone-950 rounded-2xl shadow-2xl p-8 sm:p-10 font-sans border border-stone-300 space-y-6">
                    {/* 1. En-tête A4 */}
                    <div className="flex flex-wrap items-start justify-between gap-6 pb-6 border-b-2 border-stone-900">
                      <div>
                        <div className="flex items-center gap-2 text-amber-700 mb-1">
                          <Sparkles className="w-5 h-5 text-[#C5A880]" />
                          <span className="text-xs font-mono font-bold tracking-widest uppercase">
                            Établissement Hôtelier &amp; Restauration
                          </span>
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-serif font-black tracking-tight text-stone-950">
                          {settings.appName || 'HOTELIA RESORT & SPA'}
                        </h1>
                        <p className="text-xs text-stone-600 mt-1 max-w-md">
                          {settings.address || 'Boulevard Lagunaire, Cocody, Abidjan'} • Tél :{' '}
                          {settings.phone || '+225 07 00 00 00'}
                        </p>
                        <p className="text-xs text-stone-600">
                          Email : {settings.email || 'contact@hotelia.ci'} • N° Contribuable : 0419823-A
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="inline-block px-3 py-1 rounded-full text-xs font-mono font-bold bg-amber-500/20 text-amber-900 border border-amber-500/40">
                          FACTURE POINT DE VENTE
                        </span>
                        <div className="text-lg font-mono font-black text-stone-950 mt-1">
                          FAC-POS-{sale.numeroTicket}
                        </div>
                        <div className="text-xs text-stone-500 mt-0.5">
                          Émise le {sale.date} à {sale.heure}
                        </div>
                        <div className="text-xs font-semibold text-stone-700">
                          Opérateur Caisse : {sale.serveurNom}
                        </div>
                      </div>
                    </div>

                    {/* 2. Client & Règlements */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-stone-50 p-4 rounded-xl border border-stone-200 text-xs">
                      <div>
                        <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block mb-1">
                          Bénéficiaire / Client
                        </span>
                        <div className="font-bold text-sm text-stone-900">{sale.clientNom}</div>
                        <div className="text-stone-600 mt-0.5">
                          {sale.chambreNumero ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                              Chambre Résident #{sale.chambreNumero}
                            </span>
                          ) : (
                            <span className="text-stone-500">Client de passage / Comptoir</span>
                          )}
                        </div>
                      </div>

                      <div className="sm:text-right">
                        <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block mb-1">
                          Règlement &amp; Statut
                        </span>
                        <div className="font-bold text-stone-900 uppercase">{sale.modePaiement}</div>
                        <div className="mt-0.5">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold font-mono ${
                              sale.resteAPayer === 0
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {sale.resteAPayer === 0 ? 'PAYÉ / SOLDÉ' : 'SOLDE RESTANT DÛ'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 3. Tableau des articles */}
                    <div className="border border-stone-200 rounded-xl overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-stone-900 text-white text-[11px] uppercase font-mono">
                          <tr>
                            <th className="p-3">Désignation</th>
                            <th className="p-3 text-center">Quantité</th>
                            <th className="p-3 text-right">Prix Unitaire</th>
                            <th className="p-3 text-right">Total Ligne</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-200">
                          {sale.items.map((it, idx) => (
                            <tr key={idx} className="hover:bg-stone-50/80">
                              <td className="p-3 font-semibold text-stone-900">{it.nom}</td>
                              <td className="p-3 text-center font-mono font-bold text-stone-700">
                                {it.quantite}
                              </td>
                              <td className="p-3 text-right font-mono text-stone-600">
                                {formatPrice(it.prixUnitaire)}
                              </td>
                              <td className="p-3 text-right font-mono font-bold text-stone-950">
                                {formatPrice(it.totalLigne)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* 4. Totaux & Règlements */}
                    <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pt-2">
                      <div className="text-xs text-stone-500 max-w-sm">
                        {sale.notes && (
                          <div className="p-3 rounded-xl bg-amber-50/50 border border-amber-200 text-stone-700">
                            <span className="font-bold text-amber-900 block mb-0.5">Notes internes :</span>
                            <p>{sale.notes}</p>
                          </div>
                        )}
                      </div>

                      <div className="w-full sm:w-72 bg-stone-50 border border-stone-200 rounded-xl p-4 space-y-2 text-xs">
                        <div className="flex justify-between items-center text-stone-600">
                          <span>Total Brut :</span>
                          <span className="font-mono font-semibold">{formatPrice(sale.totalPartiel)}</span>
                        </div>

                        {sale.remise > 0 && (
                          <div className="flex justify-between items-center text-rose-600 font-semibold">
                            <span>Remise accordée :</span>
                            <span className="font-mono">-{formatPrice(sale.remise)}</span>
                          </div>
                        )}

                        <div className="flex justify-between items-center text-stone-500 text-[11px]">
                          <span>TVA :</span>
                          <span className="font-mono">Inclus (0%)</span>
                        </div>

                        <div className="flex justify-between items-center pt-2 border-t-2 border-stone-300 text-sm font-black text-stone-950">
                          <span>NET À PAYER :</span>
                          <span className="font-mono text-base text-amber-700">
                            {formatPrice(sale.totalGlobal)}
                          </span>
                        </div>

                        <div className="flex justify-between items-center pt-1 text-stone-700">
                          <span>Espèces Versées / Perçu :</span>
                          <span className="font-mono font-bold text-stone-900">{formatPrice(montantVerseEffectif)}</span>
                        </div>

                        {monnaieRendue > 0 && (
                          <div className="flex justify-between items-center pt-1 text-emerald-800 font-bold bg-emerald-50 p-1.5 rounded">
                            <span>Monnaie Rendue en Espèces :</span>
                            <span className="font-mono">{formatPrice(monnaieRendue)}</span>
                          </div>
                        )}

                        <div className="flex justify-between items-center pt-1 text-emerald-800 font-bold border-t border-stone-200">
                          <span>Net Encaissé en Caisse :</span>
                          <span className="font-mono">{formatPrice(netEncaisseCaisse)}</span>
                        </div>

                        {sale.resteAPayer > 0 && (
                          <div className="flex justify-between items-center pt-1 text-rose-700 font-bold bg-rose-50 p-1.5 rounded">
                            <span>
                              {sale.chambreNumero ? `Reste (Chambre ${sale.chambreNumero}) :` : 'Reste Dû (Acompte) :'}
                            </span>
                            <span className="font-mono">{formatPrice(sale.resteAPayer)}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* 5. Signatures */}
                    <div className="grid grid-cols-2 gap-8 pt-8 border-t border-stone-200 text-xs text-stone-600">
                      <div className="text-center">
                        <p className="font-semibold text-stone-800 mb-10">Visa &amp; Signature Caisse</p>
                        <div className="border-t border-stone-400 mx-auto w-40"></div>
                      </div>
                      <div className="text-center">
                        <p className="font-semibold text-stone-800 mb-10">Signature Client</p>
                        <div className="border-t border-stone-400 mx-auto w-40"></div>
                      </div>
                    </div>
                  </div>

                  {/* Boutons d'action rapides sous la facture A4 */}
                  <div className="w-full mt-4 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => handlePrint('a4')}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-stone-950 font-bold text-xs transition-all cursor-pointer shadow-lg"
                    >
                      <Printer className="w-4 h-4" />
                      <span>Imprimer la Facture A4</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportPdf}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-all cursor-pointer shadow-md"
                    >
                      <FileDown className="w-4 h-4" />
                      <span>Télécharger en PDF</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ================= 2. PORTAIL D'IMPRESSION DÉDIÉ (MONTÉ DIRECTEMENT SUR BODY) ================= */}
      {/* Ce conteneur est rendu hors de la modale dans document.body pour supprimer 100% des pages blanches et clippings */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div id="pos-print-portal-root">
            {activePrintFormat === 'thermal' ? (
              /* --- REÇU THERMIQUE POUR IMPRIMANTE DE CAISSE (80MM / 58MM) --- */
              <div
                className="thermal-ticket-container"
                style={{
                  width: (thermalPrinterConfig.largeurPapier === '58mm' || thermalPrinterConfig.width === '58mm') ? '50mm' : '72mm',
                  margin: '0 auto',
                  padding: '3mm 0',
                  fontFamily: "'Segoe UI', 'Roboto', 'Arial', 'Helvetica Neue', 'Liberation Sans', sans-serif",
                  fontVariantNumeric: 'tabular-nums',
                  fontSize: (thermalPrinterConfig.largeurPapier === '58mm' || thermalPrinterConfig.width === '58mm') ? '12px' : '14px',
                  fontWeight: 700,
                  lineHeight: 1.4,
                  textAlign: 'left',
                  color: '#000000',
                  background: '#ffffff'
                }}
              >
                {/* En-tête Ticket */}
                <div className="ticket-header center" style={{ textAlign: 'center', borderBottom: '1.5px dashed #000', paddingBottom: '8px', marginBottom: '8px' }}>
                  <div style={{ fontWeight: 800, fontSize: '15px', textTransform: 'uppercase' }}>
                    {thermalPrinterConfig.enteteHaut || 'HÔTEL REFUGE BANANERAIE DE BONGOUANOU'}
                  </div>
                  <div style={{ fontSize: '12.5px', fontWeight: 700 }}>{thermalPrinterConfig.adresseHotel || "Bongouanou, Côte d'Ivoire"}</div>
                  <div style={{ fontSize: '12.5px', fontWeight: 700 }}>Tél: {thermalPrinterConfig.telephoneHotel || '+225 07 00 00 00'}</div>
                  <div style={{ marginTop: '6px', fontWeight: 800, fontSize: '13.5px', borderTop: '1.5px solid #000', borderBottom: '1.5px solid #000', padding: '4px 0' }}>
                    TICKET POINT DE VENTE #{sale.numeroTicket}
                  </div>
                  <div style={{ fontSize: '12.5px', fontWeight: 700, marginTop: '4px' }}>
                    Date: {sale.date} à {sale.heure}
                  </div>
                  <div style={{ fontSize: '12.5px', fontWeight: 700 }}>Caisse: {sale.serveurNom}</div>
                  <div style={{ fontSize: '13.5px', fontWeight: 800, marginTop: '4px' }}>
                    Client: {sale.clientNom} {sale.chambreNumero ? `(Chambre ${sale.chambreNumero})` : ''}
                  </div>
                </div>

                {/* Liste des articles */}
                <div style={{ borderBottom: '1.5px dashed #000', paddingBottom: '8px', marginBottom: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '13px', borderBottom: '1.5px solid #000', paddingBottom: '4px', marginBottom: '6px' }}>
                    <span>ARTICLE</span>
                    <span>TOTAL</span>
                  </div>
                  {sale.items.map((it, idx) => (
                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', lineHeight: 1.35, fontSize: '13.5px', fontWeight: 700 }}>
                      <div style={{ paddingRight: '6px', wordBreak: 'break-word' }}>
                        <span style={{ fontWeight: 800 }}>{it.quantite}x</span> <span style={{ fontWeight: 700 }}>{it.nom}</span>
                        <div style={{ fontSize: '12px', fontWeight: 700, color: '#000' }}>PU: {formatPrice(it.prixUnitaire)}</div>
                      </div>
                      <div style={{ fontWeight: 800, whiteSpace: 'nowrap', textAlign: 'right' }}>
                        {formatPrice(it.totalLigne)}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Totaux & Paiements */}
                <div className="total-section" style={{ borderBottom: '1.5px dashed #000', paddingBottom: '8px', marginBottom: '8px', fontSize: '13.5px', fontWeight: 700 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                    <span>Total Brut :</span>
                    <span>{formatPrice(sale.totalPartiel)}</span>
                  </div>
                  {sale.remise > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                      <span>Remise :</span>
                      <span>-{formatPrice(sale.remise)}</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '16px', borderTop: '1.5px solid #000', paddingTop: '6px', marginTop: '6px' }}>
                    <span>NET À PAYER :</span>
                    <span>{formatPrice(sale.totalGlobal)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 700, marginTop: '6px' }}>
                    <span>Règlement :</span>
                    <span style={{ fontWeight: 800, textTransform: 'uppercase' }}>{sale.modePaiement}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 700 }}>
                    <span>Montant Perçu :</span>
                    <span style={{ fontWeight: 800 }}>{formatPrice(sale.montantEncaisse)}</span>
                  </div>
                  {monnaieRendue > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13.5px', fontWeight: 800, marginTop: '4px' }}>
                      <span>Monnaie Rendue :</span>
                      <span>{formatPrice(monnaieRendue)}</span>
                    </div>
                  )}
                  {sale.resteAPayer > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13.5px', fontWeight: 800, marginTop: '4px' }}>
                      <span>{sale.chambreNumero ? `Reste Ch. ${sale.chambreNumero} :` : 'Reste Dû :'}</span>
                      <span>{formatPrice(sale.resteAPayer)}</span>
                    </div>
                  )}
                </div>

                {/* Pied de ticket */}
                <div className="ticket-footer center" style={{ textAlign: 'center', fontSize: '12.5px', fontWeight: 700, marginTop: '8px' }}>
                  <div style={{ fontWeight: 800 }}>{thermalPrinterConfig.messageBas || 'Merci pour votre visite !'}</div>
                  <div style={{ fontWeight: 700 }}>Hôtel Refuge de bongouanou</div>
                </div>
              </div>
            ) : (
              /* --- FACTURE A4 POUR IMPRIMANTE STANDARD (FORMAT A4) --- */
              <div
                style={{
                  width: '100%',
                  maxWidth: '210mm',
                  margin: '0 auto',
                  padding: '10mm 12mm',
                  fontFamily: 'Helvetica, Arial, sans-serif',
                  fontSize: '11px',
                  color: '#000000',
                  background: '#ffffff'
                }}
              >
                {/* En-tête */}
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #000', paddingBottom: '16px', marginBottom: '16px' }}>
                  <div>
                    <div style={{ fontSize: '18px', fontWeight: 'bold', textTransform: 'uppercase', color: '#1C1B18' }}>
                      {settings.appName || 'HOTELIA RESORT & SPA'}
                    </div>
                    <div style={{ fontSize: '10px', color: '#444', marginTop: '4px' }}>
                      {settings.address || 'Boulevard Lagunaire, Cocody, Abidjan'} • Tél : {settings.phone || '+225 07 00 00 00'}
                    </div>
                    <div style={{ fontSize: '10px', color: '#444' }}>
                      Email : {settings.email || 'contact@hotelia.ci'} • N° Contribuable : 0419823-A
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '11px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '1px' }}>
                      FACTURE POINT DE VENTE
                    </div>
                    <div style={{ fontSize: '14px', fontWeight: 'bold', marginTop: '2px' }}>
                      FAC-POS-{sale.numeroTicket}
                    </div>
                    <div style={{ fontSize: '10px', color: '#444' }}>
                      Date: {sale.date} à {sale.heure}
                    </div>
                    <div style={{ fontSize: '10px' }}>Caisse: {sale.serveurNom}</div>
                  </div>
                </div>

                {/* Cadres Client & Règlement */}
                <div style={{ display: 'flex', justifyContent: 'space-between', background: '#f5f5f5', padding: '10px 14px', borderRadius: '6px', marginBottom: '16px', border: '1px solid #ddd' }}>
                  <div>
                    <div style={{ fontSize: '9px', fontWeight: 'bold', color: '#666', textTransform: 'uppercase' }}>CLIENT</div>
                    <div style={{ fontSize: '12px', fontWeight: 'bold' }}>{sale.clientNom}</div>
                    <div style={{ fontSize: '10px', color: '#333' }}>
                      {sale.chambreNumero ? `Chambre Résident #${sale.chambreNumero}` : 'Client de passage / Comptoir'}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '9px', fontWeight: 'bold', color: '#666', textTransform: 'uppercase' }}>MODE RÈGLEMENT</div>
                    <div style={{ fontSize: '12px', fontWeight: 'bold', textTransform: 'uppercase' }}>{sale.modePaiement}</div>
                    <div style={{ fontSize: '10px', fontWeight: 'bold' }}>
                      {sale.resteAPayer === 0 ? 'PAYÉ / SOLDÉ' : 'SOLDE RESTANT DÛ'}
                    </div>
                  </div>
                </div>

                {/* Tableau des articles */}
                <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '16px', fontSize: '11px' }}>
                  <thead>
                    <tr style={{ background: '#1C1B18', color: '#ffffff', textAlign: 'left', textTransform: 'uppercase', fontSize: '10px' }}>
                      <th style={{ padding: '8px 10px' }}>Désignation</th>
                      <th style={{ padding: '8px 10px', textAlign: 'center' }}>Qté</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Prix Unitaire</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Total Ligne</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sale.items.map((it, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid #e5e5e5', background: idx % 2 === 1 ? '#fafafa' : '#ffffff' }}>
                        <td style={{ padding: '8px 10px', fontWeight: '600' }}>{it.nom}</td>
                        <td style={{ padding: '8px 10px', textAlign: 'center', fontWeight: 'bold' }}>{it.quantite}</td>
                        <td style={{ padding: '8px 10px', textAlign: 'right' }}>{formatPrice(it.prixUnitaire)}</td>
                        <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 'bold' }}>{formatPrice(it.totalLigne)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Totaux & Synthèse */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '24px' }}>
                  <div style={{ width: '260px', background: '#f9f9f9', border: '1px solid #ddd', padding: '12px', borderRadius: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <span>Sous-Total Brut :</span>
                      <span>{formatPrice(sale.totalPartiel)}</span>
                    </div>
                    {sale.remise > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', color: '#c00' }}>
                        <span>Remise accordée :</span>
                        <span>-{formatPrice(sale.remise)}</span>
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '13px', borderTop: '2px solid #000', paddingTop: '6px', marginTop: '6px' }}>
                      <span>NET À PAYER :</span>
                      <span>{formatPrice(sale.totalGlobal)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', color: '#006622' }}>
                      <span>Montant Perçu :</span>
                      <span style={{ fontWeight: 'bold' }}>{formatPrice(sale.montantEncaisse)}</span>
                    </div>
                    {monnaieRendue > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', fontWeight: 'bold', color: '#006622' }}>
                        <span>Monnaie Rendue :</span>
                        <span>{formatPrice(monnaieRendue)}</span>
                      </div>
                    )}
                    {sale.resteAPayer > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', fontWeight: 'bold', color: '#c00' }}>
                        <span>{sale.chambreNumero ? `Reste Ch. ${sale.chambreNumero} :` : 'Reste Dû :'}</span>
                        <span>{formatPrice(sale.resteAPayer)}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Signatures */}
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #ddd', paddingTop: '16px', marginTop: '24px' }}>
                  <div style={{ width: '200px', textAlign: 'center' }}>
                    <div style={{ fontWeight: 'bold', marginBottom: '40px' }}>Visa &amp; Signature Caisse</div>
                    <div style={{ borderTop: '1px solid #888' }}></div>
                  </div>
                  <div style={{ width: '200px', textAlign: 'center' }}>
                    <div style={{ fontWeight: 'bold', marginBottom: '40px' }}>Signature Client</div>
                    <div style={{ borderTop: '1px solid #888' }}></div>
                  </div>
                </div>
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
};
