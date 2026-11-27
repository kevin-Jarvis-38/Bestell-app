'use strict';

// ProGas: montags an der Autogas-Säule die obere Anzeige (wöchentlicher Zählwerk-Gesamtstand) fotografieren.
// Workie liest den Stand vom Foto ab (Texterkennung auf dem Handy, ohne Server), merkt sich Vorwoche und Preis und
// bereitet alles so vor, wie es auf dem Formular „Meldung für PROGAS – Autogas – Verkäufe“ steht:
//   Abgabemenge = Gesamtstand − Zählerstand Vorwoche
//   Umsatz      = (Abgabemenge − Fehltankung) × Verkaufspreis pro 100 ltr ÷ 100   (meist leer; 5.11.26 Eichung: 302,71 l)
// Nutzt Zustand und Hilfsfunktionen aus app.js (state, save, main, $, esc, ask, …) und aufgaben.js (Datum).

const GAS_COLOR = '#f08c00'; // Statusleiste im Gas-Bereich
const GAS_TASK = 'v-progas'; // die Aufgabe aus der Vorlage führt hierher und ist erledigt, sobald der Stand der Woche drin ist
const GAS_PHOTO_MAX = 1600; // größer als Produktfotos, damit man die Ziffern noch lesen kann
const GAS_MAX_WEEK = 8000; // mehr Liter pro Woche gelten beim Ablesen als Lesefehler

let gasPhotoUrl = null;
function gasPhotoLoaded(blob) {
  if (gasPhotoUrl) URL.revokeObjectURL(gasPhotoUrl);
  gasPhotoUrl = blob ? URL.createObjectURL(blob) : null;
  if (state.ui.mode === 'gas') renderGas();
}

// Zahlen wie am Handy getippt: „64717“, „123.456,78“ oder „123456.78“
function parseNum(s) {
  s = String(s || '').trim().replace(/\s|€|l$/gi, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
  const n = Number(s);
  return isFinite(n) && n >= 0 ? n : null;
}
// Wie auf dem Formular: ganze Liter ohne Nachkommastellen, sonst mit zwei
const fmtNum = (n, d) => n.toLocaleString('de-DE', d === undefined && Number.isInteger(n)
  ? { maximumFractionDigits: 0 } : { minimumFractionDigits: d ?? 2, maximumFractionDigits: d ?? 2 });
const fmtEuro = n => n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const round2 = n => Math.round(n * 100) / 100;
const inputNum = n => (n === null ? '' : String(n).replace('.', ','));
const fmtFormDay = k => parseDay(k).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });

function gasCalc(prev, reading, price, abzug) {
  if (prev === null || reading === null) return null;
  const liters = round2(reading - prev);
  const net = round2(liters - (abzug || 0));
  return { liters, net, euro: price === null ? null : round2(net * price / 100) };
}

const lastGas = () => state.gas.entries[state.gas.entries.length - 1] || null;
const kwOf = k => {
  const d = parseDay(k);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7)); // Donnerstag derselben Woche (ISO-Kalenderwoche)
  const jan4 = new Date(d.getFullYear(), 0, 4);
  return 1 + Math.round(((d - jan4) / 864e5 - 3 + ((jan4.getDay() + 6) % 7)) / 7);
};
// Wurde in der Woche von k schon ein Zählerstand gespeichert?
const gasDoneInWeek = k => state.gas.entries.some(e => mondayOf(e.day) === mondayOf(k));
// Vorwoche = immer der zuletzt gespeicherte Stand, auch wenn dazwischen eine Meldung vergessen wurde
const gasPrev = () => (lastGas() ? lastGas().reading : parseNum(state.gas.prevDraft));
// Typische Wochenmenge (Mittel der letzten Wochen) hilft beim Ablesen, zwischen mehreren Zahlen zu wählen
function gasTypical() {
  const l = state.gas.entries.slice(-6).map(e => e.liters).filter(x => x !== null && x > 0);
  return l.length ? l.reduce((a, b) => a + b, 0) / l.length : 1000;
}

