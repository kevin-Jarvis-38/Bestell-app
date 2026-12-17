'use strict';

// Lieferanten: der Schlüssel (key) darf sich nie ändern, der Name schon.
// color = Farbe der Handy-Statusleiste
const SUPPLIERS = [
  { key: 'lekkerland', name: 'Lekkerland', color: '#e03131' },
  { key: 'tabacon', name: 'Tabacon', color: '#1c7ed6' },
];
const VERSION = '3.15';
const STORAGE_KEY = 'bestellapp';
const PHOTO_MAX = 480; // längste Bildkante in Pixeln, hält die Fotos klein
const BACKUP_DAYS = 7; // so alt darf die letzte Sicherung sein, bevor die App daran erinnert
const SNAPSHOT_DAYS = 7; // Abstand der automatischen Wiederherstellungspunkte
const SNAPSHOT_KEEP = 4;
const EMOJIS = ['🥐', '🍞', '🥨', '🍰', '🧊', '🥤', '🧃', '⚡', '🍺', '🍷', '🍫', '🍬', '🍭', '🥜', '🍦', '🚬', '🔥', '🎟️', '📰', '🧴', '🧻', '🔋', '🛒', '📦'];

const $ = sel => document.querySelector(sel);
const main = $('#main');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
// Alphabetische Reihenfolge der Produkte (Bestellliste, Teilen, Verlauf, Zuordnung beim Lieferschein).
// Verglichen wird ein bereinigter Name: Sonderzeichen wie in „L&M“, „L.M.“ oder „LM-Rot“, Symbole/Emojis,
// unsichtbare Zeichen und doppelte Leerzeichen dürfen die Reihenfolge nicht durcheinanderbringen.
// Umlaute (ä wie a) und Groß-/Kleinschreibung regelt der deutsche Vergleich, Zahlen zählen als Zahl („2“ vor „10“).
// Sind zwei Namen danach gleich, entscheiden der genaue Name und die ID, damit die Reihenfolge immer gleich bleibt.
const NAME_SORT = new Intl.Collator('de', { sensitivity: 'base', numeric: true });
const NAME_EXACT = new Intl.Collator('de', { sensitivity: 'variant', numeric: true });
const sortName = name => String(name ?? '')
  .normalize('NFKC')
  .replace(/[\p{Cf}&+'’‘´`]/gu, '') // unsichtbare Zeichen und Verbinder wie in „L&M“ fallen weg
  .replace(/(\d)[.,](?=\d)/g, '$1\u0000') // Dezimal-/Tausendertrenner („0,5 l“) bleiben erhalten …
  .replace(/\./g, '') // … andere Punkte („L.M.“) fallen weg
  .replace(/[^\p{L}\p{N}\u0000]+/gu, ' ') // übrige Zeichen (Bindestrich, Schrägstrich, Emojis …) zählen als Leerzeichen
  .replace(/\u0000/g, ',')
  .trim();
const byName = (a, b) => NAME_SORT.compare(sortName(a.name), sortName(b.name))
  || NAME_EXACT.compare(String(a.name ?? ''), String(b.name ?? ''))
  || (String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0);
const buzz = () => navigator.vibrate && navigator.vibrate(12);
const isProduct = e => e.kind === 'product';
const isSection = e => e.kind === 'section';
const sectionLabel = s => (s.emoji ? `<span class="emoji">${esc(s.emoji)}</span>` : '') + esc(s.name);
const fmtDateTime = ts => new Date(ts).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const TRASH = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>`;

// ---------- Zustand (localStorage) ----------
// route:  der Laufweg durch den Laden, gemeinsam für alle Lieferanten. Er enthält Abschnitte
//         { id, kind: 'section', name, emoji } und Produkte
//         { id, kind: 'product', name, photo, soll, sup: { lekkerland: true, … }, count: { lekkerland: 0, … } }.
// orders: je Lieferant { started, done: { produktId: Menge beim Abhaken } }. Die Bestellliste selbst sind alle
//         Produkte mit Zähler > 0; abgehakt ist ein Produkt, solange seine Menge noch der beim Abhaken entspricht.
// tasks:  eigene Aufgaben { items: [{ id, title, repeat, date, weekday, shift, created, lastDone }],
//         done: { "JJJJ-MM-TT": [ids] }, seed: Version der eingespielten Vorlage }, siehe aufgaben.js.
// gas:    ProGas (Autogas-Säule) { price: Verkaufspreis je 100 l, draft: angefangener Zählerstand, abzug: Fehltankung,
//         prevDraft: Stand der Vorwoche, solange es noch keinen Eintrag gibt, seed: eingespielte Papiermeldungen,
//         entries: [{ id, day, reading, prev, price, liters, abzug, euro }] (älteste zuerst) }, siehe gas.js.
// history: abgeschickte Bestellungen [{ id, sup, at, started, items: [{ id, name, qty }] }] (älteste zuerst).
//         Name und Menge sind der Stand beim Speichern, damit spätere Umbenennungen die Historie nicht ändern.
//         na: als „nicht verfügbar“ markierte Produkte (nicht in items), lieferung: gelesene Lieferscheine
//         { zettel: [{ id, at, behaelter, von, auftrag, rows: [{ nr, name, menge, einzel, gesamt, einheit, hinweis? }],
//         summeMenge?, summeCent?, hinweise? }] } (die mit ? gibt es erst ab 3.12; ältere Zettel haben sie nicht).
// lieferungen: Lieferkontrolle ohne Bestellliste (ab 3.12) [{ id, sup, at, auftrag, bestellung: Historie-ID oder null,
//         zettel: wie oben }] (älteste zuerst). Zettel derselben Auftragsnummer gehören zu einer Lieferung.
// Produkte haben zusätzlich art: { tabacon: Artikelnummer, … } (Zuordnung zum Lieferschein).
// waren:  { preise: { "tabacon:207": { name, einheit, cent, at } } letzter bekannter Preis (KVP je Einheit),
//           aenderungen: [{ id, sup, nr, name, einheit, gebinde, alt, neu, at, erledigt }] }, siehe lieferschein.js.

const emptyOrder = () => ({ started: null, done: {}, na: {}, temp: [] });
// Temporäres Produkt: gilt nur für die laufende Bestellung eines Lieferanten (orders[k].temp), steht nie im Laufweg
// und verschwindet mit dem Löschen der Bestellliste. Gleiche Form wie ein Produkt, damit Listen und Haken gleich bleiben.
const tempItem = (k, id, name, n) => ({
  id: String(id), kind: 'temp', name: String(name || '').trim().slice(0, 80), photo: false, soll: null,
  sup: { [k]: true }, count: { [k]: Math.max(1, parseInt(n, 10) || 1) },
});
const GAS_PHOTO = 'gas-zaehler'; // Foto vom Gaszähler, bis der Zählerstand gespeichert ist (IndexedDB „fotos“)

function emptyState() {
  const s = {
    v: 3, route: [], orders: {}, tasks: { items: [], done: {} }, gas: { price: null, draft: '', abzug: '', prevDraft: '', seed: 0, entries: [] }, history: [],
    waren: { preise: {}, aenderungen: [] }, lieferungen: [],
    ui: { mode: 'tasks', supplier: SUPPLIERS[0].key, view: 'count', scroll: {}, lastBackup: null, newSup: null },
  };
  for (const sup of SUPPLIERS) s.orders[sup.key] = emptyOrder();
  return s;
}

function normalizeTasks(t) {
  const out = { items: [], done: {}, seed: 0 };
  if (!t || typeof t !== 'object') return out;
  out.seed = Number.isInteger(t.seed) ? t.seed : 0;
  for (const x of Array.isArray(t.items) ? t.items : []) {
    if (!x || !x.id || !x.title) continue;
    out.items.push({
      id: String(x.id),
      title: String(x.title),
      repeat: ['once', 'weekly', 'workdays', 'daily', 'interval', 'pool'].includes(x.repeat) ? x.repeat : 'once',
      date: x.date ? String(x.date) : null,
      weekday: Number.isInteger(x.weekday) ? x.weekday : null,
      shift: ['work', 'frueh', 'spaet'].includes(x.shift) ? x.shift : 'any',
      created: x.created ? String(x.created) : null,
      every: Number.isInteger(x.every) && x.every > 0 ? x.every : x.repeat === 'interval' ? 14 : null,
      endOfDay: !!x.endOfDay,
      lastDone: x.lastDone ? String(x.lastDone) : null, // nur bei „Bei Gelegenheit“ und „Regelmäßig“
      prevDone: x.prevDone ? String(x.prevDone) : null,
    });
  }
  for (const [k, ids] of Object.entries(t.done || {})) if (Array.isArray(ids) && ids.length) out.done[k] = ids.map(String);
  return out;
}

function normalizeGas(g) {
  const num = x => (typeof x === 'number' && isFinite(x) ? x : null);
  const out = { price: null, draft: '', abzug: '', prevDraft: '', seed: 0, entries: [] };
  if (!g || typeof g !== 'object') return out;
  out.price = num(g.price);
  out.draft = typeof g.draft === 'string' ? g.draft : '';
  out.abzug = typeof g.abzug === 'string' ? g.abzug : '';
  out.prevDraft = typeof g.prevDraft === 'string' ? g.prevDraft : '';
  out.seed = Number.isInteger(g.seed) ? g.seed : 0;
  for (const e of Array.isArray(g.entries) ? g.entries : []) {
    if (!e || !e.id || !/^\d{4}-\d{2}-\d{2}$/.test(e.day) || num(e.reading) === null) continue;
    out.entries.push({ id: String(e.id), day: e.day, reading: e.reading, prev: num(e.prev), price: num(e.price), liters: num(e.liters), abzug: num(e.abzug), euro: num(e.euro) });
  }
  out.entries.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  return out;
}

// Ältere Stände und Sicherungen haben keine Historie: dann ist sie leer
function normalizeHistory(h) {
  const out = [];
  for (const e of Array.isArray(h) ? h : []) {
    if (!e || typeof e !== 'object' || !SUPPLIERS.some(s => s.key === e.sup) || !Number.isFinite(e.at)) continue;
    const liste = l => {
      const items = [];
      for (const it of Array.isArray(l) ? l : []) {
        const qty = parseInt(it && it.qty, 10);
        if (!it || !it.id || !(qty > 0)) continue;
        items.push(it.temp === true ? { id: String(it.id), name: String(it.name || ''), qty, temp: true } : { id: String(it.id), name: String(it.name || ''), qty });
      }
      return items;
    };
    const entry = { id: e.id ? String(e.id) : newId(), sup: e.sup, at: e.at, started: Number.isFinite(e.started) ? e.started : null, items: liste(e.items) };
    const na = liste(e.na);
    if (na.length) entry.na = na;
    const lf = normalizeLieferung(e.lieferung);
    if (lf) entry.lieferung = lf;
    out.push(entry);
  }
  out.sort((a, b) => a.at - b.at);
  return out;
}

const centOk = n => (Number.isInteger(n) && n >= 0 ? n : null);

function normalizeLieferung(l) {
  if (!l || typeof l !== 'object' || !Array.isArray(l.zettel)) return null;
  const zettel = [];
  for (const z of l.zettel) {
    if (!z || typeof z !== 'object' || !Array.isArray(z.rows)) continue;
    const rows = z.rows.filter(r => r && r.nr).map(r => {
      const row = {
        nr: String(r.nr).slice(0, 12), name: String(r.name || ''), menge: Number.isInteger(r.menge) && r.menge > 0 ? r.menge : null,
        einzel: centOk(r.einzel), gesamt: centOk(r.gesamt), einheit: String(r.einheit || ''),
      };
      if (r.hinweis && row.menge === null) row.hinweis = String(r.hinweis).slice(0, 120);
      return row;
    });
    const out = {
      id: z.id ? String(z.id) : newId(), at: Number.isFinite(z.at) ? z.at : Date.now(),
      behaelter: Number.isInteger(z.behaelter) ? z.behaelter : null, von: Number.isInteger(z.von) ? z.von : null,
      auftrag: z.auftrag ? String(z.auftrag) : null, rows,
    };
    // Summenzeile erst ab 3.12: ältere Zettel bekommen die Felder nicht (gelten dann als „ohne Summenprüfung“)
    if ('summeMenge' in z || 'summeCent' in z) {
      out.summeMenge = Number.isInteger(z.summeMenge) && z.summeMenge >= 0 ? z.summeMenge : null;
      out.summeCent = centOk(z.summeCent);
    }
    if (Array.isArray(z.hinweise) && z.hinweise.length) out.hinweise = z.hinweise.filter(h => typeof h === 'string').slice(0, 10);
    zettel.push(out);
  }
  return { zettel };
}

// Lieferkontrolle ohne Bestellliste; ältere Stände und Sicherungen haben keine: dann leer
function normalizeLieferungen(a) {
  const out = [];
  for (const l of Array.isArray(a) ? a : []) {
    const lf = l && typeof l === 'object' ? normalizeLieferung(l) : null;
    if (!lf) continue;
    out.push({
      id: l.id ? String(l.id) : newId(), sup: SUPPLIERS.some(s => s.key === l.sup) ? l.sup : 'tabacon', at: Number.isFinite(l.at) ? l.at : Date.now(),
      auftrag: l.auftrag ? String(l.auftrag).slice(0, 20) : null, bestellung: l.bestellung ? String(l.bestellung) : null, zettel: lf.zettel,
    });
  }
  out.sort((a, b) => a.at - b.at);
  return out;
}

function normalizeWaren(w) {
  const out = { preise: {}, aenderungen: [] };
  if (!w || typeof w !== 'object') return out;
  for (const [k, p] of Object.entries(w.preise || {})) {
    if (!p || centOk(p.cent) == null) continue;
    out.preise[k] = { name: String(p.name || ''), einheit: String(p.einheit || ''), cent: p.cent, at: Number.isFinite(p.at) ? p.at : 0 };
  }
  for (const a of Array.isArray(w.aenderungen) ? w.aenderungen : []) {
    if (!a || !a.nr || centOk(a.alt) == null || centOk(a.neu) == null) continue;
    out.aenderungen.push({
      id: a.id ? String(a.id) : newId(), sup: SUPPLIERS.some(s => s.key === a.sup) ? a.sup : 'tabacon', nr: String(a.nr),
      name: String(a.name || ''), einheit: String(a.einheit || ''), gebinde: Number.isInteger(a.gebinde) ? a.gebinde : null,
      alt: a.alt, neu: a.neu, at: Number.isFinite(a.at) ? a.at : 0, erledigt: Number.isFinite(a.erledigt) ? a.erledigt : null,
    });
  }
  return out;
}

function normalizeOrder(o, route, k) {
  const order = emptyOrder();
  if (!o || typeof o !== 'object') return order;
  if (Array.isArray(o.items)) {
    // Bis Version 2.1 war die Bestellliste eine feste Kopie und die Zähler standen danach auf 0
    order.started = Number.isFinite(o.created) ? o.created : null;
    for (const it of o.items) {
      const p = route.find(e => isProduct(e) && e.id === it.id);
      if (!p || p.count[k] > 0) continue;
      p.sup[k] = true;
      p.count[k] = Math.max(0, parseInt(it.count, 10) || 0);
      if (it.done) order.done[p.id] = p.count[k];
    }
    return order;
  }
  order.started = Number.isFinite(o.started) ? o.started : null;
  for (const [id, n] of Object.entries(o.done || {})) if (Number.isInteger(n)) order.done[id] = n;
  for (const [id, v] of Object.entries(o.na || {})) if (v === true) order.na[id] = true;
  for (const t of Array.isArray(o.temp) ? o.temp : []) {
    if (t && t.id && String(t.name || '').trim()) order.temp.push(tempItem(k, t.id, t.name, t.count && t.count[k]));
  }
  return order;
}

function fixEntry(e) {
  if (e.kind === 'section') return { id: e.id, kind: 'section', name: String(e.name || ''), emoji: String(e.emoji || '').slice(0, 8) };
  const p = { id: e.id, kind: 'product', name: String(e.name || ''), photo: !!e.photo, soll: null, sup: {}, count: {}, art: {} };
  if (Number.isInteger(e.soll) && e.soll >= 0) p.soll = e.soll;
  for (const s of SUPPLIERS) {
    p.sup[s.key] = !!(e.sup && e.sup[s.key]);
    p.count[s.key] = Math.max(0, parseInt(e.count && e.count[s.key], 10) || 0);
    const nr = e.art && e.art[s.key];
    p.art[s.key] = nr ? String(nr).slice(0, 12) : '';
  }
  return p;
}

// Version 1 hatte zwei getrennte Listen. Gleichnamige Produkte werden zu einem zusammengelegt.
function migrateV1(suppliers) {
  const route = [];
  const seen = new Map();
  for (const sup of SUPPLIERS) {
    for (const old of (suppliers[sup.key] && suppliers[sup.key].products) || []) {
      const key = String(old.name).trim().toLowerCase();
      let p = seen.get(key);
      if (!p) {
        p = fixEntry({ id: old.id, kind: 'product', name: old.name, photo: old.photo });
        route.push(p);
        seen.set(key, p);
      } else if (!p.photo && old.photo) {
        p.id = old.id; // Foto des anderen Eintrags übernehmen
        p.photo = true;
      }
      p.sup[sup.key] = true;
      p.count[sup.key] = Math.max(0, parseInt(old.count, 10) || 0);
    }
  }
  return route;
}

function normalize(s) {
  s = s && typeof s === 'object' ? s : {};
  const base = emptyState();
  const out = { v: 3, route: [], orders: {}, ui: Object.assign(base.ui, s.ui) };
  if (Array.isArray(s.route)) out.route = s.route.filter(e => e && e.id).map(fixEntry);
  else if (s.suppliers) out.route = migrateV1(s.suppliers);
  for (const sup of SUPPLIERS) {
    const o = s.orders ? s.orders[sup.key] : s.suppliers && s.suppliers[sup.key] && s.suppliers[sup.key].order;
    out.orders[sup.key] = normalizeOrder(o, out.route, sup.key);
  }
  out.tasks = normalizeTasks(s.tasks);
  out.gas = normalizeGas(s.gas);
  out.history = normalizeHistory(s.history);
  out.waren = normalizeWaren(s.waren);
  out.lieferungen = normalizeLieferungen(s.lieferungen);
  if (!['order', 'gas', 'lieferung'].includes(out.ui.mode)) out.ui.mode = 'tasks';
  if (!SUPPLIERS.some(x => x.key === out.ui.supplier)) out.ui.supplier = SUPPLIERS[0].key;
  if (out.ui.view !== 'order') out.ui.view = 'count';
  if (!out.ui.scroll || typeof out.ui.scroll !== 'object') out.ui.scroll = {};
  return out;
}

function loadState() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      // Alten Stand aufheben, bevor er in den gemeinsamen Laufweg umgebaut wird
      if (s && !Array.isArray(s.route) && s.suppliers && !localStorage.getItem(STORAGE_KEY + '-v1')) {
        localStorage.setItem(STORAGE_KEY + '-v1', raw);
      }
      return normalize(s);
    }
  } catch (e) {
    console.error(e);
    // Nicht lesbarer Stand: aufheben, bevor der Start ihn mit einem leeren Stand überschreibt
    try {
      if (raw && !localStorage.getItem(STORAGE_KEY + '-defekt')) localStorage.setItem(STORAGE_KEY + '-defekt', raw);
    } catch (e2) {
      console.error(e2);
    }
  }
  return emptyState();
}

// Gibt den Fehler zurück, wenn das Speichern nicht geklappt hat (sonst null)
function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return null;
  } catch (e) {
    return e;
  }
}

function save() {
  const err = persist();
  if (err) alert('Speichern hat nicht geklappt: ' + err.message);
  return !err;
}

let state = loadState();
state.ui.mode = 'tasks'; // die App startet immer bei den Aufgaben von heute
let editing = false;
let search = '';
// Stelle im Laufweg von vor der Suche (siehe „Suche: Stelle im Laufweg merken“)
let searchAnchor = null;
// Suche beenden, ohne an die alte Stelle zurückzuspringen (z. B. beim Wechsel von Lieferant oder Ansicht)
function resetSearch() {
  search = '';
  searchAnchor = null;
}
const supName = () => SUPPLIERS.find(s => s.key === state.ui.supplier).name;
const orderItems = k => [...state.route.filter(e => isProduct(e) && e.sup[k] && e.count[k] > 0), ...state.orders[k].temp].sort(byName);
// Produkt aus dem Laufweg oder temporäres Produkt des Lieferanten
const findItem = (id, k) => state.route.find(e => e.id === id) || state.orders[k].temp.find(t => t.id === id);
const isDone = (p, k) => state.orders[k].done[p.id] === p.count[k];
const isNa = (p, k) => !!state.orders[k].na[p.id];
// Erledigt für den Fortschritt: am PC eingegeben oder als „nicht verfügbar“ markiert
const isHandled = (p, k) => isDone(p, k) || isNa(p, k);

// Was der aktuelle Lieferant beim Durchgehen sieht: seine Produkte und die Abschnitte, in denen welche stehen
function visibleRoute(k) {
  const out = [];
  let pendingSection = null;
  for (const e of state.route) {
    if (isSection(e)) pendingSection = e;
    else if (e.sup[k]) {
      if (pendingSection) out.push(pendingSection);
      pendingSection = null;
      out.push(e);
    }
  }
  return out;
}

// ---------- IndexedDB: Fotos (Schlüssel = Produkt-ID) und Wiederherstellungspunkte (Schlüssel = Zeitpunkt) ----------

let dbPromise = null;
function db() {
  if (dbPromise) return dbPromise;
  const p = dbPromise = new Promise((res, rej) => {
    let r;
    try {
      r = indexedDB.open('bestellapp-fotos', 2);
    } catch (err) {
      return rej(err); // z. B. kein IndexedDB im privaten Modus
    }
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains('fotos')) r.result.createObjectStore('fotos');
      if (!r.result.objectStoreNames.contains('punkte')) r.result.createObjectStore('punkte');
    };
    r.onsuccess = () => {
      const d = r.result;
      // Will eine neuere Workie-Version die Datenbank umbauen oder schließt der Browser die Verbindung
      // (passiert im Hintergrund), wird sie beim nächsten Zugriff einfach neu geöffnet.
      d.onversionchange = () => { d.close(); if (dbPromise === p) dbPromise = null; };
      d.onclose = () => { if (dbPromise === p) dbPromise = null; };
      res(d);
    };
    r.onerror = () => rej(r.error || new Error('Der Foto-Speicher lässt sich nicht öffnen.'));
  });
  // Fehlgeschlagenes Öffnen nicht für immer merken: der nächste Zugriff versucht es erneut
  p.catch(() => { if (dbPromise === p) dbPromise = null; });
  return p;
}

// Transaktion öffnen; war die Verbindung inzwischen geschlossen, einmal neu verbinden
async function openTx(store, mode) {
  try {
    return (await db()).transaction(store, mode);
  } catch (err) {
    if (err.name !== 'InvalidStateError') throw err;
    dbPromise = null;
    return (await db()).transaction(store, mode);
  }
}

async function writeTx(store, fn) {
  const tx = await openTx(store, 'readwrite');
  return new Promise((res, rej) => {
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error || new Error('Speichern im Foto-Speicher abgebrochen.'));
    try {
      fn(tx.objectStore(store));
    } catch (err) {
      try { tx.abort(); } catch (e) { /* schon beendet */ }
      rej(err);
    }
  });
}
const putPhoto = (id, blob) => writeTx('fotos', s => s.put(blob, id));
const deletePhoto = id => writeTx('fotos', s => s.delete(id));

async function readAll(store) {
  const tx = await openTx(store, 'readonly');
  return new Promise((res, rej) => {
    const map = new Map();
    const req = tx.objectStore(store).openCursor();
    req.onsuccess = () => {
      const c = req.result;
      if (!c) return res(map);
      map.set(c.key, c.value);
      c.continue();
    };
    req.onerror = () => rej(req.error);
    tx.onabort = () => rej(tx.error || new Error('Lesen aus dem Foto-Speicher abgebrochen.'));
  });
}
const loadAllPhotos = () => readAll('fotos');

async function readKeys(store) {
  const tx = await openTx(store, 'readonly');
  return new Promise((res, rej) => {
    const req = tx.objectStore(store).getAllKeys();
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
    tx.onabort = () => rej(tx.error || new Error('Lesen aus dem Foto-Speicher abgebrochen.'));
  });
}

const photoUrls = new Map();
function setPhotoUrl(id, blob) {
  if (photoUrls.has(id)) URL.revokeObjectURL(photoUrls.get(id));
  if (blob) photoUrls.set(id, URL.createObjectURL(blob));
  else photoUrls.delete(id);
}

// Zustand des Foto-Speichers fürs Sicherungsfenster
const storageInfo = { persisted: undefined, loaded: false, error: null, orphans: 0 };

// Ordnet die Fotos aus der IndexedDB den Produkten im Laufweg zu (Schlüssel = Produkt-ID).
// Hier wird NIE ein Foto gelöscht: Fehlt ein Produkt gerade (Produktliste unvollständig geladen, von einer zweiten
// offenen Workie-Instanz überschrieben, ältere Sicherung geladen …), bleibt sein Foto liegen und erscheint wieder,
// sobald das Produkt zurück ist. Gelöscht wird ein Produktfoto nur, wenn Kevin Foto oder Produkt selbst löscht.
// Liegt ein Foto vor, das Produkt ist aber nicht als „hat Foto“ markiert, wird die Markierung nachgetragen.
// Gibt die Zahl der nachgetragenen Markierungen zurück.
function attachPhotos(photos) {
  const products = new Map(state.route.filter(isProduct).map(p => [p.id, p]));
  let fixed = 0, orphans = 0;
  for (const [id, blob] of photos) {
    if (id === GAS_PHOTO) continue;
    const p = products.get(id);
    if (!p) { orphans++; continue; }
    if (!(blob instanceof Blob) || !blob.size) continue;
    setPhotoUrl(id, blob);
    if (!p.photo) { p.photo = true; fixed++; }
  }
  storageInfo.orphans = orphans;
  storageInfo.loaded = true;
  return fixed;
}

// Bittet den Browser, Workies Daten nicht bei Platzmangel zu löschen, und merkt sich, was er tatsächlich erlaubt.
// Ohne diese Erlaubnis darf z. B. Chrome den Speicher der Seite (samt Fotos) von selbst leeren.
async function checkPersistence() {
  const st = navigator.storage;
  if (!st || !st.persisted) {
    storageInfo.persisted = null; // Browser kann es nicht sagen
    return storageInfo.persisted;
  }
  try {
    let ok = await st.persisted();
    if (!ok && st.persist) ok = await st.persist();
    storageInfo.persisted = !!ok;
  } catch (err) {
    console.error(err);
    storageInfo.persisted = null;
  }
  return storageInfo.persisted;
}

function storageText() {
  const out = [];
  // Produkte, die als „hat Foto“ markiert sind, deren Foto aber nicht im Speicher liegt
  const missing = storageInfo.loaded ? state.route.filter(p => isProduct(p) && p.photo && !photoUrls.has(p.id)).length : 0;
  if (storageInfo.persisted === true) out.push(['', '🔒 Der Browser speichert Produkte und Fotos dauerhaft und löscht sie nicht von selbst.']);
  else if (storageInfo.persisted === false) out.push(['error', '⚠ Der Browser hat dauerhaftes Speichern nicht erlaubt. Bei wenig Speicherplatz darf er Fotos und Daten von selbst löschen. Tipp: Workie über „Zum Startbildschirm hinzufügen“ installieren und regelmäßig eine Sicherung speichern.']);
  else if (storageInfo.persisted === null) out.push(['', 'Dieser Browser kann nicht bestätigen, ob er die Daten dauerhaft aufhebt. Speichere regelmäßig eine Sicherung.']);
  if (storageInfo.error) out.push(['error', `Fotos konnten nicht geladen werden (${storageInfo.error}). Es wurde nichts gelöscht. Schließe Workie und öffne es neu.`]);
  if (missing) out.push(['error', `${missing} ${missing === 1 ? 'Produkt hat' : 'Produkte haben'} kein gespeichertes Foto mehr. Mit „Nur Produktbilder wiederherstellen“ holst du sie aus einer Sicherung zurück.`]);
  if (storageInfo.orphans) out.push(['', `${storageInfo.orphans} ${storageInfo.orphans === 1 ? 'Foto gehört' : 'Fotos gehören'} gerade zu keinem Produkt und ${storageInfo.orphans === 1 ? 'wird' : 'werden'} sicherheitshalber aufgehoben.`]);
  return out.map(([cls, t]) => `<p class="hint${cls ? ' ' + cls : ''}">${esc(t)}</p>`).join('');
}

async function shrinkImage(file, max = PHOTO_MAX) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('Bild konnte nicht gelesen werden'));
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * scale);
    c.height = Math.round(img.naturalHeight * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(res => c.toBlob(res, 'image/jpeg', 0.8));
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Ohne Foto: Anfangsbuchstabe auf einer Farbe, die sich aus dem Namen ergibt
const hue = s => [...s].reduce((h, c) => (h * 31 + c.codePointAt(0)) % 360, 7);
function thumb(p) {
  const url = p.photo && photoUrls.get(p.id);
  if (url) return `<span class="thumb"><img src="${url}" alt=""></span>`;
  const letter = esc((p.name || '?').trim().charAt(0).toUpperCase());
  return `<span class="thumb letter" style="--h:${hue(p.name)}">${letter}</span>`;
}

// ---------- Kopfzeile, Scrollposition, Abschnitts-Knöpfe ----------

// Die Titelzeile scrollt weg, der Rest der Kopfzeile bleibt stehen (--head = stehender Teil).
// In „Durchgehen“ steht das Suchfeld direkt darunter ebenfalls fest (style.css: .search ist sticky mit top: --head,
// --search-h = seine Höhe). Gescrollt wird immer das ganze Dokument (window), es gibt keinen eigenen Scroll-Container.
const header = $('.top');
const headHeight = () => header.offsetHeight - $('#titleRow').offsetHeight;
const searchBox = () => main.querySelector('.search');
function syncHead() {
  const root = document.documentElement.style;
  const box = searchBox();
  root.setProperty('--title-h', $('#titleRow').offsetHeight + 'px');
  root.setProperty('--head', headHeight() + 'px');
  root.setProperty('--search-h', (box ? box.offsetHeight : 0) + 'px');
}
new ResizeObserver(syncHead).observe(header);

// Unterkante von allem, was oben fest steht: Kopfzeile und – sobald es oben angekommen ist – das Suchfeld
function stickyBottom() {
  const box = searchBox();
  return Math.max(header.getBoundingClientRect().bottom, box ? box.getBoundingClientRect().bottom : 0);
}

const scrollKey = () => (state.ui.mode !== 'order' ? state.ui.mode : state.ui.supplier + ':' + state.ui.view);
let scrollTimer;
let chipFrame = 0;
addEventListener('scroll', () => {
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(() => {
    rememberScroll();
    save();
  }, 250);
  if (!chipFrame) chipFrame = requestAnimationFrame(() => { chipFrame = 0; markChip(); updateScrubber(); });
}, { passive: true });

function rememberScroll() {
  clearTimeout(scrollTimer);
  // Während einer Suche gilt weiter die Stelle von vor der Suche, nicht die in der kurzen Trefferliste
  if (searchAnchor && searchAnchor.key === scrollKey()) state.ui.scroll[searchAnchor.key] = searchAnchor.y;
  else state.ui.scroll[scrollKey()] = Math.round(scrollY);
}

// ---------- Suche: Stelle im Laufweg merken ----------
// Beim ersten Buchstaben merkt sich Workie, welcher Eintrag gerade direkt unter dem Suchfeld steht (Produkt- bzw.
// Abschnitts-ID und sein Abstand zum oberen Bildschirmrand). Wird die Suche ganz geleert, steht genau dieser Eintrag
// wieder an derselben Stelle – auch wenn sich Kopfzeile oder Liste inzwischen in der Höhe verändert haben. Den
// Suchbegriff ändern, mehrmals suchen oder in den Treffern scrollen ändert die gemerkte Stelle nicht.
// Es gibt dafür keine eigene Scroll-Speicherung: der Anker sorgt nur dafür, dass rememberScroll() während der Suche
// weiter den alten Wert in state.ui.scroll schreibt.

function takeSearchAnchor() {
  const limit = stickyBottom();
  const rows = [...main.querySelectorAll('#list > li')];
  const el = rows.find(li => li.getBoundingClientRect().bottom > limit) || rows[0];
  const id = el ? el.dataset.id || (el.id.startsWith('sec-') ? el.id.slice(4) : '') : '';
  searchAnchor = { key: scrollKey(), y: Math.round(scrollY), id: id || null, top: id ? el.getBoundingClientRect().top : 0 };
  state.ui.scroll[searchAnchor.key] = searchAnchor.y;
}

function anchorRow(id) {
  for (const li of main.querySelectorAll('#list > li')) if (li.dataset.id === id || li.id === 'sec-' + id) return li;
  return null;
}

function restoreSearchAnchor() {
  const a = searchAnchor;
  searchAnchor = null;
  if (!a || a.key !== scrollKey()) return;
  scrollTo(0, a.y); // Rückfall, falls es den Eintrag nicht mehr gibt
  const el = a.id && anchorRow(a.id);
  if (el) scrollBy(0, Math.round(el.getBoundingClientRect().top - a.top));
  rememberScroll();
  markChip();
  updateScrubber();
}

// Während der Suche bleibt das Suchfeld, wo es ist, und die Treffer beginnen direkt darunter. Steht das Feld schon
// oben fest, wird die Seite genau so weit zurückgesetzt, dass es oben fest bleibt – das Feld selbst bewegt sich dabei
// nicht. Nur wenn die Seite dafür tatsächlich zu weit unten steht, wird gescrollt (also höchstens einmal je Suche,
// nicht bei jedem Tastendruck), damit es nicht mit dem „Eingabefeld sichtbar halten“ des Browsers bei offener
// Bildschirmtastatur kollidiert.
function keepSearchInPlace() {
  const box = searchBox();
  const before = box && box.previousElementSibling;
  if (!before) return;
  // Lage im Dokument, unabhängig von der Einblend-Animation (main.enter verschiebt main kurz per transform):
  // Abstand innerhalb von main aus den Rechtecken (beide gleich verschoben) plus Lage von main ohne transform.
  const inMain = before.getBoundingClientRect().bottom - main.getBoundingClientRect().top;
  const stuckAt = Math.round(main.offsetTop + inMain - headHeight());
  if (scrollY > stuckAt) scrollTo(0, stuckAt);
}

function renderChips() {
  const chips = $('#secChips');
  const route = editing ? state.route : visibleRoute(state.ui.supplier);
  const sections = state.ui.mode === 'order' && state.ui.view === 'count' && !search ? route.filter(isSection) : [];
  chips.hidden = !sections.length;
  chips.innerHTML = sections.map(s => `<button data-sec="${s.id}">${s.emoji ? esc(s.emoji) + ' ' : ''}${esc(s.name)}</button>`).join('');
  markChip();
}

// Hebt den Abschnitt hervor, in dem man gerade ist
function markChip() {
  const chips = $('#secChips');
  if (chips.hidden) return;
  let active = null;
  const limit = stickyBottom() + 30;
  for (const el of main.querySelectorAll('[id^="sec-"]')) {
    if (el.getBoundingClientRect().top <= limit) active = el.id.slice(4);
    else break;
  }
  for (const b of chips.children) {
    const on = b.dataset.sec === active;
    if (on === b.classList.contains('on')) continue;
    b.classList.toggle('on', on);
    if (on) chips.scrollLeft = b.offsetLeft - (chips.clientWidth - b.offsetWidth) / 2;
  }
}

$('#secChips').addEventListener('click', e => {
  const b = e.target.closest('[data-sec]');
  const target = b && document.getElementById('sec-' + b.dataset.sec);
  if (target) target.scrollIntoView({ block: 'start' });
});

// ---------- Scroll-Leiste am rechten Rand (Bestellung) ----------
// Den Griff hoch- und runterziehen (oder irgendwo auf die Leiste tippen) springt durch die ganze Liste.
// Beim Ziehen zeigt eine Blase, in welchem Abschnitt bzw. bei welchem Buchstaben man gerade ist.
const scrubber = $('#scrubber');
const scrubThumb = scrubber.querySelector('.scrub-thumb');
const scrubBubble = scrubber.querySelector('.scrub-bubble');
let scrubbing = false;

// Die Leiste beginnt unter Kopfzeile und Suchfeld (dort, wo das Suchfeld oben fest steht), damit sie das Feld nicht
// überdeckt. Bewusst die feste Höhe des Suchfelds statt seiner aktuellen Lage: sonst wandert die Leiste beim Ziehen mit.
function scrubTrack() {
  const box = searchBox();
  const top = header.getBoundingClientRect().bottom + (box ? box.offsetHeight : 0) + 8;
  const bottom = $('#modeNav').getBoundingClientRect().top - 8;
  return { top, height: Math.max(0, bottom - top) };
}

function updateScrubber() {
  const max = document.documentElement.scrollHeight - innerHeight;
  // Nur bei langen Listen (mehr als zwei Bildschirmhöhen zum Scrollen), nicht in der kurzen Trefferliste einer Suche
  const show = state.ui.mode === 'order' && !search.trim() && max > innerHeight * 2;
  document.body.classList.toggle('has-scrubber', show);
  scrubber.hidden = !show;
  if (!show) return;
  const { top, height } = scrubTrack();
  scrubber.style.top = top + 'px';
  scrubber.style.height = height + 'px';
  const free = height - scrubThumb.offsetHeight;
  const y = free * Math.min(1, Math.max(0, scrollY / max));
  scrubThumb.style.transform = `translateY(${y}px)`;
  scrubBubble.style.transform = `translateY(${y}px)`;
}

// Was steht gerade oben in der Liste? Im Laufweg der Abschnitt, in der Bestellliste der Anfangsbuchstabe.
function scrubLabel() {
  const limit = stickyBottom() + 20;
  let section = null;
  for (const el of main.querySelectorAll('[id^="sec-"]')) {
    if (el.getBoundingClientRect().top <= limit) section = el;
    else break;
  }
  if (section) return section.textContent.trim();
  for (const el of main.querySelectorAll('.list .name')) {
    if (el.getBoundingClientRect().bottom > limit) return (sortName(el.firstChild ? el.firstChild.textContent : '') || el.textContent.trim()).charAt(0).toUpperCase();
  }
  return '';
}

function scrubTo(clientY) {
  const { top, height } = scrubTrack();
  const th = scrubThumb.offsetHeight;
  const f = Math.min(1, Math.max(0, (clientY - top - th / 2) / Math.max(1, height - th)));
  scrollTo(0, Math.round(f * (document.documentElement.scrollHeight - innerHeight)));
  updateScrubber();
  markChip();
  const label = scrubLabel();
  scrubBubble.textContent = label;
  scrubBubble.hidden = !label;
}

scrubber.addEventListener('pointerdown', e => {
  scrubbing = true;
  try { scrubber.setPointerCapture(e.pointerId); } catch {} // (klappt nicht bei nachgestellten Test-Ereignissen)
  scrubber.classList.add('active');
  buzz();
  scrubTo(e.clientY);
  e.preventDefault();
});
scrubber.addEventListener('pointermove', e => {
  if (scrubbing) scrubTo(e.clientY);
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  scrubber.addEventListener(type, () => {
    if (!scrubbing) return;
    scrubbing = false;
    scrubber.classList.remove('active');
    scrubBubble.hidden = true;
    rememberScroll();
    save();
  });
}
addEventListener('resize', updateScrubber);

// ---------- Anzeige ----------

function render() {
  const tasks = state.ui.mode === 'tasks';
  const gas = state.ui.mode === 'gas';
  const lk = state.ui.mode === 'lieferung';
  document.body.dataset.mode = state.ui.mode;
  document.body.dataset.sup = state.ui.supplier;
  for (const b of document.querySelectorAll('[data-mode-tab]')) b.setAttribute('aria-current', b.dataset.modeTab === state.ui.mode ? 'page' : 'false');
  $('#appTitle').textContent = tasks ? 'Aufgaben' : gas ? 'ProGas' : lk ? 'Lieferkontrolle' : 'Bestellung';
  document.querySelector('meta[name=theme-color]').content = tasks ? TASKS_COLOR : gas ? GAS_COLOR : lk ? LK_COLOR : SUPPLIERS.find(s => s.key === state.ui.supplier).color;
  main.classList.remove('enter');
  void main.offsetWidth; // Einblend-Animation neu starten
  main.classList.add('enter');
  if (tasks || gas || lk) {
    renderChips();
    if (tasks) renderTasks();
    else if (lk) renderLieferkontrolle();
    else renderGas();
    syncHead();
    scrollTo(0, 0);
    updateScrubber();
    return;
  }
  updateTaskBadge();
  for (const b of document.querySelectorAll('[data-sup-tab]')) b.setAttribute('aria-selected', b.dataset.supTab === state.ui.supplier);
  for (const b of document.querySelectorAll('[data-view-tab]')) b.setAttribute('aria-selected', b.dataset.viewTab === state.ui.view);
  if (state.ui.view === 'order') renderOrder();
  else renderCount();
  syncHead();
  // Läuft gerade eine Suche (z. B. nach dem Speichern eines Produkts), bleibt die Trefferliste unter dem Suchfeld
  // stehen; sonst zurück an die gemerkte Stelle
  if (searchAnchor && search.trim()) keepSearchInPlace();
  else scrollTo(0, state.ui.scroll[scrollKey()] || 0);
  markChip();
  updateScrubber();
}

function updateBadges() {
  const k = state.ui.supplier;
  const items = orderItems(k);
  $('#badgeCount').textContent = items.length || '';
  $('#badgeOrder').textContent = items.filter(p => !isHandled(p, k)).length || '';
}

function countSummary() {
  const k = state.ui.supplier;
  const products = state.route.filter(e => isProduct(e) && e.sup[k]);
  return `${products.length} Produkte · <b>${orderItems(k).length}</b> ausgewählt`;
}

function backupNotice() {
  if (!state.route.some(isProduct)) return '';
  const last = state.ui.lastBackup;
  const days = last ? Math.floor((Date.now() - last) / 864e5) : null;
  if (days !== null && days < BACKUP_DAYS) return '';
  return `<div class="notice"><span>${days === null ? 'Noch keine Sicherung gespeichert.' : `Letzte Sicherung vor ${days} Tagen.`}</span>
    <button class="btn small" data-act="backup">Jetzt sichern</button></div>`;
}

function renderCount() {
  const k = state.ui.supplier;
  updateBadges();
  if (!state.route.length) {
    main.innerHTML = `<div class="empty">
      <div class="empty-icon">🛒</div>
      <p>Es sind noch keine Produkte angelegt.</p>
      <p>Leg sie in der Reihenfolge an, in der du durch den Laden läufst. Bei jedem Produkt wählst du, bei welchem Lieferanten es bestellt wird.</p>
      <button class="btn primary big" data-act="add">+ Erstes Produkt anlegen</button>
      <button class="btn big" data-act="add-section">+ Mit einem Abschnitt beginnen</button></div>`;
    renderChips();
    return;
  }
  if (!editing && !state.route.some(e => isProduct(e) && e.sup[k])) {
    main.innerHTML = `<div class="empty">
      <div class="empty-icon">📦</div>
      <p>Bei <b>${esc(supName())}</b> ist noch kein Produkt dabei.</p>
      <p>Tippe auf „Bearbeiten“, öffne ein Produkt und setze den Haken bei ${esc(supName())}.</p>
      <button class="btn primary big" data-act="toggle-edit">✎ Bearbeiten</button></div>`;
    renderChips();
    return;
  }
  main.innerHTML = `${backupNotice()}
    <div class="bar">
      <div class="bar-text" id="countText">${editing ? 'Laufweg für alle Lieferanten. Tippe einen Eintrag an, um ihn zu ändern.' : countSummary()}</div>
      <button class="btn small${editing ? ' primary' : ''}" data-act="toggle-edit">${editing ? 'Fertig' : '✎ Bearbeiten'}</button>
    </div>
    <div class="search">
      <input id="search" placeholder="Produkt suchen" value="${esc(search)}" autocomplete="off" enterkeyhint="search">
      <button class="clear" data-act="clear-search" aria-label="Suche leeren"${search ? '' : ' hidden'}>×</button>
    </div>
    <ul class="list" id="list"></ul>
    ${editing
      ? '<div class="add-btns"><button class="btn big" data-act="add">+ Produkt</button><button class="btn big" data-act="add-section">+ Abschnitt</button></div>'
      : '<button class="btn big ghost add-temp" data-act="add-temp">+ Temporäres Produkt</button><button class="btn primary big confirm" data-act="to-order">Zur Bestellliste →</button>'}`;
  renderList();
}

function renderList() {
  const k = state.ui.supplier;
  const route = editing ? state.route : visibleRoute(k);
  const q = search.trim().toLowerCase();
  const items = q ? route.filter(e => isProduct(e) && e.name.toLowerCase().includes(q)) : route;
  // Temporäre Produkte stehen ganz unten, beim Bearbeiten des Laufwegs nicht
  const temps = editing ? [] : state.orders[k].temp.filter(t => !q || t.name.toLowerCase().includes(q));
  const pos = new Map(state.route.map((e, i) => [e, i]));
  $('#list').innerHTML = items.length || temps.length
    ? items.map(e => editing ? editRow(e, pos.get(e), state.route.length) : isSection(e) ? sectionHeading(e) : countRow(e, k)).join('')
      + (temps.length ? '<li class="sec temp-sec">Nur für diese Bestellung</li>' + temps.map(t => countRow(t, k)).join('') : '')
    : '<li class="none">Nichts gefunden.</li>';
  // Bei wenigen Treffern Platz lassen, damit das Suchfeld oben fest stehen bleiben kann (style.css: .list.searching)
  $('#list').classList.toggle('searching', !!q);
  main.querySelector('[data-act=clear-search]').hidden = !search;
  renderChips();
  syncHead(); // die Sprungknöpfe kommen und gehen mit der Suche, die Kopfzeile ändert dabei ihre Höhe
  updateScrubber();
}

const sectionHeading = s => `<li class="sec" id="sec-${s.id}">${sectionLabel(s)}</li>`;

function countRow(p, k) {
  const pills = (p.kind === 'temp' ? '<small class="soll">temporär</small>' : '')
    + (p.soll !== null ? `<small class="soll">Soll ${p.soll}</small>` : '')
    + (p.count[k] && isDone(p, k) ? '<small class="entered">✓ eingegeben</small>' : '');
  return `
  <li class="row${p.count[k] ? ' on' : ''}" data-id="${p.id}">
    ${thumb(p)}<span class="name">${esc(p.name)}${pills ? `<span class="pills">${pills}</span>` : ''}</span>
    <span class="stepper">
      <button class="step" data-act="minus" aria-label="1 weniger"${p.count[k] ? '' : ' disabled'}>−1</button>
      <output class="count">${p.count[k]}</output>
      <button class="step plus" data-act="plus" aria-label="1 mehr">+1</button>
    </span>
  </li>`;
}

function editRow(e, i, n) {
  const tools = `
    <button class="step" data-act="up" aria-label="nach oben"${i ? '' : ' disabled'}>▲</button>
    <button class="step" data-act="down" aria-label="nach unten"${i < n - 1 ? '' : ' disabled'}>▼</button>
    <button class="step del" data-act="delete" aria-label="löschen">${TRASH}</button>`;
  if (isSection(e)) {
    return `<li class="row edit section" id="sec-${e.id}" data-id="${e.id}">
      <span class="pos">${i + 1}</span><button class="rowbtn" data-act="open"><span class="name">${sectionLabel(e)}</span></button>${tools}</li>`;
  }
  const tags = SUPPLIERS.filter(s => e.sup[s.key]).map(s => `<span class="tag tag-${s.key}">${esc(s.name)}</span>`).join('');
  const soll = e.soll !== null ? `<span>Soll ${e.soll}</span>` : '';
  return `<li class="row edit" data-id="${e.id}">
    <span class="pos">${i + 1}</span>
    <button class="rowbtn" data-act="open">${thumb(e)}<span class="name">${esc(e.name)}<small class="meta">${soll}${tags}</small></span></button>${tools}</li>`;
}

function renderOrder() {
  const k = state.ui.supplier;
  const o = state.orders[k];
  const items = orderItems(k);
  updateBadges();
  renderChips();
  if (!items.length) {
    main.innerHTML = `<div class="empty">
      <div class="empty-icon">📝</div>
      <p>Die Bestellliste für <b>${esc(supName())}</b> ist leer.</p>
      <p>Tippe unter „Durchgehen“ bei den Produkten auf +1. Sie erscheinen dann hier automatisch, alphabetisch sortiert.</p>
      ${historyButton()}</div>`;
    return;
  }
  main.innerHTML = `
    <div class="bar">
      <div class="bar-text">${o.started ? `Begonnen ${orderDate(o.started)}<br>` : ''}<span id="doneText"></span></div>
      <button class="btn small" data-act="share">Teilen</button>
    </div>
    <div class="progress"><span id="doneBar"></span></div>
    <ul class="list">${items.map(p => orderRow(p, k)).join('')}</ul>
    <p class="alldone" id="allDone" hidden>Alles eingegeben ✓</p>
    <button class="btn big ghost" data-act="clear-order">Bestellliste löschen</button>
    ${historyButton()}`;
  updateOrderProgress();
}

// Erst sichtbar, wenn überhaupt schon eine Bestellung gespeichert wurde
function historyButton() {
  if (!state.history.length) return '';
  const n = state.history.filter(e => e.sup === state.ui.supplier).length;
  return `<button class="btn big ghost" data-act="history">Frühere Bestellungen${n ? ` (${n})` : ''}</button>` + lieferButtons();
}

function orderRow(p, k) {
  const checked = state.orders[k].done[p.id];
  const na = isNa(p, k);
  const done = !na && checked === p.count[k];
  const changed = !na && checked !== undefined && !done;
  return `
    <li class="orow-wrap"><button class="orow${done ? ' done' : ''}${na ? ' na' : ''}" role="checkbox" aria-checked="${done}" data-act="check" data-id="${p.id}">
      <span class="qty">${p.count[k]}×</span>
      <span class="name">${esc(p.name)}${p.kind === 'temp' ? '<small class="na-text">temporär, nur diese Bestellung</small>' : ''}${changed ? `<small class="changed">geändert, vorher ${checked}×</small>` : ''}${na ? '<small class="na-text">nicht verfügbar – kommt nicht in den Bestellverlauf</small>' : ''}</span>
      <span class="box"></span>
    </button><button class="na-btn${na ? ' on' : ''}" data-act="na" data-id="${p.id}" aria-pressed="${na}" title="Nicht verfügbar" aria-label="${esc(p.name)}: nicht verfügbar">${na ? '↩' : '⛔'}</button></li>`;
}

const orderDate = ts => new Date(ts).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

function updateOrderProgress() {
  const k = state.ui.supplier;
  const items = orderItems(k);
  const done = items.filter(p => isHandled(p, k)).length;
  $('#doneText').innerHTML = `<b>${done}</b> von ${items.length} eingegeben`;
  $('#doneBar').style.width = (items.length ? 100 * done / items.length : 0) + '%';
  $('#allDone').hidden = done < items.length;
  updateBadges();
}

// ---------- Aktionen ----------

function changeCount(id, delta, li) {
  const k = state.ui.supplier;
  const p = findItem(id, k);
  if (!p) return;
  if (p.kind === 'temp' && p.count[k] + delta < 1) return removeTemp(p);
  p.count[k] = Math.max(0, p.count[k] + delta);
  const o = state.orders[k];
  if (!p.count[k]) { delete o.done[p.id]; delete o.na[p.id]; }
  if (delta > 0 && !o.started) o.started = Date.now();
  if (!orderItems(k).length) state.orders[k] = emptyOrder();
  save();
  buzz();
  li.outerHTML = countRow(p, k);
  main.querySelector(`[data-id="${id}"] .count`).classList.add('pop');
  $('#countText').innerHTML = countSummary();
  updateBadges();
}

// ---------- Temporäre Produkte ----------

const tempDlg = $('#tempDlg');

function openTemp() {
  $('#tempTitle').textContent = `Temporäres Produkt (${supName()})`;
  $('#tempName').value = '';
  $('#tempHint').hidden = true;
  tempDlg.returnValue = '';
  tempDlg.showModal();
  $('#tempName').focus();
}

// Ohne Namen bleibt das Fenster offen
$('#tempAdd').addEventListener('click', e => {
  if ($('#tempName').value.trim()) return;
  e.preventDefault();
  $('#tempHint').hidden = false;
  $('#tempName').focus();
});
// Enter im Namensfeld heißt „Hinzufügen“ (sonst würde der erste Knopf, „Abbrechen“, auslösen)
$('#tempName').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  $('#tempAdd').click();
});
tempDlg.addEventListener('close', () => {
  if (tempDlg.returnValue === 'add') addTemp($('#tempName').value);
});

function addTemp(name) {
  const k = state.ui.supplier;
  const o = state.orders[k];
  const t = tempItem(k, newId(), name, 1);
  o.temp.push(t);
  if (!o.started) o.started = Date.now();
  if (!save()) { o.temp.pop(); return; }
  buzz();
  resetSearch();
  renderCount();
  const li = main.querySelector(`[data-id="${t.id}"]`);
  if (li) { li.scrollIntoView({ block: 'center' }); li.classList.add('moved'); }
}

// −1 bei Menge 1: temporäres Produkt nach Rückfrage ganz aus der Bestellung nehmen
async function removeTemp(p) {
  const k = state.ui.supplier;
  if (!await ask({ title: 'Temporäres Produkt entfernen?', text: `„${p.name}“ wird aus dieser Bestellung entfernt.`, yes: 'Entfernen', no: 'Behalten', danger: true })) return;
  const o = state.orders[k];
  o.temp = o.temp.filter(t => t !== p);
  delete o.done[p.id];
  delete o.na[p.id];
  if (!orderItems(k).length) state.orders[k] = emptyOrder();
  save();
  render();
}

function move(id, delta) {
  const route = state.route;
  const i = route.findIndex(e => e.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= route.length) return;
  [route[i], route[j]] = [route[j], route[i]];
  save();
  renderCount();
  main.querySelector(`[data-id="${id}"]`).classList.add('moved');
}

async function goToOrder() {
  if (!orderItems(state.ui.supplier).length) {
    await ask({ title: 'Noch nichts ausgewählt', text: 'Tippe bei den Produkten, die bestellt werden sollen, auf +1.', yes: 'OK', no: null });
    return;
  }
  rememberScroll();
  state.ui.view = 'order';
  resetSearch();
  save();
  render();
}

function toggleDone(id, btn) {
  const k = state.ui.supplier;
  const p = findItem(id, k);
  if (!p) return;
  const done = !isDone(p, k);
  delete state.orders[k].na[id];
  if (done) state.orders[k].done[id] = p.count[k];
  else delete state.orders[k].done[id];
  save();
  buzz();
  btn.parentElement.outerHTML = orderRow(p, k);
  if (done) main.querySelector(`[data-id="${id}"]`).classList.add('just');
  updateOrderProgress();
  if (done && orderItems(k).every(x => isHandled(x, k))) confetti();
}

// „Nicht verfügbar“: bleibt sichtbar, zählt als erledigt, kommt aber nicht in den Bestellverlauf
function toggleNa(id, btn) {
  const k = state.ui.supplier;
  const p = findItem(id, k);
  if (!p) return;
  const o = state.orders[k];
  if (o.na[id]) delete o.na[id];
  else { o.na[id] = true; delete o.done[id]; }
  save();
  buzz();
  btn.parentElement.outerHTML = orderRow(p, k);
  updateOrderProgress();
}

function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas');
  c.className = 'confetti';
  const dpr = devicePixelRatio || 1;
  const w = innerWidth, h = innerHeight;
  c.width = w * dpr;
  c.height = h * dpr;
  document.body.appendChild(c);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  const colors = [getComputedStyle(document.body).getPropertyValue('--accent').trim(), '#ffd43b', '#51cf66', '#4dabf7', '#f783ac', '#ff922b'];
  const parts = Array.from({ length: 150 }, () => ({
    x: w / 2 + (Math.random() - 0.5) * 100,
    y: h * 0.7,
    vx: (Math.random() - 0.5) * 14,
    vy: -Math.random() * 15 - 7,
    w: 6 + Math.random() * 6,
    h: 9 + Math.random() * 8,
    r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.35,
    color: colors[Math.floor(Math.random() * colors.length)],
  }));
  const start = performance.now();
  requestAnimationFrame(function frame(t) {
    g.clearRect(0, 0, w, h);
    for (const p of parts) {
      p.vy += 0.38;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.r);
      g.fillStyle = p.color;
      g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      g.restore();
    }
    if (t - start < 3200) requestAnimationFrame(frame);
    else c.remove();
  });
}

// Eintrag für die Historie; temporäre Produkte behalten ihr Kennzeichen, damit der Verlauf „temporär“ zeigt
const histItem = (p, k) => (p.kind === 'temp' ? { id: p.id, name: p.name, qty: p.count[k], temp: true } : { id: p.id, name: p.name, qty: p.count[k] });

// Speichert die jetzige Bestellung des Lieferanten in der Historie. Klappt das Speichern nicht,
// wird der Eintrag zurückgenommen und die Bestellliste bleibt stehen.
function addToHistory(k) {
  const entry = {
    id: newId(),
    sup: k,
    at: Date.now(),
    started: state.orders[k].started,
    items: orderItems(k).filter(p => !isNa(p, k)).map(p => histItem(p, k)),
    na: orderItems(k).filter(p => isNa(p, k)).map(p => histItem(p, k)),
  };
  state.history.push(entry);
  const err = persist();
  if (!err) return true;
  state.history.pop();
  alert(`Die Bestellung konnte nicht gespeichert werden (${err.message}). Die Bestellliste bleibt deshalb unverändert stehen.`);
  return false;
}

// Fenster mit drei Knöpfen: „save“, „discard“ oder '' (Abbrechen, auch Zurück-Taste)
function chooseClear() {
  const d = $('#clearDlg');
  const n = orderItems(state.ui.supplier).length;
  $('#clearTitle').textContent = `Bestellliste ${supName()} löschen`;
  $('#clearText').textContent = `${n === 1 ? '1 Produkt steht' : n + ' Produkte stehen'} in der Liste. Ist die Bestellung abgeschickt, speichere sie unter „Frühere Bestellungen“. Danach gehen alle Zähler für ${supName()} auf 0.`;
  d.returnValue = '';
  return new Promise(res => {
    d.addEventListener('close', () => res(d.returnValue), { once: true });
    d.showModal();
  });
}

async function clearOrder() {
  const k = state.ui.supplier;
  const choice = await chooseClear();
  if (choice === 'save') {
    if (!addToHistory(k)) return;
  } else if (choice === 'discard') {
    if (!await ask({
      title: 'Bestellliste löschen?',
      text: `Alle Zähler für ${supName()} gehen auf 0 und die Haken verschwinden. Die Bestellung wird nicht unter „Frühere Bestellungen“ gespeichert.`,
      yes: 'Verwerfen',
      no: 'Abbrechen',
      danger: true,
    })) return;
  } else return;
  for (const e of state.route) if (isProduct(e)) e.count[k] = 0;
  state.orders[k] = emptyOrder();
  state.ui.scroll[k + ':count'] = 0;
  state.ui.scroll[k + ':order'] = 0;
  state.ui.view = 'count';
  save();
  render();
}

async function shareOrder() {
  const k = state.ui.supplier;
  const o = state.orders[k];
  const title = `Bestellung ${supName()}`;
  const text = title + (o.started ? ` (${orderDate(o.started)})` : '') + '\n'
    + orderItems(k).filter(p => !isNa(p, k)).map(p => `${p.count[k]}× ${p.name}`).join('\n');
  if (navigator.share) {
    try {
      await navigator.share({ title, text });
      return;
    } catch (err) {
      if (err.name === 'AbortError') return; // Teilen-Fenster wurde geschlossen
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    await ask({ title: 'Kopiert', text: 'Die Liste ist in der Zwischenablage. Du kannst sie jetzt z. B. in WhatsApp einfügen.', yes: 'OK', no: null });
  } catch {
    alert(text);
  }
}

// ---------- Frühere Bestellungen ----------
// Nur zum Nachsehen, getrennt nach Lieferant; die neueste steht oben.

const histDlg = $('#histDlg');
let histSup = SUPPLIERS[0].key;

function renderHistory() {
  const sup = SUPPLIERS.find(s => s.key === histSup);
  $('#histTabs').innerHTML = SUPPLIERS.map(s => `<button type="button" role="tab" data-hsup="${s.key}" aria-selected="${s.key === histSup}">${esc(s.name)}</button>`).join('');
  const list = state.history.filter(e => e.sup === histSup).reverse();
  $('#histList').innerHTML = list.length
    ? list.map(e => `<section class="hist" data-hist="${esc(e.id)}">
        <h3>${fmtDateTime(e.at)}</h3>
        <p class="hint">${e.items.length === 1 ? '1 Produkt' : e.items.length + ' Produkte'}</p>
        <ul>${e.items.map(it => `<li><span class="qty">${it.qty}×</span><span class="name">${esc(it.name)}${it.temp ? ' <small class="soll">temporär</small>' : ''}</span></li>`).join('')}</ul>
        ${e.na ? `<p class="hint">Nicht verfügbar: ${e.na.map(it => esc(it.name) + (it.temp ? ' (temporär)' : '')).join(', ')}</p>` : ''}
        <div class="hist-btns">
          ${e.sup === LS_SUP ? `<button type="button" class="btn small" data-ls-open="${esc(e.id)}">📦 Lieferung prüfen${e.lieferung && e.lieferung.zettel.length ? ` (${e.lieferung.zettel.length} Zettel)` : ''}</button>` : ''}
          <button type="button" class="btn small ghost" data-hist-del="${esc(e.id)}">🗑 Löschen</button>
        </div>
      </section>`).join('')
    : `<p class="hint">Für ${esc(sup.name)} ist noch keine Bestellung gespeichert. Wähle beim Löschen der Bestellliste „Als abgeschickt speichern“.</p>`;
}

function openHistory() {
  histSup = state.ui.supplier;
  renderHistory();
  histDlg.showModal();
  histDlg.scrollTop = 0;
}

$('#histList').addEventListener('click', e => {
  const del = e.target.closest('[data-hist-del]');
  if (del) return deleteHistory(del.dataset.histDel);
  const b = e.target.closest('[data-ls-open]');
  if (!b) return;
  histDlg.close();
  openLieferung(b.dataset.lsOpen);
});

// Einzelne gespeicherte Bestellung löschen (z. B. ein Test). Produkte und aktuelle Bestellliste bleiben unverändert.
async function deleteHistory(id) {
  const e = state.history.find(x => x.id === id);
  if (!e) return;
  const n = e.items.length;
  const sup = SUPPLIERS.find(s => s.key === e.sup).name;
  const zettel = e.lieferung && e.lieferung.zettel.length ? ' Die dazu gelesenen Lieferscheine werden mit gelöscht.' : '';
  if (!await ask({
    title: 'Bestellung löschen?',
    text: `Die ${sup}-Bestellung vom ${fmtDateTime(e.at)} (${n === 1 ? '1 Produkt' : n + ' Produkte'}) wird aus „Frühere Bestellungen“ gelöscht.${zettel} Deine Produkte und die aktuelle Bestellliste bleiben, wie sie sind.`,
    yes: 'Löschen',
    no: 'Abbrechen',
    danger: true,
  })) return;
  const i = state.history.indexOf(e);
  state.history.splice(i, 1);
  if (!save()) { state.history.splice(i, 0, e); return; }
  renderHistory();
  render(); // Knopf „Frühere Bestellungen (n)“ aktualisieren
}

$('#histTabs').addEventListener('click', e => {
  const b = e.target.closest('[data-hsup]');
  if (!b) return;
  histSup = b.dataset.hsup;
  renderHistory();
});

main.addEventListener('click', e => {
  const btn = e.target.closest('[data-act]');
  if (!btn || btn.disabled) return;
  const li = btn.closest('[data-id]');
  const id = li && li.dataset.id;
  switch (btn.dataset.act) {
    case 'plus': return changeCount(id, 1, li);
    case 'minus': return changeCount(id, -1, li);
    case 'toggle-edit': editing = !editing; return renderCount();
    case 'add': editing = true; return openEntry(null, undefined, 'product');
    case 'add-section': editing = true; return openEntry(null, undefined, 'section');
    case 'open': return openEntry(id);
    case 'up': return move(id, -1);
    case 'down': return move(id, 1);
    case 'delete': return deleteEntry(id);
    case 'to-order': return goToOrder();
    case 'add-temp': return openTemp();
    case 'check': return toggleDone(id, btn);
    case 'na': return toggleNa(id, btn);
    case 'clear-order': return clearOrder();
    case 'share': return shareOrder();
    case 'history': return openHistory();
    case 'lieferung': return openLieferung();
    case 'preise': return openPreise();
    case 'backup': return openMenu();
    case 'clear-search':
      search = '';
      $('#search').value = '';
      renderList();
      return restoreSearchAnchor(); // zurück an die Stelle im Laufweg von vor der Suche
  }
});

main.addEventListener('input', e => {
  if (e.target.id !== 'search') return;
  const had = !!search.trim();
  const now = !!e.target.value.trim();
  // Erster Buchstabe: die Liste ist noch ungefiltert, die alte Stelle steht also noch auf dem Bildschirm
  if (!had && now && !searchAnchor) takeSearchAnchor();
  search = e.target.value;
  renderList();
  if (now) keepSearchInPlace();
  else if (had) restoreSearchAnchor(); // Suche ganz geleert: zurück an die Stelle im Laufweg
});

$('.sup-tabs').innerHTML = SUPPLIERS.map(s => `<button role="tab" data-sup-tab="${s.key}">${esc(s.name)}</button>`).join('');
$('.sup-tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-sup-tab]');
  if (!b || b.dataset.supTab === state.ui.supplier) return;
  rememberScroll();
  state.ui.supplier = b.dataset.supTab;
  editing = false;
  resetSearch();
  save();
  render();
});
$('#modeNav').addEventListener('click', e => {
  const b = e.target.closest('[data-mode-tab]');
  if (!b || b.dataset.modeTab === state.ui.mode) return;
  rememberScroll();
  state.ui.mode = b.dataset.modeTab;
  editing = false;
  resetSearch();
  save();
  render();
});
$('.view-tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-view-tab]');
  if (!b || b.dataset.viewTab === state.ui.view) return;
  rememberScroll();
  state.ui.view = b.dataset.viewTab;
  editing = false;
  resetSearch();
  save();
  render();
});

// ---------- Sicherheitsabfrage ----------

function ask({ title, text, yes = 'Ja', no = 'Nein', danger = false }) {
  const d = $('#askDlg');
  $('#askTitle').textContent = title;
  $('#askText').textContent = text;
  $('#askYes').textContent = yes;
  $('#askYes').className = 'btn big ' + (danger ? 'danger' : 'primary');
  $('#askNo').textContent = no || '';
  $('#askNo').hidden = !no;
  d.returnValue = '';
  return new Promise(res => {
    d.addEventListener('close', () => res(d.returnValue === 'yes'), { once: true });
    d.showModal();
  });
}

// ---------- Produkt oder Abschnitt anlegen / bearbeiten ----------

const productDlg = $('#productDlg');
let pd = null; // { id, kind, photo }; photo: undefined = unverändert, Blob = neu, null = entfernen

// Position und Abschnitt im Fenster beziehen sich auf den Laufweg ohne den bearbeiteten Eintrag
const routeWithout = id => state.route.filter(e => e.id !== id);

function sectionBefore(route, index) {
  for (let i = Math.min(index, route.length) - 1; i >= 0; i--) if (isSection(route[i])) return route[i];
  return null;
}

function endOfSection(route, sectionId) {
  let i = route.findIndex(e => e.id === sectionId);
  if (i < 0) return route.length;
  for (i++; i < route.length && !isSection(route[i]); i++);
  return i;
}

function fillSectionSelect(route, index) {
  const current = sectionBefore(route, index);
  $('#pSec').innerHTML = (current ? '' : '<option value="">– vor dem ersten Abschnitt –</option>')
    + route.filter(isSection).map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('');
  $('#pSec').value = current ? current.id : '';
}

function openEntry(id, insertAt, kind = 'product') {
  const index = id ? state.route.findIndex(e => e.id === id) : -1;
  const e = index >= 0 ? state.route[index] : null;
  if (e) kind = e.kind;
  const isProd = kind === 'product';
  const rest = routeWithout(e && e.id);
  const at = e ? index : Math.min(insertAt ?? rest.length, rest.length);
  pd = { id: e ? e.id : null, kind, photo: undefined };

  $('#pTitle').textContent = isProd ? (e ? 'Produkt bearbeiten' : 'Neues Produkt') : (e ? 'Abschnitt bearbeiten' : 'Neuer Abschnitt');
  $('#pName').value = e ? e.name : '';
  $('#pName').placeholder = isProd ? 'z. B. Marlboro Rot 10 €' : 'z. B. Backwaren';
  $('#pPos').max = rest.length + 1;
  $('#pPos').value = at + 1;
  $('#pPosHint').textContent = isProd
    ? `1 = ganz vorne, ${rest.length + 1} = ganz hinten`
    : `1 = ganz vorne, ${rest.length + 1} = ganz hinten. Alles darunter gehört zu diesem Abschnitt.`;
  $('#pNameHint').hidden = true;
  $('#pSupHint').hidden = true;
  $('#pPhotoRow').hidden = !isProd;
  $('#pProductFields').hidden = !isProd;
  $('#pEmojiField').hidden = isProd;
  if (!isProd) pickEmoji(e ? e.emoji : '');
  if (isProd) {
    $('#pSoll').value = e && e.soll !== null ? e.soll : '';
    const sup = e ? e.sup : (state.ui.newSup || { [state.ui.supplier]: true });
    for (const cb of productDlg.querySelectorAll('[name=sup]')) cb.checked = !!sup[cb.value];
    $('#pSecField').hidden = !rest.some(isSection);
    fillSectionSelect(rest, at);
    showPhotoPreview();
  }
  productDlg.querySelector('[data-pact=delete]').hidden = !e;
  productDlg.querySelector('[data-pact=save-next]').hidden = !(isProd && !e);
  if (!productDlg.open) productDlg.showModal();
  productDlg.scrollTop = 0;
}

$('#pSup').innerHTML = SUPPLIERS.map(s => `<label class="chk"><input type="checkbox" name="sup" value="${s.key}">${esc(s.name)}</label>`).join('');

$('#pEmoji').innerHTML = ['', ...EMOJIS].map(em => `<button type="button" data-emoji="${em}" aria-label="${em || 'kein Symbol'}">${em || '–'}</button>`).join('');
function pickEmoji(emoji) {
  for (const b of $('#pEmoji').children) b.classList.toggle('on', b.dataset.emoji === emoji);
}
$('#pEmoji').addEventListener('click', e => {
  const b = e.target.closest('[data-emoji]');
  if (b) pickEmoji(b.dataset.emoji);
});

// Abschnitt gewählt: Produkt ans Ende dieses Abschnitts setzen
$('#pSec').addEventListener('change', () => {
  if (!pd || !$('#pSec').value) return;
  const rest = routeWithout(pd.id);
  const index = endOfSection(rest, $('#pSec').value);
  $('#pPos').value = index + 1;
  fillSectionSelect(rest, index);
});

// Position geändert: passenden Abschnitt anzeigen
$('#pPos').addEventListener('input', () => {
  if (!pd || pd.kind !== 'product') return;
  const pos = parseInt($('#pPos').value, 10);
  if (pos >= 1) fillSectionSelect(routeWithout(pd.id), pos - 1);
});

let previewUrl = null;
function showPhotoPreview() {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;
  let url = null;
  if (pd.photo instanceof Blob) url = previewUrl = URL.createObjectURL(pd.photo);
  else if (pd.photo === undefined && pd.id) {
    const p = state.route.find(x => x.id === pd.id);
    if (p && p.photo) url = photoUrls.get(p.id);
  }
  $('#pPhoto').innerHTML = url ? `<img src="${url}" alt="">` : '<span>Kein Foto</span>';
  productDlg.querySelector('[data-pact=rmphoto]').hidden = !url;
}

async function onPhotoPicked(e) {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file || !pd) return;
  try {
    pd.photo = await shrinkImage(file);
    showPhotoPreview();
  } catch (err) {
    alert(err.message);
  }
}
$('#camInput').addEventListener('change', onPhotoPicked);
$('#galInput').addEventListener('change', onPhotoPicked);

async function saveEntry(next) {
  const isProd = pd.kind === 'product';
  const name = $('#pName').value.trim().replace(/\s+/g, ' ');
  if (!name) {
    $('#pNameHint').hidden = false;
    $('#pName').focus();
    return;
  }
  let sup = null;
  if (isProd) {
    sup = {};
    for (const cb of productDlg.querySelectorAll('[name=sup]')) sup[cb.value] = cb.checked;
    if (!Object.values(sup).some(Boolean)) {
      $('#pSupHint').hidden = false;
      return;
    }
  }
  const route = state.route;
  let e, from = pd.id ? route.findIndex(x => x.id === pd.id) : -1;
  if (from >= 0) {
    e = route.splice(from, 1)[0];
    e.name = name;
  } else {
    // Neu – oder das bearbeitete Produkt ist inzwischen weg (z. B. in einer zweiten offenen Workie gelöscht):
    // dann mit derselben ID neu anlegen, damit ein vorhandenes Foto wieder dazu passt
    e = fixEntry({ id: pd.id || newId(), kind: pd.kind, name });
  }
  if (!isProd) {
    const on = $('#pEmoji .on');
    e.emoji = on ? on.dataset.emoji : '';
  }
  if (isProd) {
    for (const s of SUPPLIERS) {
      e.sup[s.key] = sup[s.key];
      if (!sup[s.key]) {
        e.count[s.key] = 0;
        delete state.orders[s.key].done[e.id];
      }
    }
    const soll = parseInt($('#pSoll').value, 10);
    e.soll = soll >= 0 ? soll : null;
    if (!pd.id) state.ui.newSup = sup; // beim nächsten neuen Produkt dieselben Haken vorschlagen
  }
  let pos = parseInt($('#pPos').value, 10);
  if (!(pos >= 1)) pos = from >= 0 ? from + 1 : route.length + 1;
  const idx = Math.min(pos - 1, route.length);
  route.splice(idx, 0, e);
  if (isProd) {
    try {
      if (pd.photo instanceof Blob) {
        await putPhoto(e.id, pd.photo);
        setPhotoUrl(e.id, pd.photo);
        e.photo = true;
      } else if (pd.photo === null && e.photo) {
        await deletePhoto(e.id);
        setPhotoUrl(e.id, null);
        e.photo = false;
      }
    } catch (err) {
      alert('Foto konnte nicht gespeichert werden: ' + err.message);
    }
  }
  save();
  renderCount();
  const row = main.querySelector(`[data-id="${e.id}"]`);
  if (row) {
    row.scrollIntoView({ block: 'center' });
    row.classList.add('moved');
  }
  if (next) openEntry(null, idx + 1, 'product');
  else productDlg.close();
}

async function deleteEntry(id) {
  const i = state.route.findIndex(x => x.id === id);
  if (i < 0) return;
  const e = state.route[i];
  let text;
  if (isSection(e)) {
    text = `Die Überschrift „${e.name}“ wird entfernt. Die Produkte darunter bleiben erhalten.`;
  } else {
    const names = SUPPLIERS.filter(s => e.sup[s.key]).map(s => s.name);
    text = `„${e.name}“ wird gelöscht` + (names.length > 1
      ? `, und zwar bei ${names.join(' und ')}. Soll es nur bei einem Lieferanten wegfallen, öffne das Produkt und nimm dort den Haken raus.`
      : '.');
  }
  const title = isSection(e) ? 'Abschnitt löschen?' : 'Produkt löschen?';
  if (!await ask({ title, text, yes: 'Löschen', no: 'Abbrechen', danger: true })) return;
  state.route.splice(i, 1);
  for (const s of SUPPLIERS) delete state.orders[s.key].done[e.id];
  if (e.photo) {
    setPhotoUrl(e.id, null);
    deletePhoto(e.id).catch(console.error);
  }
  save();
  if (productDlg.open) productDlg.close();
  renderCount();
}

productDlg.addEventListener('click', e => {
  const b = e.target.closest('[data-pact]');
  if (!b) return;
  switch (b.dataset.pact) {
    case 'cam': return $('#camInput').click();
    case 'gal': return $('#galInput').click();
    case 'rmphoto': pd.photo = null; return showPhotoPreview();
    case 'cancel': return productDlg.close();
    case 'save': return saveEntry(false);
    case 'save-next': return saveEntry(true);
    case 'delete': return deleteEntry(pd.id);
  }
});
productDlg.addEventListener('close', () => { pd = null; });

// ---------- Sicherung ----------

const menuDlg = $('#menuDlg');
$('#versionText').textContent = 'Version ' + VERSION;

function showLastBackup() {
  $('#lastBackup').textContent = state.ui.lastBackup
    ? 'Letzte Sicherung: ' + new Date(state.ui.lastBackup).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })
    : 'Noch keine Sicherung gespeichert.';
}

function showStorageInfo() {
  $('#storageInfo').innerHTML = storageText();
}

function openMenu() {
  showLastBackup();
  showStorageInfo();
  renderSnapshots();
  menuDlg.showModal();
}

// ---------- Automatische Wiederherstellungspunkte ----------

const SNAPSHOT_REASONS = { weekly: 'automatisch', restore: 'vor dem Wiederherstellen', import: 'vor dem Laden einer Sicherung', photos: 'vor dem Wiederherstellen von Fotos' };

async function takeSnapshot(reason) {
  // Fotos aller Produkte im Laufweg (auch wenn die Markierung „hat Foto“ fehlen sollte)
  const ids = new Set(state.route.filter(isProduct).map(p => p.id));
  const snap = { created: Date.now(), reason, route: state.route, orders: state.orders, tasks: state.tasks, gas: state.gas, history: state.history, waren: state.waren, lieferungen: state.lieferungen, photos: {} };
  for (const [id, blob] of await loadAllPhotos()) if (ids.has(id)) snap.photos[id] = blob;
  await writeTx('punkte', s => s.put(snap, snap.created));
  const old = (await readKeys('punkte')).sort((a, b) => b - a).slice(SNAPSHOT_KEEP);
  if (old.length) await writeTx('punkte', s => old.forEach(k => s.delete(k)));
}

async function weeklySnapshot() {
  if (!state.route.some(isProduct) && !state.tasks.items.length) return;
  const newest = Math.max(0, ...await readKeys('punkte'));
  if (Date.now() - newest >= SNAPSHOT_DAYS * 864e5) await takeSnapshot('weekly');
}

async function renderSnapshots() {
  const list = $('#snapList');
  try {
    const snaps = [...(await readAll('punkte')).values()].sort((a, b) => b.created - a.created);
    list.innerHTML = snaps.length
      ? snaps.map(s => `<button type="button" class="snap" data-snap="${s.created}">
          <span><b>${fmtDateTime(s.created)}</b><small>${s.route.filter(isProduct).length} Produkte · ${((s.tasks && s.tasks.items) || []).length} Aufgaben · ${SNAPSHOT_REASONS[s.reason] || ''}</small></span>
          <span class="go">Zurückholen</span></button>`).join('')
      : '<p class="hint">Noch keiner. Der erste entsteht automatisch, sobald Produkte angelegt sind.</p>';
  } catch (err) {
    list.innerHTML = `<p class="hint error">Konnte nicht gelesen werden: ${esc(err.message)}</p>`;
  }
}

async function replaceAll(route, orders, tasks, gas, history, photos, waren, lieferungen) {
  // Früher wurde hier erst der ganze Foto-Speicher geleert und dann Foto für Foto neu geschrieben. Brach das ab,
  // waren Fotos weg, und Fotos von Produkten, die in der Sicherung fehlten, gingen immer verloren. Jetzt: in einem
  // Schritt (ganz oder gar nicht) die Fotos der Sicherung schreiben; alle übrigen Fotos bleiben liegen.
  // Nur das Foto vom Gaszähler gehört zum alten Stand und wird ersetzt.
  await writeTx('fotos', s => {
    s.delete(GAS_PHOTO);
    for (const [id, blob] of photos) if (blob instanceof Blob && blob.size) s.put(blob, id);
  });
  for (const url of photoUrls.values()) URL.revokeObjectURL(url);
  photoUrls.clear();
  gasPhotoLoaded(null);
  // Ältere Sicherungen kennen kein Propangas: dann bleibt der jetzige Gas-Verlauf erhalten
  // Ältere Sicherungen kennen keine Bestellhistorie: dann ist sie danach leer (normalizeHistory)
  // Ältere Sicherungen kennen keine Lieferkontrolle: dann bleiben die jetzigen Lieferungen erhalten
  state = normalize({ route, orders, tasks, gas: gas === undefined ? state.gas : gas, history, waren: waren === undefined ? state.waren : waren,
    lieferungen: lieferungen === undefined ? state.lieferungen : lieferungen, ui: { ...state.ui, scroll: {} } });
  attachPhotos(await loadAllPhotos());
  editing = false;
  resetSearch();
  save();
  menuDlg.close();
  render();
}

$('#snapList').addEventListener('click', async e => {
  const b = e.target.closest('[data-snap]');
  if (!b) return;
  const snap = (await readAll('punkte')).get(Number(b.dataset.snap));
  if (!snap) return;
  const n = snap.route.filter(isProduct).length;
  if (!await ask({
    title: 'Stand zurückholen?',
    text: `Die App springt zurück auf den Stand vom ${fmtDateTime(snap.created)} (${n} Produkte). Der jetzige Stand wird vorher selbst als Wiederherstellungspunkt gespeichert.`,
    yes: 'Zurückholen',
    no: 'Abbrechen',
  })) return;
  try {
    await takeSnapshot('restore');
    await replaceAll(snap.route, snap.orders, snap.tasks, snap.gas, snap.history, Object.entries(snap.photos || {}), snap.waren, snap.lieferungen);
  } catch (err) {
    alert('Zurückholen fehlgeschlagen: ' + err.message);
  }
});
$('#menuBtn').addEventListener('click', openMenu);
// Erinnerung oben ausblenden, sobald gesichert wurde
menuDlg.addEventListener('close', () => {
  if (state.ui.view === 'count' && main.querySelector('.notice') && !backupNotice()) main.querySelector('.notice').remove();
});

const blobToDataUrl = blob => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(r.result);
  r.onerror = () => rej(r.error);
  r.readAsDataURL(blob);
});

$('#exportBtn').addEventListener('click', async () => {
  try {
    const photos = await loadAllPhotos();
    const out = { app: 'bestellapp', version: 3, exported: new Date().toISOString(), route: state.route, orders: state.orders, tasks: state.tasks, gas: state.gas, history: state.history, waren: state.waren, lieferungen: state.lieferungen, photos: {} };
    for (const [id, blob] of photos) out.photos[id] = await blobToDataUrl(blob);
    const file = new Blob([JSON.stringify(out)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = `bestellapp-sicherung-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    state.ui.lastBackup = Date.now();
    save();
    showLastBackup();
  } catch (err) {
    alert('Sicherung fehlgeschlagen: ' + err.message);
  }
});

