'use strict';
// Lieferschein (Packzettel) von Tabacon lesen: Foto → Texterkennung (Tesseract, offline) → Positionen.
// Das Foto ist oft schräg oder das Papier gewölbt. Deshalb werden die Spalten (Artikelnummer links,
// Einzel- und Gesamtpreis rechts) getrennt gesammelt und in ihrer Reihenfolge zugeordnet, nicht nach
// gleicher Höhe. Jede Zeile wird gerechnet geprüft (Menge × Einzel = Gesamt, Summe unten).

const LS_PREIS = /^(\d{1,4})[,.](\d{1,2})$/;
const LS_BREITE = 2400; // Bildbreite für die Erkennung

const lsMedian = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
const lsMitte = w => (w.y0 + w.y1) / 2;
const lsCent = s => Math.round(parseFloat(s.replace(',', '.')) * 100);

// Gebindegröße aus der Bezeichnung („Eve 120 Box 10 x 20 Stk“ → 10)
function lsGebinde(name) {
  const m = /(\d{1,2})\s*x\s*\d{1,3}/i.exec(name || '');
  return m ? parseInt(m[1], 10) : null;
}

// Einheit grob erkennen (Texterkennung liest z. B. „GEBINDES“ statt „GEBINDE8“)
function lsEinheit(t) {
  const s = (t || '').toUpperCase();
  if (/GEB|BINDE|NDE\d/.test(s)) return 'Gebinde';
  if (/P.CKCH|CKCHEN/.test(s)) return 'Päckchen';
  if (/ST.CK|TUCK|TOCK/.test(s)) return 'Stück';
  return '';
}

// Reihenfolge-Zuordnung zweier Spalten (Liste von y-Werten) mit unbekanntem, langsam wanderndem Versatz.
// Ergebnis: Paare [i, j] (i in a, j in b), Lücken erlaubt.
function lsAusrichten(a, b, zeile) {
  if (!a.length || !b.length) return [];
  let best = null;
  const y0 = a[0], hoehe = Math.max(1, a[a.length - 1] - a[0]);
  // Versatz d(y) = d0 + drift · (y − y0) / Tabellenhöhe: oben und unten darf er unterschiedlich sein
  for (let d0 = -1.6 * zeile; d0 <= 1.6 * zeile; d0 += zeile / 10) for (let drift = -2 * zeile; drift <= 2 * zeile; drift += zeile / 5) {
    const d = y => d0 + drift * (y - y0) / hoehe;
    const n = a.length, m = b.length, LUECKE = 0.7;
    const K = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
    const W = Array.from({ length: n + 1 }, () => new Int8Array(m + 1));
    for (let i = 1; i <= n; i++) { K[i][0] = i * LUECKE; W[i][0] = 1; }
    for (let j = 1; j <= m; j++) { K[0][j] = j * LUECKE; W[0][j] = 2; }
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
      const passt = Math.abs(b[j - 1] - a[i - 1] - d(a[i - 1])) / zeile;
      const k0 = passt < 0.6 ? K[i - 1][j - 1] + passt : Infinity;
      const k1 = K[i - 1][j] + LUECKE, k2 = K[i][j - 1] + LUECKE;
      if (k0 <= k1 && k0 <= k2) { K[i][j] = k0; W[i][j] = 0; }
      else if (k1 <= k2) { K[i][j] = k1; W[i][j] = 1; }
      else { K[i][j] = k2; W[i][j] = 2; }
    }
    if (!best || K[n][m] < best.k) {
      const paare = [];
      for (let i = n, j = m; i > 0 || j > 0;) {
        const w = W[i][j];
        if (w === 0) { paare.unshift([i - 1, j - 1]); i--; j--; } else if (w === 1) i--; else j--;
      }
      best = { k: K[n][m], paare };
    }
  }
  return best.paare;
}

