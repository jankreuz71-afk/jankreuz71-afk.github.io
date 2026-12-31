# Familieskærm

Custom panel til Home Assistant. Home Assistant henter `familieskaerm.js` herfra via GitHub Pages:

https://jankreuz71-afk.github.io/familieskaerm/familieskaerm.js

Personlige data (navne, adresser, fødselsdage, entity-opsætning) ligger kun lokalt i Home Assistant.

## Katteliv
Kattene på fanen Lys ligger i mappen `katteliv/` med egen vejledning i `katteliv/README.md`. De læser kun tilstande fra Home Assistant og slås fra med `cats: { enabled: false }`.

## Fester
Fanen Fester ligger i `fester.js`. Sætninger, missioner og ord til selskabslegene ligger i `festlege.js`, hvor man bare tilføjer flere linjer. Animationerne til Særlig festlige effekter ligger i `festeffekter.js`, og stillingen på tv (`/familie#tv`) i `festtv.js`. Navne på deltagere og madplaner gemmes på Home Assistant-brugeren og aldrig her.

Med kameraet på et legekort vælger man et billede med hjerte fra Fotos eller henter et fra enheden, som så lægges i Home Assistants billedarkiv. En fotopakke (.json med { leg: data-adresse }) fordeler sig selv på kortene. Kun billedets adresse og udsnit gemmes på Home Assistant-brugeren; billeder, man selv vælger på skærmen, kommer aldrig i dette repo.

Billederne til de otte lege i `fester/` er familiens egne og ligger her efter ejerens ønske. Topfotos er fra [Pexels](https://www.pexels.com/license/) (gratis at bruge, beskåret): jul 34654313, nytaar 14935449, fdag 15211704.

## Skrivehjælp
Fanen Skrivehjælp (`skrivehjaelp.js`, direkte på `/familie#skriv`) laver en færdig prompt, som man selv kopierer til ChatGPT. Intet sendes herfra, og det, man skriver i felterne, gemmes ikke. Almindelige opgaver ligger i `skrivopgaver.js`. Opgaver til et bestemt job og egne prompts ligger kun i Home Assistant.

## Nyt design (v2.0)
`nyt.js` lægger det varme, mørke design og den nye forside oven på skærmen. Paletten øverst skifter mellem det nye og det klassiske design på den enkelte skærm. Uden `nyt.js` vises det klassiske. Stemningsbillederne i `nyt/` er 3D-billeder af en model af huset, ikke fotos. Under paletten kan man vælge egne fotos til hvert rum eller hente en billedpakke (.json med { rum: data-adresse }). De lægges i Home Assistants billedarkiv og må aldrig i dette repo.

## Serier, Opskrifter og DNS
`serier.js` henter plakater og afsnit fra [TVmaze](https://www.tvmaze.com/api) (CC BY-SA). `opskrifter.js` starter med seks opskrifter, som kan rettes på skærmen. `dns.js` læser Home Assistants AdGuard Home-integration og viser en vejledning, til den er installeret. Lister, opskrifter og billeder gemmes på Home Assistant-brugeren og aldrig her.