// Ablesen vom Foto: { busy, text, sure, value, others }
let ocr = null;

function renderGas() {
  const g = state.gas;
  const last = lastGas();
  const today = todayKey();
  const doneThisWeek = gasDoneInWeek(today);
  main.innerHTML = `
    <div class="day-card">
      <div class="day-date">⛽ ProGas <span class="today-pill">KW ${kwOf(today)}</span></div>
      <p class="hint">${doneThisWeek
        ? '✓ Diese Woche ist schon gespeichert. Die Werte stehen unten im Verlauf.'
        : 'An der Säule die obere Anzeige fotografieren. Workie liest den Stand ab und füllt das Formular vor.'}</p>
    </div>

    <div class="gas-photo">
      ${gasPhotoUrl
        ? `<a href="${gasPhotoUrl}" target="_blank" rel="noopener"><img src="${gasPhotoUrl}" alt="Foto vom Zähler"></a>`
        : '<button class="gas-photo-empty" data-act="gas-cam">📷<span>Foto von der Anzeige machen</span></button>'}
      <div class="gas-ocr" id="gasOcr">${ocrHtml()}</div>
      <div class="photo-btns">
        <button type="button" class="btn${gasPhotoUrl ? '' : ' primary'}" data-act="gas-cam">📷 ${gasPhotoUrl ? 'Neues Foto' : 'Foto machen'}</button>
        <button type="button" class="btn" data-act="gas-gal">Aus Galerie</button>
      </div>
    </div>

    <div class="gas-form">
      ${last ? '' : `<label class="field">Zählerstand Vorwoche
          <input id="gasPrev" inputmode="decimal" autocomplete="off" enterkeyhint="next" placeholder="z. B. 64717" value="${esc(g.prevDraft)}">
        </label>
        <p class="hint">Nur beim ersten Mal nötig. Ab dann merkt sich Workie den Stand jede Woche selbst.</p>`}
      <label class="field">Wöchentlicher Zählwerk-Gesamtstand
        <input id="gasNow" inputmode="decimal" autocomplete="off" enterkeyhint="next" placeholder="vom Foto oder eintippen" value="${esc(g.draft)}">
      </label>
      <label class="field">Verkaufspreis pro 100 ltr (€)
        <input id="gasPrice" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="z. B. 115,90" value="${g.price === null ? '' : esc(g.price.toFixed(2).replace('.', ','))}">
      </label>
      <details class="gas-abzug"${g.abzug ? ' open' : ''}>
        <summary>Fehltankung abziehen (z. B. beim Eichen)</summary>
        <label class="field">Fehltankung in Litern
          <input id="gasAbzug" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="z. B. 302,71" value="${esc(g.abzug)}">
        </label>
        <p class="hint">Nur wenn Gas abgegeben, aber nicht verkauft wurde (am 5.11.26 beim Eichen der Säule 302,71 l). Wird von der Abgabemenge abgezogen, bevor der Umsatz gerechnet wird.</p>
      </details>
    </div>

    <div class="sec">📝 Fürs Formular</div>
    ${last && daysBetween(last.day, today) > 9
      ? `<p class="gas-gap">⏰ Letzte Übermittlung am ${esc(fmtShort(last.day))}, vor ${daysBetween(last.day, today)} Tagen. Workie rechnet ab diesem Stand, die Abgabemenge umfasst also alles seitdem.</p>`
      : ''}
    <div class="gas-paper" id="gasPaper">${paperHtml()}</div>
    <p class="hint error" id="gasHint" hidden></p>
    <button class="btn primary big" data-act="gas-save">Stimmt so – speichern</button>
    ${g.draft || g.abzug || gasPhotoUrl ? '<button class="btn big ghost" data-act="gas-discard">Verwerfen (nichts speichern)</button>' : ''}

    ${g.entries.length ? `
      <div class="sec">📒 Bisherige Übermittlungen</div>
      <ul class="list gas-list">${g.entries.slice().reverse().map(gasRow).join('')}</ul>` : ''}`;
  ocrPrefetch();
}

