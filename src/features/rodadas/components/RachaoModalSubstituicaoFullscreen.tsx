import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, X, Check, ArrowRight, RefreshCw, Search, Shield } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { TimeAtivoPartida, JogadorAtivoPartida } from '../routes/PartidasPage';
import { JogadorComTime } from '../api/useGetTimes';

interface RachaoModalSubstituicaoFullscreenProps {
  isOpen: boolean;
  onClose: () => void;
  time: TimeAtivoPartida | null;
  jogadoresDisponiveis: JogadorComTime[];
  onConfirm: (jogadorSai: JogadorAtivoPartida, jogadorEntra: JogadorComTime) => void;
}

export const RachaoModalSubstituicaoFullscreen: React.FC<RachaoModalSubstituicaoFullscreenProps> = ({
  isOpen,
  onClose,
  time,
  jogadoresDisponiveis,
  onConfirm,
}) => {
  const [etapa, setEtapa] = React.useState<'sair' | 'entrar' | 'confirmar'>('sair');
  const [jogadorSai, setJogadorSai] = React.useState<JogadorAtivoPartida | null>(null);
  const [jogadorEntra, setJogadorEntra] = React.useState<JogadorComTime | null>(null);
  const [busca, setBusca] = React.useState('');

  React.useEffect(() => {
    if (isOpen) {
      setEtapa('sair');
      setJogadorSai(null);
      setJogadorEntra(null);
      setBusca('');
    }
  }, [isOpen]);

  if (!isOpen || !time) return null;

  const jogadoresEntraFiltrados = jogadoresDisponiveis.filter((j) =>
    j.nome.toLowerCase().includes(busca.toLowerCase())
  );

  const handleAvancarParaEntrar = () => {
    if (!jogadorSai) return;
    setJogadorEntra(null);
    setEtapa('entrar');
  };

  const handleAvancarParaConfirmar = () => {
    if (!jogadorEntra) return;
    setEtapa('confirmar');
  };

  const handleFinalizarSubstituicao = () => {
    if (!jogadorSai || !jogadorEntra) return;
    onConfirm(jogadorSai, jogadorEntra);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#080B12]/95 backdrop-blur-md flex flex-col justify-between overflow-hidden">
      {/* HEADER SUPERIOR */}
      <div className="p-4 sm:p-5 flex items-center justify-between border-b border-[#273244]/80 bg-[#111722]/80">
        <div className="flex items-center gap-3">
          {etapa !== 'sair' ? (
            <button
              type="button"
              onClick={() => setEtapa(etapa === 'confirmar' ? 'entrar' : 'sair')}
              className="w-9 h-9 rounded-xl bg-[#1C2635] border border-[#273244] text-[#9AA7B8] hover:text-white flex items-center justify-center transition-colors"
            >
              <ArrowLeft size={18} />
            </button>
          ) : (
            <div className="w-9 h-9 rounded-xl bg-[#1C2635] border border-[#273244] flex items-center justify-center text-[#A3FF12]">
              <RefreshCw size={16} />
            </div>
          )}

          {/* Escudo e Badge do Time */}
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#1C2635] border border-[#273244] flex items-center justify-center overflow-hidden p-0.5 shadow-sm">
              {time.logo ? (
                <img src={time.logo} alt={time.nome} className="w-full h-full object-contain" />
              ) : (
                <Shield size={14} className="text-[#A3FF12]" />
              )}
            </div>
            <div className="px-2.5 py-1 rounded-full bg-[#A3FF12]/15 border border-[#A3FF12]/40 flex items-center gap-1.5 shadow-sm">
              <RefreshCw size={12} className="text-[#A3FF12]" />
              <span className="font-sport font-black uppercase text-xs tracking-wider text-[#A3FF12] truncate max-w-[140px] sm:max-w-xs">
                SUBST. — {time.nome}
              </span>
            </div>
          </div>
        </div>

        {/* Botão Fechar */}
        <button
          type="button"
          onClick={onClose}
          className="w-9 h-9 rounded-xl bg-[#1C2635] hover:bg-[#273244] text-[#9AA7B8] hover:text-white flex items-center justify-center transition-colors"
          title="Fechar"
        >
          <X size={18} />
        </button>
      </div>

      {/* CORPO CENTRAL COM TRANSIÇÃO ANIMADA */}
      <div className="flex-1 overflow-y-auto px-4 py-5 max-w-lg mx-auto w-full flex flex-col justify-start">
        <AnimatePresence mode="wait">
          {/* ETAPA 1: QUEM VAI SAIR? */}
          {etapa === 'sair' && (
            <motion.div
              key="etapa-sair"
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={{ duration: 0.2 }}
              className="flex-1 flex flex-col"
            >
              <div className="mb-4 text-center">
                <h2 className="text-2xl sm:text-3xl font-sport font-black uppercase tracking-wider text-white">
                  Quem vai sair?
                </h2>
                <p className="text-xs text-[#9AA7B8] mt-1 font-sans">
                  Selecione o jogador do <strong className="text-white">{time.nome}</strong> que deixará o gramado.
                </p>
              </div>

              <div className="space-y-2 mb-4 flex-1">
                {time.jogadores.map((j) => {
                  const isSelected = jogadorSai?.id === j.id;
                  const fotoUrl = (j as any).foto_url || (j as any).foto || null;

                  return (
                    <button
                      key={j.id}
                      type="button"
                      onClick={() => setJogadorSai(j)}
                      className={cn(
                        'w-full flex items-center justify-between p-3 rounded-2xl border transition-all text-left group',
                        isSelected
                          ? 'bg-[#1C2635] border-red-500 shadow-lg shadow-red-500/10'
                          : 'bg-[#111722]/80 border-[#273244] hover:bg-[#1C2635]/60 hover:border-[#273244]'
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-full bg-[#1C2635] border border-[#273244] flex items-center justify-center shrink-0 overflow-hidden shadow-inner">
                          {fotoUrl ? (
                            <img src={fotoUrl} alt={j.nome} className="w-full h-full object-cover" />
                          ) : (
                            <span className="font-sport font-black text-sm text-red-400">
                              {j.nome.substring(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-col min-w-0">
                          <span className="font-sport font-black uppercase text-sm sm:text-base text-white truncate group-hover:text-red-400 transition-colors">
                            {j.nome}
                          </span>
                          <span className="text-[11px] text-red-400/80 font-sport uppercase">
                            {(j as any).posicao || 'Em campo'}
                          </span>
                        </div>
                      </div>

                      <div
                        className={cn(
                          'w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all',
                          isSelected ? 'border-red-500 bg-red-500' : 'border-[#273244] bg-[#080B12]'
                        )}
                      >
                        {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* ETAPA 2: QUEM VAI ENTRAR? */}
          {etapa === 'entrar' && (
            <motion.div
              key="etapa-entrar"
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 30 }}
              transition={{ duration: 0.2 }}
              className="flex-1 flex flex-col"
            >
              <div className="mb-3 text-center">
                <h2 className="text-2xl sm:text-3xl font-sport font-black uppercase tracking-wider text-white">
                  Quem vai entrar?
                </h2>
                <p className="text-xs text-[#9AA7B8] mt-1 font-sans">
                  Selecione um atleta registrado disponível no banco para entrar.
                </p>
              </div>

              {/* Campo de Busca Rápida */}
              <div className="relative mb-3">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9AA7B8]" size={16} />
                <input
                  type="text"
                  placeholder="Buscar atleta disponível..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  className="w-full h-11 pl-9 pr-4 rounded-xl bg-[#1C2635] border border-[#273244] text-white text-xs placeholder:text-[#9AA7B8]/60 focus:outline-none focus:border-[#A3FF12] transition-colors"
                />
              </div>

              {jogadoresEntraFiltrados.length === 0 ? (
                <div className="text-center py-10 text-xs text-[#9AA7B8] uppercase font-sport">
                  Nenhum atleta reserva disponível para entrar.
                </div>
              ) : (
                <div className="space-y-2 mb-4 flex-1">
                  {jogadoresEntraFiltrados.map((j) => {
                    const isSelected = jogadorEntra?.id === j.id;
                    const fotoUrl = (j as any).foto_url || (j as any).foto || null;

                    return (
                      <button
                        key={j.id}
                        type="button"
                        onClick={() => setJogadorEntra(j)}
                        className={cn(
                          'w-full flex items-center justify-between p-3 rounded-2xl border transition-all text-left group',
                          isSelected
                            ? 'bg-[#1C2635] border-[#A3FF12] shadow-lg shadow-[#A3FF12]/10'
                            : 'bg-[#111722]/80 border-[#273244] hover:bg-[#1C2635]/60 hover:border-[#273244]'
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-full bg-[#1C2635] border border-[#273244] flex items-center justify-center shrink-0 overflow-hidden shadow-inner">
                            {fotoUrl ? (
                              <img src={fotoUrl} alt={j.nome} className="w-full h-full object-cover" />
                            ) : (
                              <span className="font-sport font-black text-sm text-[#A3FF12]">
                                {j.nome.substring(0, 2).toUpperCase()}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-col min-w-0">
                            <span className="font-sport font-black uppercase text-sm sm:text-base text-white truncate group-hover:text-[#A3FF12] transition-colors">
                              {j.nome}
                            </span>
                            <span className="text-[11px] text-[#A3FF12]/80 font-sport uppercase">
                              {(j as any).posicao || 'Disponível'}
                            </span>
                          </div>
                        </div>

                        <div
                          className={cn(
                            'w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all',
                            isSelected ? 'border-[#A3FF12] bg-[#A3FF12]' : 'border-[#273244] bg-[#080B12]'
                          )}
                        >
                          {isSelected && <div className="w-2 h-2 rounded-full bg-black" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* ETAPA 3: CONFIRMAÇÃO DO RESUMO */}
          {etapa === 'confirmar' && jogadorSai && jogadorEntra && (
            <motion.div
              key="etapa-confirmar"
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 30 }}
              transition={{ duration: 0.2 }}
              className="flex-1 flex flex-col justify-center py-4"
            >
              <div className="mb-6 text-center">
                <h2 className="text-2xl sm:text-3xl font-sport font-black uppercase tracking-wider text-white">
                  Resumo da Substituição
                </h2>
                <p className="text-xs text-[#9AA7B8] mt-1 font-sans">
                  Confirme a alteração para a equipe <strong className="text-white">{time.nome}</strong>.
                </p>
              </div>

              {/* CARD DE COMPARATIVO VISUAL */}
              <div className="bg-[#1C2635]/80 border border-[#273244] rounded-3xl p-5 shadow-2xl mb-6">
                <div className="grid grid-cols-3 items-center gap-3">
                  {/* SAI */}
                  <div className="flex flex-col items-center text-center">
                    <div className="w-16 h-16 rounded-full bg-[#111722] border-2 border-red-500/50 flex items-center justify-center mb-2 overflow-hidden shadow-lg">
                      {(jogadorSai as any).foto_url || (jogadorSai as any).foto ? (
                        <img
                          src={(jogadorSai as any).foto_url || (jogadorSai as any).foto}
                          alt={jogadorSai.nome}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="font-sport font-black text-base text-red-400">
                          {jogadorSai.nome.substring(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <span className="font-sport font-black uppercase text-xs sm:text-sm text-red-400 truncate max-w-full">
                      {jogadorSai.nome}
                    </span>
                    <span className="text-[10px] text-red-400/70 font-sport font-bold uppercase mt-0.5">
                      SAI
                    </span>
                  </div>

                  {/* SETA CENTRAL */}
                  <div className="flex flex-col items-center justify-center">
                    <div className="w-10 h-10 rounded-full bg-[#111722] border border-[#273244] flex items-center justify-center text-[#A3FF12] shadow-md">
                      <RefreshCw size={18} />
                    </div>
                  </div>

                  {/* ENTRA */}
                  <div className="flex flex-col items-center text-center">
                    <div className="w-16 h-16 rounded-full bg-[#111722] border-2 border-[#A3FF12]/60 flex items-center justify-center mb-2 overflow-hidden shadow-lg">
                      {(jogadorEntra as any).foto_url || (jogadorEntra as any).foto ? (
                        <img
                          src={(jogadorEntra as any).foto_url || (jogadorEntra as any).foto}
                          alt={jogadorEntra.nome}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="font-sport font-black text-base text-[#A3FF12]">
                          {jogadorEntra.nome.substring(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <span className="font-sport font-black uppercase text-xs sm:text-sm text-[#A3FF12] truncate max-w-full">
                      {jogadorEntra.nome}
                    </span>
                    <span className="text-[10px] text-[#A3FF12]/70 font-sport font-bold uppercase mt-0.5">
                      ENTRA
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* RODAPÉ FIXO COM BOTÃO DE AÇÃO */}
      <div className="p-4 sm:p-5 border-t border-[#273244]/80 bg-[#111722]/90 backdrop-blur pb-8 sm:pb-5">
        <div className="max-w-lg mx-auto w-full">
          {etapa === 'sair' && (
            <Button
              type="button"
              disabled={!jogadorSai}
              onClick={handleAvancarParaEntrar}
              className={cn(
                'w-full h-13 rounded-2xl font-sport font-black uppercase tracking-wider text-base sm:text-lg transition-all shadow-xl flex items-center justify-center gap-2',
                jogadorSai
                  ? 'bg-[#A3FF12] hover:bg-[#92eb0e] text-black shadow-[#A3FF12]/20 active:scale-[0.99]'
                  : 'bg-[#1C2635] text-[#9AA7B8]/40 border border-[#273244] cursor-not-allowed'
              )}
            >
              AVANÇAR <ArrowRight size={20} />
            </Button>
          )}

          {etapa === 'entrar' && (
            <Button
              type="button"
              disabled={!jogadorEntra}
              onClick={handleAvancarParaConfirmar}
              className={cn(
                'w-full h-13 rounded-2xl font-sport font-black uppercase tracking-wider text-base sm:text-lg transition-all shadow-xl flex items-center justify-center gap-2',
                jogadorEntra
                  ? 'bg-[#A3FF12] hover:bg-[#92eb0e] text-black shadow-[#A3FF12]/20 active:scale-[0.99]'
                  : 'bg-[#1C2635] text-[#9AA7B8]/40 border border-[#273244] cursor-not-allowed'
              )}
            >
              AVANÇAR <ArrowRight size={20} />
            </Button>
          )}

          {etapa === 'confirmar' && (
            <Button
              type="button"
              onClick={handleFinalizarSubstituicao}
              className="w-full h-13 rounded-2xl font-sport font-black uppercase tracking-wider text-base sm:text-lg transition-all shadow-xl flex items-center justify-center gap-2 bg-[#A3FF12] hover:bg-[#92eb0e] text-black shadow-[#A3FF12]/20 active:scale-[0.99]"
            >
              <Check size={20} /> CONFIRMAR SUBSTITUIÇÃO
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
