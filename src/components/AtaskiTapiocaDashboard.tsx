import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  RefreshCw,
  Link2,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Unlink,
  ArrowUpRight,
  ArrowDownLeft,
  CreditCard,
  Building2,
  Target,
  Users,
  BarChart3,
  SlidersHorizontal,
  Bot,
  Check,
  Receipt,
  ArrowLeftRight,
  Bell,
  Settings2,
  Share2,
} from 'lucide-react';
import {
  formatBRL,
  cleanTxDescription,
  isIncomeTransaction,
  type BillItem,
  type CoupleProfile,
} from '../utils/financeMath';
import type { PluggyConnectionSlot } from './CardsPluggyView';
import type { TransactionRecord } from './CashFlowReportsView';
import type { SavingsGoalRecord } from './SavingsGoalsView';
import { NumberTicker, EDITORIAL_EASE } from './MotionPrimitives';
import {
  SectionEyebrow,
  BankEmblem,
  EmptyStateVaultIllustration,
} from './BrandAssets';

export type DashboardSectionId =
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

interface AtaskiTapiocaDashboardProps {
  profile: CoupleProfile;
  accountSlots: PluggyConnectionSlot[];
  connectedSlots: PluggyConnectionSlot[];
  bills: BillItem[];
  savingsGoals: SavingsGoalRecord[];
  allRealTransactions: TransactionRecord[];
  totalConsolidatedBalance: number;
  totalCheckingBalance: number;
  totalInvestedBalance: number;
  hasAnyPartialRead?: boolean;
  hasRealInvestmentsData?: boolean;
  monthlyCashSummary: { inflows: number; outflows: number };
  syncTimeLabel: string;
  fullSyncTimestampLabel: string;
  latestSyncIso: string | null;
  pluggyCredentialsActive: boolean;
  pluggyCredentialsInvalid: boolean;
  showMissingCredHint: boolean;
  syncingTarget: 'all' | 'user' | 'partner' | null;
  rateLimited409At: string | null;
  openingConnectSlot: 'user' | 'partner' | null;
  disconnectingSlot: 'user' | 'partner' | null;
  mascotJumpKey: number;
  isSuccessJump: boolean;
  closingSummary: {
    label: string;
    text: string;
    amount: number;
    targetSection: DashboardSectionId;
    actionLabel: string;
  } | null;
  onNavigateSection: (sec: DashboardSectionId) => void;
  onOpenCopilot: () => void;
  onOpenConnect: (slot: 'user' | 'partner', updateItemId?: string | null) => void;
  onManualSync: (target: 'all' | 'user' | 'partner') => void;
  onLinkUuid: (e: React.FormEvent, slot: 'user' | 'partner') => void;
  uuidInput: string;
  onUuidInputChange: (val: string) => void;
  expandedManageSlot: 'user' | 'partner' | null;
  onToggleManageSlot: (slot: 'user' | 'partner' | null) => void;
  onDisconnectSlot: (slot: 'user' | 'partner') => void;
  formatShortDate: (d: string) => string;
  formatPtBrTimeOnly: (iso: string | null | undefined) => string;
  formatPtBrTimestamp: (iso: string | null | undefined) => string;
}

