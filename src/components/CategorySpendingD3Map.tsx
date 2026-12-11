import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { motion } from 'motion/react';
import {
  LayoutGrid,
  CircleDot,
  Calendar,
  Filter,
  RotateCcw,
  ArrowUpRight,
  Layers,
} from 'lucide-react';
import {
  cleanTxDescription,
  formatBRL,
  isIncomeTransaction,
  isInternalTransferTransaction,
  roundCents,
  type BillItem,
} from '../utils/financeMath';
import type { TransactionRecord } from './CashFlowReportsView';
import {
  AnimatedSegmentedControl,
  EDITORIAL_EASE,
  NumberTicker,
  SpotlightBento,
} from './MotionPrimitives';

export type D3LayoutMode = 'treemap' | 'pack';

export type SpendingCategoryKey =
  | 'alimentacao'
  | 'restaurantes'
  | 'moradia'
  | 'transporte'
  | 'compras'
  | 'reserva'
  | 'outros';

interface CategoryMeta {
  id: SpendingCategoryKey;
  label: string;
  shortLabel: string;
  fill: string;
  fillDark: string;
  surfaceTint: string;
  surfaceTintDark: string;
  textOnFill: string;
  textOnFillDark: string;
}

const CATEGORY_CATALOG: Record<SpendingCategoryKey, CategoryMeta> = {
  alimentacao: {
    id: 'alimentacao',
    label: 'Mercado & Padaria',
    shortLabel: 'Mercado',
    fill: '#0E4D2A',
    fillDark: '#79C70D',
    surfaceTint: 'rgba(14, 77, 42, 0.08)',
    surfaceTintDark: 'rgba(121, 199, 13, 0.14)',
    textOnFill: '#FFFCF5',
    textOnFillDark: '#050906',
  },
  restaurantes: {
    id: 'restaurantes',
    label: 'Restaurantes & Café',
    shortLabel: 'Restaurantes',
    fill: '#B45309',
    fillDark: '#F59E0B',
    surfaceTint: 'rgba(180, 83, 9, 0.08)',
    surfaceTintDark: 'rgba(245, 158, 11, 0.15)',
    textOnFill: '#FFFCF5',
    textOnFillDark: '#050906',
  },
  moradia: {
    id: 'moradia',
    label: 'Casa, Telecom & Saúde',
    shortLabel: 'Casa & Saúde',
    fill: '#0B130F',
    fillDark: '#23362B',
    surfaceTint: 'rgba(11, 19, 15, 0.06)',
    surfaceTintDark: 'rgba(35, 54, 43, 0.32)',
    textOnFill: '#FFFCF5',
    textOnFillDark: '#F2F6F0',
  },
  transporte: {
    id: 'transporte',
    label: 'Transporte & Apps',
    shortLabel: 'Transporte',
    fill: '#3F8A0E',
    fillDark: '#8CE02C',
    surfaceTint: 'rgba(63, 138, 14, 0.08)',
    surfaceTintDark: 'rgba(140, 224, 44, 0.16)',
    textOnFill: '#FFFCF5',
    textOnFillDark: '#0B130F',
  },
  compras: {
    id: 'compras',
    label: 'Compras & Digital',
    shortLabel: 'Compras',
    fill: '#2E6B12',
    fillDark: '#65C91D',
    surfaceTint: 'rgba(46, 107, 18, 0.08)',
    surfaceTintDark: 'rgba(101, 201, 29, 0.16)',
    textOnFill: '#FFFCF5',
    textOnFillDark: '#0B130F',
  },
  reserva: {
    id: 'reserva',
    label: 'Reservas & CDB',
    shortLabel: 'Reservas',
    fill: '#14532D',
    fillDark: '#A3E635',
    surfaceTint: 'rgba(20, 83, 45, 0.08)',
    surfaceTintDark: 'rgba(163, 230, 53, 0.16)',
    textOnFill: '#FFFCF5',
    textOnFillDark: '#050906',
  },
  outros: {
    id: 'outros',
    label: 'Pix & Despesas Gerais',
    shortLabel: 'Outros & Pix',
    fill: '#C83E2B',
    fillDark: '#F9735B',
    surfaceTint: 'rgba(200, 62, 43, 0.08)',
    surfaceTintDark: 'rgba(249, 115, 91, 0.16)',
    textOnFill: '#FFFCF5',
    textOnFillDark: '#050906',
  },
};

const MONTH_PT_LABELS = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

function formatMonthChip(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const label = MONTH_PT_LABELS[m - 1] || monthKey;
  return `${label}/${String(y).slice(-2)}`;
}

function classifyTransactionCategory(tx: TransactionRecord): SpendingCategoryKey {
  const cat = (tx.category || '').toLowerCase();
  const desc = (tx.description || '').toLowerCase();
  const merch = (tx.merchant || '').toLowerCase();
  const combined = `${cat} ${desc} ${merch}`;

  if (
    cat.includes('invest') ||
    combined.includes('cdb') ||
    combined.includes('porquinho') ||
    combined.includes('reserva')
  ) {
    return 'reserva';
  }
  if (
    cat.includes('grocer') ||
    combined.includes('supermercado') ||
    combined.includes('carioca') ||
    combined.includes('hortifruti') ||
    combined.includes('padaria') ||
    combined.includes('mercado')
  ) {
    return 'alimentacao';
  }
  if (
    cat.includes('eating') ||
    cat.includes('food') ||
    combined.includes('ifood') ||
    combined.includes('restaurante') ||
    combined.includes('cafe') ||
    combined.includes('lanchonete') ||
    combined.includes('starbucks')
  ) {
    return 'restaurantes';
  }
  if (
    cat.includes('housing') ||
    cat.includes('telecom') ||
    cat.includes('internet') ||
    cat.includes('health') ||
    cat.includes('pharm') ||
    cat.includes('houseware') ||
    combined.includes('claro') ||
    combined.includes('aluguel') ||
    combined.includes('drogaria') ||
    combined.includes('farmacia')
  ) {
    return 'moradia';
  }
  if (
    cat.includes('taxi') ||
    cat.includes('transport') ||
    cat.includes('fuel') ||
    combined.includes('uber') ||
    combined.includes('99') ||
    combined.includes('posto') ||
    combined.includes('estacionamento')
  ) {
    return 'transporte';
  }
  if (
    cat.includes('shop') ||
    cat.includes('service') ||
    cat.includes('leisure') ||
    cat.includes('entertainment') ||
    cat.includes('digital') ||
    combined.includes('amazon') ||
    combined.includes('americanas') ||
    combined.includes('mercado livre') ||
    combined.includes('apple') ||
    combined.includes('spotify') ||
    combined.includes('netflix') ||
    combined.includes('ggmax')
  ) {
    return 'compras';
  }
  return 'outros';
}

