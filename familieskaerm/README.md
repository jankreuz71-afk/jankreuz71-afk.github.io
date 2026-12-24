# Familieskærm

Custom panel til Home Assistant. Home Assistant henter `familieskaerm.js` herfra via GitHub Pages:

https://jankreuz71-afk.github.io/familieskaerm/familieskaerm.js

Personlige data (navne, adresser, fødselsdage, entity-opsætning) ligger kun lokalt i Home Assistant.

## Katteliv
Kattene på fanen Lys ligger i mappen `katteliv/` med egen vejledning i `katteliv/README.md`. De læser kun tilstande fra Home Assistant og slås fra med `cats: { enabled: false }`.

## Fester
Fanen Fester ligger i `fester.js`. Sætninger, missioner og ord til selskabslegene ligger i `festlege.js`, hvor man bare tilføjer flere linjer. Navne på deltagere og madplaner gemmes på Home Assistant-brugeren og aldrig her.

Med knappen Skift foto på et legekort kan man vælge et billede med hjerte fra Fotos. Kun billedets nøgle og udsnit gemmes på Home Assistant-brugeren; private billeder må aldrig lægges i dette repo.

Standardfotos i `fester/` er fra [Pexels](https://www.pexels.com/license/) (gratis at bruge, beskåret). Foto-id: sig 7715788, mission 30681376, mim 7284787, ord 1759406, hvem 2641773, leg 5522860, sang 5956950, ned 3171837, jul 34654313, nytaar 14935449, fdag 15211704.
