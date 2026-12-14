// Arquivo: src/features/perfil/routes/PerfilPage.tsx
// Redesign Oficial do Vestiário do Atleta — FutLendas
import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Crown, Users, X, Loader2, Link2, ShieldCheck, CheckCircle2, XCircle, UserX } from 'lucide-react';
import { toast } from 'sonner';

import { useAuthStore } from '@/store/useAuthStore';
import api from '@/api';
import { calcOverall, getRarity } from '../components/raritySystem';
import { resolverNivelCarreira } from '../config/xpCarreiraConfig';
import { VestiarioHeader } from '../components/VestiarioHeader';
import { PlayerHeroCard, VestiarioConfigData } from '../components/PlayerHeroCard';
import { VestiarioKpisGrid } from '../components/VestiarioKpisGrid';
import { ProximoRachaoCard } from '../components/ProximoRachaoCard';
import { UltimasPartidasCard } from '../components/UltimasPartidasCard';
import { ParceriasVestiarioCard } from '../components/ParceriasVestiarioCard';
import { VestiarioComplementarTabs } from '../components/VestiarioComplementarTabs';
import { VestiarioCustomizerModal } from '../components/VestiarioCustomizerModal';
import { VestiarioShareModal } from '../components/VestiarioShareModal';
import EditProfileModal from '../components/EditProfileModal';
import { VincularJogadorModal } from '../components/VincularJogadorModal';
import { VerificarContatosCard } from '../components/VerificarContatosCard';
import {
  useMinhasSolicitacoesVinculacao,
  useResponderSolicitacaoVinculacao,
} from '../api/useVinculacao';

