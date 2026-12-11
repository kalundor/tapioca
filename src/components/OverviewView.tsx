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

  const pluggyInvestedTotal = pluggyConnections.reduce(
    (acc, slot) => acc + (Number(slot.investmentsBalance) || 0),
    0
  );
  const totalLiquidity =
    pluggyInvestedTotal > 0
      ? pluggyInvestedTotal
      : savingsGoals.reduce((acc, g) => acc + g.currentAmount, 0);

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

  const userFirstName = (profile.displayName || 'Titular').split(' ')[0];
  const partnerFirstName = (profile.partnerName || 'Parceira').split(' ')[0];
  const userInitials = userFirstName.slice(0, 2).toUpperCase();
  const partnerInitials = partnerFirstName.slice(0, 2).toUpperCase();

  const monthNamesShort = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const curMonthIdx = new Date().getMonth();
  const curMonthShort = monthNamesShort[curMonthIdx];
  const nextMonthShort = monthNamesShort[(curMonthIdx + 1) % 12];
  const plus2MonthShort = monthNamesShort[(curMonthIdx + 2) % 12];

  const uniqueDueDays = Array.from(new Set(payableBills.map((b) => b.dueDay))).sort(
    (a, b) => a - b
  );
  const dayTabNumbers = uniqueDueDays.slice(0, 6);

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
        return <KeyRound className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D]" />;
      case 'crane':
        return <Triangle className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D]" />;
      case 'card':
        return <CardIcon className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D]" />;
      case 'building':
        return <Building2 className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D]" />;
      case 'zap':
        return <Zap className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D]" />;
      case 'wifi':
        return <Wifi className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D]" />;
      default:
        return <Building2 className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D]" />;
    }
  };

  const renderTxIcon = (tx: TransactionRecord) => {
    const desc = tx.description.toLowerCase();
    if (desc.includes('nubank') || desc.includes('inter') || desc.includes('santander')) {
      return <BankEmblem institution={tx.accountName} size="md" />;
    }
    if (desc.includes('carioca') || desc.includes('supermercado') || tx.category === 'Groceries') {
      return (
        <span className="w-9 h-9 rounded-xl glass-row text-[#0E2A12] dark:text-[#FBF6EA] flex items-center justify-center shrink-0">
          <ShoppingCart className="w-4 h-4" />
        </span>
      );
    }
    if (tx.category === 'Investments' || desc.includes('cdb')) {
      return (
        <span className="w-9 h-9 rounded-xl bg-[#0E4D2A]/12 dark:bg-[#79C70D]/15 text-[#0E4D2A] dark:text-[#79C70D] flex items-center justify-center shrink-0">
          <TrendingUp className="w-4 h-4" />
        </span>
      );
    }
    if (isIncomeTransaction(tx)) {
      return (
        <span className="w-9 h-9 rounded-xl bg-[#79C70D]/20 text-[#0E4D2A] dark:text-[#79C70D] flex items-center justify-center shrink-0">
          <HeartHandshake className="w-4 h-4" />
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
      {/* BAND 1: APPLE + XBOX FINANCIAL HERO */}
      <motion.section
        aria-label="Resumo financeiro principal"
        initial={{ opacity: 0, scale: 0.992, y: 4 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
        className="glass-card rounded-[28px] p-6 sm:p-8"
      >
        {/* Masthead Strip */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#0E4D2A]/10 dark:border-[#FBF6EA]/10">
          <div className="min-w-0">
            <div className="font-eyebrow text-[#4D6250] dark:text-[#B5CEBC]">
              Patrimônio &amp; Fluxo do Casal ·{' '}
              <span className="font-display-num font-extrabold text-[#0E4D2A] dark:text-[#79C70D]">
                {connectedCount}/2
              </span>{' '}
              Pluggy ativo
            </div>
            <h1 className="font-broadsheet text-3xl sm:text-5xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] tracking-[-0.04em] leading-[1.04] mt-1.5">
              {profile.displayName.split(' ')[0]}{' '}
              <span className="text-[#79C70D]">&amp;</span>{' '}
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
                className="min-h-[40px] px-3.5 py-2 rounded-2xl glass-row xbox-tile text-xs font-semibold text-[#0E2A12] dark:text-[#FBF6EA] flex items-center justify-between sm:justify-start gap-2 cursor-pointer whitespace-nowrap"
              >
                <span className="text-[#4D6250] dark:text-[#B5CEBC]">
                  Alan ({alanSlot?.status === 'pending' ? 'Pendente' : 'Ativo'})
                </span>
                <span className="opacity-30">/</span>
                <span className="font-bold text-[#0E4D2A] dark:text-[#79C70D]">
                  Larissa ({larissaSlot?.status === 'connected' ? 'Ativo' : 'Conectar'})
                </span>
                <Link2 className="w-3.5 h-3.5 text-[#0E4D2A] dark:text-[#79C70D] shrink-0" />
              </button>
            )}
          </div>
        </div>

        {/* Monumental Asymmetric Ledger Split */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-end">
          <div className="lg:col-span-7 flex flex-col sm:flex-row sm:items-center justify-between sm:justify-start gap-4 sm:gap-8 min-w-0">
            <div className="min-w-0 flex-1 sm:flex-initial">
              <div className="flex items-center gap-2 text-xs font-medium text-[#4D6250] dark:text-[#B5CEBC]">
                <span className="font-eyebrow">{balanceLabel}</span>
                <button
                  type="button"
                  onClick={onEditSalaryClick}
                  aria-label="Editar renda e orçamento"
                  className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] -my-2 flex items-center justify-center rounded-xl hover:bg-[#F2EAD7] dark:hover:bg-[#08331B] text-[#0E4D2A] dark:text-[#79C70D] transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="mt-2 font-display-num text-[clamp(30px,8vw,58px)] font-extrabold tracking-[-0.04em] text-[#0E2A12] dark:text-[#FBF6EA] leading-[0.98] tabular-nums">
                <NumberTicker
                  value={consolidatedBalance}
                  prefix="R$ "
                  centsClassName="text-[0.44em] font-semibold text-[#4D6250] dark:text-[#B5CEBC]"
                />
              </div>

              <p className="text-xs font-display-num text-[#4D6250] dark:text-[#B5CEBC] mt-3 tabular-nums leading-relaxed">
                Livre{' '}
                <strong className="font-display-num text-sm text-[#0E2A12] dark:text-[#FBF6EA]">
                  R$ {formatBRL(predicted.predictedLeftover)}
                </strong>{' '}
                · Reservas CDB{' '}
                <strong className="font-display-num text-sm text-[#0E4D2A] dark:text-[#79C70D]">
                  R$ {formatBRL(totalLiquidity)}
                </strong>{' '}
                (100% CDI)
              </p>
            </div>

            <div className="shrink-0 pt-3 sm:pt-0 sm:pl-8 border-t sm:border-t-0 sm:border-l border-[#0E4D2A]/10 dark:border-[#FBF6EA]/10 flex items-center justify-between sm:block">
              <CircularGaugeSvg
                valuePct={predicted.predictedLeftoverPct}
                size={76}
                strokeWidth={5}
                trackColor="rgba(14,77,42,0.14)"
                fillColor="#79C70D"
                label={`${predicted.predictedLeftoverPct}%`}
                sublabel="livre"
              />
            </div>
          </div>

          {/* Right 5 Cols: Invoice Projection + Xbox Tactile Actions */}
          <div className="lg:col-span-5 flex flex-col gap-3.5">
            <div className="grid grid-cols-3 gap-2 glass-row rounded-2xl p-3 sm:p-3.5">
              <div className="min-w-0">
                <div className="font-eyebrow text-[9px] sm:text-[10px] text-[#4D6250] dark:text-[#B5CEBC]">
                  Fatura {curMonthShort}
                </div>
                <div className="font-display-num text-xs sm:text-base font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] mt-1 tabular-nums">
                  R$ {formatBRL(invoiceNov)}
                </div>
              </div>

              <div className="min-w-0">
                <div className="font-eyebrow text-[9px] sm:text-[10px] text-[#4D6250] dark:text-[#B5CEBC]">
                  Projeção {nextMonthShort}
                </div>
                <div className="font-display-num text-xs sm:text-base font-extrabold text-[#4D6250] dark:text-[#B5CEBC] mt-1 tabular-nums">
                  R$ {formatBRL(invoiceDez)}
                </div>
              </div>

              <div className="min-w-0">
                <div className="font-eyebrow text-[9px] sm:text-[10px] text-[#0E4D2A] dark:text-[#79C70D]">
                  Alívio {plus2MonthShort}
                </div>
                <div className="font-display-num text-xs sm:text-base font-extrabold text-[#0E4D2A] dark:text-[#79C70D] mt-1 tabular-nums">
                  R$ {formatBRL(invoiceJan)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 w-full">
              <ShimmerActionButton
                type="button"
                variant="lime"
                onClick={() => onOpenAddBillModal('house')}
                className="min-h-[44px] w-full px-4 py-2.5 rounded-2xl xbox-tile text-xs sm:text-[13px] font-bold whitespace-nowrap"
              >
                <Plus className="w-4 h-4 stroke-[2.4]" />
                <span>Nova Despesa</span>
              </ShimmerActionButton>

              <button
                type="button"
                disabled={isQuickSyncing}
                onClick={handleQuickSyncClick}
                className="min-h-[44px] w-full px-4 py-2.5 rounded-2xl glass-row xbox-tile disabled:opacity-60 text-[#0E2A12] dark:text-[#FBF6EA] text-xs sm:text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D] ${isQuickSyncing ? 'animate-spin' : ''}`}
                />
                <span>{isQuickSyncing ? 'Sincronizando...' : 'Sync Pluggy'}</span>
              </button>
            </div>
          </div>
        </div>
      </motion.section>

      {/* BAND 2: 3-COLUMN KPI LEDGER */}
      <motion.section
        aria-label="Indicadores de saldo e equilíbrio"
        initial={{ opacity: 0, scale: 0.992, y: 4 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.24, delay: 0.03, ease: EDITORIAL_EASE }}
        className="glass-card rounded-[26px] grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#0E4D2A]/10 dark:divide-[#FBF6EA]/10 overflow-hidden"
      >
        <button
          type="button"
          onClick={onEditSalaryClick}
          className="w-full p-6 text-left flex flex-col justify-between gap-4 hover:bg-[#F2EAD7]/60 dark:hover:bg-[#08331B]/60 transition-colors cursor-pointer group"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="font-eyebrow text-[#4D6250] dark:text-[#B5CEBC]">
                Saldo livre previsto
              </div>
              <div className="mt-2 font-display-num text-[32px] font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] leading-none tabular-nums">
                <NumberTicker
                  value={predicted.predictedLeftover}
                  prefix="R$ "
                  centsClassName="text-[0.55em] font-medium opacity-55"
                />
              </div>
            </div>
            <ArrowUpRight className="w-4 h-4 text-[#4D6250] dark:text-[#B5CEBC] group-hover:text-[#0E4D2A] dark:group-hover:text-[#79C70D] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0" />
          </div>
          <div className="flex items-center justify-between text-xs font-display-num text-[#4D6250] dark:text-[#B5CEBC] tabular-nums">
            <span>Entradas R$ {formatBRL(predicted.salary)}</span>
            <span className="font-sans font-bold text-[#0E4D2A] dark:text-[#79C70D]">
              Ajustar renda
            </span>
          </div>
        </button>

        <div className="w-full p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="font-eyebrow text-[#4D6250] dark:text-[#B5CEBC]">
                Acerto 50/50 · Casa
              </div>
              <div className="mt-2 font-display-num text-[32px] font-extrabold text-[#C83E2B] dark:text-[#F9735B] leading-none tabular-nums">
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
                className="min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-xl glass-row xbox-tile text-xs sm:text-[11px] font-bold text-[#0E2A12] dark:text-[#FBF6EA] flex items-center gap-1 cursor-pointer"
              >
                {pixCopied ? (
                  <Check className="w-3.5 h-3.5 text-[#0E4D2A] dark:text-[#79C70D]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{pixCopied ? 'Copiado' : 'Pix'}</span>
              </button>
              <button
                type="button"
                onClick={() => onSettlePix(!profile.pixSettled)}
                className={`min-h-[44px] sm:min-h-[36px] px-3.5 py-1 rounded-xl text-xs sm:text-[11px] font-bold cursor-pointer xbox-tile ${
                  profile.pixSettled
                    ? 'bg-[#0E4D2A]/12 dark:bg-[#79C70D]/15 text-[#0E4D2A] dark:text-[#79C70D]'
                    : 'bg-[#79C70D] text-[#0E2A12]'
                }`}
              >
                {profile.pixSettled ? 'Quitado ✓' : 'Quitar'}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">
            <span>Direção do Pix</span>
            <span className="font-bold text-[#0E2A12] dark:text-[#FBF6EA]">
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
          className="w-full p-6 text-left flex flex-col justify-between gap-4 hover:bg-[#F2EAD7]/60 dark:hover:bg-[#08331B]/60 transition-colors cursor-pointer group"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="font-eyebrow text-[#4D6250] dark:text-[#B5CEBC]">
                Liquidez CDB (100% CDI)
              </div>
              <div className="mt-2 font-display-num text-[32px] font-extrabold text-[#0E4D2A] dark:text-[#79C70D] leading-none tabular-nums">
                <NumberTicker
                  value={totalLiquidity}
                  prefix="R$ "
                  centsClassName="text-[0.55em] font-medium opacity-55"
                />
              </div>
            </div>
            <ArrowUpRight className="w-4 h-4 text-[#4D6250] dark:text-[#B5CEBC] group-hover:text-[#0E4D2A] dark:group-hover:text-[#79C70D] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0" />
          </div>
          <div className="flex items-center justify-between text-xs font-display-num text-[#4D6250] dark:text-[#B5CEBC] tabular-nums">
            <span>
              Contas {paidBillsCount}/{payableBills.length} (R$ {formatBRL(totalPayableAmount)})
            </span>
            <span className="font-sans font-bold text-[#0E4D2A] dark:text-[#79C70D]">
              Ver reserva
            </span>
          </div>
        </button>
      </motion.section>

      {/* BAND 3: XBOX TACTILE BANK & CARD PLATES */}
      <section aria-label="Cartões e contas Pluggy" className="grid grid-cols-1 gap-4">
        <div className="flex flex-wrap items-end justify-between gap-2 pb-1">
          <div>
            <h2 className="font-broadsheet text-2xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
              Cartões &amp; Contas{' '}
              <span className="text-[#79C70D]">Pluggy</span>
            </h2>
            <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-0.5">
              Entradas e faturas sincronizadas via Open Finance
            </p>
          </div>
          {onNavigateToCards && (
            <button
              type="button"
              onClick={onNavigateToCards}
              className="min-h-[38px] px-3.5 py-1.5 rounded-2xl glass-row xbox-tile text-xs font-bold text-[#0E2A12] dark:text-[#FBF6EA] flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#0E4D2A] dark:text-[#79C70D]" />
              <span>Gerenciar 2 Contas</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {/* Signature Forest + Lime Income Plate */}
          <motion.button
            type="button"
            onClick={onEditSalaryClick}
            initial={{ opacity: 0, scale: 0.992, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            whileTap={{ scale: 0.985, transition: { duration: 0.08 } }}
            transition={{ duration: 0.24, delay: 0.04, ease: EDITORIAL_EASE }}
            className="w-full min-h-[158px] rounded-[24px] p-5 text-left relative overflow-hidden bg-[#08331B] dark:bg-[#0C3E22] text-[#FBF6EA] flex flex-col justify-between cursor-pointer xbox-tile"
          >
            <span
              aria-hidden="true"
              className="absolute top-0 left-0 right-0 h-[3px] bg-[#79C70D]"
            />

            <div className="relative z-10 flex items-center justify-between w-full">
              <span className="font-eyebrow text-[10px] text-[#79C70D]">
                Entradas · PIX 50/50
              </span>
              <Wifi className="w-4 h-4 rotate-90 text-[#79C70D]/85" />
            </div>

            <div className="relative z-10 my-2">
              <div className="text-xs text-[#B5CEBC] font-medium">
                {casalScope === 'all'
                  ? 'Renda do casal'
                  : casalScope === 'partner'
                    ? 'Renda Larissa'
                    : 'Renda Alan'}
              </div>
              <div className="font-display-num text-[26px] font-extrabold text-[#FBF6EA] tabular-nums mt-1 leading-none">
                <NumberTicker
                  value={cardDisplaySalary}
                  prefix="R$ "
                  centsClassName="text-[0.58em] font-medium opacity-70"
                />
              </div>
            </div>

            <div className="relative z-10 flex items-center justify-between text-[11px] font-code text-[#B5CEBC] w-full">
              <span>•• 6917</span>
              <span className="font-sans font-bold text-[#79C70D]">Editar renda →</span>
            </div>
          </motion.button>

          {/* Institution Card Plates */}
          {cardsToUse.map((card, cardIdx) => {
            const topBarColor =
              card.colorTheme === 'orange'
                ? 'bg-[#FFB81C]'
                : card.colorTheme === 'purple'
                  ? 'bg-[#79C70D]'
                  : 'bg-[#C83E2B]';

            return (
              <motion.button
                key={card.id}
                type="button"
                onClick={() => onOpenInvoiceModal(card)}
                initial={{ opacity: 0, scale: 0.992, y: 4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                whileTap={{ scale: 0.985, transition: { duration: 0.08 } }}
                transition={{
                  duration: 0.24,
                  delay: Math.min(0.05 + cardIdx * 0.02, 0.12),
                  ease: EDITORIAL_EASE,
                }}
                className="w-full min-h-[158px] rounded-[24px] p-5 text-left relative overflow-hidden bg-[#0E4D2A] dark:bg-[#0A381E] flex flex-col justify-between cursor-pointer xbox-tile"
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-0 left-0 right-0 h-[3px] ${topBarColor}`}
                />

                <div className="relative z-10 flex items-center justify-between gap-2 w-full">
                  <div className="flex items-center gap-2 min-w-0">
                    <BankEmblem institution={card.name} size="sm" />
                    <span className="text-xs font-bold text-[#FBF6EA] leading-snug">{card.name}</span>
                  </div>
                  <CardChipSvg className="w-6 h-4 shrink-0 opacity-80" />
                </div>

                <div className="relative z-10 my-2">
                  <div className="text-xs text-[#B5CEBC]">
                    {card.owner === 'partner' ? 'Larissa' : 'Alan'} · {card.status}
                  </div>
                  <div className="font-display-num text-[26px] font-extrabold text-[#FBF6EA] tabular-nums mt-1 leading-none">
                    <NumberTicker
                      value={card.currentInvoice}
                      prefix="R$ "
                      centsClassName="text-[0.58em] font-medium opacity-70"
                    />
                  </div>
                </div>

                <div className="relative z-10 flex items-center justify-between text-xs font-display-num text-[#B5CEBC] w-full tabular-nums">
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
            className="p-6"
          >
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#0E4D2A]/10 dark:border-[#FBF6EA]/10">
              <div>
                <h2 className="font-broadsheet text-xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                  Últimas Movimentações
                </h2>
                <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-0.5">
                  <span className="font-display-num font-bold text-[#0E2A12] dark:text-[#FBF6EA]">
                    {scopedTransactions.length}
                  </span>{' '}
                  lançamentos reais sincronizados via Pluggy
                </p>
              </div>
              {onNavigateToCards && (
                <button
                  type="button"
                  onClick={onNavigateToCards}
                  className="min-h-[36px] px-3.5 py-1.5 text-xs font-bold text-[#0E4D2A] dark:text-[#79C70D] glass-row xbox-tile rounded-xl flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <span>Extrato completo</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {scopedTransactions.length === 0 ? (
              <div className="py-8 text-center space-y-2.5">
                <p className="text-xs font-semibold text-[#0E2A12] dark:text-[#FBF6EA]">
                  {casalScope === 'partner'
                    ? `Conta Pluggy de ${profile.partnerName} ainda não conectada`
                    : 'Nenhuma movimentação neste filtro'}
                </p>
                {casalScope === 'partner' && onNavigateToCards && (
                  <button
                    type="button"
                    onClick={onNavigateToCards}
                    className="min-h-[40px] px-4 py-2 rounded-2xl bg-[#79C70D] text-[#0E2A12] text-xs font-bold cursor-pointer xbox-tile"
                  >
                    Conectar Conta da Larissa
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-[#0E4D2A]/8 dark:divide-[#FBF6EA]/8 text-xs mt-1">
                {scopedTransactions.slice(0, 7).map((tx) => {
                  const isPartnerTx = tx.owner === 'partner';
                  const positive = isIncomeTransaction(tx);
                  return (
                    <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {renderTxIcon(tx)}
                        <div className="min-w-0">
                          <div className="font-bold text-[#0E2A12] dark:text-[#FBF6EA] leading-snug">
                            {cleanTxDescription(tx.description)}
                          </div>
                          <div className="text-[11px] font-display-num text-[#4D6250] dark:text-[#B5CEBC] mt-0.5 tabular-nums">
                            {tx.date} · {isPartnerTx ? partnerFirstName : userFirstName} ·{' '}
                            {tx.accountName}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div
                          className={`font-display-num text-base font-extrabold whitespace-nowrap tabular-nums ${
                            positive
                              ? 'text-[#0E4D2A] dark:text-[#79C70D]'
                              : 'text-[#0E2A12] dark:text-[#FBF6EA]'
                          }`}
                        >
                          <NumberTicker
                            value={tx.amount}
                            prefix={positive ? '+ R$ ' : '– R$ '}
                            centsClassName="text-[0.72em] font-medium opacity-60"
                          />
                        </div>
                        <div className="text-[10px] text-[#4D6250] dark:text-[#B5CEBC]">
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
            className="p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-[#0E4D2A]/10 dark:border-[#FBF6EA]/10">
              <div>
                <h2 className="font-broadsheet text-xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                  Ritmo Semanal de Gastos
                </h2>
                <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-0.5">
                  Últimos 7 dias ativos nas contas Pluggy · Toque para detalhar
                </p>
              </div>
              <span className="text-xs font-display-num text-[#4D6250] dark:text-[#B5CEBC] tabular-nums">
                {weeklySummary.rangeLabel}
              </span>
            </div>

            {weeklyPoints.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <p className="text-xs font-bold text-[#0E2A12] dark:text-[#FBF6EA]">
                  Nenhuma saída registrada nos lançamentos sincronizados
                </p>
                <p className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">
                  Assim que houver débitos ou compras via Pluggy, os últimos 7 dias ativos aparecerão aqui.
                </p>
              </div>
            ) : (
              <>
            {activeWeekPoint && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 text-xs">
                  <span className="font-display-num text-base font-extrabold text-[#0E4D2A] dark:text-[#79C70D] tabular-nums">
                    R$ {formatBRL(activeWeekPoint.spent)}
                  </span>
                  <span className="text-[#4D6250] dark:text-[#B5CEBC]">
                    em {activeWeekPoint.dateLabel} ({activeWeekPoint.day})
                  </span>
                </div>

                <div className="text-xs font-display-num text-[#4D6250] dark:text-[#B5CEBC] tabular-nums">
                  Total 7d:{' '}
                  <strong className="font-display-num text-sm text-[#0E2A12] dark:text-[#FBF6EA]">
                    R$ {formatBRL(weeklySummary.weeklyTotal)}
                  </strong>
                </div>
              </div>
            )}

            <div className="mt-3 w-full overflow-hidden">
              <svg
                viewBox={`0 0 ${chartW} ${chartH + 20}`}
                className="w-full h-40 select-none overflow-visible touch-pan-y"
                role="img"
                aria-label="Gráfico de gastos nos últimos 7 dias ativos"
              >
                <defs>
                  <linearGradient id="archBarActive" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#79C70D" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#79C70D" stopOpacity="0.04" />
                  </linearGradient>
                  <linearGradient id="archLineGlow" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#0E4D2A" />
                    <stop offset="100%" stopColor="#79C70D" />
                  </linearGradient>
                </defs>

                {pointCoords.map((pt, idx) => {
                  const isActive = idx === safeSelectedIdx;
                  return (
                    <g
                      key={pt.id}
                      onPointerDown={() => setSelectedWeekIdx(idx)}
                      onClick={() => setSelectedWeekIdx(idx)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={pt.x - 22}
                        y={0}
                        width={44}
                        height={chartH + 18}
                        fill="transparent"
                      />
                      <rect
                        x={pt.x - 14}
                        y={8}
                        width={28}
                        height={chartH - 12}
                        rx={8}
                        fill={isActive ? 'url(#archBarActive)' : 'rgba(14, 77, 42, 0.06)'}
                      />
                      <text
                        x={pt.x}
                        y={chartH + 14}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight={isActive ? '700' : '500'}
                        fill={isActive ? '#79C70D' : '#4D6250'}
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
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                )}

                {pointCoords.map((pt, idx) => {
                  const isActive = idx === safeSelectedIdx;
                  return (
                    <g
                      key={`dot-${pt.id}`}
                      onPointerDown={() => setSelectedWeekIdx(idx)}
                      onClick={() => setSelectedWeekIdx(idx)}
                      className="cursor-pointer"
                    >
                      {isActive && (
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r="8"
                          fill="#79C70D"
                          fillOpacity="0.35"
                        />
                      )}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 4.5 : 3}
                        fill={isActive ? '#79C70D' : '#FFFCF5'}
                        stroke="#0E4D2A"
                        strokeWidth="1.8"
                      />
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="mt-3 pt-3 border-t border-[#0E4D2A]/10 dark:border-[#FBF6EA]/10 flex items-center justify-between gap-4">
              <div
                className={`font-display-num text-2xl font-extrabold shrink-0 tabular-nums ${
                  weeklySummary.deltaPct <= 0
                    ? 'text-[#0E4D2A] dark:text-[#79C70D]'
                    : 'text-[#C83E2B] dark:text-[#F9735B]'
                }`}
              >
                {weeklySummary.deltaPct > 0 ? '+' : ''}
                {weeklySummary.deltaPct}%
              </div>
              <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] leading-relaxed">
                {weeklySummary.deltaPct <= 0
                  ? `Ritmo de gastos ${Math.abs(weeklySummary.deltaPct)}% menor que a janela anterior.`
                  : `Ritmo de gastos ${weeklySummary.deltaPct}% acima da janela anterior (inclui aportes/compras).`}
              </p>
            </div>
              </>
            )}
          </SpotlightBento>

          {/* 3. DISTRIBUIÇÃO DAS ENTRADAS */}
          <SpotlightBento
            as="section"
            delay={0.12}
            aria-label="Distribuição das entradas"
            className="p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-broadsheet text-xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                  Distribuição das Entradas
                </h2>
                <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-0.5">
                  Alocação mensal entre casa, cartões, reservas e dia a dia
                </p>
              </div>
              <button
                type="button"
                onClick={onEditSalaryClick}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl glass-row xbox-tile text-xs font-bold text-[#0E2A12] dark:text-[#FBF6EA] flex items-center gap-1.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-[#0E4D2A] dark:text-[#79C70D]" />
                <span>Ajustar Renda</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="flex-1 h-3 bg-[#F2EAD7] dark:bg-[#08331B] rounded-lg overflow-hidden flex">
                <div
                  style={{
                    width: `${Math.min(100, Math.round((predicted.userHouseSharePct / Math.max(1, 100 - predicted.predictedLeftoverPct)) * 100))}%`,
                  }}
                  className="bg-[#0E4D2A] dark:bg-[#1B5E36] h-full transition-all duration-300"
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
                  className="bg-[#4D6250] dark:bg-[#B5CEBC]/60 h-full transition-all duration-300"
                  title={`Dia a dia: R$ ${formatBRL(predicted.dayToDayBudget)}`}
                />
              </div>
              <div
                style={{ width: `${Math.max(14, predicted.predictedLeftoverPct)}%` }}
                className="h-3 bg-[#79C70D] rounded-lg transition-all duration-300"
                title={`Sobra prevista: R$ ${formatBRL(predicted.predictedLeftover)}`}
              />
            </div>

            <div className="mt-5 grid grid-cols-2 sm:grid-cols-5 gap-3 pt-4 border-t border-[#0E4D2A]/10 dark:border-[#FBF6EA]/10 text-xs">
              <div>
                <div className="text-[#4D6250] dark:text-[#B5CEBC] text-[11px]">
                  Entradas líquidas
                </div>
                <div className="font-display-num text-sm font-bold text-[#0E2A12] dark:text-[#FBF6EA] mt-0.5 tabular-nums">
                  R$ {formatBRL(predicted.salary)}
                </div>
              </div>

              <div>
                <div className="text-[#4D6250] dark:text-[#B5CEBC] text-[11px]">
                  Metade da casa
                </div>
                <div className="font-display-num text-sm font-semibold text-[#0E2A12] dark:text-[#FBF6EA] mt-0.5 tabular-nums">
                  – R$ {formatBRL(predicted.userHouseShare)}
                </div>
              </div>

              <div>
                <div className="text-[#4D6250] dark:text-[#B5CEBC] text-[11px]">
                  Cartões &amp; CDB
                </div>
                <div className="font-display-num text-sm font-semibold text-[#C83E2B] dark:text-[#F9735B] mt-0.5 tabular-nums">
                  – R$ {formatBRL(predicted.personalBillsTotal)}
                </div>
              </div>

              <div>
                <div className="text-[#4D6250] dark:text-[#B5CEBC] text-[11px]">
                  Dia a dia
                </div>
                <div className="font-display-num text-sm font-semibold text-[#4D6250] dark:text-[#B5CEBC] mt-0.5 tabular-nums">
                  – R$ {formatBRL(predicted.dayToDayBudget)}
                </div>
              </div>

              <div className="col-span-2 sm:col-span-1 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#0E4D2A]/10 dark:border-[#FBF6EA]/10 flex sm:block items-center justify-between">
                <div className="text-[#0E2A12] dark:text-[#FBF6EA] font-semibold text-[11px]">
                  Sobra livre
                </div>
                <div className="font-display-num text-sm font-extrabold text-[#0E4D2A] dark:text-[#79C70D] sm:mt-0.5 tabular-nums">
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
            className="p-6 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-2 pb-3.5 border-b border-[#0E4D2A]/10 dark:border-[#FBF6EA]/10">
                <div>
                  <h2 className="font-broadsheet text-xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                    Divisão da Casa (50/50)
                  </h2>
                  <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-0.5">
                    Total compartilhado no mês
                  </p>
                </div>
                <div className="font-display-num text-xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] tabular-nums">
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
                    <div className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">{userFirstName} paga</div>
                    <div className="font-display-num text-base font-bold text-[#0E2A12] dark:text-[#FBF6EA] tabular-nums">
                      R$ {formatBRL(houseSplit.userPaidTotal)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">
                      {partnerFirstName} (Parceira)
                    </div>
                    <div className="font-display-num text-base font-bold text-[#C83E2B] dark:text-[#F9735B] tabular-nums">
                      R$ {formatBRL(houseSplit.partnerPaidTotal)}
                    </div>
                  </div>
                </div>

                <div className="relative h-6 rounded-xl overflow-hidden flex text-[11px] font-display-num font-bold text-[#FBF6EA] select-none tabular-nums">
                  <div
                    style={{ width: `${userSplitDisplayPct}%` }}
                    className="bg-[#0E4D2A] flex items-center pl-2.5 transition-all duration-300 overflow-hidden"
                  >
                    {userSplitDisplayPct >= 14 && `${userSplitDisplayPct.toFixed(1).replace('.', ',')}%`}
                  </div>
                  <div
                    style={{ width: `${partnerSplitDisplayPct}%` }}
                    className="bg-[#C83E2B] dark:bg-[#F9735B] text-white dark:text-[#0E2A12] flex items-center justify-end pr-2.5 transition-all duration-300 overflow-hidden"
                  >
                    {partnerSplitDisplayPct >= 14 && `${partnerSplitDisplayPct.toFixed(1).replace('.', ',')}%`}
                  </div>
                  <div
                    className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-0.5 bg-[#FFFCF5] dark:bg-[#08331B] z-10"
                    title="Equilíbrio 50% / 50%"
                  />
                </div>
              </div>

              <div className="mt-5">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold text-[#4D6250] dark:text-[#B5CEBC]">
                    Contas compartilhadas ({sharedHouseBills.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => onOpenAddBillModal('house')}
                    className="min-h-[44px] sm:min-h-[34px] px-2 -mr-2 text-xs font-bold text-[#0E4D2A] dark:text-[#79C70D] hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Nova despesa
                  </button>
                </div>

                {sharedHouseBills.length === 0 ? (
                  <p className="py-4 text-xs text-[#4D6250] dark:text-[#B5CEBC]">
                    Nenhuma despesa compartilhada 50/50 cadastrada ainda.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#0E4D2A]/8 dark:divide-[#FBF6EA]/8 text-xs">
                    {visibleSharedBills.map((item) => (
                      <li
                        key={item.id}
                        className="py-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`text-[10px] font-mono-num font-bold shrink-0 ${
                              item.paidBy === 'user'
                                ? 'text-[#0E4D2A] dark:text-[#79C70D]'
                                : 'text-[#C83E2B] dark:text-[#F9735B]'
                            }`}
                          >
                            {item.paidBy === 'user' ? userInitials : partnerInitials}
                          </span>
                          <span className="text-[#0E2A12] dark:text-[#FBF6EA] leading-snug">
                            {item.title}
                          </span>
                        </div>
                        <span className="font-display-num text-sm font-bold text-[#0E2A12] dark:text-[#FBF6EA] whitespace-nowrap tabular-nums">
                          R$ {formatBRL(item.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {sharedHouseBills.length > 4 && (
                  <button
                    type="button"
                    onClick={() => setShowAllSharedBills((prev) => !prev)}
                    className="mt-1.5 min-h-[44px] sm:min-h-0 px-2 -ml-2 text-xs sm:text-[11px] font-bold text-[#0E4D2A] dark:text-[#79C70D] hover:underline cursor-pointer"
                  >
                    {showAllSharedBills
                      ? 'Mostrar resumo'
                      : `Ver todas (${sharedHouseBills.length})`}
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 pt-3.5 border-t border-[#0E4D2A]/10 dark:border-[#FBF6EA]/10 flex items-center justify-between gap-2">
              <p className="text-xs font-display-num text-[#4D6250] dark:text-[#B5CEBC] tabular-nums">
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
                className={`min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 text-xs font-bold rounded-xl xbox-tile whitespace-nowrap shrink-0 cursor-pointer ${
                  profile.pixSettled
                    ? 'bg-[#0E4D2A]/12 dark:bg-[#79C70D]/15 text-[#0E4D2A] dark:text-[#79C70D]'
                    : 'glass-row text-[#0E2A12] dark:text-[#FBF6EA]'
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
            className="p-6"
          >
            <div className="flex items-start justify-between gap-2 pb-3.5 border-b border-[#0E4D2A]/10 dark:border-[#FBF6EA]/10">
              <div>
                <h2 className="font-broadsheet text-xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                  Contas &amp; Agenda
                </h2>
                <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-0.5">
                  {selectedDayTab === 'all'
                    ? 'Todos os vencimentos do mês'
                    : `Vencimento dia ${selectedDayTab < 10 ? `0${selectedDayTab}` : selectedDayTab}`}
                </p>
              </div>
              <div className="text-right">
                <div className="font-display-num text-lg font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] tabular-nums">
                  R$ {formatBRL(totalPayableAmount)}
                </div>
                <div className="text-[11px] font-display-num font-bold text-[#0E4D2A] dark:text-[#79C70D] tabular-nums">
                  {paidBillsCount}/{payableBills.length} quitadas
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              <button
                type="button"
                onClick={() => setSelectedDayTab('all')}
                className={`min-w-[60px] min-h-[44px] px-3 py-1.5 rounded-xl flex flex-col items-center justify-center transition-all text-[11px] font-bold cursor-pointer shrink-0 xbox-tile ${
                  selectedDayTab === 'all'
                    ? 'bg-[#79C70D] text-[#0E2A12]'
                    : 'glass-row text-[#4D6250] dark:text-[#B5CEBC]'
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
                    className={`min-w-[52px] min-h-[44px] px-3 py-1.5 rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer shrink-0 xbox-tile ${
                      isSelected
                        ? 'bg-[#79C70D] text-[#0E2A12]'
                        : 'glass-row text-[#4D6250] dark:text-[#B5CEBC]'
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

            {displayedPayableBills.length === 0 ? (
              <p className="py-5 text-xs text-center text-[#4D6250] dark:text-[#B5CEBC]">
                Nenhuma conta para este filtro ou vencimento.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[#0E4D2A]/8 dark:divide-[#FBF6EA]/8 text-xs">
                {displayedPayableBills.map((bill) => (
                  <li key={bill.id} className="group">
                    <button
                      type="button"
                      onClick={() => onToggleBillPaid(bill.id, !bill.isPaid)}
                      className="w-full min-h-[44px] py-2.5 flex items-center justify-between gap-2.5 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center transition-colors shrink-0 ${
                            bill.isPaid
                              ? 'bg-[#79C70D] text-[#0E2A12]'
                              : 'bg-[#F2EAD7] dark:bg-[#08331B] text-transparent group-hover:bg-[#79C70D]/30'
                          }`}
                        >
                          {bill.isPaid && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </span>
                        <div className="min-w-0">
                          <span
                            className={`block leading-snug transition-colors ${
                              bill.isPaid
                                ? 'text-[#4D6250] dark:text-[#B5CEBC] font-normal'
                                : 'text-[#0E2A12] dark:text-[#FBF6EA] font-bold'
                            }`}
                          >
                            {bill.title}
                          </span>
                          <span className="text-[11px] font-display-num text-[#4D6250] dark:text-[#B5CEBC] tabular-nums">
                            Dia {bill.dueDay < 10 ? `0${bill.dueDay}` : bill.dueDay} ·{' '}
                            {bill.isPaid ? 'Quitada' : 'Em aberto'}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`font-display-num text-sm font-bold whitespace-nowrap shrink-0 tabular-nums ${
                          bill.isPaid
                            ? 'text-[#0E4D2A] dark:text-[#79C70D]'
                            : 'text-[#0E2A12] dark:text-[#FBF6EA]'
                        }`}
                      >
                        R$ {formatBRL(bill.amount)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {selectedDayTab === 'all' && filteredPayableBills.length > 5 && (
              <button
                type="button"
                onClick={() => setShowAllPayableBills((prev) => !prev)}
                className="mt-2 text-[11px] font-bold text-[#0E4D2A] dark:text-[#79C70D] hover:underline cursor-pointer"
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
            className="p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-broadsheet text-xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                  Comprometimento Fixo
                </h2>
                <p className="text-xs font-display-num text-[#4D6250] dark:text-[#B5CEBC] mt-0.5 tabular-nums">
                  R$ {formatBRL(housingBenchmark.activeHousingCost)} · Meta saudável até 30%
                </p>
              </div>
              <CircularGaugeSvg
                valuePct={Math.min(100, Math.round((housingBenchmark.housingPctOfSalary / 30) * 100))}
                size={54}
                strokeWidth={4.5}
                trackColor="rgba(14,77,42,0.14)"
                fillColor={housingBenchmark.isWithinRecommended30Pct ? '#79C70D' : '#C83E2B'}
                label={`${housingBenchmark.housingPctOfSalary}%`}
                labelClassName="text-[#0E2A12] dark:text-[#FBF6EA]"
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
                  { id: 'solo', label: `Renda ${userFirstName}` },
                  { id: 'couple', label: 'Renda do casal' },
                ]}
              />
            </div>

            <div className="mt-4">
              <div className="relative h-2.5 bg-[#F2EAD7] dark:bg-[#08331B] rounded-lg overflow-visible flex items-center">
                <div
                  style={{
                    width: `${Math.min(100, Math.round((housingBenchmark.housingPctOfSalary / 60) * 100))}%`,
                  }}
                  className={`h-full rounded-lg transition-all duration-300 ${
                    housingBenchmark.isWithinRecommended30Pct
                      ? 'bg-[#79C70D]'
                      : 'bg-[#C83E2B] dark:bg-[#F9735B]'
                  }`}
                />
                <div className="absolute left-1/2 -top-1 -bottom-1 w-0.5 bg-[#0E2A12] dark:bg-[#FBF6EA]" />
              </div>
              <div className="flex items-center justify-between text-[10px] font-display-num text-[#4D6250] dark:text-[#B5CEBC] mt-1.5 tabular-nums">
                <span>0%</span>
                <span>30% ideal</span>
                <span>60%</span>
              </div>
            </div>

            <ul className="mt-4 pt-2 border-t border-[#0E4D2A]/10 dark:border-[#FBF6EA]/10 divide-y divide-[#0E4D2A]/8 dark:divide-[#FBF6EA]/8">
              {housingBenchmark.items.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-xl glass-row flex items-center justify-center shrink-0">
                      {renderHousingIcon(item.iconType)}
                    </span>
                    <span className="text-xs font-semibold text-[#0E2A12] dark:text-[#FBF6EA] leading-snug">
                      {item.title}
                    </span>
                  </div>
                  <span className="font-display-num text-sm font-bold text-[#0E2A12] dark:text-[#FBF6EA] whitespace-nowrap shrink-0 tabular-nums">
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
        className="p-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <span className="w-11 h-11 rounded-2xl bg-[#79C70D]/20 text-[#0E4D2A] dark:text-[#79C70D] flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-broadsheet text-lg sm:text-xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                Estúdio de Gráficos, Planilha Viva &amp; Simulador CDI
              </h2>
              <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-0.5">
                Explore os 5 motores de gráficos anuais, edite a matriz orçamentária para Excel e
                simule projeções em 100% CDI com seus{' '}
                <span className="font-display-num font-bold text-[#0E2A12] dark:text-[#FBF6EA]">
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
                className="min-h-[42px] px-4 py-2 rounded-2xl glass-row xbox-tile text-xs font-bold text-[#0E2A12] dark:text-[#FBF6EA] flex items-center gap-1.5 cursor-pointer"
              >
                <Bot className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D]" />
                <span>Resumir com Copiloto AI</span>
              </button>
            )}

            {onNavigateSection && (
              <button
                type="button"
                onClick={() => onNavigateSection('cashflow')}
                className="min-h-[42px] px-4 py-2 rounded-2xl bg-[#79C70D] hover:bg-[#6FB70B] text-[#0E2A12] text-xs font-bold flex items-center gap-1.5 cursor-pointer xbox-tile"
              >
                <Table2 className="w-4 h-4" />
                <span>Abrir Fluxo &amp; Planilha</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </SpotlightBento>
    </div>
  );
}
