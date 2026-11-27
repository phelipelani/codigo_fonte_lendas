// Arquivo: src/features/rodadas/routes/ConfigurarEquipesPage.tsx
import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Users,
  Shield,
  Palette,
  ChevronLeft,
  ArrowRight,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  OFFICIAL_TEAM_COLORS,
  OfficialColor,
  getTeamConfig,
  getAvailableColors,
  getLogoByColor,
} from '../config/teamColors';
import { useRachao, useUpdateRachaoConfig, useDeleteRachao, RachaoTeamConfig } from '../api/useRachoes';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

export const ConfigurarEquipesPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const rachaoId = Number(id);

  const { data: rachao, isLoading, isError } = useRachao(rachaoId);
  const updateConfigMutation = useUpdateRachaoConfig();
  const deleteRachaoMutation = useDeleteRachao();

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const isBloqueado = rachao?.status === 'finalizada';

  const availableColors = useMemo(() => getAvailableColors(), []);

  // Cria configuração padrão de N equipes com cores oficiais distintas
  const createDefaultTeams = React.useCallback(
    (count: number): RachaoTeamConfig[] => {
      const list: RachaoTeamConfig[] = [];
      for (let i = 0; i < count; i++) {
        const cor = availableColors[i % availableColors.length];
        list.push({
          numero: i + 1,
          nome: `Time ${cor}`,
          cor,
          logo: getLogoByColor(cor),
        });
      }
      return list;
    },
    [availableColors]
  );

  const [numTimes, setNumTimes] = useState<number>(() => rachao?.num_times || 4);
  const [jogadoresPorTime, setJogadoresPorTime] = useState<number>(() => rachao?.jogadores_por_time || 5);
  const [teams, setTeams] = useState<RachaoTeamConfig[]>(() => {
    if (rachao?.config_times && rachao.config_times.length > 0) {
      return rachao.config_times;
    }
    return createDefaultTeams(rachao?.num_times || 4);
  });

  // Sincronizar dados quando o rachão carregar ou atualizar
  useEffect(() => {
    if (rachao) {
      const qTimes = rachao.num_times || 4;
      const jPorTime = rachao.jogadores_por_time || 5;
      setNumTimes(qTimes);
      setJogadoresPorTime(jPorTime);

      if (rachao.config_times && rachao.config_times.length > 0) {
        setTeams(rachao.config_times);
      } else {
        setTeams(createDefaultTeams(qTimes));
      }
    }
  }, [rachao?.id, rachao?.num_times, rachao?.jogadores_por_time, rachao?.config_times, createDefaultTeams]);

  // Atualizar lista de times quando mudar a quantidade de equipes
  const handleNumTimesChange = (newCount: number) => {
    const clamped = Math.max(2, Math.min(8, newCount));
    setNumTimes(clamped);

    setTeams((prev) => {
      const next: RachaoTeamConfig[] = [];
      const usedColors = new Set<string>();

      for (let i = 0; i < clamped; i++) {
        if (prev[i]) {
          next.push(prev[i]);
          usedColors.add(prev[i].cor.toLowerCase());
        } else {
          // Achar a primeira cor livre
          const freeColor =
            availableColors.find((c) => !usedColors.has(c.toLowerCase())) ||
            availableColors[i % availableColors.length];
          usedColors.add(freeColor.toLowerCase());

          next.push({
            numero: i + 1,
            nome: `Time ${freeColor}`,
            cor: freeColor,
            logo: getLogoByColor(freeColor),
          });
        }
      }
      return next;
    });
  };

  // Alterar cor de uma equipe específica
  const handleColorChange = (index: number, novaCor: OfficialColor) => {
    // Verificar se cor já está em uso em outro time
    const jaEmUso = teams.some((t, i) => i !== index && t.cor.toLowerCase() === novaCor.toLowerCase());
    if (jaEmUso && teams.length <= availableColors.length) {
      toast.warning(`A cor ${novaCor} já foi selecionada para outra equipe.`);
    }

    setTeams((prev) => {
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

  // Alterar nome de uma equipe
  const handleNameChange = (index: number, novoNome: string) => {
    setTeams((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], nome: novoNome };
      return copy;
    });
  };

  const totalVagas = numTimes * jogadoresPorTime;

  // Validação de unicidade de cores
  const coresSelecionadas = teams.map((t) => t.cor.toLowerCase());
  const temCoresDuplicadas = new Set(coresSelecionadas).size !== coresSelecionadas.length;

  const handleSalvar = async () => {
    if (temCoresDuplicadas && numTimes <= availableColors.length) {
      toast.error('Cada equipe deve ter uma cor exclusiva dentro do evento.');
      return;
    }

    try {
      await updateConfigMutation.mutateAsync({
        id: rachaoId,
        num_times: numTimes,
        jogadores_por_time: jogadoresPorTime,
        config_times: teams,
      });

      toast.success('Configuração de equipes salva!');
      // Avança para a etapa de participantes e sorteio
      navigate(`/rachoes/${rachaoId}/gerenciar`);
    } catch (err: any) {
      toast.error('Erro ao salvar configuração das equipes.');
    }
  };

  if (isLoading && !rachao) {
    return (
      <div className="flex flex-col items-center justify-center p-16 gap-3 min-h-[50vh]">
        <Loader2 className="h-8 w-8 animate-spin text-[#FF087F]" />
        <span className="text-xs font-sport uppercase tracking-wider text-[#9AA7B8]">
          Carregando dados do rachão...
        </span>
      </div>
    );
  }

  if (isError || (!isLoading && !rachao)) {
    return (
      <div className="p-8 text-center space-y-4 max-w-md mx-auto my-12 bg-[#111722] border border-[#273244] rounded-2xl shadow-xl">
        <AlertCircle className="mx-auto h-10 w-10 text-red-500" />
        <h2 className="text-xl font-sport font-black uppercase text-white">Rachão não encontrado</h2>
        <p className="text-xs text-[#9AA7B8]">
          O evento solicitado não foi localizado ou não está disponível.
        </p>
        <Button onClick={() => navigate('/rachoes')}>Voltar aos Rachões</Button>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      {/* Barra de Navegação Superior e Exclusão */}
      <div className="flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          size="sm"
          className="bg-[#1C2635] border border-[#273244] text-[#9AA7B8] hover:text-white font-sport uppercase tracking-wider text-xs"
          onClick={() => navigate('/rachoes')}
        >
          <ChevronLeft className="mr-1.5 h-4 w-4" /> Voltar para Rachões
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsDeleteModalOpen(true)}
          disabled={isBloqueado}
          className={cn(
            "bg-[#1C2635] border-red-500/30 text-red-400 font-sport uppercase tracking-wider text-xs h-9 px-3.5 transition-all",
            isBloqueado ? "opacity-40 cursor-not-allowed" : "hover:text-white hover:bg-red-600/80"
          )}
          title="Excluir este rachão"
        >
          <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Excluir Rachão
        </Button>
      </div>

      {/* Banner de Bloqueio se Finalizado */}
      {isBloqueado && (
        <div className="rounded-2xl border-2 border-yellow-500/40 bg-yellow-500/10 p-4 flex items-center gap-3 text-yellow-300">
          <AlertCircle className="h-6 w-6 shrink-0 text-yellow-400" />
          <div>
            <h3 className="font-sport font-black uppercase text-sm">Configuração Bloqueada</h3>
            <p className="text-xs text-yellow-200/80">
              Este rachão já foi finalizado. A configuração estrutural está bloqueada para preservar o histórico do evento.
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#273244]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="h-2 w-2 rounded-full bg-[#A3FF12] animate-pulse" />
            <span className="text-[10px] font-sport font-black uppercase tracking-widest text-[#A3FF12]">
              Etapa 1 • Estrutura do Rachão
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-sport font-black uppercase tracking-wider text-[#F4F6FA]">
            Configuração das Equipes
          </h1>
          <p className="text-xs sm:text-sm text-[#9AA7B8]">
            Defina o número de equipes, tamanho dos plantéis e a identidade visual oficial de cada time
          </p>
        </div>

        {/* Resumo de Vagas */}
        <div className="flex items-center gap-3 bg-[#111722] border border-[#273244] rounded-2xl p-3 px-4 shadow-lg shrink-0">
          <Users className="text-[#A3FF12] h-6 w-6" />
          <div>
            <span className="text-[10px] uppercase font-sport font-bold text-[#9AA7B8] block">
              Total de Vagas Necessárias
            </span>
            <span className="text-xl font-sport font-black text-[#A3FF12]">
              {totalVagas} <span className="text-xs font-normal text-[#9AA7B8]">atletas ({numTimes} times × {jogadoresPorTime})</span>
            </span>
          </div>
        </div>
      </div>

      {/* Parâmetros Gerais */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Quantidade de Equipes */}
        <div className="rounded-2xl border border-[#273244] bg-[#111722] p-5 space-y-3 shadow-md">
          <label className="text-xs font-sport uppercase tracking-wider text-[#F4F6FA] flex items-center gap-2">
            <Shield size={16} className="text-[#FF087F]" /> Quantidade de Equipes
          </label>
          <div className="flex items-center gap-3">
            {[2, 3, 4, 5, 6].map((qtd) => (
              <button
                key={qtd}
                type="button"
                onClick={() => handleNumTimesChange(qtd)}
                className={cn(
                  'flex-1 h-11 rounded-xl font-sport font-black text-sm uppercase transition-all border',
                  numTimes === qtd
                    ? 'bg-[#FF087F] text-white border-[#FF087F] shadow-lg shadow-[#FF087F]/30 scale-[1.02]'
                    : 'bg-[#1C2635] text-[#9AA7B8] border-[#273244] hover:text-white hover:border-[#FF087F]/40'
                )}
              >
                {qtd} Times
              </button>
            ))}
          </div>
          <span className="text-[11px] text-[#9AA7B8]">
            Selecione entre 2 e 6 equipes para disputarem o rachão.
          </span>
        </div>

        {/* Jogadores por Equipe */}
        <div className="rounded-2xl border border-[#273244] bg-[#111722] p-5 space-y-3 shadow-md">
          <label className="text-xs font-sport uppercase tracking-wider text-[#F4F6FA] flex items-center gap-2">
            <Users size={16} className="text-[#A3FF12]" /> Atletas por Equipe
          </label>
          <div className="flex items-center gap-2">
            {[4, 5, 6, 7, 8].map((qtd) => (
              <button
                key={qtd}
                type="button"
                onClick={() => setJogadoresPorTime(qtd)}
                className={cn(
                  'flex-1 h-11 rounded-xl font-sport font-black text-sm uppercase transition-all border',
                  jogadoresPorTime === qtd
                    ? 'bg-[#A3FF12] text-black border-[#A3FF12] shadow-lg shadow-[#A3FF12]/30 scale-[1.02]'
                    : 'bg-[#1C2635] text-[#9AA7B8] border-[#273244] hover:text-white hover:border-[#A3FF12]/40'
                )}
              >
                {qtd} Atletas
              </button>
            ))}
          </div>
          <span className="text-[11px] text-[#9AA7B8]">
            Número fixado para balanceamento e montagem dos elencos.
          </span>
        </div>
      </div>

      {/* Grade de Configuração dos Times */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-sport font-black uppercase tracking-wider text-[#F4F6FA] flex items-center gap-2">
            <Palette size={16} className="text-[#38BDF8]" /> Cores e Logotipos Oficiais das Equipes
          </h2>
          {temCoresDuplicadas && (
            <span className="text-xs text-amber-400 font-sport uppercase flex items-center gap-1">
              <AlertCircle size={14} /> Existem equipes com cores repetidas
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {teams.map((team, idx) => {
            const visual = getTeamConfig(team.cor);

            return (
              <div
                key={team.numero}
                className={cn(
                  'rounded-2xl border p-4 transition-all flex flex-col justify-between gap-4 bg-[#111722] shadow-lg',
                  visual.border
                )}
              >
                {/* Cabeçalho do Card com Logo Oficial */}
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-[#1C2635] border border-[#273244] p-1.5 flex items-center justify-center shrink-0 shadow-md">
                    <img
                      src={visual.logo}
                      alt={team.nome}
                      className="w-full h-full object-contain drop-shadow"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <span className="text-[10px] font-sport font-black uppercase tracking-wider text-[#9AA7B8] block">
                      Equipe #{team.numero}
                    </span>
                    <Input
                      value={team.nome}
                      onChange={(e) => handleNameChange(idx, e.target.value)}
                      className="bg-[#1C2635] border-[#273244] text-[#F4F6FA] h-8 text-xs font-sport uppercase font-bold rounded-lg px-2 mt-0.5"
                    />
                  </div>
                </div>

                {/* Seletor de Cores Oficiais */}
                <div className="space-y-1.5 pt-2 border-t border-[#273244]">
                  <span className="text-[10px] font-sport uppercase text-[#9AA7B8] block">
                    Cor Oficial:
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {availableColors.map((cor) => {
                      const cConfig = getTeamConfig(cor);
                      const isSelected = team.cor.toLowerCase() === cor.toLowerCase();

                      return (
                        <button
                          key={cor}
                          type="button"
                          onClick={() => handleColorChange(idx, cor)}
                          title={cor}
                          className={cn(
                            'h-8 rounded-lg text-[10px] font-sport font-bold uppercase border transition-all flex items-center justify-center gap-1',
                            isSelected
                              ? 'border-white bg-[#1C2635] text-white shadow-md font-black scale-105'
                              : 'border-[#273244] bg-[#080B12]/60 text-[#9AA7B8] hover:border-white/30'
                          )}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: cConfig.primaryHex }}
                          />
                          <span className="truncate">{cor.slice(0, 3)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Ação Inferior */}
      <div className="flex items-center justify-between pt-6 border-t border-[#273244]">
        <Button
          variant="outline"
          onClick={() => navigate('/rachoes')}
          className="bg-[#1C2635] border-[#273244] text-[#9AA7B8] hover:text-white font-sport uppercase tracking-wider text-xs h-11 px-5"
        >
          Cancelar
        </Button>

        <Button
          onClick={handleSalvar}
          disabled={updateConfigMutation.isPending || isBloqueado}
          className={cn(
            "bg-gradient-to-r from-[#A3FF12] to-[#8BE600] text-[#080B12] hover:opacity-90 font-sport font-black uppercase tracking-wider text-xs h-11 px-6 shadow-lg shadow-[#A3FF12]/20",
            isBloqueado && "opacity-50 cursor-not-allowed bg-gray-700 text-gray-400 shadow-none from-gray-700 to-gray-800"
          )}
        >
          {updateConfigMutation.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Salvando...
            </>
          ) : isBloqueado ? (
            <>
              Configuração Bloqueada (Evento Finalizado)
            </>
          ) : (
            <>
              Salvar e Prosseguir para Atletas <ArrowRight className="ml-2 h-4 w-4" />
            </>
          )}
        </Button>
      </div>

      {/* Modal de Confirmação de Exclusão de Rachão */}
      {isDeleteModalOpen && rachao && (
        <div className="fixed inset-0 z-[1200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-md rounded-2xl border border-red-500/30 bg-[#111722] p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-[#273244]">
              <div className="w-10 h-10 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0">
                <Trash2 size={20} />
              </div>
              <div>
                <h3 className="text-base font-sport font-black uppercase tracking-wider text-[#F4F6FA]">
                  Excluir Rachão #{rachao.id}
                </h3>
                <p className="text-xs text-[#9AA7B8]">
                  Data: {rachao.data}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-3.5 space-y-2">
              <p className="text-xs text-[#F4F6FA] font-medium leading-relaxed">
                Tem certeza que deseja excluir o <strong>Rachão #{rachao.id}</strong>?
              </p>
              <p className="text-[11px] text-[#9AA7B8]">
                Esta ação apagará permanentemente a estrutura de equipes, confirmações e partidas deste evento.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#273244]">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsDeleteModalOpen(false)}
                disabled={deleteRachaoMutation.isPending}
                className="bg-[#1C2635] border-[#273244] text-[#9AA7B8] hover:text-white font-sport uppercase text-xs h-10 px-4"
              >
                Cancelar
              </Button>

              <Button
                size="sm"
                onClick={async () => {
                  setIsDeleteModalOpen(false);
                  try {
                    await deleteRachaoMutation.mutateAsync(rachao.id);
                    toast.success('Rachão excluído com sucesso!');
                    navigate('/rachoes');
                  } catch (e: any) {
                    console.error('Erro ao deletar rachao:', e);
                    toast.error('Erro ao excluir rachão.');
                  }
                }}
                disabled={deleteRachaoMutation.isPending}
                className="bg-red-600 hover:bg-red-700 text-white font-sport font-black uppercase text-xs h-10 px-5 shadow-lg shadow-red-600/30"
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Confirmar Exclusão
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
