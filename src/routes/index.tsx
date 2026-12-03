// Arquivo: src/routes/index.tsx
import React, { lazy } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { LoginPage } from "@/features/auth/routes/LoginPage";
import { CadastroPage } from "@/features/auth/routes/CadastroPage";
import { BetsPage } from '@/features/bets/pages/BetsPage';
import { ProtectedRoute } from "./ProtectedRoute";
import { AppLayout } from "@/components/shared/AppLayout";
import { AtivarContaPage } from "@/features/auth/routes/AtivarContaPage";
import { AuthCallbackPage } from "@/features/auth/routes/AuthCallbackPage";
import { ForgotPasswordPage } from "@/features/auth/routes/ForgotPasswordPage";
import { ResetPasswordPage } from "@/features/auth/routes/ResetPasswordPage";

// Helper resiliente de importação dinâmica com retry automático
function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T } | any>
) {
  return lazy(async () => {
    try {
      const res = await factory();
      return res.default ? res : { default: res };
    } catch {
      // Se falhar (ex: HMR do Vite ou cache de chunks), espera 400ms e tenta novamente
      await new Promise((r) => setTimeout(r, 400));
      const retryRes = await factory();
      return retryRes.default ? retryRes : { default: retryRes };
    }
  });
}

// Lazy loading de todas as rotas protegidas com proteção de retry
const DashboardPage = lazyWithRetry(() => import("@/features/dashboard/routes/DashboardPage").then(m => ({ default: m.DashboardPage })));
const JogadoresPage = lazyWithRetry(() => import("@/features/jogadores/routes/JogadoresPage").then(m => ({ default: m.JogadoresPage })));
const JogadorCreatePage = lazyWithRetry(() => import("@/features/jogadores/routes/JogadorCreatePage").then(m => ({ default: m.JogadorCreatePage })));
const JogadorEditPage = lazyWithRetry(() => import("@/features/jogadores/routes/JogadorEditPage").then(m => ({ default: m.JogadorEditPage })));
const LigasPage = lazyWithRetry(() => import("@/features/ligas/routes/LigasPage").then(m => ({ default: m.LigasPage })));
const RodadasPage = lazyWithRetry(() => import("@/features/rodadas/routes/RodadasPage").then(m => ({ default: m.RodadasPage })));
const GerenciarRodadaPage = lazyWithRetry(() => import("@/features/rodadas/routes/GerenciarRodadaPage").then(m => ({ default: m.GerenciarRodadaPage })));
const PartidasPage = lazyWithRetry(() => import("@/features/rodadas/routes/PartidasPage").then(m => ({ default: m.PartidasPage })));
const RachaoRelatorioFinalPage = lazyWithRetry(() => import("@/features/rodadas/routes/RachaoRelatorioFinalPage").then(m => ({ default: m.RachaoRelatorioFinalPage })));
const RachoesDashboardPage = lazyWithRetry(() => import("@/features/rodadas/routes/RachoesDashboardPage").then(m => ({ default: m.RachoesDashboardPage })));
const ConfigurarEquipesPage = lazyWithRetry(() => import("@/features/rodadas/routes/ConfigurarEquipesPage").then(m => ({ default: m.ConfigurarEquipesPage })));
const HallDaFamaPage = lazyWithRetry(() => import("@/features/HallDaFama/routes/HallDaFamaPage").then(m => ({ default: m.HallDaFamaPage })));
const PartidasGlobalPage = lazyWithRetry(() => import("@/features/partidas/routes/PartidasGlobalPage").then(m => ({ default: m.PartidasGlobalPage })));
const CampeonatosPage = lazyWithRetry(() => import("@/features/campeonatos/routes/CampeonatosPage").then(m => ({ default: m.CampeonatosPage })));
const CampeonatoCreatePage = lazyWithRetry(() => import("@/features/campeonatos/routes/CampeonatoCreatePage").then(m => ({ default: m.CampeonatoCreatePage })));
const CampeonatoDetailPage = lazyWithRetry(() => import("@/features/campeonatos/routes/CampeonatoDetailPage").then(m => ({ default: m.CampeonatoDetailPage })));
const CampeonatoRodadaCheckinPage = lazyWithRetry(() => import("@/features/campeonatos/routes/CampeonatoRodadaCheckinPage").then(m => ({ default: m.CampeonatoRodadaCheckinPage })));
const CampeonatoPartidaLivePage = lazyWithRetry(() => import("@/features/campeonatos/routes/CampeonatoPartidaLivePage").then(m => ({ default: m.CampeonatoPartidaLivePage })));
const CampeonatoRodadaHistoryPage = lazyWithRetry(() => import("@/features/campeonatos/routes/CampeonatoRodadaHistoryPage").then(m => ({ default: m.CampeonatoRodadaHistoryPage })));
const TimesPage = lazyWithRetry(() => import("@/features/Times/routes/TimesPage").then(m => ({ default: m.TimesPage })));
const PerfilPage = lazyWithRetry(() => import("@/features/perfil/routes/PerfilPage"));
const AnalyticsPage = lazyWithRetry(() => import("@/features/Analytics/routes/AnalyticsPage").then(m => ({ default: m.AnalyticsPage })));
const CampeonatoSorteioPage = lazyWithRetry(() => import("@/features/campeonatos/components/CampeonatoSorteioPage"));
const CampeonatoPartidaCopaPage = lazyWithRetry(() => import("@/features/campeonatos/routes/CampeonatoPartidaCopaPage"));
const CartolendaPage = lazyWithRetry(() => import("@/features/cartolendas/routes/CartolendaPage").then(m => ({ default: m.CartolendaPage })));
const PartidaDetalhePage = lazyWithRetry(() => import("@/features/partidas/routes/PartidaDetalhePage"));
const RachaPage = lazyWithRetry(() => import("@/features/presenca/routes/RachaPage").then(m => ({ default: m.RachaPage })));
const AlbumPage = lazyWithRetry(() => import("@/features/album/routes/AlbumPage").then(m => ({ default: m.AlbumPage })));
const AlbumAdminPage = lazyWithRetry(() => import("@/features/album/routes/AlbumAdminPage").then(m => ({ default: m.AlbumAdminPage })));
const MuralPage = lazyWithRetry(() => import("@/features/album/routes/MuralPage").then(m => ({ default: m.MuralPage })));
const AlbumColecionadorPage = lazyWithRetry(() => import("@/features/album/routes/AlbumColecionadorPage").then(m => ({ default: m.AlbumColecionadorPage })));
const FinanceiroPage = lazyWithRetry(() => import("@/features/financeiro/routes/FinanceiroPage").then(m => ({ default: m.FinanceiroPage })));
const BetsAdminPage = lazyWithRetry(() => import("@/features/bets/pages/BetsAdminPage").then(m => ({ default: m.BetsAdminPage })));