function ocrHtml() {
  if (!ocr) return '';
  if (ocr.busy) return `<div class="gas-ocr-busy"><span class="spinner"></span>${esc(ocr.text)}</div>`;
  const others = (ocr.others || []).map(n => `<button class="chip" data-act="gas-pick" data-n="${n}">${fmtNum(n)}</button>`).join('');
  return `<div class="gas-ocr-msg${ocr.sure ? ' ok' : ' warn'}">${esc(ocr.text)}</div>
    ${others ? `<div class="gas-ocr-others"><span>Andere Zahlen auf dem Foto:</span>${others}</div>` : ''}`;
}

// Die Werte in der Reihenfolge des Papierformulars, zum Abschreiben im Büro
function paperHtml() {
  const g = state.gas;
  const prev = gasPrev();
  const reading = parseNum(g.draft);
  const abzug = parseNum(g.abzug);
  const r = gasCalc(prev, reading, g.price, abzug);
  const val = (v, unit = 'ltr.') => `<span class="pval">${v === null || v === undefined ? '<i>–</i>' : `<b>${v}</b>`}<small>${unit}</small></span>`;
  const plain = (x, d) => fmtNum(x, d).replace(/\./g, ''); // ohne Tausenderpunkt, wie auf dem Papier
  return `
    <div class="pline"><span>Datum</span>${val(fmtFormDay(todayKey()), '')}</div>
    <div class="pline"><span>Zählerstand Vorwoche${lastGas() ? `<small class="pfrom">letzte Übermittlung ${esc(fmtShort(lastGas().day))}</small>` : ''}</span>${val(prev === null ? null : plain(prev))}</div>
    <div class="pline strong"><span>wöchentlicher Zählwerk Gesamtstand</span>${val(reading === null ? null : plain(reading))}</div>
    <div class="pline"><span>= Abgabemenge</span>${val(r ? plain(r.liters) : null)}</div>
    ${abzug ? `<div class="pline sub"><span>− Fehltankung ${plain(abzug)} ltr.</span>${val(r ? plain(r.net) : null)}</div>` : ''}
    <div class="pline"><span>Inkasso zu … pro 100 ltr</span>${val(g.price === null ? null : plain(g.price, 2), '€')}</div>
    <div class="pline total"><span>Umsatz</span>${val(r && r.euro !== null ? plain(r.euro, 2) : null, '€')}</div>`;
}

function gasRow(e, i) {
  return `
    <li class="gas-row${i === 0 ? ' newest' : ''}">
      <div class="gas-row-head">
        <b>${esc(fmtShort(e.day))} · KW ${kwOf(e.day)}</b>
        <span class="gas-row-btns">
          ${i === 0 ? `<button class="btn small ghost danger" data-act="gas-del" data-gas="${esc(e.id)}">Löschen</button>` : ''}
          <button class="btn small" data-act="gas-share" data-gas="${esc(e.id)}">Teilen</button>
        </span>
      </div>
      <div class="gas-row-nums">
        <span>Abgabemenge<b>${e.liters === null ? '–' : fmtNum(e.liters) + ' l'}</b></span>
        <span>Umsatz<b>${e.euro === null ? '–' : fmtEuro(e.euro)}</b></span>
      </div>
      <small class="tmeta">Gesamtstand ${fmtNum(e.reading)} l${e.prev !== null ? ` (Vorwoche ${fmtNum(e.prev)} l)` : ''}${e.abzug ? ` · Fehltankung ${fmtNum(e.abzug)} l` : ''}${e.price !== null ? ` · ${fmtNum(e.price)} € pro 100 l` : ''}</small>
    </li>`;
}

