// Arquivo: src/features/presenca/components/ListaAtualTab.tsx
import * as React from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  XCircle,
  HelpCircle,
  Bell,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import {
  usePresencaDados,
  usePresencaAcao,
  type JogadorPresenca,
  type StatusJogador,
} from '../api/presencaApi';

type Coluna = {
  id: 'confirmados' | 'pendentes' | 'ausentes' | 'sem_resposta';
  titulo: string;
  icon: React.ComponentType<{ className?: string }>;
  toneClass: string;
  badgeClass: string;
};

const COLUNAS: Coluna[] = [
  {
    id: 'confirmados',
    titulo: 'Confirmados',
    icon: CheckCircle2,
    toneClass: 'border-[#22C55E]/30 bg-[#111722]',
    badgeClass: 'text-[#22C55E] bg-[#22C55E]/10 border-[#22C55E]/20',
  },
  {
    id: 'pendentes',
    titulo: 'Aguardando',
    icon: Clock,
    toneClass: 'border-[#F59E0B]/30 bg-[#111722]',
    badgeClass: 'text-[#F59E0B] bg-[#F59E0B]/10 border-[#F59E0B]/20',
  },
  {
    id: 'ausentes',
    titulo: 'Ausentes',
    icon: XCircle,
    toneClass: 'border-[#EF4444]/30 bg-[#111722]',
    badgeClass: 'text-[#EF4444] bg-[#EF4444]/10 border-[#EF4444]/20',
  },
  {
    id: 'sem_resposta',
    titulo: 'Sem resposta',
    icon: HelpCircle,
    toneClass: 'border-[#273244] bg-[#111722]',
    badgeClass: 'text-[#9AA7B8] bg-[#1C2635] border-[#273244]',
  },
];

