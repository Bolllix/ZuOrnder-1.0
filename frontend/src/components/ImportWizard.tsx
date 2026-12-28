import React, { useState } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, FileSpreadsheet, ShieldCheck, Table, Upload } from 'lucide-react';
import type { Project, TableData, ImportValidationResult } from '../types';
import { api } from '../services/api';

interface ImportWizardProps {
  project: Project;
  onProjectUpdate: (updated: Project) => void;
  onComplete: () => void;
}

const steps = ['Datei', 'Vorschau', 'Spalten zuordnen', 'Prüfung', 'Fertig'];
const attributes = [
  ['IGNORE', 'Spalte ignorieren'],
  ['firstname', 'Vorname'],
  ['lastname', 'Nachname'],
  ['name', 'Vollständiger Name'],
  ['gender', 'Geschlecht'],
  ['age', 'Alter'],
  ['partnerid', 'Paar-ID'],
  ['groupid', 'Gruppe / Klasse'],
  ['desiredfloor', 'Wunsch-Etage'],
  ['desiredroom', 'Wunsch-Zimmer'],
  ['specialneeds', 'Besondere Anforderungen'],
];

function suggestAttribute(header: string) {
  const name = header.toLowerCase().replace(/[\s_/-]+/g, '');
  if (/geschlecht|gender|^sex$|^m[wf]d?$/.test(name)) return 'gender';
  if (/nachname|lastname|surname|familienname/.test(name)) return 'lastname';
  if (/vorname|firstname|givenname/.test(name)) return 'firstname';
  if (/paar|partner/.test(name)) return 'partnerid';
  if (/gruppe|group|klasse/.test(name)) return 'groupid';
  if (/name/.test(name)) return 'name';
  if (/alter|^age$/.test(name)) return 'age';
  if (/anmerkung|besonder|hinweis/.test(name)) return 'specialneeds';
  return 'IGNORE';
}

const primary = 'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50';
const secondary = 'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 disabled:opacity-50';