function gasHint(text) {
  const h = $('#gasHint');
  h.textContent = text || '';
  h.hidden = !text;
}
function gasRefresh() {
  $('#gasPaper').innerHTML = paperHtml();
  $('#gasOcr').innerHTML = ocrHtml();
}

async function gasSave() {
  const g = state.gas;
  const last = lastGas();
  const reading = parseNum(g.draft);
  const prev = gasPrev();
  const abzug = parseNum(g.abzug);
  if (!last && prev === null) return gasHint('Bitte den Zählerstand der Vorwoche eintragen.');
  if (reading === null) return gasHint('Bitte den Gesamtstand eintragen (oder ein Foto von der Anzeige machen).');
  if (reading < prev) return gasHint(`Der Stand ist kleiner als letzte Woche (${fmtNum(prev)} l). Bitte nochmal ablesen.`);
  if (g.price === null) return gasHint('Bitte den Verkaufspreis pro 100 ltr eintragen.');
  const today = todayKey();
  if (gasDoneInWeek(today) && !await ask({
    title: 'Diese Woche nochmal?',
    text: 'Für diese Woche ist schon ein Zählerstand gespeichert. Trotzdem einen weiteren Eintrag anlegen?',
    yes: 'Speichern',
    no: 'Abbrechen',
  })) return;
  const { liters, euro } = gasCalc(prev, reading, g.price, abzug);
  g.entries.push({ id: newId(), day: today, reading, prev, price: g.price, liters, abzug, euro });
  g.draft = '';
  g.abzug = '';
  g.prevDraft = '';
  ocr = null;
  save();
  deletePhoto(GAS_PHOTO).catch(console.error);
  gasPhotoLoaded(null);
  buzz();
  confetti();
  renderGas();
  updateTaskBadge();
  scrollTo(0, 0);
}

// Löschen geht nur beim neuesten Eintrag (z. B. eine Test-Übermittlung), damit die Kette Vorwoche → Gesamtstand stimmt.
// Danach gilt wieder der Stand davor als Vorwoche.
async function gasDelete(id) {
  const last = lastGas();
  if (!last || last.id !== id || !await ask({
    title: 'Eintrag löschen?',
    text: `Die Übermittlung vom ${fmtShort(last.day)} (Gesamtstand ${fmtNum(last.reading)} l, ${last.euro === null ? '–' : fmtEuro(last.euro)}) wird gelöscht. `
      + (last.prev !== null ? `Als Vorwoche gilt dann wieder ${fmtNum(last.prev)} l.` : ''),
    yes: 'Löschen',
    no: 'Abbrechen',
    danger: true,
  })) return;
  state.gas.entries.pop();
  if (!state.gas.entries.length && last.prev !== null) state.gas.prevDraft = inputNum(last.prev);
  save();
  renderGas();
  updateTaskBadge();
}

// Foto und angefangene Eingaben wegwerfen, ohne etwas zu speichern
async function gasDiscard() {
  if (!await ask({ title: 'Verwerfen?', text: 'Das Foto und der eingetragene Gesamtstand werden gelöscht. Gespeichert wird nichts.', yes: 'Verwerfen', no: 'Abbrechen', danger: true })) return;
  state.gas.draft = '';
  state.gas.abzug = '';
  ocr = null;
  save();
  deletePhoto(GAS_PHOTO).catch(console.error);
  gasPhotoLoaded(null);
  renderGas();
}

