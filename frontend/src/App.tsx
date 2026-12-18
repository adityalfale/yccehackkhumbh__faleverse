import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { AppShell } from './components/layout/AppShell';
import { MCPAssistant } from './components/assistant/MCPAssistant';
import { LandingPage } from './pages/LandingPage';
import { Dashboard } from './pages/Dashboard';
import { UploadData } from './pages/UploadData';
import { DataAnalysis } from './pages/DataAnalysis';
import { GeneticAnalysisPage } from './pages/GeneticAnalysisPage';
import { ModelTrainingPage } from './pages/ModelTrainingPage';
import { InteractiveExplorer } from './pages/InteractiveExplorer';
import { EvaluationReports } from './pages/EvaluationReports';
import { checkBackendHealth } from './services/api';
import { useAppStore } from './stores/useAppStore';

const queryClient = new QueryClient();

const BackendProbe: React.FC = () => {
  const setBackendOnline = useAppStore((s) => s.setBackendOnline);
  useEffect(() => {
    let active = true;
    checkBackendHealth().then((res) => {
      if (active) setBackendOnline(res.online);
    });
    return () => {
      active = false;
    };
  }, [setBackendOnline]);
  return null;
};

export const App: React.FC = () => {
  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <BackendProbe />
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route
              path="/dashboard"
              element={
                <AppShell>
                  <Dashboard />
                </AppShell>
              }
            />
            <Route
              path="/upload"
              element={
                <AppShell>
                  <UploadData />
                </AppShell>
              }
            />
            <Route
              path="/analysis"
              element={
                <AppShell>
                  <DataAnalysis />
                </AppShell>
              }
            />
            <Route
              path="/genetic-analysis"
              element={
                <AppShell>
                  <GeneticAnalysisPage />
                </AppShell>
              }
            />
            <Route
              path="/model-training"
              element={
                <AppShell>
                  <ModelTrainingPage />
                </AppShell>
              }
            />
            {/* Full-screen immersive explorer hides standard navigation components */}
            <Route path="/explorer" element={<InteractiveExplorer />} />
            <Route
              path="/reports"
              element={
                <AppShell>
                  <EvaluationReports />
                </AppShell>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <MCPAssistant />
        </BrowserRouter>
      </QueryClientProvider>
    </MotionConfig>
  );
};

export default App;
