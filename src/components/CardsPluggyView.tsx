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
  accountsCount: number;
  transactionsCount: number;
  totalBalance: number;
  creditInvoiceTotal?: number;
  accounts?: PluggyAccountSummary[];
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
      if (summary.rateLimited409) {
        const ts = summary.lastUpdatedAt
          ? new Date(summary.lastUpdatedAt).toLocaleString('pt-BR', {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            })
          : '';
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
        } conta(s) e ${summary.importedTransactions || 0} lançamentos sincronizados.`,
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
      if (summary.rateLimited409) {
        const ts = summary.lastUpdatedAt
          ? new Date(summary.lastUpdatedAt).toLocaleString('pt-BR', {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            })
          : '';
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
        } movimentações atualizadas.`,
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
    const headers = ['Data', 'Titular', 'Descricao', 'Categoria', 'Instituicao', 'Tipo', 'Valor'];
    const rows = filteredTransactions.map((tx) => [
      tx.date,
      tx.owner === 'partner' ? profile.partnerName.split(' ')[0] : 'Alan',
      cleanTxDescription(tx.description),
      tx.category,
      tx.accountName,
      isIncomeTransaction(tx) ? 'Entrada' : 'Saida',
      tx.amount.toFixed(2),
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';'))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tapioca-pay-extrato-pluggy-${filteredTransactions.length}.csv`;
    a.click();
    URL.revokeObjectURL(url);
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
        className="glass-card rounded-[24px] bg-[#FFFCF5] dark:bg-[#0C3E22] border border-[#E3DAC5] dark:border-[#1B5E36] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-end justify-between gap-5"
      >
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0E4D2A] dark:text-[#79C70D]">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Open Finance Pluggy · Arquitetura Direta de 2 Contas</span>
          </div>
          <h1 className="font-broadsheet text-2xl sm:text-3xl font-semibold tracking-[-0.025em] leading-[1.08] text-[#0E2A12] dark:text-[#FBF6EA]">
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
          <div className="flex items-center gap-3 bg-[#F2EAD7] dark:bg-[#08331B] border border-[#E3DAC5] dark:border-[#1B5E36] px-4 py-2.5 rounded-2xl">
            <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#FFFCF5] dark:bg-[#0E4D2A] border border-[#FFB81C]/45 p-0.5 shrink-0">
              <img
                src="/assets/aistudio/Mascote_Tapioca_Sorridente_e049c6ad.png"
                alt="Tapioca Pay Pluggy"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="border-l border-[#E3DAC5] dark:border-[#1B5E36] pl-3 pr-1">
              <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#4D6250] dark:text-[#B5CEBC]">
                Sincronização
              </div>
              <div className="font-display-num text-base font-bold text-[#0E2A12] dark:text-[#FBF6EA] whitespace-nowrap tabular-nums">
                {connectedCount} de 2 ativas
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSyncAllActiveSlots}
            disabled={syncingSlot === 'all'}
            className="min-h-[46px] px-5 py-3 rounded-full bg-[#79C70D] hover:bg-[#6FB70B] disabled:opacity-60 text-[#0E2A12] text-xs font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingSlot === 'all' ? 'animate-spin' : ''}`} />
            <span>{syncingSlot === 'all' ? 'Sincronizando...' : 'Atualizar agora'}</span>
          </button>
        </div>
      </section>

      {missingCredsPrompt && (
        <div
          role="status"
          className="glass-card rounded-[24px] bg-[#FFFCF5] dark:bg-[#0C3E22] border border-[#E3DAC5] dark:border-[#1B5E36] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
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
            className="min-h-[40px] px-4 py-2 rounded-full bg-[#79C70D] hover:bg-[#6FB70B] text-[#0E2A12] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Conectar Pluggy</span>
          </button>
        </div>
      )}

      {connectStatusMsg && (
        <div
          role="status"
          className={`p-3.5 rounded-2xl border text-xs flex items-start gap-2.5 ${
            connectStatusMsg.type === 'error'
              ? 'bg-amber-500/10 border-[#FFB81C]/35 text-[#8A5A00] dark:text-[#FFB81C]'
              : connectStatusMsg.type === 'success'
                ? 'bg-[#79C70D]/15 border-[#79C70D]/35 text-[#0E4D2A] dark:text-[#79C70D]'
                : 'bg-[#F2EAD7] dark:bg-[#0C3E22] border-[#E3DAC5] dark:border-[#1B5E36] text-[#0E2A12] dark:text-[#FBF6EA]'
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
            <SpotlightBento key={slot.slot} className="p-5 sm:p-6">
              <div className="flex flex-col justify-between h-full gap-5">
                <div className="space-y-4">
                  {/* Top Identity Row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-lg flex items-center justify-center font-mono-num font-bold text-xs shrink-0 ${
                          isPartner
                            ? 'bg-[#C83E2B] dark:bg-[#F9735B] text-white dark:text-[#0B130F]'
                            : 'bg-[#0B130F] dark:bg-[#8CE02C] text-[#8CE02C] dark:text-[#0B130F]'
                        }`}
                      >
                        {slot.ownerName.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h2 className="font-broadsheet text-xl font-semibold text-[#0B130F] dark:text-[#F2F6F0] truncate">
                            {slot.ownerName}
                          </h2>
                          <span className="text-[11px] font-medium text-[#5F5D4D] dark:text-[#8B9B8E]">
                            · {slot.roleLabel}
                          </span>
                        </div>
                        <p className="text-xs text-[#5F5D4D] dark:text-[#8B9B8E] truncate">
                          {isConnected
                            ? slot.institutionName
                            : 'Nenhuma conta Pluggy vinculada ainda'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs font-semibold shrink-0">
                      <span
                        className={
                          isConnected
                            ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                            : 'text-[#C83E2B] dark:text-[#F9735B]'
                        }
                      >
                        {isConnected ? 'Conectada' : 'Pendente'}
                      </span>
                    </div>
                  </div>

                  {/* Metrics or Onboarding Callout */}
                  {isConnected ? (
                    <div className="grid grid-cols-3 divide-x divide-[#E2D8C2] dark:divide-[#1B2820] rounded-xl bg-[#F5EFE3]/60 dark:bg-[#09110C] border border-[#E2D8C2] dark:border-[#1B2820]">
                      <div className="p-3.5">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#5F5D4D] dark:text-[#8B9B8E]">
                          Saldo / Limite
                        </div>
                        <div className="font-display-num text-lg font-bold text-[#0B130F] dark:text-[#F2F6F0] mt-1 tabular-nums">
                          <NumberTicker value={slot.totalBalance} prefix="R$ " />
                        </div>
                      </div>
                      <div className="p-3.5">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#5F5D4D] dark:text-[#8B9B8E]">
                          Contas
                        </div>
                        <div className="font-display-num text-lg font-bold text-[#0B130F] dark:text-[#F2F6F0] mt-1 tabular-nums">
                          {slot.accountsCount}
                        </div>
                      </div>
                      <div className="p-3.5">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#5F5D4D] dark:text-[#8B9B8E]">
                          Movimentações
                        </div>
                        <div className="font-display-num text-lg font-bold text-[#0B130F] dark:text-[#F2F6F0] mt-1 tabular-nums">
                          {slot.transactionsCount}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-[#F5EFE3]/60 dark:bg-[#09110C] border border-dashed border-[#D4C9B1] dark:border-[#24362A] flex items-center gap-3.5">
                      <EmptyStateVaultIllustration className="w-14 h-14 shrink-0" />
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0B130F] dark:text-[#F2F6F0]">
                          <Sparkles className="w-3.5 h-3.5 text-[#C83E2B] dark:text-[#F9735B] shrink-0" />
                          <span>Pronto para conectar a conta da {profile.partnerName} (Namorada)</span>
                        </div>
                        <p className="text-xs text-[#5F5D4D] dark:text-[#8B9B8E] leading-relaxed">
                          Clique abaixo para abrir o Pluggy Connect ou cole o Item ID da conta dela
                          para unificar faturas, saldo e a divisão 50/50 do casal.
                        </p>
                      </div>
                    </div>
                  )}

                  {slot.itemId && (
                    <div className="text-[11px] font-code text-[#5F5D4D] dark:text-[#8B9B8E] truncate">
                      Item ID: {slot.itemId}
                    </div>
                  )}
                </div>

                {/* Slot Actions Footer */}
                <div className="space-y-3 pt-3 border-t border-[#E2D8C2] dark:border-[#1B2820]">
                  <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenPluggyConnectForSlot(slot.slot)}
                      disabled={isOpening}
                      className={`min-h-[42px] sm:min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-center sm:justify-start gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        isConnected
                          ? 'bg-[#EDE5D3] dark:bg-[#111A14] text-[#0B130F] dark:text-[#F2F6F0] hover:border-[#0B130F]/30 dark:hover:border-[#8CE02C]/40 border border-[#E2D8C2] dark:border-[#1B2820]'
                          : 'bg-[#0B130F] hover:bg-[#192820] dark:bg-[#8CE02C] dark:hover:bg-[#9AE83E] text-white dark:text-[#0B130F]'
                      }`}
                    >
                      <ExternalLink
                        className={`w-3.5 h-3.5 ${
                          isConnected ? 'text-[#3F8A0E] dark:text-[#8CE02C]' : ''
                        }`}
                      />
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
                          className="flex-1 sm:flex-initial min-h-[42px] sm:min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0B130F] hover:bg-[#192820] dark:bg-[#8CE02C] dark:hover:bg-[#9AE83E] text-white dark:text-[#0B130F] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                          <span>{isSyncing ? 'Sincronizando...' : 'Sincronizar'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDisconnect(slot.slot)}
                          disabled={isDisconnecting}
                          className="min-h-[42px] sm:min-h-[38px] px-3 py-2 rounded-lg text-xs font-medium text-[#C83E2B] dark:text-[#F9735B] hover:bg-[#FDF2F0] dark:hover:bg-[#231210] border border-[#C83E2B]/30 dark:border-[#F9735B]/30 sm:border-transparent flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Unlink className="w-3.5 h-3.5" />
                          <span>{isDisconnecting ? 'Removendo...' : 'Desconectar'}</span>
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setOpenUuidFormSlot(showUuidForm ? null : slot.slot)}
                      className="min-h-[40px] sm:min-h-[38px] px-3 py-2 rounded-lg text-xs font-medium text-[#5F5D4D] dark:text-[#8B9B8E] hover:text-[#0B130F] dark:hover:text-[#F2F6F0] hover:bg-[#EDE5D3] dark:hover:bg-[#111A14] flex items-center justify-center sm:justify-start gap-1 transition-colors cursor-pointer whitespace-nowrap"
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
                        className="flex-1 min-h-[42px] px-3 py-2 text-xs font-code rounded-lg border border-[#E2D8C2] dark:border-[#1B2820] bg-[#F5EFE3]/60 dark:bg-[#09110C] text-[#0B130F] dark:text-[#F2F6F0]"
                      />
                      <button
                        type="submit"
                        disabled={isSyncing}
                        className="min-h-[42px] px-4 py-2 rounded-lg bg-[#0B130F] hover:bg-[#192820] dark:bg-[#8CE02C] dark:hover:bg-[#9AE83E] text-white dark:text-[#0B130F] text-xs font-semibold cursor-pointer whitespace-nowrap"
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
      <SpotlightBento as="section" aria-label="Cartões e Contas Conectadas" className="p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-broadsheet text-xl font-semibold text-[#0B130F] dark:text-[#F2F6F0]">
              Cartões &amp; Contas Sincronizadas ({creditCards.length})
            </h2>
            <p className="text-xs text-[#5F5D4D] dark:text-[#8B9B8E]">
              Inspecione faturas e limites importados automaticamente das conexões Pluggy
            </p>
          </div>
        </div>

        {creditCards.length === 0 ? (
          <div className="p-6 rounded-xl bg-[#F5EFE3]/60 dark:bg-[#09110C] border border-dashed border-[#D4C9B1] dark:border-[#24362A] text-center text-xs text-[#5F5D4D] dark:text-[#8B9B8E]">
            Nenhuma conta ou cartão sincronizado ainda. Conecte a conta de Alan ou da{' '}
            {profile.partnerName} acima para carregar os cartões em tempo real.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {creditCards.map((card) => {
              const isPartnerCard = card.owner === 'partner';
              return (
                <div
                  key={card.id}
                  className="p-4 rounded-xl border border-[#E2D8C2] dark:border-[#1B2820] bg-[#F5EFE3]/60 dark:bg-[#09110C] flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <BankEmblem institution={card.name} size="md" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] text-[#5F5D4D] dark:text-[#8B9B8E]">
                          <UserCheck className="w-3 h-3 shrink-0" />
                          <span className="truncate">
                            {isPartnerCard ? `${profile.partnerName} (Namorada)` : 'Alan (Titular)'}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-[#0B130F] dark:text-[#F2F6F0] mt-0.5 truncate">
                          {card.name}
                        </h3>
                        <span className="text-[11px] font-display-num text-[#5F5D4D] dark:text-[#8B9B8E] tabular-nums">
                          Vence {card.dueDate} · {card.status}
                        </span>
                      </div>
                    </div>
                    <CreditCard className="w-4 h-4 text-[#3F8A0E] dark:text-[#8CE02C] shrink-0" />
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-[#E2D8C2] dark:border-[#1B2820] text-xs">
                    <div>
                      <div className="text-[#5F5D4D] dark:text-[#8B9B8E] text-[11px]">
                        Fatura / Saldo
                      </div>
                      <div className="font-display-num font-bold text-[#0B130F] dark:text-[#F2F6F0] text-base tabular-nums">
                        R$ {formatBRL(card.currentInvoice)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[#5F5D4D] dark:text-[#8B9B8E] text-[11px]">
                        Limite Livre
                      </div>
                      <div className="font-display-num font-bold text-[#0F766E] dark:text-[#2DD4BF] text-base tabular-nums">
                        R$ {formatBRL(card.availableLimit)}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenInvoiceModal(card)}
                    className="min-h-[40px] w-full py-2 text-xs font-semibold text-[#0B130F] dark:text-[#F2F6F0] bg-[#FFFCF5] dark:bg-[#111A14] border border-[#E2D8C2] dark:border-[#1B2820] hover:border-[#3F8A0E] dark:hover:border-[#8CE02C] rounded-lg transition-colors cursor-pointer"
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
      <SpotlightBento as="section" aria-label="Extrato Unificado Open Finance" className="p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-broadsheet text-xl font-semibold text-[#0B130F] dark:text-[#F2F6F0]">
              Extrato Unificado ({filteredTransactions.length})
            </h2>
            <p className="text-xs font-display-num text-[#5F5D4D] dark:text-[#8B9B8E] tabular-nums">
              Exibindo {displayedTransactions.length} de {filteredTransactions.length} movimentações
              reais via Pluggy
            </p>
          </div>

          <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2">
            {/* Segmented Owner Filter */}
            <div className="p-1 bg-[#EDE5D3] dark:bg-[#09110C] border border-[#E2D8C2] dark:border-[#1B2820] rounded-lg grid grid-cols-3 sm:inline-flex items-center gap-1">
              {(
                [
                  { id: 'all', label: 'Casal' },
                  { id: 'user', label: 'Alan' },
                  { id: 'partner', label: 'Larissa' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setOwnerFilter(tab.id);
                    setVisibleLimit(30);
                  }}
                  className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    ownerFilter === tab.id
                      ? 'bg-[#FFFCF5] dark:bg-[#1A291F] text-[#0B130F] dark:text-[#F2F6F0] border border-[#E2D8C2] dark:border-[#24362A]'
                      : 'text-[#5F5D4D] dark:text-[#8B9B8E] hover:text-[#0B130F] dark:hover:text-[#F2F6F0]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Inflow / Outflow Filter */}
            <div className="p-1 bg-[#EDE5D3] dark:bg-[#09110C] border border-[#E2D8C2] dark:border-[#1B2820] rounded-lg grid grid-cols-3 sm:inline-flex items-center gap-1">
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
                  className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    txTypeFilter === tab.id
                      ? 'bg-[#FFFCF5] dark:bg-[#1A291F] text-[#0B130F] dark:text-[#F2F6F0] border border-[#E2D8C2] dark:border-[#24362A]'
                      : 'text-[#5F5D4D] dark:text-[#8B9B8E] hover:text-[#0B130F] dark:hover:text-[#F2F6F0]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:flex-initial">
                <Search className="w-3.5 h-3.5 text-[#5F5D4D] dark:text-[#8B9B8E] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar lançamento..."
                  aria-label="Buscar lançamento no extrato Open Finance"
                  className="w-full min-h-[38px] pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[#E2D8C2] dark:border-[#1B2820] bg-[#F5EFE3]/60 dark:bg-[#09110C] text-[#0B130F] dark:text-[#F2F6F0] sm:w-48"
                />
              </div>

              <select
                value={selectedAccountFilter}
                onChange={(e) => {
                  setSelectedAccountFilter(e.target.value);
                  setVisibleLimit(30);
                }}
                aria-label="Filtrar por instituição"
                className="min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-[#E2D8C2] dark:border-[#1B2820] bg-[#F5EFE3]/60 dark:bg-[#09110C] text-[#0B130F] dark:text-[#F2F6F0] max-w-[150px] sm:max-w-none"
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
                onClick={handleExportPluggyCsv}
                title="Exportar extrato filtrado (.csv)"
                aria-label="Exportar extrato filtrado em CSV"
                className="min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#E2D8C2] dark:border-[#1B2820] bg-[#F5EFE3]/60 dark:bg-[#09110C] text-[#0B130F] dark:text-[#F2F6F0] hover:border-[#3F8A0E] dark:hover:border-[#8CE02C] flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-[#3F8A0E] dark:text-[#8CE02C]" />
                <span className="hidden xl:inline">.csv</span>
              </button>
            </div>
          </div>
        </div>

        {displayedTransactions.length === 0 ? (
          <div className="p-8 rounded-xl bg-[#F5EFE3]/60 dark:bg-[#09110C] border border-dashed border-[#D4C9B1] dark:border-[#24362A] text-center space-y-2">
            <p className="text-xs font-semibold text-[#0B130F] dark:text-[#F2F6F0]">
              Nenhuma movimentação encontrada para este filtro.
            </p>
            <p className="text-xs text-[#5F5D4D] dark:text-[#8B9B8E]">
              {ownerFilter === 'partner'
                ? `Conecte a conta Pluggy de ${profile.partnerName} (Namorada) no card acima para ver seus lançamentos aqui.`
                : 'Tente limpar a busca ou sincronizar as contas conectadas.'}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Tap-Row List */}
            <div className="md:hidden divide-y divide-[#E2D8C2]/70 dark:divide-[#1B2820] text-xs">
              {displayedTransactions.map((tx) => {
                const isPartnerTx = tx.owner === 'partner';
                const positive = isIncomeTransaction(tx);
                return (
                  <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-xs mt-1.5 shrink-0 ${
                          isPartnerTx
                            ? 'bg-[#C83E2B] dark:bg-[#F9735B]'
                            : 'bg-[#56AD17] dark:bg-[#8CE02C]'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-[#0B130F] dark:text-[#F2F6F0] truncate">
                          {cleanTxDescription(tx.description)}
                        </div>
                        <div className="text-[11px] font-display-num text-[#5F5D4D] dark:text-[#8B9B8E] mt-0.5 truncate tabular-nums">
                          {tx.date} · {isPartnerTx ? profile.partnerName.split(' ')[0] : 'Alan'} ·{' '}
                          {tx.accountName}
                        </div>
                      </div>
                    </div>
                    <div
                      className={`font-display-num text-sm font-bold whitespace-nowrap shrink-0 tabular-nums ${
                        positive
                          ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                          : 'text-[#0B130F] dark:text-[#F2F6F0]'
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
                  <tr className="border-b border-[#0B130F]/20 dark:border-[#F2F6F0]/20 text-[11px] uppercase tracking-[0.06em] text-[#5F5D4D] dark:text-[#8B9B8E] font-semibold">
                    <th className="py-2.5 pr-4">Data</th>
                    <th className="py-2.5 pr-4">Titular</th>
                    <th className="py-2.5 pr-4">Estabelecimento / Descrição</th>
                    <th className="py-2.5 pr-4">Instituição</th>
                    <th className="py-2.5 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2D8C2]/70 dark:divide-[#1B2820]">
                  {displayedTransactions.map((tx) => {
                    const isPartnerTx = tx.owner === 'partner';
                    const positive = isIncomeTransaction(tx);
                    return (
                      <tr
                        key={tx.id}
                        className="hover:bg-[#F5EFE3]/60 dark:hover:bg-[#111A14] transition-colors"
                      >
                        <td className="py-2.5 pr-4 font-display-num text-xs text-[#5F5D4D] dark:text-[#8B9B8E] whitespace-nowrap tabular-nums">
                          {tx.date}
                        </td>
                        <td className="py-2.5 pr-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#0B130F] dark:text-[#D5DFD8]">
                            <span
                              className={`w-2 h-2 rounded-xs ${
                                isPartnerTx
                                  ? 'bg-[#C83E2B] dark:bg-[#F9735B]'
                                  : 'bg-[#56AD17] dark:bg-[#8CE02C]'
                              }`}
                            />
                            {isPartnerTx ? profile.partnerName.split(' ')[0] : 'Alan'}
                          </span>
                        </td>
                        <td className="py-2.5 pr-4 font-medium text-[#0B130F] dark:text-[#F2F6F0]">
                          {cleanTxDescription(tx.description)}
                        </td>
                        <td className="py-2.5 pr-4 text-[#5F5D4D] dark:text-[#8B9B8E] whitespace-nowrap">
                          {tx.accountName}
                        </td>
                        <td
                          className={`py-2.5 text-right font-display-num text-sm font-bold whitespace-nowrap tabular-nums ${
                            positive
                              ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                              : 'text-[#0B130F] dark:text-[#F2F6F0]'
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
          <div className="mt-4 pt-3 border-t border-[#E2D8C2] dark:border-[#1B2820] flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setVisibleLimit((prev) => prev + 50)}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold text-[#0B130F] dark:text-[#F2F6F0] bg-[#EDE5D3] dark:bg-[#111A14] border border-[#E2D8C2] dark:border-[#1B2820] hover:border-[#3F8A0E] dark:hover:border-[#8CE02C] rounded-lg transition-colors cursor-pointer"
            >
              Carregar +50 lançamentos
            </button>
            <button
              type="button"
              onClick={() => setVisibleLimit(filteredTransactions.length)}
              className="min-h-[40px] px-4 py-2 text-xs font-display-num font-semibold text-[#5F5D4D] dark:text-[#8B9B8E] hover:text-[#3F8A0E] dark:hover:text-[#8CE02C] hover:underline cursor-pointer tabular-nums"
            >
              Mostrar todos ({filteredTransactions.length})
            </button>
          </div>
        )}
      </SpotlightBento>
    </div>
  );
}
