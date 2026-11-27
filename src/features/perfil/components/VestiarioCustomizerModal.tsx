// Arquivo: src/features/perfil/components/VestiarioCustomizerModal.tsx
// ESTÚDIO DO VESTIÁRIO — Ambiente Imersivo de Personalização dos 11 Brasões e Editor de Foto
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, Check, Lock, Sparkles, Crown, Palette, Save, 
  ChevronLeft, ChevronRight, Shield, Flame, AlertCircle, RefreshCw,
  Camera, SlidersHorizontal, Image as ImageIcon
} from 'lucide-react';
import { toast } from 'sonner';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/api';
import { Button } from '@/components/ui/Button';
import { VestiarioConfigData } from './PlayerHeroCard';
import { 
  CATALOGO_BRASOES, 
  BrasaoModel, 
  getBrasaoById, 
  isBrasaoDesbloqueado 
} from '../config/brasoesCatalog';
import { PhotoFramingEditor, PhotoFramingResult } from './PhotoFramingEditor';
import { cn } from '@/lib/utils';

interface VestiarioCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  jogadorId?: number;
  initialConfig: VestiarioConfigData;
  fotoUrl?: string | null;
  overall: number;
  nivelJogador?: number;
  perfil?: any;
}

export const VestiarioCustomizerModal: React.FC<VestiarioCustomizerModalProps> = ({
  isOpen,
  onClose,
  jogadorId,
  initialConfig,
  fotoUrl: propFotoUrl,
  overall,
  nivelJogador = 1,
  perfil,
}) => {
  const queryClient = useQueryClient();
  const carouselRef = useRef<HTMLDivElement | null>(null);

  // Estados locais de Personalização
  const [selectedBrasaoId, setSelectedBrasaoId] = useState<string>(
    initialConfig.brasao_id || 'brasao_0'
  );
  const [selectedFundo, setSelectedFundo] = useState<string>(
    initialConfig.fundo || 'quadra_noturna'
  );
  const [nomeExibicao, setNomeExibicao] = useState<string>(
    initialConfig.nome_exibicao || perfil?.nome || ''
  );
  const [numeroCamisa, setNumeroCamisa] = useState<number>(
    initialConfig.numero_camisa ?? perfil?.numero_camisa ?? 10
  );

  // Estados de Enquadramento e Foto
  const [fotoScale, setFotoScale] = useState<number>(
    initialConfig.foto_scale ?? 1.0
  );
  const [fotoOffsetX, setFotoOffsetX] = useState<number>(
    initialConfig.foto_offset_x ?? 0
  );
  const [fotoOffsetY, setFotoOffsetY] = useState<number>(
    initialConfig.foto_offset_y ?? 0
  );
  const [fotoFundoRemovido, setFotoFundoRemovido] = useState<boolean>(
    initialConfig.foto_fundo_removido ?? false
  );
  const [fotoRecortadaUrl, setFotoRecortadaUrl] = useState<string | null>(
    initialConfig.foto_recortada_url ?? null
  );

  const [currentFotoUrl, setCurrentFotoUrl] = useState<string | null>(
    propFotoUrl || perfil?.foto_url || perfil?.avatar_url || null
  );

  // Arquivos pendentes para upload na persistência
  const [pendingPhotoFile, setPendingPhotoFile] = useState<File | null>(null);
  const [pendingCutoutBlob, setPendingCutoutBlob] = useState<Blob | null>(null);

  // Controle de abertura do Editor de Enquadramento
  const [isFramingEditorOpen, setIsFramingEditorOpen] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Sincroniza estados sempre que o modal abre ou as preferências mudam
  useEffect(() => {
    if (isOpen) {
      setSelectedBrasaoId(initialConfig.brasao_id || 'brasao_0');
      setSelectedFundo(initialConfig.fundo || 'quadra_noturna');
      setNomeExibicao(initialConfig.nome_exibicao || perfil?.nome || '');
      setNumeroCamisa(initialConfig.numero_camisa ?? perfil?.numero_camisa ?? 10);
      setFotoScale(initialConfig.foto_scale ?? 1.0);
      setFotoOffsetX(initialConfig.foto_offset_x ?? 0);
      setFotoOffsetY(initialConfig.foto_offset_y ?? 0);
      setFotoFundoRemovido(Boolean(initialConfig.foto_fundo_removido));
      setFotoRecortadaUrl(initialConfig.foto_recortada_url ?? null);
      setCurrentFotoUrl(propFotoUrl || perfil?.foto_url || perfil?.avatar_url || null);
      setPendingPhotoFile(null);
      setPendingCutoutBlob(null);
    }
  }, [
    isOpen,
    initialConfig.brasao_id,
    initialConfig.fundo,
    initialConfig.nome_exibicao,
    initialConfig.numero_camisa,
    initialConfig.foto_scale,
    initialConfig.foto_offset_x,
    initialConfig.foto_offset_y,
    initialConfig.foto_fundo_removido,
    initialConfig.foto_recortada_url,
    perfil?.nome,
    perfil?.numero_camisa,
    perfil?.foto_url,
    perfil?.avatar_url,
    propFotoUrl,
  ]);

  const selectedBrasao = getBrasaoById(selectedBrasaoId);
  const isSelectedDesbloqueado = isBrasaoDesbloqueado(selectedBrasao, nivelJogador);

  const displayName = (nomeExibicao || perfil?.nome || 'Lenda').trim().toUpperCase();

  // Scroll do Carrossel de 11 Brasões
  const scrollCarousel = (direction: 'left' | 'right') => {
    if (carouselRef.current) {
      const offset = direction === 'left' ? -280 : 280;
      carouselRef.current.scrollBy({ left: offset, behavior: 'smooth' });
    }
  };

  // Foto a ser exibida na prévia grande
  const activePreviewPhotoUrl = (fotoFundoRemovido && fotoRecortadaUrl)
    ? fotoRecortadaUrl
    : currentFotoUrl;

  // Recebe retorno do Editor de Enquadramento
  const handleFramingConfirm = (res: PhotoFramingResult) => {
    setFotoScale(res.scale);
    setFotoOffsetX(res.offsetX);
    setFotoOffsetY(res.offsetY);
    setFotoFundoRemovido(res.fundoRemovido);

    if (res.recortadaUrl) {
      setFotoRecortadaUrl(res.recortadaUrl);
    } else {
      setFotoRecortadaUrl(null);
    }
    if (res.recortadaBlob) {
      setPendingCutoutBlob(res.recortadaBlob);
    }
    if (res.photoFile) {
      setPendingPhotoFile(res.photoFile);
      setCurrentFotoUrl(res.photoUrl);
    }

    toast.success('Enquadramento atualizado na prévia!');
  };

  // Salvar no Backend (com upload de fotos caso haja novas)
  const handleSalvar = async () => {
    if (!isSelectedDesbloqueado) {
      toast.error(`Você precisa atingir o nível ${selectedBrasao.nivelMinimo} para usar este brasão.`);
      return;
    }

    if (!jogadorId) return;

    setIsSaving(true);
    try {
      let finalFotoUrl: string | undefined = undefined;
      let finalCutoutUrl: string | null = fotoRecortadaUrl;

      // 1. Upload da nova foto original para o S3 se o atleta escolheu um novo arquivo
      if (pendingPhotoFile) {
        const formData = new FormData();
        formData.append('foto', pendingPhotoFile);
        const uploadRes = await api.post('/upload/foto?pasta=vestiario', formData);
        const newUrl = uploadRes.data?.url || uploadRes.data?.foto_url;
        if (newUrl) {
          finalFotoUrl = newUrl;
        }
      }

      // 2. Upload do blob de recorte transparente para o S3 se foi gerado nesta sessão
      if (pendingCutoutBlob) {
        const cutoutFormData = new FormData();
        cutoutFormData.append('foto', pendingCutoutBlob, 'cutout.png');
        const cutoutRes = await api.post('/upload/foto?pasta=vestiario', cutoutFormData);
        const newCutoutUrl = cutoutRes.data?.url || cutoutRes.data?.foto_url;
        if (newCutoutUrl) {
          finalCutoutUrl = newCutoutUrl;
        }
      }

      // 3. Persistência dos dados e transformações normalizadas no backend
      const payload: any = {
        jogador_id: jogadorId,
        brasao_id: selectedBrasaoId,
        nome_exibicao: nomeExibicao.trim() || null,
        numero_camisa: Number(numeroCamisa) || 10,
        fundo: selectedFundo,
        moldura: initialConfig.moldura || 'original',
        foto_scale: fotoScale,
        foto_offset_x: fotoOffsetX,
        foto_offset_y: fotoOffsetY,
        foto_fundo_removido: fotoFundoRemovido,
        foto_recortada_url: finalCutoutUrl,
      };

      if (finalFotoUrl) {
        payload.foto_url = finalFotoUrl;
      }

      await api.put(`/jogadores/${jogadorId}/vestiario-config`, payload);

      // Atualizar cache local
      try {
        localStorage.setItem(`futlendas_vestiario_${jogadorId}`, JSON.stringify(payload));
      } catch {
        /* ignore */
      }

      await queryClient.invalidateQueries({ queryKey: ['perfil', jogadorId] });
      await queryClient.refetchQueries({ queryKey: ['perfil', jogadorId] });
      toast.success('Estilo e enquadramento do Vestiário salvos com sucesso!');
      onClose();
    } catch (err: any) {
      console.error('Erro ao salvar vestiário:', err);
      const msg = err?.response?.data?.message || 'Erro ao salvar preferências no servidor.';
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <AnimatePresence>
        <div className="fixed inset-0 z-[1100] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          {/* Backdrop escuro cinematográfico */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#060910]/90 backdrop-blur-xl"
          />

          {/* Painel do Estúdio do Vestiário */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 20 }}
            className="relative w-full max-w-6xl rounded-3xl bg-[#0D131F] border border-[#273244] shadow-[0_0_50px_rgba(0,0,0,0.8)] z-10 overflow-hidden max-h-[95vh] flex flex-col"
          >
            {/* Header do Estúdio */}
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-[#273244]/80 bg-[#111722]/80">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#FF087F] to-[#E0066F] flex items-center justify-center text-white shadow-lg shadow-[#FF087F]/30">
                  <Palette size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-sport text-xl sm:text-2xl font-black uppercase text-white tracking-wide leading-none">
                      ESTÚDIO DO VESTIÁRIO
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-[#A3FF12]/15 border border-[#A3FF12]/30 text-[#A3FF12] font-sport font-black text-[10px] tracking-wider">
                      11 BRASÕES OFICIAIS
                    </span>
                  </div>
                  <p className="text-xs text-[#9AA7B8] font-sans mt-0.5">
                    Coleção oficial de brasões, enquadramento visual e identidade do atleta
                  </p>
                </div>
              </div>

              <button
                onClick={onClose}
                className="p-2 rounded-2xl text-[#9AA7B8] hover:text-white hover:bg-[#1C2635] transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Corpo do Estúdio: Grid em 3 Áreas */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-8 custom-scrollbar">
              
              {/* ── ÁREA A: PRÉVIA GRANDE DO JOGADOR COM O BRASÃO SELECIONADO ── */}
              <div className="lg:col-span-5 flex flex-col items-center justify-center bg-[#090D15] rounded-3xl border border-[#273244]/80 p-5 sm:p-6 shadow-inner relative overflow-hidden">
                <div className="pointer-events-none absolute -top-16 -left-16 w-56 h-56 rounded-full bg-[#FF087F]/15 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-16 -right-16 w-56 h-56 rounded-full bg-[#A3FF12]/15 blur-3xl" />

                <span className="font-sport font-black uppercase text-xs tracking-widest text-[#9AA7B8] mb-3 flex items-center gap-1.5">
                  <Sparkles size={13} className="text-[#FF087F]" /> Prévia do Seu Card Oficial
                </span>

                {/* Card Colecionável Grande com Brasão e Foto Enquadrada */}
                <div className="relative w-56 h-72 sm:w-64 sm:h-80 flex items-center justify-center transition-all duration-300">
                  {/* Brasão Selecionado */}
                  <img
                    src={selectedBrasao.assetUrl}
                    alt={selectedBrasao.nome}
                    className="absolute inset-0 w-full h-full object-contain pointer-events-none drop-shadow-[0_12px_28px_rgba(0,0,0,0.9)] z-0"
                  />

                  {/* Foto Real do Atleta Sobreposta Diretamente ao Brasão (sem quadrado de fundo) */}
                  <div className="absolute inset-0 rounded-2xl overflow-hidden z-10 flex items-center justify-center pointer-events-none">
                    {activePreviewPhotoUrl ? (
                      <div
                        className="w-full h-full flex items-center justify-center pointer-events-none"
                        style={{
                          transform: `translate(${fotoOffsetX}%, ${fotoOffsetY}%) scale(${fotoScale})`,
                          transformOrigin: 'center center',
                        }}
                      >
                        <img
                          src={activePreviewPhotoUrl}
                          alt={displayName}
                          className={cn(
                            "w-full h-full pointer-events-none transition-transform duration-300",
                            fotoFundoRemovido ? "object-contain" : "object-cover object-top"
                          )}
                        />
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center text-[#9AA7B8]">
                        <Shield size={36} className="text-[#FF087F]/50 mb-1" />
                        <span className="text-[10px] font-sport uppercase">Sem Foto</span>
                      </div>
                    )}
                  </div>

                  {/* Badge de Overall */}
                  <div className="absolute top-2 left-2 z-20 flex flex-col items-center justify-center min-w-[56px] h-[56px] rounded-2xl bg-[#080B12]/95 border-2 border-[#A3FF12] shadow-[0_0_15px_rgba(163,255,18,0.5)] px-1.5">
                    <span className="text-[9px] font-sport font-black uppercase tracking-wider text-[#A3FF12] leading-none">
                      OVR
                    </span>
                    <span className="font-sport text-2xl font-black text-white leading-none">
                      {overall}
                    </span>
                  </div>

                  {/* Badge de Nível */}
                  <div className="absolute top-2 right-2 z-20 flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#080B12]/95 border border-[#FF087F]/50 shadow-md">
                    <Crown size={12} className="text-[#FF087F]" />
                    <span className="font-sport font-black text-[10px] text-white tracking-wider">
                      NV {nivelJogador}
                    </span>
                  </div>

                  {/* Nome e Número Sobrepostos */}
                  <div className="absolute bottom-3 z-20 text-center px-3 py-1 rounded-lg bg-[#080B12]/90 border border-white/10 backdrop-blur-sm max-w-[85%] truncate">
                    <span className="font-sport font-black text-xs text-white uppercase tracking-wider">
                      {displayName} <span className="text-[#FF087F]">#{numeroCamisa}</span>
                    </span>
                  </div>
                </div>

                {/* Ações Rápidas de Foto e Enquadramento */}
                <div className="mt-4 w-full flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsFramingEditorOpen(true)}
                      className="flex-1 py-2 px-3 rounded-xl bg-[#1C2635] hover:bg-[#253245] border border-[#273244] text-[11px] font-sport font-black uppercase text-white flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Camera size={13} className="text-[#FF087F]" /> Alterar Foto
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsFramingEditorOpen(true)}
                      className="flex-1 py-2 px-3 rounded-xl bg-[#1C2635] hover:bg-[#253245] border border-[#273244] text-[11px] font-sport font-black uppercase text-white flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <SlidersHorizontal size={13} className="text-[#A3FF12]" /> Enquadramento
                    </button>
                  </div>

                  {/* Indicador de Estado do Fundo da Foto */}
                  <div className="flex items-center justify-center gap-1.5 text-[10px] font-sport uppercase tracking-wider text-[#9AA7B8]">
                    <span className={cn(
                      "inline-flex items-center gap-1 px-2 py-0.5 rounded-full border",
                      (fotoFundoRemovido && fotoRecortadaUrl)
                        ? "bg-[#A3FF12]/15 border-[#A3FF12]/30 text-[#A3FF12]"
                        : "bg-slate-400/15 border-slate-400/30 text-slate-300"
                    )}>
                      {(fotoFundoRemovido && fotoRecortadaUrl) ? '✨ Fundo Removido' : '🖼️ Fundo Original'}
                    </span>
                    <span>• Zoom: {Math.round(fotoScale * 100)}%</span>
                  </div>
                </div>

                {/* Indicador de Desbloqueio do Brasão */}
                <div className="mt-3 text-center">
                  <span className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-sport font-black text-xs uppercase tracking-wider",
                    isSelectedDesbloqueado
                      ? "bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/40"
                      : "bg-red-500/15 text-red-400 border border-red-500/40"
                  )}>
                    {isSelectedDesbloqueado ? (
                      <>
                        <Check size={14} /> Liberado para o seu nível
                      </>
                    ) : (
                      <>
                        <Lock size={14} /> Bloqueado (Exige Nível {selectedBrasao.nivelMinimo})
                      </>
                    )}
                  </span>
                </div>
              </div>

              {/* ── ÁREA B & C: CARROSSEL DOS 11 BRASÕES E IDENTIDADE DO ATLETA ── */}
              <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
                
                {/* ── ÁREA B: COLEÇÃO DOS 11 BRASÕES OFICIAIS ── */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Crown size={16} className="text-yellow-400" />
                      <h4 className="font-sport font-black uppercase text-sm sm:text-base text-white tracking-wider">
                        Coleção de Brasões Colecionáveis
                      </h4>
                    </div>

                    {/* Controles de Navegação Lateral */}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => scrollCarousel('left')}
                        className="p-1.5 rounded-xl bg-[#1C2635] text-[#9AA7B8] hover:text-white hover:bg-[#253245] transition-colors"
                        aria-label="Rolar para esquerda"
                      >
                        <ChevronLeft size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollCarousel('right')}
                        className="p-1.5 rounded-xl bg-[#1C2635] text-[#9AA7B8] hover:text-white hover:bg-[#253245] transition-colors"
                        aria-label="Rolar para direita"
                      >
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  </div>

                  {/* Carrossel dos 11 Cards com Rolagem Suave */}
                  <div
                    ref={carouselRef}
                    className="flex items-stretch gap-4 overflow-x-auto pb-4 pt-1 px-1 custom-scrollbar snap-x snap-mandatory"
                  >
                    {CATALOGO_BRASOES.map((b) => {
                      const isDesbloqueado = isBrasaoDesbloqueado(b, nivelJogador);
                      const isSelected = selectedBrasaoId === b.id;

                      return (
                        <div
                          key={b.id}
                          onClick={() => {
                            if (isDesbloqueado) {
                              setSelectedBrasaoId(b.id);
                            } else {
                              toast.error(`Bloqueado! Atinja o nível ${b.nivelMinimo} para desbloquear o ${b.nome}.`);
                            }
                          }}
                          className={cn(
                            "shrink-0 w-44 rounded-2xl p-3.5 flex flex-col justify-between items-center text-center cursor-pointer transition-all duration-300 snap-center relative border-2",
                            isSelected
                              ? "bg-[#1C2635] border-[#FF087F] shadow-[0_0_25px_rgba(255,8,127,0.4)] scale-[1.02]"
                              : isDesbloqueado
                              ? "bg-[#111722] border-[#273244] hover:border-white/30 hover:bg-[#161E2C]"
                              : "bg-[#090D14]/80 border-white/5 opacity-60 cursor-not-allowed"
                          )}
                        >
                          {/* Selo de Status no Topo do Card */}
                          <div className="w-full flex justify-between items-center mb-2">
                            <span className={cn(
                              "px-2 py-0.5 rounded-md font-sport font-black text-[9px] uppercase tracking-wider",
                              isSelected
                                ? "bg-[#FF087F] text-white"
                                : isDesbloqueado
                                ? "bg-[#22C55E]/15 text-[#22C55E]"
                                : "bg-red-500/15 text-red-400"
                            )}>
                              {isSelected ? 'SELECIONADO' : isDesbloqueado ? 'LIBERADO' : `BLOQUEADO`}
                            </span>

                            <span className="font-sport font-black text-[10px] text-[#9AA7B8]">
                              #{b.itemNumero}
                            </span>
                          </div>

                          {/* Imagem do Brasão Individual no Carrossel */}
                          <div className="relative w-28 h-36 my-2 flex items-center justify-center">
                            <img
                              src={b.assetUrl}
                              alt={b.nome}
                              className={cn(
                                "w-full h-full object-contain transition-transform duration-300 drop-shadow-md",
                                !isDesbloqueado && "grayscale contrast-125 opacity-70"
                              )}
                            />
                          </div>

                          {/* Informações do Modelo */}
                          <div className="w-full mt-2">
                            <h5 className="font-sport font-black uppercase text-xs text-white truncate">
                              {b.nome}
                            </h5>
                            <span className="text-[10px] text-[#9AA7B8] font-sans block mt-0.5">
                              {isDesbloqueado ? (b.liberadoPadrao ? 'Padrão Inicial' : 'Disponível no acervo') : `Requer Nível ${b.nivelMinimo}`}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* ── ÁREA C: INFORMAÇÕES DO ATLETA & AÇÕES ── */}
                <div className="space-y-4 pt-4 border-t border-[#273244]/80">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2 space-y-1.5">
                      <label className="font-sport font-black uppercase text-xs tracking-wider text-slate-300 block">
                        Nome no Card (Apelido de Guerra)
                      </label>
                      <input
                        type="text"
                        maxLength={20}
                        value={nomeExibicao}
                        onChange={(e) => setNomeExibicao(e.target.value)}
                        placeholder="Ex: RAFA, LANI, MENINO NEY"
                        className="w-full h-11 px-3.5 rounded-xl bg-[#1C2635]/80 border border-[#273244] text-white font-sport uppercase text-sm tracking-wider focus:border-[#FF087F] focus:outline-none transition-colors"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-sport font-black uppercase text-xs tracking-wider text-slate-300 block">
                        Nº da Camisa
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={numeroCamisa}
                        onChange={(e) => setNumeroCamisa(parseInt(e.target.value, 10) || 10)}
                        className="w-full h-11 px-3.5 rounded-xl bg-[#1C2635]/80 border border-[#273244] text-[#FF087F] font-sport font-black text-center text-lg focus:border-[#FF087F] focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  {/* Descrição do Brasão Selecionado */}
                  <div className="p-3.5 rounded-2xl bg-[#111722] border border-[#273244]/80 flex items-start gap-3">
                    <Sparkles size={18} className="text-[#FF087F] shrink-0 mt-0.5" />
                    <div>
                      <div className="flex items-center gap-2">
                        <h5 className="font-sport font-black text-xs uppercase tracking-wider text-white">
                          {selectedBrasao.nome}
                        </h5>
                        <span className="text-[10px] text-yellow-400 font-sport font-bold">
                          Item #{selectedBrasao.itemNumero}
                        </span>
                      </div>
                      <p className="text-xs text-[#9AA7B8] font-sans mt-0.5 leading-relaxed">
                        {selectedBrasao.descricao}
                      </p>
                    </div>
                  </div>

                  {/* Botões de Ação */}
                  <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={onClose}
                      disabled={isSaving}
                      className="w-full sm:w-auto px-5 h-11 rounded-xl bg-[#1C2635] text-slate-300 hover:text-white border-[#273244] font-sport uppercase text-xs"
                    >
                      Cancelar
                    </Button>

                    <Button
                      type="button"
                      onClick={handleSalvar}
                      disabled={isSaving || !isSelectedDesbloqueado}
                      className="w-full sm:flex-1 h-11 rounded-xl bg-gradient-to-r from-[#FF087F] to-[#E0066F] hover:opacity-90 text-white font-sport font-black uppercase text-xs tracking-wider shadow-lg shadow-[#FF087F]/20"
                    >
                      {isSaving ? (
                        <>
                          <RefreshCw size={15} className="mr-2 animate-spin" /> Salvando Estilo & Foto...
                        </>
                      ) : (
                        <>
                          <Save size={15} className="mr-2" /> Salvar no Vestiário
                        </>
                      )}
                    </Button>
                  </div>
                </div>

              </div>

            </div>

          </motion.div>
        </div>
      </AnimatePresence>

      {/* Editor Modal de Enquadramento e Remoção de Fundo */}
      <PhotoFramingEditor
        isOpen={isFramingEditorOpen}
        onClose={() => setIsFramingEditorOpen(false)}
        brasao={selectedBrasao}
        currentPhotoUrl={currentFotoUrl}
        initialScale={fotoScale}
        initialOffsetX={fotoOffsetX}
        initialOffsetY={fotoOffsetY}
        initialFundoRemovido={fotoFundoRemovido}
        initialRecortadaUrl={fotoRecortadaUrl}
        onConfirm={handleFramingConfirm}
      />
    </>
  );
};
