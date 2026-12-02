import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Check, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { LiveTeam } from '../types';
import { TeamShield } from '../LiveAvatar';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  side: 'A' | 'B';
  timesDisponiveis: LiveTeam[];
  selectedTeamId?: number | null;
  otherSideTeamId?: number | null;
  onSelect: (team: LiveTeam) => void;
}

export const ModalSelecaoTimeLive: React.FC<Props> = ({
  isOpen,
  onClose,
  side,
  timesDisponiveis,
  selectedTeamId,
  otherSideTeamId,
  onSelect,
}) => {
  const timesFiltrados = timesDisponiveis.filter((t) => t.id !== otherSideTeamId);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-[#101722] border-[#273244] text-white p-0 max-w-md w-[calc(100vw-1.5rem)] max-h-[90dvh] flex flex-col overflow-hidden rounded-2xl">
        <DialogHeader className="bg-[#1B2637] px-4 py-3.5 border-b border-[#273244] shrink-0 text-left">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FF0B87]/15 border border-[#FF0B87]/40 flex items-center justify-center shrink-0">
              <Users size={18} className="text-[#FF0B87]" />
            </div>
            <div>
              <DialogTitle className="text-white font-sport font-black uppercase tracking-wider text-base">
                Selecionar {side === 'A' ? 'Time A (Esquerda)' : 'Time B (Direita)'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#9AA7B8]">
                Escolha uma das equipes disponíveis na rodada
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="p-3 sm:p-4 space-y-2 overflow-y-auto ios-scroll flex-1 min-h-0">
          {timesFiltrados.length === 0 ? (
            <p className="text-center text-sm text-[#9AA7B8] py-8">
              Nenhuma equipe disponível para seleção.
            </p>
          ) : (
            timesFiltrados.map((team) => {
              const isSelected = team.id === selectedTeamId;
              return (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => {
                    onSelect(team);
                    onClose();
                  }}
                  className={cn(
                    'w-full min-h-[56px] p-3 rounded-xl border flex items-center justify-between gap-3 transition-all text-left active:scale-[0.99]',
                    isSelected
                      ? 'bg-[#FF0B87]/15 border-[#FF0B87] shadow-md shadow-[#FF0B87]/10'
                      : 'bg-[#1B2637] border-[#273244] hover:border-[#FF0B87]/50'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <TeamShield nome={team.nome} logoUrl={team.logo_url} size="sm" />
                    <div className="min-w-0">
                      <p className="font-sport font-black uppercase text-sm text-white truncate">
                        {team.nome}
                      </p>
                      <p className="text-xs text-[#9AA7B8]">
                        {team.jogadores.length} {team.jogadores.length === 1 ? 'atleta' : 'atletas'}
                      </p>
                    </div>
                  </div>
                  {isSelected && (
                    <div className="w-6 h-6 rounded-full bg-[#FF0B87] flex items-center justify-center shrink-0">
                      <Check size={14} className="text-white" />
                    </div>
                  )}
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
