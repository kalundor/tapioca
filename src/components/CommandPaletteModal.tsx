import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Search,
  LayoutGrid,
  CreditCard,
  BarChart3,
  PiggyBank,
  Building2,
  Wallet,
  Share2,
  Plus,
  Bot,
  RefreshCw,
  Sun,
  Moon,
  X,
  ArrowRight,
  Receipt,
  Tag,
  Landmark,
} from 'lucide-react';
import { formatBRL, cleanTxDescription, type BillItem } from '../utils/financeMath';
import type { TransactionRecord } from './CashFlowReportsView';
import type { CreditCardRecord } from './OverviewView';
import type { PluggyConnectionSlot } from './CardsPluggyView';
import { EditorialModalShell } from './MotionPrimitives';

type AppSection =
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

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  bills: BillItem[];
  transactions: TransactionRecord[];
  accountSlots?: PluggyConnectionSlot[];
  creditCards?: CreditCardRecord[];
  darkMode: boolean;
  onToggleTheme: () => void;
  onNavigate: (sec: AppSection) => void;
  onOpenNewBill: () => void;
  onOpenCopilot: () => void;
  onQuickSyncPluggy: () => void;
  onOpenLedgerWithSearch?: (query: string) => void;
  onOpenCardInvoice?: (card: CreditCardRecord) => void;
}

interface SearchResultItem {
  id: string;
  group: 'actions' | 'accounts' | 'categories' | 'bills' | 'transactions';
  label: string;
  sublabel?: string;
  hint?: string;
  kbd?: string;
  rightText?: string;
  icon: React.ReactNode;
  run: () => void;
}

