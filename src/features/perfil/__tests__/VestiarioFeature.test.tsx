// Arquivo: src/features/perfil/__tests__/VestiarioFeature.test.tsx
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import PerfilPage from '../routes/PerfilPage';
import { VestiarioHeader } from '../components/VestiarioHeader';
import { PlayerHeroCard } from '../components/PlayerHeroCard';
import { VestiarioKpisGrid } from '../components/VestiarioKpisGrid';
import { ProximoRachaoCard } from '../components/ProximoRachaoCard';
import { UltimasPartidasCard } from '../components/UltimasPartidasCard';
import { DestaquePremiaoCard } from '../components/DestaquePremiaoCard';
import { ParceriasVestiarioCard } from '../components/ParceriasVestiarioCard';
import { VestiarioCustomizerModal } from '../components/VestiarioCustomizerModal';
import { VestiarioShareModal } from '../components/VestiarioShareModal';
import { VestiarioComplementarTabs } from '../components/VestiarioComplementarTabs';
import { calcOverall } from '../components/raritySystem';

// Mock framer-motion com Proxy dinâmico para qualquer tag HTML
vi.mock('framer-motion', () => ({
  motion: new Proxy(
    {},
    {
      get: (_target, prop: string) => {
        return ({ children, className, onClick, ...props }: any) => {
          const { initial, animate, exit, transition, whileHover, whileTap, ...domProps } = props;
          const validTags = ['div', 'header', 'span', 'button', 'section', 'p', 'h1', 'h2', 'h3', 'article'];
          const Tag = (validTags.includes(prop) ? prop : 'div') as any;
          return React.createElement(Tag, { className, onClick, ...domProps }, children);
        };
      },
    }
  ),
  AnimatePresence: ({ children }: any) => <>{children}</>,
}));

// Mock ResizeObserver
global.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Mock useAuthStore
const mockUser = {
  id: 1,
  username: 'rafael',
  name: 'Rafael Silva',
  role: 'admin',
  jogador_id: 10,
};

vi.mock('@/store/useAuthStore', () => ({
  useAuthStore: () => ({
    user: mockUser,
  }),
}));

// Mock useAuth hook
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: mockUser,
    isAdmin: true,
  }),
}));

// Mock NotificacoesSino
vi.mock('@/features/notificacoes/components/NotificacoesSino', () => ({
  NotificacoesSino: () => <div data-testid="notificacoes-sino" />,
}));

// Mock presencaApi
vi.mock('@/features/presenca/api/presencaApi', () => ({
  usePresencaDados: () => ({
    data: {
      config: {
        local_racha: 'Quadra da Vila',
        dia_racha: 'HOJE',
        horario_racha: '20:30',
        limite_jogadores: 20,
      },
      jogadores: {
        confirmados: [{ id: 1, jogador_id: 10, nome: 'Rafael Silva' }],
        pendentes: [],
        ausentes: [],
      },
    },
    isLoading: false,
  }),
}));

// Mock HTML5 Canvas para VestiarioShareModal
HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
  fillStyle: '',
  strokeStyle: '',
  lineWidth: 1,
  font: '',
  textAlign: 'center',
  letterSpacing: '',
  fillRect: vi.fn(),
  strokeRect: vi.fn(),
  drawImage: vi.fn(),
  fillText: vi.fn(),
  beginPath: vi.fn(),
  moveTo: vi.fn(),
  lineTo: vi.fn(),
  stroke: vi.fn(),
  closePath: vi.fn(),
  clip: vi.fn(),
  arc: vi.fn(),
  fill: vi.fn(),
  roundRect: vi.fn(),
  createLinearGradient: vi.fn().mockReturnValue({
    addColorStop: vi.fn(),
  }),
  createRadialGradient: vi.fn().mockReturnValue({
    addColorStop: vi.fn(),
  }),
  save: vi.fn(),
  restore: vi.fn(),
  measureText: vi.fn().mockReturnValue({ width: 100 }),
}) as any;

