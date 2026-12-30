import { useEffect, useRef, useState } from 'react';
import { BedSingle, Check, ChevronRight, Plus, Trash2, X } from 'lucide-react';
import type { Bed, BedType, Building, Room } from '../types';
import { bedLabels, bedTypes } from './bedOptions';

type Mode = 'room' | 'newRoom' | 'edit' | 'copy' | 'saveAs' | 'create';
interface RoomEditorProps {
  building: Building;
  mode: Mode;
  roomId?: string;
  isBase?: boolean;
  onClose: () => void;
  onSave: (building: Building) => Promise<void>;
}

const input = 'w-full min-w-0 rounded-lg bg-slate-950/70 px-3 py-2 text-sm text-slate-100 border border-slate-700 focus:border-indigo-400 focus:outline-none';
const quickTypes = [
  ['SINGLE', 'Einzelbett'], ['BOTTOM_BUNK', 'Unterbett'], ['TOP_BUNK', 'Oberbett'],
  ['FLOOR_MATTRESS', 'Bodenmatratze'], ['BUNK', 'Etagenbett · 2 Plätze'],
  ['DOUBLE', 'Doppelbett · 2 Plätze'], ['SOFA', 'Schlafsofa'],
] as const;
type QuickType = typeof quickTypes[number][0];

const id = () => crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');

function nextName(items: {name: string}[], label: string) {
  let n = 1;
  while (items.some(item => item.name === `${label} ${n}`)) n++;
  return `${label} ${n}`;
}

function blankRoom(building: Building): Room {
  return { id: id(), name: nextName(building.rooms, 'Zimmer'), buildingName: building.name,
    floor: 0, girlsRoom: false, boysRoom: false, beds: [] };
}

function addPlaces(room: Room, type: QuickType): Bed[] {
  const bed = (bedType: BedType, name: string): Bed => ({
    id: id(), name, bedType, floor: room.floor, roomName: room.name, buildingName: room.buildingName,
  });
  if (type === 'BUNK' || type === 'DOUBLE') {
    const prefix = type === 'BUNK' ? 'Etagenbett' : 'Doppelbett';
    let number = 1;
    while (room.beds.some(item => item.name.startsWith(`${prefix} ${number}`))) number++;
    const name = `${prefix} ${number}`;
    return type === 'BUNK'
      ? [bed('BOTTOM_BUNK', name + ' (unten)'), bed('TOP_BUNK', name + ' (oben)')]
      : [bed('DOUBLE', name + ' (A)'), bed('DOUBLE', name + ' (B)')];
  }
  return [bed(type, nextName(room.beds, bedLabels[type]))];
}

