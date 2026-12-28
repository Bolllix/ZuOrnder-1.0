// ============================================================================
// ParticipantManager – Teilnehmer anzeigen, anlegen, bearbeiten, löschen
// ============================================================================
// Wichtig für die Regeln: Paare bekommen dieselbe Paar-ID (z.B. "P1"), Mitglieder
// einer Gruppe/Klasse denselben Gruppennamen. Daran erkennt die Optimierung,
// wer zusammen in ein Zimmer soll.
import React, { useRef, useState } from 'react';
import type { Project, Person } from '../types';
import { api } from '../services/api';
import { Users, Plus, Search, User, Heart, Users2, Trash2, Edit3, X, Check } from 'lucide-react';

interface ParticipantManagerProps {
  project: Project;
  onProjectUpdate: (updated: Project) => void;
}

export const ParticipantManager: React.FC<ParticipantManagerProps> = ({ project, onProjectUpdate }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingPerson, setEditingPerson] = useState<Person | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deletion, setDeletion] = useState<{ ids: string[]; title: string; note?: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const deleteDialog = useRef<HTMLDialogElement>(null);

  // Formular "Neuen Teilnehmer anlegen"
  const [firstname, setFirstname] = useState('');
  const [lastname, setLastname] = useState('');
  const [gender, setGender] = useState('maennlich');
  const [age, setAge] = useState<number>(20);
  const [partnerId, setPartnerId] = useState('');
  const [groupId, setGroupId] = useState('');

  // Formular "Teilnehmer bearbeiten" (eigene Felder, damit Abbrechen nichts verändert)
  const [editFirstname, setEditFirstname] = useState('');
  const [editLastname, setEditLastname] = useState('');
  const [editGender, setEditGender] = useState('maennlich');
  const [editAge, setEditAge] = useState<number>(20);
  const [editPartnerId, setEditPartnerId] = useState('');
  const [editGroupId, setEditGroupId] = useState('');
  const [editDesiredFloor, setEditDesiredFloor] = useState<string>('');
  const [editDesiredRoom, setEditDesiredRoom] = useState('');
  const [editSpecialNeeds, setEditSpecialNeeds] = useState('');

  /** Neuen Teilnehmer speichern (Nachname ist Pflicht). Leere Paar-/Gruppen-IDs werden weggelassen. */
  const handleAddPerson = async () => {
    if (!lastname.trim()) return;
    try {
      const personPayload = {
        firstname: firstname.trim(),
        lastname: lastname.trim(),
        gender,
        age,
        partnerId: partnerId.trim() || undefined,
        groupId: groupId.trim() || undefined,
      };
      const updated = await api.addPerson(project.id, personPayload);
      onProjectUpdate(updated);
      setFirstname('');
      setLastname('');
      setPartnerId('');
      setGroupId('');
      setShowAddForm(false);
    } catch {
      alert('Fehler beim Erstellen des Teilnehmers.');
    }
  };

  /** Bearbeiten-Fenster öffnen und die Felder mit den aktuellen Werten füllen. */
  const handleOpenEditModal = (person: Person) => {
    setEditingPerson(person);
    setEditFirstname(person.firstname || '');
    setEditLastname(person.lastname || '');
    setEditGender(person.gender || '');
    setEditAge(person.age ?? 20);
    setEditPartnerId(person.partnerId || '');
    setEditGroupId(person.groupId || '');
    setEditDesiredFloor(person.desiredFloor !== undefined && person.desiredFloor !== null ? String(person.desiredFloor) : '');
    setEditDesiredRoom(person.desiredRoom || '');
    setEditSpecialNeeds(person.specialNeeds || '');
  };

  /** Geänderte Daten speichern ("...editingPerson" übernimmt alle übrigen Felder unverändert). */
  const handleSaveEditedPerson = async () => {
    if (!editingPerson || !editLastname.trim()) return;
    try {
      const updatedPersonPayload: Person = {
        ...editingPerson,
        firstname: editFirstname.trim(),
        lastname: editLastname.trim(),
        gender: editGender,
        age: editAge,
        partnerId: editPartnerId.trim() || undefined,
        groupId: editGroupId.trim() || undefined,
        desiredFloor: editDesiredFloor.trim() ? parseInt(editDesiredFloor) : undefined,
        desiredRoom: editDesiredRoom.trim() || undefined,
        specialNeeds: editSpecialNeeds.trim() || undefined,
      };

      const updatedProject = await api.updatePerson(project.id, editingPerson.id, updatedPersonPayload);
      onProjectUpdate(updatedProject);
      setEditingPerson(null);
    } catch {
      alert('Fehler beim Aktualisieren des Teilnehmers.');
    }
  };

  const confirmDelete = (ids: string[], title: string, note?: string) => {
    if (!ids.length) return;
    setDeletion({ ids, title, note });
    deleteDialog.current?.showModal();
  };

  const handleDelete = async () => {
    if (!deletion || deleting) return;
    setDeleting(true);
    try {
      const updated = await api.deletePersons(project.id, deletion.ids);
      onProjectUpdate(updated);
      setSelectedIds(new Set(updated.persons.filter(p => selectedIds.has(p.id)).map(p => p.id)));
      deleteDialog.current?.close();
    } catch {
      alert('Die Teilnehmer konnten nicht gelöscht werden. Bitte aktualisiere die Liste und prüfe die Auswahl.');
    } finally {
      setDeleting(false);
    }
  };

  // Suchfeld: Name, Gruppe und Paar-ID werden durchsucht (Groß-/Kleinschreibung egal)
  const filteredPersons = project.persons.filter((p) => {
    const full = `${p.firstname || ''} ${p.lastname || ''} ${p.groupId || ''} ${p.partnerId || ''}`.toLowerCase();
    return full.includes(searchTerm.toLowerCase());
  });
  const selectedVisible = filteredPersons.filter(p => selectedIds.has(p.id)).length;
  const hiddenCount = selectedIds.size - selectedVisible;
  const toggleSelection = (persons: Person[], checked: boolean) => {
    setSelectedIds(previous => {
      const next = new Set(previous);
      for (const { id } of persons) {
        if (checked) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-100 flex items-center gap-2">
            <Users className="w-7 h-7 text-indigo-400" /> Teilnehmerverwaltung
          </h2>
          <p className="text-slate-400 text-sm mt-1">
            Gesamt: {project.persons.length} Teilnehmer ({project.persons.filter((p) => p.gender === 'weiblich').length} W, {project.persons.filter((p) => p.gender === 'maennlich').length} M, {project.persons.filter((p) => p.partnerId).length} in Paaren)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Teilnehmer suchen..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-200 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>

          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center space-x-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-lg shadow-md transition"
          >
            <Plus className="w-4 h-4" /> <span>Teilnehmer anlegen</span>
          </button>
        </div>
      </div>

      {/* Add Form Drawer/Modal */}
      {showAddForm && (
        <div className="glass-panel p-5 rounded-2xl border border-indigo-500/30 space-y-4">
          <h3 className="text-md font-semibold text-slate-200">Neuen Teilnehmer hinzufügen</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 md:grid-cols-6 gap-3">
            <input
              type="text"
              placeholder="Vorname"
              value={firstname}
              onChange={(e) => setFirstname(e.target.value)}
              className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-200 text-sm"
            />
            <input
              type="text"
              placeholder="Nachname *"
              value={lastname}
              onChange={(e) => setLastname(e.target.value)}
              className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-200 text-sm"
            />
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-200 text-sm"
            >
              <option value="maennlich">männlich</option>
              <option value="weiblich">weiblich</option>
              <option value="divers">divers</option>
            </select>
            <input
              type="number"
              placeholder="Alter"
              value={age}
              onChange={(e) => setAge(parseInt(e.target.value) || 0)}
              className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-200 text-sm"
            />
            <input
              type="text"
              placeholder="Paar-ID (z.B. P1)"
              value={partnerId}
              onChange={(e) => setPartnerId(e.target.value)}
              className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-200 text-sm"
            />
            <input
              type="text"
              placeholder="Gruppe (z.B. G1)"
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
              className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-200 text-sm"
            />
          </div>

          <div className="flex justify-end space-x-2 pt-2 border-t border-slate-800">
            <button
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1.5 bg-slate-800 text-slate-400 hover:text-slate-200 text-xs rounded-lg"
            >
              Abbrechen
            </button>
            <button
              onClick={handleAddPerson}
              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-lg"
            >
              Speichern
            </button>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingPerson && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel p-6 rounded-2xl border border-indigo-500/40 max-w-lg w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-700/60 pb-3">
              <h3 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-indigo-400" /> Teilnehmer bearbeiten
              </h3>
              <button onClick={() => setEditingPerson(null)} className="p-1 text-slate-400 hover:text-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Vorname</label>
                <input
                  type="text"
                  value={editFirstname}
                  onChange={(e) => setEditFirstname(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Nachname *</label>
                <input
                  type="text"
                  value={editLastname}
                  onChange={(e) => setEditLastname(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Geschlecht</label>
                <select
                  value={editGender}
                  onChange={(e) => setEditGender(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-200 text-xs"
                >
                  {!['maennlich', 'weiblich', 'divers'].includes(editGender) && (
                    <option value={editGender}>{editGender || 'Keine Angabe'}</option>
                  )}
                  <option value="maennlich">männlich</option>
                  <option value="weiblich">weiblich</option>
                  <option value="divers">divers</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Alter</label>
                <input
                  type="number"
                  value={editAge}
                  onChange={(e) => setEditAge(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Paar-ID (z.B. P1, P2)</label>
                <input
                  type="text"
                  placeholder="Gleiche ID für Paare"
                  value={editPartnerId}
                  onChange={(e) => setEditPartnerId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Gruppe / Klasse</label>
                <input
                  type="text"
                  placeholder="z.B. Gruppe 1"
                  value={editGroupId}
                  onChange={(e) => setEditGroupId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Wunsch-Etage</label>
                <input
                  type="text"
                  placeholder="z.B. 0 für EG"
                  value={editDesiredFloor}
                  onChange={(e) => setEditDesiredFloor(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Wunsch-Zimmer</label>
                <input
                  type="text"
                  placeholder="z.B. Raum 101"
                  value={editDesiredRoom}
                  onChange={(e) => setEditDesiredRoom(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-200 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Besondere Anforderungen / Anmerkungen</label>
              <input
                type="text"
                placeholder="z.B. Unteres Bett benötigt (Asthma, Rollstuhl)"
                value={editSpecialNeeds}
                onChange={(e) => setEditSpecialNeeds(e.target.value)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-200 text-xs"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-3 border-t border-slate-800">
              <button
                onClick={() => setEditingPerson(null)}
                className="px-4 py-2 bg-slate-800 text-slate-400 text-xs rounded-lg"
              >
                Abbrechen
              </button>
              <button
                onClick={handleSaveEditedPerson}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-lg flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" /> <span>Änderungen speichern</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Participant List Table */}
      <div className="glass-panel rounded-2xl overflow-hidden border border-slate-800">
        <div className="flex flex-wrap gap-3 items-center justify-between px-4 py-3 bg-slate-900/50 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <span aria-live="polite" className={selectedIds.size ? 'text-indigo-200 font-semibold' : 'text-slate-400'}>
              {selectedIds.size ? `${selectedIds.size} ausgewählt` : searchTerm ? `${filteredPersons.length} Treffer` : 'Teilnehmer auswählen'}
              {hiddenCount > 0 && ` · davon ${hiddenCount} ausgeblendet`}
            </span>
            {selectedIds.size > 0 && (
              <>
                <button onClick={() => setSelectedIds(new Set())} className="text-xs text-slate-300 hover:underline">
                  Auswahl aufheben
                </button>
                <button onClick={() => confirmDelete([...selectedIds], `${selectedIds.size} ausgewählte Teilnehmer löschen?`,
                  hiddenCount ? `Davon sind ${hiddenCount} durch die Suche ausgeblendet.` : undefined)}
                  className="inline-flex items-center gap-2 rounded-lg bg-rose-600 hover:bg-rose-500 px-3 py-2 text-white text-xs font-medium">
                  <Trash2 className="size-4" /> Auswahl löschen
                </button>
              </>
            )}
          </div>
          <button disabled={!project.persons.length}
            onClick={() => confirmDelete(project.persons.map(p => p.id), `Alle ${project.persons.length} Teilnehmer löschen?`,
              searchTerm ? 'Das betrifft auch alle Teilnehmer außerhalb der Suchergebnisse.' : undefined)}
            className="inline-flex items-center gap-2 px-3 py-2 text-xs text-rose-300 hover:bg-rose-500/10 border border-rose-400/25 rounded-lg disabled:opacity-40">
            <Trash2 className="size-4" /> Alle Teilnehmer löschen
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-800/80 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-700/60">
              <tr>
                <th className="pl-4 py-3 w-9">
                  <input type="checkbox" className="size-4 align-middle accent-indigo-500 cursor-pointer"
                    aria-label="Alle sichtbaren Teilnehmer auswählen" title="Alle sichtbaren Teilnehmer auswählen"
                    ref={node => { if (node) node.indeterminate = selectedVisible > 0 && selectedVisible < filteredPersons.length; }}
                    checked={filteredPersons.length > 0 && selectedVisible === filteredPersons.length} disabled={!filteredPersons.length}
                    onChange={event => toggleSelection(filteredPersons, event.target.checked)} />
                </th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Geschlecht</th>
                <th className="px-4 py-3">Alter</th>
                <th className="px-4 py-3">Paar-ID</th>
                <th className="px-4 py-3">Gruppe</th>
                <th className="px-4 py-3 text-right">Aktionen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredPersons.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Keine Teilnehmer gefunden.
                  </td>
                </tr>
              ) : (
                filteredPersons.map((p) => (
                  <tr key={p.id} className={selectedIds.has(p.id) ? 'bg-indigo-500/10' : 'hover:bg-slate-800/40 transition'}>
                    <td className="pl-4 py-3">
                      <input type="checkbox" className="size-4 align-middle accent-indigo-500 cursor-pointer"
                        aria-label={`${p.firstname || ''} ${p.lastname || ''} auswählen`} checked={selectedIds.has(p.id)}
                        onChange={event => toggleSelection([p], event.target.checked)} />
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-100 flex items-center gap-2">
                      <User className="w-4 h-4 text-indigo-400" />
                      {p.firstname} {p.lastname}
                    </td>
                    <td className="px-4 py-3 capitalize">{p.gender === 'maennlich' ? 'männlich' : p.gender || '–'}</td>
                    <td className="px-4 py-3 font-mono">{p.age} Jahre</td>
                    <td className="px-4 py-3">
                      {p.partnerId ? (
                        <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 font-medium">
                          <Heart className="w-3 h-3 text-rose-400" /> {p.partnerId}
                        </span>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {p.groupId ? (
                        <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-medium">
                          <Users2 className="w-3 h-3 text-indigo-400" /> {p.groupId}
                        </span>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end space-x-2">
                        <button
                          onClick={() => handleOpenEditModal(p)}
                          title="Teilnehmer bearbeiten"
                          className="p-1.5 text-slate-400 hover:text-indigo-300 hover:bg-slate-800 rounded-lg transition"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => confirmDelete([p.id], `${p.firstname || ''} ${p.lastname || ''} löschen?`)}
                          title="Teilnehmer löschen"
                          className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      <dialog ref={deleteDialog} aria-labelledby="delete-title" onClose={() => setDeletion(null)}
        onCancel={event => { if (deleting) event.preventDefault(); }}
        className="m-auto w-[min(28rem,90vw)] p-6 rounded-2xl bg-slate-900 text-slate-100 border border-slate-700 backdrop:bg-slate-950/80 backdrop:backdrop-blur-sm">
        <h3 id="delete-title" className="font-bold text-lg break-words">{deletion?.title}</h3>
        <p className="mt-3 text-sm text-slate-300">
          Die Einträge werden aus „{project.name}“ entfernt. Das lässt sich nicht rückgängig machen.
        </p>
        {deletion?.note && <p className="mt-2 text-sm text-rose-300">{deletion.note}</p>}
        {project.assignmentResult && (
          <p className="mt-3 text-sm text-amber-300">Im bisherigen Belegungsplan bleiben die damaligen Teilnehmerdaten bis zur nächsten Berechnung gespeichert.</p>
        )}
        <div className="flex flex-wrap justify-end gap-3 mt-6 text-sm font-medium">
          <button onClick={() => deleteDialog.current?.close()} disabled={deleting}
            className="rounded-lg px-4 py-2 bg-slate-800 hover:bg-slate-700">Abbrechen</button>
          <button onClick={handleDelete} disabled={deleting}
            className="rounded-lg px-4 py-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-50">
            {deleting ? 'Lösche …' : 'Endgültig löschen'}
          </button>
        </div>
      </dialog>
    </div>
  );
};
