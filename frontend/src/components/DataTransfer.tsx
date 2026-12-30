import { useRef, useState } from 'react';
import { Download, HardDrive, Upload, X } from 'lucide-react';
import type { Backup, StorageInfo } from '../types';
import { api } from '../services/api';

const button = 'inline-flex items-center gap-2 rounded-lg text-sm font-medium px-3 py-2 bg-slate-800 border border-slate-600 hover:border-indigo-400';
const folder = '%APPDATA%\\ZuORDNER\\data';

function readBackup(value: unknown): Backup | null {
  if (!value || typeof value !== 'object') return null;
  const data = value as Backup;
  if (data.format === 'ZuORDNER-1' && Array.isArray(data.houses) && Array.isArray(data.projects)) return data;
  // Einzelne Projekt- oder Hausdateien aus einer älteren Installation oder Sicherung.
  if ('format' in value || !('name' in value) || !('id' in value)) return null;
  if ('rooms' in value && Array.isArray(value.rooms)) return {format:'ZuORDNER-1',houses:[value as Backup['houses'][number]],projects:[]};
  if ('buildings' in value && Array.isArray(value.buildings) && 'persons' in value && Array.isArray(value.persons))
    return {format:'ZuORDNER-1',houses:[],projects:[value as Backup['projects'][number]]};
  return null;
}

export function DataTransfer({storage, onImported}: {storage: StorageInfo; onImported: (message: string) => void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<Backup>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const local = ['127.0.0.1','localhost','[::1]'].includes(location.hostname);
  const clear = () => { setMessage(''); setError(''); setBackup(undefined); };
  const download = async (onlyHouses: boolean) => {
    clear();
    setBusy(true);
    try {
      const file = await api.exportData(onlyHouses);
      if (!file.projects.length && !file.houses.length) {
        setError('Es gibt noch keine eigenen Daten für diese Sicherung.');
        return;
      }
      const url = URL.createObjectURL(new Blob([JSON.stringify(file,null,2)], {type:'application/json'}));
      const link = document.createElement('a');
      link.href = url;
      link.download = `ZuORDNER-${onlyHouses ? 'Haeuser' : 'Alle-Daten'}-${new Date().toISOString().slice(0,10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setMessage('Download gestartet. Prüfe den Download-Ordner deines Browsers.');
    } catch { setError('Die Sicherung konnte nicht erstellt werden.'); }
    finally { setBusy(false); }
  };
  const choose = async (file: File) => {
    clear();
    setBusy(true);
    try {
      const parsed = readBackup(JSON.parse(await file.text()));
      if (!parsed || (!parsed.projects.length && !parsed.houses.length)) throw new Error();
      setBackup(parsed);
    } catch { setError('Bitte wähle eine gültige ZuORDNER-Datei mit Häusern oder Projekten.'); }
    finally { setBusy(false); }
  };
  const restore = async () => {
    if (!backup || busy) return;
    setBusy(true);
    try {
      const result = await api.importData(backup);
      dialog.current?.close();
      onImported(`Eingelesen wurden ${result.houses} ${result.houses === 1 ? 'Haus' : 'Häuser'} und ${result.projects} ${result.projects === 1 ? 'Projekt' : 'Projekte'}. Deine bisherigen Daten bleiben erhalten.`);
    } catch {
      setError('Einlesen fehlgeschlagen. Prüfe die Datei und lade die Übersicht neu, um bereits gespeicherte Kopien zu sehen.');
    } finally { setBusy(false); }
  };

  return <div className="flex items-center flex-wrap gap-3">
    <span className="inline-flex items-center text-sm text-slate-300 gap-2"><HardDrive className="size-4 text-teal-300" />
      {local ? 'Speicherort auf diesem PC' : 'Speicherort auf dem Server'}
    </span>
    <button className={button} onClick={() => {clear();dialog.current?.showModal();}}>Daten sichern &amp; einlesen</button>
    <dialog ref={dialog} onCancel={e => { if (busy) e.preventDefault(); }} aria-labelledby="data-title"
      className="m-auto bg-slate-900 rounded-2xl w-[94vw] max-w-xl max-h-[92dvh] text-slate-100 border border-slate-700 backdrop:bg-slate-950/80">
      <div className="p-5 sm:p-6 space-y-5 text-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 id="data-title" className="text-xl font-semibold">Daten sichern &amp; einlesen</h2>
          <button type="button" disabled={busy} onClick={() => dialog.current?.close()} aria-label="Schließen"><X className="size-5" /></button>
        </div>
        <div className="rounded-xl bg-slate-950/60 p-4 space-y-2 text-slate-300">
          {storage.desktop && local ? <>
            <p>ZuORDNER speichert deine Daten in deinem Windows-Konto. Updates ersetzen nur das Programm.</p>
            <code className="block text-teal-200 break-all select-all">{folder}</code>
            <p>In „previous“ liegt die vorherige Fassung. Unter „backups“ findest du die Sicherungen beim Versionswechsel.</p>
          </> : <p>Die Daten liegen auf dem Rechner, auf dem ZuORDNER läuft.</p>}
          <p>Es gibt keinen automatischen Abgleich zwischen PCs. Nimm die Datei mit und lies sie am anderen PC ein.</p>
        </div>
        <fieldset disabled={busy} className="space-y-3">
          <h3 className="font-semibold text-base">Datei auf diesem PC speichern</h3>
          {!!storage.warnings.length && <p className="text-amber-200">Die Sicherung enthält nur erfolgreich geladene Daten.</p>}
          <p className="text-slate-300">„Nur Häuser“ enthält auch die Zimmer aus Projekten, ohne Teilnehmer und Belegungspläne.</p>
          <div className="flex flex-wrap gap-2">
            <button className={button} onClick={() => download(true)}><Download className="size-4" /> Nur Häuser</button>
            <button className={button} onClick={() => download(false)}><Download className="size-4" /> Alle Daten mit Teilnehmern</button>
          </div>
          <p className="text-amber-200">Die Dateien sind unverschlüsselt. Bewahre besonders Sicherungen mit Teilnehmerdaten geschützt auf.</p>
          <div className="border-t border-slate-700 pt-4 space-y-3">
            <h3 className="font-semibold text-base">Datei einlesen</h3>
            <p className="text-slate-300">Wähle eine Sicherung oder eine einzelne Haus- oder Projektdatei (.json). Alles wird als Kopie hinzugefügt.</p>
            <input ref={input} type="file" accept=".json,application/json" hidden onChange={e => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void choose(file);
            }} />
            <button className={button} onClick={() => input.current?.click()}><Upload className="size-4" /> Datei auswählen</button>
            {backup && <div className="space-y-3">
              <p>{backup.houses.length} {backup.houses.length === 1 ? 'Haus' : 'Häuser'} · {backup.projects.length} {backup.projects.length === 1 ? 'Projekt' : 'Projekte'}</p>
              <button className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-4 py-2 rounded-lg" onClick={restore}>Als Kopie einlesen</button>
            </div>}
          </div>
        </fieldset>
        {message && <p role="status" className="text-teal-200">{message}</p>}
        {error && <p role="alert" className="text-rose-300">{error}</p>}
      </div>
    </dialog>
  </div>;
}
