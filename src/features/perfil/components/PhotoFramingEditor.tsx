// Arquivo: src/features/perfil/components/PhotoFramingEditor.tsx
// Editor Oficial de Fotografia, Remoção de Fundo Local e Enquadramento do Card — FutLendas

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, Upload, Sparkles, Move, ZoomIn, ZoomOut, RotateCcw, 
  Check, ArrowLeft, Loader2, Image as ImageIcon, ShieldAlert,
  Sliders, Eye, SlidersHorizontal
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { BrasaoModel } from '../config/brasoesCatalog';
import { cn } from '@/lib/utils';

export interface PhotoFramingResult {
  photoFile?: File | null;
  photoUrl: string;
  scale: number;
  offsetX: number;
  offsetY: number;
  fundoRemovido: boolean;
  recortadaBlob?: Blob | null;
  recortadaUrl?: string | null;
}

// Detecção rápida de transparência no cliente (evita download de IA quando a imagem já é PNG transparente)
export const checkImageTransparency = (src: string | File | Blob): Promise<boolean> => {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      const objectUrl = typeof src === 'string' ? src : URL.createObjectURL(src);
      if (typeof src === 'string' && (src.startsWith('http://') || src.startsWith('https://'))) {
        img.crossOrigin = 'anonymous';
      }

      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const w = Math.min(img.naturalWidth || 100, 100);
          const h = Math.min(img.naturalHeight || 100, 100);
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) {
            if (typeof src !== 'string') URL.revokeObjectURL(objectUrl);
            resolve(false);
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          const data = ctx.getImageData(0, 0, w, h).data;
          let transparentPixels = 0;
          const total = w * h;
          for (let i = 3; i < data.length; i += 4) {
            if (data[i] < 210) {
              transparentPixels++;
              if (transparentPixels > total * 0.02) {
                if (typeof src !== 'string') URL.revokeObjectURL(objectUrl);
                resolve(true);
                return;
              }
            }
          }
        } catch {
          /* falha CORS ou canvas */
        }
        if (typeof src !== 'string') URL.revokeObjectURL(objectUrl);
        resolve(false);
      };

      img.onerror = () => {
        if (typeof src !== 'string') URL.revokeObjectURL(objectUrl);
        resolve(false);
      };

      img.src = objectUrl;
    } catch {
      resolve(false);
    }
  });
};

/**
 * Garante que o construtor do Google MediaPipe SelfieSegmentation está carregado e disponível.
 * Suporta importação ESM, CommonJS, e injeção direta do script do CDN jsDelivr com fallback para window.SelfieSegmentation.
 */
const getSelfieSegmentationClass = async (): Promise<any> => {
  if (typeof window !== 'undefined' && (window as any).SelfieSegmentation) {
    return (window as any).SelfieSegmentation;
  }

  // Tenta import dinâmico primeiro
  try {
    const mpModule: any = await import('@mediapipe/selfie_segmentation');
    const directClass = mpModule?.SelfieSegmentation || mpModule?.default?.SelfieSegmentation || mpModule?.default;
    if (typeof directClass === 'function') {
      return directClass;
    }
    if (typeof window !== 'undefined' && (window as any).SelfieSegmentation) {
      return (window as any).SelfieSegmentation;
    }
  } catch (impErr) {
    console.warn('Import dinâmico falhou, tentando script CDN:', impErr);
  }

  // Fallback garantido: injeta tag <script> do CDN oficial
  return new Promise((resolve, reject) => {
    if (typeof window !== 'undefined' && (window as any).SelfieSegmentation) {
      resolve((window as any).SelfieSegmentation);
      return;
    }

    const scriptSrc = 'https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/selfie_segmentation.js';
    const existing = document.querySelector(`script[src="${scriptSrc}"]`) as HTMLScriptElement | null;
    if (existing) {
      if ((window as any).SelfieSegmentation) {
        resolve((window as any).SelfieSegmentation);
      } else {
        existing.addEventListener('load', () => resolve((window as any).SelfieSegmentation));
        existing.addEventListener('error', reject);
      }
      return;
    }

    const script = document.createElement('script');
    script.src = scriptSrc;
    script.crossOrigin = 'anonymous';
    script.onload = () => {
      if ((window as any).SelfieSegmentation) {
        resolve((window as any).SelfieSegmentation);
      } else {
        reject(new Error('Construtor SelfieSegmentation não encontrado após carregamento do script'));
      }
    };
    script.onerror = () => reject(new Error('Falha ao baixar script do MediaPipe'));
    document.head.appendChild(script);
  });
};

