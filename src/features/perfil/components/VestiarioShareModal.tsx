// Arquivo: src/features/perfil/components/VestiarioShareModal.tsx
// Ficha Esportiva Compartilhável Colecionável em Alta Resolução (1080 × 1920 / 9:16)
import React, { useRef, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Download, Share2, Loader2, Sparkles, CheckCircle2, Shield, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { VestiarioConfigData } from './PlayerHeroCard';
import { getBrasaoById, getSafeImageUrl } from '../config/brasoesCatalog';
import { resolverNivelCarreira } from '../config/xpCarreiraConfig';
import logoLendas from '@/assets/Logo.webp';
import { isIOSDevice, copyToClipboard } from '@/lib/iosUtils';

interface VestiarioShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  perfil: any;
  overall: number;
  vestiarioConfig: VestiarioConfigData;
}

export const VestiarioShareModal: React.FC<VestiarioShareModalProps> = ({
  isOpen,
  onClose,
  perfil,
  overall,
  vestiarioConfig,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isGenerating, setIsGenerating] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [hasPhotoLoaded, setHasPhotoLoaded] = useState<boolean>(false);

  const brasao = getBrasaoById(vestiarioConfig?.brasao_id);
  const displayName = (vestiarioConfig?.nome_exibicao || perfil?.nome || 'Lenda').trim().toUpperCase();
  const jerseyNumber = vestiarioConfig?.numero_camisa ?? perfil?.numero_camisa ?? 10;
  const isGoleiro = perfil?.posicao?.toLowerCase() === 'goleiro';
  const posicao = (perfil?.posicao || (perfil?.joga_recuado ? 'REC' : 'LINHA')).toUpperCase();
  
  // Resolução da foto (prioriza foto recortada com fundo removido se ativa)
  const isCutout = Boolean(vestiarioConfig?.foto_fundo_removido && vestiarioConfig?.foto_recortada_url);
  const rawFotoUrl = isCutout
    ? (vestiarioConfig?.foto_recortada_url || perfil?.foto_url || perfil?.avatar_url)
    : (perfil?.foto_url || perfil?.avatar_url);
  const safeFotoUrl = getSafeImageUrl(rawFotoUrl);
  const nivelJogador = resolverNivelCarreira(perfil);

  const photoScale = Number(vestiarioConfig?.foto_scale || 1.0);
  const photoOffsetX = Number(vestiarioConfig?.foto_offset_x || 0);
  const photoOffsetY = Number(vestiarioConfig?.foto_offset_y || 0);

  const stats = perfil?.stats || {};
  const totais = stats?.totais || { jogos: 0, gols: 0, assists: 0, clean_sheets: 0 };
  const desempenho = stats?.desempenho || { vitorias: 0, empates: 0, derrotas: 0 };
  const totalJogos = Math.max(totais.jogos || 0, 1);
  const aproveitamento = Math.round(((desempenho.vitorias || 0) / totalJogos) * 100);

  useEffect(() => {
    if (!isOpen) return;

    let isCancelled = false;
    setIsGenerating(true);
    setHasPhotoLoaded(false);

    const generateCanvas = async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Resolução padrão Instagram Stories / WhatsApp Status: 1080 x 1920 (9:16)
      const width = 1080;
      const height = 1920;
      canvas.width = width;
      canvas.height = height;

      // 1. Fundo Urbano Esportivo Noturno
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, '#060910');
      bgGrad.addColorStop(0.3, '#101726');
      bgGrad.addColorStop(0.7, '#0B0F19');
      bgGrad.addColorStop(1, '#04060A');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Luzes Neon de Atmosfera (Rosa e Verde)
      const pinkGlow = ctx.createRadialGradient(280, 480, 30, 280, 480, 500);
      pinkGlow.addColorStop(0, 'rgba(255, 8, 127, 0.32)');
      pinkGlow.addColorStop(1, 'rgba(255, 8, 127, 0)');
      ctx.fillStyle = pinkGlow;
      ctx.fillRect(0, 0, width, height);

      const greenGlow = ctx.createRadialGradient(800, 1450, 30, 800, 1450, 520);
      greenGlow.addColorStop(0, 'rgba(163, 255, 18, 0.25)');
      greenGlow.addColorStop(1, 'rgba(163, 255, 18, 0)');
      ctx.fillStyle = greenGlow;
      ctx.fillRect(0, 0, width, height);

      // 3. Moldura Externa Dupla (Neon Street)
      ctx.save();
      ctx.lineWidth = 8;
      const borderGrad = ctx.createLinearGradient(60, 60, width - 60, height - 60);
      borderGrad.addColorStop(0, '#FF087F');
      borderGrad.addColorStop(0.5, '#273244');
      borderGrad.addColorStop(1, '#A3FF12');
      ctx.strokeStyle = borderGrad;
      ctx.strokeRect(60, 60, width - 120, height - 120);

      // Cantos chanfrados estilizados
      ctx.lineWidth = 14;
      ctx.strokeStyle = '#FF087F';
      ctx.beginPath();
      ctx.moveTo(60, 180); ctx.lineTo(60, 60); ctx.lineTo(180, 60);
      ctx.stroke();

      ctx.strokeStyle = '#A3FF12';
      ctx.beginPath();
      ctx.moveTo(width - 60, height - 180); ctx.lineTo(width - 60, height - 60); ctx.lineTo(width - 180, height - 60);
      ctx.stroke();
      ctx.restore();

      // 4. Marca Oficial FutLendas no Topo
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 44px "Barlow Condensed", sans-serif';
      ctx.fillText('FUT', width / 2 - 58, 160);
      ctx.fillStyle = '#FF087F';
      ctx.fillText('LENDAS', width / 2 + 50, 160);

      ctx.fillStyle = '#A3FF12';
      ctx.font = '800 22px "Barlow Condensed", sans-serif';
      ctx.letterSpacing = '5px';
      ctx.fillText('FICHA OFICIAL DE LENDA', width / 2, 205);
      ctx.restore();

      // 5. Carregar e Renderizar o Brasão Colecionável (Base) e a Foto Real do Atleta (Centro)
      // Dimensões do Brasão Central na Ficha: 680x880
      const brasaoW = 680;
      const brasaoH = 880;
      const brasaoX = (width - brasaoW) / 2;
      const brasaoY = 240;

      // 5.1. Desenhar a Camada Base do Brasão Colecionável com Brilho
      if (brasao.assetUrl) {
        try {
          const brasaoImg = new Image();
          brasaoImg.crossOrigin = 'anonymous';
          brasaoImg.src = brasao.assetUrl;
          await new Promise<void>((resolve) => {
            brasaoImg.onload = () => resolve();
            brasaoImg.onerror = () => resolve();
          });
          if (!isCancelled && brasaoImg.naturalWidth > 0) {
            ctx.save();
            ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
            ctx.shadowBlur = 40;
            ctx.shadowOffsetY = 20;
            ctx.drawImage(brasaoImg, brasaoX, brasaoY, brasaoW, brasaoH);
            ctx.restore();
          }
        } catch {
          /* ignore */
        }
      }

      // 5.2. Foto do Jogador Sobreposta Diretamente ao Brasão (sem retângulo escuro):
      const photoBoxX = brasaoX + 20;
      const photoBoxY = brasaoY + 20;
      const photoBoxW = brasaoW - 40;
      const photoBoxH = brasaoH - 40;

      // Clip suave acompanhando os limites do brasão sem pintar fundo opaco
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(brasaoX + 15, brasaoY + 15, brasaoW - 30, brasaoH - 30, 48);
      ctx.clip();

      let photoRendered = false;
      if (safeFotoUrl) {
        try {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.src = safeFotoUrl;

          await new Promise<void>((resolve) => {
            img.onload = () => {
              photoRendered = true;
              resolve();
            };
            img.onerror = () => {
              // Se falhar (ex: rede offline), tenta carregar rawFotoUrl direto
              if (rawFotoUrl && rawFotoUrl !== safeFotoUrl) {
                const fallbackImg = new Image();
                fallbackImg.crossOrigin = 'anonymous';
                fallbackImg.src = rawFotoUrl;
                fallbackImg.onload = () => {
                  photoRendered = true;
                  ctx.drawImage(fallbackImg, photoBoxX, photoBoxY, photoBoxW, photoBoxH);
                  resolve();
                };
                fallbackImg.onerror = () => resolve();
              } else {
                resolve();
              }
            };
          });

          if (!isCancelled && photoRendered && img.naturalWidth > 0) {
            // Aplica escala e deslocamento normalizados no Canvas
            ctx.save();
            const normOffsetX = (photoOffsetX / 100) * photoBoxW;
            const normOffsetY = (photoOffsetY / 100) * photoBoxH;
            ctx.translate(photoBoxX + photoBoxW / 2 + normOffsetX, photoBoxY + photoBoxH / 2 + normOffsetY);
            ctx.scale(photoScale, photoScale);

            let drawW = photoBoxW;
            let drawH = photoBoxH;
            const imgAspect = img.naturalWidth / img.naturalHeight;
            const boxAspect = photoBoxW / photoBoxH;

            if (isCutout) {
              if (imgAspect > boxAspect) {
                drawW = photoBoxW * 0.95;
                drawH = drawW / imgAspect;
              } else {
                drawH = photoBoxH * 0.95;
                drawW = drawH * imgAspect;
              }
            } else {
              if (imgAspect > boxAspect) {
                drawH = photoBoxH;
                drawW = drawH * imgAspect;
              } else {
                drawW = photoBoxW;
                drawH = drawW / imgAspect;
              }
            }

            ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
            ctx.restore();
          }
        } catch {
          photoRendered = false;
        }
      }

      // Se não houver foto ou se falhar, renderizar avatar elegante com inicial
      if (!photoRendered && !isCancelled) {
        ctx.fillStyle = '#1C2635';
        ctx.fillRect(photoBoxX, photoBoxY, photoBoxW, photoBoxH);
        ctx.fillStyle = '#FF087F';
        ctx.font = '900 120px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(displayName.charAt(0) || 'L', photoBoxX + photoBoxW / 2, photoBoxY + photoBoxH / 2 + 40);
      }

      // Vinheta de sombra na base da foto para contraste com o nome (apenas se não for recorte transparente)
      if (!isCutout) {
        const photoGrad = ctx.createLinearGradient(0, photoBoxY + photoBoxH - 180, 0, photoBoxY + photoBoxH);
        photoGrad.addColorStop(0, 'rgba(8, 11, 18, 0)');
        photoGrad.addColorStop(1, 'rgba(8, 11, 18, 0.95)');
        ctx.fillStyle = photoGrad;
        ctx.fillRect(photoBoxX, photoBoxY, photoBoxW, photoBoxH);
      }
      ctx.restore();

      // 6. Badge de Overall Oficial (Canto superior esquerdo do brasão)
      ctx.save();
      const ovrX = brasaoX + 60;
      const ovrY = brasaoY + 95;
      ctx.fillStyle = '#080B12';
      ctx.strokeStyle = '#A3FF12';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(ovrX, ovrY, 130, 130, 26);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#A3FF12';
      ctx.font = '900 24px "Barlow Condensed", sans-serif';
      ctx.fillText('OVR', ovrX + 65, ovrY + 45);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 66px "Barlow Condensed", sans-serif';
      ctx.fillText(String(overall), ovrX + 65, ovrY + 110);
      ctx.restore();

      // 7. Badge de Nível (Canto superior direito do brasão)
      ctx.save();
      const nvX = brasaoX + brasaoW - 190;
      const nvY = brasaoY + 95;
      ctx.fillStyle = '#080B12';
      ctx.strokeStyle = '#FF087F';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(nvX, nvY, 130, 65, 20);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#FF087F';
      ctx.font = '900 28px "Barlow Condensed", sans-serif';
      ctx.fillText(`NV ${nivelJogador}`, nvX + 65, nvY + 44);
      ctx.restore();

      // 8. Nome de Exibição, Número da Camisa e Posição
      ctx.save();
      ctx.textAlign = 'center';

      // Nome do Atleta + Camisa
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 64px "Barlow Condensed", sans-serif';
      ctx.fillText(displayName, width / 2 - 40, 1180);

      ctx.fillStyle = '#FF087F';
      ctx.font = '900 64px "Barlow Condensed", sans-serif';
      ctx.fillText(`#${jerseyNumber}`, width / 2 + (ctx.measureText(displayName).width / 2) + 20, 1180);

      // Posição e Nível
      ctx.fillStyle = '#A3FF12';
      ctx.font = '800 30px "Barlow Condensed", sans-serif';
      ctx.letterSpacing = '3px';
      ctx.fillText(`• ${posicao} • NÍVEL ${nivelJogador} •`, width / 2, 1235);

      ctx.fillStyle = '#9AA7B8';
      ctx.font = '600 24px sans-serif';
      ctx.fillText('"A próxima lenda pode ser você."', width / 2, 1280);
      ctx.restore();

      // 9. Estatísticas Oficiais Reais da Carreira (4 KPIs Principais em Grid)
      const kpiY = 1330;
      const kpis = [
        { label: 'PARTIDAS', value: totais.jogos || 0, color: '#38BDF8' },
        { label: 'GOLS', value: totais.gols || 0, color: '#22C55E' },
        { label: 'ASSIST.', value: totais.assists || 0, color: '#FF087F' },
        { label: isGoleiro ? 'CLEAN SHEETS' : 'VITÓRIAS', value: isGoleiro ? (totais.clean_sheets || 0) : (desempenho.vitorias || 0), color: '#EAB308' },
      ];

      kpis.forEach((kpi, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const boxW = 430;
        const boxH = 175;
        const x = col === 0 ? 90 : 560;
        const y = kpiY + row * 205;

        ctx.save();
        ctx.fillStyle = '#111722';
        ctx.strokeStyle = '#273244';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(x, y, boxW, boxH, 25);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#9AA7B8';
        ctx.font = '800 24px "Barlow Condensed", sans-serif';
        ctx.fillText(kpi.label, x + 35, y + 55);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 76px "Barlow Condensed", sans-serif';
        ctx.fillText(String(kpi.value), x + 35, y + 140);
        ctx.restore();
      });

      // 10. Rodapé Oficial
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#9AA7B8';
      ctx.font = '800 22px "Barlow Condensed", sans-serif';
      ctx.letterSpacing = '4px';
      ctx.fillText('FUTLENDAS.COM.BR • CADA JOGO CONTA PARA SUA HISTÓRIA', width / 2, 1810);
      ctx.restore();

      if (!isCancelled) {
        setPreviewUrl(canvas.toDataURL('image/png'));
        setHasPhotoLoaded(photoRendered);
        setIsGenerating(false);
      }
    };

    generateCanvas();

    return () => {
      isCancelled = true;
    };
  }, [isOpen, displayName, jerseyNumber, posicao, safeFotoUrl, overall, totais, desempenho, brasao.id, nivelJogador, isGoleiro]);

  // Baixar Imagem PNG (com suporte nativo iOS via Share Sheet para salvar na Galeria)
  const handleDownload = () => {
    if (!previewUrl) return;
    const fileName = `ficha-lenda-${displayName.toLowerCase().replace(/\s+/g, '-')}.png`;

    const canvas = canvasRef.current;
    if (isIOSDevice() && canvas && typeof navigator !== 'undefined' && navigator.canShare) {
      canvas.toBlob(async (blob) => {
        if (!blob) return;
        const file = new File([blob], fileName, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({ files: [file], title: `Ficha Oficial - ${displayName}` });
            toast.success('Escolha "Salvar Imagem" para guardar na Galeria!');
            return;
          } catch (e: any) {
            if (e?.name === 'AbortError') return;
          }
        }
        const blobUrl = URL.createObjectURL(blob);
        window.open(blobUrl, '_blank');
        setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
      }, 'image/png');
      return;
    }

    const link = document.createElement('a');
    link.download = fileName;
    link.href = previewUrl;
    link.click();
    toast.success('Ficha esportiva baixada com sucesso!');
  };

  // Compartilhar Nativo via Web Share API ou Fallback
  const handleShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.toBlob(async (blob) => {
      if (!blob) {
        handleDownload();
        return;
      }

      const file = new File([blob], `ficha-lenda-${displayName.toLowerCase().replace(/\s+/g, '-')}.png`, { type: 'image/png' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            title: `Ficha Oficial - ${displayName} | FutLendas`,
            text: `Confira minha Ficha Oficial no Vestiário do FutLendas! OVR ${overall} • ${totais.gols} Gols marcados.`,
            files: [file],
          });
          toast.success('Compartilhado com sucesso!');
        } catch (e: any) {
          if (e.name !== 'AbortError') {
            handleDownload();
          }
        }
      } else {
        // Fallback elegante: faz download do arquivo e copia legenda
        handleDownload();
        const legenda = `🔥 Minha Ficha Oficial no FutLendas: ${displayName} #${jerseyNumber} (OVR ${overall})! Cada partida conta pra história. Acesse futlendas.com.br`;
        const copied = await copyToClipboard(legenda);
        if (copied) {
          toast.info('Ficha baixada e legenda copiada para a área de transferência!');
        } else {
          toast.success('Ficha salva no seu dispositivo!');
        }
      }
    }, 'image/png');
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[1200] flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-[#080B12]/85 backdrop-blur-md"
        />

        {/* Modal Dialog */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative w-full max-w-lg rounded-3xl bg-[#0E1522] border border-[#273244] shadow-2xl p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] z-10 overflow-hidden max-h-[92dvh] flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[#273244]/80">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#FF087F]/15 border border-[#FF087F]/40 flex items-center justify-center text-[#FF087F]">
                <Share2 size={16} />
              </div>
              <div>
                <h3 className="font-sport text-lg sm:text-xl font-black uppercase text-white leading-none">
                  COMPARTILHAR CARD (9:16)
                </h3>
                <p className="text-[11px] text-[#9AA7B8] font-sans">
                  Ficha colecionável em 1080 × 1920 para Stories e WhatsApp
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-[#9AA7B8] hover:text-white hover:bg-[#1C2635] transition-colors"
            >
              <X size={18} />
            </button>
          </div>

          {/* Canvas Invisível para renderização em 1080x1920 */}
          <canvas ref={canvasRef} className="hidden" />

          {/* Prévia da Ficha Colecionável */}
          <div className="flex-1 flex flex-col items-center justify-center py-4 overflow-y-auto ios-scroll min-h-[300px] sm:min-h-[360px]">
            {isGenerating ? (
              <div className="flex flex-col items-center justify-center gap-3 text-[#9AA7B8]">
                <Loader2 size={36} className="animate-spin text-[#FF087F]" />
                <span className="font-sport text-xs uppercase tracking-wider">
                  Gerando Ficha com seu Brasão...
                </span>
              </div>
            ) : previewUrl ? (
              <div className="relative group max-h-[50dvh] flex items-center justify-center">
                <img
                  src={previewUrl}
                  alt="Prévia da Ficha"
                  className="max-h-[50dvh] w-auto rounded-2xl shadow-2xl border border-white/10 object-contain"
                />
              </div>
            ) : (
              <div className="text-center text-red-400 text-xs">
                Erro ao processar imagem para compartilhamento.
              </div>
            )}
          </div>

          {/* Botões de Ação */}
          <div className="pt-3 border-t border-[#273244]/80 flex flex-col sm:flex-row items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={handleDownload}
              disabled={isGenerating || !previewUrl}
              className="w-full sm:flex-1 bg-[#1C2635] hover:bg-[#253245] text-white border-[#273244] font-sport uppercase text-xs h-11 rounded-xl"
            >
              <Download size={15} className="mr-2 text-[#38BDF8]" /> Baixar Imagem (PNG)
            </Button>

            <Button
              type="button"
              onClick={handleShare}
              disabled={isGenerating || !previewUrl}
              className="w-full sm:flex-1 bg-gradient-to-r from-[#FF087F] via-[#FF2692] to-[#E0066F] hover:opacity-90 text-white font-sport font-black uppercase text-xs tracking-wider h-11 rounded-xl shadow-lg shadow-[#FF087F]/20"
            >
              <Share2 size={15} className="mr-2" /> Compartilhar
            </Button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