// Wörter (mit Rahmen) → Zettel. words: [{ t, x0, y0, x1, y1, l }], l = Oberkante der Tesseract-Zeile
function lsAuswerten(words, text = '') {
  const W = words.filter(w => w.t && w.t.trim());
  const breite = Math.max(1, ...W.map(w => w.x1));
  const hoehe = lsMedian(W.filter(w => /^\d{3,5}$/.test(w.t)).map(w => w.y1 - w.y0)) || 30;

  // Zeilen von Tesseract (für Namen: die Wörter direkt hinter der Artikelnummer)
  const zeilen = new Map();
  for (const w of W) { if (!zeilen.has(w.l)) zeilen.set(w.l, []); zeilen.get(w.l).push(w); }
  for (const z of zeilen.values()) z.sort((a, b) => a.x0 - b.x0);

  const summe = W.find(w => /^Su[mn]{1,2}e$/i.test(w.t));
  const yEnde = summe ? lsMitte(summe) : Infinity;

  // Linke Spalte: Artikelnummer, rechts daneben (kleiner Abstand) beginnt die Bezeichnung
  const links = [];
  for (const z of zeilen.values()) {
    for (let i = 0; i < z.length - 1; i++) {
      const w = z[i], n = z[i + 1];
      if (!/^\d{1,5}$/.test(w.t) || w.x0 > breite * 0.45 || lsMitte(w) > yEnde + hoehe) continue;
      if (!/^\d?[A-Za-zÄÖÜäöü&]/.test(n.t) || n.x0 - w.x1 > hoehe * 1.5) continue;
      const teile = [];
      for (let k = i + 1; k < z.length; k++) {
        if (k > i + 1 && z[k].x0 - z[k - 1].x1 > hoehe * 1.6) break;
        if (z[k].x0 > breite * 0.62) break;
        teile.push(z[k].t);
      }
      const name = teile.join(' ').replace(/^1QOS\b/, 'IQOS').trim();
      if (name.length >= 4) links.push({ nr: w.t, nrC: w.c == null ? 50 : w.c, name, y: lsMitte(w) });
      break;
    }
  }
  links.sort((a, b) => a.y - b.y);

  // Rechte Spalten: Preise; in Einzel (links) und Gesamt (rechts) trennen
  const preise = W.filter(w => LS_PREIS.test(w.t) && w.x0 > breite * 0.55 && lsMitte(w) < yEnde + hoehe * 2.5);
  const xs = preise.map(w => (w.x0 + w.x1) / 2);
  let cE = Math.min(...xs), cG = Math.max(...xs);
  for (let r = 0; r < 8 && preise.length; r++) {
    const e = xs.filter(x => Math.abs(x - cE) <= Math.abs(x - cG)), g = xs.filter(x => Math.abs(x - cE) > Math.abs(x - cG));
    if (e.length) cE = e.reduce((s, x) => s + x, 0) / e.length;
    if (g.length) cG = g.reduce((s, x) => s + x, 0) / g.length;
  }
  const istG = w => Math.abs((w.x0 + w.x1) / 2 - cG) < Math.abs((w.x0 + w.x1) / 2 - cE);
  const E = preise.filter(w => !istG(w)).sort((a, b) => lsMitte(a) - lsMitte(b));
  const G = preise.filter(istG).sort((a, b) => lsMitte(a) - lsMitte(b));

  // Einzel und Gesamt stehen nah beieinander → nach Höhe paaren
  const rechts = [];
  const genutzt = new Set();
  for (const g of G) {
    let best = null;
    for (const e of E) {
      if (genutzt.has(e)) continue;
      const dy = Math.abs(lsMitte(e) - lsMitte(g));
      if (dy < hoehe * 0.9 && (!best || dy < best.dy)) best = { e, dy };
    }
    if (best) genutzt.add(best.e);
    rechts.push({ e: best ? best.e : null, g, y: lsMitte(g) });
  }
  for (const e of E) if (!genutzt.has(e)) rechts.push({ e, g: null, y: lsMitte(e) });
  rechts.sort((a, b) => a.y - b.y);

  // Einheit: Wort links neben dem Einzelpreis in derselben Tesseract-Zeile
  const einheitBei = p => {
    const w = p.e || p.g;
    const z = [...zeilen.values()].find(z => z.includes(w));
    const vor = z ? z.filter(x => x.x1 <= w.x0 && x.x0 > breite * 0.55) : [];
    return lsEinheit(vor.map(x => x.t).join(' '));
  };

  // Summenzeile = letzte rechte Zeile ohne Einzelpreis, deren Betrag zur Summe der anderen passt
  let summeCent = null;
  if (rechts.length && !rechts[rechts.length - 1].e) {
    summeCent = lsCent(rechts.pop().g.t);
  }
  const summeMenge = (() => {
    if (!summe) return null;
    const z = zeilen.get(summe.l) || [];
    const n = z.filter(w => /^\d{1,4}$/.test(w.t) && w.x0 > summe.x1);
    return n.length ? parseInt(n[0].t, 10) : null;
  })();

  const zeile = lsMedian(links.slice(1).map((l, i) => l.y - links[i].y)) || hoehe * 1.6;
  const paare = lsAusrichten(links.map(l => l.y), rechts.map(r => r.y), zeile);

  const rows = links.map(l => ({ nr: l.nr, nrC: l.nrC, name: l.name, menge: null, einzel: null, gesamt: null, einheit: '', sicher: false }));
  for (const [i, j] of paare) {
    const r = rechts[j], row = rows[i];
    row.einzel = r.e ? lsCent(r.e.t) : null;
    row.gesamt = r.g ? lsCent(r.g.t) : null;
    row.einheit = einheitBei(r);
  }
  for (const row of rows) lsPruefen(row);

  // Genau eine Zeile ohne Gesamt? Dann aus der Summe ergänzen
  const offen = rows.filter(r => r.gesamt == null && r.einzel);
  if (summeCent != null && offen.length === 1) {
    const rest = summeCent - rows.reduce((s, r) => s + (r.gesamt || 0), 0);
    if (rest > 0 && rest % offen[0].einzel === 0) { offen[0].gesamt = rest; lsPruefen(offen[0]); offen[0].ausSumme = true; }
  }

  const behaelter = /Beh\S*\s+(\d{1,2})\s*v\S*\s*(\d{1,2})/i.exec(text);
  const auftrag = /\b(\d{7})\b/.exec(text.slice(Math.max(0, text.search(/Auftrag/i) - 200)) || '');
  const datum = /Lieferdatum\D{0,12}(\d\d)\.\s?(\d\d)\.\s?(\d\d)/i.exec(text);
  return lsSumme({
    rows, summeCent, summeMenge,
    behaelter: behaelter ? { nr: +behaelter[1], von: +behaelter[2] } : null,
    auftrag: auftrag ? auftrag[1] : null,
    datum: datum ? `20${datum[3]}-${datum[2]}-${datum[1]}` : null,
  });
}

