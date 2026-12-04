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
  Search,
  LogOut,
  X,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowLeft,
  LayoutGrid,
  BarChart3,
  Bell,
  Plus,
  Download,
  CalendarDays,
  MessageCircle,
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
  SlideViewTransition,
  EDITORIAL_EASE,
} from './components/MotionPrimitives';
import {
  SectionEyebrow,
  EmptyStateVaultIllustration,
} from './components/BrandAssets';
import {
  AtaskiTapiocaDashboard,
  type DashboardSectionId,
} from './components/AtaskiTapiocaDashboard';

type AppSection = DashboardSectionId;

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
  const [pluggyCredentialsInvalid, setPluggyCredentialsInvalid] = useState<boolean>(false);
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
        setPluggyCredentialsInvalid(Boolean(data.credentialsInvalid));
        if (data.credentialsActive) {
          setShowMissingCredHint(false);
        } else if (data.credentialsInvalid) {
          setShowMissingCredHint(true);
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

      if (data.invalidCredentials) {
        setPluggyCredentialsActive(false);
        setPluggyCredentialsInvalid(true);
        setShowMissingCredHint(true);
        setSyncFeedback({
          tone: 'warning',
          title: 'Credenciais Pluggy recusadas (401)',
          detail:
            data.error ||
            'Confira CLIENT_ID e CLIENT_SECRET nos Secrets do servidor (sem aspas extras).',
        });
        return;
      }

      if (data.missingCredentials) {
        // Show clean empty state instead of a giant red error banner
        setPluggyCredentialsActive(false);
        setPluggyCredentialsInvalid(false);
        setShowMissingCredHint(true);
        setSyncFeedback(
          connectedSlots.length > 0
            ? {
                tone: 'warning',
                title: 'Credenciais Pluggy ausentes no servidor',
                detail:
                  'Configure CLIENT_ID e CLIENT_SECRET nos Secrets para conectar ou atualizar.',
              }
            : null
        );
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
      setPluggyCredentialsInvalid(false);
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
        if (summary.invalidCredentials) {
          setPluggyCredentialsActive(false);
          setPluggyCredentialsInvalid(true);
          setShowMissingCredHint(true);
          setSyncFeedback({
            tone: 'warning',
            title: 'Credenciais Pluggy recusadas (401)',
            detail:
              summary.error ||
              'Verifique CLIENT_ID e CLIENT_SECRET nos Secrets do servidor.',
          });
          return;
        }
        if (summary.missingCredentials) {
          setPluggyCredentialsActive(false);
          setPluggyCredentialsInvalid(false);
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

      if (data.invalidCredentials) {
        setPluggyCredentialsActive(false);
        setPluggyCredentialsInvalid(true);
        setShowMissingCredHint(true);
        setSyncFeedback({
          tone: 'warning',
          title: 'Credenciais Pluggy recusadas (401)',
          detail:
            data.error ||
            'Confira CLIENT_ID e CLIENT_SECRET nos Secrets do servidor (sem aspas extras).',
        });
        return;
      }

      if (data.missingCredentials) {
        setPluggyCredentialsActive(false);
        setPluggyCredentialsInvalid(false);
        setShowMissingCredHint(true);
        setSyncFeedback(
          connectedSlots.length > 0
            ? {
                tone: 'warning',
                title: 'Credenciais Pluggy ausentes no servidor',
                detail:
                  'Configure CLIENT_ID e CLIENT_SECRET nos Secrets para atualizar as contas.',
              }
            : null
        );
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

      if (data.invalidCredentials) {
        setPluggyCredentialsActive(false);
        setPluggyCredentialsInvalid(true);
        setShowMissingCredHint(true);
        setSyncFeedback({
          tone: 'warning',
          title: 'Credenciais Pluggy recusadas (401)',
          detail:
            data.error ||
            'Confira CLIENT_ID e CLIENT_SECRET nos Secrets do servidor.',
        });
        return;
      }

      if (data.missingCredentials) {
        setPluggyCredentialsActive(false);
        setPluggyCredentialsInvalid(false);
        setShowMissingCredHint(true);
        setSyncFeedback(
          connectedSlots.length > 0
            ? {
                tone: 'warning',
                title: 'Credenciais Pluggy ausentes no servidor',
                detail: 'Configure CLIENT_ID e CLIENT_SECRET nos Secrets do servidor.',
              }
            : null
        );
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

  const syncTimeLabel = formatPtBrTimeOnly(latestSyncIso);
  const visibleLedgerRows = filteredLedgerTransactions.slice(0, visibleLimit);

  // Initial splash screen using official 3D logo
  if (isInitialLoading) {
    return (
      <div className="min-h-screen tapioca-backdrop flex flex-col items-center justify-center px-6">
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
      <div className="min-h-screen tapioca-backdrop text-[#0E2A12] dark:text-[#FBF6EA] pb-28">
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

        {/* TOP BAR — Frosted glass Tapioca Pay header with small mascot */}
        <header className="sticky top-0 z-30 border-b border-[#E3DAC5]/80 dark:border-[#FBF6EA]/12 bg-[#FBF6EA]/75 dark:bg-[#08331B]/75 backdrop-blur-xl">
          <div className="w-[min(1260px,calc(100%-32px))] md:w-[min(1260px,calc(100%-48px))] mx-auto min-h-[64px] py-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {activeSection !== 'overview' && (
                <button
                  type="button"
                  onClick={() => setActiveSection('overview')}
                  aria-label="Voltar ao painel principal"
                  className="min-h-[40px] px-3 rounded-full border border-[#E3DAC5] dark:border-[#1B5E36] bg-[#FFFCF5] dark:bg-[#0C3E22] text-[#0E2A12] dark:text-[#FBF6EA] hover:bg-[#F2EAD7] dark:hover:bg-[#0E4D2A] inline-flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Início</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setActiveSection('overview')}
                className="flex items-center gap-2.5 min-w-0 cursor-pointer text-left py-0.5 pr-2"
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
                  className="w-10 h-10 object-contain shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-base sm:text-lg font-extrabold tracking-[-0.03em] leading-none whitespace-nowrap">
                    <span className="text-[#0E4D2A] dark:text-[#FBF6EA]">tapioca</span>
                    <span className="text-[#79C70D]">.pay</span>
                  </div>
                  <div className="text-[11px] font-medium text-[#4D6250] dark:text-[#B5CEBC] mt-0.5 truncate">
                    Open Finance do Casal
                  </div>
                </div>
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Quiet unboxed sync telemetry */}
              <div className="hidden md:flex items-center gap-2 pr-2 text-xs font-medium text-[#4D6250] dark:text-[#B5CEBC]">
                {syncingTarget !== null ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0 text-[#0E4D2A] dark:text-[#79C70D]" />
                    <span className="text-[#0E4D2A] dark:text-[#79C70D] font-semibold">
                      Sincronizando…
                    </span>
                  </>
                ) : rateLimited409At ? (
                  <>
                    <Clock className="w-3.5 h-3.5 shrink-0 text-[#FFB81C]" />
                    <span className="font-mono-num">Já atualizado ({rateLimited409At})</span>
                  </>
                ) : syncTimeLabel ? (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-[#79C70D]" aria-hidden="true" />
                    <span className="font-mono-num">Atualizado às {syncTimeLabel}</span>
                  </>
                ) : (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0E4D2A] dark:bg-[#79C70D]" aria-hidden="true" />
                    <span>{connectedSlots.length}/2 contas</span>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => setActiveSection('alerts')}
                title="Vencimentos & Alertas"
                aria-label="Vencimentos e alertas"
                className={`relative w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer ${
                  activeSection === 'alerts'
                    ? 'border-[#79C70D] bg-[#79C70D]/15 text-[#0E4D2A] dark:text-[#79C70D]'
                    : 'border-[#E3DAC5] dark:border-[#1B5E36] bg-[#FFFCF5] dark:bg-[#0C3E22] hover:bg-[#F2EAD7] dark:hover:bg-[#0E4D2A] text-[#0E2A12] dark:text-[#FBF6EA]'
                }`}
              >
                <Bell className="w-4 h-4" strokeWidth={1.8} />
                {budgetAlerts.length > 0 && (
                  <span
                    className="absolute top-2.5 right-2.5 w-1.5 h-1.5 rounded-full bg-[#FFB81C]"
                    aria-hidden="true"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsCommandPaletteOpen(true)}
                title="Busca rápida (⌘K)"
                aria-label="Busca rápida"
                className="w-10 h-10 rounded-full border border-[#E3DAC5] dark:border-[#1B5E36] bg-[#FFFCF5] dark:bg-[#0C3E22] hover:bg-[#F2EAD7] dark:hover:bg-[#0E4D2A] text-[#0E2A12] dark:text-[#FBF6EA] flex items-center justify-center cursor-pointer"
              >
                <Search className="w-4 h-4" strokeWidth={1.8} />
              </button>

              <button
                type="button"
                onClick={() => setDarkMode((prev) => !prev)}
                title={darkMode ? 'Tema Claro (#FBF6EA)' : 'Tema Escuro (#08331B)'}
                aria-label={darkMode ? 'Ativar tema claro' : 'Ativar tema escuro'}
                className="w-10 h-10 rounded-full border border-[#E3DAC5] dark:border-[#1B5E36] bg-[#FFFCF5] dark:bg-[#0C3E22] hover:bg-[#F2EAD7] dark:hover:bg-[#0E4D2A] text-[#0E2A12] dark:text-[#FBF6EA] flex items-center justify-center cursor-pointer"
              >
                {darkMode ? (
                  <Sun className="w-4 h-4 text-[#79C70D]" strokeWidth={1.8} />
                ) : (
                  <Moon className="w-4 h-4 text-[#0E4D2A]" strokeWidth={1.8} />
                )}
              </button>

              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={logout}
                  title={`Sair (${userEmail || 'Conta Google'})`}
                  aria-label="Sair da conta Google"
                  className="w-10 h-10 rounded-full border border-[#E3DAC5] dark:border-[#1B5E36] bg-[#FFFCF5] dark:bg-[#0C3E22] hover:bg-[#F2EAD7] dark:hover:bg-[#0E4D2A] text-[#0E2A12] dark:text-[#FBF6EA] flex items-center justify-center cursor-pointer"
                >
                  <LogOut className="w-4 h-4" strokeWidth={1.8} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  className="hidden sm:inline-flex h-10 px-4 rounded-full border border-[#E3DAC5] dark:border-[#1B5E36] bg-[#FFFCF5] dark:bg-[#0C3E22] hover:bg-[#F2EAD7] dark:hover:bg-[#0E4D2A] text-xs font-bold text-[#0E4D2A] dark:text-[#FBF6EA] items-center cursor-pointer whitespace-nowrap"
                >
                  Entrar
                </button>
              )}
            </div>
          </div>
        </header>

        {/* MAIN VIEWPORT */}
        <main className="w-[min(1260px,calc(100%-32px))] md:w-[min(1260px,calc(100%-48px))] mx-auto pt-6 sm:pt-8 space-y-6 sm:space-y-7">
          {/* Non-blocking Toast Notice for subview actions */}
          <AnimatePresence initial={false}>
            {toastNotice && (
              <motion.div
                key="toast-notice"
                role="status"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease: EDITORIAL_EASE } }}
                exit={{ opacity: 0, y: -6, transition: { duration: 0.15 } }}
                className="glass-card rounded-2xl border border-[#E3DAC5] dark:border-[#1B5E36] bg-[#FFFCF5] dark:bg-[#0C3E22] px-4 py-3 flex items-center justify-between gap-3 text-sm"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D] shrink-0" />
                  <span className="font-bold">{toastNotice.title}</span>
                  <span className="text-[#4D6250] dark:text-[#B5CEBC] truncate">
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
                    ? 'border-[#C83E2B]/35 bg-[#FDF2F0] dark:bg-[#231210]'
                    : syncFeedback.tone === 'warning'
                      ? 'border-[#FFB81C]/45 bg-[#FFF8E6] dark:bg-[#1E2E14]'
                      : 'border-[#E3DAC5] dark:border-[#1B5E36] bg-[#FFFCF5] dark:bg-[#0C3E22]'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {syncFeedback.tone === 'error' ? (
                    <AlertCircle className="w-4 h-4 mt-1 shrink-0 text-[#C83E2B] dark:text-[#F9735B]" />
                  ) : syncFeedback.tone === 'warning' ? (
                    <Clock className="w-4 h-4 mt-1 shrink-0 text-[#B87D00] dark:text-[#FFB81C]" />
                  ) : syncFeedback.tone === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 mt-1 shrink-0 text-[#0E4D2A] dark:text-[#79C70D]" />
                  ) : (
                    <RefreshCw className="w-4 h-4 mt-1 shrink-0 text-[#0E4D2A] dark:text-[#79C70D] animate-spin" />
                  )}
                  <div className="min-w-0">
                    <div className="font-bold">{syncFeedback.title}</div>
                    {syncFeedback.detail && (
                      <div className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-0.5">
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
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E3DAC5] dark:border-[#1B5E36]">
              <div className="space-y-1">
                <SectionEyebrow
                  code={SECTION_LABELS[activeSection].code}
                  label={SECTION_LABELS[activeSection].title}
                />
                <h1 className="font-editorial text-2xl sm:text-3xl text-[#0E2A12] dark:text-[#FBF6EA]">
                  {SECTION_LABELS[activeSection].title}
                </h1>
              </div>

              <div className="flex items-center gap-2">
                {activeSection === 'ledger' && (
                  <button
                    type="button"
                    onClick={handleExportLedgerCsv}
                    className="h-10 px-4 rounded-full border border-[#E3DAC5] dark:border-[#1B5E36] bg-[#FFFCF5] dark:bg-[#0C3E22] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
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
                  className="h-10 px-4 rounded-full bg-[#79C70D] hover:bg-[#6FB70B] text-[#0E2A12] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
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
              <AtaskiTapiocaDashboard
                profile={profile}
                accountSlots={accountSlots}
                connectedSlots={connectedSlots}
                bills={bills}
                savingsGoals={savingsGoals}
                allRealTransactions={allRealTransactions}
                totalConsolidatedBalance={totalConsolidatedBalance}
                monthlyCashSummary={monthlyCashSummary}
                syncTimeLabel={syncTimeLabel}
                latestSyncIso={latestSyncIso}
                pluggyCredentialsActive={pluggyCredentialsActive}
                pluggyCredentialsInvalid={pluggyCredentialsInvalid}
                showMissingCredHint={showMissingCredHint}
                syncingTarget={syncingTarget}
                rateLimited409At={rateLimited409At}
                openingConnectSlot={openingConnectSlot}
                disconnectingSlot={disconnectingSlot}
                mascotJumpKey={mascotJumpKey}
                isSuccessJump={syncFeedback?.tone === 'success'}
                closingSummary={closingSummary}
                onNavigateSection={(sec) => setActiveSection(sec)}
                onOpenCopilot={() => setIsVoiceOpen(true)}
                onOpenConnect={openPluggyConnect}
                onManualSync={handleManualSync}
                onLinkUuid={handleLinkUuid}
                uuidInput={uuidInput}
                onUuidInputChange={setUuidInput}
                expandedManageSlot={expandedManageSlot}
                onToggleManageSlot={setExpandedManageSlot}
                onDisconnectSlot={handleDisconnectSlot}
                formatShortDate={formatShortDate}
                formatPtBrTimeOnly={formatPtBrTimeOnly}
                formatPtBrTimestamp={formatPtBrTimestamp}
              />
            )}

            {/* EXTRATO COMPLETO */}
            {activeSection === 'ledger' && (
              <section className="glass-card rounded-[24px] border border-[#E3DAC5] dark:border-[#1B5E36] bg-[#FFFCF5] dark:bg-[#0C3E22] overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-[#E3DAC5] dark:border-[#1B5E36] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="text-xs text-[#4D6250] dark:text-[#B5CEBC]">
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
                      className="inline-flex p-1 rounded-full bg-[#F2EAD7] dark:bg-[#08331B] border border-[#E3DAC5] dark:border-[#1B5E36]"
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
                              ? 'bg-[#79C70D] text-[#0E2A12]'
                              : 'text-[#4D6250] dark:text-[#B5CEBC]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div
                      role="group"
                      aria-label="Filtrar por tipo"
                      className="inline-flex p-1 rounded-full bg-[#F2EAD7] dark:bg-[#08331B] border border-[#E3DAC5] dark:border-[#1B5E36]"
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
                              ? 'bg-[#79C70D] text-[#0E2A12]'
                              : 'text-[#4D6250] dark:text-[#B5CEBC]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative flex-1 sm:w-56">
                      <Search className="w-3.5 h-3.5 text-[#4D6250] dark:text-[#B5CEBC] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setVisibleLimit(30);
                        }}
                        placeholder="Buscar lançamento..."
                        aria-label="Buscar movimentações"
                        className="w-full h-9 pl-9 pr-3 rounded-full border border-[#E3DAC5] dark:border-[#1B5E36] bg-[#FBF6EA] dark:bg-[#08331B] text-xs text-[#0E2A12] dark:text-[#FBF6EA] placeholder:text-[#4D6250]/60 dark:placeholder:text-[#B5CEBC]/60"
                      />
                    </div>
                  </div>
                </div>

                {visibleLedgerRows.length === 0 ? (
                  <div className="px-6 py-12 text-center flex flex-col items-center gap-3">
                    <EmptyStateVaultIllustration className="w-16 h-16" />
                    <p className="text-sm font-bold text-[#0E2A12] dark:text-[#FBF6EA]">
                      Nada por aqui ainda
                    </p>
                    <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC]">
                      Nenhuma movimentação encontrada para os filtros atuais.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="divide-y divide-[#E3DAC5]/80 dark:divide-[#1B5E36]">
                      {visibleLedgerRows.map((tx) => {
                        const isCredit = tx.type === 'CREDIT' || isIncomeTransaction(tx);
                        const ownerShort =
                          (tx.owner || 'user') === 'partner'
                            ? profile.partnerName.split(' ')[0] || 'Larissa'
                            : profile.displayName.split(' ')[0] || 'Alan';

                        return (
                          <div
                            key={tx.id}
                            className="px-5 sm:px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-[#F2EAD7]/60 dark:hover:bg-[#0E4D2A]/55 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                aria-hidden="true"
                                className="w-9 h-9 rounded-2xl bg-[#F2EAD7] dark:bg-[#08331B] border border-[#E3DAC5] dark:border-[#1B5E36] flex items-center justify-center shrink-0"
                              >
                                {isCredit ? (
                                  <ArrowDownLeft className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D]" />
                                ) : (
                                  <ArrowUpRight className="w-4 h-4 text-[#4D6250] dark:text-[#B5CEBC]" />
                                )}
                              </span>
                              <div className="min-w-0">
                                <div className="text-sm font-bold text-[#0E2A12] dark:text-[#FBF6EA] truncate">
                                  {cleanTxDescription(tx.description)}
                                </div>
                                <div className="text-xs text-[#4D6250] dark:text-[#B5CEBC] flex flex-wrap items-center gap-x-1.5">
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
                                  ? 'text-[#0E4D2A] dark:text-[#79C70D]'
                                  : 'text-[#0E2A12] dark:text-[#FBF6EA]'
                              }`}
                            >
                              {isCredit ? '+ ' : '− '}R$ {formatBRL(Math.abs(tx.amount))}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {filteredLedgerTransactions.length > visibleLimit && (
                      <div className="px-6 py-4 border-t border-[#E3DAC5] dark:border-[#1B5E36] text-center">
                        <button
                          type="button"
                          onClick={() => setVisibleLimit((prev) => prev + 30)}
                          className="h-10 px-5 rounded-full border border-[#E3DAC5] dark:border-[#1B5E36] text-xs font-bold text-[#0E4D2A] dark:text-[#79C70D] hover:bg-[#F2EAD7] dark:hover:bg-[#0E4D2A] cursor-pointer"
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

        {/* NAVEGAÇÃO INFERIOR SIMPLES */}
        <nav
          aria-label="Navegação inferior"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40"
        >
          <div className="flex items-center gap-2 sm:gap-3 px-4 py-2 rounded-full bg-[#FFFCF5] dark:bg-[#0C3E22] shadow-md">
            <button
              type="button"
              onClick={() => setActiveSection('overview')}
              aria-label="Início"
              aria-current={activeSection === 'overview' ? 'page' : undefined}
              className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                activeSection === 'overview'
                  ? 'bg-[#0E4D2A] text-[#FBF6EA] dark:bg-[#79C70D] dark:text-[#0E2A12]'
                  : 'text-[#4D6250] dark:text-[#B5CEBC] hover:text-[#0E2A12] dark:hover:text-[#FBF6EA]'
              }`}
            >
              <LayoutGrid className="w-5 h-5" strokeWidth={2} />
            </button>

            <button
              type="button"
              onClick={() => setActiveSection('cashflow')}
              aria-label="Estatísticas e Gráficos"
              aria-current={activeSection === 'cashflow' ? 'page' : undefined}
              className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                activeSection === 'cashflow' || activeSection === 'flow' || activeSection === 'simulate'
                  ? 'bg-[#0E4D2A] text-[#FBF6EA] dark:bg-[#79C70D] dark:text-[#0E2A12]'
                  : 'text-[#4D6250] dark:text-[#B5CEBC] hover:text-[#0E2A12] dark:hover:text-[#FBF6EA]'
              }`}
            >
              <BarChart3 className="w-5 h-5" strokeWidth={2} />
            </button>

            {/* Center + Action Button */}
            <button
              type="button"
              onClick={() => {
                setAddBillCategory('house');
                setIsAddBillOpen(true);
              }}
              aria-label="Adicionar nova conta ou despesa"
              className="w-11 h-11 rounded-full bg-[#0E4D2A] hover:bg-[#08331B] dark:bg-[#79C70D] dark:hover:bg-[#6FB70B] text-[#FBF6EA] dark:text-[#0E2A12] flex items-center justify-center shadow-sm cursor-pointer"
            >
              <Plus className="w-5 h-5" strokeWidth={2.4} />
            </button>

            <button
              type="button"
              onClick={() => setActiveSection('house')}
              aria-label="Agenda e Contas"
              aria-current={activeSection === 'house' ? 'page' : undefined}
              className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                activeSection === 'house' || activeSection === 'cards' || activeSection === 'couple'
                  ? 'bg-[#0E4D2A] text-[#FBF6EA] dark:bg-[#79C70D] dark:text-[#0E2A12]'
                  : 'text-[#4D6250] dark:text-[#B5CEBC] hover:text-[#0E2A12] dark:hover:text-[#FBF6EA]'
              }`}
            >
              <CalendarDays className="w-5 h-5" strokeWidth={2} />
            </button>

            <button
              type="button"
              onClick={() => setIsVoiceOpen(true)}
              aria-label="Abrir Copiloto Tapioca Pay"
              className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors text-[#4D6250] dark:text-[#B5CEBC] hover:text-[#0E2A12] dark:hover:text-[#FBF6EA]"
            >
              <MessageCircle className="w-5 h-5" strokeWidth={2} />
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