const INSTITUTION_NAMES = ['banco inter', 'inter', 'nubank', 'santander', 'banco santander'];

function normalizeMerchantLabel(tx: TransactionRecord): string {
  const merchantRaw = (tx.merchant || '').trim();
  const isBankAlias =
    !merchantRaw ||
    INSTITUTION_NAMES.some(
      (bank) =>
        merchantRaw.toLowerCase() === bank ||
        merchantRaw.toLowerCase().startsWith(`${bank} `)
    );

  const sourceText = isBankAlias ? cleanTxDescription(tx.description) : merchantRaw;
  const cleaned = sourceText
    .replace(
      /^(compra\s+(no\s+)?(cart[aã]o(\s+cr[eé]dito|\s+d[eé]bito)?|d[eé]bito|cr[eé]dito)|pagamento(\s+efetuado)?|pix\s+enviado(\s+interno)?|pix\s+enviado|deb\.?\s*aut\.?|aplica[cç][aã]o|transfer[êe]ncia\s+enviada)\s*[-–·:]?\s*/i,
      ''
    )
    .replace(/\s+\d+\/\d+$/, '')
    .replace(/\s*[-–·]\s*(banco inter|nubank|santander).*$/i, '')
    .trim();

  if (!cleaned) return 'Lançamento diverso';
  const lower = cleaned.toLowerCase();
  if (lower.startsWith('uber') || lower.includes('uber *')) return 'Uber';
  if (lower.startsWith('99app') || lower.startsWith('99*') || lower.includes('99 pop')) return '99 App';
  if (lower.includes('ifood')) return 'iFood';
  if (lower.includes('cdb porq')) return 'CDB Porquinho';
  if (lower.includes('carioca')) return 'H B Carioca';
  if (lower.includes('rd saude') || lower.includes('raia')) return 'RD Saúde';
  if (lower.includes('obramax')) return 'Obramax';
  if (lower.includes('claro')) return 'Claro S.A.';

  return cleaned.length > 22 ? `${cleaned.slice(0, 20)}…` : cleaned;
}

interface HierarchyDatum {
  name: string;
  id: string;
  depthType: 'root' | 'category' | 'merchant';
  categoryKey?: SpendingCategoryKey;
  value?: number;
  txCount?: number;
  sampleTxs?: TransactionRecord[];
  children?: HierarchyDatum[];
}

interface CategorySpendingD3MapProps {
  transactions: TransactionRecord[];
  bills?: BillItem[];
  partnerName?: string;
  instanceId?: string;
}

