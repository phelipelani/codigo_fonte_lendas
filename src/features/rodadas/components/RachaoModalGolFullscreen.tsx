import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, X, Check, ArrowRight, Shield } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { TimeAtivoPartida, JogadorAtivoPartida } from '../routes/PartidasPage';
import { Jogador } from '@/@types';

interface RachaoModalGolFullscreenProps {
  isOpen: boolean;
  onClose: () => void;
  time: TimeAtivoPartida | null;
  timeAdversario: TimeAtivoPartida | null;
  goleiroId?: number | null;
  goleirosLista?: Jogador[];
  onConfirmGol: (autorId: number, assistId: number | null) => void;
  onConfirmGolContra: (autorAdversarioId: number) => void;
}

export const RachaoModalGolFullscreen: React.FC<RachaoModalGolFullscreenProps> = ({
  isOpen,
  onClose,
  time,
  timeAdversario,
  goleiroId,
  goleirosLista,
  onConfirmGol,
  onConfirmGolContra,
}) => {
  const [etapa, setEtapa] = React.useState<'autor' | 'assistencia' | 'gol_contra'>('autor');
  const [autorId, setAutorId] = React.useState<number | null>(null);
  const [assistId, setAssistId] = React.useState<number | null | 'sem_assist'>(null);
  const [golContraId, setGolContraId] = React.useState<number | null>(null);

  // Reseta estados sempre que abrir o modal
  React.useEffect(() => {
    if (isOpen) {
      setEtapa('autor');
      setAutorId(null);
      setAssistId(null);
      setGolContraId(null);
    }
  }, [isOpen]);

  if (!isOpen || !time) return null;

  // Lista de jogadores elegíveis para o gol (jogadores de linha + goleiro oficial)
  const jogadoresAutor = React.useMemo(() => {
    const list = [...(time.jogadores || [])];
    if (goleiroId && goleiroId > 0 && goleirosLista) {
      const goleiroObj = goleirosLista.find((g) => g.id === goleiroId);
      if (goleiroObj && !list.some((j) => j.id === goleiroId)) {
        list.push({
          ...goleiroObj,
          numero_time: time.numero,
          nome_time: time.nome,
          gols: 0,
          assistencias: 0,
          cartoes_amarelos: 0,
          cartoes_azuis: 0,
          cartoes_vermelhos: 0,
        } as JogadorAtivoPartida);
      }
    }
    return list;
  }, [time, goleiroId, goleirosLista]);

  // Jogadores elegíveis para assistência (exclui o autor do gol)
  const jogadoresAssistencia = React.useMemo(() => {
    return jogadoresAutor.filter((j) => j.id !== autorId);
  }, [jogadoresAutor, autorId]);

  // Jogadores do time adversário para Gol Contra
  const jogadoresAdversario = React.useMemo(() => {
    return timeAdversario?.jogadores || [];
  }, [timeAdversario]);

  // Handlers de Ação
  const handleAvancarParaAssistencia = () => {
    if (!autorId) return;
    setAssistId(null);
    setEtapa('assistencia');
  };

  const handleIrParaGolContra = () => {
    setGolContraId(null);
    setEtapa('gol_contra');
  };

  const handleFinalizarGol = () => {
    if (!autorId) return;
    const assistFinal = assistId === 'sem_assist' ? null : assistId;
    onConfirmGol(autorId, assistFinal);
    onClose();
  };

  const handleFinalizarGolContra = () => {
    if (!golContraId) return;
    onConfirmGolContra(golContraId);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#080B12]/95 backdrop-blur-md flex flex-col justify-between overflow-hidden">
      {/* HEADER SUPERIOR */}
      <div className="p-4 sm:p-5 flex items-center justify-between border-b border-[#273244]/80 bg-[#111722]/80">
        <div className="flex items-center gap-3">
          {etapa !== 'autor' ? (
            <button
              type="button"
              onClick={() => setEtapa('autor')}
              className="w-9 h-9 rounded-xl bg-[#1C2635] border border-[#273244] text-[#9AA7B8] hover:text-white flex items-center justify-center transition-colors"
            >
              <ArrowLeft size={18} />
            </button>
          ) : (
            <div className="w-9 h-9 rounded-xl bg-[#1C2635] border border-[#273244] flex items-center justify-center text-[#FF087F]">
              <span className="text-lg">⚽</span>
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
            <div className="px-2.5 py-1 rounded-full bg-[#FF087F]/15 border border-[#FF087F]/40 flex items-center gap-1.5 shadow-sm">
              <span className="text-xs">⚽</span>
              <span className="font-sport font-black uppercase text-xs tracking-wider text-[#FF087F] truncate max-w-[140px] sm:max-w-xs">
                GOL — {time.nome}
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
          {/* ETAPA 1: QUEM FEZ O GOL? */}
          {etapa === 'autor' && (
            <motion.div
              key="etapa-autor"
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={{ duration: 0.2 }}
              className="flex-1 flex flex-col"
            >
              <div className="mb-4 text-center">
                <h2 className="text-2xl sm:text-3xl font-sport font-black uppercase tracking-wider text-white">
                  Quem fez o gol?
                </h2>
                <p className="text-xs text-[#9AA7B8] mt-1 font-sans">
                  Selecione um jogador do <strong className="text-white">{time.nome}</strong>.
                </p>
              </div>

              {/* Lista dos Atletas do Time */}
              <div className="space-y-2 mb-4 flex-1">
                {jogadoresAutor.map((j) => {
                  const isSelected = autorId === j.id;
                  const isGol = j.id === goleiroId;
                  const fotoUrl = (j as any).foto_url || (j as any).foto || null;

                  return (
                    <button
                      key={j.id}
                      type="button"
                      onClick={() => setAutorId(j.id)}
                      className={cn(
                        'w-full flex items-center justify-between p-3 rounded-2xl border transition-all text-left group',
                        isSelected
                          ? 'bg-[#1C2635] border-[#FF087F] shadow-lg shadow-[#FF087F]/10'
                          : 'bg-[#111722]/80 border-[#273244] hover:bg-[#1C2635]/60 hover:border-[#273244]'
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Foto ou Avatar com Iniciais */}
                        <div className="w-11 h-11 rounded-full bg-[#1C2635] border border-[#273244] flex items-center justify-center shrink-0 overflow-hidden shadow-inner">
                          {fotoUrl ? (
                            <img src={fotoUrl} alt={j.nome} className="w-full h-full object-cover" />
                          ) : (
                            <span className="font-sport font-black text-sm text-[#A3FF12]">
                              {j.nome.substring(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>

                        {/* Nome do Jogador e Badge de Goleiro */}
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-sport font-black uppercase text-sm sm:text-base text-white truncate group-hover:text-[#FF087F] transition-colors">
                              {j.nome}
                            </span>
                            {isGol && (
                              <span className="px-2 py-0.5 rounded-md bg-[#273244] text-[10px] font-sport font-bold uppercase text-[#A3FF12] tracking-wider border border-[#A3FF12]/30">
                                GOLEIRO
                              </span>
                            )}
                          </div>
                          {(j as any).posicao && !isGol && (
                            <span className="text-[11px] text-[#9AA7B8] font-sport uppercase">
                              {(j as any).posicao}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Radio Indicator */}
                      <div
                        className={cn(
                          'w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all',
                          isSelected
                            ? 'border-[#FF087F] bg-[#FF087F]'
                            : 'border-[#273244] bg-[#080B12]'
                        )}
                      >
                        {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Botão de Gol Contra */}
              <div className="pt-2 pb-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleIrParaGolContra}
                  className="w-full h-12 rounded-2xl border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-red-400 font-sport font-black uppercase tracking-wider text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-md"
                >
                  <span className="text-base">🥅</span>
                  GOL CONTRA
                </Button>
              </div>
            </motion.div>
          )}

          {/* ETAPA 2: QUEM DEU O PASSE? (ASSISTÊNCIA) */}
          {etapa === 'assistencia' && (
            <motion.div
              key="etapa-assistencia"
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 30 }}
              transition={{ duration: 0.2 }}
              className="flex-1 flex flex-col"
            >
              <div className="mb-4 text-center">
                <h2 className="text-2xl sm:text-3xl font-sport font-black uppercase tracking-wider text-white">
                  Quem deu o passe?
                </h2>
                <p className="text-xs text-[#9AA7B8] mt-1 font-sans">
                  Selecione quem deu a assistência para o gol ou marque sem assistência.
                </p>
              </div>

              {/* Opção Destacada: SEM ASSISTÊNCIA */}
              <button
                type="button"
                onClick={() => setAssistId('sem_assist')}
                className={cn(
                  'w-full flex items-center justify-between p-3.5 mb-3 rounded-2xl border transition-all text-left',
                  assistId === 'sem_assist'
                    ? 'bg-[#1C2635] border-[#A3FF12] shadow-lg shadow-[#A3FF12]/10'
                    : 'bg-[#111722]/80 border-dashed border-[#273244] hover:bg-[#1C2635]/60 hover:border-[#273244]'
                )}
              >
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-[#1C2635] border border-[#273244] flex items-center justify-center text-lg text-[#9AA7B8]">
                    🚫
                  </div>
                  <div>
                    <h4 className="font-sport font-black uppercase text-sm sm:text-base text-white">
                      Sem Assistência
                    </h4>
                    <p className="text-[11px] text-[#9AA7B8]">Jogada individual, rebote ou pênalti</p>
                  </div>
                </div>

                <div
                  className={cn(
                    'w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all',
                    assistId === 'sem_assist'
                      ? 'border-[#A3FF12] bg-[#A3FF12]'
                      : 'border-[#273244] bg-[#080B12]'
                  )}
                >
                  {assistId === 'sem_assist' && <Check size={14} className="text-black font-black" />}
                </div>
              </button>

              {/* Lista dos Outros Jogadores Elegíveis */}
              <div className="space-y-2 mb-4 flex-1">
                {jogadoresAssistencia.map((j) => {
                  const isSelected = assistId === j.id;
                  const isGol = j.id === goleiroId;
                  const fotoUrl = (j as any).foto_url || (j as any).foto || null;

                  return (
                    <button
                      key={j.id}
                      type="button"
                      onClick={() => setAssistId(j.id)}
                      className={cn(
                        'w-full flex items-center justify-between p-3 rounded-2xl border transition-all text-left group',
                        isSelected
                          ? 'bg-[#1C2635] border-[#FF087F] shadow-lg shadow-[#FF087F]/10'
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
                          <div className="flex items-center gap-2">
                            <span className="font-sport font-black uppercase text-sm sm:text-base text-white truncate group-hover:text-[#FF087F] transition-colors">
                              {j.nome}
                            </span>
                            {isGol && (
                              <span className="px-2 py-0.5 rounded-md bg-[#273244] text-[10px] font-sport font-bold uppercase text-[#A3FF12] tracking-wider border border-[#A3FF12]/30">
                                GOLEIRO
                              </span>
                            )}
                          </div>
                          {(j as any).posicao && !isGol && (
                            <span className="text-[11px] text-[#9AA7B8] font-sport uppercase">
                              {(j as any).posicao}
                            </span>
                          )}
                        </div>
                      </div>

                      <div
                        className={cn(
                          'w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all',
                          isSelected
                            ? 'border-[#FF087F] bg-[#FF087F]'
                            : 'border-[#273244] bg-[#080B12]'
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

          {/* ETAPA 3: GOL CONTRA */}
          {etapa === 'gol_contra' && (
            <motion.div
              key="etapa-gol-contra"
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 30 }}
              transition={{ duration: 0.2 }}
              className="flex-1 flex flex-col"
            >
              <div className="mb-4 text-center">
                <h2 className="text-2xl sm:text-3xl font-sport font-black uppercase tracking-wider text-red-400">
                  Quem fez o gol contra?
                </h2>
                <p className="text-xs text-[#9AA7B8] mt-1 font-sans">
                  Selecione o atleta adversário que marcou contra a própria meta.
                </p>
              </div>

              {jogadoresAdversario.length === 0 ? (
                <div className="text-center py-10 text-xs text-[#9AA7B8] uppercase font-sport">
                  Nenhum atleta do time adversário disponível.
                </div>
              ) : (
                <div className="space-y-2 mb-4 flex-1">
                  {jogadoresAdversario.map((j) => {
                    const isSelected = golContraId === j.id;
                    const fotoUrl = (j as any).foto_url || (j as any).foto || null;

                    return (
                      <button
                        key={j.id}
                        type="button"
                        onClick={() => setGolContraId(j.id)}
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
                          <span className="font-sport font-black uppercase text-sm sm:text-base text-white truncate group-hover:text-red-400 transition-colors">
                            {j.nome}
                          </span>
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
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* RODAPÉ FIXO COM BOTÃO DE AÇÃO */}
      <div className="p-4 sm:p-5 border-t border-[#273244]/80 bg-[#111722]/90 backdrop-blur pb-8 sm:pb-5">
        <div className="max-w-lg mx-auto w-full">
          {etapa === 'autor' && (
            <Button
              type="button"
              disabled={!autorId}
              onClick={handleAvancarParaAssistencia}
              className={cn(
                'w-full h-13 rounded-2xl font-sport font-black uppercase tracking-wider text-base sm:text-lg transition-all shadow-xl flex items-center justify-center gap-2',
                autorId
                  ? 'bg-gradient-to-r from-[#FF087F] to-[#E0066F] hover:opacity-95 text-white shadow-[#FF087F]/30 active:scale-[0.99]'
                  : 'bg-[#1C2635] text-[#9AA7B8]/40 border border-[#273244] cursor-not-allowed'
              )}
            >
              AVANÇAR <ArrowRight size={20} />
            </Button>
          )}

          {etapa === 'assistencia' && (
            <Button
              type="button"
              disabled={assistId === null}
              onClick={handleFinalizarGol}
              className={cn(
                'w-full h-13 rounded-2xl font-sport font-black uppercase tracking-wider text-base sm:text-lg transition-all shadow-xl flex items-center justify-center gap-2',
                assistId !== null
                  ? 'bg-gradient-to-r from-[#FF087F] to-[#E0066F] hover:opacity-95 text-white shadow-[#FF087F]/30 active:scale-[0.99]'
                  : 'bg-[#1C2635] text-[#9AA7B8]/40 border border-[#273244] cursor-not-allowed'
              )}
            >
              <Check size={20} /> CONFIRMAR GOL
            </Button>
          )}

          {etapa === 'gol_contra' && (
            <Button
              type="button"
              disabled={!golContraId}
              onClick={handleFinalizarGolContra}
              className={cn(
                'w-full h-13 rounded-2xl font-sport font-black uppercase tracking-wider text-base sm:text-lg transition-all shadow-xl flex items-center justify-center gap-2',
                golContraId
                  ? 'bg-red-600 hover:bg-red-700 text-white shadow-red-600/30 active:scale-[0.99]'
                  : 'bg-[#1C2635] text-[#9AA7B8]/40 border border-[#273244] cursor-not-allowed'
              )}
            >
              <Check size={20} /> CONFIRMAR GOL CONTRA
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
