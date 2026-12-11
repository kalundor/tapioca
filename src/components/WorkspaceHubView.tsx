import React, { useState } from 'react';
import {
  Calendar,
  Mail,
  HardDrive,
  CheckSquare,
  MessageSquare,
  StickyNote,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { getAccessToken } from '../lib/firebase';
import {
  formatBRL,
  calculateHouseSplit,
  calculatePredictedBalance,
  type BillItem,
  type CoupleProfile,
} from '../utils/financeMath';
import { SpotlightBento, EditorialModalShell } from './MotionPrimitives';

interface WorkspaceHubViewProps {
  profile: CoupleProfile;
  bills: BillItem[];
  isAuthenticated: boolean;
  onRequestGoogleSignIn: () => Promise<void>;
}

interface PendingAction {
  title: string;
  description: string;
  affectedCount: number;
  execute: () => Promise<void>;
}

export function WorkspaceHubView({
  profile,
  bills,
  isAuthenticated,
  onRequestGoogleSignIn,
}: WorkspaceHubViewProps) {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loadingService, setLoadingService] = useState<string | null>(null);
  const [driveFiles, setDriveFiles] = useState<Array<{ id: string; name: string }>>([]);
  const [calendarEvents, setCalendarEvents] = useState<Array<{ id: string; summary: string }>>([]);
  const [gmailSubjects, setGmailSubjects] = useState<string[]>([]);
  const [taskItems, setTaskItems] = useState<Array<{ id: string; title: string }>>([]);
  const [chatSpaces, setChatSpaces] = useState<Array<{ name: string; displayName: string }>>([]);
  const [loadedServices, setLoadedServices] = useState<Record<string, boolean>>({});
  const [pendingConfirmation, setPendingConfirmation] = useState<PendingAction | null>(null);

  const houseSplit = calculateHouseSplit(bills);
  const predicted = calculatePredictedBalance(profile, bills);
  const chatConsoleUrl = 'https://console.cloud.google.com/apis/api/chat.googleapis.com/hangouts-chat';

  const now = new Date();
  const currentMonthRaw = new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
  }).format(now);
  const currentMonthLabel =
    currentMonthRaw.charAt(0).toUpperCase() + currentMonthRaw.slice(1);
  const currentMonthFileSlug = currentMonthLabel.replace(/\s+/g, '-');
  const authBadgeText = isAuthenticated ? 'Conectado' : 'Conectar Google';

  const ensureToken = async (): Promise<string | null> => {
    const token = await getAccessToken();
    if (!token) {
      await onRequestGoogleSignIn();
      return await getAccessToken();
    }
    return token;
  };

  // 1. Google Calendar: Read & Create Bill Due Date Events (with confirmation)
  const handleListCalendarEvents = async () => {
    setLoadingService('calendar');
    setErrorMessage(null);
    try {
      const token = await ensureToken();
      if (!token) return;
      const res = await fetch(
        'https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=5',
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Erro ao consultar Google Calendar');
      setCalendarEvents(
        (data.items || []).map((i: any) => ({
          id: i.id,
          summary: i.summary || 'Evento sem título',
        }))
      );
      setLoadedServices((prev) => ({ ...prev, calendar: true }));
      setStatusMessage('Eventos do Google Calendar carregados com sucesso.');
    } catch (err: any) {
      setErrorMessage(err.message);
    } finally {
      setLoadingService(null);
    }
  };

  const requestSyncBillsToCalendar = () => {
    const unpaidBills = bills.filter((b) => !b.isPaid);
    const targetPool = unpaidBills.length > 0 ? unpaidBills : bills;
    if (targetPool.length === 0) {
      setErrorMessage('Cadastre ao menos uma conta em Contas da Casa para agendar um lembrete no Google Calendar.');
      return;
    }
    const targetDay = targetPool[0].dueDay || 5;
    const dueBills = targetPool.filter((b) => b.dueDay === targetDay);
    const dueTotal = dueBills.reduce((a, b) => a + b.amount, 0);
    const today = new Date();
    let eventYear = today.getFullYear();
    let eventMonth = today.getMonth();
    if (today.getDate() > targetDay) {
      eventMonth += 1;
      if (eventMonth > 11) {
        eventMonth = 0;
        eventYear += 1;
      }
    }
    const startDate = new Date(eventYear, eventMonth, targetDay);
    const endDate = new Date(eventYear, eventMonth, targetDay + 1);
    const startIso = startDate.toISOString().slice(0, 10);
    const endIso = endDate.toISOString().slice(0, 10);
    const dayPad = targetDay < 10 ? `0${targetDay}` : String(targetDay);

    setPendingConfirmation({
      title: 'Criar lembretes de vencimento no Google Calendar?',
      description: `Esta ação adicionará um evento de vencimento ("Tapioca Pay · Contas Dia ${dayPad}: R$ ${formatBRL(
        dueTotal
      )}") em ${startDate.toLocaleDateString('pt-BR')} na sua agenda principal do Google Calendar.`,
      affectedCount: dueBills.length,
      execute: async () => {
        setLoadingService('calendar');
        setErrorMessage(null);
        try {
          const token = await ensureToken();
          if (!token) return;
          const res = await fetch(
            'https://www.googleapis.com/calendar/v3/calendars/primary/events',
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                summary: `Tapioca Pay · Vencimento Contas Dia ${dayPad} (R$ ${formatBRL(dueTotal)})`,
                description: dueBills.map((b) => `${b.title}: R$ ${formatBRL(b.amount)}`).join('\n'),
                start: { date: startIso },
                end: { date: endIso },
              }),
            }
          );
          const data = await res.json();
          if (!res.ok) throw new Error(data.error?.message || 'Falha ao criar evento no Calendar');
          setStatusMessage('Evento de vencimento adicionado ao seu Google Calendar!');
          await handleListCalendarEvents();
        } catch (err: any) {
          setErrorMessage(err.message);
        } finally {
          setLoadingService(null);
        }
      },
    });
  };

  // 2. Google Tasks: List & Create Payment Checklist Tasks
  const handleListTasks = async () => {
    setLoadingService('tasks');
    setErrorMessage(null);
    try {
      const token = await ensureToken();
      if (!token) return;
      const res = await fetch('https://tasks.googleapis.com/tasks/v1/lists/@default/tasks', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Erro ao listar Google Tasks');
      setTaskItems(
        (data.items || []).slice(0, 5).map((t: any) => ({ id: t.id, title: t.title }))
      );
      setLoadedServices((prev) => ({ ...prev, tasks: true }));
      setStatusMessage('Tarefas do Google Tasks sincronizadas.');
    } catch (err: any) {
      setErrorMessage(err.message);
    } finally {
      setLoadingService(null);
    }
  };

  const requestCreatePixTask = () => {
    setPendingConfirmation({
      title: 'Criar tarefa de acerto Pix no Google Tasks?',
      description: `Será criada uma tarefa na sua lista padrão do Google Tasks: "Acerto Pix Casal (${profile.partnerName} -> Você): R$ ${formatBRL(
        houseSplit.pixSettlementAmount
      )}".`,
      affectedCount: 1,
      execute: async () => {
        setLoadingService('tasks');
        setErrorMessage(null);
        try {
          const token = await ensureToken();
          if (!token) return;
          const res = await fetch('https://tasks.googleapis.com/tasks/v1/lists/@default/tasks', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              title: `Tapioca Pay · Conferir Pix do Casal: R$ ${formatBRL(
                houseSplit.pixSettlementAmount
              )}`,
              notes: `Saldo previsto após contas: R$ ${formatBRL(predicted.predictedLeftover)}`,
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error?.message || 'Falha ao criar tarefa');
          setStatusMessage('Tarefa criada no Google Tasks com sucesso!');
          await handleListTasks();
        } catch (err: any) {
          setErrorMessage(err.message);
        } finally {
          setLoadingService(null);
        }
      },
    });
  };

  // 3. Google Drive: List & Export Financial Report JSON
  const handleListDriveFiles = async () => {
    setLoadingService('drive');
    setErrorMessage(null);
    try {
      const token = await ensureToken();
      if (!token) return;
      const res = await fetch(
        'https://www.googleapis.com/drive/v3/files?pageSize=5&fields=files(id,name,mimeType)',
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Falha ao consultar Google Drive');
      setDriveFiles(data.files || []);
      setLoadedServices((prev) => ({ ...prev, drive: true }));
      setStatusMessage('Arquivos recentes do Google Drive carregados.');
    } catch (err: any) {
      setErrorMessage(err.message);
    } finally {
      setLoadingService(null);
    }
  };

  const requestExportToDrive = () => {
    const fileName = `Tapioca-Pay-Fechamento-${currentMonthFileSlug}.json`;
    setPendingConfirmation({
      title: 'Salvar relatório financeiro no Google Drive?',
      description: `Esta operação criará um novo arquivo "${fileName}" no seu Google Drive contendo o resumo das contas do casal e saldo previsto.`,
      affectedCount: 1,
      execute: async () => {
        setLoadingService('drive');
        setErrorMessage(null);
        try {
          const token = await ensureToken();
          if (!token) return;
          const metadata = {
            name: fileName,
            mimeType: 'application/json',
          };
          const reportPayload = JSON.stringify(
            {
              month: currentMonthLabel,
              predictedBalance: predicted.predictedLeftover,
              houseSplitTotal: houseSplit.totalHouseBills,
              pixSettlement: houseSplit.pixSettlementAmount,
              bills,
            },
            null,
            2
          );
          const form = new FormData();
          form.append(
            'metadata',
            new Blob([JSON.stringify(metadata)], { type: 'application/json' })
          );
          form.append('file', new Blob([reportPayload], { type: 'application/json' }));

          const res = await fetch(
            'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
            {
              method: 'POST',
              headers: { Authorization: `Bearer ${token}` },
              body: form,
            }
          );
          const data = await res.json();
          if (!res.ok) throw new Error(data.error?.message || 'Falha ao exportar para o Drive');
          setStatusMessage(`Relatório salvo no Google Drive (ID: ${data.id})!`);
          await handleListDriveFiles();
        } catch (err: any) {
          setErrorMessage(err.message);
        } finally {
          setLoadingService(null);
        }
      },
    });
  };

  // 4. Gmail: Scan Financial Receipts
  const handleScanGmailBills = async () => {
    setLoadingService('gmail');
    setErrorMessage(null);
    try {
      const token = await ensureToken();
      if (!token) return;
      const res = await fetch(
        'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=5&q=fatura OR boleto OR pix',
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Falha ao consultar Gmail');
      const messages = data.messages || [];
      setGmailSubjects(
        messages.length > 0
          ? messages.map((m: any) => `Mensagem financeira localizada (ID: ${m.id})`)
          : ['Nenhuma fatura pendente não lida encontrada na busca recente.']
      );
      setStatusMessage('Varredura de boletos e faturas no Gmail concluída.');
    } catch (err: any) {
      setErrorMessage(err.message);
    } finally {
      setLoadingService(null);
    }
  };

  // 5. Google Chat: List Spaces (with explicit prerequisite handling)
  const handleListChatSpaces = async () => {
    setLoadingService('chat');
    setErrorMessage(null);
    try {
      const token = await ensureToken();
      if (!token) return;
      const res = await fetch('https://chat.googleapis.com/v1/spaces', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        const rawMsg =
          data.error?.message ||
          'Google Chat app not found. To create a Chat app, you must turn on the Chat API and configure the app in the Google Cloud console.';
        throw new Error(rawMsg);
      }
      setChatSpaces(data.spaces || []);
      setLoadedServices((prev) => ({ ...prev, chat: true }));
      setStatusMessage('Espaços do Google Chat sincronizados.');
    } catch (err: any) {
      setErrorMessage(err.message);
    } finally {
      setLoadingService(null);
    }
  };

  // 6. Google Keep: List Notes (with Enterprise prerequisite disclosure)
  const handleKeepSync = async () => {
    setLoadingService('keep');
    setErrorMessage(null);
    try {
      const token = await ensureToken();
      if (!token) return;
      const res = await fetch('https://keep.googleapis.com/v1/notes', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error?.message ||
            'A API do Google Keep (keep.googleapis.com) é restrita a contas empresariais Google Workspace com delegação em todo o domínio. Use o botão Exportar para o Google Drive ou Google Tasks para contas pessoais @gmail.com.'
        );
      }
      setStatusMessage(`Notas do Google Keep carregadas (${(data.notes || []).length}).`);
    } catch (err: any) {
      setErrorMessage(err.message);
    } finally {
      setLoadingService(null);
    }
  };

  return (
    <div className="space-y-6 animate-enter">
      {/* APPLE + XBOX MASTHEAD — GOOGLE WORKSPACE */}
      <section
        aria-label="Central Google Workspace"
        className="glass-card rounded-[28px] p-6 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-5"
      >
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 font-eyebrow text-[#0E4D2A] dark:text-[#79C70D]">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>
              Ecossistema Google Workspace · {profile.displayName.split(' ')[0]} &amp;{' '}
              {profile.partnerName.split(' ')[0]}
            </span>
          </div>
          <h1 className="font-broadsheet text-3xl sm:text-4xl font-extrabold tracking-[-0.04em] leading-[1.06] text-[#0E2A12] dark:text-[#FBF6EA]">
            Sincronia com{' '}
            <span className="text-[#79C70D]">
              Calendar, Drive &amp; Gmail
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-[#4D6250] dark:text-[#B5CEBC] leading-relaxed">
            Exporte fechamentos em JSON, crie lembretes para o Pix de{' '}
            <span className="font-display-num font-bold text-[#0E2A12] dark:text-[#FBF6EA] tabular-nums">
              R$ {formatBRL(houseSplit.pixSettlementAmount)}
            </span>{' '}
            e mantenha vencimentos na agenda do casal.
          </p>
        </div>

        <button
          type="button"
          onClick={onRequestGoogleSignIn}
          className="min-h-[46px] px-5 py-2.5 rounded-2xl glass-row xbox-tile text-[#0E2A12] dark:text-[#FBF6EA] text-xs font-bold flex items-center justify-center gap-2.5 shrink-0 cursor-pointer"
        >
          <svg className="w-4 h-4" viewBox="0 0 48 48" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
          </svg>
          <span>{isAuthenticated ? 'Reconectar Conta Google' : 'Entrar com Google'}</span>
        </button>
      </section>

      {statusMessage && (
        <div className="p-4 rounded-2xl bg-[#79C70D]/15 text-xs font-semibold text-[#0E4D2A] dark:text-[#79C70D] flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-[#C83E2B]/12 dark:bg-[#F9735B]/15 text-xs text-[#C83E2B] dark:text-[#F9735B] space-y-1.5">
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>Aviso da API Google Workspace: {errorMessage}</span>
          </div>
          {errorMessage.toLowerCase().includes('chat') && (
            <a
              href={chatConsoleUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[#0E4D2A] dark:text-[#79C70D] underline font-bold mt-1"
            >
              <span>Abrir Configuração da Google Chat API no Cloud Console</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}

      {/* 6 WORKSPACE TACTILE CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* 1. Google Calendar */}
        <SpotlightBento as="div" delay={0.03} hoverLift className="p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-2xl glass-row text-[#0E4D2A] dark:text-[#79C70D] flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="font-broadsheet text-base font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                    Google Calendar
                  </h2>
                  <span className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">Agenda do Casal</span>
                </div>
              </div>
              <span className={`text-[10px] font-bold uppercase tracking-[0.08em] ${isAuthenticated ? 'text-[#0E4D2A] dark:text-[#79C70D]' : 'text-[#4D6250] dark:text-[#B5CEBC]'}`}>
                {authBadgeText}
              </span>
            </div>
            <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] leading-relaxed">
              Agende lembretes de vencimento do mês diretamente na agenda do casal.
            </p>
            {loadedServices.calendar && (
              calendarEvents.length > 0 ? (
                <ul className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC] space-y-1 pt-2.5 border-t border-[#0E4D2A]/10 dark:border-[#FBF6EA]/10">
                  {calendarEvents.map((ev) => (
                    <li key={ev.id} className="leading-snug">
                      · {ev.summary}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC] pt-2.5 border-t border-[#0E4D2A]/10 dark:border-[#FBF6EA]/10">
                  Nenhum evento próximo encontrado nesta agenda.
                </p>
              )
            )}
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={handleListCalendarEvents}
              disabled={loadingService === 'calendar'}
              className="min-h-[44px] sm:min-h-[40px] w-full py-2 text-xs font-bold text-[#0E2A12] dark:text-[#FBF6EA] glass-row xbox-tile rounded-2xl cursor-pointer"
            >
              Listar Próximos Eventos
            </button>
            <button
              type="button"
              onClick={requestSyncBillsToCalendar}
              disabled={loadingService === 'calendar'}
              className="min-h-[44px] sm:min-h-[40px] w-full py-2 text-xs font-bold text-[#0E2A12] bg-[#79C70D] hover:bg-[#6FB70B] rounded-2xl xbox-tile cursor-pointer"
            >
              Agendar Contas na Agenda
            </button>
          </div>
        </SpotlightBento>

        {/* 2. Google Tasks */}
        <SpotlightBento as="div" delay={0.07} hoverLift className="p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-2xl glass-row text-[#0E4D2A] dark:text-[#79C70D] flex items-center justify-center shrink-0">
                  <CheckSquare className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="font-broadsheet text-base font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                    Google Tasks
                  </h2>
                  <span className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">Checklist Pix</span>
                </div>
              </div>
              <span className={`text-[10px] font-bold uppercase tracking-[0.08em] ${isAuthenticated ? 'text-[#0E4D2A] dark:text-[#79C70D]' : 'text-[#4D6250] dark:text-[#B5CEBC]'}`}>
                {authBadgeText}
              </span>
            </div>
            <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] leading-relaxed">
              Transforme o acerto Pix mensal (
              <span className="font-display-num font-bold text-[#0E2A12] dark:text-[#FBF6EA] tabular-nums">
                R$ {formatBRL(houseSplit.pixSettlementAmount)}
              </span>
              ) e contas em tarefas.
            </p>
            {loadedServices.tasks && (
              taskItems.length > 0 ? (
                <ul className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC] space-y-1 pt-2.5 border-t border-[#0E4D2A]/10 dark:border-[#FBF6EA]/10">
                  {taskItems.map((t) => (
                    <li key={t.id} className="leading-snug">
                      · {t.title}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC] pt-2.5 border-t border-[#0E4D2A]/10 dark:border-[#FBF6EA]/10">
                  Nenhuma tarefa pendente na sua lista padrão.
                </p>
              )
            )}
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={handleListTasks}
              disabled={loadingService === 'tasks'}
              className="min-h-[44px] sm:min-h-[40px] w-full py-2 text-xs font-bold text-[#0E2A12] dark:text-[#FBF6EA] glass-row xbox-tile rounded-2xl cursor-pointer"
            >
              Carregar Minhas Tarefas
            </button>
            <button
              type="button"
              onClick={requestCreatePixTask}
              disabled={loadingService === 'tasks'}
              className="min-h-[44px] sm:min-h-[40px] w-full py-2 text-xs font-bold text-[#0E2A12] bg-[#79C70D] hover:bg-[#6FB70B] rounded-2xl xbox-tile cursor-pointer"
            >
              Criar Tarefa de Acerto Pix
            </button>
          </div>
        </SpotlightBento>

        {/* 3. Google Drive */}
        <SpotlightBento as="div" delay={0.11} hoverLift className="p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-2xl glass-row text-[#FFB81C] flex items-center justify-center shrink-0">
                  <HardDrive className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="font-broadsheet text-base font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                    Google Drive
                  </h2>
                  <span className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">Arquivo em Nuvem</span>
                </div>
              </div>
              <span className={`text-[10px] font-bold uppercase tracking-[0.08em] ${isAuthenticated ? 'text-[#0E4D2A] dark:text-[#79C70D]' : 'text-[#4D6250] dark:text-[#B5CEBC]'}`}>
                {authBadgeText}
              </span>
            </div>
            <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] leading-relaxed">
              Exporte o fechamento mensal do casal e comprovantes para o seu Google Drive.
            </p>
            {loadedServices.drive && (
              driveFiles.length > 0 ? (
                <ul className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC] space-y-1 pt-2.5 border-t border-[#0E4D2A]/10 dark:border-[#FBF6EA]/10">
                  {driveFiles.map((f) => (
                    <li key={f.id} className="leading-snug">
                      · {f.name}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC] pt-2.5 border-t border-[#0E4D2A]/10 dark:border-[#FBF6EA]/10">
                  Nenhum arquivo recente retornado pelo Google Drive.
                </p>
              )
            )}
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={handleListDriveFiles}
              disabled={loadingService === 'drive'}
              className="min-h-[44px] sm:min-h-[40px] w-full py-2 text-xs font-bold text-[#0E2A12] dark:text-[#FBF6EA] glass-row xbox-tile rounded-2xl cursor-pointer"
            >
              Listar Arquivos Recentes
            </button>
            <button
              type="button"
              onClick={requestExportToDrive}
              disabled={loadingService === 'drive'}
              className="min-h-[44px] sm:min-h-[40px] w-full py-2 text-xs font-bold text-[#0E2A12] bg-[#79C70D] hover:bg-[#6FB70B] rounded-2xl xbox-tile cursor-pointer"
            >
              Salvar Fechamento no Drive
            </button>
          </div>
        </SpotlightBento>

        {/* 4. Gmail */}
        <SpotlightBento as="div" delay={0.15} hoverLift className="p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-2xl glass-row text-[#C83E2B] dark:text-[#F9735B] flex items-center justify-center shrink-0">
                  <Mail className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="font-broadsheet text-base font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                    Gmail
                  </h2>
                  <span className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">Radar de Faturas</span>
                </div>
              </div>
              <span className={`text-[10px] font-bold uppercase tracking-[0.08em] ${isAuthenticated ? 'text-[#0E4D2A] dark:text-[#79C70D]' : 'text-[#4D6250] dark:text-[#B5CEBC]'}`}>
                {authBadgeText}
              </span>
            </div>
            <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] leading-relaxed">
              Localize boletos, faturas Nubank/Inter e comprovantes Pix diretamente no seu e-mail.
            </p>
            {gmailSubjects.length > 0 && (
              <ul className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC] space-y-1 pt-2.5 border-t border-[#0E4D2A]/10 dark:border-[#FBF6EA]/10">
                {gmailSubjects.map((s, idx) => (
                  <li key={idx} className="leading-snug">
                    · {s}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <button
            type="button"
            onClick={handleScanGmailBills}
            disabled={loadingService === 'gmail'}
            className="min-h-[44px] sm:min-h-[40px] w-full py-2 text-xs font-bold text-[#0E2A12] dark:text-[#FBF6EA] glass-row xbox-tile rounded-2xl cursor-pointer"
          >
            Buscar Faturas e Boletos no Gmail
          </button>
        </SpotlightBento>

        {/* 5. Google Chat */}
        <SpotlightBento as="div" delay={0.19} hoverLift className="p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-2xl glass-row text-[#0E2A12] dark:text-[#FBF6EA] flex items-center justify-center shrink-0">
                  <MessageSquare className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="font-broadsheet text-base font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                    Google Chat
                  </h2>
                  <span className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">Workspace Corp</span>
                </div>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#4D6250] dark:text-[#B5CEBC]">
                Business
              </span>
            </div>
            <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] leading-relaxed">
              Compartilhe o resumo de divisão da casa em espaços corporativos do Google Chat.
            </p>
            <div className="p-3 rounded-2xl glass-row text-[11px] text-[#4D6250] dark:text-[#B5CEBC] space-y-1">
              <p>Disponível para contas Google Workspace Business com app Chat habilitado.</p>
              <a
                href={chatConsoleUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#0E4D2A] dark:text-[#79C70D] hover:underline font-bold"
              >
                <span>Abrir Console da Chat API</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            {loadedServices.chat && (
              chatSpaces.length > 0 ? (
                <ul className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC] space-y-1">
                  {chatSpaces.map((sp) => (
                    <li key={sp.name} className="leading-snug">
                      · {sp.displayName || sp.name}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">
                  Nenhum espaço disponível nesta conta Google Chat.
                </p>
              )
            )}
          </div>
          <button
            type="button"
            onClick={handleListChatSpaces}
            disabled={loadingService === 'chat'}
            className="min-h-[44px] sm:min-h-[40px] w-full py-2 text-xs font-bold text-[#0E2A12] dark:text-[#FBF6EA] glass-row xbox-tile rounded-2xl cursor-pointer"
          >
            Conectar Espaços do Google Chat
          </button>
        </SpotlightBento>

        {/* 6. Google Keep */}
        <SpotlightBento as="div" delay={0.23} hoverLift className="p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-2xl glass-row text-[#FFB81C] flex items-center justify-center shrink-0">
                  <StickyNote className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="font-broadsheet text-base font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]">
                    Google Keep
                  </h2>
                  <span className="text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">Notas Compartilhadas</span>
                </div>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#4D6250] dark:text-[#B5CEBC]">
                Enterprise
              </span>
            </div>
            <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] leading-relaxed">
              Sincronize notas financeiras e listas compartilhadas do casal no Google Keep.
            </p>
            <div className="p-3 rounded-2xl glass-row text-[11px] text-[#4D6250] dark:text-[#B5CEBC]">
              Restrito a contas Enterprise. Para uso pessoal em @gmail.com, utilize Google Tasks ou Drive.
            </div>
          </div>
          <button
            type="button"
            onClick={handleKeepSync}
            disabled={loadingService === 'keep'}
            className="min-h-[44px] sm:min-h-[40px] w-full py-2 text-xs font-bold text-[#0E2A12] dark:text-[#FBF6EA] glass-row xbox-tile rounded-2xl cursor-pointer"
          >
            Sincronizar Notas Google Keep
          </button>
        </SpotlightBento>
      </div>

      {/* USER CONFIRMATION MODAL FOR WORKSPACE MUTATIONS */}
      <EditorialModalShell
        isOpen={Boolean(pendingConfirmation)}
        onClose={() => setPendingConfirmation(null)}
        ariaLabelledBy="workspace-confirm-title"
        variant="dialog"
        containerClassName="flex items-end sm:items-center justify-center p-0 sm:p-4"
      >
        {pendingConfirmation && (
          <div className="glass-card rounded-t-[28px] sm:rounded-[28px] max-w-md w-full p-5 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto">
            <div className="w-10 h-1 bg-[#4D6250]/35 dark:bg-[#B5CEBC]/35 rounded-md mx-auto mb-1 sm:hidden" />
            <h3
              id="workspace-confirm-title"
              className="font-broadsheet text-xl font-extrabold text-[#0E2A12] dark:text-[#FBF6EA]"
            >
              {pendingConfirmation.title}
            </h3>
            <p className="text-xs text-[#4D6250] dark:text-[#B5CEBC] leading-relaxed">
              {pendingConfirmation.description}
            </p>
            <div className="text-xs font-display-num text-[#4D6250] dark:text-[#B5CEBC] tabular-nums">
              Itens afetados: {pendingConfirmation.affectedCount} registro(s)
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 pb-safe">
              <button
                type="button"
                onClick={() => setPendingConfirmation(null)}
                className="min-h-[44px] px-4 py-2 text-xs font-bold text-[#0E2A12] dark:text-[#FBF6EA] glass-row xbox-tile rounded-2xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  const action = pendingConfirmation.execute;
                  setPendingConfirmation(null);
                  await action();
                }}
                className="min-h-[44px] px-4 py-2 text-xs font-bold text-[#0E2A12] bg-[#79C70D] hover:bg-[#6FB70B] rounded-2xl xbox-tile cursor-pointer"
              >
                Confirmar e Executar
              </button>
            </div>
          </div>
        )}
      </EditorialModalShell>
    </div>
  );
}
