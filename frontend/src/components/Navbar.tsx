// ============================================================================
// Navbar – obere Leiste mit Logo, Projektauswahl, Reitern und Versionsanzeige
// ============================================================================
import React from 'react';
import type { Project, SystemVersionInfo } from '../types';
import { Building2, Users, FileSpreadsheet, SlidersHorizontal, Sparkles, FolderOpen, ArrowUpCircle } from 'lucide-react';

interface NavbarProps {
  currentProject: Project | null;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenProjectModal: () => void;
  versionInfo?: SystemVersionInfo | null;
  onOpenUpdateModal?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentProject,
  activeTab,
  setActiveTab,
  onOpenProjectModal,
  versionInfo,
  onOpenUpdateModal
}) => {
  // Die Reiter (Tabs). "count" zeigt eine kleine Zahl neben dem Namen an.
  const tabs = [
    { id: 'buildings', label: 'Gebäude & Betten', icon: Building2, count: currentProject?.buildings?.length || 0 },
    { id: 'persons', label: 'Teilnehmer', icon: Users, count: currentProject?.persons?.length || 0 },
    { id: 'import', label: 'Excel/CSV Import', icon: FileSpreadsheet },
    { id: 'rules', label: 'Regel-Editor', icon: SlidersHorizontal, count: currentProject?.rules?.length || 0 },
    { id: 'assignment', label: 'Belegungs-Optimierung', icon: Sparkles, highlight: true },
  ];

  return (
    <header className="sticky top-0 z-50 glass-panel border-b border-slate-700/50 bg-slate-900/80 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid items-center grid-cols-[minmax(0,1fr)_auto] xl:grid-cols-[auto_minmax(0,1fr)_auto] gap-2 min-h-16 py-2 xl:py-0">
          {/* Logo & Project Switcher */}
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="flex items-center space-x-2 cursor-pointer" onClick={() => setActiveTab('buildings')}>
              <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-indigo-500/30">
                Z
              </div>
              <span className="hidden sm:inline text-xl font-bold bg-gradient-to-r from-indigo-400 to-violet-300 bg-clip-text text-transparent">
                ZuORDNER
              </span>
            </div>

            <div className="hidden sm:block h-6 w-px bg-slate-700" />

            <button
              onClick={onOpenProjectModal}
              className="flex min-w-0 items-center space-x-2 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium border border-slate-700 transition"
            >
              <FolderOpen className="w-4 h-4 text-indigo-400" />
              <span className="max-w-[180px] truncate">{currentProject ? currentProject.name : 'Projekt wählen'}</span>
            </button>
          </div>

          {/* Der Update-Knopf bleibt rechts sichtbar, auch wenn die Reiter eine zweite Zeile benötigen. */}
          <nav className="row-start-2 col-span-2 xl:row-start-auto xl:col-span-1 flex items-center justify-between gap-1 overflow-x-auto">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 whitespace-nowrap xl:whitespace-normal px-2 py-2 rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? tab.highlight
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                        : 'bg-slate-800 text-indigo-400 border border-indigo-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? (tab.highlight ? 'text-white' : 'text-indigo-400') : 'text-slate-400'}`} />
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span className={`ml-1.5 px-1.5 py-0.5 text-xs rounded-full ${isActive ? 'bg-indigo-500/30 text-indigo-200' : 'bg-slate-800 text-slate-400'}`}>
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Version & Update Button */}
          <button
            onClick={onOpenUpdateModal}
            title={versionInfo?.updateAvailable ? 'Neues Update verfügbar! Klicken zum Aktualisieren' : 'ZuORDNER Software-Version'}
            className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
              versionInfo?.updateAvailable
                ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 animate-pulse shadow-sm shadow-amber-500/20'
                : 'bg-slate-800/60 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-700/60'
            }`}
          >
            {versionInfo?.updateAvailable ? (
              <>
                <ArrowUpCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="font-semibold">Update v{versionInfo.latestVersion}</span>
              </>
            ) : (
              <span className="font-mono text-[11px] text-slate-400">{versionInfo?.currentVersion ? `v${versionInfo.currentVersion}` : 'Version …'}</span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