$('#importBtn').addEventListener('click', () => $('#importInput').click());
$('#importInput').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let data;
  try {
    data = JSON.parse(await file.text());
    if (!data || data.app !== 'bestellapp') throw new Error('Das ist keine Sicherung dieser App.');
  } catch (err) {
    alert('Sicherung kann nicht gelesen werden: ' + err.message);
    return;
  }
  // Sicherungen der alten Fassung (zwei Listen) werden dabei automatisch umgebaut
  const fresh = normalize({ route: data.route, suppliers: data.suppliers, orders: data.orders, tasks: data.tasks, gas: data.gas === undefined ? state.gas : data.gas, history: data.history, waren: data.waren === undefined ? state.waren : data.waren, lieferungen: data.lieferungen === undefined ? state.lieferungen : data.lieferungen, ui: { ...state.ui, scroll: {} } });
  const n = fresh.route.filter(isProduct).length;
  const text = `Die Sicherung enthält ${n} Produkte, ${fresh.tasks.items.length} Aufgaben und ${fresh.history.length} frühere Bestellungen. Alles, was gerade in der App ist, wird dadurch ersetzt.`;
  if (!await ask({ title: 'Sicherung laden?', text, yes: 'Laden', no: 'Abbrechen', danger: true })) return;
  try {
    const photos = [];
    for (const [id, dataUrl] of Object.entries(data.photos || {})) {
      // Nur eingebettete Bilder (data:…), nie etwas aus dem Netz nachladen
      if (typeof dataUrl === 'string' && dataUrl.startsWith('data:')) photos.push([id, await (await fetch(dataUrl)).blob()]);
    }
    if (state.route.some(isProduct) || state.tasks.items.length || state.history.length) await takeSnapshot('import');
    await replaceAll(fresh.route, fresh.orders, fresh.tasks, fresh.gas, fresh.history, photos, fresh.waren, fresh.lieferungen);
  } catch (err) {
    alert('Laden fehlgeschlagen: ' + err.message);
  }
});

