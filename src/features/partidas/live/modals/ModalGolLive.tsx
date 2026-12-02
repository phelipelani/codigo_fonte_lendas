import React, { useState, useEffect, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Check, Hand, ShieldAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import { LiveGoalkeeper, LivePlayer, LiveTeam } from '../types';
import { PlayerAvatar, TeamShield } from '../LiveAvatar';

interface Props {
  isOpen: boolean;
  team: LiveTeam | null;
  opponentTeam: LiveTeam | null;
  goleiroTeam?: LiveGoalkeeper | null;
  goleiroOpponent?: LiveGoalkeeper | null;
  initialAuthorId?: number | null;
  initialIsGoalkeeperGoal?: boolean;
  onCancel: () => void;
  onConfirm: (params: {
    authorId: number;
    authorName: string;
    isGoalkeeperGoal: boolean;
    isOwnGoal: boolean;
  }) => void;
}

export const ModalGolLive: React.FC<Props> = ({
  isOpen,
  team,
  opponentTeam,
  goleiroTeam,
  goleiroOpponent,
  initialAuthorId = null,
  initialIsGoalkeeperGoal = false,
  onCancel,
  onConfirm,
}) => {
  const [isGoalkeeperGoal, setIsGoalkeeperGoal] = useState(initialIsGoalkeeperGoal);
  const [isOwnGoal, setIsOwnGoal] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(initialAuthorId);

  useEffect(() => {
    if (isOpen) {
      setIsGoalkeeperGoal(initialIsGoalkeeperGoal);
      setIsOwnGoal(false);
      setSelectedId(initialAuthorId);
    }
  }, [isOpen, initialAuthorId, initialIsGoalkeeperGoal]);

  const playersList = useMemo<LivePlayer[]>(() => {
    if (!team) return [];

    if (isOwnGoal) {
      if (!opponentTeam) return [];
      const list = [...opponentTeam.jogadores];
      if (goleiroOpponent && goleiroOpponent.id > 0 && !list.some((p) => p.id === goleiroOpponent.id)) {
        list.push({
          id: goleiroOpponent.id,
          nome: goleiroOpponent.nome,
          foto_url: goleiroOpponent.foto_url,
          posicao: 'goleiro',
        });
      }
      return list;
    }

    if (isGoalkeeperGoal) {
      if (goleiroTeam && goleiroTeam.id > 0) {
        return [
          {
            id: goleiroTeam.id,
            nome: goleiroTeam.nome,
            foto_url: goleiroTeam.foto_url,
            posicao: 'goleiro',
          },
        ];
      }
      return team.jogadores.filter((j) =>
        ['goleiro', 'gk', 'gol'].includes((j.posicao || '').toLowerCase())
      );
    }

    const list = [...team.jogadores];
    if (goleiroTeam && goleiroTeam.id > 0 && !list.some((p) => p.id === goleiroTeam.id)) {
      list.push({
        id: goleiroTeam.id,
        nome: goleiroTeam.nome,
        foto_url: goleiroTeam.foto_url,
        posicao: 'goleiro',
      });
    }
    return list;
  }, [team, opponentTeam, goleiroTeam, goleiroOpponent, isGoalkeeperGoal, isOwnGoal]);

  const handleToggleGoalkeeperGoal = () => {
    const next = !isGoalkeeperGoal;
    setIsGoalkeeperGoal(next);
    setIsOwnGoal(false);
    if (next && goleiroTeam && goleiroTeam.id > 0) {
      setSelectedId(goleiroTeam.id);
    } else {
      setSelectedId(null);
    }
  };

  const handleToggleOwnGoal = () => {
    const next = !isOwnGoal;
    setIsOwnGoal(next);
    setIsGoalkeeperGoal(false);
    setSelectedId(null);
  };

  const selectedPlayer = playersList.find((p) => p.id === selectedId) || null;
  const hasValidGoalkeeper = Boolean(
    (goleiroTeam && goleiroTeam.id > 0) ||
      team?.jogadores.some((j) => ['goleiro', 'gk', 'gol'].includes((j.posicao || '').toLowerCase()))
  );

  if (!team) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="bg-[#101722] border-[#273244] text-white p-0 max-w-md w-[calc(100vw-1.5rem)] max-h-[85dvh] flex flex-col overflow-hidden rounded-2xl">
        {/* Cabeçalho do Modal */}
        <DialogHeader className="bg-[#1B2637] px-4 py-2.5 border-b border-[#273244] shrink-0 text-center">
          <div className="flex flex-col items-center gap-1">
            <TeamShield nome={team.nome} logoUrl={team.logo_url} size="sm" />
            <DialogTitle className="text-white font-sport font-black uppercase tracking-wider text-sm sm:text-base">
              GOL DO TIME
            </DialogTitle>
            <DialogDescription className="text-[11px] font-bold uppercase tracking-wider text-[#FF0B87]">
              {team.nome}
            </DialogDescription>
          </div>
        </DialogHeader>

        {/* Opções Especiais: Gol do Goleiro & Gol Contra */}
        <div className="px-3.5 pt-2.5 pb-1.5 shrink-0 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!hasValidGoalkeeper}
              onClick={handleToggleGoalkeeperGoal}
              className={cn(
                'min-h-[38px] px-2.5 py-1.5 rounded-xl border font-sport font-black uppercase text-[11px] flex items-center justify-center gap-1.5 transition-all',
                isGoalkeeperGoal
                  ? 'bg-[#FF0B87] border-[#FF0B87] text-white shadow-md shadow-[#FF0B87]/30'
                  : 'bg-[#1B2637] border-[#273244] text-white hover:border-[#FF0B87]/50',
                !hasValidGoalkeeper && 'opacity-40 cursor-not-allowed'
              )}
            >
              <Hand size={14} />
              <span>GOL DO GOLEIRO</span>
            </button>

            <button
              type="button"
              onClick={handleToggleOwnGoal}
              className={cn(
                'min-h-[38px] px-2.5 py-1.5 rounded-xl border font-sport font-black uppercase text-[11px] flex items-center justify-center gap-1.5 transition-all',
                isOwnGoal
                  ? 'bg-[#EF4148] border-[#EF4148] text-white shadow-md shadow-[#EF4148]/30'
                  : 'bg-[#1B2637] border-[#273244] text-white hover:border-[#EF4148]/50'
              )}
            >
              <ShieldAlert size={14} />
              <span>GOL CONTRA</span>
            </button>
          </div>

          <div className="flex items-center justify-between pt-0.5">
            <p className="font-sport font-black uppercase tracking-wider text-[11px] text-white">
              {isOwnGoal
                ? `QUEM MARCOU CONTRA? (${opponentTeam?.nome || 'ADVERSÁRIO'})`
                : 'QUEM FEZ O GOL?'}
            </p>
          </div>
        </div>

        {/* Lista de Jogadores */}
        <div className="px-3.5 pb-2 space-y-1.5 overflow-y-auto ios-scroll flex-1 min-h-0">
          {playersList.length === 0 ? (
            <p className="text-center text-xs text-[#9AA7B8] py-5">
              Nenhum jogador disponível nesta lista.
            </p>
          ) : (
            playersList.map((player) => {
              const isSelected = player.id === selectedId;
              const isGk = ['goleiro', 'gk', 'gol'].includes((player.posicao || '').toLowerCase());
              return (
                <button
                  key={player.id}
                  type="button"
                  onClick={() => setSelectedId(player.id)}
                  className={cn(
                    'w-full min-h-[42px] py-1.5 px-2.5 rounded-xl border flex items-center justify-between gap-2.5 transition-all text-left active:scale-[0.99]',
                    isSelected
                      ? 'bg-[#FF0B87]/20 border-[#FF0B87] shadow-md shadow-[#FF0B87]/15'
                      : 'bg-[#1B2637] border-[#273244] hover:border-[#FF0B87]/40'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayerAvatar nome={player.nome} fotoUrl={player.foto_url} highlighted={isSelected} />
                    <div className="min-w-0 flex items-center gap-2">
                      <span className="font-sport font-bold text-sm text-white truncate">
                        {player.nome}
                      </span>
                      {isGk && (
                        <span className="px-1.5 py-0.5 rounded bg-[#101722] border border-[#273244] text-[10px] font-sport font-bold uppercase text-[#9AA7B8] shrink-0">
                          GOLEIRO
                        </span>
                      )}
                    </div>
                  </div>
                  <div
                    className={cn(
                      'w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors',
                      isSelected
                        ? 'bg-[#FF0B87] border-[#FF0B87] text-white'
                        : 'border-[#69778E] text-transparent'
                    )}
                  >
                    <Check size={14} />
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Rodapé Fixo: CONFIRMAR (Magenta) e CANCELAR (Cinza azulado) */}
        <div className="p-2.5 sm:p-3 bg-[#1B2637] border-t border-[#273244] shrink-0 grid grid-cols-2 gap-2 pb-[calc(0.625rem+env(safe-area-inset-bottom))]">
          <Button
            type="button"
            onClick={onCancel}
            className="h-10 bg-[#69778E] hover:bg-[#57647A] text-white font-sport font-black uppercase tracking-wider text-xs rounded-xl"
          >
            CANCELAR
          </Button>
          <Button
            type="button"
            disabled={!selectedPlayer}
            onClick={() => {
              if (!selectedPlayer) return;
              onConfirm({
                authorId: selectedPlayer.id,
                authorName: selectedPlayer.nome,
                isGoalkeeperGoal,
                isOwnGoal,
              });
            }}
            className="h-10 bg-[#FF0B87] hover:bg-[#E00674] text-white font-sport font-black uppercase tracking-wider text-xs rounded-xl shadow-lg shadow-[#FF0B87]/25 disabled:opacity-40"
          >
            CONFIRMAR
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
