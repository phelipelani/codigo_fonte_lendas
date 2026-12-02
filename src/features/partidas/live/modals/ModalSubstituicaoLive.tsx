import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { ArrowLeftRight, Check, ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { LivePlayer, LiveTeam } from '../types';
import { PlayerAvatar, TeamShield } from '../LiveAvatar';

interface Props {
  isOpen: boolean;
  team: LiveTeam | null;
  reservasDisponiveis: LivePlayer[];
  onCancel: () => void;
  onConfirm: (jogadorSai: LivePlayer, jogadorEntra: LivePlayer) => void;
}

export const ModalSubstituicaoLive: React.FC<Props> = ({
  isOpen,
  team,
  reservasDisponiveis,
  onCancel,
  onConfirm,
}) => {
  const [step, setStep] = useState<'sair' | 'entrar'>('sair');
  const [jogadorSai, setJogadorSai] = useState<LivePlayer | null>(null);
  const [jogadorEntra, setJogadorEntra] = useState<LivePlayer | null>(null);

  useEffect(() => {
    if (isOpen) {
      setStep('sair');
      setJogadorSai(null);
      setJogadorEntra(null);
    }
  }, [isOpen]);

  if (!team) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="bg-[#101722] border-[#273244] text-white p-0 max-w-md w-[calc(100vw-1.5rem)] max-h-[92dvh] flex flex-col overflow-hidden rounded-2xl">
        {/* Cabeçalho */}
        <DialogHeader className="bg-[#1B2637] px-4 py-3.5 border-b border-[#273244] shrink-0 text-center">
          <div className="flex flex-col items-center gap-1.5">
            <TeamShield nome={team.nome} logoUrl={team.logo_url} size="sm" />
            <DialogTitle className="text-white font-sport font-black uppercase tracking-wider text-base flex items-center gap-2">
              <ArrowLeftRight size={16} className="text-[#FF0B87]" />
              SUBSTITUIÇÃO
            </DialogTitle>
            <DialogDescription className="text-xs font-bold uppercase tracking-wider text-[#FF0B87]">
              {team.nome} · Etapa {step === 'sair' ? '1 de 2' : '2 de 2'}
            </DialogDescription>
          </div>
        </DialogHeader>

        <div className="px-4 pt-3 pb-1 shrink-0 flex items-center justify-between">
          <p className="font-sport font-black uppercase tracking-wider text-xs text-white">
            {step === 'sair'
              ? 'QUEM VAI SAIR?'
              : `QUEM VAI ENTRAR NO LUGAR DE ${jogadorSai?.nome}?`}
          </p>
          {step === 'entrar' && (
            <button
              type="button"
              onClick={() => {
                setStep('sair');
                setJogadorEntra(null);
              }}
              className="text-xs font-sport font-bold uppercase text-[#9AA7B8] hover:text-white flex items-center gap-1"
            >
              <ArrowLeft size={13} /> Trocar saída
            </button>
          )}
        </div>

        {/* Lista */}
        <div className="px-4 py-2 space-y-2 overflow-y-auto ios-scroll flex-1 min-h-0">
          {step === 'sair' ? (
            team.jogadores.length === 0 ? (
              <p className="text-center text-xs text-[#9AA7B8] py-6">
                Nenhum jogador escalado neste time.
              </p>
            ) : (
              team.jogadores.map((player) => {
                const isSelected = jogadorSai?.id === player.id;
                return (
                  <button
                    key={player.id}
                    type="button"
                    onClick={() => setJogadorSai(player)}
                    className={cn(
                      'w-full min-h-[52px] p-2.5 px-3 rounded-xl border flex items-center justify-between gap-3 transition-all text-left active:scale-[0.99]',
                      isSelected
                        ? 'bg-[#FF0B87]/20 border-[#FF0B87] shadow-md shadow-[#FF0B87]/15'
                        : 'bg-[#1B2637] border-[#273244] hover:border-[#FF0B87]/40'
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PlayerAvatar nome={player.nome} fotoUrl={player.foto_url} highlighted={isSelected} />
                      <div className="min-w-0">
                        <span className="font-sport font-bold text-sm text-white truncate block">
                          {player.nome}
                        </span>
                        {player.posicao && (
                          <span className="text-[10px] text-[#9AA7B8] uppercase">
                            {player.posicao}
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
            )
          ) : reservasDisponiveis.length === 0 ? (
            <p className="text-center text-xs text-[#9AA7B8] py-8">
              Nenhum atleta disponível para substituição no banco.
            </p>
          ) : (
            reservasDisponiveis.map((player) => {
              const isSelected = jogadorEntra?.id === player.id;
              return (
                <button
                  key={player.id}
                  type="button"
                  onClick={() => setJogadorEntra(player)}
                  className={cn(
                    'w-full min-h-[52px] p-2.5 px-3 rounded-xl border flex items-center justify-between gap-3 transition-all text-left active:scale-[0.99]',
                    isSelected
                      ? 'bg-[#FF0B87]/20 border-[#FF0B87] shadow-md shadow-[#FF0B87]/15'
                      : 'bg-[#1B2637] border-[#273244] hover:border-[#FF0B87]/40'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayerAvatar nome={player.nome} fotoUrl={player.foto_url} highlighted={isSelected} />
                    <div className="min-w-0">
                      <span className="font-sport font-bold text-sm text-white truncate block">
                        {player.nome}
                      </span>
                      {player.posicao && (
                        <span className="text-[10px] text-[#9AA7B8] uppercase">
                          {player.posicao}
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

        {/* Rodapé Fixo */}
        <div className="p-3 sm:p-4 bg-[#1B2637] border-t border-[#273244] shrink-0 grid grid-cols-2 gap-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <Button
            type="button"
            onClick={step === 'entrar' ? () => { setStep('sair'); setJogadorEntra(null); } : onCancel}
            className="h-12 bg-[#69778E] hover:bg-[#57647A] text-white font-sport font-black uppercase tracking-wider text-xs rounded-xl"
          >
            {step === 'entrar' ? 'VOLTAR' : 'CANCELAR'}
          </Button>
          {step === 'sair' ? (
            <Button
              type="button"
              disabled={!jogadorSai}
              onClick={() => setStep('entrar')}
              className="h-12 bg-[#FF0B87] hover:bg-[#E00674] text-white font-sport font-black uppercase tracking-wider text-xs rounded-xl shadow-lg shadow-[#FF0B87]/25 disabled:opacity-40"
            >
              AVANÇAR
            </Button>
          ) : (
            <Button
              type="button"
              disabled={!jogadorSai || !jogadorEntra}
              onClick={() => {
                if (jogadorSai && jogadorEntra) {
                  onConfirm(jogadorSai, jogadorEntra);
                }
              }}
              className="h-12 bg-[#FF0B87] hover:bg-[#E00674] text-white font-sport font-black uppercase tracking-wider text-xs rounded-xl shadow-lg shadow-[#FF0B87]/25 disabled:opacity-40"
            >
              CONFIRMAR
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