// Stellt ausschließlich fehlende Produktfotos aus einer Sicherung wieder her.
// Produktliste, Zähler, Aufgaben, Bestellungen und ProGas bleiben unverändert.
$('#restorePhotosBtn').addEventListener('click', () => $('#photosImportInput').click());
$('#photosImportInput').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let data;
  try {
    data = JSON.parse(await file.text());
    if (!data || data.app !== 'bestellapp' || !Array.isArray(data.route) ||
        !data.photos || typeof data.photos !== 'object' || Array.isArray(data.photos)) {
      throw new Error('Das ist keine gültige Sicherung mit Produktbildern.');
    }
  } catch (err) {
    alert('Bilder können nicht gelesen werden: ' + err.message);
    return;
  }

  const backupIds = new Set(data.route
    .filter(p => p && p.kind === 'product' && p.id && p.photo)
    .map(p => String(p.id)));
  const current = new Map(state.route.filter(isProduct).map(p => [String(p.id), p]));
  const photos = [];
  try {
    for (const [rawId, dataUrl] of Object.entries(data.photos)) {
      const id = String(rawId);
      if (!backupIds.has(id) || !current.has(id) || photoUrls.has(id)) continue;
      if (typeof dataUrl !== 'string' || !/^data:image\/[a-z0-9.+-]+;base64,/i.test(dataUrl)) {
        throw new Error('Ein Produktbild hat ein ungültiges Format.');
      }
      const blob = await (await fetch(dataUrl)).blob();
      if (!blob.type.startsWith('image/') || !blob.size) throw new Error('Ein Produktbild ist leer oder ungültig.');
      photos.push([id, blob]);
    }
    if (!photos.length) {
      alert('Es wurden keine fehlenden Produktbilder gefunden, die zu den aktuellen Produkten passen.');
      return;
    }
    if (!await ask({
      title: 'Produktbilder wiederherstellen?',
      text: `${photos.length} fehlende Produktbilder werden anhand ihrer Produkt-IDs ergänzt. Alle anderen App-Daten bleiben unverändert. Vorher wird ein Wiederherstellungspunkt angelegt.`,
      yes: 'Bilder wiederherstellen',
      no: 'Abbrechen',
    })) return;

    await takeSnapshot('photos');
    await writeTx('fotos', store => photos.forEach(([id, blob]) => store.put(blob, id)));
    for (const [id, blob] of photos) {
      current.get(id).photo = true;
      setPhotoUrl(id, blob);
    }
    if (!save()) throw new Error('Die Produktbilder wurden gespeichert, aber die Produktliste konnte nicht aktualisiert werden.');
    render();
    menuDlg.close();
    alert(`${photos.length} Produktbilder wurden wiederhergestellt.`);
  } catch (err) {
    alert('Wiederherstellung der Bilder fehlgeschlagen: ' + err.message);
  }
});

