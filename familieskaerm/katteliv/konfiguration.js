// Standardopsætning. Kan overskrives i Home Assistants yaml under panel_custom.config.cats.
export default (K) => {
  K.STANDARD = {
    enabled: true,
    names: [], // kattenes rigtige navne: [stor, stor, killing]. Hører kun hjemme i yaml, ikke i koden
    size: 1, // 1 = normal størrelse
    activity: 1, // 0.3 = søvnige katte … 2 = fuld fart
    fun: 1, // hyppigheden af sjældne og skøre hændelser
    off: [], // kategorier, der er slået fra, fx ["absurd"]
    presence: [], // entiteter, der ved om en kat er ude eller inde, i samme rækkefølge som names
    on_saver: false, // true: kattene fra kalenderen er med på pauseskærmen
    kitten_out: true, // killingen må også komme ud. false = den bliver inde
    bow: 0.35, // hvor stor en del af tiden killingen har sløjfe i håret. 0 = aldrig
    scarf: true, // halstørklæder i december, januar og februar. false = aldrig
    kitten_born: null, // killingens fødselsdag, fx "2026-09-01". Den vokser lidt hver måned
    signals: {}, // faste entiteter, fx { vacuum: "vacuum.x", tv: ["media_player.x"] }. Ellers findes de selv
  };
  K.KATEGORIER = {
    søvn: "Søvn og hvile", mad: "Mad og drikke", pleje: "Pelspleje", leg: "Leg og motion", jagt: "Jagt", nysgerrig: "Nysgerrighed", udforsk: "Udforskning",
    social: "Socialt", ballade: "Ballade og drillerier", uheld: "Komiske uheld", møbler: "Møbler og ting", teknik: "Teknologi", ude: "Udendørs", absurd: "Fantastisk og absurd", sæson: "Årstider og mærkedage",
  };
  // Sandsynlighed pr. valg og mindste tid (minutter i den virkelige verden) mellem to af samme slags
  K.SJÆLDENHED = {
    1: { navn: "Almindelig", p: 0.79, hvil: 0 },
    2: { navn: "Ualmindelig", p: 0.165, hvil: 0 },
    3: { navn: "Sjælden", p: 0.036, hvil: 25 },
    4: { navn: "Meget sjælden", p: 0.0085, hvil: 5 * 60 },
    5: { navn: "Legendarisk", p: 0.0016, hvil: 4 * 24 * 60 },
  };
  K.LAGER = "fs_katteliv_v1"; // localStorage: humør, vaner, historik og indstillinger på denne skærm
};
