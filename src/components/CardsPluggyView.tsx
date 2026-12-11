import React, { useState } from 'react';
import { PluggyConnect } from 'react-pluggy-connect';
import {
  RefreshCw,
  CreditCard,
  ShieldCheck,
  Search,
  Link2,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Unlink,
  UserCheck,
  Sparkles,
  Download,
} from 'lucide-react';
import {
  formatBRL,
  cleanTxDescription,
  isIncomeTransaction,
  type CoupleProfile,
} from '../utils/financeMath';
import type { CreditCardRecord } from './OverviewView';
import type { TransactionRecord } from './CashFlowReportsView';
import { SpotlightBento, NumberTicker } from './MotionPrimitives';
import { BankEmblem, EmptyStateVaultIllustration } from './BrandAssets';

export interface PluggyAccountSummary {
  id: string;
  name: string;
  type: string;
  subtype?: string;
  balance: number;
  availableLimit?: number | null;
}

export interface PluggyInvestmentSummary {
  id: string;
  name: string;
  type: string;
  subtype?: string | null;
  balance: number;
  amountOriginal?: number | null;
  dueDate?: string | null;
}

export interface PluggyConnectionSlot {
  slot: 'user' | 'partner';
  ownerName: string;
  roleLabel: string;
  itemId: string | null;
  institutionName: string;
  status: 'connected' | 'pending';
  lastSyncAt: string | null;
  lastUpdatedAt?: string | null;
  itemStatus?: string | null;
  executionStatus?: string | null;
  needsReconnect?: boolean;
  needsActionType?: 'credentials' | 'mfa' | null;
  statusMessage?: string | null;
  partialRead?: boolean;
  partialReadMessage?: string | null;
  accountsCount: number;
  transactionsCount: number;
  totalBalance: number;
  checkingBalance?: number;
  investmentsBalance?: number;
  creditInvoiceTotal?: number;
  accounts?: PluggyAccountSummary[];
  investments?: PluggyInvestmentSummary[];
}

function formatPtBrFullTimestamp(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const datePart = d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'America/Sao_Paulo',
  });
  const timePart = d.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  });
  return `${datePart} às ${timePart}`;
}

interface CardsPluggyViewProps {
  profile: CoupleProfile;
  pluggyConnections: PluggyConnectionSlot[];
  creditCards: CreditCardRecord[];
  transactions: TransactionRecord[];
  onSyncPluggyInstitution: (institutionName: string, itemId?: string) => Promise<void>;
  onDisconnectSlot: (slot: 'user' | 'partner') => Promise<void>;
  onOpenInvoiceModal: (card: CreditCardRecord) => void;
  onRefreshWorkspace?: () => Promise<void>;
  clientUserId?: string;
}