export const ListaAtualTab: React.FC = () => {
  const { data, isLoading, isError, refetch } = usePresencaDados();
  const acaoMut = usePresencaAcao();
  const { isAdmin } = useAuth();

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-[#273244] bg-[#111722] p-8 text-center shadow-lg">
        <RefreshCw className="mx-auto mb-3 h-6 w-6 animate-spin text-[#FF087F]" />
        <p className="text-[#9AA7B8] font-sport uppercase tracking-wider text-sm">Carregando lista de presença...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-6 text-center shadow-lg">
        <AlertCircle size={28} className="mx-auto text-[#EF4444] mb-2" />
        <p className="font-sport font-black uppercase tracking-wider text-[#EF4444]">
          Erro ao carregar lista de presença
        </p>
        <p className="text-xs text-[#9AA7B8] mt-1">Verifique a conexão com o servidor do bot</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1C2635] border border-[#273244] text-xs font-sport font-bold uppercase tracking-wider text-[#F4F6FA] hover:text-[#A3FF12] transition-colors"
        >
          <RefreshCw size={12} /> Tentar novamente
        </button>
      </div>
    );
  }

  if (!data?.lista) {
    return (
      <div className="rounded-2xl border border-dashed border-[#273244] bg-[#111722]/80 p-10 text-center shadow-lg">
        <Bell className="mx-auto mb-3 h-10 w-10 text-[#9AA7B8]/40" />
        <h3 className="text-base font-sport font-black uppercase tracking-wider text-[#F4F6FA]">
          Nenhuma lista ativa
        </h3>
        <p className="mt-1.5 text-xs font-sans text-[#9AA7B8] max-w-md mx-auto">
          {isAdmin ? (
            <>
              Use o botão <strong className="text-[#A3FF12]">"Disparar lista nova"</strong> no topo para criar
              uma lista da próxima rodada e enviar a convocação pelo WhatsApp.
            </>
          ) : (
            <>Ainda não há uma lista de racha aberta para esta semana. Volte mais tarde.</>
          )}
        </p>
      </div>
    );
  }

  const grupos = data.jogadores;
  const totalConfirmados = grupos.confirmados.length;
  const totalPendentes = grupos.pendentes.length;
  const totalAusentes = grupos.ausentes.length;
  const totalSemResp = grupos.sem_resposta.length;
  const total = totalConfirmados + totalPendentes + totalAusentes + totalSemResp;

  return (
    <div className="space-y-5">
      {/* Resumo numérico esportivo */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Confirmados', valor: totalConfirmados, border: 'border-[#22C55E]/30', numColor: 'text-[#22C55E]' },
          { label: 'Aguardando', valor: totalPendentes, border: 'border-[#F59E0B]/30', numColor: 'text-[#F59E0B]' },
          { label: 'Ausentes', valor: totalAusentes, border: 'border-[#EF4444]/30', numColor: 'text-[#EF4444]' },
          { label: 'Total de Convocados', valor: total, border: 'border-[#273244]', numColor: 'text-[#FF087F]' },
        ].map((s) => (
          <div
            key={s.label}
            className={cn(
              'rounded-2xl border bg-[#111722] p-4 shadow-lg backdrop-blur-md',
              s.border
            )}
          >
            <div className="text-[10px] uppercase font-sport font-bold tracking-widest text-[#9AA7B8]">
              {s.label}
            </div>
            <div className={cn('text-3xl font-sport font-black tabular-nums mt-0.5', s.numColor)}>
              {s.valor}
            </div>
          </div>
        ))}
      </div>

      {/* Colunas Responsivas */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {COLUNAS.map((col) => {
          const Icon = col.icon;
          const lista = grupos[col.id] ?? [];
          return (
            <div
              key={col.id}
              className={cn('rounded-2xl border backdrop-blur-md p-4 shadow-lg flex flex-col justify-between', col.toneClass)}
            >
              <div>
                <div className="mb-3 flex items-center justify-between pb-2 border-b border-[#273244]/60">
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-[#F4F6FA]" />
                    <h3 className="text-xs font-sport font-black uppercase tracking-wider text-[#F4F6FA]">
                      {col.titulo}
                    </h3>
                  </div>
                  <span className={cn('text-[11px] font-sport font-black px-2 py-0.5 rounded-full border', col.badgeClass)}>
                    {lista.length}
                  </span>
                </div>

                {lista.length === 0 ? (
                  <p className="text-xs text-[#9AA7B8]/50 italic py-6 text-center">Nenhum jogador</p>
                ) : (
                  <ul className="space-y-2">
                    {lista.map((j, idx) => (
                      <JogadorRow
                        key={j.id}
                        jogador={j}
                        ordemConfirmado={col.id === 'confirmados' ? idx + 1 : null}
                        onAcao={(acao) => acaoMut.mutate({ jogador_id: j.id, acao })}
                        isPending={acaoMut.isPending}
                        podeAgir={isAdmin}
                      />
                    ))}
                  </ul>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// =============================================================
// Linha individual de jogador
// =============================================================

type JogadorRowProps = {
  jogador: JogadorPresenca;
  ordemConfirmado: number | null;
  onAcao: (acao: 'confirmar' | 'ausente' | 'aguardando' | 'lembrete') => void;
  isPending: boolean;
  /** Quando false, a linha é só leitura (sem ações) */
  podeAgir?: boolean;
};

const JogadorRow: React.FC<JogadorRowProps> = ({
  jogador,
  ordemConfirmado,
  onAcao,
  isPending,
  podeAgir = true,
}) => {
  const [open, setOpen] = React.useState(false);

  // Não-admin: linha estática, apenas exibe o jogador
  if (!podeAgir) {
    return (
      <li className="rounded-xl border border-[#273244] bg-[#1C2635]/70">
        <div className="w-full flex items-center gap-2.5 p-2.5">
          {ordemConfirmado != null && (
            <span className="flex-shrink-0 inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#22C55E]/15 border border-[#22C55E]/30 text-[#22C55E] text-xs font-sport font-black">
              {ordemConfirmado}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs sm:text-sm font-sport font-bold uppercase tracking-wider text-[#F4F6FA] truncate">
              {jogador.nome}
            </div>
            {jogador.horario_resposta && (
              <div className="text-[10px] font-sans text-[#9AA7B8]">
                {jogador.horario_resposta}
              </div>
            )}
          </div>
          {jogador.nivel && (
            <span className="text-[10px] font-sport font-black text-[#A3FF12] bg-[#A3FF12]/10 border border-[#A3FF12]/30 px-1.5 py-0.5 rounded">
              Nv.{jogador.nivel}
            </span>
          )}
          {jogador.tipo === 'goleiro' && (
            <span className="text-[10px] font-sport font-black text-[#A3FF12] bg-[#A3FF12]/10 border border-[#A3FF12]/30 px-1.5 py-0.5 rounded">
              GL
            </span>
          )}
        </div>
      </li>
    );
  }

  return (
    <li className="rounded-xl border border-[#273244] bg-[#1C2635] hover:border-[#FF087F]/40 transition-colors">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center gap-2.5 p-2.5 text-left"
      >
        {ordemConfirmado != null && (
          <span className="flex-shrink-0 inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#22C55E]/15 border border-[#22C55E]/30 text-[#22C55E] text-xs font-sport font-black">
            {ordemConfirmado}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="text-xs sm:text-sm font-sport font-bold uppercase tracking-wider text-[#F4F6FA] truncate">
            {jogador.nome}
          </div>
          {jogador.horario_resposta && (
            <div className="text-[10px] font-sans text-[#9AA7B8]">
              {jogador.horario_resposta}
            </div>
          )}
        </div>
        {jogador.nivel && (
          <span className="text-[10px] font-sport font-black text-[#A3FF12] bg-[#A3FF12]/10 border border-[#A3FF12]/30 px-1.5 py-0.5 rounded">
            Nv.{jogador.nivel}
          </span>
        )}
        {jogador.tipo === 'goleiro' && (
          <span className="text-[10px] font-sport font-black text-[#A3FF12] bg-[#A3FF12]/10 border border-[#A3FF12]/30 px-1.5 py-0.5 rounded">
            GL
          </span>
        )}
      </button>

      {open && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="border-t border-[#273244] p-2 grid grid-cols-2 gap-1.5 bg-[#080B12]/40 rounded-b-xl"
        >
          <ActionBtn
            label="Confirmar"
            tone="emerald"
            disabled={isPending || jogador.status === 'confirmado'}
            onClick={() => onAcao('confirmar')}
          />
          <ActionBtn
            label="Ausente"
            tone="red"
            disabled={isPending || jogador.status === 'ausente'}
            onClick={() => onAcao('ausente')}
          />
          <ActionBtn
            label="Aguardando"
            tone="amber"
            disabled={isPending || jogador.status === 'aguardando'}
            onClick={() => onAcao('aguardando')}
          />
          <ActionBtn
            label="Lembrete"
            tone="pink"
            disabled={isPending}
            onClick={() => onAcao('lembrete')}
          />
        </motion.div>
      )}
    </li>
  );
};

const TONE_CLASSES: Record<'emerald' | 'red' | 'amber' | 'pink', string> = {
  emerald: 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E] hover:bg-[#22C55E]/20',
  red: 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444] hover:bg-[#EF4444]/20',
  amber: 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B] hover:bg-[#F59E0B]/20',
  pink: 'border-[#FF087F]/40 bg-[#FF087F]/10 text-[#FF087F] hover:bg-[#FF087F]/20',
};

const ActionBtn: React.FC<{
  label: string;
  tone: keyof typeof TONE_CLASSES;
  disabled: boolean;
  onClick: () => void;
}> = ({ label, tone, disabled, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={cn(
      'rounded-lg border px-2 py-1.5 text-[11px] font-sport font-black uppercase tracking-wider transition-all disabled:opacity-30 disabled:cursor-not-allowed',
      TONE_CLASSES[tone]
    )}
  >
    {label}
  </button>
);

export { JogadorRow };
export type { StatusJogador };
