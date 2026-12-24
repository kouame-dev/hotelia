import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import {
  TypeChambreConfig,
  ChambreConfig,
  ExpenseItem,
  RevenueItem,
  ReservationNotification,
  UserProfile,
  ReservationType,
  PaymentMethod,
  ReservationItem,
  ReservationStatus,
  PaymentStatus,
  PaiementPartiel,
  UserRole,
  ThermalPrinterConfig,
  PaidService,
  ServiceOrder,
  ServiceOrderItem,
  PosProduct,
  PosSale,
  Entrepot,
  Fournisseur,
  StockItem,
  MouvementStock,
  BonAchat,
  FactureGlobaleData,
  OrderStatus,
  RestaurantTable,
  RestaurantMenuItem,
  RestaurantReservation,
  RestaurantOrder,
  RestaurantOrderItem,
  ClientAccount,
  ClientPushNotification,
  ClientSmsMessage,
  LoyaltyProgramConfig,
  PromoCoupon,
  NotificationCampaign,
  LoyaltyTransaction,
  LoyaltyTier,
  AuditLogEntry,
  AuditActionType,
  AuditFieldDiff,
  RestaurantStockAlert,
  StockAlertLevel,
  ConsumableStockAlert,
  ConsumableCategory,
  AppFeatureId,
  FeaturePermissionConfig,
  SubFeaturePermissionConfig,
  AppRoleDefinition,
  ActiveUserSession,
  EmailReminderLog,
  TransfertStockRecord,
  MaintenanceTicket,
  VersementCaisse,
  ShiftType,
  AclDiagnosticItem,
  HousekeepingStatus,
  HousekeepingRoomState,
  HousekeepingChecklist
} from '../types.ts';
import {
  generateConfirmationEmail,
  get24hReminderTiming
} from '../utils/emailReminderService.ts';
import {
  DEFAULT_ROLE_PERMISSIONS,
  INITIAL_ROLES_DEFINITIONS,
  buildSubFeaturePermissions
} from '../data/defaultRolePermissions.ts';
import {
  INITIAL_ROOM_TYPES,
  INITIAL_CHAMBRES,
  INITIAL_USER_PROFILES,
  INITIAL_ACTIVE_SESSIONS,
  INITIAL_NOTIFICATIONS,
  INITIAL_EXPENSES,
  INITIAL_REVENUES,
  INITIAL_RESERVATIONS,
  INITIAL_AUDIT_LOGS,
  DEFAULT_THERMAL_PRINTER_CONFIG,
  INITIAL_MAINTENANCE_TICKETS,
  INITIAL_VERSEMENTS_CAISSE
} from '../data/mockHotelData.ts';
import {
  INITIAL_HOUSEKEEPING_STATES,
  DEFAULT_HOUSEKEEPING_CHECKLIST
} from '../data/mockHousekeepingData.ts';
import {
  INITIAL_PAID_SERVICES,
  INITIAL_ENTREPOTS,
  INITIAL_FOURNISSEURS,
  INITIAL_STOCK_ITEMS,
  INITIAL_POS_PRODUCTS,
  INITIAL_MOUVEMENTS_STOCK,
  INITIAL_BONS_ACHAT,
  INITIAL_TRANSFERTS_STOCK,
  INITIAL_SERVICE_ORDERS,
  INITIAL_POS_SALES,
  INITIAL_RESTAURANT_STOCK_ALERTS,
  INITIAL_CONSUMABLE_STOCK_ALERTS
} from '../data/mockServicesAndStockData.ts';
import { getServiceImageUrl, getPosProductImageUrl } from '../utils/serviceImages.ts';
import {
  INITIAL_RESTAURANT_TABLES,
  INITIAL_RESTAURANT_MENU,
  INITIAL_RESTAURANT_RESERVATIONS,
  INITIAL_RESTAURANT_ORDERS
} from '../data/mockRestaurantData.ts';
import {
  DEFAULT_LOYALTY_CONFIG,
  INITIAL_CLIENT_ACCOUNTS,
  INITIAL_PROMO_COUPONS,
  INITIAL_CAMPAIGNS
} from '../data/mockClientLoyaltyData.ts';
import {
  playLuxuryBellSound,
  playCancellationAlertSound,
  playAlertChime,
  playStockAlertChime,
  playNotificationSoundByType
} from '../utils/soundNotification.ts';
import {
  safeGetItem,
  safeSetItem,
  safeRemoveItem,
  logChromeDiagnostic
} from '../utils/safeStorage.ts';

export interface SoundNotificationConfig {
  enabled: boolean;
  volume: number; // 0 à 1
  onNewReservation: boolean;
  onCancellation: boolean;
  onStockAlert: boolean;
  onPayment: boolean;
}

export const DEFAULT_SOUND_CONFIG: SoundNotificationConfig = {
  enabled: true,
  volume: 0.85,
  onNewReservation: true,
  onCancellation: true,
  onStockAlert: true,
  onPayment: true
};

export interface SoundToastAlert {
  id: string;
  type: 'nouvelle' | 'annulation' | 'stock' | 'paiement';
  title: string;
  details: string;
  chambreNumero?: string;
  clientNom?: string;
  montant?: number;
  timestamp: string;
}

interface HotelDataContextType {
  // 1. Types de Chambres
  roomTypes: TypeChambreConfig[];
  addRoomType: (newType: Omit<TypeChambreConfig, 'id'>) => void;
  updateRoomType: (id: string, updated: Partial<TypeChambreConfig>) => void;
  deleteRoomType: (id: string) => void;

  // 2. Chambres physiques
  chambres: ChambreConfig[];
  addChambre: (newChambre: Omit<ChambreConfig, 'id'>) => void;
  updateChambre: (id: string, updated: Partial<ChambreConfig>) => void;
  deleteChambre: (id: string) => void;

  // 2b. Module Gouvernante & Suivi du Nettoyage des Chambres (Temps Réel)
  housekeepingStates: Record<string, HousekeepingRoomState>;
  updateHousekeepingStatus: (
    chambreNumero: string,
    statutNettoyage: HousekeepingStatus,
    extra?: Partial<HousekeepingRoomState>
  ) => void;
  assignHousekeepingStaff: (chambreNumero: string, femmeDeChambre: string) => void;
  performHousekeepingInspection: (
    chambreNumero: string,
    checklist: HousekeepingChecklist,
    notes?: string,
    conforme?: boolean
  ) => void;
  quickResetHousekeepingTour: () => void;

  // 3. Utilisateurs & Profils (Gestion Super Admin)
  userProfiles: Record<string, UserProfile>;
  usersList: UserProfile[];
  currentUserProfile: UserProfile;
  activeProfileKey: string;
  updateCurrentUserProfile: (updated: Partial<UserProfile>) => void;
  addUserProfile: (newUser: Omit<UserProfile, 'id'>) => UserProfile;
  updateUserProfile: (id: string, updated: Partial<UserProfile>) => void;
  deleteUserProfile: (id: string) => void;
  toggleUserStatus: (id: string) => void;
  switchUserRole: (keyOrRole: string) => void;

  // 3b. Gestion Dynamique des Rôles & Permissions par Fonctionnalité (Ajouter, Modifier, Supprimer, Activer)
  rolesList: AppRoleDefinition[];
  updateRolePermissions: (roleName: UserRole, permissions: Record<AppFeatureId, FeaturePermissionConfig>) => void;
  updateRoleSubFeaturePermission: (roleName: UserRole, featureId: AppFeatureId, subFeatureId: string, subPerm: Partial<SubFeaturePermissionConfig>) => void;
  resetRolePermissionsToDefault: (roleName: UserRole) => void;
  updateUserFeaturePermissions: (userId: string, permissions: Partial<Record<AppFeatureId, FeaturePermissionConfig>>) => void;
  updateUserSubFeaturePermission: (userId: string, featureId: AppFeatureId, subFeatureId: string, subPerm: Partial<SubFeaturePermissionConfig>) => void;
  hasPermission: (featureId: AppFeatureId, action?: 'activate' | 'add' | 'edit' | 'delete', subFeatureId?: string) => boolean;
  canUserPerform: (userId: string, featureId: AppFeatureId, action?: 'activate' | 'add' | 'edit' | 'delete', subFeatureId?: string) => boolean;
  addCustomRole: (newRole: AppRoleDefinition) => void;
  deleteCustomRole: (roleId: string) => void;

  // 3b-bis. Diagnostic & Resynchronisation Forcée des Permissions ACL Hébergement (Gantt, Calendrier)
  resyncHebergementPermissions: (targetRoles?: UserRole[]) => {
    success: boolean;
    message: string;
    affectedUsers: string[];
    details: string[];
  };
  getAclDiagnosticReport: () => AclDiagnosticItem[];

  // 3c. Suivi Simplifié des Employés Connectés & Réinitialisation des Accès en 1 Clic
  activeSessions: ActiveUserSession[];
  connectedEmployeesCount: number;
  resetEmployeeAccess: (sessionId: string, mode?: 'reconnect' | 'revoke_and_reset_pin' | 'suspend') => { success: boolean; message: string; newPin?: string };
  resetAllEmployeesAccess: () => { count: number; message: string };
  disconnectEmployeeSession: (sessionId: string) => void;

  // 4. Imprimante Thermique Paramétrable
  thermalPrinterConfig: ThermalPrinterConfig;
  updateThermalPrinterConfig: (config: Partial<ThermalPrinterConfig>) => void;

  // 4. Notifications sonores & visuelles
  notifications: ReservationNotification[];
  allNotifications: ReservationNotification[];
  unreadCount: number;
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  simulateNewIncomingReservation: (customData?: Partial<ReservationNotification>) => void;
  simulateNewRestaurantReservation: (customData?: Partial<ReservationNotification>) => void;
  simulateCancellation: (reservationId?: string) => void;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  soundConfig: SoundNotificationConfig;
  updateSoundConfig: (cfg: Partial<SoundNotificationConfig>) => void;
  playTestNotificationSound: (type: 'reservation_nouvelle' | 'reservation_annulee' | 'stock_alerte' | 'paiement') => void;
  activeSoundToast: SoundToastAlert | null;
  dismissSoundToast: () => void;

  // 5. Dépenses (Ménage, Réparations, Sorties de Caisse, etc.)
  expenses: ExpenseItem[];
  addExpense: (newExpense: Omit<ExpenseItem, 'id'>) => ExpenseItem;
  updateExpense: (id: string, updated: Partial<ExpenseItem>) => void;
  deleteExpense: (id: string) => void;

  // 6. Entrées Financières & Rapports
  revenues: RevenueItem[];
  addRevenue: (newRevenue: Omit<RevenueItem, 'id'>) => void;

  // 7. Réservations de Chambres (Gestion Complète)
  reservations: ReservationItem[];
  addReservation: (newRes: Omit<ReservationItem, 'id' | 'dateCreation'>) => ReservationItem;
  updateReservation: (id: string, updated: Partial<ReservationItem>) => void;
  updateReservationStatus: (id: string, newStatus: ReservationStatus, cancelReason?: string) => void;
  deleteReservation: (id: string) => void;
  addPaiementPartiel: (reservationId: string, paiement: Omit<PaiementPartiel, 'id'>) => PaiementPartiel;
  deletePaiementPartiel: (reservationId: string, paiementId: string) => void;
  pendingReservationsCount: number;
  completedReservationsCount: number;
  cancelledReservationsCount: number;

  // 7c. Rappel automatique 24h par email (Réservations confirmées)
  emailRemindersLogs: EmailReminderLog[];
  send24hEmailReminder: (reservationId: string, force?: boolean) => { success: boolean; message: string; emailLog?: EmailReminderLog };

  // 7b. Journal d'Audit des modifications de réservations
  auditLogs: AuditLogEntry[];
  addAuditLog: (entry: Omit<AuditLogEntry, 'id' | 'timestamp'> & { timestamp?: string }) => AuditLogEntry;
  clearAuditLogs: () => void;

  // 8. Services Payants (Catalogue & Tarifs)
  paidServices: PaidService[];
  addPaidService: (newService: Omit<PaidService, 'id'>) => PaidService;
  updatePaidService: (id: string, updated: Partial<PaidService>) => void;
  deletePaidService: (id: string) => void;
  togglePaidServiceStatus: (id: string) => void;

  // 9. Commandes de Services
  serviceOrders: ServiceOrder[];
  addServiceOrder: (newOrder: Omit<ServiceOrder, 'id' | 'numeroCommande'>) => ServiceOrder;
  updateServiceOrder: (id: string, updated: Partial<ServiceOrder>) => void;
  updateServiceOrderStatus: (id: string, newStatus: OrderStatus) => void;
  deleteServiceOrder: (id: string) => void;

  // 10. Point de Vente (POS Caisse Restaurant / Bar / Services)
  posProducts: PosProduct[];
  addPosProduct: (newProduct: Omit<PosProduct, 'id'>) => PosProduct;
  updatePosProduct: (id: string, updated: Partial<PosProduct>) => void;
  deletePosProduct: (id: string) => void;
  posSales: PosSale[];
  addPosSale: (newSale: Omit<PosSale, 'id' | 'numeroTicket'>) => PosSale;
  deletePosSale: (id: string) => void;

  // 11. Gestion de Stock & Entrepôts
  entrepots: Entrepot[];
  addEntrepot: (newEntrepot: Omit<Entrepot, 'id'>) => Entrepot;
  updateEntrepot: (id: string, updated: Partial<Entrepot>) => void;
  deleteEntrepot: (id: string) => void;

  fournisseurs: Fournisseur[];
  addFournisseur: (newFournisseur: Omit<Fournisseur, 'id'>) => Fournisseur;
  updateFournisseur: (id: string, updated: Partial<Fournisseur>) => void;
  deleteFournisseur: (id: string) => void;

  stockItems: StockItem[];
  addStockItem: (newItem: Omit<StockItem, 'id'>) => StockItem;
  updateStockItem: (id: string, updated: Partial<StockItem>) => void;
  deleteStockItem: (id: string) => void;
  adjustStockQuantity: (
    id: string,
    delta: number,
    type: MouvementStock['type'],
    motif: string,
    refDoc?: string
  ) => void;

  mouvementsStock: MouvementStock[];
  addMouvementStock: (mvt: Omit<MouvementStock, 'id'>) => void;

  bonsAchat: BonAchat[];
  addBonAchat: (newBon: Omit<BonAchat, 'id' | 'numero'>) => BonAchat;
  receptionnerBonAchat: (id: string) => void;

  // 11-bis. Transferts Inter-Entrepôts Multi-Entrepôts
  transfertsStock: TransfertStockRecord[];
  transferStockBetweenWarehouses: (params: {
    sourceItemId: string;
    targetEntrepotId: string;
    quantite: number;
    motif?: string;
  }) => boolean;

  // 11b. Alertes & Notifications de Stocks Restaurant (Seuils Critiques & Réapprovisionnements)
  restaurantStockAlerts: RestaurantStockAlert[];
  unreadStockAlertsCount: number;
  acquitterStockAlert: (alertId: string) => void;
  acquitterAllStockAlerts: () => void;
  reapprovisionnerStockArticle: (articleId: string, quantiteAjout: number, motif?: string) => void;
  genererBonsAchatAutoPourStocksCritiques: (articleIds?: string[]) => BonAchat[];
  simulerAlerteStockRestaurant: (articleId?: string) => void;
  updateArticleSeuilAlerte: (articleId: string, nouveauSeuil: number) => void;

  // 11c. Alertes & Notifications Automatiques Consommables d'Hôtel (Chef de Réception & Gouvernante)
  consumableStockAlerts: ConsumableStockAlert[];
  unreadConsumableAlertsCount: number;
  acquitterConsumableAlert: (alertId: string) => void;
  acquitterAllConsumableAlerts: () => void;
  mettreAJourSeuilConsommable: (articleId: string, nouveauSeuil: number) => void;
  ajusterStockConsommable: (articleId: string, nouvelleQuantite: number, raison?: string) => void;
  genererBonCommandeConsommables: (alertIds: string[]) => { bonNumero: string; articlesCount: number; montantTotal: number };
  simulerAlerteConsommables: (targetArticleId?: string) => void;

  // 12. Facture Globale Consolidée
  generateGlobalInvoice: (reservationId?: string, chambreNumero?: string) => FactureGlobaleData | null;

  // 13. Module Restaurant & POS Restaurant
  restaurantTables: RestaurantTable[];
  addRestaurantTable: (table: Omit<RestaurantTable, 'id'>) => void;
  updateRestaurantTable: (id: string, updated: Partial<RestaurantTable>) => void;
  deleteRestaurantTable: (id: string) => void;

  restaurantMenuItems: RestaurantMenuItem[];
  addRestaurantMenuItem: (item: Omit<RestaurantMenuItem, 'id'>) => void;
  updateRestaurantMenuItem: (id: string, updated: Partial<RestaurantMenuItem>) => void;
  deleteRestaurantMenuItem: (id: string) => void;

  restaurantReservations: RestaurantReservation[];
  addRestaurantReservation: (res: Omit<RestaurantReservation, 'id' | 'reference' | 'dateCreation'>) => RestaurantReservation;
  updateRestaurantReservationStatus: (id: string, status: RestaurantReservation['statut'], tableNumero?: string) => void;
  validerAcompteRestaurantReservation: (
    id: string,
    montant: number,
    modePaiement: PaymentMethod | string,
    reference?: string,
    note?: string
  ) => void;
  deleteRestaurantReservation: (id: string) => void;

  restaurantOrders: RestaurantOrder[];
  addRestaurantOrder: (order: Omit<RestaurantOrder, 'id' | 'numeroCommande'>) => RestaurantOrder;
  updateRestaurantOrder: (id: string, updated: Partial<RestaurantOrder>) => void;
  closeRestaurantOrder: (
    id: string,
    modePaiement: PaymentMethod | 'Note sur Chambre',
    chambreNumero?: string,
    montantVerse?: number,
    monnaieRendue?: number,
    reservationId?: string
  ) => void;
  deleteRestaurantOrder: (id: string) => void;

  // 14. Espace Client, Fidélité, Codes Promos, Notifications Push & SMS
  clientAccounts: ClientAccount[];
  activeClientAccount: ClientAccount | null;
  setActiveClientAccount: (client: ClientAccount | null) => void;
  registerClientAccount: (data: {
    nom: string;
    email: string;
    telephone: string;
    ville?: string;
    pays?: string;
    codePin?: string;
  }) => ClientAccount;
  loginClientAccount: (identifier: string, pin?: string) => ClientAccount | null;
  logoutClientAccount: () => void;
  updateClientAccount: (id: string, updated: Partial<ClientAccount>) => void;
  deleteClientAccount: (id: string) => void;

  loyaltyConfig: LoyaltyProgramConfig;
  updateLoyaltyConfig: (updated: Partial<LoyaltyProgramConfig>) => void;

  promoCoupons: PromoCoupon[];
  addPromoCoupon: (coupon: Omit<PromoCoupon, 'id' | 'nbUtilisationsActuelles'>) => PromoCoupon;
  updatePromoCoupon: (id: string, updated: Partial<PromoCoupon>) => void;
  deletePromoCoupon: (id: string) => void;
  togglePromoCoupon: (id: string) => void;

  campaigns: NotificationCampaign[];
  sendCampaign: (
    campaign: Omit<NotificationCampaign, 'id' | 'dateEnvoi' | 'heureEnvoi' | 'nbDestinataires'>
  ) => NotificationCampaign;
  markClientNotificationAsRead: (clientId: string, notifId: string) => void;
  creditLoyaltyPoints: (
    clientId: string,
    points: number,
    motif: string,
    type?: LoyaltyTransaction['type'],
    montantFacture?: number
  ) => void;
  debitLoyaltyPoints: (clientId: string, points: number, motif: string) => boolean;

  // 15. Gestion des Travaux de Maintenance & Blocage des Chambres
  maintenanceTickets: MaintenanceTicket[];
  addMaintenanceTicket: (ticket: Omit<MaintenanceTicket, 'id' | 'dateSignalement' | 'heureSignalement'>) => MaintenanceTicket;
  updateMaintenanceTicket: (id: string, updated: Partial<MaintenanceTicket>) => void;
  deleteMaintenanceTicket: (id: string) => void;
  toggleRoomMaintenanceBlock: (chambreNumero: string, block: boolean, ticketId?: string) => void;
  resolveMaintenanceTicket: (ticketId: string, notes?: string, coutReel?: number) => void;
  activeMaintenanceTicketsCount: number;
  blockedRoomsCount: number;

  // 16. Système de Gestion des Versements de Caisse (Matin / Soir)
  versementsCaisse: VersementCaisse[];
  addVersementCaisse: (
    versement: Omit<VersementCaisse, 'id' | 'numeroRecu' | 'dateCreation' | 'montantTotal'>
  ) => VersementCaisse;
  updateVersementCaisse: (id: string, updated: Partial<VersementCaisse>) => void;
  deleteVersementCaisse: (id: string) => void;
}

const HotelDataContext = createContext<HotelDataContextType | undefined>(undefined);

// Clé de versionnement des données tarifaires : force le rafraîchissement des caches locaux vers les nouveaux tarifs FCFA
const CURRENT_PRICING_DATA_VERSION = 'v5_fcfa_rates_10k_13k_15k_20k_25k_h2500';

try {
  if (typeof window !== 'undefined') {
    const storedVersion = localStorage.getItem('hotelia_pricing_data_version');
    if (storedVersion !== CURRENT_PRICING_DATA_VERSION) {
      localStorage.setItem('hotelia_pricing_data_version', CURRENT_PRICING_DATA_VERSION);
      localStorage.removeItem('hotelia_room_types');
      localStorage.removeItem('hotelia_chambres');
      localStorage.removeItem('hotelia_reservations');
      localStorage.removeItem('hotelia_revenues');
      localStorage.removeItem('hotelia_expenses');
      localStorage.removeItem('hotelia_notifications');
      localStorage.removeItem('hotelia_audit_logs');
    }
  }
} catch (e) {
  console.warn('LocalStorage versioning check failed:', e);
}