// Alles sicher, wenn jede Zeile aufgeht und Menge und Betrag zusammen die Summenzeile ergeben
function lsSumme(z) {
  z.summeOk = z.rows.length > 0 && z.summeCent != null && z.rows.every(r => r.sicher)
    && z.rows.reduce((s, r) => s + r.gesamt, 0) === z.summeCent
    && (z.summeMenge == null || z.rows.reduce((s, r) => s + r.menge, 0) === z.summeMenge);
  return z;
}

// Ähnlichkeit zweier Bezeichnungen (Buchstabenpaare, 0…1) – Texterkennung liest mal „Rot“, mal „Rol“
function lsAehnlich(a, b) {
  const paare = s => { const t = s.toLowerCase().replace(/[^a-z0-9äöü]/g, ''), m = new Map(); for (let i = 0; i < t.length - 1; i++) m.set(t.slice(i, i + 2), (m.get(t.slice(i, i + 2)) || 0) + 1); return m; };
  const A = paare(a), B = paare(b);
  let gleich = 0, n = 0;
  for (const [k, v] of A) { gleich += Math.min(v, B.get(k) || 0); n += v; }
  for (const v of B.values()) n += v;
  return n ? 2 * gleich / n : 0;
}

// Menge aus Gesamt ÷ Einzel; sicher nur, wenn das glatt aufgeht
function lsPruefen(row) {
  row.sicher = false;
  if (!row.einzel || !row.gesamt) return row;
  const q = row.gesamt / row.einzel;
  if (Number.isInteger(q) && q >= 1 && q < 1000) { row.menge = q; row.sicher = true; }
  return row;
}

