import React, { useState, useMemo, useEffect } from 'react';
import {
  TrendingDown,
  BellRing,
  ArrowDownRight,
  SlidersHorizontal,
  Plus,
  Send,
  AlertTriangle,
  Table2,
  BarChart3,
  Download,
  Calculator,
  Search,
  CheckCircle2,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import {
  formatBRL,
  calculatePredictedBalance,
  calculateHouseSplit,
  buildMonthlyCashFlowHistory,
  deriveCostReductionSuggestions,
  isIncomeTransaction,
  isInternalTransferTransaction,
  roundCents,
  type BillItem,
  type CoupleProfile,
  type CostReductionSuggestion,
} from '../utils/financeMath';
import { MonthlyExpenseExplorer } from './MonthlyExpenseExplorer';
import { CategorySpendingD3Map } from './CategorySpendingD3Map';
import { SpotlightBento, AnimatedSegmentedControl } from './MotionPrimitives';

export interface TransactionRecord {
  id: number;
  externalId?: string;
  description: string;
  merchant: string;
  amount: number;
  type?: string;
  category: string;
  date: string;
  accountName: string;
  source: string;
  isRecurring: boolean;
  owner?: 'user' | 'partner';
}

export interface BudgetAlertRecord {
  id: number;
  category: string;
  limitAmount: number;
  currentSpent: number;
  isRead: boolean;
  pushEnabled: boolean;
}

interface CashFlowReportsViewProps {
  profile: CoupleProfile;
  bills: BillItem[];
  transactions: TransactionRecord[];
  budgetAlerts: BudgetAlertRecord[];
  initialBalance?: number;
  initialTab?: 'charts' | 'spreadsheet' | 'simulate' | 'alerts';
  onApplySavingsSuggestion: (suggestion: CostReductionSuggestion) => Promise<void> | void;
  onTriggerPushNotification: (title: string, body: string) => void;
}

const CUSTOM_ALERTS_STORAGE_KEY = 'tapioca-pay-custom-alerts-v1';
const BUDGET_OVERRIDES_STORAGE_KEY = 'tapioca-pay-budget-overrides-v1';

function computeRealCategorySpend(
  categoryLabel: string,
  transactions: TransactionRecord[],
  bills: BillItem[]
): number {
  const stopWords = new Set(['de', 'da', 'do', 'dos', 'das', 'para', 'com', 'app', 'e', 'ou']);
  const tokens = categoryLabel
    .toLowerCase()
    .replace(/[^a-z0-9áéíóúãõç\s]/gi, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stopWords.has(w));
  if (tokens.length === 0) return 0;

  const outflows = transactions.filter(
    (t) => t.date && !isIncomeTransaction(t) && !isInternalTransferTransaction(t)
  );
  const latestMonth = outflows[0]?.date?.slice(0, 7) || '';
  const monthPool = latestMonth ? outflows.filter((t) => t.date.startsWith(latestMonth)) : outflows;

  const txTotal = monthPool
    .filter((t) => {
      const hay = `${t.description} ${t.merchant} ${t.category}`.toLowerCase();
      return tokens.some((tok) => hay.includes(tok));
    })
    .reduce((acc, t) => acc + Math.abs(Number(t.amount) || 0), 0);

  if (txTotal > 0) return roundCents(txTotal);

  const billTotal = bills
    .filter((b) => {
      const hay = `${b.title} ${b.category}`.toLowerCase();
      return tokens.some((tok) => hay.includes(tok));
    })
    .reduce((acc, b) => acc + (Number(b.amount) || 0), 0);

  return roundCents(billTotal);
}

export function CashFlowReportsView({
  profile,
  bills,
  transactions,
  budgetAlerts,
  initialBalance = 0,
  initialTab = 'charts',
  onApplySavingsSuggestion,
  onTriggerPushNotification,
}: CashFlowReportsViewProps) {
  const [studioTab, setStudioTab] = useState<'charts' | 'spreadsheet' | 'simulate' | 'alerts'>(
    initialTab
  );
  useEffect(() => {
    setStudioTab(initialTab);
  }, [initialTab]);
  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number>(5);
  const [hoveredHistoryIdx, setHoveredHistoryIdx] = useState<number | null>(null);
  const [appliedSuggestions, setAppliedSuggestions] = useState<Record<string, boolean>>({});
  const [applyingSuggestionId, setApplyingSuggestionId] = useState<string | null>(null);
  const [customAlertCategory, setCustomAlertCategory] = useState('');
  const [customAlertLimit, setCustomAlertLimit] = useState('');
  const [customAlerts, setCustomAlerts] = useState<BudgetAlertRecord[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_ALERTS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_ALERTS_STORAGE_KEY, JSON.stringify(customAlerts));
    } catch {
      // Ignore storage quota issues
    }
  }, [customAlerts]);

  const localAlerts = useMemo(() => {
    const recalculatedCustom = customAlerts.map((a) => ({
      ...a,
      currentSpent: computeRealCategorySpend(a.category, transactions, bills),
    }));
    return [...recalculatedCustom, ...budgetAlerts];
  }, [customAlerts, budgetAlerts, transactions, bills]);

  // Excel-style live editable budget matrix & What-If Simulator states
  const [sheetSearch, setSheetSearch] = useState('');
  const [budgetOverrides, setBudgetOverrides] = useState<Record<number, number>>(() => {
    try {
      const raw = localStorage.getItem(BUDGET_OVERRIDES_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(BUDGET_OVERRIDES_STORAGE_KEY, JSON.stringify(budgetOverrides));
    } catch {
      // Ignore storage quota issues
    }
  }, [budgetOverrides]);

  const [simExtraMonthly, setSimExtraMonthly] = useState<number>(250);
  const [simExpenseCutPct, setSimExpenseCutPct] = useState<number>(12);
  const [simCdiAnnualPct, setSimCdiAnnualPct] = useState<number>(11.25);
  const [simHorizonMonths, setSimHorizonMonths] = useState<12 | 24 | 36>(24);
  const [hoveredSimIdx, setHoveredSimIdx] = useState<number | null>(null);

  const predicted = calculatePredictedBalance(profile, bills);
  const houseSplit = calculateHouseSplit(bills);

  const monthlyHistory = useMemo(
    () => buildMonthlyCashFlowHistory(transactions, bills, profile),
    [transactions, bills, profile]
  );

  const costReductionSuggestions = useMemo(
    () => deriveCostReductionSuggestions(transactions, bills),
    [transactions, bills]
  );

  const totalMonthlySavingsPotential = costReductionSuggestions.reduce(
    (acc, s) => acc + s.potentialMonthlySavings,
    0
  );

  const currentMonthYearLabel = useMemo(() => {
    const raw = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: 'numeric' }).format(
      new Date()
    );
    const cleaned = raw.replace('.', '').replace(' de ', '/');
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }, []);

  const categoryBreakdown = [
    {
      id: 'personal_card',
      label: 'Cartões & Reservas (Individuais)',
      amount: predicted.personalBillsTotal,
      pct: predicted.personalBillsPct,
      color: '#0E4D2A',
    },
    {
      id: 'house_share',
      label: 'Sua Metade da Casa (50/50)',
      amount: houseSplit.eachShare50,
      pct: predicted.userHouseSharePct,
      color: '#79C70D',
    },
    {
      id: 'savings_sobra',
      label: 'Sobra Livre Prevista no Mês',
      amount: predicted.predictedLeftover,
      pct: predicted.predictedLeftoverPct,
      color: '#3F8A0E',
    },
    {
      id: 'day_to_day',
      label: 'Orçamento Dia a Dia',
      amount: predicted.dayToDayBudget,
      pct: predicted.dayToDayPct,
      color: '#FFB81C',
    },
  ];

  // Live Excel Matrix Rows derived directly from real bills
  const sheetRows = useMemo(() => {
    const query = sheetSearch.trim().toLowerCase();
    const salaryBase = Math.max(1, profile.userSalary + profile.partnerSalary);

    return bills
      .filter((b) => !query || b.title.toLowerCase().includes(query))
      .map((bill) => {
        const planned =
          budgetOverrides[bill.id] !== undefined && Number.isFinite(budgetOverrides[bill.id])
            ? budgetOverrides[bill.id]
            : roundCents(bill.amount);
        const actual = bill.amount;
        const variance = roundCents(planned - actual);
        const pctIncome =
          profile.userSalary + profile.partnerSalary > 0
            ? Math.round((actual / salaryBase) * 1000) / 10
            : 0;
        return {
          ...bill,
          planned,
          actual,
          variance,
          pctIncome,
        };
      });
  }, [bills, budgetOverrides, sheetSearch, profile.userSalary, profile.partnerSalary]);

  const sheetTotals = useMemo(() => {
    const planned = roundCents(sheetRows.reduce((acc, r) => acc + r.planned, 0));
    const actual = roundCents(sheetRows.reduce((acc, r) => acc + r.actual, 0));
    const variance = roundCents(planned - actual);
    return { planned, actual, variance };
  }, [sheetRows]);

  const safeInitialBalance = Number.isFinite(initialBalance) ? Math.max(0, initialBalance) : 0;

  // Compound CDI What-If Simulation
  const simProjection = useMemo(() => {
    const monthlyRate = Math.pow(1 + simCdiAnnualPct / 100, 1 / 12) - 1;
    const baselineContribution = Math.max(0, roundCents(predicted.predictedLeftover * 0.45));
    const totalBillsSpend = bills.reduce((acc, b) => acc + b.amount, 0);
    const optimizedMonthlyExtra = simExtraMonthly + (totalBillsSpend * simExpenseCutPct) / 100;
    const optimizedContribution = roundCents(baselineContribution + optimizedMonthlyExtra);

    const points: Array<{ month: number; baseline: number; optimized: number }> = [];
    let balBase = safeInitialBalance;
    let balOpt = safeInitialBalance;

    for (let m = 0; m <= simHorizonMonths; m++) {
      points.push({ month: m, baseline: roundCents(balBase), optimized: roundCents(balOpt) });
      balBase = balBase * (1 + monthlyRate) + baselineContribution;
      balOpt = balOpt * (1 + monthlyRate) + optimizedContribution;
    }

    const last = points[points.length - 1];
    return {
      points,
      finalBaseline: last.baseline,
      finalOptimized: last.optimized,
      extraGain: roundCents(last.optimized - last.baseline),
      baselineContribution,
      optimizedContribution,
    };
  }, [
    bills,
    safeInitialBalance,
    predicted.predictedLeftover,
    simExtraMonthly,
    simExpenseCutPct,
    simCdiAnnualPct,
    simHorizonMonths,
  ]);

  const handleDownloadMatrixCsv = () => {
    const header = [
      'Conta / Descricao',
      'Tipo',
      'Responsavel',
      'Status',
      'Orçado (R$)',
      'Realizado (R$)',
      'Desvio (R$)',
      '% Renda Casal',
    ].join(';');
    const lines = sheetRows.map((r) =>
      [
        r.title.replace(/;/g, ','),
        r.isShared ? 'Casal 50/50' : 'Individual',
        r.paidBy === 'user' ? 'Alan' : profile.partnerName,
        r.isPaid ? 'Paga' : 'Em aberto',
        r.planned.toFixed(2).replace('.', ','),
        r.actual.toFixed(2).replace('.', ','),
        r.variance.toFixed(2).replace('.', ','),
        `${r.pctIncome.toFixed(1).replace('.', ',')}%`,
      ].join(';')
    );
    const csv = '\uFEFF' + [header, ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tapioca-pay-matriz-orcamento.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onTriggerPushNotification(
      'Planilha Exportada',
      'Arquivo .csv compatível com Microsoft Excel e Google Sheets gerado com sucesso.'
    );
  };

  const safeSelectedMonthIdx = Math.min(selectedMonthIdx, Math.max(0, monthlyHistory.length - 1));
  const activeMonthData = monthlyHistory[safeSelectedMonthIdx] || monthlyHistory[0];

  const handleCreateCustomAlert = (e: React.FormEvent) => {
    e.preventDefault();
    const limitNum = Number(customAlertLimit.replace(',', '.'));
    const categoryName = customAlertCategory.trim();
    if (!categoryName || !Number.isFinite(limitNum) || limitNum <= 0) {
      onTriggerPushNotification(
        'Dados inválidos no alerta',
        'Informe uma categoria e um teto mensal maior que zero.'
      );
      return;
    }

    const realSpend = computeRealCategorySpend(categoryName, transactions, bills);
    const newAlert: BudgetAlertRecord = {
      id: Date.now(),
      category: categoryName,
      limitAmount: limitNum,
      currentSpent: realSpend,
      isRead: false,
      pushEnabled: true,
    };
    setCustomAlerts((prev) => [newAlert, ...prev]);
    setCustomAlertCategory('');
    setCustomAlertLimit('');
    onTriggerPushNotification(
      `Alerta Configurado: ${newAlert.category}`,
      `Teto de R$ ${formatBRL(limitNum)} ativo. Gasto real atual identificado: R$ ${formatBRL(realSpend)}.`
    );
  };

  const handleRemoveCustomAlert = (alertId: number) => {
    setCustomAlerts((prev) => prev.filter((a) => a.id !== alertId));
  };

  const handleCheckRealAlertsPush = () => {
    const exceeded = localAlerts.filter((a) => a.currentSpent > a.limitAmount);
    if (exceeded.length > 0) {
      const top = exceeded[0];
      onTriggerPushNotification(
        `Alerta Real: ${top.category}`,
        `Gasto atual de R$ ${formatBRL(top.currentSpent)} ultrapassou o teto de R$ ${formatBRL(top.limitAmount)} (${exceeded.length} alerta(s) excedido(s)).`
      );
      return;
    }
    if (localAlerts.length > 0) {
      onTriggerPushNotification(
        'Limites sob controle',
        `Todos os ${localAlerts.length} teto(s) monitorados estão dentro do limite neste ciclo.`
      );
      return;
    }
    onTriggerPushNotification(
      'Nenhum alerta configurado',
      'Cadastre um limite mensal por categoria abaixo para receber avisos quando ultrapassar o teto.'
    );
  };

  // Simulator SVG geometry
  const simW = 540;
  const simH = 160;
  const simPadX = 24;
  const simPadY = 16;
  const simMaxVal = Math.max(1000, simProjection.finalOptimized);
  const simBaselinePath = simProjection.points
    .map((pt, i) => {
      const x = simPadX + (i / Math.max(1, simProjection.points.length - 1)) * (simW - simPadX * 2);
      const y = simH - simPadY - (pt.baseline / simMaxVal) * (simH - simPadY * 2);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
  const simOptimizedPath = simProjection.points
    .map((pt, i) => {
      const x = simPadX + (i / Math.max(1, simProjection.points.length - 1)) * (simW - simPadX * 2);
      const y = simH - simPadY - (pt.optimized / simMaxVal) * (simH - simPadY * 2);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="space-y-6">
      {/* APPLE + XBOX MASTHEAD */}
      <header className="border-b border-[#0E2A12]/8 dark:border-[#FBF6EA]/10 pb-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#4D6250] dark:text-[#B5CEBC]">
            Fluxo &amp; Inteligência · Open Finance
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] tracking-[-0.03em] leading-[1.06] mt-1">
            Fluxo, Gráficos &amp;{' '}
            <span className="text-[#0E4D2A] dark:text-[#79C70D]">
              Planilha Viva
            </span>
          </h1>
          <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-1.5">
            Visualize o semestre, explore gastos por categoria, edite metas e acompanhe alertas em um só lugar.
          </p>
        </div>

        <div className="w-full lg:w-auto overflow-x-auto no-scrollbar pb-0.5 shrink-0">
          <AnimatedSegmentedControl
            options={[
              {
                id: 'charts',
                label: 'Gráficos',
                icon: <BarChart3 className="w-3.5 h-3.5" />,
              },
              {
                id: 'spreadsheet',
                label: 'Fluxo & Planilha',
                icon: <Table2 className="w-3.5 h-3.5" />,
              },
              {
                id: 'simulate',
                label: 'Simular CDI',
                icon: <Calculator className="w-3.5 h-3.5" />,
              },
              {
                id: 'alerts',
                label: `Cortes (${localAlerts.length})`,
                icon: <BellRing className="w-3.5 h-3.5" />,
              },
            ]}
            value={studioTab}
            onChange={setStudioTab}
            layoutId="cashflow-studio-mode"
            ariaLabel="Seções do módulo de fluxo"
            variant="hero"
          />
        </div>
      </header>

      {/* UNIFIED HAIRLINE KPI STRIP */}
      <SpotlightBento className="overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#0E2A12]/8 dark:divide-[#FBF6EA]/10">
          <div className="p-5 sm:p-6">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#4D6250] dark:text-[#B5CEBC]">
              Receita do Casal
            </div>
            <div className="font-display-num text-2xl sm:text-3xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] mt-1.5 tabular-nums">
              R$ {formatBRL(profile.userSalary + profile.partnerSalary)}
            </div>
            <div className="text-xs font-display-num text-[#4D6250] dark:text-[#B5CEBC] mt-1 tabular-nums">
              Alan: R$ {formatBRL(profile.userSalary)} · {profile.partnerName.split(' ')[0]}: R${' '}
              {formatBRL(profile.partnerSalary)}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStudioTab('alerts')}
            className="p-5 sm:p-6 text-left hover:bg-[#F2EAD7]/55 dark:hover:bg-[#0E4D2A]/45 transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#4D6250] dark:text-[#B5CEBC]">
              Economia Potencial
            </div>
            <div className="font-display-num text-2xl sm:text-3xl font-extrabold text-[#0E4D2A] dark:text-[#79C70D] mt-1.5 tabular-nums">
              R$ {formatBRL(totalMonthlySavingsPotential)}/mês
            </div>
            <div className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-1">
              Em 12 meses:{' '}
              <strong className="font-display-num text-sm text-[#0E2A12] dark:text-[#FBF6EA] tabular-nums">
                R$ {formatBRL(totalMonthlySavingsPotential * 12)}
              </strong>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStudioTab('alerts')}
            className="p-5 sm:p-6 text-left hover:bg-[#F2EAD7]/55 dark:hover:bg-[#0E4D2A]/45 transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#4D6250] dark:text-[#B5CEBC]">
              Alertas de Teto
            </div>
            <div className="font-display-num text-2xl sm:text-3xl font-extrabold text-[#C83E2B] dark:text-[#F9735B] mt-1.5 tabular-nums">
              {localAlerts.length} ativos
            </div>
            <div className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-1">
              Toque para gerenciar limites e cortes
            </div>
          </button>
        </div>
      </SpotlightBento>

      {studioTab === 'charts' && (
        <div className="space-y-6">
          {/* SEMESTRE FLOW + BUDGET COMPOSITION */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <SpotlightBento
              as="section"
              aria-label="Evolução Mensal de Gastos e Sobra"
              className="lg:col-span-7 p-5 sm:p-6"
            >
              {!activeMonthData || monthlyHistory.length === 0 ? (
                <div className="py-14 text-center space-y-2">
                  <h2 className="text-lg font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                    Sem histórico mensal para exibir ainda
                  </h2>
                  <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] max-w-sm mx-auto">
                    Sincronize suas contas Pluggy ou cadastre renda e contas em Ajustes para montar o fluxo mensal.
                  </p>
                </div>
              ) : (
                <>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-extrabold tracking-[-0.02em] text-[#0E2A12] dark:text-[#FBF6EA]">
                      Fluxo de Caixa — Histórico Real
                    </h2>
                    <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#0E4D2A] dark:text-[#79C70D]">
                      {activeMonthData.isEstimated ? 'Estimativa / Planejamento' : 'Open Finance Real'}
                    </span>
                  </div>
                  <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-0.5">
                    Toque em qualquer mês para inspecionar entradas e saídas reais
                  </p>
                </div>
                <div className="font-display-num text-xs glass-row px-3.5 py-2 rounded-2xl tabular-nums">
                  <span className="text-[#4D6250] dark:text-[#B5CEBC] mr-1.5">
                    {activeMonthData.month}
                    {activeMonthData.monthKey.startsWith('20') ? `/${activeMonthData.monthKey.slice(2, 4)}` : ''}:
                  </span>
                  <strong className="font-display-num text-sm text-[#0E4D2A] dark:text-[#79C70D]">
                    Sobra R$ {formatBRL(activeMonthData.leftover)}
                  </strong>
                </div>
              </div>

              {hoveredHistoryIdx !== null && monthlyHistory[hoveredHistoryIdx] && (
                <div
                  role="status"
                  className="mb-2 px-3.5 py-2 rounded-2xl bg-[#08331B] dark:bg-[#FFFCF5] text-[#FBF6EA] dark:text-[#0E2A12] shadow-lg flex flex-wrap items-center justify-between gap-2 text-xs pointer-events-none"
                >
                  <span className="font-extrabold">
                    {monthlyHistory[hoveredHistoryIdx].month} ·{' '}
                    {monthlyHistory[hoveredHistoryIdx].isEstimated ? 'Estimativa' : 'Open Finance Real'}
                  </span>
                  <span className="font-display-num font-bold tabular-nums text-[#79C70D] dark:text-[#0E4D2A]">
                    Casa R$ {formatBRL(monthlyHistory[hoveredHistoryIdx].house)} · Pessoal R${' '}
                    {formatBRL(monthlyHistory[hoveredHistoryIdx].personal)} · Sobra R${' '}
                    {formatBRL(monthlyHistory[hoveredHistoryIdx].leftover)}
                  </span>
                </div>
              )}

              <div className="overflow-x-auto touch-pan-x">
                <div
                  className="min-w-[330px] grid gap-1.5 sm:gap-3 items-end h-52 pt-6 pb-2 px-1 sm:px-2 border-b border-[#0E2A12]/8 dark:border-[#FBF6EA]/10"
                  style={{
                    gridTemplateColumns: `repeat(${Math.max(1, monthlyHistory.length)}, minmax(0, 1fr))`,
                  }}
                >
                  {monthlyHistory.map((item, idx) => {
                    const isSelected = idx === safeSelectedMonthIdx;
                    const baseIncome = Math.max(1, item.income);
                    const houseHeight = Math.min(70, Math.round((item.house / baseIncome) * 100));
                    const personalHeight = Math.min(
                      85 - houseHeight,
                      Math.round((item.personal / baseIncome) * 100)
                    );
                    const leftoverHeight = Math.max(8, 100 - houseHeight - personalHeight);

                    return (
                      <button
                        key={item.monthKey}
                        type="button"
                        onClick={() => {
                          setSelectedMonthIdx(idx);
                          setHoveredHistoryIdx(idx);
                        }}
                        onMouseEnter={() => setHoveredHistoryIdx(idx)}
                        onMouseLeave={() => setHoveredHistoryIdx(null)}
                        onFocus={() => setHoveredHistoryIdx(idx)}
                        onBlur={() => setHoveredHistoryIdx(null)}
                        aria-label={`Inspecionar fluxo de ${item.month}`}
                        className={`group flex flex-col items-center h-full justify-end rounded-2xl p-1 sm:p-1.5 transition-all cursor-pointer xbox-tile ${
                          isSelected
                            ? 'glass-row ring-2 ring-[#79C70D]'
                            : 'hover:bg-[#F2EAD7]/60 dark:hover:bg-[#0E4D2A]/45'
                        }`}
                      >
                        <span className="font-display-num text-[11px] font-semibold text-[#4D6250] dark:text-[#B5CEBC] mb-1.5 tabular-nums whitespace-nowrap">
                          R$ {Math.round(item.leftover)}
                        </span>
                        <div className="w-full max-w-[36px] h-32 rounded-lg overflow-hidden flex flex-col-reverse gap-0.5 bg-[#E3DAC5]/60 dark:bg-[#08331B]">
                          <div
                            style={{ height: `${houseHeight}%` }}
                            className="bg-[#0E4D2A] w-full transition-all duration-300"
                          />
                          <div
                            style={{ height: `${personalHeight}%` }}
                            className="bg-[#79C70D] w-full transition-all duration-300"
                          />
                          <div
                            style={{ height: `${leftoverHeight}%` }}
                            className="bg-[#FFB81C] w-full transition-all duration-300"
                          />
                        </div>
                        <span
                          className={`mt-2 text-xs font-bold ${
                            isSelected
                              ? 'text-[#0E4D2A] dark:text-[#79C70D]'
                              : 'text-[#4D6250] dark:text-[#B5CEBC]'
                          }`}
                        >
                          {item.month}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-display-num text-[#4D6250] dark:text-[#B5CEBC] tabular-nums">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#0E4D2A]" /> Casa (R${' '}
                  {formatBRL(activeMonthData.house)})
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#79C70D]" /> Pessoal &amp; CDB (R${' '}
                  {formatBRL(activeMonthData.personal)})
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#FFB81C]" /> Sobra Livre (R${' '}
                  {formatBRL(activeMonthData.leftover)})
                </span>
              </div>
                </>
              )}
            </SpotlightBento>

            <SpotlightBento
              as="section"
              aria-label="Distribuição por Categoria"
              className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between"
            >
              <div>
                <h2 className="text-xl font-extrabold tracking-[-0.02em] text-[#0E2A12] dark:text-[#FBF6EA]">
                  Composição do Orçamento
                </h2>
                <p className="text-xs font-display-num text-[#4D6250] dark:text-[#B5CEBC] mt-0.5 tabular-nums">
                  Entradas líquidas de R$ {formatBRL(predicted.salary)}
                </p>

                {predicted.salary <= 0 && bills.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[#4D6250] dark:text-[#B5CEBC]">
                    Informe suas entradas líquidas em Ajustes para visualizar a divisão percentual do orçamento.
                  </div>
                ) : (
                <div className="mt-4 space-y-3.5">
                  {categoryBreakdown.map((cat) => (
                    <div key={cat.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-semibold text-[#0E2A12] dark:text-[#FBF6EA]">
                          {cat.label}
                        </span>
                        <span className="font-display-num text-sm font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] whitespace-nowrap shrink-0 tabular-nums">
                          R$ {formatBRL(cat.amount)}{' '}
                          <span className="text-[#4D6250] dark:text-[#B5CEBC] font-normal">({cat.pct}%)</span>
                        </span>
                      </div>
                      <div className="h-2 w-full bg-[#F2EAD7] dark:bg-[#08331B] rounded-xs overflow-hidden">
                        <div
                          style={{ width: `${Math.max(4, cat.pct)}%`, backgroundColor: cat.color }}
                          className="h-full transition-all duration-300"
                        />
                      </div>
                    </div>
                  ))}
                </div>
                )}
              </div>

              <div className="mt-5 pt-3 border-t border-[#0E2A12]/8 dark:border-[#FBF6EA]/10 flex items-center justify-between text-xs">
                <span className="text-[#4D6250] dark:text-[#B5CEBC]">Eficiência Financeira (Planejamento)</span>
                <span className="font-display-num text-sm font-extrabold text-[#0E4D2A] dark:text-[#79C70D] tabular-nums">
                  {predicted.predictedLeftoverPct}% livre + CDB
                </span>
              </div>
            </SpotlightBento>
          </div>

          {/* 5-MODE INTERACTIVE CHART STUDIO */}
          <MonthlyExpenseExplorer profile={profile} bills={bills} transactions={transactions} />

          {/* D3.JS CATEGORY SPENDING TREEMAP & CIRCULAR PACKING */}
          <CategorySpendingD3Map
            transactions={transactions}
            bills={bills}
            partnerName={profile.partnerName}
            instanceId="cashflow"
          />
        </div>
      )}

      {studioTab === 'spreadsheet' && (
        <div className="space-y-6">
          {/* LIVE EDITABLE SPREADSHEET MATRIX */}
          <SpotlightBento className="p-5 sm:p-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#0E2A12]/8 dark:border-[#FBF6EA]/10">
              <div>
                <h2 className="text-xl font-extrabold tracking-[-0.02em] text-[#0E2A12] dark:text-[#FBF6EA]">
                  Planilha Orçamentária Editável — {currentMonthYearLabel}
                </h2>
                <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-0.5">
                  Edite o valor previsto de cada conta cadastrada (salvo no navegador) ou exporte para Excel
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
                {Object.keys(budgetOverrides).length > 0 && (
                  <button
                    type="button"
                    onClick={() => setBudgetOverrides({})}
                    className="min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 rounded-2xl glass-row text-[#0E2A12] dark:text-[#FBF6EA] text-xs font-bold cursor-pointer"
                  >
                    Resetar desvios
                  </button>
                )}
                <div className="relative flex-1 sm:flex-initial min-w-[160px]">
                  <Search className="w-3.5 h-3.5 text-[#4D6250] dark:text-[#B5CEBC] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={sheetSearch}
                    onChange={(e) => setSheetSearch(e.target.value)}
                    placeholder="Filtrar conta..."
                    className="w-full sm:w-44 min-h-[44px] sm:min-h-[40px] pl-9 pr-3.5 py-1.5 text-xs rounded-2xl glass-row text-[#0E2A12] dark:text-[#FBF6EA]"
                  />
                </div>
                <button
                  type="button"
                  disabled={sheetRows.length === 0}
                  onClick={handleDownloadMatrixCsv}
                  className="min-h-[44px] sm:min-h-[40px] px-4 py-1.5 rounded-2xl bg-[#79C70D] hover:bg-[#6FB70B] disabled:opacity-50 xbox-tile text-[#0E2A12] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Baixar CSV</span>
                </button>
              </div>
            </div>

            {sheetRows.length === 0 ? (
              <div className="py-12 text-center space-y-2.5">
                <p className="text-sm font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                  {bills.length === 0
                    ? 'Nenhuma conta cadastrada na planilha ainda'
                    : 'Nenhuma conta encontrada neste filtro'}
                </p>
                <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC]">
                  {bills.length === 0
                    ? 'Clique em "Nova conta" no topo para montar sua matriz orçamentária.'
                    : 'Limpe a busca para visualizar todas as linhas da planilha.'}
                </p>
                {sheetSearch && (
                  <button
                    type="button"
                    onClick={() => setSheetSearch('')}
                    className="min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-2xl bg-[#79C70D] text-[#0E2A12] text-xs font-extrabold cursor-pointer"
                  >
                    Limpar busca
                  </button>
                )}
              </div>
            ) : (
              <>
            {/* MOBILE CARD MATRIX (< md) */}
            <div className="mt-4 md:hidden space-y-2.5">
              {sheetRows.map((row) => {
                const isWithin = row.variance >= 0;
                return (
                  <div
                    key={row.id}
                    className="p-4 rounded-2xl glass-row space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0E2A12] dark:text-[#FBF6EA]">
                          {row.title}
                        </div>
                        <div className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC] mt-0.5">
                          {row.isShared ? '50/50 Casal' : 'Individual'} ·{' '}
                          {row.paidBy === 'user' ? 'Alan' : profile.partnerName.split(' ')[0]} ·{' '}
                          <span className="font-display-num tabular-nums">
                            {row.pctIncome.toFixed(1).replace('.', ',')}% renda
                          </span>
                        </div>
                      </div>
                      <span
                        className={`font-display-num text-xs font-extrabold whitespace-nowrap tabular-nums ${
                          isWithin
                            ? 'text-[#0E4D2A] dark:text-[#79C70D]'
                            : 'text-[#C83E2B] dark:text-[#F9735B]'
                        }`}
                      >
                        {isWithin ? '+' : ''}R$ {formatBRL(row.variance)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#0E2A12]/8 dark:border-[#FBF6EA]/10 items-center">
                      <div>
                        <label
                          htmlFor={`mob-plan-${row.id}`}
                          className="block text-[10px] uppercase tracking-wider text-[#4D6250] dark:text-[#B5CEBC] mb-1"
                        >
                          Previsto (R$)
                        </label>
                        <input
                          id={`mob-plan-${row.id}`}
                          type="number"
                          step="1"
                          value={row.planned}
                          onChange={(e) => {
                            const nextVal = Math.max(0, Number(e.target.value) || 0);
                            setBudgetOverrides((prev) => ({ ...prev, [row.id]: nextVal }));
                          }}
                          className="w-full min-h-[44px] sm:min-h-[36px] text-right font-display-num text-xs px-2.5 py-1 rounded-xl bg-[#FFFCF5] dark:bg-[#08331B] text-[#0E2A12] dark:text-[#FBF6EA] tabular-nums"
                        />
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] uppercase tracking-wider text-[#4D6250] dark:text-[#B5CEBC] mb-1">
                          Realizado
                        </div>
                        <div className="font-display-num text-sm font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] tabular-nums">
                          R$ {formatBRL(row.actual)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              <div className="p-4 rounded-2xl glass-row flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#0E2A12] dark:text-[#FBF6EA]">
                    Total ({sheetRows.length} contas)
                  </div>
                  <div className="text-xs font-display-num text-[#4D6250] dark:text-[#B5CEBC] tabular-nums mt-0.5">
                    Previsto R$ {formatBRL(sheetTotals.planned)} · Real R$ {formatBRL(sheetTotals.actual)}
                  </div>
                </div>
                <div
                  className={`font-display-num text-sm font-extrabold tabular-nums shrink-0 ${
                    sheetTotals.variance >= 0
                      ? 'text-[#0E4D2A] dark:text-[#79C70D]'
                      : 'text-[#C83E2B] dark:text-[#F9735B]'
                  }`}
                >
                  {sheetTotals.variance >= 0 ? '+' : ''}R$ {formatBRL(sheetTotals.variance)}
                </div>
              </div>
            </div>

            {/* DESKTOP TABLE MATRIX (md+) */}
            <div className="hidden md:block mt-4 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#0E2A12]/12 dark:border-[#FBF6EA]/15 text-[11px] font-bold uppercase tracking-[0.06em] text-[#4D6250] dark:text-[#B5CEBC]">
                    <th className="py-3 pr-4">Linha / Lançamento</th>
                    <th className="py-3 px-3">Divisão</th>
                    <th className="py-3 px-3 text-right">Previsto / Meta (R$)</th>
                    <th className="py-3 px-3 text-right">Realizado (R$)</th>
                    <th className="py-3 px-3 text-right">Desvio (R$)</th>
                    <th className="py-3 pl-3 text-right">% Renda</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0E2A12]/8 dark:divide-[#FBF6EA]/10">
                  {sheetRows.map((row) => {
                    const isWithin = row.variance >= 0;
                    return (
                      <tr
                        key={row.id}
                        className="hover:bg-[#F2EAD7]/55 dark:hover:bg-[#0E4D2A]/45 transition-colors"
                      >
                        <td className="py-3 pr-4 font-bold text-[#0E2A12] dark:text-[#FBF6EA] max-w-[260px]">
                          {row.title}
                        </td>
                        <td className="py-3 px-3 text-[#4D6250] dark:text-[#B5CEBC] whitespace-nowrap">
                          {row.isShared ? '50/50 Casal' : 'Individual'} ·{' '}
                          {row.paidBy === 'user' ? 'Alan' : profile.partnerName.split(' ')[0]}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <input
                            type="number"
                            step="1"
                            value={row.planned}
                            onChange={(e) => {
                              const nextVal = Math.max(0, Number(e.target.value) || 0);
                              setBudgetOverrides((prev) => ({ ...prev, [row.id]: nextVal }));
                            }}
                            aria-label={`Previsto para ${row.title}`}
                            className="w-24 text-right font-display-num text-sm px-2.5 py-1 rounded-xl glass-row text-[#0E2A12] dark:text-[#FBF6EA] tabular-nums"
                          />
                        </td>
                        <td className="py-3 px-3 text-right font-display-num text-sm font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] whitespace-nowrap tabular-nums">
                          R$ {formatBRL(row.actual)}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-display-num text-sm font-extrabold whitespace-nowrap tabular-nums ${
                            isWithin
                              ? 'text-[#0E4D2A] dark:text-[#79C70D]'
                              : 'text-[#C83E2B] dark:text-[#F9735B]'
                          }`}
                        >
                          {isWithin ? '+' : ''}R$ {formatBRL(row.variance)}
                        </td>
                        <td className="py-3 pl-3 text-right font-display-num text-sm text-[#4D6250] dark:text-[#B5CEBC] tabular-nums">
                          {row.pctIncome.toFixed(1).replace('.', ',')}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-[#0E2A12]/12 dark:border-[#FBF6EA]/15 bg-[#F2EAD7]/70 dark:bg-[#08331B]/70 font-extrabold">
                    <td colSpan={2} className="py-3.5 pr-4 pl-3 text-[#0E2A12] dark:text-[#FBF6EA]">
                      TOTAL CONSOLIDADO ({sheetRows.length} linhas)
                    </td>
                    <td className="py-3.5 px-3 text-right font-display-num text-sm text-[#0E2A12] dark:text-[#FBF6EA] tabular-nums">
                      R$ {formatBRL(sheetTotals.planned)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-display-num text-sm text-[#0E2A12] dark:text-[#FBF6EA] tabular-nums">
                      R$ {formatBRL(sheetTotals.actual)}
                    </td>
                    <td
                      className={`py-3.5 px-3 text-right font-display-num text-sm tabular-nums ${
                        sheetTotals.variance >= 0
                          ? 'text-[#0E4D2A] dark:text-[#79C70D]'
                          : 'text-[#C83E2B] dark:text-[#F9735B]'
                      }`}
                    >
                      {sheetTotals.variance >= 0 ? '+' : ''}R$ {formatBRL(sheetTotals.variance)}
                    </td>
                    <td className="py-3.5 pl-3 pr-3 text-right font-display-num text-sm text-[#0E4D2A] dark:text-[#79C70D] tabular-nums">
                      {Math.round(
                        (sheetTotals.actual / Math.max(1, profile.userSalary + profile.partnerSalary)) * 100
                      )}
                      %
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
              </>
            )}
          </SpotlightBento>
        </div>
      )}

      {studioTab === 'simulate' && (
        <div className="space-y-6">
          {/* COMPOUND CDI WHAT-IF WEALTH SIMULATOR */}
          <SpotlightBento className="p-5 sm:p-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#0E2A12]/8 dark:border-[#FBF6EA]/10">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-2xl glass-row flex items-center justify-center text-[#0E4D2A] dark:text-[#79C70D] shrink-0">
                  <Calculator className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-xl font-extrabold tracking-[-0.02em] text-[#0E2A12] dark:text-[#FBF6EA]">
                    Simulador Patrimonial &ldquo;E se?&rdquo; — 100% CDI
                  </h2>
                  <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC]">
                    Projeção estimada partindo do seu saldo real (R$ {formatBRL(safeInitialBalance)}) e aporte base de R$ {formatBRL(simProjection.baselineContribution)}/mês.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
                <div className="inline-flex items-center gap-1 glass-row p-1 rounded-2xl text-xs font-bold">
                  {([12, 24, 36] as const).map((months) => (
                    <button
                      key={months}
                      type="button"
                      onClick={() => setSimHorizonMonths(months)}
                      className={`min-h-[44px] sm:min-h-[34px] px-3.5 py-1.5 rounded-xl font-display-num transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
                        simHorizonMonths === months
                          ? 'bg-[#79C70D] text-[#0E2A12] shadow-xs'
                          : 'text-[#4D6250] dark:text-[#B5CEBC]'
                      }`}
                    >
                      {months} meses
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSimExtraMonthly(250);
                    setSimExpenseCutPct(12);
                    setSimCdiAnnualPct(11.25);
                    setSimHorizonMonths(24);
                  }}
                  title="Resetar parâmetros do simulador"
                  aria-label="Resetar simulação"
                  className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-2xl glass-row text-xs font-bold text-[#4D6250] dark:text-[#B5CEBC] hover:text-[#0E2A12] dark:hover:text-[#FBF6EA] flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Resetar</span>
                </button>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              {/* Sliders */}
              <div className="lg:col-span-5 space-y-4 text-xs">
                <div className="space-y-1.5">
                  <div className="flex justify-between font-semibold">
                    <span className="text-[#0E2A12] dark:text-[#FBF6EA]">Aporte extra mensal</span>
                    <span className="font-display-num text-sm font-extrabold text-[#0E4D2A] dark:text-[#79C70D] tabular-nums">
                      + R$ {formatBRL(simExtraMonthly)}/mês
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={2000}
                    step={50}
                    value={simExtraMonthly}
                    onChange={(e) => setSimExtraMonthly(Number(e.target.value) || 0)}
                    className="w-full accent-[#79C70D]"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between font-semibold">
                    <span className="text-[#0E2A12] dark:text-[#FBF6EA]">
                      Otimização nas despesas atuais
                    </span>
                    <span className="font-display-num text-sm font-extrabold text-[#0E4D2A] dark:text-[#79C70D] tabular-nums">
                      {simExpenseCutPct}% de corte
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={35}
                    step={1}
                    value={simExpenseCutPct}
                    onChange={(e) => setSimExpenseCutPct(Number(e.target.value) || 0)}
                    className="w-full accent-[#0E4D2A] dark:accent-[#79C70D]"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between font-semibold">
                    <span className="text-[#0E2A12] dark:text-[#FBF6EA]">Taxa CDI Anual (%)</span>
                    <span className="font-display-num text-sm font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] tabular-nums">
                      {simCdiAnnualPct.toFixed(2).replace('.', ',')}% a.a.
                    </span>
                  </div>
                  <input
                    type="range"
                    min={7}
                    max={15}
                    step={0.25}
                    value={simCdiAnnualPct}
                    onChange={(e) => setSimCdiAnnualPct(Number(e.target.value) || 7)}
                    className="w-full accent-[#0E2A12] dark:accent-[#FBF6EA]"
                  />
                </div>

                <div className="p-4 rounded-2xl bg-[#79C70D]/18 space-y-1">
                  <div className="flex items-center gap-1.5 font-display-num text-sm font-extrabold text-[#0E4D2A] dark:text-[#79C70D] tabular-nums">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Ganho extra em {simHorizonMonths} meses: +R$ {formatBRL(simProjection.extraGain)}</span>
                  </div>
                  <p className="text-xs text-[#0E2A12]/80 dark:text-[#FBF6EA]/85 tabular-nums">
                    Aporte total otimizado de{' '}
                    <strong className="font-display-num">R$ {formatBRL(simProjection.optimizedContribution)}/mês</strong>{' '}
                    leva o saldo estimado a{' '}
                    <strong className="font-display-num">R$ {formatBRL(simProjection.finalOptimized)}</strong>{' '}
                    contra <span className="font-display-num">R$ {formatBRL(simProjection.finalBaseline)}</span>.
                  </p>
                </div>
              </div>

              {/* Comparison Curve Chart with interactive hover inspection */}
              <div className="lg:col-span-7 rounded-2xl glass-row p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs">
                  <span className="font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                    Curva de Acumulação em {simHorizonMonths} Meses
                  </span>
                  <div className="flex flex-wrap items-center gap-3 text-xs font-display-num tabular-nums">
                    <span className="flex items-center gap-1.5 text-[#0E4D2A] dark:text-[#79C70D] font-bold">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#79C70D]" />
                      Otimizado (R$ {formatBRL(simProjection.finalOptimized)})
                    </span>
                    <span className="flex items-center gap-1.5 text-[#4D6250] dark:text-[#B5CEBC]">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#4D6250]" />
                      Atual (R$ {formatBRL(simProjection.finalBaseline)})
                    </span>
                  </div>
                </div>

                {hoveredSimIdx !== null && simProjection.points[hoveredSimIdx] && (
                  <div
                    role="status"
                    className="mb-2 px-3.5 py-2 rounded-2xl bg-[#08331B] dark:bg-[#FFFCF5] text-[#FBF6EA] dark:text-[#0E2A12] shadow-lg flex flex-wrap items-center justify-between gap-2 text-xs pointer-events-none"
                  >
                    <span className="font-extrabold">
                      Mês {simProjection.points[hoveredSimIdx].month}
                    </span>
                    <span className="font-display-num font-bold tabular-nums text-[#79C70D] dark:text-[#0E4D2A]">
                      Otimizado R$ {formatBRL(simProjection.points[hoveredSimIdx].optimized)} · Atual R${' '}
                      {formatBRL(simProjection.points[hoveredSimIdx].baseline)}
                    </span>
                  </div>
                )}

                <svg
                  viewBox={`0 0 ${simW} ${simH}`}
                  className="w-full h-44 overflow-visible touch-pan-y cursor-crosshair"
                  onPointerDown={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const relX = ((e.clientX - rect.left) / rect.width) * simW;
                    const t = Math.max(0, Math.min(1, (relX - simPadX) / Math.max(1, simW - simPadX * 2)));
                    setHoveredSimIdx(Math.round(t * (simProjection.points.length - 1)));
                  }}
                  onPointerMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const relX = ((e.clientX - rect.left) / rect.width) * simW;
                    const t = Math.max(0, Math.min(1, (relX - simPadX) / Math.max(1, simW - simPadX * 2)));
                    setHoveredSimIdx(Math.round(t * (simProjection.points.length - 1)));
                  }}
                  onPointerLeave={() => setHoveredSimIdx(null)}
                >
                  <defs>
                    <linearGradient id="cdiCurveFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#79C70D" stopOpacity="0.32" />
                      <stop offset="100%" stopColor="#79C70D" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  <line
                    x1={simPadX}
                    y1={simH - simPadY}
                    x2={simW - simPadX}
                    y2={simH - simPadY}
                    stroke="currentColor"
                    className="text-[#0E2A12]/12 dark:text-[#FBF6EA]/15"
                  />
                  <line
                    x1={simPadX}
                    y1={simH / 2}
                    x2={simW - simPadX}
                    y2={simH / 2}
                    stroke="currentColor"
                    strokeDasharray="3 3"
                    className="text-[#0E2A12]/12 dark:text-[#FBF6EA]/15"
                  />
                  {simOptimizedPath && (
                    <path
                      d={`${simOptimizedPath} L ${simW - simPadX} ${simH - simPadY} L ${simPadX} ${simH - simPadY} Z`}
                      fill="url(#cdiCurveFill)"
                    />
                  )}
                  <path
                    d={simBaselinePath}
                    fill="none"
                    stroke="#4D6250"
                    strokeWidth="2"
                    strokeDasharray="5 4"
                  />
                  <path
                    d={simOptimizedPath}
                    fill="none"
                    stroke="#79C70D"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                  {hoveredSimIdx !== null && simProjection.points[hoveredSimIdx] && (() => {
                    const pt = simProjection.points[hoveredSimIdx];
                    const x = simPadX + (hoveredSimIdx / Math.max(1, simProjection.points.length - 1)) * (simW - simPadX * 2);
                    const yOpt = simH - simPadY - (pt.optimized / simMaxVal) * (simH - simPadY * 2);
                    const yBase = simH - simPadY - (pt.baseline / simMaxVal) * (simH - simPadY * 2);
                    return (
                      <g className="pointer-events-none">
                        <line x1={x} y1={simPadY} x2={x} y2={simH - simPadY} stroke="#79C70D" strokeDasharray="3 3" strokeWidth="1.4" />
                        <circle cx={x} cy={yBase} r="4" fill="#4D6250" stroke="#FFFCF5" strokeWidth="1.5" />
                        <circle cx={x} cy={yOpt} r="5.5" fill="#79C70D" stroke="#0E2A12" strokeWidth="2" />
                      </g>
                    );
                  })()}
                </svg>

                <div className="mt-2 flex items-center justify-between gap-2 text-xs font-display-num text-[#4D6250] dark:text-[#B5CEBC] tabular-nums">
                  <span>Hoje (R$ {formatBRL(safeInitialBalance)})</span>
                  <span>Mês {Math.round(simHorizonMonths / 2)}</span>
                  <span className="text-right">Mês {simHorizonMonths} (R$ {formatBRL(simProjection.finalOptimized)})</span>
                </div>
              </div>
            </div>
          </SpotlightBento>
        </div>
      )}

      {studioTab === 'alerts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <SpotlightBento
            as="section"
            aria-label="Sugestões Automáticas de Redução de Custos"
            className="lg:col-span-7 p-5 sm:p-6"
          >
            <div className="mb-4">
              <div className="flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D]" />
                <h2 className="text-xl font-extrabold tracking-[-0.02em] text-[#0E2A12] dark:text-[#FBF6EA]">
                  Sugestões de Redução de Custos
                </h2>
              </div>
              <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-0.5">
                Diagnóstico gerado a partir das movimentações sincronizadas via Pluggy Open Finance
              </p>
            </div>

            {costReductionSuggestions.length === 0 ? (
              <div className="p-6 rounded-2xl glass-row text-center space-y-1.5">
                <p className="text-sm font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                  Nenhuma sugestão automática no ciclo atual
                </p>
                <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC]">
                  Os lançamentos reais sincronizados não registraram recorrências em transporte por aplicativo, delivery ou telecom acima do corte.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {costReductionSuggestions.map((s) => {
                  const isApplied = Boolean(appliedSuggestions[s.id]);
                  return (
                    <div
                      key={s.id}
                      className="p-4 rounded-2xl glass-row flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#4D6250] dark:text-[#B5CEBC]">
                          <span className="font-bold text-[#0E2A12] dark:text-[#FBF6EA]">
                            {s.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-display-num tabular-nums">
                            Atual: R$ {formatBRL(s.currentMonthlySpend)}/mês
                          </span>
                        </div>
                        <h3 className="text-sm font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">{s.title}</h3>
                        <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] leading-relaxed">
                          {s.reason}
                        </p>
                      </div>

                      <div className="sm:text-right shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-2">
                        <div>
                          <div className="font-display-num text-base font-extrabold text-[#0E4D2A] dark:text-[#79C70D] flex items-center sm:justify-end gap-0.5 tabular-nums">
                            <ArrowDownRight className="w-4 h-4" />
                            <span>– R$ {formatBRL(s.potentialMonthlySavings)}/mês</span>
                          </div>
                          <div className="font-display-num text-xs text-[#4D6250] dark:text-[#B5CEBC] tabular-nums">
                            R$ {formatBRL(s.annualSavings)} / ano
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isApplied || applyingSuggestionId === s.id}
                          onClick={async () => {
                            if (applyingSuggestionId !== null) return;
                            setApplyingSuggestionId(s.id);
                            try {
                              await onApplySavingsSuggestion(s);
                              setAppliedSuggestions((prev) => ({ ...prev, [s.id]: true }));
                            } finally {
                              setApplyingSuggestionId(null);
                            }
                          }}
                          className={`min-h-[44px] sm:min-h-[40px] px-4 py-1.5 rounded-2xl text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                            isApplied
                              ? 'bg-[#79C70D]/20 text-[#0E4D2A] dark:text-[#79C70D]'
                              : 'bg-[#79C70D] hover:bg-[#6FB70B] text-[#0E2A12]'
                          }`}
                        >
                          {applyingSuggestionId === s.id
                            ? 'Criando meta…'
                            : isApplied
                              ? 'Meta Criada ✓'
                              : s.actionLabel}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </SpotlightBento>

          <SpotlightBento
            as="section"
            aria-label="Alertas Push de Despesas Excedentes"
            className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-[#C83E2B] dark:text-[#F9735B]" />
                  <h2 className="text-xl font-extrabold tracking-[-0.02em] text-[#0E2A12] dark:text-[#FBF6EA]">
                    Alertas de Teto
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleCheckRealAlertsPush}
                  className="min-h-[44px] sm:min-h-[36px] px-3 py-1 text-[11px] font-bold glass-row hover:bg-[#79C70D] hover:text-[#0E2A12] text-[#0E2A12] dark:text-[#FBF6EA] rounded-2xl transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Send className="w-3 h-3" /> Verificar Agora
                </button>
              </div>

              <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mb-4">
                Monitoramento com base nos gastos reais do ciclo atual sincronizados via Pluggy.
              </p>

              {localAlerts.length === 0 ? (
                <div className="p-5 rounded-2xl glass-row text-center space-y-1">
                  <p className="text-xs font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                    Nenhum teto configurado ainda
                  </p>
                  <p className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">
                    Defina uma categoria e limite mensal abaixo para acompanhar automaticamente.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {localAlerts.map((alert) => {
                    const isExceeded = alert.currentSpent > alert.limitAmount;
                    const excess = Math.max(0, alert.currentSpent - alert.limitAmount);
                    const pct = Math.round(
                      (alert.currentSpent / Math.max(1, alert.limitAmount)) * 100
                    );
                    const isCustom = customAlerts.some((c) => c.id === alert.id);
                    return (
                      <div
                        key={alert.id}
                        className={`p-3.5 rounded-2xl ${
                          isExceeded
                            ? 'bg-[#FDF2F0] dark:bg-[#231210]'
                            : 'glass-row'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[#0E2A12] dark:text-[#FBF6EA] flex items-center gap-1.5 min-w-0">
                            {isExceeded ? (
                              <AlertTriangle className="w-3.5 h-3.5 text-[#C83E2B] dark:text-[#F9735B] shrink-0" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#0E4D2A] dark:text-[#79C70D] shrink-0" />
                            )}
                            <span>{alert.category}</span>
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`font-display-num text-sm font-extrabold tabular-nums ${
                                isExceeded
                                  ? 'text-[#C83E2B] dark:text-[#F9735B]'
                                  : 'text-[#0E4D2A] dark:text-[#79C70D]'
                              }`}
                            >
                              {isExceeded ? `+ R$ ${formatBRL(excess)} (${pct}%)` : `${pct}% do teto`}
                            </span>
                            {isCustom && (
                              <button
                                type="button"
                                onClick={() => handleRemoveCustomAlert(alert.id)}
                                aria-label={`Remover alerta ${alert.category}`}
                                className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] flex items-center justify-center rounded-xl text-[#4D6250] hover:text-[#C83E2B] dark:text-[#B5CEBC] dark:hover:text-[#F9735B] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-xs font-display-num text-[#4D6250] dark:text-[#B5CEBC] tabular-nums">
                          <span>Teto: R$ {formatBRL(alert.limitAmount)}</span>
                          <span>Real no ciclo: R$ {formatBRL(alert.currentSpent)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <form
              onSubmit={handleCreateCustomAlert}
              className="mt-5 pt-4 border-t border-[#0E2A12]/8 dark:border-[#FBF6EA]/10 space-y-3"
            >
              <div className="text-xs font-bold text-[#0E2A12] dark:text-[#FBF6EA] flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#0E4D2A] dark:text-[#79C70D]" />
                <span>Criar novo gatilho de alerta</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-[#4D6250] dark:text-[#B5CEBC] mb-1">
                    Categoria monitorada
                  </label>
                  <input
                    type="text"
                    value={customAlertCategory}
                    onChange={(e) => setCustomAlertCategory(e.target.value)}
                    placeholder="Ex: Uber, iFood, Mercado..."
                    className="w-full min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 text-xs rounded-2xl glass-row text-[#0E2A12] dark:text-[#FBF6EA]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#4D6250] dark:text-[#B5CEBC] mb-1">
                    Teto mensal (R$)
                  </label>
                  <input
                    type="number"
                    value={customAlertLimit}
                    onChange={(e) => setCustomAlertLimit(e.target.value)}
                    placeholder="250"
                    className="w-full min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 text-xs rounded-2xl glass-row text-[#0E2A12] dark:text-[#FBF6EA] font-display-num tabular-nums"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="min-h-[44px] w-full py-2 text-xs font-extrabold text-[#0E2A12] bg-[#79C70D] hover:bg-[#6FB70B] xbox-tile rounded-2xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Ativar Alerta nesta Categoria
              </button>
            </form>
          </SpotlightBento>
        </div>
      )}
    </div>
  );
}
