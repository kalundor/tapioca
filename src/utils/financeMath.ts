export interface BillItem {
  id: number;
  title: string;
  amount: number;
  dueDay: number;
  category: 'house' | 'personal' | 'card' | 'savings' | 'family';
  isHousingCost: boolean;
  paidBy: 'user' | 'partner';
  isShared: boolean;
  isPaid: boolean;
  monthKey: string;
  iconType: string;
}

export interface CoupleProfile {
  displayName: string;
  partnerName: string;
  userSalary: number;
  partnerSalary: number;
  dayToDayBudget: number;
  pixSettled: boolean;
}

export interface HouseSplitSummary {
  totalHouseBills: number;
  userPaidTotal: number;
  partnerPaidTotal: number;
  userPaidPct: number;
  partnerPaidPct: number;
  eachShare50: number;
  pixSettlementAmount: number; // positive means partner owes user, negative means user owes partner
  whoOwesWhom: 'partner_owes_user' | 'user_owes_partner' | 'settled';
}

export interface PredictedBalanceSummary {
  salary: number;
  userHouseShare: number;
  userHouseSharePct: number;
  personalBillsTotal: number;
  personalBillsPct: number;
  dayToDayBudget: number;
  dayToDayPct: number;
  predictedLeftover: number;
  predictedLeftoverPct: number;
}

export interface HousingBenchmarkSummary {
  userHousingCost: number;
  coupleHousingCost: number;
  activeHousingCost: number;
  activeSalaryBasis: number;
  housingPctOfSalary: number;
  isWithinRecommended30Pct: boolean;
  items: Array<{
    id: number;
    title: string;
    fullAmount: number;
    displayAmount: number;
    iconType: string;
    isEstimated?: boolean;
  }>;
}

export interface CostReductionSuggestion {
  id: string;
  title: string;
  category: string;
  currentMonthlySpend: number;
  potentialMonthlySavings: number;
  annualSavings: number;
  severity: 'high' | 'medium' | 'low';
  reason: string;
  actionLabel: string;
}

