import React, { useState, useMemo, useEffect } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Filter,
  BarChart3,
  TrendingUp,
  Layers,
  Check,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  PieChart,
  GitCommitHorizontal,
  Users,
  Download,
} from 'lucide-react';
import {
  buildAnnualExpenseSeries,
  filterAndZoomExpenseSeries,
  calculateHouseSplit,
  formatBRL,
  type BillItem,
  type CoupleProfile,
  type ExpenseCategoryId,
  type TransactionLike,
} from '../utils/financeMath';
import { SpotlightBento, AnimatedSegmentedControl } from './MotionPrimitives';

interface MonthlyExpenseExplorerProps {
  profile: CoupleProfile;
  bills: BillItem[];
  transactions?: TransactionLike[];
  compact?: boolean;
}

export const EXPENSE_CATEGORIES: Array<{
  id: ExpenseCategoryId;
  label: string;
  shortLabel: string;
  color: string;
  bgClass: string;
  dotClass: string;
}> = [
  {
    id: 'moradia',
    label: 'Moradia & Casa (50%)',
    shortLabel: 'Moradia',
    color: '#0E4D2A',
    bgClass: 'bg-[#0E4D2A]',
    dotClass: 'bg-[#0E4D2A]',
  },
  {
    id: 'cartoes',
    label: 'Cartões & Faturas',
    shortLabel: 'Cartões',
    color: '#FFB81C',
    bgClass: 'bg-[#FFB81C]',
    dotClass: 'bg-[#FFB81C]',
  },
  {
    id: 'reserva',
    label: 'Reservas & CDB',
    shortLabel: 'Reserva',
    color: '#79C70D',
    bgClass: 'bg-[#79C70D]',
    dotClass: 'bg-[#79C70D]',
  },
  {
    id: 'alimentacao',
    label: 'Alimentação & Café',
    shortLabel: 'Alimentação',
    color: '#C83E2B',
    bgClass: 'bg-[#C83E2B]',
    dotClass: 'bg-[#C83E2B]',
  },
  {
    id: 'lazer',
    label: 'Dia a Dia & Saúde',
    shortLabel: 'Dia a Dia',
    color: '#4D6250',
    bgClass: 'bg-[#4D6250]',
    dotClass: 'bg-[#4D6250]',
  },
];

type ChartMode = 'stacked' | 'area' | 'waterfall' | 'donut' | 'couple';

