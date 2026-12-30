// ============================================================================
// App.tsx – die Hauptkomponente der Oberfläche
// ============================================================================
// Hier liegt der "zentrale Zustand" der App: das gerade
// gewählte Projekt und der aktive Reiter. Die einzelnen Bereiche (Gebäude,
// Teilnehmer, Import, Regeln, Belegung) bekommen das Projekt als "Prop"
// (Eingabewert) und melden Änderungen über onProjectUpdate zurück.
//
// React-Grundidee: Die Oberfläche wird aus dem Zustand berechnet. Ändert man
// den Zustand (z.B. mit setActiveTab), zeichnet React die Seite automatisch neu.
import React, { useEffect, useState } from 'react';
import type { Project, SystemVersionInfo } from './types';
import { api } from './services/api';
import { Navbar } from './components/Navbar';
import { BuildingManager } from './components/BuildingManager';
import { ParticipantManager } from './components/ParticipantManager';
import { ImportWizard } from './components/ImportWizard';
import { RuleEditor } from './components/RuleEditor';
import { AssignmentDashboard } from './components/AssignmentDashboard';
import { Home } from './components/Home';
import { UpdateModal } from './components/UpdateModal';

export const App: React.FC = () => {
  const [currentProject, setCurrentProject] = useState<Project | null>(null);
  const [activeTab, setActiveTab] = useState<string>('assignment');
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [versionInfo, setVersionInfo] = useState<SystemVersionInfo | null>(null);
  /** Fragt die Programmversion ab (und ob es ein Update gibt). */
  const fetchVersionInfo = async () => {
    try {
      const v = await api.getVersionInfo();
      setVersionInfo(v);
    } catch (e) {
      console.error('Fehler beim Laden der Versionsdaten:', e);
    }
  };

  useEffect(() => { void fetchVersionInfo(); }, []);

  const openProject = (project: Project) => {
    setCurrentProject(project);
    setActiveTab('buildings');
  };
  const handleProjectUpdate = (updated: Project) => {
    setCurrentProject(current => current?.id === updated.id ? updated : current);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-indigo-500 selection:text-white">
      {/* Navigation */}
      <Navbar
        currentProject={currentProject}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onHome={() => setCurrentProject(null)}
        versionInfo={versionInfo}
        onOpenUpdateModal={() => setIsUpdateModalOpen(true)}
      />

      {/* Hauptbereich: je nach aktivem Reiter wird eine andere Komponente angezeigt */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {!currentProject ? (
          <Home onOpen={openProject} />
        ) : (
          <React.Fragment key={currentProject.id}>
            {activeTab === 'buildings' && (
              <BuildingManager project={currentProject} onProjectUpdate={handleProjectUpdate} />
            )}
            {activeTab === 'persons' && (
              <ParticipantManager project={currentProject} onProjectUpdate={handleProjectUpdate} />
            )}
            {activeTab === 'import' && (
              <ImportWizard
                project={currentProject}
                onProjectUpdate={handleProjectUpdate}
                onComplete={() => setActiveTab('persons')}
              />
            )}
            {activeTab === 'rules' && (
              <RuleEditor project={currentProject} onProjectUpdate={handleProjectUpdate} />
            )}
            {activeTab === 'assignment' && (
              <AssignmentDashboard project={currentProject} onProjectUpdate={handleProjectUpdate} />
            )}
          </React.Fragment>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 py-6 text-center text-xs text-slate-500">
        ZuORDNER • Automatische Zimmer- & Bettenzuordnung für Jugendherbergen
      </footer>

      {/* Update & Version Modal */}
      <UpdateModal
        isOpen={isUpdateModalOpen}
        onClose={() => setIsUpdateModalOpen(false)}
        initialInfo={versionInfo}
        onRefreshInfo={fetchVersionInfo}
      />
    </div>
  );
};

export default App;
