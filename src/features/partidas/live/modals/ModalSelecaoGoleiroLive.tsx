import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Check, Hand } from 'lucide-react';
import { cn } from '@/lib/utils';
import { LiveGoalkeeper, LiveTeam } from '../types';
import { PlayerAvatar, TeamShield } from '../LiveAvatar';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  side: 'A' | 'B';
  team: LiveTeam | null;
  goleirosDisponiveis: LiveGoalkeeper[];
  selectedGoleiroId: number | null;
  onSelect: (goleiroId: number) => void;
}

export const ModalSelecaoGoleiroLive: React.FC<Props> = ({
  isOpen,
  onClose,
  side,
  team,
  goleirosDisponiveis,
  selectedGoleiroId,
  onSelect,
}) => {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-[#101722] border-[#273244] text-white p-0 max-w-md w-[calc(100vw-1.5rem)] max-h-[90dvh] flex flex-col overflow-hidden rounded-2xl">
        <DialogHeader className="bg-[#1B2637] px-4 py-3.5 border-b border-[#273244] shrink-0 text-left">
          <div className="flex items-center gap-3">
            {team ? (
              <TeamShield nome={team.nome} logoUrl={team.logo_url} size="sm" />
            ) : (
              <div className="w-9 h-9 rounded-xl bg-[#FF0B87]/15 border border-[#FF0B87]/40 flex items-center justify-center shrink-0">
                <Hand size={18} className="text-[#FF0B87]" />
              </div>
            )}
            <div className="min-w-0">
              <DialogTitle className="text-white font-sport font-black uppercase tracking-wider text-base truncate">
                Goleiro — {team?.nome || (side === 'A' ? 'Time A' : 'Time B')}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#9AA7B8]">
                Selecione o goleiro que defenderá esta equipe
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="p-3 sm:p-4 space-y-2 overflow-y-auto ios-scroll flex-1 min-h-0">
          {goleirosDisponiveis.length === 0 ? (
            <p className="text-center text-sm text-[#9AA7B8] py-8">
              Nenhum goleiro cadastrado/disponível.
            </p>
          ) : (
            goleirosDisponiveis.map((gk) => {
              const isSelected = gk.id === selectedGoleiroId;
              return (
                <button
                  key={gk.id}
                  type="button"
                  onClick={() => {
                    onSelect(gk.id);
                    onClose();
                  }}
                  className={cn(
                    'w-full min-h-[52px] p-2.5 px-3 rounded-xl border flex items-center justify-between gap-3 transition-all text-left active:scale-[0.99]',
                    isSelected
                      ? 'bg-[#FF0B87]/15 border-[#FF0B87] shadow-md shadow-[#FF0B87]/10'
                      : 'bg-[#1B2637] border-[#273244] hover:border-[#FF0B87]/50'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayerAvatar nome={gk.nome} fotoUrl={gk.foto_url} highlighted={isSelected} />
                    <div className="min-w-0">
                      <p className="font-sport font-bold text-sm text-white truncate">
                        {gk.nome}
                      </p>
                      <p className="text-[11px] text-[#9AA7B8] uppercase font-semibold">
                        {gk.id < 0 ? 'Goleiro Temporário' : 'Goleiro'}
                      </p>
                    </div>
                  </div>
                  <div
                    className={cn(
                      'w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-colors',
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

        <div className="p-3 sm:p-4 bg-[#1B2637] border-t border-[#273244] shrink-0 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <Button
            type="button"
            onClick={onClose}
            className="w-full h-11 bg-[#69778E] hover:bg-[#57647A] text-white font-sport font-black uppercase tracking-wider text-xs rounded-xl"
          >
            Cancelar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
