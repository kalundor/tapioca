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
  Info,
  LayoutGrid,
  BarChart3,
  CreditCard,
  Building2,
  PiggyBank,
  Wallet,
  Share2,
  Bot,
  Plus,
  Bell,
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
import type { CreditCardRecord } from './components/OverviewView';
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
  EDITORIAL_SPRING,
} from './components/MotionPrimitives';
import {
  BankEmblem,
  EmptyStateVaultIllustration,
} from './components/BrandAssets';

type AppSection =
  | 'overview'
  | 'cashflow'
  | 'cards'
  | 'house'
  | 'savings'
  | 'income'
  | 'workspace';

const NAV_ITEMS: ReadonlyArray<{
  id: AppSection;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Início · Visão Geral', shortLabel: 'Início', icon: LayoutGrid },
  { id: 'cashflow', label: 'Fluxo, Relatórios & CDI', shortLabel: 'Fluxo', icon: BarChart3 },
  { id: 'cards', label: 'Pluggy Open Finance & Cartões', shortLabel: 'Cartões', icon: CreditCard },
  { id: 'house', label: 'Casa & Rateio 50/50', shortLabel: 'Casa', icon: Building2 },
  { id: 'savings', label: 'Metas & Reservas CDB', shortLabel: 'Metas', icon: PiggyBank },
  { id: 'income', label: 'Renda & Regras do Casal', shortLabel: 'Renda', icon: Wallet },
  { id: 'workspace', label: 'Google Workspace Hub', shortLabel: 'Hub', icon: Share2 },
];

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type SyncFeedbackState = {
  tone: 'info' | 'success' | 'warning' | 'error';
  title: string;
  detail?: string;
  reconnectSlot?: 'user' | 'partner';
  reconnectItemId?: string;
} | null;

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
  const [syncingTarget, setSyncingTarget] = useState<'all' | 'user' | 'partner' | null>(null);
  const [syncFeedback, setSyncFeedback] = useState<SyncFeedbackState>(null);

  const [connectToken, setConnectToken] = useState<string | null>(null);
  const [connectSlot, setConnectSlot] = useState<'user' | 'partner'>('user');
  const [connectUpdateItemId, setConnectUpdateItemId] = useState<string | null>(null);
  const [openingConnectSlot, setOpeningConnectSlot] = useState<'user' | 'partner' | null>(null);

  // Secondary account options (manual UUID link / disconnect)
  const [expandedManageSlot, setExpandedManageSlot] = useState<'user' | 'partner' | null>(null);
  const [uuidInput, setUuidInput] = useState('');
  const [disconnectingSlot, setDisconnectingSlot] = useState<'user' | 'partner' | null>(null);

  // Ledger filters on main dashboard
  const [ownerFilter, setOwnerFilter] = useState<'all' | 'user' | 'partner'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(15);

  // Overlays & modals for subviews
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

  // Keyboard shortcut Cmd/Ctrl + K for Command Palette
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

  const fetchWorkspace = useCallback(async () => {
    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/workspace', { headers });
      if (!res.ok) return;
      const data = await res.json();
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
  }, []);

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

  // Normalize strictly to the 2 couple accounts (Alan & Larissa)
  const accountSlots: PluggyConnectionSlot[] = useMemo(() => {
    const userExisting = pluggyConnections.find((c) => c.slot === 'user');
    const partnerExisting = pluggyConnections.find((c) => c.slot === 'partner');

    return [
      userExisting || {
        slot: 'user',
        ownerName: profile.displayName || 'Alan Pires',
        roleLabel: 'Titular',
        itemId: null,
        institutionName: 'Nenhuma instituição conectada',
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
        institutionName: 'Nenhuma instituição conectada',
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

      if (!response.ok || !data.accessToken) {
        setSyncFeedback({
          tone: 'error',
          title: 'Não foi possível abrir o Pluggy Connect',
          detail:
            data.error ||
            'Verifique se CLIENT_ID e CLIENT_SECRET da Pluggy estão configurados no servidor.',
        });
        return;
      }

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
    setSyncFeedback({
      tone: 'info',
      title: 'Sincronizando...',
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
        setSyncFeedback({
          tone: 'error',
          title: 'Falha ao importar dados',
          detail: summary.error || 'Erro ao salvar os dados retornados pela Pluggy.',
        });
        return;
      }

      setSyncFeedback({
        tone: 'success',
        title: 'Conta conectada e atualizada',
        detail: `${summary.institutionName || 'Instituição'} · Última atualização: ${formatPtBrTimestamp(
          summary.lastUpdatedAt
        )}`,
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
    setSyncFeedback({
      tone: 'info',
      title: 'Sincronizando...',
      detail: 'Consultando a instituição via Open Finance (Pluggy).',
    });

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
        setSyncFeedback({
          tone: 'warning',
          title:
            rec.actionType === 'mfa'
              ? 'Verificação adicional (MFA) necessária'
              : 'Credenciais expiradas na instituição',
          detail: `${rec.institutionName || 'Conta'} precisa ser atualizada pelo Pluggy Connect.`,
          reconnectSlot: recSlot,
          reconnectItemId: rec.itemId,
        });
        await openPluggyConnect(recSlot, rec.itemId);
        return;
      }

      if (data.rateLimited409) {
        setSyncFeedback({
          tone: 'info',
          title: 'Já atualizado recentemente',
          detail: `Último sync em ${formatPtBrTimestamp(
            data.lastUpdatedAt
          )}. Aguarde antes de solicitar nova atualização manual.`,
        });
        return;
      }

      setSyncFeedback({
        tone: 'success',
        title: 'Dados atualizados',
        detail: `Última atualização: ${formatPtBrTimestamp(data.lastUpdatedAt)}`,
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
        tone: 'error',
        title: 'Item ID inválido',
        detail: 'Informe um UUID válido da Pluggy (ex: 7982b3e3-d73a-49f1-bc68-dbf48c8e55a6).',
      });
      return;
    }

    setSyncingTarget(slot);
    setSyncFeedback({
      tone: 'info',
      title: 'Sincronizando...',
      detail: 'Buscando contas e movimentações do Item ID informado.',
    });

    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/pluggy/sync-item', {
        method: 'POST',
        headers,
        body: JSON.stringify({ itemId: cleaned, owner: slot, forceRefresh: true }),
      });
      const data = await res.json();
      await fetchWorkspace();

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

      setSyncFeedback({
        tone: data.rateLimited409 ? 'info' : 'success',
        title: data.rateLimited409 ? 'Já atualizado recentemente' : 'Conta vinculada',
        detail: `Última atualização: ${formatPtBrTimestamp(data.lastUpdatedAt)}`,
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

  // Subview mutation handlers (preserved for all legacy screens)
  const handleSyncPluggyInstitutionFromCards = async (_institutionName: string, itemId?: string) => {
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
      triggerPushNotification('Aporte registrado', `+ R$ ${formatBRL(amount)} na reserva`);
    }
  };

  const handleApplySavingsSuggestion = (suggestion: CostReductionSuggestion) => {
    triggerPushNotification(
      'Plano de economia aplicado',
      `${suggestion.title}: potencial de +R$ ${formatBRL(suggestion.potentialMonthlySavings)}/mês`
    );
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

  // Real Pluggy transactions sorted newest first
  const realTransactions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return transactions
      .filter((tx) => tx.source === 'pluggy_live')
      .filter((tx) => {
        if (ownerFilter !== 'all' && (tx.owner || 'user') !== ownerFilter) return false;
        if (!query) return true;
        return (
          tx.description.toLowerCase().includes(query) ||
          tx.merchant.toLowerCase().includes(query) ||
          tx.accountName.toLowerCase().includes(query) ||
          tx.category.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, ownerFilter, searchQuery]);

  const visibleTransactions = realTransactions.slice(0, visibleLimit);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F7F2E6] dark:bg-[#07110B] text-[#0F3D22] dark:text-[#FBF6EA] pb-20 md:pb-12">
        {/* Pluggy Connect Widget (new connection or updateItem for credentials/MFA) */}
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
                tone: 'error',
                title: 'Erro no Pluggy Connect',
                detail: err?.message || 'Não foi possível concluir a autenticação bancária.',
              });
            }}
            onClose={() => {
              setConnectToken(null);
              setConnectUpdateItemId(null);
            }}
          />
        )}

        {/* Sticky Minimalist Header with Tapioca Pay Identity + Icon Navigation */}
        <header className="sticky top-0 z-30 bg-[#F7F2E6]/92 dark:bg-[#07110B]/92 backdrop-blur-md border-b border-[#E4DAC2] dark:border-[#1C3323]">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            {/* Zone 1: Brand Lockup (3D Tapioca Pay Logo) */}
            <button
              type="button"
              onClick={() => setActiveSection('overview')}
              className="flex items-center gap-2.5 min-w-0 shrink-0 cursor-pointer group text-left"
              aria-label="Tapioca Pay — Ir para Início"
            >
              <img
                src="/assets/aistudio/Logo_3D_Tapioca_Pay_com_Mascote_8e2240d8.png"
                alt="Tapioca Pay"
                className="h-9 w-auto object-contain shrink-0 transition-transform duration-200 group-hover:scale-[1.03]"
              />
              <div className="hidden sm:flex flex-col leading-none">
                <span className="text-sm font-extrabold tracking-tight text-[#0F3D22] dark:text-[#FBF6EA] whitespace-nowrap">
                  Tapioca Pay
                </span>
                <span className="text-[10px] font-medium text-[#5D7060] dark:text-[#96AD9B] mt-0.5 whitespace-nowrap">
                  {connectedSlots.length}/2 conectadas
                </span>
              </div>
            </button>

            {/* Zone 2: Icon-Only Navigation (Desktop) — All views 1 click away */}
            <nav
              aria-label="Navegação principal"
              className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-[#EFE7D4]/85 dark:bg-[#0D1B12] border border-[#E4DAC2] dark:border-[#1C3323]"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveSection(item.id)}
                    title={item.label}
                    aria-label={item.label}
                    aria-current={active ? 'page' : undefined}
                    className={`relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                      active
                        ? 'text-[#0F3D22] dark:text-[#07110B]'
                        : 'text-[#4B6350] dark:text-[#96AD9B] hover:text-[#0F3D22] dark:hover:text-[#FBF6EA]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="tapioca-nav-pill"
                        transition={EDITORIAL_SPRING}
                        className="absolute inset-0 rounded-lg bg-[#8CE02C] shadow-xs"
                      />
                    )}
                    <Icon className="w-4 h-4 relative z-10" />
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Compact Utility Icons + Primary "Atualizar agora" CTA */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsCommandPaletteOpen(true)}
                title="Busca rápida (⌘K)"
                aria-label="Busca rápida"
                className="w-9 h-9 rounded-lg border border-[#E4DAC2] dark:border-[#1C3323] bg-[#FFFCF5] dark:bg-[#0D1B12] text-[#4B6350] dark:text-[#96AD9B] hover:text-[#0F3D22] dark:hover:text-[#FBF6EA] flex items-center justify-center cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setIsVoiceOpen(true)}
                title="Copiloto Tapioca AI & Voz"
                aria-label="Abrir Copiloto AI"
                className="w-9 h-9 rounded-lg border border-[#E4DAC2] dark:border-[#1C3323] bg-[#FFFCF5] dark:bg-[#0D1B12] text-[#4B6350] dark:text-[#96AD9B] hover:text-[#0F3D22] dark:hover:text-[#FBF6EA] flex items-center justify-center cursor-pointer"
              >
                <Bot className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setAddBillCategory('house');
                  setIsAddBillOpen(true);
                }}
                title="Nova conta ou despesa"
                aria-label="Adicionar nova conta"
                className="hidden sm:flex w-9 h-9 rounded-lg border border-[#E4DAC2] dark:border-[#1C3323] bg-[#FFFCF5] dark:bg-[#0D1B12] text-[#4B6350] dark:text-[#96AD9B] hover:text-[#0F3D22] dark:hover:text-[#FBF6EA] items-center justify-center cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setDarkMode((prev) => !prev)}
                title={darkMode ? 'Tema Creme Claro' : 'Tema Verde Escuro'}
                aria-label={darkMode ? 'Ativar tema claro' : 'Ativar tema escuro'}
                className="w-9 h-9 rounded-lg border border-[#E4DAC2] dark:border-[#1C3323] bg-[#FFFCF5] dark:bg-[#0D1B12] text-[#4B6350] dark:text-[#96AD9B] hover:text-[#0F3D22] dark:hover:text-[#FBF6EA] flex items-center justify-center cursor-pointer"
              >
                {darkMode ? <Sun className="w-4 h-4 text-[#FBBF24]" /> : <Moon className="w-4 h-4" />}
              </button>

              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={logout}
                  title={`Sair (${userEmail || 'Conta Google'})`}
                  aria-label="Sair da conta Google"
                  className="hidden sm:flex w-9 h-9 rounded-lg border border-[#E4DAC2] dark:border-[#1C3323] bg-[#FFFCF5] dark:bg-[#0D1B12] text-[#4B6350] dark:text-[#96AD9B] hover:text-[#0F3D22] dark:hover:text-[#FBF6EA] items-center justify-center cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  title="Entrar com Google"
                  className="hidden lg:inline-flex h-9 px-2.5 rounded-lg border border-[#E4DAC2] dark:border-[#1C3323] bg-[#FFFCF5] dark:bg-[#0D1B12] text-xs font-semibold text-[#0F3D22] dark:text-[#FBF6EA] items-center cursor-pointer whitespace-nowrap"
                >
                  Google
                </button>
              )}

              <button
                type="button"
                onClick={() => handleManualSync('all')}
                disabled={syncingTarget !== null}
                className="h-9 px-3.5 rounded-xl bg-[#0F3D22] hover:bg-[#175430] dark:bg-[#8CE02C] dark:hover:bg-[#9CEB3F] text-[#FFFCF5] dark:text-[#07110B] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-70 transition-colors"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    syncingTarget !== null
                      ? 'animate-spin'
                      : 'text-[#8CE02C] dark:text-[#07110B]'
                  }`}
                />
                <span>{syncingTarget !== null ? 'Sincronizando...' : 'Atualizar agora'}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
          {/* Non-blocking Toast Notice for subview actions */}
          <AnimatePresence initial={false}>
            {toastNotice && (
              <motion.div
                key="toast-notice"
                role="status"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="rounded-xl border border-[#8CE02C]/50 bg-[#FFFCF5] dark:bg-[#0D1B12] px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Bell className="w-3.5 h-3.5 text-[#1B6B38] dark:text-[#8CE02C] shrink-0" />
                  <span className="font-semibold">{toastNotice.title}</span>
                  <span className="text-[#5D7060] dark:text-[#96AD9B] truncate">
                    {toastNotice.body}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setToastNotice(null)}
                  className="p-1 opacity-60 hover:opacity-100 cursor-pointer"
                  aria-label="Fechar notificação"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Non-blocking Pluggy Sync Status Banner */}
          <AnimatePresence initial={false}>
            {syncFeedback && (
              <motion.div
                key="sync-feedback"
                role="status"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.2, ease: EDITORIAL_EASE } }}
                exit={{ opacity: 0, y: -6, transition: { duration: 0.15 } }}
                className={`rounded-xl border px-4 py-3 flex items-start justify-between gap-3 text-sm ${
                  syncFeedback.tone === 'error'
                    ? 'bg-red-50/85 dark:bg-red-950/30 border-red-200 dark:border-red-900/50 text-red-900 dark:text-red-200'
                    : syncFeedback.tone === 'warning'
                      ? 'bg-[#FFF5DF] dark:bg-amber-950/30 border-[#F4A91E]/60 dark:border-amber-800/60 text-[#7A4B00] dark:text-amber-200'
                      : syncFeedback.tone === 'success'
                        ? 'bg-[#EEF7E4] dark:bg-[#13261A] border-[#8CE02C]/60 dark:border-[#8CE02C]/35 text-[#0F3D22] dark:text-[#FBF6EA]'
                        : 'bg-[#FFFCF5] dark:bg-[#0D1B12] border-[#E4DAC2] dark:border-[#1C3323] text-[#0F3D22] dark:text-[#FBF6EA]'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {syncFeedback.tone === 'error' || syncFeedback.tone === 'warning' ? (
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#B87308] dark:text-[#FBBF24]" />
                  ) : syncFeedback.tone === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-[#1B6B38] dark:text-[#8CE02C]" />
                  ) : (
                    <Clock className="w-4 h-4 mt-0.5 shrink-0 text-[#4B6350] dark:text-[#96AD9B]" />
                  )}
                  <div className="min-w-0">
                    <div className="font-semibold text-xs sm:text-sm">{syncFeedback.title}</div>
                    {syncFeedback.detail && (
                      <div className="text-xs opacity-85 mt-0.5">{syncFeedback.detail}</div>
                    )}
                    {syncFeedback.reconnectItemId && syncFeedback.reconnectSlot && (
                      <button
                        type="button"
                        onClick={() =>
                          openPluggyConnect(
                            syncFeedback.reconnectSlot!,
                            syncFeedback.reconnectItemId
                          )
                        }
                        className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold underline underline-offset-2 cursor-pointer"
                      >
                        Abrir Pluggy Connect para corrigir →
                      </button>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSyncFeedback(null)}
                  aria-label="Fechar aviso"
                  className="p-1 opacity-60 hover:opacity-100 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Active View Router via Icon Navigation */}
          <SlideViewTransition viewKey={activeSection}>
            {activeSection === 'overview' && (
              <div className="space-y-8">
                {/* 1. SALDO TOTAL CONSOLIDADO + MASCOTE TAPIOCA PAY */}
                <motion.section
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease: EDITORIAL_EASE } }}
                  className="bento-card rounded-2xl border border-[#E4DAC2] dark:border-[#1C3323] bg-[#FFFCF5] dark:bg-[#0D1B12] p-6 sm:p-8"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="flex items-center gap-5 min-w-0">
                      {/* Tapioca Folded Mascot — visible on dashboard, gentle bounce while syncing */}
                      <motion.div
                        animate={
                          syncingTarget !== null
                            ? { y: [0, -6, 0] }
                            : { y: 0 }
                        }
                        transition={
                          syncingTarget !== null
                            ? { repeat: Infinity, duration: 1.1, ease: 'easeInOut' }
                            : { duration: 0.2 }
                        }
                        className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-[#EFE7D4]/80 dark:bg-[#13261A] border border-[#E4DAC2] dark:border-[#1C3323] p-1.5 flex items-center justify-center shrink-0"
                      >
                        <img
                          src={
                            syncingTarget !== null
                              ? '/assets/aistudio/Mascote_Tapioca_Fofinho_Saltitante_0e9d3113.png'
                              : '/assets/aistudio/Mascote_Tapioca_Sorridente_e049c6ad.png'
                          }
                          alt="Mascote Tapioca Pay"
                          className="w-full h-full object-contain"
                        />
                      </motion.div>

                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#4B6350] dark:text-[#96AD9B]">
                          <span>Saldo total consolidado</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                syncingTarget !== null
                                  ? 'bg-[#F4A91E] animate-pulse'
                                  : connectedSlots.length > 0
                                    ? 'bg-[#1B6B38] dark:bg-[#8CE02C]'
                                    : 'bg-[#8E9B8F]'
                              }`}
                            />
                            <span>
                              {syncingTarget !== null
                                ? 'Sincronizando...'
                                : `${connectedSlots.length} de 2 contas conectadas`}
                            </span>
                          </span>
                        </div>

                        {isInitialLoading ? (
                          <div className="h-11 w-52 rounded-lg bg-[#EFE7D4] dark:bg-[#13261A] animate-pulse" />
                        ) : (
                          <div className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0F3D22] dark:text-[#FBF6EA]">
                            <NumberTicker
                              value={totalConsolidatedBalance}
                              prefix="R$ "
                              centsClassName="text-[0.56em] font-semibold text-[#5D7060] dark:text-[#96AD9B]"
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="text-left md:text-right space-y-1.5 shrink-0">
                      <div className="text-xs font-medium text-[#4B6350] dark:text-[#96AD9B] flex md:justify-end items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#B87308] dark:text-[#FBBF24] shrink-0" />
                        <span className="font-mono-num">
                          Última atualização: {formatPtBrTimestamp(latestSyncIso)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#5D7060] dark:text-[#96AD9B] flex md:justify-end items-center gap-1">
                        <Info className="w-3 h-3 shrink-0" />
                        <span>Em Open Finance, novas transações podem levar até 24h.</span>
                      </p>
                    </div>
                  </div>
                </motion.section>

                {/* 2. AS 2 CONTAS DO CASAL (ALAN E LARISSA) */}
                <section aria-labelledby="accounts-heading" className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2
                      id="accounts-heading"
                      className="text-sm font-bold text-[#0F3D22] dark:text-[#FBF6EA]"
                    >
                      Contas conectadas
                    </h2>
                    <span className="text-xs text-[#5D7060] dark:text-[#96AD9B]">
                      Sincronização diária automática via Pluggy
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

                      const statusLabel = isThisSyncing
                        ? 'Sincronizando...'
                        : !isConnected
                          ? 'Não conectada'
                          : needsReconnect
                            ? slot.needsActionType === 'mfa'
                              ? 'Aguardando MFA'
                              : 'Credenciais expiradas'
                            : slot.itemStatus === 'UPDATING'
                              ? 'Sincronizando...'
                              : 'Conectada';

                      const statusDotClass = isThisSyncing
                        ? 'bg-[#F4A91E] animate-pulse'
                        : !isConnected
                          ? 'bg-[#8E9B8F]'
                          : needsReconnect
                            ? 'bg-red-500'
                            : 'bg-[#1B6B38] dark:bg-[#8CE02C]';

                      return (
                        <motion.article
                          key={slot.slot}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{
                            opacity: 1,
                            y: 0,
                            transition: { duration: 0.24, delay: idx * 0.05, ease: EDITORIAL_EASE },
                          }}
                          className="bento-card rounded-2xl border border-[#E4DAC2] dark:border-[#1C3323] bg-[#FFFCF5] dark:bg-[#0D1B12] p-5 sm:p-6 flex flex-col justify-between gap-5"
                        >
                          {/* Card Header */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <BankEmblem institution={slot.institutionName || slot.ownerName} />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <h3 className="text-sm font-bold text-[#0F3D22] dark:text-[#FBF6EA] truncate">
                                    {slot.ownerName.split(' ')[0]}
                                  </h3>
                                  <span className="text-[11px] text-[#5D7060] dark:text-[#96AD9B]">
                                    {slot.slot === 'user' ? 'Titular' : 'Parceira'}
                                  </span>
                                </div>
                                <p className="text-xs text-[#4B6350] dark:text-[#96AD9B] truncate mt-0.5">
                                  {isConnected
                                    ? slot.institutionName
                                    : 'Aguardando conexão Open Finance'}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 text-xs font-medium text-[#0F3D22] dark:text-[#FBF6EA] shrink-0">
                              <span className={`w-1.5 h-1.5 rounded-full ${statusDotClass}`} />
                              <span>{statusLabel}</span>
                            </div>
                          </div>

                          {/* Real Balance & Accounts */}
                          <div className="space-y-2">
                            <div className="text-2xl font-extrabold tracking-tight text-[#0F3D22] dark:text-[#FBF6EA]">
                              {isConnected ? (
                                <NumberTicker
                                  value={slot.totalBalance}
                                  prefix="R$ "
                                  centsClassName="text-[0.6em] font-semibold text-[#5D7060] dark:text-[#96AD9B]"
                                />
                              ) : (
                                <span className="text-[#C7BCA3] dark:text-[#2D4535] font-display-num">
                                  R$ —
                                </span>
                              )}
                            </div>

                            {isConnected && (
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5D7060] dark:text-[#96AD9B]">
                                <span className="font-mono-num">
                                  Sync: {formatPtBrTimestamp(slot.lastUpdatedAt || slot.lastSyncAt)}
                                </span>
                                {slot.creditInvoiceTotal && slot.creditInvoiceTotal > 0 ? (
                                  <span className="font-mono-num text-[#B87308] dark:text-[#FBBF24] font-semibold">
                                    Fatura: R$ {formatBRL(slot.creditInvoiceTotal)}
                                  </span>
                                ) : null}
                              </div>
                            )}

                            {isConnected && slot.accounts && slot.accounts.length > 0 && (
                              <div className="pt-2 space-y-1 border-t border-[#EFE7D4] dark:border-[#1C3323]">
                                {slot.accounts.slice(0, 3).map((acc) => (
                                  <div
                                    key={acc.id}
                                    className="flex items-center justify-between text-xs text-[#4B6350] dark:text-[#96AD9B]"
                                  >
                                    <span className="truncate pr-2">{acc.name}</span>
                                    <span className="font-mono-num text-[#0F3D22] dark:text-[#FBF6EA] font-medium shrink-0">
                                      R$ {formatBRL(Math.abs(acc.balance))}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Contextual Actions */}
                          <div className="space-y-3 pt-1">
                            <div className="flex items-center justify-between gap-2">
                              {!isConnected ? (
                                <button
                                  type="button"
                                  onClick={() => openPluggyConnect(slot.slot)}
                                  disabled={isOpeningThis}
                                  className="h-9 px-3.5 rounded-xl bg-[#0F3D22] hover:bg-[#175430] dark:bg-[#8CE02C] dark:hover:bg-[#9CEB3F] text-[#FFFCF5] dark:text-[#07110B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                                >
                                  <Link2 className="w-3.5 h-3.5 text-[#8CE02C] dark:text-[#07110B]" />
                                  <span>{isOpeningThis ? 'Abrindo...' : 'Conectar conta'}</span>
                                </button>
                              ) : needsReconnect ? (
                                <button
                                  type="button"
                                  onClick={() => openPluggyConnect(slot.slot, slot.itemId)}
                                  disabled={isOpeningThis}
                                  className="h-9 px-3.5 rounded-xl bg-[#F4A91E] hover:bg-[#D9910F] text-[#0F3D22] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                                >
                                  <AlertCircle className="w-3.5 h-3.5" />
                                  <span>{isOpeningThis ? 'Abrindo...' : 'Reconectar / MFA'}</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleManualSync(slot.slot)}
                                  disabled={syncingTarget !== null}
                                  className="h-8 px-3 rounded-xl border border-[#E4DAC2] dark:border-[#1C3323] bg-[#F7F2E6] dark:bg-[#13261A] hover:border-[#8CE02C] text-xs font-semibold text-[#0F3D22] dark:text-[#FBF6EA] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                                >
                                  <RefreshCw
                                    className={`w-3.5 h-3.5 text-[#1B6B38] dark:text-[#8CE02C] ${
                                      isThisSyncing ? 'animate-spin' : ''
                                    }`}
                                  />
                                  <span>{isThisSyncing ? 'Sincronizando...' : 'Atualizar'}</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  setExpandedManageSlot(isManageOpen ? null : slot.slot);
                                  setUuidInput('');
                                }}
                                className="h-8 px-2.5 rounded-lg text-xs text-[#5D7060] dark:text-[#96AD9B] hover:text-[#0F3D22] dark:hover:text-[#FBF6EA] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <span>Gerenciar</span>
                                {isManageOpen ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>

                            <AnimatePresence initial={false}>
                              {isManageOpen && (
                                <motion.div
                                  initial={{ opacity: 0, height: 0 }}
                                  animate={{ opacity: 1, height: 'auto' }}
                                  exit={{ opacity: 0, height: 0 }}
                                  className="overflow-hidden"
                                >
                                  <div className="pt-3 border-t border-[#EFE7D4] dark:border-[#1C3323] space-y-2.5">
                                    <form
                                      onSubmit={(e) => handleLinkUuid(e, slot.slot)}
                                      className="flex items-center gap-2"
                                    >
                                      <input
                                        type="text"
                                        value={uuidInput}
                                        onChange={(e) => setUuidInput(e.target.value)}
                                        placeholder="Vincular Item ID (UUID Pluggy)"
                                        className="flex-1 min-w-0 h-8 px-2.5 rounded-lg border border-[#E4DAC2] dark:border-[#1C3323] bg-[#F7F2E6] dark:bg-[#07110B] text-xs font-mono-num text-[#0F3D22] dark:text-[#FBF6EA] placeholder:text-[#8E9B8F]"
                                      />
                                      <button
                                        type="submit"
                                        disabled={syncingTarget !== null}
                                        className="h-8 px-3 rounded-lg bg-[#0F3D22] dark:bg-[#8CE02C] text-[#FFFCF5] dark:text-[#07110B] text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-60"
                                      >
                                        Salvar
                                      </button>
                                    </form>

                                    {isConnected && (
                                      <div className="flex items-center justify-between text-[11px] text-[#5D7060] dark:text-[#96AD9B]">
                                        <span className="font-mono-num truncate pr-2">
                                          ID: {slot.itemId}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => handleDisconnectSlot(slot.slot)}
                                          disabled={disconnectingSlot === slot.slot}
                                          className="text-red-600 dark:text-red-400 hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
                                        >
                                          <Unlink className="w-3 h-3" />
                                          <span>
                                            {disconnectingSlot === slot.slot
                                              ? 'Removendo...'
                                              : 'Desconectar'}
                                          </span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </motion.article>
                      );
                    })}
                  </div>
                </section>

                {/* 3. ÚLTIMAS MOVIMENTAÇÕES REAIS */}
                <section
                  aria-labelledby="transactions-heading"
                  className="bento-card rounded-2xl border border-[#E4DAC2] dark:border-[#1C3323] bg-[#FFFCF5] dark:bg-[#0D1B12] overflow-hidden"
                >
                  <div className="p-5 sm:p-6 border-b border-[#EFE7D4] dark:border-[#1C3323] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h2
                        id="transactions-heading"
                        className="text-sm font-bold text-[#0F3D22] dark:text-[#FBF6EA]"
                      >
                        Últimas movimentações
                      </h2>
                      <p className="text-xs text-[#5D7060] dark:text-[#96AD9B] mt-0.5">
                        {realTransactions.length}{' '}
                        {realTransactions.length === 1
                          ? 'lançamento real'
                          : 'lançamentos reais'}{' '}
                        via Pluggy · atualização bancária em até 24h
                      </p>
                    </div>

                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                      {/* Owner Filter */}
                      <div
                        role="group"
                        aria-label="Filtrar movimentações por pessoa"
                        className="inline-flex p-0.5 rounded-lg bg-[#EFE7D4] dark:bg-[#13261A] border border-[#E4DAC2] dark:border-[#1C3323]"
                      >
                        {(
                          [
                            { id: 'all', label: 'Casal' },
                            { id: 'user', label: profile.displayName.split(' ')[0] || 'Alan' },
                            { id: 'partner', label: profile.partnerName.split(' ')[0] || 'Larissa' },
                          ] as const
                        ).map((opt) => {
                          const active = ownerFilter === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setOwnerFilter(opt.id);
                                setVisibleLimit(15);
                              }}
                              className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                                active
                                  ? 'bg-[#FFFCF5] dark:bg-[#0D1B12] text-[#0F3D22] dark:text-[#8CE02C] shadow-xs'
                                  : 'text-[#5D7060] dark:text-[#96AD9B] hover:text-[#0F3D22] dark:hover:text-[#FBF6EA]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>

                      {/* Search Input */}
                      <div className="relative flex-1 sm:w-52">
                        <Search className="w-3.5 h-3.5 text-[#5D7060] dark:text-[#96AD9B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="search"
                          value={searchQuery}
                          onChange={(e) => {
                            setSearchQuery(e.target.value);
                            setVisibleLimit(15);
                          }}
                          placeholder="Buscar..."
                          aria-label="Buscar movimentações"
                          className="w-full h-8 pl-8 pr-3 rounded-lg border border-[#E4DAC2] dark:border-[#1C3323] bg-[#F7F2E6] dark:bg-[#07110B] text-xs text-[#0F3D22] dark:text-[#FBF6EA] placeholder:text-[#8E9B8F]"
                        />
                      </div>
                    </div>
                  </div>

                  {isInitialLoading ? (
                    <div className="p-6 space-y-3">
                      {[0, 1, 2, 3].map((row) => (
                        <div
                          key={row}
                          className="h-11 rounded-lg bg-[#EFE7D4]/70 dark:bg-[#13261A] animate-pulse"
                        />
                      ))}
                    </div>
                  ) : visibleTransactions.length === 0 ? (
                    <div className="px-6 py-12 text-center flex flex-col items-center gap-3">
                      <EmptyStateVaultIllustration className="w-20 h-20" />
                      <p className="text-sm font-semibold text-[#0F3D22] dark:text-[#FBF6EA]">
                        {searchQuery || ownerFilter !== 'all'
                          ? 'Nenhuma movimentação encontrada para este filtro.'
                          : 'Nenhuma movimentação importada ainda.'}
                      </p>
                      <p className="text-xs text-[#5D7060] dark:text-[#96AD9B] max-w-md mx-auto">
                        Conecte uma conta via Pluggy ou clique em &ldquo;Atualizar agora&rdquo;. Em
                        Open Finance, transações recentes podem levar até 24h para aparecer.
                      </p>
                      {connectedSlots.length === 0 && (
                        <button
                          type="button"
                          onClick={() => openPluggyConnect('user')}
                          className="mt-1 h-9 px-4 rounded-xl bg-[#0F3D22] hover:bg-[#175430] dark:bg-[#8CE02C] dark:hover:bg-[#9CEB3F] text-[#FFFCF5] dark:text-[#07110B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Link2 className="w-3.5 h-3.5 text-[#8CE02C] dark:text-[#07110B]" />
                          <span>Conectar primeira conta</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="divide-y divide-[#EFE7D4] dark:divide-[#1C3323]">
                        {visibleTransactions.map((tx) => {
                          const isCredit = tx.type === 'CREDIT' || isIncomeTransaction(tx);
                          const ownerShort =
                            (tx.owner || 'user') === 'partner'
                              ? profile.partnerName.split(' ')[0] || 'Larissa'
                              : profile.displayName.split(' ')[0] || 'Alan';

                          return (
                            <div
                              key={tx.id}
                              className="px-5 sm:px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-[#F7F2E6]/65 dark:hover:bg-[#13261A]/60 transition-colors"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  aria-hidden="true"
                                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                    isCredit
                                      ? 'bg-[#EEF7E4] dark:bg-[#13261A] text-[#1B6B38] dark:text-[#8CE02C]'
                                      : 'bg-[#EFE7D4] dark:bg-[#13261A] text-[#5D7060] dark:text-[#96AD9B]'
                                  }`}
                                >
                                  {isCredit ? (
                                    <ArrowDownLeft className="w-3.5 h-3.5" />
                                  ) : (
                                    <ArrowUpRight className="w-3.5 h-3.5" />
                                  )}
                                </span>

                                <div className="min-w-0">
                                  <div className="text-sm font-semibold text-[#0F3D22] dark:text-[#FBF6EA] truncate">
                                    {cleanTxDescription(tx.description)}
                                  </div>
                                  <div className="text-xs text-[#5D7060] dark:text-[#96AD9B] flex items-center gap-1.5 truncate">
                                    <span className="font-mono-num">{formatShortDate(tx.date)}</span>
                                    <span aria-hidden="true">·</span>
                                    <span className="truncate">{tx.accountName}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{ownerShort}</span>
                                  </div>
                                </div>
                              </div>

                              <div
                                className={`text-sm font-bold font-mono-num whitespace-nowrap shrink-0 ${
                                  isCredit
                                    ? 'text-[#1B6B38] dark:text-[#8CE02C]'
                                    : 'text-[#0F3D22] dark:text-[#FBF6EA]'
                                }`}
                              >
                                {isCredit ? '+' : '-'} R$ {formatBRL(Math.abs(tx.amount))}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {realTransactions.length > visibleLimit && (
                        <div className="px-6 py-3.5 border-t border-[#EFE7D4] dark:border-[#1C3323] text-center">
                          <button
                            type="button"
                            onClick={() => setVisibleLimit((prev) => prev + 25)}
                            className="text-xs font-semibold text-[#1B6B38] dark:text-[#8CE02C] hover:underline cursor-pointer"
                          >
                            Mostrar mais ({realTransactions.length - visibleLimit} restantes)
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </section>
              </div>
            )}

            {activeSection === 'cashflow' && (
              <CashFlowReportsView
                profile={profile}
                bills={bills}
                transactions={transactions}
                budgetAlerts={budgetAlerts}
                onApplySavingsSuggestion={handleApplySavingsSuggestion}
                onTriggerPushNotification={triggerPushNotification}
              />
            )}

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

            {activeSection === 'savings' && (
              <SavingsGoalsView
                goals={savingsGoals}
                onCreateGoal={handleCreateGoal}
                onContributeGoal={handleContributeGoal}
              />
            )}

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

        {/* Mobile Bottom Icon Bar (compact, thumb-friendly, all 7 sections accessible) */}
        <nav
          aria-label="Navegação móvel"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-[#F7F2E6]/95 dark:bg-[#07110B]/95 backdrop-blur-md border-t border-[#E4DAC2] dark:border-[#1C3323] px-2 flex items-center justify-around"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center min-w-[44px] h-11 rounded-xl transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#8CE02C] text-[#07110B]'
                    : 'text-[#4B6350] dark:text-[#96AD9B]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[9px] font-bold leading-none mt-0.5">{item.shortLabel}</span>
              </button>
            );
          })}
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
