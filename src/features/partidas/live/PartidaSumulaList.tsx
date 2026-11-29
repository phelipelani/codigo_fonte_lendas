import React from 'react';
import { Trash2, ClipboardList } from 'lucide-react';
import { cn } from '@/lib/utils';
import { LiveEvent, LiveTeam } from './types';

interface Props {
  eventos: LiveEvent[];
  timeA: LiveTeam | null;
  timeB: LiveTeam | null;
  onRequestDelete: (evento: LiveEvent) => void;
}

const formatTempo = (segundos: number): string => {
  const s = Math.max(0, Math.floor(segundos || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
};

export const PartidaSumulaList: React.FC<Props> = ({
  eventos,
  timeA,
  timeB,
  onRequestDelete,
}) => {
  // Não exibe eventos redundantes de tipo 'assistencia' se o gol já traz nome_assistente/assist_por_jogador_id
  const visibleEvents = eventos.filter((ev) => ev.tipo !== 'assistencia');

  const resolveTeamName = (ev: LiveEvent): string => {
    if (ev.tipo === 'gol_contra') {
      // Em gol_contra, ev.time_id é o time que cometeu; a equipe beneficiada é a outra
      if (timeA && ev.time_id === timeA.id) return timeB?.nome || 'Adversário';
      if (timeB && ev.time_id === timeB.id) return timeA?.nome || 'Adversário';
    }
    if (timeA && ev.time_id === timeA.id) return timeA.nome;
    if (timeB && ev.time_id === timeB.id) return timeB.nome;
    return ev.nome_time || 'Equipe';
  };

  const resolveOpponentTeamName = (ev: LiveEvent): string => {
    if (timeA && ev.time_id === timeA.id) return timeA.nome;
    if (timeB && ev.time_id === timeB.id) return timeB.nome;
    return ev.nome_time || 'Adversário';
  };

  return (
    <section
      aria-label="Súmula da Partida"
      className="bg-[#1B2637] border border-[#273244] rounded-2xl overflow-hidden shadow-lg"
    >
      <div className="px-4 py-2.5 border-b border-[#273244] flex items-center justify-between bg-[#1B2637]">
        <div className="flex items-center gap-2">
          <ClipboardList size={16} className="text-[#FF0B87]" />
          <h2 className="font-sport font-black uppercase tracking-wider text-xs text-white">
            SÚMULA DA PARTIDA
          </h2>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-[#101722] border border-[#273244] text-[11px] font-mono font-bold text-[#9AA7B8]">
          {visibleEvents.length}
        </span>
      </div>

      {visibleEvents.length === 0 ? (
        <div className="px-4 py-5 text-center text-xs text-[#9AA7B8]">
          Nenhum evento registrado nesta partida ainda.
        </div>
      ) : (
        <div className="divide-y divide-[#273244]/70 max-h-72 overflow-y-auto">
          {visibleEvents.map((ev) => {
            const isGoal = ev.tipo === 'gol' || ev.tipo === 'gol_goleiro' || ev.tipo === 'gol_contra';
            const teamName = resolveTeamName(ev);

            return (
              <div
                key={ev.id}
                className="px-3.5 py-2.5 flex items-center justify-between gap-2.5 hover:bg-[#101722]/40 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {/* Tempo */}
                  <span className="font-mono text-xs font-bold text-[#9AA7B8] bg-[#101722] border border-[#273244] px-2 py-1 rounded-lg shrink-0 tabular-nums">
                    {formatTempo(ev.tempo_segundos)}
                  </span>

                  {/* Ícone do evento */}
                  {isGoal ? (
                    <span className="text-base shrink-0" aria-hidden="true">
                      ⚽
                    </span>
                  ) : (
                    <span
                      className={cn(
                        'w-3.5 h-5 rounded-sm shrink-0 shadow-sm',
                        ev.tipo === 'cartao_amarelo' && 'bg-[#FACC15]',
                        ev.tipo === 'cartao_azul' && 'bg-[#3B82F6]',
                        ev.tipo === 'cartao_vermelho' && 'bg-[#EF4444]'
                      )}
                      aria-hidden="true"
                    />
                  )}

                  {/* Descrição */}
                  <div className="min-w-0 flex-1">
                    {isGoal ? (
                      <>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-sport font-black text-xs text-white uppercase truncate">
                            {ev.tipo === 'gol_contra' ? `Gol Contra — ${teamName}` : `Gol — ${teamName}`}
                          </span>
                          {ev.tipo === 'gol_goleiro' && (
                            <span className="px-1.5 py-0.5 rounded bg-[#FF0B87]/20 border border-[#FF0B87]/40 text-[9px] font-sport font-black uppercase text-[#FF0B87]">
                              GOL DO GOLEIRO
                            </span>
                          )}
                          {ev.tipo === 'gol_contra' && (
                            <span className="px-1.5 py-0.5 rounded bg-[#EF4148]/20 border border-[#EF4148]/40 text-[9px] font-sport font-black uppercase text-[#EF4148]">
                              CONTRA ({resolveOpponentTeamName(ev)})
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#9AA7B8] truncate">
                          <span className="text-white font-semibold">{ev.nome_jogador}</span>
                          {ev.nome_assistente ? (
                            <span> · Passe: {ev.nome_assistente}</span>
                          ) : ev.tipo !== 'gol_contra' ? (
                            <span> · Jogada Individual</span>
                          ) : null}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-sport font-black text-xs text-white uppercase truncate">
                          {ev.tipo === 'cartao_amarelo' && 'Cartão Amarelo'}
                          {ev.tipo === 'cartao_azul' && 'Cartão Azul'}
                          {ev.tipo === 'cartao_vermelho' && 'Cartão Vermelho'}
                          {' — '}
                          {teamName}
                        </p>
                        <p className="text-xs text-[#9AA7B8] truncate">
                          <span className="text-white font-semibold">{ev.nome_jogador}</span>
                        </p>
                      </>
                    )}
                  </div>
                </div>

                {/* Excluir Evento */}
                <button
                  type="button"
                  aria-label={`Excluir evento de ${ev.nome_jogador}`}
                  onClick={() => onRequestDelete(ev)}
                  className="w-9 h-9 rounded-xl bg-[#101722] border border-[#273244] hover:border-[#EF4148] hover:bg-[#EF4148]/15 text-[#9AA7B8] hover:text-[#EF4148] flex items-center justify-center shrink-0 transition-colors"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