export function roundCents(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function calculateHouseSplit(bills: BillItem[]): HouseSplitSummary {
  const sharedHouseBills = bills.filter((b) => b.isShared && b.category === 'house');
  const totalHouseBills = roundCents(sharedHouseBills.reduce((acc, b) => acc + b.amount, 0));
  const userPaidTotal = roundCents(
    sharedHouseBills.filter((b) => b.paidBy === 'user').reduce((acc, b) => acc + b.amount, 0)
  );
  const partnerPaidTotal = roundCents(
    sharedHouseBills.filter((b) => b.paidBy === 'partner').reduce((acc, b) => acc + b.amount, 0)
  );

  const userPaidPct = totalHouseBills > 0 ? roundCents((userPaidTotal / totalHouseBills) * 100) : 50;
  const partnerPaidPct = totalHouseBills > 0 ? roundCents(100 - userPaidPct) : 50;

  const eachShare50 = roundCents(totalHouseBills / 2);
  const diff = roundCents(userPaidTotal - eachShare50);

  let whoOwesWhom: 'partner_owes_user' | 'user_owes_partner' | 'settled' = 'settled';
  if (diff > 0.01) {
    whoOwesWhom = 'partner_owes_user';
  } else if (diff < -0.01) {
    whoOwesWhom = 'user_owes_partner';
  }

  return {
    totalHouseBills,
    userPaidTotal,
    partnerPaidTotal,
    userPaidPct,
    partnerPaidPct,
    eachShare50,
    pixSettlementAmount: Math.abs(diff),
    whoOwesWhom,
  };
}

export function calculatePredictedBalance(
  profile: CoupleProfile,
  bills: BillItem[]
): PredictedBalanceSummary {
  const houseSplit = calculateHouseSplit(bills);
  const salary = roundCents(profile.userSalary);
  const userHouseShare = houseSplit.eachShare50;

  // Personal bills are non-shared bills paid by user
  const personalBillsTotal = roundCents(
    bills
      .filter((b) => !b.isShared && b.paidBy === 'user')
      .reduce((acc, b) => acc + b.amount, 0)
  );

  const dayToDayBudget = roundCents(profile.dayToDayBudget);
  const predictedLeftover = roundCents(
    salary - userHouseShare - personalBillsTotal - dayToDayBudget
  );

  const safeSalary = salary > 0 ? salary : 1;
  const userHouseSharePct = Math.round((userHouseShare / safeSalary) * 100);
  const personalBillsPct = Math.round((personalBillsTotal / safeSalary) * 100);
  const dayToDayPct = Math.round((dayToDayBudget / safeSalary) * 100);
  const predictedLeftoverPct = Math.max(
    0,
    100 - userHouseSharePct - personalBillsPct - dayToDayPct
  );

  return {
    salary,
    userHouseShare,
    userHouseSharePct,
    personalBillsTotal,
    personalBillsPct,
    dayToDayBudget,
    dayToDayPct,
    predictedLeftover,
    predictedLeftoverPct,
  };
}

export function calculateHousingBenchmark(
  profile: CoupleProfile,
  bills: BillItem[],
  mode: 'solo' | 'couple'
): HousingBenchmarkSummary {
  const housingBills = bills
    .filter((b) => b.isHousingCost)
    .sort((a, b) => b.amount - a.amount);
  const coupleHousingCost = roundCents(housingBills.reduce((acc, b) => acc + b.amount, 0));
  const userHousingCost = roundCents(coupleHousingCost / 2);

  const activeHousingCost = mode === 'solo' ? userHousingCost : coupleHousingCost;
  const activeSalaryBasis =
    mode === 'solo'
      ? profile.userSalary
      : roundCents(profile.userSalary + profile.partnerSalary);

  const housingPctOfSalary =
    activeSalaryBasis > 0
      ? Math.round((activeHousingCost / activeSalaryBasis) * 100)
      : 0;

  const items = housingBills.map((b) => ({
    id: b.id,
    title: b.title,
    fullAmount: b.amount,
    displayAmount: mode === 'solo' ? roundCents(b.amount / 2) : b.amount,
    iconType: b.iconType,
    isEstimated: b.title.toLowerCase().includes('apartamento') || b.title.toLowerCase().includes('obra'),
  }));

  return {
    userHousingCost,
    coupleHousingCost,
    activeHousingCost,
    activeSalaryBasis,
    housingPctOfSalary,
    isWithinRecommended30Pct: housingPctOfSalary <= 30,
    items,
  };
}

export function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function splitBRLParts(value: number): { integerPart: string; centsPart: string } {
  const formatted = formatBRL(Math.abs(value));
  const [integerPart, centsPart] = formatted.split(',');
  return {
    integerPart: (value < 0 ? '-' : '') + integerPart,
    centsPart: centsPart || '00',
  };
}

export type ExpenseCategoryId =
  | 'moradia'
  | 'cartoes'
  | 'alimentacao'
  | 'reserva'
  | 'lazer';

export interface MonthlyExpensePoint {
  monthKey: string;
  monthLabel: string;
  fullMonthLabel: string;
  income: number;
  moradia: number;
  cartoes: number;
  alimentacao: number;
  reserva: number;
  lazer: number;
  totalSpent: number;
  leftover: number;
  isEstimated?: boolean;
  dataSource?: 'pluggy_real' | 'planejamento';
}

export interface ZoomedExpensePoint extends MonthlyExpensePoint {
  filteredTotal: number;
  categoryValues: Record<ExpenseCategoryId, number>;
}

export interface ExpenseExplorerResult {
  points: ZoomedExpensePoint[];
  windowTotal: number;
  windowAverage: number;
  peakMonth: { label: string; amount: number };
  lowestMonth: { label: string; amount: number };
  momDeltaPct: number;
  yAxisMax: number;
  categoryTotals: Record<ExpenseCategoryId, { amount: number; pct: number }>;
}

export interface TransactionLike {
  id: number;
  description: string;
  merchant: string;
  amount: number;
  category: string;
  date: string;
  accountName: string;
  source: string;
  isRecurring?: boolean;
  owner?: 'user' | 'partner';
}

export function cleanTxDescription(desc: string): string {
  return (desc || '').replace(/\|/g, ' · ').replace(/\s+/g, ' ').trim();
}

export function isIncomeTransaction(tx: TransactionLike): boolean {
  const lower = (tx.description || '').toLowerCase();
  const cat = (tx.category || '').toLowerCase();
  return (
    cat === 'salary' ||
    cat === 'proceeds interests and dividends' ||
    lower.includes('pix recebido') ||
    lower.includes('liquido de vencimento') ||
    lower.includes('rendimento') ||
    lower.includes('estorno')
  );
}

export function isInternalTransferTransaction(tx: TransactionLike): boolean {
  const lower = (tx.description || '').toLowerCase();
  const cat = (tx.category || '').toLowerCase();
  return (
    cat === 'same person transfer' ||
    cat === 'same person transfer - cash' ||
    cat === 'credit card payment' ||
    lower.includes('alan pires reigada') ||
    lower.includes('pagamento de fatura') ||
    lower.includes('pagto de fatura')
  );
}

export interface DailySpendPoint {
  id: number;
  day: string;
  dateLabel: string;
  dateKey: string;
  spent: number;
}

const WEEKDAY_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTH_PT_SHORT = [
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

export function buildRecentDailySpendSeries(transactions: TransactionLike[]): {
  points: DailySpendPoint[];
  rangeLabel: string;
  deltaPct: number;
  weeklyTotal: number;
} {
  const spendByDate = new Map<string, number>();

  for (const tx of transactions) {
    if (!tx.date || isIncomeTransaction(tx) || isInternalTransferTransaction(tx)) continue;
    const key = tx.date.slice(0, 10);
    spendByDate.set(key, roundCents((spendByDate.get(key) || 0) + Math.abs(tx.amount)));
  }

  const sortedDates = Array.from(spendByDate.keys()).sort((a, b) => a.localeCompare(b));
  const last7Dates = sortedDates.slice(-7);
  const prev7Dates = sortedDates.slice(-14, -7);

  if (last7Dates.length === 0) {
    return {
      points: [],
      rangeLabel: 'Sem lançamentos',
      deltaPct: 0,
      weeklyTotal: 0,
    };
  }

  const points: DailySpendPoint[] = last7Dates.map((dateKey, idx) => {
    const [y, m, d] = dateKey.split('-').map(Number);
    const utcDate = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
    const dayName = WEEKDAY_PT[utcDate.getUTCDay()];
    const monthName = MONTH_PT_SHORT[(m || 1) - 1] || 'Nov';
    return {
      id: idx,
      day: dayName,
      dateLabel: `${String(d).padStart(2, '0')} ${monthName}`,
      dateKey,
      spent: roundCents(spendByDate.get(dateKey) || 0),
    };
  });

  const weeklyTotal = roundCents(points.reduce((acc, p) => acc + p.spent, 0));
  const prevTotal = roundCents(
    prev7Dates.reduce((acc, k) => acc + (spendByDate.get(k) || 0), 0)
  );
  const deltaPct =
    prevTotal > 0 ? Math.round(((weeklyTotal - prevTotal) / prevTotal) * 100) : 0;

  const rangeLabel = `${points[0].dateLabel} – ${points[points.length - 1].dateLabel}`;
  return { points, rangeLabel, deltaPct, weeklyTotal };
}

export interface MonthlyCashFlowPoint {
  monthKey: string;
  month: string;
  income: number;
  house: number;
  personal: number;
  leftover: number;
  isEstimated?: boolean;
  dataSource?: 'pluggy_real' | 'planejamento';
}

const MONTH_PT_FULL = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

function formatMonthLabelPt(monthKey: string): { short: string; full: string } {
  const [yearStr, monthStr] = monthKey.split('-');
  const mIdx = Math.max(0, Math.min(11, (Number(monthStr) || 1) - 1));
  const short = MONTH_PT_SHORT[mIdx] || monthKey;
  const fullName = MONTH_PT_FULL[mIdx] || monthKey;
  return {
    short,
    full: `${fullName} ${yearStr || ''}`.trim(),
  };
}

export function buildMonthlyCashFlowHistory(
  transactions: TransactionLike[],
  bills: BillItem[],
  profile: CoupleProfile
): MonthlyCashFlowPoint[] {
  const realTxs = transactions.filter((tx) => tx.source === 'pluggy_live');
  const scopeTxs = realTxs.length > 0 ? realTxs : transactions;

  const monthBuckets = new Map<
    string,
    { income: number; house: number; personal: number }
  >();

  for (const tx of scopeTxs) {
    if (!tx.date || isInternalTransferTransaction(tx)) continue;
    const mk = tx.date.slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(mk)) continue;
    const cur = monthBuckets.get(mk) || { income: 0, house: 0, personal: 0 };
    const val = Math.abs(Number(tx.amount) || 0);

    if (isIncomeTransaction(tx)) {
      cur.income = roundCents(cur.income + val);
    } else {
      const cat = (tx.category || '').toLowerCase();
      if (
        cat.includes('grocer') ||
        cat.includes('housing') ||
        cat.includes('telecom') ||
        cat.includes('internet') ||
        cat.includes('health') ||
        cat.includes('pharm') ||
        cat.includes('houseware')
      ) {
        cur.house = roundCents(cur.house + val);
      } else {
        cur.personal = roundCents(cur.personal + val);
      }
    }
    monthBuckets.set(mk, cur);
  }

  const keys = Array.from(monthBuckets.keys()).sort((a, b) => a.localeCompare(b)).slice(-6);
  if (keys.length > 0) {
    return keys.map((mk) => {
      const [, m] = mk.split('-').map(Number);
      const bucket = monthBuckets.get(mk)!;
      const leftover = roundCents(Math.max(0, bucket.income - bucket.house - bucket.personal));
      return {
        monthKey: mk,
        month: MONTH_PT_SHORT[(m || 1) - 1] || mk,
        income: roundCents(bucket.income),
        house: bucket.house,
        personal: bucket.personal,
        leftover,
        isEstimated: false,
        dataSource: 'pluggy_real',
      };
    });
  }

  const pred = calculatePredictedBalance(profile, bills);
  if (pred.salary <= 0 && bills.length === 0) {
    return [];
  }
  return [
    {
      monthKey: 'planejamento',
      month: 'Plan.',
      income: pred.salary,
      house: pred.userHouseShare,
      personal: pred.personalBillsTotal,
      leftover: Math.max(0, pred.predictedLeftover),
      isEstimated: true,
      dataSource: 'planejamento',
    },
  ];
}

export function deriveCostReductionSuggestions(
  transactions: TransactionLike[],
  bills: BillItem[]
): CostReductionSuggestion[] {
  const realTxs = transactions.filter((t) => t.source === 'pluggy_live');
  const sourcePool = realTxs.length > 0 ? realTxs : transactions;
  const recentTxs = sourcePool.filter(
    (t) => !isInternalTransferTransaction(t) && !isIncomeTransaction(t)
  );
  if (recentTxs.length === 0 && bills.length === 0) return [];

  const activeMonth = recentTxs[0]?.date?.slice(0, 7) || '';
  const monthTxs = activeMonth
    ? recentTxs.filter((t) => t.date.startsWith(activeMonth))
    : recentTxs;
  const scopeTxs = monthTxs.length >= 3 ? monthTxs : recentTxs.slice(0, 80);

  const rideTxs = scopeTxs.filter(
    (t) =>
      t.category === 'Taxi and ride-hailing' ||
      t.description.toLowerCase().includes('uber') ||
      t.description.toLowerCase().includes('99')
  );
  const rideSum = roundCents(rideTxs.reduce((acc, t) => acc + Math.abs(t.amount), 0));

  const foodTxs = scopeTxs.filter(
    (t) =>
      t.category === 'Eating out' ||
      t.category === 'Food delivery' ||
      t.category === 'Food and drinks' ||
      t.description.toLowerCase().includes('cafe') ||
      t.description.toLowerCase().includes('ifood')
  );
  const foodSum = roundCents(foodTxs.reduce((acc, t) => acc + Math.abs(t.amount), 0));

  const telecomBills = bills.filter(
    (b) =>
      b.title.toLowerCase().includes('claro') ||
      b.title.toLowerCase().includes('telecom') ||
      b.title.toLowerCase().includes('internet')
  );
  const telecomSum = roundCents(
    telecomBills.reduce((acc, b) => acc + b.amount, 0) ||
      scopeTxs
        .filter((t) => t.category === 'Telecommunications' || t.category === 'Internet')
        .reduce((acc, t) => acc + Math.abs(t.amount), 0)
  );

  const suggestions: CostReductionSuggestion[] = [];

  if (rideSum > 0) {
    const rideSave = roundCents(rideSum * 0.35);
    suggestions.push({
      id: 'cut-uber-99',
      title: 'Consolidar corridas curtas de aplicativo (Uber & 99)',
      category: 'Transporte & Mobilidade',
      currentMonthlySpend: rideSum,
      potentialMonthlySavings: rideSave,
      annualSavings: roundCents(rideSave * 12),
      severity: 'high',
      reason: `Identificamos ${rideTxs.length} viagens neste ciclo somando R$ ${formatBRL(
        rideSum
      )}. Combinar deslocamentos curtos reduz até 35% do gasto mensal.`,
      actionLabel: `Direcionar R$ ${Math.round(rideSave)}/mês ao CDB`,
    });
  }

  if (foodSum > 0) {
    const foodSave = roundCents(foodSum * 0.25);
    suggestions.push({
      id: 'cut-cafes-lazer',
      title: 'Definir teto semanal para Cafés & Delivery fora de casa',
      category: 'Alimentação & Restaurantes',
      currentMonthlySpend: foodSum,
      potentialMonthlySavings: foodSave,
      annualSavings: roundCents(foodSave * 12),
      severity: 'medium',
      reason: `${foodTxs.length} compras registradas em alimentação fora de casa (R$ ${formatBRL(
        foodSum
      )} no ciclo). Um teto semanal libera fluxo direto para reservas.`,
      actionLabel: `Aplicar meta de R$ ${Math.round(foodSave)}/mês`,
    });
  }

  if (telecomSum > 0) {
    const telecomSave = roundCents(telecomSum * 0.22);
    suggestions.push({
      id: 'cut-telecom',
      title: 'Otimizar pacote Claro Móvel & Banda Larga',
      category: 'Telecom & Assinaturas',
      currentMonthlySpend: telecomSum,
      potentialMonthlySavings: telecomSave,
      annualSavings: roundCents(telecomSave * 12),
      severity: 'low',
      reason: `Custo recorrente identificado de R$ ${formatBRL(
        telecomSum
      )}/mês. Unificar fatura recorrente reduz encargos avulsos.`,
      actionLabel: `Aplicar economia de R$ ${Math.round(telecomSave)}/mês`,
    });
  }

  return suggestions;
}

export function buildAnnualExpenseSeries(
  bills: BillItem[],
  userSalary = 0,
  transactions: TransactionLike[] = [],
  options?: { includePlanning?: boolean }
): MonthlyExpensePoint[] {
  const realTxs = transactions.filter((tx) => tx.source === 'pluggy_live');
  const scopeTxs = realTxs.length > 0 ? realTxs : transactions;

  const liveByMonth = new Map<
    string,
    {
      income: number;
      moradia: number;
      cartoes: number;
      alimentacao: number;
      reserva: number;
      lazer: number;
    }
  >();

  for (const tx of scopeTxs) {
    if (!tx.date || isInternalTransferTransaction(tx)) continue;
    const mk = tx.date.slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(mk)) continue;
    const bucket = liveByMonth.get(mk) || {
      income: 0,
      moradia: 0,
      cartoes: 0,
      alimentacao: 0,
      reserva: 0,
      lazer: 0,
    };
    const amt = Math.abs(Number(tx.amount) || 0);
    if (isIncomeTransaction(tx)) {
      bucket.income = roundCents(bucket.income + amt);
    } else {
      const cat = (tx.category || '').toLowerCase();
      if (
        cat.includes('housing') ||
        cat.includes('telecom') ||
        cat.includes('internet') ||
        cat.includes('health') ||
        cat.includes('pharm') ||
        cat.includes('houseware')
      ) {
        bucket.moradia = roundCents(bucket.moradia + amt);
      } else if (cat.includes('invest')) {
        bucket.reserva = roundCents(bucket.reserva + amt);
      } else if (
        cat.includes('grocer') ||
        cat.includes('eating') ||
        cat.includes('food')
      ) {
        bucket.alimentacao = roundCents(bucket.alimentacao + amt);
      } else if (
        cat.includes('credit') ||
        tx.accountName.toLowerCase().includes('gold') ||
        tx.accountName.toLowerCase().includes('cart')
      ) {
        bucket.cartoes = roundCents(bucket.cartoes + amt);
      } else {
        bucket.lazer = roundCents(bucket.lazer + amt);
      }
    }
    liveByMonth.set(mk, bucket);
  }

  const sortedKeys = Array.from(liveByMonth.keys()).sort((a, b) => a.localeCompare(b));
  const realPoints: MonthlyExpensePoint[] = sortedKeys.map((mk) => {
    const bucket = liveByMonth.get(mk)!;
    const labels = formatMonthLabelPt(mk);
    const totalSpent = roundCents(
      bucket.moradia + bucket.cartoes + bucket.alimentacao + bucket.reserva + bucket.lazer
    );
    const leftover = roundCents(Math.max(0, bucket.income - totalSpent));
    return {
      monthKey: mk,
      monthLabel: labels.short,
      fullMonthLabel: labels.full,
      income: roundCents(bucket.income),
      moradia: bucket.moradia,
      cartoes: bucket.cartoes,
      alimentacao: bucket.alimentacao,
      reserva: bucket.reserva,
      lazer: bucket.lazer,
      totalSpent,
      leftover,
      isEstimated: false,
      dataSource: 'pluggy_real',
    };
  });

  const shouldAppendPlanning = Boolean(options?.includePlanning) || realPoints.length === 0;
  if (shouldAppendPlanning && (bills.length > 0 || userSalary > 0)) {
    const predicted = calculatePredictedBalance(
      {
        displayName: 'Alan Pires',
        partnerName: 'Larissa Ferraz',
        userSalary,
        partnerSalary: 0,
        dayToDayBudget: 0,
        pixSettled: false,
      },
      bills
    );
    const planMoradia = roundCents(predicted.userHouseShare);
    const planCartoes = roundCents(
      bills
        .filter((b) => !b.isShared && b.category === 'card')
        .reduce((acc, b) => acc + b.amount, 0)
    );
    const planReserva = roundCents(
      bills
        .filter((b) => !b.isShared && b.category === 'savings')
        .reduce((acc, b) => acc + b.amount, 0)
    );
    const planOthers = roundCents(
      Math.max(0, predicted.personalBillsTotal - planCartoes - planReserva)
    );
    const totalPlanSpent = roundCents(planMoradia + planCartoes + planReserva + planOthers);
    const planLeftover = roundCents(Math.max(0, userSalary - totalPlanSpent));

    realPoints.push({
      monthKey: 'planejamento',
      monthLabel: 'Plan.',
      fullMonthLabel: 'Planejamento Mensal (Estimativa)',
      income: roundCents(userSalary),
      moradia: planMoradia,
      cartoes: planCartoes,
      alimentacao: 0,
      reserva: planReserva,
      lazer: planOthers,
      totalSpent: totalPlanSpent,
      leftover: planLeftover,
      isEstimated: true,
      dataSource: 'planejamento',
    });
  }

  return realPoints;
}