export function CardsPluggyView({
  profile,
  pluggyConnections,
  creditCards,
  transactions,
  onSyncPluggyInstitution,
  onDisconnectSlot,
  onOpenInvoiceModal,
  onRefreshWorkspace,
  clientUserId = 'alanpires.contato@gmail.com',
}: CardsPluggyViewProps) {
  const [syncingSlot, setSyncingSlot] = useState<'user' | 'partner' | 'all' | null>(null);
  const [disconnectingSlot, setDisconnectingSlot] = useState<'user' | 'partner' | null>(null);
  const [uuidInputs, setUuidInputs] = useState<Record<'user' | 'partner', string>>({
    user: '',
    partner: '',
  });
  const [openUuidFormSlot, setOpenUuidFormSlot] = useState<'user' | 'partner' | null>(null);

  // Filters for unified ledger
  const [searchTerm, setSearchTerm] = useState('');
  const [ownerFilter, setOwnerFilter] = useState<'all' | 'user' | 'partner'>('all');
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | 'outflow' | 'inflow'>('all');
  const [selectedAccountFilter, setSelectedAccountFilter] = useState<string>('all');
  const [visibleLimit, setVisibleLimit] = useState<number>(30);
  const [csvExported, setCsvExported] = useState(false);

  // Pluggy Connect Widget state scoped to the active slot ('user' = Alan, 'partner' = Larissa)
  const [connectToken, setConnectToken] = useState<string | null>(null);
  const [connectSlot, setConnectSlot] = useState<'user' | 'partner'>('user');
  const [connectUpdateItemId, setConnectUpdateItemId] = useState<string | null>(null);
  const [openingSlot, setOpeningSlot] = useState<'user' | 'partner' | null>(null);
  const [missingCredsPrompt, setMissingCredsPrompt] = useState(false);
  const [invalidCredsPrompt, setInvalidCredsPrompt] = useState(false);
  const [connectStatusMsg, setConnectStatusMsg] = useState<{
    type: 'info' | 'error' | 'success';
    text: string;
  } | null>(null);

  const userSlot = pluggyConnections.find((c) => c.slot === 'user');
  const partnerSlot = pluggyConnections.find((c) => c.slot === 'partner');
  const slots: PluggyConnectionSlot[] = [
    userSlot || {
      slot: 'user',
      ownerName: profile.displayName || 'Alan Pires',
      roleLabel: 'Titular',
      itemId: null,
      institutionName: 'Aguardando conexão Pluggy',
      status: 'pending',
      lastSyncAt: null,
      accountsCount: 0,
      transactionsCount: 0,
      totalBalance: 0,
    },
    partnerSlot || {
      slot: 'partner',
      ownerName: profile.partnerName || 'Larissa Ferraz',
      roleLabel: 'Parceira',
      itemId: null,
      institutionName: 'Aguardando conexão Pluggy',
      status: 'pending',
      lastSyncAt: null,
      accountsCount: 0,
      transactionsCount: 0,
      totalBalance: 0,
    },
  ];

  const connectedCount = slots.filter((s) => s.status === 'connected').length;

  const handleOpenPluggyConnectForSlot = async (
    slot: 'user' | 'partner',
    updateItemId?: string | null
  ) => {
    setOpeningSlot(slot);
    setConnectSlot(slot);
    setConnectUpdateItemId(updateItemId || null);
    setConnectStatusMsg(null);
    setMissingCredsPrompt(false);
    setInvalidCredsPrompt(false);
    const scopedClientUserId =
      slot === 'user' ? clientUserId : 'larissa-namorada@tapiocapay.app';

    try {
      const response = await fetch('/api/connect-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientUserId: scopedClientUserId,
          ...(updateItemId ? { itemId: updateItemId } : {}),
        }),
      });
      const data = await response.json();

      if (!response.ok || !data.accessToken) {
        if (data.invalidCredentials) {
          setInvalidCredsPrompt(true);
          setMissingCredsPrompt(true);
          setConnectStatusMsg({
            type: 'error',
            text:
              data.error ||
              'Credenciais Pluggy recusadas pela API (401). Verifique CLIENT_ID e CLIENT_SECRET nos Secrets do servidor.',
          });
          return;
        }
        if (data.missingCredentials) {
          setInvalidCredsPrompt(false);
          setMissingCredsPrompt(true);
          return;
        }
        setConnectStatusMsg({
          type: 'error',
          text:
            data.error ||
            'Não foi possível iniciar o Pluggy Connect no momento. Tente novamente em instantes.',
        });
        return;
      }

      setConnectToken(data.accessToken);
      const ownerDisplay = slot === 'user' ? profile.displayName : `${profile.partnerName} (Namorada)`;
      setConnectStatusMsg({
        type: 'info',
        text: updateItemId
          ? `Pluggy Connect aberto para atualizar credenciais/MFA de ${ownerDisplay}.`
          : `Pluggy Connect aberto para ${ownerDisplay}. Selecione a instituição para sincronizar automaticamente.`,
      });
    } catch (err: any) {
      setConnectStatusMsg({
        type: 'error',
        text: err.message || 'Não foi possível solicitar o Connect Token ao servidor.',
      });
    } finally {
      setOpeningSlot(null);
    }
  };

  const handlePluggyConnectSuccess = async (itemData: any) => {
    const itemId = itemData?.item?.id || connectUpdateItemId;
    const institutionName =
      itemData?.item?.connector?.name || 'Instituição Conectada via Pluggy';
    const targetOwner = connectSlot;
    setConnectToken(null);
    setConnectUpdateItemId(null);
    setConnectStatusMsg({
      type: 'info',
      text: `Importando contas e movimentações de ${institutionName} para ${
        targetOwner === 'user' ? 'Alan' : `${profile.partnerName} (Namorada)`
      }...`,
    });

    try {
      if (itemId) {
        const res = await fetch('/api/pluggy/sync-item', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ itemId, owner: targetOwner, forceRefresh: false }),
        });
        const summary = await res.json();
        if (res.ok) {
          if (onRefreshWorkspace) await onRefreshWorkspace();
          setConnectStatusMsg({
            type: 'success',
            text: `Conta de ${
              targetOwner === 'user' ? 'Alan' : `${profile.partnerName} (Namorada)`
            } conectada (${institutionName}): ${summary.importedAccounts || 0} conta(s) e ${
              summary.importedTransactions || 0
            } lançamento(s) reais sincronizados.`,
          });
          return;
        }
        throw new Error(summary.error || 'Falha ao sincronizar o item conectado.');
      }
      await onSyncPluggyInstitution(institutionName, itemId);
    } catch (err: any) {
      setConnectStatusMsg({
        type: 'error',
        text: err.message || 'Erro ao sincronizar dados da conexão Pluggy.',
      });
    }
  };

  const handleSyncSlot = async (slot: PluggyConnectionSlot) => {
    if (syncingSlot !== null || openingSlot !== null) return;
    if (!slot.itemId) {
      await handleOpenPluggyConnectForSlot(slot.slot);
      return;
    }
    if (slot.needsReconnect) {
      await handleOpenPluggyConnectForSlot(slot.slot, slot.itemId);
      return;
    }
    setSyncingSlot(slot.slot);
    setConnectStatusMsg(null);
    try {
      const res = await fetch('/api/pluggy/sync-item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: slot.itemId, owner: slot.slot, forceRefresh: true }),
      });
      const summary = await res.json();
      if (!res.ok) {
        if (summary.invalidCredentials) {
          setInvalidCredsPrompt(true);
          setMissingCredsPrompt(true);
          setConnectStatusMsg({
            type: 'error',
            text:
              summary.error ||
              'Credenciais Pluggy recusadas pela API (401). Verifique CLIENT_ID e CLIENT_SECRET nos Secrets do servidor.',
          });
          return;
        }
        if (summary.missingCredentials) {
          setInvalidCredsPrompt(false);
          setMissingCredsPrompt(true);
          return;
        }
        throw new Error(summary.error || 'Erro ao atualizar esta conta Pluggy.');
      }
      if (onRefreshWorkspace) await onRefreshWorkspace();
      if (summary.needsReconnect && summary.reconnectItem) {
        setConnectStatusMsg({
          type: 'error',
          text: 'Credenciais expiradas ou MFA solicitado pela instituição. Abrindo Pluggy Connect...',
        });
        await handleOpenPluggyConnectForSlot(slot.slot, summary.reconnectItem.itemId);
        return;
      }
      if (summary.isMeuPluggy || summary.code === 'MEU_PLUGGY_DAILY_UPDATE' || summary.items?.some((i: any) => i.isMeuPluggy)) {
        const tsStr = formatPtBrFullTimestamp(summary.lastUpdatedAt) || 'data indisponível';
        setConnectStatusMsg({
          type: 'info',
          text: `Item MeuPluggy: atualização diária pelo app MeuPluggy. Último sync em ${tsStr}.${
            summary.partialRead ? ' Leitura parcial — último valor conhecido preservado.' : ''
          }`,
        });
        return;
      }
      if (summary.rateLimited409) {
        const ts = formatPtBrFullTimestamp(summary.lastUpdatedAt);
        setConnectStatusMsg({
          type: 'info',
          text: `Já atualizado recentemente${ts ? ` (último sync em ${ts})` : ''}.`,
        });
        return;
      }
      setConnectStatusMsg({
        type: 'success',
        text: `${slot.ownerName} atualizado (${summary.institutionName}): ${
          summary.importedAccounts || 0
        } conta(s) e ${summary.importedTransactions || 0} lançamentos sincronizados.${
          summary.partialRead ? ' (Leitura parcial — último valor conhecido mantido.)' : ''
        }`,
      });
    } catch (err: any) {
      setConnectStatusMsg({
        type: 'error',
        text: err.message || 'Erro ao sincronizar conta Pluggy.',
      });
    } finally {
      setSyncingSlot(null);
    }
  };

  const handleSyncAllActiveSlots = async () => {
    const active = slots.filter((s) => s.itemId);
    if (active.length === 0) {
      await handleOpenPluggyConnectForSlot('user');
      return;
    }
    setSyncingSlot('all');
    setConnectStatusMsg(null);
    try {
      const res = await fetch('/api/pluggy/sync-item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemIds: active.map((s) => ({ itemId: s.itemId, owner: s.slot })),
          forceRefresh: true,
        }),
      });
      const summary = await res.json();
      if (!res.ok) {
        if (summary.invalidCredentials) {
          setInvalidCredsPrompt(true);
          setMissingCredsPrompt(true);
          setConnectStatusMsg({
            type: 'error',
            text:
              summary.error ||
              'Credenciais Pluggy recusadas pela API (401). Verifique CLIENT_ID e CLIENT_SECRET nos Secrets do servidor.',
          });
          return;
        }
        if (summary.missingCredentials) {
          setInvalidCredsPrompt(false);
          setMissingCredsPrompt(true);
          return;
        }
        throw new Error(summary.error || 'Falha ao atualizar contas conectadas.');
      }
      if (onRefreshWorkspace) await onRefreshWorkspace();
      if (summary.needsReconnect && summary.reconnectItem) {
        const targetOwner = summary.reconnectItem.owner === 'partner' ? 'partner' : 'user';
        await handleOpenPluggyConnectForSlot(targetOwner, summary.reconnectItem.itemId);
        return;
      }
      if (summary.isMeuPluggy || summary.code === 'MEU_PLUGGY_DAILY_UPDATE' || summary.items?.some((i: any) => i.isMeuPluggy)) {
        const tsStr = formatPtBrFullTimestamp(summary.lastUpdatedAt) || 'data indisponível';
        setConnectStatusMsg({
          type: 'info',
          text: `Item MeuPluggy: atualização diária pelo app MeuPluggy. Último sync em ${tsStr}.${
            summary.partialRead ? ' Leitura parcial — último valor conhecido preservado.' : ''
          }`,
        });
        return;
      }
      if (summary.rateLimited409) {
        const ts = formatPtBrFullTimestamp(summary.lastUpdatedAt);
        setConnectStatusMsg({
          type: 'info',
          text: `Já atualizado recentemente${ts ? ` (último sync em ${ts})` : ''}.`,
        });
        return;
      }
      setConnectStatusMsg({
        type: 'success',
        text: `${active.length} conta(s) Pluggy sincronizada(s) (${summary.institutionName}) — ${
          summary.importedTransactions || 0
        } movimentações atualizadas.${
          summary.partialRead ? ' (Leitura parcial — último valor conhecido mantido.)' : ''
        }`,
      });
    } catch (err: any) {
      setConnectStatusMsg({
        type: 'error',
        text: err.message || 'Erro ao sincronizar contas Pluggy.',
      });
    } finally {
      setSyncingSlot(null);
    }
  };

  const handleImportUuidForSlot = async (e: React.FormEvent, slot: 'user' | 'partner') => {
    e.preventDefault();
    const raw = (uuidInputs[slot] || '').trim();
    const match = raw.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
    if (!match) {
      setConnectStatusMsg({
        type: 'error',
        text: 'Cole um Item ID Pluggy válido no formato UUID (ex: 7982b3e3-d73a-49f1-bc68-dbf48c8e55a6).',
      });
      return;
    }
    setSyncingSlot(slot);
    setConnectStatusMsg(null);
    try {
      const res = await fetch('/api/pluggy/sync-item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: match[0], owner: slot }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Não foi possível importar este Item ID.');
      if (onRefreshWorkspace) await onRefreshWorkspace();
      setUuidInputs((prev) => ({ ...prev, [slot]: '' }));
      setOpenUuidFormSlot(null);
      setConnectStatusMsg({
        type: 'success',
        text: `Item vinculado à conta de ${
          slot === 'user' ? 'Alan' : `${profile.partnerName} (Namorada)`
        } (${data.institutionName}): ${data.importedAccounts || 0} conta(s) e ${
          data.importedTransactions || 0
        } transações importadas.`,
      });
    } catch (err: any) {
      setConnectStatusMsg({
        type: 'error',
        text: err.message || 'Falha ao importar Item ID da Pluggy.',
      });
    } finally {
      setSyncingSlot(null);
    }
  };

  const handleDisconnect = async (slot: 'user' | 'partner') => {
    setDisconnectingSlot(slot);
    setConnectStatusMsg(null);
    try {
      await onDisconnectSlot(slot);
      setConnectStatusMsg({
        type: 'info',
        text: `Conta Pluggy de ${
          slot === 'user' ? 'Alan' : `${profile.partnerName} (Namorada)`
        } desconectada. Você pode reconectar outra instituição quando quiser.`,
      });
    } catch (err: any) {
      setConnectStatusMsg({
        type: 'error',
        text: err.message || 'Não foi possível desconectar esta conta.',
      });
    } finally {
      setDisconnectingSlot(null);
    }
  };

  const uniqueAccounts = Array.from(
    new Set(transactions.map((t) => t.accountName).filter(Boolean))
  );

  const filteredTransactions = transactions.filter((tx) => {
    const matchesOwner = ownerFilter === 'all' || (tx.owner || 'user') === ownerFilter;
    const isIn = isIncomeTransaction(tx);
    const matchesType =
      txTypeFilter === 'all' ||
      (txTypeFilter === 'inflow' && isIn) ||
      (txTypeFilter === 'outflow' && !isIn);
    const matchesSearch =
      !searchTerm.trim() ||
      cleanTxDescription(tx.description).toLowerCase().includes(searchTerm.toLowerCase()) ||
      tx.merchant.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tx.category.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesAccount =
      selectedAccountFilter === 'all' ||
      tx.accountName.toLowerCase() === selectedAccountFilter.toLowerCase();
    return matchesOwner && matchesType && matchesSearch && matchesAccount;
  });

  const handleExportPluggyCsv = () => {
    if (filteredTransactions.length === 0) return;
    const headers = ['Data', 'Titular', 'Descricao', 'Categoria', 'Instituicao', 'Tipo', 'Valor'];
    const rows = filteredTransactions.map((tx) => [
      tx.date,
      tx.owner === 'partner' ? profile.partnerName.split(' ')[0] : profile.displayName.split(' ')[0],
      cleanTxDescription(tx.description),
      tx.category,
      tx.accountName,
      isIncomeTransaction(tx) ? 'Entrada' : 'Saida',
      tx.amount.toFixed(2).replace('.', ','),
    ]);
    const csv =
      '\uFEFF' +
      [headers, ...rows]
        .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';'))
        .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tapioca-pay-extrato-pluggy-${filteredTransactions.length}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setCsvExported(true);
    setTimeout(() => setCsvExported(false), 2400);
  };

  const displayedTransactions = filteredTransactions.slice(0, visibleLimit);

  return (
    <div className="tp-stagger space-y-6">
      {/* OFFICIAL PLUGGY CONNECT WIDGET MODAL */}
      {connectToken && (
        <PluggyConnect
          connectToken={connectToken}
          updateItem={connectUpdateItemId || undefined}
          includeSandbox={true}
          onSuccess={handlePluggyConnectSuccess}
          onError={(error: any) => {
            setConnectToken(null);
            setConnectUpdateItemId(null);
            setConnectStatusMsg({
              type: 'error',
              text: error?.message || 'Ocorreu um erro durante a conexão no Pluggy Connect.',
            });
          }}
          onClose={() => {
            setConnectToken(null);
            setConnectUpdateItemId(null);
          }}
        />
      )}

      {/* TAPIOCA PAY MASTHEAD — PLUGGY 2-ACCOUNT ARCHITECTURE */}
      <section
        aria-label="Central Pluggy 2 Contas do Casal"
        className="glass-card rounded-[28px] p-6 flex flex-col lg:flex-row lg:items-end justify-between gap-5"
      >
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#0E4D2A] dark:text-[#79C70D]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Open Finance Pluggy · Arquitetura Direta de 2 Contas</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.06] text-[#0E2A12] dark:text-[#FBF6EA]">
            Conexões do Casal:{' '}
            <span className="text-[#0E4D2A] dark:text-[#79C70D]">Alan</span> &amp;{' '}
            <span className="text-[#C83E2B] dark:text-[#F9735B]">{profile.partnerName}</span>
          </h1>
          <p className="text-xs sm:text-[13px] text-[#4D6250] dark:text-[#B5CEBC] leading-relaxed">
            Conecte 2 contas Pluggy sincronizadas: 1 para Alan (Titular) e 1 para{' '}
            {profile.partnerName} (Namorada). O saldo e os lançamentos entram automaticamente na
            divisão 50/50.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center gap-3 shrink-0">
          <div className="flex items-center gap-3 glass-row px-4 py-2.5 rounded-2xl">
            <img
              src="/assets/aistudio/Mascote_Tapioca_Sorridente_e049c6ad.png"
              alt="Tapioca Pay Pluggy"
              className="w-10 h-10 object-contain shrink-0"
            />
            <div className="border-l border-[#0E2A12]/10 dark:border-[#FBF6EA]/12 pl-3 pr-1">
              <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#4D6250] dark:text-[#B5CEBC]">
                Sincronização
              </div>
              <div className="font-display-num text-base font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] whitespace-nowrap tabular-nums">
                {connectedCount} de 2 ativas
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSyncAllActiveSlots}
            disabled={syncingSlot === 'all'}
            className="min-h-[48px] px-5 py-3 rounded-2xl bg-[#79C70D] hover:bg-[#6FB70B] xbox-tile disabled:opacity-60 text-[#0E2A12] text-xs font-extrabold flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${syncingSlot === 'all' ? 'animate-spin' : ''}`} />
            <span>{syncingSlot === 'all' ? 'Sincronizando...' : 'Atualizar agora'}</span>
          </button>
        </div>
      </section>

      {missingCredsPrompt && (
        <div
          role="status"
          className="glass-card rounded-[26px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <EmptyStateVaultIllustration className="w-12 h-12 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#0E2A12] dark:text-[#FBF6EA]">
                {invalidCredsPrompt
                  ? 'Credenciais Pluggy recusadas pela API (401)'
                  : 'Pronto para conectar via Open Finance'}
              </p>
              <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-0.5 leading-relaxed">
                {invalidCredsPrompt ? (
                  <>
                    Verifique <code className="font-code">CLIENT_ID</code> e{' '}
                    <code className="font-code">CLIENT_SECRET</code> nos Secrets do servidor
                    (confira se não há aspas extras ou chaves desatualizadas).
                  </>
                ) : (
                  <>
                    Defina <code className="font-code">CLIENT_ID</code> e{' '}
                    <code className="font-code">CLIENT_SECRET</code> nas variáveis do servidor para
                    gerar o Pluggy Connect Token com segurança.
                  </>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleOpenPluggyConnectForSlot(connectSlot)}
            className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl bg-[#79C70D] hover:bg-[#6FB70B] text-[#0E2A12] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Conectar Pluggy</span>
          </button>
        </div>
      )}

      {connectStatusMsg && (
        <div
          role="status"
          className={`p-4 rounded-2xl text-xs flex items-start gap-2.5 ${
            connectStatusMsg.type === 'error'
              ? 'bg-[#FFB81C]/15 text-[#8A5A00] dark:text-[#FFB81C]'
              : connectStatusMsg.type === 'success'
                ? 'bg-[#79C70D]/18 text-[#0E4D2A] dark:text-[#79C70D]'
                : 'glass-card text-[#0E2A12] dark:text-[#FBF6EA]'
          }`}
        >
          {connectStatusMsg.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <div className="flex-1">{connectStatusMsg.text}</div>
        </div>
      )}

      {/* 2 DEDICATED COUPLE PLUGGY SLOTS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {slots.map((slot) => {
          const isConnected = slot.status === 'connected';
          const isPartner = slot.slot === 'partner';
          const isSyncing = syncingSlot === slot.slot;
          const isOpening = openingSlot === slot.slot;
          const isDisconnecting = disconnectingSlot === slot.slot;
          const showUuidForm = openUuidFormSlot === slot.slot;

          return (
            <SpotlightBento key={slot.slot} hoverLift className="p-6">
              <div className="flex flex-col justify-between h-full gap-5">
                <div className="space-y-4">
                  {/* Top Identity Row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center font-mono-num font-extrabold text-xs shrink-0 ${
                          isPartner
                            ? 'bg-[#C83E2B] dark:bg-[#F9735B] text-[#FFFCF5] dark:text-[#0E2A12]'
                            : 'bg-[#0E4D2A] dark:bg-[#79C70D] text-[#79C70D] dark:text-[#0E2A12]'
                        }`}
                      >
                        {slot.ownerName.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-xl font-extrabold tracking-[-0.02em] text-[#0E2A12] dark:text-[#FBF6EA]">
                            {slot.ownerName}
                          </h2>
                          <span className="text-[11px] font-semibold text-[#4D6250] dark:text-[#B5CEBC]">
                            · {slot.roleLabel}
                          </span>
                        </div>
                        <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC]">
                          {isConnected
                            ? slot.institutionName
                            : 'Nenhuma conta Pluggy vinculada ainda'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs font-extrabold shrink-0">
                      <span
                        className={
                          isConnected
                            ? 'text-[#0E4D2A] dark:text-[#79C70D]'
                            : 'text-[#C83E2B] dark:text-[#F9735B]'
                        }
                      >
                        {isConnected ? 'Conectada' : 'Pendente'}
                      </span>
                    </div>
                  </div>

                  {/* Metrics or Onboarding Callout */}
                  {isConnected ? (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#0E2A12]/8 dark:divide-[#FBF6EA]/10 rounded-2xl glass-row">
                        <div className="p-3.5">
                          <div className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#4D6250] dark:text-[#B5CEBC]">
                            Saldo Total
                          </div>
                          <div className="font-display-num text-lg font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] mt-1 tabular-nums">
                            <NumberTicker value={slot.totalBalance} prefix="R$ " />
                          </div>
                          <div className="text-[10px] font-mono-num text-[#4D6250] dark:text-[#B5CEBC] mt-0.5 tabular-nums">
                            Conta R$ {formatBRL(slot.checkingBalance ?? 0)} · Inv. R$ {formatBRL(slot.investmentsBalance ?? 0)}
                          </div>
                        </div>
                        <div className="p-3.5 flex sm:block items-center justify-between">
                          <div className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#4D6250] dark:text-[#B5CEBC]">
                            Contas
                          </div>
                          <div className="font-display-num text-lg font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] sm:mt-1 tabular-nums">
                            {slot.accountsCount}
                          </div>
                        </div>
                        <div className="p-3.5 flex sm:block items-center justify-between">
                          <div className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#4D6250] dark:text-[#B5CEBC]">
                            Movimentações
                          </div>
                          <div className="font-display-num text-lg font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] sm:mt-1 tabular-nums">
                            {slot.transactionsCount}
                          </div>
                        </div>
                      </div>
                      {(slot.statusMessage || slot.lastUpdatedAt || slot.lastSyncAt) && (
                        <div className="text-[11px] font-medium text-[#0E4D2A] dark:text-[#79C70D] leading-snug">
                          {slot.statusMessage ||
                            `Último sync em ${formatPtBrFullTimestamp(slot.lastUpdatedAt || slot.lastSyncAt)}.`}
                          {slot.partialRead && (
                            <span className="block text-[10px] text-[#8A5A00] dark:text-[#FFB81C]">
                              {slot.partialReadMessage || 'Leitura parcial — último valor conhecido preservado.'}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl glass-row flex items-center gap-3.5">
                      <EmptyStateVaultIllustration className="w-14 h-14 shrink-0" />
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#0E2A12] dark:text-[#FBF6EA]">
                          <Sparkles className="w-3.5 h-3.5 text-[#C83E2B] dark:text-[#F9735B] shrink-0" />
                          <span>Pronto para conectar a conta da {profile.partnerName} (Namorada)</span>
                        </div>
                        <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] leading-relaxed">
                          Clique abaixo para abrir o Pluggy Connect ou cole o Item ID da conta dela
                          para unificar faturas, saldo e a divisão 50/50 do casal.
                        </p>
                      </div>
                    </div>
                  )}

                  {slot.itemId && (
                    <div className="text-[11px] font-code text-[#4D6250] dark:text-[#B5CEBC]">
                      Item ID: {slot.itemId}
                    </div>
                  )}
                </div>

                {/* Slot Actions Footer */}
                <div className="space-y-3 pt-3.5 border-t border-[#0E2A12]/8 dark:border-[#FBF6EA]/10">
                  <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenPluggyConnectForSlot(slot.slot)}
                      disabled={isOpening}
                      className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs font-extrabold flex items-center justify-center sm:justify-start gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        isConnected
                          ? 'glass-row text-[#0E2A12] dark:text-[#FBF6EA] hover:bg-[#79C70D] hover:text-[#0E2A12]'
                          : 'bg-[#79C70D] hover:bg-[#6FB70B] text-[#0E2A12]'
                      }`}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>
                        {isOpening
                          ? 'Abrindo Pluggy...'
                          : isConnected
                            ? 'Trocar Banco (Pluggy)'
                            : `Conectar Conta ${isPartner ? 'da Larissa' : 'do Alan'}`}
                      </span>
                    </button>

                    {isConnected && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSyncSlot(slot)}
                          disabled={isSyncing}
                          className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-2xl text-xs font-extrabold bg-[#79C70D] hover:bg-[#6FB70B] text-[#0E2A12] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                          <span>{isSyncing ? 'Sincronizando...' : 'Sincronizar'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDisconnect(slot.slot)}
                          disabled={isDisconnecting}
                          className="min-h-[44px] px-3.5 py-2 rounded-2xl text-xs font-bold text-[#C83E2B] dark:text-[#F9735B] hover:bg-[#FDF2F0] dark:hover:bg-[#231210] flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Unlink className="w-3.5 h-3.5" />
                          <span>{isDisconnecting ? 'Removendo...' : 'Desconectar'}</span>
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setOpenUuidFormSlot(showUuidForm ? null : slot.slot)}
                      className="min-h-[44px] px-3.5 py-2 rounded-2xl text-xs font-semibold text-[#4D6250] dark:text-[#B5CEBC] hover:text-[#0E2A12] dark:hover:text-[#FBF6EA] hover:bg-[#F2EAD7]/70 dark:hover:bg-[#08331B]/70 flex items-center justify-center sm:justify-start gap-1 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>{showUuidForm ? 'Ocultar UUID' : 'Vincular via Item ID'}</span>
                    </button>
                  </div>

                  {showUuidForm && (
                    <form
                      onSubmit={(e) => handleImportUuidForSlot(e, slot.slot)}
                      className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1"
                    >
                      <input
                        type="text"
                        value={uuidInputs[slot.slot]}
                        onChange={(e) =>
                          setUuidInputs((prev) => ({ ...prev, [slot.slot]: e.target.value }))
                        }
                        placeholder={`Cole o Item ID UUID da Pluggy (${
                          slot.slot === 'user' ? 'Alan' : 'Larissa'
                        })...`}
                        aria-label={`Item ID Pluggy para ${slot.ownerName}`}
                        className="flex-1 min-h-[44px] px-3.5 py-2 text-xs font-code rounded-2xl glass-row text-[#0E2A12] dark:text-[#FBF6EA]"
                      />
                      <button
                        type="submit"
                        disabled={isSyncing}
                        className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#79C70D] hover:bg-[#6FB70B] text-[#0E2A12] text-xs font-extrabold cursor-pointer whitespace-nowrap"
                      >
                        {isSyncing ? 'Importando...' : 'Importar Item'}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </SpotlightBento>
          );
        })}
      </div>

      {/* CARTÕES & CONTAS SINCRONIZADAS */}
      <SpotlightBento as="section" aria-label="Cartões e Contas Conectadas" className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-[-0.02em] text-[#0E2A12] dark:text-[#FBF6EA]">
              Cartões &amp; Contas Sincronizadas ({creditCards.length})
            </h2>
            <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-0.5">
              Inspecione faturas e limites importados automaticamente das conexões Pluggy
            </p>
          </div>
        </div>

        {creditCards.length === 0 ? (
          <div className="p-8 rounded-2xl glass-row text-center flex flex-col items-center gap-3">
            <img
              src="/assets/aistudio/Mascote_Tapioca_Sorridente_e049c6ad.png"
              alt="Mascote Tapioca Pay"
              className="w-14 h-14 object-contain"
            />
            <div className="space-y-1">
              <h3 className="text-sm font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                Nenhum cartão ou conta vinculada
              </h3>
              <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] max-w-sm mx-auto">
                Conecte a conta bancária de Alan ou de {profile.partnerName} no topo para sincronizar faturas e limites em tempo real via Open Finance.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {creditCards.map((card) => {
              const isPartnerCard = card.owner === 'partner';
              return (
                <div
                  key={card.id}
                  className="p-5 rounded-2xl glass-row xbox-tile flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <BankEmblem institution={card.name} size="md" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">
                          <UserCheck className="w-3 h-3 shrink-0" />
                          <span>
                            {isPartnerCard ? `${profile.partnerName} (Namorada)` : 'Alan (Titular)'}
                          </span>
                        </div>
                        <h3 className="text-sm font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] mt-0.5 leading-snug">
                          {card.name}
                        </h3>
                        <span className="text-[11px] font-display-num text-[#4D6250] dark:text-[#B5CEBC] tabular-nums">
                          Vence {card.dueDate} · {card.status}
                        </span>
                      </div>
                    </div>
                    <CreditCard className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D] shrink-0" />
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[#0E2A12]/8 dark:border-[#FBF6EA]/10 text-xs">
                    <div>
                      <div className="text-[#4D6250] dark:text-[#B5CEBC] text-[11px]">
                        Fatura / Saldo
                      </div>
                      <div className="font-display-num font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] text-base tabular-nums">
                        R$ {formatBRL(card.currentInvoice)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[#4D6250] dark:text-[#B5CEBC] text-[11px]">
                        Limite Livre
                      </div>
                      <div className="font-display-num font-extrabold text-[#0E4D2A] dark:text-[#79C70D] text-base tabular-nums">
                        R$ {formatBRL(card.availableLimit)}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenInvoiceModal(card)}
                    className="min-h-[42px] w-full py-2 text-xs font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] bg-[#FFFCF5]/90 dark:bg-[#08331B]/75 hover:bg-[#79C70D] hover:text-[#0E2A12] rounded-2xl transition-colors cursor-pointer"
                  >
                    Ver Lançamentos
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </SpotlightBento>

      {/* EXTRATO UNIFICADO OPEN FINANCE */}
      <SpotlightBento as="section" aria-label="Extrato Unificado Open Finance" className="p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-[-0.02em] text-[#0E2A12] dark:text-[#FBF6EA]">
              Extrato Unificado ({filteredTransactions.length})
            </h2>
            <p className="text-xs font-display-num text-[#4D6250] dark:text-[#B5CEBC] tabular-nums mt-0.5">
              Exibindo {displayedTransactions.length} de {filteredTransactions.length} movimentações
              reais via Pluggy
            </p>
          </div>

          <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2">
            {/* Segmented Owner Filter */}
            <div className="p-1 glass-row rounded-2xl grid grid-cols-3 sm:inline-flex items-center gap-1">
              {(
                [
                  { id: 'all', label: 'Casal' },
                  { id: 'user', label: profile.displayName.split(' ')[0] || 'Titular' },
                  { id: 'partner', label: profile.partnerName.split(' ')[0] || 'Parceira' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setOwnerFilter(tab.id);
                    setVisibleLimit(30);
                  }}
                  className={`min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 text-xs font-extrabold rounded-xl transition-colors cursor-pointer ${
                    ownerFilter === tab.id
                      ? 'bg-[#79C70D] text-[#0E2A12] shadow-xs'
                      : 'text-[#4D6250] dark:text-[#B5CEBC] hover:text-[#0E2A12] dark:hover:text-[#FBF6EA]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Inflow / Outflow Filter */}
            <div className="p-1 glass-row rounded-2xl grid grid-cols-3 sm:inline-flex items-center gap-1">
              {(
                [
                  { id: 'all', label: 'Tudo' },
                  { id: 'outflow', label: 'Saídas' },
                  { id: 'inflow', label: 'Entradas' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setTxTypeFilter(tab.id);
                    setVisibleLimit(30);
                  }}
                  className={`min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 text-xs font-extrabold rounded-xl transition-colors cursor-pointer ${
                    txTypeFilter === tab.id
                      ? 'bg-[#79C70D] text-[#0E2A12] shadow-xs'
                      : 'text-[#4D6250] dark:text-[#B5CEBC] hover:text-[#0E2A12] dark:hover:text-[#FBF6EA]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <div className="relative flex-1 min-w-[160px] sm:flex-initial">
                <Search className="w-3.5 h-3.5 text-[#4D6250] dark:text-[#B5CEBC] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar lançamento..."
                  aria-label="Buscar lançamento no extrato Open Finance"
                  className="w-full min-h-[44px] sm:min-h-[40px] pl-9 pr-3.5 py-1.5 text-xs rounded-2xl glass-row text-[#0E2A12] dark:text-[#FBF6EA] sm:w-48"
                />
              </div>

              <select
                value={selectedAccountFilter}
                onChange={(e) => {
                  setSelectedAccountFilter(e.target.value);
                  setVisibleLimit(30);
                }}
                aria-label="Filtrar por instituição"
                className="min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-2xl glass-row text-[#0E2A12] dark:text-[#FBF6EA] max-w-[165px] sm:max-w-none"
              >
                <option value="all">Todas as instituições</option>
                {uniqueAccounts.map((acc) => (
                  <option key={acc} value={acc}>
                    {acc}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={filteredTransactions.length === 0}
                onClick={handleExportPluggyCsv}
                title="Exportar extrato filtrado (.csv)"
                aria-label="Exportar extrato filtrado em CSV"
                className="min-w-[44px] min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 text-xs font-bold rounded-2xl glass-row hover:bg-[#79C70D] hover:text-[#0E2A12] disabled:opacity-50 text-[#0E2A12] dark:text-[#FBF6EA] flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{csvExported ? 'Baixado ✓' : '.csv'}</span>
              </button>
            </div>
          </div>
        </div>

        {displayedTransactions.length === 0 ? (
          <div className="p-8 rounded-2xl glass-row text-center space-y-2">
            <p className="text-xs font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
              Nenhuma movimentação encontrada para este filtro.
            </p>
            <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC]">
              {ownerFilter === 'partner'
                ? `Conecte a conta Pluggy de ${profile.partnerName} (Namorada) no card acima para ver seus lançamentos aqui.`
                : 'Tente limpar a busca ou sincronizar as contas conectadas.'}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Tap-Row List */}
            <div className="md:hidden divide-y divide-[#0E2A12]/8 dark:divide-[#FBF6EA]/10 text-xs">
              {displayedTransactions.map((tx) => {
                const isPartnerTx = tx.owner === 'partner';
                const positive = isIncomeTransaction(tx);
                return (
                  <div key={tx.id} className="py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-xs mt-1.5 shrink-0 ${
                          isPartnerTx
                            ? 'bg-[#C83E2B] dark:bg-[#F9735B]'
                            : 'bg-[#79C70D]'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-[#0E2A12] dark:text-[#FBF6EA]">
                          {cleanTxDescription(tx.description)}
                        </div>
                        <div className="text-[11px] font-display-num text-[#4D6250] dark:text-[#B5CEBC] mt-0.5 tabular-nums">
                          {tx.date} · {isPartnerTx ? profile.partnerName.split(' ')[0] : 'Alan'} ·{' '}
                          {tx.accountName}
                        </div>
                      </div>
                    </div>
                    <div
                      className={`font-display-num text-sm font-extrabold whitespace-nowrap shrink-0 tabular-nums ${
                        positive
                          ? 'text-[#0E4D2A] dark:text-[#79C70D]'
                          : 'text-[#0E2A12] dark:text-[#FBF6EA]'
                      }`}
                    >
                      {positive ? '+ ' : '– '}R$ {formatBRL(tx.amount)}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop High-Density Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#0E2A12]/12 dark:border-[#FBF6EA]/15 text-[11px] uppercase tracking-[0.06em] text-[#4D6250] dark:text-[#B5CEBC] font-bold">
                    <th className="py-3 pr-4">Data</th>
                    <th className="py-3 pr-4">Titular</th>
                    <th className="py-3 pr-4">Estabelecimento / Descrição</th>
                    <th className="py-3 pr-4">Instituição</th>
                    <th className="py-3 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0E2A12]/8 dark:divide-[#FBF6EA]/10">
                  {displayedTransactions.map((tx) => {
                    const isPartnerTx = tx.owner === 'partner';
                    const positive = isIncomeTransaction(tx);
                    return (
                      <tr
                        key={tx.id}
                        className="hover:bg-[#F2EAD7]/55 dark:hover:bg-[#0E4D2A]/45 transition-colors"
                      >
                        <td className="py-3 pr-4 font-display-num text-xs text-[#4D6250] dark:text-[#B5CEBC] whitespace-nowrap tabular-nums">
                          {tx.date}
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0E2A12] dark:text-[#FBF6EA]">
                            <span
                              className={`w-2 h-2 rounded-xs ${
                                isPartnerTx
                                  ? 'bg-[#C83E2B] dark:bg-[#F9735B]'
                                  : 'bg-[#79C70D]'
                              }`}
                            />
                            {isPartnerTx ? profile.partnerName.split(' ')[0] : 'Alan'}
                          </span>
                        </td>
                        <td className="py-3 pr-4 font-semibold text-[#0E2A12] dark:text-[#FBF6EA]">
                          {cleanTxDescription(tx.description)}
                        </td>
                        <td className="py-3 pr-4 text-[#4D6250] dark:text-[#B5CEBC] whitespace-nowrap">
                          {tx.accountName}
                        </td>
                        <td
                          className={`py-3 text-right font-display-num text-sm font-extrabold whitespace-nowrap tabular-nums ${
                            positive
                              ? 'text-[#0E4D2A] dark:text-[#79C70D]'
                              : 'text-[#0E2A12] dark:text-[#FBF6EA]'
                          }`}
                        >
                          {positive ? '+ ' : '– '}R$ {formatBRL(tx.amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {filteredTransactions.length > visibleLimit && (
          <div className="mt-4 pt-3 border-t border-[#0E2A12]/8 dark:border-[#FBF6EA]/10 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setVisibleLimit((prev) => prev + 50)}
              className="min-h-[40px] px-4 py-2 text-xs font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] glass-row hover:bg-[#79C70D] hover:text-[#0E2A12] rounded-2xl transition-colors cursor-pointer"
            >
              Carregar +50 lançamentos
            </button>
            <button
              type="button"
              onClick={() => setVisibleLimit(filteredTransactions.length)}
              className="min-h-[40px] px-4 py-2 text-xs font-display-num font-bold text-[#4D6250] dark:text-[#B5CEBC] hover:text-[#0E4D2A] dark:hover:text-[#79C70D] hover:underline cursor-pointer tabular-nums"
            >
              Mostrar todos ({filteredTransactions.length})
            </button>
          </div>
        )}
      </SpotlightBento>
    </div>
  );
}
