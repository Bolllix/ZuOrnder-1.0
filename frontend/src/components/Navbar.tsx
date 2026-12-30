// ============================================================================
// Navbar – obere Leiste mit Logo, Projektauswahl, Reitern und Versionsanzeige
// ============================================================================
import React from 'react';
import type { Project, SystemVersionInfo } from '../types';
import { Building2, Users, FileSpreadsheet, SlidersHorizontal, Sparkles, ArrowLeft, ArrowUpCircle } from 'lucide-react';

interface NavbarProps {
  currentProject: Project | null;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onHome: () => void;
  versionInfo?: SystemVersionInfo | null;
  onOpenUpdateModal?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentProject,
  activeTab,
  setActiveTab,
  onHome,
  versionInfo,
  onOpenUpdateModal
}) => {
  // Die Reiter (Tabs). "count" zeigt eine kleine Zahl neben dem Namen an.
  const tabs = [
    { id: 'buildings', label: 'Häuser & Betten', icon: Building2, count: currentProject?.buildings?.length || 0 },
    { id: 'persons', label: 'Teilnehmer', icon: Users, count: currentProject?.persons?.length || 0 },
    { id: 'import', label: 'Excel/CSV Import', icon: FileSpreadsheet },
    { id: 'rules', label: 'Regel-Editor', icon: SlidersHorizontal, count: currentProject?.rules?.length || 0 },
    { id: 'assignment', label: 'Belegungs-Optimierung', icon: Sparkles, highlight: true },
  ];

  return (
    <header className="sticky top-0 z-50 glass-panel border-b border-slate-700/50 bg-slate-900/80 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 sm:gap-4 min-h-16 py-2">
          <button type="button" onClick={onHome} aria-label="ZuORDNER Startseite" className="flex shrink-0 items-center gap-2">
            <span className="size-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-bold text-xl">Z</span>
            <span className={`text-xl font-bold text-indigo-300 ${currentProject ? 'hidden md:inline' : ''}`}>ZuORDNER</span>
          </button>
          {currentProject && <>
            <button onClick={onHome} className="flex items-center shrink-0 gap-1.5 px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sm">
              <ArrowLeft className="size-4 text-indigo-300" /> <span className="hidden sm:inline">Häuser &amp; Projekte</span><span className="sm:hidden">Start</span>
            </button>
            <span className="truncate font-semibold" title={currentProject.name}>{currentProject.name}</span>
          </>}
          <div className="ml-auto" />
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
        {currentProject && <nav className="flex items-center justify-between gap-1 overflow-x-auto pb-2">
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
        </nav>}
      </div>
    </header>
  );
};