export const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/cadastro" element={<CadastroPage />} />
      <Route path="/ativar-conta/:token" element={<AtivarContaPage />} />

      {/* Auth — callback OAuth do Google e fluxo de reset de senha */}
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/auth/reset-password" element={<ResetPasswordPage />} />

      {/* Rotas protegidas (exigem login) com AppLayout persistente único */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />

          {/* Rachões — Módulo Independente Oficial */}
          <Route path="/rachoes" element={<RachoesDashboardPage />} />
          <Route path="/rachoes/:id/partidas" element={<PartidasPage />} />
          <Route path="/rachoes/:id/relatorio" element={<RachaoRelatorioFinalPage />} />

          {/* Ligas — visualização */}
          <Route path="/ligas" element={<LigasPage />} />
          <Route path="/ligas/:id/rodadas" element={<RodadasPage />} />
          <Route path="/ligas/:id/rodadas/:rodadaId/partidas" element={<PartidasPage />} />

          {/* Campeonatos — visualização */}
          <Route path="/campeonatos" element={<CampeonatosPage />} />
          <Route path="/campeonatos/:id" element={<CampeonatoDetailPage />} />
          <Route path="/campeonatos/:id/rodadas/:rodadaId/historico" element={<CampeonatoRodadaHistoryPage />} />

          {/* Features Globais — visualização */}
          <Route path="/partidas" element={<PartidasGlobalPage />} />
          <Route path="/partidas/:id" element={<PartidaDetalhePage />} />
          <Route path="/desempenho" element={<AnalyticsPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/hall-da-fama" element={<HallDaFamaPage />} />
          <Route path="/cartolendas" element={<CartolendaPage />} />

          {/* Vestiário Oficial (com redirecionamento transparente de /perfil) */}
          <Route path="/vestiario" element={<PerfilPage />} />
          <Route path="/perfil" element={<Navigate to="/vestiario" replace />} />

          {/* Racha — gestão de presença / bot WhatsApp */}
          <Route path="/racha" element={<RachaPage />} />

          {/* Álbum de Figurinhas */}
          <Route path="/album" element={<AlbumPage />} />
          <Route path="/album/mural" element={<MuralPage />} />
          <Route path="/album/colecionador/:usuarioId" element={<AlbumColecionadorPage />} />

          {/* Lendas Bets */}
          <Route path="/bets" element={<BetsPage />} />

          {/* Rotas exclusivas de admin (mantendo o mesmo AppLayout persistente) */}
          <Route element={<ProtectedRoute isAdminRoute />}>
            {/* Álbum — administração */}
            <Route path="/album/admin" element={<AlbumAdminPage />} />

            {/* Rachões — gerenciamento e configuração */}
            <Route path="/rachoes/:id/config" element={<ConfigurarEquipesPage />} />
            <Route path="/rachoes/:id/gerenciar" element={<GerenciarRodadaPage />} />

            {/* Ligas — gerenciamento */}
            <Route path="/ligas/:id/rodadas/:rodadaId/gerenciar" element={<GerenciarRodadaPage />} />

            {/* Campeonatos — gerenciamento */}
            <Route path="/campeonatos/novo" element={<CampeonatoCreatePage />} />
            <Route path="/campeonatos/:id/sorteio" element={<CampeonatoSorteioPage />} />
            <Route path="/campeonatos/:id/partida/:partidaId" element={<CampeonatoPartidaCopaPage />} />
            <Route path="/campeonatos/:id/rodadas/:rodadaId" element={<CampeonatoRodadaCheckinPage />} />
            <Route path="/campeonatos/:id/rodadas/:rodadaId/partidas" element={<CampeonatoPartidaLivePage />} />

            {/* Times — somente admin */}
            <Route path="/times" element={<TimesPage />} />

            {/* Jogadores — somente admin (lista, criação, edição) */}
            <Route path="/jogadores" element={<JogadoresPage />} />
            <Route path="/jogadores/novo" element={<JogadorCreatePage />} />
            <Route path="/jogadores/:id/edit" element={<JogadorEditPage />} />
            
            {/* Financeiro — Mercado Pago */}
            <Route path="/financeiro" element={<FinanceiroPage />} />
            
            {/* Lendas Bets — Administração e Estatísticas */}
            <Route path="/bets/admin" element={<BetsAdminPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<h1>404 - Página Não Encontrada</h1>} />
    </Routes>
  );
};