// Zwei Lesungen desselben Fotos zusammenführen: unsichere Zeilen aus der zweiten ergänzen
function lsZusammen(a, b) {
  if (!b) return a;
  // Gleiche Zeile = gleiche oder sehr ähnliche Bezeichnung (die Artikelnummer kann verlesen sein)
  const frei = new Set(b.rows);
  const partner = row => {
    let best = null;
    for (const r of frei) {
      const s = r.nr === row.nr ? 1 : lsAehnlich(r.name, row.name);
      if (s >= 0.8 && (!best || s > best.s)) best = { r, s };
    }
    if (best) frei.delete(best.r);
    return best && best.r;
  };
  for (const row of a.rows) {
    const andere = partner(row);
    if (!andere) continue;
    if (andere.nr !== row.nr && (andere.nrC || 0) > (row.nrC || 0)) { row.nr = andere.nr; row.nrC = andere.nrC; }
    if (!row.sicher && andere.sicher) Object.assign(row, { menge: andere.menge, einzel: andere.einzel, gesamt: andere.gesamt, einheit: andere.einheit || row.einheit, sicher: true });
  }
  for (const r of frei) if (r.sicher) a.rows.push({ ...r });
  for (const k of ['summeCent', 'summeMenge', 'behaelter', 'auftrag', 'datum']) if (a[k] == null) a[k] = b[k];
  return lsSumme(a);
}

// ---------- Texterkennung ----------

let lsWorker = null;

async function lsBild(blob, adaptiv) {
  const img = await createImageBitmap(blob);
  const f = LS_BREITE / img.width;
  const c = document.createElement('canvas');
  c.width = LS_BREITE; c.height = Math.round(img.height * f);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.filter = 'grayscale(1) contrast(1.4)';
  g.drawImage(img, 0, 0, c.width, c.height);
  g.filter = 'none';
  if (adaptiv) lsAdaptiv(g, c.width, c.height);
  return c;
}

// Schwelle je Bildpunkt gegen den Mittelwert der Umgebung (gleicht Schatten und Lichtverlauf aus)
function lsAdaptiv(g, w, h, r = 24, k = 0.12) {
  const d = g.getImageData(0, 0, w, h), p = d.data, I = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let s = 0;
    for (let x = 0; x < w; x++) { s += p[(y * w + x) * 4]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s; }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    const m = (I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
    const i = (y * w + x) * 4;
    p[i] = p[i + 1] = p[i + 2] = p[i] < m * (1 - k) ? 0 : 255;
  }
  g.putImageData(d, 0, 0);
}

async function lsErkennen(canvas) {
  if (!lsWorker) {
    if (!window.Tesseract) await loadScript(OCR_DIR + 'tesseract.min.js');
    lsWorker = await Tesseract.createWorker('eng', 1, {
      workerPath: OCR_DIR + 'worker.min.js', corePath: OCR_DIR, langPath: OCR_DIR, gzip: true, workerBlobURL: false,
    });
    await lsWorker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
  }
  const { data } = await lsWorker.recognize(canvas, {}, { blocks: true });
  const words = [];
  for (const b of data.blocks || []) for (const pa of b.paragraphs) for (const li of pa.lines) for (const w of li.words) {
    words.push({ t: w.text, c: w.confidence, x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1, l: li.bbox.y0 });
  }
  return lsAuswerten(words, data.text);
}

// Ein Foto lesen; ist nicht alles sicher, ein zweiter Durchgang mit anderer Bildaufbereitung
async function zettelLesen(blob) {
  let z = await lsErkennen(await lsBild(blob, false));
  if (!z.summeOk) z = lsZusammen(z, await lsErkennen(await lsBild(blob, true)));
  return z;
}

// ---------- Lieferung prüfen: letzte Bestellung ↔ gelesene Zettel ----------

const LS_SUP = 'tabacon'; // bisher nur Tabacon-Zettel (Lekkerland hat ein anderes Layout)
const lsDlg = $('#lsDlg');
const prDlg = $('#prDlg');
let lsEntryId = null;
let lsMeldung = '';
let lsLaeuft = false;