// Mock API
const mockPerfilResponse = {
  id: 10,
  nome: 'Rafael Silva',
  apelido: 'Rafa',
  posicao: 'Meia',
  nivel: 5,
  numero_camisa: 10,
  foto_url: 'https://bucketfutlendas.s3.sa-east-1.amazonaws.com/uploads/sample.png',
  vestiario_config: {
    jogador_id: 10,
    nome_exibicao: 'RAFA',
    numero_camisa: 10,
    brasao_id: 'brasao_padrao',
    moldura: 'original',
    fundo: 'quadra_noturna',
  },
  stats: {
    totais: {
      jogos: 28,
      gols: 16,
      assists: 9,
      clean_sheets: 0,
    },
    desempenho: {
      vitorias: 18,
      empates: 4,
      derrotas: 6,
    },
    medias: {
      gols_por_jogo: 0.57,
      assists_por_jogo: 0.32,
    },
    mvpsSemanais: 3,
    melhorDupla: {
      nome: 'Lani',
      total: 14,
    },
    parcerias: {
      mais_gols: {
        id: 1,
        nome: 'Lani',
        foto_url: 'https://bucketfutlendas.s3.sa-east-1.amazonaws.com/uploads/sample_lani.png',
        valor: 14,
        empatados: null,
      },
      mais_vitorias: {
        id: 135,
        nome: 'Luiz',
        foto_url: null,
        valor: 12,
        empatados: null,
      },
      mais_assists: {
        id: 1,
        nome: 'Lani',
        foto_url: 'https://bucketfutlendas.s3.sa-east-1.amazonaws.com/uploads/sample_lani.png',
        valor: 6,
        empatados: null,
      },
      mais_derrotas: {
        id: 10,
        nome: 'André Borges',
        foto_url: null,
        valor: 5,
        empatados: null,
      },
      mais_empates: {
        id: 8,
        nome: 'Bigode',
        foto_url: null,
        valor: 4,
        empatados: null,
      },
      mais_partidas: {
        id: 1,
        nome: 'Lani',
        foto_url: 'https://bucketfutlendas.s3.sa-east-1.amazonaws.com/uploads/sample_lani.png',
        valor: 20,
        empatados: [
          { id: 1, nome: 'Lani', foto_url: null, partidas: 20 },
          { id: 135, nome: 'Luiz', foto_url: null, partidas: 20 },
        ],
      },
    },
    titulos: [
      { id: 1, nome: 'Copa de Ouro 2026' }
    ],
    premios: [
      { id: 1, nome: 'Craque da Rodada', total: 3, icone: 'crown' },
    ],
  },
  ultimas_partidas: [
    {
      partida_id: 101,
      data: '2026-11-12',
      time_adversario: 'Time da Vila',
      time_jogador: 'Amarelo',
      placar_time: 3,
      placar_adversario: 1,
      resultado: 'vitoria' as const,
      gols_jogador: 2,
      assistencias_jogador: 1,
    },
    {
      partida_id: 102,
      data: '2026-11-08',
      time_adversario: 'Resenha FC',
      time_jogador: 'Amarelo',
      placar_time: 1,
      placar_adversario: 1,
      resultado: 'empate' as const,
      gols_jogador: 0,
      assistencias_jogador: 0,
    },
    {
      partida_id: 103,
      data: '2026-11-05',
      time_adversario: 'Os Maloqueiros',
      time_jogador: 'Amarelo',
      placar_time: 4,
      placar_adversario: 2,
      resultado: 'vitoria' as const,
      gols_jogador: 1,
      assistencias_jogador: 1,
    },
  ],
};

const mockPutApi = vi.fn().mockResolvedValue({ data: { message: 'Atualizado com sucesso' } });

vi.mock('@/api', () => ({
  default: {
    get: vi.fn().mockImplementation((url: string) => {
      if (url.includes('/jogadores/10/perfil-completo')) {
        return Promise.resolve({ data: mockPerfilResponse });
      }
      if (url === '/jogadores') {
        return Promise.resolve({ data: [{ id: 10, nome: 'Rafael Silva', usuario_id: 1 }] });
      }
      return Promise.resolve({ data: {} });
    }),
    put: (url: string, data: any) => mockPutApi(url, data),
  },
}));

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Infinity,
      },
    },
  });

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/vestiario']}>
        {children}
      </MemoryRouter>
    </QueryClientProvider>
  );
};

