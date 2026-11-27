import * as React from 'react';
import { X, Check } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { TimeAtivoPartida, JogadorAtivoPartida } from '../routes/PartidasPage';

interface RachaoModalCartaoProps {
  isOpen: boolean;
  onClose: () => void;
  time: TimeAtivoPartida | null;
  tipoCartao: 'cartao_amarelo' | 'cartao_azul' | 'cartao_vermelho' | null;
  onConfirm: (jogador: JogadorAtivoPartida, tipo: 'cartao_amarelo' | 'cartao_azul' | 'cartao_vermelho') => void;
}

export const RachaoModalCartao: React.FC<RachaoModalCartaoProps> = ({
  isOpen,
  onClose,
  time,
  tipoCartao,
  onConfirm,
}) => {
  const [selecionadoId, setSelecionadoId] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setSelecionadoId(null);
    }
  }, [isOpen]);

  if (!isOpen || !time || !tipoCartao) return null;

  const configCartao = {
    cartao_amarelo: {
      titulo: 'Cartão Amarelo',
      corBg: 'bg-yellow-400',
      corTexto: 'text-yellow-400',
      borda: 'border-yellow-400',
    },
    cartao_azul: {
      titulo: 'Cartão Azul',
      corBg: 'bg-blue-500',
      corTexto: 'text-blue-400',
      borda: 'border-blue-500',
    },
    cartao_vermelho: {
      titulo: 'Cartão Vermelho',
      corBg: 'bg-red-500',
      corTexto: 'text-red-400',
      borda: 'border-red-500',
    },
  }[tipoCartao];

  const handleConfirmar = () => {
    if (!selecionadoId) return;
    const atleta = time.jogadores.find((j) => j.id === selecionadoId);
    if (atleta) {
      onConfirm(atleta, tipoCartao);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#080B12]/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#111722] border border-[#273244] rounded-3xl max-w-md w-full shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-[#273244] flex items-center justify-between bg-[#1C2635]/60">
          <div className="flex items-center gap-2.5">
            <div className={cn('w-4 h-6 rounded-sm border border-black/40 shadow-md', configCartao.corBg)} />
            <div>
              <h3 className="font-sport font-black uppercase text-base text-white tracking-wider">
                {configCartao.titulo}
              </h3>
              <p className="text-[11px] text-[#9AA7B8] font-sans">
                Selecione o atleta do <strong className="text-white">{time.nome}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-[#1C2635] text-[#9AA7B8] hover:text-white flex items-center justify-center"
          >
            <X size={16} />
          </button>
        </div>

        {/* Lista de Atletas */}
        <div className="p-4 max-h-[320px] overflow-y-auto space-y-2">
          {time.jogadores.map((j) => {
            const isSelected = selecionadoId === j.id;
            const fotoUrl = (j as any).foto_url || (j as any).foto || null;

            return (
              <button
                key={j.id}
                type="button"
                onClick={() => setSelecionadoId(j.id)}
                className={cn(
                  'w-full flex items-center justify-between p-2.5 rounded-xl border transition-all text-left',
                  isSelected
                    ? cn('bg-[#1C2635]', configCartao.borda)
                    : 'bg-[#1C2635]/40 border-[#273244] hover:bg-[#1C2635]'
                )}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#111722] border border-[#273244] flex items-center justify-center shrink-0 overflow-hidden">
                    {fotoUrl ? (
                      <img src={fotoUrl} alt={j.nome} className="w-full h-full object-cover" />
                    ) : (
                      <span className="font-sport font-black text-xs text-white">
                        {j.nome.substring(0, 2).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <span className="font-sport font-black uppercase text-xs sm:text-sm text-white truncate">
                    {j.nome}
                  </span>
                </div>

                <div
                  className={cn(
                    'w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all',
                    isSelected ? cn('bg-white', configCartao.borda) : 'border-[#273244] bg-[#080B12]'
                  )}
                >
                  {isSelected && <div className={cn('w-2 h-2 rounded-full', configCartao.corBg)} />}
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#273244] bg-[#1C2635]/40 flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="border-[#273244] bg-[#1C2635] text-[#9AA7B8] font-sport uppercase text-xs h-10 px-4"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={!selecionadoId}
            onClick={handleConfirmar}
            className={cn(
              'font-sport font-black uppercase text-xs h-10 px-5 text-white transition-all shadow-md',
              selecionadoId
                ? 'bg-gradient-to-r from-[#FF087F] to-[#E0066F] hover:opacity-95 shadow-[#FF087F]/30'
                : 'bg-[#1C2635] text-[#9AA7B8]/40 border border-[#273244] cursor-not-allowed'
            )}
          >
            <Check size={16} className="mr-1.5" /> Aplicar Punição
          </Button>
        </div>
      </div>
    </div>
  );
};
