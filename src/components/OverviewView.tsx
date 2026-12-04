import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  KeyRound,
  CreditCard as CardIcon,
  Zap,
  Wifi,
  Building2,
  Triangle,
  Pencil,
  Plus,
  Link2,
  BarChart3,
  TrendingUp,
  ShoppingCart,
  HeartHandshake,
  ChevronRight,
  RefreshCw,
  Bot,
  Copy,
  Table2,
  ArrowUpRight,
} from 'lucide-react';
import {
  calculateHouseSplit,
  calculatePredictedBalance,
  calculateHousingBenchmark,
  buildRecentDailySpendSeries,
  cleanTxDescription,
  isIncomeTransaction,
  formatBRL,
  type BillItem,
  type CoupleProfile,
} from '../utils/financeMath';
import type { TransactionRecord } from './CashFlowReportsView';
import type { SavingsGoalRecord } from './SavingsGoalsView';
import type { PluggyConnectionSlot } from './CardsPluggyView';
import {
  SpotlightBento,
  NumberTicker,
  AnimatedSegmentedControl,
  ShimmerActionButton,
  EDITORIAL_EASE,
} from './MotionPrimitives';
import {
  BankEmblem,
  CardChipSvg,
  CircularGaugeSvg,
} from './BrandAssets';

export interface CreditCardRecord {
  id: number;
  name: string;
  brand: string;
  tier: string;
  status: string;
  dueDate: string;
  currentInvoice: number;
  availableLimit: number;
  nextJanInvoice: number;
  nextFebInvoice: number;
  colorTheme: string;
  pluggyItemId?: string | null;
  owner?: 'user' | 'partner';
}

interface OverviewViewProps {
  profile: CoupleProfile;
  pluggyConnections?: PluggyConnectionSlot[];
  bills: BillItem[];
  creditCards: CreditCardRecord[];
  transactions?: TransactionRecord[];
  savingsGoals?: SavingsGoalRecord[];
  onToggleBillPaid: (billId: number, nextPaid: boolean) => void;
  onSettlePix: (settled: boolean) => void;
  onEditSalaryClick: () => void;
  onOpenInvoiceModal: (card: CreditCardRecord) => void;
  onOpenAddBillModal: (defaultCategory?: 'house' | 'personal') => void;
  onNavigateToCards?: () => void;
  onNavigateSection?: (
    sec: 'overview' | 'cashflow' | 'cards' | 'house' | 'savings' | 'income' | 'workspace'
  ) => void;
  onQuickSyncPluggy?: () => Promise<void> | void;
  onOpenCopilot?: () => void;
}

