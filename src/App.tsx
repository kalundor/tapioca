/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import { PluggyConnect } from 'react-pluggy-connect';
import {
  RefreshCw,
  Sun,
  Moon,
  AlertCircle,
  CheckCircle2,
  Clock,
  Link2,
  Unlink,
  Search,
  ChevronDown,
  ChevronUp,
  LogOut,
  X,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowLeft,
  LayoutGrid,
  Receipt,
  BarChart3,
  CreditCard,
  ArrowLeftRight,
  Users,
  Target,
  SlidersHorizontal,
  Building2,
  Bell,
  Settings2,
  Bot,
  Share2,
  Plus,
  Download,
} from 'lucide-react';
import {
  initAuth,
  googleSignIn,
  getIdToken,
  logout,
} from './lib/firebase';
import {
  loadCachedWorkspace,
  saveCachedWorkspace,
  loadCachedDarkMode,
  saveCachedDarkMode,
} from './lib/localStorageCache';
import {
  formatBRL,
  cleanTxDescription,
  isIncomeTransaction,
  type BillItem,
  type CoupleProfile,
  type CostReductionSuggestion,
} from './utils/financeMath';
import { OverviewView, type CreditCardRecord } from './components/OverviewView';
import {
  CashFlowReportsView,
  type TransactionRecord,
  type BudgetAlertRecord,
} from './components/CashFlowReportsView';
import {
  CardsPluggyView,
  type PluggyConnectionSlot,
} from './components/CardsPluggyView';
import {
  SavingsGoalsView,
  type SavingsGoalRecord,
} from './components/SavingsGoalsView';
import { WorkspaceHubView } from './components/WorkspaceHubView';
import {
  AddBillModal,
  InvoiceModal,
  IncomeAndHouseSettingsView,
} from './components/ModalsAndDrawers';
import { VoiceAssistantWidget } from './components/VoiceAssistantWidget';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import {
  NumberTicker,
  SlideViewTransition,
  EDITORIAL_EASE,
} from './components/MotionPrimitives';
import {
  SectionEyebrow,
  BankEmblem,
  EmptyStateVaultIllustration,
} from './components/BrandAssets';

type AppSection =
  | 'overview'
  | 'ledger'
  | 'cashflow'
  | 'flow'
  | 'simulate'
  | 'alerts'
  | 'couple'
  | 'cards'
  | 'house'
  | 'savings'
  | 'income'
  | 'workspace';

