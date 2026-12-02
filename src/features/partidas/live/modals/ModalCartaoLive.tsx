import React, { useState, useEffect, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { LiveCardType, LiveGoalkeeper, LivePlayer, LiveTeam } from '../types';
import { PlayerAvatar, TeamShield } from '../LiveAvatar';

interface Props {
  isOpen: boolean;
  team: LiveTeam | null;
  goleiroTeam?: LiveGoalkeeper | null;
  onCancel: () => void;
  onConfirm: (params: {
    playerId: number;
    playerName: string;
    cardType: LiveCardType;
  }) => void;
}

const CARD_OPTIONS: Array<{
  type: LiveCardType;
  label: string;
  swatchClass: string;
  activeClass: string;
}> = [
  {
    type: 'cartao_amarelo',
    label: 'AMARELO',
    swatchClass: 'bg-[#FACC15]',
    activeClass: 'border-[#FACC15] bg-[#FACC15]/15 ring-2 ring-[#FACC15]/40',
  },
  {
    type: 'cartao_azul',
    label: 'AZUL',
    swatchClass: 'bg-[#3B82F6]',
    activeClass: 'border-[#3B82F6] bg-[#3B82F6]/15 ring-2 ring-[#3B82F6]/40',
  },
  {
    type: 'cartao_vermelho',
    label: 'VERMELHO',
    swatchClass: 'bg-[#EF4444]',
    activeClass: 'border-[#EF4444] bg-[#EF4444]/15 ring-2 ring-[#EF4444]/40',
  },
];

export const ModalCartaoLive: React.FC<Props> = ({
  isOpen,
  team,
  goleiroTeam,
  onCancel,
  onConfirm,
}) => {
  const [selectedCard, setSelectedCard] = useState<LiveCardType | null>(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedCard(null);
      setSelectedPlayerId(null);
    }
  }, [isOpen]);

  const playersList = useMemo<LivePlayer[]>(() => {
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
    return list;
  }, [team, goleiroTeam]);

  const selectedPlayer = playersList.find((p) => p.id === selectedPlayerId) || null;

  if (!team) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="bg-[#101722] border-[#273244] text-white p-0 max-w-md w-[calc(100vw-1.5rem)] max-h-[85dvh] flex flex-col overflow-hidden rounded-2xl">
        {/* Cabeçalho */}
        <DialogHeader className="bg-[#1B2637] px-4 py-2.5 border-b border-[#273244] shrink-0 text-center">
          <div className="flex flex-col items-center gap-1">
            <TeamShield nome={team.nome} logoUrl={team.logo_url} size="sm" />
            <DialogTitle className="text-white font-sport font-black uppercase tracking-wider text-sm sm:text-base">
              APLICAR CARTÃO
            </DialogTitle>
            <DialogDescription className="text-xs font-bold uppercase tracking-wider text-[#9AA7B8]">
              {team.nome}
            </DialogDescription>
          </div>
        </DialogHeader>

        {/* Seleção da Cor */}
        <div className="px-4 pt-3 pb-2 shrink-0 space-y-2">
          <p className="font-sport font-black uppercase tracking-wider text-xs text-white">
            SELECIONE A COR DO CARTÃO
          </p>
          <div className="grid grid-cols-3 gap-2.5">
            {CARD_OPTIONS.map((opt) => {
              const isSelected = selectedCard === opt.type;
              return (
                <button
                  key={opt.type}
                  type="button"
                  onClick={() => setSelectedCard(opt.type)}
                  className={cn(
                    'min-h-[64px] p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1.5 transition-all active:scale-[0.98]',
                    isSelected
                      ? opt.activeClass
                      : 'bg-[#1B2637] border-[#273244] hover:border-white/30'
                  )}
                >
                  <span className={cn('w-5 h-7 rounded-sm shadow-sm', opt.swatchClass)} />
                  <span className="font-sport font-black uppercase text-[11px] text-white">
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="font-sport font-black uppercase tracking-wider text-xs text-white pt-1.5">
            PARA QUAL JOGADOR?
          </p>
        </div>

        {/* Lista de Jogadores */}
        <div className="px-4 pb-3 space-y-2 overflow-y-auto ios-scroll flex-1 min-h-0">
          {playersList.map((player) => {
            const isSelected = player.id === selectedPlayerId;
            const isGk = ['goleiro', 'gk', 'gol'].includes((player.posicao || '').toLowerCase());
            return (
              <button
                key={player.id}
                type="button"
                onClick={() => setSelectedPlayerId(player.id)}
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
            onClick={onCancel}
            className="h-10 bg-[#69778E] hover:bg-[#57647A] text-white font-sport font-black uppercase tracking-wider text-xs rounded-xl"
          >
            CANCELAR
          </Button>
          <Button
            type="button"
            disabled={!selectedCard || !selectedPlayer}
            onClick={() => {
              if (!selectedCard || !selectedPlayer) return;
              onConfirm({
                playerId: selectedPlayer.id,
                playerName: selectedPlayer.nome,
                cardType: selectedCard,
              });
            }}
            className="h-12 bg-[#FF0B87] hover:bg-[#E00674] text-white font-sport font-black uppercase tracking-wider text-xs rounded-xl shadow-lg shadow-[#FF0B87]/25 disabled:opacity-40"
          >
            CONFIRMAR
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
