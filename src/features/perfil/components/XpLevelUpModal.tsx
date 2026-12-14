// Arquivo: src/features/perfil/components/XpLevelUpModal.tsx
// Modal Global de Exibição Única para Bônus Retroativos de Carreira e Novos Level-Ups de XP
import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Crown, Gift, Package, Coins, Sparkles, X, Zap, ShieldCheck } from 'lucide-react';

import { useAuthStore } from '@/store/useAuthStore';
import { Button } from '@/components/ui/Button';
import { getBrasaoById } from '../config/brasoesCatalog';
import { XpModalPendentePayload } from '../config/xpCarreiraConfig';
import { useMarcarModalXpVisto, useXpStatus } from '../api/useXpCarreira';

function getLocalSeenStorageKey(userId: number | string, jogadorId: number | string): string {
  return `futlendas_xp_modal_seen_u${userId}_j${jogadorId}`;
}

function readLocalSeenLevel(userId: number | string, jogadorId: number | string): number {
  try {
    const raw = localStorage.getItem(getLocalSeenStorageKey(userId, jogadorId));
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeLocalSeenLevel(userId: number | string, jogadorId: number | string, nivel: number): void {
  try {
    const prev = readLocalSeenLevel(userId, jogadorId);
    if (nivel > prev) {
      localStorage.setItem(getLocalSeenStorageKey(userId, jogadorId), String(nivel));
    }
  } catch {
    // Ignora falhas de storage (modo privado estrito); o banco garante persistência definitiva.
  }
}

interface XpLevelUpModalProps {
  suppressed?: boolean;
}

export const XpLevelUpModal: React.FC<XpLevelUpModalProps> = ({ suppressed = false }) => {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const userId = user?.id ?? null;
  const { data: xpStatus } = useXpStatus(userId, Boolean(userId) && !suppressed);
  const marcarVistoMut = useMarcarModalXpVisto(userId);

  const [activeModal, setActiveModal] = useState<XpModalPendentePayload | null>(null);
  const processedSignatureRef = useRef<string | null>(null);

  useEffect(() => {
    if (suppressed || !userId || !xpStatus?.modal_pendente || activeModal) {
      return;
    }

    const pendente = xpStatus.modal_pendente;
    const signature = `${userId}:${pendente.jogador_id}:${pendente.nivel_alcancado}`;
    if (processedSignatureRef.current === signature) {
      return;
    }

    const nivelVistoLocal = readLocalSeenLevel(userId, pendente.jogador_id);
    if (pendente.nivel_alcancado <= nivelVistoLocal) {
      // Já exibido neste navegador anteriormente: apenas garante sincronismo silencioso no banco
      processedSignatureRef.current = signature;
      marcarVistoMut.mutate(pendente.nivel_alcancado);
      return;
    }

    // Marca imediatamente em memória, localStorage e banco ANTES mesmo de fechar,
    // garantindo exibição estritamente única (mesmo se atualizar a página com F5).
    processedSignatureRef.current = signature;
    writeLocalSeenLevel(userId, pendente.jogador_id, pendente.nivel_alcancado);
    setActiveModal(pendente);
    marcarVistoMut.mutate(pendente.nivel_alcancado);

    // Atualiza saldos da carteira, pacotes do álbum e perfil em segundo plano
    queryClient.invalidateQueries({ queryKey: ['bets_carteira'] });
    queryClient.invalidateQueries({ queryKey: ['financeiro-carteira'] });
    queryClient.invalidateQueries({ queryKey: ['financeiro-extrato'] });
    queryClient.invalidateQueries({ queryKey: ['meu-album'] });
    queryClient.invalidateQueries({ queryKey: ['meus-pacotes'] });
    queryClient.invalidateQueries({ queryKey: ['perfil'] });
  }, [suppressed, userId, xpStatus, activeModal, marcarVistoMut, queryClient]);

  const handleClose = () => {
    setActiveModal(null);
  };

  const handleNavigate = (path: string) => {
    setActiveModal(null);
    navigate(path);
  };

  if (!activeModal || suppressed) {
    return null;
  }

  const det = activeModal.detalhamento_xp;
  const fontesXpAtivas: Array<{ label: string; xp: number }> = [];
  if (det) {
    if (det.partidas?.xp > 0) {
      fontesXpAtivas.push({ label: `${det.partidas.quantidade} Partidas`, xp: det.partidas.xp });
    }
    if (det.vitorias?.xp > 0) {
      fontesXpAtivas.push({ label: `${det.vitorias.quantidade} Vitórias`, xp: det.vitorias.xp });
    }
    if (det.empates?.xp > 0) {
      fontesXpAtivas.push({ label: `${det.empates.quantidade} Empates`, xp: det.empates.xp });
    }
    if (det.derrotas?.xp > 0) {
      fontesXpAtivas.push({ label: `${det.derrotas.quantidade} Derrotas`, xp: det.derrotas.xp });
    }
    if (det.gols?.xp > 0) {
      fontesXpAtivas.push({ label: `${det.gols.quantidade} Gols`, xp: det.gols.xp });
    }
    if (det.assistencias?.xp > 0) {
      fontesXpAtivas.push({ label: `${det.assistencias.quantidade} Assistências`, xp: det.assistencias.xp });
    }
    if (det.clean_sheets?.xp > 0) {
      fontesXpAtivas.push({ label: `${det.clean_sheets.quantidade} Clean Sheets`, xp: det.clean_sheets.xp });
    }
    const totalTitulos = (det.titulos_liga?.quantidade || 0) + (det.titulos_copa?.quantidade || 0);
    const xpTitulos = (det.titulos_liga?.xp || 0) + (det.titulos_copa?.xp || 0);
    if (xpTitulos > 0) {
      fontesXpAtivas.push({ label: `${totalTitulos} ${totalTitulos === 1 ? 'Título' : 'Títulos'}`, xp: xpTitulos });
    }
    const totalPremios = (det.premios_campeonato?.quantidade || 0) + (det.premios_rodada?.quantidade || 0);
    const xpPremios = (det.premios_campeonato?.xp || 0) + (det.premios_rodada?.xp || 0);
    if (xpPremios > 0) {
      fontesXpAtivas.push({ label: `${totalPremios} ${totalPremios === 1 ? 'Prêmio' : 'Prêmios'}`, xp: xpPremios });
    }
  }

  const ultimoBrasao =
    activeModal.brasoes_desbloqueados.length > 0
      ? getBrasaoById(activeModal.brasoes_desbloqueados[activeModal.brasoes_desbloqueados.length - 1].id)
      : null;

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md"
        role="dialog"
        aria-modal="true"
        aria-labelledby="xp-modal-title"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.93, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 12 }}
          transition={{ duration: 0.25 }}
          className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl border border-[#FF087F]/40 bg-gradient-to-b from-[#131B29] via-[#0E1420] to-[#080B12] p-5 sm:p-7 text-white shadow-[0_0_55px_rgba(255,8,127,0.3)]"
        >
          {/* Botão Fechar */}
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar aviso de recompensas"
            className="absolute top-4 right-4 h-9 w-9 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>

          {/* Cabeçalho */}
          <div className="flex flex-col items-center text-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FF087F]/15 border border-[#FF087F]/40 text-[#FF087F] font-sport font-black uppercase text-[11px] tracking-wider mb-3">
              <Sparkles size={13} />
              {activeModal.eh_retroativo ? 'Bônus Retroativo de Carreira' : 'Novo Nível Conquistado'}
            </span>

            <div className="flex items-center justify-center gap-2 mb-2">
              <div className="px-4 py-1.5 rounded-2xl bg-[#A3FF12]/15 border-2 border-[#A3FF12] shadow-[0_0_20px_rgba(163,255,18,0.3)] flex items-center gap-2">
                <Crown size={18} className="text-[#A3FF12]" />
                <span className="font-sport font-black text-xl sm:text-2xl text-white tracking-wider">
                  NÍVEL {activeModal.nivel_alcancado}
                </span>
              </div>
              <span className="px-3 py-1 rounded-xl bg-[#1C2635] border border-white/10 font-mono font-bold text-xs text-[#A3FF12]">
                {activeModal.xp_total.toLocaleString('pt-BR')} XP
              </span>
            </div>

            <h2
              id="xp-modal-title"
              className="font-sport text-2xl sm:text-3xl font-black uppercase tracking-wide text-white leading-tight mt-1"
            >
              {activeModal.eh_retroativo
                ? `Parabéns, ${activeModal.jogador_nome}!`
                : `Evolução no FutLendas, ${activeModal.jogador_nome}!`}
            </h2>

            <p className="text-xs sm:text-sm text-[#9AA7B8] font-sans leading-relaxed mt-2 max-w-md">
              {activeModal.eh_retroativo ? (
                <>
                  Ativamos o novo <strong className="text-white">Sistema de XP e Níveis de Carreira</strong>! Todo o seu
                  histórico oficial em campo foi convertido em XP, desbloqueando seus brasões e creditando os prêmios
                  acumulados dos níveis <strong className="text-white">2 ao {activeModal.nivel_alcancado}</strong>.
                </>
              ) : (
                <>
                  Suas partidas e conquistas recentes elevaram sua carreira do{' '}
                  <strong className="text-white">Nível {activeModal.nivel_anterior}</strong> para o{' '}
                  <strong className="text-[#A3FF12]">Nível {activeModal.nivel_alcancado}</strong>! Confira os prêmios já
                  creditados na sua conta:
                </>
              )}
            </p>
          </div>

          {/* Cards de Recompensas Creditadas */}
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {activeModal.total_pacotinhos > 0 && (
              <div className="rounded-2xl bg-amber-500/10 border border-amber-400/30 p-3.5 flex items-center gap-3">
                <div className="h-11 w-11 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                  <Package size={22} />
                </div>
                <div>
                  <span className="text-[10px] font-sport font-bold uppercase tracking-wider text-amber-300 block">
                    Álbum de Figurinhas
                  </span>
                  <strong className="font-sport font-black text-lg text-white leading-tight block">
                    +{activeModal.total_pacotinhos}{' '}
                    {activeModal.total_pacotinhos === 1 ? 'Pacotinho Grátis' : 'Pacotinhos Grátis'}
                  </strong>
                  <span className="text-[11px] text-slate-300">Já disponíveis para abrir no Álbum</span>
                </div>
              </div>
            )}

            {activeModal.total_lendacoins > 0 && (
              <div className="rounded-2xl bg-[#A3FF12]/10 border border-[#A3FF12]/30 p-3.5 flex items-center gap-3">
                <div className="h-11 w-11 rounded-xl bg-[#A3FF12]/20 border border-[#A3FF12]/40 flex items-center justify-center text-[#A3FF12] shrink-0">
                  <Coins size={22} />
                </div>
                <div>
                  <span className="text-[10px] font-sport font-bold uppercase tracking-wider text-[#A3FF12] block">
                    Carteira LendaBets & Álbum
                  </span>
                  <strong className="font-sport font-black text-lg text-white leading-tight block">
                    +{activeModal.total_lendacoins} LendaCoins
                  </strong>
                  <span className="text-[11px] text-slate-300">Creditadas para pacotinhos ou Bets</span>
                </div>
              </div>
            )}
          </div>

          {/* Brasões Desbloqueados */}
          {activeModal.brasoes_desbloqueados.length > 0 && (
            <div className="mt-4 rounded-2xl bg-[#161F2E]/90 border border-white/10 p-3.5">
              <div className="flex items-center gap-2 mb-2.5">
                <Gift size={14} className="text-[#FF087F]" />
                <span className="font-sport font-black uppercase text-xs tracking-wider text-white">
                  {activeModal.brasoes_desbloqueados.length === 1
                    ? 'Novo Brasão Desbloqueado no Vestiário'
                    : `${activeModal.brasoes_desbloqueados.length} Brasões Desbloqueados no Vestiário`}
                </span>
              </div>

              <div className="flex items-center gap-3">
                {ultimoBrasao && (
                  <img
                    src={ultimoBrasao.assetUrl}
                    alt={ultimoBrasao.nome}
                    className="h-16 w-14 object-contain shrink-0 drop-shadow-[0_6px_12px_rgba(0,0,0,0.7)]"
                  />
                )}
                <div className="flex flex-wrap gap-1.5">
                  {activeModal.brasoes_desbloqueados.map((b) => (
                    <span
                      key={b.id}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0D131F] border border-[#FF087F]/30 text-[11px] font-sport font-bold text-slate-100"
                    >
                      <Crown size={11} className="text-yellow-400" />
                      NV {b.nivel_minimo}: {b.nome}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Explicação Transparente do XP Conquistado */}
          {fontesXpAtivas.length > 0 && (
            <div className="mt-4 rounded-2xl bg-[#0B101A] border border-[#273244] p-3.5">
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1.5 font-sport font-black uppercase text-[11px] tracking-wider text-cyan-300">
                  <Zap size={12} /> Por que você recebeu estes prêmios?
                </span>
                <span className="text-[11px] font-mono text-[#9AA7B8]">
                  Total: {activeModal.xp_total.toLocaleString('pt-BR')} XP
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {fontesXpAtivas.map((f) => (
                  <span
                    key={f.label}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#151E2D] border border-white/5 text-[11px] text-slate-200"
                  >
                    <span>{f.label}</span>
                    <strong className="text-[#A3FF12] font-mono">+{f.xp} XP</strong>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Nota de exibição única */}
          <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-[#9AA7B8]">
            <ShieldCheck size={13} className="text-emerald-400 shrink-0" />
            <span>Recompensas já salvas na sua carteira — este aviso aparece apenas uma única vez.</span>
          </div>

          {/* Botões de ação */}
          <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
            {activeModal.total_pacotinhos > 0 ? (
              <Button
                onClick={() => handleNavigate('/album')}
                className="flex-1 h-11 rounded-xl bg-gradient-to-r from-[#FF087F] to-[#E0066F] hover:opacity-95 text-white font-sport font-black uppercase text-xs tracking-wider shadow-lg shadow-[#FF087F]/25"
              >
                <Package size={15} className="mr-2" /> Abrir Pacotinhos no Álbum
              </Button>
            ) : (
              <Button
                onClick={() => handleNavigate('/vestiario')}
                className="flex-1 h-11 rounded-xl bg-gradient-to-r from-[#FF087F] to-[#E0066F] hover:opacity-95 text-white font-sport font-black uppercase text-xs tracking-wider shadow-lg shadow-[#FF087F]/25"
              >
                <Crown size={15} className="mr-2" /> Ver Brasões no Vestiário
              </Button>
            )}

            <Button
              variant="outline"
              onClick={handleClose}
              className="sm:w-auto h-11 px-5 rounded-xl bg-[#1C2635] hover:bg-[#253245] border-[#273244] text-white font-sport font-bold uppercase text-xs tracking-wider"
            >
              Entendi, continuar
            </Button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