export const HotelDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // --- A. État Types de chambres ---
  const [roomTypes, setRoomTypes] = useState<TypeChambreConfig[]>(() => {
    try {
      const saved = localStorage.getItem('hotelia_room_types');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Si d'anciens prix en devises basses, tarif horaire différent de 2500 ou prix non conformes (10000, 13000, 15000, 20000, 25000)
          const needsMigration = parsed.some(
            (t: any) =>
              t.prixNuitDefaut < 1000 ||
              t.prixHeureDefaut !== 2500 ||
              ![10000, 13000, 15000, 20000, 25000].includes(t.prixNuitDefaut)
          );
          if (!needsMigration) return parsed;
        }
      }
      return INITIAL_ROOM_TYPES;
    } catch {
      return INITIAL_ROOM_TYPES;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_room_types', JSON.stringify(roomTypes));
  }, [roomTypes]);

  const addRoomType = (newType: Omit<TypeChambreConfig, 'id'>) => {
    const id = `type-${Date.now()}`;
    setRoomTypes((prev) => [...prev, { ...newType, id }]);
  };

  const updateRoomType = (id: string, updated: Partial<TypeChambreConfig>) => {
    setRoomTypes((prev) => prev.map((t) => (t.id === id ? { ...t, ...updated } : t)));
    // Répercuter également le nom du type sur les chambres physiques associées
    if (updated.nom) {
      setChambres((prev) =>
        prev.map((c) => (c.typeId === id ? { ...c, typeNom: updated.nom! } : c))
      );
    }
  };

  const deleteRoomType = (id: string) => {
    setRoomTypes((prev) => prev.filter((t) => t.id !== id));
  };

  // --- B. État Chambres physiques ---
  const [chambres, setChambres] = useState<ChambreConfig[]>(() => {
    try {
      const saved = safeGetItem('hotelia_chambres');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const needsMigration = parsed.some(
            (c: any) =>
              c.prixNuit < 1000 ||
              c.prixHeure !== 2500 ||
              ![10000, 13000, 15000, 20000, 25000].includes(c.prixNuit)
          );
          if (!needsMigration) return parsed;
        }
      }
      return INITIAL_CHAMBRES;
    } catch {
      return INITIAL_CHAMBRES;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_chambres', JSON.stringify(chambres));
  }, [chambres]);

  const addChambre = (newChambre: Omit<ChambreConfig, 'id'>) => {
    const id = newChambre.numero;
    setChambres((prev) => [...prev, { ...newChambre, id }]);
  };

  const updateChambre = (id: string, updated: Partial<ChambreConfig>) => {
    setChambres((prev) => prev.map((c) => (c.id === id ? { ...c, ...updated } : c)));
  };

  const deleteChambre = (id: string) => {
    setChambres((prev) => prev.filter((c) => c.id !== id));
  };

  // --- C. Profils Utilisateurs & Gestion des Rôles (Super Admin) ---
  const [userProfiles, setUserProfiles] = useState<Record<string, UserProfile>>(() => {
    try {
      const saved = safeGetItem('hotelia_user_profiles');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          // Normalisation si stocké sous forme de tableau
          const map: Record<string, UserProfile> = { ...INITIAL_USER_PROFILES };
          parsed.forEach((u: UserProfile) => {
            if (u.id === 'usr-1' || (u.role && u.role.includes('Directeur Général'))) map['directeur'] = u;
            else if (u.id === 'usr-2' || (u.role && u.role.includes('Chef de Réception'))) map['reception'] = u;
            else if (u.id === 'usr-3' || (u.role && u.role === 'Caisse')) map['caisse'] = u;
            else if (u.id === 'usr-restaurant-admin' || (u.role && u.role.includes('Directeur Restaurant'))) map['admin_restaurant'] = u;
            else if (u.id === 'usr-restaurant-caisse' || (u.role && u.role.includes('Caisse Restaurant'))) map['caisse_restaurant'] = u;
            else {
              const k = u.username ? u.username.toLowerCase().replace(/[^a-z0-9]/g, '_') : u.id;
              map[k] = u;
            }
          });
          return map;
        } else if (typeof parsed === 'object' && parsed !== null) {
          if (!parsed.directeur) parsed.directeur = INITIAL_USER_PROFILES.directeur;
          if (!parsed.reception) parsed.reception = INITIAL_USER_PROFILES.reception;
          if (!parsed.caisse) parsed.caisse = INITIAL_USER_PROFILES.caisse;
          if (!parsed.admin_restaurant) parsed.admin_restaurant = INITIAL_USER_PROFILES.admin_restaurant;
          if (!parsed.caisse_restaurant) parsed.caisse_restaurant = INITIAL_USER_PROFILES.caisse_restaurant;
          return parsed;
        }
      }
      return INITIAL_USER_PROFILES;
    } catch {
      return INITIAL_USER_PROFILES;
    }
  });

  const [activeProfileKey, setActiveProfileKey] = useState<string>(() => {
    try {
      const savedKey = safeGetItem('hotelia_active_user_key');
      if (savedKey) return savedKey;
      return 'directeur';
    } catch {
      return 'directeur';
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_user_profiles', JSON.stringify(userProfiles));
  }, [userProfiles]);

  useEffect(() => {
    safeSetItem('hotelia_active_user_key', activeProfileKey);
  }, [activeProfileKey]);

  const currentUserProfile = useMemo(() => {
    if (userProfiles[activeProfileKey]) {
      return userProfiles[activeProfileKey];
    }
    const profiles = Object.values(userProfiles);
    const byId = profiles.find((u) => u.id === activeProfileKey);
    if (byId) return byId;
    const byUsername = profiles.find((u) => u.username === activeProfileKey);
    if (byUsername) return byUsername;
    const byRole = profiles.find((u) => (u.role || '').toLowerCase() === activeProfileKey.toLowerCase());
    if (byRole) return byRole;
    return userProfiles.directeur || profiles[0] || INITIAL_USER_PROFILES.directeur;
  }, [userProfiles, activeProfileKey]);

  const usersList = Object.values(userProfiles);

  // --- Traçabilité & Journal d'Audit Système Centralisé (Audit Trail) ---
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() => {
    try {
      const saved = safeGetItem('hotelia_audit_logs');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const needsMigration = parsed.some((a: any) => typeof a.montantTotal === 'number' && a.montantTotal < 1000);
          if (!needsMigration) return parsed;
        }
      }
      return INITIAL_AUDIT_LOGS;
    } catch {
      return INITIAL_AUDIT_LOGS;
    }
  });

  useEffect(() => {
    try {
      safeSetItem('hotelia_audit_logs', JSON.stringify(auditLogs));
    } catch (e) {
      console.error('Erreur sauvegarde audit logs', e);
    }
  }, [auditLogs]);

  const addAuditLog = (
    entry: Omit<AuditLogEntry, 'id' | 'timestamp'> & { timestamp?: string }
  ): AuditLogEntry => {
    const newEntry: AuditLogEntry = {
      ...entry,
      id: `audit-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      timestamp: entry.timestamp || new Date().toISOString()
    };
    setAuditLogs((prev) => [newEntry, ...prev]);
    return newEntry;
  };

  const clearAuditLogs = () => {
    setAuditLogs([]);
    try {
      safeRemoveItem('hotelia_audit_logs');
    } catch (e) {
      console.error('Erreur purge journal audit', e);
    }
  };

  const updateCurrentUserProfile = (updated: Partial<UserProfile>) => {
    setUserProfiles((prev) => {
      // Résolution infaillible de la clé de profil (clé directe, par ID ou par username)
      const targetKey = prev[activeProfileKey]
        ? activeProfileKey
        : Object.keys(prev).find((k) => prev[k]?.id === currentUserProfile.id) ||
          Object.keys(prev).find((k) => prev[k]?.username === currentUserProfile.username) ||
          activeProfileKey;

      const updatedUser = {
        ...(prev[targetKey] || currentUserProfile),
        ...updated
      };

      const next = {
        ...prev,
        [targetKey]: updatedUser
      };

      // Synchronisation immédiate de la session active en localStorage
      try {
        safeSetItem('hotelia_backend_current_user', JSON.stringify({
          nom: updatedUser.nom,
          role: updatedUser.role,
          email: updatedUser.email
        }));
        safeSetItem('hotelia_active_user_key', targetKey);
      } catch {}

      return next;
    });
  };

  // --- B2. Espace Gouvernante & Suivi du Nettoyage des Chambres (Temps Réel) ---
  const [housekeepingStates, setHousekeepingStates] = useState<Record<string, HousekeepingRoomState>>(() => {
    try {
      const saved = safeGetItem('hotelia_housekeeping_states');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
          return parsed;
        }
      }
      return INITIAL_HOUSEKEEPING_STATES;
    } catch {
      return INITIAL_HOUSEKEEPING_STATES;
    }
  });

  useEffect(() => {
    try {
      safeSetItem('hotelia_housekeeping_states', JSON.stringify(housekeepingStates));
    } catch (e) {
      console.error('Erreur sauvegarde housekeeping states', e);
    }
  }, [housekeepingStates]);

  const updateHousekeepingStatus = (
    chambreNumero: string,
    statutNettoyage: HousekeepingStatus,
    extra?: Partial<HousekeepingRoomState>
  ) => {
    const nowTime = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const operatorName = currentUserProfile?.nom || 'Gouvernante Générale';

    setHousekeepingStates((prev) => {
      const current = prev[chambreNumero] || {
        chambreNumero,
        chambreNom: `Chambre ${chambreNumero}`,
        typeNom: chambres.find((c) => c.numero === chambreNumero)?.typeNom || 'Chambre Standard',
        etage: chambres.find((c) => c.numero === chambreNumero)?.etage || 1,
        statutNettoyage: 'sale',
        typeNettoyage: 'a_blanc',
        priorite: 'normale',
        dateDerniereModification: nowTime
      };

      const updatedState: HousekeepingRoomState = {
        ...current,
        statutNettoyage,
        dateDerniereModification: nowTime,
        ...(statutNettoyage === 'en_cours' && !current.heureDebut ? { heureDebut: nowTime } : {}),
        ...(statutNettoyage === 'inspecte'
          ? {
              inspectionConforme: true,
              heureFin: nowTime,
              gouvernanteResponsable: operatorName,
              scoreProprete: current.scoreProprete || 100
            }
          : {}),
        ...extra
      };

      return {
        ...prev,
        [chambreNumero]: updatedState
      };
    });

    // Mettre à jour également le statut de la chambre physique dans `chambres`
    setChambres((prev) =>
      prev.map((c) => {
        if (c.numero !== chambreNumero) return c;
        let newStatut = c.statut;
        if (statutNettoyage === 'inspecte') {
          if (c.statut === 'Ménage en cours') newStatut = 'Disponible';
        } else if (statutNettoyage === 'en_cours') {
          if (c.statut === 'Disponible') newStatut = 'Ménage en cours';
        }
        return {
          ...c,
          statut: newStatut,
          statutNettoyage
        };
      })
    );

    // Audit automatique
    const statutLabels: Record<HousekeepingStatus, string> = {
      sale: 'À nettoyer (Sale)',
      en_cours: 'Nettoyage en cours',
      propre: 'Propre (En attente inspection)',
      inspecte: 'Inspectée & Conforme (Prête pour Réception)'
    };

    addAuditLog({
      action: 'modification',
      actionLabel: `Ménage Ch. ${chambreNumero} : ${statutLabels[statutNettoyage]}`,
      module: 'reservations',
      severite: 'normale',
      reservationId: `HK-${chambreNumero}`,
      clientNom: `Chambre ${chambreNumero}`,
      chambreNumero,
      userName: operatorName,
      userRole: currentUserProfile?.role || 'Gouvernante',
      userEmail: currentUserProfile?.email,
      details: `Statut de nettoyage de la chambre ${chambreNumero} passé à "${statutLabels[statutNettoyage]}". Responsable: ${operatorName}.`
    });

    // Alerte en temps réel pour la Réception
    if (statutNettoyage === 'inspecte') {
      const inspectNotif: ReservationNotification = {
        id: `notif-hk-${Date.now()}`,
        source: 'hotel',
        timestamp: "À l'instant",
        titre: `✨ Chambre ${chambreNumero} Inspectée & Prête`,
        message: `La gouvernante ${operatorName} a validé la chambre ${chambreNumero}. Prête pour le check-in à la réception !`,
        clientNom: `Service des Étages (Ch. ${chambreNumero})`,
        clientTelephone: 'Gouvernante Générale',
        chambreNumero,
        montant: 0,
        modePaiement: 'Non applicable',
        dateReservation: new Date().toISOString().split('T')[0],
        lue: false
      };
      setNotifications((prev) => [inspectNotif, ...prev]);

      setActiveSoundToast({
        id: inspectNotif.id,
        type: 'nouvelle',
        title: `✨ Chambre ${chambreNumero} Prête`,
        details: `Inspectée & Certifiée par la Gouvernante`,
        chambreNumero,
        timestamp: "À l'instant"
      });
    }

    try {
      window.dispatchEvent(
        new CustomEvent('hotelia-housekeeping-update', {
          detail: { chambreNumero, statutNettoyage, timestamp: Date.now() }
        })
      );
    } catch {}
  };

  const assignHousekeepingStaff = (chambreNumero: string, femmeDeChambre: string) => {
    const nowTime = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    setHousekeepingStates((prev) => {
      const cur = prev[chambreNumero] || {
        chambreNumero,
        chambreNom: `Chambre ${chambreNumero}`,
        typeNom: 'Chambre',
        etage: 1,
        statutNettoyage: 'sale',
        typeNettoyage: 'a_blanc',
        priorite: 'normale',
        dateDerniereModification: nowTime
      };
      return {
        ...prev,
        [chambreNumero]: {
          ...cur,
          femmeDeChambre,
          dateDerniereModification: nowTime
        }
      };
    });
  };

  const performHousekeepingInspection = (
    chambreNumero: string,
    checklist: HousekeepingChecklist,
    notes?: string,
    conforme: boolean = true
  ) => {
    const values = Object.values(checklist);
    const score = Math.round((values.filter(Boolean).length / values.length) * 100);
    const isPassing = conforme && score >= 80;

    updateHousekeepingStatus(chambreNumero, isPassing ? 'inspecte' : 'en_cours', {
      checklist,
      inspectionConforme: isPassing,
      scoreProprete: score,
      notesGouvernante: notes || (score === 100 ? 'Contrôle parfait 100% conforme.' : `Contrôle effectué, score ${score}%.`),
      gouvernanteResponsable: currentUserProfile?.nom || 'Gouvernante Générale'
    });
  };

  const quickResetHousekeepingTour = () => {
    const nowTime = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    setHousekeepingStates((prev) => {
      const resetMap: Record<string, HousekeepingRoomState> = {};
      Object.keys(prev).forEach((num) => {
        resetMap[num] = {
          ...prev[num],
          statutNettoyage: 'sale',
          heureDebut: undefined,
          heureFin: undefined,
          inspectionConforme: false,
          dateDerniereModification: nowTime
        };
      });
      return resetMap;
    });
  };

  const addUserProfile = (newUser: Omit<UserProfile, 'id'>): UserProfile => {
    const newId = `usr-${Date.now()}`;
    const profileKey = newUser.username
      ? newUser.username.toLowerCase().replace(/[^a-z0-9]/g, '_')
      : `user_${Date.now()}`;

    const createdUser: UserProfile = {
      ...newUser,
      id: newId,
      status: newUser.status || 'actif',
      dateCreation: newUser.dateCreation || new Date().toISOString().split('T')[0],
      permissions: newUser.permissions || (
        newUser.role === 'Caisse'
          ? ['reservations', 'encaissements', 'facturation']
          : newUser.role === 'Chef de Réception'
          ? ['gantt', 'reservations', 'chambres', 'alertes']
          : ['all']
      )
    };

    setUserProfiles((prev) => ({
      ...prev,
      [profileKey]: createdUser
    }));

    return createdUser;
  };

  const updateUserProfile = (id: string, updated: Partial<UserProfile>) => {
    const userBefore = Object.values(userProfiles).find((u) => u.id === id);
    setUserProfiles((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(next)) {
        const user = next[key];
        if (user && user.id === id) {
          const mergedUser = {
            ...user,
            ...updated
          };
          next[key] = mergedUser;

          // Si l'utilisateur modifié est la session actuellement active, synchroniser le cache de session
          if (currentUserProfile.id === id) {
            try {
              safeSetItem('hotelia_backend_current_user', JSON.stringify({
                nom: mergedUser.nom,
                role: mergedUser.role,
                email: mergedUser.email
              }));
            } catch {}
          }
          break;
        }
      }
      return next;
    });

    if (userBefore && (updated.role || updated.status || updated.nom)) {
      addAuditLog({
        action: 'securite_utilisateur',
        actionLabel: `Mise à jour Compte Utilisateur (${userBefore.nom})`,
        module: 'utilisateurs',
        severite: updated.role ? 'critique' : 'normale',
        reservationId: userBefore.id,
        clientNom: `Utilisateur: ${userBefore.nom}`,
        chambreNumero: 'Sécurité ACL',
        userName: currentUserProfile?.nom || 'Administrateur',
        userRole: currentUserProfile?.role || 'Directeur Général',
        userEmail: currentUserProfile?.email,
        details: `Modification du compte ${userBefore.nom} (${userBefore.email}). ${updated.role ? `Rôle: "${userBefore.role}" ➔ "${updated.role}".` : ''} ${updated.status ? `Statut: "${updated.status}".` : ''}`
      });
    }
  };

  const deleteUserProfile = (id: string) => {
    const userToDelete = Object.values(userProfiles).find((u) => u.id === id);
    // Cannot delete main super admin
    setUserProfiles((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(next)) {
        const user = next[key];
        if (user && user.id === id) {
          if (key === 'directeur') {
            alert('Le compte Directeur Général principal ne peut pas être supprimé.');
            return prev;
          }
          delete next[key];
          break;
        }
      }
      return next;
    });
    if (currentUserProfile.id === id) {
      setActiveProfileKey('directeur');
    }

    if (userToDelete && userToDelete.id !== 'usr-1') {
      addAuditLog({
        action: 'suppression',
        actionLabel: `Suppression Compte Utilisateur (${userToDelete.nom})`,
        module: 'utilisateurs',
        severite: 'critique',
        reservationId: userToDelete.id,
        clientNom: `Utilisateur: ${userToDelete.nom}`,
        chambreNumero: 'Sécurité ACL',
        userName: currentUserProfile?.nom || 'Administrateur',
        userRole: currentUserProfile?.role || 'Directeur Général',
        userEmail: currentUserProfile?.email,
        details: `Suppression définitive du compte utilisateur de ${userToDelete.nom} (${userToDelete.email}, rôle: ${userToDelete.role}).`
      });
    }
  };

  const toggleUserStatus = (id: string) => {
    setUserProfiles((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(next)) {
        const user = next[key];
        if (user && user.id === id) {
          if (key === 'directeur') {
            alert('Le compte Super Admin ne peut pas être suspendu.');
            return prev;
          }
          const currentStatus = user.status || 'actif';
          next[key] = {
            ...user,
            status: currentStatus === 'actif' ? 'suspendu' : 'actif'
          };
          break;
        }
      }
      return next;
    });
  };

  const switchUserRole = (keyOrRole: string) => {
    let resolvedKey = 'directeur';

    // 1. Clé de profil directe
    if (userProfiles[keyOrRole]) {
      resolvedKey = keyOrRole;
    } else {
      const profilesList = Object.entries(userProfiles) as [string, UserProfile][];
      // 2. Par ID
      const foundById = profilesList.find(([, u]) => u.id === keyOrRole);
      if (foundById) {
        resolvedKey = foundById[0];
      } else {
        // 3. Par nom d'utilisateur (username)
        const foundByUsername = profilesList.find(([, u]) => u.username === keyOrRole);
        if (foundByUsername) {
          resolvedKey = foundByUsername[0];
        } else {
          // 4. Par rôle exact
          const normalized = keyOrRole.toLowerCase().trim();
          const foundByRole = profilesList.find(([, u]) => (u.role || '').toLowerCase() === normalized);
          if (foundByRole) {
            resolvedKey = foundByRole[0];
          } else if (normalized.includes('caisse restaurant') || normalized === 'caisserestaurant') {
            resolvedKey = 'caisse_restaurant';
          } else if (normalized.includes('directeur restaurant') || normalized.includes('admin restaurant')) {
            resolvedKey = 'admin_restaurant';
          } else if (normalized === 'caisse' || normalized.includes('caisse hôtel') || normalized.includes('caisse hotel')) {
            resolvedKey = 'caisse';
          } else if (normalized.includes('réception') || normalized.includes('reception')) {
            resolvedKey = 'reception';
          } else {
            resolvedKey = 'directeur';
          }
        }
      }
    }

    setActiveProfileKey(resolvedKey);
    const targetUser = userProfiles[resolvedKey] || INITIAL_USER_PROFILES[resolvedKey] || INITIAL_USER_PROFILES.directeur;
    try {
      safeSetItem('hotelia_backend_current_user', JSON.stringify({
        nom: targetUser.nom,
        role: targetUser.role,
        email: targetUser.email
      }));
      safeSetItem('hotelia_active_user_key', resolvedKey);
    } catch {}
  };

  // --- C2. Gestion Dynamique des Rôles & Permissions par Fonctionnalité (Ajouter, Modifier, Supprimer, Activer) ---
  const [rolesList, setRolesList] = useState<AppRoleDefinition[]>(() => {
    try {
      const saved = safeGetItem('hotelia_roles_permissions');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Migration automatique des permissions pour intégrer les sous-fonctionnalités et la suppression
          return parsed.map((role: AppRoleDefinition) => {
            const defaultRolePerms = DEFAULT_ROLE_PERMISSIONS[role.roleName];
            const updatedPerms = { ...role.permissions };
            (Object.keys(DEFAULT_ROLE_PERMISSIONS['Directeur Général']) as AppFeatureId[]).forEach((fId) => {
              const currentFeat = updatedPerms[fId];
              const defaultFeat = defaultRolePerms?.[fId];
              if (!currentFeat) {
                updatedPerms[fId] = defaultFeat || { canActivate: false, canAdd: false, canEdit: false, canDelete: false, subFeatures: {} };
              } else if (!currentFeat.subFeatures || Object.keys(currentFeat.subFeatures).length === 0) {
                updatedPerms[fId] = {
                  ...currentFeat,
                  canDelete: currentFeat.canDelete !== undefined ? currentFeat.canDelete : (defaultFeat?.canDelete ?? false),
                  subFeatures: defaultFeat?.subFeatures || buildSubFeaturePermissions(fId, currentFeat)
                };
              }
            });
            return { ...role, permissions: updatedPerms };
          });
        }
      }
    } catch {}
    return INITIAL_ROLES_DEFINITIONS;
  });

  useEffect(() => {
    safeSetItem('hotelia_roles_permissions', JSON.stringify(rolesList));
  }, [rolesList]);

  const updateRolePermissions = (roleName: UserRole, permissions: Record<AppFeatureId, FeaturePermissionConfig>) => {
    setRolesList((prev) =>
      prev.map((role) =>
        role.roleName === roleName
          ? { ...role, permissions: { ...role.permissions, ...permissions } }
          : role
      )
    );
  };

  const updateRoleSubFeaturePermission = (
    roleName: UserRole,
    featureId: AppFeatureId,
    subFeatureId: string,
    subPerm: Partial<SubFeaturePermissionConfig>
  ) => {
    setRolesList((prev) =>
      prev.map((role) => {
        if (role.roleName !== roleName) return role;
        const currentFeat = role.permissions[featureId] || {
          canActivate: false,
          canAdd: false,
          canEdit: false,
          canDelete: false,
          subFeatures: {}
        };
        const currentSub = currentFeat.subFeatures?.[subFeatureId] || {
          canActivate: currentFeat.canActivate,
          canAdd: currentFeat.canAdd,
          canEdit: currentFeat.canEdit,
          canDelete: currentFeat.canDelete ?? false
        };
        const updatedSub: SubFeaturePermissionConfig = {
          ...currentSub,
          ...subPerm
        };

        return {
          ...role,
          permissions: {
            ...role.permissions,
            [featureId]: {
              ...currentFeat,
              subFeatures: {
                ...(currentFeat.subFeatures || {}),
                [subFeatureId]: updatedSub
              }
            }
          }
        };
      })
    );
  };

  const resetRolePermissionsToDefault = (roleName: UserRole) => {
    const defaultPerms = DEFAULT_ROLE_PERMISSIONS[roleName];
    if (defaultPerms) {
      updateRolePermissions(roleName, defaultPerms);
    }
  };

  const updateUserFeaturePermissions = (userId: string, permissions: Partial<Record<AppFeatureId, FeaturePermissionConfig>>) => {
    setUserProfiles((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(next)) {
        if (next[key]?.id === userId) {
          next[key] = {
            ...next[key],
            customFeaturePermissions: {
              ...(next[key].customFeaturePermissions || {}),
              ...permissions
            }
          };
          break;
        }
      }
      return next;
    });
  };

  const updateUserSubFeaturePermission = (
    userId: string,
    featureId: AppFeatureId,
    subFeatureId: string,
    subPerm: Partial<SubFeaturePermissionConfig>
  ) => {
    setUserProfiles((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(next)) {
        if (next[key]?.id === userId) {
          const user = next[key];
          const customPerms = { ...(user.customFeaturePermissions || {}) };
          const currentFeat = customPerms[featureId] || {
            canActivate: false,
            canAdd: false,
            canEdit: false,
            canDelete: false,
            subFeatures: {}
          };
          const currentSub = currentFeat.subFeatures?.[subFeatureId] || {
            canActivate: currentFeat.canActivate,
            canAdd: currentFeat.canAdd,
            canEdit: currentFeat.canEdit,
            canDelete: currentFeat.canDelete ?? false
          };
          const updatedSub: SubFeaturePermissionConfig = {
            ...currentSub,
            ...subPerm
          };

          customPerms[featureId] = {
            ...currentFeat,
            subFeatures: {
              ...(currentFeat.subFeatures || {}),
              [subFeatureId]: updatedSub
            }
          };

          next[key] = {
            ...user,
            customFeaturePermissions: customPerms
          };
          break;
        }
      }
      return next;
    });
  };

  const addCustomRole = (newRole: AppRoleDefinition) => {
    setRolesList((prev) => [...prev, newRole]);
  };

  const deleteCustomRole = (roleId: string) => {
    setRolesList((prev) => prev.filter((r) => r.id !== roleId));
  };

  const canUserPerform = (
    userId: string,
    featureId: AppFeatureId,
    action: 'activate' | 'add' | 'edit' | 'delete' = 'activate',
    subFeatureId?: string
  ): boolean => {
    const user = (Object.values(userProfiles) as UserProfile[]).find((u) => u.id === userId);
    if (!user) return false;
    if (user.status === 'suspendu') return false;

    // 1. Priorité aux permissions personnalisées spécifiques à cet utilisateur (surcharges individuelles)
    if (user.customFeaturePermissions && user.customFeaturePermissions[featureId]) {
      const cfg = user.customFeaturePermissions[featureId]!;
      if (subFeatureId && cfg.subFeatures && cfg.subFeatures[subFeatureId]) {
        const subCfg = cfg.subFeatures[subFeatureId];
        if (action === 'activate') return !!subCfg.canActivate;
        if (action === 'add') return !!subCfg.canAdd && !!subCfg.canActivate;
        if (action === 'edit') return !!subCfg.canEdit && !!subCfg.canActivate;
        if (action === 'delete') return !!subCfg.canDelete && !!subCfg.canActivate;
      }
      if (action === 'activate') return !!cfg.canActivate;
      if (action === 'add') return !!cfg.canAdd && !!cfg.canActivate;
      if (action === 'edit') return !!cfg.canEdit && !!cfg.canActivate;
      if (action === 'delete') return !!cfg.canDelete && !!cfg.canActivate;
    }

    // 2. Matrice de permissions selon le rôle configuré (recherche stricte et non-ambiguë dans rolesList dynamique)
    const userRoleStr = (user.role || '').toLowerCase().trim();

    // A. Correspondance exacte par nom de rôle
    let roleDef = rolesList.find(
      (r) => r.roleName === user.role || r.roleName.toLowerCase() === userRoleStr
    );

    // B. Si pas de correspondance exacte, résolution canonique explicite (anti-collision)
    if (!roleDef) {
      let canonicalRole: UserRole | null = null;
      if (userRoleStr.includes('caisse restaurant') || userRoleStr === 'caisserestaurant') {
        canonicalRole = 'Caisse Restaurant';
      } else if (userRoleStr.includes('directeur restaurant') || userRoleStr.includes('admin restaurant') || userRoleStr.includes('direction restaurant')) {
        canonicalRole = 'Directeur Restaurant';
      } else if (userRoleStr === 'caisse' || userRoleStr.includes('caisse hôtel') || userRoleStr.includes('caisse hotel') || userRoleStr === 'caissier') {
        canonicalRole = 'Caisse';
      } else if (userRoleStr.includes('chef de réception') || userRoleStr.includes('chef reception') || userRoleStr.includes('chef de reception')) {
        canonicalRole = 'Chef de Réception';
      } else if (userRoleStr.includes('réceptionniste') || userRoleStr.includes('receptionniste') || userRoleStr.includes('reception')) {
        canonicalRole = 'Réceptionniste';
      } else if (userRoleStr.includes('gérant') || userRoleStr.includes('gerant')) {
        canonicalRole = 'Gérant';
      } else if (
        userRoleStr.includes('directeur général') ||
        userRoleStr.includes('directeur general') ||
        userRoleStr === 'super admin' ||
        userRoleStr === 'dg'
      ) {
        canonicalRole = 'Directeur Général';
      }

      if (canonicalRole) {
        roleDef = rolesList.find((r) => r.roleName === canonicalRole);
      }
    }

    if (roleDef && roleDef.permissions && roleDef.permissions[featureId]) {
      const perm = roleDef.permissions[featureId];
      if (subFeatureId && perm.subFeatures && perm.subFeatures[subFeatureId]) {
        const subPerm = perm.subFeatures[subFeatureId];
        if (action === 'activate') return !!subPerm.canActivate;
        if (action === 'add') return !!subPerm.canAdd && !!subPerm.canActivate;
        if (action === 'edit') return !!subPerm.canEdit && !!subPerm.canActivate;
        if (action === 'delete') return !!subPerm.canDelete && !!subPerm.canActivate;
      }
      if (action === 'activate') return !!perm.canActivate;
      if (action === 'add') return !!perm.canAdd && !!perm.canActivate;
      if (action === 'edit') return !!perm.canEdit && !!perm.canActivate;
      if (action === 'delete') return !!perm.canDelete && !!perm.canActivate;
    }

    // 3. Fallback si rôle présent dans DEFAULT_ROLE_PERMISSIONS
    const defaultPerms = DEFAULT_ROLE_PERMISSIONS[user.role as UserRole];
    if (defaultPerms && defaultPerms[featureId]) {
      const defPerm = defaultPerms[featureId];
      if (subFeatureId && defPerm.subFeatures && defPerm.subFeatures[subFeatureId]) {
        const sub = defPerm.subFeatures[subFeatureId];
        if (action === 'activate') return !!sub.canActivate;
        if (action === 'add') return !!sub.canAdd && !!sub.canActivate;
        if (action === 'edit') return !!sub.canEdit && !!sub.canActivate;
        if (action === 'delete') return !!sub.canDelete && !!sub.canActivate;
      }
      if (action === 'activate') return !!defPerm.canActivate;
      if (action === 'add') return !!defPerm.canAdd && !!defPerm.canActivate;
      if (action === 'edit') return !!defPerm.canEdit && !!defPerm.canActivate;
      if (action === 'delete') return !!defPerm.canDelete && !!defPerm.canActivate;
    }

    // 4. Protection Super Admin : Le Directeur Général a toujours accès à la gestion des profils & paramètres
    const isDGUser =
      userRoleStr === 'directeur général' ||
      userRoleStr === 'directeur general' ||
      userRoleStr === 'super admin' ||
      userRoleStr.includes('directeur général') ||
      userRoleStr.includes('directeur general');

    if (isDGUser && (featureId === 'profile' || featureId === 'settings')) {
      return true;
    }

    // 5. Fallback par défaut
    return false;
  };

  const hasPermission = (
    featureId: AppFeatureId,
    action: 'activate' | 'add' | 'edit' | 'delete' = 'activate',
    subFeatureId?: string
  ): boolean => {
    return canUserPerform(currentUserProfile.id, featureId, action, subFeatureId);
  };

  // --- C2-bis. Module de Diagnostic ACL & Resynchronisation Immédiate du Pôle Hébergement ---
  const getAclDiagnosticReport = (): AclDiagnosticItem[] => {
    return usersList.map((u) => {
      const isCurrentSession = currentUserProfile.id === u.id;
      const isGanttModuleAllowed = canUserPerform(u.id, 'gantt', 'activate');
      const isGantt24hAllowed = canUserPerform(u.id, 'gantt', 'activate', 'gantt_24h');
      const isGanttCalendarAllowed = canUserPerform(u.id, 'gantt', 'activate', 'gantt_calendar');
      const isReservationsAllowed = canUserPerform(u.id, 'reservations', 'activate');
      const isChambresAllowed = canUserPerform(u.id, 'chambres', 'activate');
      const isServicesAllowed = canUserPerform(u.id, 'services', 'activate');
      const isMaintenanceAllowed = canUserPerform(u.id, 'chambres', 'activate', 'chambres_blocages') || isChambresAllowed;

      const isPole1Allowed =
        (isGanttModuleAllowed && (isGantt24hAllowed || isGanttCalendarAllowed)) ||
        isReservationsAllowed ||
        isChambresAllowed ||
        isServicesAllowed ||
        isMaintenanceAllowed ||
        canUserPerform(u.id, 'audit', 'activate');

      const isPole2Allowed =
        canUserPerform(u.id, 'pos', 'activate') ||
        canUserPerform(u.id, 'restaurant', 'activate') ||
        canUserPerform(u.id, 'cuisine', 'activate') ||
        canUserPerform(u.id, 'stock', 'activate') ||
        canUserPerform(u.id, 'stock_alerts', 'activate');

      const isPole3Allowed =
        canUserPerform(u.id, 'dashboard', 'activate') ||
        canUserPerform(u.id, 'facture_globale', 'activate') ||
        canUserPerform(u.id, 'finance', 'activate') ||
        canUserPerform(u.id, 'expenses', 'activate') ||
        canUserPerform(u.id, 'loyalty', 'activate') ||
        canUserPerform(u.id, 'profile', 'activate') ||
        canUserPerform(u.id, 'settings', 'activate');

      const hasCustomOverride = !!(u.customFeaturePermissions && Object.keys(u.customFeaturePermissions).length > 0);
      const customGantt = u.customFeaturePermissions?.gantt;

      let ganttDiagnosticState: AclDiagnosticItem['ganttDiagnosticState'] = 'ok';
      if (customGantt && customGantt.canActivate === false) {
        ganttDiagnosticState = 'custom_override_blocked';
      } else if (!isGanttModuleAllowed) {
        ganttDiagnosticState = 'gantt_disabled';
      } else if (!isGantt24hAllowed || !isGanttCalendarAllowed) {
        ganttDiagnosticState = 'subfeature_disabled';
      }

      return {
        userId: u.id,
        userName: u.nom,
        userRole: u.role,
        userStatus: u.status || 'actif',
        isCurrentSession,
        isPole1Allowed,
        isGanttModuleAllowed,
        isGantt24hAllowed,
        isGanttCalendarAllowed,
        isReservationsAllowed,
        isChambresAllowed,
        isServicesAllowed,
        isMaintenanceAllowed,
        isPole2Allowed,
        isPole3Allowed,
        ganttDiagnosticState,
        customOverridesCount: u.customFeaturePermissions ? Object.keys(u.customFeaturePermissions).length : 0,
        sourceOrigin: hasCustomOverride ? 'surcharge_utilisateur' : 'matrice_role'
      };
    });
  };

  const resyncHebergementPermissions = (
    targetRoles: UserRole[] = ['Chef de Réception', 'Caisse', 'Directeur Général']
  ): { success: boolean; message: string; affectedUsers: string[]; details: string[] } => {
    const details: string[] = [];
    const affectedUsers: string[] = [];

    // 1. Resynchroniser rolesList
    setRolesList((prevRoles) => {
      return prevRoles.map((role) => {
        if (!targetRoles.includes(role.roleName)) return role;

        const currentFeats = { ...role.permissions };

        // Forcer l'activation de gantt avec ses sous-fonctionnalités
        currentFeats.gantt = {
          canActivate: true,
          canAdd: true,
          canEdit: true,
          canDelete: role.roleName === 'Directeur Général',
          subFeatures: {
            gantt_24h: { canActivate: true, canAdd: true, canEdit: true, canDelete: false },
            gantt_calendar: { canActivate: true, canAdd: true, canEdit: true, canDelete: false },
            gantt_anti_overbooking: { canActivate: true, canAdd: false, canEdit: false, canDelete: false },
            gantt_housekeeping: { canActivate: true, canAdd: true, canEdit: true, canDelete: false }
          }
        };

        // Forcer l'activation de reservations
        currentFeats.reservations = {
          canActivate: true,
          canAdd: true,
          canEdit: true,
          canDelete: role.roleName === 'Directeur Général',
          subFeatures: {
            res_nuitees: { canActivate: true, canAdd: true, canEdit: true, canDelete: false },
            res_dayuse: { canActivate: true, canAdd: true, canEdit: true, canDelete: false },
            res_acomptes: { canActivate: true, canAdd: true, canEdit: true, canDelete: false },
            res_statuts: { canActivate: true, canAdd: role.roleName !== 'Caisse', canEdit: true, canDelete: false }
          }
        };

        details.push(`Rôle "${role.label || role.roleName}" : Planning Gantt 24h & Calendrier réactivés.`);
        return {
          ...role,
          permissions: currentFeats
        };
      });
    });

    // 2. Nettoyer les surcharges individuelles bloquantes sur gantt / reservations
    setUserProfiles((prevUsers) => {
      const nextUsers = { ...prevUsers };
      for (const key of Object.keys(nextUsers)) {
        const u = nextUsers[key];
        if (u && targetRoles.includes(u.role as UserRole)) {
          affectedUsers.push(u.nom);
          if (u.customFeaturePermissions) {
            const nextCustom = { ...u.customFeaturePermissions };
            if (nextCustom.gantt) {
              nextCustom.gantt = {
                canActivate: true,
                canAdd: true,
                canEdit: true,
                canDelete: false,
                subFeatures: {
                  gantt_24h: { canActivate: true, canAdd: true, canEdit: true, canDelete: false },
                  gantt_calendar: { canActivate: true, canAdd: true, canEdit: true, canDelete: false },
                  gantt_anti_overbooking: { canActivate: true, canAdd: false, canEdit: false, canDelete: false },
                  gantt_housekeeping: { canActivate: true, canAdd: true, canEdit: true, canDelete: false }
                }
              };
            }
            if (nextCustom.reservations) {
              nextCustom.reservations = {
                ...nextCustom.reservations,
                canActivate: true
              };
            }
            nextUsers[key] = {
              ...u,
              customFeaturePermissions: nextCustom
            };
          }
        }
      }
      return nextUsers;
    });

    // 3. Forcer enregistrement immédiat en localStorage & notification
    setTimeout(() => {
      try {
        window.dispatchEvent(new Event('storage'));
      } catch {}
    }, 50);

    return {
      success: true,
      message: `Resynchronisation immédiate effectuée ! Le Pôle Hébergement, le Gantt et le Calendrier ont été rétablis et propagés pour ${affectedUsers.length} collaborateur(s).`,
      affectedUsers,
      details
    };
  };

  // --- C3. Suivi Simplifié des Employés Connectés & Réinitialisation des Accès en 1 Clic ---
  const [activeSessions, setActiveSessions] = useState<ActiveUserSession[]>(() => {
    try {
      const saved = safeGetItem('hotelia_active_sessions');
      return saved ? JSON.parse(saved) : INITIAL_ACTIVE_SESSIONS;
    } catch {
      return INITIAL_ACTIVE_SESSIONS;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_active_sessions', JSON.stringify(activeSessions));
  }, [activeSessions]);

  const connectedEmployeesCount = useMemo(() => {
    return activeSessions.filter((s) => s.isOnline).length;
  }, [activeSessions]);

  const resetEmployeeAccess = (
    sessionId: string,
    mode: 'reconnect' | 'revoke_and_reset_pin' | 'suspend' = 'revoke_and_reset_pin'
  ): { success: boolean; message: string; newPin?: string } => {
    const session = activeSessions.find((s) => s.id === sessionId);
    if (!session) {
      return { success: false, message: 'Session introuvable.' };
    }

    const generatedPin = Math.floor(100000 + Math.random() * 900000).toString();
    const nowTime = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

    setActiveSessions((prev) =>
      prev.map((s) => {
        if (s.id !== sessionId) return s;
        if (mode === 'suspend') {
          return {
            ...s,
            isOnline: false,
            status: 'verrouille',
            lastActivityTime: 'Compte verrouillé en urgence',
            lastResetTime: nowTime
          };
        }
        return {
          ...s,
          isOnline: mode === 'reconnect',
          status: 'reinitialise',
          temporaryPin: generatedPin,
          lastResetTime: nowTime,
          lastActivityTime: `Accès réinitialisé à ${nowTime}`
        };
      })
    );

    // Mettre à jour l'utilisateur si mot de passe ou statut
    if (session.userId) {
      updateUserProfile(session.userId, {
        ...(mode === 'suspend' ? { status: 'suspendu' } : { status: 'actif', password: `Hotelia#${generatedPin}` })
      });
    }

    return {
      success: true,
      message: `Accès de ${session.userName} réinitialisé avec succès ! Nouveau code PIN temporaire généré.`,
      newPin: generatedPin
    };
  };

  const resetAllEmployeesAccess = (): { count: number; message: string } => {
    const nowTime = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    let resetCount = 0;

    setActiveSessions((prev) =>
      prev.map((s) => {
        if (s.userId === currentUserProfile.id && currentUserProfile.role === 'Directeur Général') {
          return s;
        }
        resetCount++;
        const newPin = Math.floor(100000 + Math.random() * 900000).toString();
        return {
          ...s,
          isOnline: false,
          status: 'reinitialise',
          temporaryPin: newPin,
          lastResetTime: nowTime,
          lastActivityTime: `Accès global réinitialisé à ${nowTime}`
        };
      })
    );

    return {
      count: resetCount,
      message: `Tous les accès employés (${resetCount} sessions) ont été réinitialisés avec succès. Reconnexion requise.`
    };
  };

  const disconnectEmployeeSession = (sessionId: string) => {
    setActiveSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              isOnline: false,
              status: 'deconnecte',
              lastActivityTime: 'Déconnecté manuellement'
            }
          : s
      )
    );
  };

  // --- D. Configuration Imprimante Thermique (80mm / 58mm) ---
  const [thermalPrinterConfig, setThermalPrinterConfig] = useState<ThermalPrinterConfig>(() => {
    try {
      const saved = safeGetItem('hotelia_thermal_printer_config');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.headerMessage && parsed.headerMessage.includes('HOTELIA')) {
          parsed.headerMessage = DEFAULT_THERMAL_PRINTER_CONFIG.headerMessage;
        }
        if (parsed.footerMessage && parsed.footerMessage.includes('HOTELIA')) {
          parsed.footerMessage = DEFAULT_THERMAL_PRINTER_CONFIG.footerMessage;
        }
        return { ...DEFAULT_THERMAL_PRINTER_CONFIG, ...parsed };
      }
      return DEFAULT_THERMAL_PRINTER_CONFIG;
    } catch {
      return DEFAULT_THERMAL_PRINTER_CONFIG;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_thermal_printer_config', JSON.stringify(thermalPrinterConfig));
  }, [thermalPrinterConfig]);

  const updateThermalPrinterConfig = (config: Partial<ThermalPrinterConfig>) => {
    setThermalPrinterConfig((prev) => ({
      ...prev,
      ...config
    }));
  };

  // --- E. Notifications & Alertes Sonores Paramétrables ---
  const [soundConfig, setSoundConfig] = useState<SoundNotificationConfig>(() => {
    try {
      const saved = safeGetItem('hotelia_sound_config');
      if (saved) return { ...DEFAULT_SOUND_CONFIG, ...JSON.parse(saved) };
    } catch {}
    return DEFAULT_SOUND_CONFIG;
  });

  const soundEnabled = soundConfig.enabled;

  const setSoundEnabled = (enabled: boolean) => {
    setSoundConfig((prev) => ({ ...prev, enabled }));
  };

  const updateSoundConfig = (cfg: Partial<SoundNotificationConfig>) => {
    setSoundConfig((prev) => ({ ...prev, ...cfg }));
  };

  useEffect(() => {
    safeSetItem('hotelia_sound_config', JSON.stringify(soundConfig));
  }, [soundConfig]);

  // Toast visuel synchronisé avec les alertes sonores
  const [activeSoundToast, setActiveSoundToast] = useState<SoundToastAlert | null>(null);

  const dismissSoundToast = () => setActiveSoundToast(null);

  useEffect(() => {
    if (activeSoundToast) {
      const timer = setTimeout(() => {
        setActiveSoundToast(null);
      }, 5500);
      return () => clearTimeout(timer);
    }
  }, [activeSoundToast]);

  const playTestNotificationSound = (type: 'reservation_nouvelle' | 'reservation_annulee' | 'stock_alerte' | 'paiement') => {
    playNotificationSoundByType(type, soundConfig.volume);
  };

  const [notifications, setNotifications] = useState<ReservationNotification[]>(() => {
    try {
      const saved = safeGetItem('hotelia_notifications');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const needsMigration = parsed.some((n: any) => typeof n.montant === 'number' && n.montant < 1000);
          if (!needsMigration) return parsed;
        }
      }
      return INITIAL_NOTIFICATIONS;
    } catch {
      return INITIAL_NOTIFICATIONS;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_notifications', JSON.stringify(notifications));
  }, [notifications]);

  // Restriction des notifications par rôle :
  // Le compte admin restaurant (Directeur Restaurant) et caisse restaurant ne voient QUE les notifications du restaurant
  const isRestaurantStaff =
    currentUserProfile.role === 'Directeur Restaurant' ||
    currentUserProfile.role === 'Caisse Restaurant';

  const isHotelStaffOnly =
    currentUserProfile.role === 'Chef de Réception' ||
    currentUserProfile.role === 'Caisse' ||
    currentUserProfile.role === 'Réceptionniste';

  // Notifications filtrées selon le profil connecté
  const roleFilteredNotifications = notifications.filter((n) => {
    if (isRestaurantStaff) {
      return n.source === 'restaurant';
    }
    if (isHotelStaffOnly) {
      return n.source === 'hotel' || !n.source;
    }
    // Directeur Général / Gérant (Super Admin) voit toutes les notifications
    return true;
  });

  const unreadCount = roleFilteredNotifications.filter((n) => !n.lue).length;

  const markNotificationAsRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, lue: true } : n)));
  };

  const markAllNotificationsAsRead = () => {
    setNotifications((prev) =>
      prev.map((n) => {
        if (isRestaurantStaff && n.source !== 'restaurant') {
          return n;
        }
        if (isHotelStaffOnly && n.source === 'restaurant') {
          return n;
        }
        return { ...n, lue: true };
      })
    );
  };

  /**
   * Simule une nouvelle réservation Restaurant (table ou commande) avec sonnette luxueuse
   */
  const simulateNewRestaurantReservation = (customData?: Partial<ReservationNotification>) => {
    if (soundConfig.enabled && soundConfig.onNewReservation) {
      playLuxuryBellSound(soundConfig.volume);
    }

    const tables = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'VIP 8'];
    const chosenTable = customData?.tableNumero || tables[Math.floor(Math.random() * tables.length)];
    const nbCouverts = customData?.nbCouverts || Math.floor(2 + Math.random() * 5);
    const services = ['Déjeuner en Salle', 'Dîner Gastronomique', 'Soirée Lounge VIP'];
    const chosenService = customData?.serviceRestaurant || services[Math.floor(Math.random() * services.length)];
    const amount = customData?.montant || nbCouverts * 18500;
    const clientNoms = ['M. Yao Kouamé', 'Mme Kady Diabaté', 'Dr. Christian Konan', 'M. Serge Brou'];
    const clientNom = customData?.clientNom || clientNoms[Math.floor(Math.random() * clientNoms.length)];

    const newNotif: ReservationNotification = {
      id: `notif-rest-${Date.now()}`,
      source: 'restaurant',
      timestamp: "À l'instant",
      titre: '🍽️ Nouvelle Réservation Restaurant !',
      message: `${clientNom} a réservé la table ${chosenTable} (${nbCouverts} couverts) pour le ${chosenService}`,
      clientNom,
      clientTelephone: customData?.clientTelephone || '+225 07 45 67 89 10',
      clientEmail: customData?.clientEmail || 'contact.client@abidjan.ci',
      tableNumero: chosenTable,
      nbCouverts,
      serviceRestaurant: chosenService,
      montant: amount,
      modePaiement: customData?.modePaiement || 'Orange Money',
      dateReservation: new Date().toISOString().split('T')[0],
      creneauHoraire: '20:00 - 22:30',
      lue: false,
      ...customData
    };

    setNotifications((prev) => [newNotif, ...prev]);

    setActiveSoundToast({
      id: newNotif.id,
      type: 'nouvelle',
      title: '🍽️ Nouvelle Réservation Restaurant',
      details: `${clientNom} - Table ${chosenTable} (${nbCouverts} couverts • ${amount.toLocaleString('fr-FR')} FCFA)`,
      clientNom,
      montant: amount,
      timestamp: "À l'instant"
    });
  };

  /**
   * Déclenche une nouvelle notification de réservation avec SONNERIE selon le rôle
   */
  const simulateNewIncomingReservation = (customData?: Partial<ReservationNotification>) => {
    // Si c'est un compte restaurant ou si demandé explicitement
    if (isRestaurantStaff || customData?.source === 'restaurant') {
      simulateNewRestaurantReservation(customData);
      return;
    }

    // Jouer le son d'alerte luxueux si le son est actif
    if (soundConfig.enabled && soundConfig.onNewReservation) {
      playLuxuryBellSound(soundConfig.volume);
    }

    const randomMethods: PaymentMethod[] = ['Orange Money', 'MTN Money', 'MOOV Money'];
    const selectedMethod = customData?.modePaiement || randomMethods[Math.floor(Math.random() * randomMethods.length)];
    const chosenChambre = customData?.chambreNumero || (chambres.length > 0 ? chambres[Math.floor(Math.random() * chambres.length)].numero : '101');
    const typeRes: ReservationType = customData?.typeReservation || (Math.random() > 0.5 ? 'heure' : 'nuit');
    const amount = customData?.montant || (typeRes === 'heure' ? 7500 : 15000);

    const newNotif: ReservationNotification = {
      id: `notif-${Date.now()}`,
      source: 'hotel',
      timestamp: "À l'instant",
      titre: '🏨 Nouvelle Réservation Hôtel !',
      clientNom: customData?.clientNom || 'Sékou Traoré',
      clientTelephone: customData?.clientTelephone || '+225 07 77 88 99 00',
      clientEmail: customData?.clientEmail || 'sekou.traore@business.ci',
      chambreNumero: chosenChambre,
      typeReservation: typeRes,
      montant: amount,
      modePaiement: selectedMethod,
      dateReservation: new Date().toISOString().split('T')[0],
      creneauHoraire: typeRes === 'heure' ? '14:00 - 17:00 (3h)' : 'Séjour nuitée',
      lue: false,
      ...customData
    };

    setNotifications((prev) => [newNotif, ...prev]);

    setActiveSoundToast({
      id: newNotif.id,
      type: 'nouvelle',
      title: '🛎️ Nouvelle Réservation Hôtel',
      details: `${newNotif.clientNom} - Chambre ${chosenChambre} (${amount.toLocaleString('fr-FR')} FCFA)`,
      chambreNumero: chosenChambre,
      clientNom: newNotif.clientNom,
      montant: amount,
      timestamp: "À l'instant"
    });

    // Ajouter également l'entrée financière associée
    addRevenue({
      date: newNotif.dateReservation,
      clientNom: newNotif.clientNom,
      chambreNumero: newNotif.chambreNumero || '101',
      typeReservation: newNotif.typeReservation || 'nuit',
      modePaiement: (newNotif.modePaiement as PaymentMethod) || 'Orange Money',
      montant: newNotif.montant,
      statut: 'paye'
    });
  };

  /**
   * Alerte d'annulation de réservation avec carillon sonore spécifique
   */
  const simulateCancellation = (resId?: string) => {
    // Jouer immédiatement l'alerte sonore descendante d'annulation
    if (soundConfig.enabled && soundConfig.onCancellation) {
      playCancellationAlertSound(soundConfig.volume);
    }

    const target = resId
      ? reservations.find((r) => r.id === resId)
      : reservations.find((r) => r.statutReservation !== 'annulee');

    if (target) {
      updateReservationStatus(target.id, 'annulee', 'Imprévu client - Annulation signalée à la réception');
    } else {
      const cancelNotif: ReservationNotification = {
        id: `notif-cancel-${Date.now()}`,
        source: 'hotel',
        timestamp: "À l'instant",
        titre: '⚠️ Annulation Réservation - Chambre 101 Libérée',
        message: 'La réservation de M. Alexandre Laurent (Chambre 101) a été annulée. La chambre est de nouveau disponible sur le planning.',
        clientNom: 'Alexandre Laurent',
        clientTelephone: '+225 07 12 34 56 78',
        chambreNumero: '101',
        typeReservation: 'nuit',
        montant: 15000,
        modePaiement: 'Orange Money',
        dateReservation: new Date().toISOString().split('T')[0],
        lue: false
      };

      setNotifications((prev) => [cancelNotif, ...prev]);

      setActiveSoundToast({
        id: cancelNotif.id,
        type: 'annulation',
        title: '⚠️ Annulation de Réservation',
        details: 'Alexandre Laurent - Chambre 101 libérée pour relocation',
        chambreNumero: '101',
        clientNom: 'Alexandre Laurent',
        montant: 15000,
        timestamp: "À l'instant"
      });
    }
  };


  // --- E. Module Dépenses & Sorties de Caisse ---
  const [expenses, setExpenses] = useState<ExpenseItem[]>(() => {
    try {
      const saved = safeGetItem('hotelia_expenses');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length >= 35) {
          const needsMigration = parsed.some((e: any) => typeof e.montant === 'number' && e.montant < 1000);
          if (!needsMigration) return parsed;
        }
      }
      return INITIAL_EXPENSES;
    } catch {
      return INITIAL_EXPENSES;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_expenses', JSON.stringify(expenses));
  }, [expenses]);

  const addExpense = (newExpense: Omit<ExpenseItem, 'id'>): ExpenseItem => {
    const id = `dep-${Date.now()}`;
    const dateStr = newExpense.date || new Date().toISOString().split('T')[0];
    const dateCompact = dateStr.replace(/-/g, '');
    const numeroPiece = newExpense.numeroPiece || `SC-${dateCompact}-${String(expenses.length + 1).padStart(3, '0')}`;
    const heure = newExpense.heure || new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const fullExpense: ExpenseItem = {
      ...newExpense,
      id,
      date: dateStr,
      heure,
      numeroPiece,
      statutPiece: newExpense.statutPiece || 'valide'
    };
    setExpenses((prev) => [fullExpense, ...prev]);

    // Audit automatique de la sortie de caisse
    addAuditLog({
      action: 'depense',
      actionLabel: `Sortie de Caisse Enregistrée (${fullExpense.numeroPiece})`,
      module: 'depenses',
      severite: 'financiere',
      reservationId: fullExpense.numeroPiece,
      clientNom: `Bénéficiaire : ${fullExpense.beneficiaire}`,
      chambreNumero: 'Caisse',
      montantTotal: fullExpense.montant,
      userName: currentUserProfile?.nom || 'Utilisateur Système',
      userRole: currentUserProfile?.role || 'Opérateur',
      userEmail: currentUserProfile?.email,
      details: `Sortie de caisse de ${fullExpense.montant} FCFA (${fullExpense.modePaiement}) pour "${fullExpense.titre}" - Catégorie: ${fullExpense.categorie}. Justificatif: ${fullExpense.numeroPiece}.`
    });

    return fullExpense;
  };

  const updateExpense = (id: string, updated: Partial<ExpenseItem>) => {
    const oldExpense = expenses.find((e) => e.id === id);
    setExpenses((prev) =>
      prev.map((e) => (e.id === id ? { ...e, ...updated } : e))
    );

    if (oldExpense) {
      addAuditLog({
        action: 'modification',
        actionLabel: `Sortie de Caisse Modifiée (${oldExpense.numeroPiece})`,
        module: 'depenses',
        severite: 'financiere',
        reservationId: oldExpense.numeroPiece,
        clientNom: `Bénéficiaire : ${updated.beneficiaire || oldExpense.beneficiaire}`,
        chambreNumero: 'Caisse',
        montantTotal: updated.montant !== undefined ? updated.montant : oldExpense.montant,
        userName: currentUserProfile?.nom || 'Utilisateur Système',
        userRole: currentUserProfile?.role || 'Opérateur',
        userEmail: currentUserProfile?.email,
        details: `Modification du justificatif de dépense ${oldExpense.numeroPiece} : montant ${updated.montant || oldExpense.montant} FCFA.`
      });
    }
  };

  const deleteExpense = (id: string) => {
    const target = expenses.find((e) => e.id === id);
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    if (target) {
      addAuditLog({
        action: 'suppression',
        actionLabel: `Suppression Sortie de Caisse (${target.numeroPiece})`,
        module: 'depenses',
        severite: 'critique',
        reservationId: target.numeroPiece,
        clientNom: `Bénéficiaire : ${target.beneficiaire}`,
        chambreNumero: 'Caisse',
        montantTotal: target.montant,
        userName: currentUserProfile?.nom || 'Utilisateur Système',
        userRole: currentUserProfile?.role || 'Opérateur',
        userEmail: currentUserProfile?.email,
        details: `Suppression définitive du justificatif de dépense ${target.numeroPiece} d'un montant de ${target.montant} FCFA (${target.titre}).`
      });
    }
  };

  // --- F. Entrées Financières ---
  const [revenues, setRevenues] = useState<RevenueItem[]>(() => {
    try {
      const saved = safeGetItem('hotelia_revenues');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const needsMigration = parsed.some((r: any) => typeof r.montant === 'number' && r.montant < 1000);
          if (!needsMigration) return parsed;
        }
      }
      return INITIAL_REVENUES;
    } catch {
      return INITIAL_REVENUES;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_revenues', JSON.stringify(revenues));
  }, [revenues]);

  const addRevenue = (newRevenue: Omit<RevenueItem, 'id'>) => {
    const id = `rev-${Date.now()}`;
    setRevenues((prev) => [{ ...newRevenue, id }, ...prev]);
  };

  // Helper pour s'assurer que chaque acompte a un historique de paiements partiels (résilient aux valeurs manquantes)
  const ensureReservationPartialPayments = (list: ReservationItem[]): ReservationItem[] => {
    if (!Array.isArray(list)) return [];
    return list.filter(Boolean).map((res) => {
      const modePay = String(res.modePaiement || 'Espèces / Caisse');
      const safeId = String(res.id || `res-${Date.now()}`);
      if (!res.paiementsPartiels || res.paiementsPartiels.length === 0) {
        if (res.acompteVerse && res.acompteVerse > 0) {
          return {
            ...res,
            paiementsPartiels: [
              {
                id: `pay-init-${safeId}`,
                date: res.dateDebut || new Date().toISOString().split('T')[0],
                heure: '10:30',
                montant: res.acompteVerse,
                modePaiement: (res.modePaiement || 'Espèces / Caisse') as PaymentMethod,
                reference: `TXN-${modePay.replace(/[^a-zA-Z0-9]/g, '').substring(0, 4).toUpperCase()}-${safeId.replace('res-', '')}`,
                recuPar: 'Réception Hôtel',
                motif: 'Acompte initial de réservation',
                note: 'Règlement d’acompte validé'
              }
            ]
          };
        }
      }
      return res;
    });
  };

  // --- G. Réservations de Chambres ---

  const [reservations, setReservations] = useState<ReservationItem[]>(() => {
    try {
      const saved = safeGetItem('hotelia_reservations');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const validList = parsed.filter((r) => r && typeof r === 'object');
          const needsMigration = validList.some((r: any) => typeof r.montantTotal === 'number' && r.montantTotal < 1000);
          const hasFutureReservations = validList.some((r: any) => r.dateDebut && r.dateDebut >= '2026-10-01');
          if (!needsMigration && hasFutureReservations) {
            return ensureReservationPartialPayments(validList);
          }
          if (!needsMigration && !hasFutureReservations) {
            const futureConfirmed = INITIAL_RESERVATIONS.filter((r) => r.dateDebut && r.dateDebut >= '2026-10-01');
            return ensureReservationPartialPayments([...validList, ...futureConfirmed]);
          }
        }
      }
      return ensureReservationPartialPayments(INITIAL_RESERVATIONS);
    } catch (err) {
      logChromeDiagnostic('HotelDataContext', 'Fallback sur INITIAL_RESERVATIONS suite à erreur lecture storage', { error: err });
      return ensureReservationPartialPayments(INITIAL_RESERVATIONS);
    }
  });

  useEffect(() => {
    try {
      safeSetItem('hotelia_reservations', JSON.stringify(reservations));
    } catch (err) {
      logChromeDiagnostic('HotelDataContext', 'Échec sauvegarde reservations', { error: err });
    }
  }, [reservations]);

  const addReservation = (newRes: Omit<ReservationItem, 'id' | 'dateCreation'>): ReservationItem => {
    const id = `res-${Date.now()}`;
    const dateCreation = new Date().toISOString();
    const acompte = newRes.acompteVerse || 0;
    const reste = Math.max(0, newRes.montantTotal - acompte);

    const initialPaiements: PaiementPartiel[] = newRes.paiementsPartiels && newRes.paiementsPartiels.length > 0
      ? newRes.paiementsPartiels
      : acompte > 0
      ? [
          {
            id: `pay-${Date.now()}`,
            date: newRes.dateDebut,
            heure: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
            montant: acompte,
            modePaiement: newRes.modePaiement,
            reference: `TXN-${newRes.modePaiement.replace(/[^a-zA-Z0-9]/g, '').substring(0, 4).toUpperCase()}-${Date.now().toString().slice(-4)}`,
            recuPar: currentUserProfile?.nom || 'Réception Hôtel',
            motif: 'Acompte réservation hébergement',
            note: 'Versement initial à la réservation'
          }
        ]
      : [];

    const isConfirmed = newRes.statutReservation === 'confirmee';
    const hasEmail = Boolean(newRes.clientEmail && newRes.clientEmail.includes('@'));
    const datePrevueRappel24h = isConfirmed
      ? new Date(Date.now() + 24 * 3600 * 1000).toISOString()
      : undefined;
    const statutRappelEmail = isConfirmed
      ? (hasEmail ? 'programme' : 'sans_email')
      : undefined;

    const fullReservation: ReservationItem = {
      ...newRes,
      id,
      acompteVerse: acompte,
      resteAPayer: reste,
      paiementsPartiels: initialPaiements,
      dateCreation,
      datePrevueRappel24h,
      statutRappelEmail,
      rappelEmailEnvoye: false
    };

    setReservations((prev) => [fullReservation, ...prev]);

    // 1. Audit automatique : Enregistrement de la création
    const userNom = currentUserProfile?.nom || 'Utilisateur Système';
    const userRoleStr = currentUserProfile?.role || 'Opérateur';
    const userEmailStr = currentUserProfile?.email;

    addAuditLog({
      action: 'creation',
      actionLabel: 'Création de réservation',
      reservationId: fullReservation.id,
      clientNom: fullReservation.clientNom,
      clientTelephone: fullReservation.clientTelephone,
      chambreNumero: fullReservation.chambreNumero,
      chambreType: fullReservation.chambreType,
      montantTotal: fullReservation.montantTotal,
      userName: userNom,
      userRole: userRoleStr,
      userEmail: userEmailStr,
      details: `Création de la réservation ${fullReservation.typeReservation === 'heure' ? 'Day-Use (à l’heure)' : 'Nuitée'} (${fullReservation.dateDebut} - Chambre ${fullReservation.chambreNumero}) pour ${fullReservation.clientNom}. Montant: ${fullReservation.montantTotal} FCFA (${fullReservation.modePaiement}).`,
      modifications: [
        { champ: 'statutReservation', label: 'Statut initial', ancienneValeur: 'aucun', nouvelleValeur: fullReservation.statutReservation },
        { champ: 'montantTotal', label: 'Montant Total', ancienneValeur: 0, nouvelleValeur: fullReservation.montantTotal },
        { champ: 'chambreNumero', label: 'Chambre assignée', ancienneValeur: 'non assignée', nouvelleValeur: fullReservation.chambreNumero },
        { champ: 'statutPaiement', label: 'Statut Paiement', ancienneValeur: 'aucun', nouvelleValeur: fullReservation.statutPaiement }
      ]
    });

    // Déclencher carillon sonore d'alerte si activé
    if (soundConfig.enabled && soundConfig.onNewReservation) {
      playLuxuryBellSound(soundConfig.volume);
    }

    setActiveSoundToast({
      id: fullReservation.id,
      type: 'nouvelle',
      title: '🛎️ Nouvelle Réservation Confirmée',
      details: `${fullReservation.clientNom} - Chambre ${fullReservation.chambreNumero} (${fullReservation.montantTotal.toLocaleString('fr-FR')} FCFA)`,
      chambreNumero: fullReservation.chambreNumero,
      clientNom: fullReservation.clientNom,
      montant: fullReservation.montantTotal,
      timestamp: "À l'instant"
    });

    // Ajouter une notification associée
    const newNotif: ReservationNotification = {
      id: `notif-${Date.now()}`,
      timestamp: "À l'instant",
      clientNom: fullReservation.clientNom,
      clientTelephone: fullReservation.clientTelephone,
      clientEmail: fullReservation.clientEmail,
      chambreNumero: fullReservation.chambreNumero,
      typeReservation: fullReservation.typeReservation,
      montant: fullReservation.montantTotal,
      modePaiement: fullReservation.modePaiement,
      dateReservation: fullReservation.dateDebut,
      creneauHoraire:
        fullReservation.typeReservation === 'heure'
          ? `${fullReservation.heureDebut || '14:00'} - ${fullReservation.heureFin || '17:00'} (${fullReservation.dureeHeures || 3}h)`
          : `Séjour ${fullReservation.nbNuits || 1} nuit(s)`,
      lue: false
    };
    setNotifications((prev) => [newNotif, ...prev]);

    // Si paiement ou acompte enregistré, enregistrer le flux financier
    const amountPaid = fullReservation.statutPaiement === 'paye' ? fullReservation.montantTotal : acompte;
    if (amountPaid > 0) {
      addRevenue({
        date: fullReservation.dateDebut,
        clientNom: fullReservation.clientNom,
        chambreNumero: fullReservation.chambreNumero,
        typeReservation: fullReservation.typeReservation,
        modePaiement: fullReservation.modePaiement,
        montant: amountPaid,
        statut: 'paye'
      });
    }

    return fullReservation;
  };

  const updateReservation = (id: string, updated: Partial<ReservationItem>) => {
    const currentRes = reservations.find((r) => r.id === id);
    if (!currentRes) return;

    // Détecter automatiquement les champs modifiés pour la traçabilité de l'audit
    const diffs: AuditFieldDiff[] = [];
    if (updated.clientNom !== undefined && updated.clientNom !== currentRes.clientNom) {
      diffs.push({ champ: 'clientNom', label: 'Nom Client', ancienneValeur: currentRes.clientNom, nouvelleValeur: updated.clientNom });
    }
    if (updated.clientTelephone !== undefined && updated.clientTelephone !== currentRes.clientTelephone) {
      diffs.push({ champ: 'clientTelephone', label: 'Téléphone', ancienneValeur: currentRes.clientTelephone, nouvelleValeur: updated.clientTelephone });
    }
    if (updated.chambreNumero !== undefined && updated.chambreNumero !== currentRes.chambreNumero) {
      diffs.push({ champ: 'chambreNumero', label: 'Chambre', ancienneValeur: currentRes.chambreNumero, nouvelleValeur: updated.chambreNumero });
    }
    if (updated.chambreType !== undefined && updated.chambreType !== currentRes.chambreType) {
      diffs.push({ champ: 'chambreType', label: 'Type Chambre', ancienneValeur: currentRes.chambreType, nouvelleValeur: updated.chambreType });
    }
    if (updated.dateDebut !== undefined && updated.dateDebut !== currentRes.dateDebut) {
      diffs.push({ champ: 'dateDebut', label: 'Date Début', ancienneValeur: currentRes.dateDebut, nouvelleValeur: updated.dateDebut });
    }
    if (updated.dateFin !== undefined && updated.dateFin !== currentRes.dateFin) {
      diffs.push({ champ: 'dateFin', label: 'Date Fin', ancienneValeur: currentRes.dateFin, nouvelleValeur: updated.dateFin });
    }
    if (updated.heureDebut !== undefined && updated.heureDebut !== currentRes.heureDebut) {
      diffs.push({ champ: 'heureDebut', label: 'Heure Début', ancienneValeur: currentRes.heureDebut || 'N/A', nouvelleValeur: updated.heureDebut });
    }
    if (updated.heureFin !== undefined && updated.heureFin !== currentRes.heureFin) {
      diffs.push({ champ: 'heureFin', label: 'Heure Fin', ancienneValeur: currentRes.heureFin || 'N/A', nouvelleValeur: updated.heureFin });
    }
    if (updated.montantTotal !== undefined && updated.montantTotal !== currentRes.montantTotal) {
      diffs.push({ champ: 'montantTotal', label: 'Montant Total', ancienneValeur: currentRes.montantTotal, nouvelleValeur: updated.montantTotal });
    }
    if (updated.statutReservation !== undefined && updated.statutReservation !== currentRes.statutReservation) {
      diffs.push({ champ: 'statutReservation', label: 'Statut Réservation', ancienneValeur: currentRes.statutReservation, nouvelleValeur: updated.statutReservation });
    }
    if (updated.statutPaiement !== undefined && updated.statutPaiement !== currentRes.statutPaiement) {
      diffs.push({ champ: 'statutPaiement', label: 'Statut Paiement', ancienneValeur: currentRes.statutPaiement, nouvelleValeur: updated.statutPaiement });
    }
    if (updated.modePaiement !== undefined && updated.modePaiement !== currentRes.modePaiement) {
      diffs.push({ champ: 'modePaiement', label: 'Mode Paiement', ancienneValeur: currentRes.modePaiement, nouvelleValeur: updated.modePaiement });
    }

    setReservations((prev) =>
      prev.map((res) => {
        if (res.id !== id) return res;
        const merged = { ...res, ...updated };
        if (updated.montantTotal !== undefined || updated.acompteVerse !== undefined) {
          const total = updated.montantTotal !== undefined ? updated.montantTotal : res.montantTotal;
          const acompte = updated.acompteVerse !== undefined ? updated.acompteVerse : (res.acompteVerse || 0);
          merged.resteAPayer = Math.max(0, total - acompte);
        }
        return merged;
      })
    );

    // 2. Audit automatique : Enregistrement de la modification
    if (diffs.length > 0) {
      const summary = diffs.map((d) => `${d.label}: "${d.ancienneValeur}" ➔ "${d.nouvelleValeur}"`).join(', ');
      addAuditLog({
        action: 'modification',
        actionLabel: 'Modification de réservation',
        reservationId: currentRes.id,
        clientNom: updated.clientNom || currentRes.clientNom,
        clientTelephone: updated.clientTelephone || currentRes.clientTelephone,
        chambreNumero: updated.chambreNumero || currentRes.chambreNumero,
        chambreType: updated.chambreType || currentRes.chambreType,
        montantTotal: updated.montantTotal !== undefined ? updated.montantTotal : currentRes.montantTotal,
        userName: currentUserProfile?.nom || 'Utilisateur Système',
        userRole: currentUserProfile?.role || 'Opérateur',
        userEmail: currentUserProfile?.email,
        details: `Modification réservation pour ${currentRes.clientNom} (Chambre ${currentRes.chambreNumero}). Modifications: ${summary}`,
        modifications: diffs
      });
    }
  };

  const updateReservationStatus = (id: string, newStatus: ReservationStatus, cancelReason?: string) => {
    const currentRes = reservations.find((r) => r.id === id);
    if (!currentRes) return;
    const oldStatus = currentRes.statutReservation;

    setReservations((prev) =>
      prev.map((res) => {
        if (res.id !== id) return res;
        const updated: ReservationItem = {
          ...res,
          statutReservation: newStatus
        };
        if (newStatus === 'annulee') {
          updated.statutPaiement = 'annule';
          if (cancelReason) {
            updated.motifAnnulation = cancelReason;
          }
        } else if (newStatus === 'terminee') {
          // Si terminée, solder le reste à payer si convenu
          updated.statutPaiement = 'paye';
          updated.resteAPayer = 0;
        } else if (newStatus === 'confirmee') {
          // Si confirmée, passer le statut paiement en payé si solde nul
          if (updated.resteAPayer === 0) {
            updated.statutPaiement = 'paye';
          }
          if (!updated.rappelEmailEnvoye) {
            const baseDate = updated.dateCreation ? new Date(updated.dateCreation).getTime() : Date.now();
            updated.datePrevueRappel24h = new Date(baseDate + 24 * 3600 * 1000).toISOString();
            updated.statutRappelEmail = updated.clientEmail && updated.clientEmail.includes('@') ? 'programme' : 'sans_email';
          }
        }
        return updated;
      })
    );

    // 3. Audit automatique : Changement de statut (Annulation, Confirmation, Check-in, Check-out, etc.)
    const isCancel = newStatus === 'annulee';
    const isConfirm = newStatus === 'confirmee';
    const isCheckIn = newStatus === 'en_cours';
    const isCheckOut = newStatus === 'terminee';
    const isReactivate = oldStatus === 'annulee' && newStatus === 'en_attente';

    // Alerte sonore d'annulation pour alerter la réception et la direction
    if (isCancel) {
      if (soundConfig.enabled && soundConfig.onCancellation) {
        playCancellationAlertSound(soundConfig.volume);
      }
      setActiveSoundToast({
        id: `cancel-${Date.now()}`,
        type: 'annulation',
        title: '⚠️ Annulation de Réservation',
        details: `${currentRes.clientNom} - Chambre ${currentRes.chambreNumero} libérée (${cancelReason || 'Motif non précisé'})`,
        chambreNumero: currentRes.chambreNumero,
        clientNom: currentRes.clientNom,
        montant: currentRes.montantTotal,
        timestamp: "À l'instant"
      });
    } else if (isConfirm) {
      if (soundConfig.enabled && soundConfig.onNewReservation) {
        playLuxuryBellSound(soundConfig.volume);
      }
    }

    const actionType: AuditActionType = isCancel
      ? 'annulation'
      : isReactivate
      ? 'reactivation'
      : isConfirm
      ? 'confirmation'
      : isCheckIn
      ? 'check_in'
      : isCheckOut
      ? 'check_out'
      : 'modification';

    const actionLabel = isCancel
      ? 'Annulation de réservation'
      : isReactivate
      ? 'Réactivation de réservation'
      : isConfirm
      ? 'Confirmation réservation'
      : isCheckIn
      ? 'Arrivée client (Check-in)'
      : isCheckOut
      ? 'Départ client (Check-out)'
      : `Changement statut (${newStatus})`;

    const details = isCancel
      ? `Annulation de la réservation de ${currentRes.clientNom} (Chambre ${currentRes.chambreNumero}). Motif: ${cancelReason || 'Non précisé par l’utilisateur'}.`
      : isReactivate
      ? `Réactivation de la réservation précédemment annulée de ${currentRes.clientNom} (Chambre ${currentRes.chambreNumero}). Statut remis en attente.`
      : isCheckIn
      ? `Check-in effectué pour ${currentRes.clientNom} en Chambre ${currentRes.chambreNumero}. Clés remises.`
      : isCheckOut
      ? `Check-out effectué pour ${currentRes.clientNom} en Chambre ${currentRes.chambreNumero}. Séjour clôturé.`
      : `Changement de statut pour ${currentRes.clientNom} (Chambre ${currentRes.chambreNumero}): "${oldStatus}" ➔ "${newStatus}".`;

    addAuditLog({
      action: actionType,
      actionLabel,
      reservationId: currentRes.id,
      clientNom: currentRes.clientNom,
      clientTelephone: currentRes.clientTelephone,
      chambreNumero: currentRes.chambreNumero,
      chambreType: currentRes.chambreType,
      montantTotal: currentRes.montantTotal,
      userName: currentUserProfile?.nom || 'Utilisateur Système',
      userRole: currentUserProfile?.role || 'Opérateur',
      userEmail: currentUserProfile?.email,
      motifAnnulation: cancelReason,
      details,
      modifications: [
        {
          champ: 'statutReservation',
          label: 'Statut Réservation',
          ancienneValeur: oldStatus,
          nouvelleValeur: newStatus
        },
        ...(isCancel
          ? [
              {
                champ: 'motifAnnulation',
                label: 'Motif d’annulation',
                ancienneValeur: 'aucun',
                nouvelleValeur: cancelReason || 'Non précisé'
              }
            ]
          : [])
      ]
    });

    // Déclenchement automatique Gouvernante : lors d'un départ client (check-out), la chambre passe immédiatement en statut 'sale' (à blanc)
    if (isCheckOut && currentRes.chambreNumero) {
      updateHousekeepingStatus(currentRes.chambreNumero, 'sale', {
        typeNettoyage: 'a_blanc',
        priorite: 'haute',
        notesGouvernante: `Départ client effectué (${currentRes.clientNom}). Ménage à blanc requis avant prochaine réattribution.`
      });
    }
  };

  const deleteReservation = (id: string) => {
    const currentRes = reservations.find((r) => r.id === id);
    if (currentRes) {
      addAuditLog({
        action: 'suppression',
        actionLabel: 'Suppression définitive',
        reservationId: currentRes.id,
        clientNom: currentRes.clientNom,
        clientTelephone: currentRes.clientTelephone,
        chambreNumero: currentRes.chambreNumero,
        chambreType: currentRes.chambreType,
        montantTotal: currentRes.montantTotal,
        userName: currentUserProfile?.nom || 'Utilisateur Système',
        userRole: currentUserProfile?.role || 'Opérateur',
        userEmail: currentUserProfile?.email,
        details: `Suppression définitive du dossier de réservation de ${currentRes.clientNom} (Chambre ${currentRes.chambreNumero}, ${currentRes.montantTotal} FCFA).`,
        modifications: [
          { champ: 'id', label: 'Dossier Réservation', ancienneValeur: currentRes.id, nouvelleValeur: 'supprimé définitivement' }
        ]
      });
    }
    setReservations((prev) => prev.filter((res) => res.id !== id));
  };

  const addPaiementPartiel = (
    reservationId: string,
    paiement: Omit<PaiementPartiel, 'id'>
  ): PaiementPartiel => {
    const id = `pay-${Date.now()}`;
    const newPaiement: PaiementPartiel = {
      ...paiement,
      id
    };

    setReservations((prev) =>
      prev.map((res) => {
        if (res.id !== reservationId) return res;
        const currentList = res.paiementsPartiels || [];
        const updatedList = [...currentList, newPaiement];
        const totalAcomptes = updatedList.reduce((sum, p) => sum + p.montant, 0);
        const reste = Math.max(0, res.montantTotal - totalAcomptes);
        return {
          ...res,
          paiementsPartiels: updatedList,
          acompteVerse: totalAcomptes,
          resteAPayer: reste,
          statutPaiement: reste === 0 ? 'paye' : 'en_attente'
        };
      })
    );

    const targetRes = reservations.find((r) => r.id === reservationId);
    if (targetRes) {
      addRevenue({
        date: newPaiement.date,
        clientNom: targetRes.clientNom,
        chambreNumero: targetRes.chambreNumero,
        typeReservation: targetRes.typeReservation,
        modePaiement: newPaiement.modePaiement,
        montant: newPaiement.montant,
        statut: 'paye'
      });

      // Audit automatique : Versement de paiement
      addAuditLog({
        action: 'paiement',
        actionLabel: 'Encaissement règlement',
        reservationId: targetRes.id,
        clientNom: targetRes.clientNom,
        clientTelephone: targetRes.clientTelephone,
        chambreNumero: targetRes.chambreNumero,
        chambreType: targetRes.chambreType,
        montantTotal: targetRes.montantTotal,
        userName: currentUserProfile?.nom || 'Utilisateur Système',
        userRole: currentUserProfile?.role || 'Opérateur',
        userEmail: currentUserProfile?.email,
        details: `Encaissement d’un versement de ${newPaiement.montant} FCFA (${newPaiement.modePaiement}) pour ${targetRes.clientNom}. Motif: ${newPaiement.motif || 'Acompte'}. Réf: ${newPaiement.reference || 'N/A'}.`,
        modifications: [
          {
            champ: 'acompteVerse',
            label: 'Cumul acomptes',
            ancienneValeur: targetRes.acompteVerse || 0,
            nouvelleValeur: (targetRes.acompteVerse || 0) + newPaiement.montant
          },
          {
            champ: 'resteAPayer',
            label: 'Nouveau reste à payer',
            ancienneValeur: targetRes.resteAPayer !== undefined ? targetRes.resteAPayer : targetRes.montantTotal,
            nouvelleValeur: Math.max(0, targetRes.montantTotal - ((targetRes.acompteVerse || 0) + newPaiement.montant))
          }
        ]
      });
    }

    return newPaiement;
  };

  const deletePaiementPartiel = (reservationId: string, paiementId: string) => {
    setReservations((prev) =>
      prev.map((res) => {
        if (res.id !== reservationId) return res;
        const currentList = res.paiementsPartiels || [];
        const updatedList = currentList.filter((p) => p.id !== paiementId);
        const totalAcomptes = updatedList.reduce((sum, p) => sum + p.montant, 0);
        const reste = Math.max(0, res.montantTotal - totalAcomptes);
        return {
          ...res,
          paiementsPartiels: updatedList,
          acompteVerse: totalAcomptes,
          resteAPayer: reste,
          statutPaiement: reste === 0 ? 'paye' : totalAcomptes > 0 ? 'en_attente' : 'en_attente'
        };
      })
    );
  };

  const pendingReservationsCount = (Array.isArray(reservations) ? reservations : []).filter(
    (r) => r && r.statutReservation === 'en_attente'
  ).length;

  const completedReservationsCount = (Array.isArray(reservations) ? reservations : []).filter(
    (r) => r && r.statutReservation === 'terminee'
  ).length;

  const cancelledReservationsCount = (Array.isArray(reservations) ? reservations : []).filter(
    (r) => r && r.statutReservation === 'annulee'
  ).length;

  // =========================================================================
  // 7c. RAPPEL AUTOMATIQUE PAR EMAIL (24H APRÈS SAISIE DES CONFIRMATIONS)
  // =========================================================================
  const [emailRemindersLogs, setEmailRemindersLogs] = useState<EmailReminderLog[]>(() => {
    try {
      const saved = localStorage.getItem('hotelia_email_reminders');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('hotelia_email_reminders', JSON.stringify(emailRemindersLogs));
    } catch {}
  }, [emailRemindersLogs]);

  const send24hEmailReminder = (
    reservationId: string,
    force: boolean = false
  ): { success: boolean; message: string; emailLog?: EmailReminderLog } => {
    const res = reservations.find((r) => r.id === reservationId);
    if (!res) {
      return { success: false, message: 'Réservation introuvable.' };
    }

    if (!res.clientEmail || !res.clientEmail.includes('@')) {
      return { success: false, message: "Aucune adresse email valide n'est renseignée pour ce client." };
    }

    if (res.statutReservation !== 'confirmee') {
      return { success: false, message: "Le rappel automatique 24h ne s'applique qu'aux réservations confirmées." };
    }

    const timing = get24hReminderTiming(res);
    if (!force && !timing.isPast24h) {
      return {
        success: false,
        message: `Le délai de 24h n'est pas encore écoulé (${timing.remainingHours}h ${timing.remainingMinutes}min restantes). Utilisez le mode forcé pour tester immédiatement.`
      };
    }

    let hotelCfg: any = null;
    try {
      const savedSettings = localStorage.getItem('hotelia_settings');
      if (savedSettings) hotelCfg = JSON.parse(savedSettings);
    } catch {}

    const { subject, textBody } = generateConfirmationEmail(res, {
      hotelName: hotelCfg?.hotelName || hotelCfg?.appName || 'HÔTEL REFUGE BANANERAIE',
      holdingName: hotelCfg?.holdingName || 'DEKOUASSI HOLDING',
      phone: hotelCfg?.phone || '+225 07 00 00 00 00',
      email: hotelCfg?.email || 'contact@hotelia.ci',
      currency: hotelCfg?.currency || 'FCFA'
    });

    const nowIso = new Date().toISOString();
    const logId = `eml-${Date.now()}`;
    const newLog: EmailReminderLog = {
      id: logId,
      reservationId: res.id,
      clientNom: res.clientNom,
      clientEmail: res.clientEmail,
      chambreNumero: res.chambreNumero,
      dateEnvoi: nowIso,
      sujet: subject,
      contenuText: textBody,
      statut: 'envoye',
      declencheur: force ? 'manuel' : 'auto_24h'
    };

    setEmailRemindersLogs((prev) => [newLog, ...prev]);

    // Mettre à jour la réservation
    setReservations((prev) =>
      prev.map((r) =>
        r.id === reservationId
          ? {
              ...r,
              rappelEmailEnvoye: true,
              dateRappelEmailEnvoye: nowIso,
              statutRappelEmail: 'envoye'
            }
          : r
      )
    );

    // Audit log
    addAuditLog({
      action: 'modification',
      actionLabel: 'Rappel email 24h envoyé',
      reservationId: res.id,
      clientNom: res.clientNom,
      clientTelephone: res.clientTelephone,
      chambreNumero: res.chambreNumero,
      chambreType: res.chambreType,
      montantTotal: res.montantTotal,
      userName: currentUserProfile?.nom || 'Automate Système',
      userRole: currentUserProfile?.role || 'Système',
      userEmail: currentUserProfile?.email,
      details: `Envoi ${force ? 'manuel immédiat' : 'automatique 24h après saisie'} de l'email de confirmation à ${res.clientNom} (${res.clientEmail}). Sujet: "${subject}".`,
      modifications: [
        { champ: 'rappelEmailEnvoye', label: 'Rappel 24h Email', ancienneValeur: 'non', nouvelleValeur: 'envoyé' }
      ]
    });

    // Toast de notification
    setActiveSoundToast({
      id: `toast-email-${Date.now()}`,
      type: 'nouvelle',
      title: '✉️ Confirmation par Email Envoyée (24h)',
      details: `${res.clientNom} - Email transmis à ${res.clientEmail} (Chambre ${res.chambreNumero})`,
      chambreNumero: res.chambreNumero,
      clientNom: res.clientNom,
      montant: res.montantTotal,
      timestamp: "À l'instant"
    });

    return {
      success: true,
      message: `Email de confirmation (rappel 24h) transmis avec succès à ${res.clientEmail} !`,
      emailLog: newLog
    };
  };

  // Automate périodique de rappel 24h
  useEffect(() => {
    const checkEligibleReminders = () => {
      const now = Date.now();
      reservations.forEach((res) => {
        if (
          res.statutReservation === 'confirmee' &&
          res.clientEmail &&
          res.clientEmail.includes('@') &&
          !res.rappelEmailEnvoye &&
          res.dateCreation
        ) {
          const createdMs = new Date(res.dateCreation).getTime();
          const target24hMs = createdMs + 24 * 60 * 60 * 1000;
          if (now >= target24hMs) {
            send24hEmailReminder(res.id, false);
          }
        }
      });
    };

    checkEligibleReminders();
    const interval = setInterval(checkEligibleReminders, 30000);
    return () => clearInterval(interval);
  }, [reservations]);

  // =========================================================================
  // 8. SERVICES PAYANTS (Catalogue & Tarifs)
  // =========================================================================
  const [paidServices, setPaidServices] = useState<PaidService[]>(() => {
    try {
      const saved = safeGetItem('hotelia_paid_services');
      if (!saved) return INITIAL_PAID_SERVICES;
      const parsed: PaidService[] = JSON.parse(saved);
      // Ensure all services have high-res image and merge any missing initial services
      const enriched: PaidService[] = parsed.map((s) => ({
        ...s,
        imageUrl: s.imageUrl && s.imageUrl.trim() ? s.imageUrl : getServiceImageUrl(s)
      }));
      const existingIds = new Set(enriched.map((s) => s.id));
      for (const initSrv of INITIAL_PAID_SERVICES) {
        if (!existingIds.has(initSrv.id)) {
          enriched.push(initSrv);
        }
      }
      return enriched;
    } catch {
      return INITIAL_PAID_SERVICES;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_paid_services', JSON.stringify(paidServices));
  }, [paidServices]);

  const addPaidService = (newService: Omit<PaidService, 'id'>): PaidService => {
    const created: PaidService = {
      ...newService,
      id: `srv-${Date.now()}`
    };
    setPaidServices((prev) => [created, ...prev]);
    return created;
  };

  const updatePaidService = (id: string, updated: Partial<PaidService>) => {
    setPaidServices((prev) => prev.map((s) => (s.id === id ? { ...s, ...updated } : s)));
  };

  const deletePaidService = (id: string) => {
    setPaidServices((prev) => prev.filter((s) => s.id !== id));
  };

  const togglePaidServiceStatus = (id: string) => {
    setPaidServices((prev) =>
      prev.map((s) => (s.id === id ? { ...s, actif: !s.actif } : s))
    );
  };

  // =========================================================================
  // 9. COMMANDES DE SERVICES
  // =========================================================================
  const [serviceOrders, setServiceOrders] = useState<ServiceOrder[]>(() => {
    try {
      const saved = safeGetItem('hotelia_service_orders');
      return saved ? JSON.parse(saved) : INITIAL_SERVICE_ORDERS;
    } catch {
      return INITIAL_SERVICE_ORDERS;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_service_orders', JSON.stringify(serviceOrders));
  }, [serviceOrders]);

  const addServiceOrder = (newOrder: Omit<ServiceOrder, 'id' | 'numeroCommande'>): ServiceOrder => {
    const id = `srv-ord-${Date.now()}`;
    const numeroCommande = `CMD-SRV-${String(serviceOrders.length + 1).padStart(3, '0')}`;
    const fullOrder: ServiceOrder = {
      ...newOrder,
      id,
      numeroCommande
    };

    setServiceOrders((prev) => [fullOrder, ...prev]);

    // Enregistrer l'encaissement si acompte ou paiement effectué
    if (fullOrder.acompteVerse > 0) {
      addRevenue({
        date: fullOrder.date,
        clientNom: fullOrder.clientNom,
        chambreNumero: fullOrder.chambreNumero || 'Service Externe',
        typeReservation: 'heure',
        modePaiement: fullOrder.modePaiement,
        montant: fullOrder.acompteVerse,
        statut: 'paye'
      });
    }

    // Traçabilité Audit Trail
    addAuditLog({
      action: fullOrder.acompteVerse > 0 ? 'paiement' : 'creation',
      actionLabel: `Commande Service Enregistrée (${fullOrder.numeroCommande})`,
      module: 'paiements',
      severite: 'financiere',
      reservationId: fullOrder.numeroCommande,
      clientNom: fullOrder.clientNom,
      clientTelephone: fullOrder.clientTelephone,
      chambreNumero: fullOrder.chambreNumero || 'Service Externe',
      montantTotal: fullOrder.totalGlobal,
      userName: currentUserProfile?.nom || 'Utilisateur Système',
      userRole: currentUserProfile?.role || 'Opérateur',
      userEmail: currentUserProfile?.email,
      details: `Création de commande service ${fullOrder.numeroCommande} pour ${fullOrder.clientNom}. Montant: ${fullOrder.totalGlobal} FCFA, Acompte perçu: ${fullOrder.acompteVerse} FCFA (${fullOrder.modePaiement}).`
    });

    return fullOrder;
  };

  const updateServiceOrder = (id: string, updated: Partial<ServiceOrder>) => {
    setServiceOrders((prev) =>
      prev.map((ord) => {
        if (ord.id !== id) return ord;
        const merged = { ...ord, ...updated };
        if (updated.totalGlobal !== undefined || updated.acompteVerse !== undefined) {
          const tot = updated.totalGlobal !== undefined ? updated.totalGlobal : ord.totalGlobal;
          const acp = updated.acompteVerse !== undefined ? updated.acompteVerse : ord.acompteVerse;
          merged.resteAPayer = Math.max(0, tot - acp);
          merged.statutPaiement = merged.resteAPayer === 0 ? 'paye' : 'en_attente';
        }
        return merged;
      })
    );
  };

  const updateServiceOrderStatus = (id: string, newStatus: OrderStatus) => {
    setServiceOrders((prev) =>
      prev.map((ord) => (ord.id === id ? { ...ord, statutCommande: newStatus } : ord))
    );
  };

  const deleteServiceOrder = (id: string) => {
    const target = serviceOrders.find((s) => s.id === id);
    setServiceOrders((prev) => prev.filter((ord) => ord.id !== id));
    if (target) {
      addAuditLog({
        action: 'suppression',
        actionLabel: `Suppression Commande Service (${target.numeroCommande})`,
        module: 'paiements',
        severite: 'critique',
        reservationId: target.numeroCommande,
        clientNom: target.clientNom,
        chambreNumero: target.chambreNumero || 'Service Externe',
        montantTotal: target.totalGlobal,
        userName: currentUserProfile?.nom || 'Utilisateur Système',
        userRole: currentUserProfile?.role || 'Opérateur',
        userEmail: currentUserProfile?.email,
        details: `Suppression définitive de la commande service ${target.numeroCommande} d'un montant de ${target.totalGlobal} FCFA pour ${target.clientNom}.`
      });
    }
  };

  // =========================================================================
  // 10. POINT DE VENTE (POS) : PRODUITS & VENTES
  // =========================================================================
  const [posProducts, setPosProducts] = useState<PosProduct[]>(() => {
    try {
      const saved = safeGetItem('hotelia_pos_products');
      if (!saved) return INITIAL_POS_PRODUCTS;
      const parsed: PosProduct[] = JSON.parse(saved);
      const enriched: PosProduct[] = parsed.map((p) => ({
        ...p,
        imageUrl: p.imageUrl && p.imageUrl.trim() ? p.imageUrl : getPosProductImageUrl(p)
      }));
      const existingIds = new Set(enriched.map((p) => p.id));
      for (const initProd of INITIAL_POS_PRODUCTS) {
        if (!existingIds.has(initProd.id)) {
          enriched.push(initProd);
        }
      }
      return enriched;
    } catch {
      return INITIAL_POS_PRODUCTS;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_pos_products', JSON.stringify(posProducts));
  }, [posProducts]);

  const addPosProduct = (newProduct: Omit<PosProduct, 'id'>): PosProduct => {
    const id = `pos-prod-${Date.now()}`;
    const fullProd: PosProduct = { ...newProduct, id };
    setPosProducts((prev) => [fullProd, ...prev]);
    return fullProd;
  };

  const updatePosProduct = (id: string, updated: Partial<PosProduct>) => {
    setPosProducts((prev) => prev.map((p) => (p.id === id ? { ...p, ...updated } : p)));
  };

  const deletePosProduct = (id: string) => {
    setPosProducts((prev) => prev.filter((p) => p.id !== id));
  };

  const [posSales, setPosSales] = useState<PosSale[]>(() => {
    try {
      const saved = safeGetItem('hotelia_pos_sales');
      return saved ? JSON.parse(saved) : INITIAL_POS_SALES;
    } catch {
      return INITIAL_POS_SALES;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_pos_sales', JSON.stringify(posSales));
  }, [posSales]);

  // =========================================================================
  // 11. GESTION DE STOCK : ENTREPÔTS, FOURNISSEURS, ARTICLES, MOUVEMENTS
  // =========================================================================
  const [entrepots, setEntrepots] = useState<Entrepot[]>(() => {
    try {
      const saved = safeGetItem('hotelia_entrepots');
      return saved ? JSON.parse(saved) : INITIAL_ENTREPOTS;
    } catch {
      return INITIAL_ENTREPOTS;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_entrepots', JSON.stringify(entrepots));
  }, [entrepots]);

  const addEntrepot = (newEntrepot: Omit<Entrepot, 'id'>): Entrepot => {
    const id = `ent-${Date.now()}`;
    const fullEnt: Entrepot = { ...newEntrepot, id };
    setEntrepots((prev) => [...prev, fullEnt]);
    return fullEnt;
  };

  const updateEntrepot = (id: string, updated: Partial<Entrepot>) => {
    setEntrepots((prev) => prev.map((e) => (e.id === id ? { ...e, ...updated } : e)));
  };

  const deleteEntrepot = (id: string) => {
    setEntrepots((prev) => prev.filter((e) => e.id !== id));
  };

  const [fournisseurs, setFournisseurs] = useState<Fournisseur[]>(() => {
    try {
      const saved = safeGetItem('hotelia_fournisseurs');
      return saved ? JSON.parse(saved) : INITIAL_FOURNISSEURS;
    } catch {
      return INITIAL_FOURNISSEURS;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_fournisseurs', JSON.stringify(fournisseurs));
  }, [fournisseurs]);

  const addFournisseur = (newFournisseur: Omit<Fournisseur, 'id'>): Fournisseur => {
    const id = `fourn-${Date.now()}`;
    const fullFourn: Fournisseur = { ...newFournisseur, id };
    setFournisseurs((prev) => [...prev, fullFourn]);
    return fullFourn;
  };

  const updateFournisseur = (id: string, updated: Partial<Fournisseur>) => {
    setFournisseurs((prev) => prev.map((f) => (f.id === id ? { ...f, ...updated } : f)));
  };

  const deleteFournisseur = (id: string) => {
    setFournisseurs((prev) => prev.filter((f) => f.id !== id));
  };

  const [stockItems, setStockItems] = useState<StockItem[]>(() => {
    try {
      const saved = safeGetItem('hotelia_stock_items');
      return saved ? JSON.parse(saved) : INITIAL_STOCK_ITEMS;
    } catch {
      return INITIAL_STOCK_ITEMS;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_stock_items', JSON.stringify(stockItems));
  }, [stockItems]);

  const addStockItem = (newItem: Omit<StockItem, 'id'>): StockItem => {
    const id = `stk-${Date.now()}`;
    const fullItem: StockItem = { ...newItem, id };
    setStockItems((prev) => [fullItem, ...prev]);
    return fullItem;
  };

  const updateStockItem = (id: string, updated: Partial<StockItem>) => {
    setStockItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...updated } : item)));
  };

  const deleteStockItem = (id: string) => {
    setStockItems((prev) => prev.filter((item) => item.id !== id));
  };

  const [mouvementsStock, setMouvementsStock] = useState<MouvementStock[]>(() => {
    try {
      const saved = safeGetItem('hotelia_stock_mouvements');
      return saved ? JSON.parse(saved) : INITIAL_MOUVEMENTS_STOCK;
    } catch {
      return INITIAL_MOUVEMENTS_STOCK;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_stock_mouvements', JSON.stringify(mouvementsStock));
  }, [mouvementsStock]);

  const addMouvementStock = (mvt: Omit<MouvementStock, 'id'>) => {
    const fullMvt: MouvementStock = {
      ...mvt,
      id: `mvt-${Date.now()}`
    };
    setMouvementsStock((prev) => [fullMvt, ...prev]);
  };

  const adjustStockQuantity = (
    id: string,
    delta: number,
    type: MouvementStock['type'],
    motif: string,
    refDoc?: string
  ) => {
    setStockItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const newQty = Math.max(0, item.quantite + delta);

        // Enregistrer le mouvement de stock
        addMouvementStock({
          date: new Date().toISOString().split('T')[0],
          heure: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
          articleId: item.id,
          articleDesignation: item.designation,
          entrepotId: item.entrepotId,
          entrepotNom: item.entrepotNom,
          type,
          quantite: Math.abs(delta),
          prixUnitaire: item.prixAchatUnitaire,
          valeurTotale: Math.abs(delta) * item.prixAchatUnitaire,
          referenceDoc: refDoc || 'AJUST-MANUEL',
          responsable: currentUserProfile.nom,
          motif
        });

        return { ...item, quantite: newQty };
      })
    );
  };

  // 11-bis. Transferts Inter-Entrepôts Multi-Entrepôts
  const [transfertsStock, setTransfertsStock] = useState<TransfertStockRecord[]>(() => {
    try {
      const saved = safeGetItem('hotelia_transferts_stock');
      return saved ? JSON.parse(saved) : INITIAL_TRANSFERTS_STOCK;
    } catch {
      return INITIAL_TRANSFERTS_STOCK;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_transferts_stock', JSON.stringify(transfertsStock));
  }, [transfertsStock]);

  const transferStockBetweenWarehouses = ({
    sourceItemId,
    targetEntrepotId,
    quantite,
    motif
  }: {
    sourceItemId: string;
    targetEntrepotId: string;
    quantite: number;
    motif?: string;
  }): boolean => {
    if (quantite <= 0) return false;
    const sourceItem = stockItems.find((s) => s.id === sourceItemId);
    const targetEntrepot = entrepots.find((e) => e.id === targetEntrepotId);
    if (!sourceItem || !targetEntrepot || sourceItem.entrepotId === targetEntrepotId) {
      return false;
    }
    if (sourceItem.quantite < quantite) {
      return false;
    }

    const sourceEntrepotNom = sourceItem.entrepotNom || 'Entrepôt Source';
    const targetEntrepotNom = targetEntrepot.nom;
    const transferRef = `TRF-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
    const dateNow = new Date().toISOString().split('T')[0];
    const heureNow = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const motifTexte = motif?.trim() || `Transfert inter-entrepôt : ${sourceEntrepotNom} ➔ ${targetEntrepotNom}`;

    // 1. Déduire de l'entrepôt source et ajouter dans l'entrepôt cible
    setStockItems((prev) => {
      let updated = [...prev];
      const srcIdx = updated.findIndex((s) => s.id === sourceItemId);
      if (srcIdx >= 0) {
        updated[srcIdx] = {
          ...updated[srcIdx],
          quantite: Math.max(0, updated[srcIdx].quantite - quantite)
        };
      }

      const destIdx = updated.findIndex(
        (s) => s.code === sourceItem.code && s.entrepotId === targetEntrepotId
      );

      if (destIdx >= 0) {
        updated[destIdx] = {
          ...updated[destIdx],
          quantite: updated[destIdx].quantite + quantite,
          dernierReassort: dateNow
        };
      } else {
        const newItem: StockItem = {
          id: `stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          code: sourceItem.code,
          designation: sourceItem.designation,
          categorie: sourceItem.categorie,
          entrepotId: targetEntrepotId,
          entrepotNom: targetEntrepotNom,
          quantite: quantite,
          seuilAlerte: sourceItem.seuilAlerte,
          prixAchatUnitaire: sourceItem.prixAchatUnitaire,
          prixVenteUnitaire: sourceItem.prixVenteUnitaire,
          unite: sourceItem.unite,
          fournisseurId: sourceItem.fournisseurId,
          fournisseurNom: sourceItem.fournisseurNom,
          dernierReassort: dateNow,
          imageUrl: sourceItem.imageUrl
        };
        updated.push(newItem);
      }

      return updated;
    });

    // 2. Mouvements de stock
    addMouvementStock({
      date: dateNow,
      heure: heureNow,
      articleId: sourceItem.id,
      articleDesignation: sourceItem.designation,
      entrepotId: sourceItem.entrepotId,
      entrepotNom: sourceEntrepotNom,
      type: 'transfert_inter_entrepot',
      quantite: quantite,
      prixUnitaire: sourceItem.prixAchatUnitaire,
      valeurTotale: quantite * sourceItem.prixAchatUnitaire,
      referenceDoc: transferRef,
      responsable: currentUserProfile.nom,
      motif: `[Sortie Transfert] ➔ ${targetEntrepotNom} : ${motifTexte}`
    });

    addMouvementStock({
      date: dateNow,
      heure: heureNow,
      articleId: sourceItem.id,
      articleDesignation: sourceItem.designation,
      entrepotId: targetEntrepotId,
      entrepotNom: targetEntrepotNom,
      type: 'transfert_inter_entrepot',
      quantite: quantite,
      prixUnitaire: sourceItem.prixAchatUnitaire,
      valeurTotale: quantite * sourceItem.prixAchatUnitaire,
      referenceDoc: transferRef,
      responsable: currentUserProfile.nom,
      motif: `[Entrée Transfert]  ${sourceEntrepotNom} : ${motifTexte}`
    });

    // 3. Enregistrer dans l'historique des transferts
    const newTransferRecord: TransfertStockRecord = {
      id: `trf-${Date.now()}`,
      reference: transferRef,
      date: dateNow,
      heure: heureNow,
      articleId: sourceItem.id,
      articleCode: sourceItem.code,
      articleDesignation: sourceItem.designation,
      sourceEntrepotId: sourceItem.entrepotId,
      sourceEntrepotNom,
      destEntrepotId: targetEntrepotId,
      destEntrepotNom: targetEntrepotNom,
      quantite,
      unite: sourceItem.unite,
      valeurEstimee: quantite * sourceItem.prixAchatUnitaire,
      responsable: currentUserProfile.nom,
      motif: motifTexte,
      statut: 'effectue'
    };

    setTransfertsStock((prev) => [newTransferRecord, ...prev]);

    return true;
  };

  const [bonsAchat, setBonsAchat] = useState<BonAchat[]>(() => {
    try {
      const saved = safeGetItem('hotelia_bons_achat');
      return saved ? JSON.parse(saved) : INITIAL_BONS_ACHAT;
    } catch {
      return INITIAL_BONS_ACHAT;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_bons_achat', JSON.stringify(bonsAchat));
  }, [bonsAchat]);

  const addBonAchat = (newBon: Omit<BonAchat, 'id' | 'numero'>): BonAchat => {
    const id = `ba-${Date.now()}`;
    const numero = `BA-${new Date().getFullYear()}-${String(bonsAchat.length + 1).padStart(3, '0')}`;
    const fullBon: BonAchat = { ...newBon, id, numero };
    setBonsAchat((prev) => [fullBon, ...prev]);
    return fullBon;
  };

  const receptionnerBonAchat = (id: string) => {
    setBonsAchat((prev) =>
      prev.map((bon) => {
        if (bon.id !== id || bon.statut === 'receptionne') return bon;
        const updatedBon: BonAchat = {
          ...bon,
          statut: 'receptionne',
          statutPaiement: 'paye'
        };

        // Mettre à jour les stocks de chaque article du bon d'achat
        bon.items.forEach((line) => {
          setStockItems((prevStk) =>
            prevStk.map((s) => {
              if (s.id === line.articleId) {
                return {
                  ...s,
                  quantite: s.quantite + line.quantiteCommandee,
                  dernierReassort: new Date().toISOString().split('T')[0]
                };
              }
              return s;
            })
          );

          // Enregistrer le mouvement d'entrée
          addMouvementStock({
            date: new Date().toISOString().split('T')[0],
            heure: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
            articleId: line.articleId,
            articleDesignation: line.designation,
            entrepotId: bon.entrepotId,
            entrepotNom: bon.entrepotNom,
            type: 'entree_achat',
            quantite: line.quantiteCommandee,
            prixUnitaire: line.prixUnitaireAchat,
            valeurTotale: line.totalLigne,
            referenceDoc: bon.numero,
            responsable: currentUserProfile.nom,
            motif: `Réception Bon d'Achat fournisseur ${bon.fournisseurNom}`
          });
        });

        // Ajouter une dépense d'achat
        addExpense({
          date: new Date().toISOString().split('T')[0],
          titre: `Achat stock - Bon ${bon.numero} (${bon.fournisseurNom})`,
          categorie: 'Fournitures',
          montant: bon.montantTotal,
          chambreConcernee: 'Économat / Réserve',
          payePar: currentUserProfile.nom,
          modePaiement: bon.modePaiement,
          notes: `Réception automatique stock Bon #${bon.numero}`
        });

        // Marquer les alertes associées comme réapprovisionnées
        setRestaurantStockAlerts((prevAlerts) =>
          prevAlerts.map((a) =>
            a.bonAchatId === bon.id || (a.bonAchatNumero && a.bonAchatNumero === bon.numero)
              ? {
                  ...a,
                  statut: 'reapprovisionne',
                  acquittee: true,
                  notes: `Réceptionné via Bon #${bon.numero} le ${new Date().toLocaleDateString('fr-FR')}`
                }
              : a
          )
        );

        return updatedBon;
      })
    );
  };

  // =========================================================================
  // 11b. MODULE DE NOTIFICATIONS AUTOMATIQUES & ALERTES STOCKS RESTAURANT
  // =========================================================================
  const [restaurantStockAlerts, setRestaurantStockAlerts] = useState<RestaurantStockAlert[]>(() => {
    try {
      const saved = safeGetItem('hotelia_restaurant_stock_alerts');
      return saved ? JSON.parse(saved) : INITIAL_RESTAURANT_STOCK_ALERTS;
    } catch {
      return INITIAL_RESTAURANT_STOCK_ALERTS;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_restaurant_stock_alerts', JSON.stringify(restaurantStockAlerts));
  }, [restaurantStockAlerts]);

  // Surveillance automatique des stocks du restaurant en temps réel
  // Déclenche l'alerte sonore et visuelle dès qu'un article franchit son seuil critique
  useEffect(() => {
    const restaurantItems = stockItems.filter((item) => {
      const cat = (item.categorie || '').toLowerCase();
      const ent = (item.entrepotNom || '').toLowerCase();
      const code = (item.code || '').toLowerCase();
      return (
        cat.includes('boisson') ||
        cat.includes('nourriture') ||
        cat.includes('épicerie') ||
        cat.includes('epicerie') ||
        ent.includes('restaurant') ||
        ent.includes('bar') ||
        ent.includes('cave') ||
        ent.includes('économat') ||
        ent.includes('economat') ||
        ent.includes('cuisine') ||
        code.startsWith('nou-') ||
        code.startsWith('boi-')
      );
    });

    let newAlertTriggered = false;

    setRestaurantStockAlerts((prevAlerts) => {
      let updated = [...prevAlerts];

      restaurantItems.forEach((item) => {
        const isCritical = item.quantite <= item.seuilAlerte;
        const existingAlertIndex = updated.findIndex((a) => a.articleId === item.id);
        const severite: StockAlertLevel =
          item.quantite === 0 ? 'rupture' : item.quantite <= Math.ceil(item.seuilAlerte * 0.5) ? 'critique' : 'faible';
        const quantiteSuggeree = Math.max(1, item.seuilAlerte * 2 - item.quantite);
        const coutEstime = quantiteSuggeree * item.prixAchatUnitaire;

        if (isCritical) {
          if (existingAlertIndex >= 0) {
            const currentAlert = updated[existingAlertIndex];
            const worsened = item.quantite < currentAlert.stockActuel;
            if (worsened && currentAlert.acquittee) {
              newAlertTriggered = true;
            }
            updated[existingAlertIndex] = {
              ...currentAlert,
              stockActuel: item.quantite,
              seuilAlerte: item.seuilAlerte,
              severite,
              quantiteSuggeree,
              coutEstimeReassort: coutEstime,
              statut: currentAlert.statut === 'reapprovisionne' ? 'actif' : currentAlert.statut,
              acquittee: worsened ? false : currentAlert.acquittee
            };
          } else {
            // Nouvelle alerte automatique détectée
            newAlertTriggered = true;
            const newAlert: RestaurantStockAlert = {
              id: `alt-${item.id}-${Date.now()}`,
              articleId: item.id,
              articleCode: item.code,
              articleDesignation: item.designation,
              categorie: item.categorie,
              entrepotNom: item.entrepotNom,
              stockActuel: item.quantite,
              seuilAlerte: item.seuilAlerte,
              unite: item.unite,
              quantiteSuggeree,
              fournisseurId: item.fournisseurId,
              fournisseurNom: item.fournisseurNom || 'Fournisseur Agréé',
              fournisseurTelephone: '+225 07 48 90 12 34',
              prixAchatUnitaire: item.prixAchatUnitaire,
              coutEstimeReassort: coutEstime,
              dateDetection: new Date().toISOString(),
              dateDetectionFormatted: `Aujourd'hui à ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`,
              severite,
              statut: 'actif',
              acquittee: false,
              notes:
                item.quantite === 0
                  ? `Rupture totale détectée automatiquement (${item.designation}). Réapprovisionnement urgent requis.`
                  : `Seuil critique atteint (${item.quantite} ${item.unite} restants sur un seuil de ${item.seuilAlerte}).`
            };
            updated = [newAlert, ...updated];

            // Ajouter également au flux des notifications générales pour alerter le gérant
            setNotifications((prevNotifs) => [
              {
                id: `notif-stock-${Date.now()}-${item.id}`,
                timestamp: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
                source: 'restaurant',
                typeNotification: item.quantite === 0 ? 'rupture_stock' : 'stock_critique',
                titre:
                  item.quantite === 0
                    ? `🚨 RUPTURE DE STOCK : ${item.designation}`
                    : `⚠️ SEUIL CRITIQUE : ${item.designation} (${item.quantite}/${item.seuilAlerte} ${item.unite})`,
                message: `L'article "${item.designation}" a atteint un seuil critique (${item.quantite} ${item.unite} restants). Réapprovisionnement suggéré : +${quantiteSuggeree} ${item.unite} auprès de ${item.fournisseurNom || 'Fournisseur'}.`,
                clientNom: 'Alerte Économat Restaurant',
                clientTelephone: item.fournisseurNom || 'Économat',
                montant: coutEstime,
                modePaiement: 'Réassort Urgence',
                dateReservation: new Date().toISOString().split('T')[0],
                lue: false,
                articleId: item.id,
                articleCode: item.code,
                articleDesignation: item.designation,
                stockActuel: item.quantite,
                seuilAlerte: item.seuilAlerte,
                unite: item.unite,
                fournisseurNom: item.fournisseurNom,
                quantiteSuggeree
              },
              ...prevNotifs
            ]);
          }
        } else {
          // L'article a été réapprovisionné au-dessus du seuil
          if (existingAlertIndex >= 0 && updated[existingAlertIndex].statut !== 'reapprovisionne') {
            updated[existingAlertIndex] = {
              ...updated[existingAlertIndex],
              stockActuel: item.quantite,
              statut: 'reapprovisionne',
              acquittee: true
            };
          }
        }
      });

      return updated;
    });

    if (newAlertTriggered && soundEnabled) {
      playStockAlertChime();
    }
  }, [stockItems, soundEnabled]);

  const unreadStockAlertsCount = restaurantStockAlerts.filter(
    (a) => !a.acquittee && (a.statut === 'actif' || a.statut === 'commande_en_cours')
  ).length;

  const acquitterStockAlert = (alertId: string) => {
    setRestaurantStockAlerts((prev) =>
      prev.map((a) =>
        a.id === alertId
          ? {
              ...a,
              acquittee: true,
              acquitteePar: currentUserProfile.nom,
              dateAcquittement: new Date().toLocaleString('fr-FR')
            }
          : a
      )
    );
  };

  const acquitterAllStockAlerts = () => {
    setRestaurantStockAlerts((prev) =>
      prev.map((a) => ({
        ...a,
        acquittee: true,
        acquitteePar: currentUserProfile.nom,
        dateAcquittement: new Date().toLocaleString('fr-FR')
      }))
    );
  };

  const reapprovisionnerStockArticle = (articleId: string, quantiteAjout: number, motif?: string) => {
    if (quantiteAjout <= 0) return;

    setStockItems((prev) =>
      prev.map((item) => {
        if (item.id !== articleId) return item;
        const newQty = item.quantite + quantiteAjout;

        addMouvementStock({
          date: new Date().toISOString().split('T')[0],
          heure: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
          articleId: item.id,
          articleDesignation: item.designation,
          entrepotId: item.entrepotId,
          entrepotNom: item.entrepotNom,
          type: 'entree_achat',
          quantite: quantiteAjout,
          prixUnitaire: item.prixAchatUnitaire,
          valeurTotale: quantiteAjout * item.prixAchatUnitaire,
          referenceDoc: `REASSORT-${Date.now().toString().slice(-4)}`,
          responsable: currentUserProfile.nom,
          motif: motif || 'Réapprovisionnement rapide suite alerte seuil critique'
        });

        return {
          ...item,
          quantite: newQty,
          dernierReassort: new Date().toISOString().split('T')[0]
        };
      })
    );

    // Mettre à jour également dans posProducts si correspondance
    setPosProducts((prev) =>
      prev.map((p) => {
        const stk = stockItems.find((s) => s.id === articleId);
        if (stk && (p.nom.toLowerCase().includes(stk.designation.toLowerCase().slice(0, 8)) || stk.designation.toLowerCase().includes(p.nom.toLowerCase().slice(0, 8)))) {
          return {
            ...p,
            stockActuel: p.stockActuel + quantiteAjout,
            disponible: true
          };
        }
        return p;
      })
    );

    // Marquer l'alerte comme réapprovisionnée
    setRestaurantStockAlerts((prev) =>
      prev.map((a) =>
        a.articleId === articleId
          ? {
              ...a,
              statut: 'reapprovisionne',
              acquittee: true,
              notes: `Réapprovisionné de +${quantiteAjout} ${a.unite} le ${new Date().toLocaleDateString('fr-FR')}`
            }
          : a
      )
    );

    if (soundEnabled) {
      playLuxuryBellSound();
    }
  };

  const genererBonsAchatAutoPourStocksCritiques = (articleIds?: string[]): BonAchat[] => {
    // Filtrer les articles critiques concernés
    const alertsToOrder = restaurantStockAlerts.filter(
      (a) => (a.statut === 'actif' || a.statut === 'commande_en_cours') && (!articleIds || articleIds.includes(a.articleId))
    );

    if (alertsToOrder.length === 0) return [];

    // Regrouper par fournisseur
    const groupsBySupplier: Record<string, RestaurantStockAlert[]> = {};
    alertsToOrder.forEach((alert) => {
      const key = alert.fournisseurId || alert.fournisseurNom || 'fourn-default';
      if (!groupsBySupplier[key]) {
        groupsBySupplier[key] = [];
      }
      groupsBySupplier[key].push(alert);
    });

    const createdBons: BonAchat[] = [];

    Object.entries(groupsBySupplier).forEach(([suppId, alerts]) => {
      const fournisseur = fournisseurs.find((f) => f.id === suppId) || {
        id: suppId,
        nom: alerts[0].fournisseurNom,
        telephone: alerts[0].fournisseurTelephone || ''
      };

      const entrepot = entrepots.find((e) => e.nom.includes('Restaurant') || e.nom.includes('Économat')) || entrepots[0] || {
        id: 'ent-2',
        nom: 'Économat & Réserve Restaurant'
      };

      const itemsLines = alerts.map((a) => {
        const totalLigne = a.quantiteSuggeree * a.prixAchatUnitaire;
        return {
          articleId: a.articleId,
          designation: a.articleDesignation,
          quantiteCommandee: a.quantiteSuggeree,
          quantiteRecue: 0,
          prixUnitaireAchat: a.prixAchatUnitaire,
          totalLigne
        };
      });

      const montantTotal = itemsLines.reduce((acc, l) => acc + l.totalLigne, 0);

      const newBon = addBonAchat({
        date: new Date().toISOString().split('T')[0],
        fournisseurId: fournisseur.id,
        fournisseurNom: fournisseur.nom,
        entrepotId: entrepot.id,
        entrepotNom: entrepot.nom,
        items: itemsLines,
        montantTotal,
        statut: 'en_attente',
        modePaiement: 'Orange Money',
        statutPaiement: 'en_attente',
        notes: `Généré automatiquement par le module d'alertes stocks restaurant. ${itemsLines.length} article(s) à réapprovisionner d'urgence.`
      });

      createdBons.push(newBon);

      // Mettre à jour le statut des alertes en commande_en_cours
      alerts.forEach((a) => {
        setRestaurantStockAlerts((prev) =>
          prev.map((item) =>
            item.id === a.id
              ? {
                  ...item,
                  statut: 'commande_en_cours',
                  bonAchatId: newBon.id,
                  bonAchatNumero: newBon.numero,
                  notes: `Bon d'achat ${newBon.numero} créé (${newBon.montantTotal} FCFA)`
                }
              : item
          )
        );
      });
    });

    if (soundEnabled) {
      playLuxuryBellSound();
    }

    return createdBons;
  };

  const simulerAlerteStockRestaurant = (targetArticleId?: string) => {
    // Si aucun article spécifié, choisir un article du restaurant (stk-6 ou stk-1)
    const targetId = targetArticleId || 'stk-6';
    const item = stockItems.find((s) => s.id === targetId);
    if (!item) return;

    // Réduire la quantité à 1 (ou 0) pour forcer le seuil critique
    const nouvelleQte = item.quantite > 0 ? 0 : 1;

    setStockItems((prev) =>
      prev.map((s) => (s.id === targetId ? { ...s, quantite: nouvelleQte } : s))
    );

    // Synchroniser POS
    setPosProducts((prev) =>
      prev.map((p) => {
        if (p.nom.toLowerCase().includes(item.designation.toLowerCase().slice(0, 8))) {
          return { ...p, stockActuel: nouvelleQte, disponible: nouvelleQte > 0 };
        }
        return p;
      })
    );

    if (soundEnabled) {
      playStockAlertChime();
    }
  };

  const updateArticleSeuilAlerte = (articleId: string, nouveauSeuil: number) => {
    if (nouveauSeuil < 0) return;

    setStockItems((prev) =>
      prev.map((item) => (item.id === articleId ? { ...item, seuilAlerte: nouveauSeuil } : item))
    );

    setPosProducts((prev) =>
      prev.map((p) => {
        const stk = stockItems.find((s) => s.id === articleId);
        if (stk && p.nom.toLowerCase().includes(stk.designation.toLowerCase().slice(0, 8))) {
          return { ...p, stockAlerte: nouveauSeuil };
        }
        return p;
      })
    );
  };

  // =========================================================================
  // 11c. MODULE D'ALERTES AUTOMATIQUES CONSOMMABLES D'HÔTEL (CHEF DE RÉCEPTION)
  // Surveillance des Savons & Accueil, Serviettes & Linge, Produits d'Entretien
  // =========================================================================
  const [consumableStockAlerts, setConsumableStockAlerts] = useState<ConsumableStockAlert[]>(() => {
    try {
      const saved = safeGetItem('hotelia_consumable_stock_alerts');
      return saved ? JSON.parse(saved) : INITIAL_CONSUMABLE_STOCK_ALERTS;
    } catch {
      return INITIAL_CONSUMABLE_STOCK_ALERTS;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_consumable_stock_alerts', JSON.stringify(consumableStockAlerts));
  }, [consumableStockAlerts]);

  // Surveillance automatique des stocks consommables hôtel en temps réel
  useEffect(() => {
    const consumableItems = stockItems.filter((item) => {
      const cat = (item.categorie || '').toLowerCase();
      const ent = (item.entrepotNom || '').toLowerCase();
      const code = (item.code || '').toLowerCase();
      const des = (item.designation || '').toLowerCase();
      return (
        code.startsWith('sav-') ||
        code.startsWith('srv-') ||
        code.startsWith('ent-') ||
        cat.includes('ménage') ||
        cat.includes('menage') ||
        cat.includes('lingerie') ||
        cat.includes('blanchisserie') ||
        ent.includes('lingerie') ||
        des.includes('savon') ||
        des.includes('serviette') ||
        des.includes('drap') ||
        des.includes('tapis de bain') ||
        des.includes('peignoir') ||
        des.includes('détergent') ||
        des.includes('detergent') ||
        des.includes('gel douche') ||
        des.includes('shampoing') ||
        des.includes('brosse à dents') ||
        des.includes('produit d’entretien') ||
        des.includes('produit d\'entretien') ||
        des.includes('javel') ||
        des.includes('détartrant') ||
        des.includes('désinfectant')
      );
    });

    let newAlertTriggered = false;

    setConsumableStockAlerts((prevAlerts) => {
      let updated = [...prevAlerts];

      consumableItems.forEach((item) => {
        const isCritical = item.quantite <= item.seuilAlerte;
        const existingAlertIndex = updated.findIndex((a) => a.articleId === item.id);
        const severite: StockAlertLevel =
          item.quantite === 0 ? 'rupture' : item.quantite <= Math.ceil(item.seuilAlerte * 0.4) ? 'critique' : 'faible';
        const quantiteSuggeree = Math.max(1, item.seuilAlerte * 2 - item.quantite);
        const coutEstime = quantiteSuggeree * item.prixAchatUnitaire;

        const catNorm: ConsumableCategory =
          (item.code || '').startsWith('sav-') ||
          (item.designation || '').toLowerCase().includes('savon') ||
          (item.designation || '').toLowerCase().includes('shampoing') ||
          (item.designation || '').toLowerCase().includes('gel') ||
          (item.designation || '').toLowerCase().includes('brosse')
            ? 'Savons & Accueil'
            : (item.code || '').startsWith('srv-') ||
              (item.designation || '').toLowerCase().includes('serviette') ||
              (item.designation || '').toLowerCase().includes('drap') ||
              (item.designation || '').toLowerCase().includes('tapis')
            ? 'Serviettes & Linge'
            : 'Produits d’Entretien';

        const impactChambre =
          catNorm === 'Savons & Accueil'
            ? `Stock critique (${item.quantite} ${item.unite} restants). Risque d'indisponibilité pour les arrivées et le renouvellement des chambres.`
            : catNorm === 'Serviettes & Linge'
            ? `Rotation critique du linge (${item.quantite} restants sur un seuil de ${item.seuilAlerte}). Risque de blocage du ménage des chambres.`
            : `Nettoyage et désinfection des sanitaires/chambres compromis (${item.quantite} ${item.unite} restants).`;

        if (isCritical) {
          if (existingAlertIndex >= 0) {
            const currentAlert = updated[existingAlertIndex];
            const worsened = item.quantite < currentAlert.stockActuel;
            if (worsened && currentAlert.acquittee) {
              newAlertTriggered = true;
            }
            updated[existingAlertIndex] = {
              ...currentAlert,
              stockActuel: item.quantite,
              seuilAlerte: item.seuilAlerte,
              severite,
              quantiteSuggeree,
              coutEstimeReassort: coutEstime,
              impactChambre,
              statut: currentAlert.statut === 'reapprovisionne' ? 'actif' : currentAlert.statut,
              acquittee: worsened ? false : currentAlert.acquittee
            };
          } else {
            // Nouvelle alerte détectée
            newAlertTriggered = true;
            const newAlert: ConsumableStockAlert = {
              id: `alt-cns-${item.id}-${Date.now()}`,
              articleId: item.id,
              articleCode: item.code,
              articleDesignation: item.designation,
              categorie: catNorm,
              entrepotNom: item.entrepotNom || 'Lingerie Centrale & Produits d’Entretien',
              stockActuel: item.quantite,
              seuilAlerte: item.seuilAlerte,
              unite: item.unite,
              quantiteSuggeree,
              fournisseurId: item.fournisseurId,
              fournisseurNom: item.fournisseurNom || 'Fournisseur Agréé Lingerie & Entretien',
              fournisseurTelephone: '+225 07 88 44 22 10',
              prixAchatUnitaire: item.prixAchatUnitaire,
              coutEstimeReassort: coutEstime,
              dateDetection: new Date().toISOString(),
              dateDetectionFormatted: `Aujourd'hui à ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`,
              severite,
              statut: 'actif',
              acquittee: false,
              impactChambre,
              notes:
                item.quantite === 0
                  ? `Rupture totale : ${item.designation}. Réapprovisionnement urgent requis pour la réception.`
                  : `Seuil minimal franchi (${item.quantite}/${item.seuilAlerte} ${item.unite}).`
            };
            updated = [newAlert, ...updated];

            // Alerte ajoutée avec source: 'hotel' pour le Chef de Réception
            setNotifications((prevNotifs) => [
              {
                id: `notif-cns-${Date.now()}-${item.id}`,
                timestamp: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
                source: 'hotel',
                typeNotification: item.quantite === 0 ? 'rupture_stock' : 'stock_critique',
                titre:
                  item.quantite === 0
                    ? `🚨 RUPTURE CONSOMMABLE HÔTEL : ${item.designation}`
                    : `⚠️ SEUIL CRITIQUE HÔTEL : ${item.designation} (${item.quantite}/${item.seuilAlerte} ${item.unite})`,
                message: `${impactChambre} Réassort suggéré : +${quantiteSuggeree} ${item.unite} auprès de ${item.fournisseurNom || 'Fournisseur'}.`,
                clientNom: 'Gouvernante / Lingerie Hôtel',
                clientTelephone: item.fournisseurNom || 'Lingerie Centrale',
                montant: coutEstime,
                modePaiement: 'Réassort Chambres',
                dateReservation: new Date().toISOString().split('T')[0],
                lue: false,
                articleId: item.id,
                articleCode: item.code,
                articleDesignation: item.designation,
                stockActuel: item.quantite,
                seuilAlerte: item.seuilAlerte,
                unite: item.unite,
                fournisseurNom: item.fournisseurNom,
                quantiteSuggeree
              },
              ...prevNotifs
            ]);
          }
        } else {
          if (existingAlertIndex >= 0 && updated[existingAlertIndex].statut !== 'reapprovisionne') {
            updated[existingAlertIndex] = {
              ...updated[existingAlertIndex],
              stockActuel: item.quantite,
              statut: 'reapprovisionne',
              acquittee: true
            };
          }
        }
      });

      return updated;
    });

    if (newAlertTriggered && soundEnabled) {
      playStockAlertChime();
    }
  }, [stockItems, soundEnabled]);

  const unreadConsumableAlertsCount = consumableStockAlerts.filter(
    (a) => !a.acquittee && (a.statut === 'actif' || a.statut === 'commande_en_cours')
  ).length;

  const acquitterConsumableAlert = (alertId: string) => {
    setConsumableStockAlerts((prev) =>
      prev.map((a) =>
        a.id === alertId
          ? {
              ...a,
              acquittee: true,
              acquitteePar: currentUserProfile.nom,
              dateAcquittement: new Date().toLocaleString('fr-FR')
            }
          : a
      )
    );
  };

  const acquitterAllConsumableAlerts = () => {
    setConsumableStockAlerts((prev) =>
      prev.map((a) => ({
        ...a,
        acquittee: true,
        acquitteePar: currentUserProfile.nom,
        dateAcquittement: new Date().toLocaleString('fr-FR')
      }))
    );
  };

  const mettreAJourSeuilConsommable = (articleId: string, nouveauSeuil: number) => {
    if (nouveauSeuil < 0) return;
    setStockItems((prev) =>
      prev.map((item) => (item.id === articleId ? { ...item, seuilAlerte: nouveauSeuil } : item))
    );
    setConsumableStockAlerts((prev) =>
      prev.map((a) => (a.articleId === articleId ? { ...a, seuilAlerte: nouveauSeuil } : a))
    );
  };

  const ajusterStockConsommable = (articleId: string, nouvelleQuantite: number, raison?: string) => {
    if (nouvelleQuantite < 0) return;
    const item = stockItems.find((s) => s.id === articleId);
    if (!item) return;

    const diff = nouvelleQuantite - item.quantite;

    setStockItems((prev) =>
      prev.map((s) =>
        s.id === articleId
          ? {
              ...s,
              quantite: nouvelleQuantite,
              dernierReassort: diff > 0 ? new Date().toISOString().split('T')[0] : s.dernierReassort
            }
          : s
      )
    );

    if (diff !== 0) {
      addMouvementStock({
        date: new Date().toISOString().split('T')[0],
        heure: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
        articleId: item.id,
        articleDesignation: item.designation,
        entrepotId: item.entrepotId,
        entrepotNom: item.entrepotNom,
        type: diff > 0 ? 'entree_achat' : 'sortie_consommation_interne',
        quantite: Math.abs(diff),
        prixUnitaire: item.prixAchatUnitaire,
        valeurTotale: Math.abs(diff) * item.prixAchatUnitaire,
        referenceDoc: `AJUST-CHEFREC-${Date.now().toString().slice(-4)}`,
        responsable: `${currentUserProfile.nom} (${currentUserProfile.role})`,
        motif:
          raison ||
          (diff > 0
            ? 'Réassort réceptionné par le Chef de Réception'
            : 'Ajustement inventaire physique lingerie/accueil')
      });
    }

    if (nouvelleQuantite > item.seuilAlerte) {
      setConsumableStockAlerts((prev) =>
        prev.map((a) =>
          a.articleId === articleId
            ? { ...a, stockActuel: nouvelleQuantite, statut: 'reapprovisionne', acquittee: true }
            : a
        )
      );
    } else {
      setConsumableStockAlerts((prev) =>
        prev.map((a) =>
          a.articleId === articleId
            ? { ...a, stockActuel: nouvelleQuantite }
            : a
        )
      );
    }
  };

  const genererBonCommandeConsommables = (alertIds: string[]) => {
    const alerts = consumableStockAlerts.filter((a) => alertIds.length === 0 || alertIds.includes(a.id));
    const bonNum = `BC-LINGERIE-${Date.now().toString().slice(-4)}`;
    const articlesCount = alerts.length;
    const montantTotal = alerts.reduce((sum, a) => sum + a.coutEstimeReassort, 0);

    setConsumableStockAlerts((prev) =>
      prev.map((a) =>
        alerts.some((target) => target.id === a.id)
          ? {
              ...a,
              statut: 'commande_en_cours',
              notes: `Bon de commande ${bonNum} transmis (${montantTotal.toLocaleString('fr-FR')} FCFA). En attente livraison.`
            }
          : a
      )
    );

    if (soundEnabled) {
      playLuxuryBellSound();
    }

    return { bonNumero: bonNum, articlesCount, montantTotal };
  };

  const simulerAlerteConsommables = (targetArticleId?: string) => {
    const targetId = targetArticleId || 'stk-sav-1';
    setStockItems((prev) =>
      prev.map((s) => (s.id === targetId ? { ...s, quantite: 0 } : s))
    );
    if (soundEnabled) {
      playStockAlertChime();
    }
  };


  // Ajout d'une vente POS avec décrémentation de stock et flux financier
  const addPosSale = (newSale: Omit<PosSale, 'id' | 'numeroTicket'>): PosSale => {
    const id = `pos-sale-${Date.now()}`;
    const numeroTicket = `TKT-${Date.now().toString().slice(-6)}`;
    const fullSale: PosSale = {
      ...newSale,
      id,
      numeroTicket
    };

    setPosSales((prev) => [fullSale, ...prev]);

    // 1. Décrémenter les stocks pour les articles vendus
    fullSale.items.forEach((item) => {
      // Décrémenter stock produit POS
      setPosProducts((prevProds) =>
        prevProds.map((p) => {
          if (p.id === item.productId && p.categorie !== 'service') {
            return {
              ...p,
              stockActuel: Math.max(0, p.stockActuel - item.quantite)
            };
          }
          return p;
        })
      );

      // Si article correspondant dans stockItems, décrémenter et enregistrer mouvement
      const matchingStockItem = stockItems.find(
        (s) =>
          s.designation.toLowerCase().includes(item.nom.toLowerCase().slice(0, 10)) ||
          item.nom.toLowerCase().includes(s.designation.toLowerCase().slice(0, 10))
      );

      if (matchingStockItem) {
        setStockItems((prev) =>
          prev.map((stk) =>
            stk.id === matchingStockItem.id
              ? { ...stk, quantite: Math.max(0, stk.quantite - item.quantite) }
              : stk
          )
        );

        addMouvementStock({
          date: fullSale.date,
          heure: fullSale.heure,
          articleId: matchingStockItem.id,
          articleDesignation: matchingStockItem.designation,
          entrepotId: matchingStockItem.entrepotId,
          entrepotNom: matchingStockItem.entrepotNom,
          type: 'sortie_vente_pos',
          quantite: item.quantite,
          prixUnitaire: matchingStockItem.prixAchatUnitaire,
          valeurTotale: item.quantite * matchingStockItem.prixAchatUnitaire,
          referenceDoc: numeroTicket,
          responsable: fullSale.serveurNom,
          motif: `Vente POS - ${fullSale.clientNom} (Chambre ${fullSale.chambreNumero || 'Comptoir'})`
        });
      }
    });

    // Calcul précis du montant net réellement conservé en caisse (excluant la monnaie rendue)
    const reelEncaisse = Math.min(fullSale.montantEncaisse, fullSale.totalGlobal);

    // 2. Enregistrer l'encaissement net dans le journal des revenus si paiement immédiat
    if (reelEncaisse > 0) {
      addRevenue({
        date: fullSale.date,
        clientNom: fullSale.clientNom,
        chambreNumero: fullSale.chambreNumero || 'Caisse Directe',
        typeReservation: 'heure',
        modePaiement: fullSale.modePaiement,
        montant: reelEncaisse,
        statut: 'paye'
      });
    }

    // Traçabilité Audit Trail
    addAuditLog({
      action: 'paiement',
      actionLabel: `Vente Directe POS Encaissée (${fullSale.numeroTicket})`,
      module: 'caisse',
      severite: 'financiere',
      reservationId: fullSale.numeroTicket,
      clientNom: fullSale.clientNom || 'Client Comptoir',
      chambreNumero: fullSale.chambreNumero || 'Boutique/POS',
      montantTotal: fullSale.totalGlobal,
      userName: fullSale.serveurNom || currentUserProfile?.nom || 'Caissier',
      userRole: currentUserProfile?.role || 'Vendeur',
      userEmail: currentUserProfile?.email,
      details: `Vente directe ticket ${fullSale.numeroTicket} (${fullSale.items.length} article(s)). Montant encaissé: ${reelEncaisse} FCFA (${fullSale.modePaiement}).`
    });

    return fullSale;
  };

  const deletePosSale = (id: string) => {
    const target = posSales.find((s) => s.id === id);
    setPosSales((prev) => prev.filter((s) => s.id !== id));
    if (target) {
      addAuditLog({
        action: 'suppression',
        actionLabel: `Suppression Vente POS (${target.numeroTicket})`,
        module: 'caisse',
        severite: 'critique',
        reservationId: target.numeroTicket,
        clientNom: target.clientNom || 'Client Comptoir',
        chambreNumero: target.chambreNumero || 'Boutique/POS',
        montantTotal: target.totalGlobal,
        userName: currentUserProfile?.nom || 'Utilisateur Système',
        userRole: currentUserProfile?.role || 'Opérateur',
        userEmail: currentUserProfile?.email,
        details: `Suppression définitive du ticket de vente POS ${target.numeroTicket} d'un montant de ${target.totalGlobal} FCFA.`
      });
    }
  };

  // =========================================================================
  // 12. GÉNÉRATEUR DE FACTURE GLOBALE CONSOLIDÉE
  // =========================================================================
  const generateGlobalInvoice = (
    reservationId?: string,
    chambreNumero?: string
  ): FactureGlobaleData | null => {
    // 1. Trouver la réservation cible
    let targetRes: ReservationItem | undefined;
    if (reservationId) {
      targetRes = reservations.find((r) => r.id === reservationId);
    } else if (chambreNumero) {
      // Trouver la réservation active ou la plus récente de cette chambre
      targetRes = reservations
        .filter((r) => r.chambreNumero === chambreNumero && r.statutReservation !== 'annulee')
        .sort((a, b) => new Date(b.dateDebut).getTime() - new Date(a.dateDebut).getTime())[0];
    }

    // 1b. Si aucune réservation d'hôtel trouvée, vérifier s'il s'agit d'une commande / addition restaurant
    if (!targetRes && reservationId) {
      const targetOrder = restaurantOrders.find(
        (o) => o.id === reservationId || o.numeroCommande === reservationId
      );
      if (targetOrder) {
        const orderItems = targetOrder.items || targetOrder.articles || [];
        const flatRestaurantLines = orderItems.map((it) => ({
          id: it.id || `cmd-${Math.random()}`,
          date: targetOrder.date || targetOrder.dateCommande || new Date().toISOString().split('T')[0],
          tableNumero: targetOrder.tableNumero || 'Salle',
          description: `${it.nom}${it.cuissonOuNote ? ` (${it.cuissonOuNote})` : ''}`,
          quantite: it.quantite,
          totalLigne: it.totalLigne || it.prixUnitaire * it.quantite
        }));

        const flatPosLines = orderItems.map((it) => ({
          id: it.id || `pos-${Math.random()}`,
          date: targetOrder.date || targetOrder.dateCommande || new Date().toISOString().split('T')[0],
          nom: it.nom,
          categorie: (it.categorie as any) || 'restaurant',
          quantite: it.quantite,
          prixUnitaire: it.prixUnitaire,
          totalLigne: it.totalLigne || it.prixUnitaire * it.quantite
        }));

        const sousTotalRestaurant = flatRestaurantLines.reduce((sum, item) => sum + item.totalLigne, 0);
        const totalBrut = targetOrder.totalBrut || sousTotalRestaurant;
        const remiseTotale = targetOrder.remise || 0;
        const acompteDeduit = targetOrder.acompteDeduit || 0;
        const netApresRemise = Math.max(0, totalBrut - remiseTotale);
        const totalTTC = targetOrder.totalNet || netApresRemise;
        const isPaid = targetOrder.statutPaiement === 'paye' || targetOrder.statutAddition === 'payee';
        const totalAcomptesVerses = isPaid
          ? totalTTC
          : (targetOrder.montantVerse || 0) + acompteDeduit;
        const resteAPayer = Math.max(0, totalTTC - totalAcomptesVerses);

        const historiqueReglements: FactureGlobaleData['historiqueReglements'] = [];
        if (acompteDeduit > 0) {
          historiqueReglements.push({
            date: targetOrder.date || new Date().toISOString().split('T')[0],
            mode: (targetOrder.modePaiement as PaymentMethod) || 'Espèces / Caisse',
            montant: acompteDeduit,
            reference: `Acompte Réservation Table #${targetOrder.tableNumero}`
          });
        }
        if (isPaid && totalTTC > acompteDeduit) {
          historiqueReglements.push({
            date: targetOrder.date || new Date().toISOString().split('T')[0],
            mode: (targetOrder.modePaiement as PaymentMethod) || 'Espèces / Caisse',
            montant: totalTTC - acompteDeduit,
            reference: `Règlement Addition Table #${targetOrder.tableNumero} (${targetOrder.numeroCommande})`
          });
        } else if (targetOrder.montantVerse && targetOrder.montantVerse > 0) {
          historiqueReglements.push({
            date: targetOrder.date || new Date().toISOString().split('T')[0],
            mode: (targetOrder.modePaiement as PaymentMethod) || 'Espèces / Caisse',
            montant: targetOrder.montantVerse,
            reference: `Versement Partiel (${targetOrder.numeroCommande})`
          });
        }

        const invoiceNumber = `FAC-REST-${new Date().getFullYear()}-${targetOrder.numeroCommande.replace(/[^0-9]/g, '') || Math.floor(100 + Math.random() * 900)}`;

        return {
          numeroFacture: invoiceNumber,
          dateEmission: targetOrder.date || new Date().toISOString().split('T')[0],
          heureEmission: targetOrder.heure || new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
          client: {
            nom: targetOrder.clientNom || 'Client Restaurant',
            telephone: targetOrder.clientTelephone || '',
            email: ''
          },
          services: [],
          produitsPos: flatPosLines,
          restaurantCommandes: flatRestaurantLines,
          sousTotalHebergement: 0,
          sousTotalServices: 0,
          sousTotalPos: sousTotalRestaurant,
          sousTotalRestaurant,
          totalBrut,
          remise: remiseTotale,
          tvaTaux: 0,
          tvaMontant: 0,
          taxeSejour: 0,
          totalTTC,
          totalAcomptesVerses,
          resteAPayer,
          statutPaiement: resteAPayer === 0 ? 'solde' : totalAcomptesVerses > 0 ? 'acompte' : 'impaye',
          modeReglementPrincipal: (targetOrder.modePaiement as PaymentMethod) || 'Espèces / Caisse',
          historiqueReglements,
          notes: `Addition Table ${targetOrder.tableNumero} — Serveur: ${targetOrder.serveurNom || 'Service Restaurant'}`
        };
      }
    }

    const targetRoomNumber = targetRes ? targetRes.chambreNumero : chambreNumero;
    const clientName = targetRes ? targetRes.clientNom : 'Client de Passage';
    const clientPhone = targetRes ? targetRes.clientTelephone : '';
    const clientEmail = targetRes ? targetRes.clientEmail : '';

    // Normalisation de numéro de chambre ("Ch. 102" === "102") pour une jointure fiable
    const normalizeRoomKey = (room?: string) =>
      (room || '').replace(/^ch\.?\s*/i, '').replace(/\s+/g, '').trim().toLowerCase();
    const targetRoomKey = normalizeRoomKey(targetRoomNumber);
    const targetClientKey = (targetRes?.clientNom || '').trim().toLowerCase();

    // 2. Récupérer les services commandés pour cette réservation ou chambre
    const linkedServices = serviceOrders.filter((ord) => {
      if (targetRes && ord.reservationId === targetRes.id) return true;
      if (targetRoomKey && normalizeRoomKey(ord.chambreNumero) === targetRoomKey) return true;
      return false;
    });

    const flatServiceLines = linkedServices.flatMap((ord) =>
      ord.items.map((it) => ({
        id: `${ord.id}-${it.serviceId}`,
        date: ord.date,
        nom: it.serviceNom,
        quantite: it.quantite,
        prixUnitaire: it.prixUnitaire,
        totalLigne: it.totalLigne
      }))
    );

    // 3. Récupérer les consommations POS (nourriture, boissons, services)
    const linkedPosSales = posSales.filter((sale) => {
      if (targetRes && sale.reservationId === targetRes.id) return true;
      if (targetRoomKey && normalizeRoomKey(sale.chambreNumero) === targetRoomKey) return true;
      return false;
    });

    const flatPosSaleLines = linkedPosSales.flatMap((sale) =>
      sale.items.map((it) => ({
        id: `${sale.id}-${it.productId}`,
        date: sale.date,
        nom: it.nom,
        categorie: it.categorie,
        quantite: it.quantite,
        prixUnitaire: it.prixUnitaire,
        totalLigne: it.totalLigne
      }))
    );

    // 3b. JOINTURE INTERNE des additions POS / Restaurant (restaurantOrders) liées à la réservation ou à la chambre
    const linkedRestaurantOrders = restaurantOrders.filter((ord) => {
      if (ord.statutAddition === 'annulee' || ord.statut === 'annule') return false;
      // Jointure exacte par clé étrangère reservationId
      if (targetRes && ord.reservationId && ord.reservationId === targetRes.id) return true;
      // Jointure par numéro de chambre normalisé si pas de reservationId contradictoire
      if (
        targetRoomKey &&
        normalizeRoomKey(ord.chambreNumero) === targetRoomKey &&
        (!ord.reservationId || !targetRes || ord.reservationId === targetRes.id)
      ) {
        return true;
      }
      // Jointure de secours par nom client exact pendant la période de séjour si aucun reservationId/chambre n'est fourni
      if (
        targetRes &&
        !ord.reservationId &&
        !normalizeRoomKey(ord.chambreNumero) &&
        targetClientKey &&
        (ord.clientNom || '').trim().toLowerCase() === targetClientKey
      ) {
        const orderDate = ord.date || ord.dateCommande || '';
        if (orderDate && orderDate >= targetRes.dateDebut && orderDate <= targetRes.dateFin) {
          return true;
        }
      }
      return false;
    });

    const flatRestaurantPosLines = linkedRestaurantOrders.flatMap((ord) => {
      const orderItems = ord.items || ord.articles || [];
      return orderItems.map((it, idx) => ({
        id: `${ord.id}-${it.menuItemId || it.id || idx}`,
        date: ord.date || ord.dateCommande || new Date().toISOString().split('T')[0],
        nom: `${it.nom} (Table ${ord.tableNumero || 'Salle'})`,
        categorie: ((it.categorie as string) || 'nourriture') as any,
        quantite: it.quantite,
        prixUnitaire: it.prixUnitaire,
        totalLigne: it.totalLigne || it.prixUnitaire * it.quantite
      }));
    });

    const flatRestaurantCommandes = linkedRestaurantOrders.flatMap((ord) => {
      const orderItems = ord.items || ord.articles || [];
      return orderItems.map((it, idx) => ({
        id: `${ord.id}-cmd-${it.menuItemId || it.id || idx}`,
        date: ord.date || ord.dateCommande || new Date().toISOString().split('T')[0],
        tableNumero: ord.tableNumero || 'Salle',
        description: `${it.nom}${it.cuissonOuNote || it.notesCuisson ? ` (${it.cuissonOuNote || it.notesCuisson})` : ''}`,
        quantite: it.quantite,
        totalLigne: it.totalLigne || it.prixUnitaire * it.quantite
      }));
    });

    const flatPosLines = [...flatPosSaleLines, ...flatRestaurantPosLines];

    // 4. Calculs des sous-totaux
    const sousTotalHebergement = targetRes ? targetRes.montantTotal : 0;
    const sousTotalServices = flatServiceLines.reduce((sum, item) => sum + item.totalLigne, 0);
    const sousTotalRestaurant = flatRestaurantPosLines.reduce((sum, item) => sum + item.totalLigne, 0);
    const sousTotalPos = flatPosLines.reduce((sum, item) => sum + item.totalLigne, 0);
    const totalBrut = sousTotalHebergement + sousTotalServices + sousTotalPos;

    // Remises appliquées (somme des remises services, POS et additions restaurant liées)
    const totalRemisesServices = linkedServices.reduce((sum, s) => sum + (s.remise || 0), 0);
    const totalRemisesPos = linkedPosSales.reduce((sum, s) => sum + (s.remise || 0), 0);
    const totalRemisesRest = linkedRestaurantOrders.reduce((sum, o) => sum + (o.remise || 0), 0);
    const remiseTotale = totalRemisesServices + totalRemisesPos + totalRemisesRest;

    const netApresRemise = Math.max(0, totalBrut - remiseTotale);
    const tvaTaux = 0; // Taxe configurable
    const tvaMontant = Math.round(netApresRemise * (tvaTaux / 100));
    const taxeSejour = 0;
    const totalTTC = netApresRemise + tvaMontant + taxeSejour;

    // Acomptes & paiements déjà perçus
    const acompteHebergement = targetRes
      ? targetRes.statutPaiement === 'paye'
        ? targetRes.montantTotal
        : targetRes.acompteVerse || 0
      : 0;

    const acomptesServices = linkedServices.reduce((sum, s) => sum + (s.acompteVerse || 0), 0);
    const acomptesPos = linkedPosSales.reduce((sum, s) => sum + (s.montantEncaisse || 0), 0);
    const acomptesRestaurant = linkedRestaurantOrders.reduce((sum, ord) => {
      const isDeferredToRoom = ord.modePaiement === 'Note sur Chambre';
      const isPaid = !isDeferredToRoom && (ord.statutAddition === 'payee' || ord.statutPaiement === 'paye');
      if (isPaid) {
        return sum + (ord.totalNet || 0);
      }
      return sum + (ord.acompteDeduit || ord.acompteVerse || 0);
    }, 0);
    const totalAcomptesVerses = acompteHebergement + acomptesServices + acomptesPos + acomptesRestaurant;
    const resteAPayer = Math.max(0, totalTTC - totalAcomptesVerses);

    // Historique des règlements
    const historiqueReglements: FactureGlobaleData['historiqueReglements'] = [];
    if (targetRes?.paiementsPartiels && targetRes.paiementsPartiels.length > 0) {
      targetRes.paiementsPartiels.forEach((p, idx) => {
        historiqueReglements.push({
          date: p.date,
          mode: p.modePaiement,
          montant: p.montant,
          reference: p.reference || p.motif || `Acompte Hébergement #${idx + 1}`
        });
      });
    } else if (targetRes && acompteHebergement > 0) {
      historiqueReglements.push({
        date: targetRes.dateDebut,
        mode: targetRes.modePaiement,
        montant: acompteHebergement,
        reference: `Acompte Hébergement (${targetRes.chambreNumero})`
      });
    }
    linkedServices.forEach((s) => {
      if (s.acompteVerse > 0) {
        historiqueReglements.push({
          date: s.date,
          mode: s.modePaiement,
          montant: s.acompteVerse,
          reference: `Commande Service #${s.numeroCommande}`
        });
      }
    });
    linkedPosSales.forEach((p) => {
      if (p.montantEncaisse > 0) {
        historiqueReglements.push({
          date: p.date,
          mode: p.modePaiement,
          montant: p.montantEncaisse,
          reference: `Ticket POS #${p.numeroTicket}`
        });
      }
    });
    linkedRestaurantOrders.forEach((ord) => {
      const isDeferredToRoom = ord.modePaiement === 'Note sur Chambre';
      const isPaid = !isDeferredToRoom && (ord.statutAddition === 'payee' || ord.statutPaiement === 'paye');
      if (isPaid && (ord.totalNet || 0) > 0) {
        historiqueReglements.push({
          date: ord.date || ord.dateCommande || new Date().toISOString().split('T')[0],
          mode: (ord.modePaiement as PaymentMethod) || 'Espèces / Caisse',
          montant: ord.totalNet,
          reference: `Addition Table ${ord.tableNumero} (${ord.numeroCommande})`
        });
      } else if ((ord.acompteDeduit || ord.acompteVerse || 0) > 0) {
        historiqueReglements.push({
          date: ord.date || ord.dateCommande || new Date().toISOString().split('T')[0],
          mode: (ord.modePaiement as PaymentMethod) || 'Espèces / Caisse',
          montant: ord.acompteDeduit || ord.acompteVerse || 0,
          reference: `Acompte Addition Table ${ord.tableNumero} (${ord.numeroCommande})`
        });
      }
    });

    const invoiceNumber = `FAC-GLB-${new Date().getFullYear()}-${
      targetRes ? targetRes.id.replace(/[^0-9]/g, '').slice(-4) || '101' : 'PASS'
    }-${Math.floor(100 + Math.random() * 900)}`;

    return {
      numeroFacture: invoiceNumber,
      dateEmission: new Date().toISOString().split('T')[0],
      heureEmission: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      client: {
        nom: clientName,
        telephone: clientPhone,
        email: clientEmail
      },
      reservation: targetRes
        ? {
            id: targetRes.id,
            chambreNumero: targetRes.chambreNumero,
            chambreType: targetRes.chambreType,
            type: targetRes.typeReservation,
            dateDebut: targetRes.dateDebut,
            dateFin: targetRes.dateFin,
            heureDebut: targetRes.heureDebut,
            heureFin: targetRes.heureFin,
            nbNuitsOuHeures:
              targetRes.typeReservation === 'nuit'
                ? targetRes.nbNuits || 1
                : targetRes.dureeHeures || 3,
            prixUnitaire:
              targetRes.typeReservation === 'nuit'
                ? Math.round(targetRes.montantTotal / (targetRes.nbNuits || 1))
                : Math.round(targetRes.montantTotal / (targetRes.dureeHeures || 3)),
            montantTotal: targetRes.montantTotal,
            acompteVerse: acompteHebergement,
            statutPaiement: targetRes.statutPaiement
          }
        : undefined,
      services: flatServiceLines,
      produitsPos: flatPosLines,
      restaurantCommandes: flatRestaurantCommandes,
      sousTotalHebergement,
      sousTotalServices,
      sousTotalPos,
      sousTotalRestaurant,
      totalBrut,
      remise: remiseTotale,
      tvaTaux,
      tvaMontant,
      taxeSejour,
      totalTTC,
      totalAcomptesVerses,
      resteAPayer,
      statutPaiement: resteAPayer === 0 ? 'solde' : totalAcomptesVerses > 0 ? 'acompte' : 'impaye',
      modeReglementPrincipal: targetRes ? targetRes.modePaiement : 'Espèces / Caisse',
      historiqueReglements,
      notes: `Facture globale consolidée générée par ${currentUserProfile.nom}`
    };
  };

  // --- 13. Module Restaurant & POS Restaurant ---
  // --- 13. Module Restaurant & POS Restaurant ---
  const [restaurantTables, setRestaurantTables] = useState<RestaurantTable[]>(() => {
    try {
      const saved = safeGetItem('hotelia_restaurant_tables');
      return saved ? JSON.parse(saved) : INITIAL_RESTAURANT_TABLES;
    } catch {
      return INITIAL_RESTAURANT_TABLES;
    }
  });

  const [restaurantMenuItems, setRestaurantMenuItems] = useState<RestaurantMenuItem[]>(() => {
    try {
      const saved = safeGetItem('hotelia_restaurant_menu');
      if (saved) {
        const parsed: RestaurantMenuItem[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Si ancien menu avec prix bas ou non conformes à la fourchette 2000, 3000, 5000, 10000
          const hasOldPrices = parsed.some(
            (item) => item.prix < 2000 || item.prix > 10000 || ![2000, 3000, 5000, 10000].includes(item.prix)
          );
          if (!hasOldPrices) {
            return parsed.map((item) => {
              const initial = INITIAL_RESTAURANT_MENU.find((init) => init.id === item.id || init.nom.toLowerCase() === item.nom.toLowerCase());
              return {
                ...item,
                imageUrl: item.imageUrl || initial?.imageUrl || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80',
                tempsPreparationMin: item.tempsPreparationMin || initial?.tempsPreparationMin || 20,
                disponible: item.disponible !== undefined ? item.disponible : true
              };
            });
          }
        }
      }
      return INITIAL_RESTAURANT_MENU;
    } catch {
      return INITIAL_RESTAURANT_MENU;
    }
  });

  const [restaurantReservations, setRestaurantReservations] = useState<RestaurantReservation[]>(() => {
    try {
      const saved = safeGetItem('hotelia_restaurant_reservations');
      return saved ? JSON.parse(saved) : INITIAL_RESTAURANT_RESERVATIONS;
    } catch {
      return INITIAL_RESTAURANT_RESERVATIONS;
    }
  });

  const [restaurantOrders, setRestaurantOrders] = useState<RestaurantOrder[]>(() => {
    try {
      const saved = safeGetItem('hotelia_restaurant_orders');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((o: any) => ({
            ...o,
            items: o.items || o.articles || [],
            articles: o.articles || o.items || []
          }));
        }
      }
      return INITIAL_RESTAURANT_ORDERS;
    } catch {
      return INITIAL_RESTAURANT_ORDERS;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_restaurant_tables', JSON.stringify(restaurantTables));
  }, [restaurantTables]);

  useEffect(() => {
    safeSetItem('hotelia_restaurant_menu', JSON.stringify(restaurantMenuItems));
  }, [restaurantMenuItems]);

  useEffect(() => {
    safeSetItem('hotelia_restaurant_reservations', JSON.stringify(restaurantReservations));
  }, [restaurantReservations]);

  useEffect(() => {
    safeSetItem('hotelia_restaurant_orders', JSON.stringify(restaurantOrders));
  }, [restaurantOrders]);

  const addRestaurantTable = (newTable: Omit<RestaurantTable, 'id'>) => {
    const tableId = `tbl-${Date.now()}`;
    setRestaurantTables((prev) => [...prev, { ...newTable, id: tableId }]);
  };

  const updateRestaurantTable = (id: string, updated: Partial<RestaurantTable>) => {
    setRestaurantTables((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...updated } : t))
    );
  };

  const deleteRestaurantTable = (id: string) => {
    setRestaurantTables((prev) => prev.filter((t) => t.id !== id));
  };

  const addRestaurantMenuItem = (newItem: Omit<RestaurantMenuItem, 'id'>) => {
    const itemId = `menu-${Date.now()}`;
    setRestaurantMenuItems((prev) => [...prev, { ...newItem, id: itemId }]);
  };

  const updateRestaurantMenuItem = (id: string, updated: Partial<RestaurantMenuItem>) => {
    setRestaurantMenuItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updated } : item))
    );
  };

  const deleteRestaurantMenuItem = (id: string) => {
    setRestaurantMenuItems((prev) => prev.filter((item) => item.id !== id));
  };

  const addRestaurantReservation = (
    res: Omit<RestaurantReservation, 'id' | 'reference' | 'dateCreation'>
  ): RestaurantReservation => {
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const reference = `REST-${new Date().getFullYear()}-${randomSuffix}`;
    const now = new Date();
    const dateCreation = `${now.toISOString().split('T')[0]} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const newReservation: RestaurantReservation = {
      ...res,
      id: `res-rest-${Date.now()}`,
      reference,
      dateCreation
    };

    setRestaurantReservations((prev) => [newReservation, ...prev]);

    // Son de notification & ajout au centre de notification
    if (soundEnabled) {
      playLuxuryBellSound();
    }
    const notif: ReservationNotification = {
      id: `notif-rest-${Date.now()}`,
      source: 'restaurant',
      titre: '🍽️ Nouvelle Réservation Restaurant !',
      message: `${newReservation.clientNom} a réservé pour ${newReservation.nbCouverts} couvert(s) (${newReservation.service}) le ${newReservation.date} à ${newReservation.heure}. Réf: ${newReservation.reference}`,
      clientNom: newReservation.clientNom,
      clientTelephone: newReservation.clientTelephone,
      clientEmail: newReservation.clientEmail,
      tableNumero: newReservation.tableNumero || 'À assigner',
      nbCouverts: newReservation.nbCouverts,
      serviceRestaurant: newReservation.service,
      montant: (newReservation.nbCouverts || 2) * 18500,
      modePaiement: newReservation.modePaiementAcompte || 'En attente',
      dateReservation: newReservation.date,
      creneauHoraire: newReservation.heure,
      timestamp: dateCreation,
      lue: false
    };
    setNotifications((prev) => [notif, ...prev]);

    return newReservation;
  };

  const updateRestaurantReservationStatus = (
    id: string,
    status: RestaurantReservation['statut'],
    tableNumero?: string
  ) => {
    setRestaurantReservations((prev) =>
      prev.map((r) => {
        if (r.id === id) {
          return {
            ...r,
            statut: status,
            tableNumero: tableNumero !== undefined ? tableNumero : r.tableNumero
          };
        }
        return r;
      })
    );

    // Si installée sur une table, mettre la table en statut occupée
    if (status === 'installee' && tableNumero) {
      const foundRes = restaurantReservations.find((r) => r.id === id);
      setRestaurantTables((prev) =>
        prev.map((t) =>
          t.numero === tableNumero
            ? { ...t, statut: 'occupee', clientNom: foundRes?.clientNom || t.clientNom }
            : t
        )
      );
    }
  };

  const deleteRestaurantReservation = (id: string) => {
    setRestaurantReservations((prev) => prev.filter((r) => r.id !== id));
  };

  const validerAcompteRestaurantReservation = (
    id: string,
    montant: number,
    modePaiement: PaymentMethod | string,
    reference?: string,
    note?: string
  ) => {
    const res = restaurantReservations.find((r) => r.id === id);
    if (!res) return;

    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    const heureStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const newAcompte = (res.acompteVerse || 0) + montant;
    const refAcompte = reference?.trim() || `ACPT-REST-${Date.now().toString().slice(-6)}`;

    setRestaurantReservations((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              acompteVerse: newAcompte,
              statutPaiement: 'acompte',
              modePaiementAcompte: modePaiement,
              referenceAcompte: refAcompte,
              dateAcompte: `${dateStr} ${heureStr}`,
              notes: note ? (r.notes ? `${r.notes} • Acompte validé (${montant} CFA via ${modePaiement} - ${note})` : `Acompte validé (${montant} CFA via ${modePaiement} - ${note})`) : r.notes
            }
          : r
      )
    );

    // Enregistrer le revenu financier correspondant
    addRevenue({
      date: dateStr,
      clientNom: res.clientNom,
      chambreNumero: `Table ${res.tableNumero || 'Réservée'} (${res.reference})`,
      typeReservation: 'heure',
      modePaiement: (modePaiement as PaymentMethod) || 'Espèces / Caisse',
      montant,
      statut: 'paye'
    });

    if (soundEnabled) {
      playLuxuryBellSound();
    }
  };

  const addRestaurantOrder = (
    order: Omit<RestaurantOrder, 'id' | 'numeroCommande'>
  ): RestaurantOrder => {
    const randomNum = Math.floor(100 + Math.random() * 900);
    const numeroCommande = `CMD-REST-${randomNum}`;
    const orderItemsList = order.articles || order.items || [];
    const created: RestaurantOrder = {
      ...order,
      id: `cmd-rest-${Date.now()}`,
      numeroCommande,
      items: (order.items || orderItemsList) as any,
      articles: (order.articles || orderItemsList) as any
    };

    setRestaurantOrders((prev) => [created, ...prev]);

    // Mettre à jour la table associée
    if (created.tableNumero) {
      setRestaurantTables((prev) =>
        prev.map((t) =>
          t.numero === created.tableNumero
            ? {
                ...t,
                statut: 'occupee',
                activeOrderId: created.id,
                clientNom: created.clientNom,
                chambreNumero: created.chambreNumero
              }
            : t
        )
      );
    }

    // Alerte sonore pour la cuisine
    if (soundEnabled) {
      playAlertChime();
    }

    // Notification spécifique pour le passe-plat et la cuisine
    const orderNotif: ReservationNotification = {
      id: `notif-kds-${Date.now()}`,
      source: 'restaurant',
      titre: '🔥 Commande Cuisine Transmise !',
      message: `Bon ${numeroCommande} pour Table ${created.tableNumero || 'Comptoir'} (${(created.articles?.length || created.items?.length || 0)} plat(s))`,
      clientNom: created.clientNom,
      clientTelephone: created.clientTelephone || '',
      tableNumero: created.tableNumero,
      numeroCommande: created.numeroCommande,
      montant: created.totalNet,
      modePaiement: created.modePaiement || 'En cours',
      dateReservation: new Date().toISOString().split('T')[0],
      creneauHoraire: created.heureCommande || 'Immédiat',
      timestamp: "À l'instant",
      lue: false
    };
    setNotifications((prev) => [orderNotif, ...prev]);

    // Traçabilité Audit Trail
    addAuditLog({
      action: created.acompteVerse && created.acompteVerse > 0 ? 'paiement' : 'creation',
      actionLabel: `Commande Restaurant (${created.numeroCommande})`,
      module: 'restaurant',
      severite: 'financiere',
      reservationId: created.numeroCommande,
      clientNom: created.clientNom || 'Client Restaurant',
      clientTelephone: created.clientTelephone,
      chambreNumero: created.chambreNumero || created.tableNumero || 'Restaurant',
      montantTotal: created.totalNet,
      userName: currentUserProfile?.nom || 'Client Web / Conciergerie',
      userRole: currentUserProfile?.role || 'Opérateur',
      userEmail: currentUserProfile?.email,
      details: `Création de commande restaurant ${created.numeroCommande} (${created.tableNumero || 'Comptoir'}). Articles: ${(created.articles || created.items || []).length}. Total: ${created.totalNet} FCFA. Acompte réglé: ${created.acompteVerse || 0} FCFA.`
    });

    return created;
  };

  const updateRestaurantOrder = (id: string, updated: Partial<RestaurantOrder>) => {
    setRestaurantOrders((prev) =>
      prev.map((ord) => (ord.id === id ? { ...ord, ...updated } : ord))
    );
  };

  const closeRestaurantOrder = (
    id: string,
    modePaiement: PaymentMethod | 'Note sur Chambre',
    chambreNumero?: string,
    montantVerse?: number,
    monnaieRendue?: number,
    reservationId?: string
  ) => {
    const order = restaurantOrders.find((o) => o.id === id);
    if (!order) return;

    const isDeferredToRoom = modePaiement === 'Note sur Chambre';
    setRestaurantOrders((prev) =>
      prev.map((o) =>
        o.id === id
          ? {
              ...o,
              statutPaiement: (isDeferredToRoom ? 'en_attente' : 'paye') as PaymentStatus,
              statutAddition: 'payee' as const,
              modePaiement,
              reservationId: reservationId || o.reservationId,
              chambreNumero: chambreNumero || o.chambreNumero,
              montantVerse: montantVerse !== undefined ? montantVerse : o.montantVerse,
              monnaieRendue: monnaieRendue !== undefined ? monnaieRendue : o.monnaieRendue
            }
          : o
      )
    );

    // Libérer la table
    if (order.tableNumero) {
      setRestaurantTables((prev) =>
        prev.map((t) =>
          t.numero === order.tableNumero
            ? {
                ...t,
                statut: 'libre',
                activeOrderId: undefined,
                clientNom: undefined,
                chambreNumero: undefined,
                heureArrivee: undefined
              }
            : t
        )
      );
    }

    // Ajouter aux revenus
    const newRev = {
      id: `rev-rest-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      source: 'restaurant' as const,
      categorie: 'Restaurant & Bar',
      montant: order.totalNet,
      description: `Règlement commande ${order.numeroCommande} (${order.tableNumero}) - ${modePaiement}`
    };
    setRevenues((prev) => [newRev, ...prev]);

    // Traçabilité Audit Trail
    addAuditLog({
      action: 'paiement',
      actionLabel: `Addition Restaurant Réglée (${order.numeroCommande})`,
      module: 'restaurant',
      severite: 'financiere',
      reservationId: order.numeroCommande,
      clientNom: order.clientNom || 'Client Restaurant',
      chambreNumero: chambreNumero || order.chambreNumero || order.tableNumero,
      montantTotal: order.totalNet,
      userName: currentUserProfile?.nom || 'Caisse Restaurant',
      userRole: currentUserProfile?.role || 'Caissier',
      userEmail: currentUserProfile?.email,
      details: `Règlement intégral de la commande restaurant ${order.numeroCommande} (${order.tableNumero}) : ${order.totalNet} FCFA encaissés via ${modePaiement}. Table libérée.`
    });
  };

  const deleteRestaurantOrder = (id: string) => {
    const target = restaurantOrders.find((o) => o.id === id);
    setRestaurantOrders((prev) => prev.filter((o) => o.id !== id));
    if (target) {
      addAuditLog({
        action: 'suppression',
        actionLabel: `Suppression Commande Restaurant (${target.numeroCommande})`,
        module: 'restaurant',
        severite: 'critique',
        reservationId: target.numeroCommande,
        clientNom: target.clientNom || 'Client Restaurant',
        chambreNumero: target.tableNumero || 'Restaurant',
        montantTotal: target.totalNet,
        userName: currentUserProfile?.nom || 'Utilisateur Système',
        userRole: currentUserProfile?.role || 'Opérateur',
        userEmail: currentUserProfile?.email,
        details: `Suppression définitive de la commande restaurant ${target.numeroCommande} d'un montant de ${target.totalNet} FCFA.`
      });
    }
  };

  // --- 14. Espace Client, Programme Fidélité, Coupons Promos, Push & SMS ---
  const [clientAccounts, setClientAccounts] = useState<ClientAccount[]>(() => {
    try {
      const saved = safeGetItem('hotelia_client_accounts');
      return saved ? JSON.parse(saved) : INITIAL_CLIENT_ACCOUNTS;
    } catch {
      return INITIAL_CLIENT_ACCOUNTS;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_client_accounts', JSON.stringify(clientAccounts));
  }, [clientAccounts]);

  const [activeClientAccount, setActiveClientAccount] = useState<ClientAccount | null>(() => {
    try {
      const saved = safeGetItem('hotelia_active_client_id');
      if (saved) {
        const found = clientAccounts.find((c) => c.id === saved);
        return found || clientAccounts[0] || null;
      }
      return clientAccounts[0] || null;
    } catch {
      return clientAccounts[0] || null;
    }
  });

  useEffect(() => {
    if (activeClientAccount) {
      safeSetItem('hotelia_active_client_id', activeClientAccount.id);
    } else {
      safeRemoveItem('hotelia_active_client_id');
    }
  }, [activeClientAccount]);

  const [loyaltyConfig, setLoyaltyConfig] = useState<LoyaltyProgramConfig>(() => {
    try {
      const saved = safeGetItem('hotelia_loyalty_config');
      return saved ? JSON.parse(saved) : DEFAULT_LOYALTY_CONFIG;
    } catch {
      return DEFAULT_LOYALTY_CONFIG;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_loyalty_config', JSON.stringify(loyaltyConfig));
  }, [loyaltyConfig]);

  const [promoCoupons, setPromoCoupons] = useState<PromoCoupon[]>(() => {
    try {
      const saved = safeGetItem('hotelia_promo_coupons');
      return saved ? JSON.parse(saved) : INITIAL_PROMO_COUPONS;
    } catch {
      return INITIAL_PROMO_COUPONS;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_promo_coupons', JSON.stringify(promoCoupons));
  }, [promoCoupons]);

  const [campaigns, setCampaigns] = useState<NotificationCampaign[]>(() => {
    try {
      const saved = safeGetItem('hotelia_campaigns');
      return saved ? JSON.parse(saved) : INITIAL_CAMPAIGNS;
    } catch {
      return INITIAL_CAMPAIGNS;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_campaigns', JSON.stringify(campaigns));
  }, [campaigns]);

  // Helper pour calculer le tier de fidélité selon les points
  const calculateTier = (points: number): LoyaltyTier => {
    if (points >= loyaltyConfig.pointsSeuilPlatine) return 'Platine';
    if (points >= loyaltyConfig.pointsSeuilOr) return 'Or';
    if (points >= loyaltyConfig.pointsSeuilArgent) return 'Argent';
    return 'Bronze';
  };

  const registerClientAccount = (data: {
    nom: string;
    email: string;
    telephone: string;
    ville?: string;
    pays?: string;
    codePin?: string;
  }): ClientAccount => {
    const id = `client-acc-${Date.now()}`;
    const today = new Date().toISOString().split('T')[0];
    const expiry = new Date();
    expiry.setMonth(expiry.getMonth() + loyaltyConfig.dureeValiditeMois);
    const dateExpiration = expiry.toISOString().split('T')[0];

    const randomNum = Math.floor(10000 + Math.random() * 90000);
    const numeroCarte = `HTL-FID-${randomNum}`;
    const initialPoints = loyaltyConfig.bonusBienvenue;
    const initialTier = calculateTier(initialPoints);

    const newClient: ClientAccount = {
      id,
      nom: data.nom,
      email: data.email,
      telephone: data.telephone,
      ville: data.ville || 'Abidjan',
      pays: data.pays || 'Côte d’Ivoire',
      dateInscription: today,
      codePin: data.codePin || '1234',
      carteFidelite: {
        numeroCarte,
        tier: initialTier,
        points: initialPoints,
        pointsHistoriqueTotal: initialPoints,
        dateEmission: today,
        dateExpiration,
        statut: 'active',
        codeQr: `${numeroCarte}-${data.nom.replace(/\s+/g, '-').toUpperCase()}-${initialPoints}PTS`,
        transactions: [
          {
            id: `tx-${Date.now()}`,
            date: today,
            heure: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
            type: 'bonus_bienvenue',
            points: initialPoints,
            description: 'Bonus de bienvenue ouverture carte Hotelia Privilège'
          }
        ]
      },
      notifications: [
        {
          id: `notif-${Date.now()}`,
          titre: 'Bienvenue au Club Privilège Hotelia !',
          message: `Votre carte ${numeroCarte} est active avec ${initialPoints} points de bienvenue offerts.`,
          date: today,
          heure: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
          lue: false,
          type: 'fidelite'
        }
      ],
      smsMessages: [
        {
          id: `sms-${Date.now()}`,
          destinataireTelephone: data.telephone,
          destinataireNom: data.nom,
          expediteur: 'HOTELIA',
          message: `HOTELIA: Bienvenue ${data.nom} ! Votre carte Privilège ${numeroCarte} est activée avec ${initialPoints} pts offerts.`,
          date: today,
          heure: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
          statut: 'delivre'
        }
      ]
    };

    setClientAccounts((prev) => [newClient, ...prev]);
    setActiveClientAccount(newClient);
    return newClient;
  };

  const loginClientAccount = (identifier: string, pin?: string): ClientAccount | null => {
    const cleanId = identifier.trim().toLowerCase();
    const found = clientAccounts.find(
      (c) =>
        c.email.toLowerCase() === cleanId ||
        c.telephone.replace(/\s+/g, '') === cleanId.replace(/\s+/g, '') ||
        c.carteFidelite.numeroCarte.toLowerCase() === cleanId
    );

    if (found) {
      if (pin && found.codePin && found.codePin !== pin) {
        return null;
      }
      setActiveClientAccount(found);
      return found;
    }
    return null;
  };

  const logoutClientAccount = () => {
    setActiveClientAccount(null);
  };

  const updateClientAccount = (id: string, updated: Partial<ClientAccount>) => {
    setClientAccounts((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...updated } : c))
    );
    if (activeClientAccount && activeClientAccount.id === id) {
      setActiveClientAccount((prev) => (prev ? { ...prev, ...updated } : null));
    }
  };

  const deleteClientAccount = (id: string) => {
    setClientAccounts((prev) => prev.filter((c) => c.id !== id));
    if (activeClientAccount && activeClientAccount.id === id) {
      setActiveClientAccount(null);
    }
  };

  const updateLoyaltyConfig = (updated: Partial<LoyaltyProgramConfig>) => {
    setLoyaltyConfig((prev) => ({ ...prev, ...updated }));
  };

  const addPromoCoupon = (coupon: Omit<PromoCoupon, 'id' | 'nbUtilisationsActuelles'>): PromoCoupon => {
    const newCoupon: PromoCoupon = {
      ...coupon,
      id: `coupon-${Date.now()}`,
      code: coupon.code.trim().toUpperCase(),
      nbUtilisationsActuelles: 0
    };
    setPromoCoupons((prev) => [newCoupon, ...prev]);
    return newCoupon;
  };

  const updatePromoCoupon = (id: string, updated: Partial<PromoCoupon>) => {
    setPromoCoupons((prev) =>
      prev.map((cp) =>
        cp.id === id
          ? {
              ...cp,
              ...updated,
              code: updated.code ? updated.code.trim().toUpperCase() : cp.code
            }
          : cp
      )
    );
  };

  const deletePromoCoupon = (id: string) => {
    setPromoCoupons((prev) => prev.filter((cp) => cp.id !== id));
  };

  const togglePromoCoupon = (id: string) => {
    setPromoCoupons((prev) =>
      prev.map((cp) => (cp.id === id ? { ...cp, actif: !cp.actif } : cp))
    );
  };

  const sendCampaign = (
    campaignData: Omit<NotificationCampaign, 'id' | 'dateEnvoi' | 'heureEnvoi' | 'nbDestinataires'>
  ): NotificationCampaign => {
    const today = new Date().toISOString().split('T')[0];
    const nowTime = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

    // Filtrer les clients ciblés
    const targetClients = clientAccounts.filter((client) => {
      if (campaignData.cible === 'tous') return true;
      if (campaignData.cible === 'bronze' && client.carteFidelite.tier === 'Bronze') return true;
      if (campaignData.cible === 'argent' && client.carteFidelite.tier === 'Argent') return true;
      if (campaignData.cible === 'or' && client.carteFidelite.tier === 'Or') return true;
      if (campaignData.cible === 'platine' && client.carteFidelite.tier === 'Platine') return true;
      return false;
    });

    const isPush = campaignData.canaux.includes('push');
    const isSms = campaignData.canaux.includes('sms');

    // Mettre à jour les comptes clients
    setClientAccounts((prev) =>
      prev.map((client) => {
        const matchesTarget = targetClients.some((tc) => tc.id === client.id);
        if (!matchesTarget) return client;

        let updatedNotifications = [...client.notifications];
        let updatedSms = [...client.smsMessages];

        if (isPush) {
          const newPush: ClientPushNotification = {
            id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            titre: campaignData.titre,
            message: campaignData.message,
            date: today,
            heure: nowTime,
            lue: false,
            type: campaignData.couponAssocie ? 'promo' : 'general',
            couponCode: campaignData.couponAssocie
          };
          updatedNotifications = [newPush, ...updatedNotifications];
        }

        if (isSms) {
          const newSms: ClientSmsMessage = {
            id: `sms-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            destinataireTelephone: client.telephone,
            destinataireNom: client.nom,
            expediteur: 'HOTELIA',
            message: `HOTELIA: ${campaignData.message}`,
            date: today,
            heure: nowTime,
            statut: 'delivre',
            couponCode: campaignData.couponAssocie
          };
          updatedSms = [newSms, ...updatedSms];
        }

        return {
          ...client,
          notifications: updatedNotifications,
          smsMessages: updatedSms
        };
      })
    );

    // Mettre à jour activeClientAccount si concerné
    if (activeClientAccount && targetClients.some((tc) => tc.id === activeClientAccount.id)) {
      setActiveClientAccount((prev) => {
        if (!prev) return null;
        let nList = [...prev.notifications];
        let sList = [...prev.smsMessages];
        if (isPush) {
          nList = [
            {
              id: `notif-cur-${Date.now()}`,
              titre: campaignData.titre,
              message: campaignData.message,
              date: today,
              heure: nowTime,
              lue: false,
              type: campaignData.couponAssocie ? 'promo' : 'general',
              couponCode: campaignData.couponAssocie
            },
            ...nList
          ];
        }
        if (isSms) {
          sList = [
            {
              id: `sms-cur-${Date.now()}`,
              destinataireTelephone: prev.telephone,
              destinataireNom: prev.nom,
              expediteur: 'HOTELIA',
              message: `HOTELIA: ${campaignData.message}`,
              date: today,
              heure: nowTime,
              statut: 'delivre',
              couponCode: campaignData.couponAssocie
            },
            ...sList
          ];
        }
        return {
          ...prev,
          notifications: nList,
          smsMessages: sList
        };
      });
    }

    const newCampaign: NotificationCampaign = {
      ...campaignData,
      id: `camp-${Date.now()}`,
      dateEnvoi: today,
      heureEnvoi: nowTime,
      nbDestinataires: targetClients.length
    };

    setCampaigns((prev) => [newCampaign, ...prev]);

    // Bip sonore discret pour l'envoi
    try {
      playAlertChime();
    } catch {
      // Ignorer si audio non disponible
    }

    return newCampaign;
  };

  const markClientNotificationAsRead = (clientId: string, notifId: string) => {
    setClientAccounts((prev) =>
      prev.map((c) => {
        if (c.id !== clientId) return c;
        return {
          ...c,
          notifications: c.notifications.map((n) =>
            n.id === notifId ? { ...n, lue: true } : n
          )
        };
      })
    );
    if (activeClientAccount && activeClientAccount.id === clientId) {
      setActiveClientAccount((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          notifications: prev.notifications.map((n) =>
            n.id === notifId ? { ...n, lue: true } : n
          )
        };
      });
    }
  };

  const creditLoyaltyPoints = (
    clientId: string,
    points: number,
    motif: string,
    type: LoyaltyTransaction['type'] = 'gain_sejour',
    montantFacture?: number
  ) => {
    const today = new Date().toISOString().split('T')[0];
    const nowTime = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

    setClientAccounts((prev) =>
      prev.map((client) => {
        if (client.id !== clientId) return client;

        const newPoints = client.carteFidelite.points + points;
        const newTotalHistorique = client.carteFidelite.pointsHistoriqueTotal + points;
        const newTier = calculateTier(newTotalHistorique);

        const newTx: LoyaltyTransaction = {
          id: `tx-${Date.now()}`,
          date: today,
          heure: nowTime,
          type,
          points,
          description: motif,
          montantFacture
        };

        const updatedCard = {
          ...client.carteFidelite,
          points: newPoints,
          pointsHistoriqueTotal: newTotalHistorique,
          tier: newTier,
          transactions: [newTx, ...client.carteFidelite.transactions]
        };

        return {
          ...client,
          carteFidelite: updatedCard
        };
      })
    );

    if (activeClientAccount && activeClientAccount.id === clientId) {
      setActiveClientAccount((prev) => {
        if (!prev) return null;
        const newPoints = prev.carteFidelite.points + points;
        const newTotalHistorique = prev.carteFidelite.pointsHistoriqueTotal + points;
        const newTier = calculateTier(newTotalHistorique);
        return {
          ...prev,
          carteFidelite: {
            ...prev.carteFidelite,
            points: newPoints,
            pointsHistoriqueTotal: newTotalHistorique,
            tier: newTier,
            transactions: [
              {
                id: `tx-${Date.now()}`,
                date: today,
                heure: nowTime,
                type,
                points,
                description: motif,
                montantFacture
              },
              ...prev.carteFidelite.transactions
            ]
          }
        };
      });
    }
  };

  const debitLoyaltyPoints = (clientId: string, points: number, motif: string): boolean => {
    const client = clientAccounts.find((c) => c.id === clientId);
    if (!client || client.carteFidelite.points < points) {
      return false;
    }

    const today = new Date().toISOString().split('T')[0];
    const nowTime = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

    setClientAccounts((prev) =>
      prev.map((c) => {
        if (c.id !== clientId) return c;

        const newPoints = c.carteFidelite.points - points;
        const newTx: LoyaltyTransaction = {
          id: `tx-${Date.now()}`,
          date: today,
          heure: nowTime,
          type: 'utilisation',
          points: -points,
          description: motif
        };

        return {
          ...c,
          carteFidelite: {
            ...c.carteFidelite,
            points: newPoints,
            transactions: [newTx, ...c.carteFidelite.transactions]
          }
        };
      })
    );

    if (activeClientAccount && activeClientAccount.id === clientId) {
      setActiveClientAccount((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          carteFidelite: {
            ...prev.carteFidelite,
            points: prev.carteFidelite.points - points,
            transactions: [
              {
                id: `tx-${Date.now()}`,
                date: today,
                heure: nowTime,
                type: 'utilisation',
                points: -points,
                description: motif
              },
              ...prev.carteFidelite.transactions
            ]
          }
        };
      });
    }

    return true;
  };

  // --- 15. Gestion des Travaux de Maintenance & Blocage des Chambres ---
  const [maintenanceTickets, setMaintenanceTickets] = useState<MaintenanceTicket[]>(() => {
    try {
      const saved = safeGetItem('hotelia_maintenance_tickets');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      return INITIAL_MAINTENANCE_TICKETS;
    } catch {
      return INITIAL_MAINTENANCE_TICKETS;
    }
  });

  useEffect(() => {
    safeSetItem('hotelia_maintenance_tickets', JSON.stringify(maintenanceTickets));
  }, [maintenanceTickets]);

  // Synchronisation automatique : Si un ticket actif bloque une chambre, s'assurer que la chambre est verrouillée
  useEffect(() => {
    const blockedRooms = new Set(
      maintenanceTickets
        .filter((t) => t.bloquerChambre && t.statut !== 'termine' && t.statut !== 'annule')
        .map((t) => t.chambreNumero)
    );

    setChambres((prevChambres) => {
      let changed = false;
      const updated = prevChambres.map((c) => {
        const isBlocked = blockedRooms.has(c.numero);
        if (isBlocked && c.statut !== 'Maintenance') {
          changed = true;
          return {
            ...c,
            statut: 'Maintenance' as const,
            disponibleHeure: false,
            disponibleNuit: false
          };
        }
        if (!isBlocked && c.statut === 'Maintenance') {
          changed = true;
          return {
            ...c,
            statut: 'Disponible' as const,
            disponibleHeure: true,
            disponibleNuit: true
          };
        }
        return c;
      });
      return changed ? updated : prevChambres;
    });
  }, [maintenanceTickets]);

  const addMaintenanceTicket = (ticket: Omit<MaintenanceTicket, 'id' | 'dateSignalement' | 'heureSignalement'>): MaintenanceTicket => {
    const today = new Date().toISOString().split('T')[0];
    const nowTime = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const id = `maint-${Date.now()}`;

    const newTicket: MaintenanceTicket = {
      ...ticket,
      id,
      dateSignalement: today,
      heureSignalement: nowTime
    };

    setMaintenanceTickets((prev) => [newTicket, ...prev]);

    // Blocage immédiat de la chambre si demandé
    if (newTicket.bloquerChambre) {
      updateChambre(newTicket.chambreNumero, {
        statut: 'Maintenance',
        disponibleHeure: false,
        disponibleNuit: false
      });
    }

    addAuditLog({
      action: 'maintenance',
      actionLabel: `Intervention Maintenance Déclarée (${newTicket.chambreNumero})`,
      reservationId: `maint-${newTicket.chambreNumero}`,
      clientNom: `Chambre ${newTicket.chambreNumero}`,
      clientTelephone: newTicket.telephoneTechnicien || 'Service Technique',
      chambreNumero: newTicket.chambreNumero,
      chambreType: newTicket.chambreTypeNom || 'Chambre',
      montantTotal: newTicket.coutEstime || 0,
      userName: currentUserProfile.nom,
      userRole: currentUserProfile.role,
      userEmail: currentUserProfile.email,
      details: `Création du ticket [${newTicket.titre}] - Priorité: ${newTicket.priorite}. Chambre ${newTicket.bloquerChambre ? 'VERROUILLÉE pour réservation' : 'laissée disponible'}.`,
      modifications: [
        {
          champ: 'statutChambre',
          label: 'Statut Chambre',
          ancienneValeur: 'Disponible',
          nouvelleValeur: newTicket.bloquerChambre ? 'Maintenance' : 'Disponible'
        }
      ]
    });

    return newTicket;
  };

  const updateMaintenanceTicket = (id: string, updated: Partial<MaintenanceTicket>) => {
    setMaintenanceTickets((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const merged = { ...t, ...updated };

        // Synchroniser le blocage si modifié
        if (updated.bloquerChambre !== undefined) {
          if (updated.bloquerChambre && merged.statut !== 'termine' && merged.statut !== 'annule') {
            updateChambre(merged.chambreNumero, {
              statut: 'Maintenance',
              disponibleHeure: false,
              disponibleNuit: false
            });
          } else if (!updated.bloquerChambre) {
            updateChambre(merged.chambreNumero, {
              statut: 'Disponible',
              disponibleHeure: true,
              disponibleNuit: true
            });
          }
        }

        return merged;
      })
    );
  };

  const deleteMaintenanceTicket = (id: string) => {
    const target = maintenanceTickets.find((t) => t.id === id);
    if (target && target.bloquerChambre) {
      const otherBlocking = maintenanceTickets.filter(
        (t) => t.id !== id && t.chambreNumero === target.chambreNumero && t.bloquerChambre && t.statut !== 'termine' && t.statut !== 'annule'
      );
      if (otherBlocking.length === 0) {
        updateChambre(target.chambreNumero, {
          statut: 'Disponible',
          disponibleHeure: true,
          disponibleNuit: true
        });
      }
    }
    setMaintenanceTickets((prev) => prev.filter((t) => t.id !== id));
  };

  const toggleRoomMaintenanceBlock = (chambreNumero: string, block: boolean, ticketId?: string) => {
    if (block) {
      updateChambre(chambreNumero, {
        statut: 'Maintenance',
        disponibleHeure: false,
        disponibleNuit: false
      });
      setMaintenanceTickets((prev) =>
        prev.map((t) => {
          if (ticketId && t.id === ticketId) return { ...t, bloquerChambre: true };
          if (!ticketId && t.chambreNumero === chambreNumero && t.statut !== 'termine' && t.statut !== 'annule') {
            return { ...t, bloquerChambre: true };
          }
          return t;
        })
      );
    } else {
      updateChambre(chambreNumero, {
        statut: 'Disponible',
        disponibleHeure: true,
        disponibleNuit: true
      });
      setMaintenanceTickets((prev) =>
        prev.map((t) => {
          if (ticketId && t.id === ticketId) return { ...t, bloquerChambre: false };
          if (!ticketId && t.chambreNumero === chambreNumero) {
            return { ...t, bloquerChambre: false };
          }
          return t;
        })
      );
    }

    addAuditLog({
      action: 'maintenance',
      actionLabel: block ? `Chambre ${chambreNumero} Bloquée (Maintenance)` : `Chambre ${chambreNumero} Débloquée`,
      reservationId: `lock-${chambreNumero}`,
      clientNom: `Chambre ${chambreNumero}`,
      clientTelephone: 'PMS Hotelia',
      chambreNumero,
      chambreType: 'Chambre',
      montantTotal: 0,
      userName: currentUserProfile.nom,
      userRole: currentUserProfile.role,
      userEmail: currentUserProfile.email,
      details: block
        ? `Verrouillage immédiat de la chambre ${chambreNumero} pour intervention technique. Toute réservation est désactivée.`
        : `Déverrouillage de la chambre ${chambreNumero}. Remise en disponibilité commerciale pour vente en ligne et réception.`
    });
  };

  const resolveMaintenanceTicket = (ticketId: string, notes?: string, coutReel?: number) => {
    const today = new Date().toISOString().split('T')[0];
    const ticket = maintenanceTickets.find((t) => t.id === ticketId);
    if (!ticket) return;

    updateMaintenanceTicket(ticketId, {
      statut: 'termine',
      dateResolution: today,
      bloquerChambre: false,
      ...(notes ? { notesTechniques: notes } : {}),
      ...(coutReel !== undefined ? { coutReel } : {})
    });

    const remainingBlocking = maintenanceTickets.filter(
      (t) => t.id !== ticketId && t.chambreNumero === ticket.chambreNumero && t.bloquerChambre && t.statut !== 'termine' && t.statut !== 'annule'
    );
    if (remainingBlocking.length === 0) {
      updateChambre(ticket.chambreNumero, {
        statut: 'Disponible',
        disponibleHeure: true,
        disponibleNuit: true
      });
    }

    addAuditLog({
      action: 'maintenance',
      actionLabel: `Maintenance Terminée (Chambre ${ticket.chambreNumero})`,
      reservationId: ticket.id,
      clientNom: `Chambre ${ticket.chambreNumero}`,
      clientTelephone: ticket.telephoneTechnicien || 'Service Technique',
      chambreNumero: ticket.chambreNumero,
      chambreType: ticket.chambreTypeNom || 'Chambre',
      montantTotal: coutReel ?? ticket.coutEstime ?? 0,
      userName: currentUserProfile.nom,
      userRole: currentUserProfile.role,
      userEmail: currentUserProfile.email,
      details: `Clôture de l'intervention "${ticket.titre}". Chambre ${ticket.chambreNumero} débloquée et remise en service. Coût final: ${(coutReel ?? ticket.coutEstime ?? 0).toLocaleString('fr-FR')} FCFA.`
    });
  };

  const activeMaintenanceTicketsCount = useMemo(() => {
    return maintenanceTickets.filter((t) => t.statut !== 'termine' && t.statut !== 'annule').length;
  }, [maintenanceTickets]);

  const blockedRoomsCount = useMemo(() => {
    return chambres.filter((c) => c.statut === 'Maintenance').length;
  }, [chambres]);

  // 16. Système de Gestion des Versements de Caisse (Matin / Soir)
  const [versementsCaisse, setVersementsCaisse] = useState<VersementCaisse[]>(() => {
    try {
      if (typeof window !== 'undefined') {
        const stored = localStorage.getItem('hotelia_versements_caisse');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      }
    } catch (e) {
      console.warn('Erreur chargement hotelia_versements_caisse', e);
    }
    return INITIAL_VERSEMENTS_CAISSE;
  });

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem('hotelia_versements_caisse', JSON.stringify(versementsCaisse));
      }
    } catch (e) {
      console.warn('Erreur sauvegarde hotelia_versements_caisse', e);
    }
  }, [versementsCaisse]);

  const addVersementCaisse = (
    versementData: Omit<VersementCaisse, 'id' | 'numeroRecu' | 'dateCreation' | 'montantTotal'>
  ): VersementCaisse => {
    const now = new Date();
    const dateStr = versementData.dateVersement || now.toISOString().split('T')[0];
    const cleanDateCompact = dateStr.replace(/-/g, '');
    const countToday = versementsCaisse.filter((v) => v.dateVersement === dateStr).length + 1;
    const numeroRecu = `VRS-${cleanDateCompact}-${String(countToday).padStart(3, '0')}`;
    const id = `vers-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    const total =
      Number(versementData.montantEspeces || 0) +
      Number(versementData.montantOrangeMoney || 0) +
      Number(versementData.montantMoovMoney || 0) +
      Number(versementData.montantMtnMoney || 0) +
      Number(versementData.montantWave || 0);

    const newVersement: VersementCaisse = {
      ...versementData,
      id,
      numeroRecu,
      dateCreation: now.toISOString(),
      montantTotal: total,
      shiftLabel:
        versementData.shiftType === 'matin'
          ? 'Matinée (07h00 - 17h00)'
          : 'Soirée (17h00 - 06h00)'
    };

    setVersementsCaisse((prev) => [newVersement, ...prev]);

    addAuditLog({
      action: 'paiement',
      actionLabel: `Versement de Caisse Enregistré (${newVersement.numeroRecu})`,
      reservationId: newVersement.numeroRecu,
      clientNom: `Caissier: ${newVersement.caissierNom}`,
      clientTelephone: 'Gestion Caisses',
      chambreNumero: newVersement.shiftType === 'matin' ? 'Shift Matin' : 'Shift Soir',
      chambreType: 'Bordereau Versement',
      montantTotal: total,
      userName: currentUserProfile.nom,
      userRole: currentUserProfile.role,
      userEmail: currentUserProfile.email,
      details: `Enregistrement du versement shift ${newVersement.shiftType.toUpperCase()} pour ${newVersement.caissierNom}. Total: ${total.toLocaleString('fr-FR')} FCFA (Espèces: ${newVersement.montantEspeces.toLocaleString('fr-FR')}, OM: ${newVersement.montantOrangeMoney.toLocaleString('fr-FR')}, Moov: ${newVersement.montantMoovMoney.toLocaleString('fr-FR')}, MTN: ${newVersement.montantMtnMoney.toLocaleString('fr-FR')}, Wave: ${newVersement.montantWave.toLocaleString('fr-FR')}).`
    });

    return newVersement;
  };

  const updateVersementCaisse = (id: string, updated: Partial<VersementCaisse>) => {
    setVersementsCaisse((prev) =>
      prev.map((v) => {
        if (v.id === id) {
          const merged = { ...v, ...updated };
          const recalcTotal =
            Number(merged.montantEspeces || 0) +
            Number(merged.montantOrangeMoney || 0) +
            Number(merged.montantMoovMoney || 0) +
            Number(merged.montantMtnMoney || 0) +
            Number(merged.montantWave || 0);

          return {
            ...merged,
            montantTotal: recalcTotal,
            modifieParNom: currentUserProfile.nom,
            dateDerniereModification: new Date().toISOString()
          };
        }
        return v;
      })
    );

    addAuditLog({
      action: 'modification',
      actionLabel: `Versement de Caisse Modifié (${id})`,
      reservationId: id,
      clientNom: 'Gestion Caisses',
      chambreNumero: 'Caisse',
      chambreType: 'Bordereau Versement',
      montantTotal: 0,
      userName: currentUserProfile.nom,
      userRole: currentUserProfile.role,
      userEmail: currentUserProfile.email,
      details: `Mise à jour du bordereau de versement par ${currentUserProfile.nom}.`
    });
  };

  const deleteVersementCaisse = (id: string) => {
    const target = versementsCaisse.find((v) => v.id === id);
    setVersementsCaisse((prev) => prev.filter((v) => v.id !== id));

    if (target) {
      addAuditLog({
        action: 'suppression',
        actionLabel: `Versement de Caisse Supprimé (${target.numeroRecu})`,
        reservationId: target.numeroRecu,
        clientNom: `Caissier: ${target.caissierNom}`,
        chambreNumero: 'Caisse',
        chambreType: 'Bordereau Versement',
        montantTotal: target.montantTotal,
        userName: currentUserProfile.nom,
        userRole: currentUserProfile.role,
        userEmail: currentUserProfile.email,
        details: `Suppression du versement ${target.numeroRecu} d'un montant de ${target.montantTotal.toLocaleString('fr-FR')} FCFA.`
      });
    }
  };

  return (
    <HotelDataContext.Provider
      value={{
        roomTypes,
        addRoomType,
        updateRoomType,
        deleteRoomType,
        chambres,
        addChambre,
        updateChambre,
        deleteChambre,
        userProfiles,
        usersList,
        currentUserProfile,
        activeProfileKey,
        updateCurrentUserProfile,
        addUserProfile,
        updateUserProfile,
        deleteUserProfile,
        toggleUserStatus,
        switchUserRole,
        // 3b. Gestion Dynamique des Rôles & Permissions par Fonctionnalité & Sous-Fonctionnalité
        rolesList,
        updateRolePermissions,
        updateRoleSubFeaturePermission,
        resetRolePermissionsToDefault,
        updateUserFeaturePermissions,
        updateUserSubFeaturePermission,
        hasPermission,
        canUserPerform,
        addCustomRole,
        deleteCustomRole,
        getAclDiagnosticReport,
        resyncHebergementPermissions,
        // 3c. Suivi Simplifié des Employés Connectés & Réinitialisation des Accès en 1 Clic
        activeSessions,
        connectedEmployeesCount,
        resetEmployeeAccess,
        resetAllEmployeesAccess,
        disconnectEmployeeSession,
        thermalPrinterConfig,
        updateThermalPrinterConfig,
        notifications: roleFilteredNotifications,
        allNotifications: notifications,
        unreadCount,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        simulateNewIncomingReservation,
        simulateNewRestaurantReservation,
        simulateCancellation,
        soundEnabled,
        setSoundEnabled,
        soundConfig,
        updateSoundConfig,
        playTestNotificationSound,
        activeSoundToast,
        dismissSoundToast,
        expenses,
        addExpense,
        updateExpense,
        deleteExpense,
        revenues,
        addRevenue,
        reservations,
        addReservation,
        updateReservation,
        updateReservationStatus,
        deleteReservation,
        addPaiementPartiel,
        deletePaiementPartiel,
        pendingReservationsCount,
        completedReservationsCount,
        cancelledReservationsCount,
        // 7c. Rappels automatiques 24h par email
        emailRemindersLogs,
        send24hEmailReminder,
        // 7b. Journal d'Audit des modifications de réservations
        auditLogs,
        addAuditLog,
        clearAuditLogs,
        // 8. Services payants
        paidServices,
        addPaidService,
        updatePaidService,
        deletePaidService,
        togglePaidServiceStatus,
        // 9. Commandes de services
        serviceOrders,
        addServiceOrder,
        updateServiceOrder,
        updateServiceOrderStatus,
        deleteServiceOrder,
        // 10. Point de Vente (POS)
        posProducts,
        addPosProduct,
        updatePosProduct,
        deletePosProduct,
        posSales,
        addPosSale,
        deletePosSale,
        // 11. Gestion de Stock
        entrepots,
        addEntrepot,
        updateEntrepot,
        deleteEntrepot,
        fournisseurs,
        addFournisseur,
        updateFournisseur,
        deleteFournisseur,
        stockItems,
        addStockItem,
        updateStockItem,
        deleteStockItem,
        adjustStockQuantity,
        mouvementsStock,
        addMouvementStock,
        bonsAchat,
        addBonAchat,
        receptionnerBonAchat,
        // 11-bis. Transferts Inter-Entrepôts Multi-Entrepôts
        transfertsStock,
        transferStockBetweenWarehouses,
        // 11b. Alertes & Notifications de Stocks Restaurant
        restaurantStockAlerts,
        unreadStockAlertsCount,
        acquitterStockAlert,
        acquitterAllStockAlerts,
        reapprovisionnerStockArticle,
        genererBonsAchatAutoPourStocksCritiques,
        simulerAlerteStockRestaurant,
        updateArticleSeuilAlerte,
        // 11c. Alertes & Notifications Automatiques Consommables d'Hôtel
        consumableStockAlerts,
        unreadConsumableAlertsCount,
        acquitterConsumableAlert,
        acquitterAllConsumableAlerts,
        mettreAJourSeuilConsommable,
        ajusterStockConsommable,
        genererBonCommandeConsommables,
        simulerAlerteConsommables,
        // 12. Facture Globale
        generateGlobalInvoice,
        // 13. Module Restaurant & POS Restaurant
        restaurantTables,
        addRestaurantTable,
        updateRestaurantTable,
        deleteRestaurantTable,
        restaurantMenuItems,
        addRestaurantMenuItem,
        updateRestaurantMenuItem,
        deleteRestaurantMenuItem,
        restaurantReservations,
        addRestaurantReservation,
        updateRestaurantReservationStatus,
        validerAcompteRestaurantReservation,
        deleteRestaurantReservation,
        restaurantOrders,
        addRestaurantOrder,
        updateRestaurantOrder,
        closeRestaurantOrder,
        deleteRestaurantOrder,
        // 14. Espace Client, Fidélité, Codes Promos, Notifications Push & SMS
        clientAccounts,
        activeClientAccount,
        setActiveClientAccount,
        registerClientAccount,
        loginClientAccount,
        logoutClientAccount,
        updateClientAccount,
        deleteClientAccount,
        loyaltyConfig,
        updateLoyaltyConfig,
        promoCoupons,
        addPromoCoupon,
        updatePromoCoupon,
        deletePromoCoupon,
        togglePromoCoupon,
        campaigns,
        sendCampaign,
        markClientNotificationAsRead,
        creditLoyaltyPoints,
        debitLoyaltyPoints,
        // 15. Gestion des Travaux de Maintenance & Blocage des Chambres
        maintenanceTickets,
        addMaintenanceTicket,
        updateMaintenanceTicket,
        deleteMaintenanceTicket,
        toggleRoomMaintenanceBlock,
        resolveMaintenanceTicket,
        activeMaintenanceTicketsCount,
        blockedRoomsCount,
        // 16. Système de Gestion des Versements de Caisse (Matin / Soir)
        versementsCaisse,
        addVersementCaisse,
        updateVersementCaisse,
        deleteVersementCaisse,
        // 17. Espace Gouvernante & Suivi du Nettoyage des Chambres (Temps Réel)
        housekeepingStates,
        updateHousekeepingStatus,
        assignHousekeepingStaff,
        performHousekeepingInspection,
        quickResetHousekeepingTour
      }}
    >
      {children}
    </HotelDataContext.Provider>
  );
};

export const useHotelData = () => {
  const context = useContext(HotelDataContext);
  if (!context) {
    throw new Error('useHotelData must be used within a HotelDataProvider');
  }
  return context;
};