async function gasShare(id) {
  const e = state.gas.entries.find(x => x.id === id);
  if (!e) return;
  const title = `ProGas ${fmtFormDay(e.day)}`;
  const text = `Meldung für PROGAS – Autogas – Verkäufe (${fmtFormDay(e.day)})\n`
    + (e.prev !== null ? `Zählerstand Vorwoche: ${fmtNum(e.prev)} ltr.\n` : '')
    + `Zählwerk Gesamtstand: ${fmtNum(e.reading)} ltr.\n`
    + `Abgabemenge: ${e.liters === null ? '–' : fmtNum(e.liters) + ' ltr.'}\n`
    + (e.abzug ? `Fehltankung: ${fmtNum(e.abzug)} ltr.\n` : '')
    + (e.price !== null ? `Inkasso zu ${fmtNum(e.price)} € pro 100 ltr\n` : '')
    + `Umsatz: ${e.euro === null ? '–' : fmtEuro(e.euro)}`;
  if (navigator.share) {
    try {
      await navigator.share({ title, text });
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    await ask({ title: 'Kopiert', text: 'Die Werte sind in der Zwischenablage.', yes: 'OK', no: null });
  } catch {
    alert(text);
  }
}

// ---------- Ablesen vom Foto (Tesseract.js, liegt offline im Ordner ocr/) ----------

const OCR_DIR = new URL('ocr/', location.href).href;
const OCR_FILES = ['tesseract.min.js', 'worker.min.js', 'tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js', 'eng.traineddata.gz'];
let ocrWorker = null;

// Beim Öffnen von ProGas die Erkennung schon mal laden (der Offline-Speicher hält sie dann für die Säule bereit)
let ocrPrefetched = false;
function ocrPrefetch() {
  if (ocrPrefetched || !navigator.onLine) return;
  ocrPrefetched = true;
  for (const f of OCR_FILES) fetch(OCR_DIR + f).catch(() => (ocrPrefetched = false));
}

function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = res;
    s.onerror = () => rej(new Error('Texterkennung konnte nicht geladen werden'));
    document.head.append(s);
  });
}

async function ocrReady() {
  if (!window.Tesseract) await loadScript(OCR_DIR + 'tesseract.min.js');
  if (!ocrWorker) {
    ocrWorker = await Tesseract.createWorker('eng', 1, {
      workerPath: OCR_DIR + 'worker.min.js', corePath: OCR_DIR, langPath: OCR_DIR, gzip: true, workerBlobURL: false,
    });
    await ocrWorker.setParameters({ tessedit_char_whitelist: '0123456789', tessedit_pageseg_mode: '11' });
  }
  return ocrWorker;
}

// Bildvarianten für die Erkennung, die wahrscheinlich besten zuerst. Jede Variante ist schwarze Schrift auf Weiß:
//   'hell'   = helle Ziffern auf dunklem Grund (Leuchtanzeige) werden schwarz
//   'dunkel' = dunkle Ziffern auf hellem Grund (LCD, Zählwerk, Papier) werden schwarz
//   'grau'   = nur Graustufen mit gestrecktem Kontrast
// Schwarz/Weiß wird je Bildbereich entschieden (Vergleich mit der Umgebung), damit eine dunkle Anzeige auf einer
// hellen Säule genauso klappt wie umgekehrt. Tesseract liest am besten mittelgroße Schrift, daher auch klein.
const OCR_PASSES = [
  { part: 1, width: 1000, mode: 'hell' },
  { part: 1, width: 1000, mode: 'dunkel' },
  { part: 1, width: 500, mode: 'hell' },
  { part: 1, width: 500, mode: 'dunkel' },
  { part: 0.55, width: 1000, mode: 'hell' },
  { part: 0.55, width: 1000, mode: 'dunkel' },
  { part: 1, width: 1000, mode: 'grau' },
];