const euro = c => (c / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const lsEntry = () => state.history.find(e => e.id === lsEntryId);
const letzteBestellung = sup => [...state.history].reverse().find(e => e.sup === sup);
const produktMitNr = (sup, nr) => state.route.find(p => isProduct(p) && p.art[sup] === nr);

// Knöpfe unter der Bestellliste (neben „Frühere Bestellungen“)
function lieferButtons() {
  let html = '';
  if (state.ui.supplier === LS_SUP && letzteBestellung(LS_SUP)) html += '<button class="btn big ghost" data-act="lieferung">📦 Lieferung prüfen</button>';
  const offen = state.waren.aenderungen.filter(a => !a.erledigt).length;
  if (offen) html += `<button class="btn big ghost" data-act="preise">💶 Preisänderungen (${offen})</button>`;
  return html;
}

function openLieferung(id) {
  const e = id ? state.history.find(x => x.id === id) : letzteBestellung(LS_SUP);
  if (!e) return;
  lsEntryId = e.id;
  lsMeldung = '';
  renderLieferung();
  if (!lsDlg.open) lsDlg.showModal();
  lsDlg.scrollTop = 0;
}

// Geliefert je Artikelnummer (über alle Zettel); menge null = auf einem Zettel unklar
function geliefert(e) {
  const m = new Map();
  for (const z of e.lieferung ? e.lieferung.zettel : []) for (const r of z.rows) {
    const d = m.get(r.nr) || { nr: r.nr, name: r.name, menge: 0, einheit: r.einheit };
    d.menge = d.menge == null || r.menge == null ? null : d.menge + r.menge;
    m.set(r.nr, d);
  }
  return m;
}

// Abgleich: was passt, was weicht ab, was ist noch keinem Workie-Produkt zugeordnet
function abgleich(e) {
  const del = geliefert(e);
  const benutzt = new Set();
  const passt = [], abw = [];
  const bestellt = [...e.items.map(it => ({ ...it, na: false })), ...(e.na || []).map(it => ({ ...it, na: true }))];
  for (const it of bestellt) {
    const p = state.route.find(x => x.id === it.id);
    const nr = p ? p.art[e.sup] : '';
    const d = nr ? del.get(nr) : null;
    if (d) benutzt.add(nr);
    if (it.na) {
      if (d) abw.push({ art: 'na', it, d, text: `als „nicht verfügbar“ markiert, aber ${d.menge ?? '?'}× geliefert` });
      continue;
    }
    if (!d) abw.push({ art: 'fehlt', it, text: nr ? 'fehlt auf den Zetteln' : 'noch keinem Zettel-Artikel zugeordnet' });
    else if (d.menge == null) abw.push({ art: 'unklar', it, d, text: 'Menge auf dem Zettel unklar' });
    else if (d.menge !== it.qty) abw.push({ art: 'menge', it, d, text: `bestellt ${it.qty}×, geliefert ${d.menge}×` });
    else passt.push({ it, d });
  }
  const zuordnen = [], extra = [];
  for (const d of del.values()) {
    if (benutzt.has(d.nr)) continue;
    if (produktMitNr(e.sup, d.nr)) extra.push({ art: 'extra', d, text: `nicht bestellt, ${d.menge ?? '?'}× geliefert` });
    else zuordnen.push(d);
  }
  return { passt, abw: [...abw, ...extra], zuordnen };
}

// Vorschlag: bestelltes Produkt ohne Artikelnummer mit der ähnlichsten Bezeichnung
function vorschlag(e, d) {
  let best = null;
  for (const it of e.items) {
    const p = state.route.find(x => x.id === it.id);
    if (!p || p.art[e.sup]) continue;
    const s = lsAehnlich(p.name, d.name);
    if (s >= 0.35 && (!best || s > best.s)) best = { p, s };
  }
  return best && best.p;
}

function renderLieferung() {
  const e = lsEntry();
  if (!e) return;
  const zettel = e.lieferung ? e.lieferung.zettel : [];
  const von = Math.max(0, ...zettel.map(z => z.von || 0));
  const da = new Set(zettel.map(z => z.behaelter).filter(Boolean));
  const fehlend = von ? Array.from({ length: von }, (_, i) => i + 1).filter(n => !da.has(n)) : [];
  const a = abgleich(e);
  const produkte = state.route.filter(p => isProduct(p) && p.sup[e.sup]).sort(byName);

  const zeile = (x, cls) => `<li class="ls-row ${cls}"><span class="name">${esc(x.it ? x.it.name : x.d.name)}${x.d && x.it ? `<small>Zettel: ${esc(x.d.nr)} ${esc(x.d.name)}</small>` : x.d ? `<small>Art.-Nr. ${esc(x.d.nr)}</small>` : ''}</span><span class="ls-text">${esc(x.text)}</span></li>`;
  const unklar = zettel.flatMap(z => z.rows.filter(r => r.menge == null).map(r => ({ z, r })));

  $('#lsBody').innerHTML = `
    <p class="hint">Bestellung vom ${fmtDateTime(e.at)} · ${e.items.length === 1 ? '1 Produkt' : e.items.length + ' Produkte'}</p>
    <div class="ls-fotos">
      <label class="btn big${lsLaeuft ? ' disabled' : ''}">📷 Zettel fotografieren<input type="file" accept="image/*" capture="environment" id="lsKamera" hidden ${lsLaeuft ? 'disabled' : ''}></label>
      <label class="btn big ghost${lsLaeuft ? ' disabled' : ''}">🖼️ Aus der Galerie<input type="file" accept="image/*" multiple id="lsGalerie" hidden ${lsLaeuft ? 'disabled' : ''}></label>
    </div>
    <p class="ls-meldung" id="lsMeldung" role="status">${lsMeldung}</p>
    <p class="hint">Gerade von oben, ganzes Blatt, scharf. Jeder Zettel wird gerechnet geprüft (Menge × Preis = Gesamt, Summe unten).</p>
    ${zettel.length ? `<h3>Gelesene Zettel (${zettel.length}${von ? ` von ${von}` : ''})</h3>
      <ul class="ls-zettel">${zettel.map(z => `<li><span>${z.behaelter ? `Behälter ${z.behaelter}${z.von ? ` von ${z.von}` : ''}` : 'Zettel'} · ${z.rows.length} Positionen</span>
        <button type="button" class="icon-btn" data-ls-del="${esc(z.id)}" aria-label="Zettel entfernen">✕</button></li>`).join('')}</ul>
      ${fehlend.length ? `<p class="hint">Noch nicht gelesen: Behälter ${fehlend.join(', ')}</p>` : ''}` : ''}
    ${unklar.length ? `<h3>Menge unklar – bitte vom Zettel abschreiben</h3>
      <ul class="ls-list">${unklar.map(({ z, r }) => `<li class="ls-row warn"><span class="name">${esc(r.nr)} ${esc(r.name)}</span>
        <input type="number" inputmode="numeric" min="0" class="ls-menge" data-ls-z="${esc(z.id)}" data-ls-nr="${esc(r.nr)}" placeholder="Menge"></li>`).join('')}</ul>` : ''}
    ${a.zuordnen.length ? `<h3>Zuordnen (${a.zuordnen.length})</h3>
      <p class="hint">Welches Workie-Produkt ist das? Das merkt sich Workie für die nächsten Lieferungen.</p>
      <ul class="ls-list">${a.zuordnen.map(d => {
        const v = vorschlag(e, d);
        return `<li class="ls-map"><span class="name">${esc(d.name)}<small>Art.-Nr. ${esc(d.nr)} · ${d.menge ?? '?'}× geliefert</small></span>
          <select data-ls-map="${esc(d.nr)}"><option value="">– wählen –</option>${produkte.map(p => `<option value="${p.id}"${v && v.id === p.id ? ' selected' : ''}>${esc(p.name)}${p.art[e.sup] ? ` (${esc(p.art[e.sup])})` : ''}</option>`).join('')}</select></li>`;
      }).join('')}</ul>
      <button type="button" class="btn big" data-ls-act="zuordnen">Zuordnung speichern</button>` : ''}
    ${zettel.length ? `<h3>${a.abw.length ? `Abweichungen (${a.abw.length})` : 'Keine Abweichungen ✓'}</h3>
      ${a.abw.length && fehlend.length ? '<p class="hint">„Fehlt“ kann sich noch ändern, solange nicht alle Zettel gelesen sind.</p>' : ''}
      <ul class="ls-list">${a.abw.map(x => zeile(x, x.art === 'extra' ? 'info' : 'warn')).join('')}</ul>
      <details class="ls-ok"><summary>Passt (${a.passt.length})</summary><ul class="ls-list">${a.passt.map(x => zeile({ ...x, text: `${x.it.qty}× ✓` }, 'ok')).join('')}</ul></details>` : ''}`;
}

// Ein Foto lesen und als Zettel an die Bestellung hängen
async function zettelHinzu(file) {
  const e = lsEntry();
  const z = await zettelLesen(file);
  if (!z.rows.length) return 'nicht lesbar';
  if (!e.lieferung) e.lieferung = { zettel: [] };
  const rows = z.rows.map(r => ({ nr: r.nr, name: r.name, menge: r.sicher ? r.menge : null, einzel: r.einzel, gesamt: r.sicher ? r.gesamt : null, einheit: r.einheit }));
  const neu = { id: newId(), at: Date.now(), behaelter: z.behaelter ? z.behaelter.nr : null, von: z.behaelter ? z.behaelter.von : null, auftrag: z.auftrag, rows };
  // Denselben Behälter nochmal fotografiert: alten Stand ersetzen
  const alt = neu.behaelter ? e.lieferung.zettel.findIndex(x => x.behaelter === neu.behaelter) : -1;
  if (alt >= 0) e.lieferung.zettel.splice(alt, 1, neu);
  else e.lieferung.zettel.push(neu);
  preiseMerken(e.sup, z.rows.filter(r => r.sicher));
  save();
  const name = neu.behaelter ? `Behälter ${neu.behaelter}` : 'Zettel';
  return z.summeOk ? `✓ ${name}: ${rows.length} Positionen, Summe passt` : `⚠ ${name}: ${rows.length} Positionen gelesen, aber nicht alles sicher. Unklare Mengen unten eintragen oder neu fotografieren.`;
}

async function fotosLesen(files) {
  if (!files.length || lsLaeuft) return;
  lsLaeuft = true;
  const meldungen = [];
  try {
    for (const [i, f] of [...files].entries()) {
      lsMeldung = `Zettel ${files.length > 1 ? `${i + 1} von ${files.length} ` : ''}wird gelesen … (dauert ein paar Sekunden)`;
      renderLieferung();
      try {
        const m = await zettelHinzu(f);
        meldungen.push(m === 'nicht lesbar' ? '✗ Ein Foto war nicht lesbar – bitte schärfer, gerade von oben und mit dem ganzen Blatt fotografieren.' : m);
      } catch (err) {
        console.error(err);
        meldungen.push('✗ Texterkennung fehlgeschlagen: ' + err.message);
      }
    }
  } finally {
    lsLaeuft = false;
    lsMeldung = meldungen.map(esc).join('<br>');
    renderLieferung();
    render();
  }
}

// Preise merken; weicht ein Preis vom letzten bekannten ab, kommt er in „Preisänderungen“
function preiseMerken(sup, rows) {
  const w = state.waren;
  for (const r of rows) {
    if (r.einzel == null) continue;
    const key = `${sup}:${r.nr}`;
    const prev = w.preise[key];
    if (prev && prev.cent !== r.einzel) {
      const offen = w.aenderungen.find(a => !a.erledigt && a.sup === sup && a.nr === r.nr);
      if (offen) {
        offen.neu = r.einzel;
        offen.at = Date.now();
        if (offen.neu === offen.alt) w.aenderungen.splice(w.aenderungen.indexOf(offen), 1);
      } else {
        w.aenderungen.push({ id: newId(), sup, nr: r.nr, name: r.name, einheit: r.einheit, gebinde: lsGebinde(r.name), alt: prev.cent, neu: r.einzel, at: Date.now(), erledigt: null });
      }
    }
    w.preise[key] = { name: r.name, einheit: r.einheit, cent: r.einzel, at: Date.now() };
  }
}

lsDlg.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'lsKamera' || t.id === 'lsGalerie') {
    const files = [...t.files];
    t.value = '';
    fotosLesen(files);
  } else if (t.classList.contains('ls-menge')) {
    const n = parseInt(t.value, 10);
    const z = lsEntry().lieferung.zettel.find(x => x.id === t.dataset.lsZ);
    const r = z && z.rows.find(x => x.nr === t.dataset.lsNr && x.menge == null);
    if (!r || !(n >= 0)) return;
    r.menge = n;
    if (r.einzel != null) r.gesamt = n * r.einzel;
    save();
    renderLieferung();
  }
});

