import React, { useMemo, useState } from 'react';
import {
  Bed,
  LogIn,
  LogOut,
  ChevronDown,
  ChevronUp,
  ArrowUpRight,
  Check,
  Plus,
  CalendarDays
} from 'lucide-react';
import { useHotelData } from '../../context/HotelDataContext.tsx';
import { useHotelSettings } from '../../context/SettingsContext.tsx';
import { ReservationItem, ReservationStatus } from '../../types.ts';

interface DailyOperationsSummaryWidgetProps {
  onOpenCalendar?: () => void;
  onOpenReservations?: () => void;
  onOpenOccupancyDashboard?: () => void;
  onCreateReservation?: () => void;
}

type DrawerFocus = 'closed' | 'all' | 'arrivals' | 'departures';

const getLocalTodayStr = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getStatusLabel = (statut: ReservationStatus): string => {
  switch (statut) {
    case 'confirmee':
      return 'Confirmée';
    case 'en_cours':
      return 'En séjour';
    case 'en_attente':
      return 'En attente';
    case 'terminee':
      return 'Terminée';
    case 'annulee':
      return 'Annulée';
    default:
      return statut;
  }
};

const getStatusTextTone = (statut: ReservationStatus): string => {
  switch (statut) {
    case 'confirmee':
      return 'text-emerald-700';
    case 'en_cours':
      return 'text-blue-700';
    case 'en_attente':
      return 'text-amber-700';
    case 'terminee':
      return 'text-stone-500';
    default:
      return 'text-stone-600';
  }
};