function ocrVariant(img, { part, width, mode }) {
  const sh = Math.round(img.height * part);
  const scale = Math.min(1, width / img.width);
  const w = Math.round(img.width * scale), h = Math.round(sh * scale);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, img.width, sh, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;
  const gray = new Float32Array(w * h);
  let min = 255, max = 0;
  for (let i = 0; i < gray.length; i++) {
    const v = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
    gray[i] = v;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  let out;
  if (mode === 'grau') {
    const range = Math.max(1, max - min);
    out = gray.map(v => ((v - min) / range) * 255);
  } else {
    // Mittelwert der Umgebung über ein Summenbild (Radius etwa 1/16 der Bildbreite)
    const r = Math.max(8, Math.round(w / 16));
    const sum = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
      let row = 0;
      for (let x = 0; x < w; x++) {
        row += gray[y * w + x];
        sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row;
      }
    }
    const offset = Math.max(12, (max - min) * 0.08);
    out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
        const mean = (sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0]) / ((y1 - y0) * (x1 - x0));
        const v = gray[y * w + x];
        const ink = mode === 'hell' ? v > mean + offset : v < mean - offset;
        out[y * w + x] = ink ? 0 : 255;
      }
    }
    removeBlobs(out, w, h);
  }
  for (let i = 0; i < out.length; i++) {
    px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = out[i];
    px[i * 4 + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
  return c.toDataURL('image/png');
}

// Am Rand großer Flächen (z. B. um eine dunkle Anzeige herum) entstehen beim Schwarz/Weiß breite Ränder und Balken.
// Alles Schwarze, das zu groß für eine Ziffer ist (oder nur ein Krümel), wird wieder weiß.
function removeBlobs(px, w, h) {
  const seen = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  for (let start = 0; start < px.length; start++) {
    if (px[start] !== 0 || seen[start]) continue;
    let n = 0, top = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
    stack[top++] = start;
    seen[start] = 1;
    const members = [];
    while (top) {
      const i = stack[--top];
      members.push(i);
      n++;
      const x = i % w, y = (i - x) / w;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) {
        if (j >= 0 && !seen[j] && px[j] === 0) {
          seen[j] = 1;
          stack[top++] = j;
        }
      }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (bw > w * 0.25 || bh > h * 0.4 || n < 12) for (const i of members) px[i] = 255;
  }
}

// Aus allen erkannten Ziffernfolgen den wahrscheinlichsten Zählerstand wählen.
// runs: [{ text, conf }]; prev: Stand der Vorwoche oder null; typical: übliche Wochenmenge.
// Ergebnis: { value, sure, others } – sure nur, wenn der Wert zur Vorwoche passt.
function pickReading(runs, prev, typical) {
  const score = new Map();
  const add = (n, conf) => {
    if (!isFinite(n)) return;
    const s = score.get(n) || { n, votes: 0, conf: 0 };
    s.votes++;
    s.conf = Math.max(s.conf, conf);
    score.set(n, s);
  };
  const prevLen = prev === null ? 0 : String(Math.floor(prev)).length;
  for (const { text, conf } of runs) {
    const digits = text.replace(/\D/g, '');
    if (digits.length < 4 || digits.length > 9) continue;
    add(Number(digits), conf);
    // Zählwerke zeigen oft noch Nachkommastellen (ohne Komma erkannt): vorne die passenden Stellen nehmen
    if (prevLen && digits.length > prevLen) {
      add(Number(digits.slice(0, prevLen)), conf * 0.9);
      add(Number(digits.slice(0, prevLen + 1)), conf * 0.9);
    }
  }
  const all = [...score.values()];
  const plausible = prev === null
    ? all.filter(s => String(s.n).length >= 5)
    : all.filter(s => s.n >= prev && s.n - prev <= GAS_MAX_WEEK);
  const rank = s => s.votes * 100 + s.conf - (prev === null ? 0 : Math.abs(s.n - prev - typical) / 50);
  plausible.sort((a, b) => rank(b) - rank(a));
  const best = plausible[0] || null;
  const others = all.filter(s => s !== best && String(s.n).length >= 4).sort((a, b) => b.votes - a.votes || b.conf - a.conf).slice(0, 4).map(s => s.n);
  return { value: best ? best.n : null, sure: !!best && prev !== null, others };
}

async function readMeter(blob) {
  ocr = { busy: true, text: 'Lese den Zählerstand …' };
  gasRefresh();
  try {
    const worker = await ocrReady();
    const img = await createImageBitmap(blob);
    const prev = gasPrev();
    const runs = [];
    let r = null;
    for (let i = 0; i < OCR_PASSES.length; i++) {
      ocr.text = `Lese den Zählerstand … ${Math.round((100 * i) / OCR_PASSES.length)} %`;
      if ($('#gasOcr')) $('#gasOcr').innerHTML = ocrHtml();
      const { data } = await worker.recognize(ocrVariant(img, OCR_PASSES[i]));
      for (const l of data.lines || []) runs.push({ text: l.text, conf: l.confidence });
      for (const wd of data.words || []) runs.push({ text: wd.text, conf: wd.confidence });
      r = pickReading(runs, prev, gasTypical());
      if (r.sure && i >= 1) break; // passt zur Vorwoche und wurde schon in zwei Varianten gesucht
    }
    if (img.close) img.close();
    if (r.value !== null) {
      state.gas.draft = String(r.value);
      save();
      ocr = {
        sure: r.sure,
        value: r.value,
        others: r.others,
        text: r.sure
          ? `✓ Abgelesen: ${fmtNum(r.value)} – passt zur Vorwoche. Kurz mit dem Foto vergleichen.`
          : `Abgelesen: ${fmtNum(r.value)} – bitte mit dem Foto vergleichen.`,
      };
    } else {
      ocr = { sure: false, others: r.others, text: 'Den Stand konnte ich nicht sicher lesen. Bitte eintippen oder eine Zahl unten antippen.' };
    }
  } catch (err) {
    console.error(err);
    ocr = { sure: false, text: 'Ablesen hat nicht geklappt (' + err.message + '). Bitte den Stand eintippen.' };
  }
  if (state.ui.mode === 'gas') renderGas();
}

// Foto: verkleinert in der IndexedDB, bis der Zählerstand gespeichert ist
const gasFileInput = document.createElement('input');
gasFileInput.type = 'file';
gasFileInput.accept = 'image/*';
gasFileInput.id = 'gasInput';
gasFileInput.hidden = true;
document.body.append(gasFileInput);
gasFileInput.addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let blob;
  try {
    blob = await shrinkImage(file, GAS_PHOTO_MAX);
    await putPhoto(GAS_PHOTO, blob);
    gasPhotoLoaded(blob);
  } catch (err) {
    alert('Foto konnte nicht gespeichert werden: ' + err.message);
    return;
  }
  await readMeter(blob);
});
function gasPickPhoto(camera) {
  if (camera) gasFileInput.setAttribute('capture', 'environment');
  else gasFileInput.removeAttribute('capture');
  gasFileInput.click();
}

