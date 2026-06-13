import { useState } from 'react';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import SleepPage from './pages/SleepPage';
import DailyPage from './pages/DailyPage';
import HealthPage from './pages/HealthPage';
import AnalysisPage from './pages/AnalysisPage';
import WearablePage from './pages/WearablePage';
import SettingsPage from './pages/SettingsPage';
import type { Page } from './types';
import './App.css';

export default function App() {
  const [page, setPage] = useState<Page>('dashboard');

  const content = {
    dashboard: <Dashboard onNavigate={setPage} />,
    sleep: <SleepPage />,
    daily: <DailyPage onNavigate={setPage} />,
    health: <HealthPage />,
    analysis: <AnalysisPage />,
    wearable: <WearablePage />,
    settings: <SettingsPage />,
  }[page];

  return (
    <Layout current={page} onNavigate={setPage}>
      {content}
    </Layout>
  );
}