export function filterAndZoomExpenseSeries(
  series: MonthlyExpensePoint[],
  options: {
    activeCategories: ExpenseCategoryId[];
    startIndex: number;
    endIndex: number;
    zoomScale?: number;
  }
): ExpenseExplorerResult {
  const allCats: ExpenseCategoryId[] = [
    'moradia',
    'cartoes',
    'alimentacao',
    'reserva',
    'lazer',
  ];
  const selectedCats =
    options.activeCategories.length > 0 ? options.activeCategories : allCats;

  if (series.length === 0) {
    return {
      points: [],
      windowTotal: 0,
      windowAverage: 0,
      peakMonth: { label: '—', amount: 0 },
      lowestMonth: { label: '—', amount: 0 },
      momDeltaPct: 0,
      yAxisMax: 1000,
      categoryTotals: {
        moradia: { amount: 0, pct: 0 },
        cartoes: { amount: 0, pct: 0 },
        alimentacao: { amount: 0, pct: 0 },
        reserva: { amount: 0, pct: 0 },
        lazer: { amount: 0, pct: 0 },
      },
    };
  }

  const safeStart = Math.max(0, Math.min(options.startIndex, series.length - 1));
  const safeEnd = Math.max(safeStart, Math.min(options.endIndex, series.length - 1));
  const sliced = series.slice(safeStart, safeEnd + 1);

  const categorySums: Record<ExpenseCategoryId, number> = {
    moradia: 0,
    cartoes: 0,
    alimentacao: 0,
    reserva: 0,
    lazer: 0,
  };

  const points: ZoomedExpensePoint[] = sliced.map((pt) => {
    const categoryValues: Record<ExpenseCategoryId, number> = {
      moradia: selectedCats.includes('moradia') ? pt.moradia : 0,
      cartoes: selectedCats.includes('cartoes') ? pt.cartoes : 0,
      alimentacao: selectedCats.includes('alimentacao') ? pt.alimentacao : 0,
      reserva: selectedCats.includes('reserva') ? pt.reserva : 0,
      lazer: selectedCats.includes('lazer') ? pt.lazer : 0,
    };

    allCats.forEach((c) => {
      categorySums[c] = roundCents(categorySums[c] + pt[c]);
    });

    const filteredTotal = roundCents(
      Object.values(categoryValues).reduce((acc, v) => acc + v, 0)
    );

    return {
      ...pt,
      filteredTotal,
      categoryValues,
    };
  });

  const windowTotal = roundCents(
    points.reduce((acc, p) => acc + p.filteredTotal, 0)
  );
  const windowAverage =
    points.length > 0 ? roundCents(windowTotal / points.length) : 0;

  let peakMonth = { label: points[0]?.monthLabel || '—', amount: points[0]?.filteredTotal || 0 };
  let lowestMonth = { label: points[0]?.monthLabel || '—', amount: points[0]?.filteredTotal || 0 };

  for (const p of points) {
    if (p.filteredTotal >= peakMonth.amount) {
      peakMonth = { label: p.monthLabel, amount: p.filteredTotal };
    }
    if (p.filteredTotal <= lowestMonth.amount) {
      lowestMonth = { label: p.monthLabel, amount: p.filteredTotal };
    }
  }

  const lastPt = points[points.length - 1];
  const prevPt = points.length >= 2 ? points[points.length - 2] : lastPt;
  const momDeltaPct =
    prevPt && prevPt.filteredTotal > 0
      ? roundCents(((lastPt.filteredTotal - prevPt.filteredTotal) / prevPt.filteredTotal) * 100)
      : 0;

  const zoomScale = options.zoomScale && options.zoomScale > 0 ? options.zoomScale : 1;
  const rawMax = Math.max(100, ...points.map((p) => p.filteredTotal));
  const yAxisMax = roundCents(Math.max(rawMax * 0.65, (rawMax * 1.12) / zoomScale));

  const grandAllCatSum = Math.max(
    1,
    Object.values(categorySums).reduce((a, b) => a + b, 0)
  );
  const categoryTotals: Record<ExpenseCategoryId, { amount: number; pct: number }> = {
    moradia: {
      amount: categorySums.moradia,
      pct: Math.round((categorySums.moradia / grandAllCatSum) * 100),
    },
    cartoes: {
      amount: categorySums.cartoes,
      pct: Math.round((categorySums.cartoes / grandAllCatSum) * 100),
    },
    alimentacao: {
      amount: categorySums.alimentacao,
      pct: Math.round((categorySums.alimentacao / grandAllCatSum) * 100),
    },
    reserva: {
      amount: categorySums.reserva,
      pct: Math.round((categorySums.reserva / grandAllCatSum) * 100),
    },
    lazer: {
      amount: categorySums.lazer,
      pct: Math.round((categorySums.lazer / grandAllCatSum) * 100),
    },
  };

  return {
    points,
    windowTotal,
    windowAverage,
    peakMonth,
    lowestMonth,
    momDeltaPct,
    yAxisMax,
    categoryTotals,
  };
}

