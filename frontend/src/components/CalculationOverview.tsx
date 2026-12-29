import { Building2, ChevronDown, Users, SlidersHorizontal, TriangleAlert } from 'lucide-react';
import type { AssignmentInputs, DynamicRule, Person } from '../types';

function ruleEffect(rule: DynamicRule) {
  if (rule.ruleType === 'HARD' || rule.action === 'FORBID') return 'Verbot';
  const points = rule.action === 'SUBTRACT_POINTS' ? -rule.weight : rule.weight;
  return `${points > 0 ? '+' : ''}${points} Pkt.`;
}

function countGroups(persons: Person[], field: 'partnerId' | 'groupId', minSize: number) {
  const groups = new Map<string, number>();
  for (const person of persons) {
    const id = person[field]?.trim().toLowerCase();
    if (id) groups.set(id, (groups.get(id) ?? 0) + 1);
  }
  return [...groups.values()].filter(size => size >= minSize).length;
}

export function CalculationOverview({ inputs }: { inputs: AssignmentInputs }) {
  const { persons, buildings, rules } = inputs;
  const houses = buildings.map(building => ({
    ...building,
    mattresses: building.rooms.flatMap(r => r.beds).filter(b => b.bedType === 'FLOOR_MATTRESS').length,
    beds: building.rooms.reduce((n, room) => n + room.beds.length, 0),
  }));
  const capacity = houses.reduce((n, building) => n + building.beds, 0);
  const difference = capacity - persons.length;
  const active = rules.filter(rule => rule.active);
  const inactive = rules.filter(rule => !rule.active);
  const female = persons.filter(p => p.gender === 'weiblich').length;
  const male = persons.filter(p => p.gender === 'maennlich').length;
  const diverse = persons.filter(p => p.gender === 'divers').length;
  const unspecified = persons.length - female - male - diverse;
  const couples = countGroups(persons, 'partnerId', 2);
  const groups = countGroups(persons, 'groupId', 1);

  return (
    <div className="grid md:grid-cols-2 lg:grid-cols-[0.85fr_1.05fr_1.3fr] gap-5 lg:gap-0 lg:divide-x divide-slate-700/80 text-sm">
      <section className="lg:pr-6 space-y-3">
        <h4 className="flex items-center gap-2 font-semibold text-slate-100">
          <Users className="size-4 text-indigo-400" /> {persons.length} Teilnehmer
        </h4>
        {!persons.length ? (
          <p className="text-slate-400">Lege Teilnehmer an oder importiere eine Liste.</p>
        ) : (
          <>
            <div className="space-y-2 text-slate-300">
              <div className="flex flex-wrap gap-x-3 gap-y-1">
                <span>{female} weiblich</span><span>{male} männlich</span>
                {diverse > 0 && <span>{diverse} divers</span>}
                {unspecified > 0 && <span className="text-amber-300">{unspecified} ohne eindeutige Angabe</span>}
              </div>
              <p>{couples} {couples === 1 ? 'Paar' : 'Paare'} · {groups} {groups === 1 ? 'Gruppe' : 'Gruppen'}</p>
            </div>
            <div className="space-y-1.5 pt-1">
              <div className="rounded-full bg-slate-700 h-1.5 overflow-hidden" aria-hidden="true">
                <div className={`h-full rounded-full ${difference < 0 ? 'bg-amber-400' : 'bg-indigo-400'}`}
                  style={{ width: `${Math.min(100, 100 * persons.length / Math.max(1, capacity))}%` }} />
              </div>
              {difference < 0 ? (
                <p className="flex items-center gap-1.5 text-xs text-amber-300">
                  <TriangleAlert className="size-3.5" /> {difference === -1 ? '1 Platz fehlt' : `${-difference} Plätze fehlen`}
                </p>
              ) : (
                <p className="text-xs text-slate-400">{capacity} {capacity === 1 ? 'Schlafplatz' : 'Schlafplätze'} für {persons.length} {persons.length === 1 ? 'Person' : 'Personen'}</p>
              )}
            </div>
          </>
        )}
      </section>

      <section className="space-y-3 lg:px-6">
        <h4 className="flex items-center gap-2 font-semibold text-slate-100">
          <Building2 className="size-4 text-indigo-400" /> {houses.length} Gebäude · {capacity} {capacity === 1 ? 'Schlafplatz' : 'Schlafplätze'}
        </h4>
        {!houses.length && <p className="text-slate-400">Noch kein Gebäude im Projekt.</p>}
        <ul className="space-y-3">
          {houses.map(house => (
            <li key={house.id}>
              <p className="text-slate-200 break-words">{house.name}</p>
              <p className="text-xs mt-0.5 text-slate-400">
                {house.rooms.length} Zimmer · {house.beds} {house.beds === 1 ? 'Platz' : 'Plätze'}
                {house.mattresses > 0 && <span className="block text-amber-200">davon {house.mattresses} {house.mattresses === 1 ? 'Bodenmatratze' : 'Bodenmatratzen'}</span>}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3 md:col-span-2 lg:col-span-1 lg:pl-6">
        <h4 className="flex items-center gap-2 font-semibold text-slate-100">
          <SlidersHorizontal className="size-4 text-indigo-400" /> {active.length} aktive {active.length === 1 ? 'Regel' : 'Regeln'}
        </h4>
        {!active.length && <p className="text-slate-400">Es gelten keine Regeln.</p>}
        <div className="space-y-2">
          {active.map(rule => (
            <details key={rule.id} className="group">
              <summary className="flex items-center justify-between gap-2 cursor-pointer text-slate-200 hover:text-indigo-200">
                <span className="flex items-center gap-1.5">
                  <ChevronDown className="size-3.5 shrink-0 text-slate-400 -rotate-90 group-open:rotate-0" />
                  {rule.name}
                </span>
                <span className={`text-xs font-medium whitespace-nowrap rounded px-2 py-0.5 ${rule.ruleType === 'HARD' ? 'bg-rose-400/10 text-rose-300' : 'bg-indigo-400/10 text-indigo-200'}`}>
                  {ruleEffect(rule)}
                </span>
              </summary>
              <p className="text-xs leading-relaxed mt-1.5 pl-5 text-slate-400">{rule.description || (rule.standardKey ? 'Standardregel' : 'Eigene Regel')}</p>
            </details>
          ))}
        </div>
        {!!inactive.length && (
          <details className="text-xs text-slate-400">
            <summary className="cursor-pointer hover:text-slate-200">{inactive.length} inaktive {inactive.length === 1 ? 'Regel' : 'Regeln'}</summary>
            <ul className="pl-4 mt-2 space-y-1">{inactive.map(rule => <li key={rule.id}>{rule.name}</li>)}</ul>
          </details>
        )}
      </section>
    </div>
  );
}
