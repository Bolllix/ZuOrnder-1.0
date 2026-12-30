import { useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, X } from 'lucide-react';
import type { Building, BuildingTemplate, Project } from '../types';
import { api } from '../services/api';

type Props = {
  project: Project;
  onClose: () => void;
  onImport: (building: Building) => Promise<void>;
};

export function RoomPreview({ item }: {item: BuildingTemplate}) {
  if (!item.roomCount) return <p className="text-sm text-slate-400">Noch keine Zimmer</p>;
  return <details className="text-sm">
    <summary className="cursor-pointer text-indigo-200 hover:text-white">
      {item.roomCount} Zimmer · {item.bedCount} {item.bedCount === 1 ? 'Platz' : 'Plätze'}
    </summary>
    <ul className="mt-2 text-slate-300 space-y-1">
      {item.building.rooms.map(room => <li key={room.id} className="flex justify-between gap-4">
        <span className="break-words min-w-0">{room.name}</span>
        <span className="text-slate-400 shrink-0">{room.beds.length} {room.beds.length === 1 ? 'Platz' : 'Plätze'}</span>
      </li>)}
    </ul>
  </details>;
}

export function TemplateLibrary({ project, onClose, onImport }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<BuildingTemplate[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    let cancelled = false;
    api.getBuildingTemplates().then(data => {
      if (!cancelled) setItems(data.filter(item => item.projectId !== project.id));
    }).catch(() => {
      if (!cancelled) setError('Die Häuser konnten nicht geladen werden.');
    });
    return () => { cancelled = true; element.close(); };
  }, [project.id]);

  const add = async (item: BuildingTemplate) => {
    setBusy(true);
    try {
      await onImport(item.building);
      onClose();
    } catch { setBusy(false); setError('Das Haus konnte nicht übernommen werden.'); }
  };

  return <dialog ref={dialog} onCancel={event => {event.preventDefault(); if (!busy) onClose();}} aria-labelledby="templates-title"
    className="m-auto max-h-[92dvh] w-[95vw] max-w-2xl rounded-2xl bg-slate-900 text-slate-100 border border-slate-700 shadow-xl backdrop:bg-slate-950/80">
    <div className="flex justify-between gap-4 p-5 sm:px-6 border-b border-slate-700">
      <div className="min-w-0">
        <h2 id="templates-title" className="font-semibold text-lg">Haus hinzufügen</h2>
        <p className="text-sm break-words text-slate-300 mt-1">„{project.name}“ bekommt eine eigene Kopie der Zimmer und Betten.</p>
        <p className="text-sm text-slate-400 mt-1">Deine Häuser kannst du auf der Startseite bearbeiten.</p>
      </div>
      <button type="button" disabled={busy} className="p-1 self-start text-slate-400 hover:text-white" aria-label="Schließen" onClick={onClose}><X className="size-5" /></button>
    </div>
    {error && <p role="alert" className="px-5 pt-4 text-rose-300 text-sm">{error}</p>}
    <fieldset disabled={busy} className="space-y-5 p-5 min-w-0">
      {[false,true].map(fromProject => {
        const entries = items.filter(t => (t.kind === 'PROJECT') === fromProject).sort((a,b) => a.name.localeCompare(b.name, 'de'));
        if (!entries.length) return null;
        return <section key={String(fromProject)} className="space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-300">{fromProject ? 'Aus anderen Projekten' : 'Häuser'}</h3>
          {entries.map(item => (
            <article key={item.projectId ? item.projectId + item.id : item.id} aria-label={item.name}
              className="flex flex-wrap items-start justify-between gap-4 rounded-xl p-4 bg-slate-950/50 border border-slate-700">
              <div className="min-w-0 break-words flex-auto space-y-1">
                <h4 className="font-medium">{item.name}</h4>
                {fromProject && <p className="text-xs text-slate-400">{item.source}</p>}
                {item.kind === 'BUILT_IN' && !item.customized && <p className="text-xs text-amber-200">Beispiel mit vorläufigen Zimmernamen</p>}
                <RoomPreview item={item} />
              </div>
              <button className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium"
                onClick={() => add(item)}><ArrowDownToLine className="size-4" /> Übernehmen</button>
            </article>
          ))}
        </section>;
      })}
    </fieldset>
  </dialog>;
}