export function CategorySpendingD3Map({
  transactions,
  bills = [],
  partnerName = 'Larissa',
  instanceId = 'overview',
}: CategorySpendingD3MapProps) {
  const [layoutMode, setLayoutMode] = useState<D3LayoutMode>('treemap');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<SpendingCategoryKey | 'all'>('all');
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);
  const [isDark, setIsDark] = useState<boolean>(false);

  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [canvasSize, setCanvasSize] = useState<{ width: number; height: number }>({
    width: 720,
    height: 390,
  });

  // Track theme polarity cleanly so SVG stroke/fill tokens stay synchronized
  useEffect(() => {
    const checkDark = () => {
      setIsDark(document.documentElement.classList.contains('dark'));
    };
    checkDark();
    const observer = new MutationObserver(checkDark);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  // Measure SVG host via ResizeObserver for responsive D3 treemap & circle packing
  useEffect(() => {
    const el = canvasContainerRef.current;
    if (!el) return;
    let rafId = 0;
    const updateSize = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        if (rect.width > 120) {
          const nextWidth = Math.round(rect.width);
          const nextHeight = nextWidth < 460 ? 340 : 400;
          setCanvasSize((prev) =>
            prev.width === nextWidth && prev.height === nextHeight
              ? prev
              : { width: nextWidth, height: nextHeight }
          );
        }
      });
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  // Complete D3 cleanup in useEffect to prevent memory leaks when switching months, categories, or layout modes
  useEffect(() => {
    const currentSvg = svgRef.current;
    return () => {
      if (currentSvg) {
        const selection = d3.select(currentSvg);
        selection.interrupt();
        selection.selectAll('*').interrupt().on('.d3', null);
      }
      setHoveredNodeId(null);
    };
  }, [selectedMonth, selectedCategory, layoutMode]);

  // Extract normalized real outflow transactions + optional bill synthesis when empty
  const outflowTransactions = useMemo(() => {
    const filtered = transactions.filter(
      (tx) =>
        tx.date &&
        Math.abs(tx.amount) > 0.01 &&
        !isIncomeTransaction(tx) &&
        !isInternalTransferTransaction(tx)
    );

    if (filtered.length > 0) return filtered;

    return bills.map((bill) => ({
      id: 90000 + bill.id,
      description: bill.title,
      merchant: bill.title,
      amount: bill.amount,
      category: bill.isHousingCost
        ? 'Housing'
        : bill.category === 'savings'
          ? 'Investments'
          : 'Shopping',
      date: `${bill.monthKey || new Date().toISOString().slice(0, 7)}-${String(Math.min(28, Math.max(1, bill.dueDay))).padStart(2, '0')}`,
      accountName: bill.paidBy === 'partner' ? partnerName : 'Contas da Casa',
      source: 'bills',
      isRecurring: true,
      owner: bill.paidBy,
    }));
  }, [transactions, bills, partnerName]);

  // Dynamic sorted list of months found in real transactions
  const availableMonths = useMemo(() => {
    const counts = new Map<string, { count: number; total: number }>();
    for (const tx of outflowTransactions) {
      const mk = tx.date.slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(mk)) continue;
      const cur = counts.get(mk) || { count: 0, total: 0 };
      cur.count += 1;
      cur.total = roundCents(cur.total + Math.abs(tx.amount));
      counts.set(mk, cur);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([monthKey, meta]) => ({
        monthKey,
        label: formatMonthChip(monthKey),
        count: meta.count,
        total: meta.total,
      }));
  }, [outflowTransactions]);

  // Keep selectedMonth valid if dataset changes
  useEffect(() => {
    if (
      selectedMonth !== 'all' &&
      !availableMonths.some((m) => m.monthKey === selectedMonth)
    ) {
      setSelectedMonth('all');
    }
  }, [availableMonths, selectedMonth]);

  // Filter transactions by active month first
  const monthScopedTxs = useMemo(() => {
    if (selectedMonth === 'all') return outflowTransactions;
    return outflowTransactions.filter((tx) => tx.date.startsWith(selectedMonth));
  }, [outflowTransactions, selectedMonth]);

  // Compute per-category aggregates within the selected month
  const categorySummaries = useMemo(() => {
    const map = new Map<
      SpendingCategoryKey,
      { amount: number; count: number; txs: TransactionRecord[] }
    >();

    for (const tx of monthScopedTxs) {
      const key = classifyTransactionCategory(tx);
      const cur = map.get(key) || { amount: 0, count: 0, txs: [] };
      cur.amount = roundCents(cur.amount + Math.abs(tx.amount));
      cur.count += 1;
      cur.txs.push(tx);
      map.set(key, cur);
    }

    const grand = Math.max(
      0.01,
      Array.from(map.values()).reduce((acc, item) => acc + item.amount, 0)
    );

    return Array.from(map.entries())
      .map(([key, info]) => ({
        meta: CATEGORY_CATALOG[key],
        amount: info.amount,
        count: info.count,
        pct: Math.round((info.amount / grand) * 1000) / 10,
        txs: info.txs.sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)),
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [monthScopedTxs]);

  // Reset selectedCategory if current month has no entries for it
  useEffect(() => {
    if (
      selectedCategory !== 'all' &&
      !categorySummaries.some((c) => c.meta.id === selectedCategory)
    ) {
      setSelectedCategory('all');
    }
  }, [categorySummaries, selectedCategory]);

  // Apply category filter on top of month filter for the D3 hierarchy
  const filteredTxs = useMemo(() => {
    if (selectedCategory === 'all') return monthScopedTxs;
    return monthScopedTxs.filter(
      (tx) => classifyTransactionCategory(tx) === selectedCategory
    );
  }, [monthScopedTxs, selectedCategory]);

  const filteredTotal = useMemo(
    () => roundCents(filteredTxs.reduce((acc, tx) => acc + Math.abs(tx.amount), 0)),
    [filteredTxs]
  );

  // Unified useMemo hook that pre-calculates D3 hierarchy, treemap, and pack data structures before rendering
  const d3Layouts = useMemo(() => {
    const byCategory = new Map<
      SpendingCategoryKey,
      Map<string, { total: number; txs: TransactionRecord[] }>
    >();

    for (const tx of filteredTxs) {
      const catKey = classifyTransactionCategory(tx);
      const merchLabel = normalizeMerchantLabel(tx);
      const merchMap = byCategory.get(catKey) || new Map();
      const cur = merchMap.get(merchLabel) || { total: 0, txs: [] };
      cur.total = roundCents(cur.total + Math.abs(tx.amount));
      cur.txs.push(tx);
      merchMap.set(merchLabel, cur);
      byCategory.set(catKey, merchMap);
    }

    const categoryChildren: HierarchyDatum[] = Array.from(byCategory.entries())
      .map(([catKey, merchMap]) => {
        const sortedEntries = Array.from(merchMap.entries()).sort(
          (a, b) => b[1].total - a[1].total
        );
        const sortedMerchants = sortedEntries.slice(0, 12);
        const remainder = sortedEntries.slice(12);

        const children: HierarchyDatum[] = sortedMerchants.map(([mName, info], idx) => ({
          id: `leaf-${catKey}-${idx}-${mName}`,
          name: mName,
          depthType: 'merchant',
          categoryKey: catKey,
          value: Math.max(0.5, info.total),
          txCount: info.txs.length,
          sampleTxs: info.txs.sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)),
        }));

        if (remainder.length > 0) {
          const restTxs = remainder.flatMap(([, info]) => info.txs);
          const restTotal = roundCents(
            remainder.reduce((acc, [, info]) => acc + info.total, 0)
          );
          children.push({
            id: `leaf-${catKey}-rest`,
            name: `+${remainder.length} estabelecimentos`,
            depthType: 'merchant',
            categoryKey: catKey,
            value: Math.max(0.5, restTotal),
            txCount: restTxs.length,
            sampleTxs: restTxs.sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)),
          });
        }

        return {
          id: `cat-${catKey}`,
          name: CATEGORY_CATALOG[catKey].label,
          depthType: 'category' as const,
          categoryKey: catKey,
          txCount: children.reduce((acc, c) => acc + (c.txCount || 0), 0),
          children,
        };
      })
      .sort((a, b) => {
        const sumA = (a.children || []).reduce((s, c) => s + (c.value || 0), 0);
        const sumB = (b.children || []).reduce((s, c) => s + (c.value || 0), 0);
        return sumB - sumA;
      });

    const hierarchyData: HierarchyDatum = {
      id: 'root',
      name: 'Gastos Filtrados',
      depthType: 'root',
      children: categoryChildren,
    };

    if (categoryChildren.length === 0) {
      return {
        treemap: { groups: [], leaves: [] },
        pack: { groups: [], leaves: [] },
      };
    }

    // 1. Pre-calculate D3 Treemap data structure
    const treemapRoot = d3
      .hierarchy<HierarchyDatum>(hierarchyData)
      .sum((d) => d.value || 0)
      .sort((a, b) => (b.value || 0) - (a.value || 0));

    const treemapGenerator = d3
      .treemap<HierarchyDatum>()
      .tile(d3.treemapSquarify.ratio(1.32))
      .size([canvasSize.width, canvasSize.height])
      .paddingTop(28)
      .paddingRight(6)
      .paddingBottom(6)
      .paddingLeft(6)
      .paddingInner(5)
      .round(true);

    const laidOutTreemap = treemapGenerator(treemapRoot);

    // 2. Pre-calculate D3 Circular Pack data structure
    const packRoot = d3
      .hierarchy<HierarchyDatum>(hierarchyData)
      .sum((d) => d.value || 0)
      .sort((a, b) => (b.value || 0) - (a.value || 0));

    const packGenerator = d3
      .pack<HierarchyDatum>()
      .size([canvasSize.width, canvasSize.height - 20])
      .padding((node) => (node.depth === 0 ? 28 : 5));

    const laidOutPack = packGenerator(packRoot);

    return {
      treemap: {
        groups: laidOutTreemap.children || [],
        leaves: laidOutTreemap.leaves(),
      },
      pack: {
        groups: laidOutPack.children || [],
        leaves: laidOutPack.leaves(),
      },
    };
  }, [filteredTxs, canvasSize.width, canvasSize.height]);

  const treemapNodes = d3Layouts.treemap;
  const packNodes = d3Layouts.pack;

  // Lookup inspected node (hovered takes precedence over clicked, else top category)
  const inspectedInfo = useMemo(() => {
    const targetId = hoveredNodeId || activeNodeId;
    const allNodes =
      layoutMode === 'treemap'
        ? [...treemapNodes.leaves, ...treemapNodes.groups]
        : [...packNodes.leaves, ...packNodes.groups];

    const matched = targetId
      ? allNodes.find((n) => n.data.id === targetId)
      : treemapNodes.groups[0] || null;

    if (!matched) return null;

    const catKey = matched.data.categoryKey || 'outros';
    const meta = CATEGORY_CATALOG[catKey];
    const value = roundCents(matched.value || 0);
    const sharePct = filteredTotal > 0 ? Math.round((value / filteredTotal) * 1000) / 10 : 0;

    let sampleTxs: TransactionRecord[] = [];
    if (matched.data.depthType === 'merchant' && matched.data.sampleTxs) {
      sampleTxs = matched.data.sampleTxs.slice(0, 5);
    } else {
      sampleTxs = filteredTxs
        .filter((tx) => classifyTransactionCategory(tx) === catKey)
        .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
        .slice(0, 5);
    }

    return {
      id: matched.data.id,
      title: matched.data.name,
      depthType: matched.data.depthType,
      catMeta: meta,
      value,
      sharePct,
      txCount: matched.data.txCount || sampleTxs.length,
      sampleTxs,
    };
  }, [
    hoveredNodeId,
    activeNodeId,
    layoutMode,
    treemapNodes,
    packNodes,
    filteredTotal,
    filteredTxs,
  ]);

  const hasActiveFilter = selectedMonth !== 'all' || selectedCategory !== 'all' || activeNodeId !== null;

  const activePeriodLabel =
    selectedMonth === 'all'
      ? 'Todos os meses'
      : availableMonths.find((m) => m.monthKey === selectedMonth)?.label || selectedMonth;

  const updateTooltipFromEvent = (clientX: number, clientY: number) => {
    const el = canvasContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const maxX = Math.max(8, rect.width - 216);
    const maxY = Math.max(8, rect.height - 96);
    const x = Math.max(8, Math.min(maxX, clientX - rect.left + 12));
    const y = Math.max(8, Math.min(maxY, clientY - rect.top - 12));
    setTooltipPos({ x, y });
  };

  const handleResetFilters = () => {
    setSelectedMonth('all');
    setSelectedCategory('all');
    setActiveNodeId(null);
    setHoveredNodeId(null);
    setTooltipPos(null);
  };

  return (
    <SpotlightBento
      as="section"
      delay={0.08}
      aria-label="Mapa de Gastos por Categoria em D3.js"
      className="p-5 sm:p-6"
    >
      {/* HEADER + LAYOUT SWITCHER */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] tracking-[-0.02em]">
              Mapa de Gastos por Categoria{' '}
              <span className="text-[#0E4D2A] dark:text-[#79C70D]">
                {layoutMode === 'treemap' ? 'Treemap' : 'Círculos'}
              </span>
            </h2>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-display-num tabular-nums text-[#4D6250] dark:text-[#B5CEBC]">
              <Layers className="w-3 h-3 text-[#0E4D2A] dark:text-[#79C70D]" />
              D3.js · {filteredTxs.length} lançamentos
            </span>
          </div>
          <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-1">
            Hierarquia interativa por categoria e estabelecimento com filtros dinâmicos de mês e grupo
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <AnimatedSegmentedControl
            layoutId={`d3-layout-${instanceId}`}
            ariaLabel="Alternar visualização D3"
            value={layoutMode}
            onChange={(mode) => {
              setLayoutMode(mode);
              setHoveredNodeId(null);
            }}
            options={[
              {
                id: 'treemap',
                label: 'Treemap',
                icon: <LayoutGrid className="w-3.5 h-3.5" />,
              },
              {
                id: 'pack',
                label: 'Círculos',
                icon: <CircleDot className="w-3.5 h-3.5" />,
              },
            ]}
          />

          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-2xl glass-row hover:bg-[#79C70D] hover:text-[#0E2A12] text-xs font-bold text-[#0E2A12] dark:text-[#FBF6EA] flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Limpar</span>
            </button>
          )}
        </div>
      </div>

      {/* DYNAMIC FILTER CONTROLS: MONTH & CATEGORY */}
      <div className="mt-5 pt-4 border-t border-[#0E2A12]/8 dark:border-[#FBF6EA]/10 space-y-2.5">
        {/* Month filter row */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#4D6250] dark:text-[#B5CEBC] shrink-0 mr-1">
            <Calendar className="w-3.5 h-3.5 text-[#0E4D2A] dark:text-[#79C70D]" />
            Mês
          </span>

          <button
            type="button"
            onClick={() => {
              setSelectedMonth('all');
              setActiveNodeId(null);
              setHoveredNodeId(null);
            }}
            aria-pressed={selectedMonth === 'all'}
            className={`min-h-[44px] sm:min-h-[32px] px-3 py-1 rounded-xl text-xs font-extrabold font-display-num tabular-nums whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selectedMonth === 'all'
                ? 'bg-[#79C70D] text-[#0E2A12]'
                : 'glass-row text-[#4D6250] dark:text-[#B5CEBC] hover:text-[#0E2A12] dark:hover:text-[#FBF6EA]'
            }`}
          >
            Todos ({outflowTransactions.length})
          </button>

          {availableMonths.map((m) => {
            const active = selectedMonth === m.monthKey;
            return (
              <button
                key={m.monthKey}
                type="button"
                onClick={() => {
                  setSelectedMonth(active ? 'all' : m.monthKey);
                  setActiveNodeId(null);
                  setHoveredNodeId(null);
                }}
                aria-pressed={active}
                className={`min-h-[44px] sm:min-h-[32px] px-3 py-1 rounded-xl text-xs font-extrabold font-display-num tabular-nums whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#79C70D] text-[#0E2A12]'
                    : 'glass-row text-[#4D6250] dark:text-[#B5CEBC] hover:text-[#0E2A12] dark:hover:text-[#FBF6EA]'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        {/* Category filter row */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#4D6250] dark:text-[#B5CEBC] shrink-0 mr-1">
            <Filter className="w-3.5 h-3.5 text-[#0E4D2A] dark:text-[#79C70D]" />
            Grupo
          </span>

          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setActiveNodeId(null);
              setHoveredNodeId(null);
            }}
            aria-pressed={selectedCategory === 'all'}
            className={`min-h-[44px] sm:min-h-[32px] px-3 py-1 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-[#79C70D] text-[#0E2A12]'
                : 'glass-row text-[#4D6250] dark:text-[#B5CEBC] hover:text-[#0E2A12] dark:hover:text-[#FBF6EA]'
            }`}
          >
            Todas
          </button>

          {categorySummaries.map((cat) => {
            const active = selectedCategory === cat.meta.id;
            return (
              <button
                key={cat.meta.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(active ? 'all' : cat.meta.id);
                  setActiveNodeId(null);
                  setHoveredNodeId(null);
                }}
                aria-pressed={active}
                className={`min-h-[44px] sm:min-h-[32px] px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#79C70D] text-[#0E2A12]'
                    : 'glass-row text-[#0E2A12] dark:text-[#FBF6EA]'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-xs shrink-0"
                  style={{
                    backgroundColor: active
                      ? '#0E2A12'
                      : isDark
                        ? cat.meta.fillDark
                        : cat.meta.fill,
                  }}
                />
                <span>{cat.meta.shortLabel}</span>
                <span
                  className={`font-display-num tabular-nums text-[10px] font-bold ${
                    active ? 'text-[#0E2A12]' : 'text-[#4D6250] dark:text-[#B5CEBC]'
                  }`}
                >
                  {cat.pct.toFixed(0)}%
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* MAIN GRID: D3 CANVAS (8 COLS) + HIERARCHICAL INSPECTOR (4 COLS) */}
      <div className="mt-5 grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* LEFT 8 COLS: RESPONSIVE D3 SVG CANVAS */}
        <div
          ref={canvasContainerRef}
          className="xl:col-span-8 relative rounded-2xl glass-row p-3 sm:p-4 flex flex-col justify-between overflow-hidden min-h-[300px] sm:min-h-[360px]"
        >
          {filteredTxs.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4 space-y-3">
              <p className="text-lg font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                Nenhum gasto encontrado neste filtro
              </p>
              <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] max-w-sm">
                Ajuste o mês ou restaure todas as categorias para visualizar o mapa D3 completo.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-2xl bg-[#79C70D] hover:bg-[#6FB70B] text-[#0E2A12] text-xs font-extrabold cursor-pointer"
              >
                Restaurar filtros
              </button>
            </div>
          ) : (
            <motion.svg
              ref={svgRef}
              key={`${layoutMode}-${selectedMonth}-${selectedCategory}`}
              initial={{ opacity: 0.35, scale: 0.99 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
              width={canvasSize.width}
              height={canvasSize.height}
              viewBox={`0 0 ${canvasSize.width} ${canvasSize.height}`}
              role="img"
              aria-label={`Visualização D3 em ${
                layoutMode === 'treemap' ? 'treemap' : 'empacotamento circular'
              } de gastos por categoria`}
              className="w-full h-auto select-none overflow-visible"
            >
              {layoutMode === 'treemap' ? (
                <g data-testid="d3-treemap-layer">
                  {/* Level 1: Category group enclosures */}
                  {treemapNodes.groups.map((group) => {
                    const catKey = group.data.categoryKey || 'outros';
                    const meta = CATEGORY_CATALOG[catKey];
                    const w = Math.max(0, group.x1 - group.x0);
                    const h = Math.max(0, group.y1 - group.y0);
                    const isSelected = activeNodeId === group.data.id;
                    const groupFill = isDark ? meta.surfaceTintDark : meta.surfaceTint;
                    const strokeColor = isDark ? meta.fillDark : meta.fill;

                    return (
                      <g
                        key={group.data.id}
                        onClick={(e) => {
                          setActiveNodeId((prev) =>
                            prev === group.data.id ? null : group.data.id
                          );
                          setHoveredNodeId(group.data.id);
                          updateTooltipFromEvent(e.clientX, e.clientY);
                        }}
                        onMouseEnter={(e) => {
                          setHoveredNodeId(group.data.id);
                          updateTooltipFromEvent(e.clientX, e.clientY);
                        }}
                        onMouseMove={(e) => updateTooltipFromEvent(e.clientX, e.clientY)}
                        onMouseLeave={() => {
                          setHoveredNodeId(null);
                          setTooltipPos(null);
                        }}
                        className="cursor-pointer"
                      >
                        <rect
                          x={group.x0}
                          y={group.y0}
                          width={w}
                          height={h}
                          rx={8}
                          fill={groupFill}
                          stroke={strokeColor}
                          strokeOpacity={isSelected ? 0.95 : 0.45}
                          strokeWidth={isSelected ? 2 : 1.2}
                        />
                        {w >= 88 && h >= 44 && (
                          <text
                            x={group.x0 + 8}
                            y={group.y0 + 18}
                            fontSize="11"
                            fontWeight="700"
                            fill={isDark ? '#F2F6F0' : '#0B130F'}
                            className="font-editorial pointer-events-none"
                          >
                            {w > 170 ? meta.label : meta.shortLabel}
                          </text>
                        )}
                        {w >= 170 && h >= 44 && (
                          <text
                            x={group.x1 - 8}
                            y={group.y0 + 18}
                            textAnchor="end"
                            fontSize="10.5"
                            fontWeight="700"
                            fill={isDark ? '#8B9B8E' : '#5F5D4D'}
                            className="font-display-num tabular-nums pointer-events-none"
                          >
                            R$ {formatBRL(group.value || 0)}
                          </text>
                        )}
                      </g>
                    );
                  })}

                  {/* Level 2: Merchant leaf tiles inside categories */}
                  {treemapNodes.leaves.map((leaf) => {
                    const catKey = leaf.data.categoryKey || 'outros';
                    const meta = CATEGORY_CATALOG[catKey];
                    const w = Math.max(0, leaf.x1 - leaf.x0);
                    const h = Math.max(0, leaf.y1 - leaf.y0);
                    const isFocused =
                      hoveredNodeId === leaf.data.id || activeNodeId === leaf.data.id;
                    const fillBase = isDark ? meta.fillDark : meta.fill;
                    const textFill = isDark ? meta.textOnFillDark : meta.textOnFill;
                    const showName = w >= 64 && h >= 32;
                    const showAmount = w >= 72 && h >= 48;

                    return (
                      <g
                        key={leaf.data.id}
                        data-testid="d3-treemap-leaf"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveNodeId((prev) =>
                            prev === leaf.data.id ? null : leaf.data.id
                          );
                          setHoveredNodeId(leaf.data.id);
                          updateTooltipFromEvent(e.clientX, e.clientY);
                        }}
                        onMouseEnter={(e) => {
                          setHoveredNodeId(leaf.data.id);
                          updateTooltipFromEvent(e.clientX, e.clientY);
                        }}
                        onMouseMove={(e) => updateTooltipFromEvent(e.clientX, e.clientY)}
                        onMouseLeave={() => {
                          setHoveredNodeId(null);
                          setTooltipPos(null);
                        }}
                        className="cursor-pointer"
                      >
                        <rect
                          x={leaf.x0}
                          y={leaf.y0}
                          width={w}
                          height={h}
                          rx={6}
                          fill={fillBase}
                          fillOpacity={isFocused ? 1 : 0.92}
                          stroke={isFocused ? '#79C70D' : isDark ? '#080E0A' : '#F5EFE3'}
                          strokeWidth={isFocused ? 2.4 : 1.2}
                        />
                        {showName && (
                          <text
                            x={leaf.x0 + 8}
                            y={leaf.y0 + 18}
                            fontSize="10.5"
                            fontWeight="600"
                            fill={textFill}
                            className="pointer-events-none"
                          >
                            {leaf.data.name.slice(0, Math.max(6, Math.floor((w - 14) / 6.3)))}
                          </text>
                        )}
                        {showAmount && (
                          <text
                            x={leaf.x0 + 8}
                            y={leaf.y0 + 34}
                            fontSize="10.5"
                            fontWeight="700"
                            fill={textFill}
                            fillOpacity={0.94}
                            className="font-display-num tabular-nums pointer-events-none"
                          >
                            R$ {formatBRL(leaf.value || 0)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              ) : (
                <g data-testid="d3-pack-layer" transform="translate(0, 14)">
                  {/* Level 1: Outer category cluster circles */}
                  {packNodes.groups.map((group) => {
                    const catKey = group.data.categoryKey || 'outros';
                    const meta = CATEGORY_CATALOG[catKey];
                    const isFocused =
                      hoveredNodeId === group.data.id || activeNodeId === group.data.id;
                    const strokeColor = isDark ? meta.fillDark : meta.fill;
                    const fillColor = isDark ? meta.surfaceTintDark : meta.surfaceTint;

                    return (
                      <g
                        key={group.data.id}
                        onClick={(e) => {
                          setActiveNodeId((prev) =>
                            prev === group.data.id ? null : group.data.id
                          );
                          setHoveredNodeId(group.data.id);
                          updateTooltipFromEvent(e.clientX, e.clientY);
                        }}
                        onMouseEnter={(e) => {
                          setHoveredNodeId(group.data.id);
                          updateTooltipFromEvent(e.clientX, e.clientY);
                        }}
                        onMouseMove={(e) => updateTooltipFromEvent(e.clientX, e.clientY)}
                        onMouseLeave={() => {
                          setHoveredNodeId(null);
                          setTooltipPos(null);
                        }}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={group.x}
                          cy={group.y}
                          r={Math.max(0, group.r)}
                          fill={fillColor}
                          stroke={strokeColor}
                          strokeOpacity={isFocused ? 0.95 : 0.55}
                          strokeWidth={isFocused ? 2.2 : 1.4}
                        />
                        {group.r >= 36 && (
                          <text
                            x={group.x}
                            y={Math.max(0, group.y - group.r - 5)}
                            textAnchor="middle"
                            fontSize="10.5"
                            fontWeight="700"
                            fill={isDark ? '#F2F6F0' : '#0B130F'}
                            stroke={isDark ? '#080E0A' : '#F5EFE3'}
                            strokeWidth={3}
                            paintOrder="stroke"
                            className="font-editorial pointer-events-none"
                          >
                            {meta.shortLabel}
                          </text>
                        )}
                      </g>
                    );
                  })}

                  {/* Level 2: Merchant packed bubbles */}
                  {packNodes.leaves.map((leaf) => {
                    const catKey = leaf.data.categoryKey || 'outros';
                    const meta = CATEGORY_CATALOG[catKey];
                    const isFocused =
                      hoveredNodeId === leaf.data.id || activeNodeId === leaf.data.id;
                    const fillColor = isDark ? meta.fillDark : meta.fill;
                    const textFill = isDark ? meta.textOnFillDark : meta.textOnFill;
                    const showLabel = leaf.r >= 26;
                    const showAmount = leaf.r >= 34;

                    return (
                      <g
                        key={leaf.data.id}
                        data-testid="d3-pack-leaf"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveNodeId((prev) =>
                            prev === leaf.data.id ? null : leaf.data.id
                          );
                          setHoveredNodeId(leaf.data.id);
                          updateTooltipFromEvent(e.clientX, e.clientY);
                        }}
                        onMouseEnter={(e) => {
                          setHoveredNodeId(leaf.data.id);
                          updateTooltipFromEvent(e.clientX, e.clientY);
                        }}
                        onMouseMove={(e) => updateTooltipFromEvent(e.clientX, e.clientY)}
                        onMouseLeave={() => {
                          setHoveredNodeId(null);
                          setTooltipPos(null);
                        }}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={leaf.x}
                          cy={leaf.y}
                          r={Math.max(2, leaf.r)}
                          fill={fillColor}
                          fillOpacity={isFocused ? 1 : 0.92}
                          stroke={isFocused ? '#79C70D' : isDark ? '#080E0A' : '#F5EFE3'}
                          strokeWidth={isFocused ? 2.5 : 1.2}
                        />
                        {showLabel && (
                          <text
                            x={leaf.x}
                            y={showAmount ? leaf.y - 3 : leaf.y + 3}
                            textAnchor="middle"
                            fontSize={leaf.r >= 44 ? '10.5' : '9.5'}
                            fontWeight="600"
                            fill={textFill}
                            className="pointer-events-none"
                          >
                            {leaf.data.name.slice(0, Math.max(5, Math.floor(leaf.r / 4.3)))}
                          </text>
                        )}
                        {showAmount && (
                          <text
                            x={leaf.x}
                            y={leaf.y + 12}
                            textAnchor="middle"
                            fontSize="9.5"
                            fontWeight="700"
                            fill={textFill}
                            fillOpacity={0.94}
                            className="font-display-num tabular-nums pointer-events-none"
                          >
                            R$ {Math.round(leaf.value || 0)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              )}
            </motion.svg>
          )}

          {hoveredNodeId && tooltipPos && inspectedInfo && (
            <div
              role="status"
              style={{ left: tooltipPos.x, top: tooltipPos.y }}
              className="absolute z-20 pointer-events-none max-w-[225px] px-3.5 py-2.5 rounded-2xl bg-[#08331B]/95 dark:bg-[#FFFCF5]/95 text-[#FBF6EA] dark:text-[#0E2A12] shadow-xl backdrop-blur-md space-y-1 text-xs"
            >
              <div className="flex items-center gap-1.5 font-extrabold leading-tight">
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: isDark ? inspectedInfo.catMeta.fillDark : inspectedInfo.catMeta.fill }}
                />
                <span>{inspectedInfo.title}</span>
              </div>
              <div className="text-[11px] opacity-80">
                {inspectedInfo.catMeta.shortLabel} · {activePeriodLabel}
              </div>
              <div className="font-display-num font-extrabold text-sm text-[#79C70D] dark:text-[#0E4D2A] tabular-nums">
                R$ {formatBRL(inspectedInfo.value)}{' '}
                <span className="text-[11px] font-semibold opacity-85">
                  ({inspectedInfo.sharePct}% · {inspectedInfo.txCount}x)
                </span>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT 4 COLS: LIVE INSPECTOR & TOP LAUNCHES */}
        <aside
          aria-label="Detalhes do filtro e categoria selecionada"
          className="xl:col-span-4 rounded-2xl glass-row p-5 flex flex-col justify-between gap-4"
        >
          <div>
            <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-[#0E2A12]/8 dark:border-[#FBF6EA]/10">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#4D6250] dark:text-[#B5CEBC]">
                  Total no recorte ativo
                </div>
                <div className="mt-1.5 font-display-num text-2xl sm:text-3xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] leading-none tabular-nums">
                  <NumberTicker
                    value={filteredTotal}
                    prefix="R$ "
                    centsClassName="text-[0.58em] font-medium opacity-60"
                  />
                </div>
              </div>
              <span className="text-[11px] font-display-num tabular-nums font-bold text-[#4D6250] dark:text-[#B5CEBC] shrink-0">
                {selectedMonth === 'all' ? 'Histórico' : formatMonthChip(selectedMonth)}
              </span>
            </div>

            {inspectedInfo ? (
              <div className="mt-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#4D6250] dark:text-[#B5CEBC]">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{
                          backgroundColor: isDark
                            ? inspectedInfo.catMeta.fillDark
                            : inspectedInfo.catMeta.fill,
                        }}
                      />
                      <span>
                        {inspectedInfo.depthType === 'merchant'
                          ? `${inspectedInfo.catMeta.shortLabel} · Estabelecimento`
                          : 'Categoria em foco'}
                      </span>
                    </div>
                    <h3 className="text-lg font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] mt-0.5 leading-snug">
                      {inspectedInfo.title}
                    </h3>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-display-num text-lg font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] tabular-nums">
                      R$ {formatBRL(inspectedInfo.value)}
                    </div>
                    <div className="font-display-num tabular-nums text-[11px] font-bold text-[#0E4D2A] dark:text-[#79C70D]">
                      {inspectedInfo.sharePct.toFixed(1).replace('.', ',')}% do recorte
                    </div>
                  </div>
                </div>

                {/* Top matching transactions inside selected/hovered D3 node */}
                <div className="pt-2.5 border-t border-[#0E2A12]/8 dark:border-[#FBF6EA]/10">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#4D6250] dark:text-[#B5CEBC] mb-2">
                    <span className="font-display-num tabular-nums">
                      Principais lançamentos ({inspectedInfo.txCount})
                    </span>
                    {selectedCategory !== inspectedInfo.catMeta.id && (
                      <button
                        type="button"
                        onClick={() => setSelectedCategory(inspectedInfo.catMeta.id)}
                        className="min-h-[44px] sm:min-h-0 px-2 sm:px-0 text-[#0E4D2A] dark:text-[#79C70D] hover:underline inline-flex items-center gap-0.5 cursor-pointer font-bold"
                      >
                        <span>Isolar</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <ul className="divide-y divide-[#0E2A12]/8 dark:divide-[#FBF6EA]/10 text-xs">
                    {inspectedInfo.sampleTxs.map((tx) => (
                      <li
                        key={tx.id}
                        className="py-2 flex items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[#0E2A12] dark:text-[#FBF6EA]">
                            {cleanTxDescription(tx.description)}
                          </div>
                          <div className="text-[10px] font-display-num tabular-nums text-[#4D6250] dark:text-[#B5CEBC]">
                            {tx.date} · {tx.accountName}
                          </div>
                        </div>
                        <span className="font-display-num tabular-nums font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] whitespace-nowrap shrink-0">
                          R$ {formatBRL(Math.abs(tx.amount))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-xs text-[#4D6250] dark:text-[#B5CEBC]">
                Passe o mouse ou toque em qualquer bloco ou círculo para detalhar os lançamentos.
              </p>
            )}
          </div>

          {/* Quick Category Ranking Bar */}
          {categorySummaries.length > 0 && (
            <div className="pt-3 border-t border-[#0E2A12]/8 dark:border-[#FBF6EA]/10 space-y-2">
              <div className="text-[11px] font-semibold text-[#4D6250] dark:text-[#B5CEBC]">
                Peso por categoria ({selectedMonth === 'all' ? 'Todos' : formatMonthChip(selectedMonth)})
              </div>
              <div className="h-2.5 w-full rounded-lg overflow-hidden flex bg-[#0E2A12]/10 dark:bg-[#FBF6EA]/12">
                {categorySummaries.map((cat) => (
                  <button
                    key={cat.meta.id}
                    type="button"
                    onClick={() =>
                      setSelectedCategory((prev) =>
                        prev === cat.meta.id ? 'all' : cat.meta.id
                      )
                    }
                    title={`${cat.meta.label}: R$ ${formatBRL(cat.amount)} (${cat.pct}%)`}
                    style={{
                      width: `${Math.max(4, cat.pct)}%`,
                      backgroundColor: isDark ? cat.meta.fillDark : cat.meta.fill,
                      opacity:
                        selectedCategory === 'all' || selectedCategory === cat.meta.id ? 1 : 0.25,
                    }}
                    className="h-full transition-opacity cursor-pointer"
                  />
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </SpotlightBento>
  );
}
