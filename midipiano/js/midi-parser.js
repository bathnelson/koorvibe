/*
 * MidiParser — leest een Standard MIDI File (.mid, type 0 en 1) zonder externe libraries.
 *
 *   const song = MidiParser.parse(arrayBuffer);
 *
 * Resultaat:
 *   {
 *     name: 'Titel of null',
 *     duration: seconden,
 *     bars: [starttijd van elke maat in seconden],
 *     beats: [{ t, k }]  (elke tel; k = tel in de maat, 0 = eerste),
 *     bpm, timeSig: { num, den }, tempos: [{ t, bpm }],
 *     tracks: [{ name, channel, drums, min, max,
 *                notes: [{ midi, time, dur, vel, lyr? }] }]   // time/dur in seconden, vel 0..1,
 *                                                         // lyr = lettergreep ('nuk', 'kuu ' — spatie = einde woord)
 *   }
 *
 * Werkt in de browser (window.MidiParser) en in Node (require).
 */
(function (root) {
  'use strict';

  // Tekst uit een MIDI-bestand: eerst UTF-8 proberen, anders Latin-1 (oude bestanden: ä = 0xE4)
  function decodeRaw(bytes) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch (e) {
      let s = '';
      for (const b of bytes) s += String.fromCharCode(b);
      return s;
    }
  }
  const decodeText = bytes => decodeRaw(bytes).trim();

  function parse(input) {
    const u8 = input instanceof Uint8Array ? input : new Uint8Array(input);
    const d = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    const len = u8.byteLength;

    // Zoek de header; sommige bestanden (RIFF/RMID) hebben er iets voor staan.
    let start = -1;
    for (let i = 0; i + 4 <= Math.min(len, 4096); i++) {
      if (d.getUint32(i) === 0x4D546864) { start = i; break; } // 'MThd'
    }
    if (start < 0 || start + 14 > len) throw new Error('Dit is geen geldig MIDI-bestand.');

    const hlen = d.getUint32(start + 4);
    const ntracks = d.getUint16(start + 10);
    const division = d.getUint16(start + 12);
    let ppq = 480, smpteTicksPerSec = 0;
    if (division & 0x8000) {
      const fps = 256 - (division >> 8);
      smpteTicksPerSec = fps * (division & 0xff);
    } else ppq = division || 480;

    let p = start + 8 + hlen;
    const raw = [];
    const tempos = [];
    const timeSigs = [];
    let guard = 0;

    while (raw.length < ntracks && p + 8 <= len && guard++ < 1000) {
      const id = d.getUint32(p), clen = d.getUint32(p + 4);
      p += 8;
      const end = Math.min(p + clen, len);
      if (id !== 0x4D54726B) { p = end; continue; } // geen 'MTrk': overslaan

      const evs = [], lyr = [];
      let q = p, tick = 0, rs = 0, name = '', instrument = '';
      const vlq = () => {
        let v = 0, b;
        do { b = d.getUint8(q++); v = (v * 128) + (b & 0x7f); } while ((b & 0x80) && q < end);
        return v;
      };

      while (q < end) {
        tick += vlq();
        if (q >= end) break;
        let s = d.getUint8(q);

        if (s === 0xFF) { // meta-event
          q++;
          const type = d.getUint8(q++);
          const l = vlq();
          if (type === 0x51 && l === 3) {
            tempos.push({ tick, uspq: (d.getUint8(q) << 16) | (d.getUint8(q + 1) << 8) | d.getUint8(q + 2) });
          } else if (type === 0x58 && l >= 2) {
            timeSigs.push({ tick, num: d.getUint8(q) || 4, den: Math.pow(2, d.getUint8(q + 1)) || 4 });
          } else if (type === 0x05 && l > 0) {           // songtekst (lettergreep)
            lyr.push({ tick, text: decodeRaw(u8.subarray(q, Math.min(q + l, end))) });
          } else if (type === 0x03 && !name) {
            name = decodeText(u8.subarray(q, Math.min(q + l, end)));
          } else if (type === 0x04 && !instrument) {
            instrument = decodeText(u8.subarray(q, Math.min(q + l, end)));
          }
          q += l;
          if (type === 0x2F) break; // einde track
          continue;
        }
        if (s === 0xF0 || s === 0xF7) { q++; q += vlq(); continue; } // sysex

        if (s & 0x80) { rs = s; q++; }
        else if (rs) { s = rs; }            // running status
        else { q++; continue; }             // kapotte data: byte overslaan

        const hi = s & 0xF0, ch = s & 0x0F;
        const a = d.getUint8(q++);
        const b = (hi === 0xC0 || hi === 0xD0) ? 0 : d.getUint8(q++);
        if (hi === 0x90 && b > 0) evs.push({ tick, on: true, ch, note: a, vel: b });
        else if (hi === 0x80 || hi === 0x90) evs.push({ tick, on: false, ch, note: a });
      }
      raw.push({ name, instrument, evs, lyr, endTick: tick });
      p = end;
    }

    // Tempokaart: ticks -> seconden
    tempos.sort((x, y) => x.tick - y.tick);
    const seg = [{ tick: 0, sec: 0, uspq: 500000 }];
    for (const t of tempos) {
      const last = seg[seg.length - 1];
      const sec = last.sec + (t.tick - last.tick) * last.uspq / 1e6 / ppq;
      if (t.tick === last.tick) last.uspq = t.uspq;
      else seg.push({ tick: t.tick, sec, uspq: t.uspq });
    }
    const toSec = tick => {
      if (smpteTicksPerSec) return tick / smpteTicksPerSec;
      let lo = 0, hi = seg.length - 1;
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (seg[mid].tick <= tick) lo = mid; else hi = mid - 1; }
      const s = seg[lo];
      return s.sec + (tick - s.tick) * s.uspq / 1e6 / ppq;
    };

    // Noten koppelen (aan/uit) per track en per kanaal
    const tracks = [];
    let songName = null;
    raw.forEach((rt, ti) => {
      const byCh = new Map();
      const open = new Map();
      for (const e of rt.evs) {
        const key = e.ch * 128 + e.note;
        if (e.on) {
          if (!open.has(key)) open.set(key, []);
          open.get(key).push(e);
        } else {
          const st = open.get(key);
          if (st && st.length) {
            const on = st.shift();
            if (!byCh.has(e.ch)) byCh.set(e.ch, []);
            byCh.get(e.ch).push({ on, offTick: e.tick });
          }
        }
      }
      for (const st of open.values()) for (const on of st) { // nooit losgelaten
        if (!byCh.has(on.ch)) byCh.set(on.ch, []);
        byCh.get(on.ch).push({ on, offTick: Math.max(rt.endTick, on.tick + ppq) });
      }

      if (!byCh.size) { if (rt.name && !songName) songName = rt.name; return; }
      const multi = byCh.size > 1;
      for (const [ch, pairs] of [...byCh.entries()].sort((a, b) => a[0] - b[0])) {
        const notes = pairs.map(({ on, offTick }) => {
          const time = toSec(on.tick);
          return { midi: on.note, time, dur: Math.max(0.02, toSec(offTick) - time), vel: on.vel / 127, _tick: on.tick };
        }).sort((a, b) => a.time - b.time || a.midi - b.midi);
        // tekst koppelen aan de noot die (vrijwel) op hetzelfde moment begint
        const tol = ppq / 8;
        let k = 0;
        for (const L of rt.lyr) {
          while (k < notes.length && notes[k]._tick < L.tick - tol) k++;
          let best = -1, bd = Infinity;
          for (let j = k; j < notes.length && notes[j]._tick <= L.tick + tol; j++) {
            const dd = Math.abs(notes[j]._tick - L.tick);
            if (dd < bd && notes[j].lyr == null) { bd = dd; best = j; }
          }
          if (best >= 0) for (const n of notes) if (n._tick === notes[best]._tick && n.lyr == null) n.lyr = L.text;
        }
        for (const n of notes) delete n._tick;
        let min = 127, max = 0;
        for (const n of notes) { if (n.midi < min) min = n.midi; if (n.midi > max) max = n.midi; }
        const base = rt.name || rt.instrument || ('Spoor ' + (ti + 1));
        tracks.push({ name: multi ? base + ' (kanaal ' + (ch + 1) + ')' : base, channel: ch, drums: ch === 9, min, max, notes });
      }
    });

    if (!tracks.length) throw new Error('Dit MIDI-bestand bevat geen noten.');

    // Maatstrepen (in seconden), op basis van de maatsoort(en) in het bestand
    const bars = [], beats = [];
    if (!smpteTicksPerSec) {
      timeSigs.sort((x, y) => x.tick - y.tick);
      const endTick = Math.max(...raw.map(r => r.endTick));
      let tick = 0, si = 0, num = 4, den = 4;
      while (tick <= endTick && bars.length < 5000) {
        while (si < timeSigs.length && timeSigs[si].tick <= tick) { num = timeSigs[si].num; den = timeSigs[si].den; si++; }
        bars.push(toSec(tick));
        const beatTicks = ppq * 4 / den;
        for (let k = 0; k < num; k++) beats.push({ t: toSec(tick + k * beatTicks), k });
        tick += Math.max(1, beatTicks * num);
      }
    }
    let duration = 0;
    for (const t of tracks) for (const n of t.notes) duration = Math.max(duration, n.time + n.dur);
    const first = timeSigs[0] || { num: 4, den: 4 };
    return { name: songName, duration, tracks, bars, beats, timeSig: { num: first.num, den: first.den },
             bpm: Math.round(60e6 / seg[0].uspq), tempos: seg.map(s => ({ t: s.sec, bpm: Math.round(60e6 / s.uspq) })) };
  }

  /*
   * splitVoices(song): sporen als "T B" of "S M A" (meerdere stemmen in één spoor) verdelen over de stemmen.
   * Klinken er meerdere noten tegelijk, dan krijgt de hoogste stem de hoogste noot; één noot (unisono) gaat naar
   * alle stemmen. De noten komen bij het bestaande spoor van die stem (bijv. "B"), of in een nieuw spoor.
   * Geeft het lied terug, met song.split = ['T B → T, B', ...].
   */
  const ORDER = ['S', 'M', 'A', 'T', 'Bar', 'B'];
  const voiceKey = tok => {
    if (/^bar/i.test(tok)) return 'Bar';
    if (/^(s|sopr\w*)$/i.test(tok)) return 'S';
    if (/^(m|mezzo\w*)$/i.test(tok)) return 'M';
    if (/^(a|alt\w*)$/i.test(tok)) return 'A';
    if (/^(t|ten\w*)$/i.test(tok)) return 'T';
    if (/^(b|bas\w*)$/i.test(tok)) return 'B';
    return null;
  };
  const keysOf = name => {
    const toks = String(name).trim().split(/[\s\/,&+.\-]+/).filter(Boolean);
    const keys = toks.map(voiceKey);
    return keys.every(Boolean) ? keys : null;
  };

  function splitVoices(song) {
    const out = [], split = [];
    const single = new Map(); // stem -> spoor
    for (const t of song.tracks) { const k = keysOf(t.name); if (k && k.length === 1 && !single.has(k[0])) single.set(k[0], t); }
    const pending = [];
    for (const t of song.tracks) {
      const keys = keysOf(t.name);
      if (!keys || keys.length < 2 || t.drums) { out.push(t); continue; }
      const voices = [...new Set(keys)].sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y));
      if (voices.length < 2) { out.push(t); continue; }
      // noten groeperen die (vrijwel) tegelijk beginnen
      const groups = [];
      for (const n of t.notes) {
        const g = groups[groups.length - 1];
        if (g && Math.abs(g[0].time - n.time) < 0.02) g.push(n); else groups.push([n]);
      }
      const per = voices.map(() => []);
      for (const g of groups) {
        g.sort((x, y) => y.midi - x.midi);
        voices.forEach((v, i) => {
          const idx = Math.round(i * (g.length - 1) / (voices.length - 1));
          per[i].push({ ...g[idx] });
        });
      }
      voices.forEach((v, i) => {
        const target = single.get(v);
        if (target) target.notes.push(...per[i]);
        else { const nt = { name: v, channel: t.channel, drums: false, notes: per[i] }; out.push(nt); single.set(v, nt); }
      });
      split.push(t.name + ' → ' + voices.join(', '));
      pending.push(...voices.map(v => single.get(v)));
    }
    for (const t of new Set(pending)) { // sorteren, dubbele noten weg, bereik opnieuw
      t.notes.sort((a, b) => a.time - b.time || a.midi - b.midi);
      t.notes = t.notes.filter((n, i, arr) => !i || !(arr[i - 1].midi === n.midi && Math.abs(arr[i - 1].time - n.time) < 0.01));
      t.min = Math.min(...t.notes.map(n => n.midi)); t.max = Math.max(...t.notes.map(n => n.midi));
    }
    // volgorde: stemmen van hoog naar laag, overige sporen houden hun plek
    song.tracks = out;
    song.split = split;
    return song;
  }

  const api = { parse, splitVoices };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MidiParser = api;
})(typeof window !== 'undefined' ? window : this);
