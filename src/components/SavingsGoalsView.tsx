import React, { useState } from 'react';
import { Plus, Target, ArrowUpRight, Sparkles } from 'lucide-react';
import { formatBRL } from '../utils/financeMath';
import { SpotlightBento, NumberTicker, ShimmerActionButton } from './MotionPrimitives';
import { CircularGaugeSvg } from './BrandAssets';

export interface SavingsGoalRecord {
  id: number;
  title: string;
  category: string;
  currentAmount: number;
  targetAmount: number;
  monthlyContribution: number;
  deadline: string;
}

interface SavingsGoalsViewProps {
  goals: SavingsGoalRecord[];
  onCreateGoal: (payload: {
    title: string;
    category: string;
    targetAmount: number;
    monthlyContribution: number;
    deadline: string;
  }) => Promise<void>;
  onContributeGoal: (goalId: number, amount: number) => Promise<void>;
}

export function SavingsGoalsView({
  goals,
  onCreateGoal,
  onContributeGoal,
}: SavingsGoalsViewProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Nossa Casa');
  const [targetAmount, setTargetAmount] = useState('');
  const [monthlyContribution, setMonthlyContribution] = useState('');
  const [deadline, setDeadline] = useState('Dezembro 2027');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [contributingKey, setContributingKey] = useState<string | null>(null);
  const [contributeError, setContributeError] = useState<string | null>(null);
  const [customGoalId, setCustomGoalId] = useState<number | null>(null);
  const [customAmountInput, setCustomAmountInput] = useState('100');

  const totalSaved = goals.reduce((acc, g) => acc + g.currentAmount, 0);
  const totalTarget = goals.reduce((acc, g) => acc + g.targetAmount, 0);
  const totalMonthly = goals.reduce((acc, g) => acc + g.monthlyContribution, 0);
  const overallPct = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;

  const handleSafeContribute = async (goalId: number, amount: number, key: string) => {
    if (contributingKey !== null) return;
    setContributeError(null);
    setContributingKey(key);
    try {
      await onContributeGoal(goalId, amount);
    } catch (err: any) {
      setContributeError(err?.message || 'Não foi possível registrar o aporte.');
    } finally {
      setContributingKey(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const targetNum = Number(targetAmount.replace(',', '.'));
    const monthlyNum =
      monthlyContribution.trim() === '' ? 0 : Number(monthlyContribution.replace(',', '.'));
    if (!title.trim() || isNaN(targetNum) || targetNum <= 0) {
      setFormError('Informe um nome para a meta e um valor-alvo maior que zero.');
      return;
    }
    if (isNaN(monthlyNum) || monthlyNum < 0) {
      setFormError('O aporte mensal deve ser maior ou igual a R$ 0,00.');
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      await onCreateGoal({
        title: title.trim(),
        category,
        targetAmount: targetNum,
        monthlyContribution: monthlyNum,
        deadline: deadline.trim() || 'A definir',
      });
      setTitle('');
      setTargetAmount('');
      setMonthlyContribution('');
    } catch (err: any) {
      setFormError(err?.message || 'Não foi possível criar a meta.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="tp-stagger space-y-6">
      {/* APPLE + XBOX MASTHEAD */}
      <header className="glass-card rounded-[28px] p-6 sm:p-8">
        <div className="font-eyebrow text-[#4D6250] dark:text-[#B5CEBC]">
          Patrimônio &amp; Liquidez · 100% CDI
        </div>
        <h1 className="font-editorial text-3xl sm:text-4xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] tracking-[-0.04em] mt-1.5">
          Reservas &amp;{' '}
          <span className="text-[#79C70D]">
            Metas do Casal
          </span>
        </h1>
        <p className="text-xs sm:text-sm text-[#4D6250] dark:text-[#B5CEBC] mt-2">
          Acompanhe CDBs de liquidez diária, aportes mensais programados e objetivos compartilhados
        </p>
      </header>

      {/* UNIFIED HAIRLINE SUMMARY STRIP */}
      <SpotlightBento className="overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#0E4D2A]/10 dark:divide-[#FBF6EA]/10">
          <div className="p-6">
            <div className="font-eyebrow text-[#4D6250] dark:text-[#B5CEBC]">
              Patrimônio Acumulado (CDB + Contas)
            </div>
            <div className="font-display-num text-3xl font-bold text-[#0E2A12] dark:text-[#FBF6EA] mt-2 tabular-nums">
              <NumberTicker
                value={totalSaved}
                prefix="R$ "
                centsClassName="text-[0.58em] font-medium opacity-60"
              />
            </div>
            <div className="text-xs font-display-num text-[#0E4D2A] dark:text-[#79C70D] font-semibold mt-1.5 flex items-center gap-1 tabular-nums">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>
                {overallPct}% da meta de R$ {formatBRL(totalTarget)}
              </span>
            </div>
          </div>

          <div className="p-5 sm:p-6">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4D6250] dark:text-[#B5CEBC]">
              Aporte Mensal Programado
            </div>
            <div className="font-display-num text-3xl font-bold text-[#0E4D2A] dark:text-[#79C70D] mt-2 tabular-nums">
              <NumberTicker
                value={totalMonthly}
                prefix="R$ "
                suffix="/mês"
                centsClassName="text-[0.58em] font-medium opacity-60"
              />
            </div>
            <div className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-1.5">
              Sincronizado automaticamente com contas Pluggy
            </div>
          </div>

          <div className="p-5 sm:p-6">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4D6250] dark:text-[#B5CEBC]">
              Rentabilidade Real
            </div>
            <div className="font-display-num text-3xl font-bold text-[#0E4D2A] dark:text-[#79C70D] mt-2 tabular-nums">
              100% <span className="font-semibold text-2xl">CDI</span>
            </div>
            <div className="text-xs text-[#4D6250] dark:text-[#B5CEBC] mt-1.5">
              Liquidez diária em CDB &amp; RDB
            </div>
          </div>
        </div>
      </SpotlightBento>

      {/* GOALS GRID & CREATE FORM */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          {goals.length === 0 ? (
            <SpotlightBento className="p-8 text-center flex flex-col items-center gap-3">
              <img
                src="/assets/aistudio/Mascote_Tapioca_Sorridente_e049c6ad.png"
                alt="Mascote Tapioca Pay"
                className="w-16 h-16 object-contain"
              />
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[#0E2A12] dark:text-[#FBF6EA]">
                  Nenhuma meta cadastrada ainda
                </h3>
                <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] max-w-md mx-auto">
                  Defina um novo objetivo para o casal no formulário ao lado ou sincronize sua conta Open Finance para acompanhar investimentos CDB/RDB.
                </p>
              </div>
            </SpotlightBento>
          ) : (
            goals.map((goal) => {
            const safeCurrent = Math.max(0, Number(goal.currentAmount) || 0);
            const safeTarget = Math.max(1, Number(goal.targetAmount) || 1);
            const pct = Math.min(100, Math.round((safeCurrent / safeTarget) * 100));
            const remaining = Math.max(0, safeTarget - safeCurrent);

            const quickSmall = safeTarget <= 1000 ? 50 : 150;
            const quickLarge = safeTarget <= 1000 ? 200 : 500;
            const monthlyCdiYield = safeCurrent * 0.0089;

            return (
              <SpotlightBento key={goal.id} hoverLift className="p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <CircularGaugeSvg
                      valuePct={pct}
                      size={54}
                      strokeWidth={4.5}
                      trackColor="rgba(14,77,42,0.14)"
                      fillColor="#79C70D"
                      label={`${pct}%`}
                      labelClassName="text-[#0E2A12] dark:text-[#FBF6EA]"
                    />
                    <div className="min-w-0">
                      <div className="text-xs text-[#4D6250] dark:text-[#B5CEBC]">
                        {goal.category} · Prazo: {goal.deadline}
                      </div>
                      <h2 className="font-broadsheet text-xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] mt-0.5 leading-snug">
                        {goal.title}
                      </h2>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
                    <button
                      type="button"
                      disabled={contributingKey !== null}
                      onClick={() => handleSafeContribute(goal.id, quickSmall, `${goal.id}-small`)}
                      className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 text-xs font-bold font-display-num text-[#0E2A12] dark:text-[#FBF6EA] glass-row xbox-tile rounded-2xl whitespace-nowrap cursor-pointer tabular-nums disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {contributingKey === `${goal.id}-small` ? 'Salvando…' : `+ R$ ${quickSmall}`}
                    </button>
                    <button
                      type="button"
                      disabled={contributingKey !== null}
                      onClick={() => handleSafeContribute(goal.id, quickLarge, `${goal.id}-large`)}
                      className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 text-xs font-bold font-display-num text-[#0E2A12] bg-[#79C70D] hover:bg-[#6FB70B] rounded-2xl xbox-tile whitespace-nowrap cursor-pointer tabular-nums disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {contributingKey === `${goal.id}-large` ? 'Salvando…' : `+ R$ ${quickLarge}`}
                    </button>
                    <button
                      type="button"
                      disabled={contributingKey !== null}
                      onClick={() => {
                        setContributeError(null);
                        setCustomGoalId((prev) => (prev === goal.id ? null : goal.id));
                      }}
                      className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-xs sm:text-[11px] font-bold text-[#4D6250] dark:text-[#B5CEBC] hover:text-[#0E2A12] dark:hover:text-[#FBF6EA] rounded-2xl transition-colors cursor-pointer disabled:opacity-60"
                    >
                      Outro
                    </button>
                  </div>
                </div>

                {contributeError && customGoalId === goal.id && (
                  <p className="text-xs font-semibold text-[#C83E2B] dark:text-[#F9735B]">
                    {contributeError}
                  </p>
                )}

                {customGoalId === goal.id && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const val = Number(customAmountInput.replace(',', '.'));
                      if (isNaN(val) || val <= 0) {
                        setContributeError('Informe um valor de aporte maior que zero.');
                        return;
                      }
                      await handleSafeContribute(goal.id, val, `${goal.id}-custom`);
                      setContributeError(null);
                      setCustomGoalId(null);
                    }}
                    className="p-3.5 rounded-2xl glass-row flex flex-wrap items-center gap-2.5 text-xs"
                  >
                    <span className="text-[#4D6250] dark:text-[#B5CEBC] font-semibold whitespace-nowrap">
                      Aportar R$
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      value={customAmountInput}
                      onChange={(e) => setCustomAmountInput(e.target.value)}
                      className="w-28 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FFFCF5] dark:bg-[#08331B] text-[#0E2A12] dark:text-[#FBF6EA] font-display-num font-bold tabular-nums focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={contributingKey !== null}
                      className="min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-xl bg-[#79C70D] text-[#0E2A12] font-bold cursor-pointer xbox-tile disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {contributingKey === `${goal.id}-custom` ? 'Salvando…' : 'Confirmar'}
                    </button>
                  </form>
                )}

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-display-num text-lg font-extrabold text-[#0E2A12] dark:text-[#FBF6EA] tabular-nums">
                      R$ {formatBRL(goal.currentAmount)}{' '}
                      <span className="text-xs text-[#4D6250] dark:text-[#B5CEBC] font-normal">
                        de R$ {formatBRL(goal.targetAmount)}
                      </span>
                    </span>
                    <span className="font-display-num text-sm font-extrabold text-[#0E4D2A] dark:text-[#79C70D] tabular-nums">
                      {pct}% concluído
                    </span>
                  </div>

                  <div className="h-2.5 w-full bg-[#F2EAD7] dark:bg-[#08331B] rounded-lg overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full bg-[#79C70D] rounded-lg transition-all duration-300"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-display-num text-[#4D6250] dark:text-[#B5CEBC] tabular-nums">
                    <span className="flex items-center gap-2">
                      <span>Aporte mensal: R$ {formatBRL(goal.monthlyContribution)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-[#0E4D2A] dark:text-[#79C70D] font-bold">
                        <Sparkles className="w-3 h-3" />
                        +R$ {formatBRL(monthlyCdiYield)}/mês CDI
                      </span>
                    </span>
                    <span className={remaining === 0 ? 'font-bold text-[#0E4D2A] dark:text-[#79C70D]' : ''}>
                      {remaining === 0 ? 'Meta atingida ✓' : `Faltam R$ ${formatBRL(remaining)}`}
                    </span>
                  </div>
                </div>
              </SpotlightBento>
            );
          }))}
        </div>

        {/* CREATE NEW SAVINGS GOAL FORM */}
        <SpotlightBento
          as="section"
          aria-label="Criar Nova Meta de Economia Personalizada"
          className="lg:col-span-4 p-6"
        >
          <div className="flex items-center gap-2.5 mb-4">
            <span className="w-9 h-9 rounded-xl glass-row flex items-center justify-center shrink-0">
              <Target className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D]" />
            </span>
            <h2 className="font-broadsheet text-xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
              Nova Meta do Casal
            </h2>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            <div>
              <label className="block text-[#4D6250] dark:text-[#B5CEBC] font-semibold mb-1.5">
                Nome da Meta
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Viagem, Casa, Reserva..."
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-row text-[#0E2A12] dark:text-[#FBF6EA] placeholder:text-[#4D6250]/70 dark:placeholder:text-[#B5CEBC]/60 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[#4D6250] dark:text-[#B5CEBC] font-semibold mb-1.5">Categoria</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-row text-[#0E2A12] dark:text-[#FBF6EA] focus:outline-none"
              >
                <option value="Nossa Casa">Nossa Casa &amp; Obra</option>
                <option value="Segurança Financeira">Segurança Financeira</option>
                <option value="Estilo de Vida">Viagens &amp; Estilo de Vida</option>
                <option value="Investimentos">Investimentos &amp; CDB</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[#4D6250] dark:text-[#B5CEBC] font-semibold mb-1.5">
                  Valor Alvo (R$)
                </label>
                <input
                  type="number"
                  value={targetAmount}
                  onChange={(e) => setTargetAmount(e.target.value)}
                  placeholder="25000"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-row text-[#0E2A12] dark:text-[#FBF6EA] font-display-num tabular-nums focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[#4D6250] dark:text-[#B5CEBC] font-semibold mb-1.5">
                  Aporte Mensal (R$)
                </label>
                <input
                  type="number"
                  value={monthlyContribution}
                  onChange={(e) => setMonthlyContribution(e.target.value)}
                  placeholder="1500"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-row text-[#0E2A12] dark:text-[#FBF6EA] font-display-num tabular-nums focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[#4D6250] dark:text-[#B5CEBC] font-semibold mb-1.5">
                Prazo Estimado
              </label>
              <input
                type="text"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-row text-[#0E2A12] dark:text-[#FBF6EA] focus:outline-none"
              />
            </div>

            {formError && <p className="text-[#C83E2B] dark:text-[#F9735B] font-semibold">{formError}</p>}

            <ShimmerActionButton
              type="submit"
              variant="lime"
              disabled={submitting}
              className="min-h-[44px] w-full py-2.5 text-xs font-bold rounded-2xl xbox-tile"
            >
              <Plus className="w-4 h-4" />
              <span>{submitting ? 'Salvando meta...' : 'Criar Meta Personalizada'}</span>
            </ShimmerActionButton>
          </form>
        </SpotlightBento>
      </div>
    </div>
  );
}