lsDlg.addEventListener('click', async e => {
  const del = e.target.closest('[data-ls-del]');
  if (del) {
    const en = lsEntry();
    if (!await ask({ title: 'Zettel entfernen?', text: 'Die gelesenen Positionen dieses Zettels werden aus dem Abgleich genommen.', yes: 'Entfernen', no: 'Abbrechen', danger: true })) return;
    en.lieferung.zettel = en.lieferung.zettel.filter(z => z.id !== del.dataset.lsDel);
    save();
    renderLieferung();
    return;
  }
  if (e.target.closest('[data-ls-act="zuordnen"]')) {
    const en = lsEntry();
    for (const sel of lsDlg.querySelectorAll('[data-ls-map]')) {
      if (!sel.value) continue;
      const nr = sel.dataset.lsMap;
      for (const p of state.route) if (isProduct(p) && p.art[en.sup] === nr) p.art[en.sup] = '';
      const p = state.route.find(x => x.id === sel.value);
      if (p) p.art[en.sup] = nr;
    }
    save();
    renderLieferung();
  }
});

// ---------- Preisänderungen ----------

function preisZeile(a) {
  const hoch = a.neu > a.alt;
  const proSchachtel = a.einheit === 'Gebinde' && a.gebinde > 1;
  const preis = c => euro(proSchachtel ? Math.round(c / a.gebinde) : c);
  return `<li class="pr-row${a.erledigt ? ' done' : ''}">
    <div class="name">${esc(a.name)}<small>Art.-Nr. ${esc(a.nr)} · ${fmtDate(a.at)}${proSchachtel ? ` · Gebinde ${euro(a.alt)} → ${euro(a.neu)}` : ''}</small></div>
    <div class="pr-preis ${hoch ? 'hoch' : 'runter'}">${preis(a.alt)} → <b>${preis(a.neu)}</b> ${hoch ? '▲' : '▼'}${proSchachtel ? ' <small>je Schachtel</small>' : ''}</div>
    ${a.erledigt ? `<small class="hint">in der Kasse geändert am ${fmtDate(a.erledigt)}</small>` : `<button type="button" class="btn small" data-pr="${esc(a.id)}">✓ In der Kasse geändert</button>`}
  </li>`;
}