export const DailyOperationsSummaryWidget: React.FC<DailyOperationsSummaryWidgetProps> = ({
  onOpenCalendar,
  onOpenReservations,
  onOpenOccupancyDashboard,
  onCreateReservation
}) => {
  const {
    reservations,
    chambres,
    housekeepingStates,
    maintenanceTickets,
    hasPermission,
    updateReservationStatus
  } = useHotelData();
  const { formatPrice } = useHotelSettings();

  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [drawerFocus, setDrawerFocus] = useState<DrawerFocus>('closed');

  const todayStr = getLocalTodayStr();
  const canEditReservations = hasPermission('reservations', 'edit');

  const formattedToday = useMemo(() => {
    const [y, m, d] = todayStr.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
    const str = dt.toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    return str.charAt(0).toUpperCase() + str.slice(1);
  }, [todayStr]);

  const summary = useMemo(() => {
    const totalRooms = chambres.length || 6;

    // Réservations actives qui occupent physiquement une chambre aujourd'hui
    const activeReservationsToday = reservations.filter((r) => {
      if (r.statutReservation === 'annulee' || r.statutReservation === 'terminee') return false;
      if (!r.dateDebut) return false;

      if (r.typeReservation === 'heure') {
        return r.dateDebut === todayStr;
      }

      // Nuitées : en séjour physique aujourd'hui (ou couvrant la nuit d'aujourd'hui)
      const endStr = r.dateFin || r.dateDebut;
      if (r.statutReservation === 'en_cours') {
        return r.dateDebut <= todayStr && endStr >= todayStr;
      }
      return r.dateDebut <= todayStr && endStr > todayStr;
    });

    const occupiedRoomNumbers = new Set<string>(
      activeReservationsToday.map((r) => r.chambreNumero).filter(Boolean)
    );
    chambres.forEach((c) => {
      if (c.statut && c.statut.toLowerCase().includes('occupé')) {
        occupiedRoomNumbers.add(c.numero);
      }
    });

    const occupiedCount = Math.min(totalRooms, occupiedRoomNumbers.size);

    const blockedRoomNumbers = new Set<string>();
    chambres.forEach((c) => {
      if (c.statut === 'Maintenance') {
        blockedRoomNumbers.add(c.numero);
      }
    });
    maintenanceTickets.forEach((t) => {
      if (t.bloquerChambre && t.statut !== 'termine' && t.statut !== 'annule') {
        blockedRoomNumbers.add(t.chambreNumero);
      }
    });

    const blockedNotOccupiedCount = Array.from(blockedRoomNumbers).filter(
      (num) => !occupiedRoomNumbers.has(num)
    ).length;

    const availableCount = Math.max(0, totalRooms - occupiedCount - blockedNotOccupiedCount);
    const occupancyRate = totalRooms > 0 ? Math.round((occupiedCount / totalRooms) * 100) : 0;

    // Chambres inspectées et prêtes selon l'interface Gouvernante
    const readyCleanCount = chambres.filter((c) => {
      if (occupiedRoomNumbers.has(c.numero) || blockedRoomNumbers.has(c.numero)) return false;
      const hk = housekeepingStates[c.numero]?.statutNettoyage || c.statutNettoyage;
      return hk === 'inspecte' || hk === 'propre';
    }).length;

    // Arrivées prévues pour la journée en cours
    const arrivalsToday = reservations
      .filter((r) => r.dateDebut === todayStr && r.statutReservation !== 'annulee')
      .sort((a, b) => (a.heureDebut || '14:00').localeCompare(b.heureDebut || '14:00'));

    const checkedInArrivalsCount = arrivalsToday.filter(
      (r) => r.statutReservation === 'en_cours' || r.statutReservation === 'terminee'
    ).length;
    const pendingArrivalsCount = arrivalsToday.length - checkedInArrivalsCount;

    // Départs prévus pour la journée en cours
    const departuresToday = reservations
      .filter((r) => {
        if (r.statutReservation === 'annulee') return false;
        if (r.typeReservation === 'heure') {
          return (r.dateFin || r.dateDebut) === todayStr;
        }
        return Boolean(r.dateFin && r.dateFin === todayStr && r.dateDebut < todayStr);
      })
      .sort((a, b) => (a.heureFin || '12:00').localeCompare(b.heureFin || '12:00'));

    const completedDeparturesCount = departuresToday.filter(
      (r) => r.statutReservation === 'terminee'
    ).length;
    const pendingDeparturesCount = departuresToday.length - completedDeparturesCount;

    return {
      totalRooms,
      occupiedCount,
      availableCount,
      blockedNotOccupiedCount,
      readyCleanCount,
      occupancyRate,
      arrivalsToday,
      checkedInArrivalsCount,
      pendingArrivalsCount,
      departuresToday,
      completedDeparturesCount,
      pendingDeparturesCount
    };
  }, [reservations, chambres, housekeepingStates, maintenanceTickets, todayStr]);

  const toggleDrawer = (target: 'all' | 'arrivals' | 'departures') => {
    setIsCollapsed(false);
    setDrawerFocus((prev) => (prev === target ? 'closed' : target));
  };

  const renderMovementRow = (res: ReservationItem, kind: 'arrival' | 'departure') => {
    const isArrival = kind === 'arrival';
    const isHour = res.typeReservation === 'heure';
    const canCheckIn =
      canEditReservations &&
      isArrival &&
      (res.statutReservation === 'confirmee' || res.statutReservation === 'en_attente');
    const canCheckOut =
      canEditReservations &&
      !isArrival &&
      res.statutReservation !== 'terminee' &&
      res.statutReservation !== 'annulee';

    return (
      <div
        key={`${kind}-${res.id}`}
        className="py-2.5 px-1 flex items-center justify-between gap-3 hover:bg-stone-50/80 transition-colors"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-stone-900">
            <span className="font-mono font-bold tabular-nums text-stone-800 shrink-0">
              Ch. {res.chambreNumero}
            </span>
            <span className="text-stone-300" aria-hidden="true">·</span>
            <span className="font-semibold truncate">{res.clientNom}</span>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-stone-500 mt-0.5 tabular-nums">
            <span>
              {isHour
                ? `Passage ${res.heureDebut || '14:00'} – ${res.heureFin || '17:00'}`
                : isArrival
                ? `${res.nbNuits || 1} nuit${(res.nbNuits || 1) > 1 ? 's' : ''} · Arrivée ${res.heureDebut || '14:00'}`
                : `Départ prévu à ${res.heureFin || '12:00'}`}
            </span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${getStatusTextTone(res.statutReservation)}`}>
              {getStatusLabel(res.statutReservation)}
            </span>
            {(res.resteAPayer || 0) > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 font-medium font-mono">
                  Solde {formatPrice(res.resteAPayer || 0)}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="shrink-0">
          {canCheckIn ? (
            <button
              type="button"
              onClick={() => updateReservationStatus(res.id, 'en_cours')}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-[11px] transition-colors cursor-pointer whitespace-nowrap"
            >
              Check-in
            </button>
          ) : canCheckOut ? (
            <button
              type="button"
              onClick={() => updateReservationStatus(res.id, 'terminee')}
              className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-900 text-white font-semibold text-[11px] transition-colors cursor-pointer whitespace-nowrap"
            >
              Check-out
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500">
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              <span>{isArrival ? 'Enregistré' : 'Libéré'}</span>
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <section
      aria-label="Récapitulatif opérationnel de la journée en cours"
      className="bg-white border border-stone-200 rounded-2xl shadow-xs overflow-hidden"
    >
      {/* En-tête du widget */}
      <div className="px-4 sm:px-5 py-3 border-b border-stone-200 bg-stone-50/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
          <h3 className="text-sm font-bold text-stone-900 tracking-tight whitespace-nowrap">
            Activité du Jour
          </h3>
          <span className="text-stone-300 hidden sm:inline" aria-hidden="true">·</span>
          <span className="text-xs text-stone-500 font-medium truncate">
            {formattedToday}
          </span>
          {isCollapsed && (
            <>
              <span className="text-stone-300" aria-hidden="true">·</span>
              <span className="text-xs font-mono tabular-nums font-semibold text-stone-800">
                Occupation {summary.occupancyRate}% ({summary.occupiedCount}/{summary.totalRooms} ch.) ·{' '}
                {summary.arrivalsToday.length} arrivée{summary.arrivalsToday.length > 1 ? 's' : ''} ·{' '}
                {summary.departuresToday.length} départ{summary.departuresToday.length > 1 ? 's' : ''}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isCollapsed && (
            <button
              type="button"
              onClick={() => toggleDrawer('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                drawerFocus !== 'closed'
                  ? 'bg-[#1C1B18] text-[#C5A880] border-[#1C1B18]'
                  : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
              }`}
            >
              {drawerFocus !== 'closed' ? 'Masquer mouvements' : 'Mouvements du jour'}
            </button>
          )}

          {onOpenCalendar && (
            <button
              type="button"
              onClick={onOpenCalendar}
              className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-stone-700 bg-white border border-stone-200 hover:bg-stone-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <CalendarDays className="w-3.5 h-3.5 text-[#927244]" />
              <span>Calendrier</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setIsCollapsed((prev) => !prev);
              if (!isCollapsed) setDrawerFocus('closed');
            }}
            className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-200/60 transition-colors cursor-pointer"
            title={isCollapsed ? 'Développer le récapitulatif du jour' : 'Réduire le widget'}
            aria-expanded={!isCollapsed}
          >
            {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Corps à 3 colonnes : Taux d'occupation / Arrivées / Départs */}
      {!isCollapsed && (
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-stone-200">
          {/* 1. Taux d'occupation actuel */}
          <div className="p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-stone-600">
                <Bed className="w-4 h-4 text-[#927244]" />
                <span>Taux d'occupation actuel</span>
              </div>
              {onOpenOccupancyDashboard && (
                <button
                  type="button"
                  onClick={onOpenOccupancyDashboard}
                  className="text-[11px] font-semibold text-stone-500 hover:text-stone-900 inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                >
                  <span>Détails</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              )}
            </div>

            <div>
              <div className="flex items-baseline gap-2.5">
                <span className="text-3xl font-bold font-mono tabular-nums text-stone-900 tracking-tight">
                  {summary.occupancyRate}%
                </span>
                <span className="text-xs font-mono tabular-nums text-stone-500">
                  {summary.occupiedCount} / {summary.totalRooms} chambres occupées
                </span>
              </div>

              {/* Barre de jauge simple et lisible */}
              <div className="w-full h-1.5 bg-stone-100 rounded-full mt-2.5 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    summary.occupancyRate >= 80
                      ? 'bg-emerald-600'
                      : summary.occupancyRate >= 40
                      ? 'bg-[#C5A880]'
                      : 'bg-stone-600'
                  }`}
                  style={{ width: `${Math.min(100, summary.occupancyRate)}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500 tabular-nums">
              <span className="font-medium text-emerald-700">
                {summary.availableCount} disponible{summary.availableCount > 1 ? 's' : ''}
              </span>
              {summary.readyCleanCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{summary.readyCleanCount} prête{summary.readyCleanCount > 1 ? 's' : ''}</span>
                </>
              )}
              {summary.blockedNotOccupiedCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-700 font-medium">
                    {summary.blockedNotOccupiedCount} en maintenance
                  </span>
                </>
              )}
            </div>
          </div>

          {/* 2. Arrivées prévues aujourd'hui */}
          <div className="p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-stone-600">
                <LogIn className="w-4 h-4 text-emerald-700" />
                <span>Arrivées prévues aujourd'hui</span>
              </div>
              <button
                type="button"
                onClick={() => toggleDrawer('arrivals')}
                className="text-[11px] font-semibold text-stone-500 hover:text-stone-900 cursor-pointer whitespace-nowrap"
              >
                {drawerFocus === 'arrivals' ? 'Fermer' : 'Voir liste'}
              </button>
            </div>

            <div className="flex items-baseline gap-2.5">
              <span className="text-3xl font-bold font-mono tabular-nums text-stone-900 tracking-tight">
                {summary.arrivalsToday.length}
              </span>
              <span className="text-xs font-medium text-stone-500">
                {summary.arrivalsToday.length === 0
                  ? 'Aucune arrivée prévue'
                  : summary.pendingArrivalsCount > 0
                  ? `${summary.pendingArrivalsCount} en attente de check-in`
                  : 'Toutes enregistrées'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-stone-500 tabular-nums">
              <span>
                {summary.checkedInArrivalsCount} déjà arrivée{summary.checkedInArrivalsCount > 1 ? 's' : ''}
                {' · '}
                {summary.pendingArrivalsCount} attendue{summary.pendingArrivalsCount > 1 ? 's' : ''}
              </span>
              {onOpenReservations && (
                <button
                  type="button"
                  onClick={onOpenReservations}
                  className="text-[11px] font-semibold text-[#927244] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Réservations
                </button>
              )}
            </div>
          </div>

          {/* 3. Départs prévus aujourd'hui */}
          <div className="p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-stone-600">
                <LogOut className="w-4 h-4 text-amber-700" />
                <span>Départs prévus aujourd'hui</span>
              </div>
              <button
                type="button"
                onClick={() => toggleDrawer('departures')}
                className="text-[11px] font-semibold text-stone-500 hover:text-stone-900 cursor-pointer whitespace-nowrap"
              >
                {drawerFocus === 'departures' ? 'Fermer' : 'Voir liste'}
              </button>
            </div>

            <div className="flex items-baseline gap-2.5">
              <span className="text-3xl font-bold font-mono tabular-nums text-stone-900 tracking-tight">
                {summary.departuresToday.length}
              </span>
              <span className="text-xs font-medium text-stone-500">
                {summary.departuresToday.length === 0
                  ? 'Aucun départ prévu'
                  : summary.pendingDeparturesCount > 0
                  ? `${summary.pendingDeparturesCount} check-out à effectuer`
                  : 'Toutes les chambres libérées'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-stone-500 tabular-nums">
              <span>
                {summary.completedDeparturesCount} terminé{summary.completedDeparturesCount > 1 ? 's' : ''}
                {' · '}
                {summary.pendingDeparturesCount} à libérer
              </span>
              {onCreateReservation && (
                <button
                  type="button"
                  onClick={onCreateReservation}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#927244] hover:underline cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3 h-3" />
                  <span>Nouvelle résa</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tiroir dépliable des mouvements du jour (Arrivées & Départs) */}
      {!isCollapsed && drawerFocus !== 'closed' && (
        <div className="border-t border-stone-200 bg-stone-50/40 px-4 sm:px-5 py-4">
          <div
            className={`grid gap-6 ${
              drawerFocus === 'all' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
            }`}
          >
            {(drawerFocus === 'all' || drawerFocus === 'arrivals') && (
              <div>
                <div className="flex items-center justify-between pb-2 border-b border-stone-200">
                  <span className="text-xs font-bold text-stone-800">
                    Arrivées du jour ({summary.arrivalsToday.length})
                  </span>
                  <span className="text-[11px] text-stone-500 tabular-nums">
                    {summary.pendingArrivalsCount} à accueillir
                  </span>
                </div>
                {summary.arrivalsToday.length === 0 ? (
                  <div className="py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-500">
                    <span>Aucune arrivée enregistrée pour aujourd'hui ({todayStr}).</span>
                    {onCreateReservation && (
                      <button
                        type="button"
                        onClick={onCreateReservation}
                        className="px-3 py-1.5 rounded-lg bg-[#1C1B18] text-[#C5A880] font-semibold text-xs hover:bg-stone-800 transition-colors cursor-pointer"
                      >
                        + Enregistrer une arrivée
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-stone-200/80">
                    {summary.arrivalsToday.map((res) => renderMovementRow(res, 'arrival'))}
                  </div>
                )}
              </div>
            )}

            {(drawerFocus === 'all' || drawerFocus === 'departures') && (
              <div>
                <div className="flex items-center justify-between pb-2 border-b border-stone-200">
                  <span className="text-xs font-bold text-stone-800">
                    Départs du jour ({summary.departuresToday.length})
                  </span>
                  <span className="text-[11px] text-stone-500 tabular-nums">
                    {summary.pendingDeparturesCount} à clôturer
                  </span>
                </div>
                {summary.departuresToday.length === 0 ? (
                  <div className="py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-500">
                    <span>Aucun check-out programmé pour aujourd'hui ({todayStr}).</span>
                    {onOpenCalendar && (
                      <button
                        type="button"
                        onClick={onOpenCalendar}
                        className="px-3 py-1.5 rounded-lg bg-white border border-stone-300 text-stone-800 font-semibold text-xs hover:bg-stone-100 transition-colors cursor-pointer"
                      >
                        Voir le calendrier
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-stone-200/80">
                    {summary.departuresToday.map((res) => renderMovementRow(res, 'departure'))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