export default function PerfilPage() {
  const { user } = useAuthStore();
  const { id } = useParams();
  const queryClient = useQueryClient();

  const [isCustomizerOpen, setIsCustomizerOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isVincularModalOpen, setIsVincularModalOpen] = useState(false);

  const [editNome, setEditNome] = useState('');
  const [editFoto, setEditFoto] = useState('');

  // 1. Resolução segura do Jogador Alvo: usa SOMENTE o vínculo explícito da conta (sem matching por nome!)
  const explicitJogadorId = user?.jogador_id || (user as any)?.jogadorId || null;

  // Sincroniza /auth/me apenas quando acessa o próprio Vestiário e ainda não há vínculo local em cache
  const { data: authMeData, isLoading: sincronizandoConta } = useQuery({
    queryKey: ['auth-me-sync', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      try {
        const res = await api.get('/auth/me');
        return res?.data ?? null;
      } catch {
        return null;
      }
    },
    enabled: !!user?.id && !id && !explicitJogadorId,
    staleTime: 30_000,
    retry: false,
  });

  useEffect(() => {
    if (!authMeData || !user) return;
    const syncedJogadorId = authMeData?.jogadorId ?? null;
    const store = useAuthStore.getState?.();
    if (
      store?.setUser &&
      ((syncedJogadorId && !explicitJogadorId) ||
        authMeData.emailVerificado !== user.emailVerificado ||
        authMeData.whatsappVerificado !== user.whatsappVerificado)
    ) {
      store.setUser({
        ...user,
        email: authMeData.email ?? user.email,
        whatsapp: authMeData.whatsapp ?? user.whatsapp,
        emailVerificado: Boolean(authMeData.emailVerificado),
        whatsappVerificado: Boolean(authMeData.whatsappVerificado),
        jogadorId: syncedJogadorId ?? user.jogadorId,
        jogador_id: syncedJogadorId ?? user.jogador_id,
      });
    }
  }, [authMeData, explicitJogadorId, user]);

  const jogadorIdFromUser = explicitJogadorId ?? authMeData?.jogadorId ?? null;
  const targetId = id ? Number(id) : jogadorIdFromUser;
  const isUnlinkedAccount = !id && !jogadorIdFromUser && !sincronizandoConta;

  const { data: minhasSolicitacoes = [] } = useMinhasSolicitacoesVinculacao(isUnlinkedAccount);
  const responderSolicitacaoMutation = useResponderSolicitacaoVinculacao();

  // 2. Consulta oficial do Perfil Completo com estatísticas e configurações de Vestiário
  const { data: perfil, isLoading, isError } = useQuery({
    queryKey: ['perfil', targetId],
    queryFn: async () => {
      if (!targetId) return null;
      const res = await api.get(`/jogadores/${targetId}/perfil-completo`);
      return res.data;
    },
    enabled: !!targetId,
    retry: false,
  });

  const isOwner = !id || Number(id) === jogadorIdFromUser;

  // 3. Mutação para edição básica de nome/foto
  const profileMutation = useMutation({
    mutationFn: async ({ nome, foto_url }: { nome?: string; foto_url?: string }) => {
      if (!targetId) return;
      const payload: any = {};
      if (nome) payload.nome = nome;
      if (foto_url) payload.foto_url = foto_url;
      await api.put(`/jogadores/${targetId}`, payload);
    },
    onSuccess: (_data, variables) => {
      if (variables.foto_url && targetId) {
        try {
          const storageKey = `futlendas_vestiario_${targetId}`;
          const saved = localStorage.getItem(storageKey);
          if (saved) {
            const parsed = JSON.parse(saved);
            localStorage.setItem(
              storageKey,
              JSON.stringify({
                ...parsed,
                foto_fundo_removido: false,
                foto_recortada_url: null,
              }),
            );
          }
        } catch {
          /* ignore */
        }
      }
      queryClient.invalidateQueries({ queryKey: ['perfil', targetId] });
      queryClient.invalidateQueries({ queryKey: ['jogadores'] });
      setIsEditingProfile(false);
      toast.success('Perfil atualizado com sucesso!');
    },
    onError: () => toast.error('Erro ao salvar perfil.'),
  });

  const handleOpenEditProfile = useCallback(() => {
    setEditNome(perfil?.nome || '');
    setEditFoto(perfil?.foto_url || '');
    setIsEditingProfile(true);
  }, [perfil?.nome, perfil?.foto_url]);

  const handleSaveProfile = useCallback(() => {
    const updates: any = {};
    if (editNome && editNome !== perfil?.nome) updates.nome = editNome;
    if (editFoto && editFoto !== perfil?.foto_url) updates.foto_url = editFoto;
    if (Object.keys(updates).length === 0) {
      setIsEditingProfile(false);
      return;
    }
    profileMutation.mutate(updates);
  }, [editNome, editFoto, perfil?.nome, perfil?.foto_url, profileMutation]);

  // 4. Cálculo oficial de Overall e Pilares
  const overallData = useMemo(() => {
    return calcOverall(perfil?.stats);
  }, [perfil?.stats]);

  const rarityAccent = useMemo(
    () => getRarity(perfil?.stats).accentColor || '#FF087F',
    [perfil?.stats],
  );

  // 5. Configurações Cosméticas de Vestiário (Backend + LocalStorage fallback)
  const vestiarioConfig: VestiarioConfigData = useMemo(() => {
    let localDraft: any = null;
    if (targetId) {
      try {
        const saved = localStorage.getItem(`futlendas_vestiario_${targetId}`);
        if (saved) localDraft = JSON.parse(saved);
      } catch {
        /* ignore */
      }
    }

    const backend = perfil?.vestiario_config || {};

    return {
      jogador_id: targetId,
      nome_exibicao: backend.nome_exibicao ?? localDraft?.nome_exibicao ?? null,
      numero_camisa: backend.numero_camisa ?? localDraft?.numero_camisa ?? null,
      brasao_id: backend.brasao_id ?? localDraft?.brasao_id ?? 'brasao_padrao',
      moldura: backend.moldura ?? localDraft?.moldura ?? 'original',
      fundo: backend.fundo ?? localDraft?.fundo ?? 'quadra_noturna',
      foto_scale: typeof backend.foto_scale === 'number'
        ? backend.foto_scale
        : (typeof localDraft?.foto_scale === 'number' ? localDraft.foto_scale : 1.0),
      foto_offset_x: typeof backend.foto_offset_x === 'number'
        ? backend.foto_offset_x
        : (typeof localDraft?.foto_offset_x === 'number' ? localDraft.foto_offset_x : 0),
      foto_offset_y: typeof backend.foto_offset_y === 'number'
        ? backend.foto_offset_y
        : (typeof localDraft?.foto_offset_y === 'number' ? localDraft.foto_offset_y : 0),
      foto_fundo_removido: backend.foto_fundo_removido !== undefined
        ? Boolean(backend.foto_fundo_removido)
        : Boolean(localDraft?.foto_fundo_removido),
      foto_recortada_url: backend.foto_recortada_url ?? localDraft?.foto_recortada_url ?? null,
      atualizado_em: backend.atualizado_em ?? null,
    };
  }, [perfil?.vestiario_config, targetId]);

  // ── Loading ──
  if (isLoading || (!id && !explicitJogadorId && sincronizandoConta)) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3">
        <Loader2 size={36} className="animate-spin text-[#FF087F]" />
        <p className="font-sport text-xs font-bold uppercase tracking-widest text-[#9AA7B8]">
          Carregando Vestiário...
        </p>
      </div>
    );
  }

  // ── Conta sem jogador vinculado (estado normal da aplicação) ──
  if (isUnlinkedAccount) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-4 pb-24">
        <div className="w-full max-w-lg space-y-4">
          {minhasSolicitacoes.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-3xl bg-gradient-to-br from-cyan-500/15 to-emerald-500/10 border border-cyan-400/40 p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-300">
                  <ShieldCheck size={22} />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-cyan-300">
                    Autorização Pendente do Organizador
                  </span>
                  <h3 className="font-sport text-lg font-black text-white uppercase">
                    Confirmar Vinculação de Jogador
                  </h3>
                  <p className="text-xs text-slate-300 mt-1">
                    O organizador ({minhasSolicitacoes[0].admin_username}) solicitou vincular sua conta ao atleta abaixo:
                  </p>
                </div>
              </div>

              {minhasSolicitacoes.map((sol) => (
                <div
                  key={sol.id}
                  className="rounded-2xl bg-[#090d16]/85 border border-white/10 p-4 space-y-3"
                >
                  <div className="flex items-center gap-3">
                    {sol.jogador_foto ? (
                      <img
                        src={sol.jogador_foto}
                        alt={sol.jogador_nome}
                        className="h-12 w-12 rounded-xl object-cover border border-white/15"
                      />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF087F] to-pink-600 font-black text-white">
                        {sol.jogador_nome.substring(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <p className="font-bold text-white text-sm">
                        {sol.jogador_nome}{" "}
                        <span className="text-xs text-cyan-300 font-mono">#{sol.jogador_id}</span>
                      </p>
                      <p className="text-xs text-slate-400 capitalize">
                        {sol.jogador_posicao} • Nível {sol.jogador_nivel}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      disabled={responderSolicitacaoMutation.isPending}
                      onClick={() =>
                        responderSolicitacaoMutation.mutate({
                          solicitacaoId: sol.id,
                          acao: "aprovar",
                        })
                      }
                      className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-sport font-black uppercase text-xs tracking-wider cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 size={15} />
                      Autorizar Vinculação
                    </button>
                    <button
                      type="button"
                      disabled={responderSolicitacaoMutation.isPending}
                      onClick={() =>
                        responderSolicitacaoMutation.mutate({
                          solicitacaoId: sol.id,
                          acao: "recusar",
                        })
                      }
                      className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20 font-sport font-bold uppercase text-xs tracking-wider cursor-pointer disabled:opacity-50"
                    >
                      <XCircle size={15} />
                      Recusar
                    </button>
                  </div>
                </div>
              ))}
            </motion.div>
          )}

          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center p-7 rounded-3xl bg-[#111722] border border-[#273244] shadow-2xl"
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#FF087F]/10 border border-[#FF087F]/30 flex items-center justify-center text-[#FF087F]">
              {user?.role === 'admin' ? <Crown size={30} /> : <UserX size={30} />}
            </div>
            <h2 className="font-sport text-2xl font-black text-white uppercase tracking-wide mb-2">
              Olá, {user?.name || user?.username}!
            </h2>
            <p className="text-xs sm:text-sm text-[#9AA7B8] font-sans mb-2 leading-relaxed">
              Ainda não existe um jogador vinculado à sua conta.
            </p>
            <p className="text-xs text-slate-400 font-sans mb-6 leading-relaxed">
              Se você já participa dos rachões ou campeonatos, solicite o <strong className="text-white">ID do jogador</strong> e o <strong className="text-white">código de vinculação</strong> ao organizador para conectar seu histórico esportivo original.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setIsVincularModalOpen(true)}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#FF087F] to-[#E0066F] text-white font-sport font-black uppercase text-xs tracking-wider shadow-lg shadow-[#FF087F]/25 cursor-pointer hover:opacity-95 transition-opacity"
              >
                <Link2 size={15} />
                VINCULAR JOGADOR
              </button>

              {user?.role === 'admin' && (
                <Link
                  to="/jogadores"
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1C2635] border border-[#273244] text-slate-200 hover:text-white font-sport font-bold uppercase text-xs tracking-wider"
                >
                  <Users size={15} /> Ver Lista de Jogadores
                </Link>
              )}
            </div>
          </motion.div>

          <VerificarContatosCard
            user={user}
            email={authMeData?.email ?? user?.email}
            whatsapp={authMeData?.whatsapp ?? user?.whatsapp}
            emailVerificado={authMeData?.emailVerificado ?? user?.emailVerificado}
            whatsappVerificado={authMeData?.whatsappVerificado ?? user?.whatsappVerificado}
          />
        </div>

        <VincularJogadorModal
          open={isVincularModalOpen}
          onOpenChange={setIsVincularModalOpen}
        />
      </div>
    );
  }

  // ── Perfil não encontrado / Erro ──
  if (!perfil || isError) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center text-center p-6">
        <X size={44} className="text-red-400 mb-3" />
        <h3 className="font-sport text-xl font-black uppercase text-white mb-1">
          Vestiário não encontrado
        </h3>
        <p className="text-xs text-[#9AA7B8] font-sans mb-4">
          Não foi possível carregar os dados deste atleta no momento.
        </p>
        <Link
          to="/"
          className="px-5 py-2.5 rounded-xl bg-[#1C2635] text-white border border-[#273244] font-sport uppercase text-xs"
        >
          Voltar ao Início
        </Link>
      </div>
    );
  }

  const { stats } = perfil;
  const totais = stats?.totais || { jogos: 0, gols: 0, assists: 0, clean_sheets: 0 };
  const desempenho = stats?.desempenho || { vitorias: 0, empates: 0, derrotas: 0 };
  const ultimasPartidas = perfil?.ultimas_partidas || stats?.ultimas_partidas || [];

  return (
    <div className="w-full min-h-screen space-y-6 pb-28 md:pb-20 text-[#F4F6FA] overflow-x-hidden">
      
      {/* ── 1. CABEÇALHO DO VESTIÁRIO ── */}
      <VestiarioHeader
        nomeJogador={perfil.nome}
        userRole={user?.role}
        onOpenCustomizer={() => setIsCustomizerOpen(true)}
        onOpenShare={() => setIsShareModalOpen(true)}
      />

      {/* ── 2. HERO CARD DE LENDA (COM OVERALL, FOTO REAL E CONTROLES) ── */}
      <PlayerHeroCard
        perfil={perfil}
        overall={overallData.overall}
        pilares={overallData.pilares}
        vestiarioConfig={vestiarioConfig}
        onOpenCustomizer={() => setIsCustomizerOpen(true)}
        onOpenShare={() => setIsShareModalOpen(true)}
      />

      {/* ── 3. QUATRO INDICADORES ESPORTIVOS COMPACTOS (KPIS) ── */}
      <VestiarioKpisGrid
        jogos={totais.jogos}
        gols={totais.gols}
        assists={totais.assists}
        vitorias={desempenho.vitorias}
      />

      {/* ── 4. CARD PRÓXIMO RACHA (QUADRA DA VILA, PRESENÇA, MINI CAMPO TÁTICO) ── */}
      <ProximoRachaoCard />

      {/* ── 5. GRID INFERIOR: ÚLTIMAS PARTIDAS & DESTAQUE DA RODADA / MELHOR DUPLA ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Coluna Esquerda: Últimas Partidas */}
        <UltimasPartidasCard partidas={ultimasPartidas} />

        {/* Coluna Direita: Parcerias do Vestiário (Histórico Oficial) */}
        <ParceriasVestiarioCard parcerias={perfil?.parcerias || stats?.parcerias} />
      </div>

      {/* ── 6. SEÇÕES COMPLEMENTARES: RADAR, CONQUISTAS E DADOS DA CONTA ── */}
      <VestiarioComplementarTabs
        perfil={perfil}
        overall={overallData.overall}
        pilares={overallData.pilares}
        isOwner={isOwner}
        onOpenEditProfile={handleOpenEditProfile}
      />

      {/* ── MODAIS OPERACIONAIS ── */}
      
      {/* Modal 1: Estúdio do Vestiário (Personalização de Brasões e Identidade) */}
      <VestiarioCustomizerModal
        isOpen={isCustomizerOpen}
        onClose={() => setIsCustomizerOpen(false)}
        jogadorId={perfil.id}
        initialConfig={vestiarioConfig}
        fotoUrl={perfil.foto_url || perfil.avatar_url}
        overall={overallData.overall}
        nivelJogador={resolverNivelCarreira(perfil)}
        perfil={perfil}
      />

      {/* Modal 2: Compartilhamento 9:16 (Stories e WhatsApp) */}
      <VestiarioShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        perfil={perfil}
        overall={overallData.overall}
        vestiarioConfig={vestiarioConfig}
      />

      {/* Modal 3: Edição Básica de Foto e Nome */}
      {isEditingProfile && (
        <EditProfileModal
          acc={rarityAccent}
          editNome={editNome}
          setEditNome={setEditNome}
          editFoto={editFoto}
          setEditFoto={setEditFoto}
          onClose={() => setIsEditingProfile(false)}
          onSave={handleSaveProfile}
          isPending={profileMutation.isPending}
        />
      )}

    </div>
  );
}
