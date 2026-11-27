// Arquivo: src/features/campeonatos/components/CampeonatoSorteioPage.tsx
// Sorteio Oficial de Times para Campeonatos e Copas
// Padronizado fielmente conforme a identidade e o fluxo dos Rachões

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  ArrowLeft, ArrowRight, Shuffle, Users, CheckCircle2, 
  Trophy, Loader2, Shield, Search, Plus, Trash2, 
  Download, Sparkles, RefreshCw, X
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import api from '@/api';

// Configuração oficial de cores e logotipos do FutLendas
import { 
  OFFICIAL_TEAM_COLORS, 
  OfficialColor, 
  getAvailableColors, 
  getLogoByColor 
} from '@/features/rodadas/config/teamColors';

// APIs de Jogadores e Presença
import { useJogadores } from '@/features/jogadores/api/useJogadores';
import { usePresencaDados } from '@/features/presenca/api/presencaApi';
import { resolveParticipants } from '@/features/rodadas/utils/identityResolver';
import { getOfficialOverall } from '@/features/rodadas/utils/overallResolver';
import { Jogador } from '@/@types';

interface EquipeConfig {
  numero: number;
  nome: string;
  cor: OfficialColor;
  logo: string;
}

interface AtletaSorteio extends Jogador {
  nota: number;
  isGoleiro: boolean;
}

interface TimeFinal {
  numero: number;
  nome: string;
  cor: OfficialColor;
  logo: string;
  jogadores: AtletaSorteio[];
  mediaOverall: number;
}

