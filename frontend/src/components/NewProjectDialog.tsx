import { useEffect, useRef, useState } from 'react';
import { FolderPlus, X } from 'lucide-react';
import type { BuildingTemplate, Project } from '../types';
import { api } from '../services/api';

interface Props {
  houses: BuildingTemplate[];
  selected?: BuildingTemplate;
  onOpen: (project: Project) => void;
  onClose: () => void;
}

const field = 'w-full rounded-lg bg-slate-950 px-3 py-2.5 mt-1 border border-slate-600 focus:border-indigo-400 text-slate-100';

export function NewProjectDialog({ houses, selected, onOpen, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(selected ? houses.indexOf(selected) : -1);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  const create = async () => {
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      const project = houses[index]
        ? await api.createWithHouse(name.trim(), description.trim(), houses[index].building)
        : await api.createProject({name:name.trim(), description:description.trim(), buildings:[], persons:[], rules:[]});
      onOpen(project);
    } catch {
      setError('Das Projekt konnte nicht gespeichert werden. Bitte prüfe den Speicherort und versuche es erneut.');
      setSaving(false);
    }
  };

  return <dialog ref={dialog} onCancel={e => {e.preventDefault(); if (!saving) onClose();}}
    className="m-auto bg-slate-900 rounded-2xl w-[94vw] max-w-lg text-slate-100 border border-slate-700 backdrop:bg-slate-950/80"
    aria-labelledby="create-title">
    <form className="p-6 space-y-5 text-sm" onSubmit={event => {event.preventDefault(); void create();}}>
      <div className="flex items-center justify-between">
        <h2 id="create-title" className="text-xl font-semibold flex items-center gap-2"><FolderPlus className="size-5 text-indigo-300" /> Neues Projekt</h2>
        <button type="button" onClick={onClose} disabled={saving} aria-label="Schließen"><X className="size-5" /></button>
      </div>
      <label className="block">Projektname
        <input required value={name} onChange={e => setName(e.target.value)} placeholder="z. B. Sommerfreizeit" className={field} />
      </label>
      <div>
        <label className="block">Haus für dieses Projekt
          <select className={field} value={index} onChange={e => setIndex(Number(e.target.value))}>
            <option value={-1}>Später auswählen</option>
            {houses.map((item, i) => <option key={i} value={i}>
              {item.name} · {item.roomCount} Zimmer{item.kind === 'PROJECT' ? ' · ' + item.source : item.kind === 'BUILT_IN' && !item.customized ? ' · Beispiel' : ''}
            </option>)}
          </select>
        </label>
        <p className="text-slate-400 mt-2">{index < 0 ? 'Du kannst später ein oder mehrere Häuser hinzufügen.'
          : 'Das Projekt bekommt eine eigene Kopie der Zimmer und Betten. Die Teilnehmerliste ist leer.'}</p>
      </div>
      <label className="block">Beschreibung (optional)
        <input value={description} onChange={e => setDescription(e.target.value)} className={field} />
      </label>
      {error && <p role="alert" className="text-rose-300">{error}</p>}
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onClose} disabled={saving} className="text-slate-300">Abbrechen</button>
        <button disabled={!name.trim() || saving} className="px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium disabled:opacity-50">Projekt erstellen</button>
      </div>
    </form>
  </dialog>;
}