/**
 * Remoção de fundo profissional via Google MediaPipe Selfie Segmentation.
 * Utiliza rede neural convolucional para identificar com máxima precisão a silhueta do atleta
 * (cabeça, cabelo, rosto, ombros, roupas e acessórios), preservando 100% dos detalhes do corpo
 * e removendo completamente o cenário de fundo com anti-aliasing suave.
 */
export const removeBackgroundMediaPipe = async (
  src: string | File | Blob,
  onProgress?: (pct: number, msg: string) => void
): Promise<{ blob: Blob; url: string }> => {
  onProgress?.(15, 'Carregando inteligência de segmentação de atleta...');
  const SelfieSegmentationClass = await getSelfieSegmentationClass();

  return new Promise((resolve, reject) => {
    let segmenterInstance: any = null;
    let objectUrl: string | null = null;
    let timeoutId: any = null;

    try {
      const img = new Image();
      objectUrl = typeof src === 'string' ? src : URL.createObjectURL(src);
      // Evita definir crossOrigin para blobs locais para não provocar SecurityError em canvas/toBlob
      if (!objectUrl.startsWith('blob:') && !objectUrl.startsWith('data:')) {
        img.crossOrigin = 'anonymous';
      }

      img.onload = async () => {
        try {
          onProgress?.(35, 'Identificando atleta e isolando silhueta...');

          // Utiliza o CDN oficial garantido do jsDelivr com suporte universal a MIME application/wasm
          segmenterInstance = new SelfieSegmentationClass({
            locateFile: (file: string) => {
              return `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`;
            },
          });

          segmenterInstance.setOptions({
            modelSelection: 1, // Modelo 1: Alta precisão para enquadramento completo (busto, corpo e roupas)
            selfieMode: false,
          });

          timeoutId = setTimeout(() => {
            try { segmenterInstance?.close(); } catch {}
            reject(new Error('Tempo limite excedido na segmentação'));
          }, 30000);

          segmenterInstance.onResults((results: any) => {
            clearTimeout(timeoutId);
            try {
              onProgress?.(80, 'Refinando transparência e preservando roupas...');
              const w = img.naturalWidth || img.width;
              const h = img.naturalHeight || img.height;
              const canvas = document.createElement('canvas');
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext('2d');

              if (!ctx) {
                reject(new Error('Canvas 2D indisponível'));
                return;
              }

              // 1. Desenha a foto original integral do atleta (sem corrosão em roupas escuras)
              ctx.drawImage(img, 0, 0, w, h);

              // 2. Aplica a máscara suave de segmentação do MediaPipe com destination-in
              ctx.globalCompositeOperation = 'destination-in';
              ctx.drawImage(results.segmentationMask, 0, 0, w, h);

              // 3. Converte para PNG transparente de alta definição
              canvas.toBlob((blob) => {
                if (blob) {
                  const url = URL.createObjectURL(blob);
                  onProgress?.(100, 'Atleta recortado com perfeição!');
                  resolve({ blob, url });
                } else {
                  reject(new Error('Falha ao exportar PNG transparente'));
                }
              }, 'image/png');

              try { segmenterInstance?.close(); } catch {}
            } catch (err) {
              reject(err);
            }
          });

          await segmenterInstance.send({ image: img });
        } catch (segErr) {
          clearTimeout(timeoutId);
          reject(segErr);
        } finally {
          if (typeof src !== 'string' && objectUrl) URL.revokeObjectURL(objectUrl);
        }
      };

      img.onerror = () => {
        clearTimeout(timeoutId);
        if (typeof src !== 'string' && objectUrl) URL.revokeObjectURL(objectUrl);
        reject(new Error('Falha ao carregar a imagem para recorte'));
      };

      img.src = objectUrl;
    } catch (err) {
      clearTimeout(timeoutId);
      reject(err);
    }
  });
};

interface PhotoFramingEditorProps {
  isOpen: boolean;
  onClose: () => void;
  brasao: BrasaoModel;
  currentPhotoUrl?: string | null;
  initialScale?: number;
  initialOffsetX?: number;
  initialOffsetY?: number;
  initialFundoRemovido?: boolean;
  initialRecortadaUrl?: string | null;
  onConfirm: (result: PhotoFramingResult) => void;
}

type EditorStep = 'choice' | 'removing' | 'framing';