// ---------- Start ----------

async function init() {
  save(); // hält einen eventuell umgebauten alten Stand sofort fest
  seedTasks();
  seedGas();
  render();
  try {
    const photos = await loadAllPhotos();
    // Bis Version 3.11 wurden hier alle Fotos gelöscht, deren Produkt-ID gerade nicht im Laufweg stand.
    // Das hat Fotos dauerhaft vernichtet, sobald die Produktliste einmal unvollständig war. Jetzt wird nur zugeordnet.
    if (attachPhotos(photos)) save();
    if (photos.has(GAS_PHOTO)) gasPhotoLoaded(photos.get(GAS_PHOTO));
    storageInfo.error = null;
    refreshPhotos();
  } catch (err) {
    console.error(err);
    storageInfo.error = err && err.message ? err.message : String(err);
  }
  try {
    await weeklySnapshot();
  } catch (err) {
    console.error(err);
  }
  checkPersistence().catch(console.error);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
}

// Fotos in die schon angezeigte Liste einsetzen, ohne die Scrollposition zu verändern
function refreshPhotos() {
  if (photoUrls.size && state.ui.mode === 'order' && state.ui.view === 'count' && $('#list')) {
    const y = scrollY;
    renderList();
    scrollTo(0, y);
  }
}

// Ist Workie zweimal offen (z. B. installierte App und ein Browser-Tab), hält jede Instanz ihren eigenen Stand im
// Speicher und schreibt ihn bei jedem Speichern (schon beim Scrollen) komplett zurück. Eine ältere Instanz hat so
// neue Produkte oder die Markierung „hat Foto“ überschrieben – das Foto war dann unsichtbar bzw. wurde beim
// nächsten Start gelöscht. Darum übernimmt jede Instanz sofort, was eine andere gespeichert hat.
function adoptStoredState(raw) {
  let fresh;
  try {
    fresh = normalize(JSON.parse(raw));
  } catch (err) {
    console.error(err);
    return false;
  }
  // Eigene Ansicht (Bereich, Lieferant, Scrollposition) behalten, Daten übernehmen
  state = { ...fresh, ui: { ...state.ui, lastBackup: Math.max(state.ui.lastBackup || 0, fresh.ui.lastBackup || 0) || null } };
  return true;
}
addEventListener('storage', async e => {
  if (e.key !== STORAGE_KEY || !e.newValue) return;
  if (!adoptStoredState(e.newValue)) return;
  try {
    attachPhotos(await loadAllPhotos());
  } catch (err) {
    console.error(err);
  }
  render();
});
document.addEventListener('DOMContentLoaded', init); // erst wenn auch aufgaben.js geladen ist
