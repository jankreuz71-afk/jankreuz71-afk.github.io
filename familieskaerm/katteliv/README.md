# Katteliv

De tre katte i 3D-huset på fanen Lys lever deres eget liv. Alt kører lokalt i browseren, uden netkald.
Home Assistant bliver kun læst: koden kalder aldrig en tjeneste, så kattene kan ikke røre noget i huset.

## Slå det fra igen
Sæt `cats: { enabled: false }` under `panel_custom.config`. Så kommer de gamle, enkle katte tilbage.
Det samme sker af sig selv, hvis mappen ikke kan hentes.

## Opsætning (alt er valgfrit)
```yaml
cats:
  enabled: true
  names: [Kat 1, Kat 2, Killing]  # stor, stor, killing. Hører kun hjemme i Home Assistant
  size: 1            # kattenes størrelse
  activity: 1        # 0.3 søvnige til 2 fuld fart
  fun: 1             # hvor tit der sker noget sjældent
  off: []            # slags, der er slået fra, fx [absurd]
  on_saver: false    # true: kattene fra kalenderen går, sidder og sover på pauseskærmen
  kitten_out: true   # må killingen komme ud i haven? false = den bliver inde
  bow: 0.35          # hvor stor en del af tiden killingen har sløjfe i håret. 0 = aldrig
  scarf: true        # halstørklæder i december, januar og februar. false = aldrig
  kitten_born: "2026-09-01"  # killingen vokser lidt hver måned
  presence: [binary_sensor.kat_1, null, null]  # hvor de rigtige katte er (ude/inde)
  signals:           # ellers findes enhederne selv
    vacuum: vacuum.robot
    tv: [media_player.tv]
```
Uden `presence` må alle tre gå ud (killingen kun, når `kitten_out` ikke er `false`). Med `presence` følger kattene virkeligheden.

## Værkstedet (testpanelet)
Hold fingeren på ordene "Lys i huset" i godt et sekund. Her kan man se humør, sætte alle optrin i gang,
spole tiden, prøve årstider, vejr og hændelser, skrue på aktivitet og sjov, slå slags fra og se historik.
Simuleringen findes kun i kattenes hoved.

## Filerne
| Fil | Indhold |
| --- | --- |
| `kerne.js` | Tilfældighed, matematik og `Opgave`, som kører manuskripterne |
| `konfiguration.js` | Standardværdier, slags og sjældenhed |
| `personligheder.js` | Kattenes udseende, lyst og yndlingssteder |
| `verden.js`, `navigation.js` | Rum, møbler, pladser og stifinding uden om vægge |
| `krop.js`, `tegning.js`, `rekvisitter.js` | Skelet, positurer, tegning, ting, tøj og partikler |
| `saeson.js`, `huset.js` | Mærkedage og pynt, og øjebliksbilledet af Home Assistant |
| `kat.js`, `motor.js` | Hvad en kat kan, og hvad den får lyst til |
| `levn.js` | Det, der vokser over tid |
| `pause.js`, `pausebilleder.js`, `pause/` | Pauseskærmen, som skal være stille og rolig: ét optrin ad gangen foran, højst ét par øjne bagved, og kattene fra kalenderbillederne med led i, så poter, hoved, ører og hale kan bevæge sig. Et nyt optrin er en metode med `*` og en linje i `optrin()` eller `bagved()` |
| `panel.js`, `liv.js` | Værkstedet og løkken, der samler det hele |
| `aktiviteter/` | Kataloget |

## En ny aktivitet
```js
// aktiviteter/leg.js: id, navn, slags, sjældenhed 1-5, muligheder, manuskript
A("kaste", "Kaster med en mus", "leg", 1, { n: 1, cd: 5 }, function* (s, a) {
  const m = s.ting("mus", s.gulv());   // en ting på et frit sted. Fjernes selv bagefter
  yield* a.hen(m, "trav");             // gå hen til den
  yield* a.tjat(m, 3);                 // tre tjat med poten
  yield* a.pose("sid", 2);             // sid i to sekunder
});
```
`yield 2` venter to sekunder, `yield s.alle(x, y)` kører flere ting samtidig. Mulighederne (`hvem`, `ude`, `sæson`,
`ved`, `hvis`, `cd`, `spek` og resten) er forklaret øverst i `motor.js`. Prøv aktiviteten fra værkstedet bagefter.