export const PhotoFramingEditor: React.FC<PhotoFramingEditorProps> = ({
  isOpen,
  onClose,
  brasao,
  currentPhotoUrl,
  initialScale = 1.0,
  initialOffsetX = 0,
  initialOffsetY = 0,
  initialFundoRemovido = false,
  initialRecortadaUrl = null,
  onConfirm,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const frameContainerRef = useRef<HTMLDivElement | null>(null);

  // Estados da Foto
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [originalPhotoUrl, setOriginalPhotoUrl] = useState<string>(currentPhotoUrl || '');
  const [recortadaPhotoUrl, setRecortadaPhotoUrl] = useState<string | null>(initialRecortadaUrl);
  const [recortadaBlob, setRecortadaBlob] = useState<Blob | null>(null);
  const [fundoRemovido, setFundoRemovido] = useState<boolean>(initialFundoRemovido && !!initialRecortadaUrl);

  // Estados de Transformação
  const [scale, setScale] = useState<number>(initialScale);
  const [offsetX, setOffsetX] = useState<number>(initialOffsetX);
  const [offsetY, setOffsetY] = useState<number>(initialOffsetY);

  // Estados de Fluxo & Processamento
  const [step, setStep] = useState<EditorStep>(currentPhotoUrl ? 'framing' : 'choice');
  const [removeProgress, setRemoveProgress] = useState<number>(0);
  const [removeMessage, setRemoveMessage] = useState<string>('Preparando sua foto...');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const cancelProcessingRef = useRef<boolean>(false);

  // Estados de Arraste (Mouse e Touch)
  const isDraggingRef = useRef<boolean>(false);
  const dragStartRef = useRef<{ x: number; y: number; startOffsetX: number; startOffsetY: number }>({
    x: 0,
    y: 0,
    startOffsetX: 0,
    startOffsetY: 0,
  });

  // Estados de Pinça (Touch Mobile)
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef<number>(1);

  // Inicializar estados ao abrir
  useEffect(() => {
    if (isOpen) {
      setOriginalPhotoUrl(currentPhotoUrl || '');
      // Considera recorte pré-existente se houver uma URL recortada salva
      const hasCutout = Boolean(initialRecortadaUrl);
      const isCutoutActive = Boolean(initialFundoRemovido && hasCutout);
      setRecortadaPhotoUrl(hasCutout ? initialRecortadaUrl : null);
      setRecortadaBlob(null);
      setFundoRemovido(isCutoutActive);
      setScale(initialScale);
      setOffsetX(initialOffsetX);
      setOffsetY(initialOffsetY);
      setStep(currentPhotoUrl ? 'framing' : 'choice');
      cancelProcessingRef.current = false;

      // Se há foto e ainda não temos recorte separado, checa se ela já é naturalmente um PNG/WEBP transparente
      if (currentPhotoUrl && !hasCutout) {
        checkImageTransparency(currentPhotoUrl).then((isTransparent) => {
          if (isTransparent) {
            setFundoRemovido(true);
            setRecortadaPhotoUrl(currentPhotoUrl);
          } else {
            setFundoRemovido(false);
            setRecortadaPhotoUrl(null);
          }
        });
      }
    }
  }, [isOpen, currentPhotoUrl, initialScale, initialOffsetX, initialOffsetY, initialRecortadaUrl, initialFundoRemovido]);

  // Foto Ativa a ser exibida no enquadrador:
  // Se o modo fundoRemovido estiver ativo E existir uma foto recortada válida, exibe a recortada; senão exibe a original
  const activeDisplayUrl = (fundoRemovido && recortadaPhotoUrl)
    ? recortadaPhotoUrl
    : originalPhotoUrl;

  // 1. Manipulação da seleção de imagem pelo usuário
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Formato de arquivo inválido. Escolha uma imagem PNG, JPG ou WEBP.');
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      toast.error('A imagem excede o limite máximo de 15MB.');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setSelectedFile(file);
    setOriginalPhotoUrl(objectUrl);
    setScale(1.0);
    setOffsetX(0);
    setOffsetY(0);

    // Auto-detecção de transparência: se a imagem já for um PNG/WEBP recortado, vai direto para o enquadramento
    checkImageTransparency(file).then((isTransparent) => {
      if (isTransparent) {
        setRecortadaPhotoUrl(objectUrl);
        setRecortadaBlob(file);
        setFundoRemovido(true);
        setStep('framing');
        toast.success('Imagem com fundo transparente identificada! Atleta posicionado sobre o brasão.');
      } else {
        setRecortadaPhotoUrl(null);
        setRecortadaBlob(null);
        setFundoRemovido(false);
        setStep('choice');
      }
    });
  };

  // 2. Remoção de Fundo Local Profissional via Google MediaPipe
  const handleRemoveBackground = async () => {
    if (!selectedFile && !originalPhotoUrl) {
      toast.error('Nenhuma imagem disponível para recorte.');
      return;
    }

    // Se a imagem já possui transparência, ativa o modo recorte imediatamente sem reprocessar
    const isAlreadyTransparent = await checkImageTransparency(selectedFile || originalPhotoUrl);
    if (isAlreadyTransparent) {
      setRecortadaPhotoUrl(originalPhotoUrl);
      setFundoRemovido(true);
      setStep('framing');
      toast.success('Esta foto já possui fundo transparente! Atleta posicionado sobre o brasão.');
      return;
    }

    setStep('removing');
    setIsProcessing(true);
    setRemoveProgress(10);
    setRemoveMessage('Iniciando inteligência de recorte...');
    cancelProcessingRef.current = false;

    try {
      let blobToProcess: Blob;
      if (selectedFile) {
        blobToProcess = selectedFile;
      } else {
        const isRemoteUrl = originalPhotoUrl.startsWith('http://') || originalPhotoUrl.startsWith('https://');
        if (isRemoteUrl) {
          // URLs remotas (como AWS S3) sofrem bloqueio de CORS no navegador.
          // Baixamos via proxy_foto.php para contornar qualquer restrição com 100% de sucesso.
          try {
            const pRes = await fetch(`/proxy_foto.php?url=${encodeURIComponent(originalPhotoUrl)}`);
            if (!pRes.ok) throw new Error('Proxy status: ' + pRes.status);
            blobToProcess = await pRes.blob();
          } catch {
            try {
              const apiProxyRes = await fetch(`/api/proxy/foto?url=${encodeURIComponent(originalPhotoUrl)}`);
              if (!apiProxyRes.ok) throw new Error('Api proxy status: ' + apiProxyRes.status);
              blobToProcess = await apiProxyRes.blob();
            } catch {
              const directRes = await fetch(originalPhotoUrl);
              if (!directRes.ok) throw new Error('Direct fetch status: ' + directRes.status);
              blobToProcess = await directRes.blob();
            }
          }
        } else {
          const directRes = await fetch(originalPhotoUrl);
          if (!directRes.ok) throw new Error('Direct fetch status: ' + directRes.status);
          blobToProcess = await directRes.blob();
        }
      }

      if (cancelProcessingRef.current) return;

      const result = await removeBackgroundMediaPipe(blobToProcess, (pct, msg) => {
        if (cancelProcessingRef.current) return;
        setRemoveProgress(pct);
        setRemoveMessage(msg);
      });

      if (cancelProcessingRef.current) return;

      setRecortadaBlob(result.blob);
      setRecortadaPhotoUrl(result.url);
      setFundoRemovido(true);
      setRemoveProgress(100);
      setRemoveMessage('Atleta recortado com perfeição!');

      toast.success('Fundo removido com sucesso!');
      setStep('framing');
    } catch (err: any) {
      console.error('Falha no recorte automático por IA:', err);
      setFundoRemovido(false);
      setRecortadaPhotoUrl(null);
      setRecortadaBlob(null);
      setStep('framing');
      toast.error('Não foi possível remover o fundo automaticamente. Você pode continuar com a fotografia original.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Cancelar processamento
  const handleCancelProcessing = () => {
    cancelProcessingRef.current = true;
    setIsProcessing(false);
    setFundoRemovido(false);
    setStep('framing');
    toast.info('Remoção de fundo cancelada. Fotografia original mantida.');
  };

  // 3. Controles de Enquadramento
  const handleCenter = () => {
    setOffsetX(0);
    setOffsetY(0);
  };

  const handleReset = () => {
    setScale(1.0);
    setOffsetX(0);
    setOffsetY(0);
  };

  // 4. Arraste com Mouse (Desktop)
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    isDraggingRef.current = true;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      startOffsetX: offsetX,
      startOffsetY: offsetY,
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current || !frameContainerRef.current) return;
    const rect = frameContainerRef.current.getBoundingClientRect();
    const deltaX = ((e.clientX - dragStartRef.current.x) / rect.width) * 100;
    const deltaY = ((e.clientY - dragStartRef.current.y) / rect.height) * 100;

    // Limites de deslocamento normalizados (-80% a +80%)
    const newX = Math.max(-80, Math.min(80, dragStartRef.current.startOffsetX + deltaX));
    const newY = Math.max(-80, Math.min(80, dragStartRef.current.startOffsetY + deltaY));

    setOffsetX(Number(newX.toFixed(1)));
    setOffsetY(Number(newY.toFixed(1)));
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  // 5. Arraste e Pinça com Toque (Mobile)
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      isDraggingRef.current = true;
      dragStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        startOffsetX: offsetX,
        startOffsetY: offsetY,
      };
      pinchStartDistRef.current = null;
    } else if (e.touches.length === 2) {
      isDraggingRef.current = false;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDistRef.current = Math.hypot(dx, dy);
      pinchStartScaleRef.current = scale;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 1 && isDraggingRef.current && frameContainerRef.current) {
      const rect = frameContainerRef.current.getBoundingClientRect();
      const deltaX = ((e.touches[0].clientX - dragStartRef.current.x) / rect.width) * 100;
      const deltaY = ((e.touches[0].clientY - dragStartRef.current.y) / rect.height) * 100;

      const newX = Math.max(-80, Math.min(80, dragStartRef.current.startOffsetX + deltaX));
      const newY = Math.max(-80, Math.min(80, dragStartRef.current.startOffsetY + deltaY));

      setOffsetX(Number(newX.toFixed(1)));
      setOffsetY(Number(newY.toFixed(1)));
    } else if (e.touches.length === 2 && pinchStartDistRef.current !== null) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const currentDist = Math.hypot(dx, dy);
      const ratio = currentDist / pinchStartDistRef.current;
      const newScale = Math.max(0.5, Math.min(3.0, pinchStartScaleRef.current * ratio));
      setScale(Number(newScale.toFixed(2)));
    }
  };

  const handleTouchEnd = () => {
    isDraggingRef.current = false;
    pinchStartDistRef.current = null;
  };

  // Zoom pelo scroll do mouse
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = -e.deltaY * 0.001;
    setScale((prev) => Math.max(0.5, Math.min(3.0, Number((prev + delta).toFixed(2)))));
  };

  // 6. Confirmação do Enquadramento
  const handleConfirmFraming = () => {
    if (!activeDisplayUrl) {
      toast.error('Nenhuma imagem disponível.');
      return;
    }

    onConfirm({
      photoFile: selectedFile,
      photoUrl: originalPhotoUrl,
      scale,
      offsetX,
      offsetY,
      fundoRemovido: Boolean(fundoRemovido && recortadaPhotoUrl),
      recortadaBlob,
      recortadaUrl: (fundoRemovido && recortadaPhotoUrl) ? recortadaPhotoUrl : null,
    });

    onClose();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[1200] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
        {/* Backdrop Escuro */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-[#060910]/95 backdrop-blur-2xl"
        />

        {/* Modal Principal do Editor */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative w-full max-w-4xl rounded-3xl bg-[#0D131F] border border-[#273244] shadow-[0_0_60px_rgba(0,0,0,0.9)] z-10 overflow-hidden max-h-[96vh] flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 sm:p-5 border-b border-[#273244]/80 bg-[#111722]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#FF087F] to-[#E0066F] flex items-center justify-center text-white shadow-lg shadow-[#FF087F]/30">
                <SlidersHorizontal size={20} />
              </div>
              <div>
                <h3 className="font-sport text-lg sm:text-xl font-black uppercase text-white tracking-wide leading-none">
                  EDITOR DE ENQUADRAMENTO DA FOTO
                </h3>
                <p className="text-xs text-[#9AA7B8] font-sans mt-0.5">
                  Posicione e dimensione seu atleta dentro da moldura oficial do brasão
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

          {/* Input oculto de upload */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png, image/jpeg, image/webp"
            className="hidden"
            onChange={handleFileChange}
          />

          {/* Conteúdo Dinâmico por Etapa */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 custom-scrollbar">
            
            {/* ── ETAPA 1: ESCOLHA DE FUNDO (ORIGINAL VS REMOVER) ── */}
            {step === 'choice' && (
              <div className="max-w-xl mx-auto py-6 space-y-6 text-center">
                <div className="relative w-48 h-60 mx-auto rounded-2xl overflow-hidden border-2 border-[#273244] shadow-2xl bg-[#080B12]">
                  {originalPhotoUrl ? (
                    <img
                      src={originalPhotoUrl}
                      alt="Foto selecionada"
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-[#9AA7B8]">
                      <ImageIcon size={48} className="text-[#FF087F]/40 mb-2" />
                      <span className="font-sport text-xs uppercase">Nenhuma foto selecionada</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <h4 className="font-sport text-xl font-black uppercase text-white">
                    Como deseja utilizar sua fotografia?
                  </h4>
                  <p className="text-xs text-[#9AA7B8] max-w-md mx-auto leading-relaxed">
                    Você pode manter o cenário original da foto ou remover o fundo automaticamente no navegador para integrar o jogador à arte do brasão.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  {/* Opção A: Manter Fundo Original */}
                  <button
                    type="button"
                    onClick={() => {
                      setFundoRemovido(false);
                      setStep('framing');
                    }}
                    className="p-4 rounded-2xl bg-[#111722] border-2 border-[#273244] hover:border-white/40 hover:bg-[#161F2E] transition-all flex flex-col items-center text-center group"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-[#1C2635] flex items-center justify-center text-slate-300 group-hover:text-white mb-3">
                      <ImageIcon size={22} />
                    </div>
                    <span className="font-sport font-black uppercase text-sm text-white">
                      MANTER FUNDO ORIGINAL
                    </span>
                    <span className="text-[11px] text-[#9AA7B8] mt-1 leading-snug">
                      Preserva todo o cenário e ambiente da sua foto original
                    </span>
                  </button>

                  {/* Opção B: Remover Fundo Automaticamente */}
                  <button
                    type="button"
                    onClick={handleRemoveBackground}
                    className="p-4 rounded-2xl bg-gradient-to-b from-[#1C162E] to-[#111722] border-2 border-[#FF087F]/40 hover:border-[#FF087F] hover:shadow-[0_0_25px_rgba(255,8,127,0.3)] transition-all flex flex-col items-center text-center group"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-[#FF087F]/20 border border-[#FF087F]/40 flex items-center justify-center text-[#FF087F] mb-3">
                      <Sparkles size={22} />
                    </div>
                    <span className="font-sport font-black uppercase text-sm text-white">
                      REMOVER FUNDO
                    </span>
                    <span className="text-[11px] text-[#FF087F]/90 mt-1 leading-snug">
                      Isola o atleta em PNG transparente dentro do seu navegador
                    </span>
                  </button>
                </div>

                <div className="pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-5 h-10 rounded-xl bg-[#1C2635] text-slate-300 hover:text-white border-[#273244] font-sport uppercase text-xs"
                  >
                    <Upload size={14} className="mr-2" /> Escolher Outra Imagem
                  </Button>
                </div>
              </div>
            )}

            {/* ── ETAPA 2: PROCESSANDO REMOÇÃO DE FUNDO ── */}
            {step === 'removing' && (
              <div className="max-w-md mx-auto py-12 space-y-6 text-center">
                <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-4 border-[#FF087F]/20 animate-ping" />
                  <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-[#FF087F] to-[#A3FF12] flex items-center justify-center text-white shadow-lg shadow-[#FF087F]/40">
                    <Sparkles size={28} className="animate-spin" />
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="font-sport text-xl font-black uppercase text-white">
                    Preparando sua foto
                  </h4>
                  <p className="text-xs text-[#9AA7B8]">
                    {removeMessage}
                  </p>
                </div>

                {/* Barra de Progresso */}
                <div className="space-y-1.5 max-w-xs mx-auto">
                  <div className="w-full h-3 rounded-full bg-[#1C2635] overflow-hidden p-0.5 border border-white/10">
                    <div 
                      className="h-full rounded-full bg-gradient-to-r from-[#FF087F] to-[#A3FF12] transition-all duration-300"
                      style={{ width: `${removeProgress}%` }}
                    />
                  </div>
                  <span className="font-sport font-bold text-xs text-[#A3FF12]">
                    {removeProgress}%
                  </span>
                </div>

                <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                  O processamento é realizado de forma 100% segura e privada diretamente no seu dispositivo.
                </p>

                <div className="pt-2">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={handleCancelProcessing}
                    className="text-slate-400 hover:text-white text-xs font-sport uppercase"
                  >
                    Cancelar Processamento
                  </Button>
                </div>
              </div>
            )}

            {/* ── ETAPA 3: EDITOR DE ENQUADRAMENTO VISUAL INTERATIVO ── */}
            {step === 'framing' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                
                {/* ── COLUNA ESQUERDA: CANVAS/VIEWPORT DO BRASÃO E FOTO ── */}
                <div className="lg:col-span-7 flex flex-col items-center justify-center">
                  
                  {/* Container da Moldura do Brasão com Área Interativa */}
                  <div 
                    ref={frameContainerRef}
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={handleMouseUp}
                    onTouchStart={handleTouchStart}
                    onTouchMove={handleTouchMove}
                    onTouchEnd={handleTouchEnd}
                    onWheel={handleWheel}
                    style={{ touchAction: 'none' }}
                    className="relative w-64 h-84 sm:w-72 sm:h-96 md:w-80 md:h-[420px] rounded-3xl cursor-grab active:cursor-grabbing select-none flex items-center justify-center overflow-hidden border border-white/10 shadow-2xl bg-[#080B12]"
                  >
                    {/* Camada 1: Arte-Base do Brasão Selecionado */}
                    <img
                      src={brasao.assetUrl}
                      alt={brasao.nome}
                      className="absolute inset-0 w-full h-full object-contain pointer-events-none drop-shadow-[0_15px_30px_rgba(0,0,0,0.9)] z-0"
                    />

                    {/* Camada 2: Fotografia do Atleta Diretamente Sobreposta ao Brasão (sem quadrado de fundo) */}
                    <div className="absolute inset-0 rounded-3xl overflow-hidden z-10 flex items-center justify-center pointer-events-none">
                      {activeDisplayUrl ? (
                        <div
                          className="w-full h-full flex items-center justify-center pointer-events-none"
                          style={{
                            transform: `translate(${offsetX}%, ${offsetY}%) scale(${scale})`,
                            transformOrigin: 'center center',
                            transition: isDraggingRef.current ? 'none' : 'transform 0.1s ease-out',
                          }}
                        >
                          <img
                            src={activeDisplayUrl}
                            alt="Atleta"
                            className="w-full h-full pointer-events-none object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.85)]"
                          />
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center text-[#9AA7B8]">
                          <ImageIcon size={32} className="text-[#FF087F]/40 mb-1" />
                          <span className="text-[10px] font-sport uppercase">Sem Foto</span>
                        </div>
                      )}
                    </div>

                    {/* Guia Visual de Arraste sobreposta */}
                    <div className="absolute bottom-3 inset-x-4 z-20 pointer-events-none flex justify-center">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/75 border border-white/15 text-[10px] font-sport font-black uppercase text-white/90 backdrop-blur-md shadow-lg">
                        <Move size={11} className="text-[#A3FF12]" /> Arraste para mover • Scroll para zoom
                      </span>
                    </div>
                  </div>

                  {/* Estado da Foto (Original vs Removido) */}
                  <div className="mt-3 flex items-center gap-2">
                    <span className={cn(
                      "px-2.5 py-0.5 rounded-full text-[10px] font-sport font-black uppercase tracking-wider border",
                      (fundoRemovido && recortadaPhotoUrl)
                        ? "bg-[#A3FF12]/15 border-[#A3FF12]/40 text-[#A3FF12]"
                        : "bg-slate-400/15 border-slate-400/40 text-slate-300"
                    )}>
                      {(fundoRemovido && recortadaPhotoUrl) ? '✨ Fundo Removido (PNG Transparente)' : '🖼️ Foto com Fundo Original'}
                    </span>

                    {recortadaPhotoUrl && (
                      <button
                        type="button"
                        onClick={() => setFundoRemovido((prev) => !prev)}
                        className="text-[11px] text-[#FF087F] hover:underline font-sport uppercase font-bold"
                      >
                        {fundoRemovido ? 'Alternar p/ Original' : 'Alternar p/ Recortada'}
                      </button>
                    )}
                  </div>
                </div>

                {/* ── COLUNA DIREITA: PAINEL DE CONTROLES VISUAIS ── */}
                <div className="lg:col-span-5 space-y-5 bg-[#090D15] p-5 sm:p-6 rounded-3xl border border-[#273244]/80">
                  
                  {/* Controle de Zoom */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="font-sport font-black uppercase text-xs tracking-wider text-slate-300 flex items-center gap-1.5">
                        <ZoomIn size={14} className="text-[#FF087F]" /> Nível de Zoom
                      </label>
                      <span className="font-sport font-black text-xs text-[#A3FF12]">
                        {Math.round(scale * 100)}%
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setScale((s) => Math.max(0.5, Number((s - 0.1).toFixed(2))))}
                        className="p-2 rounded-xl bg-[#1C2635] text-slate-300 hover:text-white border border-[#273244] transition-colors"
                        aria-label="Diminuir zoom"
                      >
                        <ZoomOut size={16} />
                      </button>

                      <input
                        type="range"
                        min="0.5"
                        max="3.0"
                        step="0.05"
                        value={scale}
                        onChange={(e) => setScale(parseFloat(e.target.value))}
                        className="flex-1 accent-[#FF087F] h-2 bg-[#1C2635] rounded-lg cursor-pointer"
                      />

                      <button
                        type="button"
                        onClick={() => setScale((s) => Math.min(3.0, Number((s + 0.1).toFixed(2))))}
                        className="p-2 rounded-xl bg-[#1C2635] text-slate-300 hover:text-white border border-[#273244] transition-colors"
                        aria-label="Aumentar zoom"
                      >
                        <ZoomIn size={16} />
                      </button>
                    </div>
                  </div>

                  {/* Coordenadas e Posição Atual */}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="p-3 rounded-2xl bg-[#111722] border border-[#273244]/80 text-center">
                      <span className="text-[10px] text-[#9AA7B8] font-sport uppercase block">
                        Deslocamento X
                      </span>
                      <span className="font-sport font-black text-sm text-white">
                        {offsetX > 0 ? `+${offsetX}%` : `${offsetX}%`}
                      </span>
                    </div>

                    <div className="p-3 rounded-2xl bg-[#111722] border border-[#273244]/80 text-center">
                      <span className="text-[10px] text-[#9AA7B8] font-sport uppercase block">
                        Deslocamento Y
                      </span>
                      <span className="font-sport font-black text-sm text-white">
                        {offsetY > 0 ? `+${offsetY}%` : `${offsetY}%`}
                      </span>
                    </div>
                  </div>

                  {/* Ações de Alinhamento */}
                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleCenter}
                      className="flex-1 h-10 rounded-xl bg-[#1C2635] text-slate-300 hover:text-white border-[#273244] font-sport uppercase text-xs"
                    >
                      <Move size={14} className="mr-1.5" /> Centralizar
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleReset}
                      className="flex-1 h-10 rounded-xl bg-[#1C2635] text-slate-300 hover:text-white border-[#273244] font-sport uppercase text-xs"
                    >
                      <RotateCcw size={14} className="mr-1.5" /> Restaurar
                    </Button>
                  </div>

                  {/* Alternância Rápida de Modo Transparência / Atleta Isolado */}
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-[#111722] border border-[#273244]/80">
                    <div className="flex flex-col">
                      <span className="font-sport font-black uppercase text-xs text-white">
                        Atleta Isolado (Sem Quadrado)
                      </span>
                      <span className="text-[10px] text-[#9AA7B8]">
                        {(fundoRemovido && recortadaPhotoUrl) ? 'Silhueta pura do atleta sobre o brasão' : 'Foto original com cenário/quadrado'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!fundoRemovido) {
                          if (!recortadaPhotoUrl) {
                            await handleRemoveBackground();
                          } else {
                            setFundoRemovido(true);
                            toast.success('Atleta isolado sobre o brasão!');
                          }
                        } else {
                          setFundoRemovido(false);
                          toast.info('Modo fotografia original ativado.');
                        }
                      }}
                      className={cn(
                        "px-3 py-1.5 rounded-xl font-sport font-black uppercase text-xs transition-all",
                        (fundoRemovido && recortadaPhotoUrl)
                          ? "bg-[#A3FF12] text-black shadow-md shadow-[#A3FF12]/20"
                          : "bg-[#1C2635] text-slate-300 hover:text-white border border-[#273244]"
                      )}
                    >
                      {(fundoRemovido && recortadaPhotoUrl) ? '✨ Isolado' : '🖼️ Original'}
                    </button>
                  </div>

                  {/* Botões de Troca de Foto ou Remoção */}
                  <div className="pt-2 border-t border-[#273244]/80 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full py-2.5 px-3 rounded-xl bg-[#1C2635] hover:bg-[#253245] border border-[#273244] text-xs font-sport uppercase text-slate-300 hover:text-white flex items-center justify-center gap-2 transition-colors"
                    >
                      <Upload size={14} /> Selecionar Outra Fotografia
                    </button>

                    <button
                      type="button"
                      onClick={handleRemoveBackground}
                      disabled={isProcessing}
                      className={cn(
                        "w-full py-2.5 px-3 rounded-xl border text-xs font-sport font-black uppercase flex items-center justify-center gap-2 transition-all shadow-md",
                        (fundoRemovido && recortadaPhotoUrl)
                          ? "bg-[#1C2635] hover:bg-[#253245] border-[#A3FF12]/50 text-[#A3FF12]"
                          : "bg-gradient-to-r from-[#FF087F] to-[#E0066F] hover:opacity-90 border-[#FF087F] text-white shadow-[#FF087F]/20"
                      )}
                    >
                      <Sparkles size={14} className={(fundoRemovido && recortadaPhotoUrl) ? "text-[#A3FF12]" : "text-white"} />
                      {(fundoRemovido && recortadaPhotoUrl) ? 'Refazer Recorte por IA' : 'Remover Fundo por IA'}
                    </button>
                  </div>

                  {/* Botão de Confirmação Final do Enquadramento */}
                  <div className="pt-3">
                    <Button
                      type="button"
                      onClick={handleConfirmFraming}
                      className="w-full h-11 rounded-xl bg-gradient-to-r from-[#FF087F] to-[#E0066F] hover:opacity-90 text-white font-sport font-black uppercase text-xs tracking-wider shadow-lg shadow-[#FF087F]/25"
                    >
                      <Check size={16} className="mr-2" /> Confirmar Enquadramento
                    </Button>
                  </div>

                </div>

              </div>
            )}

          </div>

        </motion.div>
      </div>
    </AnimatePresence>
  );
};