export function MonthlyExpenseExplorer({
  profile,
  bills,
  transactions = [],
  compact = false,
}: MonthlyExpenseExplorerProps) {
  const [activeCategories, setActiveCategories] = useState<ExpenseCategoryId[]>([
    'moradia',
    'cartoes',
    'reserva',
    'alimentacao',
    'lazer',
  ]);
  const [includePlanning, setIncludePlanning] = useState<boolean>(false);
  const [startIndex, setStartIndex] = useState<number>(0);
  const [endIndex, setEndIndex] = useState<number>(0);
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [chartMode, setChartMode] = useState<ChartMode>('stacked');
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>('');
  const [activeDonutCat, setActiveDonutCat] = useState<ExpenseCategoryId | null>(null);
  const [csvExportedNotice, setCsvExportedNotice] = useState(false);
  const [hoveredBar, setHoveredBar] = useState<{
    monthKey: string;
    categoryId?: ExpenseCategoryId;
  } | null>(null);
  const [hoveredAreaIdx, setHoveredAreaIdx] = useState<number | null>(null);
  const [hoveredWaterfallId, setHoveredWaterfallId] = useState<string | null>(null);
  const [hoveredDonutId, setHoveredDonutId] = useState<ExpenseCategoryId | null>(null);
  const [hoveredCoupleLabel, setHoveredCoupleLabel] = useState<string | null>(null);

  const annualSeries = useMemo(
    () =>
      buildAnnualExpenseSeries(bills, profile.userSalary, transactions, {
        includePlanning,
      }),
    [bills, profile.userSalary, transactions, includePlanning]
  );

  useEffect(() => {
    const len = annualSeries.length;
    if (len === 0) {
      setStartIndex(0);
      setEndIndex(0);
      return;
    }
    setStartIndex(0);
    setEndIndex(len - 1);
  }, [annualSeries.length]);

  const explorerData = useMemo(
    () =>
      filterAndZoomExpenseSeries(annualSeries, {
        activeCategories,
        startIndex,
        endIndex,
        zoomScale,
      }),
    [annualSeries, activeCategories, startIndex, endIndex, zoomScale]
  );

  const selectedPoint = useMemo(() => {
    return (
      explorerData.points.find((p) => p.monthKey === selectedMonthKey) ||
      explorerData.points[explorerData.points.length - 1] ||
      explorerData.points[0]
    );
  }, [explorerData.points, selectedMonthKey]);

  const houseSplit = useMemo(() => calculateHouseSplit(bills), [bills]);

  const toggleCategory = (catId: ExpenseCategoryId) => {
    setActiveCategories((prev) => {
      if (prev.includes(catId)) {
        if (prev.length === 1) return prev;
        return prev.filter((c) => c !== catId);
      }
      return [...prev, catId];
    });
  };

  const selectOnlyCategory = (catId: ExpenseCategoryId) => {
    if (activeCategories.length === 1 && activeCategories[0] === catId) {
      setActiveCategories(EXPENSE_CATEGORIES.map((c) => c.id));
    } else {
      setActiveCategories([catId]);
    }
  };

  const handleRangePreset = (preset: '12m' | '6m' | '3m') => {
    const maxIdx = Math.max(0, annualSeries.length - 1);
    if (preset === '12m') {
      setStartIndex(0);
      setEndIndex(maxIdx);
    } else if (preset === '6m') {
      setStartIndex(Math.max(0, maxIdx - 5));
      setEndIndex(maxIdx);
    } else {
      setStartIndex(Math.max(0, maxIdx - 2));
      setEndIndex(maxIdx);
    }
  };

  const handleZoomIn = () => {
    setZoomScale((prev) => Math.min(2.0, Number((prev + 0.25).toFixed(2))));
    if (endIndex - startIndex > 2) {
      setStartIndex((prev) => Math.min(endIndex - 1, prev + 1));
    }
  };

  const handleZoomOut = () => {
    setZoomScale((prev) => Math.max(1.0, Number((prev - 0.25).toFixed(2))));
    if (startIndex > 0) {
      setStartIndex((prev) => Math.max(0, prev - 2));
    }
  };

  const handleResetZoom = () => {
    setZoomScale(1.0);
    setStartIndex(0);
    setEndIndex(Math.max(0, annualSeries.length - 1));
    setActiveCategories(EXPENSE_CATEGORIES.map((c) => c.id));
    setActiveDonutCat(null);
  };

  const handleExportExcelCsv = () => {
    const header = [
      'Mes',
      'Referencia',
      'Renda (R$)',
      'Moradia 50% (R$)',
      'Cartoes (R$)',
      'Reservas CDB (R$)',
      'Alimentacao (R$)',
      'Dia a Dia (R$)',
      'Total Filtrado (R$)',
      'Sobra Livre (R$)',
    ].join(';');

    const rows = explorerData.points.map((pt) =>
      [
        pt.monthKey,
        pt.fullMonthLabel,
        pt.income.toFixed(2).replace('.', ','),
        pt.categoryValues.moradia.toFixed(2).replace('.', ','),
        pt.categoryValues.cartoes.toFixed(2).replace('.', ','),
        pt.categoryValues.reserva.toFixed(2).replace('.', ','),
        pt.categoryValues.alimentacao.toFixed(2).replace('.', ','),
        pt.categoryValues.lazer.toFixed(2).replace('.', ','),
        pt.filteredTotal.toFixed(2).replace('.', ','),
        pt.leftover.toFixed(2).replace('.', ','),
      ].join(';')
    );

    const csvContent = '\uFEFF' + [header, ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tapioca-pay-planilha-${selectedPoint?.monthKey || '2026'}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setCsvExportedNotice(true);
    setTimeout(() => setCsvExportedNotice(false), 2600);
  };

  const isAllCategoriesSelected = activeCategories.length === EXPENSE_CATEGORIES.length;

  // Area Chart geometry
  const svgWidth = 720;
  const svgHeight = 210;
  const padX = 36;
  const padY = 20;
  const plotW = svgWidth - padX * 2;
  const plotH = svgHeight - padY * 2;

  const areaPoints = explorerData.points.map((pt, idx) => {
    const count = Math.max(1, explorerData.points.length - 1);
    const x =
      explorerData.points.length === 1 ? svgWidth / 2 : padX + (idx / count) * plotW;
    const ratio = Math.min(1, pt.filteredTotal / Math.max(1, explorerData.yAxisMax));
    const y = padY + plotH - ratio * plotH;
    return { x, y, pt };
  });

  const linePath =
    areaPoints.length > 0
      ? areaPoints
          .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
          .join(' ')
      : '';
  const areaFillPath =
    areaPoints.length > 1
      ? `${linePath} L ${areaPoints[areaPoints.length - 1].x.toFixed(1)} ${(padY + plotH).toFixed(1)} L ${areaPoints[0].x.toFixed(1)} ${(padY + plotH).toFixed(1)} Z`
      : '';

  // Waterfall Chart steps for selected month
  const waterfallSteps = useMemo(() => {
    if (!selectedPoint) return [];
    const baseIncome = Math.max(1, selectedPoint.income);
    let running = baseIncome;
    const steps: Array<{
      id: string;
      label: string;
      value: number;
      start: number;
      end: number;
      color: string;
      kind: 'income' | 'expense' | 'final';
    }> = [
      {
        id: 'income',
        label: 'Entradas',
        value: baseIncome,
        start: 0,
        end: baseIncome,
        color: '#0E2A12',
        kind: 'income',
      },
    ];

    for (const cat of EXPENSE_CATEGORIES) {
      if (!activeCategories.includes(cat.id)) continue;
      const val = selectedPoint.categoryValues[cat.id] || 0;
      const next = Math.max(0, running - val);
      steps.push({
        id: cat.id,
        label: cat.shortLabel,
        value: -val,
        start: next,
        end: running,
        color: cat.color,
        kind: 'expense',
      });
      running = next;
    }

    steps.push({
      id: 'leftover',
      label: 'Sobra',
      value: running,
      start: 0,
      end: running,
      color: '#0E4D2A',
      kind: 'final',
    });

    return steps;
  }, [selectedPoint, activeCategories]);

  // Interactive Donut segments for selected month
  const donutSegments = useMemo(() => {
    if (!selectedPoint) return [];
    const total = Math.max(1, selectedPoint.filteredTotal);
    const radius = 64;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    return EXPENSE_CATEGORIES.filter((cat) => activeCategories.includes(cat.id)).map((cat) => {
      const value = selectedPoint.categoryValues[cat.id] || 0;
      const fraction = value / total;
      const length = fraction * circumference;
      const seg = {
        ...cat,
        value,
        pct: Math.round(fraction * 100),
        dasharray: `${Math.max(0, length - 2)} ${circumference}`,
        dashoffset: -offset,
      };
      offset += length;
      return seg;
    });
  }, [selectedPoint, activeCategories]);

  // Couple comparative dataset (Alan vs Larissa)
  const coupleComparison = useMemo(() => {
    const userBillsOnly = bills
      .filter((b) => b.paidBy === 'user' && !b.isShared)
      .reduce((acc, b) => acc + b.amount, 0);
    const partnerBillsOnly = bills
      .filter((b) => b.paidBy === 'partner' && !b.isShared)
      .reduce((acc, b) => acc + b.amount, 0);

    const dayToDay = Number.isFinite(profile.dayToDayBudget) ? profile.dayToDayBudget : 0;
    const alanTotalOut = houseSplit.eachShare50 + userBillsOnly + dayToDay;
    const larissaTotalOut = houseSplit.eachShare50 + partnerBillsOnly;

    const rows = [
      {
        label: 'Renda Líquida',
        alan: profile.userSalary,
        larissa: profile.partnerSalary,
      },
      {
        label: 'Casa Pago Direto',
        alan: houseSplit.userPaidTotal,
        larissa: houseSplit.partnerPaidTotal,
      },
      {
        label: 'Cota Justa 50/50',
        alan: houseSplit.eachShare50,
        larissa: houseSplit.eachShare50,
      },
      {
        label: 'Contas Individuais',
        alan: userBillsOnly,
        larissa: partnerBillsOnly,
      },
      {
        label: 'Saldo Livre Estimado',
        alan: Math.max(0, profile.userSalary - alanTotalOut),
        larissa: Math.max(0, profile.partnerSalary - larissaTotalOut),
      },
    ];
    const maxVal = Math.max(
      500,
      ...rows.flatMap((r) => [r.alan, r.larissa])
    );
    return { rows, maxVal };
  }, [bills, houseSplit, profile]);

  const maxIdx = Math.max(0, annualSeries.length - 1);
  const presetValue: '12m' | '6m' | '3m' =
    startIndex === 0 && endIndex >= maxIdx
      ? '12m'
      : startIndex >= Math.max(0, maxIdx - 2)
        ? '3m'
        : '6m';

  const chartModeOptions = [
    { id: 'stacked' as const, label: 'Barras', icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'area' as const, label: 'Tendência', icon: <TrendingUp className="w-3.5 h-3.5" /> },
    { id: 'waterfall' as const, label: 'Cascata', icon: <GitCommitHorizontal className="w-3.5 h-3.5" /> },
    { id: 'donut' as const, label: 'Donut', icon: <PieChart className="w-3.5 h-3.5" /> },
    { id: 'couple' as const, label: 'Casal', icon: <Users className="w-3.5 h-3.5" /> },
  ];

  const hasEstimatedPoints = annualSeries.some((p) => p.isEstimated);
  const hasRealPoints = annualSeries.some((p) => !p.isEstimated);

  return (
    <SpotlightBento
      as="section"
      aria-label="Estúdio de Gráficos e Planilha Interativa"
      className="p-5 sm:p-6"
    >
      {/* HEADER + CHART GENERATOR TOOLBAR */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-4 border-b border-[#0E2A12]/8 dark:border-[#FBF6EA]/10">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-2xl glass-row flex items-center justify-center text-[#0E4D2A] dark:text-[#79C70D] shrink-0">
            <BarChart3 className="w-4 h-4" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] tracking-[-0.02em]">
                Estúdio de Gráficos &amp; Série Histórica
              </h2>
              <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#0E4D2A] dark:text-[#79C70D]">
                {hasRealPoints && hasEstimatedPoints
                  ? 'Open Finance Real + Estimativa'
                  : hasRealPoints
                    ? 'Open Finance Real'
                    : 'Estimativa / Planejamento'}
              </span>
            </div>
            <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC]">
              Exibindo {annualSeries.length}{' '}
              {annualSeries.length === 1 ? 'período disponível' : 'períodos disponíveis'} das movimentações reais sincronizadas
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto">
          <button
            type="button"
            onClick={() => setIncludePlanning((prev) => !prev)}
            className={`min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-2xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              includePlanning
                ? 'bg-[#FFB81C]/22 text-[#0E2A12] dark:text-[#FFB81C]'
                : 'glass-row text-[#4D6250] dark:text-[#B5CEBC]'
            }`}
          >
            {includePlanning ? 'Ocultar planejamento' : '+ Comparar planejamento'}
          </button>

          <AnimatedSegmentedControl
            options={[
              { id: '12m', label: 'Tudo' },
              { id: '6m', label: '6M' },
              { id: '3m', label: '3M' },
            ]}
            value={presetValue}
            onChange={handleRangePreset}
            layoutId="explorer-range-pill"
            ariaLabel="Janela temporal"
          />

          <div className="inline-flex items-center gap-0.5 glass-row p-1 rounded-2xl">
            <button
              type="button"
              onClick={handleZoomIn}
              aria-label="Aumentar zoom no gráfico"
              title="Zoom In (+)"
              className="w-11 h-11 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center text-[#0E2A12] dark:text-[#FBF6EA] hover:bg-[#FFFCF5] dark:hover:bg-[#0E4D2A] transition-colors cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <span className="font-display-num text-xs font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] px-1.5 tabular-nums">
              {Math.round(zoomScale * 100)}%
            </span>
            <button
              type="button"
              onClick={handleZoomOut}
              aria-label="Diminuir zoom no gráfico"
              title="Zoom Out (-)"
              className="w-11 h-11 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center text-[#0E2A12] dark:text-[#FBF6EA] hover:bg-[#FFFCF5] dark:hover:bg-[#0E4D2A] transition-colors cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetZoom}
              aria-label="Resetar zoom e filtros"
              title="Resetar Zoom e Filtros"
              className="w-11 h-11 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center text-[#4D6250] hover:text-[#0E4D2A] dark:hover:text-[#79C70D] hover:bg-[#FFFCF5] dark:hover:bg-[#0E4D2A] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportExcelCsv}
            className="min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-2xl bg-[#79C70D] hover:bg-[#6FB70B] xbox-tile text-[#0E2A12] text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{csvExportedNotice ? 'Planilha Baixada ✓' : 'Exportar Excel'}</span>
          </button>
        </div>
      </div>

      {/* CHART ENGINE SWITCHER + CATEGORY FILTER ROW */}
      <div className="mt-4 flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-2.5">
        <div className="overflow-x-auto no-scrollbar pb-0.5 shrink-0">
          <AnimatedSegmentedControl
            options={chartModeOptions}
            value={chartMode}
            onChange={setChartMode}
            layoutId={compact ? 'explorer-chart-compact' : 'explorer-chart-full'}
            ariaLabel="Tipo de gráfico gerado"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto sm:overflow-visible sm:flex-wrap no-scrollbar pb-0.5">
          <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#4D6250] dark:text-[#B5CEBC] flex items-center gap-1 mr-1 shrink-0">
            <Filter className="w-3 h-3" /> Séries
          </span>

          <button
            type="button"
            onClick={() => setActiveCategories(EXPENSE_CATEGORIES.map((c) => c.id))}
            className={`min-h-[44px] sm:min-h-[32px] px-3 py-1 rounded-xl text-[11px] font-extrabold transition-all flex items-center gap-1 shrink-0 cursor-pointer ${
              isAllCategoriesSelected
                ? 'bg-[#79C70D] text-[#0E2A12]'
                : 'glass-row text-[#4D6250] dark:text-[#B5CEBC]'
            }`}
          >
            {isAllCategoriesSelected && <Check className="w-3 h-3" />}
            <span>Todas ({EXPENSE_CATEGORIES.length})</span>
          </button>

          {EXPENSE_CATEGORIES.map((cat) => {
            const isSelected = activeCategories.includes(cat.id);
            const catStat = explorerData.categoryTotals[cat.id];
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => toggleCategory(cat.id)}
                onDoubleClick={() => selectOnlyCategory(cat.id)}
                title="Clique para ativar/desativar (duplo clique para isolar)"
                className={`min-h-[44px] sm:min-h-[32px] px-3 py-1 rounded-xl text-[11px] font-semibold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  isSelected
                    ? 'glass-row text-[#0E2A12] dark:text-[#FBF6EA]'
                    : 'glass-row text-[#4D6250] dark:text-[#B5CEBC] opacity-50 hover:opacity-100'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-xs shrink-0"
                  style={{ backgroundColor: isSelected ? cat.color : '#8C8875' }}
                />
                <span>{cat.shortLabel}</span>
                <span className="font-display-num text-[11px] text-[#4D6250] dark:text-[#B5CEBC] tabular-nums">
                  {catStat.pct}%
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* UNIFIED HAIRLINE SUMMARY KPI STRIP */}
      <div className="mt-4 rounded-2xl bg-[#0E2A12]/8 dark:bg-[#FBF6EA]/10 grid grid-cols-2 sm:grid-cols-4 gap-px overflow-hidden">
        <div className="p-3.5 bg-[#FFFCF5]/95 dark:bg-[#0C3E22]/90">
          <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#4D6250] dark:text-[#B5CEBC]">
            Média mensal
          </div>
          <div className="font-display-num text-base sm:text-lg font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] mt-1 tabular-nums">
            R$ {formatBRL(explorerData.windowAverage)}
          </div>
          <div className="text-[11px] font-display-num text-[#4D6250] dark:text-[#B5CEBC] tabular-nums">
            {explorerData.points.length} meses visíveis
          </div>
        </div>

        <div className="p-3.5 bg-[#FFFCF5]/95 dark:bg-[#0C3E22]/90">
          <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#4D6250] dark:text-[#B5CEBC]">
            Total no período
          </div>
          <div className="font-display-num text-base sm:text-lg font-extrabold text-[#0E4D2A] dark:text-[#79C70D] mt-1 tabular-nums">
            R$ {formatBRL(explorerData.windowTotal)}
          </div>
          <div className="text-[11px] font-display-num text-[#4D6250] dark:text-[#B5CEBC] tabular-nums">
            {activeCategories.length} de 5 séries
          </div>
        </div>

        <div className="p-3.5 bg-[#FFFCF5]/95 dark:bg-[#0C3E22]/90">
          <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#4D6250] dark:text-[#B5CEBC]">
            Pico na janela
          </div>
          <div className="font-display-num text-base sm:text-lg font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] mt-1 tabular-nums">
            {explorerData.peakMonth.label} · R$ {formatBRL(explorerData.peakMonth.amount)}
          </div>
          <div className="text-[11px] font-display-num text-[#4D6250] dark:text-[#B5CEBC] tabular-nums">
            Menor: {explorerData.lowestMonth.label} (R$ {formatBRL(explorerData.lowestMonth.amount)})
          </div>
        </div>

        <div className="p-3.5 bg-[#FFFCF5]/95 dark:bg-[#0C3E22]/90">
          <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#4D6250] dark:text-[#B5CEBC]">
            Variação mensal
          </div>
          <div
            className={`font-display-num text-base sm:text-lg font-extrabold mt-1 flex items-center gap-1 tabular-nums ${
              explorerData.momDeltaPct <= 0
                ? 'text-[#0E4D2A] dark:text-[#79C70D]'
                : 'text-[#C83E2B] dark:text-[#F9735B]'
            }`}
          >
            {explorerData.momDeltaPct <= 0 ? (
              <ArrowDownRight className="w-4 h-4 shrink-0" />
            ) : (
              <ArrowUpRight className="w-4 h-4 shrink-0" />
            )}
            <span>
              {explorerData.momDeltaPct > 0 ? '+' : ''}
              {explorerData.momDeltaPct.toFixed(1).replace('.', ',')}%
            </span>
          </div>
          <div className="text-[11px] font-display-num text-[#4D6250] dark:text-[#B5CEBC] tabular-nums">
            Sobra: R$ {formatBRL(selectedPoint?.leftover || 0)}
          </div>
        </div>
      </div>

      {/* MAIN INTERACTIVE CHART CANVAS + DRILL-DOWN INSPECTOR */}
      <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left 8 cols: Dynamic Chart Viewport */}
        <div
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              if (e.deltaY < 0) handleZoomIn();
              else handleZoomOut();
            }
          }}
          className="lg:col-span-8 rounded-2xl glass-row p-4 sm:p-5 flex flex-col justify-between"
        >
          {explorerData.points.length === 0 ? (
            <div className="h-56 flex flex-col items-center justify-center text-center px-4">
              <p className="text-sm font-bold text-[#0E2A12] dark:text-[#FBF6EA]">
                Sem histórico mensal real ainda
              </p>
              <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-1 max-w-sm">
                Sincronize uma conta Pluggy com movimentações ou ative &ldquo;+ Comparar planejamento&rdquo; para visualizar suas contas cadastradas.
              </p>
            </div>
          ) : chartMode === 'stacked' ? (
            <div className="relative">
              {(() => {
                const targetBar = hoveredBar
                  ? explorerData.points.find((p) => p.monthKey === hoveredBar.monthKey)
                  : null;
                if (!targetBar) return null;
                const focusedCat = hoveredBar?.categoryId
                  ? EXPENSE_CATEGORIES.find((c) => c.id === hoveredBar.categoryId)
                  : null;
                const focusedVal = focusedCat
                  ? targetBar.categoryValues[focusedCat.id] || 0
                  : targetBar.filteredTotal;
                const pct =
                  targetBar.filteredTotal > 0
                    ? Math.round((focusedVal / targetBar.filteredTotal) * 100)
                    : 100;
                return (
                  <div
                    role="status"
                    className="mb-2 px-3.5 py-2 rounded-2xl bg-[#08331B] dark:bg-[#FFFCF5] text-[#FBF6EA] dark:text-[#0E2A12] shadow-lg flex flex-wrap items-center justify-between gap-2 text-xs pointer-events-none"
                  >
                    <div className="flex items-center gap-2">
                      {focusedCat && (
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: focusedCat.color }}
                        />
                      )}
                      <span className="font-extrabold">
                        {focusedCat ? focusedCat.label : 'Total no Mês'}
                      </span>
                      <span className="opacity-75">· {targetBar.fullMonthLabel}</span>
                    </div>
                    <div className="font-display-num font-extrabold tabular-nums text-[#79C70D] dark:text-[#0E4D2A]">
                      R$ {formatBRL(focusedVal)}{' '}
                      <span className="opacity-80 font-semibold">({pct}%)</span>
                    </div>
                  </div>
                );
              })()}
              <div className="overflow-x-auto no-scrollbar">
                <div
                  className={`grid gap-1.5 sm:gap-2 items-end h-56 pt-6 pb-1 px-1 ${
                    explorerData.points.length > 6 ? 'min-w-[520px]' : ''
                  }`}
                  style={{
                    gridTemplateColumns: `repeat(${Math.max(1, explorerData.points.length)}, minmax(0, 1fr))`,
                  }}
                >
                  {explorerData.points.map((pt) => {
                    const isSelected = pt.monthKey === selectedPoint?.monthKey;
                    const totalHeightPct = Math.min(
                      100,
                      Math.max(8, Math.round((pt.filteredTotal / explorerData.yAxisMax) * 100))
                    );

                    return (
                      <button
                        key={pt.monthKey}
                        type="button"
                        onClick={() => {
                          setSelectedMonthKey(pt.monthKey);
                          setHoveredBar({ monthKey: pt.monthKey });
                        }}
                        onMouseEnter={() => setHoveredBar({ monthKey: pt.monthKey })}
                        onMouseLeave={() => setHoveredBar(null)}
                        onFocus={() => setHoveredBar({ monthKey: pt.monthKey })}
                        onBlur={() => setHoveredBar(null)}
                        aria-label={`Inspecionar gastos de ${pt.fullMonthLabel}`}
                        className={`group flex flex-col items-center justify-end h-full rounded-xl p-1 sm:p-1.5 transition-all cursor-pointer xbox-tile ${
                          isSelected
                            ? 'bg-[#79C70D]/20 dark:bg-[#79C70D]/20 ring-2 ring-[#79C70D]'
                            : 'hover:bg-[#FFFCF5]/80 dark:hover:bg-[#08331B]/60'
                        }`}
                      >
                        <span
                          className={`font-display-num text-[11px] font-bold mb-1.5 transition-colors tabular-nums ${
                            isSelected
                              ? 'text-[#0E4D2A] dark:text-[#79C70D]'
                              : 'text-[#4D6250] dark:text-[#B5CEBC]'
                          }`}
                        >
                          {pt.filteredTotal >= 1000
                            ? `${(pt.filteredTotal / 1000).toFixed(1).replace('.', ',')}k`
                            : Math.round(pt.filteredTotal)}
                        </span>

                        <div
                          className={`w-full max-w-[38px] h-36 rounded-md overflow-hidden flex flex-col justify-end p-0.5 ${
                            pt.isEstimated
                              ? 'bg-[#FFB81C]/20 border border-dashed border-[#FFB81C]'
                              : 'bg-[#F2EAD7] dark:bg-[#08331B]/75'
                          }`}
                        >
                          <div
                            style={{ height: `${totalHeightPct}%` }}
                            className="w-full overflow-hidden flex flex-col-reverse gap-[1px] transition-all duration-300"
                          >
                            {EXPENSE_CATEGORIES.map((cat) => {
                              const val = pt.categoryValues[cat.id];
                              if (!val || val <= 0 || pt.filteredTotal <= 0) return null;
                              const segPct = Math.max(
                                6,
                                Math.round((val / pt.filteredTotal) * 100)
                              );
                              return (
                                <div
                                  key={cat.id}
                                  style={{
                                    height: `${segPct}%`,
                                    backgroundColor: cat.color,
                                  }}
                                  onMouseEnter={(e) => {
                                    e.stopPropagation();
                                    setHoveredBar({ monthKey: pt.monthKey, categoryId: cat.id });
                                  }}
                                  className="w-full transition-all duration-200 hover:brightness-110"
                                />
                              );
                            })}
                          </div>
                        </div>

                        <span
                          className={`mt-2 text-[11px] font-bold ${
                            pt.isEstimated
                              ? 'text-[#B87D00] dark:text-[#FFB81C]'
                              : isSelected
                                ? 'text-[#0E4D2A] dark:text-[#79C70D]'
                                : 'text-[#4D6250] dark:text-[#B5CEBC]'
                          }`}
                        >
                          {pt.monthLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}

          {chartMode === 'area' && (
            <div className="relative h-60 flex flex-col justify-between overflow-x-auto no-scrollbar">
              {hoveredAreaIdx !== null && areaPoints[hoveredAreaIdx] && (
                <div
                  className="mb-1 px-3.5 py-2 rounded-2xl bg-[#08331B] dark:bg-[#FFFCF5] text-[#FBF6EA] dark:text-[#0E2A12] shadow-lg flex flex-wrap items-center justify-between gap-2 text-xs pointer-events-none"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-xs bg-[#79C70D]" />
                    <span className="font-extrabold">
                      {areaPoints[hoveredAreaIdx].pt.fullMonthLabel}
                    </span>
                    <span className="opacity-75">
                      · {areaPoints[hoveredAreaIdx].pt.isEstimated ? 'Estimativa' : 'Open Finance Real'}
                    </span>
                  </div>
                  <div className="font-display-num font-extrabold tabular-nums text-[#79C70D] dark:text-[#0E4D2A]">
                    Gastos R$ {formatBRL(areaPoints[hoveredAreaIdx].pt.filteredTotal)} · Sobra R${' '}
                    {formatBRL(areaPoints[hoveredAreaIdx].pt.leftover)}
                  </div>
                </div>
              )}
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full min-w-[340px] sm:min-w-0 h-48 overflow-visible touch-pan-y cursor-crosshair"
                role="img"
                aria-label="Curva de tendência de gastos mensais"
                onPointerDown={(e) => {
                  if (areaPoints.length === 0) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relX = ((e.clientX - rect.left) / rect.width) * svgWidth;
                  let best = 0;
                  let minDist = Infinity;
                  areaPoints.forEach((p, idx) => {
                    const d = Math.abs(p.x - relX);
                    if (d < minDist) {
                      minDist = d;
                      best = idx;
                    }
                  });
                  setHoveredAreaIdx(best);
                  setSelectedMonthKey(areaPoints[best].pt.monthKey);
                }}
                onPointerMove={(e) => {
                  if (areaPoints.length === 0) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relX = ((e.clientX - rect.left) / rect.width) * svgWidth;
                  let best = 0;
                  let minDist = Infinity;
                  areaPoints.forEach((p, idx) => {
                    const d = Math.abs(p.x - relX);
                    if (d < minDist) {
                      minDist = d;
                      best = idx;
                    }
                  });
                  setHoveredAreaIdx(best);
                }}
                onPointerLeave={() => setHoveredAreaIdx(null)}
              >
                <defs>
                  <linearGradient id="tapiocaAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#79C70D" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#79C70D" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {[0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = padY + plotH - ratio * plotH;
                  return (
                    <g key={ratio}>
                      <line
                        x1={padX}
                        y1={y}
                        x2={svgWidth - padX}
                        y2={y}
                        stroke="currentColor"
                        className="text-[#0E2A12]/12 dark:text-[#FBF6EA]/15"
                        strokeDasharray="3 3"
                        strokeWidth="1"
                      />
                      <text
                        x={4}
                        y={y + 3}
                        className="fill-[#4D6250] dark:fill-[#B5CEBC] text-[9px] font-display-num"
                      >
                        {((explorerData.yAxisMax * ratio) / 1000).toFixed(0)}k
                      </text>
                    </g>
                  );
                })}

                {areaFillPath && <path d={areaFillPath} fill="url(#tapiocaAreaGrad)" />}
                {linePath && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#0E4D2A"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {areaPoints.map(({ x, y, pt }, idx) => {
                  const isSelected = pt.monthKey === selectedPoint?.monthKey;
                  const isHovered = hoveredAreaIdx === idx;
                  return (
                    <g
                      key={pt.monthKey}
                      onClick={() => {
                        setSelectedMonthKey(pt.monthKey);
                        setHoveredAreaIdx(idx);
                      }}
                      className="cursor-pointer"
                    >
                      {(isSelected || isHovered) && (
                        <>
                          <line
                            x1={x}
                            y1={y}
                            x2={x}
                            y2={padY + plotH}
                            stroke="#79C70D"
                            strokeWidth="1.5"
                            strokeDasharray="3 3"
                          />
                          <circle cx={x} cy={y} r={9} fill="#79C70D" fillOpacity={0.35} />
                        </>
                      )}
                      <circle
                        cx={x}
                        cy={y}
                        r={isSelected || isHovered ? 5.5 : 3.8}
                        fill={isSelected || isHovered ? '#79C70D' : '#FFFCF5'}
                        stroke="#0E2A12"
                        strokeWidth="2"
                      />
                      <text
                        x={x}
                        y={y - 10}
                        textAnchor="middle"
                        className="fill-[#0E2A12] dark:fill-[#FBF6EA] text-[10px] font-bold font-display-num"
                      >
                        {(pt.filteredTotal / 1000).toFixed(1).replace('.', ',')}k
                      </text>
                      <text
                        x={x}
                        y={svgHeight - 2}
                        textAnchor="middle"
                        className={`text-[10px] font-bold ${
                          isSelected || isHovered
                            ? 'fill-[#0E4D2A] dark:fill-[#79C70D]'
                            : 'fill-[#4D6250] dark:fill-[#B5CEBC]'
                        }`}
                      >
                        {pt.monthLabel}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}

          {chartMode === 'waterfall' && selectedPoint && (
            <div className="space-y-3 py-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#0E2A12] dark:text-[#FBF6EA]">
                  Ponte de Fluxo (Waterfall) — {selectedPoint.fullMonthLabel}
                </span>
                <span className="font-display-num text-xs text-[#4D6250] dark:text-[#B5CEBC] tabular-nums">
                  Entradas R$ {formatBRL(selectedPoint.income)} → Sobra R${' '}
                  {formatBRL(waterfallSteps[waterfallSteps.length - 1]?.value || 0)}
                </span>
              </div>

              {(() => {
                const activeStep = hoveredWaterfallId
                  ? waterfallSteps.find((s) => s.id === hoveredWaterfallId)
                  : null;
                if (!activeStep) return null;
                const pctIncome =
                  selectedPoint.income > 0
                    ? Math.round((Math.abs(activeStep.value) / selectedPoint.income) * 100)
                    : 0;
                return (
                  <div
                    role="status"
                    className="px-3.5 py-2 rounded-2xl bg-[#08331B] dark:bg-[#FFFCF5] text-[#FBF6EA] dark:text-[#0E2A12] shadow-lg flex flex-wrap items-center justify-between gap-2 text-xs pointer-events-none"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: activeStep.color }}
                      />
                      <span className="font-extrabold">{activeStep.label}</span>
                      <span className="opacity-75">· {selectedPoint.fullMonthLabel}</span>
                    </div>
                    <div className="font-display-num font-extrabold tabular-nums text-[#79C70D] dark:text-[#0E4D2A]">
                      {activeStep.kind === 'expense' ? '− ' : ''}R${' '}
                      {formatBRL(Math.abs(activeStep.value))} ({pctIncome}% da renda) · Saldo:{' '}
                      R$ {formatBRL(activeStep.kind === 'expense' ? activeStep.start : activeStep.end)}
                    </div>
                  </div>
                );
              })()}

              <div className="overflow-x-auto touch-pan-x">
                <div
                  className="min-w-[380px] sm:min-w-0 h-48 grid gap-1.5 sm:gap-2 items-end pt-4 pb-1"
                  style={{
                    gridTemplateColumns: `repeat(${waterfallSteps.length}, minmax(0, 1fr))`,
                  }}
                >
                  {waterfallSteps.map((step) => {
                    const maxIncome = Math.max(1, selectedPoint.income);
                    const bottomPct = Math.round((step.start / maxIncome) * 100);
                    const heightPct = Math.max(
                      4,
                      Math.round(((step.end - step.start) / maxIncome) * 100)
                    );
                    const isFocused = hoveredWaterfallId === step.id;
                    return (
                      <button
                        key={step.id}
                        type="button"
                        onMouseEnter={() => setHoveredWaterfallId(step.id)}
                        onMouseLeave={() => setHoveredWaterfallId(null)}
                        onClick={() =>
                          setHoveredWaterfallId((prev) => (prev === step.id ? null : step.id))
                        }
                        className={`h-full flex flex-col items-center justify-end rounded-xl p-1 cursor-pointer transition-colors ${
                          isFocused ? 'bg-[#79C70D]/15 ring-1 ring-[#79C70D]' : ''
                        }`}
                      >
                        <span className="font-display-num text-[11px] font-bold text-[#0E2A12] dark:text-[#FBF6EA] mb-1 whitespace-nowrap tabular-nums">
                          {step.kind === 'expense' ? '–' : ''}R$ {Math.round(Math.abs(step.value))}
                        </span>
                        <div className="relative w-full max-w-[44px] h-32 bg-[#F2EAD7] dark:bg-[#08331B]/75 rounded-md overflow-hidden">
                          <div
                            style={{
                              bottom: `${bottomPct}%`,
                              height: `${heightPct}%`,
                              backgroundColor: step.color,
                            }}
                            className="absolute left-1 right-1 transition-all duration-300"
                          />
                        </div>
                        <span className="mt-1.5 text-[10px] font-semibold text-[#4D6250] dark:text-[#B5CEBC] text-center">
                          {step.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {chartMode === 'donut' && selectedPoint && (
            <div className="space-y-3 py-2 min-h-[224px]">
              {(() => {
                const targetId = hoveredDonutId || activeDonutCat;
                const seg = targetId ? donutSegments.find((d) => d.id === targetId) : null;
                if (!seg) return null;
                return (
                  <div
                    role="status"
                    className="px-3.5 py-2 rounded-2xl bg-[#08331B] dark:bg-[#FFFCF5] text-[#FBF6EA] dark:text-[#0E2A12] shadow-lg flex flex-wrap items-center justify-between gap-2 text-xs pointer-events-none"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="font-extrabold">{seg.label}</span>
                      <span className="opacity-75">· {selectedPoint.fullMonthLabel}</span>
                    </div>
                    <div className="font-display-num font-extrabold tabular-nums text-[#79C70D] dark:text-[#0E4D2A]">
                      R$ {formatBRL(seg.value)} ({seg.pct}% do total)
                    </div>
                  </div>
                );
              })()}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
                <div className="relative w-44 h-44 shrink-0">
                  <svg viewBox="0 0 180 180" className="w-full h-full -rotate-90">
                    <circle
                      cx="90"
                      cy="90"
                      r="64"
                      fill="none"
                      stroke="currentColor"
                      className="text-[#F2EAD7] dark:text-[#08331B]"
                      strokeWidth="22"
                    />
                    {donutSegments.map((seg) => {
                      const isFocused = activeDonutCat === seg.id || hoveredDonutId === seg.id;
                      return (
                        <circle
                          key={seg.id}
                          cx="90"
                          cy="90"
                          r="64"
                          fill="none"
                          stroke={seg.color}
                          strokeWidth={isFocused ? 26 : 22}
                          strokeDasharray={seg.dasharray}
                          strokeDashoffset={seg.dashoffset}
                          onMouseEnter={() => setHoveredDonutId(seg.id)}
                          onMouseLeave={() => setHoveredDonutId(null)}
                          onClick={() =>
                            setActiveDonutCat((prev) => (prev === seg.id ? null : seg.id))
                          }
                          className="cursor-pointer transition-all duration-200"
                        />
                      );
                    })}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#4D6250] dark:text-[#B5CEBC]">
                      {hoveredDonutId || activeDonutCat
                        ? donutSegments.find((d) => d.id === (hoveredDonutId || activeDonutCat))
                            ?.shortLabel
                        : selectedPoint.monthLabel}
                    </span>
                    <span className="font-display-num text-lg font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] leading-tight mt-0.5 tabular-nums">
                      R${' '}
                      {formatBRL(
                        hoveredDonutId || activeDonutCat
                          ? donutSegments.find((d) => d.id === (hoveredDonutId || activeDonutCat))
                              ?.value || 0
                          : selectedPoint.filteredTotal
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {donutSegments.map((seg) => {
                    const isFocused = activeDonutCat === seg.id || hoveredDonutId === seg.id;
                    return (
                      <button
                        key={seg.id}
                        type="button"
                        onMouseEnter={() => setHoveredDonutId(seg.id)}
                        onMouseLeave={() => setHoveredDonutId(null)}
                        onClick={() =>
                          setActiveDonutCat((prev) => (prev === seg.id ? null : seg.id))
                        }
                        className={`p-3 rounded-2xl text-left transition-all cursor-pointer xbox-tile ${
                          isFocused
                            ? 'bg-[#79C70D]/20 dark:bg-[#79C70D]/20 ring-2 ring-[#79C70D]'
                            : 'bg-[#FFFCF5]/90 dark:bg-[#08331B]/65'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 font-semibold text-[#0E2A12] dark:text-[#FBF6EA]">
                            <span
                              className="w-2.5 h-2.5 rounded-xs shrink-0"
                              style={{ backgroundColor: seg.color }}
                            />
                            <span>{seg.shortLabel}</span>
                          </span>
                          <span className="font-display-num text-sm font-extrabold text-[#0E4D2A] dark:text-[#79C70D] tabular-nums">
                            {seg.pct}%
                          </span>
                        </div>
                        <div className="font-display-num text-sm font-bold text-[#0E2A12] dark:text-[#FBF6EA] mt-1 tabular-nums">
                          R$ {formatBRL(seg.value)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {chartMode === 'couple' && (
            <div className="space-y-3 py-1 min-h-[224px] flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#0E2A12] dark:text-[#FBF6EA]">
                  Comparativo Lado a Lado: {profile.displayName.split(' ')[0]} vs.{' '}
                  {profile.partnerName.split(' ')[0]}
                </span>
                <div className="flex items-center gap-3 text-[11px] font-semibold">
                  <span className="flex items-center gap-1.5 text-[#0E2A12] dark:text-[#FBF6EA]">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#0E4D2A] dark:bg-[#79C70D]" />
                    {profile.displayName.split(' ')[0]}
                  </span>
                  <span className="flex items-center gap-1.5 text-[#C83E2B] dark:text-[#F9735B]">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#C83E2B] dark:bg-[#F9735B]" />
                    {profile.partnerName.split(' ')[0]}
                  </span>
                </div>
              </div>

              {(() => {
                const row = hoveredCoupleLabel
                  ? coupleComparison.rows.find((r) => r.label === hoveredCoupleLabel)
                  : null;
                if (!row) return null;
                const diff = Math.abs(row.alan - row.larissa);
                return (
                  <div
                    role="status"
                    className="px-3.5 py-2 rounded-2xl bg-[#08331B] dark:bg-[#FFFCF5] text-[#FBF6EA] dark:text-[#0E2A12] shadow-lg flex flex-wrap items-center justify-between gap-2 text-xs pointer-events-none"
                  >
                    <span className="font-extrabold">{row.label} · Casal</span>
                    <span className="font-display-num font-extrabold tabular-nums text-[#79C70D] dark:text-[#0E4D2A]">
                      {profile.displayName.split(' ')[0]} R$ {formatBRL(row.alan)} ·{' '}
                      {profile.partnerName.split(' ')[0]} R$ {formatBRL(row.larissa)} (Dif. R${' '}
                      {formatBRL(diff)})
                    </span>
                  </div>
                );
              })()}

              <div className="space-y-2 text-xs">
                {profile.userSalary + profile.partnerSalary === 0 && bills.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[#4D6250] dark:text-[#B5CEBC]">
                    Cadastre a renda do casal em Ajustes ou adicione contas compartilhadas para visualizar o comparativo.
                  </div>
                ) : (
                  coupleComparison.rows.map((row) => {
                  const alanPct = Math.max(4, Math.round((row.alan / coupleComparison.maxVal) * 100));
                  const larissaPct = Math.max(
                    4,
                    Math.round((row.larissa / coupleComparison.maxVal) * 100)
                  );
                  const isFocused = hoveredCoupleLabel === row.label;
                  return (
                    <button
                      key={row.label}
                      type="button"
                      onMouseEnter={() => setHoveredCoupleLabel(row.label)}
                      onMouseLeave={() => setHoveredCoupleLabel(null)}
                      onClick={() =>
                        setHoveredCoupleLabel((prev) => (prev === row.label ? null : row.label))
                      }
                      className={`w-full text-left space-y-1 p-2 rounded-xl transition-colors cursor-pointer ${
                        isFocused ? 'bg-[#79C70D]/15 ring-1 ring-[#79C70D]' : 'hover:bg-[#FFFCF5]/60 dark:hover:bg-[#08331B]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#4D6250] dark:text-[#B5CEBC]">
                          {row.label}
                        </span>
                        <span className="font-display-num text-sm font-bold text-[#0E2A12] dark:text-[#FBF6EA] tabular-nums">
                          R$ {formatBRL(row.alan)} / R$ {formatBRL(row.larissa)}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <div className="h-2 rounded-xs bg-[#0E2A12]/10 dark:bg-[#FBF6EA]/12 overflow-hidden flex justify-end">
                          <div
                            style={{ width: `${alanPct}%` }}
                            className="h-full bg-[#0E4D2A] dark:bg-[#79C70D] transition-all duration-300"
                          />
                        </div>
                        <div className="h-2 rounded-xs bg-[#0E2A12]/10 dark:bg-[#FBF6EA]/12 overflow-hidden">
                          <div
                            style={{ width: `${larissaPct}%` }}
                            className="h-full bg-[#C83E2B] dark:bg-[#F9735B] transition-all duration-300"
                          />
                        </div>
                      </div>
                    </button>
                  );
                }))}
              </div>
            </div>
          )}

          {/* Range Bar */}
          <div className="mt-3 pt-3 border-t border-[#0E2A12]/8 dark:border-[#FBF6EA]/10 flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <Calendar className="w-3.5 h-3.5 text-[#0E4D2A] dark:text-[#79C70D] shrink-0" />
              <span className="text-[11px] font-semibold text-[#4D6250] dark:text-[#B5CEBC]">
                Período:
              </span>
              <select
                aria-label="Mês inicial do zoom"
                value={startIndex}
                onChange={(e) => {
                  const nextStart = Number(e.target.value);
                  setStartIndex(Math.min(nextStart, endIndex));
                }}
                className="flex-1 sm:flex-initial min-w-0 min-h-[44px] sm:min-h-[36px] px-2.5 py-1 rounded-xl bg-[#FFFCF5] dark:bg-[#08331B] text-[11px] font-bold font-display-num text-[#0E2A12] dark:text-[#FBF6EA] tabular-nums"
              >
                {annualSeries.map((m, idx) => (
                  <option key={m.monthKey} value={idx} disabled={idx > endIndex}>
                    De: {m.monthLabel} {m.monthKey.startsWith('20') ? `/${m.monthKey.slice(2, 4)}` : '(Est.)'}
                  </option>
                ))}
              </select>
              <span className="text-[#4D6250] dark:text-[#B5CEBC]">até</span>
              <select
                aria-label="Mês final do zoom"
                value={endIndex}
                onChange={(e) => {
                  const nextEnd = Number(e.target.value);
                  setEndIndex(Math.max(nextEnd, startIndex));
                }}
                className="flex-1 sm:flex-initial min-w-0 min-h-[44px] sm:min-h-[36px] px-2.5 py-1 rounded-xl bg-[#FFFCF5] dark:bg-[#08331B] text-[11px] font-bold font-display-num text-[#0E2A12] dark:text-[#FBF6EA] tabular-nums"
              >
                {annualSeries.map((m, idx) => (
                  <option key={m.monthKey} value={idx} disabled={idx < startIndex}>
                    Até: {m.monthLabel} {m.monthKey.startsWith('20') ? `/${m.monthKey.slice(2, 4)}` : '(Est.)'}
                  </option>
                ))}
              </select>
            </div>

            <div className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC] hidden sm:block">
              Toque em qualquer mês ou fatia para detalhar
            </div>
          </div>
        </div>

        {/* Right 4 cols: Selected Month Drill-Down Inspector */}
        {selectedPoint && (
          <div className="lg:col-span-4 rounded-2xl glass-row p-4 sm:p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#0E2A12]/8 dark:border-[#FBF6EA]/10">
                <div>
                  <span
                    className={`text-[11px] font-bold uppercase tracking-[0.06em] ${
                      selectedPoint.isEstimated
                        ? 'text-[#B87D00] dark:text-[#FFB81C]'
                        : 'text-[#0E4D2A] dark:text-[#79C70D]'
                    }`}
                  >
                    {selectedPoint.isEstimated
                      ? 'Estimativa · Planejamento'
                      : 'Open Finance Real'}
                  </span>
                  <h3 className="text-lg font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] mt-0.5">
                    {selectedPoint.fullMonthLabel}
                  </h3>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">Total</div>
                  <div className="font-display-num text-base font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] tabular-nums">
                    R$ {formatBRL(selectedPoint.filteredTotal)}
                  </div>
                </div>
              </div>

              <div className="mt-3 space-y-2">
                {EXPENSE_CATEGORIES.map((cat) => {
                  const isCatActive = activeCategories.includes(cat.id);
                  const rawAmount = selectedPoint[cat.id];
                  const pctOfFiltered =
                    selectedPoint.filteredTotal > 0 && isCatActive
                      ? Math.round((rawAmount / selectedPoint.filteredTotal) * 100)
                      : 0;

                  return (
                    <button
                      type="button"
                      key={cat.id}
                      onClick={() => toggleCategory(cat.id)}
                      className={`w-full text-left p-2.5 rounded-2xl transition-all cursor-pointer ${
                        isCatActive
                          ? 'bg-[#FFFCF5]/90 dark:bg-[#08331B]/65'
                          : 'opacity-45 bg-[#FFFCF5]/40 dark:bg-[#08331B]/30'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#0E2A12] dark:text-[#FBF6EA] flex items-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-xs shrink-0"
                            style={{ backgroundColor: cat.color }}
                          />
                          <span>{cat.label}</span>
                        </span>
                        <span className="font-display-num text-sm font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] whitespace-nowrap ml-2 tabular-nums">
                          R$ {formatBRL(rawAmount)}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-[#0E2A12]/10 dark:bg-[#FBF6EA]/12 rounded-xs overflow-hidden">
                          <div
                            style={{
                              width: `${isCatActive ? Math.max(4, pctOfFiltered) : 0}%`,
                              backgroundColor: cat.color,
                            }}
                            className="h-full transition-all duration-300"
                          />
                        </div>
                        <span className="font-display-num text-[11px] text-[#4D6250] dark:text-[#B5CEBC] w-8 text-right tabular-nums">
                          {isCatActive ? `${pctOfFiltered}%` : 'oculto'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {!compact && (
              <div className="mt-3 pt-3 border-t border-[#0E2A12]/8 dark:border-[#FBF6EA]/10 flex items-center justify-between text-xs">
                <span className="text-[#4D6250] dark:text-[#B5CEBC]">Sobra Livre do Mês:</span>
                <span className="font-display-num text-sm font-extrabold text-[#0E4D2A] dark:text-[#79C70D] tabular-nums">
                  R$ {formatBRL(selectedPoint.leftover)} (
                  {Math.round((selectedPoint.leftover / Math.max(1, selectedPoint.income)) * 100)}
                  %)
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </SpotlightBento>
  );
}
