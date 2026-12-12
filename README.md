# Koorvibe

Gratis oefentools voor koorzangers, als losse webpagina's. Alles draait in de browser: geen server, geen account, bestanden blijven op je eigen apparaat.

## Tools

| Map | Wat |
|---|---|
| [`midipiano/`](midipiano/) | Piano met MIDI-speler: notenbalk, meelees-tekst, stemmen per partij (koor- of blaasklank), "Ik zing" met volume voor je eigen en de andere stemmen, metronoom. Zie [midipiano/README.md](midipiano/README.md). |

## Online zetten met GitHub Pages

1. *Settings → Pages* → Source: **Deploy from a branch**, branch `main`, map `/ (root)` → *Save*.
2. Na een minuut staat de site op `https://bathnelson.github.io/koorvibe/` en de piano op `…/koorvibe/midipiano/`.

### Eigen domein (koorvibe.nl)

1. *Settings → Pages → Custom domain*: `koorvibe.nl` → *Save*.
2. DNS bij de registrar:
   - vier **A-records** voor `@`: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - **CNAME** `www` → `bathnelson.github.io`
3. Als het werkt (minuten tot een dag): vink *Enforce HTTPS* aan.

Daarna: `koorvibe.nl` (startpagina) en `koorvibe.nl/midipiano/`.

## Lokaal bekijken

Dubbelklik op `index.html`, of:

```bash
python3 -m http.server 4600
```

en open http://localhost:4600.
