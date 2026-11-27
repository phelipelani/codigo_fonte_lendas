// Arquivo: src/features/perfil/config/brasoesCatalog.ts
// Catálogo Oficial dos 11 Brasões Colecionáveis do FutLendas

import brasao0Img from '@/assets/vestiario/banners/brasao_0.png';
import brasao1Img from '@/assets/vestiario/banners/brasao_1.png';
import brasao2Img from '@/assets/vestiario/banners/brasao_2.png';
import brasao3Img from '@/assets/vestiario/banners/brasao_3.png';
import brasao4Img from '@/assets/vestiario/banners/brasao_4.png';
import brasao5Img from '@/assets/vestiario/banners/brasao_5.png';
import brasao6Img from '@/assets/vestiario/banners/brasao_6.png';
import brasao7Img from '@/assets/vestiario/banners/brasao_7.png';
import brasao8Img from '@/assets/vestiario/banners/brasao_8.png';
import brasao9Img from '@/assets/vestiario/banners/brasao_9.png';
import brasao10Img from '@/assets/vestiario/banners/brasao_10.png';

export interface BrasaoModel {
  id: string;
  itemNumero: number;
  nome: string;
  descricao: string;
  nivelMinimo: number;
  raridade: 'padrao' | 'especial' | 'elite' | 'lendario';
  badge: string;
  corPrimaria: string;
  corSecundaria: string;
  assetUrl: string;
  liberadoPadrao?: boolean;
}

