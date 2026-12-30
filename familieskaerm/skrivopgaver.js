/*
 * Familieskærm – opgaverne på fanen Skrivehjælp
 * Kun almindelige opgaver, der passer til ethvert job, for filen er offentlig. Opgaver til et bestemt job og
 * egne prompts ligger i Home Assistant (se skrivehjaelp.js).
 *
 * felter: k = navn i teksten, l = overskrift, p = eksempel i feltet, t = "lang" (stort felt) eller valg = [...] (knapper),
 *         must = skal udfyldes. billede: 1 = svaret er et billede og ikke en tekst. prompt: {k} bliver til det, der er skrevet. En linje med et tomt felt springes over.
 */
const TONE = { k: "tone", l: "Tone", valg: ["Venlig", "Varm og personlig", "Kort og saglig", "Fast, men høflig"] };
const LEN = { k: "langde", l: "Længde", valg: ["Helt kort", "Mellem", "Udførlig"] };

export const OPGAVER = [
  { id: "opslag", navn: "Lav et pyntet opslag", om: "En A4-side til at printe og hænge op", ikon: "billede", billede: 1,
    felter: [{ k: "titel", l: "Overskrift", p: "Fx: Husk at tømme opvaskemaskinen 😊", must: 1 }, { k: "pynt", l: "Hvad skal den pyntes med?", p: "Fx kopper, tallerkener, sæbebobler og hjerter", t: "lang" }, { k: "tekst", l: "Tekst under overskriften", p: "Kan være tom, hvis der skal skrives i hånden", t: "lang" },
      { k: "stil", l: "Stil", valg: ["Sød og tegnet", "Akvarel", "Enkel og stilren", "Sjov og farverig"] }, { k: "farve", l: "Farver", valg: ["Grønne", "Blå", "Varme", "Pastel", "Regnbue"] }, { k: "retning", l: "Papiret", valg: ["På højkant", "På tværs"] }],
    prompt: "Lav et billede: et opslag i A4 til at printe.\nOverskrift: {titel}\nTekst under overskriften: {tekst}\nPynt langs kanten: {pynt}\nStil: {stil}\nFarver: {farve}\nPapiret vender: {retning}\n\nOverskriften skal være stor og let at læse på afstand. Midten skal være hvid, og pynten skal blive ude i kanten." },
  { id: "ret", navn: "Ret et billede", om: "Fjern, tilføj eller flyt noget", ikon: "stjerne", billede: 1,
    felter: [{ k: "vaek", l: "Hvad skal væk?", p: "Fx hunden nederst til højre" }, { k: "til", l: "Hvad skal med?", p: "Fx et grønt hjerte efter overskriften" }, { k: "andet", l: "Andet, der skal ændres", p: "Fx større overskrift" }],
    prompt: "Ret det seneste billede her i samtalen.\nFjern: {vaek}\nTilføj: {til}\nÆndr: {andet}\n\nBehold alt andet præcis, som det er." },
  { id: "besked", navn: "Skriv en besked", om: "Mail, opslag eller sms ud fra stikord", ikon: "mail",
    felter: [{ k: "hvad", l: "Hvad skal der stå?", p: "Stikord er nok, fx: mødet er flyttet til torsdag kl. 14, husk kalender", t: "lang", must: 1 }, { k: "til", l: "Hvem er den til?", p: "Fx mine kolleger" }, TONE, LEN],
    prompt: "Skriv en besked, som jeg kan sende.\nModtager: {til}\nTone: {tone}\nLængde: {langde}\nDet skal den handle om:\n{hvad}\n\nBegynd med det vigtigste. Skriv også et forslag til emnelinje." },
  { id: "svar", navn: "Svar på en besked", om: "Også når svaret er svært at skrive", ikon: "svar",
    felter: [{ k: "fik", l: "Beskeden, du har fået", p: "Sæt teksten ind, og fjern navne først", t: "lang", must: 1 }, { k: "svar", l: "Hvad vil du svare?", p: "Fx: ja tak, men først efter ferien", t: "lang" }, TONE],
    prompt: "Hjælp mig med at svare på en besked.\nTone: {tone}\nJeg vil gerne svare: {svar}\n\nBeskeden, jeg har fået:\n\"\"\"\n{fik}\n\"\"\"\n\nSvar på alt det, der bliver spurgt om. Vis forståelse uden at love mere, end jeg har skrevet." },
  { id: "bedre", navn: "Gør min tekst bedre", om: "Ret fejl, og gør den lettere at læse", ikon: "pen",
    felter: [{ k: "tekst", l: "Din tekst", p: "Sæt teksten ind her", t: "lang", must: 1 }, { k: "hvordan", l: "Hvad skal der ske med den?", valg: ["Ret kun fejl", "Gør den lettere at læse", "Gør den kortere", "Gør den venligere"] }],
    prompt: "Gennemgå min tekst.\nOpgave: {hvordan}\nBehold min mening og min egen måde at skrive på.\n\nTeksten:\n\"\"\"\n{tekst}\n\"\"\"\n\nVis først den færdige tekst. Skriv derefter kort, hvad du har ændret." },
  { id: "kort", navn: "Forklar en lang tekst", om: "Få det vigtigste på et øjeblik", ikon: "liste",
    felter: [{ k: "tekst", l: "Teksten", p: "Sæt den lange tekst ind her", t: "lang", must: 1 }, { k: "fokus", l: "Hvad vil du især vide?", p: "Fx hvad jeg skal gøre, og hvornår" }],
    prompt: "Forklar teksten herunder på almindeligt dansk.\nJeg vil især vide: {fokus}\n\nTeksten:\n\"\"\"\n{tekst}\n\"\"\"\n\nGiv mig det vigtigste i højst fem punkter. Skriv til sidst, hvad jeg skal gøre, og eventuelle datoer." },
  { id: "referat", navn: "Lav et referat", om: "Fra løse noter til færdigt referat", ikon: "moede",
    felter: [{ k: "noter", l: "Dine noter", p: "Skriv løst, rækkefølgen er lige meget", t: "lang", must: 1 }, { k: "mode", l: "Hvilket møde?", p: "Fx teammøde om foråret" }],
    prompt: "Lav et referat ud fra mine noter.\nMøde: {mode}\n\nMine noter:\n\"\"\"\n{noter}\n\"\"\"\n\nDel referatet op i: Kort fortalt, Beslutninger, Opgaver (hvem og hvornår) og Åbne spørgsmål. Skriv \"mangler\", hvis noterne ikke siger, hvem eller hvornår." },
  { id: "ideer", navn: "Få gode ideer", om: "Når du mangler et sted at begynde", ikon: "ide",
    felter: [{ k: "til", l: "Ideer til hvad?", p: "Fx en hyggelig afslutning før sommerferien", t: "lang", must: 1 }, { k: "ramme", l: "Hvad skal det passe med?", p: "Fx 20 personer, en time, næsten ingen penge" }, { k: "antal", l: "Hvor mange?", valg: ["5 ideer", "10 ideer", "3 gennemarbejdede"] }],
    prompt: "Giv mig ideer til: {til}\nAntal: {antal}\nDet skal passe med: {ramme}\n\nIdeerne skal være forskellige og kunne lade sig gøre. Skriv for hver ide, hvad den går ud på, og hvad den kræver. Slut med den, du selv ville vælge, og hvorfor." },
];