export function CampeonatoSorteioPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const campeonatoId = Number(id);

  // Etapas do fluxo: 1. Equipes (Cores) -> 2. Atletas (Presença) -> 3. Sorteio
  const [step, setStep] = useState<'equipes' | 'atletas' | 'sorteio'>('equipes');

  // Buscar informações do campeonato
  const { data: campeonato, isLoading: loadingCampeonato } = useQuery({
    queryKey: ['campeonatos', campeonatoId],
    queryFn: async () => (await api.get(`/campeonatos/${campeonatoId}`)).data,
    enabled: !!campeonatoId,
  });

  const availableColors = useMemo(() => getAvailableColors(), []);

  // Quantidade de equipes fixada no passo anterior da criação do campeonato
  const numTimes = campeonato?.num_times || 4;
  const [jogadoresPorTime, setJogadoresPorTime] = useState<number>(5);

  // Inicialização das equipes com cores distintas
  const [equipes, setEquipes] = useState<EquipeConfig[]>([]);

  useEffect(() => {
    if (campeonato) {
      const qTimes = campeonato.num_times || 4;
      const jPorTime = 5; // padrão 5 atletas por equipe
      setJogadoresPorTime(jPorTime);

      const defaultTeams: EquipeConfig[] = [];
      for (let i = 0; i < qTimes; i++) {
        const cor = availableColors[i % availableColors.length];
        defaultTeams.push({
          numero: i + 1,
          nome: `Time ${cor}`,
          cor,
          logo: getLogoByColor(cor),
        });
      }
      setEquipes(defaultTeams);
    }
  }, [campeonato, availableColors]);

  // APIs para Participantes
  const { data: todosJogadores = [] } = useJogadores();
  const { data: presencaDados } = usePresencaDados();

  const [participantes, setParticipantes] = useState<AtletaSorteio[]>([]);
  const [buscaJogador, setBuscaJogador] = useState('');
  const [textoManual, setTextoManual] = useState('');
  const [mostrarColarTexto, setMostrarColarTexto] = useState(false);

  // Times já sorteados
  const [timesSorteados, setTimesSorteados] = useState<TimeFinal[]>([]);

  // Alterar cor da equipe
  const handleColorChange = (index: number, novaCor: OfficialColor) => {
    setEquipes((prev) => {
      const copy = [...prev];
      copy[index] = {
        ...copy[index],
        cor: novaCor,
        nome: copy[index].nome.startsWith('Time ') ? `Time ${novaCor}` : copy[index].nome,
        logo: getLogoByColor(novaCor),
      };
      return copy;
    });
  };

  // Alterar nome da equipe
  const handleNameChange = (index: number, novoNome: string) => {
    setEquipes((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], nome: novoNome };
      return copy;
    });
  };

  // Importar da lista de presença do bot (se houver)
  const handleImportarPresenca = () => {
    if (!presencaDados?.jogadores?.confirmados || presencaDados.jogadores.confirmados.length === 0) {
      toast.info('Nenhum atleta confirmado na lista do bot. Adicione jogadores do cadastro abaixo.');
      return;
    }

    const confirmadosNomes = presencaDados.jogadores.confirmados.map((c) => c.nome);
    const { matched } = resolveParticipants(confirmadosNomes, todosJogadores);

    const mapeados: AtletaSorteio[] = matched.map((j) => ({
      ...j,
      nota: getOfficialOverall(j),
      isGoleiro: j.posicao?.toLowerCase() === 'goleiro',
    }));

    setParticipantes((prev) => {
      const idsExistentes = new Set(prev.map((p) => p.id));
      const novos = mapeados.filter((m) => !idsExistentes.has(m.id));
      return [...prev, ...novos];
    });

    toast.success(`${mapeados.length} atletas importados da lista de presença!`);
  };

  // Adicionar jogador avulso do clube
  const handleAdicionarJogador = (jogador: Jogador) => {
    if (participantes.some((p) => p.id === jogador.id)) {
      toast.warning(`${jogador.nome} já está na lista.`);
      return;
    }
    const novo: AtletaSorteio = {
      ...jogador,
      nota: getOfficialOverall(jogador),
      isGoleiro: jogador.posicao?.toLowerCase() === 'goleiro',
    };
    setParticipantes((prev) => [...prev, novo]);
    setBuscaJogador('');
    toast.success(`${jogador.nome} adicionado!`);
  };

  // Remover participante
  const handleRemoverParticipante = (id: number) => {
    setParticipantes((prev) => prev.filter((p) => p.id !== id));
  };

  // Processar texto manual de nomes colados
  const handleProcessarTextoManual = () => {
    const linhas = textoManual
      .split('\n')
      .map((l) => l.replace(/^[\d\.\-\)\s]+/, '').trim())
      .filter((l) => l.length > 0);

    if (linhas.length === 0) {
      toast.error('Cole ao menos um nome válido.');
      return;
    }

    const { matched, unmatched } = resolveParticipants(linhas, todosJogadores);
    const novos: AtletaSorteio[] = [];

    matched.forEach((j) => {
      if (!participantes.some((p) => p.id === j.id)) {
        novos.push({
          ...j,
          nota: getOfficialOverall(j),
          isGoleiro: j.posicao?.toLowerCase() === 'goleiro',
        });
      }
    });

    unmatched.forEach((nome, idx) => {
      novos.push({
        id: -1000 - idx - Date.now(),
        nome,
        posicao: 'linha',
        nivel: 5,
        nota: 5,
        isGoleiro: false,
      } as unknown as AtletaSorteio);
    });

    setParticipantes((prev) => [...prev, ...novos]);
    setTextoManual('');
    setMostrarColarTexto(false);
    toast.success(`${novos.length} atletas adicionados!`);
  };

  // Total de vagas necessárias
  const totalVagas = numTimes * jogadoresPorTime;

  // Realizar sorteio balanceado com algoritmo oficial por tiers
  const executarSorteio = () => {
    if (participantes.length < numTimes * 2) {
      toast.error(`Jogadores insuficientes. Mínimo de ${numTimes * 2} atletas para sortear ${numTimes} equipes.`);
      return;
    }

    // 1. Separar goleiros e jogadores de linha
    const goleiros = participantes.filter((p) => p.isGoleiro);
    const linha = participantes.filter((p) => !p.isGoleiro);

    // Embaralhar
    const shuffleArray = <T,>(arr: T[]): T[] => {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };

    // Ordenar linha por nota decrescente
    const linhaOrdenada = [...linha].sort((a, b) => b.nota - a.nota);

    // Inicializar times
    const times: { config: EquipeConfig; atletas: AtletaSorteio[] }[] = equipes.map((eq) => ({
      config: eq,
      atletas: [],
    }));

    // Distribuir goleiros (1 por time enquanto houver)
    const goleirosShuffled = shuffleArray(goleiros);
    goleirosShuffled.forEach((g, idx) => {
      if (idx < times.length) {
        times[idx].atletas.push(g);
      } else {
        // Se houver mais goleiros que times, entram na linha
        linhaOrdenada.push(g);
      }
    });

    // Distribuição balanceada da linha estilo "serpentina" para equilibrar notas
    linhaOrdenada.forEach((atleta, index) => {
      const rodada = Math.floor(index / times.length);
      const posNaRodada = index % times.length;
      // Inverte a direção em rodadas ímpares
      const timeIndex = rodada % 2 === 0 ? posNaRodada : times.length - 1 - posNaRodada;
      times[timeIndex].atletas.push(atleta);
    });

    // Montar resultado final com médias
    const resultado: TimeFinal[] = times.map((t) => {
      const soma = t.atletas.reduce((acc, curr) => acc + (curr.nota || 5), 0);
      const media = t.atletas.length > 0 ? Number((soma / t.atletas.length).toFixed(1)) : 0;
      return {
        numero: t.config.numero,
        nome: t.config.nome,
        cor: t.config.cor,
        logo: t.config.logo,
        jogadores: t.atletas,
        mediaOverall: media,
      };
    });

    setTimesSorteados(resultado);
    setStep('sorteio');
    toast.success('Equipes sorteadas com sucesso!');
  };

  // Mutation para salvar os times e iniciar a copa
  const salvarEIniciarMutation = useMutation({
    mutationFn: async () => {
      const payloadTimes = timesSorteados.map((t) => ({
        nome: t.nome,
        logo_url: t.logo,
        logo: t.logo,
        cor: t.cor,
        jogadores: t.jogadores.map((j) => ({
          id: j.id > 0 ? j.id : undefined,
          nome: j.nome,
          nota: j.nota,
        })),
      }));

      await api.post(`/campeonatos/${campeonatoId}/criar-times-sorteio`, {
        times: payloadTimes,
        jogadoresPorTime,
      });

      // Inicia a copa
      await api.post(`/campeonatos/${campeonatoId}/iniciar`);
    },
    onSuccess: () => {
      toast.success('Times confirmados e Copa iniciada com sucesso!');
      queryClient.invalidateQueries({ queryKey: ['campeonatos'] });
      queryClient.invalidateQueries({ queryKey: ['campeonatos', campeonatoId] });
      navigate(`/campeonatos/${campeonatoId}`);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Erro ao criar equipes da copa.');
    },
  });

  if (loadingCampeonato) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#080B12] gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[#FF087F]" />
        <span className="text-xs font-sport uppercase text-[#9AA7B8]">
          Carregando dados da copa...
        </span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#080B12] text-white pb-24">
      {/* HEADER SUPERIOR COM PROGRESSO */}
      <div className="bg-[#111722]/90 border-b border-[#273244] p-4 sticky top-0 z-30 backdrop-blur-md">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              if (step === 'sorteio') setStep('atletas');
              else if (step === 'atletas') setStep('equipes');
              else navigate(`/campeonatos/${campeonatoId}`);
            }}
            className="flex items-center gap-1.5 text-xs font-sport uppercase text-[#9AA7B8] hover:text-white transition-colors"
          >
            <ArrowLeft size={16} /> Voltar
          </button>

          {/* Stepper visual */}
          <div className="flex items-center gap-3">
            <span
              className={cn(
                'text-xs font-sport font-black uppercase px-2.5 py-1 rounded-full border transition-all',
                step === 'equipes'
                  ? 'border-[#FF087F] bg-[#FF087F]/20 text-[#FF087F]'
                  : 'border-[#273244] text-[#9AA7B8]'
              )}
            >
              1. Equipes
            </span>
            <span className="text-xs text-[#9AA7B8]/40">→</span>
            <span
              className={cn(
                'text-xs font-sport font-black uppercase px-2.5 py-1 rounded-full border transition-all',
                step === 'atletas'
                  ? 'border-[#A3FF12] bg-[#A3FF12]/20 text-[#A3FF12]'
                  : 'border-[#273244] text-[#9AA7B8]'
              )}
            >
              2. Atletas
            </span>
            <span className="text-xs text-[#9AA7B8]/40">→</span>
            <span
              className={cn(
                'text-xs font-sport font-black uppercase px-2.5 py-1 rounded-full border transition-all',
                step === 'sorteio'
                  ? 'border-amber-400 bg-amber-400/20 text-amber-400'
                  : 'border-[#273244] text-[#9AA7B8]'
              )}
            >
              3. Sorteio
            </span>
          </div>

          <div className="w-16" />
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-6">
        <AnimatePresence mode="wait">
          {/* ===================================================================
              ETAPA 1: CONFIGURAÇÃO DE CORES E NOMES DAS EQUIPES (FIEL AO PRINT 1)
              =================================================================== */}
          {step === 'equipes' && (
            <motion.div
              key="step-equipes"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-6"
            >
              {/* Título e Subtítulo */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[11px] font-sport font-bold uppercase text-[#A3FF12] tracking-wider">
                      • ETAPA 1 — ESTRUTURA DA COPA
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-sport font-black uppercase tracking-wider text-white">
                    Configuração das Equipes
                  </h1>
                  <p className="text-xs text-[#9AA7B8] font-sans mt-0.5">
                    Defina a identidade visual e as cores oficiais dos times sorteados da copa.
                  </p>
                </div>

                {/* Badge Informativo de Vagas */}
                <div className="bg-[#1C2635] border border-[#273244] rounded-2xl px-4 py-2.5 flex items-center gap-3 shrink-0 shadow-md">
                  <Users className="text-[#A3FF12]" size={22} />
                  <div>
                    <span className="text-[10px] font-sport uppercase text-[#9AA7B8] block">
                      TOTAL DE VAGAS NECESSÁRIAS
                    </span>
                    <span className="text-sm font-sport font-black text-white">
                      <strong className="text-[#A3FF12]">{totalVagas} atletas</strong> ({numTimes} times × {jogadoresPorTime})
                    </span>
                  </div>
                </div>
              </div>

              {/* Bloco de Atletas por Equipe */}
              <div className="bg-[#111722]/80 border border-[#273244] rounded-3xl p-4 sm:p-5 shadow-xl">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-sport font-black uppercase tracking-wider text-[#9AA7B8] flex items-center gap-2">
                    <Users size={14} className="text-[#A3FF12]" /> Atletas por Equipe
                  </span>
                  <span className="text-xs font-sport font-bold text-[#A3FF12] uppercase">
                    {jogadoresPorTime} Atletas por Time
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-2 max-w-md">
                  {[4, 5, 6, 7, 8].map((qtd) => (
                    <button
                      key={qtd}
                      type="button"
                      onClick={() => setJogadoresPorTime(qtd)}
                      className={cn(
                        'h-10 rounded-xl font-sport font-black uppercase text-xs transition-all border',
                        jogadoresPorTime === qtd
                          ? 'bg-[#A3FF12] border-[#A3FF12] text-black shadow-lg shadow-[#A3FF12]/20 scale-105'
                          : 'bg-[#1C2635] border-[#273244] text-[#9AA7B8] hover:text-white hover:border-[#273244]'
                      )}
                    >
                      {qtd} Atletas
                    </button>
                  ))}
                </div>
              </div>

              {/* GRID DE CORES E LOGOTIPOS OFICIAIS (IDÊNTICO AO PRINT 1) */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm">🎨</span>
                  <h3 className="font-sport font-black uppercase text-sm tracking-wider text-white">
                    Cores e Logotipos Oficiais das Equipes
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                  {equipes.map((time, idx) => (
                    <div
                      key={time.numero}
                      className="bg-[#111722]/90 border border-[#273244] rounded-2xl p-3.5 shadow-xl space-y-3 relative hover:border-[#273244] transition-all"
                    >
                      {/* Topo do Card: Escudo e Nome */}
                      <div className="flex items-center gap-2.5">
                        <div className="w-12 h-12 rounded-full bg-[#1C2635] border border-[#273244] flex items-center justify-center overflow-hidden p-1 shrink-0 shadow-inner">
                          {time.logo ? (
                            <img src={time.logo} alt={time.nome} className="w-full h-full object-contain" />
                          ) : (
                            <Shield className="text-[#A3FF12]" size={18} />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="text-[10px] font-sport font-bold uppercase text-[#9AA7B8] block">
                            EQUIPE #{time.numero}
                          </span>
                          <Input
                            type="text"
                            value={time.nome}
                            onChange={(e) => handleNameChange(idx, e.target.value)}
                            className="h-8 bg-[#1C2635] border-[#273244] text-white font-sport font-black uppercase text-xs focus:border-[#FF087F] rounded-lg mt-0.5"
                          />
                        </div>
                      </div>

                      {/* Paleta de Cores Oficiais */}
                      <div>
                        <span className="text-[9px] font-sport font-bold uppercase text-[#9AA7B8] block mb-1.5">
                          COR OFICIAL:
                        </span>
                        <div className="grid grid-cols-4 gap-1.5">
                          {availableColors.map((cor) => {
                            const isSelected = time.cor.toLowerCase() === cor.toLowerCase();
                            const corConfig = OFFICIAL_TEAM_COLORS.find(
                              (c) => c.nome.toLowerCase() === cor.toLowerCase()
                            );
                            const corAbrev = cor.substring(0, 3).toUpperCase();

                            return (
                              <button
                                key={cor}
                                type="button"
                                onClick={() => handleColorChange(idx, cor)}
                                className={cn(
                                  'h-7 px-1.5 rounded-lg border text-[9px] font-sport font-black uppercase flex items-center justify-center gap-1 transition-all',
                                  isSelected
                                    ? 'bg-[#1C2635] border-white text-white shadow-md'
                                    : 'bg-[#111722]/60 border-[#273244] text-[#9AA7B8] hover:bg-[#1C2635]'
                                )}
                              >
                                <div
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: corConfig?.primaryHex || '#fff' }}
                                />
                                <span>{corAbrev}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Botão Avançar */}
              <div className="flex justify-end pt-4">
                <Button
                  type="button"
                  onClick={() => {
                    // Pré-carrega confirmados da presença se lista estiver vazia
                    if (participantes.length === 0 && presencaDados?.jogadores?.confirmados) {
                      handleImportarPresenca();
                    }
                    setStep('atletas');
                  }}
                  className="h-12 px-6 rounded-2xl bg-[#A3FF12] hover:bg-[#91e80e] text-black font-sport font-black uppercase tracking-wider text-sm shadow-lg shadow-[#A3FF12]/20 flex items-center gap-2"
                >
                  SALVAR E PROSSEGUIR PARA ATLETAS <ArrowRight size={18} />
                </Button>
              </div>
            </motion.div>
          )}

          {/* ===================================================================
              ETAPA 2: ATLETAS PARTICIPANTES DA COPA
              =================================================================== */}
          {step === 'atletas' && (
            <motion.div
              key="step-atletas"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[11px] font-sport font-bold uppercase text-[#A3FF12] tracking-wider">
                      • ETAPA 2 — ATLETAS PARTICIPANTES
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-sport font-black uppercase tracking-wider text-white">
                    Participantes da Copa
                  </h1>
                  <p className="text-xs text-[#9AA7B8] font-sans mt-0.5">
                    Confirme a lista de atletas confirmados para o sorteio equilibrado.
                  </p>
                </div>

                {/* Badge de Vagas */}
                <div
                  className={cn(
                    'border rounded-2xl px-4 py-2.5 flex items-center gap-3 shrink-0 shadow-md',
                    participantes.length >= totalVagas
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400'
                      : 'bg-amber-500/10 border-amber-500/40 text-amber-400'
                  )}
                >
                  <Users size={22} />
                  <div>
                    <span className="text-[10px] font-sport uppercase block opacity-80">
                      STATUS DE VAGAS
                    </span>
                    <span className="text-sm font-sport font-black">
                      {participantes.length} de {totalVagas} atletas
                    </span>
                  </div>
                </div>
              </div>

              {/* Botões de Ação Rápida */}
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleImportarPresenca}
                  className="h-10 rounded-xl border-[#A3FF12]/40 bg-[#A3FF12]/10 hover:bg-[#A3FF12]/20 text-[#A3FF12] font-sport font-black uppercase text-xs"
                >
                  <Download size={15} className="mr-1.5" /> Importar Confirmados do Bot
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setMostrarColarTexto(!mostrarColarTexto)}
                  className="h-10 rounded-xl border-[#273244] bg-[#1C2635] text-[#9AA7B8] hover:text-white font-sport uppercase text-xs"
                >
                  {mostrarColarTexto ? 'Fechar Colar Lista' : 'Colar Lista do WhatsApp'}
                </Button>
              </div>

              {/* Área Opcional de Colar Nomes */}
              {mostrarColarTexto && (
                <div className="bg-[#111722] border border-[#273244] rounded-2xl p-4 space-y-3">
                  <p className="text-xs text-[#9AA7B8]">
                    Cole a lista de presença com números ou marcadores (um por linha):
                  </p>
                  <textarea
                    rows={4}
                    value={textoManual}
                    onChange={(e) => setTextoManual(e.target.value)}
                    placeholder="1 Dieguinho&#10;2 Alan&#10;3 Lani..."
                    className="w-full bg-[#1C2635] border border-[#273244] rounded-xl p-3 text-xs text-white placeholder:text-[#9AA7B8]/40 focus:outline-none focus:border-[#A3FF12]"
                  />
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleProcessarTextoManual}
                      className="bg-[#A3FF12] hover:bg-[#91e80e] text-black font-sport font-black uppercase text-xs h-9 px-4 rounded-xl"
                    >
                      Adicionar Nomes Colados
                    </Button>
                  </div>
                </div>
              )}

              {/* Busca e Adição de Atletas do Clube */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9AA7B8]" size={16} />
                <input
                  type="text"
                  placeholder="Buscar atleta cadastrado no clube para adicionar à copa..."
                  value={buscaJogador}
                  onChange={(e) => setBuscaJogador(e.target.value)}
                  className="w-full h-11 pl-9 pr-4 rounded-2xl bg-[#1C2635] border border-[#273244] text-white text-xs placeholder:text-[#9AA7B8]/60 focus:outline-none focus:border-[#A3FF12]"
                />

                {/* Sugestões da Busca */}
                {buscaJogador.trim().length > 1 && (
                  <div className="absolute top-12 left-0 right-0 z-20 bg-[#111722] border border-[#273244] rounded-2xl p-2 shadow-2xl max-h-60 overflow-y-auto space-y-1">
                    {todosJogadores
                      .filter((j) => j.nome.toLowerCase().includes(buscaJogador.toLowerCase()))
                      .slice(0, 8)
                      .map((j) => (
                        <button
                          key={j.id}
                          type="button"
                          onClick={() => handleAdicionarJogador(j)}
                          className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-[#1C2635] text-left transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-sport font-black uppercase text-xs text-white">
                              {j.nome}
                            </span>
                            <span className="text-[10px] text-[#9AA7B8] font-sport uppercase">
                              ({j.posicao || 'linha'})
                            </span>
                          </div>
                          <span className="text-xs font-mono font-bold text-[#A3FF12]">
                            OVR {getOfficialOverall(j)}
                          </span>
                        </button>
                      ))}
                  </div>
                )}
              </div>

              {/* LISTA DE ATLETAS CONFIRMADOS */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-sport font-black uppercase tracking-wider text-[#9AA7B8]">
                    Atletas Confirmados ({participantes.length})
                  </span>
                  {participantes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setParticipantes([])}
                      className="text-[11px] font-sport uppercase text-red-400 hover:text-red-300"
                    >
                      Limpar Lista
                    </button>
                  )}
                </div>

                {participantes.length === 0 ? (
                  <div className="text-center py-12 rounded-3xl border border-dashed border-[#273244] bg-[#111722]/40 text-[#9AA7B8]">
                    <Users size={32} className="mx-auto mb-2 opacity-40 text-[#A3FF12]" />
                    <p className="text-xs font-sport uppercase">Nenhum atleta na lista ainda.</p>
                    <p className="text-[11px] font-sans text-[#9AA7B8]/60 mt-1">
                      Clique em "Importar Confirmados do Bot" ou busque jogadores acima.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                    {participantes.map((atleta) => (
                      <div
                        key={atleta.id}
                        className="bg-[#111722] border border-[#273244] rounded-2xl p-2.5 flex items-center justify-between group hover:border-[#A3FF12]/40 transition-all"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-[#1C2635] border border-[#273244] flex items-center justify-center shrink-0 overflow-hidden">
                            {(atleta as any).foto_url || (atleta as any).foto ? (
                              <img
                                src={(atleta as any).foto_url || (atleta as any).foto}
                                alt={atleta.nome}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="font-sport font-black text-xs text-[#A3FF12]">
                                {atleta.nome.substring(0, 2).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-sport font-black uppercase text-xs text-white truncate">
                              {atleta.nome}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span
                                className={cn(
                                  'text-[9px] font-sport font-bold uppercase',
                                  atleta.isGoleiro ? 'text-amber-400' : 'text-[#9AA7B8]'
                                )}
                              >
                                {atleta.isGoleiro ? 'Goleiro' : 'Linha'}
                              </span>
                              <span className="text-[10px] font-mono font-bold text-[#A3FF12]">
                                {atleta.nota}
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoverParticipante(atleta.id)}
                          className="w-6 h-6 rounded-lg text-[#9AA7B8] hover:text-red-400 hover:bg-red-500/10 flex items-center justify-center transition-colors"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Botões de Navegação */}
              <div className="flex items-center justify-between pt-4 border-t border-[#273244]">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep('equipes')}
                  className="h-12 px-5 rounded-2xl border-[#273244] bg-[#1C2635] text-[#9AA7B8] font-sport uppercase text-xs"
                >
                  <ArrowLeft size={16} className="mr-1.5" /> Voltar para Cores
                </Button>

                <Button
                  type="button"
                  disabled={participantes.length < numTimes * 2}
                  onClick={executarSorteio}
                  className={cn(
                    'h-12 px-6 rounded-2xl font-sport font-black uppercase tracking-wider text-sm flex items-center gap-2 shadow-lg transition-all',
                    participantes.length >= numTimes * 2
                      ? 'bg-gradient-to-r from-[#FF087F] to-[#E0066F] hover:opacity-95 text-white shadow-[#FF087F]/30 active:scale-[0.99]'
                      : 'bg-[#1C2635] text-[#9AA7B8]/40 border border-[#273244] cursor-not-allowed'
                  )}
                >
                  <Shuffle size={18} /> SORTEAR TIMES AGORA
                </Button>
              </div>
            </motion.div>
          )}

          {/* ===================================================================
              ETAPA 3: RESULTADO DO SORTEIO E INÍCIO DA COPA
              =================================================================== */}
          {step === 'sorteio' && (
            <motion.div
              key="step-sorteio"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[11px] font-sport font-bold uppercase text-[#A3FF12] tracking-wider">
                      • ETAPA 3 — ESCALAÇÃO FINAL
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-sport font-black uppercase tracking-wider text-white">
                    Times Sorteados e Equilibrados
                  </h1>
                  <p className="text-xs text-[#9AA7B8] font-sans mt-0.5">
                    Revise as equipes formadas com as cores oficiais selecionadas.
                  </p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  onClick={executarSorteio}
                  className="h-10 rounded-xl border-[#273244] bg-[#1C2635] hover:bg-[#273244] text-[#A3FF12] font-sport font-black uppercase text-xs self-start sm:self-auto"
                >
                  <RefreshCw size={14} className="mr-1.5" /> Re-sortear
                </Button>
              </div>

              {/* Grade de Times Sorteados */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {timesSorteados.map((time) => (
                  <div
                    key={time.numero}
                    className="bg-[#111722] border border-[#273244] rounded-3xl p-4 shadow-xl flex flex-col justify-between space-y-3"
                  >
                    {/* Header do Time */}
                    <div className="flex items-center justify-between pb-2 border-b border-[#273244]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[#1C2635] border border-[#273244] flex items-center justify-center overflow-hidden p-1 shrink-0">
                          {time.logo ? (
                            <img src={time.logo} alt={time.nome} className="w-full h-full object-contain" />
                          ) : (
                            <Shield className="text-[#A3FF12]" size={16} />
                          )}
                        </div>
                        <div className="truncate">
                          <h4 className="font-sport font-black uppercase text-sm text-white truncate">
                            {time.nome}
                          </h4>
                          <span className="text-[10px] font-sport uppercase text-[#9AA7B8]">
                            {time.jogadores.length} atletas
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] text-[#9AA7B8] uppercase font-sport block">OVR</span>
                        <span className="font-mono text-xs font-black text-[#A3FF12]">
                          {time.mediaOverall}
                        </span>
                      </div>
                    </div>

                    {/* Lista de Atletas do Time */}
                    <div className="space-y-1.5 flex-1">
                      {time.jogadores.map((atleta) => (
                        <div
                          key={atleta.id}
                          className="flex items-center justify-between p-2 rounded-xl bg-[#1C2635]/60 border border-[#273244]/60"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-sport font-black uppercase text-xs text-white truncate">
                              {atleta.nome}
                            </span>
                            {atleta.isGoleiro && (
                              <span className="px-1.5 py-0.2 rounded bg-[#273244] text-[9px] font-sport font-bold uppercase text-amber-400">
                                GL
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-mono font-bold text-[#A3FF12]/80">
                            {atleta.nota}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Rodapé de Confirmação */}
              <div className="flex items-center justify-between pt-6 border-t border-[#273244]">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep('atletas')}
                  className="h-12 px-5 rounded-2xl border-[#273244] bg-[#1C2635] text-[#9AA7B8] font-sport uppercase text-xs"
                >
                  <ArrowLeft size={16} className="mr-1.5" /> Voltar para Atletas
                </Button>

                <Button
                  type="button"
                  disabled={salvarEIniciarMutation.isPending}
                  onClick={() => salvarEIniciarMutation.mutate()}
                  className="h-12 px-8 rounded-2xl bg-[#A3FF12] hover:bg-[#91e80e] text-black font-sport font-black uppercase tracking-wider text-sm shadow-xl shadow-[#A3FF12]/20 flex items-center gap-2"
                >
                  {salvarEIniciarMutation.isPending ? (
                    <>
                      <Loader2 className="animate-spin" size={18} /> INICIANDO COPA...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={18} /> CONFIRMAR ESCALAÇÃO E INICIAR COPA
                    </>
                  )}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