function RoomFields({ room, onChange }: { room: Room; onChange: (patch: Partial<Room>) => void }) {
  const updateBed = (bed: Bed, patch: Partial<Bed>) => onChange({
    beds: room.beds.map(item => item.id === bed.id ? { ...item, ...patch } : item),
  });
  const switchType = (bed: Bed, type: BedType) => {
    const automatic = /^(Einzelbett|Doppelbett|Etagenbett|Hochbett|Oberbett|Unterbett|Bodenmatratze|Schlafsofa|Sonstige Bettart) \d+(?: ?\(?(?:oben|unten|a|b)\)?)?$/i.test(bed.name);
    updateBed(bed, { bedType: type, name: automatic ? nextName(room.beds, bedLabels[type]) : bed.name });
  };
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-[minmax(0,1fr)_5.25rem_10rem] gap-3 text-xs text-slate-300">
        <label className="col-span-2 sm:col-span-1 space-y-1">
          <span>Zimmername</span>
          <input required value={room.name} onChange={event => onChange({name: event.target.value})} className={input} />
        </label>
        <label className="space-y-1"><span>Etage</span>
          <input type="number" step="1" required value={Number.isNaN(room.floor) ? '' : room.floor}
            onChange={event => onChange({floor: event.target.valueAsNumber})} className={input} />
        </label>
        <label className="space-y-1"><span>Zimmerart</span>
          <select className={input} value={room.girlsRoom ? 'girls' : room.boysRoom ? 'boys' : 'open'}
            onChange={event => onChange({girlsRoom: event.target.value === 'girls', boysRoom: event.target.value === 'boys'})}>
            <option value="open">Ohne Vorgabe</option>
            <option value="girls">Mädchenzimmer</option>
            <option value="boys">Jungenzimmer</option>
          </select>
        </label>
      </div>
      <section className="space-y-2.5 border-t border-slate-700/80 pt-4">
        <h3 className="text-sm font-semibold">Schlafplätze hinzufügen</h3>
        <div className="flex flex-wrap gap-2">
          {quickTypes.map(([type, label]) => (
            <button type="button" key={type} onClick={() => onChange({ beds: [...room.beds, ...addPlaces(room, type)] })}
              className={`inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium rounded-lg border transition ${type === 'FLOOR_MATTRESS'
                ? 'bg-amber-400/10 border-amber-300/30 text-amber-200 hover:bg-amber-400/20'
                : 'bg-slate-800 border-slate-600/80 hover:border-indigo-400 text-slate-100 hover:bg-indigo-500/15'}`}>
              <Plus className="size-3.5" />{label}
            </button>
          ))}
        </div>
      </section>
      <section className="space-y-2">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <BedSingle className="size-4 text-indigo-300" />
          <span aria-live="polite">{room.beds.length} {room.beds.length === 1 ? 'Schlafplatz' : 'Schlafplätze'}</span>
        </h3>
        {room.beds.length > 0 && (
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2rem] gap-2 text-xs text-slate-400">
            <span>Bezeichnung</span><span>Bettart</span>
          </div>
        )}
        {room.beds.map((bed, i) => (
          <div key={bed.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2rem] items-center gap-2">
            <input aria-label={`Bezeichnung ${i + 1}`} required value={bed.name}
              onChange={event => updateBed(bed, {name: event.target.value})} className={input} />
            <select aria-label={`Bettart ${i + 1}`} className={input} value={bed.bedType}
              onChange={event => switchType(bed, event.target.value as BedType)}>
              {bedTypes.map(type => <option value={type} key={type}>{bedLabels[type]}{type === 'DOUBLE' ? ' · 1 Platz' : ''}</option>)}
            </select>
            <button type="button" aria-label={`${bed.name} entfernen`} title="Schlafplatz entfernen"
              onClick={() => onChange({beds: room.beds.filter(item => item.id !== bed.id)})}
              className="p-2 rounded-lg text-slate-400 hover:bg-rose-400/10 hover:text-rose-300">
              <Trash2 className="size-4" />
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}

// Alle Änderungen bleiben bis zum Speichern ein Entwurf, auch beim Wechsel des Zimmers.
export function RoomEditor({ building, mode, roomId, isBase, onClose, onSave }: RoomEditorProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const activeRoom = useRef<HTMLButtonElement>(null);
  const template = mode !== 'room' && mode !== 'newRoom';
  const [name, setName] = useState(mode === 'copy' ? `${building.name} (Kopie)` : building.name);
  const [rooms, setRooms] = useState<Room[]>(() => mode === 'newRoom' ? [blankRoom(building)] :
    mode === 'room' ? building.rooms.filter(room => room.id === roomId) : building.rooms);
  const initial = useRef({name, rooms});
  const changed = initial.current.name !== name || initial.current.rooms !== rooms;
  const cancel = () => {
    if (!saving && (!changed || confirm('Ungespeicherte Änderungen verwerfen?'))) onClose();
  };
  useEffect(() => {
    if (!changed) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [changed]);
  const [selected, setSelected] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const room = rooms[selected];
  const invalid = rooms.findIndex(r => !r.name.trim() || !Number.isInteger(r.floor) || r.beds.some(b => !b.name.trim()));
  const title = {room: 'Zimmer bearbeiten', newRoom: 'Zimmer hinzufügen', edit: 'Haus bearbeiten', create: 'Haus anlegen',
    copy: 'Kopie erstellen', saveAs: 'Als Haus speichern'}[mode];
  const subtitle = !template ? building.name : isBase
    ? 'Deine Fassung bleibt bei Updates erhalten. Das Original kannst du jederzeit wiederherstellen.'
    : mode === 'create' ? 'Gib dem Haus einen Namen und füge Zimmer hinzu. Mit „Haus speichern“ sicherst du alle Zimmer zusammen.'
    : mode === 'edit' ? 'Die Änderungen gelten für neue Projekte. Bestehende Projekte bleiben unverändert.'
      : 'Das Haus wird separat unter „Meine Häuser“ gespeichert. Die Quelle bleibt unverändert.';
  const addRoom = () => {
    setRooms([...rooms, blankRoom({ ...building, rooms })]);
    setSelected(rooms.length);
  };
  const removeRoom = () => {
    if (!confirm(`Zimmer „${room.name}“ mit allen Schlafplätzen aus dem Haus entfernen?`)) return;
    setRooms(rooms.filter((_, i) => i !== selected));
    setSelected(Math.max(0, Math.min(selected, rooms.length - 2)));
  };
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    activeRoom.current?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  const submit = async () => {
    if (saving || !name.trim()) return;
    if (invalid !== -1) {
      setSelected(invalid);
      setError('Bitte prüfe Zimmername, Etage und Bezeichnungen der Schlafplätze.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({ ...building, name: name.trim(), rooms: rooms.map(r => ({
        ...r, name: r.name.trim(), beds: r.beds.map(bed => ({...bed, name: bed.name.trim()})),
      })) });
      onClose();
    } catch {
      setError('Speichern fehlgeschlagen. Dein Entwurf ist noch geöffnet. Bitte versuche es erneut.');
    } finally { setSaving(false); }
  };

  return (
    <dialog ref={dialog} aria-labelledby="room-editor-title" onCancel={e => {e.preventDefault(); cancel();}}
      className={`m-auto w-[96vw] max-h-[94dvh] rounded-2xl bg-slate-900 text-slate-100 border border-slate-700 shadow-xl backdrop:bg-slate-950/80 backdrop:backdrop-blur-sm ${template ? 'max-w-5xl' : 'max-w-2xl'}`}>
      <form className="flex flex-col max-h-[92dvh]" onSubmit={event => {event.preventDefault(); void submit();}}>
        <div className="flex justify-between items-start gap-3 p-4 sm:px-6 border-b border-slate-700">
          <div>
            <h2 id="room-editor-title" className="text-lg font-semibold">{title}</h2>
            <p className="mt-1 text-slate-400 text-sm break-words">{subtitle}</p>
          </div>
          <button type="button" onClick={cancel} disabled={saving} aria-label="Schließen" className="p-1 text-slate-400 hover:text-white">
            <X className="size-5" />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto">
          <fieldset disabled={saving} className="min-w-0">
            {template && <label className="flex flex-wrap sm:flex-nowrap sm:items-center gap-2 sm:gap-4 px-4 sm:px-6 py-3 bg-slate-950/30 border-b border-slate-700 text-sm">
              <span className="shrink-0">Name des Hauses</span>
              <input aria-label="Name des Hauses" required value={name} onChange={e => setName(e.target.value)} className={input} />
              <span className="shrink-0 text-xs text-slate-400">{rooms.length} Zimmer · {rooms.reduce((sum,r) => sum + r.beds.length,0)} Plätze</span>
            </label>}
            <div className={template ? 'md:grid md:grid-cols-[14rem_minmax(0,1fr)]' : ''}>
              {template && <div className="p-3 bg-slate-950/30 border-b md:border-b-0 md:border-r border-slate-700 space-y-3">
                <button type="button" onClick={addRoom}
                  className="w-full flex items-center justify-center gap-2 text-sm text-indigo-200 hover:bg-indigo-500/15 border border-indigo-400/40 rounded-lg py-2">
                  <Plus className="size-4" /> Zimmer hinzufügen
                </button>
                {!!rooms.length && <select aria-label="Zimmer wählen" className={input + ' md:hidden'} value={selected}
                  onChange={e => setSelected(Number(e.target.value))}>
                  {rooms.map((r,i) => <option key={r.id} value={i}>{r.name || 'Ohne Namen'}</option>)}
                </select>}
                {room && <div className="hidden md:block text-xs text-slate-400 px-1">Zimmer {selected + 1} von {rooms.length}</div>}
                <div className="hidden md:block max-h-[40dvh] overflow-y-auto space-y-1 pr-1">
                  {rooms.map((r,i) => (
                    <button type="button" key={r.id} ref={i === selected ? activeRoom : null} aria-pressed={selected === i} onClick={() => setSelected(i)}
                      className={`w-full flex justify-between items-center text-left text-sm px-3 py-2 rounded-lg ${i === selected ? 'bg-indigo-500/20 text-indigo-100' : 'text-slate-300 hover:bg-slate-800'}`}>
                      <span className="break-words min-w-0">{r.name || 'Ohne Namen'}</span>
                      {i === selected && <ChevronRight className="size-4 shrink-0" />}
                    </button>
                  ))}
                </div>
              </div>}
              <div key={room?.id} className={`p-4 sm:p-6 ${template ? 'md:max-h-[56dvh] md:overflow-y-auto' : ''}`}>
                {room ? <>
                  <RoomFields room={room} onChange={patch => setRooms(rooms.map((r,i) => i === selected ? {...r,...patch} : r))} />
                  {template && <button type="button" onClick={removeRoom}
                    className="mt-5 text-xs inline-flex items-center gap-1.5 text-rose-300 hover:text-rose-200">
                    <Trash2 className="size-3.5" /> Zimmer entfernen
                  </button>}
                </> : <p className="text-sm text-slate-400">Dieses Haus hat noch keine Zimmer. Klicke auf „Zimmer hinzufügen“, um das erste Zimmer einzurichten.</p>}
              </div>
            </div>
          </fieldset>
        </div>
        {error && <p role="alert" className="text-sm text-rose-300 px-5 py-2">{error}</p>}
        <div className="flex flex-wrap justify-end items-center gap-3 px-4 py-3 sm:px-6 border-t border-slate-700 text-sm font-medium">
          <button type="button" onClick={cancel} disabled={saving} className="mr-auto text-slate-300 hover:text-white">Abbrechen</button>
          {changed && <span className="text-xs text-amber-200">Noch nicht gespeichert</span>}
          <button type="submit" disabled={!name.trim() || saving}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50">
            <Check className="size-4" />
            {saving ? 'Speichern …' : !template ? 'Zimmer speichern' : mode === 'copy' ? 'Kopie speichern' : 'Haus speichern'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