const TOOL_SHORTCUTS: ReadonlyArray<{
  id: DashboardSectionId | 'copilot';
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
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

function buildSmoothWavePath(points: Array<{ x: number; y: number }>, baselineY: number): {
  line: string;
  area: string;
} {
  if (points.length === 0) {
    return { line: '', area: '' };
  }
  if (points.length === 1) {
    const p = points[0];
    return {
      line: `M ${p.x} ${p.y} L ${p.x + 1} ${p.y}`,
      area: `M ${p.x} ${baselineY} L ${p.x} ${p.y} L ${p.x + 1} ${p.y} L ${p.x + 1} ${baselineY} Z`,
    };
  }
  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = ((p0.x + p1.x) / 2).toFixed(2);
    d += ` C ${cx} ${p0.y.toFixed(2)}, ${cx} ${p1.y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  }
  const last = points[points.length - 1];
  const area = `${d} L ${last.x.toFixed(2)} ${baselineY.toFixed(2)} L ${points[0].x.toFixed(2)} ${baselineY.toFixed(2)} Z`;
  return { line: d, area };
}

export function AtaskiTapiocaDashboard({
  profile,
  accountSlots,
  connectedSlots,
  bills,
  savingsGoals,
  allRealTransactions,
  totalConsolidatedBalance,
  totalCheckingBalance,
  totalInvestedBalance,
  hasAnyPartialRead = false,
  hasRealInvestmentsData = false,
  monthlyCashSummary,
  syncTimeLabel,
  fullSyncTimestampLabel,
  latestSyncIso,
  pluggyCredentialsActive,
  pluggyCredentialsInvalid,
  showMissingCredHint,
  syncingTarget,
  rateLimited409At,
  openingConnectSlot,
  disconnectingSlot,
  mascotJumpKey,
  isSuccessJump,
  closingSummary,
  onNavigateSection,
  onOpenCopilot,
  onOpenConnect,
  onManualSync,
  onLinkUuid,
  uuidInput,
  onUuidInputChange,
  expandedManageSlot,
  onToggleManageSlot,
  onDisconnectSlot,
  formatShortDate,
  formatPtBrTimeOnly,
  formatPtBrTimestamp,
}: AtaskiTapiocaDashboardProps) {
  const [waveRange, setWaveRange] = useState<'7d' | '30d'>('7d');
  const [hoveredWaveIdx, setHoveredWaveIdx] = useState<number | null>(null);
  const [rightTab, setRightTab] = useState<'extrato' | 'agenda'>('extrato');
  const [selectedDayNum, setSelectedDayNum] = useState<number>(() => new Date().getDate());

  const firstName = (profile.displayName || 'Alan').split(' ')[0];
  const partnerFirstName = (profile.partnerName || 'Larissa').split(' ')[0];
  const alanSlot = accountSlots.find((s) => s.slot === 'user');
  const larissaSlot = accountSlots.find((s) => s.slot === 'partner');

  // Real Pluggy wave buckets (7d or 30d)
  const waveData = useMemo(() => {
    const bucketCount = waveRange === '7d' ? 7 : 6;
    const weekdayShort = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];

    if (allRealTransactions.length === 0) {
      return [];
    }

    const latestDate = new Date(`${allRealTransactions[0].date.slice(0, 10)}T12:00:00`);
    const anchor = Number.isNaN(latestDate.getTime()) ? new Date() : latestDate;
    const stepDays = waveRange === '7d' ? 1 : 5;

    const buckets = Array.from({ length: bucketCount }, (_, i) => {
      const offsetDays = (bucketCount - 1 - i) * stepDays;
      const d = new Date(anchor);
      d.setDate(anchor.getDate() - offsetDays);
      const isoPrefix = d.toISOString().slice(0, 10);
      const label =
        waveRange === '7d'
          ? weekdayShort[d.getDay()]
          : `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      return {
        label,
        startMs: d.getTime() - (stepDays - 1) * 86_400_000,
        endMs: d.getTime() + 86_400_000,
        isoPrefix,
        net: 0,
        inflow: 0,
        outflow: 0,
      };
    });

    for (const tx of allRealTransactions) {
      const txIso = tx.date.slice(0, 10);
      const txMs = new Date(`${txIso}T12:00:00`).getTime();
      if (Number.isNaN(txMs)) continue;
      const isCredit = tx.type === 'CREDIT' || isIncomeTransaction(tx);
      const val = Math.abs(Number(tx.amount || 0));

      for (const b of buckets) {
        const match =
          waveRange === '7d' ? txIso === b.isoPrefix : txMs >= b.startMs && txMs < b.endMs;
        if (match) {
          if (isCredit) b.inflow += val;
          else b.outflow += val;
          b.net = Math.max(b.inflow, b.outflow);
          break;
        }
      }
    }

    return buckets;
  }, [allRealTransactions, waveRange]);

  const waveGeometry = useMemo(() => {
    const W = 360;
    const H = 128;
    const padX = 18;
    const padTop = 26;
    const baselineY = H - 14;

    if (waveData.length === 0) return null;

    const maxVal = Math.max(100, ...waveData.map((b) => Math.max(b.inflow, b.outflow)));
    const xFor = (i: number) =>
      waveData.length === 1
        ? W / 2
        : padX + (i / (waveData.length - 1)) * (W - padX * 2);
    const yFor = (val: number) => baselineY - (val / maxVal) * (baselineY - padTop);

    const mainPts = waveData.map((b, i) => ({
      x: xFor(i),
      y: yFor(Math.max(b.inflow, b.outflow)),
    }));

    let peakIdx = 0;
    let peakVal = -1;
    waveData.forEach((b, i) => {
      const top = Math.max(b.inflow, b.outflow);
      if (top >= peakVal) {
        peakVal = top;
        peakIdx = i;
      }
    });

    const activeIdx =
      hoveredWaveIdx !== null && hoveredWaveIdx < waveData.length
        ? hoveredWaveIdx
        : peakIdx;

    return {
      W,
      H,
      baselineY,
      mainPts,
      mainPath: buildSmoothWavePath(mainPts, baselineY),
      activeIdx,
    };
  }, [waveData, hoveredWaveIdx]);

  const progressMetrics = useMemo(() => {
    const totalBills = bills.length;
    const paidBills = bills.filter((b) => b.isPaid).length;
    const paidPct = totalBills > 0 ? Math.round((paidBills / totalBills) * 100) : 0;

    const totalGoalTarget = savingsGoals.reduce((acc, g) => acc + Math.max(0, g.targetAmount), 0);
    const totalGoalCurrent = savingsGoals.reduce((acc, g) => acc + Math.max(0, g.currentAmount), 0);
    const goalPct =
      totalGoalTarget > 0
        ? Math.min(100, Math.round((totalGoalCurrent / totalGoalTarget) * 100))
        : 0;

    return {
      paidBills,
      totalBills,
      paidPct,
      goalPct,
      totalGoalCurrent,
      totalGoalTarget,
    };
  }, [bills, savingsGoals]);

  const scheduleStrip = useMemo(() => {
    const today = new Date();
    const monthLabel = today
      .toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
      .toUpperCase();
    const dayLetters = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
    const billDueDays = new Set(bills.map((b) => b.dueDay));
    const txDays = new Set(
      allRealTransactions
        .map((t) => Number(t.date.slice(8, 10)))
        .filter((n) => !Number.isNaN(n))
    );

    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() - 3 + i);
      const dayNum = d.getDate();
      return {
        key: d.toISOString().slice(0, 10),
        letter: dayLetters[d.getDay()],
        dayNum,
        hasBill: billDueDays.has(dayNum),
        hasTx: txDays.has(dayNum),
        isToday: i === 3,
      };
    });

    return { monthLabel, days };
  }, [bills, allRealTransactions]);

  const dashboardTopTransactions = useMemo(
    () => allRealTransactions.slice(0, 5),
    [allRealTransactions]
  );

  const upcomingBillsForDay = useMemo(() => {
    const exactDay = bills.filter((b) => b.dueDay === selectedDayNum);
    if (exactDay.length > 0) return exactDay;
    return bills
      .filter((b) => !b.isPaid)
      .sort((a, b) => a.dueDay - b.dueDay)
      .slice(0, 5);
  }, [bills, selectedDayNum]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
      {/* =====================================================================
          COLUNA 1 (ESQUERDA · ESTILO TELA 1 "STATS" DO MODELO ANEXADO)
          Card Lime Vibrante com Saldo + Curva + 2 Subcards Glass Brancos/Creme
         ===================================================================== */}
      <div className="lg:col-span-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div className="space-y-1 min-w-0">
            <SectionEyebrow code="01" label="VISÃO GERAL" />
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-[#0E2A12] dark:text-[#FBF6EA]">
              Saldo &amp; Fluxo
            </h1>
          </div>

          {!pluggyCredentialsActive ? (
            <button
              type="button"
              onClick={() => onOpenConnect('user')}
              className="min-h-[44px] px-4 sm:px-5 rounded-2xl bg-[#79C70D] hover:bg-[#6FB70B] xbox-tile text-[#0E2A12] text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer shrink-0"
            >
              <Link2 className="w-4 h-4" strokeWidth={2.2} />
              <span>Conectar Pluggy</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onManualSync('all')}
              disabled={syncingTarget !== null || Boolean(rateLimited409At)}
              title={
                rateLimited409At
                  ? `Já atualizado recentemente — último sync em ${rateLimited409At}`
                  : 'Atualizar dados via Open Finance'
              }
              className="min-h-[44px] px-4 sm:px-5 rounded-2xl bg-[#79C70D] hover:bg-[#6FB70B] xbox-tile disabled:opacity-60 text-[#0E2A12] text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer shrink-0"
            >
              <RefreshCw
                className={`w-4 h-4 ${syncingTarget !== null ? 'animate-spin' : ''}`}
                strokeWidth={2.3}
              />
              <span>
                {syncingTarget !== null
                  ? 'Sincronizando…'
                  : rateLimited409At
                    ? `Atualizado (${rateLimited409At})`
                    : 'Atualizar agora'}
              </span>
            </button>
          )}
        </div>

        {/* HERO LIME CARD (Apple bold typography + clean borderless surface) */}
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{
            opacity: 1,
            y: 0,
            transition: { duration: 0.28, ease: EDITORIAL_EASE },
          }}
          className="relative overflow-hidden rounded-[28px] sm:rounded-[30px] bg-[#79C70D] text-[#0E2A12] p-5 sm:p-7 shadow-[0_18px_40px_-18px_rgba(121,199,13,0.55)] space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              <div className="text-xs font-bold tracking-[-0.01em] text-[#0E2A12]/75">
                Saldo total consolidado
              </div>
              <div className="text-[clamp(28px,7vw,44px)] font-extrabold tracking-[-0.04em] leading-none font-display-num tabular-nums break-words text-[#0E2A12]">
                <NumberTicker value={totalConsolidatedBalance} prefix="R$" />
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 pt-1 text-xs text-[#0E2A12]/80">
                <span className="inline-flex items-center gap-1 font-medium">
                  <span>Em conta:</span>
                  <strong className="font-extrabold font-mono-num text-[#0E2A12]">
                    R$ {formatBRL(totalCheckingBalance)}
                  </strong>
                </span>
                <span className="text-[#0E2A12]/35" aria-hidden="true">·</span>
                {hasRealInvestmentsData || totalInvestedBalance > 0 ? (
                  <span className="inline-flex items-center gap-1 font-medium">
                    <span>Investido:</span>
                    <strong className="font-extrabold font-mono-num text-[#0E2A12]">
                      R$ {formatBRL(totalInvestedBalance)}
                    </strong>
                  </span>
                ) : (
                  <span className="font-medium text-[#0E2A12]/70">
                    Sem investimentos via Open Finance
                  </span>
                )}
              </div>
              {hasAnyPartialRead && (
                <div className="text-[11px] font-semibold text-[#0E2A12]/75 pt-0.5">
                  Leitura parcial da API — último valor conhecido preservado
                </div>
              )}
            </div>

            <div
              role="group"
              aria-label="Período da curva"
              className="inline-flex items-center self-start rounded-xl bg-[#0E2A12]/10 p-0.5 shrink-0"
            >
              <button
                type="button"
                onClick={() => {
                  setWaveRange('7d');
                  setHoveredWaveIdx(null);
                }}
                className={`min-h-[38px] sm:min-h-[30px] px-3 sm:px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  waveRange === '7d'
                    ? 'bg-[#0E2A12] text-[#FBF6EA]'
                    : 'text-[#0E2A12]/80 hover:text-[#0E2A12]'
                }`}
              >
                7 dias
              </button>
              <button
                type="button"
                onClick={() => {
                  setWaveRange('30d');
                  setHoveredWaveIdx(null);
                }}
                className={`min-h-[38px] sm:min-h-[30px] px-3 sm:px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  waveRange === '30d'
                    ? 'bg-[#0E2A12] text-[#FBF6EA]'
                    : 'text-[#0E2A12]/80 hover:text-[#0E2A12]'
                }`}
              >
                30 dias
              </button>
            </div>
          </div>

          {/* Wave chart with hover/touch interactive tooltip */}
          {waveGeometry && waveData.length > 0 ? (
            <div className="space-y-1.5 pt-1 relative">
              {hoveredWaveIdx !== null && waveGeometry.mainPts[hoveredWaveIdx] && (
                <div
                  role="status"
                  className="absolute pointer-events-none transition-all duration-150 -translate-x-1/2 -top-4 flex flex-col items-center z-10"
                  style={{
                    left: `${Math.min(78, Math.max(22, (waveGeometry.mainPts[hoveredWaveIdx].x / waveGeometry.W) * 100))}%`,
                  }}
                >
                  <div className="px-3 py-1.5 rounded-xl bg-[#0E2A12] text-[#FBF6EA] text-[10px] font-bold font-mono-num whitespace-nowrap shadow-lg flex items-center gap-2">
                    <span>{waveData[hoveredWaveIdx].label}</span>
                    {waveData[hoveredWaveIdx].inflow > 0 && (
                      <span className="text-[#79C70D]">
                        +R$ {formatBRL(waveData[hoveredWaveIdx].inflow)}
                      </span>
                    )}
                    {waveData[hoveredWaveIdx].outflow > 0 && (
                      <span className="text-[#F9735B]">
                        −R$ {formatBRL(waveData[hoveredWaveIdx].outflow)}
                      </span>
                    )}
                    {waveData[hoveredWaveIdx].inflow === 0 && waveData[hoveredWaveIdx].outflow === 0 && (
                      <span className="opacity-75">Sem mov.</span>
                    )}
                  </div>
                </div>
              )}

              <svg
                viewBox={`0 0 ${waveGeometry.W} ${waveGeometry.H}`}
                className="w-full h-28 overflow-visible touch-none cursor-crosshair"
                role="img"
                aria-label="Curva de movimentação real Pluggy"
                onPointerDown={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relX = ((e.clientX - rect.left) / rect.width) * waveGeometry.W;
                  let closestIdx = 0;
                  let minDist = Infinity;
                  waveGeometry.mainPts.forEach((pt, idx) => {
                    const dist = Math.abs(pt.x - relX);
                    if (dist < minDist) {
                      minDist = dist;
                      closestIdx = idx;
                    }
                  });
                  setHoveredWaveIdx(closestIdx);
                }}
                onPointerMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relX = ((e.clientX - rect.left) / rect.width) * waveGeometry.W;
                  let closestIdx = 0;
                  let minDist = Infinity;
                  waveGeometry.mainPts.forEach((pt, idx) => {
                    const dist = Math.abs(pt.x - relX);
                    if (dist < minDist) {
                      minDist = dist;
                      closestIdx = idx;
                    }
                  });
                  setHoveredWaveIdx(closestIdx);
                }}
                onPointerLeave={() => setHoveredWaveIdx(null)}
              >
                <path
                  d={waveGeometry.mainPath.line}
                  fill="none"
                  stroke="#0E2A12"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                {hoveredWaveIdx !== null && waveGeometry.mainPts[hoveredWaveIdx] && (
                  <>
                    <line
                      x1={waveGeometry.mainPts[hoveredWaveIdx].x}
                      y1={waveGeometry.mainPts[hoveredWaveIdx].y}
                      x2={waveGeometry.mainPts[hoveredWaveIdx].x}
                      y2={waveGeometry.baselineY}
                      stroke="#0E2A12"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                      opacity="0.35"
                    />
                    <circle
                      cx={waveGeometry.mainPts[hoveredWaveIdx].x}
                      cy={waveGeometry.mainPts[hoveredWaveIdx].y}
                      r="4"
                      fill="#0E2A12"
                    />
                  </>
                )}
              </svg>

              <div className="flex items-center justify-between px-1 text-[10px] font-mono-num font-bold text-[#0E2A12]/65">
                {waveData.map((b, idx) => (
                  <span
                    key={b.label + idx}
                    className={hoveredWaveIdx === idx ? 'text-[#0E2A12] font-black' : ''}
                  >
                    {b.label}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="py-5 text-center text-xs font-semibold text-[#0E2A12]/80">
              Conecte uma conta Pluggy para visualizar a curva real de movimentações.
            </div>
          )}

          {/* Entradas & Saídas: sem borda, sem ícone em círculo, sem card dentro de card */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 pt-1">
            <button
              type="button"
              onClick={() => onNavigateSection('ledger')}
              className="text-left cursor-pointer min-h-[44px] py-1 px-1 -mx-1 rounded-xl bg-transparent border-0"
            >
              <div className="text-xs font-semibold text-[#0E2A12]/75">
                Entradas
              </div>
              <div className="mt-1 text-base sm:text-xl font-extrabold font-display-num tabular-nums tracking-[-0.02em] text-[#0E2A12]">
                R$ {formatBRL(monthlyCashSummary.inflows)}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateSection('cashflow')}
              className="text-left cursor-pointer min-h-[44px] py-1 px-1 -mx-1 rounded-xl bg-transparent border-0"
            >
              <div className="text-xs font-semibold text-[#0E2A12]/75">
                Saídas
              </div>
              <div className="mt-1 text-base sm:text-xl font-extrabold font-display-num tabular-nums tracking-[-0.02em] text-[#0E2A12]">
                R$ {formatBRL(monthlyCashSummary.outflows)}
              </div>
            </button>
          </div>

          {/* Último sync completo (dd/mm/aaaa às HH:MM) e Open Finance */}
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] font-medium text-[#0E2A12]/70 px-0.5 pt-1">
            <span>
              {latestSyncIso && fullSyncTimestampLabel
                ? `Último sync em ${fullSyncTimestampLabel}`
                : syncTimeLabel
                  ? `Último sync (${syncTimeLabel})`
                  : 'Aguardando primeira sincronização'}
            </span>
            <span>Open Finance · 24h</span>
          </div>

          {syncingTarget !== null && (
            <motion.div
              aria-hidden="true"
              initial={{ scaleX: 0.15 }}
              animate={{ scaleX: [0.15, 0.85, 0.45, 0.95] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: EDITORIAL_EASE }}
              style={{ transformOrigin: 'left' }}
              className="absolute bottom-0 inset-x-0 h-[3px] bg-[#0E2A12]"
            />
          )}
        </motion.section>

        {/* Clean Empty State when Pluggy credentials are absent or rejected (401) */}
        {(!pluggyCredentialsActive || showMissingCredHint) && connectedSlots.length === 0 && (
          <section className="glass-card rounded-[24px] p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <EmptyStateVaultIllustration className="w-14 h-14 shrink-0" />
              <div className="space-y-1 min-w-0">
                <h2 className="text-sm font-bold text-[#0E2A12] dark:text-[#FBF6EA]">
                  {pluggyCredentialsInvalid
                    ? 'Credenciais Pluggy recusadas (401)'
                    : 'Conectar Pluggy Open Finance'}
                </h2>
                <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] leading-relaxed">
                  {pluggyCredentialsInvalid ? (
                    <>
                      A API retornou <code className="font-mono-num">401 Unauthorized</code>. Confira{' '}
                      <code className="font-mono-num">CLIENT_ID</code> e{' '}
                      <code className="font-mono-num">CLIENT_SECRET</code> nos Secrets do servidor.
                    </>
                  ) : (
                    <>
                      Defina <code className="font-mono-num">CLIENT_ID</code> e{' '}
                      <code className="font-mono-num">CLIENT_SECRET</code> nos Secrets para conectar Alan e Larissa.
                    </>
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenConnect('user')}
              className="h-10 px-4 rounded-xl bg-[#79C70D] hover:bg-[#6FB70B] text-[#0E2A12] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Conectar</span>
            </button>
          </section>
        )}

        {/* 02 · Contas do Casal (Borderless Cards com Controles Pluggy) */}
        <section aria-labelledby="accounts-heading" className="space-y-3">
          <div id="accounts-heading" className="flex items-center justify-between gap-2 px-1">
            <SectionEyebrow code="02" label="CONTAS" />
            <button
              type="button"
              onClick={() => onNavigateSection('cards')}
              className="text-xs font-bold text-[#0E4D2A] dark:text-[#79C70D] hover:underline cursor-pointer"
            >
              Cartões &amp; Pluggy →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {accountSlots.map((slot) => {
              const isConnected = slot.status === 'connected' && Boolean(slot.itemId);
              const isThisSyncing =
                syncingTarget === slot.slot || (syncingTarget === 'all' && isConnected);
              const isOpeningThis = openingConnectSlot === slot.slot;
              const needsReconnect = Boolean(slot.needsReconnect);
              const isManageOpen = expandedManageSlot === slot.slot;
              const slotSyncFull =
                slot.lastUpdatedAt || slot.lastSyncAt
                  ? formatPtBrTimestamp(slot.lastUpdatedAt || slot.lastSyncAt)
                  : '';

              return (
                <article
                  key={slot.slot}
                  className="glass-card xbox-tile rounded-[26px] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <BankEmblem institution={slot.institutionName || slot.ownerName} />
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-[#4D6250] dark:text-[#B5CEBC]">
                          {isConnected ? slot.institutionName : 'Open Finance'}
                        </div>
                        <h3 className="text-sm font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] leading-tight">
                          {slot.ownerName}
                        </h3>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-base font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] font-display-num tabular-nums">
                        {isConnected ? (
                          <NumberTicker value={slot.totalBalance} prefix="R$" />
                        ) : (
                          <span className="text-[#4D6250]/45 dark:text-[#FBF6EA]/35">R$ —</span>
                        )}
                      </div>
                      {isConnected &&
                      slot.creditInvoiceTotal &&
                      slot.creditInvoiceTotal > 0 ? (
                        <div className="text-[11px] font-mono-num text-[#4D6250] dark:text-[#B5CEBC]">
                          Fatura R$ {formatBRL(slot.creditInvoiceTotal)}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {isConnected && needsReconnect && (
                    <div className="rounded-xl bg-[#FFB81C]/15 p-2.5 flex items-start gap-2 text-[11px]">
                      <AlertCircle className="w-3.5 h-3.5 text-[#B87D00] dark:text-[#FFB81C] shrink-0 mt-0.5" />
                      <span className="text-[#0E2A12] dark:text-[#FBF6EA]">
                        {slot.needsActionType === 'mfa'
                          ? 'Solicitou MFA. Reconecte.'
                          : 'Credenciais expiradas.'}
                      </span>
                    </div>
                  )}

                  {isConnected && !needsReconnect && (slot.statusMessage || slotSyncFull) && (
                    <div className="rounded-xl bg-[#0E4D2A]/6 dark:bg-[#79C70D]/10 p-2.5 text-[11px] text-[#0E4D2A] dark:text-[#79C70D] leading-snug space-y-0.5">
                      <div>
                        {slot.statusMessage || `Último sync em ${slotSyncFull}.`}
                      </div>
                      {slot.partialRead && (
                        <div className="text-[10px] font-semibold text-[#8A5A00] dark:text-[#FFB81C]">
                          {slot.partialReadMessage || 'Leitura parcial — último valor conhecido preservado.'}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                    {!isConnected ? (
                      <button
                        type="button"
                        onClick={() => onOpenConnect(slot.slot)}
                        disabled={isOpeningThis}
                        className="min-h-[44px] sm:min-h-[36px] px-4 sm:px-3.5 rounded-xl bg-[#79C70D] hover:bg-[#6FB70B] text-[#0E2A12] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>{isOpeningThis ? 'Abrindo…' : 'Conectar'}</span>
                      </button>
                    ) : needsReconnect ? (
                      <button
                        type="button"
                        onClick={() => onOpenConnect(slot.slot, slot.itemId)}
                        disabled={isOpeningThis}
                        className="min-h-[44px] sm:min-h-[36px] px-4 sm:px-3.5 rounded-xl bg-[#FFB81C] hover:bg-[#F2AA10] text-[#0E2A12] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>{isOpeningThis ? 'Abrindo…' : 'Reconectar'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onManualSync(slot.slot)}
                        disabled={syncingTarget !== null}
                        title={slotSyncFull ? `Último sync em ${slotSyncFull}` : 'Atualizar conta'}
                        className="min-h-[44px] sm:min-h-[36px] px-3.5 sm:px-3 rounded-xl bg-[#0E4D2A] hover:bg-[#0B3D21] dark:bg-[#79C70D] dark:hover:bg-[#6FB70B] text-[#FBF6EA] dark:text-[#0E2A12] text-xs sm:text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isThisSyncing ? 'animate-spin' : ''}`} />
                        <span>{isThisSyncing ? 'Sincronizando…' : 'Atualizar'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        onToggleManageSlot(isManageOpen ? null : slot.slot);
                        onUuidInputChange('');
                      }}
                      className="min-h-[44px] sm:min-h-[36px] px-3 rounded-xl bg-[#F2EAD7]/70 dark:bg-[#08331B]/70 text-xs sm:text-[11px] font-semibold text-[#4D6250] dark:text-[#B5CEBC] hover:text-[#0E2A12] dark:hover:text-[#FBF6EA] inline-flex items-center gap-1 cursor-pointer ml-auto"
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
                        <div className="pt-2 space-y-2.5">
                          <form
                            onSubmit={(e) => onLinkUuid(e, slot.slot)}
                            className="flex items-center gap-1.5"
                          >
                            <input
                              type="text"
                              value={uuidInput}
                              onChange={(e) => onUuidInputChange(e.target.value)}
                              placeholder="Item ID (UUID)"
                              className="flex-1 min-w-0 h-11 sm:h-9 px-3 rounded-xl bg-[#F2EAD7] dark:bg-[#08331B] text-xs sm:text-[11px] font-mono-num text-[#0E2A12] dark:text-[#FBF6EA]"
                            />
                            <button
                              type="submit"
                              disabled={syncingTarget !== null}
                              className="h-11 sm:h-9 px-3.5 rounded-xl bg-[#79C70D] hover:bg-[#6FB70B] text-[#0E2A12] text-xs sm:text-[11px] font-bold shrink-0 cursor-pointer disabled:opacity-60"
                            >
                              Salvar
                            </button>
                          </form>
                          {isConnected && (
                            <div className="flex items-center justify-between text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">
                              <span className="font-mono-num truncate pr-2">
                                {slot.itemId}
                              </span>
                              <button
                                type="button"
                                onClick={() => onDisconnectSlot(slot.slot)}
                                disabled={disconnectingSlot === slot.slot}
                                className="min-h-[38px] px-2 text-[#C83E2B] dark:text-[#F9735B] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer font-semibold"
                              >
                                <Unlink className="w-3.5 h-3.5" />
                                <span>
                                  {disconnectingSlot === slot.slot ? 'Removendo…' : 'Desconectar'}
                                </span>
                              </button>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </article>
              );
            })}
          </div>
        </section>
      </div>

      {/* =====================================================================
          COLUNA 2 (CENTRO · ESTILO TELA 2 "HI, TOMAS" DO MODELO ANEXADO)
          Saudação com Mascote + Grid Assimétrico 2x2 Glassmorphism + 12 Ferramentas
         ===================================================================== */}
      <div className="lg:col-span-4 space-y-5">
        {/* Greeting bar matching "Hi, Tomas" + loose avatar + Casal shortcut */}
        <div className="flex items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 flex items-center justify-center shrink-0">
              <motion.img
                key={mascotJumpKey}
                initial={mascotJumpKey > 0 ? { y: 0 } : false}
                animate={mascotJumpKey > 0 ? { y: [0, -7, 0] } : { y: 0 }}
                transition={{ duration: 0.42, ease: EDITORIAL_EASE }}
                src={
                  mascotJumpKey > 0 && isSuccessJump
                    ? '/assets/aistudio/Mascote_Tapioca_Fofinho_Saltitante_0e9d3113.png'
                    : '/assets/aistudio/Mascote_Tapioca_Sorridente_e049c6ad.png'
                }
                alt="Mascote Tapioca Pay"
                className="w-full h-full object-contain"
              />
            </span>
            <div className="min-w-0">
              <SectionEyebrow code="03" label="MÓDULOS" />
              <div className="text-xl font-extrabold tracking-[-0.02em] text-[#0E2A12] dark:text-[#FBF6EA]">
                Oi, {firstName}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateSection('couple')}
            className="min-h-[44px] sm:min-h-[40px] px-4 rounded-2xl glass-card xbox-tile text-xs font-extrabold text-[#0E4D2A] dark:text-[#79C70D] cursor-pointer shrink-0"
          >
            Casal 50/50
          </button>
        </div>

        {/* ASYMMETRIC STAGGERED 2-COLUMN MASONRY BENTO (Xbox Tactile Tiles + Apple Frosted Surfaces) */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 items-start">
          {/* Left Masonry Stack: Tall Lime Card (Alan) + Compact Card (Contas) */}
          <div className="space-y-3 sm:space-y-4">
            <button
              type="button"
              onClick={() => onNavigateSection('cards')}
              className="w-full text-left min-h-[164px] sm:min-h-[178px] rounded-[24px] sm:rounded-[28px] bg-[#79C70D] xbox-tile text-[#0E2A12] p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-3 sm:gap-4 cursor-pointer"
            >
              <div className="space-y-2.5 sm:space-y-3">
                <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#0E2A12] text-[#79C70D] flex items-center justify-center">
                  <CreditCard className="w-5 h-5" strokeWidth={2.2} />
                </span>
                <div>
                  <div className="text-xs font-extrabold text-[#0E2A12]/85 leading-snug">
                    {alanSlot?.ownerName || 'Alan Pires'}
                  </div>
                  <div className="text-[11px] font-semibold text-[#0E2A12]/70">
                    {alanSlot?.status === 'connected'
                      ? alanSlot.institutionName
                      : 'Aguardando Pluggy'}
                  </div>
                </div>
              </div>

              <div className="text-lg sm:text-2xl font-extrabold font-display-num tabular-nums tracking-[-0.03em] leading-tight">
                {alanSlot?.status === 'connected'
                  ? `R$ ${formatBRL(alanSlot.totalBalance)}`
                  : 'R$ —'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateSection('house')}
              className="w-full text-left min-h-[136px] sm:min-h-[144px] rounded-[24px] sm:rounded-[28px] glass-card xbox-tile p-4 sm:p-5 flex flex-col justify-between gap-3 cursor-pointer"
            >
              <div className="space-y-2.5">
                <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#0E4D2A]/12 dark:bg-[#79C70D]/18 text-[#0E4D2A] dark:text-[#79C70D] flex items-center justify-center">
                  <Building2 className="w-5 h-5" strokeWidth={2.1} />
                </span>
                <div className="text-xs font-bold text-[#4D6250] dark:text-[#B5CEBC]">
                  Contas da Casa
                </div>
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xl sm:text-2xl font-extrabold font-display-num tabular-nums text-[#0E2A12] dark:text-[#FBF6EA]">
                  {progressMetrics.paidBills}/{progressMetrics.totalBills}
                </span>
                <span className="text-xs font-mono-num font-extrabold text-[#0E4D2A] dark:text-[#79C70D]">
                  {progressMetrics.paidPct}%
                </span>
              </div>
            </button>
          </div>

          {/* Right Masonry Stack: Compact Card (Fluxo) + Forest Card (Larissa) */}
          <div className="space-y-3 sm:space-y-4">
            <button
              type="button"
              onClick={() => onNavigateSection('cashflow')}
              className="w-full text-left min-h-[136px] sm:min-h-[144px] rounded-[24px] sm:rounded-[28px] glass-card xbox-tile p-4 sm:p-5 flex flex-col justify-between gap-3 cursor-pointer"
            >
              <div className="space-y-2.5">
                <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#0E4D2A]/12 dark:bg-[#79C70D]/18 text-[#0E4D2A] dark:text-[#79C70D] flex items-center justify-center">
                  <BarChart3 className="w-5 h-5" strokeWidth={2.1} />
                </span>
                <div className="text-xs font-bold text-[#4D6250] dark:text-[#B5CEBC]">
                  Lançamentos Reais
                </div>
              </div>

              <div className="text-xl sm:text-2xl font-extrabold font-display-num tabular-nums text-[#0E2A12] dark:text-[#FBF6EA]">
                {allRealTransactions.length}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateSection('cards')}
              className="w-full text-left min-h-[164px] sm:min-h-[178px] rounded-[24px] sm:rounded-[28px] bg-[#0E4D2A] dark:bg-[#0D4225] xbox-tile text-[#FBF6EA] p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-3 sm:gap-4 cursor-pointer"
            >
              <div className="space-y-2.5 sm:space-y-3">
                <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#FFB81C] text-[#0E2A12] flex items-center justify-center">
                  <Users className="w-5 h-5" strokeWidth={2.2} />
                </span>
                <div>
                  <div className="text-xs font-extrabold opacity-95 leading-snug">
                    {larissaSlot?.ownerName || 'Larissa Ferraz'}
                  </div>
                  <div className="text-[11px] font-semibold opacity-75">
                    {larissaSlot?.status === 'connected'
                      ? larissaSlot.institutionName
                      : 'Aguardando Pluggy'}
                  </div>
                </div>
              </div>

              <div className="text-lg sm:text-2xl font-extrabold font-display-num tabular-nums tracking-[-0.03em] leading-tight">
                {larissaSlot?.status === 'connected'
                  ? `R$ ${formatBRL(larissaSlot.totalBalance)}`
                  : 'R$ —'}
              </div>
            </button>
          </div>
        </div>

        {/* All 12 Tools Xbox Tactile Launcher Grid */}
        <section
          aria-label="Todas as ferramentas do Tapioca Pay"
          className="glass-card rounded-[28px] p-4 sm:p-5"
        >
          <div className="flex items-center justify-between mb-3.5 px-1">
            <span className="text-xs font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
              Todas as ferramentas
            </span>
            <span className="text-[11px] font-mono-num font-bold text-[#4D6250] dark:text-[#B5CEBC]">
              12 funções
            </span>
          </div>
          <div className="grid grid-cols-4 gap-y-2.5 gap-x-1">
            {TOOL_SHORTCUTS.map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => {
                    if (tool.id === 'copilot') {
                      onOpenCopilot();
                    } else {
                      onNavigateSection(tool.id);
                    }
                  }}
                  className="group min-h-[44px] flex flex-col items-center gap-1.5 py-1.5 px-1 rounded-2xl cursor-pointer transition-transform active:scale-95"
                >
                  <span className="w-11 h-11 rounded-2xl glass-row text-[#0E4D2A] dark:text-[#FBF6EA] group-hover:bg-[#79C70D] group-hover:text-[#0E2A12] group-focus-visible:bg-[#79C70D] group-focus-visible:text-[#0E2A12] group-hover:shadow-[0_8px_18px_-6px_rgba(121,199,13,0.65)] flex items-center justify-center transition-all">
                    <Icon className="w-[18px] h-[18px]" strokeWidth={2} />
                  </span>
                  <span className="text-[11px] font-bold text-[#0E2A12] dark:text-[#FBF6EA] leading-tight text-center">
                    {tool.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* =====================================================================
          COLUNA 3 (DIREITA · ATIVIDADE RECENTE & AGENDA)
          Toggle Segmentado + Spotlight Casal + Lista Limpa
         ===================================================================== */}
      <div className="lg:col-span-3 space-y-5">
        <div className="flex items-center justify-between px-1">
          <div className="space-y-0.5">
            <SectionEyebrow code="04" label="MOVIMENTAÇÕES" />
            <h2 className="text-lg font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
              Atividade Recente
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onNavigateSection('ledger')}
            aria-label="Ver extrato completo"
            className="min-h-[44px] sm:min-h-0 px-2 -mr-2 text-xs font-bold text-[#0E4D2A] dark:text-[#79C70D] hover:underline cursor-pointer inline-flex items-center"
          >
            Ver tudo →
          </button>
        </div>

        {/* Segmented Toggle */}
        <div
          role="tablist"
          aria-label="Alternar entre extrato e agenda"
          className="grid grid-cols-2 p-1 rounded-2xl glass-card"
        >
          <button
            type="button"
            role="tab"
            aria-selected={rightTab === 'extrato'}
            onClick={() => setRightTab('extrato')}
            className={`min-h-[44px] sm:min-h-[38px] rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              rightTab === 'extrato'
                ? 'bg-[#79C70D] text-[#0E2A12]'
                : 'text-[#4D6250] dark:text-[#B5CEBC] hover:text-[#0E2A12] dark:hover:text-[#FBF6EA]'
            }`}
          >
            Extrato (5)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={rightTab === 'agenda'}
            onClick={() => setRightTab('agenda')}
            className={`min-h-[44px] sm:min-h-[38px] rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              rightTab === 'agenda'
                ? 'bg-[#79C70D] text-[#0E2A12]'
                : 'text-[#4D6250] dark:text-[#B5CEBC] hover:text-[#0E2A12] dark:hover:text-[#FBF6EA]'
            }`}
          >
            Agenda ({bills.length})
          </button>
        </div>

        {/* LIME COUPLE SPOTLIGHT CARD (Xbox tactile tile, borderless) */}
        <button
          type="button"
          onClick={() => onNavigateSection('savings')}
          className="w-full text-left rounded-[28px] bg-[#79C70D] xbox-tile text-[#0E2A12] p-4 sm:p-5 shadow-sm cursor-pointer"
        >
          <div className="grid grid-cols-3 items-end gap-1.5 sm:gap-2 text-center pt-1">
            {/* Alan */}
            <div className="flex flex-col items-center gap-1 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[#0E2A12] text-[#FBF6EA] text-xs font-extrabold flex items-center justify-center">
                {firstName.slice(0, 2).toUpperCase()}
              </div>
              <div className="text-[11px] font-extrabold">{firstName}</div>
              <span className="text-[10px] sm:text-[11px] font-mono-num font-extrabold text-[#0E2A12] tabular-nums whitespace-nowrap">
                {alanSlot?.status === 'connected' ? `R$ ${formatBRL(alanSlot.totalBalance)}` : '—'}
              </span>
            </div>

            {/* Center Mascote Tapioca */}
            <div className="flex flex-col items-center gap-1 min-w-0">
              <div className="w-12 h-12 flex items-center justify-center">
                <img
                  src="/assets/aistudio/Mascote_Tapioca_Fofinho_Saltitante_0e9d3113.png"
                  alt="Mascote Tapioca Pay"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="text-[11px] font-extrabold">Metas</div>
              <span className="text-[10px] sm:text-[11px] font-mono-num font-extrabold text-[#0E2A12] tabular-nums">
                {progressMetrics.goalPct}%
              </span>
            </div>

            {/* Larissa */}
            <div className="flex flex-col items-center gap-1 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[#0E4D2A] text-[#FBF6EA] text-xs font-extrabold flex items-center justify-center">
                {partnerFirstName.slice(0, 2).toUpperCase()}
              </div>
              <div className="text-[11px] font-extrabold">{partnerFirstName}</div>
              <span className="text-[10px] sm:text-[11px] font-mono-num font-extrabold text-[#0E2A12] tabular-nums whitespace-nowrap">
                {larissaSlot?.status === 'connected'
                  ? `R$ ${formatBRL(larissaSlot.totalBalance)}`
                  : '—'}
              </span>
            </div>
          </div>
        </button>

        {/* Clean Activity Rows OR 7-day Agenda Strip */}
        {rightTab === 'extrato' ? (
          <div className="space-y-2.5">
            {dashboardTopTransactions.length === 0 ? (
              <div className="glass-card rounded-[26px] px-5 py-7 text-center flex flex-col items-center gap-2.5">
                <EmptyStateVaultIllustration className="w-14 h-14" />
                <p className="text-xs font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                  Nada por aqui ainda
                </p>
                <p className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">
                  {latestSyncIso
                    ? `Último sync em ${formatPtBrTimestamp(latestSyncIso)}.`
                    : 'Conecte sua conta Pluggy para listar lançamentos reais.'}
                </p>
                {connectedSlots.length === 0 && (
                  <button
                    type="button"
                    onClick={() => onOpenConnect('user')}
                    className="mt-1 h-10 px-4 rounded-2xl bg-[#79C70D] hover:bg-[#6FB70B] xbox-tile text-[#0E2A12] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Conectar Pluggy</span>
                  </button>
                )}
              </div>
            ) : (
              dashboardTopTransactions.map((tx, idx) => {
                const isCredit = tx.type === 'CREDIT' || isIncomeTransaction(tx);
                const ownerShort =
                  (tx.owner || 'user') === 'partner' ? partnerFirstName : firstName;

                return (
                  <motion.div
                    key={tx.id}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{
                      opacity: 1,
                      y: 0,
                      transition: {
                        duration: 0.22,
                        delay: idx * 0.03,
                        ease: EDITORIAL_EASE,
                      },
                    }}
                    className="glass-card xbox-tile rounded-[22px] px-4 py-3 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        aria-hidden="true"
                        className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                          isCredit
                            ? 'bg-[#79C70D]/22 text-[#0E4D2A] dark:text-[#79C70D]'
                            : 'bg-[#FFB81C]/20 text-[#8A5A00] dark:text-[#FFB81C]'
                        }`}
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0E2A12] dark:text-[#FBF6EA] leading-snug">
                          {cleanTxDescription(tx.description)}
                        </div>
                        <div className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">
                          {tx.accountName} · {ownerShort}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`text-xs font-extrabold font-display-num tabular-nums ${
                          isCredit
                            ? 'text-[#0E4D2A] dark:text-[#79C70D]'
                            : 'text-[#0E2A12] dark:text-[#FBF6EA]'
                        }`}
                      >
                        {isCredit ? '+' : '−'}R$ {formatBRL(Math.abs(tx.amount))}
                      </div>
                      <div className="text-[10px] font-mono-num text-[#4D6250] dark:text-[#B5CEBC]">
                        {formatShortDate(tx.date)}
                      </div>
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
        ) : (
          <div className="glass-card rounded-[26px] p-4 space-y-3.5">
            <div className="text-center text-[10px] font-mono-num font-bold tracking-[0.12em] text-[#4D6250] dark:text-[#B5CEBC]">
              {scheduleStrip.monthLabel}
            </div>

            <div className="grid grid-cols-7 gap-0.5 sm:gap-1 text-center">
              {scheduleStrip.days.map((d) => {
                const isSelected = selectedDayNum === d.dayNum;
                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => setSelectedDayNum(d.dayNum)}
                    className="min-h-[44px] flex flex-col items-center justify-center gap-1 py-1 rounded-xl cursor-pointer"
                  >
                    <span className="text-[10px] font-medium text-[#4D6250] dark:text-[#B5CEBC]">
                      {d.letter}
                    </span>
                    <span
                      className={`w-9 h-9 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center text-xs font-display-num tabular-nums font-extrabold transition-colors ${
                        isSelected
                          ? 'bg-[#79C70D] text-[#0E2A12] shadow-xs'
                          : d.isToday
                            ? 'glass-row text-[#0E2A12] dark:text-[#FBF6EA]'
                            : 'text-[#0E2A12] dark:text-[#FBF6EA] hover:bg-[#F2EAD7]/70 dark:hover:bg-[#08331B]/70'
                      }`}
                    >
                      {d.dayNum}
                    </span>
                    <span className="h-1 flex items-center gap-0.5" aria-hidden="true">
                      {d.hasTx && <span className="w-1.5 h-1 rounded-xs bg-[#79C70D]" />}
                      {d.hasBill && <span className="w-1.5 h-1 rounded-xs bg-[#FFB81C]" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2 pt-2">
              {upcomingBillsForDay.length === 0 ? (
                <div className="text-center text-xs text-[#4D6250] dark:text-[#B5CEBC] py-3">
                  Nenhuma conta cadastrada para este período.
                </div>
              ) : (
                upcomingBillsForDay.map((bill) => (
                  <div
                    key={bill.id}
                    className="glass-row rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                          bill.isPaid
                            ? 'bg-[#79C70D] text-[#0E2A12]'
                            : 'bg-[#0E2A12]/10 dark:bg-[#FBF6EA]/14 text-transparent'
                        }`}
                        aria-hidden="true"
                      >
                        <Check className="w-3.5 h-3.5" strokeWidth={2.6} />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0E2A12] dark:text-[#FBF6EA]">
                          {bill.title}
                        </div>
                        <div className="text-[10px] font-mono-num text-[#4D6250] dark:text-[#B5CEBC]">
                          Dia {bill.dueDay < 10 ? `0${bill.dueDay}` : bill.dueDay}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-extrabold font-display-num tabular-nums text-[#0E2A12] dark:text-[#FBF6EA] shrink-0">
                      R$ {formatBRL(bill.amount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Fechamento 1-linha (Marco dourado #FFB81C) */}
        {closingSummary && (
          <footer className="glass-card xbox-tile rounded-2xl px-4 py-3.5 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5 min-w-0 text-[#4D6250] dark:text-[#B5CEBC]">
              <span className="w-2 h-2 rounded-xs bg-[#FFB81C] shrink-0" aria-hidden="true" />
              <span className="font-bold text-[#0E2A12] dark:text-[#FBF6EA]">
                {closingSummary.text}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigateSection(closingSummary.targetSection)}
              className="text-xs font-extrabold text-[#0E4D2A] dark:text-[#79C70D] hover:underline cursor-pointer shrink-0"
            >
              {closingSummary.actionLabel} →
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}