export function OverviewView({
  profile,
  pluggyConnections = [],
  bills,
  creditCards,
  transactions = [],
  savingsGoals = [],
  onToggleBillPaid,
  onSettlePix,
  onEditSalaryClick,
  onOpenInvoiceModal,
  onOpenAddBillModal,
  onNavigateToCards,
  onNavigateSection,
  onQuickSyncPluggy,
  onOpenCopilot,
}: OverviewViewProps) {
  const [casalScope, setCasalScope] = useState<'all' | 'user' | 'partner'>('all');
  const [selectedDayTab, setSelectedDayTab] = useState<number | 'all'>('all');
  const [housingMode, setHousingMode] = useState<'solo' | 'couple'>('solo');
  const [showAllSharedBills, setShowAllSharedBills] = useState(false);
  const [showAllPayableBills, setShowAllPayableBills] = useState(false);
  const [selectedWeekIdx, setSelectedWeekIdx] = useState<number>(6);
  const [isQuickSyncing, setIsQuickSyncing] = useState(false);
  const [pixCopied, setPixCopied] = useState(false);

  const predicted = calculatePredictedBalance(profile, bills);
  const houseSplit = calculateHouseSplit(bills);
  const housingBenchmark = calculateHousingBenchmark(profile, bills, housingMode);

  const userSplitDisplayPct = Number(houseSplit.userPaidPct.toFixed(1));
  const partnerSplitDisplayPct = Number((100 - userSplitDisplayPct).toFixed(1));

  const totalLiquidity =
    savingsGoals.length > 0
      ? savingsGoals.reduce((acc, g) => acc + g.currentAmount, 0)
      : 515.9;

  const consolidatedBalance =
    casalScope === 'partner'
      ? profile.partnerSalary
      : Math.max(0, predicted.predictedLeftover) + totalLiquidity;

  const handleCopyPixSummary = async () => {
    const note = `Acerto 50/50 Tapioca Pay · Valor R$ ${formatBRL(houseSplit.pixSettlementAmount)} (${
      houseSplit.whoOwesWhom === 'partner_owes_user'
        ? `${profile.partnerName.split(' ')[0]} -> Alan`
        : `Alan -> ${profile.partnerName.split(' ')[0]}`
    })`;
    try {
      await navigator.clipboard?.writeText(note);
    } catch {
      // Clipboard API may be blocked in sandboxed preview
    }
    setPixCopied(true);
    setTimeout(() => setPixCopied(false), 2200);
  };

  const handleQuickSyncClick = async () => {
    if (!onQuickSyncPluggy) {
      onNavigateToCards?.();
      return;
    }
    setIsQuickSyncing(true);
    try {
      await onQuickSyncPluggy();
    } finally {
      setIsQuickSyncing(false);
    }
  };

  const scopedBills =
    casalScope === 'all' ? bills : bills.filter((b) => b.paidBy === casalScope || b.isShared);
  const scopedCards =
    casalScope === 'all'
      ? creditCards
      : creditCards.filter((c) => (c.owner || 'user') === casalScope);
  const scopedTransactions =
    casalScope === 'all'
      ? transactions
      : transactions.filter((t) => (t.owner || 'user') === casalScope);

  const payableBills = scopedBills
    .filter((b) => (casalScope === 'partner' ? b.paidBy === 'partner' : b.paidBy === 'user'))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 10);

  const totalPayableAmount = payableBills.reduce((acc, b) => acc + b.amount, 0);
  const paidBillsCount = payableBills.filter((b) => b.isPaid).length;

  const uniqueDueDays = Array.from(new Set(payableBills.map((b) => b.dueDay))).sort(
    (a, b) => a - b
  );
  const dayTabNumbers =
    uniqueDueDays.length >= 4 ? uniqueDueDays.slice(0, 5) : [7, 10, 14, 15, 16];

  const dayTabs: Array<{ day: number; count: number }> = dayTabNumbers.map((d) => ({
    day: d,
    count: payableBills.filter((b) => b.dueDay === d).length,
  }));

  const filteredPayableBills =
    selectedDayTab === 'all'
      ? payableBills
      : payableBills.filter((b) => b.dueDay === selectedDayTab);
  const displayedPayableBills =
    selectedDayTab === 'all' && !showAllPayableBills
      ? filteredPayableBills.slice(0, 5)
      : filteredPayableBills;

  const cardsToUse = scopedCards.length > 0 ? scopedCards : creditCards;

  const invoiceNov = cardsToUse.reduce((acc, c) => acc + c.currentInvoice, 0);
  const invoiceDez = cardsToUse.reduce((acc, c) => acc + c.nextJanInvoice, 0);
  const invoiceJan = cardsToUse.reduce((acc, c) => acc + c.nextFebInvoice, 0);

  const sharedHouseBills = bills
    .filter((b) => b.isShared && b.category === 'house')
    .sort((a, b) => b.amount - a.amount);
  const visibleSharedBills = showAllSharedBills ? sharedHouseBills : sharedHouseBills.slice(0, 4);

  const alanSlot = pluggyConnections.find((c) => c.slot === 'user');
  const larissaSlot = pluggyConnections.find((c) => c.slot === 'partner');
  const connectedCount = pluggyConnections.filter((c) => c.status === 'connected').length;

  const weeklySummary = useMemo(
    () => buildRecentDailySpendSeries(scopedTransactions),
    [scopedTransactions]
  );

  const weeklyPoints = weeklySummary.points;
  const safeSelectedIdx = Math.min(selectedWeekIdx, Math.max(0, weeklyPoints.length - 1));
  const weeklyMax = Math.max(80, ...weeklyPoints.map((w) => w.spent));
  const chartW = 420;
  const chartH = 112;
  const pointCoords = weeklyPoints.map((pt, i) => {
    const x =
      weeklyPoints.length === 1
        ? chartW / 2
        : 26 + (i / (weeklyPoints.length - 1)) * (chartW - 52);
    const y = chartH - 18 - (pt.spent / weeklyMax) * (chartH - 36);
    return { x, y, ...pt };
  });

  const smoothLinePath = pointCoords.reduce((acc, p, idx, arr) => {
    if (idx === 0) return `M ${p.x} ${p.y}`;
    const prev = arr[idx - 1];
    const cx = (prev.x + p.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${p.y}, ${p.x} ${p.y}`;
  }, '');

  const activeWeekPoint = pointCoords[safeSelectedIdx] || pointCoords[pointCoords.length - 1];

  const renderHousingIcon = (iconType: string) => {
    switch (iconType) {
      case 'key':
        return <KeyRound className="w-3.5 h-3.5 text-[#0B130F] dark:text-[#8CE02C]" />;
      case 'crane':
        return <Triangle className="w-3.5 h-3.5 text-[#0B130F] dark:text-[#8CE02C]" />;
      case 'card':
        return <CardIcon className="w-3.5 h-3.5 text-[#0B130F] dark:text-[#8CE02C]" />;
      case 'building':
        return <Building2 className="w-3.5 h-3.5 text-[#0B130F] dark:text-[#8CE02C]" />;
      case 'zap':
        return <Zap className="w-3.5 h-3.5 text-[#0B130F] dark:text-[#8CE02C]" />;
      case 'wifi':
        return <Wifi className="w-3.5 h-3.5 text-[#0B130F] dark:text-[#8CE02C]" />;
      default:
        return <Building2 className="w-3.5 h-3.5 text-[#0B130F] dark:text-[#8CE02C]" />;
    }
  };

  const renderTxIcon = (tx: TransactionRecord) => {
    const desc = tx.description.toLowerCase();
    if (desc.includes('nubank') || desc.includes('inter') || desc.includes('santander')) {
      return <BankEmblem institution={tx.accountName} size="md" />;
    }
    if (desc.includes('carioca') || desc.includes('supermercado') || tx.category === 'Groceries') {
      return (
        <span className="w-8 h-8 rounded-lg bg-[#EDE5D3] dark:bg-[#111A14] border border-[#E2D8C2] dark:border-[#1B2820] text-[#0B130F] dark:text-[#F2F6F0] flex items-center justify-center shrink-0">
          <ShoppingCart className="w-3.5 h-3.5" />
        </span>
      );
    }
    if (tx.category === 'Investments' || desc.includes('cdb')) {
      return (
        <span className="w-8 h-8 rounded-lg bg-[#0F766E]/10 dark:bg-[#2DD4BF]/15 text-[#0F766E] dark:text-[#2DD4BF] flex items-center justify-center shrink-0">
          <TrendingUp className="w-3.5 h-3.5" />
        </span>
      );
    }
    if (isIncomeTransaction(tx)) {
      return (
        <span className="w-8 h-8 rounded-lg bg-[#8CE02C]/20 dark:bg-[#8CE02C]/15 text-[#3F8A0E] dark:text-[#8CE02C] flex items-center justify-center shrink-0">
          <HeartHandshake className="w-3.5 h-3.5" />
        </span>
      );
    }
    return <BankEmblem institution={tx.accountName} size="md" />;
  };

  const cardDisplaySalary =
    casalScope === 'partner'
      ? profile.partnerSalary
      : casalScope === 'user'
        ? profile.userSalary
        : profile.userSalary + profile.partnerSalary;

  const balanceLabel =
    casalScope === 'partner'
      ? 'Saldo consolidado · Larissa'
      : casalScope === 'user'
        ? 'Saldo consolidado · Alan'
        : 'Saldo total consolidado';

  return (
    <div className="grid grid-cols-1 gap-6">
      {/* BAND 1: MINIMALIST FINANCIAL HERO */}
      <motion.section
        aria-label="Resumo financeiro principal"
        initial={{ opacity: 0, scale: 0.992, y: 4 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
        className="border-t-2 border-[#0B130F] dark:border-[#8CE02C] border-b border-b-[#E2D8C2] dark:border-b-[#1B2820] pt-5 pb-7"
      >
        {/* Masthead Strip */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#E2D8C2] dark:border-[#1B2820]">
          <div className="min-w-0">
            <div className="text-[11px] font-mono-num uppercase tracking-[0.14em] text-[#5F5D4D] dark:text-[#8B9B8E]">
              Patrimônio &amp; Fluxo do Casal ·{' '}
              <span className="font-display-num font-bold text-[#3F8A0E] dark:text-[#8CE02C]">
                {connectedCount}/2
              </span>{' '}
              Pluggy ativo
            </div>
            <h1 className="font-broadsheet text-3xl sm:text-4xl font-semibold text-[#0B130F] dark:text-[#F2F6F0] leading-[1.08] mt-1">
              {profile.displayName.split(' ')[0]}{' '}
              <span className="text-[#3F8A0E] dark:text-[#8CE02C] font-semibold">
                &amp;
              </span>{' '}
              {profile.partnerName.split(' ')[0]}
            </h1>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
            <AnimatedSegmentedControl
              layoutId="overview-scope-control"
              ariaLabel="Filtrar visão por pessoa"
              variant="hero"
              className="w-full sm:w-auto justify-between sm:justify-start"
              value={casalScope}
              onChange={(next) => {
                setCasalScope(next);
                setSelectedDayTab('all');
              }}
              options={[
                { id: 'all', label: 'Todo o casal' },
                { id: 'user', label: 'Alan' },
                { id: 'partner', label: 'Larissa' },
              ]}
            />

            {onNavigateToCards && (
              <button
                type="button"
                onClick={onNavigateToCards}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#FFFCF5] dark:bg-[#0B120E] hover:border-[#0B130F] dark:hover:border-[#8CE02C] border border-[#E2D8C2] dark:border-[#1B2820] text-xs font-medium text-[#0B130F] dark:text-[#F2F6F0] flex items-center justify-between sm:justify-start gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="text-[#5F5D4D] dark:text-[#8B9B8E]">
                  Alan ({alanSlot?.status === 'pending' ? 'Pendente' : 'Ativo'})
                </span>
                <span className="text-[#D4C9B1] dark:text-[#233529]">/</span>
                <span className="font-semibold text-[#3F8A0E] dark:text-[#8CE02C]">
                  Larissa ({larissaSlot?.status === 'connected' ? 'Ativo' : 'Conectar'})
                </span>
                <Link2 className="w-3.5 h-3.5 text-[#3F8A0E] dark:text-[#8CE02C] shrink-0" />
              </button>
            )}
          </div>
        </div>

        {/* Monumental Asymmetric Ledger Split: 7 Cols Giant Figure | 5 Cols Projection & Actions */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-end">
          <div className="lg:col-span-7 flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-start gap-4 sm:gap-8 min-w-0">
            <div className="min-w-0 flex-1 sm:flex-initial">
              <div className="flex items-center gap-2 text-xs font-medium text-[#5F5D4D] dark:text-[#8B9B8E]">
                <span className="uppercase tracking-[0.08em] font-mono-num text-[11px]">
                  {balanceLabel}
                </span>
                <button
                  type="button"
                  onClick={onEditSalaryClick}
                  aria-label="Editar renda e orçamento"
                  className="p-1 rounded-md hover:bg-[#EDE5D3] dark:hover:bg-[#16221A] text-[#3F8A0E] dark:text-[#8CE02C] transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="mt-2 font-display-num text-[38px] sm:text-[58px] font-extrabold tracking-tight text-[#0B130F] dark:text-[#F2F6F0] leading-[0.98] tabular-nums">
                <NumberTicker
                  value={consolidatedBalance}
                  prefix="R$ "
                  centsClassName="text-[0.44em] font-semibold text-[#5F5D4D] dark:text-[#8B9B8E]"
                />
              </div>

              <p className="text-xs font-display-num text-[#5F5D4D] dark:text-[#8B9B8E] mt-3 tabular-nums">
                Livre{' '}
                <strong className="font-display-num text-sm text-[#0B130F] dark:text-[#F2F6F0]">
                  R$ {formatBRL(predicted.predictedLeftover)}
                </strong>{' '}
                · Reservas CDB{' '}
                <strong className="font-display-num text-sm text-[#0F766E] dark:text-[#2DD4BF]">
                  R$ {formatBRL(totalLiquidity)}
                </strong>{' '}
                (100% CDI)
              </p>
            </div>

            <div className="shrink-0 pl-4 sm:pl-8 border-l border-[#E2D8C2] dark:border-[#1B2820]">
              <CircularGaugeSvg
                valuePct={predicted.predictedLeftoverPct}
                size={74}
                strokeWidth={4.5}
                trackColor="rgba(128,128,128,0.16)"
                fillColor="#56AD17"
                label={`${predicted.predictedLeftoverPct}%`}
                sublabel="livre"
              />
            </div>
          </div>

          {/* Right 5 Cols: Engraved Invoice Projection Ledger + Primary Actions */}
          <div className="lg:col-span-5 lg:border-l lg:border-[#E2D8C2] lg:dark:border-[#1B2820] lg:pl-8 flex flex-col gap-4">
            <div className="grid grid-cols-3 divide-x divide-[#E2D8C2] dark:divide-[#1B2820] border-y border-[#E2D8C2] dark:border-[#1B2820] py-3">
              <div className="pr-2 sm:pr-3 min-w-0">
                <div className="text-[10px] font-mono-num uppercase tracking-wider text-[#5F5D4D] dark:text-[#8B9B8E]">
                  Fatura Nov
                </div>
                <div className="font-display-num text-sm sm:text-lg font-bold text-[#0B130F] dark:text-[#F2F6F0] truncate mt-1 tabular-nums">
                  R$ {formatBRL(invoiceNov)}
                </div>
              </div>

              <div className="px-2 sm:px-3 min-w-0">
                <div className="text-[10px] font-mono-num uppercase tracking-wider text-[#5F5D4D] dark:text-[#8B9B8E]">
                  Projeção Dez
                </div>
                <div className="font-display-num text-sm sm:text-lg font-bold text-[#5F5D4D] dark:text-[#C5D1C8] truncate mt-1 tabular-nums">
                  R$ {formatBRL(invoiceDez)}
                </div>
              </div>

              <div className="pl-2 sm:pl-3 min-w-0">
                <div className="text-[10px] font-mono-num uppercase tracking-wider text-[#0F766E] dark:text-[#2DD4BF]">
                  Alívio Jan
                </div>
                <div className="font-display-num text-sm sm:text-lg font-bold text-[#0F766E] dark:text-[#2DD4BF] truncate mt-1 tabular-nums">
                  R$ {formatBRL(invoiceJan)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 w-full">
              <ShimmerActionButton
                type="button"
                variant="cobalt"
                onClick={() => onOpenAddBillModal('house')}
                className="min-h-[42px] w-full px-4 py-2 rounded-lg text-xs sm:text-[13px] font-semibold whitespace-nowrap"
              >
                <Plus className="w-4 h-4 stroke-[2.2]" />
                <span>Nova Despesa</span>
              </ShimmerActionButton>

              <button
                type="button"
                disabled={isQuickSyncing}
                onClick={handleQuickSyncClick}
                className="min-h-[42px] w-full px-4 py-2 rounded-lg bg-[#FFFCF5] dark:bg-[#0B120E] hover:border-[#0B130F] dark:hover:border-[#8CE02C] disabled:opacity-60 border border-[#E2D8C2] dark:border-[#1B2820] text-[#0B130F] dark:text-[#F2F6F0] text-xs sm:text-[13px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 text-[#3F8A0E] dark:text-[#8CE02C] ${isQuickSyncing ? 'animate-spin' : ''}`}
                />
                <span>{isQuickSyncing ? 'Sincronizando...' : 'Sync Pluggy'}</span>
              </button>
            </div>
          </div>
        </div>
      </motion.section>

      {/* BAND 2: ARCHITECTURAL 3-COLUMN KPI LEDGER */}
      <motion.section
        aria-label="Indicadores de saldo e equilíbrio"
        initial={{ opacity: 0, scale: 0.992, y: 4 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.24, delay: 0.03, ease: EDITORIAL_EASE }}
        className="bento-card rounded-2xl bg-[#FFFCF5] dark:bg-[#0B120E] border border-[#E2D8C2] dark:border-[#1B2820] grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E2D8C2] dark:divide-[#1B2820] overflow-hidden"
      >
        <button
          type="button"
          onClick={onEditSalaryClick}
          className="w-full p-5 sm:p-6 text-left flex flex-col justify-between gap-4 hover:bg-[#F5EFE3]/70 dark:hover:bg-[#111A14] transition-colors cursor-pointer group"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-mono-num uppercase tracking-wider text-[#5F5D4D] dark:text-[#8B9B8E]">
                Saldo livre previsto
              </div>
              <div className="mt-2 font-display-num text-[32px] font-bold text-[#0B130F] dark:text-white leading-none tabular-nums">
                <NumberTicker
                  value={predicted.predictedLeftover}
                  prefix="R$ "
                  centsClassName="text-[0.55em] font-medium opacity-55"
                />
              </div>
            </div>
            <ArrowUpRight className="w-4 h-4 text-[#5F5D4D] group-hover:text-[#3F8A0E] dark:group-hover:text-[#8CE02C] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0" />
          </div>
          <div className="flex items-center justify-between text-xs font-display-num text-[#5F5D4D] dark:text-[#8B9B8E] tabular-nums">
            <span>Entradas R$ {formatBRL(predicted.salary)}</span>
            <span className="font-sans font-semibold text-[#3F8A0E] dark:text-[#8CE02C]">
              Ajustar renda
            </span>
          </div>
        </button>

        <div className="w-full p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-mono-num uppercase tracking-wider text-[#5F5D4D] dark:text-[#8B9B8E]">
                Acerto 50/50 · Casa
              </div>
              <div className="mt-2 font-display-num text-[32px] font-bold text-[#C83E2B] dark:text-[#F9735B] leading-none tabular-nums">
                <NumberTicker
                  value={houseSplit.pixSettlementAmount}
                  prefix="R$ "
                  centsClassName="text-[0.55em] font-medium opacity-60"
                />
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleCopyPixSummary}
                aria-label="Copiar resumo do acerto Pix 50/50"
                className="min-h-[32px] px-2.5 py-1 rounded-md bg-[#EDE5D3] dark:bg-[#111A14] border border-[#E2D8C2] dark:border-[#1B2820] hover:border-[#0B130F] text-[11px] font-semibold text-[#0B130F] dark:text-[#F2F6F0] flex items-center gap-1 cursor-pointer transition-colors"
              >
                {pixCopied ? (
                  <Check className="w-3 h-3 text-[#0F766E] dark:text-[#2DD4BF]" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                <span>{pixCopied ? 'Copiado' : 'Pix'}</span>
              </button>
              <button
                type="button"
                onClick={() => onSettlePix(!profile.pixSettled)}
                className={`min-h-[32px] px-3 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                  profile.pixSettled
                    ? 'bg-[#0F766E]/12 dark:bg-[#2DD4BF]/15 text-[#0F766E] dark:text-[#2DD4BF]'
                    : 'bg-[#0B130F] dark:bg-[#8CE02C] text-white dark:text-[#0B130F]'
                }`}
              >
                {profile.pixSettled ? 'Quitado ✓' : 'Quitar'}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#5F5D4D] dark:text-[#8B9B8E]">
            <span>Direção do Pix</span>
            <span className="font-semibold text-[#0B130F] dark:text-[#F2F6F0]">
              {profile.pixSettled
                ? 'Equilíbrio quitado'
                : houseSplit.whoOwesWhom === 'partner_owes_user'
                  ? `${profile.partnerName.split(' ')[0]} → Alan`
                  : `Alan → ${profile.partnerName.split(' ')[0]}`}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigateSection?.('savings')}
          className="w-full p-5 sm:p-6 text-left flex flex-col justify-between gap-4 hover:bg-[#F5EFE3]/70 dark:hover:bg-[#111A14] transition-colors cursor-pointer group"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-mono-num uppercase tracking-wider text-[#5F5D4D] dark:text-[#8B9B8E]">
                Liquidez CDB (100% CDI)
              </div>
              <div className="mt-2 font-display-num text-[32px] font-bold text-[#0F766E] dark:text-[#2DD4BF] leading-none tabular-nums">
                <NumberTicker
                  value={totalLiquidity}
                  prefix="R$ "
                  centsClassName="text-[0.55em] font-medium opacity-55"
                />
              </div>
            </div>
            <ArrowUpRight className="w-4 h-4 text-[#5F5D4D] group-hover:text-[#0F766E] dark:group-hover:text-[#2DD4BF] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0" />
          </div>
          <div className="flex items-center justify-between text-xs font-display-num text-[#5F5D4D] dark:text-[#8B9B8E] tabular-nums">
            <span>
              Contas {paidBillsCount}/{payableBills.length} (R$ {formatBRL(totalPayableAmount)})
            </span>
            <span className="font-sans font-semibold text-[#0F766E] dark:text-[#2DD4BF]">
              Ver reserva
            </span>
          </div>
        </button>
      </motion.section>

      {/* BAND 3: TACTILE BRUSHED-PLATE BANK CARDS (RESPONSIVE 1 -> 2 -> 4 COLS, 24PX EDITORIAL GAP) */}
      <section aria-label="Cartões e contas Pluggy" className="grid grid-cols-1 gap-4">
        <div className="flex flex-wrap items-end justify-between gap-2 pb-2 border-b border-[#E2D8C2] dark:border-[#1B2820]">
          <div>
            <h2 className="font-broadsheet text-xl font-semibold text-[#0B130F] dark:text-[#F2F6F0]">
              Cartões &amp; Contas{' '}
              <span className="font-accent-serif text-[#3F8A0E] dark:text-[#8CE02C] font-normal">
                Pluggy
              </span>
            </h2>
            <p className="text-xs text-[#5F5D4D] dark:text-[#8B9B8E] mt-0.5">
              Entradas e faturas sincronizadas via Open Finance
            </p>
          </div>
          {onNavigateToCards && (
            <button
              type="button"
              onClick={onNavigateToCards}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-[#FFFCF5] dark:bg-[#0B120E] border border-[#E2D8C2] dark:border-[#1B2820] hover:border-[#0B130F] dark:hover:border-[#8CE02C] text-xs font-semibold text-[#0B130F] dark:text-[#F2F6F0] flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-[#3F8A0E] dark:text-[#8CE02C]" />
              <span>Gerenciar 2 Contas</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {/* Botanical Forest & Luminous Lime Signature Income Plate */}
          <motion.button
            type="button"
            onClick={onEditSalaryClick}
            initial={{ opacity: 0, scale: 0.992, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            whileHover={{ y: -2, transition: { duration: 0.16, ease: EDITORIAL_EASE } }}
            whileTap={{ scale: 0.985, transition: { duration: 0.08 } }}
            transition={{ duration: 0.24, delay: 0.04, ease: EDITORIAL_EASE }}
            className="w-full min-h-[150px] rounded-2xl p-5 text-left relative overflow-hidden bg-[#0B130F] dark:bg-[#0D1A12] border border-[#1E3325] dark:border-[#8CE02C]/40 text-white flex flex-col justify-between cursor-pointer shadow-sm"
          >
            <span
              aria-hidden="true"
              className="absolute top-0 left-0 right-0 h-[3px] bg-[#8CE02C]"
            />

            <div className="relative z-10 flex items-center justify-between w-full">
              <span className="text-[10px] font-mono-num uppercase tracking-[0.12em] text-[#8CE02C]">
                Entradas · PIX 50/50
              </span>
              <Wifi className="w-4 h-4 rotate-90 text-[#8CE02C]/80" />
            </div>

            <div className="relative z-10 my-2">
              <div className="text-xs text-white/75 font-medium">
                {casalScope === 'all'
                  ? 'Renda do casal'
                  : casalScope === 'partner'
                    ? 'Renda Larissa'
                    : 'Renda Alan'}
              </div>
              <div className="font-display-num text-[26px] font-bold text-white tabular-nums mt-1 leading-none">
                <NumberTicker
                  value={cardDisplaySalary}
                  prefix="R$ "
                  centsClassName="text-[0.58em] font-medium opacity-70"
                />
              </div>
            </div>

            <div className="relative z-10 flex items-center justify-between text-[11px] font-code text-white/80 w-full">
              <span>•• 6917</span>
              <span className="font-sans font-semibold text-[#8CE02C]">Editar renda →</span>
            </div>
          </motion.button>

          {/* Architectural Obsidian Institution Plates */}
          {cardsToUse.map((card, cardIdx) => {
            const topBarColor =
              card.colorTheme === 'orange'
                ? 'bg-[#EA580C]'
                : card.colorTheme === 'purple'
                  ? 'bg-[#7C3AED]'
                  : 'bg-[#C83E2B]';

            return (
              <motion.button
                key={card.id}
                type="button"
                onClick={() => onOpenInvoiceModal(card)}
                initial={{ opacity: 0, scale: 0.992, y: 4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                whileHover={{ y: -2, transition: { duration: 0.16, ease: EDITORIAL_EASE } }}
                whileTap={{ scale: 0.985, transition: { duration: 0.08 } }}
                transition={{
                  duration: 0.24,
                  delay: Math.min(0.05 + cardIdx * 0.02, 0.12),
                  ease: EDITORIAL_EASE,
                }}
                className="w-full min-h-[150px] rounded-2xl p-5 text-left relative overflow-hidden bg-[#101813] dark:bg-[#0E1612] border border-[#233228] flex flex-col justify-between cursor-pointer shadow-sm"
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-0 left-0 right-0 h-[3px] ${topBarColor}`}
                />

                <div className="relative z-10 flex items-center justify-between gap-2 w-full">
                  <div className="flex items-center gap-2 min-w-0">
                    <BankEmblem institution={card.name} size="sm" />
                    <span className="text-xs font-semibold text-white truncate">{card.name}</span>
                  </div>
                  <CardChipSvg className="w-6 h-4 shrink-0 opacity-75" />
                </div>

                <div className="relative z-10 my-2">
                  <div className="text-xs text-[#95A79A] truncate">
                    {card.owner === 'partner' ? 'Larissa' : 'Alan'} · {card.status}
                  </div>
                  <div className="font-display-num text-[26px] font-bold text-white tabular-nums mt-1 leading-none">
                    <NumberTicker
                      value={card.currentInvoice}
                      prefix="R$ "
                      centsClassName="text-[0.58em] font-medium opacity-70"
                    />
                  </div>
                </div>

                <div className="relative z-10 flex items-center justify-between text-xs font-display-num text-[#95A79A] w-full tabular-nums">
                  <span>Venc. {card.dueDate}</span>
                  <span>Lim. R$ {formatBRL(card.availableLimit)}</span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* BAND 4: 12-COLUMN ARCHITECTURAL LEDGER WORKBENCH (24PX EDITORIAL GUTTERS) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT 7 COLUMNS */}
        <div className="xl:col-span-7 grid grid-cols-1 gap-6">
          {/* 1. ÚLTIMAS MOVIMENTAÇÕES PLUGGY */}
          <SpotlightBento
            as="section"
            delay={0.04}
            aria-label="Últimas movimentações Pluggy"
            className="p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-[#E2D8C2] dark:border-[#1B2820]">
              <div>
                <h2 className="font-broadsheet text-xl font-semibold text-[#0B130F] dark:text-[#F2F6F0]">
                  Últimas Movimentações
                </h2>
                <p className="text-xs text-[#5F5D4D] dark:text-[#8B9B8E] mt-0.5">
                  <span className="font-display-num font-bold text-[#0B130F] dark:text-[#F2F6F0]">
                    {scopedTransactions.length}
                  </span>{' '}
                  lançamentos reais sincronizados via Pluggy
                </p>
              </div>
              {onNavigateToCards && (
                <button
                  type="button"
                  onClick={onNavigateToCards}
                  className="min-h-[34px] px-3 py-1 text-xs font-semibold text-[#3F8A0E] dark:text-[#8CE02C] hover:bg-[#EDE5D3] dark:hover:bg-[#111A14] rounded-lg transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <span>Extrato completo</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {scopedTransactions.length === 0 ? (
              <div className="py-8 text-center space-y-2.5">
                <p className="text-xs font-semibold text-[#0B130F] dark:text-[#F2F6F0]">
                  {casalScope === 'partner'
                    ? `Conta Pluggy de ${profile.partnerName} ainda não conectada`
                    : 'Nenhuma movimentação neste filtro'}
                </p>
                {casalScope === 'partner' && onNavigateToCards && (
                  <button
                    type="button"
                    onClick={onNavigateToCards}
                    className="min-h-[38px] px-4 py-2 rounded-lg bg-[#0B130F] dark:bg-[#8CE02C] text-white dark:text-[#0B130F] text-xs font-semibold cursor-pointer"
                  >
                    Conectar Conta da Larissa
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-[#E2D8C2]/70 dark:divide-[#1B2820] text-xs mt-1">
                {scopedTransactions.slice(0, 7).map((tx) => {
                  const isPartnerTx = tx.owner === 'partner';
                  const positive = isIncomeTransaction(tx);
                  return (
                    <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {renderTxIcon(tx)}
                        <div className="min-w-0">
                          <div className="font-semibold text-[#0B130F] dark:text-[#F2F6F0] truncate">
                            {cleanTxDescription(tx.description)}
                          </div>
                          <div className="text-[11px] font-display-num text-[#5F5D4D] dark:text-[#8B9B8E] truncate mt-0.5 tabular-nums">
                            {tx.date} · {isPartnerTx ? profile.partnerName.split(' ')[0] : 'Alan'} ·{' '}
                            {tx.accountName}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div
                          className={`font-display-num text-base font-bold whitespace-nowrap tabular-nums ${
                            positive
                              ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                              : 'text-[#0B130F] dark:text-[#F2F6F0]'
                          }`}
                        >
                          <NumberTicker
                            value={tx.amount}
                            prefix={positive ? '+ R$ ' : '– R$ '}
                            centsClassName="text-[0.72em] font-medium opacity-60"
                          />
                        </div>
                        <div className="text-[10px] text-[#5F5D4D] dark:text-[#8B9B8E]">
                          {tx.category === 'Investments'
                            ? 'investimento'
                            : positive
                              ? 'entrada'
                              : 'pagamento'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </SpotlightBento>

          {/* 2. RITMO SEMANAL REAL */}
          <SpotlightBento
            as="section"
            delay={0.08}
            aria-label="Visão Semanal de Gastos"
            className="p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2D8C2] dark:border-[#1B2820]">
              <div>
                <h2 className="font-broadsheet text-xl font-semibold text-[#0B130F] dark:text-[#F2F6F0]">
                  Ritmo Semanal de Gastos
                </h2>
                <p className="text-xs text-[#5F5D4D] dark:text-[#8B9B8E] mt-0.5">
                  Últimos 7 dias ativos nas contas Pluggy · Toque para detalhar
                </p>
              </div>
              <span className="text-xs font-display-num text-[#5F5D4D] dark:text-[#8B9B8E] tabular-nums">
                {weeklySummary.rangeLabel}
              </span>
            </div>

            {activeWeekPoint && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 text-xs">
                  <span className="font-display-num text-base font-bold text-[#3F8A0E] dark:text-[#8CE02C] tabular-nums">
                    R$ {formatBRL(activeWeekPoint.spent)}
                  </span>
                  <span className="text-[#5F5D4D] dark:text-[#8B9B8E]">
                    em {activeWeekPoint.dateLabel} ({activeWeekPoint.day})
                  </span>
                </div>

                <div className="text-xs font-display-num text-[#5F5D4D] dark:text-[#8B9B8E] tabular-nums">
                  Total 7d:{' '}
                  <strong className="font-display-num text-sm text-[#0B130F] dark:text-white">
                    R$ {formatBRL(weeklySummary.weeklyTotal)}
                  </strong>
                </div>
              </div>
            )}

            <div className="mt-3 w-full overflow-hidden">
              <svg
                viewBox={`0 0 ${chartW} ${chartH + 20}`}
                className="w-full h-40 select-none overflow-visible"
                role="img"
                aria-label="Gráfico de gastos nos últimos 7 dias ativos"
              >
                <defs>
                  <linearGradient id="archBarActive" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8CE02C" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#8CE02C" stopOpacity="0.04" />
                  </linearGradient>
                  <linearGradient id="archLineGlow" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#0B130F" />
                    <stop offset="100%" stopColor="#3F8A0E" />
                  </linearGradient>
                </defs>

                {pointCoords.map((pt, idx) => {
                  const isActive = idx === safeSelectedIdx;
                  return (
                    <g
                      key={pt.id}
                      onClick={() => setSelectedWeekIdx(idx)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={pt.x - 14}
                        y={8}
                        width={28}
                        height={chartH - 12}
                        rx={4}
                        fill={isActive ? 'url(#archBarActive)' : 'rgba(11, 19, 15, 0.04)'}
                      />
                      <text
                        x={pt.x}
                        y={chartH + 14}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight={isActive ? '700' : '500'}
                        fill={isActive ? '#3F8A0E' : '#5F5D4D'}
                        className="font-display-num"
                      >
                        {pt.day}
                      </text>
                    </g>
                  );
                })}

                {smoothLinePath && (
                  <path
                    d={smoothLinePath}
                    fill="none"
                    stroke="url(#archLineGlow)"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                )}

                {pointCoords.map((pt, idx) => {
                  const isActive = idx === safeSelectedIdx;
                  return (
                    <g
                      key={`dot-${pt.id}`}
                      onClick={() => setSelectedWeekIdx(idx)}
                      className="cursor-pointer"
                    >
                      {isActive && (
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r="8"
                          fill="#8CE02C"
                          fillOpacity="0.35"
                        />
                      )}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 4.5 : 3}
                        fill={isActive ? '#3F8A0E' : '#FFFCF5'}
                        stroke="#0B130F"
                        strokeWidth="1.8"
                      />
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="mt-3 pt-3 border-t border-[#E2D8C2] dark:border-[#1B2820] flex items-center justify-between gap-4">
              <div
                className={`font-display-num text-2xl font-bold shrink-0 tabular-nums ${
                  weeklySummary.deltaPct <= 0
                    ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                    : 'text-[#C83E2B] dark:text-[#F9735B]'
                }`}
              >
                {weeklySummary.deltaPct > 0 ? '+' : ''}
                {weeklySummary.deltaPct}%
              </div>
              <p className="text-xs text-[#5F5D4D] dark:text-[#8B9B8E] leading-relaxed">
                {weeklySummary.deltaPct <= 0
                  ? `Ritmo de gastos ${Math.abs(weeklySummary.deltaPct)}% menor que a janela anterior.`
                  : `Ritmo de gastos ${weeklySummary.deltaPct}% acima da janela anterior (inclui aportes/compras).`}
              </p>
            </div>
          </SpotlightBento>

          {/* 3. DISTRIBUIÇÃO DAS ENTRADAS */}
          <SpotlightBento
            as="section"
            delay={0.12}
            aria-label="Distribuição das entradas"
            className="p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-broadsheet text-xl font-semibold text-[#0B130F] dark:text-[#F2F6F0]">
                  Distribuição das Entradas
                </h2>
                <p className="text-xs text-[#5F5D4D] dark:text-[#8B9B8E] mt-0.5">
                  Alocação mensal entre casa, cartões, reservas e dia a dia
                </p>
              </div>
              <button
                type="button"
                onClick={onEditSalaryClick}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-[#EDE5D3] dark:bg-[#111A14] border border-[#E2D8C2] dark:border-[#1B2820] text-xs font-semibold text-[#0B130F] dark:text-[#F2F6F0] hover:border-[#0B130F] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Pencil className="w-3 h-3 text-[#3F8A0E] dark:text-[#8CE02C]" />
                <span>Ajustar Renda</span>
              </button>
            </div>

            <div className="flex items-center gap-1">
              <div className="flex-1 h-2.5 bg-[#EDE5D3] dark:bg-[#111A14] rounded-sm overflow-hidden flex">
                <div
                  style={{
                    width: `${Math.min(100, Math.round((predicted.userHouseSharePct / Math.max(1, 100 - predicted.predictedLeftoverPct)) * 100))}%`,
                  }}
                  className="bg-[#0B130F] dark:bg-[#4E6956] h-full transition-all duration-300"
                  title={`Sua metade da casa: R$ ${formatBRL(predicted.userHouseShare)}`}
                />
                <div
                  style={{
                    width: `${Math.min(100, Math.round((predicted.personalBillsPct / Math.max(1, 100 - predicted.predictedLeftoverPct)) * 100))}%`,
                  }}
                  className="bg-[#C83E2B] dark:bg-[#F9735B] h-full transition-all duration-300"
                  title={`Cartões & CDB: R$ ${formatBRL(predicted.personalBillsTotal)}`}
                />
                <div
                  style={{
                    width: `${Math.max(5, Math.round((predicted.dayToDayPct / Math.max(1, 100 - predicted.predictedLeftoverPct)) * 100))}%`,
                  }}
                  className="bg-[#8C8875] h-full transition-all duration-300"
                  title={`Dia a dia: R$ ${formatBRL(predicted.dayToDayBudget)}`}
                />
              </div>
              <div
                style={{ width: `${Math.max(14, predicted.predictedLeftoverPct)}%` }}
                className="h-2.5 bg-[#56AD17] dark:bg-[#8CE02C] rounded-sm transition-all duration-300"
                title={`Sobra prevista: R$ ${formatBRL(predicted.predictedLeftover)}`}
              />
            </div>

            <div className="mt-5 grid grid-cols-2 sm:grid-cols-5 gap-3 pt-4 border-t border-[#E2D8C2] dark:border-[#1B2820] text-xs">
              <div>
                <div className="text-[#5F5D4D] dark:text-[#8B9B8E] text-[11px]">
                  Entradas líquidas
                </div>
                <div className="font-display-num text-sm font-bold text-[#0B130F] dark:text-[#F2F6F0] mt-0.5 tabular-nums">
                  R$ {formatBRL(predicted.salary)}
                </div>
              </div>

              <div>
                <div className="text-[#5F5D4D] dark:text-[#8B9B8E] text-[11px]">
                  Metade da casa
                </div>
                <div className="font-display-num text-sm font-semibold text-[#0B130F] dark:text-[#D5DFD8] mt-0.5 tabular-nums">
                  – R$ {formatBRL(predicted.userHouseShare)}
                </div>
              </div>

              <div>
                <div className="text-[#5F5D4D] dark:text-[#8B9B8E] text-[11px]">
                  Cartões &amp; CDB
                </div>
                <div className="font-display-num text-sm font-semibold text-[#C83E2B] dark:text-[#F9735B] mt-0.5 tabular-nums">
                  – R$ {formatBRL(predicted.personalBillsTotal)}
                </div>
              </div>

              <div>
                <div className="text-[#5F5D4D] dark:text-[#8B9B8E] text-[11px]">
                  Dia a dia
                </div>
                <div className="font-display-num text-sm font-semibold text-[#5F5D4D] dark:text-[#8B9B8E] mt-0.5 tabular-nums">
                  – R$ {formatBRL(predicted.dayToDayBudget)}
                </div>
              </div>

              <div className="col-span-2 sm:col-span-1 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#E2D8C2] dark:border-[#1B2820] flex sm:block items-center justify-between">
                <div className="text-[#0B130F] dark:text-[#F2F6F0] font-semibold text-[11px]">
                  Sobra livre
                </div>
                <div className="font-display-num text-sm font-bold text-[#3F8A0E] dark:text-[#8CE02C] sm:mt-0.5 tabular-nums">
                  R$ {formatBRL(predicted.predictedLeftover)}
                </div>
              </div>
            </div>
          </SpotlightBento>
        </div>

        {/* RIGHT 5 COLUMNS: DIVISÃO 50/50 + CONTAS & AGENDA + COMPROMETIMENTO FIXO */}
        <div className="xl:col-span-5 grid grid-cols-1 gap-6">
          {/* 1. DIVISÃO DA CASA (50/50) */}
          <SpotlightBento
            as="section"
            delay={0.06}
            id="divisao-casa"
            aria-label="Divisão da casa"
            className="p-5 sm:p-6 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-2 pb-3.5 border-b border-[#E2D8C2] dark:border-[#1B2820]">
                <div>
                  <h2 className="font-broadsheet text-xl font-semibold text-[#0B130F] dark:text-[#F2F6F0]">
                    Divisão da Casa (50/50)
                  </h2>
                  <p className="text-xs text-[#5F5D4D] dark:text-[#8B9B8E] mt-0.5">
                    Total compartilhado no mês
                  </p>
                </div>
                <div className="font-display-num text-xl font-bold text-[#0B130F] dark:text-[#F2F6F0] tabular-nums">
                  <NumberTicker
                    value={houseSplit.totalHouseBills}
                    prefix="R$ "
                    centsClassName="text-[0.68em] font-medium opacity-55"
                  />
                </div>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between text-xs mb-2">
                  <div>
                    <div className="text-[11px] text-[#5F5D4D] dark:text-[#8B9B8E]">Alan paga</div>
                    <div className="font-display-num text-base font-bold text-[#0B130F] dark:text-[#F2F6F0] tabular-nums">
                      R$ {formatBRL(houseSplit.userPaidTotal)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-[#5F5D4D] dark:text-[#8B9B8E]">
                      {profile.partnerName.split(' ')[0]} (Namorada)
                    </div>
                    <div className="font-display-num text-base font-bold text-[#C83E2B] dark:text-[#F9735B] tabular-nums">
                      R$ {formatBRL(houseSplit.partnerPaidTotal)}
                    </div>
                  </div>
                </div>

                <div className="relative h-5 rounded-md overflow-hidden flex text-[11px] font-display-num font-bold text-white select-none tabular-nums">
                  <div
                    style={{ width: `${userSplitDisplayPct}%` }}
                    className="bg-[#0B130F] dark:bg-[#3F8A0E] flex items-center pl-2.5 transition-all duration-300"
                  >
                    {userSplitDisplayPct.toFixed(1).replace('.', ',')}%
                  </div>
                  <div
                    style={{ width: `${partnerSplitDisplayPct}%` }}
                    className="bg-[#C83E2B] dark:bg-[#F9735B] text-white dark:text-[#0B130F] flex items-center justify-end pr-2.5 transition-all duration-300"
                  >
                    {partnerSplitDisplayPct.toFixed(1).replace('.', ',')}%
                  </div>
                  <div
                    className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-0.5 bg-[#FFFCF5] dark:bg-[#0B120E] z-10"
                    title="Equilíbrio 50% / 50%"
                  />
                </div>
              </div>

              <div className="mt-5">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold text-[#5F5D4D] dark:text-[#8B9B8E]">
                    Contas compartilhadas ({sharedHouseBills.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => onOpenAddBillModal('house')}
                    className="min-h-[32px] px-2 -mr-2 text-xs font-semibold text-[#3F8A0E] dark:text-[#8CE02C] hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Nova despesa
                  </button>
                </div>

                <ul className="divide-y divide-[#E2D8C2]/70 dark:divide-[#1B2820] text-xs">
                  {visibleSharedBills.map((item) => (
                    <li
                      key={item.id}
                      className="py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`text-[10px] font-mono-num font-bold shrink-0 ${
                            item.paidBy === 'user'
                              ? 'text-[#3F8A0E] dark:text-[#8CE02C]'
                              : 'text-[#C83E2B] dark:text-[#F9735B]'
                          }`}
                        >
                          {item.paidBy === 'user' ? 'AL' : 'LF'}
                        </span>
                        <span className="text-[#0B130F] dark:text-[#E2ECE5] truncate">
                          {item.title}
                        </span>
                      </div>
                      <span className="font-display-num text-sm font-semibold text-[#0B130F] dark:text-[#F2F6F0] whitespace-nowrap tabular-nums">
                        R$ {formatBRL(item.amount)}
                      </span>
                    </li>
                  ))}
                </ul>

                {sharedHouseBills.length > 4 && (
                  <button
                    type="button"
                    onClick={() => setShowAllSharedBills((prev) => !prev)}
                    className="mt-1.5 text-[11px] font-semibold text-[#3F8A0E] dark:text-[#8CE02C] hover:underline cursor-pointer"
                  >
                    {showAllSharedBills
                      ? 'Mostrar resumo'
                      : `Ver todas (${sharedHouseBills.length})`}
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 pt-3.5 border-t border-[#E2D8C2] dark:border-[#1B2820] flex items-center justify-between gap-2">
              <p className="text-xs font-display-num text-[#5F5D4D] dark:text-[#8B9B8E] truncate tabular-nums">
                {profile.pixSettled
                  ? `Pix de R$ ${formatBRL(houseSplit.pixSettlementAmount)} acertado`
                  : houseSplit.whoOwesWhom === 'partner_owes_user'
                    ? `${profile.partnerName.split(' ')[0]} devolve R$ ${formatBRL(
                        houseSplit.pixSettlementAmount
                      )}`
                    : `Você devolve R$ ${formatBRL(houseSplit.pixSettlementAmount)}`}
              </p>
              <button
                type="button"
                onClick={() => onSettlePix(!profile.pixSettled)}
                className={`min-h-[34px] px-3.5 py-1 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  profile.pixSettled
                    ? 'bg-[#0F766E]/10 dark:bg-[#2DD4BF]/15 border-[#0F766E]/35 text-[#0F766E] dark:text-[#2DD4BF]'
                    : 'bg-[#EDE5D3] dark:bg-[#111A14] border-[#E2D8C2] dark:border-[#1B2820] text-[#0B130F] dark:text-[#F2F6F0]'
                }`}
              >
                {profile.pixSettled ? 'Feito ✓' : 'Marcar feito'}
              </button>
            </div>
          </SpotlightBento>

          {/* 2. CONTAS & AGENDA */}
          <SpotlightBento
            as="section"
            delay={0.1}
            id="contas-agenda"
            aria-label="Contas e compromissos"
            className="p-5 sm:p-6"
          >
            <div className="flex items-start justify-between gap-2 pb-3.5 border-b border-[#E2D8C2] dark:border-[#1B2820]">
              <div>
                <h2 className="font-broadsheet text-xl font-semibold text-[#0B130F] dark:text-[#F2F6F0]">
                  Contas &amp; Agenda
                </h2>
                <p className="text-xs text-[#5F5D4D] dark:text-[#8B9B8E] mt-0.5">
                  {selectedDayTab === 'all'
                    ? 'Todos os vencimentos do mês'
                    : `Vencimento dia ${selectedDayTab < 10 ? `0${selectedDayTab}` : selectedDayTab}`}
                </p>
              </div>
              <div className="text-right">
                <div className="font-display-num text-lg font-bold text-[#0B130F] dark:text-[#F2F6F0] tabular-nums">
                  R$ {formatBRL(totalPayableAmount)}
                </div>
                <div className="text-[11px] font-display-num font-semibold text-[#0F766E] dark:text-[#2DD4BF] tabular-nums">
                  {paidBillsCount}/{payableBills.length} quitadas
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              <button
                type="button"
                onClick={() => setSelectedDayTab('all')}
                className={`min-w-[60px] min-h-[42px] px-2.5 py-1.5 rounded-lg flex flex-col items-center justify-center transition-all text-[11px] font-bold cursor-pointer shrink-0 border ${
                  selectedDayTab === 'all'
                    ? 'bg-[#0B130F] dark:bg-[#8CE02C] text-white dark:text-[#0B130F] border-[#0B130F] dark:border-[#8CE02C]'
                    : 'bg-[#EDE5D3] dark:bg-[#111A14] text-[#5F5D4D] dark:text-[#8B9B8E] border-[#E2D8C2] dark:border-[#1B2820]'
                }`}
              >
                <span>Todas</span>
                <span className="text-[10px] font-display-num font-normal opacity-80 tabular-nums">
                  {payableBills.length}
                </span>
              </button>
              {dayTabs.map(({ day, count }) => {
                const isSelected = selectedDayTab === day;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDayTab(isSelected ? 'all' : day)}
                    aria-label={`Filtrar contas do dia ${day}`}
                    className={`min-w-[50px] min-h-[42px] px-2.5 py-1.5 rounded-lg flex flex-col items-center justify-center transition-all cursor-pointer shrink-0 border ${
                      isSelected
                        ? 'bg-[#0B130F] dark:bg-[#8CE02C] text-white dark:text-[#0B130F] border-[#0B130F] dark:border-[#8CE02C]'
                        : 'bg-[#EDE5D3] dark:bg-[#111A14] text-[#5F5D4D] dark:text-[#8B9B8E] border-[#E2D8C2] dark:border-[#1B2820]'
                    }`}
                  >
                    <span className="font-display-num text-xs font-bold tabular-nums">
                      {day < 10 ? `0${day}` : day}
                    </span>
                    <span className="text-[9px] font-display-num opacity-75 tabular-nums">
                      {count}x
                    </span>
                  </button>
                );
              })}
            </div>

            <ul className="mt-3 divide-y divide-[#E2D8C2]/70 dark:divide-[#1B2820] text-xs">
              {displayedPayableBills.map((bill) => (
                <li key={bill.id} className="group">
                  <button
                    type="button"
                    onClick={() => onToggleBillPaid(bill.id, !bill.isPaid)}
                    className="w-full min-h-[44px] py-2.5 flex items-center justify-between gap-2.5 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span
                        className={`w-4 h-4 rounded-sm border flex items-center justify-center transition-colors shrink-0 ${
                          bill.isPaid
                            ? 'bg-[#0F766E] dark:bg-[#2DD4BF] border-[#0F766E] dark:border-[#2DD4BF] text-white dark:text-[#0B130F]'
                            : 'border-[#C4B9A2] dark:border-[#2B3D30] group-hover:border-[#0B130F] dark:group-hover:border-[#8CE02C]'
                        }`}
                      >
                        {bill.isPaid && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                      <div className="min-w-0">
                        <span
                          className={`block truncate transition-colors ${
                            bill.isPaid
                              ? 'text-[#5F5D4D] dark:text-[#8B9B8E] font-normal'
                              : 'text-[#0B130F] dark:text-[#F2F6F0] font-semibold'
                          }`}
                        >
                          {bill.title}
                        </span>
                        <span className="text-[11px] font-display-num text-[#5F5D4D] dark:text-[#8B9B8E] tabular-nums">
                          Dia {bill.dueDay < 10 ? `0${bill.dueDay}` : bill.dueDay} ·{' '}
                          {bill.isPaid ? 'Quitada' : 'Em aberto'}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`font-display-num text-sm font-semibold whitespace-nowrap shrink-0 tabular-nums ${
                        bill.isPaid
                          ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                          : 'text-[#0B130F] dark:text-[#F2F6F0]'
                      }`}
                    >
                      R$ {formatBRL(bill.amount)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {selectedDayTab === 'all' && filteredPayableBills.length > 5 && (
              <button
                type="button"
                onClick={() => setShowAllPayableBills((prev) => !prev)}
                className="mt-2 text-[11px] font-semibold text-[#3F8A0E] dark:text-[#8CE02C] hover:underline cursor-pointer"
              >
                {showAllPayableBills
                  ? 'Mostrar resumo'
                  : `Ver todas (${filteredPayableBills.length})`}
              </button>
            )}
          </SpotlightBento>

          {/* 3. COMPROMETIMENTO FIXO */}
          <SpotlightBento
            as="section"
            delay={0.14}
            aria-label="Moradia e Custos Fixos"
            className="p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-broadsheet text-xl font-semibold text-[#0B130F] dark:text-[#F2F6F0]">
                  Comprometimento Fixo
                </h2>
                <p className="text-xs font-display-num text-[#5F5D4D] dark:text-[#8B9B8E] mt-0.5 tabular-nums">
                  R$ {formatBRL(housingBenchmark.activeHousingCost)} · Meta saudável até 30%
                </p>
              </div>
              <CircularGaugeSvg
                valuePct={Math.min(100, Math.round((housingBenchmark.housingPctOfSalary / 30) * 100))}
                size={52}
                strokeWidth={4}
                trackColor="rgba(128,128,128,0.16)"
                fillColor={housingBenchmark.isWithinRecommended30Pct ? '#0F766E' : '#C83E2B'}
                label={`${housingBenchmark.housingPctOfSalary}%`}
                labelClassName="text-[#0B130F] dark:text-[#F2F6F0]"
              />
            </div>

            <div className="mt-4">
              <AnimatedSegmentedControl
                layoutId="housing-benchmark-mode"
                ariaLabel="Base salarial do índice fixo"
                className="w-full grid grid-cols-2"
                value={housingMode}
                onChange={setHousingMode}
                options={[
                  { id: 'solo', label: 'Renda Alan' },
                  { id: 'couple', label: 'Renda do casal' },
                ]}
              />
            </div>

            <div className="mt-4">
              <div className="relative h-2 bg-[#EDE5D3] dark:bg-[#111A14] rounded-sm overflow-visible flex items-center">
                <div
                  style={{
                    width: `${Math.min(100, Math.round((housingBenchmark.housingPctOfSalary / 60) * 100))}%`,
                  }}
                  className={`h-full transition-all duration-300 ${
                    housingBenchmark.isWithinRecommended30Pct
                      ? 'bg-[#0F766E] dark:bg-[#2DD4BF]'
                      : 'bg-[#C83E2B] dark:bg-[#F9735B]'
                  }`}
                />
                <div className="absolute left-1/2 -top-1 -bottom-1 w-0.5 bg-[#0B130F] dark:bg-white" />
              </div>
              <div className="flex items-center justify-between text-[10px] font-display-num text-[#5F5D4D] dark:text-[#8B9B8E] mt-1.5 tabular-nums">
                <span>0%</span>
                <span>30% ideal</span>
                <span>60%</span>
              </div>
            </div>

            <ul className="mt-4 pt-2 border-t border-[#E2D8C2] dark:border-[#1B2820] divide-y divide-[#E2D8C2]/70 dark:divide-[#1B2820]">
              {housingBenchmark.items.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-md bg-[#EDE5D3] dark:bg-[#111A14] flex items-center justify-center shrink-0">
                      {renderHousingIcon(item.iconType)}
                    </span>
                    <span className="text-xs font-medium text-[#0B130F] dark:text-[#E2ECE5] truncate">
                      {item.title}
                    </span>
                  </div>
                  <span className="font-display-num text-sm font-bold text-[#0B130F] dark:text-[#F2F6F0] whitespace-nowrap shrink-0 tabular-nums">
                    R$ {formatBRL(item.displayAmount)}
                  </span>
                </li>
              ))}
            </ul>
          </SpotlightBento>
        </div>
      </div>

      {/* BAND 5: CLEAN BRIDGE TO FLUXO, MAPA D3 & PLANILHA / COPILOTO AI */}
      <SpotlightBento
        as="section"
        delay={0.08}
        aria-label="Estúdio Analítico e Copiloto AI"
        className="p-5 sm:p-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[#8CE02C]/20 dark:bg-[#8CE02C]/15 text-[#3F8A0E] dark:text-[#8CE02C] flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-broadsheet text-lg sm:text-xl font-semibold text-[#0B130F] dark:text-[#F2F6F0]">
                Estúdio de Gráficos, Planilha Viva &amp; Simulador CDI
              </h2>
              <p className="text-xs text-[#5F5D4D] dark:text-[#8B9B8E] mt-0.5">
                Explore os 5 motores de gráficos anuais, edite a matriz orçamentária para Excel e
                simule projeções em 100% CDI com seus{' '}
                <span className="font-display-num font-bold text-[#0B130F] dark:text-[#F2F6F0]">
                  {scopedTransactions.length}
                </span>{' '}
                lançamentos reais.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onOpenCopilot && (
              <button
                type="button"
                onClick={onOpenCopilot}
                className="min-h-[38px] px-4 py-2 rounded-lg bg-[#FFFCF5] dark:bg-[#111A14] border border-[#E2D8C2] dark:border-[#1B2820] hover:border-[#3F8A0E] dark:hover:border-[#8CE02C] text-xs font-semibold text-[#0B130F] dark:text-[#F2F6F0] flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Bot className="w-3.5 h-3.5 text-[#3F8A0E] dark:text-[#8CE02C]" />
                <span>Resumir com Copiloto AI</span>
              </button>
            )}

            {onNavigateSection && (
              <button
                type="button"
                onClick={() => onNavigateSection('cashflow')}
                className="min-h-[38px] px-4 py-2 rounded-lg bg-[#0B130F] dark:bg-[#8CE02C] hover:opacity-90 text-white dark:text-[#0B130F] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-opacity"
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>Abrir Fluxo &amp; Planilha</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </SpotlightBento>
    </div>
  );
}
