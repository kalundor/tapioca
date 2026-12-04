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
} from 'lucide-react';
import { formatBRL, type BillItem } from '../utils/financeMath';
import type { TransactionRecord } from './CashFlowReportsView';
import { EditorialModalShell } from './MotionPrimitives';

type AppSection = 'overview' | 'cashflow' | 'cards' | 'house' | 'savings' | 'income' | 'workspace';

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  bills: BillItem[];
  transactions: TransactionRecord[];
  darkMode: boolean;
  onToggleTheme: () => void;
  onNavigate: (sec: AppSection) => void;
  onOpenNewBill: () => void;
  onOpenCopilot: () => void;
  onQuickSyncPluggy: () => void;
}

export function CommandPaletteModal({
  isOpen,
  onClose,
  bills,
  transactions,
  darkMode,
  onToggleTheme,
  onNavigate,
  onOpenNewBill,
  onOpenCopilot,
  onQuickSyncPluggy,
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  const actions = useMemo(
    () => [
      {
        id: 'act-copilot',
        label: 'Abrir Copiloto Tapioca AI (Gemini & Microfone)',
        hint: 'Chat & Voz',
        kbd: '',
        icon: <Bot className="w-4 h-4 text-[#3F8A0E] dark:text-[#8CE02C]" />,
        run: () => {
          onClose();
          onOpenCopilot();
        },
      },
      {
        id: 'act-bill',
        label: 'Adicionar Nova Despesa ou Conta',
        hint: 'Lançamento',
        kbd: 'N',
        icon: <Plus className="w-4 h-4 text-[#3F8A0E] dark:text-[#8CE02C]" />,
        run: () => {
          onClose();
          onOpenNewBill();
        },
      },
      {
        id: 'act-sync',
        label: 'Sincronizar Contas Pluggy (Alan & Larissa)',
        hint: 'Open Finance',
        kbd: '',
        icon: <RefreshCw className="w-4 h-4 text-[#3F8A0E] dark:text-[#8CE02C]" />,
        run: () => {
          onClose();
          onQuickSyncPluggy();
        },
      },
      {
        id: 'act-theme',
        label: darkMode
          ? 'Mudar para Tema Claro (Pérola de Tapioca)'
          : 'Mudar para Tema Escuro (Floresta Profunda)',
        hint: 'Aparência',
        kbd: '',
        icon: darkMode ? <Sun className="w-4 h-4 text-[#8CE02C]" /> : <Moon className="w-4 h-4 text-[#3F8A0E]" />,
        run: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        id: 'nav-overview',
        label: 'Ir para Visão Geral & Saldos',
        hint: 'Geral',
        kbd: '1',
        icon: <LayoutGrid className="w-4 h-4" />,
        run: () => {
          onNavigate('overview');
          onClose();
        },
      },
      {
        id: 'nav-cashflow',
        label: 'Abrir Fluxo de Caixa, Mapa D3, Planilha & Simulador CDI',
        hint: 'Geral',
        kbd: '2',
        icon: <BarChart3 className="w-4 h-4" />,
        run: () => {
          onNavigate('cashflow');
          onClose();
        },
      },
      {
        id: 'nav-cards',
        label: 'Gerenciar Conexões Pluggy (2 Contas) & Cartões',
        hint: 'Geral',
        kbd: '3',
        icon: <CreditCard className="w-4 h-4" />,
        run: () => {
          onNavigate('cards');
          onClose();
        },
      },
      {
        id: 'nav-house',
        label: 'Abrir Casa & Contas 50/50',
        hint: 'Casal',
        kbd: '4',
        icon: <Building2 className="w-4 h-4" />,
        run: () => {
          onNavigate('house');
          onClose();
        },
      },
      {
        id: 'nav-savings',
        label: 'Ver Reservas CDB & Metas',
        hint: 'Patrimônio',
        kbd: '5',
        icon: <PiggyBank className="w-4 h-4" />,
        run: () => {
          onNavigate('savings');
          onClose();
        },
      },
      {
        id: 'nav-income',
        label: 'Ajustar Renda & Divisão do Casal',
        hint: 'Casal',
        kbd: '6',
        icon: <Wallet className="w-4 h-4" />,
        run: () => {
          onNavigate('income');
          onClose();
        },
      },
      {
        id: 'nav-workspace',
        label: 'Abrir Integrações Google Workspace (Sheets, Calendar, Drive)',
        hint: 'Ecossistema',
        kbd: '7',
        icon: <Share2 className="w-4 h-4" />,
        run: () => {
          onNavigate('workspace');
          onClose();
        },
      },
    ],
    [darkMode, onClose, onNavigate, onOpenCopilot, onOpenNewBill, onQuickSyncPluggy, onToggleTheme]
  );

  const q = query.trim().toLowerCase();
  const filteredActions = actions.filter(
    (a) => !q || a.label.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q)
  );
  const filteredBills = q
    ? bills.filter((b) => b.title.toLowerCase().includes(q)).slice(0, 4)
    : [];
  const filteredTxs = q
    ? transactions
        .filter(
          (t) =>
            t.description.toLowerCase().includes(q) ||
            t.accountName.toLowerCase().includes(q)
        )
        .slice(0, 4)
    : [];

  return (
    <EditorialModalShell
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel="Busca rápida e paleta de comandos"
      variant="palette"
      containerClassName="flex items-start justify-center p-4 pt-16 sm:pt-24"
    >
      <div className="bento-card w-full max-w-xl bg-[#FFFCF5] dark:bg-[#0B120E] rounded-2xl border border-[#E2D8C2] dark:border-[#1B2820] shadow-2xl overflow-hidden">
        <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-[#E2D8C2] dark:border-[#1B2820] bg-[#F5EFE3] dark:bg-[#080E0B]">
          <Search className="w-4 h-4 text-[#3F8A0E] dark:text-[#8CE02C] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && filteredActions.length > 0) {
                filteredActions[0].run();
              }
            }}
            placeholder="Buscar lançamento, saltar para tela (1–7), chamar Copiloto AI..."
            className="flex-1 bg-transparent text-sm text-[#0B130F] dark:text-[#F2F6F0] placeholder:text-[#787462] dark:placeholder:text-[#6B7B6E] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar busca"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#5F5D4D] hover:text-[#0B130F] dark:text-[#8B9B8E] dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2.5 space-y-3 text-xs">
          {filteredActions.length > 0 && (
            <div className="space-y-1">
              <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#787462] dark:text-[#6B7B6E]">
                Ações &amp; Navegação Direta
              </div>
              {filteredActions.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={act.run}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl hover:bg-[#EDE5D3]/80 dark:hover:bg-[#111A14] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 font-semibold text-[#0B130F] dark:text-[#F2F6F0] truncate">
                    {act.icon}
                    <span className="truncate">{act.label}</span>
                  </span>
                  <span className="text-[11px] text-[#5F5D4D] dark:text-[#8B9B8E] shrink-0 flex items-center gap-2">
                    <span>{act.hint}</span>
                    {act.kbd ? (
                      <kbd className="font-code text-[10px] px-1.5 py-0.5 rounded-md bg-[#F5EFE3] dark:bg-[#111A14] border border-[#E2D8C2] dark:border-[#1F2E24] text-[#0B130F] dark:text-[#8CE02C]">
                        {act.kbd}
                      </kbd>
                    ) : (
                      <ArrowRight className="w-3 h-3" />
                    )}
                  </span>
                </button>
              ))}
            </div>
          )}

          {filteredBills.length > 0 && (
            <div className="space-y-1 pt-2 border-t border-[#E2D8C2] dark:border-[#1B2820]">
              <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#787462] dark:text-[#6B7B6E]">
                Contas Encontradas
              </div>
              {filteredBills.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    onNavigate('house');
                    onClose();
                  }}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl hover:bg-[#EDE5D3]/80 dark:hover:bg-[#111A14] flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2 font-medium text-[#0B130F] dark:text-[#F2F6F0] truncate">
                    <Receipt className="w-3.5 h-3.5 text-[#3F8A0E] dark:text-[#8CE02C]" />
                    <span className="truncate">{b.title}</span>
                  </span>
                  <span className="font-display-num tabular-nums font-bold text-[#0B130F] dark:text-[#8CE02C] shrink-0">
                    R$ {formatBRL(b.amount)}
                  </span>
                </button>
              ))}
            </div>
          )}

          {filteredTxs.length > 0 && (
            <div className="space-y-1 pt-2 border-t border-[#E2D8C2] dark:border-[#1B2820]">
              <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#787462] dark:text-[#6B7B6E]">
                Movimentações Open Finance
              </div>
              {filteredTxs.map((tx) => (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => {
                    onNavigate('cards');
                    onClose();
                  }}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl hover:bg-[#EDE5D3]/80 dark:hover:bg-[#111A14] flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="truncate font-medium text-[#0B130F] dark:text-[#F2F6F0]">
                    {tx.description} · <span className="text-[#5F5D4D] dark:text-[#8B9B8E]">{tx.accountName}</span>
                  </span>
                  <span className="font-display-num tabular-nums font-bold text-[#0B130F] dark:text-[#F2F6F0] shrink-0">
                    R$ {formatBRL(tx.amount)}
                  </span>
                </button>
              ))}
            </div>
          )}

          {filteredActions.length === 0 && filteredBills.length === 0 && filteredTxs.length === 0 && (
            <div className="py-8 text-center text-[#5F5D4D] dark:text-[#8B9B8E]">
              Nenhum resultado encontrado para &ldquo;{query}&rdquo;.
            </div>
          )}
        </div>

        <div className="px-4 py-2 border-t border-[#E2D8C2] dark:border-[#1B2820] bg-[#F5EFE3]/70 dark:bg-[#080E0B] flex items-center justify-between text-[10px] text-[#5F5D4D] dark:text-[#8B9B8E]">
          <span>Atalhos: 1–7 telas · N novo lançamento · [ retrair menu</span>
          <span>ESC fechar</span>
        </div>
      </div>
    </EditorialModalShell>
  );
}
