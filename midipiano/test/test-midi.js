// Gebruik: node test/test-midi.js pad/naar/bestand.mid [meer.mid ...]
// Leest elk bestand met de MidiParser en toont de stemmen, het bereik en de duur.
const fs = require('fs');
const path = require('path');
const { parse, splitVoices } = require('../js/midi-parser.js');

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const nn = m => NAMES[m % 12] + (Math.floor(m / 12) - 1);
const mmss = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');

const files = process.argv.slice(2);
if (!files.length) { console.log('Geef een of meer .mid-bestanden op.'); process.exit(1); }

let failed = 0;
for (const f of files) {
  try {
    const song = splitVoices(parse(fs.readFileSync(f)));
    console.log(`\n${path.basename(f)}  —  ${song.name || '(geen titel)'}  —  ${mmss(song.duration)}`);
    if (song.split.length) console.log('  gesplitst: ' + song.split.join('; '));
    for (const t of song.tracks) {
      console.log(`  ${t.name.padEnd(28)} ${String(t.notes.length).padStart(4)} noten  ${nn(t.min)}–${nn(t.max)}${t.drums ? '  (drums)' : ''}`);
    }
  } catch (e) {
    failed++;
    console.log(`\n${path.basename(f)}  FOUT: ${e.message}`);
  }
}
process.exit(failed ? 1 : 0);
