import { useEffect, useRef, useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import type { Building, RoomDetails } from '../types';

interface RoomEditorProps {
  building: Building;
  roomId?: string;
  copy?: boolean;
  onClose: () => void;
  onSave: (building: Building) => Promise<void>;
  onImport?: (building: Building) => Promise<void>;
}

const input = 'mt-1 block w-full min-w-0 rounded-lg bg-slate-950/80 px-3 py-2 text-sm text-slate-100 border border-slate-700 focus:border-indigo-400 focus:outline-none';

// Bearbeitet entweder einen Projektraum oder alle Räume einer Vorlage.
// Bis zum Speichern bleiben alle Eingaben im Dialog.
export function RoomEditor({ building, roomId, copy, onClose, onSave, onImport }: RoomEditorProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(copy ? `${building.name} (Kopie)` : building.name);
  const [rooms, setRooms] = useState(building.rooms);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const visibleRooms = roomId ? rooms.filter(room => room.id === roomId) : rooms;
  const valid = !!name.trim() && visibleRooms.every(room => room.name.trim() && Number.isInteger(room.floor));

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  const change = (id: string, patch: Partial<RoomDetails>) => {
    setRooms(current => current.map(room => room.id === id ? { ...room, ...patch } : room));
  };

  const submit = async (action: (updated: Building) => Promise<void>) => {
    if (!valid || saving) return;
    setSaving(true);
    setError('');
    try {
      await action({
        ...building, name: name.trim(),
        rooms: rooms.map(room => ({ ...room, name: room.name.trim() })),
      });
      onClose();
    } catch {
      setError('Die Änderungen konnten nicht gespeichert werden. Bitte versuche es erneut.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog ref={dialog} aria-labelledby="room-editor-title"
      onCancel={event => { event.preventDefault(); if (!saving) onClose(); }}
      className="m-auto w-[min(48rem,94vw)] max-h-[90dvh] rounded-2xl bg-slate-900 text-slate-100 border border-slate-700 shadow-xl backdrop:bg-slate-950/80 backdrop:backdrop-blur-sm">
      <form className="flex flex-col max-h-[88dvh]" onSubmit={event => { event.preventDefault(); void submit(onSave); }}>
        <div className="flex items-start justify-between gap-4 p-5 border-b border-slate-700/70">
          <div>
            <h2 id="room-editor-title" className="flex items-center gap-2 font-semibold text-lg">
              <Pencil className="size-4 text-indigo-400" /> {roomId ? 'Zimmer bearbeiten' : 'Zimmer der Vorlage bearbeiten'}
            </h2>
            <p className="mt-1 text-slate-400 text-sm">
              {roomId ? building.name : copy ? 'Die Änderungen gelten nur für deine Kopie. Das Original bleibt erhalten.' :
                'Änderungen an der Vorlage gelten für künftige Übernahmen. Bestehende Projekte bleiben unverändert.'}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Schließen" className="p-1 text-slate-400 hover:text-white">
            <X className="size-5" />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto scroll-py-5">
          <fieldset disabled={saving} className="min-w-0 p-5 space-y-4">
            {!roomId && (
              <label className="block text-xs text-slate-300">Name der Vorlage
                <input required value={name} onChange={event => setName(event.target.value)} className={input} />
              </label>
            )}
            {visibleRooms.map((room, index) => (
              <div key={room.id} className="grid grid-cols-2 sm:grid-cols-[minmax(0,1fr)_5.5rem_11rem] gap-3 text-xs text-slate-300">
                <label className="col-span-2 sm:col-span-1">
                  Zimmername {roomId ? '' : index + 1} · {room.beds.length} {room.beds.length === 1 ? 'Bett' : 'Betten'}
                  <input required value={room.name} onChange={event => change(room.id, { name: event.target.value })} className={input} />
                </label>
                <label>Etage
                  <input type="number" step="1" required value={Number.isNaN(room.floor) ? '' : room.floor}
                    onChange={event => change(room.id, { floor: event.target.valueAsNumber })} className={input} />
                </label>
                <label>Zimmerart
                  <select className={input} value={room.girlsRoom ? 'girls' : room.boysRoom ? 'boys' : 'open'}
                    onChange={event => change(room.id, { girlsRoom: event.target.value === 'girls', boysRoom: event.target.value === 'boys' })}>
                    <option value="open">Ohne Vorgabe</option>
                    <option value="girls">Mädchenzimmer</option>
                    <option value="boys">Jungenzimmer</option>
                  </select>
                </label>
              </div>
            ))}
            <p className="text-xs text-slate-400">Die Zimmerart gilt bei aktiver Geschlechtertrennung. Alle Betten bleiben erhalten.</p>
          </fieldset>
        </div>
        {error && <p role="alert" className="text-sm text-rose-300 px-5 pb-3">{error}</p>}
        <div className="flex flex-wrap justify-end items-center gap-3 p-5 border-t border-slate-700/70 text-sm font-medium">
          <button type="button" onClick={onClose} disabled={saving} className="mr-auto text-slate-300 hover:text-white">Abbrechen</button>
          {onImport && (
            <button type="button" onClick={() => submit(onImport)} disabled={!valid || saving}
              className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-700 disabled:opacity-50">
              Nur ins Projekt übernehmen
            </button>
          )}
          <button type="submit" disabled={!valid || saving}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50">
            <Check className="size-4" />
            {roomId ? 'Zimmer speichern' : copy ? 'Als eigene Vorlage speichern' : 'Vorlage speichern'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
