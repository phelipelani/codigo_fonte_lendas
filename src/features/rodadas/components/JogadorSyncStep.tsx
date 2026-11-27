// Arquivo: src/features/rodadas/components/JogadorSyncStep.tsx
import * as React from 'react';
import {
  Users,
  ClipboardList,
  Sparkles,
  Download,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Search,
  ArrowRight,
  Shield,
  HelpCircle,
  Loader2,
  UserCheck,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import { Input } from '@/components/ui/Input';
import { useSyncJogadores } from '../api/useSyncJogadores';
import { useJogadores } from '@/features/jogadores/api/useJogadores';
import { usePresencaDados } from '@/features/presenca/api/presencaApi';
import { resolveParticipants, cleanRawPlayerName, type AmbiguousMatch } from '../utils/identityResolver';
import { getOfficialOverall } from '../utils/overallResolver';
import { Jogador } from '@/@types';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

type JogadorSyncStepProps = {
  rodadaId: number;
  onNext?: () => void;
};

export const JogadorSyncStep: React.FC<JogadorSyncStepProps> = ({ rodadaId, onNext }) => {
  const [activeMode, setActiveMode] = React.useState<'importar' | 'colar' | 'buscar'>('importar');
  const [listaTexto, setListaTexto] = React.useState('');
  const [buscaNome, setBuscaNome] = React.useState('');
  const [participantes, setParticipantes] = React.useState<Jogador[]>([]);
  const [ambiguousItems, setAmbiguousItems] = React.useState<AmbiguousMatch[]>([]);
  const [unmatchedItems, setUnmatchedItems] = React.useState<string[]>([]);

  // APIs
  const { data: todosJogadores = [], isLoading: loadingTodos } = useJogadores();
  const { data: presencaDados, isLoading: loadingPresenca } = usePresencaDados();
  const syncMutation = useSyncJogadores(rodadaId);

  // Importação direta da lista de presença do bot
  const handleImportarPresenca = () => {
    if (!presencaDados?.jogadores?.confirmados || presencaDados.jogadores.confirmados.length === 0) {
      toast.error('Nenhum jogador confirmado encontrado na lista de presença ativa.');
      return;
    }

    const confirmados = presencaDados.jogadores.confirmados;
    const nomesTexto = confirmados.map((c) => c.nome);

    const { matched, ambiguous, unmatched, duplicatedIgnored } = resolveParticipants(
      nomesTexto,
      todosJogadores
    );

    // Adiciona participantes sem duplicar IDs
    setParticipantes((prev) => {
      const idsExistentes = new Set(prev.map((p) => p.id));
      const novos = matched.filter((m) => !idsExistentes.has(m.id));
      return [...prev, ...novos];
    });

    setAmbiguousItems(ambiguous);
    setUnmatchedItems(unmatched);

    if (duplicatedIgnored.length > 0) {
      toast.info(`${duplicatedIgnored.length} registro(s) duplicado(s) foram ignorados.`);
    }

    toast.success(`${matched.length} jogador(es) vinculados da presença!`);
  };

  // Processa texto colado do WhatsApp
  const handleProcessarTexto = () => {
    const linhas = listaTexto.split('\n').filter((l) => l.trim().length > 0);
    if (linhas.length === 0) {
      toast.error('Cole a lista de jogadores confirmados para processar.');
      return;
    }

    const { matched, ambiguous, unmatched, duplicatedIgnored } = resolveParticipants(
      linhas,
      todosJogadores
    );

    setParticipantes((prev) => {
      const idsExistentes = new Set(prev.map((p) => p.id));
      const novos = matched.filter((m) => !idsExistentes.has(m.id));
      return [...prev, ...novos];
    });

    setAmbiguousItems(ambiguous);
    setUnmatchedItems(unmatched);

    if (duplicatedIgnored.length > 0) {
      toast.info(`${duplicatedIgnored.length} jogador(es) já estavam na lista.`);
    }

    toast.success(`${matched.length} participante(s) identificados com sucesso!`);
    setListaTexto('');
  };

  // Adicionar jogador avulso da busca
  const handleAdicionarJogador = (jogador: Jogador) => {
    if (participantes.some((p) => p.id === jogador.id)) {
      toast.error(`${jogador.nome} já está na lista deste rachão!`);
      return;
    }
    setParticipantes((prev) => [...prev, jogador]);
    toast.success(`${jogador.nome} adicionado aos participantes.`);
    setBuscaNome('');
  };

  // Remover participante da lista
  const handleRemoverParticipante = (id: number) => {
    setParticipantes((prev) => prev.filter((p) => p.id !== id));
  };

  // Resolver caso ambíguo escolhendo um candidato
  const handleEscolherCandidato = (candidato: Jogador, index: number) => {
    if (participantes.some((p) => p.id === candidato.id)) {
      toast.error(`${candidato.nome} já está na lista!`);
    } else {
      setParticipantes((prev) => [...prev, candidato]);
      toast.success(`${candidato.nome} vinculado com sucesso.`);
    }
    setAmbiguousItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Enviar lista e avançar
  const handleAvancar = () => {
    if (participantes.length < 4) {
      toast.error('Adicione pelo menos 4 jogadores para avançar.');
      return;
    }

    syncMutation.mutate(
      {
        jogador_ids: participantes.map((p) => p.id),
      },
      {
        onSuccess: () => {
          if (onNext) onNext();
        },
      }
    );
  };

  const confirmadosPresencaQtd = presencaDados?.jogadores?.confirmados?.length || 0;

  // Filtragem na busca manual
  const jogadoresFiltrados = React.useMemo(() => {
    if (!buscaNome.trim()) return [];
    const term = buscaNome.toLowerCase();
    const idsNaLista = new Set(participantes.map((p) => p.id));
    return todosJogadores
      .filter((j) => !idsNaLista.has(j.id) && j.nome.toLowerCase().includes(term))
      .slice(0, 6);
  }, [buscaNome, todosJogadores, participantes]);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#273244]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="h-2 w-2 rounded-full bg-[#A3FF12] animate-pulse" />
            <span className="text-[10px] font-sport font-black uppercase tracking-widest text-[#A3FF12]">
              Etapa 1 • Identidade Permanente
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-sport font-black uppercase tracking-wider text-[#F4F6FA]">
            Sincronizar Participantes do Rachão
          </h2>
          <p className="text-xs sm:text-sm text-[#9AA7B8] mt-0.5">
            Construa a lista de confirmados a partir dos cadastros oficiais sem duplicidades ou notas fictícias.
          </p>
        </div>

        {/* Contador rápido */}
        <div className="flex items-center gap-3 bg-[#1C2635] border border-[#273244] px-4 py-2.5 rounded-2xl">
          <Users className="h-5 w-5 text-[#A3FF12]" />
          <div>
            <div className="text-[10px] uppercase font-sport font-bold tracking-wider text-[#9AA7B8]">
              Participantes Únicos
            </div>
            <div className="text-xl font-sport font-black text-[#F4F6FA] leading-none">
              {participantes.length} <span className="text-xs text-[#9AA7B8] font-normal">atletas</span>
            </div>
          </div>
        </div>
      </div>

      {/* Abas de Entrada */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveMode('importar')}
          className={cn(
            'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-sport font-bold uppercase tracking-wider transition-all',
            activeMode === 'importar'
              ? 'bg-[#FF087F] text-white shadow-lg shadow-[#FF087F]/20'
              : 'bg-[#1C2635] text-[#9AA7B8] hover:text-white border border-[#273244]'
          )}
        >
          <Download size={14} /> Importar do Racha ({confirmadosPresencaQtd})
        </button>

        <button
          type="button"
          onClick={() => setActiveMode('colar')}
          className={cn(
            'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-sport font-bold uppercase tracking-wider transition-all',
            activeMode === 'colar'
              ? 'bg-[#FF087F] text-white shadow-lg shadow-[#FF087F]/20'
              : 'bg-[#1C2635] text-[#9AA7B8] hover:text-white border border-[#273244]'
          )}
        >
          <ClipboardList size={14} /> Colar do WhatsApp
        </button>

        <button
          type="button"
          onClick={() => setActiveMode('buscar')}
          className={cn(
            'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-sport font-bold uppercase tracking-wider transition-all',
            activeMode === 'buscar'
              ? 'bg-[#FF087F] text-white shadow-lg shadow-[#FF087F]/20'
              : 'bg-[#1C2635] text-[#9AA7B8] hover:text-white border border-[#273244]'
          )}
        >
          <Search size={14} /> Adicionar por Busca
        </button>
      </div>

      {/* Painel do Modo Selecionado */}
      <div className="rounded-2xl border border-[#273244] bg-[#111722] p-5 shadow-lg">
        {activeMode === 'importar' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-sport font-bold uppercase tracking-wider text-[#F4F6FA]">
                  Lista Ativa do Bot de Presença
                </h3>
                <p className="text-xs text-[#9AA7B8] mt-0.5">
                  Importa automaticamente todos os atletas confirmados no WhatsApp nesta semana.
                </p>
              </div>
              <Button
                onClick={handleImportarPresenca}
                disabled={loadingPresenca || confirmadosPresencaQtd === 0}
                className="bg-gradient-to-r from-[#A3FF12] to-[#8BE600] text-[#080B12] hover:opacity-90 font-sport font-black uppercase tracking-wider text-xs shadow-md shadow-[#A3FF12]/20"
              >
                <Download className="mr-1.5 h-4 w-4" /> Importar {confirmadosPresencaQtd} Confirmados
              </Button>
            </div>
          </div>
        )}

        {activeMode === 'colar' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-sport font-bold uppercase tracking-wider text-[#F4F6FA]">
                Colar Mensagem ou Lista do WhatsApp
              </h3>
              <span className="text-[10px] font-sans text-[#9AA7B8]">
                Remove prefixos ("01", "1)"), emojis e pontuações automaticamente.
              </span>
            </div>
            <Textarea
              value={listaTexto}
              onChange={(e) => setListaTexto(e.target.value)}
              placeholder="01 Lani&#10;02 Gabriel Santana&#10;03 Higor&#10;04 Diego Borges&#10;05 Xan (GL)"
              rows={5}
              className="bg-[#1C2635] border-[#273244] text-[#F4F6FA] text-xs font-mono rounded-xl resize-none"
            />
            <div className="flex justify-end">
              <Button
                onClick={handleProcessarTexto}
                disabled={!listaTexto.trim()}
                className="bg-[#FF087F] hover:bg-[#E0066F] text-white font-sport font-bold uppercase tracking-wider text-xs"
              >
                <Sparkles className="mr-1.5 h-3.5 w-3.5" /> Resolver e Adicionar
              </Button>
            </div>
          </div>
        )}

        {activeMode === 'buscar' && (
          <div className="space-y-3">
            <h3 className="text-sm font-sport font-bold uppercase tracking-wider text-[#F4F6FA]">
              Buscar Atleta Cadastrado
            </h3>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9AA7B8]" />
              <Input
                value={buscaNome}
                onChange={(e) => setBuscaNome(e.target.value)}
                placeholder="Digite o nome do jogador cadastrado..."
                className="pl-9 bg-[#1C2635] border-[#273244] text-[#F4F6FA] text-xs rounded-xl"
              />
            </div>

            {jogadoresFiltrados.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                {jogadoresFiltrados.map((j) => {
                  const ovr = getOfficialOverall(j);
                  return (
                    <div
                      key={j.id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-[#1C2635] border border-[#273244] hover:border-[#A3FF12]/50 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-[#111722] border border-[#273244] flex items-center justify-center font-sport font-bold text-xs text-[#F4F6FA] shrink-0">
                          {j.foto_url ? (
                            <img src={j.foto_url} alt={j.nome} className="w-full h-full rounded-full object-cover" />
                          ) : (
                            j.nome.substring(0, 2).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-sport font-bold uppercase text-[#F4F6FA] truncate">{j.nome}</p>
                          <div className="flex items-center gap-1.5 text-[10px] text-[#9AA7B8]">
                            <span>{j.posicao === 'goleiro' ? 'Goleiro' : 'Linha'}</span>
                            {j.joga_recuado && <span className="text-[#38BDF8]">• Recuado</span>}
                            <span>•</span>
                            <span className={ovr.hasOverall ? 'text-[#A3FF12]' : 'text-amber-400'}>
                              {ovr.hasOverall ? `Nv. ${ovr.nivel}` : 'Sem avaliação'}
                            </span>
                          </div>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleAdicionarJogador(j)}
                        className="bg-[#111722] border-[#273244] text-[#A3FF12] hover:bg-[#A3FF12]/10 font-sport uppercase text-xs h-8 px-2.5 shrink-0"
                      >
                        <Plus size={14} className="mr-1" /> Adicionar
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Avisos de Nomes Ambíguos */}
      {ambiguousItems.length > 0 && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-3">
          <div className="flex items-center gap-2 text-amber-400 font-sport font-bold uppercase text-xs">
            <AlertTriangle size={16} />
            <span>Nomes Ambíguos Encontrados ({ambiguousItems.length}) — Selecione o Atleta Correto:</span>
          </div>
          <div className="space-y-2">
            {ambiguousItems.map((item, idx) => (
              <div key={idx} className="bg-[#1C2635] border border-amber-500/20 p-3 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-sport font-bold text-white uppercase">Entrada: "{item.cleanedName}"</span>
                  <p className="text-[11px] text-[#9AA7B8]">Corresponde a múltiplos cadastros. Qual atleta é este?</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {item.candidates.map((cand) => (
                    <Button
                      key={cand.id}
                      size="sm"
                      onClick={() => handleEscolherCandidato(cand, idx)}
                      className="bg-[#111722] hover:bg-[#A3FF12]/20 border border-[#273244] text-xs font-sport font-bold text-[#F4F6FA] hover:text-[#A3FF12] h-7 px-2"
                    >
                      <UserCheck size={12} className="mr-1" /> {cand.nome} (ID {cand.id})
                    </Button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Avisos de Nomes Não Encontrados */}
      {unmatchedItems.length > 0 && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-4 space-y-2">
          <div className="flex items-center gap-2 text-red-400 font-sport font-bold uppercase text-xs">
            <HelpCircle size={16} />
            <span>Nomes não localizados na base de dados ({unmatchedItems.length}):</span>
          </div>
          <p className="text-xs text-[#9AA7B8]">
            O sistema <strong>não criou cadastros fictícios</strong> para preservar a integridade. Adicione esses atletas manualmente ou cadastre-os na tela de Jogadores:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {unmatchedItems.map((u, i) => (
              <span key={i} className="text-[11px] font-sport font-bold px-2 py-0.5 rounded-lg bg-[#1C2635] text-red-300 border border-red-500/20">
                {u}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Grade de Participantes Confirmados */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-sport font-black uppercase tracking-wider text-[#F4F6FA] flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-[#A3FF12]" />
            Elenco Confirmado ({participantes.length} atletas)
          </h3>
          {participantes.length > 0 && (
            <button
              type="button"
              onClick={() => setParticipantes([])}
              className="text-xs font-sport text-red-400 hover:underline uppercase"
            >
              Limpar Todos
            </button>
          )}
        </div>

        {participantes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#273244] bg-[#111722]/50 p-8 text-center">
            <Users className="mx-auto mb-2 h-8 w-8 text-[#9AA7B8]/40" />
            <p className="text-sm font-sport font-bold uppercase text-[#9AA7B8]">Nenhum participante adicionado ainda</p>
            <p className="text-xs text-[#9AA7B8]/60 mt-0.5">Importe da lista do WhatsApp ou adicione atletas cadastrados acima.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {participantes.map((j, idx) => {
              const ovr = getOfficialOverall(j);
              return (
                <div
                  key={j.id}
                  className="rounded-xl border border-[#273244] bg-[#1C2635] p-3 flex items-center justify-between gap-3 shadow-md hover:border-[#FF087F]/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-[10px] font-sport font-black text-[#9AA7B8] w-4 text-center">
                      {idx + 1}
                    </span>
                    <div className="w-9 h-9 rounded-full bg-[#111722] border border-[#273244] flex items-center justify-center font-sport font-black text-xs text-[#F4F6FA] shrink-0">
                      {j.foto_url ? (
                        <img src={j.foto_url} alt={j.nome} className="w-full h-full rounded-full object-cover" />
                      ) : (
                        j.nome.substring(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-sport font-bold uppercase text-[#F4F6FA] truncate">
                        {j.nome}
                      </p>
                      <div className="flex items-center gap-1.5 text-[10px] text-[#9AA7B8]">
                        <span className="uppercase">{j.posicao === 'goleiro' ? 'Goleiro' : 'Linha'}</span>
                        {j.joga_recuado && <span className="text-[#38BDF8]">• Recuado</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      {ovr.hasOverall ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#A3FF12]/10 border border-[#A3FF12]/30 text-[10px] font-sport font-black text-[#A3FF12]">
                          OVR {ovr.ovr} (Nv.{ovr.nivel})
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/30 text-[9px] font-sport font-bold text-amber-400">
                          Sem avaliação
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoverParticipante(j.id)}
                      className="p-1 rounded-lg text-[#9AA7B8] hover:text-red-400 hover:bg-red-500/10 transition-colors"
                      title="Remover deste rachão"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Barra de Ação Inferior */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-[#273244]">
        <div className="text-xs text-[#9AA7B8]">
          {participantes.length >= 4 ? (
            <span className="text-[#A3FF12] font-bold">✓ {participantes.length} atletas confirmados prontos para marcações e balanceamento.</span>
          ) : (
            <span>Mínimo de 4 atletas para sortear times.</span>
          )}
        </div>

        <Button
          onClick={handleAvancar}
          disabled={syncMutation.isPending || participantes.length < 4}
          size="lg"
          className="bg-gradient-to-r from-[#A3FF12] to-[#8BE600] text-[#080B12] hover:opacity-90 font-sport font-black uppercase tracking-wider text-sm px-6 h-12 shadow-lg shadow-[#A3FF12]/20"
        >
          {syncMutation.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Salvando...
            </>
          ) : (
            <>
              Avançar para Marcações e Balanceamento <ArrowRight className="ml-2 h-4 w-4" />
            </>
          )}
        </Button>
      </div>
    </div>
  );
};
