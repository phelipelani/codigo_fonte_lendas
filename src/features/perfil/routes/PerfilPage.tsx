// Arquivo: src/features/perfil/routes/PerfilPage.tsx
// Redesign Oficial do Vestiário do Atleta — FutLendas
import React, { useState, useCallback, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Crown, Users, X, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { useAuthStore } from '@/store/useAuthStore';
import api from '@/api';
import { calcOverall } from '../components/raritySystem';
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

export default function PerfilPage() {
  const { user } = useAuthStore();
  const { id } = useParams();
  const queryClient = useQueryClient();

  const [isCustomizerOpen, setIsCustomizerOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  const [editNome, setEditNome] = useState('');
  const [editFoto, setEditFoto] = useState('');

  // 1. Resolução do Jogador Alvo
  const { data: jogadorDoUsuario, isLoading: buscandoJogador } = useQuery({
    queryKey: ['jogador-do-usuario', user?.id, user?.username],
    queryFn: async () => {
      if (!user?.id) return null;
      try {
        const res = await api.get('/jogadores');
        return (
          res.data.find(
            (j: any) =>
              j.nome?.toLowerCase() === user.username?.toLowerCase() ||
              j.nome?.toLowerCase().includes(user.username?.toLowerCase()) ||
              user.username?.toLowerCase().includes(j.nome?.toLowerCase()) ||
              j.usuario_id === user.id
          ) || null
        );
      } catch {
        return null;
      }
    },
    enabled: !!user?.id && !id,
    staleTime: 300000,
  });

  const jogadorIdFromUser = user?.jogador_id || (user as any)?.jogadorId || jogadorDoUsuario?.id;
  const targetId = id ? Number(id) : jogadorIdFromUser;
  const isAdminWithoutPlayer = !id && !jogadorIdFromUser && !buscandoJogador;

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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['perfil', targetId] });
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
  if (isLoading || buscandoJogador) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3">
        <Loader2 size={36} className="animate-spin text-[#FF087F]" />
        <p className="font-sport text-xs font-bold uppercase tracking-widest text-[#9AA7B8]">
          Carregando Vestiário...
        </p>
      </div>
    );
  }

  // ── Admin sem jogador vinculado ──
  if (isAdminWithoutPlayer) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center max-w-md p-7 rounded-3xl bg-[#111722] border border-[#273244] shadow-2xl"
        >
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Crown size={32} />
          </div>
          <h2 className="font-sport text-2xl font-black text-white uppercase tracking-wide mb-2">
            Olá, {user?.name || user?.username}!
          </h2>
          <p className="text-xs text-[#9AA7B8] font-sans mb-5 leading-relaxed">
            Sua conta de administrador não possui um atleta diretamente vinculado. Você pode navegar pelos vestiários através da lista oficial de atletas.
          </p>
          <Link
            to="/jogadores"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#FF087F] to-[#E0066F] text-white font-sport font-black uppercase text-xs tracking-wider shadow-lg shadow-[#FF087F]/20"
          >
            <Users size={15} /> Ver Lista de Jogadores
          </Link>
        </motion.div>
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
        nivelJogador={perfil.nivel || 1}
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
          isOpen={isEditingProfile}
          onClose={() => setIsEditingProfile(false)}
          nome={editNome}
          fotoUrl={editFoto}
          onSave={handleSaveProfile}
          onChangeNome={setEditNome}
          onChangeFoto={setEditFoto}
          isPending={profileMutation.isPending}
        />
      )}

    </div>
  );
}
