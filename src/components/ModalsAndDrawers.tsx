import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  X,
  Plus,
  Trash2,
  CreditCard,
  CheckCircle2,
  Check,
  Search,
  Scale,
  Sliders,
} from 'lucide-react';
import {
  formatBRL,
  calculateHouseSplit,
  calculatePredictedBalance,
  calculateHousingBenchmark,
  type BillItem,
  type CoupleProfile,
} from '../utils/financeMath';
import type { CreditCardRecord } from './OverviewView';
import {
  EditorialModalShell,
  SpotlightBento,
  NumberTicker,
  AnimatedSegmentedControl,
  ShimmerActionButton,
  EDITORIAL_EASE,
} from './MotionPrimitives';
import { CircularGaugeSvg } from './BrandAssets';

interface AddBillModalProps {
  isOpen: boolean;
  defaultCategory: 'house' | 'personal';
  partnerName: string;
  displayName?: string;
  onClose: () => void;
  onCreateBill: (payload: {
    title: string;
    amount: number;
    dueDay: number;
    category: 'house' | 'personal';
    isHousingCost: boolean;
    paidBy: 'user' | 'partner';
    isShared: boolean;
    iconType: string;
  }) => Promise<void>;
}

export function AddBillModal({
  isOpen,
  defaultCategory,
  partnerName,
  displayName = 'Titular',
  onClose,
  onCreateBill,
}: AddBillModalProps) {
  const userFirstName = (displayName || 'Titular').trim().split(' ')[0] || 'Titular';
  const partnerFirstName = (partnerName || 'Parceira').trim().split(' ')[0] || 'Parceira';
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDay, setDueDay] = useState('5');
  const [category, setCategory] = useState<'house' | 'personal'>(defaultCategory);
  const [paidBy, setPaidBy] = useState<'user' | 'partner'>('user');
  const [isHousingCost, setIsHousingCost] = useState(defaultCategory === 'house');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCategory(defaultCategory);
      setIsHousingCost(defaultCategory === 'house');
      setError(null);
    }
  }, [isOpen, defaultCategory]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const numericAmount = Number(amount.replace(',', '.'));
    if (!title.trim() || isNaN(numericAmount) || numericAmount <= 0) {
      setError('Preencha a descrição da conta e um valor maior que R$ 0,00.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onCreateBill({
        title: title.trim(),
        amount: numericAmount,
        dueDay: Number(dueDay) || 5,
        category,
        isHousingCost: category === 'house' ? isHousingCost : false,
        paidBy,
        isShared: category === 'house',
        iconType: isHousingCost ? 'building' : 'card',
      });
      setTitle('');
      setAmount('');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Não foi possível salvar esta conta. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <EditorialModalShell
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="add-bill-title"
      variant="dialog"
      containerClassName="flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="glass-card rounded-t-[28px] sm:rounded-[28px] max-w-md w-full p-5 sm:p-6 shadow-2xl max-h-[92dvh] overflow-y-auto">
        <div className="w-10 h-1 bg-[#4D6250]/35 dark:bg-[#B5CEBC]/35 rounded-md mx-auto mb-3 sm:hidden" />
        <div className="flex items-center justify-between mb-4">
          <h2
            id="add-bill-title"
            className="font-editorial text-xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]"
          >
            Adicionar Nova Conta ou Despesa
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="w-11 h-11 sm:w-10 sm:h-10 flex items-center justify-center text-[#4D6250] hover:text-[#0E2A12] dark:text-[#B5CEBC] dark:hover:text-[#FBF6EA] glass-row rounded-2xl cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label htmlFor="bill-title-input" className="block font-semibold text-[#4D6250] dark:text-[#B5CEBC] mb-1.5">
              Descrição da Conta / Despesa
            </label>
            <input
              id="bill-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Mercado, Internet Claro, Academia..."
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-row text-[#0E2A12] dark:text-[#FBF6EA] placeholder:text-[#4D6250]/70 dark:placeholder:text-[#B5CEBC]/60 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="bill-amount-input" className="block font-semibold text-[#4D6250] dark:text-[#B5CEBC] mb-1.5">
                Valor (R$)
              </label>
              <input
                id="bill-amount-input"
                type="number"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="450.00"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-row text-[#0E2A12] dark:text-[#FBF6EA] font-mono-num font-bold focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="bill-dueday-select" className="block font-semibold text-[#4D6250] dark:text-[#B5CEBC] mb-1.5">
                Dia do Vencimento
              </label>
              <select
                id="bill-dueday-select"
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-row text-[#0E2A12] dark:text-[#FBF6EA] font-mono-num focus:outline-none"
              >
                <option value="5">Dia 05</option>
                <option value="8">Dia 08</option>
                <option value="10">Dia 10</option>
                <option value="12">Dia 12</option>
                <option value="15">Dia 15</option>
                <option value="1">Dia 01</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="bill-category-select" className="block font-semibold text-[#4D6250] dark:text-[#B5CEBC] mb-1.5">
                Tipo de Despesa
              </label>
              <select
                id="bill-category-select"
                value={category}
                onChange={(e) => {
                  const val = e.target.value as 'house' | 'personal';
                  setCategory(val);
                  setIsHousingCost(val === 'house');
                }}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-row text-[#0E2A12] dark:text-[#FBF6EA] focus:outline-none"
              >
                <option value="house">Divisão da Casa (Casal)</option>
                <option value="personal">Conta Individual</option>
              </select>
            </div>

            <div>
              <label htmlFor="bill-paidby-select" className="block font-semibold text-[#4D6250] dark:text-[#B5CEBC] mb-1.5">
                Quem paga?
              </label>
              <select
                id="bill-paidby-select"
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value as 'user' | 'partner')}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-row text-[#0E2A12] dark:text-[#FBF6EA] focus:outline-none"
              >
                <option value="user">{userFirstName} (Titular)</option>
                <option value="partner">{partnerFirstName}</option>
              </select>
            </div>
          </div>

          {category === 'house' && (
            <label className="flex items-center gap-2.5 text-[#4D6250] dark:text-[#B5CEBC] cursor-pointer pt-1 min-h-[44px]">
              <input
                type="checkbox"
                checked={isHousingCost}
                onChange={(e) => setIsHousingCost(e.target.checked)}
                className="w-4 h-4 rounded accent-[#79C70D]"
              />
              <span>Incluir no índice de Moradia (meta até 30% da renda)</span>
            </label>
          )}

          {error && <p className="text-[#C83E2B] dark:text-[#F9735B] font-semibold">{error}</p>}

          <div className="flex items-center justify-end gap-2 pt-3 pb-safe">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-2xl glass-row xbox-tile text-[#0E2A12] dark:text-[#FBF6EA] font-bold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 py-2 rounded-2xl bg-[#79C70D] hover:bg-[#6FB70B] text-[#0E2A12] font-bold flex items-center gap-1.5 cursor-pointer xbox-tile"
            >
              <Plus className="w-4 h-4" />
              {submitting ? 'Salvando...' : 'Salvar Conta'}
            </button>
          </div>
        </form>
      </div>
    </EditorialModalShell>
  );
}

interface IncomeAndHouseSettingsViewProps {
  profile: CoupleProfile;
  bills: BillItem[];
  mode: 'income' | 'house_bills';
  onUpdateProfile: (payload: Partial<CoupleProfile>) => Promise<void>;
  onToggleBillPaid?: (billId: number, nextPaid: boolean) => void;
  onSettlePix?: (settled: boolean) => void;
  onDeleteBill: (billId: number) => Promise<void>;
  onOpenAddBillModal: (defaultCategory?: 'house' | 'personal') => void;
}

export function IncomeAndHouseSettingsView({
  profile,
  bills,
  mode,
  onUpdateProfile,
  onToggleBillPaid,
  onSettlePix,
  onDeleteBill,
  onOpenAddBillModal,
}: IncomeAndHouseSettingsViewProps) {
  const userFullName = (profile.displayName || 'Titular').trim() || 'Titular';
  const userFirstName = userFullName.split(' ')[0] || 'Titular';
  const userInitials = userFirstName.slice(0, 2).toUpperCase() || 'TP';
  const currentMonthRaw = new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
  }).format(new Date());
  const currentMonthLabel =
    currentMonthRaw.charAt(0).toUpperCase() + currentMonthRaw.slice(1);

  const [userSalary, setUserSalary] = useState(String(profile.userSalary ?? 0));
  const [partnerSalary, setPartnerSalary] = useState(String(profile.partnerSalary ?? 0));
  const [dayToDayBudget, setDayToDayBudget] = useState(String(profile.dayToDayBudget ?? 0));
  const [partnerName, setPartnerName] = useState(profile.partnerName || '');
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savingIncome, setSavingIncome] = useState(false);
  const [settlingPix, setSettlingPix] = useState(false);
  const [deletingBillId, setDeletingBillId] = useState<number | null>(null);
  const [splitPreviewMode, setSplitPreviewMode] = useState<'equal' | 'proportional'>('equal');

  // Casa & Contas filters
  const [billFilter, setBillFilter] = useState<'all' | 'shared' | 'individual' | 'unpaid'>('all');
  const [billSearch, setBillSearch] = useState('');

  useEffect(() => {
    setUserSalary(String(profile.userSalary ?? 0));
    setPartnerSalary(String(profile.partnerSalary ?? 0));
    setDayToDayBudget(String(profile.dayToDayBudget ?? 0));
    setPartnerName(profile.partnerName || '');
  }, [profile.userSalary, profile.partnerSalary, profile.dayToDayBudget, profile.partnerName]);

  const handleSaveIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingIncome) return;
    const uSal = Number(userSalary.replace(',', '.'));
    const pSal = partnerSalary.trim() === '' ? 0 : Number(partnerSalary.replace(',', '.'));
    const dBud = dayToDayBudget.trim() === '' ? 0 : Number(dayToDayBudget.replace(',', '.'));
    if (isNaN(uSal) || uSal <= 0) {
      setSaveError('Informe uma renda líquida do titular maior que R$ 0,00.');
      return;
    }
    if (isNaN(pSal) || pSal < 0) {
      setSaveError('A renda do parceiro(a) deve ser maior ou igual a R$ 0,00.');
      return;
    }
    if (isNaN(dBud) || dBud < 0) {
      setSaveError('O orçamento livre deve ser maior ou igual a R$ 0,00.');
      return;
    }

    setSaveError(null);
    setSavingIncome(true);
    try {
      await onUpdateProfile({
        userSalary: uSal,
        partnerSalary: pSal,
        dayToDayBudget: dBud,
        partnerName: partnerName.trim() || profile.partnerName || 'Parceira',
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } catch (err: any) {
      setSaveError(err?.message || 'Não foi possível salvar as alterações.');
    } finally {
      setSavingIncome(false);
    }
  };

  // Live reactive preview profile before saving
  const liveProfile: CoupleProfile = useMemo(() => {
    const uSal = Number(userSalary.replace(',', '.'));
    const pSal = partnerSalary.trim() === '' ? 0 : Number(partnerSalary.replace(',', '.'));
    const dBud = dayToDayBudget.trim() === '' ? 0 : Number(dayToDayBudget.replace(',', '.'));
    return {
      ...profile,
      userSalary: !isNaN(uSal) && uSal >= 0 ? uSal : profile.userSalary,
      partnerSalary: !isNaN(pSal) && pSal >= 0 ? pSal : profile.partnerSalary,
      dayToDayBudget: !isNaN(dBud) && dBud >= 0 ? dBud : profile.dayToDayBudget,
      partnerName: partnerName.trim() || profile.partnerName,
    };
  }, [profile, userSalary, partnerSalary, dayToDayBudget, partnerName]);

  const livePredicted = useMemo(
    () => calculatePredictedBalance(liveProfile, bills),
    [liveProfile, bills]
  );
  const houseSplit = useMemo(() => calculateHouseSplit(bills), [bills]);
  const liveHousing = useMemo(
    () => calculateHousingBenchmark(liveProfile, bills, 'couple'),
    [liveProfile, bills]
  );

  if (mode === 'income') {
    const coupleTotal = Math.max(1, liveProfile.userSalary + liveProfile.partnerSalary);
    const alanIncomePct = Number(((liveProfile.userSalary / coupleTotal) * 100).toFixed(1));
    const partnerIncomePct = Number((100 - alanIncomePct).toFixed(1));

    const proportionalAlanShare = (houseSplit.totalHouseBills * alanIncomePct) / 100;
    const proportionalPartnerShare = houseSplit.totalHouseBills - proportionalAlanShare;
    const proportionalDiff = houseSplit.userPaidTotal - proportionalAlanShare;

    const displayedSettlement =
      splitPreviewMode === 'equal'
        ? houseSplit.pixSettlementAmount
        : Math.abs(proportionalDiff);
    const livePartnerFirst = (liveProfile.partnerName || 'Parceira').trim().split(' ')[0] || 'Parceira';
    const displayedSettlementDirection =
      splitPreviewMode === 'equal'
        ? houseSplit.whoOwesWhom === 'partner_owes_user'
          ? `${livePartnerFirst} → ${userFirstName}`
          : `${userFirstName} → ${livePartnerFirst}`
        : proportionalDiff >= 0
          ? `${livePartnerFirst} → ${userFirstName}`
          : `${userFirstName} → ${livePartnerFirst}`;

    const allocBarTotal = Math.max(1, livePredicted.salary);
    const houseAllocW = Math.min(100, Math.round((livePredicted.userHouseShare / allocBarTotal) * 100));
    const cardsAllocW = Math.min(100, Math.round((livePredicted.personalBillsTotal / allocBarTotal) * 100));
    const dayAllocW = Math.min(100, Math.round((livePredicted.dayToDayBudget / allocBarTotal) * 100));

    return (
      <div className="space-y-5">
        {/* TOP KPI HEADER */}
        <SpotlightBento className="overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#0E4D2A]/10 dark:divide-[#FBF6EA]/10">
            <div className="p-6">
              <div className="font-eyebrow text-[#4D6250] dark:text-[#B5CEBC]">
                Renda Consolidada do Casal
              </div>
              <div className="font-display-num text-3xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] mt-2 tabular-nums">
                <NumberTicker
                  value={liveProfile.userSalary + liveProfile.partnerSalary}
                  prefix="R$ "
                  centsClassName="text-[0.58em] font-medium opacity-60"
                />
              </div>
              <div className="text-[11px] text-[#0E4D2A] dark:text-[#79C70D] font-bold mt-1.5 tabular-nums">
                {userFirstName} {alanIncomePct.toFixed(1).replace('.', ',')}% ·{' '}
                {livePartnerFirst} {partnerIncomePct.toFixed(1).replace('.', ',')}%
              </div>
            </div>

            <div className="p-6">
              <div className="flex items-center justify-between gap-2">
                <span className="font-eyebrow text-[#4D6250] dark:text-[#B5CEBC]">
                  Acerto ({splitPreviewMode === 'equal' ? '50/50' : 'Proporcional'})
                </span>
                {onSettlePix && (
                  <button
                    type="button"
                    disabled={settlingPix}
                    onClick={async () => {
                      if (settlingPix) return;
                      setSettlingPix(true);
                      try {
                        await onSettlePix(!profile.pixSettled);
                      } finally {
                        setSettlingPix(false);
                      }
                    }}
                    className={`min-h-[44px] sm:min-h-[32px] px-3 py-1 rounded-xl text-[11px] sm:text-[10px] font-bold tracking-normal whitespace-nowrap cursor-pointer xbox-tile shrink-0 disabled:opacity-60 ${
                      profile.pixSettled
                        ? 'bg-[#79C70D]/20 text-[#0E4D2A] dark:text-[#79C70D]'
                        : 'bg-[#FFB81C]/20 text-[#0E2A12] dark:text-[#FFB81C]'
                    }`}
                  >
                    {settlingPix ? 'Atualizando…' : profile.pixSettled ? 'Quitado ✓' : 'Em aberto'}
                  </button>
                )}
              </div>
              <div className="font-display-num text-3xl font-extrabold text-[#C83E2B] dark:text-[#F9735B] mt-2 tabular-nums">
                <NumberTicker
                  value={displayedSettlement}
                  prefix="R$ "
                  centsClassName="text-[0.58em] font-medium opacity-60"
                />
              </div>
              <div className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC] mt-1.5">
                Direção do Pix:{' '}
                <strong className="text-[#0E2A12] dark:text-[#FBF6EA]">{displayedSettlementDirection}</strong>
              </div>
            </div>

            <div className="p-6">
              <div className="font-eyebrow text-[#4D6250] dark:text-[#B5CEBC]">
                Capacidade Livre Pós-Contas
              </div>
              <div className="font-display-num text-3xl font-extrabold text-[#0E4D2A] dark:text-[#79C70D] mt-2 tabular-nums">
                <NumberTicker
                  value={Math.max(0, livePredicted.predictedLeftover)}
                  prefix="R$ "
                  centsClassName="text-[0.58em] font-medium opacity-60"
                />
              </div>
              <div className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC] mt-1.5">
                {livePredicted.predictedLeftoverPct}% da renda do titular disponível para CDB
              </div>
            </div>
          </div>
        </SpotlightBento>

        {/* 12-COL STUDIO: FORM + SPLIT SIMULATOR & LIVE PREVIEW */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <SpotlightBento as="div" className="lg:col-span-7 p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-eyebrow text-[#4D6250] dark:text-[#B5CEBC]">
                  Engrenagem do Casal · {userFirstName} &amp; {partnerName || 'Parceira'}
                </span>
                <h2 className="font-editorial text-2xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] mt-1">
                  Renda Líquida &amp; Regra de Divisão
                </h2>
                <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-1">
                  Ajuste entradas mensais e acompanhe ao lado o recálculo imediato do saldo.
                </p>
              </div>
              <span className="w-10 h-10 rounded-2xl glass-row flex items-center justify-center shrink-0">
                <Sliders className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D]" />
              </span>
            </div>

            <form onSubmit={handleSaveIncome} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl glass-row space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-[#0E4D2A] text-[#79C70D] font-editorial font-extrabold text-[11px] flex items-center justify-center shrink-0">
                      {userInitials}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-[#0E2A12] dark:text-[#FBF6EA] leading-snug">
                        {userFullName}
                      </div>
                      <div className="text-[10px] text-[#4D6250] dark:text-[#B5CEBC]">Titular</div>
                    </div>
                  </div>
                  <label className="block text-[11px] font-semibold text-[#4D6250] dark:text-[#B5CEBC]">
                    Entradas Líquidas (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={userSalary}
                    onChange={(e) => setUserSalary(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FFFCF5] dark:bg-[#0C3E22] text-[#0E2A12] dark:text-[#FBF6EA] font-mono-num font-bold focus:outline-none"
                  />
                </div>

                <div className="p-4 rounded-2xl glass-row space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-[#79C70D] text-[#0E2A12] font-editorial font-extrabold text-[11px] flex items-center justify-center shrink-0">
                      {partnerName.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-[#0E2A12] dark:text-[#FBF6EA] leading-snug">
                        {partnerName}
                      </div>
                      <div className="text-[10px] text-[#4D6250] dark:text-[#B5CEBC]">Namorada</div>
                    </div>
                  </div>
                  <label className="block text-[11px] font-semibold text-[#4D6250] dark:text-[#B5CEBC]">
                    Entradas Líquidas (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={partnerSalary}
                    onChange={(e) => setPartnerSalary(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FFFCF5] dark:bg-[#0C3E22] text-[#0E2A12] dark:text-[#FBF6EA] font-mono-num font-bold focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[#4D6250] dark:text-[#B5CEBC] mb-1.5">
                    Orçamento Dia a Dia Livre (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={dayToDayBudget}
                    onChange={(e) => setDayToDayBudget(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl glass-row text-[#0E2A12] dark:text-[#FBF6EA] font-mono-num font-bold focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#4D6250] dark:text-[#B5CEBC] mb-1.5">
                    Nome da Parceira (Namorada)
                  </label>
                  <input
                    type="text"
                    value={partnerName}
                    onChange={(e) => setPartnerName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl glass-row text-[#0E2A12] dark:text-[#FBF6EA] font-semibold focus:outline-none"
                  />
                </div>
              </div>

              {/* INTERACTIVE SPLIT RULE COMPARATOR */}
              <div className="p-4 rounded-2xl glass-row space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#0E2A12] dark:text-[#FBF6EA] flex items-center gap-1.5">
                    <Scale className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D]" />
                    Simular critério de divisão das contas da casa
                  </span>
                  <AnimatedSegmentedControl
                    layoutId="income-split-mode"
                    ariaLabel="Critério de divisão"
                    value={splitPreviewMode}
                    onChange={setSplitPreviewMode}
                    options={[
                      { id: 'equal', label: '50/50 Igual' },
                      { id: 'proportional', label: 'Proporcional' },
                    ]}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-[11px]">
                  <div className="p-3 rounded-xl bg-[#FFFCF5] dark:bg-[#0C3E22]">
                    <div className="text-[#4D6250] dark:text-[#B5CEBC]">Parte justa de {userFirstName}</div>
                    <div className="font-display-num text-base font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] mt-0.5 tabular-nums">
                      R${' '}
                      {formatBRL(
                        splitPreviewMode === 'equal'
                          ? houseSplit.eachShare50
                          : proportionalAlanShare
                      )}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#FFFCF5] dark:bg-[#0C3E22]">
                    <div className="text-[#4D6250] dark:text-[#B5CEBC]">
                      Parte justa de {livePartnerFirst}
                    </div>
                    <div className="font-display-num text-base font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] mt-0.5 tabular-nums">
                      R${' '}
                      {formatBRL(
                        splitPreviewMode === 'equal'
                          ? houseSplit.eachShare50
                          : proportionalPartnerShare
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-1">
                {saveError ? (
                  <span className="text-[#C83E2B] dark:text-[#F9735B] font-bold text-xs">
                    {saveError}
                  </span>
                ) : savedNotice ? (
                  <span className="text-[#0E4D2A] dark:text-[#79C70D] font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" /> Renda atualizada com sucesso!
                  </span>
                ) : (
                  <span className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">
                    Atualiza Visão Geral, Fluxo &amp; Insights e Copiloto AI
                  </span>
                )}
                <ShimmerActionButton
                  type="submit"
                  variant="lime"
                  disabled={savingIncome}
                  className="min-h-[44px] px-5 py-2.5 rounded-2xl text-xs font-bold xbox-tile"
                >
                  {savingIncome ? 'Salvando alterações…' : 'Salvar Alterações de Renda'}
                </ShimmerActionButton>
              </div>
            </form>
          </SpotlightBento>

          {/* RIGHT 5 COLS: LIVE ALLOCATION PREVIEW */}
          <SpotlightBento as="section" aria-label="Prévia ao vivo do orçamento" className="lg:col-span-5 p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-editorial text-xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                  Impacto no Orçamento
                </h3>
                <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-0.5">
                  Prévia em tempo real conforme os valores digitados
                </p>
              </div>
              <CircularGaugeSvg
                valuePct={Math.min(100, Math.round((liveHousing.housingPctOfSalary / 30) * 100))}
                size={54}
                strokeWidth={5}
                trackColor="rgba(14,77,42,0.14)"
                fillColor={liveHousing.isWithinRecommended30Pct ? '#79C70D' : '#C83E2B'}
                label={`${liveHousing.housingPctOfSalary}%`}
                labelClassName="text-[#0E2A12] dark:text-[#FBF6EA]"
              />
            </div>

            <div className="space-y-2">
              <div className="h-3.5 rounded-lg bg-[#F2EAD7] dark:bg-[#08331B] overflow-hidden flex">
                <div style={{ width: `${houseAllocW}%` }} className="bg-[#0E4D2A] dark:bg-[#1B5E36] transition-all" />
                <div style={{ width: `${cardsAllocW}%` }} className="bg-[#C83E2B] dark:bg-[#F9735B] transition-all" />
                <div style={{ width: `${dayAllocW}%` }} className="bg-[#4D6250] dark:bg-[#B5CEBC]/60 transition-all" />
                <div className="bg-[#79C70D] flex-1 transition-all" />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">
                <span>Comprometido</span>
                <span className="font-mono-num font-bold text-[#0E4D2A] dark:text-[#79C70D]">
                  {livePredicted.predictedLeftoverPct}% livre
                </span>
              </div>
            </div>

            <div className="divide-y divide-[#0E4D2A]/10 dark:divide-[#FBF6EA]/10 text-xs">
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-[#4D6250] dark:text-[#B5CEBC] flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#0E4D2A] dark:bg-[#1B5E36]" />
                  Metade da casa (50/50)
                </span>
                <span className="font-mono-num font-bold text-[#0E2A12] dark:text-[#FBF6EA]">
                  R$ {formatBRL(livePredicted.userHouseShare)}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-[#4D6250] dark:text-[#B5CEBC] flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#C83E2B] dark:bg-[#F9735B]" />
                  Cartões &amp; CDB Inter
                </span>
                <span className="font-mono-num font-bold text-[#0E2A12] dark:text-[#FBF6EA]">
                  R$ {formatBRL(livePredicted.personalBillsTotal)}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-[#4D6250] dark:text-[#B5CEBC] flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#4D6250] dark:bg-[#B5CEBC]" />
                  Orçamento Dia a Dia
                </span>
                <span className="font-mono-num font-bold text-[#0E2A12] dark:text-[#FBF6EA]">
                  R$ {formatBRL(livePredicted.dayToDayBudget)}
                </span>
              </div>
              <div className="pt-3 flex items-center justify-between">
                <span className="font-bold text-[#0E2A12] dark:text-[#FBF6EA]">
                  Sobra livre prevista
                </span>
                <span className="font-display-num text-base font-extrabold text-[#0E4D2A] dark:text-[#79C70D]">
                  R$ {formatBRL(livePredicted.predictedLeftover)}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl glass-row text-[11px] text-[#4D6250] dark:text-[#B5CEBC] leading-relaxed">
              Índice de moradia &amp; fixos na renda combinada do casal:{' '}
              <strong className="text-[#0E2A12] dark:text-[#FBF6EA] font-mono-num">
                {liveHousing.housingPctOfSalary}%
              </strong>{' '}
              (saudável abaixo de 30%).
            </div>
          </SpotlightBento>
        </div>
      </div>
    );
  }

  // MODE === 'house_bills': FULL EDITORIAL WORKBENCH FOR CASA & CONTAS
  const totalBillsAmount = bills.reduce((acc, b) => acc + b.amount, 0);
  const sharedBillsList = bills.filter((b) => b.isShared);
  const individualBillsList = bills.filter((b) => !b.isShared);
  const unpaidCount = bills.filter((b) => !b.isPaid).length;
  const paidCount = bills.length - unpaidCount;

  const filteredBills = bills
    .filter((b) => {
      if (billFilter === 'shared') return b.isShared;
      if (billFilter === 'individual') return !b.isShared;
      if (billFilter === 'unpaid') return !b.isPaid;
      return true;
    })
    .filter(
      (b) =>
        !billSearch.trim() || b.title.toLowerCase().includes(billSearch.trim().toLowerCase())
    )
    .sort((a, b) => a.dueDay - b.dueDay);

  return (
    <div className="space-y-5">
      {/* 3-COL KPI HEADER */}
      <SpotlightBento className="overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#0E4D2A]/10 dark:divide-[#FBF6EA]/10">
          <div className="p-6">
            <div className="font-eyebrow text-[#4D6250] dark:text-[#B5CEBC]">
              Compromissos do Mês ({bills.length})
            </div>
            <div className="font-display-num text-3xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] mt-2 tabular-nums">
              <NumberTicker
                value={totalBillsAmount}
                prefix="R$ "
                centsClassName="text-[0.58em] font-medium opacity-60"
              />
            </div>
            <div className="text-[11px] text-[#0E4D2A] dark:text-[#79C70D] font-bold mt-1.5">
              {paidCount}/{bills.length} quitadas · {unpaidCount} em aberto
            </div>
          </div>

          <div className="p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="font-eyebrow text-[#4D6250] dark:text-[#B5CEBC]">
                Casa Compartilhada (50/50)
              </span>
              <span className="text-[11px] font-mono-num text-[#4D6250] dark:text-[#B5CEBC]">
                {sharedBillsList.length} contas
              </span>
            </div>
            <div className="font-display-num text-3xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] mt-2 tabular-nums">
              <NumberTicker
                value={houseSplit.totalHouseBills}
                prefix="R$ "
                centsClassName="text-[0.58em] font-medium opacity-60"
              />
            </div>
            <div className="flex items-center justify-between gap-2 mt-1.5 text-[11px]">
              <span className="text-[#C83E2B] dark:text-[#F9735B] font-bold">
                Acerto Pix: R$ {formatBRL(houseSplit.pixSettlementAmount)} (
                {houseSplit.whoOwesWhom === 'partner_owes_user'
                  ? `${(profile.partnerName || 'Parceira').split(' ')[0]} → ${userFirstName}`
                  : `${userFirstName} → ${(profile.partnerName || 'Parceira').split(' ')[0]}`}
                )
              </span>
              {onSettlePix && (
                <button
                  type="button"
                  onClick={() => onSettlePix(!profile.pixSettled)}
                  className="min-h-[44px] sm:min-h-0 px-2 sm:px-0 font-bold text-[#0E4D2A] dark:text-[#79C70D] hover:underline cursor-pointer shrink-0 inline-flex items-center"
                >
                  {profile.pixSettled ? 'Feito ✓' : 'Quitar'}
                </button>
              )}
            </div>
          </div>

          <div className="p-6">
            <div className="font-eyebrow text-[#4D6250] dark:text-[#B5CEBC]">
              Faturas, CDB &amp; Individuais ({individualBillsList.length})
            </div>
            <div className="font-display-num text-3xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] mt-2 tabular-nums">
              <NumberTicker
                value={individualBillsList.reduce((a, b) => a + b.amount, 0)}
                prefix="R$ "
                centsClassName="text-[0.58em] font-medium opacity-60"
              />
            </div>
            <div className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC] mt-1.5">
              Metade justa da casa por pessoa: R$ {formatBRL(houseSplit.eachShare50)}
            </div>
          </div>
        </div>
      </SpotlightBento>

      {/* MAIN BILLS LEDGER WORKBENCH */}
      <SpotlightBento as="div" className="p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="font-eyebrow text-[#4D6250] dark:text-[#B5CEBC]">
              Compromissos Open Finance · {currentMonthLabel}
            </span>
            <h2 className="font-editorial text-2xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] mt-1">
              Contas da Casa &amp; Despesas Fixas
            </h2>
            <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-0.5">
              Toque em qualquer item para marcar como quitado ou filtre entre rateio 50/50 e individuais.
            </p>
          </div>

          <ShimmerActionButton
            type="button"
            variant="lime"
            onClick={() => onOpenAddBillModal('house')}
            className="min-h-[44px] px-4 py-2 rounded-2xl text-xs font-bold shrink-0 xbox-tile"
          >
            <Plus className="w-4 h-4" />
            <span>Nova Conta</span>
          </ShimmerActionButton>
        </div>

        {/* FILTER + SEARCH TOOLBAR */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-[#0E4D2A]/10 dark:border-[#FBF6EA]/10">
          <AnimatedSegmentedControl
            layoutId="house-bills-filter"
            ariaLabel="Filtrar contas"
            value={billFilter}
            onChange={setBillFilter}
            options={[
              { id: 'all', label: `Todas (${bills.length})` },
              { id: 'shared', label: `Casa 50/50 (${sharedBillsList.length})` },
              { id: 'individual', label: `Individual (${individualBillsList.length})` },
              { id: 'unpaid', label: `Em aberto (${unpaidCount})` },
            ]}
          />

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#4D6250] dark:text-[#B5CEBC] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={billSearch}
              onChange={(e) => setBillSearch(e.target.value)}
              placeholder="Buscar conta ou fatura..."
              aria-label="Buscar conta da casa"
              className="w-full min-h-[44px] sm:min-h-[40px] pl-9 pr-3 py-1.5 text-xs rounded-2xl glass-row text-[#0E2A12] dark:text-[#FBF6EA] placeholder:text-[#4D6250]/70 dark:placeholder:text-[#B5CEBC]/60 focus:outline-none"
            />
          </div>
        </div>

        {filteredBills.length === 0 ? (
          <div className="py-10 px-4 text-center rounded-2xl glass-row space-y-3">
            <p className="text-xs font-bold text-[#0E2A12] dark:text-[#FBF6EA]">
              {bills.length === 0
                ? 'Nenhuma conta fixa cadastrada ainda'
                : 'Nenhuma conta encontrada neste filtro'}
            </p>
            <p className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC] max-w-md mx-auto">
              {bills.length === 0
                ? 'Cadastre aluguel, internet, mercado ou faturas compartilhadas para acompanhar o rateio 50/50 do casal.'
                : 'Limpe os filtros ativos ou altere o termo buscado para ver todas as contas.'}
            </p>
            {bills.length === 0 ? (
              <button
                type="button"
                onClick={() => onOpenAddBillModal('house')}
                className="min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-xl bg-[#79C70D] hover:bg-[#6FB70B] text-[#0E2A12] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer xbox-tile"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Cadastrar primeira conta</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setBillFilter('all');
                  setBillSearch('');
                }}
                className="min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-xl glass-card text-[#0E4D2A] dark:text-[#79C70D] text-xs font-bold cursor-pointer xbox-tile"
              >
                Limpar filtros
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#0E4D2A]/8 dark:divide-[#FBF6EA]/8 text-xs">
            {filteredBills.map((bill) => {
              const isPartner = bill.paidBy === 'partner';
              return (
                <div
                  key={bill.id}
                  className="py-3 flex items-center justify-between gap-3 group hover:bg-[#F2EAD7]/60 dark:hover:bg-[#08331B]/60 -mx-2 px-3 rounded-2xl transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onToggleBillPaid?.(bill.id, !bill.isPaid)}
                    className="min-h-[44px] flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                  >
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
                      <div
                        className={`leading-snug transition-colors ${
                          bill.isPaid
                            ? 'text-[#4D6250] dark:text-[#B5CEBC] font-medium'
                            : 'text-[#0E2A12] dark:text-[#FBF6EA] font-bold'
                        }`}
                      >
                        {bill.title}
                      </div>
                      <div className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono-num">
                          Dia {bill.dueDay < 10 ? `0${bill.dueDay}` : bill.dueDay}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className={`w-2 h-2 rounded-xs ${
                              isPartner ? 'bg-[#FFB81C]' : 'bg-[#0E4D2A] dark:bg-[#79C70D]'
                            }`}
                          />
                          {isPartner
                            ? `${(profile.partnerName || 'Parceira').split(' ')[0]}`
                            : `${userFirstName} (Titular)`}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            bill.isShared
                              ? 'text-[#0E4D2A] dark:text-[#79C70D] font-bold'
                              : 'text-[#4D6250] dark:text-[#B5CEBC]'
                          }
                        >
                          {bill.isShared ? 'Rateio 50/50' : 'Individual'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{bill.isPaid ? 'Quitada' : 'Em aberto'}</span>
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                    <span
                      className={`font-display-num text-sm font-bold whitespace-nowrap tabular-nums ${
                        bill.isPaid
                          ? 'text-[#0E4D2A] dark:text-[#79C70D]'
                          : 'text-[#0E2A12] dark:text-[#FBF6EA]'
                      }`}
                    >
                      R$ {formatBRL(bill.amount)}
                    </span>
                    <button
                      type="button"
                      disabled={deletingBillId === bill.id}
                      onClick={async () => {
                        if (deletingBillId !== null) return;
                        setDeletingBillId(bill.id);
                        try {
                          await onDeleteBill(bill.id);
                        } finally {
                          setDeletingBillId(null);
                        }
                      }}
                      aria-label={`Remover conta ${bill.title}`}
                      className="w-11 h-11 sm:w-9 sm:h-9 flex items-center justify-center text-[#4D6250] dark:text-[#B5CEBC] hover:text-[#C83E2B] dark:hover:text-[#F9735B] hover:bg-[#C83E2B]/10 rounded-xl transition-colors cursor-pointer disabled:opacity-45"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SpotlightBento>
    </div>
  );
}

interface InvoiceModalProps {
  card: CreditCardRecord | null;
  transactions?: Array<{
    id: number;
    description: string;
    merchant: string;
    amount: number;
    category: string;
    date: string;
    accountName: string;
    owner?: string;
  }>;
  onClose: () => void;
}

export function InvoiceModal({ card, transactions = [], onClose }: InvoiceModalProps) {
  const cardFirstWord = card ? card.name.split(' ')[0].toLowerCase() : '';
  const matchedTransactions = card
    ? transactions.filter((t) => {
        const acc = (t.accountName || '').toLowerCase();
        const nameMatch =
          (cardFirstWord.length > 1 && acc.includes(cardFirstWord)) ||
          (cardFirstWord.includes('nubank') && acc.includes('nu ')) ||
          (cardFirstWord.includes('inter') && acc.includes('inter')) ||
          (cardFirstWord.includes('santander') && acc.includes('santander'));
        if (!nameMatch) return false;
        if (card.owner && t.owner) {
          return t.owner === card.owner;
        }
        return true;
      })
    : [];

  const itemsToDisplay = matchedTransactions.slice(0, 15).map((t) => ({
    id: t.id,
    date: t.date,
    desc: t.description,
    cat: `${t.category} · ${t.accountName}`,
    val: t.amount,
  }));

  return (
    <EditorialModalShell
      isOpen={Boolean(card)}
      onClose={onClose}
      ariaLabelledBy="invoice-modal-title"
      variant="dialog"
      containerClassName="flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      {card && (
        <div className="glass-card rounded-t-[28px] sm:rounded-[28px] max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92dvh] overflow-y-auto">
          <div className="w-10 h-1 bg-[#4D6250]/35 dark:bg-[#B5CEBC]/35 rounded-md mx-auto mb-1 sm:hidden" />
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[#08331B] text-[#79C70D] flex items-center justify-center shrink-0">
                <CreditCard className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2
                  id="invoice-modal-title"
                  className="font-editorial text-lg font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] leading-snug"
                >
                  Extrato &amp; Fatura {card.name}
                </h2>
                <p className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">
                  Vencimento {card.dueDate} · Status: {card.status} · Sincronizado via Pluggy Open Finance
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar fatura"
              className="w-11 h-11 sm:w-10 sm:h-10 flex items-center justify-center text-[#4D6250] hover:text-[#0E2A12] dark:text-[#B5CEBC] dark:hover:text-[#FBF6EA] glass-row rounded-2xl cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 rounded-2xl glass-row flex items-center justify-between">
            <div>
              <div className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">
                Fatura / Movimentação Atual
              </div>
              <div className="font-display-num tabular-nums text-xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                R$ {formatBRL(card.currentInvoice)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">
                Limite Livre / Saldo
              </div>
              <div className="font-display-num tabular-nums text-sm font-extrabold text-[#0E4D2A] dark:text-[#79C70D]">
                R$ {formatBRL(card.availableLimit)}
              </div>
            </div>
          </div>

          {itemsToDisplay.length === 0 ? (
            <div className="py-8 px-4 rounded-2xl glass-row text-center space-y-1.5">
              <p className="text-xs font-bold text-[#0E2A12] dark:text-[#FBF6EA]">
                Nenhum lançamento detalhado sincronizado para esta conta
              </p>
              <p className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">
                O resumo de saldo e fatura acima já reflete os dados reais do Pluggy. Clique em Atualizar nas conexões para buscar novas transações.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#0E4D2A]/10 dark:divide-[#FBF6EA]/10 text-xs max-h-64 overflow-y-auto pr-1">
              {itemsToDisplay.map((it, idx) => (
                <motion.li
                  key={it.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, delay: idx * 0.03, ease: EDITORIAL_EASE }}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-[#0E2A12] dark:text-[#FBF6EA] leading-snug">
                      {it.desc}
                    </div>
                    <div className="text-[10px] text-[#4D6250] dark:text-[#B5CEBC]">
                      {it.date} · {it.cat}
                    </div>
                  </div>
                  <span className="font-display-num tabular-nums font-bold text-[#0E2A12] dark:text-[#FBF6EA] whitespace-nowrap">
                    R$ {formatBRL(Math.abs(it.val))}
                  </span>
                </motion.li>
              ))}
            </ul>
          )}

          <div className="flex justify-end pb-safe">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 py-2 text-xs font-bold text-[#0E2A12] bg-[#79C70D] hover:bg-[#6FB70B] rounded-2xl xbox-tile cursor-pointer"
            >
              Fechar Detalhes
            </button>
          </div>
        </div>
      )}
    </EditorialModalShell>
  );
}