main.addEventListener('click', e => {
  if (state.ui.mode !== 'gas') return;
  const b = e.target.closest('[data-act]');
  if (!b) return;
  switch (b.dataset.act) {
    case 'gas-cam': return gasPickPhoto(true);
    case 'gas-gal': return gasPickPhoto(false);
    case 'gas-save': return gasSave();
    case 'gas-del': return gasDelete(b.dataset.gas);
    case 'gas-discard': return gasDiscard();
    case 'gas-share': return gasShare(b.dataset.gas);
    case 'gas-pick':
      state.gas.draft = b.dataset.n;
      save();
      ocr = { ...ocr, text: `Übernommen: ${fmtNum(Number(b.dataset.n))}`, sure: true };
      return renderGas();
  }
});

// Eingaben werden sofort gemerkt (Foto an der Säule, Formular später im Büro)
main.addEventListener('input', e => {
  if (state.ui.mode !== 'gas') return;
  const g = state.gas;
  if (e.target.id === 'gasNow') g.draft = e.target.value;
  else if (e.target.id === 'gasPrev') g.prevDraft = e.target.value;
  else if (e.target.id === 'gasPrice') g.price = parseNum(e.target.value);
  else if (e.target.id === 'gasAbzug') g.abzug = e.target.value;
  else return;
  save();
  gasHint('');
  $('#gasPaper').innerHTML = paperHtml();
});
