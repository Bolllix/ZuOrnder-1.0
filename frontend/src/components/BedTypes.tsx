import type { BedType, Room } from '../types';
import { ListFilter } from 'lucide-react';
import { bedTypes, bedLabels, type BedFilter } from './bedOptions';

export function BedTypeFilter({ rooms, value, onChange }: {
  rooms: Room[];
  value: BedFilter;
  onChange: (choice: BedFilter) => void;
}) {
  const beds = rooms.flatMap(room => room.beds);
  return (
    <label className="inline-flex items-center gap-2 text-sm text-slate-300">
      <ListFilter className="size-4 text-indigo-300" />
      <select aria-label="Nach Bettart filtern" value={value} onChange={event => onChange(event.target.value as BedFilter)}
        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus:border-indigo-400">
        <option value="">Alle Bettarten ({beds.length})</option>
        {bedTypes.map(type => (
          <option key={type} value={type}>{bedLabels[type]} ({beds.filter(bed => bed.bedType === type).length})</option>
        ))}
      </select>
    </label>
  );
}

export function BedTypeLabel({ type }: { type: BedType }) {
  const style = type === 'FLOOR_MATTRESS' ? 'bg-amber-400/10 text-amber-200'
    : type === 'TOP_BUNK' ? 'bg-sky-400/10 text-sky-200'
    : type === 'BOTTOM_BUNK' ? 'bg-teal-400/10 text-teal-200'
    : 'bg-slate-700/70 text-slate-200';
  return <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${style}`}>{bedLabels[type] ?? 'Sonstige Bettart'}</span>;
}
