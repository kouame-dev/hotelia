import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Calendar,
  GripHorizontal,
  Sparkles,
  Wrench,
  Moon,
  Clock,
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  Plus,
  MoveHorizontal,
  ShieldCheck,
  Lock,
  Info,
  X
} from 'lucide-react';
import { ChambreConfig, ReservationItem, MaintenanceTicket, HousekeepingRoomState } from '../../types.ts';
import { useHotelSettings } from '../../context/SettingsContext.tsx';

interface MonthlyGanttCalendarProps {
  year: number;
  month: number; // 0-indexed (0 = Janvier)
  daysInMonth: number;
  todayStr: string;
  chambres: ChambreConfig[];
  reservations: ReservationItem[];
  allReservations?: ReservationItem[];
  housekeepingStates: Record<string, HousekeepingRoomState>;
  maintenanceTickets: MaintenanceTicket[];
  canEditReservations: boolean;
  onUpdateReservation: (id: string, updated: Partial<ReservationItem>) => void;
  onSelectReservation: (res: ReservationItem) => void;
  onQuickBook: (date: string, chambreNumero: string) => void;
}

// Helpers dates (midi local pour éviter tout décalage UTC / fuseau horaire)
const parseNoonDate = (dateStr: string): Date => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0);
};

const formatDateStr = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const addDaysStr = (dateStr: string, delta: number): string => {
  const dt = parseNoonDate(dateStr);
  dt.setDate(dt.getDate() + delta);
  return formatDateStr(dt);
};

const diffDaysStr = (startStr: string, endStr: string): number => {
  const a = parseNoonDate(startStr);
  const b = parseNoonDate(endStr);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
};

const WEEKDAY_INITIALS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

interface PositionedBar {
  res: ReservationItem;
  startCol: number; // 0-indexed column in month [0 .. daysInMonth-1]
  spanCols: number; // >= 1
  clippedLeft: boolean;
  clippedRight: boolean;
  lane: number;
  durationDays: number; // real hotel nights (or 1 for day-use)
}

interface FeedbackBanner {
  type: 'success' | 'error';
  message: string;
  undoPayload?: {
    reservationId: string;
    previous: Partial<ReservationItem>;
  };
}