export const CATALOGO_BRASOES: BrasaoModel[] = [
  {
    id: 'brasao_0',
    itemNumero: 1,
    nome: 'Brasão Raiz',
    descricao: 'A armadura tradicional do futebol urbano FutLendas. A coroa clássica em rosa choque e neon.',
    nivelMinimo: 1,
    raridade: 'padrao',
    badge: 'PADRÃO',
    corPrimaria: '#FF087F',
    corSecundaria: '#A3FF12',
    assetUrl: brasao0Img,
    liberadoPadrao: true,
  },
  {
    id: 'brasao_1',
    itemNumero: 2,
    nome: 'Neon Cyber Stadium',
    descricao: 'Raios elétricos futuristas, refletores de arena e energia pura para iluminar a noite.',
    nivelMinimo: 2,
    raridade: 'especial',
    badge: 'NÍVEL 2',
    corPrimaria: '#06B6D4',
    corSecundaria: '#D946EF',
    assetUrl: brasao1Img,
  },
  {
    id: 'brasao_2',
    itemNumero: 3,
    nome: 'Olimpo dos Deuses',
    descricao: 'Colunas de mármore jônico, estátua de Zeus e louros dourados da vitória eterna.',
    nivelMinimo: 3,
    raridade: 'especial',
    badge: 'NÍVEL 3',
    corPrimaria: '#EAB308',
    corSecundaria: '#CA8A04',
    assetUrl: brasao2Img,
  },
  {
    id: 'brasao_3',
    itemNumero: 4,
    nome: 'Pôr do Sol Tropical',
    descricao: 'Coqueiros, ondas ao entardecer e pranchas no clima litorâneo do futebol brasileiro.',
    nivelMinimo: 4,
    raridade: 'especial',
    badge: 'NÍVEL 4',
    corPrimaria: '#F97316',
    corSecundaria: '#06B6D4',
    assetUrl: brasao3Img,
  },
  {
    id: 'brasao_4',
    itemNumero: 5,
    nome: 'Fúria Viking',
    descricao: 'Drakkar lendário, machados de guerra e dragões nórdicos esculpidos em gelo glacial.',
    nivelMinimo: 5,
    raridade: 'elite',
    badge: 'NÍVEL 5',
    corPrimaria: '#38BDF8',
    corSecundaria: '#1E40AF',
    assetUrl: brasao4Img,
  },
  {
    id: 'brasao_5',
    itemNumero: 6,
    nome: 'Esparta em Chamas',
    descricao: 'Lanças afiadas, elmos de batalha e estandartes vermelhos forjados no fogo da várzea.',
    nivelMinimo: 6,
    raridade: 'elite',
    badge: 'NÍVEL 6',
    corPrimaria: '#EF4444',
    corSecundaria: '#B91C1C',
    assetUrl: brasao5Img,
  },
  {
    id: 'brasao_6',
    itemNumero: 7,
    nome: 'Templo da Floresta',
    descricao: 'Ruínas ancestrais de pedra, cachoeiras sagradas e a densa vegetação dos mestres da bola.',
    nivelMinimo: 7,
    raridade: 'elite',
    badge: 'NÍVEL 7',
    corPrimaria: '#10B981',
    corSecundaria: '#047857',
    assetUrl: brasao6Img,
  },
  {
    id: 'brasao_7',
    itemNumero: 8,
    nome: 'Cosmos Infinito',
    descricao: 'Nebulosas celestes, planetas orbitais e poeira de meteoros brilhando no universo do atleta.',
    nivelMinimo: 8,
    raridade: 'elite',
    badge: 'NÍVEL 8',
    corPrimaria: '#8B5CF6',
    corSecundaria: '#6366F1',
    assetUrl: brasao7Img,
  },
  {
    id: 'brasao_8',
    itemNumero: 9,
    nome: 'Grafite da Quebrada',
    descricao: 'Tinta spray neon, coroas grafitadas e traves urbanas com a essência pura das ruas.',
    nivelMinimo: 9,
    raridade: 'lendario',
    badge: 'NÍVEL 9',
    corPrimaria: '#FACC15',
    corSecundaria: '#EC4899',
    assetUrl: brasao8Img,
  },
  {
    id: 'brasao_9',
    itemNumero: 10,
    nome: 'Brasão Dourado',
    descricao: 'Leões imperiais em ouro maciço, coroa de soberano e a bola dourada dos campeões.',
    nivelMinimo: 10,
    raridade: 'lendario',
    badge: 'NÍVEL 10',
    corPrimaria: '#F59E0B',
    corSecundaria: '#78350F',
    assetUrl: brasao9Img,
  },
  {
    id: 'brasao_10',
    itemNumero: 11,
    nome: 'Fogo & Gelo',
    descricao: 'O choque elemental supremo: magma ardente em erupção contra cristais glaciais absolutos.',
    nivelMinimo: 12,
    raridade: 'lendario',
    badge: 'NÍVEL 12',
    corPrimaria: '#FF4D00',
    corSecundaria: '#00E5FF',
    assetUrl: brasao10Img,
  },
];

// Mapa de compatibilidade com identificadores legados
const LEGACY_MAP: Record<string, string> = {
  brasao_padrao: 'brasao_0',
  brasao_ouro: 'brasao_4',
  brasao_elite: 'brasao_7',
  brasao_lendario: 'brasao_10',
};

export function getBrasaoById(id?: string | null): BrasaoModel {
  if (!id) return CATALOGO_BRASOES[0];
  const normalizedId = LEGACY_MAP[id] || id;
  const found = CATALOGO_BRASOES.find((b) => b.id === normalizedId);
  return found || CATALOGO_BRASOES[0];
}

export function isBrasaoDesbloqueado(brasao: BrasaoModel, nivelJogador: number): boolean {
  if (brasao.liberadoPadrao || brasao.nivelMinimo <= 1) return true;
  return (nivelJogador || 1) >= brasao.nivelMinimo;
}

/**
 * Retorna uma URL segura para uso no Canvas (evita CORS e Canvas Taint com S3).
 * Redireciona imagens do bucket S3 via backend proxy oficial.
 */
export function getSafeImageUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('data:') || url.startsWith('blob:')) return url;
  if (url.includes('bucketfutlendas.s3') || url.includes('.amazonaws.com')) {
    const apiUrl = import.meta.env.VITE_API_URL || '';
    return `${apiUrl}/proxy-image?url=${encodeURIComponent(url)}`;
  }
  return url;
}
