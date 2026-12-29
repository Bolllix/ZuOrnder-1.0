import type { BedType, Room } from '../types';

export const bedLabels: Record<BedType, string> = {
  SINGLE: 'Einzelbett',
  BOTTOM_BUNK: 'Unterbett',
  TOP_BUNK: 'Oberbett',
  FLOOR_MATTRESS: 'Bodenmatratze',
  DOUBLE: 'Doppelbett',
  SOFA: 'Schlafsofa',
  OTHER: 'Sonstige Bettart',
};

export const bedTypes = Object.keys(bedLabels) as BedType[];
export type BedFilter = BedType | '';

export function filteredRooms(rooms: Room[], filter: BedFilter) {
  if (!filter) return rooms;
  return rooms.map(room => ({ ...room, beds: room.beds.filter(bed => bed.bedType === filter) }))
    .filter(room => room.beds.length > 0);
}