export const MonthlyGanttCalendar: React.FC<MonthlyGanttCalendarProps> = ({
  year,
  month,
  daysInMonth,
  todayStr,
  chambres,
  reservations,
  allReservations,
  housekeepingStates,
  maintenanceTickets,
  canEditReservations,
  onUpdateReservation,
  onSelectReservation,
  onQuickBook
}) => {
  const { formatPrice } = useHotelSettings();

  // Dimensions des colonnes du Gantt (responsive et net)
  const DAY_COL_WIDTH = 42; // px par jour
  const LEFT_COL_WIDTH = 210; // px pour la colonne chambre fixe
  const LANE_HEIGHT = 34; // px par ligne de barre
  const ROW_PADDING_Y = 10;

  const monthStartStr = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const monthEndStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;
  const monthEndExclusiveStr = addDaysStr(monthEndStr, 1);

  // État Drag & Drop (Déplacement complet de barre)
  const [draggingRes, setDraggingRes] = useState<ReservationItem | null>(null);
  const [dragHoverTarget, setDragHoverTarget] = useState<{
    chambreNumero: string;
    dateStr: string;
    dayIndex: number;
  } | null>(null);

  // État Redimensionnement bord droit (Modification dateFin / durée)
  const [resizingState, setResizingState] = useState<{
    res: ReservationItem;
    currentEndCol: number; // 0-indexed inclusive last night column
  } | null>(null);

  const timelineContainerRef = useRef<HTMLDivElement | null>(null);

  // Message de confirmation + bouton Annuler (Undo)
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 9000);
    return () => clearTimeout(timer);
  }, [feedback]);

  // Liste des jours du mois
  const daysMeta = useMemo(() => {
    return Array.from({ length: daysInMonth }).map((_, idx) => {
      const dayNum = idx + 1;
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      const dt = parseNoonDate(dateStr);
      const dayOfWeek = dt.getDay();
      return {
        idx,
        dayNum,
        dateStr,
        weekday: WEEKDAY_INITIALS[dayOfWeek],
        isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
        isToday: dateStr === todayStr
      };
    });
  }, [year, month, daysInMonth, todayStr]);

  // Durée réelle en nuitées (ou 1 jour pour day-use)
  const getReservationDurationDays = (res: ReservationItem): number => {
    if (res.typeReservation === 'heure') return 1;
    if (!res.dateFin || res.dateFin <= res.dateDebut) {
      return Math.max(1, res.nbNuits || 1);
    }
    return Math.max(1, diffDaysStr(res.dateDebut, res.dateFin));
  };

  // Vérification Anti-Surbooking & Maintenance pour une plage cible [startDate, endDateExclusive)
  const checkPlacementConflict = (
    reservationId: string,
    targetChambreNumero: string,
    newStartStr: string,
    durationDays: number,
    isHourFormula: boolean
  ): { conflict: boolean; reason?: string } => {
    const newEndStr = isHourFormula ? newStartStr : addDaysStr(newStartStr, durationDays);

    // 1. Vérifier si la chambre est bloquée en maintenance
    const targetRoom = chambres.find((c) => c.numero === targetChambreNumero);
    if (targetRoom?.statut === 'Maintenance') {
      return {
        conflict: true,
        reason: `Chambre ${targetChambreNumero} actuellement en maintenance`
      };
    }

    const activeTicket = maintenanceTickets.find(
      (t) =>
        t.chambreNumero === targetChambreNumero &&
        t.bloquerChambre &&
        t.statut !== 'termine' &&
        t.statut !== 'annule'
    );
    if (activeTicket) {
      return {
        conflict: true,
        reason: `Chambre ${targetChambreNumero} bloquée (${activeTicket.titre})`
      };
    }

    const conflictSource = allReservations || reservations;

    // 2. Vérifier chevauchement avec d'autres réservations non annulées
    for (const other of conflictSource) {
      if (other.id === reservationId) continue;
      if (other.statutReservation === 'annulee') continue;
      if (other.chambreNumero !== targetChambreNumero) continue;
      if (!other.dateDebut) continue;

      const otherDur = getReservationDurationDays(other);
      const otherIsHour = other.typeReservation === 'heure';

      if (isHourFormula && otherIsHour) {
        if (other.dateDebut === newStartStr) {
          // Deux passages le même jour : toléré seulement si pas exactement mêmes heures, on signale si même horaire
          return {
            conflict: true,
            reason: `Créneau déjà occupé ce jour par ${other.clientNom}`
          };
        }
        continue;
      }

      if (isHourFormula && !otherIsHour) {
        const otherEnd = addDaysStr(other.dateDebut, otherDur);
        if (newStartStr >= other.dateDebut && newStartStr < otherEnd) {
          return {
            conflict: true,
            reason: `Conflit avec le séjour de ${other.clientNom} (${other.dateDebut} → ${otherEnd})`
          };
        }
        continue;
      }

      if (!isHourFormula && otherIsHour) {
        if (other.dateDebut >= newStartStr && other.dateDebut < newEndStr) {
          return {
            conflict: true,
            reason: `Conflit avec le passage de ${other.clientNom} le ${other.dateDebut}`
          };
        }
        continue;
      }

      // Deux nuitées : chevauchement si aStart < bEnd && aEnd > bStart
      const otherEnd = addDaysStr(other.dateDebut, otherDur);
      if (newStartStr < otherEnd && newEndStr > other.dateDebut) {
        return {
          conflict: true,
          reason: `Chevauchement avec ${other.clientNom} (${other.dateDebut} → ${otherEnd})`
        };
      }
    }

    return { conflict: false };
  };

  // Calcul des barres Gantt positionnées et empilées par chambre
  const roomRows = useMemo(() => {
    return chambres.map((chambre) => {
      const roomReservations = reservations
        .filter((r) => {
          if (r.chambreNumero !== chambre.numero) return false;
          if (r.statutReservation === 'annulee') return false;
          if (!r.dateDebut) return false;

          const dur = getReservationDurationDays(r);
          const effectiveEndExclusive = r.typeReservation === 'heure'
            ? addDaysStr(r.dateDebut, 1)
            : addDaysStr(r.dateDebut, dur);

          return r.dateDebut < monthEndExclusiveStr && effectiveEndExclusive > monthStartStr;
        })
        .sort((a, b) => a.dateDebut.localeCompare(b.dateDebut));

      // Attribution des sous-lignes (lanes) pour éviter tout chevauchement visuel
      const laneEndCols: number[] = [];
      const bars: PositionedBar[] = [];

      roomReservations.forEach((res) => {
        const dur = getReservationDurationDays(res);
        const startOffset = diffDaysStr(monthStartStr, res.dateDebut);
        const endOffsetExclusive = startOffset + dur;

        const clippedLeft = startOffset < 0;
        const clippedRight = endOffsetExclusive > daysInMonth;

        const visibleStartCol = Math.max(0, startOffset);
        const visibleEndExclusive = Math.min(daysInMonth, endOffsetExclusive);
        const spanCols = Math.max(1, visibleEndExclusive - visibleStartCol);

        // Trouver première lane libre
        let assignedLane = laneEndCols.findIndex((endCol) => endCol <= visibleStartCol);
        if (assignedLane === -1) {
          assignedLane = laneEndCols.length;
          laneEndCols.push(visibleStartCol + spanCols);
        } else {
          laneEndCols[assignedLane] = visibleStartCol + spanCols;
        }

        bars.push({
          res,
          startCol: visibleStartCol,
          spanCols,
          clippedLeft,
          clippedRight,
          lane: assignedLane,
          durationDays: dur
        });
      });

      const laneCount = Math.max(1, laneEndCols.length);
      const rowHeight = laneCount * LANE_HEIGHT + ROW_PADDING_Y * 2;

      return {
        chambre,
        bars,
        laneCount,
        rowHeight
      };
    });
  }, [chambres, reservations, monthStartStr, monthEndExclusiveStr, daysInMonth]);

  // Comptage d'occupation par jour pour la ligne récapitulative en bas du Gantt
  const dailyOccupancy = useMemo(() => {
    const totalRooms = chambres.length || 6;
    const occupancySource = allReservations || reservations;
    return daysMeta.map((day) => {
      const occupiedRooms = new Set<string>();
      occupancySource.forEach((r) => {
        if (r.statutReservation === 'annulee' || !r.dateDebut) return;
        const dur = getReservationDurationDays(r);
        const endExcl = addDaysStr(r.dateDebut, dur);
        if (day.dateStr >= r.dateDebut && day.dateStr < endExcl) {
          occupiedRooms.add(r.chambreNumero);
        }
      });
      const count = occupiedRooms.size;
      const pct = Math.round((count / totalRooms) * 100);
      return { count, totalRooms, pct };
    });
  }, [daysMeta, allReservations, reservations, chambres.length]);

  // Calcul de l'aperçu visuel de dépôt (Drop Preview)
  const dragPreview = useMemo(() => {
    if (!draggingRes || !dragHoverTarget) return null;
    const durationDays = getReservationDurationDays(draggingRes);
    const isHour = draggingRes.typeReservation === 'heure';
    const check = checkPlacementConflict(
      draggingRes.id,
      dragHoverTarget.chambreNumero,
      dragHoverTarget.dateStr,
      durationDays,
      isHour
    );

    const visibleSpan = Math.min(durationDays, daysInMonth - dragHoverTarget.dayIndex);
    const newDateFin = isHour ? dragHoverTarget.dateStr : addDaysStr(dragHoverTarget.dateStr, durationDays);

    return {
      chambreNumero: dragHoverTarget.chambreNumero,
      startCol: dragHoverTarget.dayIndex,
      spanCols: Math.max(1, visibleSpan),
      newDateDebut: dragHoverTarget.dateStr,
      newDateFin,
      durationDays,
      conflict: check.conflict,
      reason: check.reason
    };
  }, [draggingRes, dragHoverTarget, daysInMonth, allReservations, reservations, chambres, maintenanceTickets]);

  // Gestion Drag & Drop
  const handleDragStart = (e: React.DragEvent, res: ReservationItem) => {
    if (!canEditReservations) {
      e.preventDefault();
      setFeedback({
        type: 'error',
        message: 'Permission insuffisante : vous n’avez pas le droit de modifier les dates de réservation.'
      });
      return;
    }
    setDraggingRes(res);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', res.id);
  };

  const handleCellDragOver = (e: React.DragEvent, chambreNumero: string, dateStr: string, dayIndex: number) => {
    if (!draggingRes) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (
      !dragHoverTarget ||
      dragHoverTarget.chambreNumero !== chambreNumero ||
      dragHoverTarget.dayIndex !== dayIndex
    ) {
      setDragHoverTarget({ chambreNumero, dateStr, dayIndex });
    }
  };

  const handleCellDrop = (e: React.DragEvent, chambreNumero: string, dateStr: string) => {
    e.preventDefault();
    if (!draggingRes) return;

    const targetRes = draggingRes;
    const durationDays = getReservationDurationDays(targetRes);
    const isHour = targetRes.typeReservation === 'heure';
    const check = checkPlacementConflict(targetRes.id, chambreNumero, dateStr, durationDays, isHour);

    setDraggingRes(null);
    setDragHoverTarget(null);

    if (check.conflict) {
      setFeedback({
        type: 'error',
        message: `Déplacement impossible : ${check.reason}`
      });
      return;
    }

    const newDateDebut = dateStr;
    const newDateFin = isHour ? dateStr : addDaysStr(dateStr, durationDays);
    const targetRoom = chambres.find((c) => c.numero === chambreNumero);
    const roomChanged = targetRes.chambreNumero !== chambreNumero;

    // Si inchangé, ne rien faire
    if (!roomChanged && targetRes.dateDebut === newDateDebut && targetRes.dateFin === newDateFin) {
      return;
    }

    const previousSnapshot: Partial<ReservationItem> = {
      chambreNumero: targetRes.chambreNumero,
      chambreType: targetRes.chambreType,
      dateDebut: targetRes.dateDebut,
      dateFin: targetRes.dateFin,
      nbNuits: targetRes.nbNuits,
      montantTotal: targetRes.montantTotal
    };

    const newMontantTotal =
      !isHour && roomChanged && targetRoom
        ? targetRoom.prixNuit * durationDays
        : targetRes.montantTotal;

    onUpdateReservation(targetRes.id, {
      chambreNumero,
      chambreType: targetRoom ? targetRoom.typeNom : targetRes.chambreType,
      dateDebut: newDateDebut,
      dateFin: newDateFin,
      nbNuits: isHour ? undefined : durationDays,
      montantTotal: newMontantTotal
    });

    setFeedback({
      type: 'success',
      message: `Séjour de ${targetRes.clientNom} déplacé : Ch. ${chambreNumero} · ${newDateDebut}${!isHour ? ` → ${newDateFin} (${durationDays} nuit${durationDays > 1 ? 's' : ''})` : ''}`,
      undoPayload: {
        reservationId: targetRes.id,
        previous: previousSnapshot
      }
    });
  };

  const handleDragEnd = () => {
    setDraggingRes(null);
    setDragHoverTarget(null);
  };

  // Gestion du redimensionnement du bord droit (Extension / Réduction du séjour)
  useEffect(() => {
    if (!resizingState) return;

    const handlePointerMove = (ev: PointerEvent) => {
      const container = timelineContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const relX = ev.clientX - rect.left + container.scrollLeft - LEFT_COL_WIDTH;
      const hoveredCol = Math.max(0, Math.min(daysInMonth - 1, Math.floor(relX / DAY_COL_WIDTH)));
      const startCol = Math.max(0, diffDaysStr(monthStartStr, resizingState.res.dateDebut));
      const clampedEndCol = Math.max(startCol, hoveredCol);

      setResizingState((prev) =>
        prev ? { ...prev, currentEndCol: clampedEndCol } : null
      );
    };

    const handlePointerUp = () => {
      const { res, currentEndCol } = resizingState;
      setResizingState(null);

      const newEndDateStr = addDaysStr(daysMeta[currentEndCol]?.dateStr || res.dateDebut, 1);
      const newDuration = Math.max(1, diffDaysStr(res.dateDebut, newEndDateStr));
      const oldDuration = getReservationDurationDays(res);

      if (newDuration === oldDuration) return;

      const check = checkPlacementConflict(res.id, res.chambreNumero, res.dateDebut, newDuration, false);
      if (check.conflict) {
        setFeedback({
          type: 'error',
          message: `Extension impossible : ${check.reason}`
        });
        return;
      }

      const room = chambres.find((c) => c.numero === res.chambreNumero);
      const unitNightPrice =
        room?.prixNuit || (oldDuration > 0 ? Math.round(res.montantTotal / oldDuration) : 15000);
      const newTotal = unitNightPrice * newDuration;

      const previousSnapshot: Partial<ReservationItem> = {
        dateFin: res.dateFin,
        nbNuits: res.nbNuits,
        montantTotal: res.montantTotal
      };

      onUpdateReservation(res.id, {
        dateFin: newEndDateStr,
        nbNuits: newDuration,
        montantTotal: newTotal
      });

      setFeedback({
        type: 'success',
        message: `Durée ajustée pour ${res.clientNom} (Ch. ${res.chambreNumero}) : ${newDuration} nuit${newDuration > 1 ? 's' : ''} · Départ ${newEndDateStr} (${formatPrice(newTotal)})`,
        undoPayload: {
          reservationId: res.id,
          previous: previousSnapshot
        }
      });
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [resizingState, daysInMonth, monthStartStr, daysMeta, chambres, allReservations, reservations, maintenanceTickets]);

  const handleUndo = () => {
    if (!feedback?.undoPayload) return;
    onUpdateReservation(feedback.undoPayload.reservationId, feedback.undoPayload.previous);
    setFeedback({
      type: 'success',
      message: 'Modification annulée : les dates initiales ont été restaurées.'
    });
  };

  // Couleur d'une barre selon statut
  const getBarTheme = (res: ReservationItem) => {
    if (res.typeReservation === 'heure' && res.statutReservation !== 'terminee') {
      return {
        bg: 'bg-gradient-to-r from-violet-600 to-indigo-600 border-violet-400 text-white',
        dot: 'bg-violet-300'
      };
    }
    switch (res.statutReservation) {
      case 'confirmee':
        return {
          bg: 'bg-gradient-to-r from-emerald-600 to-emerald-700 border-emerald-400 text-white',
          dot: 'bg-emerald-300'
        };
      case 'en_cours':
        return {
          bg: 'bg-gradient-to-r from-blue-600 to-sky-600 border-blue-400 text-white',
          dot: 'bg-sky-300'
        };
      case 'en_attente':
        return {
          bg: 'bg-gradient-to-r from-amber-400 to-amber-500 border-amber-300 text-slate-950',
          dot: 'bg-amber-900'
        };
      case 'terminee':
        return {
          bg: 'bg-gradient-to-r from-stone-600 to-stone-700 border-stone-500 text-stone-100',
          dot: 'bg-stone-300'
        };
      default:
        return {
          bg: 'bg-stone-700 border-stone-500 text-white',
          dot: 'bg-stone-300'
        };
    }
  };

  const timelineWidth = daysInMonth * DAY_COL_WIDTH;

  return (
    <div className="bg-white border border-stone-200 rounded-3xl shadow-sm overflow-hidden">
      {/* Bandeau d'instructions & statut Drag-and-Drop */}
      <div className="px-4 sm:px-5 py-3.5 bg-stone-900 text-white border-b border-stone-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#C5A880]/20 border border-[#C5A880]/40 flex items-center justify-center text-[#C5A880]">
            <MoveHorizontal className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-bold text-white">
                Planning Gantt Mensuel Interactif
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                Glisser-Déposer Actif
              </span>
            </div>
            <p className="text-[11px] text-stone-400">
              Glissez une réservation vers une autre date ou chambre · Étirez le bord droit pour ajuster le nombre de nuits · Contrôle anti-surbooking automatique.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-[11px] text-stone-300">
          {!canEditReservations && (
            <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1 font-semibold">
              <Lock className="w-3 h-3" />
              Lecture seule
            </span>
          )}
          <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-800 border border-stone-700">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Anti-Surbooking Activé</span>
          </span>
        </div>
      </div>

      {/* Toast / Bannière de confirmation ou d'erreur avec Annuler (Undo) */}
      {feedback && (
        <div
          className={`px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 text-xs font-semibold animate-in fade-in duration-200 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            {feedback.undoPayload && (
              <button
                type="button"
                onClick={handleUndo}
                className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Annuler</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="p-1 rounded hover:bg-black/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Aperçu dynamique en temps réel pendant le Drag or Resize */}
      {(dragPreview || resizingState) && (
        <div className="px-4 py-2 bg-[#1C1B18] text-stone-200 border-b border-stone-800 flex items-center justify-between text-xs font-mono">
          {dragPreview && draggingRes ? (
            <div className="flex items-center gap-2">
              <span className={dragPreview.conflict ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>
                {dragPreview.conflict ? '⛔ Conflit détecté :' : '✅ Nouvelle position :'}
              </span>
              <span>
                {draggingRes.clientNom} → Ch. {dragPreview.chambreNumero} ({dragPreview.newDateDebut}
                {draggingRes.typeReservation !== 'heure' ? ` → ${dragPreview.newDateFin}` : ''})
              </span>
              {dragPreview.conflict && dragPreview.reason && (
                <span className="text-rose-300">— {dragPreview.reason}</span>
              )}
            </div>
          ) : resizingState ? (
            <div className="flex items-center gap-2">
              <span className="text-[#C5A880] font-bold">↔️ Ajustement durée :</span>
              <span>
                {resizingState.res.clientNom} · Début {resizingState.res.dateDebut} → Départ{' '}
                {addDaysStr(daysMeta[resizingState.currentEndCol]?.dateStr || resizingState.res.dateDebut, 1)} (
                {Math.max(
                  1,
                  diffDaysStr(
                    resizingState.res.dateDebut,
                    addDaysStr(daysMeta[resizingState.currentEndCol]?.dateStr || resizingState.res.dateDebut, 1)
                  )
                )}{' '}
                nuit(s))
              </span>
            </div>
          ) : null}
        </div>
      )}

      {/* Grille Gantt Horizontale Scrollable */}
      <div
        ref={timelineContainerRef}
        className="overflow-x-auto select-none relative"
      >
        <div style={{ minWidth: LEFT_COL_WIDTH + timelineWidth }}>
          {/* 1. En-tête des Jours du Mois */}
          <div className="flex bg-[#1C1B18] text-white border-b border-stone-800 sticky top-0 z-30">
            {/* Coin supérieur gauche fixe */}
            <div
              style={{ width: LEFT_COL_WIDTH, minWidth: LEFT_COL_WIDTH }}
              className="sticky left-0 z-40 bg-[#1C1B18] px-4 py-3 border-r border-stone-800 flex items-center justify-between"
            >
              <span className="font-bold text-xs uppercase tracking-wider text-[#C5A880]">
                Chambres ({chambres.length})
              </span>
              <span className="text-[10px] text-stone-400 font-mono">État Ménage</span>
            </div>

            {/* Colonnes Jours 1..daysInMonth */}
            <div className="flex">
              {daysMeta.map((day) => (
                <div
                  key={day.dateStr}
                  style={{ width: DAY_COL_WIDTH, minWidth: DAY_COL_WIDTH }}
                  className={`py-2 text-center border-r border-stone-800/70 flex flex-col items-center justify-center relative ${
                    day.isToday
                      ? 'bg-[#C5A880] text-slate-950 font-bold'
                      : day.isWeekend
                      ? 'bg-stone-900/90 text-[#C5A880]'
                      : 'text-stone-300'
                  }`}
                >
                  <span className={`text-[9px] uppercase tracking-tight ${day.isToday ? 'text-slate-900 font-bold' : 'opacity-70'}`}>
                    {day.weekday}
                  </span>
                  <span className="text-xs font-mono font-bold leading-tight">{day.dayNum}</span>
                  {day.isToday && (
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-950 mt-0.5" title="Aujourd'hui" />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* 2. Lignes des Chambres + Barres Gantt */}
          <div className="divide-y divide-stone-200 bg-white">
            {roomRows.map(({ chambre, bars, rowHeight }) => {
              const hk = housekeepingStates[chambre.numero];
              const hkStatus = hk?.statutNettoyage || chambre.statutNettoyage || 'sale';
              const isMaintenanceBlocked =
                chambre.statut === 'Maintenance' ||
                maintenanceTickets.some(
                  (t) =>
                    t.chambreNumero === chambre.numero &&
                    t.bloquerChambre &&
                    t.statut !== 'termine' &&
                    t.statut !== 'annule'
                );

              return (
                <div
                  key={chambre.id}
                  className="flex group/row hover:bg-stone-50/40 transition-colors"
                  style={{ height: rowHeight }}
                >
                  {/* Colonne Chambre Fixe */}
                  <div
                    style={{ width: LEFT_COL_WIDTH, minWidth: LEFT_COL_WIDTH }}
                    className="sticky left-0 z-20 bg-white group-hover/row:bg-stone-50 px-3 py-2 border-r border-stone-200 shadow-[2px_0_6px_rgba(0,0,0,0.03)] flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center font-mono font-bold text-xs shrink-0 ${
                          isMaintenanceBlocked
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : 'bg-stone-900 text-[#C5A880]'
                        }`}
                      >
                        {chambre.numero}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-stone-900 truncate flex items-center gap-1">
                          <span>Ch. {chambre.numero}</span>
                          {isMaintenanceBlocked && (
                            <span title="Chambre bloquée en maintenance">
                              <Wrench className="w-3 h-3 text-amber-600 shrink-0" />
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-stone-500 truncate">
                          {chambre.typeNom || chambre.type}
                        </div>
                        <div className="text-[10px] font-mono text-stone-400">
                          {formatPrice(chambre.prixNuit)}/n
                        </div>
                      </div>
                    </div>

                    {/* Badge Propreté Gouvernante Live */}
                    <div className="shrink-0">
                      {hkStatus === 'inspecte' ? (
                        <span
                          className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300"
                          title="Inspectée & Prête"
                        >
                          Prête
                        </span>
                      ) : hkStatus === 'propre' ? (
                        <span
                          className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-sky-100 text-sky-800 border border-sky-300"
                          title="Propre (attente inspection)"
                        >
                          Propre
                        </span>
                      ) : hkStatus === 'en_cours' ? (
                        <span
                          className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-800 border border-amber-300"
                          title="Ménage en cours"
                        >
                          Ménage
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-100 text-rose-800 border border-rose-300"
                          title="À nettoyer"
                        >
                          Sale
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Zone Timeline Jours (Fond de cellules cliquables/déposables + Couche Barres Gantt) */}
                  <div className="relative flex" style={{ width: timelineWidth }}>
                    {/* Fond de grille cliquable & zones de Drop */}
                    {daysMeta.map((day) => (
                      <div
                        key={day.dateStr}
                        style={{ width: DAY_COL_WIDTH, minWidth: DAY_COL_WIDTH, height: '100%' }}
                        onDragOver={(e) => handleCellDragOver(e, chambre.numero, day.dateStr, day.idx)}
                        onDrop={(e) => handleCellDrop(e, chambre.numero, day.dateStr)}
                        onClick={() => onQuickBook(day.dateStr, chambre.numero)}
                        className={`border-r border-stone-100 relative group/cell cursor-pointer transition-colors ${
                          isMaintenanceBlocked
                            ? 'bg-amber-50/40'
                            : day.isToday
                            ? 'bg-amber-50/60'
                            : day.isWeekend
                            ? 'bg-stone-50/70 hover:bg-[#C5A880]/15'
                            : 'hover:bg-[#C5A880]/15'
                        }`}
                        title={`Ch. ${chambre.numero} · ${day.dateStr} — Cliquer pour réserver ou déposer une réservation ici`}
                      >
                        <div className="w-full h-full flex items-center justify-center opacity-0 group-hover/cell:opacity-100 transition-opacity pointer-events-none">
                          <Plus className="w-3.5 h-3.5 text-[#927244]" />
                        </div>
                      </div>
                    ))}

                    {/* Prévisualisation de la zone cible pendant le Drag-and-Drop */}
                    {dragPreview && dragPreview.chambreNumero === chambre.numero && (
                      <div
                        style={{
                          left: dragPreview.startCol * DAY_COL_WIDTH + 2,
                          width: dragPreview.spanCols * DAY_COL_WIDTH - 4,
                          top: 6,
                          bottom: 6
                        }}
                        className={`absolute z-10 rounded-xl border-2 border-dashed pointer-events-none transition-all duration-75 flex items-center justify-center text-[10px] font-bold ${
                          dragPreview.conflict
                            ? 'bg-rose-500/20 border-rose-500 text-rose-800'
                            : 'bg-emerald-500/20 border-emerald-500 text-emerald-900'
                        }`}
                      >
                        {dragPreview.conflict ? '⛔ Conflit' : '✓ Déposer ici'}
                      </div>
                    )}

                    {/* Couche des Barres de Réservation Gantt */}
                    {bars.map((bar) => {
                      const isBeingDragged = draggingRes?.id === bar.res.id;
                      const isBeingResized = resizingState?.res.id === bar.res.id;
                      const theme = getBarTheme(bar.res);
                      const isHour = bar.res.typeReservation === 'heure';

                      // Largeur dynamique si en cours de redimensionnement
                      let renderSpanCols = bar.spanCols;
                      if (isBeingResized && resizingState) {
                        renderSpanCols = Math.max(1, resizingState.currentEndCol - bar.startCol + 1);
                      }

                      const leftPx = bar.startCol * DAY_COL_WIDTH + (bar.clippedLeft ? 0 : 3);
                      const widthPx = Math.max(
                        DAY_COL_WIDTH - 6,
                        renderSpanCols * DAY_COL_WIDTH - (bar.clippedLeft ? 0 : 3) - (bar.clippedRight ? 0 : 3)
                      );
                      const topPx = ROW_PADDING_Y + bar.lane * LANE_HEIGHT;

                      const firstNameOrFull = bar.res.clientNom || 'Client';
                      const hasBalance = (bar.res.resteAPayer || 0) > 0;

                      return (
                        <div
                          key={bar.res.id}
                          draggable={canEditReservations && !isBeingResized}
                          onDragStart={(e) => handleDragStart(e, bar.res)}
                          onDragEnd={handleDragEnd}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectReservation(bar.res);
                          }}
                          style={{
                            left: leftPx,
                            width: widthPx,
                            top: topPx,
                            height: LANE_HEIGHT - 4
                          }}
                          className={`absolute z-20 ${
                            bar.clippedLeft ? 'rounded-l-none' : 'rounded-l-xl'
                          } ${
                            bar.clippedRight ? 'rounded-r-none' : 'rounded-r-xl'
                          } border shadow-sm px-2 flex items-center justify-between gap-1.5 overflow-hidden transition-shadow hover:shadow-md hover:brightness-105 ${
                            theme.bg
                          } ${canEditReservations ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'} ${
                            isBeingDragged ? 'opacity-40 scale-[0.98]' : ''
                          } ${isBeingResized ? 'ring-2 ring-[#C5A880] z-30' : ''}`}
                          title={`${bar.res.clientNom} · Ch. ${bar.res.chambreNumero}\nDu ${bar.res.dateDebut} au ${bar.res.dateFin || bar.res.dateDebut} (${
                            isHour ? `${bar.res.dureeHeures || 3}h Day-Use` : `${bar.durationDays} nuit(s)`
                          })\nTotal : ${formatPrice(bar.res.montantTotal)} · Statut : ${bar.res.statutReservation}\nGlisser-déposer pour changer les dates ou la chambre`}
                        >
                          {/* Partie gauche : Poignée + Nom client */}
                          <div className="flex items-center gap-1.5 min-w-0">
                            {canEditReservations && (
                              <GripHorizontal className="w-3 h-3 opacity-70 shrink-0 hidden sm:block" />
                            )}
                            {bar.clippedLeft && (
                              <span className="text-[10px] font-bold opacity-80 shrink-0">◀</span>
                            )}
                            <span className="shrink-0 text-[10px]">
                              {isHour ? '⏱️' : '🌙'}
                            </span>
                            <span className="text-[11px] font-bold truncate leading-none">
                              {firstNameOrFull}
                            </span>
                          </div>

                          {/* Partie droite : Durée / Solde / Flèche suite + Poignée Resize */}
                          <div className="flex items-center gap-1 shrink-0">
                            {widthPx >= 95 && (
                              <span className="text-[10px] font-mono opacity-90 bg-black/15 px-1.5 py-0.5 rounded">
                                {isHour
                                  ? `${bar.res.dureeHeures || 3}h`
                                  : `${renderSpanCols !== bar.spanCols ? renderSpanCols : bar.durationDays}n`}
                              </span>
                            )}
                            {hasBalance && widthPx >= 130 && (
                              <span
                                className="w-2 h-2 rounded-full bg-amber-300 ring-1 ring-black/20"
                                title={`Reste à payer : ${formatPrice(bar.res.resteAPayer || 0)}`}
                              />
                            )}
                            {bar.clippedRight && (
                              <span className="text-[10px] font-bold opacity-80">▶</span>
                            )}

                            {/* Poignée de redimensionnement bord droit (Nuitées uniquement) */}
                            {canEditReservations && !isHour && !bar.clippedRight && (
                              <div
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  e.preventDefault();
                                  setResizingState({
                                    res: bar.res,
                                    currentEndCol: bar.startCol + bar.spanCols - 1
                                  });
                                }}
                                onClick={(e) => e.stopPropagation()}
                                className="w-2.5 h-full -mr-1.5 flex items-center justify-center cursor-ew-resize hover:bg-white/25 rounded-r transition-colors"
                                title="Étirer le bord droit pour modifier la date de départ"
                              >
                                <div className="w-0.5 h-3.5 bg-white/70 rounded-full" />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 3. Ligne Footer : Taux d'Occupation Quotidien */}
          <div className="flex bg-stone-100 border-t border-stone-300">
            <div
              style={{ width: LEFT_COL_WIDTH, minWidth: LEFT_COL_WIDTH }}
              className="sticky left-0 z-20 bg-stone-100 px-4 py-2.5 border-r border-stone-300 flex items-center justify-between"
            >
              <span className="font-bold text-[11px] uppercase tracking-wider text-stone-700">
                Occupation / Jour
              </span>
              <span className="text-[10px] text-stone-500 font-mono">sur {chambres.length} ch.</span>
            </div>

            <div className="flex">
              {dailyOccupancy.map((occ, idx) => (
                <div
                  key={idx}
                  style={{ width: DAY_COL_WIDTH, minWidth: DAY_COL_WIDTH }}
                  className={`py-2 text-center border-r border-stone-200 flex flex-col items-center justify-center font-mono ${
                    occ.pct >= 100
                      ? 'bg-rose-100 text-rose-800 font-bold'
                      : occ.pct >= 65
                      ? 'bg-emerald-100 text-emerald-800 font-bold'
                      : occ.count > 0
                      ? 'bg-amber-50 text-amber-800 font-semibold'
                      : 'text-stone-400'
                  }`}
                  title={`${occ.count}/${occ.totalRooms} chambres occupées (${occ.pct}%)`}
                >
                  <span className="text-[10px] leading-tight">
                    {occ.count}/{occ.totalRooms}
                  </span>
                  <span className="text-[9px] opacity-80">{occ.pct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Légende bas de carte */}
      <div className="px-4 sm:px-5 py-3 bg-stone-50 border-t border-stone-200 flex flex-wrap items-center justify-between gap-3 text-[11px] text-stone-600">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-emerald-600 inline-block" />
            <span className="font-medium">Nuitée Confirmée</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-blue-600 inline-block" />
            <span className="font-medium">En séjour (Check-in)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-amber-400 inline-block" />
            <span className="font-medium">En attente</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-violet-600 inline-block" />
            <span className="font-medium">Passage Day-Use (Heures)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-stone-600 inline-block" />
            <span className="font-medium">Terminée (Check-out)</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-stone-500">
          <Info className="w-3.5 h-3.5 text-[#927244]" />
          <span>Astuce : cliquez sur une cellule libre pour créer une réservation instantanée.</span>
        </div>
      </div>
    </div>
  );
};
