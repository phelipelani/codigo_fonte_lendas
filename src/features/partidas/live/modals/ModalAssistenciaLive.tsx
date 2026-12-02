import React, { useState, useEffect, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Check, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { LiveGoalkeeper, LivePlayer, LiveTeam } from '../types';
import { PlayerAvatar, TeamShield } from '../LiveAvatar';

interface Props {
  isOpen: boolean;
  team: LiveTeam | null;
  goleiroTeam?: LiveGoalkeeper | null;
  authorId: number | null;
  authorName: string;
  onCancelBack: () => void; // Volta para o ModalGolLive preservando o autor selecionado
  onConfirm: (assistId: number | null, assistName: string | null) => void;
}

export const ModalAssistenciaLive: React.FC<Props> = ({
  isOpen,
  team,
  goleiroTeam,
  authorId,
  authorName,
  onCancelBack,
  onConfirm,
}) => {
  // 'none' representa JOGADA INDIVIDUAL (SEM PASSE); null significa nada selecionado ainda ou pré-selecionado?
  // Vamos deixar 'none' pré-selecionado ou permitir selecionar diretamente?
  // Deixar 'none' (Jogada Individual) como opção destacada no topo e selecionável, ou já selecionada para agilizar,
  // e o operador pode trocar para qualquer jogador com 1 toque ou confirmar direto.
  const [selectedAssist, setSelectedAssist] = useState<'none' | number>('none');

  useEffect(() => {
    if (isOpen) {
      setSelectedAssist('none');
    }
  }, [isOpen, authorId]);

  const assistCandidates = useMemo<LivePlayer[]>(() => {
    if (!team) return [];
    const list = [...team.jogadores];
    if (goleiroTeam && goleiroTeam.id > 0 && !list.some((p) => p.id === goleiroTeam.id)) {
      list.push({
        id: goleiroTeam.id,
        nome: goleiroTeam.nome,
        foto_url: goleiroTeam.foto_url,
        posicao: 'goleiro',
      });
    }
    return list.filter((p) => p.id !== authorId);
  }, [team, goleiroTeam, authorId]);

  if (!team) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onCancelBack()}>
      <DialogContent className="bg-[#101722] border-[#273244] text-white p-0 max-w-md w-[calc(100vw-1.5rem)] max-h-[85dvh] flex flex-col overflow-hidden rounded-2xl">
        {/* Cabeçalho */}
        <DialogHeader className="bg-[#1B2637] px-4 py-2.5 border-b border-[#273244] shrink-0 text-center">
          <div className="flex flex-col items-center gap-1">
            <TeamShield nome={team.nome} logoUrl={team.logo_url} size="sm" />
            <DialogTitle className="text-white font-sport font-black uppercase tracking-wider text-sm sm:text-base">
              ASSISTÊNCIA
            </DialogTitle>
            <DialogDescription className="text-[11px] font-bold uppercase tracking-wider text-[#FF0B87]">
              {team.nome} · Gol de {authorName}
            </DialogDescription>
          </div>
        </DialogHeader>

        <div className="px-3.5 pt-2.5 pb-1 shrink-0">
          <p className="font-sport font-black uppercase tracking-wider text-[11px] text-white">
            QUEM DEU O PASSE?
          </p>
        </div>

        {/* Lista de opções: Jogada Individual + Jogadores elegíveis */}
        <div className="px-3.5 py-1.5 space-y-1.5 overflow-y-auto ios-scroll flex-1 min-h-0">
          <button
            type="button"
            onClick={() => setSelectedAssist('none')}
            className={cn(
              'w-full min-h-[46px] py-2 px-2.5 rounded-xl border flex items-center justify-between gap-2.5 transition-all text-left active:scale-[0.99]',
              selectedAssist === 'none'
                ? 'bg-[#FF0B87]/20 border-[#FF0B87] shadow-md shadow-[#FF0B87]/15'
                : 'bg-[#1B2637] border-[#273244] hover:border-[#FF0B87]/40'
            )}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={cn(
                  'w-10 h-10 rounded-full flex items-center justify-center shrink-0 border',
                  selectedAssist === 'none'
                    ? 'bg-[#FF0B87] border-[#FF0B87] text-white'
                    : 'bg-[#101722] border-[#273244] text-[#9AA7B8]'
                )}
              >
                <Sparkles size={18} />
              </div>
              <div className="min-w-0">
                <p className="font-sport font-black uppercase text-xs sm:text-sm text-white">
                  JOGADA INDIVIDUAL (SEM PASSE)
                </p>
                <p className="text-[11px] text-[#9AA7B8]">Registrar gol sem assistência</p>
              </div>
            </div>
            <div
              className={cn(
                'w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors',
                selectedAssist === 'none'
                  ? 'bg-[#FF0B87] border-[#FF0B87] text-white'
                  : 'border-[#69778E] text-transparent'
              )}
            >
              <Check size={14} />
            </div>
          </button>

          {assistCandidates.map((player) => {
            const isSelected = selectedAssist === player.id;
            const isGk = ['goleiro', 'gk', 'gol'].includes((player.posicao || '').toLowerCase());
            return (
              <button
                key={player.id}
                type="button"
                onClick={() => setSelectedAssist(player.id)}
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
          })}
        </div>

        {/* Rodapé Fixo */}
        <div className="p-2.5 sm:p-3 bg-[#1B2637] border-t border-[#273244] shrink-0 grid grid-cols-2 gap-2 pb-[calc(0.625rem+env(safe-area-inset-bottom))]">
          <Button
            type="button"
            onClick={onCancelBack}
            className="h-10 bg-[#69778E] hover:bg-[#57647A] text-white font-sport font-black uppercase tracking-wider text-xs rounded-xl"
          >
            CANCELAR
          </Button>
          <Button
            type="button"
            onClick={() => {
              if (selectedAssist === 'none') {
                onConfirm(null, null);
              } else {
                const chosen = assistCandidates.find((p) => p.id === selectedAssist);
                onConfirm(selectedAssist, chosen?.nome || null);
              }
            }}
            className="h-10 bg-[#FF0B87] hover:bg-[#E00674] text-white font-sport font-black uppercase tracking-wider text-xs rounded-xl shadow-lg shadow-[#FF0B87]/25"
          >
            CONFIRMAR
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
