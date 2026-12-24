# Familieskærm

Custom panel til Home Assistant. Home Assistant henter `familieskaerm.js` herfra via GitHub Pages:

https://jankreuz71-afk.github.io/familieskaerm/familieskaerm.js

Personlige data (navne, adresser, fødselsdage, entity-opsætning) ligger kun lokalt i Home Assistant.

## Katteliv
Kattene på fanen Lys ligger i mappen `katteliv/` med egen vejledning i `katteliv/README.md`. De læser kun tilstande fra Home Assistant og slås fra med `cats: { enabled: false }`.

## Fester
Fanen Fester ligger i `fester.js`. Sætninger, missioner og ord til selskabslegene ligger i `festlege.js`, hvor man bare tilføjer flere linjer. Navne på deltagere og madplaner gemmes på Home Assistant-brugeren og aldrig her.