describe('FUTLENDAS — Suíte de Testes do Redesign do Vestiário', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('1. VestiarioHeader deve renderizar saudação com nome, logo e status do vestiário', () => {
    render(
      <MemoryRouter>
        <VestiarioHeader
          nomeJogador="Rafael Silva"
          userRole="admin"
        />
      </MemoryRouter>
    );

    expect(screen.getByText(/FALA,/i)).toBeInTheDocument();
    expect(screen.getByText(/RAFAEL!/i)).toBeInTheDocument();
    expect(screen.getByText('SEU VESTIÁRIO')).toBeInTheDocument();
    expect(screen.getByText(/AQUI NASCEM LENDAS/i)).toBeInTheDocument();
  });

  it('2. PlayerHeroCard deve renderizar Brasão, Overall oficial, estatísticas reais e botões de ação', () => {
    const overallCalculated = calcOverall(mockPerfilResponse.stats);
    const onOpenCustomizer = vi.fn();
    const onOpenShare = vi.fn();

    render(
      <PlayerHeroCard
        perfil={mockPerfilResponse}
        overall={overallCalculated.overall}
        vestiarioConfig={mockPerfilResponse.vestiario_config}
        onOpenCustomizer={onOpenCustomizer}
        onOpenShare={onOpenShare}
      />
    );

    // Overall oficial e badge
    expect(screen.getByText('OVR')).toBeInTheDocument();
    expect(screen.getAllByText(String(overallCalculated.overall)).length).toBeGreaterThan(0);

    // Nome de exibição, número da camisa e brasão
    expect(screen.getByRole('heading', { level: 2, name: /RAFA/i })).toBeInTheDocument();
    expect(screen.getAllByText('#10').length).toBeGreaterThan(0);
    expect(screen.getByText('Brasão Raiz')).toBeInTheDocument();

    // Estatísticas reais coletadas (substituindo os pilares internos)
    expect(screen.getByText('Partidas')).toBeInTheDocument();
    expect(screen.getByText('Gols')).toBeInTheDocument();
    expect(screen.getByText('Assist.')).toBeInTheDocument();
    expect(screen.getByText('Vitórias')).toBeInTheDocument();
    expect(screen.getByText('Empates')).toBeInTheDocument();

    // Botões de personalização e compartilhamento
    const btnCustomizar = screen.getByText(/Estúdio do Vestiário/i);
    const btnCompartilhar = screen.getByText(/Compartilhar meu card/i);
    expect(btnCustomizar).toBeInTheDocument();
    expect(btnCompartilhar).toBeInTheDocument();

    fireEvent.click(btnCustomizar);
    expect(onOpenCustomizer).toHaveBeenCalledTimes(1);

    fireEvent.click(btnCompartilhar);
    expect(onOpenShare).toHaveBeenCalledTimes(1);
  });

  it('3. VestiarioKpisGrid deve renderizar os 4 KPIs com partidas, gols, assistências e vitórias', () => {
    render(
      <VestiarioKpisGrid
        jogos={28}
        gols={16}
        assists={9}
        vitorias={18}
      />
    );

    expect(screen.getByText('PARTIDAS')).toBeInTheDocument();
    expect(screen.getByText('28')).toBeInTheDocument();

    expect(screen.getByText('GOLS')).toBeInTheDocument();
    expect(screen.getByText('16')).toBeInTheDocument();

    expect(screen.getByText('ASSIST.')).toBeInTheDocument();
    expect(screen.getByText('9')).toBeInTheDocument();

    expect(screen.getByText('VITÓRIAS')).toBeInTheDocument();
    expect(screen.getByText('18')).toBeInTheDocument();
  });

  it('4. ProximoRachaoCard deve exibir vaga confirmada, local, horário e mini campo tático', () => {
    render(
      <MemoryRouter>
        <ProximoRachaoCard />
      </MemoryRouter>
    );

    expect(screen.getByText('PRÓXIMO RACHA')).toBeInTheDocument();
    expect(screen.getByText('HOJE')).toBeInTheDocument();
    expect(screen.getByText('Quadra da Vila')).toBeInTheDocument();
    expect(screen.getByText('VAGA CONFIRMADA')).toBeInTheDocument();
    expect(screen.getByText('VER DETALHES')).toBeInTheDocument();
  });

  it('5. UltimasPartidasCard deve exibir as partidas recentes com adversários, placares e tags de resultado', () => {
    render(
      <MemoryRouter>
        <UltimasPartidasCard partidas={mockPerfilResponse.ultimas_partidas} />
      </MemoryRouter>
    );

    expect(screen.getByText('ÚLTIMAS PARTIDAS')).toBeInTheDocument();
    expect(screen.getByText('Time da Vila')).toBeInTheDocument();
    expect(screen.getByText('Resenha FC')).toBeInTheDocument();
    expect(screen.getByText('Os Maloqueiros')).toBeInTheDocument();
    expect(screen.getAllByText('VITÓRIA').length).toBe(2);
    expect(screen.getByText('EMPATE')).toBeInTheDocument();
  });

  it('6. DestaquePremiaoCard deve exibir Craque da Rodada e premiações', () => {
    render(
      <DestaquePremiaoCard
        mvpsSemanais={mockPerfilResponse.stats.mvpsSemanais}
        melhorDupla={mockPerfilResponse.stats.melhorDupla}
        titulos={mockPerfilResponse.stats.titulos}
        premios={mockPerfilResponse.stats.premios}
      />
    );

    expect(screen.getByText('CRAQUE DA RODADA')).toBeInTheDocument();
    expect(screen.getByText(/3 MVPs/i)).toBeInTheDocument();
  });

  it('6b. ParceriasVestiarioCard deve exibir os 6 indicadores de parceria com dados reais', () => {
    render(
      <ParceriasVestiarioCard
        parcerias={mockPerfilResponse.stats.parcerias}
      />
    );

    expect(screen.getByText('PARCERIAS DO VESTIÁRIO')).toBeInTheDocument();
    expect(screen.getByText('HISTÓRICO')).toBeInTheDocument();
    
    // Indicador 1: Mais Gols Juntos
    expect(screen.getByText('Mais Gols Juntos')).toBeInTheDocument();
    expect(screen.getByText('14')).toBeInTheDocument();
    expect(screen.getByText('GOLS')).toBeInTheDocument();

    // Indicador 2: Mais Vitórias Juntos
    expect(screen.getByText('Mais Vitórias Juntos')).toBeInTheDocument();
    expect(screen.getByText('Luiz')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('VITÓRIAS')).toBeInTheDocument();

    // Indicador 3: Assists Entre Si
    expect(screen.getByText('Assists Entre Si')).toBeInTheDocument();
    expect(screen.getByText('6')).toBeInTheDocument();
    expect(screen.getByText('ASSISTS')).toBeInTheDocument();

    // Indicador 4: Mais Partidas Juntos (com badge de empate +1)
    expect(screen.getByText('Mais Partidas Juntos')).toBeInTheDocument();
    expect(screen.getByText('20')).toBeInTheDocument();
    expect(screen.getByText('+1')).toBeInTheDocument();

    // Indicador 5: Mais Empates Juntos
    expect(screen.getByText('Mais Empates Juntos')).toBeInTheDocument();
    expect(screen.getByText('Bigode')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();

    // Indicador 6: Mais Derrotas Juntos
    expect(screen.getByText('Mais Derrotas Juntos')).toBeInTheDocument();
    expect(screen.getByText('André Borges')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
  });

  it('6c. ParceriasVestiarioCard deve exibir estado vazio quando não houver registros', () => {
    render(<ParceriasVestiarioCard parcerias={null} />);
    expect(screen.getByText('PARCERIAS DO VESTIÁRIO')).toBeInTheDocument();
    expect(screen.getByText('Nenhuma Parceria Registrada Ainda')).toBeInTheDocument();
  });

  it('7. Estúdio do Vestiário (VestiarioCustomizerModal) deve exibir coleção de brasões e validar nível', async () => {
    const handleClose = vi.fn();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <VestiarioCustomizerModal
            isOpen={true}
            onClose={handleClose}
            jogadorId={10}
            initialConfig={mockPerfilResponse.vestiario_config}
            fotoUrl={mockPerfilResponse.foto_url}
            overall={72}
            nivelJogador={5}
            perfil={mockPerfilResponse}
          />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText('ESTÚDIO DO VESTIÁRIO')).toBeInTheDocument();
    expect(screen.getByText('Coleção de Brasões Colecionáveis')).toBeInTheDocument();

    // Brasão Raiz e Brasão Dourado visíveis
    expect(screen.getAllByText('Brasão Raiz').length).toBeGreaterThan(0);
    expect(screen.getByText('Brasão Dourado')).toBeInTheDocument();

    // Trocar apelido no input
    const inputApelido = screen.getByPlaceholderText(/Ex: RAFA, LANI, MENINO NEY/i);
    fireEvent.change(inputApelido, { target: { value: 'RAFINHA' } });
    expect(inputApelido).toHaveValue('RAFINHA');

    // Clicar em salvar
    const btnSalvar = screen.getByText('Salvar no Vestiário');
    fireEvent.click(btnSalvar);

    await waitFor(() => {
      expect(mockPutApi).toHaveBeenCalledWith(
        '/jogadores/10/vestiario-config',
        expect.objectContaining({
          nome_exibicao: 'RAFINHA',
        })
      );
    });
  });

  it('8. VestiarioShareModal deve renderizar canvas, ações de download e compartilhar', () => {
    render(
      <VestiarioShareModal
        isOpen={true}
        onClose={vi.fn()}
        perfil={mockPerfilResponse}
        overall={72}
        vestiarioConfig={mockPerfilResponse.vestiario_config}
      />
    );

    expect(screen.getByText(/COMPARTILHAR CARD \(9:16\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Baixar Imagem/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Compartilhar/i })).toBeInTheDocument();
  });

  it('9. VestiarioComplementarTabs deve exibir Estatísticas da Carreira com dados reais', () => {
    render(
      <VestiarioComplementarTabs
        perfil={mockPerfilResponse}
        overall={72}
        isOwner={true}
        onOpenEditProfile={vi.fn()}
      />
    );

    expect(screen.getByText('Estatísticas da Carreira')).toBeInTheDocument();
    expect(screen.getByText(/Distribuição de Resultados/i)).toBeInTheDocument();
    expect(screen.getByText('Média de Gols')).toBeInTheDocument();
    expect(screen.getByText('Média Assists')).toBeInTheDocument();
  });

  it('10. PerfilPage completa deve orquestrar todos os blocos integrados do Vestiário', async () => {
    const Wrapper = createWrapper();

    render(
      <Wrapper>
        <Routes>
          <Route path="/vestiario" element={<PerfilPage />} />
        </Routes>
      </Wrapper>
    );

    // Aguardar carregar dados
    await waitFor(() => {
      expect(screen.getByText(/FALA,/i)).toBeInTheDocument();
    });

    // Validar presença de todos os blocos principais
    expect(screen.getByText('SEU VESTIÁRIO')).toBeInTheDocument();
    expect(screen.getByText('PARTIDAS')).toBeInTheDocument();
    expect(screen.getAllByText('GOLS')[0]).toBeInTheDocument();
    expect(screen.getByText('PRÓXIMO RACHA')).toBeInTheDocument();
    expect(screen.getByText('ÚLTIMAS PARTIDAS')).toBeInTheDocument();
    expect(screen.getByText('PARCERIAS DO VESTIÁRIO')).toBeInTheDocument();
  });
});