export function CommandPaletteModal({
  isOpen,
  onClose,
  bills,
  transactions,
  accountSlots = [],
  creditCards = [],
  darkMode,
  onToggleTheme,
  onNavigate,
  onOpenNewBill,
  onOpenCopilot,
  onQuickSyncPluggy,
  onOpenLedgerWithSearch,
  onOpenCardInvoice,
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  const actions = useMemo<SearchResultItem[]>(
    () => [
      {
        id: 'act-copilot',
        group: 'actions',
        label: 'Abrir Copiloto Tapioca AI (Gemini & Voz)',
        hint: 'Chat & Voz',
        icon: <Bot className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D]" />,
        run: () => {
          onClose();
          onOpenCopilot();
        },
      },
      {
        id: 'act-bill',
        group: 'actions',
        label: 'Adicionar Nova Despesa ou Conta',
        hint: 'Lançamento',
        kbd: 'N',
        icon: <Plus className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D]" />,
        run: () => {
          onClose();
          onOpenNewBill();
        },
      },
      {
        id: 'act-sync',
        group: 'actions',
        label: 'Sincronizar Contas Pluggy (Alan & Larissa)',
        hint: 'Open Finance',
        icon: <RefreshCw className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D]" />,
        run: () => {
          onClose();
          onQuickSyncPluggy();
        },
      },
      {
        id: 'act-theme',
        group: 'actions',
        label: darkMode
          ? 'Mudar para Tema Claro (Creme #FBF6EA)'
          : 'Mudar para Tema Escuro (Floresta #08331B)',
        hint: 'Aparência',
        icon: darkMode ? (
          <Sun className="w-4 h-4 text-[#79C70D]" />
        ) : (
          <Moon className="w-4 h-4 text-[#0E4D2A]" />
        ),
        run: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        id: 'nav-overview',
        group: 'actions',
        label: 'Visão Geral & Saldo Consolidado',
        hint: '01 / Geral',
        kbd: '1',
        icon: <LayoutGrid className="w-4 h-4" />,
        run: () => {
          onNavigate('overview');
          onClose();
        },
      },
      {
        id: 'nav-ledger',
        group: 'actions',
        label: 'Extrato Completo Open Finance',
        hint: '02 / Extrato',
        kbd: 'E',
        icon: <Receipt className="w-4 h-4" />,
        run: () => {
          if (onOpenLedgerWithSearch) {
            onOpenLedgerWithSearch(query.trim());
          } else {
            onNavigate('ledger');
          }
          onClose();
        },
      },
      {
        id: 'nav-couple',
        group: 'actions',
        label: 'Divisão do Casal 50/50 & Acerto Pix',
        hint: '03 / Casal',
        kbd: 'C',
        icon: <Building2 className="w-4 h-4" />,
        run: () => {
          onNavigate('couple');
          onClose();
        },
      },
      {
        id: 'nav-cashflow',
        group: 'actions',
        label: 'Gráficos de Gastos & Mapa D3 de Categorias',
        hint: '04 / Gráficos',
        kbd: '2',
        icon: <BarChart3 className="w-4 h-4" />,
        run: () => {
          onNavigate('cashflow');
          onClose();
        },
      },
      {
        id: 'nav-flow',
        group: 'actions',
        label: 'Fluxo Mensal & Matriz Orçamentária',
        hint: '05 / Fluxo',
        kbd: 'F',
        icon: <BarChart3 className="w-4 h-4" />,
        run: () => {
          onNavigate('flow');
          onClose();
        },
      },
      {
        id: 'nav-cards',
        group: 'actions',
        label: 'Cartões & Conexões Open Finance',
        hint: '06 / Cartões',
        kbd: '3',
        icon: <CreditCard className="w-4 h-4" />,
        run: () => {
          onNavigate('cards');
          onClose();
        },
      },
      {
        id: 'nav-house',
        group: 'actions',
        label: 'Contas da Casa & Vencimentos',
        hint: '07 / Contas',
        kbd: '4',
        icon: <Building2 className="w-4 h-4" />,
        run: () => {
          onNavigate('house');
          onClose();
        },
      },
      {
        id: 'nav-savings',
        group: 'actions',
        label: 'Metas do Casal & Investimentos CDB',
        hint: '08 / Metas',
        kbd: '5',
        icon: <PiggyBank className="w-4 h-4" />,
        run: () => {
          onNavigate('savings');
          onClose();
        },
      },
      {
        id: 'nav-simulate',
        group: 'actions',
        label: 'Simulador What-If & Rendimento CDI',
        hint: '09 / Simular',
        kbd: 'S',
        icon: <BarChart3 className="w-4 h-4" />,
        run: () => {
          onNavigate('simulate');
          onClose();
        },
      },
      {
        id: 'nav-alerts',
        group: 'actions',
        label: 'Alertas & Tetos de Gastos por Categoria',
        hint: '10 / Alertas',
        kbd: 'A',
        icon: <BarChart3 className="w-4 h-4" />,
        run: () => {
          onNavigate('alerts');
          onClose();
        },
      },
      {
        id: 'nav-income',
        group: 'actions',
        label: 'Ajustes de Renda & Regras de Rateio',
        hint: '11 / Ajustes',
        kbd: '6',
        icon: <Wallet className="w-4 h-4" />,
        run: () => {
          onNavigate('income');
          onClose();
        },
      },
      {
        id: 'nav-workspace',
        group: 'actions',
        label: 'Google Workspace Hub (Sheets, Drive, Calendar)',
        hint: '12 / Workspace',
        kbd: '7',
        icon: <Share2 className="w-4 h-4" />,
        run: () => {
          onNavigate('workspace');
          onClose();
        },
      },
    ],
    [
      darkMode,
      onClose,
      onNavigate,
      onOpenCopilot,
      onOpenLedgerWithSearch,
      onOpenNewBill,
      onQuickSyncPluggy,
      onToggleTheme,
      query,
    ]
  );

  const q = query.trim().toLowerCase();

  // Dynamic accounts & credit cards search
  const accountItems = useMemo<SearchResultItem[]>(() => {
    const items: SearchResultItem[] = [];
    for (const slot of accountSlots) {
      if (slot.status !== 'connected') continue;
      const text = `${slot.ownerName} ${slot.institutionName} ${slot.roleLabel}`.toLowerCase();
      if (q && !text.includes(q)) continue;
      items.push({
        id: `slot-${slot.slot}`,
        group: 'accounts',
        label: `${slot.institutionName} (${slot.ownerName})`,
        sublabel: `${slot.accountsCount} conta(s) · Open Finance`,
        rightText: `R$ ${formatBRL(slot.totalBalance)}`,
        icon: <Landmark className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D]" />,
        run: () => {
          onNavigate('cards');
          onClose();
        },
      });
    }
    for (const card of creditCards) {
      const text = `${card.name} ${card.owner === 'partner' ? 'larissa' : 'alan'} cartao fatura`.toLowerCase();
      if (q && !text.includes(q)) continue;
      items.push({
        id: `card-${card.id}`,
        group: 'accounts',
        label: card.name,
        sublabel: `Fatura · Venc. ${card.dueDate}`,
        rightText: `R$ ${formatBRL(card.currentInvoice)}`,
        icon: <CreditCard className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D]" />,
        run: () => {
          onClose();
          if (onOpenCardInvoice) {
            onOpenCardInvoice(card);
          } else {
            onNavigate('cards');
          }
        },
      });
    }
    return items.slice(0, q ? 6 : 3);
  }, [accountSlots, creditCards, onClose, onNavigate, onOpenCardInvoice, q]);

  // Dynamic categories from real transactions
  const categoryItems = useMemo<SearchResultItem[]>(() => {
    if (!q) return [];
    const map = new Map<string, { total: number; count: number }>();
    for (const tx of transactions) {
      const cat = (tx.category || 'Outros').trim();
      if (!cat.toLowerCase().includes(q)) continue;
      const cur = map.get(cat) || { total: 0, count: 0 };
      cur.total += Math.abs(tx.amount);
      cur.count += 1;
      map.set(cat, cur);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, 4)
      .map(([cat, info]) => ({
        id: `cat-${cat}`,
        group: 'categories',
        label: `Categoria: ${cat}`,
        sublabel: `${info.count} lançamento(s) — abrir no extrato`,
        rightText: `R$ ${formatBRL(info.total)}`,
        icon: <Tag className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D]" />,
        run: () => {
          if (onOpenLedgerWithSearch) {
            onOpenLedgerWithSearch(cat);
          } else {
            onNavigate('cashflow');
          }
          onClose();
        },
      }));
  }, [onClose, onNavigate, onOpenLedgerWithSearch, q, transactions]);

  const filteredActions = useMemo(
    () =>
      actions.filter(
        (a) =>
          !q ||
          a.label.toLowerCase().includes(q) ||
          (a.hint || '').toLowerCase().includes(q)
      ),
    [actions, q]
  );

  const filteredBills = useMemo<SearchResultItem[]>(() => {
    if (!q) return [];
    return bills
      .filter((b) => b.title.toLowerCase().includes(q))
      .slice(0, 5)
      .map((b) => ({
        id: `bill-${b.id}`,
        group: 'bills',
        label: b.title,
        sublabel: `${b.isShared ? '50/50 Casal' : 'Individual'} · Dia ${b.dueDay}`,
        rightText: `R$ ${formatBRL(b.amount)}`,
        icon: <Receipt className="w-3.5 h-3.5 text-[#0E4D2A] dark:text-[#79C70D]" />,
        run: () => {
          onNavigate('house');
          onClose();
        },
      }));
  }, [bills, onClose, onNavigate, q]);

  const filteredTxs = useMemo<SearchResultItem[]>(() => {
    if (!q) return [];
    return transactions
      .filter((t) => {
        const clean = cleanTxDescription(t.description).toLowerCase();
        return (
          clean.includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.accountName.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
        );
      })
      .slice(0, 6)
      .map((tx) => {
        const clean = cleanTxDescription(tx.description);
        return {
          id: `tx-${tx.id}`,
          group: 'transactions',
          label: clean,
          sublabel: `${tx.accountName} · ${tx.category} · ${tx.date}`,
          rightText: `R$ ${formatBRL(Math.abs(tx.amount))}`,
          icon: <Receipt className="w-3.5 h-3.5 text-[#0E4D2A] dark:text-[#79C70D]" />,
          run: () => {
            if (onOpenLedgerWithSearch) {
              onOpenLedgerWithSearch(clean);
            } else {
              onNavigate('ledger');
            }
            onClose();
          },
        };
      });
  }, [onClose, onNavigate, onOpenLedgerWithSearch, q, transactions]);

  const flatItems = useMemo(
    () => [
      ...filteredActions,
      ...accountItems,
      ...categoryItems,
      ...filteredBills,
      ...filteredTxs,
    ],
    [accountItems, categoryItems, filteredActions, filteredBills, filteredTxs]
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [q]);

  useEffect(() => {
    if (activeIndex >= flatItems.length && flatItems.length > 0) {
      setActiveIndex(flatItems.length - 1);
    }
  }, [activeIndex, flatItems.length]);

  useEffect(() => {
    const el = itemRefs.current[activeIndex];
    if (el) {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (flatItems.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActiveIndex(flatItems.length - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = flatItems[activeIndex] || flatItems[0];
      target?.run();
    }
  };

  let runningIndex = 0;

  const renderGroup = (title: string, items: SearchResultItem[], bordered: boolean) => {
    if (items.length === 0) return null;
    return (
      <div
        className={`space-y-1 ${
          bordered ? 'pt-2 border-t border-[#0E4D2A]/10 dark:border-[#FBF6EA]/10' : ''
        }`}
      >
        <div className="px-2.5 py-1 font-eyebrow text-[10px] text-[#4D6250] dark:text-[#B5CEBC]">
          {title}
        </div>
        {items.map((item) => {
          const idx = runningIndex++;
          const isSelected = idx === activeIndex;
          return (
            <button
              key={item.id}
              ref={(node) => {
                itemRefs.current[idx] = node;
              }}
              type="button"
              onMouseEnter={() => setActiveIndex(idx)}
              onClick={item.run}
              className={`w-full min-h-[44px] px-3 py-2 rounded-2xl flex items-center justify-between gap-3 text-left transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[#79C70D] text-[#0E2A12] shadow-sm'
                  : 'hover:bg-[#F2EAD7]/85 dark:hover:bg-[#08331B]/85 text-[#0E2A12] dark:text-[#FBF6EA]'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className={isSelected ? 'text-[#0E2A12]' : ''}>{item.icon}</span>
                <span className="min-w-0">
                  <span className="block font-bold leading-snug">{item.label}</span>
                  {item.sublabel && (
                    <span
                      className={`block text-[11px] ${
                        isSelected
                          ? 'text-[#0E2A12]/80'
                          : 'text-[#4D6250] dark:text-[#B5CEBC]'
                      }`}
                    >
                      {item.sublabel}
                    </span>
                  )}
                </span>
              </span>

              <span className="text-[11px] shrink-0 flex items-center gap-2">
                {item.rightText ? (
                  <span
                    className={`font-display-num tabular-nums font-extrabold ${
                      isSelected ? 'text-[#0E2A12]' : 'text-[#0E4D2A] dark:text-[#79C70D]'
                    }`}
                  >
                    {item.rightText}
                  </span>
                ) : (
                  <>
                    <span className={isSelected ? 'text-[#0E2A12]/80 font-semibold' : 'text-[#4D6250] dark:text-[#B5CEBC]'}>
                      {item.hint}
                    </span>
                    {item.kbd ? (
                      <kbd
                        className={`font-code text-[10px] px-2 py-0.5 rounded-lg font-bold ${
                          isSelected
                            ? 'bg-[#0E2A12] text-[#79C70D]'
                            : 'glass-row text-[#0E4D2A] dark:text-[#79C70D]'
                        }`}
                      >
                        {item.kbd}
                      </kbd>
                    ) : (
                      <ArrowRight className="w-3.5 h-3.5" />
                    )}
                  </>
                )}
              </span>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <EditorialModalShell
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel="Busca rápida e paleta de comandos"
      variant="palette"
      containerClassName="flex items-start justify-center p-2.5 pt-4 sm:p-4 sm:pt-20 overflow-y-auto"
    >
      <div className="glass-card w-full max-w-xl rounded-[26px] shadow-2xl overflow-hidden max-h-[88dvh] flex flex-col">
        <div className="flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3 bg-[#F2EAD7]/75 dark:bg-[#08331B]/75 shrink-0">
          <Search className="w-4 h-4 text-[#0E4D2A] dark:text-[#79C70D] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Buscar contas, lançamentos ou telas..."
            aria-label="Buscar em todo o Tapioca Pay"
            className="flex-1 min-w-0 min-h-[40px] bg-transparent text-sm text-[#0E2A12] dark:text-[#FBF6EA] placeholder:text-[#4D6250] dark:placeholder:text-[#B5CEBC]/70 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Limpar busca"
              className="min-h-[44px] sm:min-h-[36px] px-2.5 rounded-xl text-[11px] font-bold text-[#4D6250] hover:text-[#0E2A12] dark:text-[#B5CEBC] dark:hover:text-[#FBF6EA] cursor-pointer shrink-0"
            >
              Limpar
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar busca"
            className="w-11 h-11 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-[#4D6250] hover:text-[#0E2A12] dark:text-[#B5CEBC] dark:hover:text-[#FBF6EA] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-2.5 sm:p-3 space-y-3 text-xs">
          {renderGroup('Módulos & Ações', filteredActions, false)}
          {renderGroup('Contas & Cartões Conectados', accountItems, filteredActions.length > 0)}
          {renderGroup('Categorias', categoryItems, filteredActions.length + accountItems.length > 0)}
          {renderGroup(
            'Contas da Casa',
            filteredBills,
            filteredActions.length + accountItems.length + categoryItems.length > 0
          )}
          {renderGroup(
            'Lançamentos Open Finance',
            filteredTxs,
            filteredActions.length + accountItems.length + categoryItems.length + filteredBills.length > 0
          )}

          {flatItems.length === 0 && (
            <div className="py-8 text-center text-[#4D6250] dark:text-[#B5CEBC]">
              Nenhum resultado encontrado para &ldquo;{query}&rdquo;.
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 pb-safe bg-[#F2EAD7]/70 dark:bg-[#08331B]/70 flex items-center justify-between gap-2 text-[10px] text-[#4D6250] dark:text-[#B5CEBC] shrink-0">
          <span className="hidden sm:inline">↑↓ navegar · Enter abrir · 1–7 telas · N nova conta</span>
          <span className="sm:hidden">Toque em um resultado para abrir</span>
          <span className="font-bold">ESC fechar</span>
        </div>
      </div>
    </EditorialModalShell>
  );
}
