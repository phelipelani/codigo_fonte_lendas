// Arquivo: src/features/rodadas/routes/GerenciarRodadaPage.tsx
import * as React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Loader2, ChevronLeft, Users, Shuffle, CheckCircle, SlidersHorizontal, Scale } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Step } from '@/components/shared/Stepper';
import { useQuery } from '@tanstack/react-query';
import api from '@/api';

// Componentes das Etapas
import { useRodadaJogadores } from '../api/useRodadaJogadores';
import { JogadorSyncStep } from '../components/JogadorSyncStep';
import { ParticipantesRachaoStep } from '../components/ParticipantesRachaoStep';
import { MontarTimesManualStep } from '../components/MontarTimesManualStep';
import { ResultadoTimesStep } from '../components/ResultadoTimesStep';
import { RodadaFinalizadaView } from '../components/RodadaFinalizadaView';

import { Jogador } from '@/@types';
import { TimeManual, useSaveTimes } from '../api/useSaveTimes';
import { useSyncJogadores } from '../api/useSyncJogadores';
import { JogadorComMarcacoes, sorteiarTimesAutomatico } from '../utils/sorteioAutomatico';
import { useLiga } from '@/features/ligas/api/useLigas';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

enum RodadaStep {
  SyncJogadores = 1,
  Participantes = 2,
  MontarManual = 3,
  ExibirTimes = 4,
}

const STEPS: Step[] = [
  { id: 1, label: 'Sincronizar', description: 'Lista de participantes' },
  { id: 2, label: 'Participantes', description: 'Overall oficial e marcações' },
  { id: 3, label: 'Sortear Times', description: 'Composição das equipes' },
  { id: 4, label: 'Confirmar', description: 'Escalação e transparência' },
];

