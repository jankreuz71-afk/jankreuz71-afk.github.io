// De tre katte. Udseendet følger kalenderbillederne: to orange voksne (den ene med klokke) og en lys killing.
// Tallene er udgangspunktet. Vaner og venskaber flytter sig lidt, hver gang kattene gør noget (se motor.js).
export default (K) => {
  K.KATTE = [
    {
      id: "basse", navn: "Basse", voksen: true, størrelse: 1.1, fedme: 1.2, fart: 0.88, hoved: 1.04,
      beskrivelse: "Rund, værdig og magelig. Elsker varme, mad og sin plads i sofaen. Tror selv, han er elegant.",
      farver: { mørk: "#7d3510", base: "#d9762b", lys: "#f0a052", stribe: "#a34a14", creme: "#f9dfbd", øje: "#d59a28", snude: "#e39384" },
      lyst: { søvn: 1.6, mad: 1.9, pleje: 1.1, leg: 0.55, jagt: 0.5, nysgerrig: 0.8, udforsk: 0.6, social: 1.1, ballade: 0.75, uheld: 1.7, møbler: 1.2, teknik: 0.9, ude: 0.8, absurd: 1, sæson: 1 },
      yndling: ["sofa_hjørne", "seng_midt", "daybed_ude", "chaiselong"], tapper: 1.3, energi: 0.7,
    },
    {
      id: "tiger", navn: "Tiger", voksen: true, størrelse: 1, fedme: 0.92, fart: 1.1, hoved: 1, klokke: true,
      beskrivelse: "Slank jæger med klokke. Patruljerer, planlægger baghold og bliver flov, når det går galt.",
      farver: { mørk: "#6e2a0b", base: "#cf6320", lys: "#ec8f43", stribe: "#8a3a0e", creme: "#f6d6b0", øje: "#8fae3a", snude: "#d98676" },
      lyst: { søvn: 0.9, mad: 0.8, pleje: 1.2, leg: 1, jagt: 1.9, nysgerrig: 1.3, udforsk: 1.6, social: 0.8, ballade: 1.4, uheld: 0.8, møbler: 1.1, teknik: 1.1, ude: 1.8, absurd: 1, sæson: 1 },
      yndling: ["ryglæn", "højskab", "daybed_kontor", "køkkenø_syd"], tapper: 0.6, energi: 1.05,
    },
    {
      id: "krudt", navn: "Krudt", voksen: false, størrelse: 0.7, fedme: 1, fart: 1.12, hoved: 1.22, sløjfe: true,
      beskrivelse: "Killing med alt for meget strøm på. Efterligner de store, falder i søvn midt i det hele og vil med ud, når de store går.",
      farver: { mørk: "#a86a35", base: "#efb475", lys: "#fbd5a3", stribe: "#d08a48", creme: "#fff1dc", øje: "#7f9f3f", snude: "#eda395" },
      lyst: { søvn: 0.85, mad: 0.9, pleje: 0.6, leg: 2.1, jagt: 1.3, nysgerrig: 1.7, udforsk: 1.1, social: 1.6, ballade: 1.6, uheld: 1.5, møbler: 1, teknik: 1.3, ude: 1.1, absurd: 1, sæson: 1.1 },
      yndling: ["sofa_syd", "seng_v20", "daybed_ude"], tapper: 1, energi: 1.4,
    },
  ];
};
