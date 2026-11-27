// Arquivo: src/features/presenca/routes/RachaPage.tsx
//
// Tela principal de gestão de presença/racha. Tabs:
//   1. Lista atual    — confirmados / pendentes / ausentes da semana
//   2. Jogadores      — CRUD do bot (adicionar/editar/desativar)
//   3. Comunicado     — mensagem em massa
//   4. Configurações  — dia, horário, local, intervalos
//   5. Logs           — ultimas linhas do bot.log

import * as React from 'react';
import { motion } from 'framer-motion';
import {
  Calendar,
  Users,
  Megaphone,
  Settings,
  ScrollText,
  RefreshCw,
  Send,
  Lock,
  Unlock,
  MessageCircle,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';

import {
  usePresencaDados,
  useDispararLista,
  useFecharLista,
  useRecarregarLista,
  useReenviarConvocacao,
  useSincronizarRespostas,
} from '../api/presencaApi';

import { ListaAtualTab } from '../components/ListaAtualTab';
import { JogadoresTab } from '../components/JogadoresTab';
import { ComunicadoTab } from '../components/ComunicadoTab';
import { ConfigTab } from '../components/ConfigTab';
import { LogsTab } from '../components/LogsTab';

type TabId = 'lista' | 'jogadores' | 'comunicado' | 'config' | 'logs';

type TabDef = {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
};

const TABS: TabDef[] = [
  { id: 'lista', label: 'Lista atual', icon: Calendar },
  { id: 'jogadores', label: 'Jogadores', icon: Users, adminOnly: true },
  { id: 'comunicado', label: 'Comunicado', icon: Megaphone, adminOnly: true },
  { id: 'config', label: 'Configurações', icon: Settings, adminOnly: true },
  { id: 'logs', label: 'Logs', icon: ScrollText, adminOnly: true },
];

export const RachaPage: React.FC = () => {
  const { isAdmin } = useAuth();
  const [tab, setTab] = React.useState<TabId>('lista');
  const { data: dados } = usePresencaDados();

  // Não-admin enxerga apenas a aba "Lista atual"
  const tabsVisiveis = React.useMemo(
    () => TABS.filter((t) => !t.adminOnly || isAdmin),
    [isAdmin]
  );

  const dispararMut = useDispararLista();
  const fecharMut = useFecharLista();
  const recarregarMut = useRecarregarLista();
  const reenviarMut = useReenviarConvocacao();
  const sincronizarMut = useSincronizarRespostas();

  const lista = dados?.lista ?? null;

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* ===== Header ===== */}
      <header>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="h-2 w-2 rounded-full bg-[#A3FF12] animate-pulse" />
              <span className="text-[11px] font-sport font-black uppercase tracking-widest text-[#A3FF12]">
                Bot de Presença WhatsApp
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-sport font-black uppercase tracking-wider text-[#F4F6FA]">
              Racha — Gestão de Presença
            </h1>
            <p className="mt-1 text-xs sm:text-sm font-sans text-[#9AA7B8]">
              Controle de confirmações, lista de espera e convocações automáticas
            </p>
          </div>

          {/* Botões de ação globais — somente admin, e se já existe lista */}
          {lista && isAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => sincronizarMut.mutate()}
                disabled={sincronizarMut.isPending}
                title="Busca mensagens enviadas enquanto o bot estava fora e atualiza a lista"
                className="bg-[#1C2635] border-[#273244] text-[#F4F6FA] hover:text-[#A3FF12] hover:border-[#A3FF12]/50 font-sport uppercase tracking-wider text-xs"
              >
                <Zap className={cn('mr-1.5 h-3.5 w-3.5 text-[#A3FF12]', sincronizarMut.isPending && 'animate-pulse')} />
                {sincronizarMut.isPending ? 'Sincronizando...' : 'Sincronizar'}
              </Button>

              <Button
                size="sm"
                variant="outline"
                onClick={() => reenviarMut.mutate()}
                disabled={reenviarMut.isPending || !!lista?.fechado}
                title="Reenvia a mensagem de convocação para quem ainda não respondeu"
                className="bg-[#1C2635] border-[#273244] text-[#22C55E] hover:bg-[#22C55E]/10 hover:border-[#22C55E]/40 font-sport uppercase tracking-wider text-xs"
              >
                <MessageCircle className={cn('mr-1.5 h-3.5 w-3.5', reenviarMut.isPending && 'animate-pulse')} />
                {reenviarMut.isPending ? 'Enviando...' : 'Reenviar convocação'}
              </Button>

              <Button
                size="sm"
                variant="outline"
                onClick={() => recarregarMut.mutate()}
                disabled={recarregarMut.isPending}
                className="bg-[#1C2635] border-[#273244] text-[#38BDF8] hover:bg-[#38BDF8]/10 hover:border-[#38BDF8]/40 font-sport uppercase tracking-wider text-xs"
              >
                <RefreshCw className={cn('mr-1.5 h-3.5 w-3.5', recarregarMut.isPending && 'animate-spin')} />
                Reenviar relatório
              </Button>

              <Button
                size="sm"
                variant="outline"
                onClick={() => fecharMut.mutate()}
                disabled={fecharMut.isPending}
                className={cn(
                  'bg-[#1C2635] border-[#273244] font-sport uppercase tracking-wider text-xs transition-colors',
                  lista.fechado
                    ? 'text-[#22C55E] hover:bg-[#22C55E]/10 hover:border-[#22C55E]/40'
                    : 'text-[#F59E0B] hover:bg-[#F59E0B]/10 hover:border-[#F59E0B]/40'
                )}
              >
                {lista.fechado ? (
                  <>
                    <Unlock className="mr-1.5 h-3.5 w-3.5 text-[#22C55E]" /> Reabrir lista
                  </>
                ) : (
                  <>
                    <Lock className="mr-1.5 h-3.5 w-3.5 text-[#F59E0B]" /> Fechar lista
                  </>
                )}
              </Button>
            </div>
          )}

          {!lista && isAdmin && (
            <Button
              onClick={() => dispararMut.mutate()}
              disabled={dispararMut.isPending}
              size="sm"
              className="bg-gradient-to-r from-[#A3FF12] to-[#8BE600] text-[#080B12] hover:opacity-90 font-sport font-black uppercase tracking-wider shadow-lg shadow-[#A3FF12]/20"
            >
              <Send className="mr-2 h-4 w-4" />
              {dispararMut.isPending ? 'Disparando...' : 'Disparar lista nova'}
            </Button>
          )}
        </div>
      </header>

      {/* ===== Status banner ===== */}
      {lista && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className={cn(
            'flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 backdrop-blur-md shadow-lg',
            lista.fechado
              ? 'bg-[#111722] border-[#F59E0B]/30'
              : 'bg-[#111722] border-[#22C55E]/30'
          )}
        >
          <div className="flex items-center gap-3">
            <span
              className={cn(
                'inline-flex h-3 w-3 rounded-full',
                lista.fechado ? 'bg-[#F59E0B]' : 'bg-[#22C55E] animate-pulse'
              )}
            />
            <div>
              <div className="text-[10px] font-sport font-black uppercase tracking-widest text-[#9AA7B8]">
                Lista de {dados?.config?.dia_racha || 'Racha'}
              </div>
              <div className="text-sm sm:text-base font-sport font-black uppercase tracking-wider text-[#F4F6FA]">
                {lista.data_racha} • {lista.fechado ? 'Fechada' : 'Aberta'}
                {lista.disparado && !lista.fechado && ' • Convocação Disparada'}
              </div>
            </div>
          </div>
          {dados?.config && (
            <div className="text-xs sm:text-sm font-sans text-[#9AA7B8] flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-[#1C2635] border border-[#273244] text-[#F4F6FA]">
                {dados.config.local_racha}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-[#1C2635] border border-[#273244] text-[#A3FF12] font-sport font-bold">
                {dados.config.horario_racha}
              </span>
            </div>
          )}
        </motion.div>
      )}

      {/* ===== Tabs ===== */}
      <div className="overflow-x-auto pb-1">
        <div className="flex min-w-max items-center gap-1 rounded-2xl border border-[#273244] bg-[#111722] p-1.5 shadow-md">
          {tabsVisiveis.map((t) => {
            const Icon = t.icon;
            const ativo = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  'flex items-center gap-2 rounded-xl px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-sport font-bold uppercase tracking-wider transition-all',
                  ativo
                    ? 'bg-[#1C2635] text-[#F4F6FA] border border-[#FF087F]/40 shadow-sm shadow-[#FF087F]/20 font-black'
                    : 'text-[#9AA7B8] hover:text-[#F4F6FA] hover:bg-[#1C2635]/50'
                )}
              >
                <Icon className={cn('h-4 w-4', ativo ? 'text-[#FF087F]' : 'text-[#9AA7B8]')} />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ===== Conteúdo ===== */}
      <motion.div
        key={tab}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
      >
        {tab === 'lista' && <ListaAtualTab />}
        {tab === 'jogadores' && isAdmin && <JogadoresTab />}
        {tab === 'comunicado' && isAdmin && <ComunicadoTab />}
        {tab === 'config' && isAdmin && <ConfigTab />}
        {tab === 'logs' && isAdmin && <LogsTab />}
      </motion.div>
    </div>
  );
};

export default RachaPage;
