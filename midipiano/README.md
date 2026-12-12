# Piano voor het Wereldkoor

Een simpele webpiano met MIDI-speler en metronoom. Handig om partijen in te studeren: open een MIDI-bestand van een lied, zet je eigen stem op **Solo** en zie op het klavier welke noten je zingt.

Alles draait in de browser: geen installatie, geen server, geen account.

## Gebruiken

Open `index.html` in je browser (dubbelklikken werkt).

### Indeling

- **Bovenbalk:** het lied dat je oefent, *MIDI openen* en *Instellingen* (klank, volume, sustain, notennamen, klavier volgt, notenbalk, maatsoort, tik tempo, klikvolume).
- **Podium:** de notenbalk staat direct boven het klavier, net als bladmuziek op een piano. Met ‹ en › naast het klavier ga je een octaaf lager of hoger.
- **Stemmen:** verschijnt naast het podium (op de telefoon eronder) zodra er een lied geladen is.
- **Afspeelbalk:** staat altijd onderaan: afspelen, stop, positie, één tempo-regeling en de metronoom.

### Telefoon

- **Liggend:** de pagina past op één scherm: compacte bovenbalk, lagere notenbalk en een zo groot mogelijk klavier. *Stemmen* opent een paneel dat van rechts inschuift.
- **Staand:** alles onder elkaar; draai je telefoon voor een groter klavier.
- **iPhone/iPad:** de knop *MIDI openen* toont daar alle bestanden, omdat iOS .mid-bestanden anders vaak grijs weergeeft. Kies je iets anders dan een .mid of .mid.zip, dan zegt de pagina dat.

### Zelf spelen

Zolang er geen MIDI speelt, is het klavier van jou: normale toetsen met notennamen en toetsenbordletters, op je eigen octaaf. Toetsenbord: A S D F … voor wit, W E T Y U … voor zwart, Z/X wisselen van octaaf, spatie is sustain, M zet de metronoom aan of uit. Na pauze of stop springt het klavier terug naar jouw stand.

### Oefenen met een MIDI

- Klik op *MIDI openen* of sleep een `.mid`-bestand op de pagina. Een `.mid.zip` (zoals op de oude site) mag ook.
- **Ik zing / volume:** kies één keer je stem bij *Ik zing* (de keuze wordt op naam onthouden, ook voor volgende liederen). Met twee schuiven regel je dan het volume van *Mijn stem* en *Andere stemmen*, bijvoorbeeld:
  - beide hoog: het hele koor, je eigen stem iets luider;
  - andere stemmen zacht of op 0: om je partij te leren;
  - mijn stem zacht of op 0: om zelf mee te zingen met de rest.
- **Gecombineerde stemmen splitsen:** sporen als "T B" of "S M A" worden bij het laden over de stemmen verdeeld. Zingen ze unisono, dan krijgt elke stem dezelfde noten; klinken er meerdere noten tegelijk, dan krijgt de hoogste stem de hoogste noot. De noten komen bij het spoor van die stem (B uit "T B" gaat naar het B-spoor), zodat je bij *Ik zing* je hele partij hoort en ziet.
- **Klank per stem:** kies onderaan het stemmenpaneel *Klavier*, *Koor* of *Blazers*. *Koor* laat elke stem zingen op "aa" (per stem ook "oe" te kiezen); de klank schuift mee van mannen- naar vrouwenstem met de toonhoogte, en elke stem klinkt als een klein groepje zangers. *Blazers* geeft elke stem een passend blaasinstrument (sopraan → fluit, mezzo → hobo, alt → klarinet, tenor → hoorn, bariton → trombone, bas → fagot of tuba, solo → trompet). Per stem kun je de klank ook los kiezen. Alle klanken worden in de browser opgebouwd, er zijn geen geluidsbestanden nodig.
- **Tekst meelezen:** heeft de MIDI een songtekst (lettergrepen per noot, zoals de koorbestanden van de site), dan staat boven de notenbalk de zin die nu gezongen wordt, met de huidige lettergreep onderstreept. Onder de notenbalk staan de lettergrepen bij hun noten. De tekst volgt de stem bij *Ik zing*; anders de eerste hoorbare stem met tekst. Aan/uit met *Tekst* in Instellingen.
- **Koor zingt de tekst:** bij *Koor* zingt elke stem met tekst de lettergrepen (*Koor (tekst)*). Elke lettergreep wordt gesplitst in medeklinkers en klinkers; klinkers krijgen hun eigen klankkleur (a, e, i, o, u, y/ü, ä, ö), tweeklanken glijden van de ene naar de andere klinker, en medeklinkers worden nagebootst (m/n/ng, l, r, j, v, s, f, h, sj, plofklanken p/t/k/b/d/g). Noten zonder lettergreep (melisma) houden de klinker vast. Het is een benadering: de tekst is herkenbaar, maar het blijft een synthesizer en geen echte zanger. Stemmen zonder tekst zingen op "aa".
- **Per stem** wissel je met één knop tussen *Aan*, *Zacht* en *Uit*.
- **Notenbalk:** loopt mee, met de noten in de kleur van hun stem, kruizen, hulplijnen en maatstrepen. De lengte van een noot zie je aan de staart. Tik op de balk om naar dat punt te springen.
- **Klavier volgt:** tijdens het afspelen schuift en schaalt het klavier mee, zodat de meeste hoorbare stemmen in beeld zijn. Gebruik je zelf ‹ of › tijdens het afspelen, dan stopt het meeschuiven (weer aan te zetten in Instellingen).
- **Tempo:** één regeling. Met een lied zie je het tempo van het lied in BPM en als percentage (50–150%); zonder lied is het het tempo van de metronoom.
- **Metronoom:** neemt tempo en maatsoort uit de MIDI over en tikt op de tellen van het lied, ook bij tempowissels.
- **Voorbeeld:** *Vader Jacob* als driestemmige canon (knop *Probeer het voorbeeld* zolang er nog geen lied geladen is).

## Bestanden

| Bestand | Wat het doet |
|---|---|
| `index.html` | De pagina |
| `style.css` | Opmaak |
| `js/midi-parser.js` | Leest Standard MIDI Files (type 0 en 1), zonder externe libraries. Werkt in de browser en in Node. |
| `js/app.js` | Klank (Web Audio), klavier, MIDI-speler en metronoom |
| `test/test-midi.js` | Testscript: leest MIDI-bestanden en toont stemmen, bereik en duur |

## Testen

```bash
node test/test-midi.js "pad/naar/lied.mid"
```

Voorbeeld van de uitvoer:

```
Kaipaava WKH.mid  —  Kaipaava  —  2:15
  S                             121 noten  B3–D5
  A                             115 noten  F#3–A4
  ...
```

## Lokaal serveren (optioneel)

Dubbelklikken op `index.html` is genoeg. Wil je hem toch via een server draaien:

```bash
python3 -m http.server 4600
```

Open daarna http://localhost:4600.

## Goed om te weten

- Op een iPhone moet de stil-schakelaar uit staan, anders hoor je soms niets.
- Voor `.zip`-bestanden laadt de pagina JSZip van cdnjs; daarvoor is internet nodig. Losse `.mid`-bestanden werken ook offline.
- Instellingen (octaaf, klank, volume, metronoom) worden in de browser onthouden.