export const GerenciarRodadaPage = () => {
  const { id, rodadaId } = useParams<{ id: string; rodadaId?: string }>();
  const navigate = useNavigate();
  const idRodada = Number(rodadaId || id);
  const idLiga = Number(rodadaId ? id : 0);

  const [participantes, setParticipantes] = React.useState<JogadorComMarcacoes[]>([]);
  const [currentStep, setCurrentStep] = React.useState<RodadaStep>(RodadaStep.SyncJogadores);
  const [jogadoresPorTime, setJogadoresPorTime] = React.useState(5);

  // Hooks de API
  const { data: liga } = useLiga(idLiga);

  const { data: rodadaInfo, isLoading: loadingInfo } = useQuery({
    queryKey: ['rodada', idRodada],
    queryFn: async () => (await api.get(`/rodadas/${idRodada}`)).data,
  });

  const { data: jogadoresNaRodada, isLoading: isLoadingJogadores, isSuccess } = useRodadaJogadores(idRodada);

  const saveTimesMutation = useSaveTimes(idRodada);
  const syncJogadoresMutation = useSyncJogadores(idRodada);

  // Adicionar participante avulso diretamente na Etapa 2
  const handleAdicionarParticipante = (novo: Jogador) => {
    if (participantes.some((p) => p.id === novo.id)) {
      toast.error(`${novo.nome} já está na lista deste rachão.`);
      return;
    }
    const novaLista = [...participantes, novo as JogadorComMarcacoes];
    setParticipantes(novaLista);
    syncJogadoresMutation.mutate({
      jogador_ids: novaLista.map((j) => j.id),
    });
    toast.success(`${novo.nome} adicionado ao rachão!`);
  };

  // Remover participante na Etapa 2
  const handleRemoverParticipante = (id: number) => {
    const novaLista = participantes.filter((p) => p.id !== id);
    setParticipantes(novaLista);
    syncJogadoresMutation.mutate({
      jogador_ids: novaLista.map((j) => j.id),
    });
    toast.info('Jogador removido do rachão.');
  };

  // Sincronizar jogadoresPorTime da configuração do rachão
  React.useEffect(() => {
    if (rodadaInfo?.jogadores_por_time) {
      setJogadoresPorTime(rodadaInfo.jogadores_por_time);
    }
  }, [rodadaInfo]);

  // Definir passo inicial
  React.useEffect(() => {
    if (rodadaInfo?.status !== 'finalizada' && isSuccess && jogadoresNaRodada) {
      if (jogadoresNaRodada.length > 0) {
        setParticipantes(jogadoresNaRodada as JogadorComMarcacoes[]);
        setCurrentStep(RodadaStep.Participantes);
      } else {
        setParticipantes([]);
        setCurrentStep(RodadaStep.SyncJogadores);
      }
    }
  }, [idRodada, isSuccess, jogadoresNaRodada, rodadaInfo]);

  // Executa o sorteio balanceado com as marcações do evento
  const executarSorteio = async (jogadoresAlvo?: JogadorComMarcacoes[]) => {
    try {
      const listaAlvo = jogadoresAlvo || participantes;
      if (listaAlvo.length < 4) {
        toast.error('Adicione pelo menos 4 atletas para sortear.');
        return;
      }

      const numTimesConfig = rodadaInfo?.num_times || rodadaInfo?.config_times?.length;
      const resultado = sorteiarTimesAutomatico(listaAlvo, jogadoresPorTime, numTimesConfig);
      if (resultado.times.length === 0) {
        toast.error('Não foi possível formar times com a configuração atual.');
        return;
      }

      if (resultado.avisos.length > 0) {
        resultado.avisos.forEach((aviso) => toast.info(aviso));
      }

      const configTimes = rodadaInfo?.config_times;

      // Prepara payload com fotografia histórica de Overall e marcações do evento
      const payload = {
        times: resultado.times.map((t, idx) => ({
          nome: configTimes && configTimes[idx] ? configTimes[idx].nome : t.nome,
          jogadores: t.jogadores.map((j) => ({
            id: j.id,
            is_craque: !!j.is_craque,
            is_pe_de_rato: !!j.is_pe_de_rato,
            overall_snapshot: j.overall_snapshot ?? (j.nivel || null),
          })),
        })),
      };

      await saveTimesMutation.mutateAsync(payload);
      setParticipantes(listaAlvo);
      setCurrentStep(RodadaStep.ExibirTimes);
    } catch (error) {
      console.error('Erro ao sortear times:', error);
    }
  };

  // Salvar marcações e sortear
  const handleSalvarESortear = async (jogadoresAtualizados: JogadorComMarcacoes[]) => {
    setParticipantes(jogadoresAtualizados);
    await executarSorteio(jogadoresAtualizados);
  };

  // Ir para montagem manual
  const handleIrParaMontarManual = (jogadoresAtualizados: JogadorComMarcacoes[]) => {
    setParticipantes(jogadoresAtualizados);
    setCurrentStep(RodadaStep.MontarManual);
  };

  // Confirmar montagem manual
  const handleConfirmarTimesManuais = (times: TimeManual[]) => {
    const payload = {
      times: times.map((t) => ({
        nome: t.nome,
        jogadores: t.jogadores.map((j) => ({
          id: j.id,
          is_craque: !!j.is_craque,
          is_pe_de_rato: !!j.is_pe_de_rato,
          overall_snapshot: j.overall_snapshot ?? (j.nivel || null),
        })),
      })),
    };

    saveTimesMutation.mutate(payload, {
      onSuccess: () => setCurrentStep(RodadaStep.ExibirTimes),
    });
  };

  // Render Step Content
  const renderStepContent = () => {
    if (loadingInfo) {
      return (
        <div className="flex flex-col items-center justify-center p-12 gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-[#FF087F]" />
          <span className="text-xs font-sport uppercase tracking-wider text-[#9AA7B8]">
            Carregando rodada...
          </span>
        </div>
      );
    }

    switch (currentStep) {
      case RodadaStep.SyncJogadores:
        return (
          <JogadorSyncStep
            rodadaId={idRodada}
            onNext={() => setCurrentStep(RodadaStep.Participantes)}
          />
        );

      case RodadaStep.Participantes:
        if (isLoadingJogadores) {
          return (
            <div className="flex flex-col items-center justify-center p-12 gap-3">
              <Loader2 className="animate-spin text-[#FF087F]" size={28} />
              <span className="text-xs font-sport uppercase tracking-wider text-[#9AA7B8]">
                Carregando participantes da rodada...
              </span>
            </div>
          );
        }
        return (
          <ParticipantesRachaoStep
            jogadores={participantes.length > 0 ? participantes : ((jogadoresNaRodada || []) as JogadorComMarcacoes[])}
            jogadoresPorTime={jogadoresPorTime}
            numTimes={rodadaInfo?.num_times || rodadaInfo?.config_times?.length}
            onSortearAuto={handleSalvarESortear}
            onMontarManual={handleIrParaMontarManual}
            onAdicionarJogador={handleAdicionarParticipante}
            onRemoverJogador={handleRemoverParticipante}
            isLoading={saveTimesMutation.isPending}
          />
        );

      case RodadaStep.MontarManual:
        return (
          <MontarTimesManualStep
            jogadores={participantes}
            jogadoresPorTime={jogadoresPorTime}
            numTimesConfig={rodadaInfo?.num_times || rodadaInfo?.config_times?.length}
            onConfirmar={handleConfirmarTimesManuais}
            isLoading={saveTimesMutation.isPending}
          />
        );

      case RodadaStep.ExibirTimes:
        return (
          <ResultadoTimesStep
            rodadaId={idRodada}
            ligaId={idLiga}
            onResortear={() => executarSorteio()}
            onAjustarManual={() => setCurrentStep(RodadaStep.MontarManual)}
            isRessorteando={saveTimesMutation.isPending}
          />
        );

      default:
        return <div className="text-[#EF4444] font-sport uppercase">Passo inválido</div>;
    }
  };

  // Rodada Finalizada View
  if (rodadaInfo?.status === 'finalizada') {
    return (
      <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
        <div>
          <Button
            variant="ghost"
            size="sm"
            className="mb-3 bg-[#1C2635] border border-[#273244] text-[#9AA7B8] hover:text-white font-sport uppercase tracking-wider text-xs"
            onClick={() => navigate(-1)}
          >
            <ChevronLeft className="mr-1.5 h-4 w-4" /> Voltar
          </Button>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-sport font-black uppercase tracking-wider text-white">
            Resumo da Rodada
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#9AA7B8]">
            Esta rodada já foi encerrada. Confira a súmula e histórico dos jogos.
          </p>
        </div>
        <RodadaFinalizadaView rodadaId={idRodada} />
      </div>
    );
  }

  // Stepper oficial FutLendas
  const renderStepper = () => (
    <div className="flex items-center justify-between mb-8 overflow-x-auto pb-2">
      {STEPS.map((step, index) => {
        const isCompleted = currentStep > step.id;
        const isCurrent = currentStep === step.id;
        const icons = [Users, SlidersHorizontal, Shuffle, CheckCircle];
        const Icon = icons[index];

        return (
          <React.Fragment key={step.id}>
            <div className="flex flex-col items-center min-w-[80px]">
              <div
                className={cn(
                  'w-11 h-11 rounded-2xl flex items-center justify-center transition-all',
                  isCompleted
                    ? 'bg-gradient-to-br from-[#A3FF12] to-[#22C55E] text-[#080B12] shadow-lg shadow-[#A3FF12]/20 font-black'
                    : isCurrent
                    ? 'bg-gradient-to-br from-[#FF087F] to-[#E0066F] text-white shadow-lg shadow-[#FF087F]/30'
                    : 'bg-[#1C2635] border border-[#273244] text-[#9AA7B8]/40'
                )}
              >
                {isCompleted ? <CheckCircle size={18} strokeWidth={2.5} /> : <Icon size={18} />}
              </div>
              <span
                className={cn(
                  'mt-2 text-xs font-sport uppercase tracking-wider text-center',
                  isCurrent
                    ? 'font-black text-[#FF087F]'
                    : isCompleted
                    ? 'font-bold text-[#A3FF12]'
                    : 'font-semibold text-[#9AA7B8]/50'
                )}
              >
                {step.label}
              </span>
            </div>
            {index < STEPS.length - 1 && (
              <div
                className={cn(
                  'flex-1 h-0.5 mx-2 rounded-full transition-all',
                  isCompleted ? 'bg-gradient-to-r from-[#A3FF12] to-[#FF087F]' : 'bg-[#273244]'
                )}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="mb-3 bg-[#1C2635] border border-[#273244] text-[#9AA7B8] hover:text-white font-sport uppercase tracking-wider text-xs"
          onClick={() => navigate(-1)}
        >
          <ChevronLeft className="mr-1.5 h-4 w-4" /> Voltar
        </Button>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-sport font-black uppercase tracking-wider text-[#F4F6FA]">
          Gerenciar Rachão / Rodada
        </h1>
        <p className="text-xs sm:text-sm text-[#9AA7B8] mt-0.5">
          {liga ? `${liga.nome} • ` : ''}Sorteio balanceado por Overall oficial e marcações de evento
        </p>
      </div>

      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        {renderStepper()}
      </motion.div>

      <motion.div
        key={`${idRodada}-${currentStep}`}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="min-h-[500px] rounded-2xl border border-[#273244] bg-[#111722] backdrop-blur-md p-4 md:p-8 shadow-xl"
      >
        {renderStepContent()}
      </motion.div>
    </div>
  );
};

export default GerenciarRodadaPage;
