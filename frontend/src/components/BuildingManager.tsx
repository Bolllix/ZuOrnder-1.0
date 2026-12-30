import { useState } from 'react';
import { BedSingle, Bookmark, Building2, CheckCircle2, FolderDown, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Project, Building } from '../types';
import { api } from '../services/api';
import { BedTypeFilter, BedTypeLabel } from './BedTypes';
import { filteredRooms, type BedFilter } from './bedOptions';
import { RoomEditor } from './RoomEditor';
import { TemplateLibrary } from './TemplateLibrary';

interface BuildingManagerProps {
  project: Project;
  onProjectUpdate: (updated: Project) => void;
}

type Editor = {mode: 'room'; roomId: string} | {mode: 'newRoom'} | {mode: 'saveAs'};
const primary = 'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm bg-indigo-600 text-white font-semibold hover:bg-indigo-500 transition';
const secondary = 'inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-200 border border-slate-700 bg-slate-800 hover:border-indigo-400 transition';
const removeButton = 'text-slate-400 hover:text-rose-300 hover:bg-rose-400/10 p-2 rounded-lg transition';

export function BuildingManager({ project, onProjectUpdate }: BuildingManagerProps) {
  const [selectedId, setSelectedId] = useState(project.buildings[0]?.id);
  const [newName, setNewName] = useState('');
  const [choice, setChoice] = useState<BedFilter>('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [library, setLibrary] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const selected = project.buildings.find(b => b.id === selectedId) ?? project.buildings[0];
  const rooms = selected ? filteredRooms(selected.rooms, choice) : [];

  const select = (id: string) => {
    setChoice('');
    setNotice('');
    setError('');
    setSelectedId(id);
  };
  const showLatest = (updated: Project) => {
    onProjectUpdate(updated);
    select(updated.buildings[updated.buildings.length - 1].id);
  };
  const addBuilding = async () => {
    if (!newName.trim()) { setError('Bitte gib einen Hausnamen ein.'); return; }
    try {
      showLatest(await api.addBuilding(project.id, {name:newName.trim(), rooms:[]}));
      setNewName('');
    } catch { setError('Das Haus konnte nicht angelegt werden.'); }
  };
  const importBuilding = async (building: Building) => {
    showLatest(await api.importBuildingToProject(project.id, building));
    setNotice(`„${building.name}“ wurde als unabhängige Kopie übernommen.`);
  };
  const removeBuilding = async (building: Building) => {
    if (!confirm(`Haus „${building.name}“ aus dem Projekt löschen?`)) return;
    try {
      const updated = await api.deleteBuilding(project.id, building.id);
      onProjectUpdate(updated);
      if (building.id === selectedId) select(updated.buildings[0]?.id);
    } catch { setError('Das Haus konnte nicht gelöscht werden.'); }
  };
  const removeRoom = async (roomId: string, name: string) => {
    if (!confirm(`Zimmer „${name}“ und alle zugehörigen Schlafplätze löschen?`)) return;
    try { onProjectUpdate(await api.deleteRoom(project.id, selected.id, roomId)); }
    catch { setError('Das Zimmer konnte nicht gelöscht werden.'); }
  };
  const save = async (draft: Building) => {
    if (!editor) return;
    setError('');
    if (editor.mode === 'saveAs') {
      const saved = await api.copyBuildingTemplate(draft);
      setNotice(`„${saved.name}“ wurde unter „Meine Häuser“ gespeichert.`);
      return;
    }
    const {name, floor, girlsRoom, boysRoom, beds} = draft.rooms[0];
    const details = {name, floor, girlsRoom, boysRoom, beds};
    const updated = editor.mode === 'newRoom'
      ? await api.addRoom(project.id, selected.id, details)
      : await api.updateRoom(project.id, selected.id, editor.roomId, details);
    onProjectUpdate(updated);
    setChoice('');
    setNotice('');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start sm:items-center justify-between flex-wrap gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-100 flex items-center gap-2">
            <Building2 className="size-7 text-indigo-400" /> Häuser &amp; Betten
          </h2>
          <p className="text-slate-400 text-sm mt-1">Änderungen hier gelten nur für „{project.name}“. Mit „Als Haus speichern“ kannst du die Zimmer auch für spätere Projekte übernehmen.</p>
        </div>
        <button onClick={() => setLibrary(true)} className={primary}>
          <FolderDown className="size-4" /> Haus hinzufügen
        </button>
      </div>
      {error && <p role="alert" className="text-rose-300 text-sm">{error}</p>}
      {notice && !error && <p role="status" className="flex items-center gap-2 text-sm text-teal-300">
        <CheckCircle2 className="size-4" />{notice}
      </p>}
      <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)] items-start">
        <aside className="space-y-3">
          <h3 className="font-semibold text-sm text-slate-300">Häuser ({project.buildings.length})</h3>
          {project.buildings.map(building => {
            const count = building.rooms.reduce((n,r) => n + r.beds.length,0);
            const active = building.id === selected.id;
            return (
              <div key={building.id} className={`flex items-center justify-between gap-1 pl-3 pr-1 rounded-xl border ${active
                ? 'border-indigo-500 bg-indigo-500/10' : 'border-slate-800 hover:border-slate-600 bg-slate-900/80'}`}>
                <button aria-pressed={active} onClick={() => select(building.id)} className="flex items-center gap-3 text-left min-w-0 flex-1 py-3">
                  <Building2 className="size-5 shrink-0 text-indigo-300" />
                  <div className="min-w-0">
                    <div className="text-sm break-words font-medium">{building.name}</div>
                    <div className="text-xs mt-1 text-slate-400">{building.rooms.length} Zimmer · {count} {count === 1 ? 'Platz' : 'Plätze'}</div>
                  </div>
                </button>
                <button title="Haus löschen" aria-label={`Haus ${building.name} löschen`} onClick={() => removeBuilding(building)} className={removeButton}>
                  <Trash2 className="size-4" />
                </button>
              </div>
            );
          })}
          <form onSubmit={event => {event.preventDefault(); void addBuilding();}} className="pt-1 space-y-2">
            <label className="block text-xs text-slate-400" htmlFor="building-name">Neues Haus im Projekt</label>
            <div className="flex gap-2">
              <input id="building-name" required placeholder="Hausname" value={newName}
                onChange={e => { setNewName(e.target.value); setError(''); }}
                className="w-full min-w-0 rounded-lg bg-slate-900 px-3 py-2 text-sm border border-slate-700 focus:outline-none focus:border-indigo-400" />
              <button type="submit" className={secondary} aria-label="Haus anlegen" title="Haus anlegen"><Plus className="size-4" /></button>
            </div>
          </form>
        </aside>

        {!selected ? (
          <section className="glass-panel p-8 sm:p-12 rounded-2xl text-center space-y-4">
            <Building2 className="size-9 mx-auto text-indigo-300" />
            <h3 className="text-lg font-semibold">Noch keine Häuser in diesem Projekt</h3>
            <p className="text-slate-400 text-sm">Wähle ein gespeichertes Haus oder lege ein Haus nur für dieses Projekt an.</p>
            <button onClick={() => setLibrary(true)} className={secondary}><FolderDown className="size-4" /> Haus wählen</button>
          </section>
        ) : (
          <section className="space-y-4 min-w-0">
            <div className="flex flex-wrap justify-between items-center gap-3">
              <h3 className="font-semibold text-lg min-w-0 break-words">{selected.name}</h3>
              <div className="flex flex-wrap gap-2">
                <button className={secondary} onClick={() => setEditor({mode:'saveAs'})}>
                  <Bookmark className="size-4" /> Als Haus speichern
                </button>
                <button className={primary} onClick={() => setEditor({mode:'newRoom'})}>
                  <Plus className="size-4" /> Zimmer hinzufügen
                </button>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h4 className="text-sm font-medium text-slate-300">{choice ? `${rooms.length} von ${selected.rooms.length} Zimmern` : `${rooms.length} Zimmer`}</h4>
              <BedTypeFilter rooms={selected.rooms} value={choice} onChange={setChoice} />
            </div>
            {rooms.length === 0 && <div className="p-8 rounded-xl border border-dashed border-slate-700 text-sm text-slate-400 text-center">
              {choice ? <>Keine passenden Schlafplätze. <button className="text-indigo-300 underline" onClick={() => setChoice('')}>Alle anzeigen</button></>
                : 'Lege mit „Zimmer hinzufügen“ das erste Zimmer an.'}
            </div>}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {rooms.map(room => (
                <article key={room.id} aria-label={room.name} className="glass-panel min-w-0 p-4 rounded-xl flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2 border-b border-slate-700/70 pb-3">
                    <div className="min-w-0">
                      <h5 className="font-semibold text-slate-100 break-words">{room.name}</h5>
                      <p className="text-xs mt-1 text-slate-400">
                        Etage {room.floor} · {room.beds.length} {choice ? 'Treffer' : room.beds.length === 1 ? 'Platz' : 'Plätze'}
                        {room.girlsRoom ? ' · Mädchenzimmer' : room.boysRoom ? ' · Jungenzimmer' : ''}
                      </p>
                    </div>
                    <button className={removeButton} title="Zimmer löschen" aria-label={`Zimmer ${room.name} löschen`} onClick={() => removeRoom(room.id,room.name)}>
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                  <ul className="flex-1 space-y-1">
                    {room.beds.map(bed => (
                      <li key={bed.id} className="flex items-center justify-between gap-2 py-1 text-sm">
                        <span className="flex gap-2 items-center text-slate-300 min-w-0">
                          <BedSingle className="size-4 text-slate-400 shrink-0" />
                          <span className="min-w-0 break-words">{bed.name}</span>
                        </span>
                        <BedTypeLabel type={bed.bedType} />
                      </li>
                    ))}
                    {!room.beds.length && <li className="text-slate-400 text-sm">Noch keine Schlafplätze</li>}
                  </ul>
                  <button className="inline-flex items-center justify-center gap-2 text-sm py-2.5 rounded-lg text-indigo-200 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-400/20"
                    onClick={() => setEditor({mode:'room',roomId:room.id})}>
                    <Pencil className="size-4" /> Zimmer &amp; Betten bearbeiten
                  </button>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>

      {editor && selected && <RoomEditor building={selected} mode={editor.mode}
        roomId={editor.mode === 'room' ? editor.roomId : undefined}
        onClose={() => setEditor(null)} onSave={save} />}
      {library && <TemplateLibrary project={project} onClose={() => setLibrary(false)} onImport={importBuilding} />}
    </div>
  );
}
