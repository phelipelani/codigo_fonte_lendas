import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ChevronDown,
  Flag,
  Hand,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Square,
  Trophy,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import {
  LiveEvent,
  LiveGoalDraft,
  LiveTeam,
  PartidaLiveArenaProps,
} from './types';
import { TeamShield } from './LiveAvatar';
import { PartidaSumulaList } from './PartidaSumulaList';
import { ModalSelecaoTimeLive } from './modals/ModalSelecaoTimeLive';
import { ModalSelecaoGoleiroLive } from './modals/ModalSelecaoGoleiroLive';
import { ModalGolLive } from './modals/ModalGolLive';
import { ModalAssistenciaLive } from './modals/ModalAssistenciaLive';
import { ModalCartaoLive } from './modals/ModalCartaoLive';
import { ModalSubstituicaoLive } from './modals/ModalSubstituicaoLive';
import { ModalConfirmacaoLive } from './modals/ModalConfirmacaoLive';

const formatCronometro = (totalSegundos: number): string => {
  const s = Math.max(0, Math.floor(totalSegundos || 0));
  const min = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
};

export const PartidaLiveArena: React.FC<PartidaLiveArenaProps> = ({
  tituloHeader = 'PARTIDA',
  subtituloHeader,
  onExit,
  timeA,
  timeB,
  timesDisponiveis = [],
  allowTeamSelection = false,
  onSelectTeam,
  onClearTeam,
  placarA,
  placarB,
  placarPenaltisA = null,
  placarPenaltisB = null,
  goleirosDisponiveis,
  goleiroAId,
  goleiroBId,
  onSelectGoleiro,
  segundos,
  isRunning,
  hasStarted,
  isStarting = false,
  onPlayPause,
  eventos,
  onRegistrarGol,
  onRegistrarCartao,
  onRemoverEvento,
  getReservasDisponiveis,
  onSubstituirJogador,
  allowSubstituicao = true,
  onEncerrarPartida,
  isEncerrandoPartida = false,
  onCancelarPartida,
  isCancelandoPartida = false,
  onEncerrarRodada,
  isEncerrandoRodada = false,
  showEncerrarRodada = false,
  labelEncerrarRodada = 'ENCERRAR RODADA',
}) => {
  // Estados dos modais compartilhados
  const [modalTimeSide, setModalTimeSide] = useState<'A' | 'B' | null>(null);
  const [modalGoleiroSide, setModalGoleiroSide] = useState<'A' | 'B' | null>(null);
  const [modalGolSide, setModalGolSide] = useState<'A' | 'B' | null>(null);
  const [goalDraft, setGoalDraft] = useState<LiveGoalDraft | null>(null);
  const [isAssistOpen, setIsAssistOpen] = useState(false);
  const [modalCartaoSide, setModalCartaoSide] = useState<'A' | 'B' | null>(null);
  const [modalSubSide, setModalSubSide] = useState<'A' | 'B' | null>(null);
  const [eventoParaExcluir, setEventoParaExcluir] = useState<LiveEvent | null>(null);
  const [confirmEndMatchOpen, setConfirmEndMatchOpen] = useState(false);
  const [confirmCancelMatchOpen, setConfirmCancelMatchOpen] = useState(false);
  const [confirmEndRoundOpen, setConfirmEndRoundOpen] = useState(false);

  const goleiroA = goleirosDisponiveis.find((g) => g.id === goleiroAId) || null;
  const goleiroB = goleirosDisponiveis.find((g) => g.id === goleiroBId) || null;

  const renderTeamSlot = (
    side: 'A' | 'B',
    team: LiveTeam | null,
    placar: number,
    goleiroNome: string | null
  ) => {
    const canEditTeam = allowTeamSelection && !isRunning;
    return (
      <div className="flex flex-col items-center min-w-0 w-full">
        {/* Escudo ou Botão Selecionar Time */}
        {team ? (
          <div className="relative flex flex-col items-center w-full">
            {canEditTeam && onClearTeam && (
              <button
                type="button"
                aria-label={`Remover ${team.nome}`}
                onClick={() => onClearTeam(side)}
                className="absolute -top-1 right-1 sm:right-3 w-8 h-8 rounded-full bg-[#1B2637] border border-[#273244] hover:border-[#EF4148] text-[#9AA7B8] hover:text-[#EF4148] flex items-center justify-center z-10 active:scale-90 transition-transform"
              >
                <X size={12} />
              </button>
            )}
            <button
              type="button"
              disabled={!canEditTeam}
              onClick={() => canEditTeam && setModalTimeSide(side)}
              className={cn(
                'flex flex-col items-center w-full focus:outline-none',
                canEditTeam && 'cursor-pointer hover:opacity-90'
              )}
            >
              <TeamShield nome={team.nome} logoUrl={team.logo_url} size="md" />
              <span className="mt-2 font-sport font-black uppercase text-xs sm:text-sm text-white text-center leading-tight line-clamp-2 break-words w-full px-1 min-h-[2rem] flex items-center justify-center">
                {team.nome}
              </span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center w-full">
            <button
              type="button"
              disabled={!canEditTeam}
              onClick={() => setModalTimeSide(side)}
              className={cn(
                'w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-2 border-dashed border-[#69778E]/70 bg-[#1B2637]/60 hover:border-[#FF0B87] hover:bg-[#FF0B87]/10 flex flex-col items-center justify-center gap-1 transition-all',
                !canEditTeam && 'opacity-50 cursor-not-allowed'
              )}
            >
              <Plus size={20} className="text-[#FF0B87]" />
              <span className="font-sport font-bold uppercase text-[9px] text-[#9AA7B8] leading-none">
                Time {side}
              </span>
            </button>
            <span className="mt-2 font-sport font-bold uppercase text-xs text-[#9AA7B8] text-center min-h-[2rem] flex items-center justify-center">
              Selecionar Time
            </span>
          </div>
        )}

        {/* Placar da Equipe */}
        <span
          data-testid={`placar-time-${side}`}
          className="mt-1 text-4xl sm:text-5xl font-sport font-black text-white tabular-nums leading-none"
        >
          {placar}
        </span>

        {/* Botão Seletor de Goleiro */}
        <button
          type="button"
          disabled={isRunning}
          onClick={() => setModalGoleiroSide(side)}
          data-testid={`btn-goleiro-${side}`}
          className={cn(
            'mt-2.5 w-full max-w-[155px] min-h-[38px] px-2.5 py-1.5 rounded-xl border flex items-center justify-between gap-1.5 text-xs font-sport font-bold uppercase transition-all',
            goleiroNome
              ? 'bg-[#FF0B87]/15 border-[#FF0B87]/60 text-white'
              : 'bg-[#1B2637] border-[#273244] text-[#9AA7B8] hover:border-[#FF0B87]/50',
            isRunning && 'opacity-80 cursor-default'
          )}
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <Hand size={13} className="text-[#FF0B87] shrink-0" />
            <span className="truncate">
              {goleiroNome || 'Goleiro'}
            </span>
          </span>
          {!isRunning && <ChevronDown size={13} className="shrink-0 text-[#9AA7B8]" />}
        </button>
      </div>
    );
  };

  return (
    <div className="min-h-dvh-screen bg-[#101722] text-white flex flex-col overflow-x-hidden select-none pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]">
      {/* ── CABEÇALHO SUPERIOR ── */}
      <header className="bg-[#1B2637] border-b border-[#273244] sticky top-0 z-30 shrink-0 safe-area-top safe-area-x transform-gpu">
        <div className="px-3 sm:px-6 h-14 flex items-center justify-between">
          <Button
            type="button"
            variant="ghost"
            onClick={onExit}
            className="text-white hover:bg-[#101722]/60 font-sport font-black uppercase tracking-wider text-xs h-10 px-2.5"
          >
            <ArrowLeft size={16} className="mr-1.5" />
            SAIR
          </Button>

          <div className="text-center min-w-0 px-2">
            <p className="font-sport font-black uppercase tracking-wider text-xs sm:text-sm text-white truncate">
              {tituloHeader}
            </p>
            {subtituloHeader && (
              <p className="text-[10px] text-[#9AA7B8] uppercase font-semibold truncate">
                {subtituloHeader}
              </p>
            )}
          </div>

          <div className="w-16 flex justify-end shrink-0">
            {isRunning && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EF4148]/20 border border-[#EF4148]/50 text-[10px] font-sport font-black uppercase text-[#EF4148]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#EF4148] animate-pulse" />
                AO VIVO
              </span>
            )}
          </div>
        </div>
      </header>

      {/* ── CORPO PRINCIPAL MOBILE-FIRST ── */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-3 sm:px-5 pt-4 space-y-4">
        {/* 1. PLACAR & EQUIPES */}
        <section className="bg-[#1B2637]/90 border border-[#273244] rounded-2xl p-3 sm:p-5 shadow-xl">
          <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 sm:gap-4">
            {renderTeamSlot('A', timeA, placarA, goleiroA?.nome || null)}

            <div className="flex flex-col items-center justify-center pt-6 sm:pt-8">
              <span className="font-sport font-black text-2xl sm:text-3xl text-[#9AA7B8]">
                X
              </span>
              {placarPenaltisA !== null && placarPenaltisB !== null && (
                <div className="mt-2 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 font-sport font-black uppercase text-[10px] flex items-center gap-1 whitespace-nowrap">
                  <Trophy size={10} />
                  {placarPenaltisA} × {placarPenaltisB}
                </div>
              )}
            </div>

            {renderTeamSlot('B', timeB, placarB, goleiroB?.nome || null)}
          </div>

          {/* 2. CRONÔMETRO CENTRAL EM DESTAQUE */}
          <div className="mt-4 flex justify-center">
            <div
              data-testid="cronometro-display"
              className={cn(
                'px-6 py-2 rounded-2xl border font-mono text-4xl sm:text-5xl font-black tracking-wider tabular-nums shadow-inner transition-colors',
                isRunning
                  ? 'bg-[#101722] border-[#FF0B87] text-white shadow-[#FF0B87]/20'
                  : 'bg-[#101722] border-[#273244] text-white'
              )}
            >
              {formatCronometro(segundos)}
            </div>
          </div>
        </section>

        {/* 3. CONTROLES DA PARTIDA (CONTEXTUAL: PARADA vs EM ANDAMENTO) */}
        {!isRunning ? (
          <section className="space-y-2.5" aria-label="Controles pré-partida e pausa">
            {/* Botão Principal INICIAR / RETOMAR em Magenta (#FF0B87) */}
            <Button
              type="button"
              disabled={isStarting}
              onClick={onPlayPause}
              data-testid="btn-iniciar-retomar"
              className="w-full h-11 sm:h-12 bg-[#FF0B87] hover:bg-[#E00674] text-white font-sport font-black uppercase tracking-wider text-sm sm:text-base rounded-xl shadow-lg shadow-[#FF0B87]/30 flex items-center justify-center gap-2"
            >
              {isStarting ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Play size={18} className="fill-current" />
              )}
              <span>{hasStarted ? 'RETOMAR' : 'INICIAR'}</span>
            </Button>

            {/* Botões de Substituição (somente quando cronômetro está parado) */}
            {allowSubstituicao && (
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  disabled={!timeA}
                  onClick={() => setModalSubSide('A')}
                  data-testid="btn-substituicao-A"
                  className="h-10 bg-[#1B2637] hover:bg-[#233147] border border-[#273244] text-white font-sport font-black uppercase tracking-wider text-[11px] sm:text-xs rounded-xl flex items-center justify-center gap-1.5 px-2 disabled:opacity-40"
                >
                  <ArrowLeftRight size={14} className="text-[#FF0B87] shrink-0" />
                  <span className="truncate">
                    {timeA ? `SUBST. ${timeA.nome}` : 'SUBSTITUIÇÕES'}
                  </span>
                </Button>

                <Button
                  type="button"
                  disabled={!timeB}
                  onClick={() => setModalSubSide('B')}
                  data-testid="btn-substituicao-B"
                  className="h-10 bg-[#1B2637] hover:bg-[#233147] border border-[#273244] text-white font-sport font-black uppercase tracking-wider text-[11px] sm:text-xs rounded-xl flex items-center justify-center gap-1.5 px-2 disabled:opacity-40"
                >
                  <ArrowLeftRight size={14} className="text-[#FF0B87] shrink-0" />
                  <span className="truncate">
                    {timeB ? `SUBST. ${timeB.nome}` : 'SUBSTITUIÇÕES'}
                  </span>
                </Button>
              </div>
            )}

            {/* Botão ENCERRAR PARTIDA (somente parado E partida já iniciada) */}
            {hasStarted && (
              <Button
                type="button"
                disabled={isEncerrandoPartida}
                onClick={() => setConfirmEndMatchOpen(true)}
                data-testid="btn-encerrar-partida"
                className="w-full h-10 bg-[#EF4148] hover:bg-[#DC2F36] text-white font-sport font-black uppercase tracking-wider text-xs sm:text-sm rounded-xl shadow-md shadow-[#EF4148]/25 flex items-center justify-center gap-2"
              >
                <Square size={14} className="fill-current" />
                <span>ENCERRAR PARTIDA</span>
              </Button>
            )}

            {/* Botão CANCELAR / TROCAR TIMES (somente parado E partida já iniciada) */}
            {hasStarted && onCancelarPartida && (
              <Button
                type="button"
                variant="ghost"
                disabled={isCancelandoPartida}
                onClick={() => setConfirmCancelMatchOpen(true)}
                data-testid="btn-cancelar-partida"
                className="w-full h-9 text-[#9AA7B8] hover:text-white hover:bg-[#1B2637] border border-[#273244]/80 font-sport font-bold uppercase tracking-wider text-[11px] rounded-xl flex items-center justify-center gap-1.5"
              >
                <RotateCcw size={13} />
                <span>CANCELAR PARTIDA / TROCAR TIMES</span>
              </Button>
            )}

            {/* Comando independente de ENCERRAR RODADA (quando aplicável e sem partida aberta) */}
            {showEncerrarRodada && !hasStarted && onEncerrarRodada && (
              <div className="pt-0.5 flex justify-center">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={isEncerrandoRodada}
                  onClick={() => setConfirmEndRoundOpen(true)}
                  data-testid="btn-encerrar-rodada"
                  className="h-9 px-4 text-[#9AA7B8] hover:text-white hover:bg-[#1B2637] font-sport font-bold uppercase tracking-wider text-xs rounded-xl flex items-center gap-2"
                >
                  <Flag size={13} />
                  <span>{labelEncerrarRodada}</span>
                </Button>
              </div>
            )}
          </section>
        ) : (
          <section className="space-y-2.5" aria-label="Controles da partida em andamento">
            {/* 1. PAUSAR — Vermelho (#EF4148) */}
            <Button
              type="button"
              onClick={onPlayPause}
              data-testid="btn-pausar"
              className="w-full h-11 sm:h-12 bg-[#EF4148] hover:bg-[#DC2F36] text-white font-sport font-black uppercase tracking-wider text-sm sm:text-base rounded-xl shadow-lg shadow-[#EF4148]/30 flex items-center justify-center gap-2"
            >
              <Pause size={18} className="fill-current" />
              <span>PAUSAR</span>
            </Button>

            {/* 2 & 3. GOLS — EQUIPE ESQUERDA E EQUIPE DIREITA */}
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                disabled={!timeA}
                onClick={() => setModalGolSide('A')}
                data-testid="btn-gol-A"
                className="min-h-[44px] h-auto py-2 px-2.5 bg-[#FF0B87] hover:bg-[#E00674] text-white font-sport font-black uppercase tracking-wider text-[11px] sm:text-xs rounded-xl shadow-md shadow-[#FF0B87]/25 flex items-center justify-center gap-1.5 text-center whitespace-normal leading-tight"
              >
                <span aria-hidden="true">⚽</span>
                <span className="line-clamp-2 break-words">
                  GOL {timeA?.nome || 'TIME A'}
                </span>
              </Button>

              <Button
                type="button"
                disabled={!timeB}
                onClick={() => setModalGolSide('B')}
                data-testid="btn-gol-B"
                className="min-h-[44px] h-auto py-2 px-2.5 bg-[#FF0B87] hover:bg-[#E00674] text-white font-sport font-black uppercase tracking-wider text-[11px] sm:text-xs rounded-xl shadow-md shadow-[#FF0B87]/25 flex items-center justify-center gap-1.5 text-center whitespace-normal leading-tight"
              >
                <span aria-hidden="true">⚽</span>
                <span className="line-clamp-2 break-words">
                  GOL {timeB?.nome || 'TIME B'}
                </span>
              </Button>
            </div>

            {/* 4 & 5. CARTÕES — EQUIPE ESQUERDA E EQUIPE DIREITA */}
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                disabled={!timeA}
                onClick={() => setModalCartaoSide('A')}
                data-testid="btn-cartao-A"
                className="min-h-[42px] h-auto py-2 px-2.5 bg-[#1B2637] hover:bg-[#233147] border border-[#273244] text-white font-sport font-black uppercase tracking-wider text-[11px] sm:text-xs rounded-xl flex items-center justify-center gap-1.5 text-center whitespace-normal leading-tight"
              >
                <span className="w-2.5 h-3.5 rounded-[2px] bg-[#FACC15] shrink-0" aria-hidden="true" />
                <span className="line-clamp-2 break-words">
                  CARTÃO {timeA?.nome || 'TIME A'}
                </span>
              </Button>

              <Button
                type="button"
                disabled={!timeB}
                onClick={() => setModalCartaoSide('B')}
                data-testid="btn-cartao-B"
                className="min-h-[42px] h-auto py-2 px-2.5 bg-[#1B2637] hover:bg-[#233147] border border-[#273244] text-white font-sport font-black uppercase tracking-wider text-[11px] sm:text-xs rounded-xl flex items-center justify-center gap-1.5 text-center whitespace-normal leading-tight"
              >
                <span className="w-2.5 h-3.5 rounded-[2px] bg-[#FACC15] shrink-0" aria-hidden="true" />
                <span className="line-clamp-2 break-words">
                  CARTÃO {timeB?.nome || 'TIME B'}
                </span>
              </Button>
            </div>
          </section>
        )}

        {/* 4. SÚMULA DA PARTIDA — Visível abaixo dos controles durante a partida (ou quando há eventos) */}
        {(isRunning || hasStarted || eventos.length > 0) && (
          <PartidaSumulaList
            eventos={eventos}
            timeA={timeA}
            timeB={timeB}
            onRequestDelete={(ev) => setEventoParaExcluir(ev)}
          />
        )}
      </main>

      {/* ── MODAIS COMPARTILHADOS ── */}
      {allowTeamSelection && onSelectTeam && (
        <ModalSelecaoTimeLive
          isOpen={modalTimeSide !== null}
          onClose={() => setModalTimeSide(null)}
          side={modalTimeSide || 'A'}
          timesDisponiveis={timesDisponiveis}
          selectedTeamId={modalTimeSide === 'A' ? timeA?.id : timeB?.id}
          otherSideTeamId={modalTimeSide === 'A' ? timeB?.id : timeA?.id}
          onSelect={(team) => {
            if (modalTimeSide) onSelectTeam(modalTimeSide, team);
          }}
        />
      )}

      <ModalSelecaoGoleiroLive
        isOpen={modalGoleiroSide !== null}
        onClose={() => setModalGoleiroSide(null)}
        side={modalGoleiroSide || 'A'}
        team={modalGoleiroSide === 'A' ? timeA : timeB}
        goleirosDisponiveis={goleirosDisponiveis}
        selectedGoleiroId={modalGoleiroSide === 'A' ? goleiroAId : goleiroBId}
        onSelect={(gkId) => {
          if (modalGoleiroSide) onSelectGoleiro(modalGoleiroSide, gkId);
        }}
      />

      {/* ETAPA 1 GOL: Quem fez o gol? */}
      <ModalGolLive
        isOpen={modalGolSide !== null}
        team={modalGolSide === 'A' ? timeA : timeB}
        opponentTeam={modalGolSide === 'A' ? timeB : timeA}
        goleiroTeam={modalGolSide === 'A' ? goleiroA : goleiroB}
        goleiroOpponent={modalGolSide === 'A' ? goleiroB : goleiroA}
        initialAuthorId={goalDraft && goalDraft.side === modalGolSide ? goalDraft.authorId : null}
        initialIsGoalkeeperGoal={
          goalDraft && goalDraft.side === modalGolSide ? goalDraft.isGoalkeeperGoal : false
        }
        onCancel={() => {
          setModalGolSide(null);
          setGoalDraft(null);
        }}
        onConfirm={({ authorId, authorName, isGoalkeeperGoal, isOwnGoal }) => {
          const side = modalGolSide || 'A';
          const teamBenefited = side === 'A' ? timeA : timeB;
          const teamOpponent = side === 'A' ? timeB : timeA;
          if (!teamBenefited || !teamOpponent) return;

          if (isOwnGoal) {
            // Gol contra não tem assistência: registra diretamente
            onRegistrarGol({
              side,
              authorId,
              authorName,
              assistId: null,
              assistName: null,
              isGoalkeeperGoal: false,
              isOwnGoal: true,
            });
            setModalGolSide(null);
            setGoalDraft(null);
            return;
          }

          // Avança para Etapa 2 (Assistência) sem gravar ainda
          setGoalDraft({
            side,
            teamBenefited,
            teamOpponent,
            authorId,
            authorName,
            isGoalkeeperGoal,
            isOwnGoal: false,
          });
          setModalGolSide(null);
          setIsAssistOpen(true);
        }}
      />

      {/* ETAPA 2 GOL: Quem deu o passe? */}
      <ModalAssistenciaLive
        isOpen={isAssistOpen && goalDraft !== null}
        team={goalDraft?.teamBenefited || null}
        goleiroTeam={goalDraft?.side === 'A' ? goleiroA : goleiroB}
        authorId={goalDraft?.authorId || null}
        authorName={goalDraft?.authorName || ''}
        onCancelBack={() => {
          if (!goalDraft) return;
          // Retorna ao modal anterior mantendo o autor selecionado
          const sideToReopen = goalDraft.side;
          setIsAssistOpen(false);
          setModalGolSide(sideToReopen);
        }}
        onConfirm={(assistId, assistName) => {
          if (!goalDraft) return;
          onRegistrarGol({
            side: goalDraft.side,
            authorId: goalDraft.authorId,
            authorName: goalDraft.authorName,
            assistId,
            assistName,
            isGoalkeeperGoal: goalDraft.isGoalkeeperGoal,
            isOwnGoal: false,
          });
          setIsAssistOpen(false);
          setGoalDraft(null);
        }}
      />

      {/* CARTÕES */}
      <ModalCartaoLive
        isOpen={modalCartaoSide !== null}
        team={modalCartaoSide === 'A' ? timeA : timeB}
        goleiroTeam={modalCartaoSide === 'A' ? goleiroA : goleiroB}
        onCancel={() => setModalCartaoSide(null)}
        onConfirm={({ playerId, playerName, cardType }) => {
          if (!modalCartaoSide) return;
          onRegistrarCartao({
            side: modalCartaoSide,
            playerId,
            playerName,
            cardType,
          });
          setModalCartaoSide(null);
        }}
      />

      {/* SUBSTITUIÇÕES */}
      {allowSubstituicao && onSubstituirJogador && (
        <ModalSubstituicaoLive
          isOpen={modalSubSide !== null}
          team={modalSubSide === 'A' ? timeA : timeB}
          reservasDisponiveis={
            modalSubSide && getReservasDisponiveis
              ? getReservasDisponiveis(modalSubSide)
              : []
          }
          onCancel={() => setModalSubSide(null)}
          onConfirm={(sai, entra) => {
            if (!modalSubSide) return;
            onSubstituirJogador(modalSubSide, sai, entra);
            setModalSubSide(null);
          }}
        />
      )}

      {/* CONFIRMAÇÃO DE EXCLUSÃO DE EVENTO DA SÚMULA */}
      <ModalConfirmacaoLive
        isOpen={eventoParaExcluir !== null}
        onClose={() => setEventoParaExcluir(null)}
        onConfirm={() => {
          if (eventoParaExcluir) {
            onRemoverEvento(eventoParaExcluir.id);
            setEventoParaExcluir(null);
          }
        }}
        titulo="Excluir Evento?"
        mensagem={
          eventoParaExcluir
            ? `Deseja remover o registro de ${eventoParaExcluir.nome_jogador} da súmula? O placar e as estatísticas serão recalculados.`
            : ''
        }
        confirmLabel="EXCLUIR"
        variant="danger"
      />

      {/* CONFIRMAÇÃO DE ENCERRAMENTO DE PARTIDA */}
      <ModalConfirmacaoLive
        isOpen={confirmEndMatchOpen}
        onClose={() => setConfirmEndMatchOpen(false)}
        onConfirm={() => {
          setConfirmEndMatchOpen(false);
          onEncerrarPartida();
        }}
        titulo="Encerrar Partida?"
        mensagem={`Confirmar o placar final de ${timeA?.nome || 'Time A'} ${placarA} × ${placarB} ${timeB?.nome || 'Time B'} e salvar a súmula?`}
        confirmLabel="ENCERRAR"
        variant="danger"
        isLoading={isEncerrandoPartida}
      />

      {/* CONFIRMAÇÃO DE CANCELAMENTO DE PARTIDA */}
      {onCancelarPartida && (
        <ModalConfirmacaoLive
          isOpen={confirmCancelMatchOpen}
          onClose={() => setConfirmCancelMatchOpen(false)}
          onConfirm={() => {
            setConfirmCancelMatchOpen(false);
            onCancelarPartida();
          }}
          titulo="Cancelar Partida?"
          mensagem="O cronômetro, placar e eventos desta partida serão descartados sem salvar resultado, permitindo escolher novos times."
          confirmLabel="DESCARTAR"
          variant="danger"
          isLoading={isCancelandoPartida}
        />
      )}

      {/* CONFIRMAÇÃO DE ENCERRAMENTO DE RODADA */}
      <ModalConfirmacaoLive
        isOpen={confirmEndRoundOpen}
        onClose={() => setConfirmEndRoundOpen(false)}
        onConfirm={() => {
          setConfirmEndRoundOpen(false);
          onEncerrarRodada?.();
        }}
        titulo="Encerrar Rodada?"
        mensagem="Todas as partidas da rodada foram concluídas? Ao encerrar, os rankings e premiações serão calculados."
        confirmLabel="FINALIZAR"
        variant="danger"
        isLoading={isEncerrandoRodada}
      />
    </div>
  );
};