interface IconGridTool {
  id: AppSection | 'copilot';
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const DASHBOARD_ICON_GRID: ReadonlyArray<IconGridTool> = [
  { id: 'ledger', label: 'Extrato', icon: Receipt },
  { id: 'cashflow', label: 'Gráficos', icon: BarChart3 },
  { id: 'cards', label: 'Cartões', icon: CreditCard },
  { id: 'flow', label: 'Fluxo', icon: ArrowLeftRight },
  { id: 'couple', label: 'Casal', icon: Users },
  { id: 'savings', label: 'Metas', icon: Target },
  { id: 'simulate', label: 'Simular', icon: SlidersHorizontal },
  { id: 'house', label: 'Contas', icon: Building2 },
  { id: 'alerts', label: 'Alertas', icon: Bell },
  { id: 'income', label: 'Ajustes', icon: Settings2 },
  { id: 'copilot', label: 'Copiloto', icon: Bot },
  { id: 'workspace', label: 'Workspace', icon: Share2 },
];

const SECTION_LABELS: Record<AppSection, { code: string; title: string }> = {
  overview: { code: '01', title: 'Visão Geral' },
  ledger: { code: '04', title: 'Extrato Completo' },
  cashflow: { code: '05', title: 'Gráficos & Relatórios' },
  flow: { code: '06', title: 'Fluxo & Planilha' },
  simulate: { code: '07', title: 'Simulações CDI' },
  alerts: { code: '08', title: 'Vencimentos & Alertas' },
  couple: { code: '09', title: 'Visão Alan × Larissa' },
  cards: { code: '10', title: 'Cartões & Open Finance' },
  house: { code: '11', title: 'Contas & Vencimentos' },
  savings: { code: '12', title: 'Metas do Casal' },
  income: { code: '13', title: 'Configurações & Conexão' },
  workspace: { code: '14', title: 'Google Workspace Hub' },
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type SyncFeedbackState = {
  tone: 'info' | 'success' | 'warning' | 'error';
  title: string;
  detail?: string;
} | null;

function formatPtBrTimeOnly(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatPtBrTimestamp(iso: string | null | undefined): string {
  if (!iso) return 'Ainda não sincronizado';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Ainda não sincronizado';
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatShortDate(dateStr: string): string {
  if (!dateStr) return '—';
  const parts = dateStr.slice(0, 10).split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}`;
}

export default function App() {
  const initialCache = useMemo(() => loadCachedWorkspace(), []);

  const [darkMode, setDarkMode] = useState<boolean>(() => loadCachedDarkMode());
  const [activeSection, setActiveSection] = useState<AppSection>('overview');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(!initialCache);

  const [profile, setProfile] = useState<CoupleProfile>(
    () =>
      initialCache?.profile || {
        displayName: 'Alan Pires',
        partnerName: 'Larissa Ferraz',
        userSalary: 0,
        partnerSalary: 0,
        dayToDayBudget: 0,
        pixSettled: false,
      }
  );
  const [pluggyConnections, setPluggyConnections] = useState<PluggyConnectionSlot[]>(
    () => initialCache?.pluggyConnections || []
  );
  const [bills, setBills] = useState<BillItem[]>(() => initialCache?.bills || []);
  const [creditCards, setCreditCards] = useState<CreditCardRecord[]>(
    () => initialCache?.creditCards || []
  );
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoalRecord[]>(
    () => initialCache?.savingsGoals || []
  );
  const [transactions, setTransactions] = useState<TransactionRecord[]>(
    () => initialCache?.transactions || []
  );
  const [budgetAlerts, setBudgetAlerts] = useState<BudgetAlertRecord[]>(
    () => initialCache?.budgetAlerts || []
  );

  // Sync & Pluggy Connect state
  const [pluggyCredentialsActive, setPluggyCredentialsActive] = useState<boolean>(true);
  const [showMissingCredHint, setShowMissingCredHint] = useState<boolean>(false);
  const [syncingTarget, setSyncingTarget] = useState<'all' | 'user' | 'partner' | null>(null);
  const [syncFeedback, setSyncFeedback] = useState<SyncFeedbackState>(null);
  const [rateLimited409At, setRateLimited409At] = useState<string | null>(null);
  const [mascotJumpKey, setMascotJumpKey] = useState<number>(0);

  const [connectToken, setConnectToken] = useState<string | null>(null);
  const [connectSlot, setConnectSlot] = useState<'user' | 'partner'>('user');
  const [connectUpdateItemId, setConnectUpdateItemId] = useState<string | null>(null);
  const [openingConnectSlot, setOpeningConnectSlot] = useState<'user' | 'partner' | null>(null);

  // Secondary account options (manual UUID link / disconnect)
  const [expandedManageSlot, setExpandedManageSlot] = useState<'user' | 'partner' | null>(null);
  const [uuidInput, setUuidInput] = useState('');
  const [disconnectingSlot, setDisconnectingSlot] = useState<'user' | 'partner' | null>(null);

  // Full Ledger filters ('ledger' screen)
  const [ownerFilter, setOwnerFilter] = useState<'all' | 'user' | 'partner'>('all');
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | 'inflow' | 'outflow'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(30);

  // Overlays & modals
  const [isAddBillOpen, setIsAddBillOpen] = useState(false);
  const [addBillCategory, setAddBillCategory] = useState<'house' | 'personal'>('house');
  const [selectedInvoiceCard, setSelectedInvoiceCard] = useState<CreditCardRecord | null>(null);
  const [isVoiceOpen, setIsVoiceOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [toastNotice, setToastNotice] = useState<{ title: string; body: string } | null>(null);

  // Persist workspace cache
  useEffect(() => {
    saveCachedWorkspace({
      profile,
      pluggyConnections,
      bills,
      creditCards,
      savingsGoals,
      transactions,
      budgetAlerts,
    });
  }, [profile, pluggyConnections, bills, creditCards, savingsGoals, transactions, budgetAlerts]);

  // Persist theme preference
  useEffect(() => {
    saveCachedDarkMode(darkMode);
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  // Keyboard shortcut Cmd/Ctrl + K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const triggerSingleMascotJump = useCallback(() => {
    setMascotJumpKey((prev) => prev + 1);
  }, []);

  const triggerPushNotification = useCallback((title: string, body: string) => {
    setToastNotice({ title, body });
    setTimeout(() => {
      setToastNotice((prev) => (prev?.title === title ? null : prev));
    }, 4500);
  }, []);

  const buildAuthHeaders = async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const idToken = await getIdToken();
    if (idToken) {
      headers.Authorization = `Bearer ${idToken}`;
    }
    return headers;
  };

  const fetchPluggyStatus = useCallback(async () => {
    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/pluggy/status', { headers });
      if (!res.ok) return;
      const data = await res.json();
      if (typeof data.credentialsActive === 'boolean') {
        setPluggyCredentialsActive(data.credentialsActive);
        if (data.credentialsActive) {
          setShowMissingCredHint(false);
        }
      }
    } catch {
      // Ignore offline status check
    }
  }, []);

  const fetchWorkspace = useCallback(async () => {
    try {
      const headers = await buildAuthHeaders();
      const [wsRes] = await Promise.all([
        fetch('/api/workspace', { headers }),
        fetchPluggyStatus(),
      ]);
      if (!wsRes.ok) return;
      const data = await wsRes.json();
      if (data.profile) setProfile(data.profile);
      if (Array.isArray(data.pluggyConnections)) setPluggyConnections(data.pluggyConnections);
      if (Array.isArray(data.bills)) setBills(data.bills);
      if (Array.isArray(data.creditCards)) setCreditCards(data.creditCards);
      if (Array.isArray(data.savingsGoals)) setSavingsGoals(data.savingsGoals);
      if (Array.isArray(data.transactions)) setTransactions(data.transactions);
      if (Array.isArray(data.budgetAlerts)) setBudgetAlerts(data.budgetAlerts);
    } catch {
      // Keep cached workspace if offline
    } finally {
      setIsInitialLoading(false);
    }
  }, [fetchPluggyStatus]);

  useEffect(() => {
    const unsub = initAuth(
      (user) => {
        setIsAuthenticated(true);
        setUserEmail(user.email);
        fetchWorkspace();
      },
      () => {
        setIsAuthenticated(false);
        setUserEmail(null);
        fetchWorkspace();
      }
    );
    return () => unsub();
  }, [fetchWorkspace]);

  // Strictly normalize the 2 equal couple accounts (Alan & Larissa)
  const accountSlots: PluggyConnectionSlot[] = useMemo(() => {
    const userExisting = pluggyConnections.find((c) => c.slot === 'user');
    const partnerExisting = pluggyConnections.find((c) => c.slot === 'partner');

    return [
      userExisting || {
        slot: 'user',
        ownerName: profile.displayName || 'Alan Pires',
        roleLabel: 'Titular',
        itemId: null,
        institutionName: 'Aguardando conexão',
        status: 'pending',
        lastSyncAt: null,
        accountsCount: 0,
        transactionsCount: 0,
        totalBalance: 0,
      },
      partnerExisting || {
        slot: 'partner',
        ownerName: profile.partnerName || 'Larissa Ferraz',
        roleLabel: 'Parceira',
        itemId: null,
        institutionName: 'Aguardando conexão',
        status: 'pending',
        lastSyncAt: null,
        accountsCount: 0,
        transactionsCount: 0,
        totalBalance: 0,
      },
    ];
  }, [pluggyConnections, profile.displayName, profile.partnerName]);

  const connectedSlots = useMemo(
    () => accountSlots.filter((s) => s.status === 'connected' && s.itemId),
    [accountSlots]
  );

  const totalConsolidatedBalance = useMemo(
    () => connectedSlots.reduce((sum, s) => sum + Number(s.totalBalance || 0), 0),
    [connectedSlots]
  );

  const latestSyncIso = useMemo(() => {
    const timestamps = connectedSlots
      .map((s) => s.lastUpdatedAt || s.lastSyncAt)
      .filter((t): t is string => Boolean(t))
      .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
    return timestamps[0] || null;
  }, [connectedSlots]);

  // Real Pluggy transactions sorted newest first
  const allRealTransactions = useMemo(
    () =>
      transactions
        .filter((tx) => tx.source === 'pluggy_live')
        .sort((a, b) => b.date.localeCompare(a.date)),
    [transactions]
  );

  const monthlyCashSummary = useMemo(() => {
    if (allRealTransactions.length === 0) {
      return { inflows: 0, outflows: 0 };
    }
    const latestMonth = allRealTransactions[0].date.slice(0, 7);
    let inflows = 0;
    let outflows = 0;
    for (const tx of allRealTransactions) {
      if (!tx.date.startsWith(latestMonth)) continue;
      const isCredit = tx.type === 'CREDIT' || isIncomeTransaction(tx);
      if (isCredit) {
        inflows += Math.abs(tx.amount);
      } else {
        outflows += Math.abs(tx.amount);
      }
    }
    return { inflows, outflows };
  }, [allRealTransactions]);

  const filteredLedgerTransactions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return allRealTransactions.filter((tx) => {
      if (ownerFilter !== 'all' && (tx.owner || 'user') !== ownerFilter) return false;
      const isCredit = tx.type === 'CREDIT' || isIncomeTransaction(tx);
      if (txTypeFilter === 'inflow' && !isCredit) return false;
      if (txTypeFilter === 'outflow' && isCredit) return false;
      if (!query) return true;
      return (
        tx.description.toLowerCase().includes(query) ||
        tx.merchant.toLowerCase().includes(query) ||
        tx.accountName.toLowerCase().includes(query) ||
        tx.category.toLowerCase().includes(query)
      );
    });
  }, [allRealTransactions, ownerFilter, txTypeFilter, searchQuery]);

  const closingSummary = useMemo(() => {
    const unpaidBills = bills
      .filter((b) => !b.isPaid)
      .sort((a, b) => a.dueDay - b.dueDay);
    if (unpaidBills.length > 0) {
      const next = unpaidBills[0];
      return {
        label: 'Próximo vencimento',
        text: `${next.title} · dia ${next.dueDay < 10 ? `0${next.dueDay}` : next.dueDay}`,
        amount: next.amount,
        targetSection: 'house' as AppSection,
        actionLabel: 'Ver contas',
      };
    }
    if (savingsGoals.length > 0) {
      const goal = savingsGoals[0];
      const pct =
        goal.targetAmount > 0 ? Math.round((goal.currentAmount / goal.targetAmount) * 100) : 0;
      return {
        label: 'Meta do mês',
        text: `${goal.title} · ${pct}% concluído`,
        amount: goal.currentAmount,
        targetSection: 'savings' as AppSection,
        actionLabel: 'Ver metas',
      };
    }
    return null;
  }, [bills, savingsGoals]);

  const openPluggyConnect = async (slot: 'user' | 'partner', updateItemId?: string | null) => {
    setOpeningConnectSlot(slot);
    setConnectSlot(slot);
    setConnectUpdateItemId(updateItemId || null);

    const scopedClientUserId =
      slot === 'user'
        ? userEmail || 'alanpires.contato@gmail.com'
        : 'larissa-parceira@tapiocapay.app';

    try {
      const headers = await buildAuthHeaders();
      const response = await fetch('/api/connect-token', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          clientUserId: scopedClientUserId,
          ...(updateItemId ? { itemId: updateItemId } : {}),
        }),
      });
      const data = await response.json();

      if (data.missingCredentials) {
        // Show clean empty state instead of a giant red error banner
        setPluggyCredentialsActive(false);
        setShowMissingCredHint(true);
        setSyncFeedback(null);
        return;
      }

      if (!response.ok || !data.accessToken) {
        setSyncFeedback({
          tone: 'warning',
          title: 'Não foi possível iniciar o Pluggy Connect',
          detail: data.error || 'Tente novamente em alguns instantes.',
        });
        return;
      }

      setPluggyCredentialsActive(true);
      setShowMissingCredHint(false);
      setConnectToken(data.accessToken);
    } catch (err: any) {
      setSyncFeedback({
        tone: 'error',
        title: 'Erro ao iniciar conexão',
        detail: err?.message || 'Falha ao solicitar Connect Token ao servidor.',
      });
    } finally {
      setOpeningConnectSlot(null);
    }
  };

  const handlePluggyConnectSuccess = async (itemData: any) => {
    const resolvedItemId = itemData?.item?.id || connectUpdateItemId;
    const targetOwner = connectSlot;
    setConnectToken(null);
    setConnectUpdateItemId(null);

    if (!resolvedItemId) {
      await fetchWorkspace();
      return;
    }

    setSyncingTarget(targetOwner);
    setRateLimited409At(null);
    setSyncFeedback({
      tone: 'info',
      title: 'Sincronizando…',
      detail: 'Importando saldo e movimentações reais da instituição.',
    });

    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/pluggy/sync-item', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          itemId: resolvedItemId,
          owner: targetOwner,
          forceRefresh: false,
        }),
      });
      const summary = await res.json();
      await fetchWorkspace();

      if (!res.ok) {
        if (summary.missingCredentials) {
          setPluggyCredentialsActive(false);
          setShowMissingCredHint(true);
          setSyncFeedback(null);
          return;
        }
        setSyncFeedback({
          tone: 'error',
          title: 'Falha ao importar dados',
          detail: summary.error || 'Erro ao salvar os dados retornados pela Pluggy.',
        });
        return;
      }

      triggerSingleMascotJump();
      setSyncFeedback({
        tone: 'success',
        title: 'Conta conectada e atualizada',
        detail: `${summary.institutionName || 'Instituição'} · Atualizado às ${
          formatPtBrTimeOnly(summary.lastUpdatedAt) || 'agora'
        }`,
      });
    } catch (err: any) {
      setSyncFeedback({
        tone: 'error',
        title: 'Erro ao sincronizar após conexão',
        detail: err?.message || 'Não foi possível carregar os dados da conta.',
      });
    } finally {
      setSyncingTarget(null);
    }
  };

  const handleManualSync = async (target: 'all' | 'user' | 'partner') => {
    const slotsToSync =
      target === 'all'
        ? connectedSlots
        : accountSlots.filter((s) => s.slot === target && s.itemId);

    if (slotsToSync.length === 0) {
      await openPluggyConnect(target === 'partner' ? 'partner' : 'user');
      return;
    }

    setSyncingTarget(target);
    setRateLimited409At(null);
    setSyncFeedback(null);

    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/pluggy/sync-item', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          itemIds: slotsToSync.map((s) => ({ itemId: s.itemId, owner: s.slot })),
          forceRefresh: true,
        }),
      });
      const data = await res.json();
      await fetchWorkspace();

      if (data.missingCredentials) {
        setPluggyCredentialsActive(false);
        setShowMissingCredHint(true);
        setSyncFeedback(null);
        return;
      }

      if (!res.ok) {
        setSyncFeedback({
          tone: 'error',
          title: 'Não foi possível atualizar',
          detail: data.error || 'Erro inesperado ao comunicar com a Pluggy.',
        });
        return;
      }

      if (data.needsReconnect && data.reconnectItem) {
        const rec = data.reconnectItem;
        const recSlot: 'user' | 'partner' = rec.owner === 'partner' ? 'partner' : 'user';
        await openPluggyConnect(recSlot, rec.itemId);
        return;
      }

      if (data.rateLimited409) {
        const timeStr = formatPtBrTimeOnly(data.lastUpdatedAt || latestSyncIso);
        setRateLimited409At(timeStr || 'agora');
        setSyncFeedback({
          tone: 'warning',
          title: `Já atualizado recentemente — última sincronização às ${timeStr || 'poucos minutos'}`,
          detail: 'A Pluggy limita atualizações manuais consecutivas na mesma janela.',
        });
        return;
      }

      triggerSingleMascotJump();
      setSyncFeedback({
        tone: 'success',
        title: 'Dados atualizados',
        detail: `Atualizado às ${formatPtBrTimeOnly(data.lastUpdatedAt) || 'agora'}`,
      });
    } catch (err: any) {
      setSyncFeedback({
        tone: 'error',
        title: 'Falha na sincronização',
        detail: err?.message || 'Erro de rede ao atualizar dados da Pluggy.',
      });
    } finally {
      setSyncingTarget(null);
    }
  };

  const handleLinkUuid = async (e: React.FormEvent, slot: 'user' | 'partner') => {
    e.preventDefault();
    const cleaned = uuidInput.trim();
    if (!UUID_REGEX.test(cleaned)) {
      setSyncFeedback({
        tone: 'warning',
        title: 'Item ID inválido',
        detail: 'Informe um UUID válido da Pluggy.',
      });
      return;
    }

    setSyncingTarget(slot);
    setRateLimited409At(null);

    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/pluggy/sync-item', {
        method: 'POST',
        headers,
        body: JSON.stringify({ itemId: cleaned, owner: slot, forceRefresh: true }),
      });
      const data = await res.json();
      await fetchWorkspace();

      if (data.missingCredentials) {
        setPluggyCredentialsActive(false);
        setShowMissingCredHint(true);
        setSyncFeedback(null);
        return;
      }

      if (!res.ok) {
        setSyncFeedback({
          tone: 'error',
          title: 'Não foi possível vincular este item',
          detail: data.error || 'Verifique se o Item ID pertence à sua conta Pluggy.',
        });
        return;
      }

      setUuidInput('');
      setExpandedManageSlot(null);

      if (data.needsReconnect && data.reconnectItem) {
        await openPluggyConnect(slot, data.reconnectItem.itemId);
        return;
      }

      if (data.rateLimited409) {
        const timeStr = formatPtBrTimeOnly(data.lastUpdatedAt);
        setRateLimited409At(timeStr || 'agora');
        setSyncFeedback({
          tone: 'warning',
          title: `Já atualizado recentemente — última sincronização às ${timeStr || 'agora'}`,
        });
        return;
      }

      triggerSingleMascotJump();
      setSyncFeedback({
        tone: 'success',
        title: 'Conta vinculada',
        detail: `Atualizado às ${formatPtBrTimeOnly(data.lastUpdatedAt) || 'agora'}`,
      });
    } catch (err: any) {
      setSyncFeedback({
        tone: 'error',
        title: 'Erro ao vincular Item ID',
        detail: err?.message || 'Falha de comunicação com o servidor.',
      });
    } finally {
      setSyncingTarget(null);
    }
  };

  const handleDisconnectSlot = async (slot: 'user' | 'partner') => {
    setDisconnectingSlot(slot);
    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/pluggy/disconnect', {
        method: 'POST',
        headers,
        body: JSON.stringify({ slot }),
      });
      if (!res.ok) throw new Error('Falha ao desconectar conta.');
      await fetchWorkspace();
      setExpandedManageSlot(null);
      setSyncFeedback({
        tone: 'info',
        title: 'Conta desconectada',
        detail: 'Você pode conectar novamente quando desejar.',
      });
    } catch (err: any) {
      setSyncFeedback({
        tone: 'error',
        title: 'Erro ao desconectar',
        detail: err?.message || 'Tente novamente em instantes.',
      });
    } finally {
      setDisconnectingSlot(null);
    }
  };

  // Subview mutation handlers
  const handleSyncPluggyInstitutionFromCards = async (
    _institutionName: string,
    itemId?: string
  ) => {
    if (itemId) {
      const matched = accountSlots.find((s) => s.itemId === itemId);
      await handleManualSync(matched?.slot || 'all');
      return;
    }
    await handleManualSync('all');
  };

  const handleCreateBill = async (payload: {
    title: string;
    amount: number;
    dueDay: number;
    category: 'house' | 'personal';
    isHousingCost: boolean;
    paidBy: 'user' | 'partner';
    isShared: boolean;
    iconType: string;
  }) => {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/bills', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await fetchWorkspace();
      triggerPushNotification('Conta adicionada', `${payload.title} · R$ ${formatBRL(payload.amount)}`);
    }
  };

  const handleToggleBillPaid = async (billId: number, nextPaid: boolean) => {
    setBills((prev) => prev.map((b) => (b.id === billId ? { ...b, isPaid: nextPaid } : b)));
    try {
      const headers = await buildAuthHeaders();
      await fetch(`/api/bills/${billId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ isPaid: nextPaid }),
      });
      await fetchWorkspace();
    } catch {
      await fetchWorkspace();
    }
  };

  const handleDeleteBill = async (billId: number) => {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/bills/${billId}`, { method: 'DELETE', headers });
    if (res.ok) {
      await fetchWorkspace();
    }
  };

  const handleUpdateProfile = async (payload: Partial<CoupleProfile>) => {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/profile', {
      method: 'PATCH',
      headers,
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await fetchWorkspace();
      triggerPushNotification('Configurações salvas', 'Renda e regras do casal atualizadas.');
    }
  };

  const handleSettlePix = async (settled: boolean) => {
    await handleUpdateProfile({ pixSettled: settled });
  };

  const handleCreateGoal = async (payload: {
    title: string;
    category: string;
    targetAmount: number;
    monthlyContribution: number;
    deadline: string;
  }) => {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/goals', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await fetchWorkspace();
      triggerSingleMascotJump();
      triggerPushNotification('Meta criada', payload.title);
    }
  };

  const handleContributeGoal = async (goalId: number, amount: number) => {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/goals', {
      method: 'POST',
      headers,
      body: JSON.stringify({ goalId, addAmount: amount }),
    });
    if (res.ok) {
      await fetchWorkspace();
      triggerSingleMascotJump();
      triggerPushNotification('Aporte registrado', `+ R$ ${formatBRL(amount)} na meta`);
    }
  };

  const handleApplySavingsSuggestion = (suggestion: CostReductionSuggestion) => {
    triggerPushNotification(
      'Plano de economia aplicado',
      `${suggestion.title}: +R$ ${formatBRL(suggestion.potentialMonthlySavings)}/mês`
    );
  };

  const handleExportLedgerCsv = () => {
    const header = 'Data,Pessoa,Conta,Categoria,Descrição,Tipo,Valor\n';
    const rows = filteredLedgerTransactions
      .map((tx) => {
        const isCredit = tx.type === 'CREDIT' || isIncomeTransaction(tx);
        const ownerLabel =
          (tx.owner || 'user') === 'partner'
            ? profile.partnerName.split(' ')[0] || 'Larissa'
            : profile.displayName.split(' ')[0] || 'Alan';
        const val = isCredit ? Math.abs(tx.amount) : -Math.abs(tx.amount);
        return [
          tx.date,
          ownerLabel,
          `"${(tx.accountName || '').replace(/"/g, '""')}"`,
          `"${(tx.category || '').replace(/"/g, '""')}"`,
          `"${cleanTxDescription(tx.description).replace(/"/g, '""')}"`,
          isCredit ? 'Entrada' : 'Saída',
          val.toFixed(2),
        ].join(',');
      })
      .join('\n');

    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tapioca-pay-extrato-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleGoogleLogin = async () => {
    try {
      const res = await googleSignIn();
      if (res) {
        setIsAuthenticated(true);
        setUserEmail(res.user.email);
        await fetchWorkspace();
      }
    } catch {
      // Ignore popup cancellation
    }
  };

  const firstName = (profile.displayName || 'Alan').split(' ')[0];
  const syncTimeLabel = formatPtBrTimeOnly(latestSyncIso);
  const dashboardTopTransactions = allRealTransactions.slice(0, 5);
  const visibleLedgerRows = filteredLedgerTransactions.slice(0, visibleLimit);

  // Initial splash screen using official 3D logo
  if (isInitialLoading) {
    return (
      <div className="min-h-screen ataski-backdrop flex flex-col items-center justify-center px-6">
        <div className="w-full max-w-sm flex flex-col items-center text-center gap-6">
          <img
            src="/assets/aistudio/Logo_3D_Tapioca_Pay_com_Mascote_8e2240d8.png"
            alt="Tapioca Pay"
            className="w-56 h-auto object-contain"
          />
          <div className="w-full space-y-3">
            <div className="h-4 w-40 mx-auto rounded-full skeleton-cream" />
            <div className="h-14 w-full rounded-3xl skeleton-cream" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen ataski-backdrop text-slate-900 dark:text-[#F4F7FB] pb-28">
        {/* Pluggy Connect Modal Widget (new link or updateItem for credentials/MFA) */}
        {connectToken && (
          <PluggyConnect
            connectToken={connectToken}
            updateItem={connectUpdateItemId || undefined}
            language="pt"
            theme={darkMode ? 'dark' : 'light'}
            onSuccess={handlePluggyConnectSuccess}
            onError={(err) => {
              setConnectToken(null);
              setConnectUpdateItemId(null);
              setSyncFeedback({
                tone: 'warning',
                title: 'Conexão não concluída',
                detail: err?.message || 'Você pode tentar conectar novamente quando preferir.',
              });
            }}
            onClose={() => {
              setConnectToken(null);
              setConnectUpdateItemId(null);
            }}
          />
        )}

        {/* TOP BAR — Clean glass header with small Tapioca mascot */}
        <header className="sticky top-0 z-30 border-b border-slate-200/70 dark:border-white/[0.1] bg-white/75 dark:bg-[#070B19]/70 backdrop-blur-xl">
          <div className="w-[min(1160px,calc(100%-32px))] md:w-[min(1160px,calc(100%-48px))] mx-auto min-h-[64px] py-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {activeSection !== 'overview' && (
                <button
                  type="button"
                  onClick={() => setActiveSection('overview')}
                  aria-label="Voltar ao painel principal"
                  className="min-h-[42px] px-3 rounded-full border border-slate-200 dark:border-white/[0.14] bg-white/70 dark:bg-white/[0.06] text-slate-900 dark:text-[#F4F7FB] hover:bg-slate-100 dark:hover:bg-white/[0.12] inline-flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Início</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setActiveSection('overview')}
                className="flex items-center gap-2.5 min-w-0 cursor-pointer text-left rounded-full py-0.5 pr-2"
                aria-label="Tapioca Pay — Início"
              >
                <motion.img
                  key={mascotJumpKey}
                  initial={mascotJumpKey > 0 ? { y: 0 } : false}
                  animate={mascotJumpKey > 0 ? { y: [0, -8, 0] } : { y: 0 }}
                  transition={{ duration: 0.45, ease: EDITORIAL_EASE }}
                  src={
                    mascotJumpKey > 0 && syncFeedback?.tone === 'success'
                      ? '/assets/aistudio/Mascote_Tapioca_Fofinho_Saltitante_0e9d3113.png'
                      : '/assets/aistudio/Mascote_Tapioca_Sorridente_e049c6ad.png'
                  }
                  alt="Mascote Tapioca Pay"
                  className="w-9 h-9 object-contain shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-base sm:text-lg font-extrabold tracking-[-0.03em] leading-none whitespace-nowrap">
                    <span className="text-slate-900 dark:text-white">Tapioca </span>
                    <span className="text-[#4F8A0C] dark:text-[#8CE02C]">pay</span>
                  </div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-[#98A6C7] mt-0.5 truncate">
                    Oi, {firstName}
                  </div>
                </div>
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Honest Sync Chip */}
              <div
                className={`hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium backdrop-blur-md ${
                  syncingTarget !== null
                    ? 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-400/30 text-indigo-700 dark:text-indigo-200'
                    : rateLimited409At
                      ? 'bg-amber-50 dark:bg-amber-400/10 border-amber-300 dark:border-amber-400/30 text-amber-800 dark:text-amber-200'
                      : 'bg-white/75 dark:bg-white/[0.06] border-slate-200 dark:border-white/[0.12] text-slate-600 dark:text-[#98A6C7]'
                }`}
              >
                {syncingTarget !== null ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0 text-[#8CE02C]" />
                    <span>Sincronizando…</span>
                  </>
                ) : rateLimited409At ? (
                  <>
                    <Clock className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                    <span className="font-mono-num">Já atualizado ({rateLimited409At})</span>
                  </>
                ) : syncTimeLabel ? (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-[#8CE02C]" />
                    <span className="font-mono-num">Atualizado às {syncTimeLabel}</span>
                  </>
                ) : (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-[#818CF8]" />
                    <span>{connectedSlots.length}/2 contas</span>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsCommandPaletteOpen(true)}
                title="Busca rápida (⌘K)"
                aria-label="Busca rápida"
                className="w-10 h-10 rounded-full border border-slate-200 dark:border-white/[0.12] bg-white/75 dark:bg-white/[0.06] hover:bg-slate-100 dark:hover:bg-white/[0.12] text-slate-700 dark:text-[#F4F7FB] flex items-center justify-center cursor-pointer"
              >
                <Search className="w-4 h-4" strokeWidth={1.8} />
              </button>

              <button
                type="button"
                onClick={() => setDarkMode((prev) => !prev)}
                title={darkMode ? 'Tema Claro' : 'Tema Escuro'}
                aria-label={darkMode ? 'Ativar tema claro' : 'Ativar tema escuro'}
                className="w-10 h-10 rounded-full border border-slate-200 dark:border-white/[0.12] bg-white/75 dark:bg-white/[0.06] hover:bg-slate-100 dark:hover:bg-white/[0.12] text-slate-700 dark:text-[#F4F7FB] flex items-center justify-center cursor-pointer"
              >
                {darkMode ? (
                  <Sun className="w-4 h-4 text-[#8CE02C]" strokeWidth={1.8} />
                ) : (
                  <Moon className="w-4 h-4" strokeWidth={1.8} />
                )}
              </button>

              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={logout}
                  title={`Sair (${userEmail || 'Conta Google'})`}
                  aria-label="Sair da conta Google"
                  className="w-10 h-10 rounded-full border border-slate-200 dark:border-white/[0.12] bg-white/75 dark:bg-white/[0.06] hover:bg-slate-100 dark:hover:bg-white/[0.12] text-slate-700 dark:text-[#F4F7FB] flex items-center justify-center cursor-pointer"
                >
                  <LogOut className="w-4 h-4" strokeWidth={1.8} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  className="hidden sm:inline-flex h-10 px-4 rounded-full border border-slate-200 dark:border-white/[0.12] bg-white/75 dark:bg-white/[0.06] hover:bg-slate-100 dark:hover:bg-white/[0.12] text-xs font-bold text-slate-800 dark:text-[#F4F7FB] items-center cursor-pointer whitespace-nowrap"
                >
                  Entrar
                </button>
              )}
            </div>
          </div>
        </header>

        {/* MAIN VIEWPORT */}
        <main className="w-[min(1160px,calc(100%-32px))] md:w-[min(1160px,calc(100%-48px))] mx-auto pt-6 sm:pt-8 space-y-7 sm:space-y-8">
          {/* Non-blocking Toast Notice for subview actions */}
          <AnimatePresence initial={false}>
            {toastNotice && (
              <motion.div
                key="toast-notice"
                role="status"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease: EDITORIAL_EASE } }}
                exit={{ opacity: 0, y: -6, transition: { duration: 0.15 } }}
                className="glass-card rounded-2xl border border-slate-200 dark:border-white/[0.14] bg-white/85 dark:bg-white/[0.08] px-4 py-3 flex items-center justify-between gap-3 text-sm"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-[#4F8A0C] dark:text-[#8CE02C] shrink-0" />
                  <span className="font-bold">{toastNotice.title}</span>
                  <span className="text-slate-500 dark:text-[#98A6C7] truncate">
                    {toastNotice.body}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setToastNotice(null)}
                  className="p-1.5 opacity-60 hover:opacity-100 cursor-pointer"
                  aria-label="Fechar notificação"
                >
                  <X className="w-4 h-4" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Non-blocking Sync Feedback (no giant red banner for missing credentials) */}
          <AnimatePresence initial={false}>
            {syncFeedback && (
              <motion.div
                key="sync-feedback"
                role="status"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease: EDITORIAL_EASE } }}
                exit={{ opacity: 0, y: -6, transition: { duration: 0.15 } }}
                className={`glass-card rounded-2xl border px-4 py-3 flex items-start justify-between gap-3 text-sm ${
                  syncFeedback.tone === 'error'
                    ? 'border-red-300 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/10'
                    : syncFeedback.tone === 'warning'
                      ? 'border-amber-300 dark:border-amber-400/30 bg-amber-50/90 dark:bg-amber-400/10'
                      : 'border-slate-200 dark:border-white/[0.14] bg-white/85 dark:bg-white/[0.07]'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {syncFeedback.tone === 'error' ? (
                    <AlertCircle className="w-4 h-4 mt-1 shrink-0 text-red-500 dark:text-red-400" />
                  ) : syncFeedback.tone === 'warning' ? (
                    <Clock className="w-4 h-4 mt-1 shrink-0 text-amber-500 dark:text-amber-300" />
                  ) : syncFeedback.tone === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 mt-1 shrink-0 text-[#4F8A0C] dark:text-[#8CE02C]" />
                  ) : (
                    <RefreshCw className="w-4 h-4 mt-1 shrink-0 text-indigo-400 animate-spin" />
                  )}
                  <div className="min-w-0">
                    <div className="font-bold">{syncFeedback.title}</div>
                    {syncFeedback.detail && (
                      <div className="text-xs text-slate-600 dark:text-[#98A6C7] mt-0.5">
                        {syncFeedback.detail}
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSyncFeedback(null)}
                  aria-label="Fechar aviso"
                  className="p-1.5 opacity-60 hover:opacity-100 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Subview Breadcrumb Header */}
          {activeSection !== 'overview' && (
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-white/[0.1]">
              <div className="space-y-1">
                <SectionEyebrow
                  code={SECTION_LABELS[activeSection].code}
                  label={SECTION_LABELS[activeSection].title}
                />
                <h1 className="font-editorial text-2xl sm:text-3xl text-slate-900 dark:text-white">
                  {SECTION_LABELS[activeSection].title}
                </h1>
              </div>

              <div className="flex items-center gap-2">
                {activeSection === 'ledger' && (
                  <button
                    type="button"
                    onClick={handleExportLedgerCsv}
                    className="h-10 px-4 rounded-full border border-slate-200 dark:border-white/[0.14] bg-white/75 dark:bg-white/[0.06] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Exportar CSV</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setAddBillCategory('house');
                    setIsAddBillOpen(true);
                  }}
                  className="h-10 px-4 rounded-full bg-[#8CE02C] hover:bg-[#7AD020] text-[#0E2A12] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nova conta</span>
                </button>
              </div>
            </div>
          )}

          {/* ACTIVE VIEW */}
          <SlideViewTransition viewKey={activeSection}>
            {activeSection === 'overview' && (
              <div className="space-y-7 sm:space-y-8">
                {/* 01 · VISÃO GERAL — HERO GLASS BALANCE CARD (ATASK'I + TAPIOCA LIME) */}
                <motion.section
                  initial={{ opacity: 0, y: 8 }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.28, ease: EDITORIAL_EASE },
                  }}
                  className="glass-card relative overflow-hidden rounded-[28px] border border-slate-200/80 dark:border-white/[0.15] bg-white/85 dark:bg-gradient-to-br dark:from-indigo-500/[0.16] dark:via-white/[0.06] dark:to-blue-500/[0.12] backdrop-blur-2xl p-6 sm:p-8"
                >
                  <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                    <div className="space-y-3 min-w-0">
                      <SectionEyebrow code="01" label="VISÃO GERAL" />

                      <div className="text-xs font-medium text-slate-500 dark:text-[#98A6C7]">
                        Saldo total consolidado
                      </div>

                      <div className="text-[clamp(36px,6.5vw,56px)] font-extrabold tracking-[-0.04em] leading-[1.04] text-slate-900 dark:text-white break-words">
                        <NumberTicker value={totalConsolidatedBalance} prefix="R$" />
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm font-display-num tabular-nums text-slate-600 dark:text-[#98A6C7]">
                        <span>
                          Entradas{' '}
                          <strong className="text-[#4F8A0C] dark:text-[#8CE02C] font-bold">
                            + R$ {formatBRL(monthlyCashSummary.inflows)}
                          </strong>
                        </span>
                        <span aria-hidden="true" className="opacity-35">
                          ·
                        </span>
                        <span>
                          Saídas{' '}
                          <strong className="text-slate-900 dark:text-white font-bold">
                            − R$ {formatBRL(monthlyCashSummary.outflows)}
                          </strong>
                        </span>
                        <span aria-hidden="true" className="opacity-35">
                          ·
                        </span>
                        <span className="font-mono-num text-xs">
                          {syncTimeLabel
                            ? `Atualizado às ${syncTimeLabel}`
                            : `${connectedSlots.length} de 2 contas conectadas`}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col lg:items-end gap-2 shrink-0">
                      {!pluggyCredentialsActive ? (
                        <button
                          type="button"
                          onClick={() => openPluggyConnect('user')}
                          className="h-12 px-6 rounded-full bg-[#8CE02C] hover:bg-[#7AD020] text-[#0E2A12] text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer shadow-[0_10px_28px_-8px_rgba(140,224,44,0.45)]"
                        >
                          <Link2 className="w-4 h-4" />
                          <span>Conectar Pluggy</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleManualSync('all')}
                          disabled={syncingTarget !== null || Boolean(rateLimited409At)}
                          title={
                            rateLimited409At
                              ? `Já atualizado recentemente — última sincronização às ${rateLimited409At}`
                              : 'Atualizar dados via Open Finance'
                          }
                          className="h-12 px-6 rounded-full bg-[#8CE02C] hover:bg-[#7AD020] disabled:opacity-70 text-[#0E2A12] text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer shadow-[0_10px_28px_-8px_rgba(140,224,44,0.45)]"
                        >
                          <span>
                            {syncingTarget !== null
                              ? 'Sincronizando…'
                              : rateLimited409At
                                ? `Já atualizado às ${rateLimited409At}`
                                : 'Atualizar agora'}
                          </span>
                          <RefreshCw
                            className={`w-4 h-4 ${syncingTarget !== null ? 'animate-spin' : ''}`}
                            strokeWidth={2}
                          />
                        </button>
                      )}

                      <p className="text-[11px] text-slate-500 dark:text-[#98A6C7] lg:text-right max-w-xs">
                        Transações novas podem levar até 24h para aparecer no Open Finance.
                      </p>
                    </div>
                  </div>

                  {/* Thin non-blocking lime progress bar while syncing */}
                  {syncingTarget !== null && (
                    <motion.div
                      aria-hidden="true"
                      initial={{ scaleX: 0.15 }}
                      animate={{ scaleX: [0.15, 0.85, 0.45, 0.95] }}
                      transition={{ duration: 2.2, repeat: Infinity, ease: EDITORIAL_EASE }}
                      style={{ transformOrigin: 'left' }}
                      className="absolute bottom-0 inset-x-0 h-[3px] bg-[#8CE02C]"
                    />
                  )}
                </motion.section>

                {/* CLEAN EMPTY STATE WHEN PLUGGY CREDENTIALS ARE NOT CONFIGURED */}
                {(!pluggyCredentialsActive || showMissingCredHint) && connectedSlots.length === 0 && (
                  <section className="glass-card rounded-[24px] border border-slate-200/80 dark:border-white/[0.12] bg-white/80 dark:bg-white/[0.05] backdrop-blur-xl p-6 flex flex-col sm:flex-row items-center justify-between gap-5">
                    <div className="flex items-center gap-4 min-w-0">
                      <EmptyStateVaultIllustration className="w-16 h-16" />
                      <div className="space-y-1 min-w-0">
                        <h2 className="text-base font-bold text-slate-900 dark:text-white">
                          Conectar Pluggy Open Finance
                        </h2>
                        <p className="text-xs text-slate-600 dark:text-[#98A6C7] max-w-xl">
                          Adicione as variáveis <code className="font-mono-num">CLIENT_ID</code> e{' '}
                          <code className="font-mono-num">CLIENT_SECRET</code> nos Secrets do servidor para
                          liberar a conexão bancária automática de Alan e Larissa.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openPluggyConnect('user')}
                      className="h-11 px-5 rounded-full bg-[#8CE02C] hover:bg-[#7AD020] text-[#0E2A12] text-xs font-bold inline-flex items-center gap-2 shrink-0 cursor-pointer"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Conectar Pluggy</span>
                    </button>
                  </section>
                )}

                {/* 02 · CONTAS — ALAN E LARISSA (CARDS DE VIDRO IGUAIS) */}
                <section aria-labelledby="accounts-heading" className="space-y-3.5">
                  <div id="accounts-heading" className="flex flex-wrap items-center justify-between gap-2">
                    <SectionEyebrow code="02" label="CONTAS" />
                    <span className="text-xs text-slate-500 dark:text-[#98A6C7]">
                      Alan &amp; Larissa · Open Finance
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {accountSlots.map((slot, idx) => {
                      const isConnected = slot.status === 'connected' && Boolean(slot.itemId);
                      const isThisSyncing =
                        syncingTarget === slot.slot || (syncingTarget === 'all' && isConnected);
                      const isOpeningThis = openingConnectSlot === slot.slot;
                      const needsReconnect = Boolean(slot.needsReconnect);
                      const isManageOpen = expandedManageSlot === slot.slot;
                      const slotSyncTime = formatPtBrTimeOnly(slot.lastUpdatedAt || slot.lastSyncAt);

                      return (
                        <motion.article
                          key={slot.slot}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{
                            opacity: 1,
                            y: 0,
                            transition: { duration: 0.28, delay: idx * 0.04, ease: EDITORIAL_EASE },
                          }}
                          className="glass-card rounded-[24px] border border-slate-200/80 dark:border-white/[0.12] bg-white/85 dark:bg-white/[0.055] backdrop-blur-xl p-5 sm:p-6 flex flex-col justify-between gap-5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              <BankEmblem institution={slot.institutionName || slot.ownerName} />
                              <div className="min-w-0">
                                <div className="font-eyebrow text-[10px] text-slate-500 dark:text-[#98A6C7] truncate">
                                  {isConnected ? slot.institutionName : 'OPEN FINANCE'}
                                </div>
                                <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                                  {slot.ownerName}
                                </h3>
                              </div>
                            </div>

                            <div className="text-right ml-auto">
                              <div className="text-xl sm:text-2xl font-extrabold tracking-[-0.03em] text-slate-900 dark:text-white font-display-num tabular-nums break-words">
                                {isConnected ? (
                                  <NumberTicker value={slot.totalBalance} prefix="R$" />
                                ) : (
                                  <span className="text-slate-400 dark:text-white/30">R$ —</span>
                                )}
                              </div>
                              {isConnected &&
                              slot.creditInvoiceTotal &&
                              slot.creditInvoiceTotal > 0 ? (
                                <div className="text-xs font-mono-num text-slate-500 dark:text-[#98A6C7] mt-0.5">
                                  Fatura R$ {formatBRL(slot.creditInvoiceTotal)}
                                </div>
                              ) : null}
                            </div>
                          </div>

                          {isConnected && needsReconnect && (
                            <div className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-3 flex items-start gap-2.5 text-xs">
                              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                              <div className="text-slate-800 dark:text-[#F4F7FB]">
                                {slot.needsActionType === 'mfa'
                                  ? 'A instituição solicitou confirmação adicional (MFA).'
                                  : 'Credenciais expiradas. Reconecte pelo Pluggy Connect.'}
                              </div>
                            </div>
                          )}

                          <div className="pt-3 border-t border-slate-200/70 dark:border-white/[0.1] flex flex-wrap items-center justify-between gap-2">
                            {!isConnected ? (
                              <button
                                type="button"
                                onClick={() => openPluggyConnect(slot.slot)}
                                disabled={isOpeningThis}
                                className="min-h-[38px] px-4 rounded-full bg-[#8CE02C] hover:bg-[#7AD020] text-[#0E2A12] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                              >
                                <Link2 className="w-3.5 h-3.5" />
                                <span>{isOpeningThis ? 'Abrindo…' : 'Conectar Pluggy'}</span>
                              </button>
                            ) : needsReconnect ? (
                              <button
                                type="button"
                                onClick={() => openPluggyConnect(slot.slot, slot.itemId)}
                                disabled={isOpeningThis}
                                className="min-h-[38px] px-4 rounded-full bg-amber-400 hover:bg-amber-300 text-[#0E2A12] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                <span>{isOpeningThis ? 'Abrindo…' : 'Reconectar'}</span>
                              </button>
                            ) : (
                              <span className="text-xs text-slate-500 dark:text-[#98A6C7] font-mono-num">
                                {isThisSyncing
                                  ? 'Sincronizando…'
                                  : slotSyncTime
                                    ? `Atualizado às ${slotSyncTime}`
                                    : 'Conectada'}
                              </span>
                            )}

                            <div className="flex items-center gap-2 ml-auto">
                              {isConnected && !needsReconnect && (
                                <button
                                  type="button"
                                  onClick={() => handleManualSync(slot.slot)}
                                  disabled={syncingTarget !== null}
                                  className="min-h-[34px] px-3 rounded-full bg-slate-900 dark:bg-white/[0.1] hover:bg-slate-800 dark:hover:bg-white/[0.16] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                                >
                                  <RefreshCw
                                    className={`w-3 h-3 text-[#8CE02C] ${
                                      isThisSyncing ? 'animate-spin' : ''
                                    }`}
                                  />
                                  <span>{isThisSyncing ? 'Atualizando…' : 'Atualizar'}</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  setExpandedManageSlot(isManageOpen ? null : slot.slot);
                                  setUuidInput('');
                                }}
                                className="min-h-[34px] px-3 rounded-full border border-slate-200 dark:border-white/[0.12] text-xs font-semibold text-slate-600 dark:text-[#98A6C7] hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
                              >
                                <span>Gerenciar</span>
                                {isManageOpen ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </div>

                          <AnimatePresence initial={false}>
                            {isManageOpen && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                className="overflow-hidden"
                              >
                                <div className="pt-3 border-t border-slate-200/70 dark:border-white/[0.1] space-y-3">
                                  <form
                                    onSubmit={(e) => handleLinkUuid(e, slot.slot)}
                                    className="flex items-center gap-2"
                                  >
                                    <input
                                      type="text"
                                      value={uuidInput}
                                      onChange={(e) => setUuidInput(e.target.value)}
                                      placeholder="Vincular Item ID (UUID Pluggy)"
                                      className="flex-1 min-w-0 h-9 px-3 rounded-xl border border-slate-200 dark:border-white/[0.14] bg-white/80 dark:bg-black/25 text-xs font-mono-num text-slate-900 dark:text-white placeholder:text-slate-400"
                                    />
                                    <button
                                      type="submit"
                                      disabled={syncingTarget !== null}
                                      className="h-9 px-4 rounded-full bg-[#8CE02C] text-[#0E2A12] text-xs font-bold shrink-0 cursor-pointer disabled:opacity-60"
                                    >
                                      Salvar
                                    </button>
                                  </form>

                                  {isConnected && (
                                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#98A6C7]">
                                      <span className="font-mono-num truncate pr-2">
                                        itemId: {slot.itemId}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleDisconnectSlot(slot.slot)}
                                        disabled={disconnectingSlot === slot.slot}
                                        className="text-red-500 dark:text-red-400 hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer font-semibold"
                                      >
                                        <Unlink className="w-3 h-3" />
                                        <span>
                                          {disconnectingSlot === slot.slot
                                            ? 'Removendo…'
                                            : 'Desconectar'}
                                        </span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </motion.article>
                      );
                    })}
                  </div>
                </section>

                {/* 03 · FERRAMENTAS — GRADE DE ÍCONES DE VIDRO (TODAS AS FUNÇÕES) */}
                <section aria-labelledby="tools-heading" className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <SectionEyebrow code="03" label="FERRAMENTAS" />
                    <span className="text-xs text-slate-500 dark:text-[#98A6C7]">
                      Todas as funções do app
                    </span>
                  </div>

                  <div
                    id="tools-heading"
                    className="glass-card rounded-[24px] border border-slate-200/80 dark:border-white/[0.12] bg-white/85 dark:bg-white/[0.055] backdrop-blur-xl p-4 sm:p-6"
                  >
                    <div className="grid grid-cols-4 lg:grid-cols-6 gap-y-4 gap-x-2">
                      {DASHBOARD_ICON_GRID.map((tool) => {
                        const Icon = tool.icon;
                        const isActive =
                          tool.id !== 'copilot' && activeSection === tool.id;
                        return (
                          <button
                            key={tool.id}
                            type="button"
                            onClick={() => {
                              if (tool.id === 'copilot') {
                                setIsVoiceOpen(true);
                              } else {
                                setActiveSection(tool.id);
                              }
                            }}
                            className="group min-h-[48px] flex flex-col items-center justify-start gap-2 p-1.5 rounded-2xl cursor-pointer"
                          >
                            <span
                              className={`w-12 h-12 rounded-2xl flex items-center justify-center border transition-all ${
                                isActive
                                  ? 'bg-[#8CE02C] border-[#8CE02C] text-[#0E2A12]'
                                  : 'bg-slate-100/90 dark:bg-white/[0.07] border-slate-200/70 dark:border-white/[0.12] text-slate-700 dark:text-[#F4F7FB] group-hover:bg-[#8CE02C] group-hover:border-[#8CE02C] group-hover:text-[#0E2A12]'
                              }`}
                            >
                              <Icon className="w-5 h-5" strokeWidth={1.8} />
                            </span>
                            <span className="text-[11px] sm:text-xs font-semibold leading-tight text-slate-700 dark:text-[#E2E8F0] text-center">
                              {tool.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>

                {/* 04 · MOVIMENTAÇÕES — ÚLTIMAS 5 REAIS */}
                <section aria-labelledby="transactions-heading" className="space-y-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <SectionEyebrow code="04" label="MOVIMENTAÇÕES" />
                    <button
                      type="button"
                      onClick={() => setActiveSection('ledger')}
                      className="text-xs font-bold text-[#4F8A0C] dark:text-[#8CE02C] hover:underline inline-flex items-center gap-1 cursor-pointer min-h-[32px] px-2"
                    >
                      <span>Ver todas</span>
                      <span aria-hidden="true">→</span>
                    </button>
                  </div>

                  <div
                    id="transactions-heading"
                    className="glass-card rounded-[24px] border border-slate-200/80 dark:border-white/[0.12] bg-white/85 dark:bg-white/[0.055] backdrop-blur-xl overflow-hidden"
                  >
                    {dashboardTopTransactions.length === 0 ? (
                      <div className="px-6 py-10 text-center flex flex-col items-center gap-3">
                        <EmptyStateVaultIllustration className="w-16 h-16" />
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          Nada por aqui ainda
                        </p>
                        <p className="text-xs text-slate-500 dark:text-[#98A6C7] max-w-md">
                          {latestSyncIso
                            ? `Última sincronização em ${formatPtBrTimestamp(latestSyncIso)}. Transações novas podem levar até 24h no Open Finance.`
                            : 'Conecte sua conta Pluggy para acompanhar as movimentações reais do casal.'}
                        </p>
                        {connectedSlots.length === 0 && (
                          <button
                            type="button"
                            onClick={() => openPluggyConnect('user')}
                            className="mt-1 h-10 px-5 rounded-full bg-[#8CE02C] hover:bg-[#7AD020] text-[#0E2A12] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            <span>Conectar Pluggy</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-200/70 dark:divide-white/[0.08]">
                        {dashboardTopTransactions.map((tx, idx) => {
                          const isCredit = tx.type === 'CREDIT' || isIncomeTransaction(tx);
                          const ownerShort =
                            (tx.owner || 'user') === 'partner'
                              ? profile.partnerName.split(' ')[0] || 'Larissa'
                              : profile.displayName.split(' ')[0] || 'Alan';

                          return (
                            <motion.div
                              key={tx.id}
                              initial={{ opacity: 0, y: 4 }}
                              animate={{
                                opacity: 1,
                                y: 0,
                                transition: {
                                  duration: 0.24,
                                  delay: idx * 0.03,
                                  ease: EDITORIAL_EASE,
                                },
                              }}
                              className="px-5 sm:px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-white/[0.04] transition-colors"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  aria-hidden="true"
                                  className="w-9 h-9 rounded-2xl bg-slate-100 dark:bg-white/[0.07] border border-slate-200/60 dark:border-white/[0.1] flex items-center justify-center shrink-0"
                                >
                                  {isCredit ? (
                                    <ArrowDownLeft className="w-4 h-4 text-[#4F8A0C] dark:text-[#8CE02C]" />
                                  ) : (
                                    <ArrowUpRight className="w-4 h-4 text-indigo-500 dark:text-indigo-300" />
                                  )}
                                </span>

                                <div className="min-w-0">
                                  <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                    {cleanTxDescription(tx.description)}
                                  </div>
                                  <div className="text-xs text-slate-500 dark:text-[#98A6C7] flex flex-wrap items-center gap-x-1.5">
                                    <span className="font-mono-num">{formatShortDate(tx.date)}</span>
                                    <span aria-hidden="true">·</span>
                                    <span className="truncate">{tx.accountName}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{ownerShort}</span>
                                  </div>
                                </div>
                              </div>

                              <div
                                className={`text-sm sm:text-base font-bold font-display-num tabular-nums text-right shrink-0 ${
                                  isCredit
                                    ? 'text-[#4F8A0C] dark:text-[#8CE02C]'
                                    : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {isCredit ? '+ ' : '− '}R$ {formatBRL(Math.abs(tx.amount))}
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>

                {/* FECHAMENTO — UMA LINHA */}
                {closingSummary && (
                  <footer className="glass-card rounded-2xl border border-slate-200/70 dark:border-white/[0.1] bg-white/70 dark:bg-white/[0.04] px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
                    <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-[#98A6C7]">
                      <span className="w-2 h-2 rounded-full bg-[#8CE02C] shrink-0" aria-hidden="true" />
                      <span className="font-bold text-slate-900 dark:text-white">
                        {closingSummary.label}:
                      </span>
                      <span>{closingSummary.text}</span>
                      <span className="font-display-num tabular-nums font-bold text-[#4F8A0C] dark:text-[#8CE02C]">
                        (R$ {formatBRL(closingSummary.amount)})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSection(closingSummary.targetSection)}
                      className="text-xs font-bold text-[#4F8A0C] dark:text-[#8CE02C] hover:underline cursor-pointer"
                    >
                      {closingSummary.actionLabel} →
                    </button>
                  </footer>
                )}
              </div>
            )}

            {/* EXTRATO COMPLETO */}
            {activeSection === 'ledger' && (
              <section className="glass-card rounded-[24px] border border-slate-200/80 dark:border-white/[0.12] bg-white/85 dark:bg-white/[0.055] backdrop-blur-xl overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-slate-200/70 dark:border-white/[0.1] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="text-xs text-slate-500 dark:text-[#98A6C7]">
                    {filteredLedgerTransactions.length}{' '}
                    {filteredLedgerTransactions.length === 1
                      ? 'movimentação real'
                      : 'movimentações reais'}{' '}
                    via Pluggy Open Finance
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <div
                      role="group"
                      aria-label="Filtrar por pessoa"
                      className="inline-flex p-1 rounded-full bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/[0.12]"
                    >
                      {(
                        [
                          { id: 'all', label: 'Casal' },
                          { id: 'user', label: profile.displayName.split(' ')[0] || 'Alan' },
                          { id: 'partner', label: profile.partnerName.split(' ')[0] || 'Larissa' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setOwnerFilter(opt.id);
                            setVisibleLimit(30);
                          }}
                          className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                            ownerFilter === opt.id
                              ? 'bg-[#8CE02C] text-[#0E2A12]'
                              : 'text-slate-600 dark:text-[#98A6C7]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div
                      role="group"
                      aria-label="Filtrar por tipo"
                      className="inline-flex p-1 rounded-full bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/[0.12]"
                    >
                      {(
                        [
                          { id: 'all', label: 'Tudo' },
                          { id: 'inflow', label: 'Entradas' },
                          { id: 'outflow', label: 'Saídas' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setTxTypeFilter(opt.id);
                            setVisibleLimit(30);
                          }}
                          className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                            txTypeFilter === opt.id
                              ? 'bg-[#8CE02C] text-[#0E2A12]'
                              : 'text-slate-600 dark:text-[#98A6C7]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative flex-1 sm:w-56">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setVisibleLimit(30);
                        }}
                        placeholder="Buscar lançamento..."
                        aria-label="Buscar movimentações"
                        className="w-full h-9 pl-9 pr-3 rounded-full border border-slate-200 dark:border-white/[0.14] bg-white/80 dark:bg-black/25 text-xs text-slate-900 dark:text-white placeholder:text-slate-400"
                      />
                    </div>
                  </div>
                </div>

                {visibleLedgerRows.length === 0 ? (
                  <div className="px-6 py-12 text-center flex flex-col items-center gap-3">
                    <EmptyStateVaultIllustration className="w-16 h-16" />
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      Nada por aqui ainda
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#98A6C7]">
                      Nenhuma movimentação encontrada para os filtros atuais.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="divide-y divide-slate-200/70 dark:divide-white/[0.08]">
                      {visibleLedgerRows.map((tx) => {
                        const isCredit = tx.type === 'CREDIT' || isIncomeTransaction(tx);
                        const ownerShort =
                          (tx.owner || 'user') === 'partner'
                            ? profile.partnerName.split(' ')[0] || 'Larissa'
                            : profile.displayName.split(' ')[0] || 'Alan';

                        return (
                          <div
                            key={tx.id}
                            className="px-5 sm:px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-white/[0.04] transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                aria-hidden="true"
                                className="w-9 h-9 rounded-2xl bg-slate-100 dark:bg-white/[0.07] border border-slate-200/60 dark:border-white/[0.1] flex items-center justify-center shrink-0"
                              >
                                {isCredit ? (
                                  <ArrowDownLeft className="w-4 h-4 text-[#4F8A0C] dark:text-[#8CE02C]" />
                                ) : (
                                  <ArrowUpRight className="w-4 h-4 text-indigo-500 dark:text-indigo-300" />
                                )}
                              </span>
                              <div className="min-w-0">
                                <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                  {cleanTxDescription(tx.description)}
                                </div>
                                <div className="text-xs text-slate-500 dark:text-[#98A6C7] flex flex-wrap items-center gap-x-1.5">
                                  <span className="font-mono-num">{formatShortDate(tx.date)}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{tx.accountName}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{tx.category}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{ownerShort}</span>
                                </div>
                              </div>
                            </div>

                            <div
                              className={`text-sm sm:text-base font-bold font-display-num tabular-nums text-right shrink-0 ${
                                isCredit
                                  ? 'text-[#4F8A0C] dark:text-[#8CE02C]'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {isCredit ? '+ ' : '− '}R$ {formatBRL(Math.abs(tx.amount))}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {filteredLedgerTransactions.length > visibleLimit && (
                      <div className="px-6 py-4 border-t border-slate-200/70 dark:border-white/[0.08] text-center">
                        <button
                          type="button"
                          onClick={() => setVisibleLimit((prev) => prev + 30)}
                          className="h-10 px-5 rounded-full border border-slate-200 dark:border-white/[0.14] text-xs font-bold text-[#4F8A0C] dark:text-[#8CE02C] hover:bg-white/10 cursor-pointer"
                        >
                          Mostrar mais ({filteredLedgerTransactions.length - visibleLimit} restantes)
                        </button>
                      </div>
                    )}
                  </>
                )}
              </section>
            )}

            {/* GRÁFICOS, FLUXO, SIMULAÇÕES & ALERTAS */}
            {(activeSection === 'cashflow' ||
              activeSection === 'flow' ||
              activeSection === 'simulate' ||
              activeSection === 'alerts') && (
              <CashFlowReportsView
                profile={profile}
                bills={bills}
                transactions={transactions}
                budgetAlerts={budgetAlerts}
                initialTab={
                  activeSection === 'alerts'
                    ? 'alerts'
                    : activeSection === 'flow' || activeSection === 'simulate'
                      ? 'spreadsheet'
                      : 'charts'
                }
                onApplySavingsSuggestion={handleApplySavingsSuggestion}
                onTriggerPushNotification={triggerPushNotification}
              />
            )}

            {/* VISÃO DO CASAL (ALAN × LARISSA) */}
            {activeSection === 'couple' && (
              <OverviewView
                profile={profile}
                pluggyConnections={accountSlots}
                bills={bills}
                creditCards={creditCards}
                transactions={transactions}
                savingsGoals={savingsGoals}
                onToggleBillPaid={handleToggleBillPaid}
                onSettlePix={handleSettlePix}
                onEditSalaryClick={() => setActiveSection('income')}
                onOpenInvoiceModal={(card) => setSelectedInvoiceCard(card)}
                onOpenAddBillModal={(cat) => {
                  setAddBillCategory(cat || 'house');
                  setIsAddBillOpen(true);
                }}
                onNavigateToCards={() => setActiveSection('cards')}
                onNavigateSection={(sec) => setActiveSection(sec)}
                onQuickSyncPluggy={() => handleManualSync('all')}
                onOpenCopilot={() => setIsVoiceOpen(true)}
              />
            )}

            {/* CARTÕES & OPEN FINANCE PLUGGY */}
            {activeSection === 'cards' && (
              <CardsPluggyView
                profile={profile}
                pluggyConnections={accountSlots}
                creditCards={creditCards}
                transactions={transactions}
                onSyncPluggyInstitution={handleSyncPluggyInstitutionFromCards}
                onDisconnectSlot={handleDisconnectSlot}
                onOpenInvoiceModal={(card) => setSelectedInvoiceCard(card)}
                onRefreshWorkspace={fetchWorkspace}
                clientUserId={userEmail || 'alanpires.contato@gmail.com'}
              />
            )}

            {/* CONTAS DA CASA & VENCIMENTOS */}
            {activeSection === 'house' && (
              <IncomeAndHouseSettingsView
                profile={profile}
                bills={bills}
                mode="house_bills"
                onUpdateProfile={handleUpdateProfile}
                onToggleBillPaid={handleToggleBillPaid}
                onSettlePix={handleSettlePix}
                onDeleteBill={handleDeleteBill}
                onOpenAddBillModal={(cat) => {
                  setAddBillCategory(cat || 'house');
                  setIsAddBillOpen(true);
                }}
              />
            )}

            {/* METAS DO CASAL */}
            {activeSection === 'savings' && (
              <SavingsGoalsView
                goals={savingsGoals}
                onCreateGoal={handleCreateGoal}
                onContributeGoal={handleContributeGoal}
              />
            )}

            {/* AJUSTES / RENDA & DIVISÃO */}
            {activeSection === 'income' && (
              <IncomeAndHouseSettingsView
                profile={profile}
                bills={bills}
                mode="income"
                onUpdateProfile={handleUpdateProfile}
                onToggleBillPaid={handleToggleBillPaid}
                onSettlePix={handleSettlePix}
                onDeleteBill={handleDeleteBill}
                onOpenAddBillModal={(cat) => {
                  setAddBillCategory(cat || 'house');
                  setIsAddBillOpen(true);
                }}
              />
            )}

            {/* GOOGLE WORKSPACE HUB */}
            {activeSection === 'workspace' && (
              <WorkspaceHubView
                profile={profile}
                bills={bills}
                isAuthenticated={isAuthenticated}
                onRequestGoogleSignIn={handleGoogleLogin}
              />
            )}
          </SlideViewTransition>
        </main>

        {/* FLOATING GLASS BOTTOM DOCK WITH CENTER + BUTTON (ATASK'I REFERENCE) */}
        <nav
          aria-label="Navegação inferior"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40"
        >
          <div className="flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-full bg-white/85 dark:bg-[#0D132E]/85 backdrop-blur-2xl border border-slate-200/80 dark:border-white/[0.16] shadow-[0_18px_42px_-12px_rgba(3,6,22,0.75)]">
            <button
              type="button"
              onClick={() => setActiveSection('overview')}
              aria-label="Início"
              aria-current={activeSection === 'overview' ? 'page' : undefined}
              className={`w-11 h-11 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                activeSection === 'overview'
                  ? 'bg-slate-900/10 dark:bg-white/[0.14] text-[#4F8A0C] dark:text-[#8CE02C]'
                  : 'text-slate-500 dark:text-[#98A6C7] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="w-5 h-5" strokeWidth={1.9} />
            </button>

            <button
              type="button"
              onClick={() => setActiveSection('cashflow')}
              aria-label="Gráficos"
              aria-current={activeSection === 'cashflow' ? 'page' : undefined}
              className={`w-11 h-11 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                activeSection === 'cashflow' || activeSection === 'flow' || activeSection === 'simulate'
                  ? 'bg-slate-900/10 dark:bg-white/[0.14] text-[#4F8A0C] dark:text-[#8CE02C]'
                  : 'text-slate-500 dark:text-[#98A6C7] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BarChart3 className="w-5 h-5" strokeWidth={1.9} />
            </button>

            {/* Center + Action Button */}
            <button
              type="button"
              onClick={() => {
                setAddBillCategory('house');
                setIsAddBillOpen(true);
              }}
              aria-label="Adicionar nova conta ou despesa"
              className="w-12 h-12 -my-1 mx-1 rounded-full bg-[#8CE02C] hover:bg-[#7AD020] text-[#0E2A12] flex items-center justify-center shadow-[0_10px_26px_-6px_rgba(140,224,44,0.55)] cursor-pointer"
            >
              <Plus className="w-6 h-6" strokeWidth={2.4} />
            </button>

            <button
              type="button"
              onClick={() => setActiveSection('cards')}
              aria-label="Cartões"
              aria-current={activeSection === 'cards' ? 'page' : undefined}
              className={`w-11 h-11 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                activeSection === 'cards'
                  ? 'bg-slate-900/10 dark:bg-white/[0.14] text-[#4F8A0C] dark:text-[#8CE02C]'
                  : 'text-slate-500 dark:text-[#98A6C7] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CreditCard className="w-5 h-5" strokeWidth={1.9} />
            </button>

            <button
              type="button"
              onClick={() => setActiveSection('couple')}
              aria-label="Casal"
              aria-current={activeSection === 'couple' ? 'page' : undefined}
              className={`w-11 h-11 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                activeSection === 'couple'
                  ? 'bg-slate-900/10 dark:bg-white/[0.14] text-[#4F8A0C] dark:text-[#8CE02C]'
                  : 'text-slate-500 dark:text-[#98A6C7] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Users className="w-5 h-5" strokeWidth={1.9} />
            </button>
          </div>
        </nav>

        {/* Preserved Interactive Modals & AI Copilot */}
        <AddBillModal
          isOpen={isAddBillOpen}
          defaultCategory={addBillCategory}
          partnerName={profile.partnerName || 'Larissa Ferraz'}
          onClose={() => setIsAddBillOpen(false)}
          onCreateBill={handleCreateBill}
        />

        <InvoiceModal
          card={selectedInvoiceCard}
          transactions={transactions}
          onClose={() => setSelectedInvoiceCard(null)}
        />

        <VoiceAssistantWidget
          isOpen={isVoiceOpen}
          onClose={() => setIsVoiceOpen(false)}
          profile={profile}
          bills={bills}
          onWorkspaceMutated={fetchWorkspace}
          onNavigateSection={(sec) => setActiveSection(sec)}
        />

        <CommandPaletteModal
          isOpen={isCommandPaletteOpen}
          onClose={() => setIsCommandPaletteOpen(false)}
          bills={bills}
          transactions={transactions}
          darkMode={darkMode}
          onToggleTheme={() => setDarkMode((prev) => !prev)}
          onNavigate={(sec) => setActiveSection(sec)}
          onOpenNewBill={() => {
            setAddBillCategory('house');
            setIsAddBillOpen(true);
          }}
          onOpenCopilot={() => setIsVoiceOpen(true)}
          onQuickSyncPluggy={() => handleManualSync('all')}
        />
      </div>
    </MotionConfig>
  );
}
