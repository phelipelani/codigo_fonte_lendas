import React, { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { PartidaLiveArena } from '../PartidaLiveArena';
import { LiveCardType, LiveEvent, LiveGoalkeeper, LiveTeam } from '../types';

const TEAM_A: LiveTeam = {
  id: 1,
  nome: 'Meninos de Vó',
  jogadores: [
    { id: 10, nome: 'Lani', posicao: 'linha' },
    { id: 11, nome: 'Gabriel', posicao: 'linha' },
  ],
};

const TEAM_B: LiveTeam = {
  id: 2,
  nome: 'Shaktar dos Leks',
  jogadores: [
    { id: 20, nome: 'Alan', posicao: 'linha' },
    { id: 21, nome: 'Dieguinho', posicao: 'linha' },
  ],
};

const GOLEIROS: LiveGoalkeeper[] = [
  { id: 100, nome: 'Xan', posicao: 'goleiro' },
  { id: 101, nome: 'Alex', posicao: 'goleiro' },
];

// Harness interativo para testar fluxo real completo (pré-jogo -> em andamento -> pausado -> eventos -> súmula)
const TestArenaHarness: React.FC<{ allowTeamSelection?: boolean }> = ({ allowTeamSelection = true }) => {
  const [timeA, setTimeA] = useState<LiveTeam | null>(allowTeamSelection ? null : TEAM_A);
  const [timeB, setTimeB] = useState<LiveTeam | null>(allowTeamSelection ? null : TEAM_B);
  const [gkA, setGkA] = useState<number | null>(allowTeamSelection ? null : 100);
  const [gkB, setGkB] = useState<number | null>(allowTeamSelection ? null : 101);
  const [isRunning, setIsRunning] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [placarA, setPlacarA] = useState(0);
  const [placarB, setPlacarB] = useState(0);
  const [eventos, setEventos] = useState<LiveEvent[]>([]);

  const handlePlayPause = () => {
    if (isRunning) {
      setIsRunning(false);
    } else {
      setHasStarted(true);
      setIsRunning(true);
    }
  };

  const handleRegistrarGol = ({
    side,
    authorId,
    authorName,
    assistId,
    assistName,
    isGoalkeeperGoal,
    isOwnGoal,
  }: {
    side: 'A' | 'B';
    authorId: number;
    authorName: string;
    assistId: number | null;
    assistName: string | null;
    isGoalkeeperGoal: boolean;
    isOwnGoal: boolean;
  }) => {
    if (side === 'A') setPlacarA((p) => p + 1);
    else setPlacarB((p) => p + 1);

    const teamId = isOwnGoal
      ? side === 'A'
        ? timeB!.id
        : timeA!.id
      : side === 'A'
      ? timeA!.id
      : timeB!.id;

    setEventos((prev) => [
      {
        id: `ev-${prev.length + 1}`,
        tipo: isOwnGoal ? 'gol_contra' : isGoalkeeperGoal ? 'gol_goleiro' : 'gol',
        jogador_id: authorId,
        nome_jogador: authorName,
        time_id: teamId,
        tempo_segundos: 45,
        assist_por_jogador_id: assistId,
        nome_assistente: assistName,
      },
      ...prev,
    ]);
  };

  const handleRegistrarCartao = ({
    side,
    playerId,
    playerName,
    cardType,
  }: {
    side: 'A' | 'B';
    playerId: number;
    playerName: string;
    cardType: LiveCardType;
  }) => {
    const teamId = side === 'A' ? timeA!.id : timeB!.id;
    setEventos((prev) => [
      {
        id: `ev-${prev.length + 1}`,
        tipo: cardType,
        jogador_id: playerId,
        nome_jogador: playerName,
        time_id: teamId,
        tempo_segundos: 60,
      },
      ...prev,
    ]);
  };

  const handleRemoverEvento = (evId: string) => {
    const ev = eventos.find((e) => e.id === evId);
    if (!ev) return;
    if (ev.tipo === 'gol' || ev.tipo === 'gol_goleiro') {
      if (ev.time_id === timeA?.id) setPlacarA((p) => Math.max(0, p - 1));
      else setPlacarB((p) => Math.max(0, p - 1));
    } else if (ev.tipo === 'gol_contra') {
      if (ev.time_id === timeA?.id) setPlacarB((p) => Math.max(0, p - 1));
      else setPlacarA((p) => Math.max(0, p - 1));
    }
    setEventos((prev) => prev.filter((e) => e.id !== evId));
  };

  return (
    <PartidaLiveArena
      tituloHeader="JOGO 01"
      onExit={vi.fn()}
      timeA={timeA}
      timeB={timeB}
      timesDisponiveis={[TEAM_A, TEAM_B]}
      allowTeamSelection={allowTeamSelection}
      onSelectTeam={(side, team) => (side === 'A' ? setTimeA(team) : setTimeB(team))}
      onClearTeam={(side) => (side === 'A' ? setTimeA(null) : setTimeB(null))}
      placarA={placarA}
      placarB={placarB}
      goleirosDisponiveis={GOLEIROS}
      goleiroAId={gkA}
      goleiroBId={gkB}
      onSelectGoleiro={(side, id) => (side === 'A' ? setGkA(id) : setGkB(id))}
      segundos={0}
      isRunning={isRunning}
      hasStarted={hasStarted}
      onPlayPause={handlePlayPause}
      eventos={eventos}
      onRegistrarGol={handleRegistrarGol}
      onRegistrarCartao={handleRegistrarCartao}
      onRemoverEvento={handleRemoverEvento}
      getReservasDisponiveis={() => [{ id: 99, nome: 'Reserva', posicao: 'linha' }]}
      onSubstituirJogador={vi.fn()}
      onEncerrarPartida={vi.fn()}
    />
  );
};

describe('PartidaLiveArena — Experiência Compartilhada Mobile-First (Rachões e Campeonatos)', () => {
  it('1. Estado pré-partida: seleciona times, goleiros, exibe 0x0, 00:00, INICIAR e substituições (sem ENCERRAR PARTIDA)', () => {
    render(<TestArenaHarness allowTeamSelection={true} />);

    expect(screen.getByTestId('placar-time-A').textContent).toBe('0');
    expect(screen.getByTestId('placar-time-B').textContent).toBe('0');
    expect(screen.getByTestId('cronometro-display').textContent).toBe('00:00');
    expect(screen.getByTestId('btn-iniciar-retomar').textContent).toContain('INICIAR');
    expect(screen.getByTestId('btn-substituicao-A')).toBeInTheDocument();
    expect(screen.getByTestId('btn-substituicao-B')).toBeInTheDocument();
    expect(screen.queryByTestId('btn-encerrar-partida')).not.toBeInTheDocument();

    // Seleciona Time A e Time B
    fireEvent.click(screen.getByText('Time A'));
    fireEvent.click(screen.getByText('Meninos de Vó'));
    fireEvent.click(screen.getByText('Time B'));
    fireEvent.click(screen.getByText('Shaktar dos Leks'));

    // Seleciona Goleiro A
    fireEvent.click(screen.getByTestId('btn-goleiro-A'));
    fireEvent.click(screen.getByText('Xan'));

    expect(screen.getByTestId('btn-goleiro-A').textContent).toContain('Xan');
  });

  it('2. Transição INICIAR -> PAUSAR -> RETOMAR: oculta substituições ao rodar e mostra ENCERRAR PARTIDA ao pausar', () => {
    render(<TestArenaHarness allowTeamSelection={false} />);

    // Inicia
    fireEvent.click(screen.getByTestId('btn-iniciar-retomar'));
    expect(screen.getByTestId('btn-pausar')).toBeInTheDocument();
    expect(screen.getByTestId('btn-gol-A').textContent).toContain('Meninos de Vó');
    expect(screen.getByTestId('btn-gol-B').textContent).toContain('Shaktar dos Leks');
    expect(screen.getByTestId('btn-cartao-A').textContent).toContain('Meninos de Vó');
    expect(screen.getByTestId('btn-cartao-B').textContent).toContain('Shaktar dos Leks');
    expect(screen.queryByTestId('btn-substituicao-A')).not.toBeInTheDocument();
    expect(screen.queryByTestId('btn-encerrar-partida')).not.toBeInTheDocument();

    // Pausa
    fireEvent.click(screen.getByTestId('btn-pausar'));
    expect(screen.getByTestId('btn-iniciar-retomar').textContent).toContain('RETOMAR');
    expect(screen.getByTestId('btn-substituicao-A')).toBeInTheDocument();
    expect(screen.getByTestId('btn-encerrar-partida')).toBeInTheDocument();
  });

  it('3. Fluxo de Gol em 2 etapas: cancelar assistência volta ao autor preservando seleção; confirmar registra na súmula e permite excluir', () => {
    render(<TestArenaHarness allowTeamSelection={false} />);

    // Inicia partida
    fireEvent.click(screen.getByTestId('btn-iniciar-retomar'));

    // Abre modal de gol Time A
    fireEvent.click(screen.getByTestId('btn-gol-A'));
    expect(screen.getByText('QUEM FEZ O GOL?')).toBeInTheDocument();

    // Seleciona Lani e confirma para ir para Assistência
    fireEvent.click(screen.getByText('Lani'));
    fireEvent.click(screen.getByRole('button', { name: 'CONFIRMAR' }));

    // Modal de Assistência aberto: Lani não aparece como assistente
    expect(screen.getByText('QUEM DEU O PASSE?')).toBeInTheDocument();
    expect(screen.getByText('JOGADA INDIVIDUAL (SEM PASSE)')).toBeInTheDocument();
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByText('Lani')).not.toBeInTheDocument();

    // Cancela assistência -> volta para seleção de autor mantendo Lani selecionado, troca para Gabriel
    fireEvent.click(screen.getByRole('button', { name: 'CANCELAR' }));
    expect(screen.getByText('QUEM FEZ O GOL?')).toBeInTheDocument();
    expect(screen.getByTestId('placar-time-A').textContent).toBe('0'); // Não gravou gol ainda!

    fireEvent.click(screen.getByText('Gabriel'));
    fireEvent.click(screen.getByRole('button', { name: 'CONFIRMAR' }));

    // Seleciona Lani como assistente e confirma definitivamente
    fireEvent.click(screen.getByText('Lani'));
    fireEvent.click(screen.getByRole('button', { name: 'CONFIRMAR' }));

    // Placar e súmula atualizados
    expect(screen.getByTestId('placar-time-A').textContent).toBe('1');
    expect(screen.getByText(/Gol — Meninos de Vó/i)).toBeInTheDocument();
    expect(screen.getByText(/Passe: Lani/i)).toBeInTheDocument();

    // Excluir evento pela súmula com confirmação
    fireEvent.click(screen.getByLabelText('Excluir evento de Gabriel'));
    expect(screen.getByText('Excluir Evento?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'EXCLUIR' }));

    expect(screen.getByTestId('placar-time-A').textContent).toBe('0');
  });

  it('4. Fluxo de Gol Contra: lista jogadores do time adversário e credita ponto ao time beneficiado', () => {
    render(<TestArenaHarness allowTeamSelection={false} />);
    fireEvent.click(screen.getByTestId('btn-iniciar-retomar'));

    fireEvent.click(screen.getByTestId('btn-gol-A'));
    fireEvent.click(screen.getByText('GOL CONTRA'));
    expect(screen.getByText(/QUEM MARCOU CONTRA\?/i)).toBeInTheDocument();

    // Deve listar Alan (do Time B)
    fireEvent.click(screen.getByText('Alan'));
    fireEvent.click(screen.getByRole('button', { name: 'CONFIRMAR' }));

    expect(screen.getByTestId('placar-time-A').textContent).toBe('1');
    expect(screen.getByText(/Gol Contra — Meninos de Vó/i)).toBeInTheDocument();
  });

  it('5. Fluxo de Cartão em etapa única: seleciona cor e jogador, registra na súmula', () => {
    render(<TestArenaHarness allowTeamSelection={false} />);
    fireEvent.click(screen.getByTestId('btn-iniciar-retomar'));

    fireEvent.click(screen.getByTestId('btn-cartao-B'));
    expect(screen.getByText('APLICAR CARTÃO')).toBeInTheDocument();

    fireEvent.click(screen.getByText('AZUL'));
    fireEvent.click(screen.getByText('Dieguinho'));
    fireEvent.click(screen.getByRole('button', { name: 'CONFIRMAR' }));

    expect(screen.getByText(/Cartão Azul — Shaktar dos Leks/i)).toBeInTheDocument();
  });
});
