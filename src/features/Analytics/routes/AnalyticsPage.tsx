// Arquivo: src/features/Analytics/routes/AnalyticsPage.tsx
// Módulo oficial DESEMPENHO (antigo Analytics)
import { useState, useCallback, useMemo } from 'react';
import {
  BarChart3,
  User,
  Shield,
  Heart,
  Swords,
} from 'lucide-react';
import icEstatisticas from '@/assets/icones/estatisticas.webp';
import PageTitle from '@/components/shared/PageTitle';
import AnimatedTabs, { type TabItem } from '@/components/shared/AnimatedTabs';
import { AnalyticsGeralPage } from '../components/geral/AnalyticsGeralPage';
import { AnalyticsRivalidadesView } from '../components/AnalyticsRivalidadesView';
import { AnalyticsTimeView } from '../components/AnalyticsTimeView';
import { PlayerPage } from '../components/jogador/PlayerPage';
import { SynergyPage } from '../components/sinergia/SynergyPage';

type TabType = 'geral' | 'jogador' | 'time' | 'sinergia' | 'duplas';

const tabs: TabItem[] = [
  { id: 'geral', label: 'Geral', icon: <BarChart3 size={16} /> },
  { id: 'jogador', label: 'Jogador', icon: <User size={16} /> },
  { id: 'time', label: 'Time', icon: <Shield size={16} /> },
  { id: 'sinergia', label: 'Sinergia', icon: <Heart size={16} /> },
  { id: 'duplas', label: 'Rivalidades', icon: <Swords size={16} /> },
];

export function AnalyticsPage() {
  const [activeTab, setActiveTab] = useState<TabType>('geral');
  const handleTabChange = useCallback((id: string) => setActiveTab(id as TabType), []);

  const content = useMemo(() => {
    switch (activeTab) {
      case 'geral':
        return <AnalyticsGeralPage />;
      case 'jogador':
        return <PlayerPage />;
      case 'time':
        return <AnalyticsTimeView />;
      case 'sinergia':
        return <SynergyPage />;
      case 'duplas':
        return <AnalyticsRivalidadesView />;
      default:
        return null;
    }
  }, [activeTab]);

  return (
    <div className="min-h-screen pb-24">
      {/* Cabeçalho Oficial do Desempenho */}
      <PageTitle
        icon={icEstatisticas}
        title="DESEMPENHO"
        subtitle="Explore os números, descubra os destaques e acompanhe a evolução das lendas."
      />

      {/* Navegação entre Abas com Rosa FutLendas (#FF087F) na ativa */}
      <AnimatedTabs
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        variant="pills"
        accentColor="pink"
      >
        {content}
      </AnimatedTabs>
    </div>
  );
}

export default AnalyticsPage;