export const ImportWizard: React.FC<ImportWizardProps> = ({ project, onProjectUpdate, onComplete }) => {
  const [step, setStep] = useState(1);
  const [preview, setPreview] = useState<{ file: File; headerRow: number; data: TableData } | null>(null);
  const [headerRow, setHeaderRow] = useState('1');
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [validation, setValidation] = useState<ImportValidationResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const headerChanged = preview?.headerRow !== Number(headerRow);
  const validHeader = Number.isInteger(Number(headerRow)) && Number(headerRow) > 0;
  const data = preview?.data;

  const goTo = (target: number) => {
    setError('');
    setStep(target);
  };

  const loadPreview = async (file: File, row: number) => {
    setBusy(true);
    setError('');
    try {
      // Die Oberfläche zählt Zeilen wie Excel ab 1, der Server ab 0.
      const table = await api.parseTable(project.id, file, row - 1, 5);
      setPreview({ file, headerRow: row, data: table });
      setHeaderRow(String(row));
      setMapping(Object.fromEntries(table.headers.map((h, i) => [`col_${i}`, suggestAttribute(h)])));
      setValidation(null);
      goTo(2);
    } catch {
      setError('Die Datei konnte nicht gelesen werden. Bitte prüfe das Format und die Kopfzeile.');
    } finally {
      setBusy(false);
    }
  };

  const validate = async () => {
    if (!preview) return;
    setBusy(true);
    setError('');
    try {
      setValidation(await api.mapColumns(project.id, preview.file, mapping, preview.headerRow - 1));
      goTo(4);
    } catch {
      setError('Die Spaltenzuordnung konnte nicht geprüft werden.');
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!validation?.validPersons.length || busy) return;
    setBusy(true);
    setError('');
    try {
      onProjectUpdate(await api.savePersons(project.id, validation.validPersons));
      goTo(5);
    } catch {
      setError('Die Teilnehmer konnten nicht gespeichert werden.');
    } finally {
      setBusy(false);
    }
  };

  const back = (
    <button className={secondary} disabled={busy} onClick={() => goTo(step - 1)}>
      <ArrowLeft className="size-4" /> Zurück
    </button>
  );

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <nav aria-label="Importschritte" className="glass-panel flex items-center justify-between p-4 rounded-2xl">
        {steps.map((label, index) => {
          const number = index + 1;
          const done = step > number;
          const current = step === number;
          return (
            <button key={label} aria-current={current ? 'step' : undefined} aria-label={label}
              disabled={!done || busy || step === steps.length} onClick={() => goTo(number)}
              className="flex items-center gap-2 text-sm enabled:hover:underline enabled:cursor-pointer">
              <span className={`size-8 grid place-items-center rounded-full font-bold ${current ? 'bg-indigo-600' : done ? 'text-emerald-400 bg-emerald-500/10' : 'bg-slate-800 text-slate-400'}`}>
                {done ? <CheckCircle2 className="size-5" /> : number}
              </span>
              <span className={`hidden sm:inline ${current ? 'text-slate-100' : 'text-slate-400'}`}>{label}</span>
            </button>
          );
        })}
      </nav>

      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}

      {step === 1 && (
        <div className="glass-panel p-10 rounded-2xl text-center space-y-4">
          <Upload className="size-10 text-indigo-400 mx-auto" />
          <h2 className="text-lg font-bold">Teilnehmer aus Excel oder CSV importieren</h2>
          <p className="text-sm text-slate-400">Wähle eine Datei im Format .xlsx, .xls oder .csv aus.</p>
          {preview && <p className="text-sm text-indigo-300 break-all">{preview.file.name}</p>}
          <div className="flex flex-wrap justify-center gap-3">
            <label className={`cursor-pointer relative focus-within:ring-2 ${preview ? secondary : primary}`}>
              {busy ? 'Datei wird gelesen …' : preview ? 'Andere Datei auswählen' : 'Datei auswählen'}
              <input type="file" accept=".xlsx,.xls,.csv" disabled={busy} className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void loadPreview(file, 1);
                }} />
            </label>
            {preview && <button className={primary} disabled={busy} onClick={() => goTo(2)}>Zur Vorschau <ArrowRight className="size-4" /></button>}
          </div>
        </div>
      )}

      {step === 2 && preview && data && (
        <section className="glass-panel p-5 sm:p-6 rounded-2xl space-y-4">
          <h2 className="font-semibold flex items-center gap-2 break-all">
            <FileSpreadsheet className="size-5 text-indigo-400 shrink-0" /> {preview.file.name}
          </h2>
          <label className="flex flex-wrap items-center gap-3 text-sm text-slate-300">
            Zeile mit Spaltenüberschriften
            <input type="number" min="1" step="1" value={headerRow} disabled={busy}
              onChange={(e) => setHeaderRow(e.target.value)}
              className="px-2 py-1 bg-slate-900 border border-slate-700 rounded-lg text-slate-100 w-20" />
          </label>
          {headerChanged ? (
            <p className="text-sm text-amber-300">{validHeader ? 'Aktualisiere die Vorschau für die neue Kopfzeile.' : 'Bitte gib eine Zeilennummer ab 1 ein.'}</p>
          ) : !data.headers.length || !data.totalRows ? (
            <p className="text-sm text-amber-300">Keine Spalten oder Datenzeilen gefunden. Bitte prüfe die Kopfzeile.</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-2 items-center justify-between text-sm">
                <strong className="text-indigo-200">Vorschau · {data.rows.length} von {data.totalRows} {data.totalRows === 1 ? 'Datenzeile' : 'Datenzeilen'}</strong>
                {data.totalRows > data.rows.length && (
                  <span className="rounded-full bg-indigo-500/15 text-indigo-200 px-3 py-1 text-xs font-medium">
                    + {data.totalRows - data.rows.length} weitere
                  </span>
                )}
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-950/70">
                <table className="w-full text-xs text-left text-slate-300 whitespace-nowrap">
                  <thead className="bg-slate-900 text-slate-300">
                    <tr>{data.headers.map((h, i) => <th key={i} className="px-3 py-2.5">{h}</th>)}</tr>
                  </thead>
                  <tbody>{data.rows.map((row, i) => (
                    <tr key={i} className="border-t border-slate-800">
                      {row.map((cell, j) => <td key={j} className="px-3 py-2.5">{cell}</td>)}
                    </tr>
                  ))}</tbody>
                </table>
              </div>
              <p className="text-xs text-slate-400">
                {data.totalRows > 1 ? `Alle ${data.totalRows} Zeilen werden geprüft.` : 'Die Zeile wird geprüft.'} Erst nach deiner Bestätigung werden Teilnehmer gespeichert.
              </p>
            </>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {back}
            {headerChanged ? (
              <button onClick={() => loadPreview(preview.file, Number(headerRow))} disabled={!validHeader || busy} className={primary}>
                {busy ? 'Lade …' : 'Vorschau aktualisieren'}
              </button>
            ) : (
              <button onClick={() => goTo(3)} disabled={!data.headers.length || !data.totalRows} className={primary}>
                Spalten zuordnen <ArrowRight className="size-4" />
              </button>
            )}
          </div>
        </section>
      )}

      {step === 3 && data && (
        <section className="glass-panel p-5 sm:p-6 rounded-2xl space-y-4">
          <h2 className="font-semibold flex items-center gap-2"><Table className="size-5 text-indigo-400" /> Spalten zuordnen</h2>
          <p className="text-sm text-slate-400">Prüfe, welche Spalten als Teilnehmerdaten übernommen werden sollen.</p>
          <div className="space-y-2 max-h-[45vh] overflow-y-auto pr-1">
            {data.headers.map((header, i) => (
              <label key={i} className="grid sm:grid-cols-2 gap-2 items-center px-3 py-2 bg-slate-900/80 rounded-xl text-sm">
                <span className="break-words text-slate-200">{header}</span>
                <select value={mapping[`col_${i}`]} disabled={busy}
                  onChange={(e) => setMapping({ ...mapping, [`col_${i}`]: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-slate-200">
                  {attributes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {back}
            <button onClick={validate} disabled={busy || Object.values(mapping).every(v => v === 'IGNORE')} className={primary}>
              {busy ? 'Prüfe …' : 'Zuordnung prüfen'} <ArrowRight className="size-4" />
            </button>
          </div>
        </section>
      )}

      {step === 4 && validation && (
        <section className="glass-panel p-5 sm:p-6 rounded-2xl space-y-4">
          <h2 className="font-semibold flex items-center gap-2"><ShieldCheck className="size-5 text-emerald-400" /> Import prüfen</h2>
          <div className="grid grid-cols-2 gap-4 text-center">
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl">
              <div className="text-2xl font-bold text-emerald-400">{validation.validPersons.length}</div>
              <div className="text-xs text-slate-300">Teilnehmer aus {validation.totalRowsProcessed} Datenzeilen</div>
            </div>
            <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl">
              <div className="text-2xl font-bold text-amber-400">{validation.warnings.length}</div>
              <div className="text-xs text-slate-300">Hinweise zur Prüfung</div>
            </div>
          </div>
          {validation.errors.map((message, i) => <p role="alert" key={i} className="text-sm text-rose-300">{message}</p>)}
          {!!validation.warnings.length && (
            <ul className="space-y-2 max-h-48 overflow-y-auto p-3 bg-slate-900 rounded-xl text-xs text-slate-300">
              {validation.warnings.map((w, i) => <li key={i} className="flex items-start gap-2"><AlertTriangle className="size-4 text-amber-400 shrink-0" />{w}</li>)}
            </ul>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {back}
            <button onClick={save} disabled={!validation.validPersons.length || !!validation.errors.length || busy}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm rounded-lg disabled:opacity-50">
              {busy ? 'Speichere …' : `${validation.validPersons.length} Teilnehmer importieren`}
            </button>
          </div>
        </section>
      )}

      {step === 5 && (
        <div className="glass-panel p-8 rounded-2xl text-center space-y-5">
          <CheckCircle2 className="size-12 text-emerald-400 mx-auto" />
          <h2 className="text-lg font-semibold">{validation?.validPersons.length} Teilnehmer importiert</h2>
          <div className="flex flex-wrap justify-center gap-3">
            <button className={secondary} onClick={() => { setPreview(null); setValidation(null); goTo(1); }}>Weitere Datei importieren</button>
            <button className={primary} onClick={onComplete}>Zur Teilnehmerübersicht <ArrowRight className="size-4" /></button>
          </div>
        </div>
      )}
    </div>
  );
};
