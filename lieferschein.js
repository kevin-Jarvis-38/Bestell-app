'use strict';
// Lieferschein (Packzettel) von Tabacon lesen: Foto → Texterkennung (Tesseract, offline) → Positionen.
// Das Foto ist oft schräg oder das Papier gewölbt. Deshalb werden die Spalten (Artikelnummer links,
// Einzel- und Gesamtpreis rechts) getrennt gesammelt und in ihrer Reihenfolge zugeordnet, nicht nach
// gleicher Höhe. Jede Zeile wird gerechnet geprüft (Menge × Einzel = Gesamt, Summe unten).

// Betrag mit oder ohne Tausenderpunkt („97,00“, „2.593,00“). Früher fielen Beträge ab 1000 € durch.
const LS_PREIS = /^(?:\d{1,3}(?:\.\d{3})+|\d{1,6})[,.]\d{1,2}$/;
const LS_BREITE = 2400; // Bildbreite für die Erkennung

const lsMedian = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
const lsMitte = w => (w.y0 + w.y1) / 2;
const lsXMitte = w => (w.x0 + w.x1) / 2;
// „2.593,00“ → 259300, „6,5“ → 650 (das letzte Komma bzw. der letzte Punkt trennt die Cent ab)
const lsCent = s => {
  const m = /^(.*)[,.](\d{1,2})$/.exec(s);
  return parseInt(m[1].replace(/\D/g, ''), 10) * 100 + parseInt(m[2].padEnd(2, '0'), 10);
};
const lsSum = (a, f) => a.reduce((s, x) => s + f(x), 0);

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

  // Wort „Summe“ (auch „Sunme“, „SUMME:“); gibt es mehrere, gilt das unterste in der linken Hälfte
  const summe = W.filter(w => /^Su[mn]{1,2}e:?$/i.test(w.t) && w.x0 < breite * 0.5).sort((a, b) => lsMitte(b) - lsMitte(a))[0] || null;
  const yEnde = summe ? lsMitte(summe) : Infinity;

  // Linke Spalte: Artikelnummer, rechts daneben (kleiner Abstand) beginnt die Bezeichnung
  const links = [];
  for (const z of zeilen.values()) {
    for (let i = 0; i < z.length - 1; i++) {
      const w = z[i], n = z[i + 1];
      if (!/^\d{1,5}$/.test(w.t) || w.x0 > breite * 0.45 || lsMitte(w) > yEnde + hoehe) continue;
      if (!/^\d?[A-Za-zÄÖÜäöü&]/.test(n.t) || n.x0 - w.x1 > hoehe * 1.5) continue;
      const teile = [];
      let nameEnde = n.x1;
      for (let k = i + 1; k < z.length; k++) {
        if (k > i + 1 && z[k].x0 - z[k - 1].x1 > hoehe * 1.6) break;
        if (z[k].x0 > breite * 0.62) break;
        teile.push(z[k].t);
        nameEnde = z[k].x1;
      }
      const name = teile.join(' ').replace(/^1QOS\b/, 'IQOS').trim();
      if (name.length >= 4) links.push({ nr: w.t, nrC: w.c == null ? 50 : w.c, name, y: lsMitte(w), nameEnde });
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

  // Gedruckte Menge: ganze Zahl zwischen Bezeichnung und Einzelpreis, auf der Höhe der Zeile.
  // Gesucht wird nach Lage im Bild, nicht nach Tesseract-Zeile (die zerfällt bei schrägen Fotos).
  const xBis = E.length ? Math.min(...E.map(w => w.x0)) - hoehe : breite * 0.75;
  const zahlen = W.filter(w => /^\d{1,4}$/.test(w.t) && w.x1 < xBis);
  const naechsteZahl = (y, xAb, max) => {
    let best = null;
    for (const w of zahlen) {
      const dy = Math.abs(lsMitte(w) - y);
      if (w.x0 > xAb && dy < max && (!best || dy < best.dy)) best = { w, dy };
    }
    return best && best.w;
  };
  for (const l of links) l.mengeWort = naechsteZahl(l.y, l.nameEnde, hoehe * 0.7);
  // Mengenspalte: Ausreißer (weit weg von den anderen gedruckten Mengen) zählen nicht
  const mengeX = lsMedian(links.filter(l => l.mengeWort).map(l => lsXMitte(l.mengeWort)));
  for (const l of links) if (l.mengeWort && Math.abs(lsXMitte(l.mengeWort) - mengeX) > hoehe * 3) l.mengeWort = null;

  // Menge in der Summenzeile: Zahl rechts von „Summe“, auch wenn sie leicht höher/tiefer steht oder die
  // Texterkennung sie in eine eigene Zeile gesteckt hat; bevorzugt die, die unter der Mengenspalte steht.
  const summeMenge = (() => {
    if (!summe) return null;
    const y = lsMitte(summe), belegt = new Set(links.map(l => l.mengeWort));
    const c = zahlen.filter(w => w.x0 > summe.x1 && !belegt.has(w) && Math.abs(lsMitte(w) - y) < hoehe * 1.3);
    if (!c.length) return null;
    c.sort((a, b) => (mengeX ? Math.abs(lsXMitte(a) - mengeX) - Math.abs(lsXMitte(b) - mengeX) : 0) || Math.abs(lsMitte(a) - y) - Math.abs(lsMitte(b) - y));
    return parseInt(c[0].t, 10);
  })();

  const zeile = lsMedian(links.slice(1).map((l, i) => l.y - links[i].y)) || hoehe * 1.6;
  const paare = lsAusrichten(links.map(l => l.y), rechts.map(r => r.y), zeile);

  const rows = links.map(l => {
    const g = l.mengeWort ? parseInt(l.mengeWort.t, 10) : null;
    return { nr: l.nr, nrC: l.nrC, name: l.name, menge: null, einzel: null, gesamt: null, einheit: '', sicher: false, gedruckt: g > 0 ? g : null };
  });
  for (const [i, j] of paare) {
    const r = rechts[j], row = rows[i];
    row.einzel = r.e ? lsCent(r.e.t) : null;
    row.gesamt = r.g ? lsCent(r.g.t) : null;
    row.einheit = einheitBei(r);
  }
  for (const row of rows) lsPruefen(row);

  // Gedruckte Menge widerspricht der Rechnung (Gesamt ÷ Einzel): nur dann der Rechnung glauben, wenn die
  // Summenzeile (Menge und Betrag) sie bestätigt – sonst bleibt die Zeile zur Kontrolle offen.
  const alleSicher = rows.every(r => r.sicher);
  const summenBestaetigt = alleSicher && summeMenge != null && lsSum(rows, r => r.menge) === summeMenge
    && (summeCent == null || lsSum(rows, r => r.gesamt) === summeCent);
  for (const r of rows) {
    if (r.sicher && r.gedruckt != null && r.gedruckt !== r.menge && !summenBestaetigt) {
      r.sicher = false;
      r.hinweis = `gedruckt ${r.gedruckt}, gerechnet ${r.menge}`;
    }
  }

  // Genau eine Zeile ohne Gesamt? Dann aus der Summe ergänzen
  const offen = rows.filter(r => r.gesamt == null && r.einzel);
  if (summeCent != null && offen.length === 1 && rows.filter(r => !r.sicher).length === 1) {
    const rest = summeCent - lsSum(rows, r => r.gesamt || 0);
    const r = offen[0];
    if (rest > 0 && rest % r.einzel === 0 && (r.gedruckt == null || r.gedruckt === rest / r.einzel)) { r.gesamt = rest; lsPruefen(r); r.ausSumme = true; }
  }
  // Genau eine Zeile unklar und die Summenzeile nennt die Gesamtmenge: Rest nehmen, aber nur, wenn eine
  // zweite Angabe passt (gedruckte Menge oder Betrag in der Summenzeile)
  const unklar = rows.filter(r => !r.sicher);
  if (summeMenge != null && unklar.length === 1) {
    const r = unklar[0];
    const rest = summeMenge - lsSum(rows.filter(x => x.sicher), x => x.menge);
    const betragPasst = r.einzel != null && summeCent != null && lsSum(rows.filter(x => x.sicher), x => x.gesamt) + rest * r.einzel === summeCent;
    if (rest > 0 && rest < 1000 && (r.gedruckt === rest || (r.gedruckt == null && betragPasst)) && (r.einzel == null || summeCent == null || betragPasst)) {
      Object.assign(r, { menge: rest, sicher: true, ausSumme: true, hinweis: undefined });
      if (r.einzel != null) r.gesamt = rest * r.einzel;
    }
  }

  // Hinweise für die Kontrolle (Aufbau des Zettels)
  const hinweise = [];
  if (!summe || (summeMenge == null && summeCent == null)) hinweise.push('Summenzeile nicht gefunden');
  else if (summeMenge == null) hinweise.push('Gesamtmenge in der Summenzeile nicht gelesen');
  if (rechts.length > links.length) hinweise.push(`${rechts.length} Preiszeilen, aber nur ${links.length} Artikel erkannt – vermutlich fehlt eine Position`);

  const behaelterM = /Beh\S*\s+(\d{1,2})\s*v\S*\s*(\d{1,2})/i.exec(text);
  let behaelter = behaelterM ? { nr: +behaelterM[1], von: +behaelterM[2] } : null;
  if (behaelter && (!behaelter.nr || !behaelter.von || behaelter.nr > behaelter.von)) {
    hinweise.push(`Behälter-Angabe „${behaelter.nr} von ${behaelter.von}“ ist unmöglich`);
    behaelter = null;
  } else if (!behaelter) hinweise.push('Behälter-Nummer nicht erkannt');
  const auftrag = /\b(\d{7})\b/.exec(text.slice(Math.max(0, text.search(/Auftrag/i) - 200)) || '');
  const datum = /Lieferdatum\D{0,12}(\d\d)\.\s?(\d\d)\.\s?(\d\d)/i.exec(text);
  return lsSumme({
    rows, summeCent, summeMenge, behaelter, hinweise,
    auftrag: auftrag ? auftrag[1] : null,
    datum: datum ? `20${datum[3]}-${datum[2]}-${datum[1]}` : null,
  });
}

// Alles sicher, wenn jede Zeile aufgeht und Menge und/oder Betrag der Summenzeile bestätigt sind
function lsSumme(z) {
  z.summeOk = z.rows.length > 0 && (z.summeCent != null || z.summeMenge != null) && z.rows.every(r => r.sicher)
    && (z.summeCent == null || lsSum(z.rows, r => r.gesamt) === z.summeCent)
    && (z.summeMenge == null || lsSum(z.rows, r => r.menge) === z.summeMenge);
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
  // Hinweise, die der zweite Durchgang erledigt hat, fallen weg
  a.hinweise = (a.hinweise || []).filter(h => !(h.startsWith('Summenzeile') && (a.summeCent != null || a.summeMenge != null))
    && !(h.startsWith('Gesamtmenge') && a.summeMenge != null) && !(h.startsWith('Behälter-Nummer') && a.behaelter));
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

// Geliefert je Artikelnummer (über alle Zettel); menge null = auf einem Zettel unklar,
// unbestaetigt = stammt von einem Zettel, dessen Summenzeile nicht passt
function geliefert(e) {
  const m = new Map();
  for (const z of e.lieferung ? e.lieferung.zettel : []) {
    const unsicher = lsZettelStatus(z).ok === false;
    for (const r of z.rows) {
      const d = m.get(r.nr) || { nr: r.nr, name: r.name, menge: 0, einheit: r.einheit };
      d.menge = d.menge == null || r.menge == null ? null : d.menge + r.menge;
      if (unsicher) d.unbestaetigt = true;
      m.set(r.nr, d);
    }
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
    else if (d.menge !== it.qty) abw.push({ art: 'menge', it, d, text: `bestellt ${it.qty}×, geliefert ${d.menge}×${d.unbestaetigt ? ' (Zettel nicht bestätigt)' : ''}` });
    else if (d.unbestaetigt) abw.push({ art: 'pruefen', it, d, text: `${d.menge}× gelesen, aber der Zettel ist nicht bestätigt – bitte nachzählen` });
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

// Liste der gelesenen Zettel mit Prüfergebnis je Zettel (✕ entfernt ihn)
function zettelListeHtml(zettel) {
  return `<ul class="ls-zettel">${zettel.map(z => {
    const s = lsZettelStatus(z);
    const menge = s.alt ? '' : ` · Menge ${s.menge}${s.offen ? ' + ?' : ''} ${s.ok ? '✓' : '⚠'}`;
    return `<li${s.ok === false ? ' class="warn"' : ''}><span>${esc(lsZettelName(z))} · ${z.rows.length} Positionen${menge}
      ${s.hinweise.map(h => `<small>⚠ ${esc(h)}</small>`).join('')}</span>
      <button type="button" class="icon-btn" data-ls-del="${esc(z.id)}" aria-label="Zettel entfernen">✕</button></li>`;
  }).join('')}</ul>`;
}

// Unklare Mengen zum Abschreiben vom Zettel
function unklarHtml(zettel) {
  const unklar = zettel.flatMap(z => z.rows.filter(r => r.menge == null).map(r => ({ z, r })));
  return unklar.length ? `<h3>Menge unklar – bitte vom Zettel abschreiben</h3>
    <ul class="ls-list">${unklar.map(({ z, r }) => `<li class="ls-row warn"><span class="name">${esc(r.nr)} ${esc(r.name)}${r.hinweis ? `<small>${esc(r.hinweis)}</small>` : ''}</span>
      <input type="number" inputmode="numeric" min="0" class="ls-menge" data-ls-z="${esc(z.id)}" data-ls-nr="${esc(r.nr)}" placeholder="Menge"></li>`).join('')}</ul>` : '';
}

function renderLieferung() {
  const e = lsEntry();
  if (!e) return;
  const zettel = e.lieferung ? e.lieferung.zettel : [];
  const st = lsLieferungStatus(zettel);

  $('#lsBody').innerHTML = `
    <p class="hint">Bestellung vom ${fmtDateTime(e.at)} · ${e.items.length === 1 ? '1 Produkt' : e.items.length + ' Produkte'}</p>
    <div class="ls-fotos">
      <label class="btn big${lsLaeuft ? ' disabled' : ''}">📷 Zettel fotografieren<input type="file" accept="image/*" capture="environment" id="lsKamera" hidden ${lsLaeuft ? 'disabled' : ''}></label>
      <label class="btn big ghost${lsLaeuft ? ' disabled' : ''}">🖼️ Aus der Galerie<input type="file" accept="image/*" multiple id="lsGalerie" hidden ${lsLaeuft ? 'disabled' : ''}></label>
    </div>
    <p class="ls-meldung" id="lsMeldung" role="status">${lsMeldung}</p>
    <p class="hint">Gerade von oben, ganzes Blatt, scharf. Jeder Zettel wird gerechnet geprüft (Menge × Preis = Gesamt, Summe unten).
      Mehrere Behälter nacheinander fotografieren geht bequemer unten unter „Lieferkontrolle“.</p>
    ${zettel.length ? `<h3>Gelesene Zettel (${zettel.length}${st.von ? ` von ${st.von}` : ''})</h3>
      ${zettelListeHtml(zettel)}
      ${st.fehlend.length ? `<p class="hint">Noch nicht gelesen: Behälter ${st.fehlend.join(', ')}</p>` : ''}` : ''}
    ${unklarHtml(zettel)}
    ${abgleichHtml(e)}`;
}

// Abgleich Bestellung ↔ Zettel: Zuordnen, Abweichungen, Passt (e = Bestellung mit e.lieferung.zettel)
function abgleichHtml(e) {
  const zettel = e.lieferung ? e.lieferung.zettel : [];
  const fehlend = lsLieferungStatus(zettel).fehlend;
  const a = abgleich(e);
  const produkte = state.route.filter(p => isProduct(p) && p.sup[e.sup]).sort(byName);
  const zeile = (x, cls) => `<li class="ls-row ${cls}"><span class="name">${esc(x.it ? x.it.name : x.d.name)}${x.d && x.it ? `<small>Zettel: ${esc(x.d.nr)} ${esc(x.d.name)}</small>` : x.d ? `<small>Art.-Nr. ${esc(x.d.nr)}</small>` : ''}</span><span class="ls-text">${esc(x.text)}</span></li>`;
  return `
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
      <ul class="ls-list">${a.abw.map(x => zeile(x, x.art === 'extra' || x.art === 'pruefen' ? 'info' : 'warn')).join('')}</ul>
      <details class="ls-ok"><summary>Passt (${a.passt.length})</summary><ul class="ls-list">${a.passt.map(x => zeile({ ...x, text: `${x.it.qty}× ✓` }, 'ok')).join('')}</ul></details>` : ''}`;
}

// Ein Foto lesen und als Zettel an die Bestellung hängen
async function zettelHinzu(file) {
  const e = lsEntry();
  const z = await zettelLesen(file);
  if (!z.rows.length) return 'nicht lesbar';
  if (!e.lieferung) e.lieferung = { zettel: [] };
  const neu = lsZettelAusLesung(z);
  const rows = neu.rows;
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
    if (!mengeEintragen(lsEntry().lieferung.zettel.find(x => x.id === t.dataset.lsZ), t.dataset.lsNr, t.value)) return;
    save();
    renderLieferung();
  }
});

// Von Hand abgeschriebene Menge eintragen (nur in eine noch unklare Zeile)
function mengeEintragen(z, nr, wert) {
  const n = parseInt(wert, 10);
  const r = z && z.rows.find(x => x.nr === nr && x.menge == null);
  if (!r || !(n >= 0)) return false;
  r.menge = n;
  if (r.einzel != null) r.gesamt = n * r.einzel;
  delete r.hinweis;
  return true;
}

// Zuordnung Artikelnummer ↔ Workie-Produkt aus den Auswahlfeldern in root übernehmen
function zuordnungSpeichern(root, sup) {
  for (const sel of root.querySelectorAll('[data-ls-map]')) {
    if (!sel.value) continue;
    const nr = sel.dataset.lsMap;
    for (const p of state.route) if (isProduct(p) && p.art[sup] === nr) p.art[sup] = '';
    const p = state.route.find(x => x.id === sel.value);
    if (p) p.art[sup] = nr;
  }
  save();
}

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
    zuordnungSpeichern(lsDlg, lsEntry().sup);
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

// ---------- Zettel und Lieferungen prüfen (ohne Oberfläche, die Tests rufen das direkt auf) ----------

const lsZettelName = z => (z.behaelter ? `Behälter ${z.behaelter}${z.von ? ` von ${z.von}` : ''}` : 'Zettel ohne Behälter-Nr.');

// Gelesenen Zettel so ablegen, wie er gespeichert wird. Unsichere Mengen werden NICHT übernommen (menge null),
// damit nie ein plausibel aussehender, aber falscher Wert gespeichert wird; Kevin trägt sie von Hand ein.
function lsZettelAusLesung(z) {
  return {
    id: newId(), at: Date.now(), behaelter: z.behaelter ? z.behaelter.nr : null, von: z.behaelter ? z.behaelter.von : null, auftrag: z.auftrag || null,
    rows: z.rows.map(r => {
      const row = { nr: r.nr, name: r.name, menge: r.sicher ? r.menge : null, einzel: r.einzel, gesamt: r.sicher ? r.gesamt : null, einheit: r.einheit };
      if (!r.sicher && (r.hinweis || r.gedruckt)) row.hinweis = r.hinweis || `auf dem Zettel vermutlich ${r.gedruckt}`;
      return row;
    }),
    summeMenge: z.summeMenge ?? null, summeCent: z.summeCent ?? null, hinweise: [...(z.hinweise || [])],
  };
}

// Prüfergebnis eines gespeicherten Zettels: Menge der Positionen gegen die Summenzeile.
// ok: true = bestätigt, false = bitte prüfen, null = alter Zettel (vor 3.12 gelesen, ohne Summenzeile gespeichert)
function lsZettelStatus(z) {
  const offen = z.rows.filter(r => r.menge == null).length;
  const menge = lsSum(z.rows, r => r.menge || 0);
  const hinweise = [...(z.hinweise || [])];
  const alt = !('summeMenge' in z) && !('summeCent' in z);
  let ok = !offen;
  if (offen) hinweise.push(offen === 1 ? '1 Menge unklar' : `${offen} Mengen unklar`);
  if (!alt) {
    if (z.summeMenge == null && z.summeCent == null) { ok = false; hinweise.push('Summe nicht gelesen – Gesamtmenge nicht bestätigt'); }
    if (z.summeMenge != null && !offen && menge !== z.summeMenge) { ok = false; hinweise.push(`Positionen ergeben ${menge}, Summenzeile sagt ${z.summeMenge} – bitte prüfen`); }
    const betrag = z.rows.every(r => r.gesamt != null) ? lsSum(z.rows, r => r.gesamt) : null;
    if (z.summeCent != null && betrag != null && betrag !== z.summeCent) { ok = false; hinweise.push(`Beträge ergeben ${euro(betrag)}, Summenzeile ${euro(z.summeCent)} – bitte prüfen`); }
  }
  return { menge, offen, ok: alt ? null : ok, hinweise: [...new Set(hinweise)], alt };
}

// Prüfergebnis aller Zettel einer Lieferung: Gesamtmenge, Behälter (fehlend/doppelt), Widersprüche
function lsLieferungStatus(zettel) {
  const st = zettel.map(z => lsZettelStatus(z));
  const vons = [...new Set(zettel.map(z => z.von).filter(Boolean))];
  const von = Math.max(0, ...vons);
  const nummern = zettel.map(z => z.behaelter).filter(Boolean);
  const da = [...new Set(nummern)].sort((a, b) => a - b);
  const doppelt = [...new Set(nummern.filter((n, i) => nummern.indexOf(n) !== i))];
  const fehlend = von ? Array.from({ length: von }, (_, i) => i + 1).filter(n => !da.includes(n)) : [];
  const hinweise = [];
  if (vons.length > 1) hinweise.push(`Behälteranzahl passt nicht zusammen (${vons.join(' / ')}) – bitte prüfen`);
  if (doppelt.length) hinweise.push(`Behälter ${doppelt.join(', ')} mehrfach gelesen – bitte prüfen`);
  const offen = lsSum(st, s => s.offen);
  return {
    menge: lsSum(st, s => s.menge), offen, positionen: lsSum(zettel, z => z.rows.length),
    mengeOk: zettel.length > 0 && !offen && st.every(s => s.ok !== false) && !hinweise.length,
    vollstaendig: von > 0 && !fehlend.length, von, da, fehlend, hinweise,
  };
}

// Gleicher Behälter? Mit Nummer: gleiche Nummer. Ohne Nummer: genau gleicher Inhalt.
const lsFingerabdruck = z => z.rows.map(r => `${r.nr}:${r.menge}:${r.gesamt}`).join('|') + `#${z.summeMenge}#${z.summeCent}`;
const lsGleicherBehaelter = (a, b) => (a.behaelter && b.behaelter ? a.behaelter === b.behaelter : lsFingerabdruck(a) === lsFingerabdruck(b));

// Gelesene Zettel eines Stapels in die Lieferungen einsortieren: gleiche Auftragsnummer = gleiche Lieferung.
// Ein Behälter, der schon da ist, zählt nie doppelt. Gibt die Meldungen für Kevin zurück.
function lsEinsortieren(lieferungen, neue, sup) {
  const meldungen = [];
  const auftraege = [...new Set(neue.map(z => z.auftrag).filter(Boolean))];
  let ohne = null;
  for (const z of neue) {
    let auftrag = z.auftrag;
    if (!auftrag && auftraege.length === 1) {
      auftrag = auftraege[0];
      z.hinweise = [...(z.hinweise || []), 'Auftragsnummer nicht gelesen – den anderen Fotos dieses Stapels zugeordnet'];
    }
    let lf = auftrag ? lieferungen.find(l => l.sup === sup && l.auftrag === auftrag) : ohne;
    if (!lf) {
      lf = { id: newId(), sup, at: Date.now(), auftrag: auftrag || null, bestellung: null, zettel: [] };
      lieferungen.push(lf);
      if (!auftrag) ohne = lf;
    }
    const name = lsZettelName(z);
    const alt = lf.zettel.find(x => lsGleicherBehaelter(x, z));
    if (!alt) {
      lf.zettel.push(z);
      const s = lsZettelStatus(z);
      meldungen.push(s.ok ? `✓ ${name}: ${z.rows.length} Positionen, Menge ${s.menge} bestätigt` : `⚠ ${name}: ${z.rows.length} Positionen – ${s.hinweise.join('; ')}`);
    } else if (lsFingerabdruck(alt) === lsFingerabdruck(z)) {
      meldungen.push(`${name} war schon gelesen – doppelt fotografiert, zählt nur einmal`);
    } else if (lsZettelStatus(z).ok || !lsZettelStatus(alt).ok) {
      lf.zettel.splice(lf.zettel.indexOf(alt), 1, z);
      meldungen.push(`⚠ ${name} war schon gelesen, mit anderen Werten – das neue Foto ersetzt den alten Stand, bitte prüfen`);
    } else {
      meldungen.push(`⚠ ${name} nochmal fotografiert, aber unsicherer gelesen – der alte Stand bleibt`);
    }
  }
  return meldungen;
}

// ---------- Lieferkontrolle (eigener Bereich unten in der Leiste, braucht keine Bestellliste) ----------
// Fotos sammeln sich erst in einem Stapel (Vorschau, einzeln entfernen) und werden dann gemeinsam gelesen.
// Gespeichert wird in state.lieferungen: [{ id, sup, at, auftrag, bestellung (Historie-ID oder null), zettel }].

const LK_COLOR = '#7048e8'; // Statusleiste in der Lieferkontrolle
let lkStapel = []; // { id, file, url, fehler } – nur im Speicher, nicht auf dem Handy abgelegt
let lkLaeuft = false;
let lkMeldung = '';
let lkOffen = null; // aufgeklappte Lieferung

const lkRender = () => { if (state.ui.mode === 'lieferung') renderLieferkontrolle(); };
const lkZettel = id => { for (const lf of state.lieferungen) { const z = lf.zettel.find(x => x.id === id); if (z) return { lf, z }; } return null; };

function renderLieferkontrolle() {
  const n = lkStapel.length;
  const aus = lkLaeuft ? ' disabled' : '';
  const lfs = state.lieferungen.filter(l => l.sup === LS_SUP).reverse();
  // '' = Kevin hat alles zugeklappt; sonst die gewählte bzw. neueste Lieferung aufklappen
  if (lkOffen !== '' && !lfs.some(l => l.id === lkOffen)) lkOffen = lfs.length ? lfs[0].id : null;
  main.innerHTML = `
    <div class="day-card">
      <div class="day-date">📦 Lieferkontrolle</div>
      <p class="hint">Tabacon-Lieferscheine fotografieren: alle Behälter nacheinander, dann zusammen auswerten. Eine Bestellliste brauchst du dafür nicht.</p>
    </div>
    <section class="lk-stapel">
      <h3>Fotos${n ? ` (${n})` : ''}</h3>
      ${n ? `<ul class="lk-fotos">${lkStapel.map((f, i) => `<li${f.fehler ? ' class="fehler"' : ''}>
          <img src="${f.url}" alt="Foto ${i + 1}"><span>${f.fehler ? '✗ nicht lesbar' : `Foto ${i + 1}`}</span>
          <button type="button" class="lk-weg" data-lk-weg="${esc(f.id)}" aria-label="Foto ${i + 1} entfernen"${aus}>✕</button></li>`).join('')}</ul>`
        : '<p class="hint">Noch keine Fotos. Gerade von oben, ganzes Blatt, scharf.</p>'}
      <div class="lk-btns">
        <label class="btn${n ? '' : ' primary'}${aus}">📷 ${n ? 'Nächstes Foto' : 'Foto aufnehmen'}<input type="file" accept="image/*" capture="environment" id="lkKamera" hidden${aus}></label>
        <label class="btn${aus}">🖼️ Aus der Galerie<input type="file" accept="image/*" multiple id="lkGalerie" hidden${aus}></label>
      </div>
      ${n ? `<button type="button" class="btn big primary" data-lk-act="auswerten"${aus}>▶ ${n === 1 ? 'Foto auswerten' : `Alle ${n} Fotos auswerten`}</button>
        <button type="button" class="btn big ghost" data-lk-act="verwerfen"${aus}>Fotos verwerfen</button>` : ''}
      <p class="ls-meldung" id="lkMeldung" role="status">${lkMeldung}</p>
    </section>
    ${lfs.length ? `<h3 class="lk-titel">Gelesene Lieferungen</h3>${lfs.map(lieferungHtml).join('')}` : ''}`;
}

function lieferungHtml(lf) {
  const s = lsLieferungStatus(lf.zettel);
  const offen = lf.id === lkOffen;
  const behaelter = `${lf.zettel.length === 1 ? '1 Zettel' : lf.zettel.length + ' Zetteln'}${s.von ? ` (Behälter ${s.da.join(', ')} von ${s.von})` : ''}`;
  const kopf = `<button type="button" class="lk-kopf" data-lk-open="${esc(lf.id)}" aria-expanded="${offen}">
      <span><b>${lf.auftrag ? `Auftrag ${esc(lf.auftrag)}` : 'Ohne Auftragsnummer'}</b><small>${fmtDateTime(lf.at)} · ${lf.zettel.length} Zettel · ${s.positionen} Positionen</small></span>
      <span class="lk-menge">${s.menge}${s.offen ? '+?' : ''}<small>${s.mengeOk ? '✓' : '⚠'}</small></span></button>`;
  if (!offen) return `<section class="lk-lf${s.mengeOk ? '' : ' warn'}">${kopf}</section>`;
  const bestellungen = state.history.filter(e => e.sup === lf.sup).reverse();
  const e = lf.bestellung ? state.history.find(x => x.id === lf.bestellung) : null;
  return `<section class="lk-lf${s.mengeOk ? '' : ' warn'}">${kopf}
    <p class="lk-summe">Gesamtmenge aus ${behaelter}: <b>${s.menge}${s.offen ? ' + ?' : ''}</b>
      ${s.mengeOk ? '<span class="lk-ok">✓ mit den Summenzeilen bestätigt</span>' : '<span class="lk-warn">⚠ nicht bestätigt – bitte die markierten Stellen prüfen</span>'}</p>
    ${s.fehlend.length ? `<p class="hint">Noch nicht gelesen: Behälter ${s.fehlend.join(', ')}</p>` : ''}
    ${s.hinweise.map(h => `<p class="hint error">⚠ ${esc(h)}</p>`).join('')}
    ${zettelListeHtml(lf.zettel)}
    ${unklarHtml(lf.zettel)}
    ${bestellungen.length ? `<label class="field">Mit Bestellung vergleichen
      <select data-lk-best="${esc(lf.id)}"><option value="">– ohne Abgleich –</option>${bestellungen.map(b => `<option value="${esc(b.id)}"${e && e.id === b.id ? ' selected' : ''}>${fmtDateTime(b.at)} · ${b.items.length === 1 ? '1 Produkt' : b.items.length + ' Produkte'}</option>`).join('')}</select></label>` : ''}
    ${e ? abgleichHtml({ ...e, lieferung: { zettel: lf.zettel } }) : ''}
    <button type="button" class="btn small ghost lk-del" data-lk-del="${esc(lf.id)}">🗑 Lieferung löschen</button>
  </section>`;
}

function lkFotosDazu(files) {
  for (const f of files) lkStapel.push({ id: newId(), file: f, url: URL.createObjectURL(f), fehler: false });
  const n = lkStapel.length;
  lkMeldung = files.length ? `${n === 1 ? '1 Foto' : n + ' Fotos'} im Stapel. Weitere Behälter fotografieren oder auswerten.` : lkMeldung;
  lkRender();
}

function lkFotoWeg(id) {
  const f = lkStapel.find(x => x.id === id);
  if (!f) return;
  URL.revokeObjectURL(f.url);
  lkStapel = lkStapel.filter(x => x !== f);
  lkMeldung = '';
  lkRender();
}

// Alle Fotos des Stapels lesen und gemeinsam einsortieren
async function lkAuswerten() {
  if (lkLaeuft || !lkStapel.length) return;
  lkLaeuft = true;
  const meldungen = [], gelesen = [], fertig = new Set();
  try {
    for (const [i, f] of lkStapel.entries()) {
      lkMeldung = `Foto ${i + 1} von ${lkStapel.length} wird gelesen … (dauert ein paar Sekunden)`;
      lkRender();
      try {
        const z = await zettelLesen(f.file);
        if (!z.rows.length) { f.fehler = true; meldungen.push(`✗ Foto ${i + 1} war nicht lesbar – bitte schärfer, gerade von oben und mit dem ganzen Blatt fotografieren.`); continue; }
        gelesen.push(z);
        fertig.add(f);
      } catch (err) {
        console.error(err);
        f.fehler = true;
        meldungen.push(`✗ Foto ${i + 1}: Texterkennung fehlgeschlagen (${err.message})`);
      }
    }
    if (gelesen.length) {
      const vorher = JSON.stringify({ l: state.lieferungen, w: state.waren });
      const zettel = gelesen.map(lsZettelAusLesung);
      meldungen.unshift(...lsEinsortieren(state.lieferungen, zettel, LS_SUP));
      for (const z of gelesen) preiseMerken(LS_SUP, z.rows.filter(r => r.sicher));
      const lf = state.lieferungen.find(l => zettel.some(z => l.zettel.includes(z)));
      if (lf) lkOffen = lf.id;
      if (!save()) {
        const alt = JSON.parse(vorher);
        state.lieferungen = alt.l;
        state.waren = alt.w;
        fertig.clear(); // Fotos bleiben im Stapel, nichts geht verloren
      }
    }
    for (const f of fertig) URL.revokeObjectURL(f.url);
    lkStapel = lkStapel.filter(f => !fertig.has(f));
  } finally {
    lkLaeuft = false;
    lkMeldung = meldungen.map(esc).join('<br>');
    lkRender();
  }
}

main.addEventListener('change', e => {
  if (state.ui.mode !== 'lieferung') return;
  const t = e.target;
  if (t.id === 'lkKamera' || t.id === 'lkGalerie') {
    const files = [...t.files];
    t.value = '';
    lkFotosDazu(files);
  } else if (t.classList.contains('ls-menge')) {
    const x = lkZettel(t.dataset.lsZ);
    if (!x || !mengeEintragen(x.z, t.dataset.lsNr, t.value)) return;
    save();
    lkRender();
  } else if (t.dataset.lkBest !== undefined) {
    const lf = state.lieferungen.find(l => l.id === t.dataset.lkBest);
    if (!lf) return;
    lf.bestellung = t.value || null;
    save();
    lkRender();
  }
});

main.addEventListener('click', async e => {
  if (state.ui.mode !== 'lieferung') return;
  const b = e.target.closest('[data-lk-weg],[data-lk-act],[data-lk-open],[data-lk-del],[data-ls-del],[data-ls-act]');
  if (!b || b.disabled) return;
  if (b.dataset.lkWeg) return lkFotoWeg(b.dataset.lkWeg);
  if (b.dataset.lkAct === 'auswerten') return lkAuswerten();
  if (b.dataset.lkAct === 'verwerfen') {
    if (!await ask({ title: 'Fotos verwerfen?', text: 'Die Fotos im Stapel werden nicht ausgewertet. Gelesene Lieferungen bleiben.', yes: 'Verwerfen', no: 'Abbrechen', danger: true })) return;
    for (const f of lkStapel) URL.revokeObjectURL(f.url);
    lkStapel = [];
    lkMeldung = '';
    return lkRender();
  }
  if (b.dataset.lkOpen) {
    lkOffen = lkOffen === b.dataset.lkOpen ? '' : b.dataset.lkOpen;
    return lkRender();
  }
  if (b.dataset.lkDel) {
    const lf = state.lieferungen.find(l => l.id === b.dataset.lkDel);
    if (!lf || !await ask({ title: 'Lieferung löschen?', text: `Die gelesenen Zettel (${lf.zettel.length}) dieser Lieferung werden gelöscht. Bestellungen und Produkte bleiben unverändert.`, yes: 'Löschen', no: 'Abbrechen', danger: true })) return;
    state.lieferungen = state.lieferungen.filter(l => l !== lf);
    save();
    return lkRender();
  }
  if (b.dataset.lsDel) {
    const x = lkZettel(b.dataset.lsDel);
    if (!x || !await ask({ title: 'Zettel entfernen?', text: 'Die gelesenen Positionen dieses Zettels werden aus der Lieferung genommen.', yes: 'Entfernen', no: 'Abbrechen', danger: true })) return;
    x.lf.zettel = x.lf.zettel.filter(z => z !== x.z);
    if (!x.lf.zettel.length) state.lieferungen = state.lieferungen.filter(l => l !== x.lf);
    save();
    return lkRender();
  }
  if (b.dataset.lsAct === 'zuordnen') {
    const lf = state.lieferungen.find(l => l.id === lkOffen);
    if (lf) zuordnungSpeichern(main, lf.sup);
    return lkRender();
  }
});