const fmtDate = ts => new Date(ts).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });

function renderPreise() {
  const alle = state.waren.aenderungen;
  const offen = alle.filter(a => !a.erledigt).reverse();
  const fertig = alle.filter(a => a.erledigt).sort((x, y) => y.erledigt - x.erledigt).slice(0, 30);
  $('#prBody').innerHTML = `
    <p class="hint">Verkaufspreise (KVP) laut Lieferschein, die sich seit der letzten Lieferung geändert haben. Nach dem Ändern in der Kasse abhaken.</p>
    ${offen.length ? `<ul class="pr-list">${offen.map(preisZeile).join('')}</ul>
      <button type="button" class="btn big ghost" data-pr-act="teilen">Liste teilen</button>` : '<p>Keine offenen Preisänderungen ✓</p>'}
    ${fertig.length ? `<details><summary>Erledigt (${fertig.length})</summary><ul class="pr-list">${fertig.map(preisZeile).join('')}</ul></details>` : ''}`;
}

function openPreise() {
  renderPreise();
  prDlg.showModal();
  prDlg.scrollTop = 0;
}

prDlg.addEventListener('click', async e => {
  const b = e.target.closest('[data-pr]');
  if (b) {
    const a = state.waren.aenderungen.find(x => x.id === b.dataset.pr);
    if (a) a.erledigt = Date.now();
    save();
    renderPreise();
    render();
    return;
  }
  if (e.target.closest('[data-pr-act="teilen"]')) {
    const text = 'Preisänderungen laut Lieferschein\n' + state.waren.aenderungen.filter(a => !a.erledigt).map(a => {
      const s = a.einheit === 'Gebinde' && a.gebinde > 1;
      return `${a.nr} ${a.name}: ${euro(s ? Math.round(a.alt / a.gebinde) : a.alt)} → ${euro(s ? Math.round(a.neu / a.gebinde) : a.neu)}${s ? ' je Schachtel' : ''}`;
    }).join('\n');
    if (navigator.share) { try { await navigator.share({ title: 'Preisänderungen', text }); return; } catch (err) { if (err.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text); await ask({ title: 'Kopiert', text: 'Die Liste ist in der Zwischenablage.', yes: 'OK', no: null }); } catch { alert(text); }
  }
});
