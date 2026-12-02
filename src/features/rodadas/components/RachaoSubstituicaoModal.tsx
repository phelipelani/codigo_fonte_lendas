// Arquivo: src/features/rodadas/components/RachaoSubstituicaoModal.tsx
import * as React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Search, ArrowLeftRight, UserCheck, Shield, Users, Loader2, AlertCircle } from 'lucide-react';
import { useGetTimes, JogadorComTime } from '../api/useGetTimes';
import { getTeamConfig } from '../config/teamColors';
import { cn } from '@/lib/utils';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  rodadaId: number;
  jogadorSaindo: {
    id: number;
    nome: string;
    time_id: number;
    timeNome: string;
  } | null;
  jogadoresJaEscaladosNaPartida: number[];
  onConfirm: (jogadorEntrando: JogadorComTime) => void;
}

export const RachaoSubstituicaoModal: React.FC<Props> = ({
  isOpen,
  onClose,
  rodadaId,
  jogadorSaindo,
  jogadoresJaEscaladosNaPartida,
  onConfirm,
}) => {
  const [busca, setBusca] = React.useState('');
  const [jogadorSelecionado, setJogadorSelecionado] = React.useState<JogadorComTime | null>(null);

  const { data: todosJogadores = [], isLoading } = useGetTimes(rodadaId);

  // Limpar busca e seleção ao fechar ou reabrir
  React.useEffect(() => {
    if (!isOpen) {
      setBusca('');
      setJogadorSelecionado(null);
    }
  }, [isOpen]);

  // Agrupar todos os jogadores do rachão por TIME
  const timesAgrupados = React.useMemo(() => {
    const mapa: Record<number, { numero: number; nome: string; jogadores: JogadorComTime[] }> = {};

    todosJogadores.forEach((j) => {
      const numTime = j.numero_time || 1;
      const nomeTime = j.nome_time || `Time ${numTime}`;
      if (!mapa[numTime]) {
        mapa[numTime] = {
          numero: numTime,
          nome: nomeTime,
          jogadores: [],
        };
      }
      mapa[numTime].jogadores.push(j);
    });

    return Object.values(mapa).sort((a, b) => a.numero - b.numero);
  }, [todosJogadores]);

  const handleConfirmar = () => {
    if (!jogadorSelecionado) return;
    onConfirm(jogadorSelecionado);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-[#111722] border-2 border-[#273244] sm:max-w-2xl max-h-[90dvh] flex flex-col p-0 overflow-hidden shadow-2xl">
        {/* Cabeçalho */}
        <div className="p-5 border-b border-[#273244] bg-[#161F2E]/70">
          <DialogHeader className="space-y-1 text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FF087F]/10 border border-[#FF087F]/30 text-[#FF087F] text-xs font-bold uppercase tracking-wider mb-1 w-fit">
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Substituição de Atleta
            </div>
            <DialogTitle className="text-xl sm:text-2xl font-sport font-black uppercase tracking-wider text-white">
              Substituir Atleta na Partida
            </DialogTitle>
            <DialogDescription className="text-xs text-[#9AA7B8] flex items-center gap-2">
              Substituindo <span className="font-bold text-white uppercase">{jogadorSaindo?.nome || 'Atleta'}</span> no time <span className="font-bold text-[#A3FF12] uppercase">{jogadorSaindo?.timeNome}</span>
            </DialogDescription>
          </DialogHeader>

          {/* Campo de Busca Rápida */}
          <div className="relative mt-4">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9AA7B8]" />
            <input
              type="text"
              placeholder="Buscar atleta por nome..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-[#0C1017] border border-[#273244] rounded-xl text-sm text-white placeholder-[#9AA7B8]/60 focus:outline-none focus:border-[#FF087F] transition-all"
            />
          </div>
        </div>

        {/* Lista de Atletas por Time */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6 scrollbar-thin scrollbar-thumb-[#273244] scrollbar-track-transparent">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-[#FF087F]" />
              <p className="text-xs font-sport uppercase tracking-wider text-[#9AA7B8]">
                Carregando atletas do rachão...
              </p>
            </div>
          ) : timesAgrupados.length === 0 ? (
            <div className="text-center py-12 text-[#9AA7B8]">
              <AlertCircle className="w-8 h-8 mx-auto mb-2 text-[#9AA7B8]/50" />
              <p className="text-sm">Nenhum jogador encontrado para este rachão.</p>
            </div>
          ) : (
            timesAgrupados.map((time) => {
              const teamConfig = getTeamConfig(time.nome);
              // Filtrar jogadores pela busca
              const jogadoresFiltrados = time.jogadores.filter((j) =>
                j.nome.toLowerCase().includes(busca.toLowerCase())
              );

              if (jogadoresFiltrados.length === 0) return null;

              return (
                <div key={time.numero} className="space-y-3">
                  {/* Título do Time com Badge Visual */}
                  <div className="flex items-center justify-between pb-2 border-b border-[#273244]/60">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg overflow-hidden flex items-center justify-center border border-[#273244] bg-[#1C2635]">
                        <img src={teamConfig.logo} alt={time.nome} className="w-full h-full object-cover" />
                      </div>
                      <span className="font-sport font-black uppercase text-sm sm:text-base tracking-wider text-white">
                        {time.nome}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono font-bold text-[#9AA7B8]">
                      {jogadoresFiltrados.length} atleta{jogadoresFiltrados.length !== 1 ? 's' : ''}
                    </span>
                  </div>

                  {/* Grid de Atletas do Time */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {jogadoresFiltrados.map((j) => {
                      const isSaindo = j.id === jogadorSaindo?.id;
                      const isJaEscalado = jogadoresJaEscaladosNaPartida.includes(j.id) && !isSaindo;
                      const isSelected = jogadorSelecionado?.id === j.id;

                      return (
                        <div
                          key={j.id}
                          onClick={() => {
                            if (isJaEscalado || isSaindo) return;
                            setJogadorSelecionado(j);
                          }}
                          className={cn(
                            "flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer text-left",
                            isSelected
                              ? "bg-[#FF087F]/15 border-[#FF087F] shadow-lg shadow-[#FF087F]/20"
                              : isJaEscalado || isSaindo
                              ? "bg-[#161F2E]/30 border-[#273244]/40 opacity-40 cursor-not-allowed"
                              : "bg-[#161F2E] border-[#273244] hover:border-[#FF087F]/60 hover:bg-[#1C2635]"
                          )}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {/* Avatar */}
                            <div className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 bg-[#0C1017] border border-[#273244] flex items-center justify-center">
                              {j.foto_url ? (
                                <img src={j.foto_url} alt={j.nome} className="w-full h-full object-cover" />
                              ) : (
                                <Users className="w-5 h-5 text-[#9AA7B8]" />
                              )}
                            </div>

                            <div className="min-w-0">
                              <p className={cn(
                                "font-bold text-sm truncate",
                                isSelected ? "text-[#FF087F]" : "text-white"
                              )}>
                                {j.nome}
                              </p>
                              <div className="flex items-center gap-2 text-[10px] text-[#9AA7B8]">
                                <span className="uppercase">
                                  {j.posicao === 'goleiro' ? 'Goleiro' : j.joga_recuado ? 'Zagueiro' : 'Linha'}
                                </span>
                                {j.nivel && (
                                  <span className="font-mono px-1.5 py-0.5 rounded bg-black/40 text-[#A3FF12]">
                                    OVR {j.nivel}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex-shrink-0 ml-2">
                            {isSaindo ? (
                              <span className="text-[10px] uppercase font-bold text-red-400 bg-red-400/10 px-2 py-1 rounded">
                                Titular Atual
                              </span>
                            ) : isJaEscalado ? (
                              <span className="text-[10px] uppercase font-bold text-[#9AA7B8] bg-black/30 px-2 py-1 rounded">
                                No Jogo
                              </span>
                            ) : isSelected ? (
                              <div className="w-6 h-6 rounded-full bg-[#FF087F] flex items-center justify-center text-white">
                                <UserCheck className="w-3.5 h-3.5" />
                              </div>
                            ) : (
                              <div className="w-6 h-6 rounded-full border border-[#273244] flex items-center justify-center text-transparent hover:border-[#FF087F]">
                                •
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Rodapé de Ações */}
        <div className="p-4 border-t border-[#273244] bg-[#161F2E]/70 flex items-center justify-between gap-3">
          <div className="text-xs text-[#9AA7B8] truncate">
            {jogadorSelecionado ? (
              <span>
                Entra: <strong className="text-white uppercase">{jogadorSelecionado.nome}</strong> ({jogadorSelecionado.nome_time})
              </span>
            ) : (
              <span>Selecione um atleta acima para confirmar.</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              onClick={onClose}
              className="text-[#9AA7B8] hover:text-white bg-[#1C2635] border border-[#273244] text-xs font-sport uppercase"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleConfirmar}
              disabled={!jogadorSelecionado}
              className="bg-gradient-to-r from-[#FF087F] to-[#E0066F] hover:from-[#E0066F] hover:to-[#B00455] text-white text-xs font-sport font-black uppercase tracking-wider shadow-lg shadow-[#FF087F]/20 disabled:opacity-50"
            >
              Confirmar Substituição
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
