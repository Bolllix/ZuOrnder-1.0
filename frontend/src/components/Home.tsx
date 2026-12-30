import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Copy, FolderOpen, House, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { Building, BuildingTemplate, Project, StorageInfo } from '../types';
import { api } from '../services/api';
import { RoomEditor } from './RoomEditor';
import { RoomPreview } from './TemplateLibrary';
import { NewProjectDialog } from './NewProjectDialog';
import { DataTransfer } from './DataTransfer';

type Editor = {mode: 'edit' | 'copy' | 'saveAs' | 'create'; building: Building; isBase?: boolean};
type Overview = { projects: Project[]; houses: BuildingTemplate[]; storage: StorageInfo };
const button = 'inline-flex items-center justify-center gap-1.5 rounded-lg text-sm font-medium px-3 py-2 transition ';
const primary = button + 'bg-indigo-600 hover:bg-indigo-500 text-white';
const secondary = button + 'bg-slate-800 hover:border-indigo-400 text-slate-100 border border-slate-600';
const danger = 'p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-400/10';
const card = 'min-w-0 bg-slate-900 rounded-2xl p-5 space-y-4 border border-slate-700';
const isExample = (item: BuildingTemplate) => item.kind === 'BUILT_IN' && !item.customized;

export function Home({ onOpen }: {onOpen: (project: Project) => void}) {
  const [data, setData] = useState<Overview>();
  const [editor, setEditor] = useState<Editor>();
  const [creating, setCreating] = useState<{selected?: BuildingTemplate}>();
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    let cancelled = false;
    Promise.all([api.getProjects(), api.getBuildingTemplates(), api.getStorage()]).then(([projects,houses,storage]) => {
      if (cancelled) return;
      projects.sort((a,b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
      houses.sort((a,b) => Number(isExample(a)) - Number(isExample(b)) || a.name.localeCompare(b.name, 'de'));
      setData({projects,houses,storage});
    }).catch(() => {
      if (!cancelled) setError('Die Daten konnten nicht geladen werden. Prüfe, ob ZuORDNER läuft.');
    });
    return () => { cancelled = true; };
  }, [revision]);

  const reload = (status: string) => {
    setError('');
    setMessage(status);
    setData(undefined);
    setRevision(n => n + 1);
  };

  const save = async (building: Building) => {
    const saved = await (editor?.mode === 'edit' ? api.saveBuildingTemplate(building) : api.copyBuildingTemplate(building));
    reload(`„${saved.name}“ ist unter „Meine Häuser“ gespeichert. Bestehende Projekte bleiben unverändert.`);
  };
  const removeHouse = async (item: BuildingTemplate) => {
    const reset = item.kind === 'BUILT_IN';
    if (!confirm(reset
      ? 'Die ursprüngliche Neumühle wiederherstellen? Deine Änderungen an diesem Haus werden zurückgesetzt. Projekte und Kopien bleiben erhalten.'
      : `„${item.name}“ aus „Meine Häuser“ löschen? Bestehende Projekte bleiben erhalten.`)) return;
    try {
      await api.deleteBuildingTemplate(item.id);
      reload(reset ? 'Die ursprüngliche Neumühle wurde wiederhergestellt.' : `„${item.name}“ wurde gelöscht.`);
    } catch { setError('Das Haus konnte nicht entfernt werden.'); }
  };
  const removeProject = async (project: Project) => {
    if (!confirm(`Projekt „${project.name}“ mit Teilnehmern, Zimmern und Belegung löschen? Separat gespeicherte Häuser bleiben erhalten.`)) return;
    try {
      await api.deleteProject(project.id);
      reload(`„${project.name}“ wurde gelöscht.`);
    } catch { setError('Das Projekt konnte nicht gelöscht werden.'); }
  };

  if (error) return <div role="alert" className="p-6 text-rose-200">{error} <button className="underline" onClick={() => reload('')}>Neu laden</button></div>;
  if (!data) return <p className="text-slate-300">Häuser und Projekte werden geladen …</p>;
  const {houses, projects, storage} = data;
  const savedHouses = houses.filter(h => h.kind !== 'PROJECT');

  return <div className="space-y-6">
    <div className="flex items-center justify-between flex-wrap gap-3">
      <h1 className="text-2xl font-bold tracking-tight">Häuser &amp; Projekte</h1>
      <DataTransfer storage={storage} onImported={reload} />
    </div>
    {!!storage.warnings.length && <div role="alert" className="bg-amber-400/10 border border-amber-400/30 text-amber-100 p-4 rounded-xl text-sm break-words">
      <h2 className="font-bold mb-1">Bitte prüfe deine lokalen Dateien, bevor du Daten neu eingibst.</h2>
      {storage.warnings.map((w,i) => <p key={i}>{w}</p>)}
    </div>}
    {message && <p role="status" className="text-teal-200 flex items-center gap-2 text-sm"><CheckCircle2 className="size-5 shrink-0" /> {message}</p>}
    <div className="grid gap-8 lg:grid-cols-2 items-start">
      <section className="space-y-4 min-w-0" aria-label="Meine Häuser">
        <div className="flex flex-wrap gap-2 items-center justify-between">
          <h2 className="text-xl font-semibold flex items-center gap-2"><House className="size-5 text-indigo-300" /> Meine Häuser</h2>
          <button className={primary} onClick={() => setEditor({mode:'create', building:{id:'', name:'', rooms:[]}})}>
            <Plus className="size-4" /> Haus anlegen
          </button>
        </div>
        <p className="text-sm text-slate-300">Zimmer und Betten einmal einrichten und für jede Freizeit wiederverwenden.</p>
        {savedHouses.map(item => <article key={item.id} aria-label={item.name} className={card}>
          <div className="space-y-1">
            {isExample(item) && <p className="text-sm text-amber-200">Mitgeliefertes Beispiel · Zimmernamen bitte prüfen</p>}
            <h3 className="font-semibold text-lg break-words">{item.name}</h3>
            <RoomPreview item={item} />
          </div>
          <div className="flex gap-2 flex-wrap items-center">
            <button className={primary} onClick={() => setCreating({selected:item})}>Projekt starten <ArrowRight className="size-4" /></button>
            <button className={secondary} onClick={() => setEditor({mode:'edit',building:item.building,isBase:item.kind === 'BUILT_IN'})}>
              <Pencil className="size-4" /> Bearbeiten
            </button>
            <button className={secondary} onClick={() => setEditor({mode:'copy',building:item.building})}>
              <Copy className="size-4" /> Kopie erstellen
            </button>
            {item.kind === 'PERSONAL' && <button className={danger + ' ml-auto'} title="Haus löschen" aria-label={`Haus ${item.name} löschen`} onClick={() => removeHouse(item)}>
              <Trash2 className="size-4" />
            </button>}
          </div>
          {item.customized && <button className="text-xs text-slate-400 hover:text-amber-200 flex items-center gap-1.5" onClick={() => removeHouse(item)}>
            <RotateCcw className="size-3.5" /> Original wiederherstellen
          </button>}
        </article>)}
      </section>
      <section className="space-y-4 min-w-0" aria-label="Meine Projekte">
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <h2 className="text-xl font-semibold flex items-center gap-2"><FolderOpen className="size-5 text-teal-300" /> Meine Projekte</h2>
          <button className={secondary} onClick={() => setCreating({})}><Plus className="size-4" /> Neues Projekt</button>
        </div>
        <p className="text-sm text-slate-300">Jedes Projekt hat eigene Zimmer, Teilnehmer, Regeln und einen Belegungsplan.</p>
        {!projects.length && <div className="p-7 rounded-2xl border border-dashed border-slate-600 text-center space-y-2">
          <FolderOpen className="size-8 text-slate-500 mx-auto" />
          <h3 className="font-semibold">Noch kein Projekt</h3>
          <p className="text-sm text-slate-400">Wähle bei einem Haus „Projekt starten“ und gib deiner Freizeit einen Namen.</p>
        </div>}
        {projects.map(project => {
          const buildings = houses.filter(item => item.projectId === project.id);
          return <article key={project.id} className={card} aria-label={project.name}>
            <div className="flex items-start gap-3 justify-between">
              <div className="min-w-0 break-words">
                <h3 className="font-semibold text-lg">{project.name}</h3>
                {project.description && <p className="text-slate-300 text-sm">{project.description}</p>}
                <p className="text-sm text-slate-400 mt-1">{project.persons.length} Teilnehmer · {project.assignmentResult
                  ? project.assignmentResult.outdated ? 'Belegungsplan veraltet' : 'Belegungsplan vorhanden' : 'Noch kein Belegungsplan'}</p>
              </div>
              <button className={danger} title="Projekt löschen" aria-label={`Projekt ${project.name} löschen`} onClick={() => removeProject(project)}>
                <Trash2 className="size-4" />
              </button>
            </div>
            {buildings.map(item => <div key={item.id} className="border-t border-slate-700 pt-3 flex items-start justify-between gap-2 flex-wrap">
              <div className="min-w-0 flex-auto">
                <h4 className="text-sm font-medium break-words">{item.name}</h4>
                <RoomPreview item={item} />
              </div>
              <button className={secondary} onClick={() => setEditor({mode:'saveAs',building:item.building})}>
                <Copy className="size-4" /> Als Haus speichern
              </button>
            </div>)}
            <button className={primary} onClick={() => onOpen(project)}>Projekt öffnen <ArrowRight className="size-4" /></button>
          </article>;
        })}
      </section>
    </div>
    {editor && <RoomEditor {...editor} onClose={() => setEditor(undefined)} onSave={save} />}
    {creating && <NewProjectDialog houses={houses} selected={creating.selected} onClose={() => setCreating(undefined)} onOpen={onOpen} />}
  </div>;
}
