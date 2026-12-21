// Familieskærm-loader: henter altid den nyeste familieskaerm.js (uden browser-cache),
// så nye versioner vises ved næste genindlæsning af siden.
await import(new URL("./familieskaerm.js?t=" + Date.now(), import.meta.url).href);
