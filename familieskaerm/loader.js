// Familieskærm-loader: henter altid den nyeste familieskaerm.js (uden browser-cache),
// så nye versioner vises ved næste genindlæsning af siden.
const fresh = (file) => import(new URL(`./${file}?t=${Date.now()}`, import.meta.url).href);
// Fotos er et tillæg: kan det ikke hentes, skal resten af skærmen stadig virke.
await fresh("fotos.js").catch((e) => console.warn("Familieskærm: fotos.js", e));
// Kattenes liv på fanen Lys er også et tillæg. Uden det vises de enkle katte.
await fresh("katteliv/index.js").catch((e) => console.warn("Familieskærm: katteliv", e));
// Live-kort over støvsuger og plæneklipper. Uden det ser fanen Apparater ud som før.
await fresh("robotter.js").catch((e) => console.warn("Familieskærm: robotter.js", e));
// Kamerahistorik er et tillæg. Uden det skjules undersiden Historik.
await fresh("kamerahistorik.js").catch((e) => console.warn("Familieskærm: kamerahistorik.js", e));
// Spotify og radio (henter selv jukebox.js og fester.js). Uden den viser fanen Spotify en besked.
await fresh("musik.js").catch((e) => console.warn("Familieskærm: musik.js", e));
// Serier, Opskrifter og DNS-sikkerhed. Mangler en af dem, skjules dens fane.
for (const f of ["serier.js", "opskrifter.js", "dns.js"]) await fresh(f).catch((e) => console.warn(`Familieskærm: ${f}`, e));
// Det nye design. Uden det vises skærmen i det klassiske design.
await fresh("nyt.js").catch((e) => console.warn("Familieskærm: nyt.js", e));
await fresh("familieskaerm.js");
