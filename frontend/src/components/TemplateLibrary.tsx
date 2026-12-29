import { useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, Building2, CheckCircle2, Copy, Pencil, RotateCcw, Trash2, X } from 'lucide-react';
import type { Building, BuildingTemplate, Project } from '../types';
import { api } from '../services/api';
import { RoomEditor } from './RoomEditor';

type Props = {
  project: Project;
  onClose: () => void;
  onImport: (building: Building) => Promise<void>;
};
const secondary = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-slate-600 bg-slate-800 hover:border-indigo-400 text-slate-200';
const groups = [
  ['BUILT_IN', 'Basisvorlage'],
  ['PERSONAL', 'Eigene Vorlagen'],
  ['PROJECT', 'Aus anderen Projekten'],
] as const;

export function TemplateLibrary({ project, onClose, onImport }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<BuildingTemplate[]>([]);
  const [editing, setEditing] = useState<{item: BuildingTemplate; mode: 'edit' | 'copy'} | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => {
    let cancelled = false;
    api.getBuildingTemplates().then(data => {
      if (!cancelled) setItems(data.filter(item => item.projectId !== project.id));
    }).catch(() => {
      if (!cancelled) setError('Die Vorlagen konnten nicht geladen werden.');
    }).finally(() => { if (!cancelled) setBusy(false); });
    return () => { cancelled = true; };
  }, [project.id, revision]);

  const reload = (status: string) => {
    setError('');
    setMessage(status);
    setBusy(true);
    setRevision(n => n + 1);
  };

  const save = async (building: Building) => {
    const copy = editing?.mode === 'copy';
    const saved = await (copy ? api.copyBuildingTemplate(building) : api.saveBuildingTemplate(building));
    reload(copy ? `„${saved.name}“ wurde als eigene Vorlage gespeichert.` : `„${saved.name}“ wurde gespeichert. Bestehende Projekte bleiben unverändert.`);
  };
  const remove = async (item: BuildingTemplate) => {
    const reset = item.kind === 'BUILT_IN';
    const question = reset
      ? 'Original der Neumühle wiederherstellen? Deine lokalen Änderungen an der Basisvorlage gehen verloren. Kopien und Projekte bleiben erhalten.'
      : `Vorlage „${item.name}“ löschen? Bereits übernommene Gebäude bleiben erhalten.`;
    if (!confirm(question)) return;
    setBusy(true);
    try {
      await api.deleteBuildingTemplate(item.id);
      reload(reset ? 'Die ursprüngliche Neumühle wurde wiederhergestellt.' : `„${item.name}“ wurde gelöscht.`);
    } catch { setBusy(false); setError('Änderung fehlgeschlagen. Bitte versuche es erneut.'); }
  };
  const importTemplate = async (item: BuildingTemplate) => {
    setBusy(true);
    try {
      await onImport(item.building);
      onClose();
    } catch { setBusy(false); setError('Das Gebäude konnte nicht übernommen werden.'); }
  };

  return <>
    <dialog ref={dialog} onCancel={event => {event.preventDefault(); if (!busy) onClose();}} aria-labelledby="templates-title"
      className="m-auto max-h-[92dvh] w-[95vw] max-w-4xl rounded-2xl bg-slate-900 text-slate-100 border border-slate-700 shadow-xl backdrop:bg-slate-950/80 backdrop:backdrop-blur-sm">
      <div className="flex flex-col max-h-[90dvh]">
        <header className="flex justify-between gap-4 p-5 sm:px-6 border-b border-slate-700">
          <div className="min-w-0">
            <h2 id="templates-title" className="font-semibold text-lg">Gebäudevorlagen</h2>
            <p className="text-sm break-words text-slate-300 mt-1">„Übernehmen“ fügt eine unabhängige Kopie in „{project.name}“ ein.</p>
            <p className="text-sm text-slate-400 mt-1">Mit „Kopie erstellen“ speicherst du eine weitere Vorlage für spätere Projekte.</p>
          </div>
          <button type="button" className="p-1 self-start text-slate-400 hover:text-white" aria-label="Vorlagen schließen" onClick={onClose}><X className="size-5" /></button>
        </header>
        {message && !error && <p role="status" className="px-5 py-3 bg-emerald-500/10 text-sm text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="size-4 shrink-0" /> {message}
        </p>}
        {error && <div role="alert" className="p-4 text-rose-300 text-sm">{error}
          <button className="underline ml-2" onClick={() => reload('')}>Neu laden</button></div>}
        <div className="overflow-y-auto min-h-0 p-4 sm:p-6">
          {busy && !items.length && <div className="text-sm text-slate-400">Vorlagen werden geladen …</div>}
          <fieldset disabled={busy} className="space-y-6 min-w-0 disabled:opacity-70">
            {groups.map(([kind, label]) => {
              const entries = items.filter(t => t.kind === kind).sort((a,b) => a.name.localeCompare(b.name, 'de'));
              if (!entries.length) return null;
              return <section key={kind} className="space-y-2.5">
                <h3 className="text-sm font-semibold text-slate-300">{label}</h3>
                {entries.map(item => (
                  <article key={item.projectId ? item.projectId + item.id : item.id} aria-label={item.name}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl p-4 bg-slate-950/50 border border-slate-700">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="bg-indigo-400/10 text-indigo-300 p-2.5 rounded-lg shrink-0"><Building2 className="size-5" /></div>
                      <div className="min-w-0 break-words">
                        <h4 className="font-medium">{item.name}</h4>
                        <p className="text-xs text-slate-400 mt-1">{item.roomCount} Zimmer · {item.bedCount} {item.bedCount === 1 ? 'Platz' : 'Plätze'}</p>
                        {item.customized && <p className="text-xs mt-1 text-teal-300">Lokal angepasst</p>}
                        {item.kind === 'PROJECT' && <p className="text-xs mt-1 text-indigo-300">{item.source}</p>}
                      </div>
                    </div>
                    <div className="flex items-center flex-wrap gap-2">
                      {item.editable && <button className={secondary} onClick={() => setEditing({item, mode:'edit'})}>
                        <Pencil className="size-4" /> Bearbeiten
                      </button>}
                      <button className={secondary} onClick={() => setEditing({item, mode:'copy'})}>
                        <Copy className="size-4" /> Kopie erstellen
                      </button>
                      <button className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium"
                        onClick={() => importTemplate(item)}>
                        <ArrowDownToLine className="size-4" /> Übernehmen
                      </button>
                      {item.kind === 'PERSONAL' && <button onClick={() => remove(item)} title="Vorlage löschen"
                        aria-label={`Vorlage ${item.name} löschen`} className="p-2 text-slate-400 hover:text-rose-300">
                        <Trash2 className="size-4" />
                      </button>}
                    </div>
                    {item.customized && <button onClick={() => remove(item)}
                      className="w-full text-xs text-slate-400 hover:text-amber-200 flex justify-start items-center gap-1.5">
                      <RotateCcw className="size-3.5" /> Original wiederherstellen
                    </button>}
                  </article>
                ))}
              </section>;
            })}
          </fieldset>
        </div>
        <div className="flex justify-end px-5 py-3 border-t border-slate-700">
          <button className={secondary} onClick={onClose}>Schließen</button>
        </div>
      </div>
    </dialog>
    {editing && <RoomEditor building={editing.item.building} mode={editing.mode}
      isBase={editing.mode === 'edit' && editing.item.kind === 'BUILT_IN'}
      onClose={() => setEditing(null)} onSave={save} />}
  </>;
}
