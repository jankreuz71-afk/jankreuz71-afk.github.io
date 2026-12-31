/*
 * Familieskærm – custom panel til Home Assistant
 * Bygget efter designet "Vores hjem" (mørkt tema, orange accent).
 *
 * Installation: se README.md. Alle entity-id'er sættes i configuration.yaml under
 * panel_custom -> config. Det der ikke er sat, falder tilbage til DEFAULTS nedenfor.
 */
(() => {
  const VERSION = "2.2";

  const CONN = "connect.computer"; // vores eget id for computeren som højttaler, findes ikke i Home Assistant

  // ---------------------------------------------------------------------------
  // Standardopsætning. Overskriv i configuration.yaml (panel_custom.config).
  // ---------------------------------------------------------------------------
  const DEFAULTS = {
    title: "Vores hjem",
    logo: null, // fx "/local/familieskaerm/logo.png"
    kiosk: true, // skjul HA's sidebar på skærmen
    screensaver: { enabled: true, idle_minutes: 5, night_start: 22, night_end: 6 },

    weather: { entity: "weather.forecast_home", location: "Hjemme", sun: "sun.sun", moon: "sensor.moon_phase" },

    calendar: {
      // Én kalender pr. person + en fælles. Farven følger personen overalt på skærmen.
      // Outlook.com via HACS "MS365 Calendar" (læse + oprette) eller "Remote Calendar" (ICS, kun læse).
      // TJEK: kalender-id'erne får deres navn, når integrationen er sat op
      members: [
        { name: "Familie", calendar: "calendar.familie", color: "#8fb3ad" },
        { name: "Mor", calendar: "calendar.mor", color: "#c9b866" },
        { name: "Far", calendar: "calendar.far", color: "#8fc0cb" },
        { name: "Børn", calendar: "calendar.born", color: "#dedcc3" },
      ],
      shared: [], // (gammel opsætning) bruges kun hvis members er tom
      default_create: "calendar.familie", // forvalgt i "Ny aftale"
      view: "plan", // startvisning på Kalender: plan | month | week | day
      // "Plan" = som papirkalenderen: én række pr. dag, én kolonne pr. person.
      // Aftaler i "Familie" går hen over alle kolonner. Aftaler der starter med "Job"
      // tæller timer sammen pr. uge. Titler med "!" bliver markeret med overstregning (orange).
      plan_columns: ["Far", "Mor", "Børn"], // rækkefølgen (FAR, MOR, børn)
      family: "Familie", // hvilket medlem der går hen over alle kolonner
      job_prefix: "Job",
      // Arbejdskalender (ICS fra Outlook via HA "Remote Calendar"). Kun heldagsaftaler med en by
      // vises, som "<label> i <by>" i medlemmets kolonne. Detaljer fra arbejdet vises aldrig.
      // Dage med en heldagsaftale som "Fri"/"Ferie" springes over. Middelfart er hjemmebasen og vises ikke.
      work: {
        calendar: "calendar.jan_arbejde",
        member: "Far",
        label: "Far",
        places: { "Aarhus": ["aarhus", "århus"], "Ballerup": ["ballerup"], "København": ["københavn", "kobenhavn"] },
        off: ["fri", "ferie", "syg", "afspadsering", "helligdag"],
      },
      // Ferieoversigten. people: hvem der tælles (tom = kolonnerne uden timer, fødselsdage og default_create).
      // year_start: måned, ferieåret begynder. days: dage pr. år, fx { Far: { ferie: 25, feriefri: 5 } } – kan også sættes på skærmen.
      vacation: { people: [], year_start: 9, days: {} },
      // Fødselsdage med flag og alder i højre margen. TJEK: udfyld familie og venner
      birthdays: [], // fx { name: "Mormor", date: "1952-03-14" }
      day_start: 7, // første time i uge-/dagsvisning
      day_end: 22,
      // Månedsbaggrunde 01.webp … 12.webp. Egne billeder pr. måned: backgrounds: { 1: "/local/kalender/januar.jpg", ... }
      background_base: "https://jankreuz71-afk.github.io/familieskaerm/kalender/",
      night_from: 20, // aften/nat-udgaven af baggrunden (stjerner og blåt skær)
      night_to: 6,
      calm: true, // dæmpede farver som de andre faner. false = månedsbilleder og felter i fuld farve
      animations: true, // små animationer efter måned (snefnug, bi, blade, regn)
    },
    waste: [
      // affalddk: én sensor pr. fraktion. State = dato eller antal dage.
      { name: "Pap", entity: "sensor.affalddk_pap", color: "#8fc0cb" },
      { name: "Rest", entity: "sensor.affalddk_restaffald", color: "#4a4a4f" },
      { name: "Plast", entity: "sensor.affalddk_plast_metal", color: "#885359" },
      { name: "Glas", entity: "sensor.affalddk_glas", color: "#5b8f73" },
    ],

    power: {
      price: "sensor.energi_data_service", // Energi Data Service (MTrab)
      eloverblik_hour_prefix: "sensor.eloverblik_energy_", // + "0_1" ... "23_24"
      eloverblik_total: "sensor.eloverblik_energy_total",
      eloverblik_statistic: "sensor.eloverblik_energy_statistic", // langtidsstatistik time for time (forbrugsfilteret)
      year_total: "sensor.el_forbrug_aar", // bruges kun, hvis statistikken mangler
    },

    // Solceller. Standard = Forecast.Solar (gratis, kræver ingen hardware: et estimat ud fra
    // tagets retning/hældning). Når inverter-integrationen er på, skiftes til dens sensorer.
    solar: {
      enabled: true,
      label: "Solceller",
      source: "Growatt",
      // Growatt Server-integrationen (indbygget, samme login som ShinePhone-appen). TJEK navne.
      power: "sensor.growatt_total_output_power", // W eller kW
      today: "sensor.growatt_total_energy_today", // kWh
      tomorrow: null, // fx sensor.energy_production_tomorrow fra Forecast.Solar (valgfri)
      // Eloverblik, produktions-målepunktet (samme token, integrationen tilføjes en gang mere
      // og produktions-målepunktet vælges). Viser overskud solgt til nettet seneste døgn.
      export: "sensor.eloverblik_energy_total_2", // TJEK
    },

    car: {
      name: "Tesla Model Y",
      image: null, // fx "/local/familieskaerm/model-y.png" (transparent PNG)
      charger_name: "Clever carport",
      prefix: "model_y", // Tesla Fleet / Teslemetry / Tessie navngiver entiteter efter bilens navn
      // Enkelte entiteter kan overskrives her, fx battery: sensor.min_bil_batteri
      entities: {},
    },

    heating: {
      // Fjernvarmens langtidsstatistik ("Dansk Fjernvarme" og/eller asfyn.dk). null = findes automatisk
      use_statistic: null,
      water_statistic: null, // vandets statistik (asfyn.dk)
      // Plantegning i meter (fra stueplanen, Eurodan V160). Rum med "climate" kan styres.
      // Ret entity-id'erne til jeres gulvvarme-termostater.
      // Rækkefølgen på Overblik. Alle rum med "climate" vises; rum, der ikke står her, kommer sidst.
      overview: ["Alrum", "Opholdsstue", "Soveværelse", "Kontor", "Udestue"],
      // Rum uden for plantegningen (vises i Overblik og "Hele huset")
      extra: [{ name: "Udestue", desc: "Daikin luft-til-luft varmepumpe", climate: "climate.daikinap27139" }],
      floors: [
        {
          name: "Stueplan",
          w: 26.33,
          h: 9.75,
          rooms: [
            { name: "Garage", x: 0, y: 0, w: 7.57, h: 7.85 },
            { name: "Værelse 10", climate: "climate.vaerelse_10", x: 7.57, y: 0, w: 4.02, h: 3.5 },
            { name: "Værelse 20", climate: "climate.vaerelse_20", x: 11.59, y: 0, w: 3.36, h: 3.5 },
            { name: "Depot", x: 14.95, y: 0, w: 1.64, h: 3.5 },
            { name: "Kontor", climate: "climate.kontor", x: 16.59, y: 0, w: 2.47, h: 3.5 },
            { name: "Bad 1", climate: "climate.bad_1", x: 19.06, y: 0, w: 2.57, h: 3.5 },
            { name: "Soveværelse", climate: "climate.sovevaerelse", x: 21.63, y: 0, w: 4.7, h: 3.5 },
            { name: "Bryggers", desc: "Entré og bryggers", climate: "climate.bryggers", x: 7.57, y: 3.5, w: 3.13, h: 4.35 },
            { name: "Gang", x: 10.7, y: 3.5, w: 2.28, h: 1.3 },
            { name: "Bad 2", climate: "climate.bad_2", x: 10.7, y: 4.8, w: 2.28, h: 3.05 },
            { name: "Alrum", desc: "Køkken og alrum · gulvvarme", climate: "climate.alrum", x: 12.98, y: 3.5, w: 6.13, h: 4.35 },
            { name: "Alrum", climate: "climate.alrum", x: 12.62, y: 7.85, w: 6.6, h: 1.9, part: true },
            { name: "Opholdsstue", climate: "climate.opholdsstue", x: 19.11, y: 3.5, w: 7.22, h: 4.35 },
          ],
        },
      ],
    },

    // Spotify: entity = Spotify-kontoen. speakers = højttalere (fx Sonos) der afspiller og kan gennemse Spotify.
    // connect: en computer med Spotify-appen, der kan vælges som højttaler. match = en del af dens navn i Spotify
    spotify: { entity: "media_player.spotify", sources: [], speakers: [], connect: { name: "iMac", match: "imac" } },

    shopping: { entity: "todo.shopping_list", recipes_url: null },

    // Netto via Salling Group API (nøglen ligger i secrets.yaml, kaldene sker i Home Assistant).
    // madspild = rest-sensor med første Netto i postnummeret, suggest = rest_command til varesøgning.
    netto: { madspild: "sensor.netto_madspild", suggest: "salling_produktforslag", api: false }, // api: true når salling_token er sat

    // Lys (WiZ m.fl.). Styres på fanen Lys.
    // entities tom = alle light.* (WiZ findes automatisk af Home Assistant)
    lights: { label: "Lys", entities: [], pos_by_name: { "ap gang": [11.05, 4.2] } }, // pos_by_name: navn (del af) → [x, y] i meter; AP Gang sidder i åbningen bryggers/gang

    // Siden "Hjem": kameraer (UniFi Protect / Arlo)
    // og seneste bevægelse. Alt gratis, lokale integrationer.
    house: {
      cameras: [
        // UniFi Protect (indbygget) og Arlo (HACS: hass-aarlo). TJEK: navnene kommer fra integrationerne
        { name: "Indkørsel", entity: "camera.indkorsel_high_resolution_channel", source: "Protect" },
        { name: "Have", entity: "camera.have_high_resolution_channel", source: "Protect" },
        { name: "Hoveddør", entity: "camera.aarlo_hoveddor", source: "Arlo" },
        { name: "Carport", entity: "camera.aarlo_carport", source: "Arlo" },
      ],
      motion: [
        // UniFi Protect bevægelse/personer + dørklokke. TJEK
        { name: "Indkørsel", entity: "binary_sensor.indkorsel_motion" },
        { name: "Have", entity: "binary_sensor.have_motion" },
        { name: "Hoveddør (Arlo)", entity: "binary_sensor.aarlo_motion_hoveddor" },
        { name: "Carport (Arlo)", entity: "binary_sensor.aarlo_motion_carport" },
      ],
    },

    neighborhood: {
      title: "Vænget",
      street: "",
      home: "",
      zoom: 19,
      show_contacts: false, // vis telefon/e-mail på skærmen
      // Kilde 1 (anbefalet): Google Sheets-integrationen. Arket skal have kolonnerne
      // Adresse | Fornavn | Efternavn | Fødselsdag | Telefon | E-mail
      sheet: { config_entry: null, worksheet: null },
      // Kilde 2: listen direkte i opsætningen (fx !include vaenget.yaml)
      people: [],
      houses: [],
    },

    network: {
      // UniFi findes automatisk i entitetsregistret (UniFi Network Plus eller den indbyggede UniFi Network)
      platforms: ["unifi_network_plus", "unifi"],
      speedtest: null, // valgfrit: { download: "sensor.x", upload: "sensor.y", ping: "sensor.z" }
    },
    appliances: {
      dishwasher: "kokken_opvaskemaskine", // prefix for Home Connect-entiteterne
      vacuum: "vacuum.saros_20_sonic", // en Dreame-støvsuger findes automatisk og går forud for denne
      mower: null, // lawn_mower.* – findes automatisk når Navimow-integrationen er installeret
      mower_tracker: "device_tracker.navimow_i",
      garage_remote_close: false, // LiftMaster spærrer for lukning via myQ, når der ikke er fotoceller på åbneren. Sæt til true, når de er monteret
      garage_door: null, // cover.* – findes automatisk når MyQ-integrationen er sat op
    },
    sport: {
      // Favoritter får en guldstjerne
      favorites: ["Liverpool", "Real Madrid", "GOG", "Luke Littler"],
      // Streamingtjenester I har: covers = de kanaler tjenesten giver adgang til. Vises med grønt.
      // Jeres tjenester – kanaler i covers vises grønt (YouSee-pakken aflæst i YouSee Play 21/12-2026)
      services: [
        { name: "YouSee", covers: ["DR", "TV 2", "TV 2 Sport", "TV 2 Sport X", "See", "TV3+", "TV3 Sport", "TV3 Max", "Kanal 5", "Eurosport"] },
        { name: "TV 2 Play", covers: ["TV 2"] },
        { name: "Prime Video", covers: ["Prime Video"] },
      ],
      // Fodbold hentes direkte fra ESPN (gratis, ingen opsætning). espn = holdets ESPN-id.
      football: [
        { name: "Liverpool", espn: 364 },
        { name: "Real Madrid", espn: 86 },
        { name: "Arsenal", espn: 359 },
        { name: "Manchester City", espn: 382 },
        { name: "Manchester United", espn: 360 },
        { name: "Chelsea", espn: 363 },
        { name: "Tottenham Hotspur", espn: 367 },
        { name: "Newcastle United", espn: 361 },
        { name: "Aston Villa", espn: 362 },
        { name: "Barcelona", espn: 83 },
        { name: "FC København", espn: 909 },
        { name: "Danmark", espn: 479 },
      ],
      // Håndbold via rest_command.fs_sportsdb (TheSportsDB, gratis nøgle): alle kampe i ligaerne herunder
      handball_leagues: [
        { id: 5135, rounds: 3 }, // HTH Go Ligaen (herrer): næste 3 runder
        { id: 4980, rounds: 0 }, // EHF Champions League: næste kamp
      ],
      // Egne faste kampe: { team, date, home, away, comp, tv }
      fixtures: [],
      // VM i håndbold 2027 (herrer, Tyskland). Tider i dansk tid fra IHF's program (tjekket 23/12-2026).
      // Mellemrundens og slutspillets hold kendes først undervejs. DR/TV 2 = Danmarks kampe, Viaplay = hele VM.
      handball_wc: {
        name: "VM i håndbold", tz: "+01:00", tv: "Viaplay",
        tv_match: { "Danmark-USA": "TV 2 / Viaplay", "Angola-Danmark": "DR / Viaplay", "Danmark-Slovenien": "TV 2 / Viaplay" },
        // "dag tid gruppe hjemme-ude", adskilt af |
        groups:
          "13 17:30 A Serbien-Uruguay|13 18:00 B Italien-Saudi-Arabien|13 20:30 A Tyskland-Tunesien|13 20:30 B Egypten-Kap Verde|" +
          "14 18:00 E Sverige-Grækenland|14 18:00 C Spanien-Tyrkiet|14 18:00 F Færøerne-Algeriet|14 18:00 D Argentina-Brasilien|14 20:30 C Kroatien-Chile|14 20:30 F Portugal-Polen|14 20:30 D Frankrig-Kuwait|14 20:30 E Norge-Qatar|" +
          "15 18:00 G Slovenien-Angola|15 18:00 B Saudi-Arabien-Egypten|15 18:00 H Nordmakedonien-Japan|15 18:00 A Serbien-Tunesien|15 20:30 H Island-Bahrain|15 20:30 G Danmark-USA|15 20:30 B Italien-Kap Verde|15 20:30 A Uruguay-Tyskland|" +
          "16 18:00 D Frankrig-Brasilien|16 18:00 E Qatar-Sverige|16 18:00 C Spanien-Chile|16 18:00 F Algeriet-Portugal|16 20:30 E Norge-Grækenland|16 20:30 C Tyrkiet-Kroatien|16 20:30 F Færøerne-Polen|16 20:30 D Kuwait-Argentina|" +
          "17 18:00 A Tunesien-Uruguay|17 18:00 G Slovenien-USA|17 18:00 B Kap Verde-Saudi-Arabien|17 18:00 H Nordmakedonien-Bahrain|17 20:30 B Egypten-Italien|17 20:30 H Japan-Island|17 20:30 A Tyskland-Serbien|17 20:30 G Angola-Danmark|" +
          "18 18:00 D Brasilien-Kuwait|18 18:00 E Grækenland-Qatar|18 18:00 C Chile-Tyrkiet|18 18:00 F Polen-Algeriet|18 20:30 E Sverige-Norge|18 20:30 C Kroatien-Spanien|18 20:30 F Portugal-Færøerne|18 20:30 D Argentina-Frankrig|" +
          "19 18:00 G USA-Angola|19 18:00 H Bahrain-Japan|19 20:30 H Island-Nordmakedonien|19 20:30 G Danmark-Slovenien",
        // [dag, tid, titel, timer, note]
        later: [
          ...[20, 21, 22, 23, 24, 25].map((d) => [d, "15:30", "mellemrunde", 7, "+ 18.00 og 20.30"]),
          [26, "17:30", "kvartfinale", 2], [26, "20:30", "kvartfinale", 2],
          [27, "17:30", "kvartfinale", 2], [27, "20:30", "kvartfinale", 2],
          [29, "17:30", "semifinale", 2], [29, "20:30", "semifinale", 2],
          [31, "17:30", "bronzekamp", 2], [31, "20:30", "finale", 2],
        ],
      },
      // Dart (PDC): næste session hentes fra TheSportsDB (liga 4554); store turneringer står her
      darts: {
        league: 4554,
        // PDC top 20 (Order of Merit før VM 2026/27 – ret efter behov)
        top20: ["Luke Littler", "Gian van Veen", "Gerwyn Price", "Luke Humphries", "Jonny Clayton", "Michael van Gerwen", "Ross Smith", "James Wade", "Nathan Aspinall", "Stephen Bunting", "Josh Rock", "Danny Noppert", "Gary Anderson", "Ryan Searle", "Wessel Nijman", "Chris Dobey", "Jermaine Wattimena", "Luke Woodhouse", "Martin Schindler", "Damon Heta"],
        tv: "Viaplay",
        // Sessionstider: TheSportsDB har kun datoen for dart (tid = 00:00), så de kendte tider står her i UTC
        // [start, runde, timer]. Kilde: PDC's program 12.30/19.00 britisk tid (tjekket 23/12-2026).
        sessions: [
          {
            name: "VM i dart", place: "Alexandra Palace", tv: "Viaplay / TV3 Sport / See",
            // [start, runde, timer, første kampnr., antal kampe]. Kampnumrene følger Wikipedias program.
            list: [
              ["2026-12-23T12:30Z", "2. runde", 4.5, 89, 4], ["2026-12-23T19:00Z", "2. runde", 4.5, 93, 4],
              ["2026-12-27T12:30Z", "3. runde", 4.5, 97, 3], ["2026-12-27T19:00Z", "3. runde", 4.5, 100, 3],
              ["2026-12-28T12:30Z", "3. runde", 4.5, 103, 3], ["2026-12-28T19:00Z", "3. runde", 4.5, 106, 3],
              ["2026-12-29T12:30Z", "3. runde", 4.5, 109, 3], ["2026-12-29T19:00Z", "3. og 4. runde", 4.5, 112, 3],
              ["2026-12-30T12:30Z", "4. runde", 4.5, 115, 3], ["2026-12-30T19:00Z", "4. runde", 4.5, 118, 3],
              ["2027-01-01T12:30Z", "kvartfinaler", 4, 121, 2], ["2027-01-01T19:00Z", "kvartfinaler", 4, 123, 2],
              ["2027-01-02T19:30Z", "semifinaler", 4, 125, 2],
              ["2027-01-03T20:00Z", "finale", 3, 127, 1],
            ],
            // Kampene hentes herfra og opdaterer sig selv; matches bruges, til siden er udfyldt
            wiki: "2027_PDC_World_Darts_Championship",
            matches: {
              93: ["Wessel Nijman", "Max Hopp"], 94: ["Ryan Searle", "Cam Crabtree"], 95: ["Michael van Gerwen", "Keane Barry"], 96: ["Damon Heta", "Dave Chisnall"],
            },
            // Kendte opgør uden dag endnu: vises under rundens første session, til programmet er offentliggjort
            draw: {
              "3. runde": [["Luke Littler", "Scott Williams"], ["Cor Dekker", "Kevin Doets"], ["Beau Greaves", "Jack Drayton"], ["Callan Rydz", "Rob Cross"], ["Luke Humphries", "Ritchie Edhouse"], ["Adam Gawlas", "Jermaine Wattimena"], ["Archie Self", "Andrew Gilding"], ["Martin Schindler", "Krzysztof Ratajski"], ["Gian van Veen", "Daryl Gurney"], ["Justin Hood", "Gary Anderson"], ["Ross Smith", "Niels Zonneveld"], ["Stephen Bunting", "Raymond van Barneveld"], ["Alan Soutar", "Niko Springer"]],
            },
          },
        ],
        majors: [
          { name: "VM i dart", from: "2026-12-11", to: "2027-01-03", place: "Alexandra Palace, London" },
          { name: "World Masters", from: "2027-01-27", to: "2027-01-31", place: "Milton Keynes" },
          { name: "Premier League Darts", from: "2027-02-04", to: "2027-05-27", place: "Glasgow → The O2, London" },
          { name: "World Cup of Darts", from: "2027-06-10", to: "2027-06-13", place: "Frankfurt" },
          { name: "World Matchplay", from: "2027-07-17", to: "2027-07-25", place: "Blackpool" },
          { name: "World Grand Prix", from: "2027-09-27", to: "2027-10-03", place: "Leicester" },
          { name: "EM i dart", from: "2027-10-26", to: "2027-10-31", place: "Dortmund" },
          { name: "Grand Slam of Darts", from: "2027-11-06", to: "2027-11-14", place: "Wolverhampton" },
          { name: "Players Championship Finals", from: "2027-11-26", to: "2027-11-28", place: "Minehead" },
        ],
      },
      // Formel 1: grandprixer og sprintløb. Åben kalender (sportstimes/f1 på GitHub) med alle starttider i UTC.
      f1: {
        url: "https://raw.githubusercontent.com/sportstimes/f1/main/_db/f1/{year}.json",
        tv: { gp: "Viaplay / TV3+", sprint: "Viaplay" },
      },
      // TV-kanal pr. turnering (danske rettigheder). Kan overskrives pr. kamp med tv: i fixtures.
      // Danske rettigheder 2026/27 (tjekket 21/12-2026). Flere kanaler adskilles med " / " og vises hver for sig.
      tv: {
        "Premier League": "Viaplay / TV3+ / TV3 Sport",
        "Superliga": "TV 2 Sport / Viaplay",
        "Champions League": "Viaplay / TV3 Sport",
        "Europa League": "Disney+",
        "Conference League": "Disney+",
        "LALIGA": "Disney+",
        "FA Cup": "Viaplay / TV3+ / TV3 Sport",
        "Carabao Cup": "Viaplay",
        "Danish Cup": "Viaplay",
        "Nations League": "TV 2 / TV 2 Sport",
        "Championship Qualifying": "TV 2 / DR",
        "World Cup Qualifying": "TV 2 / DR",
        "International Friendly": "TV 2 / DR",
        "Handball League": "TV 2 Sport / TV 2 Play",
        "EHF Champions League": "Viaplay",
        "VM 2027": "DR / TV 2",
      },

    },
  };

  // Varekatalog (almindelige dagligvarer, fx fra Netto) til indkøbslisten – ingen persondata
  const CATALOG = {"Frugt & grønt": "Bananer|Æbler|Pærer|Appelsiner|Clementiner|Citroner|Lime|Vindruer|Jordbær|Blåbær|Hindbær|Kiwi|Mango|Ananas|Melon|Vandmelon|Avocado|Agurk|Tomater|Cherrytomater|Peberfrugt|Gulerødder|Kartofler|Bagekartofler|Søde kartofler|Løg|Rødløg|Hvidløg|Ingefær|Forårsløg|Porrer|Broccoli|Blomkål|Spidskål|Hvidkål|Rødkål|Rosenkål|Squash|Aubergine|Champignon|Salat|Icebergsalat|Spinat|Rucola|Majs|Ærter|Grønne bønner|Asparges|Selleri|Rødbeder|Pastinak|Persille|Basilikum|Purløg|Dild|Koriander|Frisk mynte|Brombær|Nektariner|Ferskner|Blommer|Grapefrugt|Granatæble|Dadler|Figner|Abrikoser|Små kartofler|Chili|Grønkål|Babyspinat|Salatmix|Østershatte|Knoldselleri|Persillerod|Radiser|Majskolber|Sukkerærter|Mynte|Timian|Rosmarin", "Mejeri & æg": "Letmælk|Minimælk|Sødmælk|Skummetmælk|Havredrik|Kærnemælk|A38|Yoghurt naturel|Græsk yoghurt|Skyr|Frugtyoghurt|Piskefløde|Madlavningsfløde|Creme fraiche 18%|Creme fraiche 9%|Smør|Kærgården|Bakkedal|Æg|Skrabeæg|Økologiske æg|Ost i skiver|Skæreost|Revet ost|Mozzarella|Feta|Parmesan|Hytteost|Smøreost|Flødeost|Brie|Rygeost|Mælkesnitte|Koldskål|Kammerjunkere|Smoothie|Juice|Laktosefri mælk|Kaffefløde|Cremefraiche|Yoghurt|Drikkeyoghurt|Tykmælk|Smørbart|Margarine|Pasteuriserede æg|Sojadrik|Mandeldrik|Kokosdrik|Laktosefri yoghurt|Danbo|Havarti|Gouda|Cheddar|Revet mozzarella|Grana Padano|Salatost|Camembert|Blåskimmelost|Gorgonzola|Emmentaler|Edam|Halloumi|Paneer|Ricotta|Mascarpone|Babybel", "Brød & bageri": "Rugbrød|Toastbrød|Franskbrød|Grovboller|Hvide boller|Burgerboller|Pølsebrød|Wraps|Tortillas|Pitabrød|Naanbrød|Knækbrød|Rugbrødschips|Croissanter|Kanelsnegle|Wienerbrød|Baguette|Flutes|Hotdogbrød|Pandekager|Kiks|Tvebakker|Grovbrød|Surdejsbrød|Fuldkornsbrød|Boller|Rundstykker|Fladbrød|Ciabatta|Kanelstang|Snegle|Sandwichbrød", "Kød & fisk": "Hakket oksekød|Hakket svinekød|Hakket kylling|Hakket kalv og flæsk|Kyllingebryst|Kyllingelår|Hel kylling|Kyllingeinderfilet|Svinemørbrad|Nakkekoteletter|Koteletter|Flæskesteg|Bacon|Bacon i tern|Medisterpølse|Pølser|Grillpølser|Frikadeller|Oksefilet|Bøffer|Culottesteg|Kalkunbryst|Laks|Torsk|Rejer|Tun på dåse|Makrel i tomat|Sild|Fiskefrikadeller|Rogn|Hakket grisekød|Kyllingeoverlår|Kyllingeunderlår|Kyllingestrimler|Kyllingevinger|Oksebøffer|Entrecôte|Oksemørbrad|Oksesteg|Grydekød af okse|Svinekoteletter|Stegeflæsk|Nakkefilet|Spareribs|Wienerpølser|Cocktailpølser|Andebryst|Andelår|Hel and|Berberiand|Lammekød|Lammekoteletter|Færdige frikadeller|Kødboller|Skinkestrimler|Røget laks|Rødspættefileter|Kæmperejer|Krebsehaler|Muslinger|Makrelfilet|Røget makrel|Marinerede sild|Karrysild|Fiskefars|Tunsteak", "Pålæg": "Leverpostej|Rullepølse|Hamburgerryg|Skinke|Spegepølse|Salami|Kyllingepålæg|Kalkunpålæg|Hønsesalat|Rejesalat|Italiensk salat|Makrel salat|Æggesalat|Pålægschokolade|Nutella|Peanutbutter|Marmelade|Honning|Roastbeef|Kødpølse|Chorizo|Serranoskinke|Prosciutto|Tunsalat|Kartoffelsalat|Coleslaw|Hummus|Guacamole|Tapas|Oliven på køl|Tzatziki|Færdiglavet sandwich|Færdigret på køl|Fersk pasta|Ravioli|Tortellini", "Frost": "Frosne ærter|Frossen spinat|Frossen broccoli|Wokgrøntsager|Frosne bær|Frosne jordbær|Pommes frites|Kartoffelbåde|Fiskefileter|Fiskepinde|Frossen pizza|Lasagne|Kyllingenuggets|Is|Isvafler|Flødeboller|Frossen brød|Forårsruller|Frosne majs|Frossen blomkål|Frossen grøntsagsblanding|Wokblanding|Frosne blåbær|Frosne hindbær|Frossen mango|Rösti|Hash browns|Nuggets|Frosne fiskefileter|Frosne rejer|Frosne laksefileter|Frosne kyllingestykker|Frostbrød|Ispinde|Sorbet", "Kolonial": "Pasta|Spaghetti|Lasagneplader|Ris|Basmatiris|Risengrød ris|Havregryn|Müsli|Cornflakes|Mel|Hvedemel|Sukker|Flormelis|Bagepulver|Gær|Vaniljesukker|Kakao|Rasp|Bouillon|Hakkede tomater|Tomatpuré|Passata|Kokosmælk|Kikærter|Kidneybønner|Linser|Majs på dåse|Olivenolie|Rapsolie|Eddike|Ketchup|Remoulade|Sennep|Mayonnaise|Soja|Sweet chili|Pesto|Salt|Peber|Paprika|Karry|Kanel|Oregano|Taco krydderi|Tacoskaller|Salsa|Nudler|Supper|Pastasauce|Sirup|Rosiner|Nødder|Mandler|Penne|Fusilli|Makaroni|Fuldkornspasta|Ægnudler|Risnudler|Instantnudler|Jasminris|Grødris|Fuldkornsris|Risottoris|Couscous|Bulgur|Quinoa|Røde linser|Grønne linser|Tørrede kikærter|Tørrede bønner|Kartoffelmos pulver|Flåede tomater|Kikærter på dåse|Sorte bønner|Hvide bønner|Baked beans|Ærter på dåse|Sardiner|Ananas på dåse|Ferskner på dåse|Abrikoser på dåse|Asparges på dåse|Syltede agurker|Cornichoner|Syltede rødbeder|Syltet rødkål|Asier|Oliven|Kapres|Jalapeños|Soltørrede tomater|Peberfrugter på glas|Æblemos|Solsikkeolie|Sesamolie|Balsamico|Æblecidereddike|Dijonsennep|Sojasauce|Worcestershiresauce|Chilisauce|Sriracha|Sød chilisauce|BBQ-sauce|Teriyakisauce|Fiskesauce|Østerssauce|Salatdressing|Bearnaisesauce|Hollandaise|Brun sauce|Bouillonterninger|Fond|Gurkemeje|Spidskommen|Tørret basilikum|Tørret timian|Kardemomme|Muskatnød|Chiliflager|Hvidløgspulver|Løgpulver|Sukkerfri sødemidler|Madkulør|Fuldkornsmel|Rugmel|Grahamsmel|Pizzamel|Durummel|Maizena|Kartoffelmel|Brun farin|Vaniljestang|Natron|Tørgær|Mørk bagechokolade|Lys bagechokolade|Kokosmel|Gelatine|Valnødder|Hasselnødder|Pekannødder|Mandelmel|Marcipan|Nougat|Kagekrymmel|Kageblanding|Dessertmix|Karamelsauce|Chokoladesauce|Granola|Morgenmadsprodukter|Choko morgenmadsprodukter|Chokoladepålæg|Appelsinmarmelade|Jordbærsyltetøj|Müslibar|Espresso|Kaffekapsler|Kaffefiltre|Sort te|Grøn te|Urtete|Frugtte|Kamillete|Kakaopulver til drik|Cappuccinopulver|Chai|Julemedister|Risalamande|Kirsebærsauce|Gløgg|Æbleskiver|Ristede mandler|Julechokolade|Chokoladejulekalender|Adventslys|Påskeæg|Chokoladepåskeæg|Fastelavnsboller|Grillkul|Grillbriketter|Optænding|Engangsgrill|Iskaffe|Rabarber|Græskar|Halloween-slik", "Snacks & slik": "Chips|Popcorn|Saltstænger|Peanuts|Chokolade|Mørk chokolade|Vingummi|Lakrids|Slik|Småkager|Digestive|Kiks med chokolade|Mysli-barer|Riskiks|Tortillachips|Saltede peanuts|Cashewnødder|Pistacienødder|Mælkechokolade|Hvid chokolade|Bolsjer|Tyggegummi|Skumslik|Karameller|Cookies|Cremefyldte kiks|Vafler|Brunkager|Pebernødder|Vaniljekranse|Kransekage|Proteinbar", "Drikkevarer": "Kaffe|Kaffebønner|Instant kaffe|Te|Danskvand|Kildevand|Sodavand|Cola|Cola zero|Appelsinjuice|Æblejuice|Saftevand|Øl|Alkoholfri øl|Rødvin|Hvidvin|Energidrik|Kakaomælk|Mineralvand|Cola uden sukker|Appelsinsodavand|Citronsodavand|Tonic|Ginger ale|Iste|Multijuice|Sportsdrik|Alkoholfri mousserende vin|Classic øl|Specialøl|Cider|Rosévin|Mousserende vin|Champagne|Portvin|Sherry|Gin|Rom|Vodka|Whisky|Akvavit|Likør|Bitter", "Husholdning": "Toiletpapir|Køkkenruller|Servietter|Opvaskemiddel|Opvasketabs|Vaskemiddel|Skyllemiddel|Rengøringsmiddel|Universalrengøring|Klude|Svampe|Affaldsposer|Fryseposer|Bagepapir|Sølvpapir|Husholdningsfilm|Stearinlys|Batterier|Elpærer|Tændstikker|Lommetørklæder|Madpapir|Alufolie|Maskinopvaskesalt|Afspændingsmiddel|Skuresvampe|Opvaskebørste|Mikrofiberklude|Glasrens|Toiletrens|Kalkfjerner|Gulvrengøring|Køkkenrens|Badeværelsesrens|Vaskepulver|Flydende vaskemiddel|Pletfjerner|Gummihandsker|Fyrfadslys|Bloklys|Batterier AA|Batterier AAA|Kattetørfoder|Vådfoder til kat|Kattegodbidder|Kattegrus|Hundetørfoder|Vådfoder til hund|Hundegodbidder|Hundeaffaldsposer", "Personlig pleje": "Tandpasta|Tandbørster|Shampoo|Balsam|Showergel|Sæbe|Håndsæbe|Deodorant|Barberblade|Vatpinde|Vatrondeller|Bind|Tamponer|Plaster|Solcreme|Håndcreme|Bodyshampoo|Tandtråd|Mundskyl|Barberskum|Skrabere|Dagcreme|Bodylotion|Læbepomade|Trusseindlæg|Håndsprit", "Baby & børn": "Bleer|Vådservietter|Modermælkserstatning|Grød til baby|Babymos|Frugtpose|Børneyoghurt|Madpakkeposer|Babyvådservietter|Babymad|Babygrød|Sutteflasker|Zinksalve"};
  const catItems = Object.entries(CATALOG).flatMap(([c, v]) => v.split("|").map((n) => ({ n, c, k: n.toLowerCase() })));

  const CAT_META = {"Frugt & grønt": ["#7fae6b", "🥦"], "Mejeri & æg": ["#abd6df", "🥛"], "Brød & bageri": ["#c9a46a", "🍞"], "Kød & fisk": ["#b56a6f", "🥩"], "Pålæg": ["#d08f7a", "🥪"], "Frost": ["#8fb8e0", "🧊"], "Kolonial": ["#a6984f", "🥫"], "Snacks & slik": ["#c77dab", "🍫"], "Drikkevarer": ["#6d8883", "🥤"], "Husholdning": ["#8e8a9c", "🧽"], "Personlig pleje": ["#9fb6c9", "🧴"], "Baby & børn": ["#e0b7c3", "🍼"]};
  const ICON_KW = [["banan", "🍌"], ["æble", "🍎"], ["pære", "🍐"], ["appelsin", "🍊"], ["clementin", "🍊"], ["citron", "🍋"], ["lime", "🍋"], ["vindru", "🍇"], ["jordbær", "🍓"], ["blåbær", "🫐"], ["hindbær", "🍓"], ["bær", "🫐"], ["kiwi", "🥝"], ["mango", "🥭"], ["ananas", "🍍"], ["vandmelon", "🍉"], ["melon", "🍈"], ["avocado", "🥑"], ["agurk", "🥒"], ["cherrytomat", "🍅"], ["tomat", "🍅"], ["peberfrugt", "🫑"], ["gulerød", "🥕"], ["kartoffelbåd", "🍟"], ["pommes", "🍟"], ["kartofl", "🥔"], ["rødløg", "🧅"], ["forårsløg", "🧅"], ["hvidløg", "🧄"], ["løg", "🧅"], ["ingefær", "🫚"], ["porre", "🧅"], ["broccoli", "🥦"], ["blomkål", "🥦"], ["kål", "🥬"], ["squash", "🥒"], ["aubergine", "🍆"], ["champignon", "🍄"], ["salat", "🥗"], ["spinat", "🥬"], ["rucola", "🥬"], ["majs", "🌽"], ["ærter", "🫛"], ["bønner", "🫘"], ["asparges", "🌱"], ["selleri", "🥬"], ["rødbede", "🫜"], ["pastinak", "🥕"], ["persille", "🌿"], ["basilikum", "🌿"], ["purløg", "🌿"], ["dild", "🌿"], ["koriander", "🌿"], ["mynte", "🌿"], ["kakaomælk", "🍫"], ["modermælk", "🍼"], ["havredrik", "🥛"], ["kokosmælk", "🥥"], ["mælk", "🥛"], ["a38", "🥛"], ["skyr", "🥣"], ["yoghurt", "🥣"], ["fløde", "🥛"], ["smør", "🧈"], ["kærgården", "🧈"], ["bakkedal", "🧈"], ["æg", "🥚"], ["ost", "🧀"], ["mozzarella", "🧀"], ["feta", "🧀"], ["parmesan", "🧀"], ["brie", "🧀"], ["koldskål", "🥣"], ["kammerjunker", "🍪"], ["smoothie", "🥤"], ["juice", "🧃"], ["rugbrødschips", "🥨"], ["rugbrød", "🍞"], ["toast", "🍞"], ["franskbrød", "🍞"], ["boller", "🥯"], ["pølsebrød", "🌭"], ["hotdog", "🌭"], ["wraps", "🌯"], ["tortilla", "🌯"], ["pita", "🫓"], ["naan", "🫓"], ["knækbrød", "🍘"], ["croissant", "🥐"], ["kanelsnegl", "🥐"], ["wienerbrød", "🥐"], ["baguette", "🥖"], ["flutes", "🥖"], ["pandekage", "🥞"], ["tvebakker", "🍞"], ["kylling", "🍗"], ["kalkun", "🦃"], ["hakket", "🥩"], ["svin", "🥩"], ["mørbrad", "🥩"], ["kotelet", "🥩"], ["flæsk", "🥓"], ["bacon", "🥓"], ["medister", "🌭"], ["pølse", "🌭"], ["frikadel", "🍖"], ["okse", "🥩"], ["bøf", "🥩"], ["culotte", "🥩"], ["steg", "🥩"], ["laks", "🐟"], ["torsk", "🐟"], ["rejer", "🦐"], ["tun", "🐟"], ["makrel", "🐟"], ["sild", "🐟"], ["fisk", "🐟"], ["rogn", "🐟"], ["leverpostej", "🥪"], ["rullepølse", "🥪"], ["skinke", "🍖"], ["hamburgerryg", "🍖"], ["salami", "🍕"], ["spegepølse", "🥓"], ["pålæg", "🥪"], ["nutella", "🍫"], ["chokolade", "🍫"], ["peanut", "🥜"], ["marmelade", "🍯"], ["honning", "🍯"], ["pizza", "🍕"], ["lasagne", "🍝"], ["nuggets", "🍗"], ["isvafl", "🍦"], ["is", "🍨"], ["forårsrulle", "🥟"], ["spaghetti", "🍝"], ["pasta", "🍝"], ["nudler", "🍜"], ["ris", "🍚"], ["havregryn", "🥣"], ["müsli", "🥣"], ["cornflakes", "🥣"], ["mel", "🌾"], ["sukker", "🧂"], ["flormelis", "🧂"], ["bagepulver", "🧁"], ["gær", "🧁"], ["vanilje", "🧁"], ["kakao", "🍫"], ["rasp", "🍞"], ["bouillon", "🍲"], ["tomatpuré", "🍅"], ["passata", "🍅"], ["kikærter", "🫘"], ["linser", "🫘"], ["olie", "🫒"], ["eddike", "🍶"], ["ketchup", "🍅"], ["remoulade", "🥫"], ["sennep", "🌭"], ["mayonnaise", "🥚"], ["soja", "🍶"], ["chili", "🌶️"], ["pesto", "🌿"], ["salt", "🧂"], ["peber", "🧂"], ["paprika", "🌶️"], ["karry", "🍛"], ["kanel", "🍂"], ["oregano", "🌿"], ["taco", "🌮"], ["salsa", "🌶️"], ["supper", "🍲"], ["sauce", "🥫"], ["sirup", "🍯"], ["rosiner", "🍇"], ["nødder", "🌰"], ["mandler", "🌰"], ["chips", "🥔"], ["popcorn", "🍿"], ["saltstænger", "🥨"], ["peanuts", "🥜"], ["vingummi", "🍬"], ["lakrids", "🍬"], ["slik", "🍬"], ["småkager", "🍪"], ["digestive", "🍪"], ["kiks", "🍪"], ["barer", "🍫"], ["riskiks", "🍘"], ["kaffe", "☕"], ["te", "🍵"], ["danskvand", "💧"], ["kildevand", "💧"], ["cola", "🥤"], ["sodavand", "🥤"], ["saft", "🧃"], ["alkoholfri", "🍺"], ["øl", "🍺"], ["rødvin", "🍷"], ["hvidvin", "🥂"], ["energi", "⚡"], ["toiletpapir", "🧻"], ["køkkenrulle", "🧻"], ["servietter", "🧻"], ["opvask", "🍽️"], ["vaskemiddel", "🧺"], ["skyllemiddel", "🧺"], ["rengøring", "🧽"], ["klude", "🧽"], ["svampe", "🧽"], ["affaldspose", "🗑️"], ["frysepose", "🛍️"], ["bagepapir", "📜"], ["sølvpapir", "📜"], ["film", "📜"], ["stearin", "🕯️"], ["batteri", "🔋"], ["tændstik", "🔥"], ["tandpasta", "🪥"], ["tandbørste", "🪥"], ["shampoo", "🧴"], ["balsam", "🧴"], ["shower", "🚿"], ["sæbe", "🧼"], ["deodorant", "🧴"], ["barber", "🪒"], ["vatpinde", "🦻"], ["vatrondel", "⚪"], ["bind", "🩹"], ["tampon", "🩹"], ["plaster", "🩹"], ["solcreme", "🧴"], ["håndcreme", "🧴"], ["bleer", "👶"], ["vådserviet", "🧻"], ["grød", "🥣"], ["babymos", "🥣"], ["frugtpose", "🍎"], ["børneyoghurt", "🥣"], ["madpakke", "🥪"], ["flødeboller", "🍫"], ["fraiche", "🥛"], ["kikærter", "🫘"], ["purløg", "🌿"], ["wokgrøntsager", "🥦"], ["brød", "🍞"], ["koteletter", "🥩"], ["pølser", "🌭"], ["rullepølse", "🥪"], ["søde", "🍠"], ["elpære", "💡"], ["kartofler", "🥔"], ["bøffer", "🥩"], ["mælkesnitte", "🍫"], ["opvaskemiddel", "🍽️"]];
  // Ikon pr. vare: første ord med et match vinder. Danske sammensatte ord har hovedordet til sidst,
  // så "ender på" foretrækkes frem for "starter med" (fx smøreost = ost), og længste nøgle vinder.
  const itemIcon = (n, c) => {
    for (const w of String(n || "").toLowerCase().split(/[\s-]+/)) {
      const end = ICON_KW.filter(([k]) => w.endsWith(k)).sort((x, y) => y[0].length - x[0].length)[0];
      if (end) return end[1];
      const start = ICON_KW.filter(([k]) => k.length >= 4 && w.startsWith(k)).sort((x, y) => y[0].length - x[0].length)[0];
      if (start) return start[1];
    }
    return CAT_META[c]?.[1] || "🛒";
  };
  const itemCat = (n) => catItems.find((x) => x.k === String(n || "").toLowerCase())?.c || null;

  // Antal ligger i beskrivelsen (Bring! kalder den "specifikation"), fx "2 stk"
  // Lister uden beskrivelse (fx HA's indkøbsliste) får antallet som " ×2" bag navnet
  const QSUF = /\s*[×x]\s*(\d+)\s*$/i;
  const baseName = (n) => String(n || "").replace(QSUF, "").trim();
  const qtyOf = (it) => Math.max(1, parseInt(String(it?.description || "").match(/^\s*(\d+)/)?.[1] || String(it?.summary || "").match(QSUF)?.[1] || "1", 10));

  // Hovedfaner (rækkefølge = navigationen) og underfaner
  const PAGES = [
    ["home", "Hjem"],
    ["cal", "Kalender"],
    ["weather", "Vejr"],
    ["house", "Kameraer"],
    ["light", "Lys"],
    ["power", "Energi"],
    ["car", "Bil"],
    ["appl", "Apparater"],
    ["music", "Spotify"],
    ["photo", "Fotos"], // vises først, når SmugMug-integrationen svarer (se fotos.js)
    ["serier", "Serier"], // vises kun, når serier.js er hentet
    ["opskrifter", "Opskrifter"], // vises kun, når opskrifter.js er hentet
    ["fest", "Fester"], // vises kun, når fester.js er hentet
    ["skriv", "Skrivehjælp"], // vises kun, når skrivehjaelp.js er hentet
  ];
  const SUBS = {
    cal: [["cal", "Kalender"], ["map", "Vænget"], ["ball", "Sport"]],
    house: [["house", "Kameraer"], ["camlog", "Historik"], ["net", "Netværk"], ["dns", "DNS"]],
    power: [["power", "Strøm"], ["heat", "Varme"], ["heatuse", "Fjernvarme"], ["water", "Vand"]],
    music: [["music", "Spotify"], ["juke", "Jukebox"]],
    fest: [["fest", "Selskabslege"], ["festplan", "Planen"]],
  };
  const ALLPAGES = PAGES.concat(...Object.values(SUBS)).filter((p, i, a) => a.findIndex((q) => q[0] === p[0]) === i);
  const mainOf = (k) => Object.keys(SUBS).find((m) => SUBS[m].some((x) => x[0] === k)) || k;

  // ---------------------------------------------------------------------------
  // Hjælpere
  // ---------------------------------------------------------------------------
  const isObj = (o) => o && typeof o === "object" && !Array.isArray(o);
  const merge = (a, b) => {
    if (!isObj(b)) return b === undefined ? a : b;
    const out = { ...a };
    for (const k of Object.keys(b)) out[k] = isObj(a?.[k]) && isObj(b[k]) ? merge(a[k], b[k]) : b[k];
    return out;
  };
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Ikoner på kalenderaftaler: ord i titlen → ikon (flere ord = flere ikoner). Ordet matches fra ordets start.
  const EV_ICONS = [
    ["🚗", "kør*|bil|køretur"], ["✂️", "frisør|klip*"], ["🦷", "tandlæge|tandpleje"], ["🐾", "dyrlæge|kat|hund"],
    ["🩺", "læge*|doktor|sygehus|hospital|skadestue|speciallæge|fysioterap*|kiropraktor"], ["👓", "optiker|briller"],
    ["💆", "massage|spa|wellness"], ["🎂", "fødselsdag*|fødsdag"], ["💍", "bryllup|bryllupsdag"],
    ["⛪", "kirke|dåb|konfirmation|nadver"], ["🕊️", "begravelse|bisættelse"], ["🎄", "jul|juleaften|juledag|juleferie|julefrokost"],
    ["🎆", "nytår|nytårsaften"], ["🐣", "påske"], ["🎉", "fest|reception|jubilæum|polterabend"],
    ["🃏", "kort|kortspil|bridge|whist|poker"], ["🎲", "spilleaften|brætspil|banko|bingo"],
    ["🍴", "spisning|spis|middag|frokost|brunch|restaurant|aftensmad|grill|buffet"], ["☕", "kaffe|kage"], ["🍷", "vin|øl|bar|drinks"],
    ["✈️", "fly|lufthavn|kastrup|billund"], ["🚆", "tog"], ["⛴️", "færge"], ["🏖️", "ferie|strand"], ["🧳", "rejse|tur"], ["🏡", "sommerhus|hytte"],
    ["⚽", "fodbold*"], ["🤾", "håndbold*"], ["⛳", "golf*|disc*"], ["🎾", "padel*|tennis*|badminton*"], ["🏊", "svøm*"], ["🏃", "løb*|marathon"],
    ["🚴", "cykel|cykling|spinning"], ["🏋️", "fitness|træning|gym|crossfit"], ["🧘", "yoga|pilates"], ["🎣", "fisk|lystfisk*"],
    ["🎵", "koncert|musik|kor|festival"], ["🎭", "teater|musical|revy"], ["🎬", "biograf|bio|film"], ["📚", "bibliotek|bog|lektie*"],
    ["🏫", "skole|forældremøde|skolefest|gymnasie|studie"], ["🧸", "børnehave|vuggestue|dagpleje|sfo"],
    ["💼", "møde|job|arbejde|vagt|kursus|konference|messe"], ["🏦", "bank|skat|revisor|advokat"],
    ["🔧", "værksted|syn|dækskift|dæk|håndværker|vvs|elektriker"], ["🧹", "rengøring|vinduespudser|oprydning"], ["🛒", "indkøb|handle"],
    ["🌱", "have|haven|græs|plæne"], ["🌿", "afspadsering*|fri|fridag"], ["🏠", "besøg|gæster|overnatning"], ["📦", "flytning|flytte"],
    ["💈", "barber"], ["💅", "negle|manicure"], ["🛍️", "shopping"],
  ].map(([ic, w]) => [ic, new RegExp("(^|[^a-zæøåé])(" + w.split("|").map((x) => (x.endsWith("*") ? x.slice(0, -1) : x + "(en|et|er|erne|ne|e|n|s)?(?![a-zæøåé])")).join("|") + ")", "i")]);
  const evIcons = (e) => {
    const t = String(e.title || "");
    const out = e.work ? ["🚗"] : [];
    for (const [ic, re] of EV_ICONS) if (re.test(t) && !out.includes(ic)) out.push(ic);
    return out.slice(0, 3).join("");
  };
  const CAR_W = `<svg width="15" height="15" viewBox="0 0 24 24" style="vertical-align:-2px"><path fill="#f4f4f6" d="M4.6 10.4 6.2 6A2.2 2.2 0 0 1 8.3 4.6h7.4A2.2 2.2 0 0 1 17.8 6l1.6 4.4A2 2 0 0 1 21 12.4V17a1 1 0 0 1-1 1h-1v1.5a1 1 0 0 1-1 1h-1.5a1 1 0 0 1-1-1V18h-7v1.5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V18H4a1 1 0 0 1-1-1v-4.6a2 2 0 0 1 1.6-2zM6.8 10.2h10.4l-1.2-3.4a.8.8 0 0 0-.8-.5H8.8a.8.8 0 0 0-.8.5zM6.5 15.3a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6zm11 0a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6z"/></svg>`;
  const WASTE_PICTO = [["mad", /mad(?!karton)/i], ["rest", /rest/i], ["glas", /glas/i], ["metal", /metal/i], ["papir", /papir/i], ["pap", /pap(?!ir)/i], ["plast", /plast/i], ["karton", /karton/i]];
  // Ferie og feriefridage: heldagsaftaler med "Type: Ferie" i beskrivelsen (eller blot titlen "Ferie"/"Feriefridag")
  const VAC = { ferie: { n: "Ferie", pl: "Ferie", ic: "🏖️", cls: "vac", col: "#c9b866" }, feriefri: { n: "Feriefridag", pl: "Feriefridage", ic: "🌴", cls: "vacf", col: "#8fb3ad" } };
  const TYPE_RE = /^Type: (Ferie|Feriefridag|Aftale)[ \t]*$/im;
  const vacType = (e) => {
    if (!e || !e.allDay || e.waste || e.work) return "";
    const m = TYPE_RE.exec(e.desc || "")?.[1].toLowerCase();
    if (m) return m === "ferie" ? "ferie" : m === "feriefridag" ? "feriefri" : "";
    const t = String(e.title || "").trim();
    return /^ferie$/i.test(t) ? "ferie" : /^feriefri(dag|dage)?$/i.test(t) ? "feriefri" : "";
  };
  const vacDesc = (desc, type, title) => {
    const rest = String(desc || "").replace(TYPE_RE, "").trim();
    const mark = type ? `Type: ${VAC[type].n}` : vacType({ allDay: true, title }) ? "Type: Aftale" : "";
    return [mark, rest].filter(Boolean).join("\n");
  };
  const evT = (e) => {
    const vt = vacType(e);
    if (vt) return `<span style="margin-right:4px">${VAC[vt].ic}</span>${esc(e.title)}`;
    if (e.waste) { const ks = WASTE_PICTO.filter(([, re]) => re.test(e.title)).map(([k]) => k); return `<span style="margin-right:5px;display:inline-flex;gap:1px;vertical-align:-3px">${ks.map((k) => picto(k, 16)).join("")}</span>${esc(e.title)}`; }
    const bm = /^(.*?)\s*\((f\.|født|gift)\s*(\d{4})\)\s*$/i.exec(e.title || "");
    if (bm) { const n = e.start.getFullYear() - +bm[3]; const love = /gift/i.test(bm[2]); return `<span style="margin-right:4px">${love ? "💍" : "🎂"}</span>${esc(bm[1])} <span style="opacity:.75">${n} år${love ? " gift" : ""}</span>`; }
    const ic = evIcons(e).replace("🚗", CAR_W); return (ic ? `<span style="margin-right:4px">${ic}</span>` : "") + esc(e.title); };
  // Temperaturfarver: koldt = dæmpet blå, varmt = dæmpet rød; t 0..1 graduerer hen over knapperne
  const tempCol = (t) => {
    const a = [111, 146, 163], b = [154, 103, 108];
    return a.map((x, i) => Math.round(x + (b[i] - x) * Math.max(0, Math.min(1, t))));
  };
  const tempBtn = (t, on) => {
    const [r, g, b] = tempCol(t);
    return on
      ? `background:rgb(${r},${g},${b}) !important;border-color:rgb(${r},${g},${b}) !important;color:#fff !important`
      : `background:rgba(${r},${g},${b},.2) !important;border-color:rgba(${r},${g},${b},.75) !important;color:rgb(${Math.min(255, r + 70)},${Math.min(255, g + 70)},${Math.min(255, b + 70)}) !important;opacity:.75`;
  };
  // Vagter: planlagt tid gemmes i beskrivelsen ("Planlagt 7.00–15.00"), faktisk tid = aftalens start/slut
  const tShort = (x) => `${x.getHours()}.${pad(x.getMinutes())}`;
  const shiftPlan = (e) => {
    const m = /Planlagt\s+(\d{1,2})[.:](\d{2})\s*[–-]\s*(\d{1,2})[.:](\d{2})/i.exec(e.desc || "");
    if (!m) return { ps: e.start, pe: e.end, edited: false };
    const ps = new Date(e.start); ps.setHours(+m[1], +m[2], 0, 0);
    const pe = new Date(e.start); pe.setHours(+m[3], +m[4], 0, 0);
    if (pe <= ps) pe.setDate(pe.getDate() + 1);
    return { ps, pe, edited: true };
  };
  const shiftDiff = (e) => { const p = shiftPlan(e); return Math.round(((e.end - e.start) - (p.pe - p.ps)) / 60000); };
  // Personalemøder i arbejdskalenderen: vises med eget ikon, men tæller som arbejdstid
  const isMeeting = (e) => /møde/i.test(e.title || "");
  const fmtDiff = (m) => { if (!m) return "±0"; const a = Math.abs(m), h = Math.floor(a / 60), r = a % 60; return (m > 0 ? "+" : "−") + (h ? h + " t" + (r ? " " + r + " m" : "") : r + " m"); };
  const diffPill = (m, small) => m ? `<span style="display:inline-block;margin-left:6px;border-radius:9px;padding:0 6px;line-height:${small ? 16 : 18}px;font-size:${small ? 11 : 12}px;font-weight:700;background:${m > 0 ? "rgba(183,174,102,.22);color:#e3d68e;border:1px solid #b7ae66" : "rgba(111,146,163,.22);color:#a9c8d6;border:1px solid #6f92a3"}">${fmtDiff(m)}</span>` : "";
  // Odense Renovations piktogrammer (hvid figur på farvet felt)
  // 3D-huset (Lys-fanen). Mål i meter fra stueplanen (tegning 40): x mod øst langs huset fra garagegavlen, y mod syd.
  // lysdiode: kuppel, krave, to ben og to lysstråler (centreret i 0,0)
  const DIODE = `<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M-5.5 2.5V-3a4 4 0 0 1 8 0V2.5z" fill="currentColor" fill-opacity=".28"/><path d="M-7 2.5h11M-3.5 2.5v7M.5 2.5v4.5M5.5-5.5l2.8-2.4M6.3-1.8h3.4"/></g>`;
  // pitch/rise = sinus/cosinus til kameraets højde: 67° over vandret (90° er lige oppefra)
  const L3D = { yaw: 12, pitch: 0.92, rise: 0.39, wall: 1.25, pad: 0.25 };
  const HOUSE3D = (() => {
    const rooms = [
      { name: "Garage", x: 0, y: 0, w: 7.57, h: 7.85, floor: "conc" },
      { name: "Værelse 10", x: 7.57, y: 0, w: 4.02, h: 3.5 },
      { name: "Værelse 20", x: 11.59, y: 0, w: 3.36, h: 3.5 },
      { name: "Depot", x: 14.95, y: 0, w: 1.64, h: 3.5 },
      { name: "Kontor", x: 16.59, y: 0, w: 2.47, h: 3.5, floor: "ltile" },
      { name: "Bad 1", x: 19.06, y: 0, w: 2.57, h: 3.5, floor: "tile" },
      { name: "Soveværelse", x: 21.63, y: 0, w: 4.7, h: 3.5 },
      { name: "Bryggers", x: 7.57, y: 3.5, w: 3.13, h: 4.35, floor: "tile" },
      { name: "Gang", x: 10.7, y: 3.5, w: 2.28, h: 1.3, nolabel: true },
      { name: "Bad 2", x: 10.7, y: 4.8, w: 2.28, h: 3.05, floor: "tile" },
      { name: "Alrum", x: 12.98, y: 3.5, w: 6.13, h: 4.35, floor: "ltile" },
      { name: "Alrum", x: 12.78, y: 7.85, w: 7.01, h: 1.92, part: true, floor: "ltile" },
      { name: "Opholdsstue", x: 19.11, y: 3.5, w: 7.22, h: 4.35, floor: "ltile" },
      { name: "Udestue", x: 20.33, y: 7.85, w: 6, h: 4.5, floor: "ltile", glass: true },
    ];
    // Åbninger målt ud fra tegning 40 (1 m = 37,8 pt; x fra garagegavl, y fra nordfacade). k: win = vindue til gulv, hwin = højt vindue, door, open, port
    const openings = [
      // nordfacade
      { h: 0, a: 1.91, b: 3.24, k: "hwin" }, { h: 0, a: 4.79, b: 6.12, k: "hwin" },
      ...[[9.53, 10.56], [13.19, 14.22], [16.43, 17.46], [19.73, 20.46], [21.47, 22.2], [24.47, 25.2]].map(([a, b]) => ({ h: 0, a, b, k: "win" })),
      // sydfacade
      { h: 7.85, a: 6.47, b: 7.56, k: "door" }, { h: 7.85, a: 8.75, b: 9.84, k: "door" }, { h: 7.85, a: 11.15, b: 12.48, k: "hwin" },
      { h: 7.85, a: 12.98, b: 19.79, k: "open" }, { h: 7.85, a: 20.03, b: 22.08, k: "door" }, { h: 7.85, a: 24.71, b: 25.74, k: "win" },
      { h: 9.77, a: 13.91, b: 15.96, k: "win" }, { h: 9.77, a: 16.61, b: 18.66, k: "door" }, { v: 19.79, a: 8.09, b: 9.12, k: "win" },
      // gavle
      { v: 0, a: 2.15, b: 5.76, k: "port" }, { v: 26.33, a: 6.23, b: 7.26, k: "win" },
      // indvendige døre (1010 mm) og åbninger
      { v: 7.57, a: 3.66, b: 4.75, k: "door" },                                          // garage → bryggers
      { h: 3.5, a: 10.47, b: 11.48, k: "door" }, { h: 3.5, a: 11.78, b: 12.79, k: "door" },  // værelse 10, værelse 20
      { h: 3.5, a: 15.17, b: 16.18, k: "door" }, { h: 3.5, a: 16.48, b: 17.49, k: "door" },  // depot (fransk dør), kontor
      { h: 3.5, a: 19.25, b: 21.3, k: "door" }, { v: 21.63, a: 1.11, b: 2.12, k: "door" },   // bad 1 (bænk/skydedør), bad 1 → soveværelse
      { h: 3.5, a: 21.57, b: 22.58, k: "door" },                                         // soveværelse
      { v: 10.7, a: 3.55, b: 4.95, k: "open" }, { h: 4.8, a: 11.0, b: 11.96, k: "door" }, // bryggers → gang, bad 2
      { v: 12.98, a: 3.55, b: 4.95, k: "open" }, { v: 19.11, a: 3.55, b: 7.85, k: "open" },
    ];
    const extraWalls = [{ h: 2.25, a: 19.06, b: 20.27, t: 0.1, k: "wall" }, { v: 19.79, a: 7.15, b: 7.85, t: 0.32, k: "wall" }]; // tyk vægstump ved alrummet forlænget (brugeren), tynd væg mellem alrum og stue findes ikke
    const furniture = [
      { x: 1.0, y: 0.75, w: 4.6, d: 1.3, h: 0.35, c: "#3d4446" },            // bådtrailer
      // Alumacraft 145 (aluminiumsjolle ca. 4,4 × 1,73 m), stævn mod porten/gavlen, Mercury 40 hk på agterspejlet
      { shape: "boat", pts: [[0.95, 1.35], [1.55, 0.78], [2.45, 0.5], [5.35, 0.5], [5.35, 2.2], [2.45, 2.2], [1.55, 1.92]], z: 0.35, h: 0.62, c: "#c3cacc" },
      { x: 6.95, y: 0.3, w: 0.42, d: 1.1, h: 1.25, c: "#d9dddc" },           // teknikskab + inverter (tegning)
      // værelse 10 (fotos): mørkegrå sovesofa m. chaiselong og lyseblå puder, rundt træbord, mørkt skrivebord m. 2 skærme ved vinduet, akustikpaneler, TV på væg m. lavt TV-bord, golfbag
      { x: 7.8, y: 0.55, w: 0.9, d: 2.3, h: 0.42, c: "#4a4f53" }, { x: 7.8, y: 0.55, w: 0.22, d: 2.3, h: 0.78, c: "#42474b" }, { x: 8.7, y: 2.0, w: 0.75, d: 0.85, h: 0.42, c: "#4a4f53" },
      { x: 8.05, y: 0.75, w: 0.35, d: 0.45, h: 0.15, z: 0.42, c: "#abd6df" }, { x: 8.05, y: 1.5, w: 0.35, d: 0.45, h: 0.15, z: 0.42, c: "#abd6df" },
      { x: 9.0, y: 1.35, w: 0.6, d: 0.6, h: 0.45, c: "#c9a77a" },
      { x: 9.3, y: 0.17, w: 1.9, d: 0.05, h: 1.2, c: "#4a3a2c" },                                                       // akustikpaneler
      { x: 9.5, y: 0.25, w: 1.5, d: 0.7, h: 0.74, c: "#2a2d30" }, { x: 9.75, y: 0.3, w: 0.5, d: 0.05, h: 0.3, z: 0.74, c: "#0d0f10" }, { x: 10.3, y: 0.3, w: 0.5, d: 0.05, h: 0.3, z: 0.74, c: "#0d0f10" },
      { x: 10.0, y: 1.05, w: 0.55, d: 0.55, h: 0.5, c: "#1c1f20" }, { x: 11.1, y: 0.25, w: 0.3, d: 0.3, h: 1.0, c: "#3d4b45" }, // stol, golfbag
      { x: 11.1, y: 1.1, w: 0.4, d: 1.4, h: 0.4, c: "#d7cbb5" }, { x: 11.42, y: 1.2, w: 0.06, d: 1.2, h: 0.7, z: 0.5, c: "#0d0f10" }, // TV-bord + TV
      // værelse 20 (brugeren): dobbeltseng ude midt i rummet, hovedgærde mod vest, natborde + tæppe
      { x: 12.15, y: 0.75, w: 2.5, d: 2.0, h: 0.01, c: "#5d6a66" },
      { x: 12.3, y: 0.95, w: 0.1, d: 1.6, h: 0.9, c: "#8a9480" },
      { x: 12.4, y: 0.95, w: 2.05, d: 1.6, h: 0.45, c: "#a7b48f" }, { x: 12.45, y: 1.03, w: 0.4, d: 0.65, h: 0.13, z: 0.45, c: "#e3e8e6" }, { x: 12.45, y: 1.83, w: 0.4, d: 0.65, h: 0.13, z: 0.45, c: "#e3e8e6" },
      { x: 12.3, y: 0.45, w: 0.45, d: 0.4, h: 0.5, c: "#c9a77a" }, { x: 12.3, y: 2.65, w: 0.45, d: 0.4, h: 0.5, c: "#c9a77a" },
      // kontor (fotos): hvidt skrivebord ved vinduesdøren m. skærm og sort stol, daybed m. lysegrønt tæppe, mørk kommode ved hovedgærdet
      { x: 16.75, y: 0.3, w: 1.3, d: 0.7, h: 0.74, c: "#e6e9e8" }, { x: 17.15, y: 0.35, w: 0.55, d: 0.06, h: 0.35, z: 0.74, c: "#15181a" },
      { x: 17.15, y: 1.1, w: 0.55, d: 0.55, h: 0.5, c: "#1c1f20" },
      { x: 18.1, y: 0.3, w: 0.85, d: 0.5, h: 0.8, c: "#3a3330" }, { x: 18.05, y: 0.85, w: 0.95, d: 2.0, h: 0.45, c: "#a9c3a2" }, { x: 18.15, y: 0.9, w: 0.75, d: 0.38, h: 0.12, z: 0.45, c: "#e3e8e6" },
      // bad 1 (tegning): toilet m. høj cisterne, vask, bruseniche, bænk i nichen mod gangen
      { x: 20.65, y: 0.3, w: 0.42, d: 0.65, h: 0.45, c: "#eef1f0" }, { x: 19.15, y: 0.75, w: 0.48, d: 0.9, h: 0.85, c: "#d9dddc" },
      { x: 19.7, y: 0.3, w: 0.85, d: 0.85, h: 0.02, c: "#4a5458" }, { x: 19.7, y: 1.12, w: 0.85, d: 0.04, h: 1.1, c: "rgba(171,214,223,.35)" },
      { x: 19.55, y: 2.75, w: 0.95, d: 0.45, h: 0.45, c: "#c9a77a" },
      // soveværelse (brugeren): dobbeltseng mellem de to vinduer, garderobeskabe på gavlvæggen (tegning)
      { x: 22.33, y: 0.3, w: 2.0, d: 2.1, h: 0.48, c: "#c4ccca" }, { x: 22.45, y: 0.38, w: 0.8, d: 0.42, h: 0.13, z: 0.48, c: "#eef1f0" }, { x: 23.4, y: 0.38, w: 0.8, d: 0.42, h: 0.13, z: 0.48, c: "#eef1f0" }, { x: 22.33, y: 1.3, w: 2.0, d: 1.1, h: 0.05, z: 0.48, c: "#9aa8a6" }, { x: 25.75, y: 0.3, w: 0.5, d: 2.8, h: 1.2 },
      // bryggers (tegning): kosteskabe langs garagevæggen, bordplade m. vask og plads til vask/tørretumbler
      { x: 7.75, y: 4.45, w: 0.6, d: 2.65, h: 1.25, c: "#d9dddc" }, { x: 10.05, y: 4.95, w: 0.6, d: 2.75, h: 0.9, c: "#cfd6d4" }, { x: 10.15, y: 5.9, w: 0.4, d: 0.5, h: 0.01, z: 0.9, c: "#8a9496" },
      // bad 2 (tegning): toilet m. høj cisterne, vask, brusenische 900 × 905
      { x: 11.0, y: 6.95, w: 0.42, d: 0.65, h: 0.45, c: "#eef1f0" }, { x: 12.45, y: 6.0, w: 0.48, d: 0.6, h: 0.85, c: "#d9dddc" },
      // køkken (fotos): støvet grønne skabe, højskabe i begge ender, ovn i højskab, kogeplade under loftsemhætte
      { x: 13.2, y: 4.86, w: 0.62, d: 1.2, h: 1.25, c: "#5f7369" },           // højskabe
      { x: 13.2, y: 6.06, w: 0.62, d: 2.0, h: 0.9, c: "#5f7369" },            // køkkenrække
      { x: 13.25, y: 6.5, w: 0.5, d: 0.6, h: 0.02, z: 0.9, c: "#111416" },     // kogeplade
      { x: 13.2, y: 8.06, w: 0.62, d: 1.55, h: 1.25, c: "#5f7369" },          // højskabe m. ovn
      { x: 13.82, y: 8.35, w: 0.02, d: 0.55, h: 0.55, z: 0.45, c: "#1a1d1f" }, // ovnlåge
      { x: 15.3, y: 4.91, w: 0.96, d: 3.2, h: 0.86, c: "#4b5154" },           // køkkenø, mørkegrå (3200 × 960)
      { x: 15.28, y: 4.89, w: 1.0, d: 3.24, h: 0.04, z: 0.86, c: "#222527" },  // sort bordplade
      { x: 15.5, y: 6.9, w: 0.55, d: 0.45, h: 0.01, z: 0.9, c: "#0d0f10" },    // vask
      { x: 12.1, y: 5.1, w: 0.9, d: 0.65, h: 0.02, c: "#4a5458" }, { x: 12.1, y: 5.73, w: 0.9, d: 0.04, h: 1.1, c: "rgba(171,214,223,.35)" }, // bruser
      { x: 17.45, y: 5.6, w: 0.95, d: 2.2, h: 0.74, c: "#c9a77a" },          // spisebord, lyst træ, på langs ude på gulvet (brugeren), fri af køkkenø og vinduer
      ...[5.75, 6.45, 7.15].flatMap((y) => [{ x: 17.0, y, w: 0.42, d: 0.45, h: 0.45, c: "#b8925e" }, { x: 18.43, y, w: 0.42, d: 0.45, h: 0.45, c: "#b8925e" }]), // Wishbone-stole
      // stue (brugeren: for meget rod): kun den beige hjørnesofa m. chaiselong
      { x: 22.8, y: 3.75, w: 2.5, d: 0.95, h: 0.42, c: "#b9ad99" }, { x: 22.8, y: 4.7, w: 0.95, d: 1.6, h: 0.42, c: "#b9ad99" },   // hjørnesofa (fri af døren til soveværelset)
      { x: 22.8, y: 3.75, w: 2.5, d: 0.22, h: 0.8, c: "#a99d89" }, { x: 22.8, y: 3.75, w: 0.22, d: 2.55, h: 0.8, c: "#a99d89" },
      { x: 25.3, y: 3.75, w: 0.95, d: 1.75, h: 0.42, c: "#b9ad99" }, { x: 25.3, y: 3.75, w: 0.95, d: 0.22, h: 0.8, c: "#a99d89" }, // chaiselong
      // udestue (fotos): langt egetræsbord m. Wishbone-stole, lys daybed langs husmuren, Daikin på gulvet, oliventræ i bed
      { x: 21.4, y: 9.55, w: 3.7, d: 0.95, h: 0.74, c: "#c9a77a" },
      ...[21.6, 22.3, 23.0, 23.7, 24.4].flatMap((x) => [{ x, y: 9.05, w: 0.45, d: 0.42, h: 0.45, c: "#b8925e" }, { x, y: 10.58, w: 0.45, d: 0.42, h: 0.45, c: "#b8925e" }]),
      { x: 22.5, y: 7.98, w: 2.0, d: 0.8, h: 0.42, c: "#d6d0c4" }, { x: 22.5, y: 7.98, w: 2.0, d: 0.2, h: 0.75, c: "#cbc5b8" },  // daybed
      { x: 25.85, y: 9.6, w: 0.3, d: 0.85, h: 0.6, c: "#eef1f0" },                                                                // Daikin
      { x: 25.1, y: 11.35, w: 1.0, d: 0.85, h: 0.3, c: "#6b5546" }, { x: 25.35, y: 11.55, w: 0.5, d: 0.45, h: 0.8, z: 0.3, c: "#7d9070" }, // oliventræ i bed
    ];
    // vægge ud fra rummenes kanter minus døre/åbninger
    const lines = {};
    const key = (o, c) => o + ":" + c.toFixed(2);
    const add = (o, c, a, b, glass) => (lines[key(o, c)] = lines[key(o, c)] || { o, c, iv: [] }).iv.push([a, b, glass]);
    for (const r of rooms) {
      if (r.part) continue;
      add("h", r.y, r.x, r.x + r.w, r.glass); add("h", r.y + r.h, r.x, r.x + r.w, r.glass);
      add("v", r.x, r.y, r.y + r.h, r.glass); add("v", r.x + r.w, r.y, r.y + r.h, r.glass);
    }
    const pt = rooms.find((r) => r.part);
    add("h", pt.y + pt.h, pt.x, pt.x + pt.w); add("v", pt.x, pt.y, pt.y + pt.h); add("v", pt.x + pt.w, pt.y, pt.y + pt.h);
    const inHouse = (x, y) => rooms.some((r) => !r.glass && x > r.x - 0.01 && x < r.x + r.w + 0.01 && y > r.y - 0.01 && y < r.y + r.h + 0.01);
    const walls = [];
    for (const ln of Object.values(lines)) {
      // union af intervaller (husvæg vinder over glas)
      const ev = ln.iv.slice().sort((p, q) => p[0] - q[0]);
      const segs = [];
      for (const [a, b, g] of ev) {
        const last = segs[segs.length - 1];
        if (last && a <= last[1] + 0.01) { if (g === last[2]) last[1] = Math.max(last[1], b); else if (b > last[1]) segs.push([last[1], b, g]); else if (!g) last[2] = false; }
        else segs.push([a, b, g]);
      }
      for (let [a, b, g] of segs) {
        if (g) { // glasvæg kun hvor den ikke rører huset
          const m = (a + b) / 2, other = ln.o === "h" ? inHouse(m, ln.c - 0.2) && inHouse(m, ln.c + 0.2) : false;
          if (ln.o === "h" && inHouse(m, ln.c - 0.2)) g = false;
          if (other) continue;
        }
        // skær åbninger ud
        let parts = [[a, b, g ? "glass" : "wall"]];
        for (const o of openings) {
          if ((ln.o === "h" ? o.h : o.v) == null || Math.abs((ln.o === "h" ? o.h : o.v) - ln.c) > 0.02) continue;
          const nx = [];
          for (const [p, q, k] of parts) {
            if (o.b <= p || o.a >= q || k !== "wall" && k !== "glass") { nx.push([p, q, k]); continue; }
            if (o.a > p) nx.push([p, o.a, k]);
            if (o.k === "win" || o.k === "hwin" || o.k === "port") nx.push([Math.max(p, o.a), Math.min(q, o.b), o.k]);
            if (o.b < q) nx.push([o.b, q, k]);
          }
          parts = nx;
        }
        for (const [p, q, k] of parts) {
          if (q - p < 0.05) continue;
          const m = (p + q) / 2, ext = ln.o === "h" ? !(inHouse(m, ln.c - 0.2) && inHouse(m, ln.c + 0.2)) : !(inHouse(ln.c - 0.2, m) && inHouse(ln.c + 0.2, m));
          const t = k === "glass" ? 0.14 : ext ? 0.32 : 0.12;
          walls.push(ln.o === "h" ? { h: ln.c, a: p - (k === "wall" ? t / 2 : 0), b: q + (k === "wall" ? t / 2 : 0), t, k } : { v: ln.c, a: p - (k === "wall" ? t / 2 : 0), b: q + (k === "wall" ? t / 2 : 0), t, k });
        }
      }
    }
    walls.push(...extraWalls);
    return { w: 26.33, h: 12.35, rooms, openings, furniture, walls };
  })();

  // == SCENE start
  // Omgivelserne på Lys-fanen, tegnet efter dronefotos: haven, indkørslen, hegn, hække, naboer (lærred "env", tegnes kun når noget ændrer sig),
  // planter der svajer, plæneklipper (lærred "mid") og vejret over huset (lærred "wx"). Mål i meter som HOUSE3D. Selve huset og lamperne er SVG ovenpå.
  const SCENE = (() => {
    const rng = (n) => { let q = (n * 7919 + 17) % 2147483647; return () => (q = (q * 16807) % 2147483647) / 2147483647; };
    const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return "#" + A.map((x, i) => Math.max(0, Math.min(255, Math.round(x + (B[i] - x) * t))).toString(16).padStart(2, "0")).join(""); };
    const sh = (c, t) => (t < 0 ? mix(c, "#000000", -t) : mix(c, "#ffffff", t));
    const cv = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
    const TAU = Math.PI * 2;
    const hull = (p) => {
      p = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      const half = (q) => { const r = []; for (const x of q) { while (r.length > 1 && cr(r[r.length - 2], r[r.length - 1], x) <= 0) r.pop(); r.push(x); } r.pop(); return r; };
      return [...half(p), ...half(p.slice().reverse())];
    };
    const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

    // Lys og farvetone ud fra vejr og solhøjde
    const light = (cond, el) => {
      const day = Math.max(0, Math.min(1, (el + 7) / 12));
      const wet = /rain|pour|lightning-rainy|hail/.test(cond), snow = /snow/.test(cond), clear = /sunny|clear|partly|windy/.test(cond) && cond !== "windy-variant";
      const base = /pour|lightning/.test(cond) ? "#8793a0" : wet ? "#a3afb8" : snow ? "#dfe6ee" : cond === "fog" ? "#cdd3d6" : clear ? "#ffffff" : "#c6ced3";
      const gold = clear && el < 14 ? Math.max(0, 1 - Math.abs(el - 3) / 11) : 0;
      return { day, wet, snow, clear, sun: clear ? Math.max(0, Math.min(1, (el - 0.5) / 6)) : 0, gold, tint: mix("#364774", mix(base, "#ffce94", gold * 0.55), day) };
    };
    const seasonOf = (mo) => {
      const leafy = mo >= 4 && mo <= 9;
      return {
        mo, leafy,
        lawn: mo < 2 || mo === 11 ? "#5f7f35" : mo < 4 ? "#668b38" : mo < 8 ? "#5c8f36" : mo < 10 ? "#6f8b3a" : "#66803a",
        leaf: mo === 4 ? "#86ab4b" : mo < 8 ? "#55813c" : mo === 8 ? "#7d8a3d" : "#b07f34",
        hedge: mo >= 4 && mo <= 9 ? "#4d7435" : "#446433",
        beech: mo >= 4 && mo <= 9 ? "#5c7a3a" : "#74412f",
      };
    };

    // --- fliser af tekstur (græs, grus, asfalt)
    const tiles = {};
    const tile = (key, make) => (tiles[key] = tiles[key] || make());
    const PPM = 72, TS = 432;
    const speckle = (base, n, cols, r0, r1, seed) => {
      const c = cv(TS, TS), x = c.getContext("2d"), R = rng(seed);
      x.fillStyle = base; x.fillRect(0, 0, TS, TS);
      for (let i = 0; i < n; i++) { x.fillStyle = cols[Math.floor(R() * cols.length)]; const r = r0 + R() * (r1 - r0); x.beginPath(); x.ellipse(R() * TS, R() * TS, r, r * 0.75, R() * 3, 0, TAU); x.fill(); }
      return c;
    };
    const grassTile = (lawn) => tile("g" + lawn, () => {
      const c = cv(TS, TS), x = c.getContext("2d"), R = rng(5);
      x.fillStyle = lawn; x.fillRect(0, 0, TS, TS);
      const cols = [sh(lawn, 0.16), sh(lawn, 0.08), sh(lawn, -0.16), sh(lawn, -0.28), mix(lawn, "#a8a24a", 0.4), mix(lawn, "#3f7a30", 0.5)];
      x.lineWidth = 1.5;
      for (let i = 0; i < 11000; i++) { const a = R() * TS, b = R() * TS; x.strokeStyle = cols[Math.floor(R() * cols.length)]; x.globalAlpha = 0.35 + R() * 0.45; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (R() - 0.5) * 6, b - 3 - R() * 7); x.stroke(); }
      return c;
    });

    // --- planter som små billeder med fod i (ax, ay); k = pixel pr. meter
    const dab = (x, px, py, r, col, a = 1) => { x.globalAlpha = a; x.fillStyle = col; x.beginPath(); x.ellipse(px, py, r, r * 0.8, 0, 0, TAU); x.fill(); };
    const plant = (o, k, S, snow) => {
      const R = rng(o.seed || Math.round(o.x * 31 + o.y * 7 + 100)), r = o.r || 1, h = o.h || r, up = L3D.rise * k;
      const w = (r * 2 + 1.2) * k, H = h * up + r * k * 1.3 + 0.8 * k, ax = w / 2, ay = H - r * k * 0.55 - 0.25 * k;
      const c = cv(w, H), x = c.getContext("2d");
      x.lineCap = "round";
      const ball = (cx, cy, rad, col, n, sz) => {
        for (let i = 0; i < n; i++) {
          const a = R() * TAU, q = Math.sqrt(R()) * rad, X = Math.cos(a) * q, Y = Math.sin(a) * q * 0.85, l = (-Y - X * 0.4) / rad;
          let cc = sh(col, l * 0.2 + (R() - 0.5) * 0.2 - 0.04);
          if (snow && l > 0.05 + R() * 0.3) cc = sh("#e9eff3", -R() * 0.08);
          dab(x, cx + X, cy + Y, sz * (0.7 + R() * 0.7), cc, 0.95);
        }
      };
      const branch = (bx, by, ang, len, wd, dep, tips) => {
        const ex = bx + Math.cos(ang) * len, ey = by + Math.sin(ang) * len * 0.86;
        x.globalAlpha = 1; x.strokeStyle = snow && dep < 3 ? "#d5dbdf" : sh(o.bark || "#8a7a63", (R() - 0.5) * 0.25); x.lineWidth = Math.max(0.5, wd);
        x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo((bx + ex) / 2 + (R() - 0.5) * len * 0.25, (by + ey) / 2, ex, ey); x.stroke();
        if (dep <= 0) return void tips.push([ex, ey]);
        const n = dep > 3 ? 3 : 2 + (R() > 0.55 ? 1 : 0);
        for (let i = 0; i < n; i++) branch(ex, ey, ang + (R() - 0.5) * 1.9, len * (0.62 + R() * 0.2), wd * 0.62, dep - 1, tips);
      };
      if (o.k === "pampas") {
        const col = snow ? ["#e6ebee", "#cfc3a4"] : ["#d9b878", "#c79f5c", "#e6cc96", "#b28a4c", "#e9d7ab"];
        for (let i = 0; i < 420; i++) {
          const a = R() * TAU, l = r * k * (0.45 + R() * 0.65), bx = ax + (R() - 0.5) * r * k * 0.7, by = ay + (R() - 0.5) * r * k * 0.35, ex = bx + Math.cos(a) * l, ey = by + Math.sin(a) * l * 0.62 - h * up * (0.35 + R() * 0.35);
          x.strokeStyle = sh(col[Math.floor(R() * col.length)], (i / 420 - 0.65) * 0.35); x.globalAlpha = 0.9; x.lineWidth = Math.max(0.7, k * 0.035);
          x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo((bx + ex) / 2, Math.min(by, ey) - h * up * 0.35, ex, ey); x.stroke();
        }
      } else if (o.k === "tree") {
        const tips = [];
        x.strokeStyle = o.bark || "#8a7a63";
        for (let i = 0; i < 4; i++) branch(ax + (R() - 0.5) * 0.1 * k, ay, -Math.PI / 2 + (i - 1.5) * 0.55, h * up * 0.42, k * 0.09, 4, tips);
        if (S.leafy) tips.forEach((t) => ball(t[0], t[1], k * 0.42, S.leaf, 7, k * 0.13));
        else if (S.mo === 3 || S.mo === 10) tips.forEach((t) => R() > 0.4 && ball(t[0], t[1], k * 0.25, S.mo === 3 ? "#a9c06a" : "#b98a3c", 2, k * 0.08));
      } else if (o.k === "conifer") {
        for (let i = 0; i < 9; i++) { const f = i / 8; ball(ax, ay - f * h * up * 0.85, r * k * (1 - f * 0.82), sh("#2f4b2c", f * 0.12), Math.round(170 * (1 - f * 0.7)), k * 0.11); }
      } else if (o.k === "twig") { // bar busk/pil
        for (let i = 0; i < 130; i++) { const a = R() * TAU, l = r * k * (0.5 + R() * 0.55); x.strokeStyle = snow && R() > 0.6 ? "#dfe5e8" : sh(S.leafy ? S.leaf : o.c, (R() - 0.5) * 0.4); x.globalAlpha = 0.9; x.lineWidth = Math.max(0.6, k * 0.028); x.beginPath(); x.moveTo(ax, ay - 0.1 * k); x.quadraticCurveTo(ax + Math.cos(a) * l * 0.4, ay - h * up * 0.6, ax + Math.cos(a) * l, ay + Math.sin(a) * l * 0.6 - h * up * 0.5); x.stroke(); }
        if (S.leafy) ball(ax, ay - h * up * 0.5, r * k * 0.85, S.leaf, 130, k * 0.09);
      } else ball(ax, ay - h * up * 0.45, r * k, o.c || S.leaf, Math.round(50 + r * r * 170), Math.max(1, k * 0.075));
      return { c, ax, ay, w, h: H };
    };

    // Ting der svajer i vinden (står i et særskilt lag)
    const PLANTS = [
      { k: "pampas", x: 21.3, y: 16.6, r: 1.45, h: 1.7 }, { k: "pampas", x: 19.7, y: 16.0, r: 0.95, h: 1.3 },
      { k: "twig", x: 28.8, y: 16.4, r: 1.0, h: 1.3, c: "#a5644c" }, { k: "twig", x: 24.0, y: 16.4, r: 0.4, h: 0.5, c: "#7a5a48" },
      { k: "bush", x: 30.4, y: 7.0, r: 0.42, h: 0.35, c: "#8fae4a" }, // buketten midt på plænen
      { k: "bush", x: 19.75, y: -0.95, r: 0.5, h: 0.4, c: "#77983f" },
      { k: "twig", x: 36.6, y: 3.0, r: 1.3, h: 1.8, c: "#b7a273" }, { k: "twig", x: 37.4, y: 6.0, r: 1.4, h: 1.9, c: "#b39a6a" }, { k: "twig", x: 36.9, y: 8.6, r: 1.2, h: 1.6, c: "#6f3b3a" },
      { k: "tree", x: 33.4, y: -5.2, r: 2.3, h: 4.6, bark: "#a39274" }, { k: "tree", x: 36.5, y: -2.4, r: 2.2, h: 4.2, bark: "#a59678" },
      { k: "conifer", x: 38.0, y: 16.0, r: 1.8, h: 4.5 },
      { k: "twig", x: 9.7, y: -3.4, r: 0.7, h: 0.8, c: "#9a6a3f" }, { k: "twig", x: 1.0, y: -3.1, r: 0.7, h: 0.8, c: "#a3713f" }, { k: "tree", x: -4.2, y: -6.0, r: 1.8, h: 3.4, bark: "#94765f" },
    ];
    // Krukker ved udestuen og langs hegnet (dronefotos)
    const POTS = [[19.35, 10.55, 0.27], [19.0, 11.1, 0.24], [19.6, 11.35, 0.27], [18.85, 10.45, 0.22], [18.0, 13.55, 0.25], [17.55, 13.3, 0.22], [17.6, 13.75, 0.22], [14.7, 13.45, 0.24], [14.25, 13.7, 0.22], [14.3, 13.25, 0.2], [11.0, 7.5 + 0.75, 0.2]];

    const inRoom = (hs, x, y, m = 0) => hs.rooms.some((r) => x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m);

    // ---------------------------------------------------------------- fast baggrund
    function drawEnv(c, g) {
      const { pr, W, H, d, hs, real } = g, P = pr.p, s = pr.s, S = seasonOf(g.mo), L = light(g.cond, g.el), snow = L.snow, x = c.getContext("2d");
      c.width = W * d; c.height = H * d;
      const reset = () => x.setTransform(d, 0, 0, d, 0, 0);
      const plane = (O, U, V) => { const o = P(...O), u = P(O[0] + U[0], O[1] + U[1], O[2] + U[2]), v = P(O[0] + V[0], O[1] + V[1], O[2] + V[2]); x.setTransform(d * (u[0] - o[0]), d * (u[1] - o[1]), d * (v[0] - o[0]), d * (v[1] - o[1]), d * o[0], d * o[1]); };
      const ground = (z = 0) => plane([0, 0, z], [1, 0, 0], [0, 1, 0]);
      const path = (p) => { x.beginPath(); p.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.closePath(); };
      const poly = (p3, fill, a = 1) => { reset(); x.globalAlpha = a; x.fillStyle = fill; path(p3.map((q) => P(...q))); x.fill(); x.globalAlpha = 1; };
      const line = (a, b, col, w) => { reset(); const p = P(...a), q = P(...b); x.strokeStyle = col; x.lineWidth = Math.max(0.6, w * s); x.lineCap = "round"; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.stroke(); };
      const tex = (p, t) => { ground(); x.scale(1 / PPM, 1 / PPM); x.fillStyle = x.createPattern(t, "repeat"); path(p.map((q) => [q[0] * PPM, q[1] * PPM])); x.fill(); };
      // synligt udsnit i meter
      const cs = [[0, 0], [W, 0], [W, H], [0, H]].map((q) => pr.inv(q[0], q[1])), vx0 = Math.min(...cs.map((q) => q[0])) - 2, vx1 = Math.max(...cs.map((q) => q[0])) + 2, vy0 = Math.min(...cs.map((q) => q[1])) - 2, vy1 = Math.max(...cs.map((q) => q[1])) + 5;
      const vis = (x0, y0, x1, y1) => x1 > vx0 && x0 < vx1 && y1 > vy0 && y0 < vy1;
      const blot = (n, x0, y0, x1, y1, col, r0, r1, a, seed) => { const R = rng(seed); ground(); for (let i = 0; i < n; i++) { const px = x0 + R() * (x1 - x0), py = y0 + R() * (y1 - y0), r = r0 + R() * (r1 - r0); if (!vis(px - r, py - r, px + r, py + r)) continue; const gr = x.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, col + Math.round(a * 255).toString(16).padStart(2, "0")); gr.addColorStop(1, col + "00"); x.fillStyle = gr; x.fillRect(px - r, py - r, 2 * r, 2 * r); } };

      // græs
      const lawn = snow ? mix("#e6ecef", S.lawn, 0.1) : S.lawn;
      tex(rect(vx0, vy0, vx1 - vx0, vy1 - vy0), grassTile(lawn));
      if (!snow) { blot(60, -14, -22, 44, 30, "#b3a93f", 1, 3.4, 0.2, 3); blot(60, -14, -22, 44, 30, "#2d5a22", 1, 3.2, 0.24, 9); }
      else blot(50, -14, -22, 44, 30, "#7f8f78", 0.6, 2.2, 0.16, 3);
      if (!real) { reset(); x.globalCompositeOperation = "multiply"; x.fillStyle = L.tint; x.fillRect(0, 0, W, H); x.globalCompositeOperation = "source-over"; return; }
      // klippestriber på egen plæne og naboens
      if (!snow) { ground(); for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? "rgba(255,255,190,.035)" : "rgba(0,30,0,.04)"; x.fillRect(27.2 + i * 0.52, -1.4, 0.52, 14.8); x.fillRect(13.5, -3.2 - i * 0.9, 20, -0.9 + (i % 2) * 0.0); } }

      // belægninger
      const pave = (x0, y0, w, h, base, lx, ly, seed, joint = "#4a4b4b") => {
        if (!vis(x0, y0, x0 + w, y0 + h)) return;
        const R = rng(seed); ground(); x.save(); x.beginPath(); x.rect(x0, y0, w, h); x.clip();
        x.fillStyle = joint; x.fillRect(x0, y0, w, h);
        const g2 = 0.018; let row = 0;
        for (let yy = y0; yy < y0 + h; yy += ly, row++) for (let xx = x0 - (row % 2) * lx * 0.5; xx < x0 + w; xx += lx) { const q = R(); if (xx + lx < vx0 || xx > vx1 || yy > vy1 || yy + ly < vy0) continue; x.fillStyle = sh(base, (q - 0.5) * 0.17); x.fillRect(xx + g2, yy + g2, lx - g2 * 2, ly - g2 * 2); if (s > 40) { x.fillStyle = "rgba(255,255,255,.07)"; x.fillRect(xx + g2, yy + g2, lx - g2 * 2, 0.02); } }
        x.restore();
      };
      const stone = L.wet ? "#6a6867" : "#8b8885";
      const asphalt = tile("asph", () => speckle("#6c6f73", 5000, ["#777a7e", "#5e6165", "#83868a", "#555860"], 0.6, 1.7, 8));
      const gravel = tile("grav", () => speckle("#4b4c4c", 9000, ["#5f6061", "#393a3b", "#6f706f", "#2f3031", "#808180"], 0.8, 2.6, 4));
      tex([[-16, -26], [-8.6, -26], [-7.6, 32], [-16, 32]], asphalt);
      ground(); x.save(); path([[-8.6, -26], [-6.9, -26], [-6.2, 32], [-7.6, 32]]); x.clip(); x.fillStyle = "#77736c"; x.fillRect(-10, -30, 6, 64); { const R = rng(12); for (let yy = Math.max(-26, vy0); yy < Math.min(32, vy1); yy += 0.62) for (let i = 0; i < 4; i++) { x.fillStyle = sh("#b0a99c", (R() - 0.5) * 0.14); x.fillRect(-8.7 + i * 0.7, yy, 0.67, 0.59); } } x.restore();
      pave(-6.6, -1.75, 6.6, 15.95, stone, 0.62, 0.31, 21); pave(0, 7.85, 27.15, 6.35, stone, 0.62, 0.31, 22); pave(26.3, -0.4, 0.85, 9, stone, 0.62, 0.31, 23);
      tex(rect(1.6, -1.75, 25.6, 1.75), gravel); pave(0, -1.75, 1.7, 1.8, stone, 0.62, 0.31, 24); pave(15.7, -1.75, 3.6, 1.7, stone, 0.62, 0.31, 25);
      blot(16, -6, 8, 26, 14, "#2a2826", 0.2, 1.1, 0.2, 31); blot(12, 0, 8, 26, 14, "#cfcac2", 0.3, 1.2, 0.13, 37); // slitage og pletter
      // plantebed ved det sorte hegn og ved hækken
      ground(); x.fillStyle = "#4b4034"; x.fillRect(27.15, 13.3, 6.2, 0.95); x.fillRect(27.15, -1.75, 6.2, 0.35); x.fillRect(20.9, 12.4, 5.2, 0.55);
      // naboen mod syd: brosten og hus
      if (vis(-7, 14, 19, 30)) { pave(-7, 14.3, 25.6, 3.8, "#80776a", 0.24, 0.13, 41, "#5b5447"); blot(24, -7, 14.4, 18.5, 18, "#4c5a2e", 0.3, 1.1, 0.35, 43); }
      // naboen mod nord: gule klinker, bed
      if (vis(6, -9, 14, -2)) { pave(6.3, -7.2, 5.6, 5.3, "#a3967b", 0.22, 0.11, 51, "#7a6f58"); ground(); x.fillStyle = "#3f3e3c"; x.fillRect(11.9, -4.6, 1.5, 2.7); }
      if (snow) for (const a of [[-6.6, -1.75, 6.6, 16], [0, 7.85, 27.15, 6.4], [0, -1.75, 27.2, 1.75], [26.3, -0.4, 0.85, 9], [-7, 14.3, 25.6, 3.8], [6.3, -7.2, 5.6, 5.3], [-8.6, -26, 2, 60], [27.15, 13.3, 6.2, 0.95]]) { ground(); x.fillStyle = "rgba(233,239,243,.74)"; x.fillRect(...a); }
      if (snow) { ground(); x.fillStyle = "rgba(233,239,243,.4)"; x.fillRect(-16, -26, 7.5, 60); x.strokeStyle = "rgba(110,116,122,.5)"; x.lineWidth = 0.22; for (const yy of [0.6, 1.9]) { x.beginPath(); x.moveTo(-6, yy); x.bezierCurveTo(-8, yy, -10, yy + 1.5, -11, yy + 6); x.stroke(); } }
      if (L.wet) { const R = rng(61); ground(); for (let i = 0; i < 26; i++) { const px = -6 + R() * 32, py = px < 0 ? R() * 14 : 8.6 + R() * 5.2, r = 0.25 + R() * 0.75; if (inRoom(hs, px, py, 0.5)) continue; const gr = x.createRadialGradient(px, py - r * 0.2, 0, px, py, r); gr.addColorStop(0, "rgba(190,208,222,.42)"); gr.addColorStop(0.75, "rgba(165,185,200,.3)"); gr.addColorStop(1, "rgba(150,170,185,0)"); x.fillStyle = gr; x.beginPath(); x.ellipse(px, py, r * 1.5, r * 0.8, R(), 0, TAU); x.fill(); } }

      // --- opstillede ting: skygger først, derefter bagfra og frem
      const items = [], shad = [];
      const put = (px, py, f) => items.push({ d: P(px, py)[2], f });
      const cot = Math.min(2.6, 1 / Math.tan((Math.max(g.el, 7) * Math.PI) / 180)), so = [-g.sd[0] * cot, -g.sd[1] * cot];
      const cast = (fp, z) => shad.push([fp, z]);
      const sunS = 0.5 + 0.5 * g.sd[1], sunE = 0.5 + 0.5 * g.sd[0]; // sol på syd- og østvendte flader
      const fS = -0.34 + L.sun * 0.3 * sunS, fE = -0.42 + L.sun * 0.34 * sunE;
      const block = (x0, y0, x1, y1, z0, z1, top, side = top) => {
        poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], sh(side, fS)); poly([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], sh(side, fE));
        poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], snow && z1 > 0.3 && top !== "glass" ? "#e9eff3" : top);
      };
      const wall = hs.walls.length ? 1.5 : 0;
      cast(rect(0, 0, 26.33, 7.85), wall); cast(rect(12.78, 7.85, 7.01, 1.92), wall); cast(rect(20.33, 7.85, 6, 4.5), wall * 0.8);

      const plank = (x0, x1, y, h) => { // rødbrunt plankehegn m. stolper og vandrette brædder
        for (let a = x0; a < x1 - 0.05; a += 1.85) { const b = Math.min(x1, a + 1.85); if (!vis(a, y - 3, b, y + 1)) continue;
          put((a + b) / 2, y, () => { const n = 9; for (let i = 0; i < n; i++) { const z = 0.08 + (i * (h - 0.08)) / n, z2 = 0.08 + ((i + 0.9) * (h - 0.08)) / n; poly([[a, y, z], [b, y, z], [b, y, z2], [a, y, z2]], sh(i % 2 ? "#7e4030" : "#74392a", fS * 0.7)); }
            poly([[a, y - 0.05, h], [b, y - 0.05, h], [b, y + 0.05, h], [a, y + 0.05, h]], snow ? "#eef3f6" : "#94513f"); block(a - 0.05, y - 0.05, a + 0.06, y + 0.07, 0, h + 0.1, "#5a3226"); }); }
        cast([[x0, y - 0.04], [x1, y - 0.04], [x1, y + 0.04], [x0, y + 0.04]], h);
      };
      const black = (a, b, c0, h, vert) => { // sort hegn m. stålstolper
        for (let q = a; q < b - 0.05; q += 1.85) { const e = Math.min(b, q + 1.85), A = vert ? [c0, q] : [q, c0], B = vert ? [c0, e] : [e, c0];
          put((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, () => { const n = 7; for (let i = 0; i < n; i++) { const z = 0.05 + (i * (h - 0.05)) / n, z2 = 0.05 + ((i + 0.92) * (h - 0.05)) / n; poly([[...A, z], [...B, z], [...B, z2], [...A, z2]], i % 2 ? "#26292b" : "#1e2123"); }
            const t = 0.045; poly(vert ? [[c0 - t, q, h], [c0 + t, q, h], [c0 + t, e, h], [c0 - t, e, h]] : [[q, c0 - t, h], [e, c0 - t, h], [e, c0 + t, h], [q, c0 + t, h]], snow ? "#eef3f6" : "#3c4144"); block(A[0] - 0.045, A[1] - 0.045, A[0] + 0.045, A[1] + 0.045, 0, h + 0.05, "#c5cbce"); }); }
        cast(vert ? [[c0 - 0.03, a], [c0 + 0.03, a], [c0 + 0.03, b], [c0 - 0.03, b]] : [[a, c0 - 0.03], [b, c0 - 0.03], [b, c0 + 0.03], [a, c0 + 0.03]], h);
      };
      const hedge = (x0, y0, x1, y1, h, col, seed) => { // klippet hæk af mange små blade, delt i stykker så rækkefølgen passer
        cast([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], h);
        const along = x1 - x0 > y1 - y0, n = Math.ceil((along ? x1 - x0 : y1 - y0) / 1.2);
        for (let i = 0; i < n; i++) { const a = along ? [x0 + ((x1 - x0) * i) / n, y0, x0 + ((x1 - x0) * (i + 1)) / n, y1] : [x0, y0 + ((y1 - y0) * i) / n, x1, y0 + ((y1 - y0) * (i + 1)) / n]; if (!vis(a[0], a[1] - h, a[2], a[3] + 1)) continue;
          put((a[0] + a[2]) / 2, (a[1] + a[3]) / 2, () => { block(a[0], a[1], a[2] + 0.02, a[3] + 0.02, 0, h, sh(col, -0.12), sh(col, -0.1)); reset(); const R = rng(seed + i), r = Math.max(0.8, 0.062 * s);
            const lw = a[2] - a[0], lh = a[3] - a[1];
            for (let j = 0; j < (lw + lh) * h * 60; j++) { const e = R() * (lw + lh), z = R() * h, q = e < lw ? P(a[0] + e, a[3], z) : P(a[2], a[1] + e - lw, z); dab(x, q[0], q[1], r * (0.6 + R() * 0.7), sh(col, (e < lw ? fS : fE) * 0.9 + z * 0.06 + (R() - 0.5) * 0.3), 0.85); }
            for (let j = 0; j < lw * lh * 110; j++) { const q = P(a[0] - 0.06 + R() * (lw + 0.12), a[1] - 0.06 + R() * (lh + 0.12), h + R() * 0.1); dab(x, q[0], q[1], r * (0.6 + R() * 0.8), snow && R() > 0.18 ? sh("#e9eff3", -R() * 0.09) : sh(col, 0.05 + L.sun * 0.08 + (R() - 0.5) * 0.38), 0.9); }
            x.globalAlpha = 1; }); }
      };
      const gable = (x0, x1, y0, y1, ze, zr, col, wallC, corr, seed) => { // sadeltag langs x
        const ym = (y0 + y1) / 2; if (!vis(x0, y0 - 5, x1, y1)) return; cast(rect(x0, y0, x1 - x0, y1 - y0), zr * 0.75);
        put((x0 + x1) / 2, y1, () => {
          poly([[x0 + 0.3, y1 - 0.4, 0], [x1 - 0.3, y1 - 0.4, 0], [x1 - 0.3, y1 - 0.4, ze], [x0 + 0.3, y1 - 0.4, ze]], sh(wallC, fS * 0.6)); poly([[x1 - 0.3, y0 + 0.4, 0], [x1 - 0.3, y1 - 0.4, 0], [x1 - 0.3, y1 - 0.4, ze], [x1 - 0.3, ym, zr - 0.15], [x1 - 0.3, y0 + 0.4, ze]], sh(wallC, fE * 0.6));
          const R = rng(seed), side = (ya, lit) => { const dir = Math.sign(ya - ym), len = Math.hypot(ya - ym, zr - ze), u = Math.abs(ya - ym) / len, q = (zr - ze) / len; plane([x0, ym, zr], [1, 0, 0], [0, dir * u, -q]); const w = x1 - x0; x.fillStyle = sh(col, lit - 0.2); x.fillRect(0, 0, w, len);
            const lx = corr ? 1.0 : 0.26, ly = corr ? 0.45 : 0.36; for (let b = 0; b < len; b += ly) for (let a = 0; a < w; a += lx) { x.fillStyle = sh(col, lit + (R() - 0.5) * (corr ? 0.07 : 0.2)); x.fillRect(a + 0.015, b, Math.min(lx - 0.03, w - a), Math.min(ly - 0.035, len - b)); }
            if (snow) { x.fillStyle = "rgba(235,241,245,.85)"; x.fillRect(0, 0, w, len); } };
          side(y0, -0.12 + L.sun * 0.1 * (1 - sunS)); side(y1, L.sun * 0.16 * sunS); line([x0, ym, zr + 0.03], [x1, ym, zr + 0.03], snow ? "#f3f7f9" : sh(col, -0.15), 0.2);
        });
      };
      // rundt om grunden
      plank(-6.2, 21.3, -1.82, 1.55); black(-6.0, 34.2, 14.25, 1.35); black(8.0, 14.2, 10.8, 1.35, true); black(-1.7, -0.1, 9.7, 1.2, true);
      hedge(21.4, -2.55, 33.4, -1.8, 1.45, S.beech, 100); hedge(33.35, -2.6, 34.7, 14.6, 1.6, S.hedge, 140); hedge(34.7, 13.6, 46, 14.8, 1.5, S.hedge, 180);
      { const R = rng(77); for (let i = 0; i < 26; i++) { const px = 27.4 + R() * 5.7, py = 13.55 + R() * 0.45; put(px, py, () => { reset(); const q = P(px, py, 0.15); for (let j = 0; j < 12; j++) dab(x, q[0] + (R() - 0.5) * 0.45 * s, q[1] + (R() - 0.5) * 0.3 * s, 0.075 * s, snow && R() > 0.4 ? "#e4eaee" : sh(i % 3 ? "#4b3b38" : "#6d8a3b", (R() - 0.5) * 0.4), 0.9); x.globalAlpha = 1; }); }
        for (let i = 0; i < 16; i++) { const px = 21.1 + R() * 4.8, py = 12.65; put(px, py, () => { reset(); const q = P(px, py, 0.15); for (let j = 0; j < 8; j++) dab(x, q[0] + (R() - 0.5) * 0.35 * s, q[1] + (R() - 0.5) * 0.22 * s, 0.06 * s, snow && R() > 0.4 ? "#e4eaee" : sh("#5d7d38", (R() - 0.5) * 0.4), 0.9); x.globalAlpha = 1; }); } }
      // naboerne
      gable(0, 13.4, -15.6, -8.2, 2.5, 4.6, "#b3573a", "#e9e8e3", false, 5); gable(-9.5 + 4.5, 17.8, 18.4, 28, 2.5, 4.2, "#3c3f42", "#cfc4a8", true, 6);
      if (vis(0, -9, 7, -2)) { cast(rect(0, -7.6, 6.2, 4.9), 2.3); put(3, -2.7, () => { block(0.1, -3.1, 6.1, -2.75, 0, 2.2, "#6d3b2c"); poly([[0, -7.6, 2.5], [6.2, -7.6, 2.5], [6.2, -2.6, 2.25], [0, -2.6, 2.25]], "#e4e6e6"); plane([0, -7.6, 2.5], [1, 0, 0], [0, 1, -0.05]); x.fillStyle = "rgba(90,98,104,.16)"; for (let a = 0; a < 6.2; a += 0.18) x.fillRect(a, 0, 0.07, 5); }); }
      const post = (px, py, h, col, w = 0.09) => { cast(rect(px - w / 2, py - w / 2, w, w), h); put(px, py, () => block(px - w / 2, py - w / 2, px + w / 2, py + w / 2, 0, h, col)); };
      post(13.6, -5.6, 1.9, "#5d4031"); post(20.8, -4.6, 1.9, "#5d4031"); // naboens tørresnore
      put(17, -4.6, () => { for (const e of [-0.25, 0, 0.25]) { reset(); const a = P(13.6, -5.6 + e, 1.85), b = P(20.8, -4.6 + e, 1.85), m = P(17.2, -5.1 + e, 1.5); x.strokeStyle = "rgba(238,240,236,.85)"; x.lineWidth = Math.max(0.6, 0.025 * s); x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo(m[0], m[1], b[0], b[1]); x.stroke(); } });
      post(21.2, -0.9, 1.7, "#3a3d3f", 0.06); post(24.4, -0.9, 1.7, "#3a3d3f", 0.06);
      const tramp = (tx, ty, r) => { if (!vis(tx - r, ty - r - 2, tx + r, ty + r)) return; cast([...Array(12)].map((_, i) => [tx + Math.cos((i / 12) * TAU) * r, ty + Math.sin((i / 12) * TAU) * r]), 0.8); put(tx, ty, () => { const ring = (rr, z) => [...Array(28)].map((_, i) => [tx + Math.cos((i / 28) * TAU) * rr, ty + Math.sin((i / 28) * TAU) * rr, z]); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, q = [tx + Math.cos(a) * r, ty + Math.sin(a) * r]; line([...q, 0], [...q, 2.3], "#4a4e51", 0.05); } poly(ring(r, 0.8), "#2f3335"); poly(ring(r * 0.84, 0.82), snow ? "#dfe6ea" : "#17191b"); poly(ring(r, 2.3), "#16181a", 0.16); reset(); x.strokeStyle = "rgba(25,28,30,.8)"; x.lineWidth = Math.max(0.8, 0.05 * s); path(ring(r, 2.3).map((q) => P(...q))); x.stroke(); }); };
      tramp(30.6, -8.4, 1.9); tramp(38.6, 11.2, 1.8);
      // egne ting: rød bænk, borde, overdækkede havemøbler, spande, krukker
      const bench = (bx, by, w, col) => { cast(rect(bx, by, w, 0.55), 0.6); put(bx + w / 2, by + 0.3, () => { for (const e of [0.05, w - 0.12]) block(bx + e, by + 0.05, bx + e + 0.08, by + 0.5, 0, 0.42, sh(col, -0.2)); for (let i = 0; i < 3; i++) poly([[bx, by + 0.08 + i * 0.15, 0.44], [bx + w, by + 0.08 + i * 0.15, 0.44], [bx + w, by + 0.2 + i * 0.15, 0.44], [bx, by + 0.2 + i * 0.15, 0.44]], snow ? "#e9eff3" : sh(col, 0.08)); for (let i = 0; i < 3; i++) poly([[bx, by + 0.03, 0.52 + i * 0.13], [bx + w, by + 0.03, 0.52 + i * 0.13], [bx + w, by, 0.62 + i * 0.13], [bx, by, 0.62 + i * 0.13]], sh(col, -0.05)); }); };
      bench(16.6, -1.6, 1.5, "#a5472f"); bench(-4.2, 15.0, 1.4, "#a8653c");
      const slab = (tx, ty, w, dd, h, col) => { cast(rect(tx, ty, w, dd), h); put(tx + w / 2, ty + dd / 2, () => { for (const [a, b] of [[0.04, 0.04], [w - 0.1, 0.04], [0.04, dd - 0.1], [w - 0.1, dd - 0.1]]) block(tx + a, ty + b, tx + a + 0.06, ty + b + 0.06, 0, h - 0.05, "#3a3e41"); block(tx, ty, tx + w, ty + dd, h - 0.06, h, col); if (!snow && s > 18) { plane([tx, ty, h], [1, 0, 0], [0, 1, 0]); x.fillStyle = "rgba(0,0,0,.22)"; for (let a = 0.12; a < w; a += 0.14) x.fillRect(a, 0, 0.02, dd); } }); };
      slab(15.7, 13.15, 1.2, 0.8, 0.72, "#6d7276"); // gråt bord ved hegnet
      slab(7.3, -5.6, 1.7, 0.95, 0.74, "#4b5054"); // naboens bord
      put(16.35, 13.6, () => { reset(); const q = P(16.4, 13.5, 0.85), R = rng(4); for (let j = 0; j < 26; j++) dab(x, q[0] + (R() - 0.5) * 0.5 * s, q[1] + (R() - 0.5) * 0.35 * s, 0.05 * s, sh("#b9aea6", (R() - 0.5) * 0.4), 0.9); x.globalAlpha = 1; });
      { // havemøbler under sort overtræk i hjørnet ved gavlen
        const o = [[11.1, 8.25], [12.55, 8.15], [12.65, 10.2], [12.2, 10.6], [11.25, 10.45]], m = [[11.35, 8.5], [12.3, 8.4], [12.35, 9.9], [11.5, 10.05]]; cast(o, 0.9);
        put(11.9, 10.2, () => { for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], p = m[Math.min(3, i)], q = m[Math.min(3, (i + 1) % o.length)]; poly([[...a, 0], [...b, 0], [...q, 0.95], [...p, 0.95]], ["#2b2e31", "#34383b", "#24272a", "#2a2d30", "#1f2224"][i]); } poly(m.map((q) => [...q, 0.95]), snow ? "#e9eff3" : "#3b4044"); reset(); x.strokeStyle = "rgba(255,255,255,.16)"; x.lineWidth = Math.max(0.6, 0.03 * s); for (const [a, b] of [[[11.5, 8.6, 0.96], [12.2, 9.7, 0.96]], [[11.5, 10, 0.9], [11.6, 10.5, 0.1]], [[12.1, 9.9, 0.9], [12.3, 10.5, 0.1]]]) { const p = P(...a), q = P(...b); x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.stroke(); } });
      }
      const bin = (bx, by) => { cast(rect(bx, by, 0.56, 0.62), 1.05); put(bx + 0.28, by + 0.3, () => { block(bx + 0.03, by + 0.03, bx + 0.53, by + 0.57, 0.05, 0.98, "#2f3437"); block(bx, by, bx + 0.56, by + 0.62, 0.98, 1.05, "#4a5054"); poly([[bx + 0.18, by + 0.2, 1.06], [bx + 0.38, by + 0.2, 1.06], [bx + 0.38, by + 0.38, 1.06], [bx + 0.18, by + 0.38, 1.06]], "#e6eaeb"); }); };
      for (const i of [0, 1, 2]) { bin(5.9 + i * 0.68, 13.35); bin(15.9 + i * 0.68, 14.6); }
      for (const [px, py, r] of POTS) { cast(rect(px - r, py - r, 2 * r, 2 * r), 0.4); put(px, py, () => { reset(); const a = P(px, py, 0), b = P(px, py, 0.42), rr = r * s; x.fillStyle = "#4d3f37"; path([[a[0] - rr * 0.75, a[1]], [a[0] + rr * 0.75, a[1]], [b[0] + rr, b[1]], [b[0] - rr, b[1]]]); x.fill(); x.beginPath(); x.ellipse(a[0], a[1], rr * 0.75, rr * 0.6, 0, 0, TAU); x.fill(); x.fillStyle = "#8a6d58"; x.beginPath(); x.ellipse(b[0], b[1], rr, rr * 0.82, 0, 0, TAU); x.fill(); x.fillStyle = snow ? "#e6ecef" : "#3a2f28"; x.beginPath(); x.ellipse(b[0], b[1], rr * 0.8, rr * 0.64, 0, 0, TAU); x.fill(); }); }
      // biler i indkørslen (snuden mod huset). Teslaen vises kun, når den er hjemme
      const car = (cx, cy, len, wid, col, glass, hgt) => {
        const out = (l, w, r, dx = 0) => { const p = []; for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) for (let i = 0; i <= 5; i++) { const a = ((sx > 0 ? (sy > 0 ? 0 : 3) : sy > 0 ? 1 : 2) + i / 5) * (Math.PI / 2); p.push([cx + dx + sx * (l / 2 - r) + Math.cos(a) * r, cy + sy * (w / 2 - r * 0.8) + Math.sin(a) * r * 0.8]); } return p; };
        const loft = (a, za, b, zb, c, k = 1) => { for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length, nx = a[j][1] - a[i][1], ny = -(a[j][0] - a[i][0]), l = Math.hypot(nx, ny) || 1; if ((nx / l) * pr.sn + (ny / l) * pr.cs < -0.05) continue; poly([[...a[i], za], [...a[j], za], [...b[j], zb], [...b[i], zb]], sh(c, (-0.36 + 0.24 * Math.max(0, ny / l) * (0.5 + sunS * 0.5) + L.sun * 0.12) * k)); } };
        const f0 = out(len, wid, 0.6), f1 = out(len * 0.985, wid * 0.96, 0.62), g0 = out(len * 0.66, wid * 0.86, 0.5, -0.12), g1 = out(len * 0.4, wid * 0.66, 0.4, -0.2);
        cast(f0, hgt * 0.8);
        put(cx, cy + wid / 2, () => {
          loft(f0, 0.28, f0, 0.62, col); loft(f0, 0.62, f1, 0.84, sh(col, 0.08)); poly(f1.map((q) => [...q, 0.84]), snow ? "#e9eff3" : col);
          for (const e of [-0.31, 0.31]) { reset(); const q = P(cx + e * len, cy + wid / 2, 0.33); x.fillStyle = "#131516"; x.beginPath(); x.ellipse(q[0], q[1], 0.35 * s, 0.26 * s, 0, 0, TAU); x.fill(); x.fillStyle = "#6c7276"; x.beginPath(); x.ellipse(q[0], q[1], 0.2 * s, 0.14 * s, 0, 0, TAU); x.fill(); }
          reset(); x.strokeStyle = "rgba(0,0,0,.22)"; x.lineWidth = Math.max(0.5, 0.02 * s); for (const e of [-0.3, 0.3]) { const a = P(cx + len * 0.24, cy + e * wid, 0.85), b = P(cx + len * 0.47, cy + e * wid * 0.8, 0.85); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); }
          for (let i = 0; i < g0.length; i++) { const j = (i + 1) % g0.length; poly([[...g0[i], 0.84], [...g0[j], 0.84], [...g1[j], hgt], [...g1[i], hgt]], sh(glass, 0.04 + (i < 12 ? 0.05 : 0.14))); }
          poly(g1.map((q) => [...q, hgt]), snow ? "#eef3f6" : sh(glass, 0.02)); poly([[cx - 0.75, cy - wid * 0.26, hgt + 0.01], [cx + 0.35, cy - wid * 0.26, hgt + 0.01], [cx - 0.25, cy + wid * 0.1, hgt + 0.01], [cx - 0.85, cy + wid * 0.1, hgt + 0.01]], "#ffffff", 0.1 + L.sun * 0.14);
          for (const e of [-1, 1]) { poly([[cx + len * 0.46, cy + e * wid * 0.38, 0.8], [cx + len * 0.485, cy + e * wid * 0.24, 0.8], [cx + len * 0.45, cy + e * wid * 0.24, 0.85], [cx + len * 0.42, cy + e * wid * 0.4, 0.85]], "#f1f5f6"); poly([[cx - len * 0.485, cy + e * wid * 0.4, 0.8], [cx - len * 0.47, cy + e * wid * 0.2, 0.84], [cx - len * 0.45, cy + e * wid * 0.2, 0.85], [cx - len * 0.46, cy + e * wid * 0.42, 0.85]], "#a8343a"); block(cx + len * 0.12 - 0.08, cy + e * (wid / 2 + 0.06) - 0.07, cx + len * 0.12 + 0.08, cy + e * (wid / 2 + 0.06) + 0.07, 0.82, 0.95, col); }
        });
      };
      if (g.tesla) car(-3.35, 1.3, 4.75, 1.95, globalThis.FSNyt?.on() ? "#cfc8bb" : "#5f8580", "#15191b", 1.5);
      car(-2.6, 4.7, 3.7, 1.66, "#2c2f32", "#4e585c", 1.45);
      post(-6.7, -2.4, 4.6, "#b4babd", 0.1); // gadelygte
      post(33.0, 15.7, 0.8, "#6a5546", 0.2);

      // skygger lægges blødt på jorden (lille lærred, der skaleres op)
      const q = 3, lo = cv(W / q, H / q), lx = lo.getContext("2d");
      const drawSh = (off, a) => { lx.setTransform(1, 0, 0, 1, 0, 0); lx.clearRect(0, 0, lo.width, lo.height); lx.setTransform(1 / q, 0, 0, 1 / q, 0, 0); lx.fillStyle = "#0a1018"; for (const [fp, z] of shad) { const h = hull([...fp, ...fp.map((e) => [e[0] + off[0] * z, e[1] + off[1] * z])]); lx.beginPath(); h.forEach((e, i) => { const p = P(e[0], e[1]); i ? lx.lineTo(p[0], p[1]) : lx.moveTo(p[0], p[1]); }); lx.closePath(); lx.fill(); } reset(); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.globalAlpha = a; x.drawImage(lo, 0, 0, W, H); x.globalAlpha = 1; };
      drawSh([0.12, 0.12], 0.26); // blød kontaktskygge
      if (L.sun > 0.02) drawSh(so, 0.2 + 0.28 * L.sun);
      items.sort((a, b) => a.d - b.d).forEach((i) => i.f());
      // farvetone for tid og vejr
      reset(); x.globalCompositeOperation = "multiply"; x.fillStyle = L.tint; x.fillRect(0, 0, W, H); x.globalCompositeOperation = "source-over";
      if (L.day < 0.55) { // lys fra gadelygten
        const a = (0.55 - L.day) / 0.55, b = P(-6.7, -2.4, 0), t = P(-6.7, -2.4, 4.6), r = 6 * s; x.globalCompositeOperation = "lighter"; const gr = x.createRadialGradient(b[0], b[1], 0, b[0], b[1], r); gr.addColorStop(0, `rgba(255,190,110,${0.42 * a})`); gr.addColorStop(1, "rgba(255,170,90,0)"); x.fillStyle = gr; x.beginPath(); x.ellipse(b[0], b[1], r, r * 0.8, 0, 0, TAU); x.fill(); const g3 = x.createRadialGradient(t[0], t[1], 0, t[0], t[1], s); g3.addColorStop(0, `rgba(255,235,195,${a})`); g3.addColorStop(1, "rgba(255,200,130,0)"); x.fillStyle = g3; x.fillRect(t[0] - s, t[1] - s, 2 * s, 2 * s); x.globalCompositeOperation = "source-over";
      }
      // blød kant mod kortet
      const vg = x.createRadialGradient(W / 2, H / 2, H * 0.55, W / 2, H / 2, W * 0.66); vg.addColorStop(0, "rgba(10,16,18,0)"); vg.addColorStop(1, "rgba(10,16,18,.42)"); x.fillStyle = vg; x.fillRect(0, 0, W, H);
    }

    // ---------------------------------------------------------------- vejret
    const cloudSprite = (kind, seed) => tile("c" + kind + seed, () => {
      const c = cv(420, 240), x = c.getContext("2d"), R = rng(seed + 3), base = kind === "storm" ? [104, 114, 128] : kind === "grey" ? [186, 195, 203] : [255, 255, 255];
      const puff = (px, py, r, k, a) => { const g = x.createRadialGradient(px, py, 0, px, py, r), q = base.map((v) => Math.round(v * k)); g.addColorStop(0, `rgba(${q},${a})`); g.addColorStop(0.5, `rgba(${q},${a * 0.55})`); g.addColorStop(1, `rgba(${q},0)`); x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r); };
      const pts = [...Array(26)].map(() => { const a = R() * TAU, q = Math.sqrt(R()); return [210 + Math.cos(a) * q * 125, 122 + Math.sin(a) * q * 48, 34 + R() * 44 * (1.15 - q * 0.6)]; });
      pts.forEach((p) => puff(p[0] + 6, p[1] + 16, p[2], 0.8, 0.34)); pts.forEach((p) => puff(p[0], p[1], p[2], 0.96, 0.42)); pts.forEach((p) => puff(p[0] - 8, p[1] - 12, p[2] * 0.62, 1, 0.5));
      return c;
    });
    const shadowSprite = (seed) => tile("s" + seed, () => { const s = cloudSprite("white", seed), c = cv(420, 240), x = c.getContext("2d"); x.drawImage(s, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = "#0b1420"; x.fillRect(0, 0, 420, 240); return c; });

    function setup(st, g) { // kaldes når kortet tegnes om
      const { W, H, pr, hs } = g, L = light(g.cond, g.el), c = g.cond;
      st.g = g; st.L = L;
      const zs = pr.s / g.s0;
      let n = { partlycloudy: 3, cloudy: 7, windy: 3, "windy-variant": 6, rainy: 7, pouring: 9, snowy: 6, "snowy-rainy": 7, lightning: 8, "lightning-rainy": 9, hail: 7, sunny: 0 }[c] ?? 0;
      if (g.cover != null && /cloudy/.test(c)) n = Math.max(2, Math.round(g.cover / 13));
      const kind = /pour|lightning|hail/.test(c) ? "storm" : /rain|snow|^cloudy|variant/.test(c) ? "grey" : "white";
      if (st.cKey !== c + n) { st.cKey = c + n; const R = rng(n * 13 + 7); st.clouds = [...Array(n)].map((_, i) => ({ u: (i + R() * 0.6) / n, v: ((i * 0.381 + 0.08) % 1) * 1.05 - 0.02, k: 0.75 + R() * 0.65, sp: 0.75 + R() * 0.5, q: i % 4, kind, flip: R() > 0.5 })); }
      // husets omrids: skyer og tåge er tyndere her, så lamper og rum altid kan ses
      const q = 26, m = cv(W / q, H / q), x = m.getContext("2d"); x.setTransform(1 / q, 0, 0, 1 / q, 0, 0); x.fillStyle = "#000";
      for (const r of hs.rooms) { x.beginPath(); rect(r.x - 0.4, r.y - 0.9, r.w + 0.8, r.h + 1.2).forEach((e, i) => { const p = pr.p(e[0], e[1]); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); }); x.fill(); }
      st.mask = m;
      const np = c === "pouring" || c === "lightning-rainy" ? 520 : c === "snowy-rainy" ? 170 : /rain/.test(c) ? 280 : c === "hail" ? 130 : 0, ns = /snow/.test(c) ? (c === "snowy" ? 380 : 180) : 0;
      const spot = () => { for (let i = 0; i < 12; i++) { const a = Math.random() * W, b = Math.random() * (H + 60), e = pr.inv(a, b); if (!inRoom(hs, e[0], e[1], 0.15)) return [a, b, true]; } return [0, 0, false]; };
      st.spot = spot;
      const make = (k) => { const e = spot(); return { x: e[0], y: e[1], ok: e[2], z: Math.random() * (k === "r" ? 3.4 : 4.5), v: k === "r" ? 9 + Math.random() * 3 : 0.55 + Math.random() * 0.5, ph: Math.random() * 6.3, r: 0.8 + Math.random() * 1.5 }; };
      let free = 0; for (let i = 0; i < 240; i++) { const e = pr.inv(((i * 0.618) % 1) * W, (i / 240) * H); if (!inRoom(hs, e[0], e[1], 0.15)) free++; } free = Math.min(1, free / 240 / 0.7); // færre dråber, når det meste af billedet er indendørs
      st.drops = [...Array(Math.round(np * free))].map(() => make("r")); st.flakes = [...Array(Math.round(ns * free))].map(() => make("s")); st.rings = [];
      const nl = /windy/.test(c) || (g.wind > 34 && !ns) ? 16 : 0; if ((st.leaves || []).length !== nl) st.leaves = [...Array(nl)].map(() => ({ x: Math.random() * W, y: Math.random() * H, ph: Math.random() * 6, v: 0.7 + Math.random() * 0.7, c: ["#b98a3c", "#a5642f", "#7d8a3d", "#c2a25a"][Math.floor(Math.random() * 4)] }));
      const S = seasonOf(g.mo), pk = [pr.s.toFixed(2), g.mo, L.snow, g.d].join();
      if (st.pKey !== pk) { st.pKey = pk; const lim = Math.min(2, g.d); st.plants = g.real ? PLANTS.map((o) => ({ o, sp: plant(o, pr.s * lim, S, L.snow), lim })).concat(POTS.map(([px, py, r], i) => ({ o: { x: px, y: py, z: 0.4 }, lim, sp: plant({ k: "bush", x: px, y: py, r: r * 0.95, h: 0.3, c: i % 3 === 0 ? "#7c5a4a" : "#7f9a48" }, pr.s * lim, S, L.snow) }))) : []; st.plants.sort((a, b) => pr.p(a.o.x, a.o.y)[2] - pr.p(b.o.x, b.o.y)[2]); }
      // vindens retning på skærmen (bearing = hvor vinden kommer fra)
      const w = (((g.bearing ?? 270) + 180) * Math.PI) / 180, a = pr.p(0, 0), b = pr.p(Math.sin(w), -Math.cos(w)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; st.wd = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; st.zs = zs;
      const sp = pr.p(g.sd[0], g.sd[1]), sl = Math.hypot(sp[0] - a[0], sp[1] - a[1]) || 1; st.sdir = [(sp[0] - a[0]) / sl, (sp[1] - a[1]) / sl];
    }

    function tick(st, t, dt) {
      const { g, L } = st, { W, H, pr, d } = g, P = pr.p, s = pr.s, blow = Math.min(1, g.wind / 45);
      // --- planter og plæneklipper
      const m = st.mid.getContext("2d");
      m.setTransform(1, 0, 0, 1, 0, 0); m.clearRect(0, 0, st.mid.width, st.mid.height);
      const reset = () => m.setTransform(d, 0, 0, d, 0, 0);
      for (const { o, sp, lim } of st.plants) {
        const b = P(o.x, o.y, o.z || 0), w = sp.w / lim, h = sp.h / lim; if (b[0] < -w || b[0] > W + w || b[1] < -h || b[1] > H + 2 * h) continue;
        const sw = (Math.sin(t * (1.1 + blow * 1.6) + o.x * 1.7) * 0.6 + Math.sin(t * 2.7 + o.y) * 0.25) * (0.02 + blow * 0.11) + st.wd[0] * blow * 0.07;
        m.setTransform(d, 0, -sw * d, d, b[0] * d, b[1] * d); m.drawImage(sp.c, -sp.ax / lim, -sp.ay / lim, w, h);
      }
      if (st.plants.length && L.tint !== "#ffffff") { reset(); m.globalCompositeOperation = "source-atop"; const c = rgb(L.tint); const a = 1 - (c[0] + c[1] + c[2]) / 765; m.fillStyle = `rgba(${c.map((v) => Math.round(v * 0.45))},${Math.min(0.88, a * 1.35)})`; m.fillRect(0, 0, W, H); m.globalCompositeOperation = "source-over"; }
      if (g.real) { // robotklipperen: i dokken bag huset eller i baner på plænen
        let mx = 26.0, my = -1.0, ang = Math.PI / 2;
        if (g.mowing) { const len = 12.6, lane = 0.5, n = 10, T = (t * 0.45) % (n * (len + lane)), i = Math.floor(T / (len + lane)), f = Math.min(len, T % (len + lane)); mx = 28 + i * lane; my = i % 2 ? 12.4 - f : -0.2 + f; ang = i % 2 ? -Math.PI / 2 : Math.PI / 2; }
        const bx = (l, w, z) => rect(-l / 2, -w / 2, l, w).map(([a, b]) => P(mx + a * Math.cos(ang) - b * Math.sin(ang), my + a * Math.sin(ang) + b * Math.cos(ang), z)), fill = (p, c) => { reset(); m.fillStyle = c; m.beginPath(); p.forEach((e, i) => (i ? m.lineTo(e[0], e[1]) : m.moveTo(e[0], e[1]))); m.closePath(); m.fill(); }, dk = 1 - L.day;
        fill(bx(0.72, 0.52, 0), "rgba(0,0,0,.35)"); fill(bx(0.66, 0.46, 0.12), mix("#23272a", "#0a0c0e", dk)); fill(bx(0.56, 0.38, 0.26), mix("#3a4044", "#121618", dk)); fill(bx(0.2, 0.3, 0.3), mix("#d8552f", "#4a2012", dk));
      }
      // --- vejr
      const x = st.wx.getContext("2d"), dw = st.dw;
      const R0 = () => x.setTransform(dw, 0, 0, dw, 0, 0);
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, st.wx.width, st.wx.height); R0();
      const zc = Math.pow(st.zs, 0.6), speed = 6 + g.wind * 0.75, night = 1 - L.day;
      const drift = (c, i) => { const cw = 340 * c.k * zc, span = W + cw * 1.3, dir = st.wd[0] < 0 ? -1 : 1, u = (((c.u * span + t * speed * c.sp * dir * zc) % span) + span) % span; return [u - cw * 0.65, c.v * H + Math.sin(t * 0.05 + i) * 8 + st.wd[1] * (u / span - 0.5) * 90, cw, cw * 0.571]; };
      const thin = (a) => { x.globalCompositeOperation = "destination-out"; x.globalAlpha = a; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(st.mask, 0, 0, W, H); x.globalAlpha = 1; x.globalCompositeOperation = "source-over"; };
      if (st.clouds?.length) {
        const al = (st.clouds[0].kind === "white" ? 0.86 : st.clouds[0].kind === "grey" ? 0.6 : 0.62) * (1 - night * 0.55);
        st.clouds.forEach((c, i) => { const [cx, cy, w, h] = drift(c, i); x.globalAlpha = al; x.drawImage(cloudSprite(c.kind, c.q), cx - w / 2, cy - h / 2, w, h); });
        x.globalAlpha = 1;
        if (night > 0.3) { x.globalCompositeOperation = "source-atop"; x.fillStyle = `rgba(28,38,62,${night * 0.72})`; x.fillRect(0, 0, W, H); x.globalCompositeOperation = "source-over"; }
        thin(0.62);
        // skyernes skygger glider hen over have og hus
        x.globalCompositeOperation = "destination-over"; const off = L.sun > 0 ? [-st.sdir[0] * 70 * zc, -st.sdir[1] * 60 * zc + 34 * zc] : [10 * zc, 46 * zc];
        st.clouds.forEach((c, i) => { const [cx, cy, w, h] = drift(c, i); x.globalAlpha = (L.sun > 0 ? 0.36 : 0.13) * L.day; if (x.globalAlpha > 0.01) x.drawImage(shadowSprite(c.q), cx + off[0] - w / 2, cy + off[1] - h / 2, w, h); });
        x.globalAlpha = 1; x.globalCompositeOperation = "source-over";
      }
      if (g.cond === "fog") {
        const f = cloudSprite("white", 1); for (let i = 0; i < 9; i++) { const w = 640 * zc, u = ((i * 0.31 * W + t * (5 + (i % 3) * 3)) % (W + w)) - w / 2; x.globalAlpha = (0.34 + 0.08 * Math.sin(t * 0.2 + i)) * (1 - night * 0.55); x.drawImage(f, u - w / 2, ((i * 0.27) % 1) * H - 150 * zc, w, 300 * zc); }
        x.globalAlpha = 0.2 * (1 - night * 0.5); x.fillStyle = "#dde3e6"; x.fillRect(0, 0, W, H); x.globalAlpha = 1; thin(0.5);
      }
      if (L.sun > 0.02) { // solstråler hen over huset fra solens retning
        const a = (L.sun * (st.clouds?.length ? 0.7 : 1)) / Math.pow(st.zs, 0.45), sx = W / 2 + st.sdir[0] * W * 0.68, sy = H / 2 + st.sdir[1] * H * 0.8, warm = L.gold > 0.3 ? "255,190,110" : "255,226,160", base = Math.atan2(H / 2 - sy, W / 2 - sx);
        x.globalCompositeOperation = "lighter";
        const gl = x.createRadialGradient(sx, sy, 0, sx, sy, W * 0.78); gl.addColorStop(0, `rgba(${warm},${0.5 * a})`); gl.addColorStop(0.35, `rgba(${warm},${0.16 * a})`); gl.addColorStop(1, `rgba(${warm},0)`); x.fillStyle = gl; x.fillRect(0, 0, W, H);
        // strålerne tegnes småt og skaleres op, så kanterne bliver bløde
        const q = 14, rc = (st.ray ||= cv(W / q, H / q)), y = rc.getContext("2d"), len = W * 1.4; y.setTransform(1, 0, 0, 1, 0, 0); y.clearRect(0, 0, rc.width, rc.height); y.setTransform(1 / q, 0, 0, 1 / q, 0, 0); y.globalCompositeOperation = "lighter";
        for (let i = 0; i < 6; i++) { const an = base + (i - 2.5) * 0.2 + Math.sin(t * 0.09 + i * 1.9) * 0.06, wd = 0.045 + 0.02 * Math.sin(i * 2.3), al = a * (0.12 + 0.08 * Math.sin(t * 0.33 + i * 2.1)), e = y.createRadialGradient(sx, sy, 0, sx, sy, len); e.addColorStop(0, `rgba(${warm},${al * 1.5})`); e.addColorStop(0.6, `rgba(${warm},${al})`); e.addColorStop(1, `rgba(${warm},0)`); y.fillStyle = e; y.beginPath(); y.moveTo(sx, sy); y.lineTo(sx + Math.cos(an - wd) * len, sy + Math.sin(an - wd) * len); y.lineTo(sx + Math.cos(an + wd) * len, sy + Math.sin(an + wd) * len); y.fill(); }
        x.imageSmoothingQuality = "high"; x.drawImage(rc, 0, 0, W, H);
        // glimt i ruderne, der får sol
        (g.glints || []).forEach((q, i) => { const f = Math.pow(Math.max(0, Math.sin(t * 0.55 + i * 2.4)), 10) * a; if (f < 0.03) return; const p = P(...q), r = (5 + 9 * f) * Math.sqrt(st.zs); const e = x.createRadialGradient(p[0], p[1], 0, p[0], p[1], r); e.addColorStop(0, `rgba(255,250,228,${f})`); e.addColorStop(1, "rgba(255,235,180,0)"); x.fillStyle = e; x.fillRect(p[0] - r, p[1] - r, 2 * r, 2 * r); x.fillStyle = `rgba(255,252,240,${f * 0.8})`; x.fillRect(p[0] - r, p[1] - 0.4, 2 * r, 0.8); x.fillRect(p[0] - 0.4, p[1] - r, 0.8, 2 * r); });
        x.globalCompositeOperation = "source-over";
        // fugle i godt vejr
        const T = (t % 47) / 13; if (T < 1.15 && st.zs < 1.5) for (let i = 0; i < 3; i++) { const bx = T * (W + 160) - 80 - i * 24, by = H * 0.22 + Math.sin(T * 3) * 40 + (i % 2) * 18 + T * 90, f = Math.sin(t * 9 + i) * 4; for (const [ox, oy, c] of [[-st.sdir[0] * 46, -st.sdir[1] * 40 + 26, "rgba(0,0,0,.2)"], [0, 0, "#3a4146"]]) { x.strokeStyle = c; x.lineWidth = 1.7; x.lineCap = "round"; x.beginPath(); x.moveTo(bx + ox - 7, by + oy - f); x.quadraticCurveTo(bx + ox - 2, by + oy - 2, bx + ox, by + oy); x.quadraticCurveTo(bx + ox + 2, by + oy - 2, bx + ox + 7, by + oy - f); x.stroke(); } }
      }
      if (st.drops.length) {
        const hail = g.cond === "hail", sl = st.wd[0] * blow * 0.55, q = Math.min(2.2, Math.sqrt(st.zs)), hz = pr.Q * g.s0 * q;
        x.strokeStyle = night > 0.6 ? "rgba(150,178,205,.55)" : "rgba(214,230,242,.62)"; x.lineWidth = hail ? 2.4 * q : 1.1 * q; x.lineCap = "round"; x.beginPath();
        for (const e of st.drops) {
          e.z -= e.v * dt * (hail ? 0.8 : 1);
          if (e.z <= 0) { if (e.ok && st.rings.length < 170) st.rings.push({ x: e.x, y: e.y, a: 0 }); const n = st.spot(); e.x = n[0]; e.y = n[1]; e.ok = n[2]; e.z = 2.6 + Math.random() * 1.2; }
          if (!e.ok) continue;
          const y1 = e.y - e.z * hz, l = hail ? 0.6 : 10 * q; x.moveTo(e.x - e.z * hz * sl, y1); x.lineTo(e.x - e.z * hz * sl - l * sl, y1 - l);
        }
        x.stroke();
        x.lineWidth = 0.8 * q; st.rings = st.rings.filter((r) => (r.a += dt * 2.6) < 1);
        for (const r of st.rings) { x.strokeStyle = `rgba(222,236,246,${(1 - r.a) * 0.55})`; x.beginPath(); x.ellipse(r.x, r.y, r.a * 6 * q, r.a * 4.4 * q, 0, 0, TAU); x.stroke(); if (r.a < 0.4) { x.fillStyle = `rgba(230,242,250,${0.6 - r.a})`; x.fillRect(r.x - 2.5 * q * r.a * 2, r.y - 5 * q * r.a, 1.2, 1.2); x.fillRect(r.x + 2.5 * q * r.a * 2, r.y - 6 * q * r.a, 1.2, 1.2); } }
      }
      if (st.flakes.length) {
        const q = Math.min(2.2, Math.sqrt(st.zs)), hz = pr.Q * g.s0 * q; x.fillStyle = night > 0.6 ? "rgba(205,216,232,.85)" : "#ffffff"; x.beginPath();
        for (const e of st.flakes) { e.z -= e.v * dt; if (e.z <= 0) { const n = st.spot(); e.x = n[0]; e.y = n[1]; e.ok = n[2]; e.z = 3.6 + Math.random(); } if (!e.ok) continue; const px = e.x + Math.sin(t * 1.1 + e.ph) * 9 * q - e.z * hz * st.wd[0] * (0.15 + blow * 0.8), py = e.y - e.z * hz; x.moveTo(px + e.r * q, py); x.arc(px, py, e.r * q, 0, TAU); }
        x.fill();
      }
      for (const l of st.leaves || []) { const v = (90 + g.wind * 3) * l.v; l.x += st.wd[0] * v * dt; l.y += (st.wd[1] * v * 0.8 + Math.sin(t * 2 + l.ph) * 26) * dt; if (l.x < -20) l.x = W + 15; if (l.x > W + 20) l.x = -15; if (l.y < -20) l.y = H + 15; if (l.y > H + 20) l.y = -15; x.save(); x.translate(l.x, l.y); x.rotate(t * 4 * l.v + l.ph); x.fillStyle = l.c; x.globalAlpha = 0.9; x.beginPath(); x.ellipse(0, 0, 4, 1.4 + Math.abs(Math.sin(t * 5 + l.ph)) * 1.4, 0, 0, TAU); x.fill(); x.restore(); }
      if (/lightning/.test(g.cond)) { // roligt lyn hvert 6.–14. sekund
        if (!st.bolt || t > st.bolt.next) { const e = st.spot(); let bx = e[0], by = -10; const p = [[bx, by]]; const ey = Math.max(80, e[1]), n = 9; for (let i = 1; i <= n; i++) p.push([bx + (e[0] - bx) * (i / n) + (Math.random() - 0.5) * 46 * (i < n ? 1 : 0), by + ((ey - by) * i) / n]); st.bolt = { p, t0: st.bolt ? t : t + 1.5, next: t + 6 + Math.random() * 8 }; }
        const a = t - st.bolt.t0; if (a > 0 && a < 0.55) { const f = a < 0.12 ? 1 : a < 0.2 ? 0.25 : Math.max(0, 1 - (a - 0.2) / 0.35) * 0.7; x.fillStyle = `rgba(214,226,252,${0.24 * f})`; x.fillRect(0, 0, W, H); for (const [w, c] of [[9, `rgba(170,195,255,${0.2 * f})`], [2.2, `rgba(248,250,255,${0.95 * f})`]]) { x.strokeStyle = c; x.lineWidth = w; x.lineJoin = "round"; x.beginPath(); st.bolt.p.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.stroke(); } }
      }
    }
    return { light, mix, drawEnv, setup, tick };
  })();
  // == SCENE end

  const LW = 884, LH = 586, ZMAX = 5; // 3D-kortets mål og største zoom
  const PICTO = {
    mad: ["#2e9e48", '<path d="M12 4c-.6 0-1 .4-1 1v1.2C9 6.6 8 8.3 8 10c0 1.5.8 2.5 1.6 3.2.5.5.6 1.1.4 1.8-.3 1-.9 2-.9 3 0 1.4 1.3 2 2.9 2s2.9-.6 2.9-2c0-1-.6-2-.9-3-.2-.7-.1-1.3.4-1.8.8-.7 1.6-1.7 1.6-3.2 0-1.7-1-3.4-3-3.8V5c0-.6-.4-1-1-1z"/>'],
    rest: ["#1d1d1f", '<path d="M10 4h4l-1 2.2c2.9 1.2 5 4.4 5 8.3C18 18.6 15.3 20 12 20s-6-1.4-6-5.5c0-3.9 2.1-7.1 5-8.3z"/>'],
    glas: ["#3aa98b", '<path d="M10.8 3h2.4v4.2c1.3.8 2 2 2 3.6V20a1 1 0 0 1-1 1H9.8a1 1 0 0 1-1-1v-9.2c0-1.6.7-2.8 2-3.6z"/>'],
    metal: ["#5e7178", '<path d="M8 6.5C8 5.1 9.8 4 12 4s4 1.1 4 2.5v11c0 1.4-1.8 2.5-4 2.5s-4-1.1-4-2.5z"/>'],
    papir: ["#2f86c6", '<path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20zM14 3.5V8h4"/>'],
    pap: ["#b89f5e", '<path d="M3.5 9 12 5.5 20.5 9v8.5L12 21l-8.5-3.5z" fill="none" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/><path d="M3.5 9 12 12.5 20.5 9M12 12.5V21" fill="none" stroke="#fff" stroke-width="1.6"/>'],
    plast: ["#8e1f87", '<path d="M9 3h3v2h1.5a2 2 0 0 1 2 2v1.5c1.4.6 2.5 2 2.5 3.7V20a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-7.8c0-1.7 1.1-3.1 2.5-3.7V7a2 2 0 0 1 .5-1.3z"/>'],
    karton: ["#b89f5e", '<path d="M9 3h6v2l2 3v12.5a.5.5 0 0 1-.5.5h-9a.5.5 0 0 1-.5-.5V8l2-3z"/>'],
  };
  const picto = (k, sz = 20) => { const p = PICTO[k]; return p ? `<span style="display:inline-flex;width:${sz}px;height:${sz}px;background:${p[0]};border-radius:3px;align-items:center;justify-content:center"><svg width="${sz - 4}" height="${sz - 4}" viewBox="0 0 24 24" fill="#fff">${p[1]}</svg></span>` : ""; };
  // Affaldsfraktion → ikon (kan overstyres med icon: i opsætningen)
  const wasteIcon = (n) => {
    const t = String(n || "").toLowerCase();
    return /rest/.test(t) ? "🗑️" : /mad|bio|organ/.test(t) ? "🍎" : /pap|papir/.test(t) ? "📦" : /glas/.test(t) ? "🍾" : /plast|metal|dåse|emball/.test(t) ? "🥫" : /farlig|kemi|batteri/.test(t) ? "☣️" : /tekstil|tøj/.test(t) ? "👕" : /have|grøn/.test(t) ? "🌿" : /storskrald|stor/.test(t) ? "🛋️" : "🗑️";
  };
  const nf = (n, d = 1) =>
    n == null || isNaN(n) ? "–" : Number(n).toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d });
  const pad = (n) => String(n).padStart(2, "0");
  const hhmm = (d) => `${pad(d.getHours())}.${pad(d.getMinutes())}`;
  const DAYS = ["søndag", "mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lørdag"];
  const DAYS_SHORT = ["søn", "man", "tir", "ons", "tor", "fre", "lør"];
  const MONTHS = ["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"];
  // Søjler og målere på alle faner deler de samme dæmpede toner: lavt/godt, normalt, over middel, højt/kritisk
  // Varmepumpens tidsplaner: Daikins ugedage, tilstande og højst antal tidspunkter pr. dag
  const HP_DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
  const HP_MODES = { heating: "Varme", cooling: "Køling", auto: "Auto", dry: "Affugter", fanOnly: "Blæser", off: "Slukket" };
  const HP_MAX = 6;
  const TONE = { low: "#5b8a78", mid: "#73807a", over: "#93706d", high: "#aa5f67" };
  const toneRgb = (k) => [1, 3, 5].map((i) => parseInt(TONE[k].slice(i, i + 2), 16));
  // Lysere udgave til tal og tynde streger, så de kan læses på den mørke bund
  const toneText = (k) => `rgb(${toneRgb(k).map((c) => Math.round(c + (255 - c) * 0.35)).join(",")})`;
  const MON3 = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
  const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
  const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dayDiff = (a, b) => Math.round((startOfDay(b) - startOfDay(a)) / 86400000);
  // Lokal tid med tidszone, som Home Assistants kalender-API vil have den
  const isoTz = (x) => { const o = -x.getTimezoneOffset(); return `${ymd(x)}T${pad(x.getHours())}:${pad(x.getMinutes())}:00${o >= 0 ? "+" : "-"}${pad(Math.floor(Math.abs(o) / 60))}:${pad(Math.abs(o) % 60)}`; };
  // Gentagelsesregler (RRULE)
  const WD = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
  const rruleParts = (r) => Object.fromEntries(String(r || "").replace(/^RRULE:/i, "").split(";").filter(Boolean).map((x) => x.split("=")));
  const rruleText = (r) => {
    const p = rruleParts(r), n = +(p.INTERVAL || 1), by = p.BYDAY || "";
    if (p.FREQ === "WEEKLY" && by === "MO,TU,WE,TH,FR" && n === 1) return "alle hverdage";
    const u = { DAILY: ["hver dag", "dag"], WEEKLY: ["hver uge", "uge"], MONTHLY: ["hver måned", "måned"], YEARLY: ["hvert år", "år"] }[p.FREQ];
    return !u ? "fast" : n === 1 ? u[0] : `${p.FREQ === "YEARLY" ? "hvert" : "hver"} ${n}. ${u[1]}`;
  };
  // Samme regel, men startende på en ny dag (en ugentlig mandagsaftale, der flyttes til tirsdag, skal følge med)
  const rruleMove = (r, from, to, until) => {
    const p = rruleParts(r), diff = dayDiff(from, to);
    delete p.COUNT;
    delete p.UNTIL;
    if (diff && p.BYDAY) {
      if (/\d/.test(p.BYDAY)) {
        const n = Math.ceil(to.getDate() / 7);
        p.BYDAY = `${n >= 5 || p.BYDAY.startsWith("-") && to.getDate() + 7 > new Date(to.getFullYear(), to.getMonth() + 1, 0).getDate() ? -1 : n}${WD[to.getDay()]}`;
      } else p.BYDAY = p.BYDAY.split(",").map((d) => WD[(((WD.indexOf(d) + diff) % 7) + 7) % 7]).join(",");
    }
    if (diff && p.BYMONTHDAY) p.BYMONTHDAY = to.getDate();
    if (diff && p.BYMONTH) p.BYMONTH = to.getMonth() + 1;
    if (until) p.UNTIL = until;
    return Object.entries(p).map((x) => x.join("=")).join(";");
  };
  // Danske helligdage og mærkedage (påske efter den gregorianske regel)
  const dkHolidays = (y) => {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const em = Math.floor((h + l - 7 * m + 114) / 31), ed = ((h + l - 7 * m + 114) % 31) + 1;
    const E = new Date(y, em - 1, ed);
    const o = {};
    const put = (dt, n, red) => (o[`${dt.getMonth()}-${dt.getDate()}`] = { n, red });
    put(new Date(y, 0, 1), "Nytårsdag", 1); put(new Date(y, 0, 6), "Helligtrekonger");
    put(addDays(E, -49), "Fastelavn"); put(addDays(E, -7), "Palmesøndag", 1); put(addDays(E, -3), "Skærtorsdag", 1); put(addDays(E, -2), "Langfredag", 1);
    put(E, "Påskedag", 1); put(addDays(E, 1), "2. påskedag", 1); put(addDays(E, 39), "Kr. himmelfart", 1); put(addDays(E, 49), "Pinsedag", 1); put(addDays(E, 50), "2. pinsedag", 1);
    put(new Date(y, 5, 5), "Grundlovsdag"); put(new Date(y, 5, 23), "Sankthans"); put(new Date(y, 9, 31), "Halloween");
    put(new Date(y, 11, 24), "Juleaften", 1); put(new Date(y, 11, 25), "1. juledag", 1); put(new Date(y, 11, 26), "2. juledag", 1); put(new Date(y, 11, 31), "Nytårsaften");
    return o;
  };
  const HOLI_RE = /jul|påske|pinse|nytår|helligtre|himmelfart|grundlov|langfredag|skærtorsdag|fastelavn|sankthans|bededag/i;
  const isHoliday = (e) => !!(e && e.allDay && (dkHolidays(e.start.getFullYear())[`${e.start.getMonth()}-${e.start.getDate()}`] || e.who === "Helligdage") && HOLI_RE.test(e.title || ""));
  // Er aftalen kun helligdagens navn ("Juledag", "2. juledag")? "Julefrokost hos …" er en rigtig aftale.
  const holiKey = (t) => String(t || "").toLowerCase().replace(/\bførste\b/g, "1").replace(/\banden\b/g, "2").replace(/\bkristi\b/g, "kr").replace(/himmelfartsdag/g, "himmelfart").replace(/hellig ?tre ?konger(s ?dag)?/g, "helligtrekonger").replace(/sankt ?hans(aften)?/g, "sankthans").replace(/[^a-zæøå0-9]/g, "").replace(/^1(?=jule|påske|pinse|nytår)/, "");
  const isHoliName = (e, h) => !!(h && e.allDay && e.end - e.start < 86400000 * 1.5 && holiKey(e.title) === holiKey(h.n));
  const holiIcon = (n) => (/jul/i.test(n) ? "🎄" : /nytår/i.test(n) ? "🎆" : /påske/i.test(n) ? "🐣" : "");
  // Månefase: symbol på den dag, hvor nymåne/halvmåne/fuldmåne indtræffer
  const moonOn = (d) => {
    const SYN = 29.530588853, ref = Date.UTC(2000, 0, 6, 18, 14);
    const ph = (t) => ((((t - ref) / 86400000) % SYN) + SYN) % SYN / SYN;
    const p0 = ph(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()), p1 = ph(addDays(d, 1).getTime());
    const marks = [[0, "new"], [0.25, "first"], [0.5, "full"], [0.75, "last"]];
    for (const [x, sym] of marks) {
      if (x === 0 ? p1 < p0 : p0 < x && p1 >= x) return sym;
    }
    return "";
  };
  const moonIcon = (k) =>
    !k ? "" : `<span title="${{ new: "Nymåne", first: "Tiltagende halvmåne", full: "Fuldmåne", last: "Aftagende halvmåne" }[k]}" style="display:inline-block;width:10px;height:10px;border-radius:50%;border:1.3px solid #bdbdc2;background:${
      k === "full" ? "#e8e8ec" : k === "new" ? "#3a3a3f" : k === "first" ? "linear-gradient(90deg,#3a3a3f 50%,#e8e8ec 50%)" : "linear-gradient(90deg,#e8e8ec 50%,#3a3a3f 50%)"
    }"></span>`;
  // Månefasens navn beregnet ud fra datoen (bruges, når HA ikke har en månesensor)
  const moonPhase = (d) => {
    for (const x of [d, addDays(d, -1), addDays(d, 1)]) {
      const m = moonOn(startOfDay(x));
      if (m && (x === d || m === "full" || m === "new")) return { new: "new_moon", first: "first_quarter", full: "full_moon", last: "last_quarter" }[m];
    }
    for (let i = 1; i < 31; i++) {
      const m = moonOn(startOfDay(addDays(d, i)));
      if (m) return { first: "waxing_crescent", full: "waxing_gibbous", last: "waning_gibbous", new: "waning_crescent" }[m];
    }
    return "";
  };
  // Vejrsidens toner (r,g,b) – dæmpede farver fra paletten, efter vejrtype og udetemperatur
  const WX = { gron: "115,123,112", teal: "109,136,131", blaa: "171,214,223", creme: "222,220,195", guld: "166,152,79", rod: "136,83,89" };
  const wxTone = (cond, night = false) => {
    if (/lightning|exceptional|hail/.test(cond || "")) return WX.rod;
    if (/rain|pouring|snow/.test(cond || "")) return WX.blaa;
    if (night && /clear|sunny|partly/.test(cond || "")) return WX.blaa;
    if (/sunny|partly/.test(cond || "")) return WX.guld;
    if (/fog/.test(cond || "")) return WX.creme;
    return WX.teal;
  };
  const outCol = (t) => (t == null || isNaN(t) ? "#f4f4f5" : t <= 0 ? "#abd6df" : t < 8 ? "#b4d3cf" : t < 15 ? "#dedcc3" : t < 23 ? "#c9b866" : "#cf9299");
  // Fiskevejr på vejrsiden: fisken vises, når den viste vind (hele m/s) er 0-4
  const FISH_MAX = 4;
  const fishWind = (w) => w != null && !isNaN(w) && Math.round(w) <= FISH_MAX;
  const fishIcon = (w) =>
    `<svg class="fish" role="img" aria-label="Fiskevejr" width="${w}" height="${Math.round(w * 0.6)}" viewBox="0 0 40 24" style="flex:none;display:block"><path d="M12 7.5C14.5 3.6 18 2 22 2.2L25.5 6z" fill="#a6984f"/><path d="M29 12 38.5 4.2C36.8 9.6 36.8 14.4 38.5 19.8z" fill="#a6984f"/><path d="M1.5 12.6C6 6.4 12 4.8 17.5 4.8 23.6 4.8 28 8.6 31.5 12 28 15.4 23.6 19.2 17.5 19.2 12 19.2 6 18 1.5 12.6z" fill="#c9b866"/><path d="M12.2 6.4C14.6 10 14.6 14.4 12.2 17.9" fill="none" stroke="#7d7239" stroke-width="1.5" stroke-linecap="round"/><path d="M17 14.6C19 17 21.6 17 23.4 15.4L19.4 12.4z" fill="#a6984f"/><circle cx="8" cy="10.6" r="1.5" fill="#1c1c1e"/></svg>`;
  const isoWeek = (d) => {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dn = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - dn);
    return Math.ceil(((t - new Date(Date.UTC(t.getUTCFullYear(), 0, 1))) / 86400000 + 1) / 7);
  };
  const halfH = (h) => { const w = Math.floor(h), r = h - w; return (w || (r >= 0.25 ? "" : "0")) + (r >= 0.75 ? "¾" : r >= 0.5 ? "½" : r >= 0.25 ? "¼" : ""); };
  const safeUrl = (u) => (typeof u === "string" && /^(https?:\/\/|\/|data:image\/)/.test(u) ? u : null);

  const COND = {
    "clear-night": "Klart",
    cloudy: "Overskyet",
    fog: "Tåge",
    hail: "Hagl",
    lightning: "Torden",
    "lightning-rainy": "Torden og regn",
    partlycloudy: "Delvis skyet",
    pouring: "Skybrud",
    rainy: "Regn",
    snowy: "Sne",
    "snowy-rainy": "Slud",
    sunny: "Sol",
    windy: "Blæsende",
    "windy-variant": "Blæsende",
    exceptional: "Usædvanligt",
  };
  const MOON = {
    new_moon: "Nymåne",
    waxing_crescent: "Tiltagende",
    first_quarter: "Første kvarter",
    waxing_gibbous: "Tiltagende",
    full_moon: "Fuldmåne",
    waning_gibbous: "Aftagende",
    last_quarter: "Sidste kvarter",
    waning_crescent: "Aftagende",
  };
  const CHG = { disconnected: "Ikke tilsluttet", charging: "Lader", complete: "Færdig", stopped: "Stoppet", starting: "Starter", nopower: "Ingen strøm", no_power: "Ingen strøm", unavailable: "–" };
  const bearingTxt = (b) => {
    if (b == null || isNaN(b)) return "";
    return ["N", "NØ", "Ø", "SØ", "S", "SV", "V", "NV"][Math.round(((+b % 360) / 45)) % 8];
  };


  // Adresseliste: rækker -> personer. Tomme adresseceller arver adressen fra rækken ovenfor (som i PDF'en).
  const parsePeopleRows = (rows) => {
    const norm = (x) => String(x ?? "").trim();
    let hi = rows.findIndex((r) => r.some((c) => /adresse|husnr/i.test(norm(c))));
    const head = hi >= 0 ? rows[hi].map((c) => norm(c).toLowerCase()) : ["adresse", "fornavn", "efternavn", "fødselsdag", "telefon", "e-mail"];
    const col = (re) => head.findIndex((h) => re.test(h));
    const ci = { a: col(/adresse|husnr/), f: col(/fornavn/), l: col(/efternavn/), b: col(/fødsel|foedsel|birth/), p: col(/telefon|mobil/), e: col(/mail/) };
    const out = [];
    let cur = null;
    for (const r of rows.slice(hi + 1)) {
      const adr = norm(r[ci.a]);
      if (adr) {
        const m = adr.match(/(\d+\s?[a-zA-Z]?)\s*$/);
        cur = m ? m[1].replace(/\s/g, "") : adr;
      }
      const first = norm(r[ci.f]);
      if (!cur || !first) continue;
      out.push({ no: cur, first, last: norm(r[ci.l]), birthday: norm(r[ci.b]), phone: norm(r[ci.p]), email: norm(r[ci.e]) });
    }
    return out;
  };
  const parseBirthday = (s) => {
    const m = String(s || "").match(/(\d{1,2})[-./](\d{1,2})[-./](\d{2,4})/);
    if (!m) return null;
    let y = +m[3];
    if (y < 100) y += y > new Date().getFullYear() % 100 ? 1900 : 2000;
    return { d: +m[1], m: +m[2] - 1, y };
  };
  // Web Mercator (pixel ved zoom z)
  // Lægger kameraerne i et fast gitter med lige brede kolonner, så alt står lige over hinanden (W × H er pladsen).
  // To kvadratiske billeder deler én kolonne og kommer øverst. ratios = bredde/højde pr. billede.
  const camGrid = (ratios, W, H, gap) => {
    const all = ratios.map((_, i) => i);
    const square = all.filter((i) => ratios[i] < 1.2);
    if (square.length % 2) square.pop(); // et enkelt kvadratisk billede får sin egen kolonne
    const slots = [];
    for (let k = 0; k < square.length; k += 2) slots.push([square[k], square[k + 1]]);
    const pairs = slots.length;
    slots.push(...all.filter((i) => !square.includes(i)).map((i) => [i]));
    let best = { c: 0 };
    for (let cols = 1; cols <= slots.length; cols++) {
      const rows = Math.ceil(slots.length / cols), low = Math.ceil(pairs / cols); // low = rækker med kvadratiske billeder
      const c = Math.min((W - (cols - 1) * gap) / cols, (H - (rows - 1) * gap + (low * gap) / 2) / (low / 2 + ((rows - low) * 9) / 16));
      if (c > best.c) best = { c, cols, rows, low };
    }
    const { c, cols, rows, low } = best;
    return {
      w: cols * c + (cols - 1) * gap,
      rows: Array.from({ length: rows }, (_, k) => {
        const h = k < low ? (c - gap) / 2 : (c * 9) / 16;
        return { h, items: slots.slice(k * cols, k * cols + cols).flatMap((q) => q.map((i) => ({ i, w: q.length > 1 ? h : c }))) };
      }),
    };
  };
  const merc = (lat, lon, z) => {
    const n = 256 * Math.pow(2, z);
    const x = ((lon + 180) / 360) * n;
    const r = (lat * Math.PI) / 180;
    const y = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n;
    return { x, y };
  };

  // ---------------------------------------------------------------------------
  // Ikoner (egne, enkle SVG'er)
  // ---------------------------------------------------------------------------
  const svg = (inner, size = 22, vb = 24, extra = "") =>
    `<svg width="${size}" height="${size}" viewBox="0 0 ${vb} ${vb}" ${extra}>${inner}</svg>`;
  // Ikoner til fanen Apparater: streger på et 24 x 24-felt, samme tykkelse
  const APPL = {
    robot: '<circle cx="12" cy="12" r="8.8"/><circle cx="12" cy="9.300" r="2.500"/><path d="M7.500 16.300c2.700 1.700 6.300 1.700 9 0"/>',
    port: '<path d="M3.500 20.500V9.500L12 4l8.500 5.500v11"/><path d="M7 20.500V12h10v8.500M7 15h10M7 18h10"/>',
    portopen: '<path d="M3.500 20.500V9.500L12 4l8.500 5.500v11"/><path d="M7 20.500V12h10v8.500M7 13.800h10"/>',
    play: '<path d="M7.500 5v14l11.500-7z" fill="currentColor"/>',
    pause: '<path d="M8.500 5.500v13M15.500 5.500v13" stroke-width="3.200"/>',
    stop: '<rect x="6.500" y="6.500" width="11" height="11" rx="1.500" fill="currentColor"/>',
    dock: '<path d="M3.500 11.500 12 4l8.500 7.500"/><path d="M6 10v9.500h12V10"/><path d="m12.800 11-2.600 3.500h3.600L11.200 18"/>',
    find: '<circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M8.300 15.700a5.200 5.200 0 0 1 0-7.400M15.700 8.300a5.200 5.200 0 0 1 0 7.400M5.500 18.500a9.200 9.200 0 0 1 0-13M18.500 5.500a9.200 9.200 0 0 1 0 13"/>',
    rooms: '<path d="M4 4h16v16H4zM11 4v7H4M11 15v5M15 13h5"/>',
    plan: '<rect x="4" y="5.500" width="16" height="15" rx="2.500"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4M12 12.500v3l2 1.300"/>',
    turn: '<path d="M19 12a7 7 0 1 1-2.300-5.200"/><path d="M17.300 3v4.200h-4.200"/>',
    area: '<rect x="4" y="4" width="16" height="16" rx="1.500" stroke-dasharray="3 2.600"/><path d="m9 15 6-6M11.500 9H15v3.500M9 11.500V15h3.500"/>',
    clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.300 2"/>',
    battery: '<rect x="3" y="8" width="16" height="9" rx="2"/><path d="M21.300 11v3"/><path d="M6.500 11v3M10 11v3" stroke-width="2.600"/>',
    path: '<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/>',
    vacuum: '<path d="M14.500 3.500 10 14"/><path d="M5.500 14h9l1.500 6H4z"/><path d="M18.500 9.500h.01M20 13.500h.01M18.500 17.500h.01" stroke-width="2.600"/>',
    mop: '<path d="M12 3c3.300 4 5.500 6.700 5.500 9.600a5.500 5.500 0 0 1-11 0C6.500 9.700 8.700 7 12 3z"/><path d="M4 20.500h16"/>',
    both: '<path d="M9 3.500 6.500 13"/><path d="M3.500 13h6.500l1 6.500H2.500z"/><path d="M17.500 8c2.200 2.700 3.700 4.600 3.700 6.600a3.700 3.700 0 0 1-7.400 0c0-2 1.500-3.900 3.700-6.600z"/>',
    then: '<path d="M6 5 4.500 11.500"/><path d="M2.500 11.500h4.500l.8 5H1.800z"/><path d="M10.500 12.500h4M12.800 10.500l2 2-2 2"/><path d="M19.500 8.500c1.700 2 2.700 3.500 2.700 5a2.700 2.700 0 0 1-5.400 0c0-1.500 1-3 2.700-5z"/>',
    brush: '<rect x="3" y="8.500" width="18" height="7" rx="3.500"/><path d="M8 8.500 6.500 15.500M12.500 8.500 11 15.500M17 8.500l-1.500 7"/>',
    side: '<circle cx="12" cy="12" r="1.800" fill="currentColor"/><path d="M12 10.200V3.500M13.600 12.900l5.800 3.400M10.400 12.900l-5.800 3.400"/><path d="M9.800 4.200h4.400M18 18.400l2.200-3.800M6 18.400l-2.200-3.800"/>',
    filter: '<path d="M4 5h16l-6.200 7.300V19l-3.600 1.500v-8.200z"/>',
    eye: '<path d="M2.800 12C5 8 8.200 6 12 6s7 2 9.200 6c-2.200 4-5.400 6-9.200 6s-7-2-9.200-6z"/><circle cx="12" cy="12" r="2.600"/>',
    dish: '<circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="2"/><path d="M3.500 4v4.500a1.300 1.300 0 0 0 2.600 0V4M4.800 10v10M20.200 20V4c-1.700.8-2.400 2.700-2.400 5v3h2.400"/>',
    door: '<rect x="4.500" y="3.500" width="15" height="17" rx="2"/><path d="M4.500 8h15M9.500 11h5"/>',
    remote: '<rect x="7.500" y="10" width="9" height="11" rx="2"/><path d="M12 14v2.500M8.700 7.500a4.700 4.700 0 0 1 6.600 0M6.200 5a8.200 8.200 0 0 1 11.600 0"/>',
    pot: '<path d="M5 10h14v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM2.500 12.500H5M19 12.500h2.500M9 7c-1-1.200 1-2 0-3.500M14 7c-1-1.200 1-2 0-3.500"/>',
    auto: '<path d="M7 18 12 5l5 13M8.800 13.500h6.400"/><path d="M4 21h16"/>',
    leaf: '<path d="M5 19C4 10 9 5 20 4.500 20.500 15 15 20 7.500 17.500"/><path d="M4 21c2-5 5.500-8.500 10-10.500"/>',
    quick: '<circle cx="12.500" cy="13.500" r="7"/><path d="M10.500 3.500h4M12.500 3.500v3M12.500 10v3.500h3M1.800 10.500h2.700M1.500 14.500h2.200"/>',
    mixed: '<circle cx="8.500" cy="14" r="5.500"/><circle cx="8.500" cy="14" r="2"/><path d="M15 4h6l-.7 5a2.300 2.300 0 0 1-4.600 0zM18 11.500V20M15.800 20h4.400"/>',
    moon: '<path d="M19.500 14.500A8.300 8.300 0 0 1 9.500 4.500a8.300 8.300 0 1 0 10 10z"/>',
    star: '<path d="M11 4c.8 4.500 2.500 6.200 7 7-4.500.8-6.200 2.500-7 7-.8-4.500-2.500-6.200-7-7 4.500-.8 6.200-2.500 7-7zM19 16.500v4M17 18.500h4"/>',
    half: '<circle cx="12" cy="12" r="8.500"/><path d="M12 3.500a8.500 8.500 0 0 1 0 17z" fill="currentColor"/>',
    speed: '<path d="m5 6 6 6-6 6M12.500 6l6 6-6 6"/>',
    zone: '<path d="M4 20.500h16M12 16.500v-3M7 6.500 5.500 4M12 5.500V3M17 6.500 18.500 4M8 13.500a4 4 0 0 1 8 0z"/>',
    power: '<path d="M12 3.500v8"/><path d="M6.500 6.800a8 8 0 1 0 11 0"/>',
    mower: '<path d="M3 15.500v-3a4 4 0 0 1 4-4h7.500c3.500 0 6 2.500 6.500 7z"/><circle cx="7" cy="17" r="2.300"/><circle cx="17" cy="17" r="2.300"/>',
  };
  const aIcon = (k, s = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none">${APPL[k] || APPL.star}</svg>`;
  // Styrke som søjler: n af 4 er fyldt
  const aBars = (n, s = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true" style="flex:none">${[0, 1, 2, 3].map((i) => `<rect x="${3 + i * 4.8}" y="${15.5 - i * 3.6}" width="3.4" height="${4.5 + i * 3.6}" rx="1.2" fill="currentColor" opacity="${i < n ? 1 : 0.28}"/>`).join("")}</svg>`;
  // Ikon i en ring, der viser procent
  const aRing = (icon, pct, col, size = 72) => { const w = size > 60 ? 5 : 4, q = (size - w) / 2, L = 2 * Math.PI * q, p = isNaN(pct) ? 0 : Math.max(0, Math.min(100, pct)); return `<span style="position:relative;display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;flex:none;color:#d3e3dc"><svg width="${size}" height="${size}" style="position:absolute;inset:0;transform:rotate(-90deg)" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${q}" fill="none" stroke="rgba(255,255,255,.10)" stroke-width="${w}"/>${p ? `<circle cx="${size / 2}" cy="${size / 2}" r="${q}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${(L * p) / 100} ${L}"/>` : ""}</svg>${aIcon(icon, Math.round(size * 0.47))}</span>`; };
  const MODEICON = { sweeping: "vacuum", vacuum: "vacuum", mopping: "mop", mop: "mop", sweeping_and_mopping: "both", vac_and_mop: "both", mopping_after_sweeping: "then", vac_followed_by_mop: "then" };
  const I = {
    net: (s) =>
      svg(`<path fill="currentColor" d="M12 4.5c3.6 0 6.9 1.4 9.4 3.7l-1.6 1.7A11.3 11.3 0 0 0 12 6.8c-2.9 0-5.6 1.1-7.8 3.1L2.6 8.2A13.6 13.6 0 0 1 12 4.5zm0 4.6c2.4 0 4.5.9 6.2 2.4l-1.6 1.7A6.7 6.7 0 0 0 12 11.4c-1.7 0-3.3.7-4.6 1.8l-1.6-1.7A9 9 0 0 1 12 9.1zm0 4.6c1.1 0 2.2.4 3 1.2L12 18l-3-3.1c.8-.8 1.9-1.2 3-1.2z"/>`, s),
    house: (s) => // skjold med wifi: tryghed (kameraer) + netværk samlet
      svg(`<path fill="currentColor" fill-rule="evenodd" d="M12 2 4 5.2v6.3c0 4.9 3.4 9.2 8 10.5 4.6-1.3 8-5.6 8-10.5V5.2zM12 13.7a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM8.82 12.02A4.5 4.5 0 0 1 15.18 12.02L14.12 13.08A3 3 0 0 0 9.88 13.08zM6.70 9.90A7.5 7.5 0 0 1 17.30 9.90L16.24 10.96A6 6 0 0 0 7.76 10.96z"/>`, s),
    appl: (s) => // opvaskemaskine: knapper, lågekant og vanddråbe
      svg(`<path fill="currentColor" fill-rule="evenodd" d="M6 2.5h12a2 2 0 0 1 2 2v2.7H4V4.5a2 2 0 0 1 2-2zM7.3 3.8a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2zM10.8 3.8a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2zM4 8.7h16v10.8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM12 10.4c-1.7 2.2-3 3.9-3 5.6a3 3 0 0 0 6 0c0-1.7-1.3-3.4-3-5.6z"/>`, s),
    home: (s) => svg(`<path fill="currentColor" d="M3 11.2 12 3.5l9 7.7V20a1 1 0 0 1-1 1h-5.2v-6.2H9.2V21H4a1 1 0 0 1-1-1z"/>`, s),
    car: (s) =>
      svg(
        `<path fill="currentColor" fill-rule="evenodd" d="M4.6 10.4 6.2 6A2.2 2.2 0 0 1 8.3 4.6h7.4A2.2 2.2 0 0 1 17.8 6l1.6 4.4A2 2 0 0 1 21 12.4V17a1 1 0 0 1-1 1h-1v1.5a1 1 0 0 1-1 1h-1.5a1 1 0 0 1-1-1V18h-7v1.5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V18H4a1 1 0 0 1-1-1v-4.6a2 2 0 0 1 1.6-2zM6.8 10.2h10.4l-1.2-3.4a.8.8 0 0 0-.7-.5H8.7a.8.8 0 0 0-.7.5zM6.5 15.2a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6zm11 0a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6z"/>`,
        s
      ),
    bulb: (s) => svg(`<path fill="currentColor" d="M12 2.5a7 7 0 0 0-4.2 12.6c.7.5 1.2 1.3 1.2 2.2v.7h6v-.7c0-.9.5-1.7 1.2-2.2A7 7 0 0 0 12 2.5zM9 19.5h6v.5a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z"/>`, s),
    thermo: (s) =>
      svg(`<path fill="currentColor" d="M9.5 4.5a2.5 2.5 0 0 1 5 0v8.7a4.6 4.6 0 1 1-5 0z"/>`, s),
    meter: (s) => // måler: strøm, varme, fjernvarme og vand samlet
      svg(`<path fill="currentColor" fill-rule="evenodd" d="M12 3.6A10 10 0 0 0 4.2 19.9c.4.4.9.6 1.4.6h12.8c.5 0 1-.2 1.4-.6A10 10 0 0 0 12 3.6zM12 6.1a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4zM5.9 12.4a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4zM18.1 12.4a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4zM7.7 8.1a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4zM17.3 8.5l-3.3 6.3a2.3 2.3 0 1 1-1.5-1.1z"/>`, s),
    bolt: (s) => svg(`<path fill="currentColor" d="M13.5 2 4.5 13.6h6.2L9.6 22l9.4-12.4h-6.3z"/>`, s),
    cal: (s) =>
      svg(
        `<path fill="currentColor" fill-rule="evenodd" d="M7 2.5a1 1 0 0 1 1 1V4h8v-.5a1 1 0 1 1 2 0V4h.5A2.5 2.5 0 0 1 21 6.5v12a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5v-12A2.5 2.5 0 0 1 5.5 4H6v-.5a1 1 0 0 1 1-1zM5 9v9.5c0 .3.2.5.5.5h13c.3 0 .5-.2.5-.5V9z"/><g fill="currentColor"><rect x="6.5" y="11" width="2.2" height="2.2" rx=".5"/><rect x="10.9" y="11" width="2.2" height="2.2" rx=".5"/><rect x="15.3" y="11" width="2.2" height="2.2" rx=".5"/><rect x="6.5" y="15" width="2.2" height="2.2" rx=".5"/><rect x="10.9" y="15" width="2.2" height="2.2" rx=".5"/></g>`,
        s
      ),
    weather: (s) =>
      svg(
        `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3.2v1.6M5.5 6l1.1 1.1M18.5 6l-1.1 1.1M3.5 12.2h1.6M19 12.2h1.6"/><path d="M7.8 12.2a4.2 4.2 0 0 1 8.4 0"/></g><path fill="currentColor" d="M7.5 21a3.5 3.5 0 0 1-.4-7 4.8 4.8 0 0 1 9.2-.9A3.5 3.5 0 0 1 17 21z"/>`,
        s
      ),
    music: (s) =>
      svg(
        `<circle cx="12" cy="12" r="10" fill="currentColor"/><g fill="none" stroke="#141416" stroke-width="1.9" stroke-linecap="round"><path d="M6.6 9.2c3.8-1.1 7.6-.8 10.9.9"/><path d="M7.2 12.4c3.2-.9 6.3-.6 9 .8"/><path d="M7.8 15.4c2.6-.7 5-.5 7.2.6"/></g>`,
        s
      ),
    serier: (s) => // klaptræ
      svg(`<path fill="currentColor" fill-rule="evenodd" d="M3.400 7.600 18.900 3.500l1 3.700L4.400 11.300zM4 12h16v7a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 19zm6.500 2v4.500l4-2.250z"/>`, s),
    opskrifter: (s) => I.chef(s),
    fest: (s) => // gave med sløjfe
      svg(`<path fill="currentColor" d="M4.500 13h6.500v8H6.500a2 2 0 0 1-2-2zM13 13h6.500v6a2 2 0 0 1-2 2H13zM3 8.500A1.500 1.500 0 0 1 4.500 7H11v4.500H3zM13 7h6.500A1.500 1.500 0 0 1 21 8.500v3h-8z"/><path fill="none" stroke="currentColor" stroke-width="1.900" d="M12 6.800C8.500 6.800 6.800 5.300 7.600 3.700 8.700 1.700 12 3.800 12 6.800zM12 6.800c3.500 0 5.200-1.500 4.400-3.100C15.300 1.700 12 3.800 12 6.800z"/>`, s),
    skriv: (s) => // blyant og papir
      svg(`<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M11 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/><path fill="currentColor" d="M18.600 2.700a1.900 1.900 0 0 1 2.700 2.700l-8.600 8.600-3.700 1 1-3.700z"/>`, s),
    photo: (s) =>
      svg(`<path fill="currentColor" fill-rule="evenodd" d="M5.5 4h13A2.5 2.5 0 0 1 21 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5v-11A2.5 2.5 0 0 1 5.5 4zM8.3 7.2a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8zM5.5 17.3h13.2l-4.6-6.1-3.4 4.2-1.9-2z"/>`, s),
    ball: (s) =>
      svg(
        `<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path fill="currentColor" d="m12 7.6 3.3 2.4-1.3 3.9h-4L8.7 10z"/><g stroke="currentColor" stroke-width="1.6"><path d="M12 7.6V3.4M15.3 10l3.9-1.3M14 13.9l2.4 3.4M10 13.9l-2.4 3.4M8.7 10 4.8 8.7"/></g>`,
        s
      ),
    map: (s) =>
      svg(
        `<path fill="currentColor" d="M3 7.2 8.6 4.8l6.8 2.4 5.6-2.4V17l-5.6 2.4-6.8-2.4L3 19.2zM9.4 6.9v8.4l5.2 1.8V8.7z"/><circle cx="12" cy="10.5" r="0" />`,
        s
      ),
    fan: (s) =>
      svg(
        `<path fill="currentColor" d="M12 10.6c.4-2.7 1.9-6.6 4.6-6.4 2.6.2 2.4 3.3.3 4.7-1.5 1-3.3 1.4-4.9 1.7zm1.4 1.4c2.7.4 6.6 1.9 6.4 4.6-.2 2.6-3.3 2.4-4.7.3-1-1.5-1.4-3.3-1.7-4.9zM12 13.4c-.4 2.7-1.9 6.6-4.6 6.4-2.6-.2-2.4-3.3-.3-4.7 1.5-1 3.3-1.4 4.9-1.7zM10.6 12c-2.7-.4-6.6-1.9-6.4-4.6.2-2.6 3.3-2.4 4.7-.3 1 1.5 1.4 3.3 1.7 4.9z"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/>`,
        s
      ),
    seat: (s) =>
      svg(
        `<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M7 4.5c1.5 0 2 1 2.2 2.2l1 7.3h6.3a1.5 1.5 0 0 1 0 3H9a1.5 1.5 0 0 1-1.5-1.3L6 6.7C5.8 5.4 6 4.5 7 4.5z"/><path d="M9 20h8M14 6.5c.6.8.6 1.7 0 2.5M17 6.5c.6.8.6 1.7 0 2.5"/></g>`,
        s
      ),
    lock: (s) =>
      svg(
        `<path fill="currentColor" fill-rule="evenodd" d="M8 9.5V7.5a4 4 0 1 1 8 0v2h.5A1.5 1.5 0 0 1 18 11v8a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19v-8a1.5 1.5 0 0 1 1.5-1.5zm2 0h4v-2a2 2 0 1 0-4 0zm2 3.5a1.5 1.5 0 0 0-.8 2.8V17h1.6v-1.2A1.5 1.5 0 0 0 12 13z"/>`,
        s
      ),
    unlock: (s) =>
      svg(
        `<path fill="currentColor" fill-rule="evenodd" d="M8 9.5V7.5a4 4 0 0 1 7.8-1.3l-1.9.6A2 2 0 0 0 10 7.5v2h6.5A1.5 1.5 0 0 1 18 11v8a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19v-8a1.5 1.5 0 0 1 1.5-1.5zm4 3.5a1.5 1.5 0 0 0-.8 2.8V17h1.6v-1.2A1.5 1.5 0 0 0 12 13z"/>`,
        s
      ),
    lights: (s) =>
      svg(
        `<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M14 6.5c-3.3 0-5.5 2.4-5.5 5.5s2.2 5.5 5.5 5.5z" fill="currentColor"/><path d="M3.5 8h3M3.5 12h3M3.5 16h3"/></g>`,
        s
      ),
    pin: (s) =>
      svg(`<path fill="currentColor" d="M12 2.5a7 7 0 0 1 7 7c0 5-7 12-7 12s-7-7-7-12a7 7 0 0 1 7-7zm0 4.3a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4z"/>`, s),
    plug: (s) =>
      svg(
        `<path fill="currentColor" d="M6 3h7a2 2 0 0 1 2 2v7h1a2 2 0 0 1 2 2v3.5a1.5 1.5 0 0 0 3 0V9l-2-2 1.4-1.4L23 8.2V17.5a3.5 3.5 0 0 1-7 0V14h-1v7H4V5a2 2 0 0 1 2-2zm4.5 3.5L7 11.5h2.8L8.6 16l3.9-5.5H9.8z"/>`,
        s
      ),
    wheel: (s) =>
      svg(`<g fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.4"/><path d="M3.4 10.5 9.7 11.4M20.6 10.5l-6.3.9M12 14.4V21"/></g>`, s),
    shield: (s) =>
      svg(`<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M12 3l7.5 2.8v5.4c0 4.6-3 8-7.5 9.8-4.5-1.8-7.5-5.2-7.5-9.8V5.8z"/><circle cx="12" cy="11.5" r="2.2" fill="currentColor"/>`, s),
    defrost: (s) =>
      svg(
        `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3.5 9c5.5-4 11.5-4 17 0l-2 6.5h-13z"/><path d="M9 18.5c-.8-1 .8-1.5 0-2.5M12 18.5c-.8-1 .8-1.5 0-2.5M15 18.5c-.8-1 .8-1.5 0-2.5"/></g>`,
        s
      ),
    cart: (s) =>
      svg(
        `<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h2.2l2.2 10.5h10.2L19.5 7H6.3"/></g><circle cx="9" cy="18.8" r="1.5" fill="currentColor"/><circle cx="16.5" cy="18.8" r="1.5" fill="currentColor"/>`,
        s
      ),
    chef: (s) =>
      svg(
        `<path fill="currentColor" d="M12 3.5a4.4 4.4 0 0 1 4.1 2.8 3.9 3.9 0 0 1 1.6 7.5V17H6.3v-3.2A3.9 3.9 0 0 1 7.9 6.3 4.4 4.4 0 0 1 12 3.5zM6.3 18.5h11.4V20a1 1 0 0 1-1 1H7.3a1 1 0 0 1-1-1z"/>`,
        s
      ),
    play: (s) => svg(`<path fill="currentColor" d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.4-6.8a.8.8 0 0 0 0-1.4L9.2 4.5A.8.8 0 0 0 8 5.2z"/>`, s),
    pause: (s) => svg(`<rect x="6.5" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="13.5" y="5" width="4" height="14" rx="1" fill="currentColor"/>`, s),
    prev: (s) => svg(`<path fill="currentColor" d="M6 5h2.2v14H6zM19 5.6v12.8a.7.7 0 0 1-1.1.6L9.3 12.6a.7.7 0 0 1 0-1.2l8.6-6.4a.7.7 0 0 1 1.1.6z"/>`, s),
    next: (s) => svg(`<path fill="currentColor" d="M18 5h-2.2v14H18zM5 5.6v12.8a.7.7 0 0 0 1.1.6l8.6-6.4a.7.7 0 0 0 0-1.2L6.1 5a.7.7 0 0 0-1.1.6z"/>`, s),
    shuffle: (s) =>
      svg(
        `<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 7h3.2c4.5 0 5.3 10 10 10h3.8M3.5 17h3.2c1.8 0 2.8-1.5 3.7-3.3M14.4 10C15.2 8.4 16.2 7 18 7h2.5M18 4l2.8 3L18 10M18 14l2.8 3L18 20"/></g>`,
        s
      ),
    repeat: (s) =>
      svg(
        `<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 11V9.5A2.5 2.5 0 0 1 7 7h12.5M16.5 4l3 3-3 3M19.5 13v1.5A2.5 2.5 0 0 1 17 17H4.5M7.5 20l-3-3 3-3"/></g>`,
        s
      ),
    vol: (s) => svg(`<path fill="currentColor" d="M4 9.5h3.5L12 5.5v13l-4.5-4H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z"/>`, s),
    note: (s) =>
      svg(`<path fill="currentColor" d="M9.5 5.6 18.5 3.5v11.3a2.7 2.7 0 1 1-1.8-2.5V8l-5.4 1.3v7.5a2.7 2.7 0 1 1-1.8-2.5z"/>`, s),
    tv: (s) =>
      svg(`<rect x="3" y="5.5" width="18" height="12" rx="2" fill="#8fc0cb"/><rect x="5" y="7.5" width="14" height="8" rx="1" fill="#a9c6e6"/><rect x="8" y="18.5" width="8" height="1.6" rx=".8" fill="#8fc0cb"/>`, s),
    mail: (s) =>
      svg(`<g fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3.5" y="6" width="17" height="12" rx="2"/><path d="m4 7 8 6 8-6"/></g>`, s),
    arrow: (s, deg = 0) =>
      svg(`<path fill="currentColor" transform="rotate(${deg} 12 12)" d="M12 3 19 20l-7-3.5L5 20z"/>`, s),
    plus: (s) => svg(`<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M12 5v14M5 12h14"/>`, s),
    check: (s) => svg(`<path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="m5 12.5 4.5 4.5L19 7.5"/>`, s),
    logo: (s) =>
      svg(
        `<rect x="1" y="1" width="30" height="30" rx="8" fill="#2a2a2e"/><path d="M8 15.5 16 8.5l8 7v8a1 1 0 0 1-1 1h-4.5v-5h-5v5H9a1 1 0 0 1-1-1z" fill="#8fb3ad"/><circle cx="16" cy="14.6" r="1.6" fill="#2a2a2e"/>`,
        s,
        32
      ),
  };

  // Vejrikoner i "3D"-stil
  let wid = 0;
  const wIcon = (cond, size = 40, night = false, wind = null) => {
    const id = "w" + wid++;
    const sun = `<defs><radialGradient id="${id}s" cx=".4" cy=".35"><stop offset="0" stop-color="#d9cd8a"/><stop offset="1" stop-color="#c9b866"/></radialGradient><linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d9dee6"/></linearGradient><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9aa1ab"/><stop offset="1" stop-color="#6b717a"/></linearGradient></defs>`;
    const sunC = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id}s)"/>`;
    const moonC = (cx, cy, r) =>
      `<path d="M${cx + r * 0.3} ${cy - r}a${r} ${r} 0 1 0 ${r * 0.7} ${r * 1.55}A${r * 0.8} ${r * 0.8} 0 0 1 ${cx + r * 0.3} ${cy - r}z" fill="#9ec9ef"/>`;
    const cloud = (x, y, s, fill) =>
      `<g transform="translate(${x} ${y}) scale(${s})" fill="${fill}"><circle cx="16" cy="20" r="9"/><circle cx="27" cy="15" r="11"/><circle cx="38" cy="21" r="8"/><rect x="8" y="20" width="38" height="9" rx="4.5"/></g>`;
    const back = cloud(14, 4, 0.75, `url(#${id}g)`);
    const front = cloud(2, 12, 1, `url(#${id}c)`);
    const drops = (n = 3, col = "#abd6df") =>
      Array.from({ length: n }, (_, i) => `<path d="M${18 + i * 9} 44l-2 6" stroke="${col}" stroke-width="2.6" stroke-linecap="round"/>`).join("");
    let body;
    switch (cond) {
      case "sunny":
        body = sunC(30, 30, 15);
        break;
      case "clear-night":
        body = moonC(wind == null ? 26 : 22, 30, 15);
        break;
      case "partlycloudy":
        body = (night ? moonC(34, 18, 10) : sunC(36, 19, 11)) + front;
        break;
      case "rainy":
        body = back + front + drops(3);
        break;
      case "pouring":
        body = back + front + drops(4, "#5ea2ea");
        break;
      case "snowy":
        body = back + front + [18, 27, 36].map((x) => `<circle cx="${x}" cy="48" r="2.4" fill="#fff"/>`).join("");
        break;
      case "snowy-rainy":
        body = back + front + `<circle cx="20" cy="48" r="2.4" fill="#fff"/>` + `<path d="M31 44l-2 6" stroke="#abd6df" stroke-width="2.6" stroke-linecap="round"/>`;
        break;
      case "fog":
        body = front + [44, 50].map((y) => `<rect x="10" y="${y}" width="38" height="3" rx="1.5" fill="#c9ced6"/>`).join("");
        break;
      case "lightning":
      case "lightning-rainy":
        body = back + front + `<path d="M30 40l-6 9h5l-3 8 9-11h-5l3-6z" fill="#c9b866"/>`;
        break;
      default:
        body = back + front;
    }
    // Vindhastigheden kan skrives inde i skyen (eller i solen, og ved månen om natten)
    if (wind != null && !isNaN(wind)) {
      const moon = cond === "clear-night";
      const x = moon ? 43 : cond === "sunny" ? 30 : 29;
      body += `<g text-anchor="middle" fill="${moon ? "#e8eeec" : "#1d2b28"}"><text x="${x}" y="30.5" font-size="13.5" font-weight="700">${Math.round(wind)}</text><text x="${x}" y="38.7" font-size="8" font-weight="600">m/s</text></g>`;
    }
    return `<svg width="${size}" height="${size}" viewBox="0 0 60 60">${sun}${body}</svg>`;
  };

  // Hvid Tesla Model Y set skråt forfra (egen tegning i skærmens farver, ingen eksterne billeder)
  const carSvg = () => `
  <svg viewBox="6 28 392 200" width="100%" height="100%">
  <defs>
    <linearGradient id="ty-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#eef1f0"/><stop offset=".75" stop-color="#cfd6d4"/><stop offset="1" stop-color="#93a3a0"/></linearGradient>
    <linearGradient id="ty-sd" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f4f6f5"/><stop offset=".5" stop-color="#dde3e1"/><stop offset="1" stop-color="#b4c0be"/></linearGradient>
    <linearGradient id="ty-hd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e4e9e8"/></linearGradient>
    <linearGradient id="ty-fc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7f8f8"/><stop offset=".6" stop-color="#dfe5e4"/><stop offset="1" stop-color="#a8b6b3"/></linearGradient>
    <linearGradient id="ty-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3c5250"/><stop offset=".45" stop-color="#1a2425"/><stop offset="1" stop-color="#0c1112"/></linearGradient>
    <linearGradient id="ty-gl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#abd6df" stop-opacity="0"/><stop offset=".5" stop-color="#abd6df" stop-opacity=".22"/><stop offset="1" stop-color="#abd6df" stop-opacity="0"/></linearGradient>
    <linearGradient id="ty-rm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6a7476"/><stop offset=".55" stop-color="#3a4244"/><stop offset="1" stop-color="#1e2325"/></linearGradient>
    <radialGradient id="ty-s" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".8"/><stop offset=".65" stop-color="#000" stop-opacity=".3"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <g id="ty-w">
      <circle r="40" fill="#111415"/>
      <circle r="37.5" fill="none" stroke="#24292b" stroke-width="2"/>
      <circle r="30" fill="url(#ty-rm)"/>
      <g fill="#181c1e"><g transform="rotate(0.0)"><path d="M-2.5-8C3-14 7-21 6-28.5L1.5-29C2.5-22 0-15-6-9Z"/></g><g transform="rotate(25.7)"><path d="M-2.5-8C3-14 7-21 6-28.5L1.5-29C2.5-22 0-15-6-9Z"/></g><g transform="rotate(51.4)"><path d="M-2.5-8C3-14 7-21 6-28.5L1.5-29C2.5-22 0-15-6-9Z"/></g><g transform="rotate(77.1)"><path d="M-2.5-8C3-14 7-21 6-28.5L1.5-29C2.5-22 0-15-6-9Z"/></g><g transform="rotate(102.9)"><path d="M-2.5-8C3-14 7-21 6-28.5L1.5-29C2.5-22 0-15-6-9Z"/></g><g transform="rotate(128.6)"><path d="M-2.5-8C3-14 7-21 6-28.5L1.5-29C2.5-22 0-15-6-9Z"/></g><g transform="rotate(154.3)"><path d="M-2.5-8C3-14 7-21 6-28.5L1.5-29C2.5-22 0-15-6-9Z"/></g><g transform="rotate(180.0)"><path d="M-2.5-8C3-14 7-21 6-28.5L1.5-29C2.5-22 0-15-6-9Z"/></g><g transform="rotate(205.7)"><path d="M-2.5-8C3-14 7-21 6-28.5L1.5-29C2.5-22 0-15-6-9Z"/></g><g transform="rotate(231.4)"><path d="M-2.5-8C3-14 7-21 6-28.5L1.5-29C2.5-22 0-15-6-9Z"/></g><g transform="rotate(257.1)"><path d="M-2.5-8C3-14 7-21 6-28.5L1.5-29C2.5-22 0-15-6-9Z"/></g><g transform="rotate(282.9)"><path d="M-2.5-8C3-14 7-21 6-28.5L1.5-29C2.5-22 0-15-6-9Z"/></g><g transform="rotate(308.6)"><path d="M-2.5-8C3-14 7-21 6-28.5L1.5-29C2.5-22 0-15-6-9Z"/></g><g transform="rotate(334.3)"><path d="M-2.5-8C3-14 7-21 6-28.5L1.5-29C2.5-22 0-15-6-9Z"/></g></g>
      <circle r="29.5" fill="none" stroke="#7b8688" stroke-width="1" opacity=".6"/>
      <circle r="7" fill="#262b2d" stroke="#8a9496" stroke-width="1"/>
    </g>
  </defs>
  <ellipse cx="200" cy="216" rx="196" ry="16" fill="url(#ty-s)"/>
  <!-- fjerne hjul -->
  <ellipse cx="58" cy="200" rx="22" ry="14" fill="#0d1011"/>
  <ellipse cx="370" cy="160" rx="16" ry="34" fill="#0d1011"/>
  <!-- karrosseri -->
  <path d="M20 196C12 182 10 162 12 148 14 132 20 118 34 108 50 96 72 88 96 84L150 40C190 34 240 32 268 34 300 38 330 48 346 60 360 72 376 84 388 98 396 110 396 150 392 176L386 186 260 202C240 207 226 210 210 212L40 207C30 205 24 201 20 196Z" fill="url(#ty-b)"/>
  <!-- side -->
  <path d="M246 92 262 94 350 80 388 98C396 110 396 150 392 176L386 186 260 202 252 160C250 130 248 110 246 92Z" fill="url(#ty-sd)"/>
  <!-- motorhjelm -->
  <path d="M96 84 248 92C236 100 224 106 214 112 190 126 170 132 152 134 112 136 70 126 36 108 50 96 72 88 96 84Z" fill="url(#ty-hd)"/>
  <path d="M60 104C100 112 150 116 200 110" stroke="#c9d2d0" stroke-width="1" fill="none" opacity=".8"/>
  <!-- front/kofanger -->
  <path d="M34 108C70 126 112 136 152 134 170 132 190 126 214 112 220 130 220 150 214 166 206 182 196 196 186 206L40 207C30 205 24 201 20 196 12 182 10 162 12 148 14 132 20 118 34 108Z" fill="url(#ty-fc)"/>
  <path d="M14 152C40 168 120 178 214 160" stroke="#fff" stroke-width="2.2" fill="none" opacity=".75"/>
  <path d="M18 172C60 184 130 188 200 180" stroke="#aebbb9" stroke-width="1" fill="none" opacity=".7"/>
  <!-- glas: forrude, glastag, sideruder -->
  <path d="M96 84 152 42C190 36 238 34 266 36L248 92Z" fill="url(#ty-g)"/>
  <path d="M266 36C298 40 326 50 344 62L348 80 262 93Z" fill="url(#ty-g)"/>
  <path d="M110 80 158 46 196 44 150 84Z" fill="url(#ty-gl)"/>
  <path d="M276 46 300 50 296 88 270 90Z" fill="#abd6df" opacity=".08"/>
  <path d="M96 84 152 42" stroke="#f4f6f5" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M248 92 267 36" stroke="#f4f6f5" stroke-width="4" stroke-linecap="round"/>
  <path d="M302 42 304 88" stroke="#0b1011" stroke-width="3"/>
  <path d="M152 41C200 34 246 32 268 34 300 38 330 48 346 60" stroke="#abd6df" stroke-width="1.2" fill="none" opacity=".55"/>
  <!-- spejl -->
  <path d="M272 82C276 76 292 76 300 80 302 86 298 92 290 94L274 94C270 90 270 86 272 82Z" fill="#eef1f0"/>
  <path d="M274 93H292L288 97H276Z" fill="#141a1b"/>
  <!-- dørfuger, håndtag, karakterlinje -->
  <path d="M268 100C270 130 270 160 268 196M322 94C324 124 324 156 322 192" stroke="#9aa8a6" stroke-width="1" fill="none"/>
  <path d="M300 106h12M348 100h12" stroke="#7e8d8a" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M216 112C260 104 320 96 388 98" stroke="#fff" stroke-width="2" fill="none" opacity=".8"/>
  <path d="M252 140C300 132 350 128 392 130" stroke="#9fb0ad" stroke-width="1" fill="none" opacity=".6"/>
  <!-- sorte hjulkasser og skørt -->
  <path d="M204 206C204 152 220 122 244 122 268 122 282 152 282 200Z" fill="#0a0c0d"/>
  <path d="M352 190C352 140 360 118 372 118 384 118 392 140 392 180Z" fill="#0a0c0d"/>
  <path d="M282 196 352 188 352 194 282 202Z" fill="#1d2223"/>
  <!-- forlygter -->
  <path d="M144 140C170 138 196 128 218 110L214 124C198 138 176 147 150 148Z" fill="#141b1d"/>
  <path d="M176 140C190 136 202 128 212 120L210 128C200 135 190 140 180 143Z" fill="#3a4648"/>
  <path d="M160 140C180 137 198 128 212 117" stroke="#eaf7f9" stroke-width="1.6" fill="none" stroke-linecap="round"/>
  <path d="M16 130C20 118 30 110 42 105L42 115C32 120 26 127 21 135Z" fill="#141b1d"/>
  <path d="M22 126C26 118 32 113 38 110" stroke="#eaf7f9" stroke-width="1.3" fill="none" stroke-linecap="round"/>
  <path d="M20 196C12 182 10 162 12 148 14 132 20 118 34 108L40 114C28 130 24 160 30 198Z" fill="#93a3a0" opacity=".45"/>
  <path d="M196 120C210 140 212 170 192 204L186 206C200 176 204 148 196 120Z" fill="#93a3a0" opacity=".35"/>
  <path d="M24 200C80 206 140 208 190 206" stroke="#6f7e7b" stroke-width="1.5" fill="none" opacity=".8"/>
  <!-- T-logo -->
  <path d="M86 118c4-1 8-1 12 0M92 118v6" stroke="#5f6d6b" stroke-width="1.4" stroke-linecap="round" fill="none"/>
  <!-- nederste luftindtag + tågelygter -->
  <path d="M32 182C70 184 120 186 168 184L160 196C120 198 76 198 40 196Z" fill="#161b1c"/>
  <path d="M42 190H158" stroke="#2c3334" stroke-width="1" stroke-dasharray="2 2"/>
  <path d="M168 168 196 164" stroke="#c9b866" stroke-width="1.6" stroke-linecap="round" opacity=".45"/>
  <path d="M14 170 22 172" stroke="#c9b866" stroke-width="1.4" stroke-linecap="round" opacity=".4"/>
  <!-- hjul -->
  <g transform="translate(243 176) scale(.68 1.05)"><use href="#ty-w"/></g>
  <path d="M228 184C226 176 228 168 232 164" stroke="#885359" stroke-width="3" stroke-linecap="round" fill="none" opacity=".8"/>
  <g transform="translate(372 160) scale(.42 .86)"><use href="#ty-w"/></g>
</svg>`;
  // WiZ-stemninger (som "Quick actions" i WiZ-appen). Kan overskrives med lights.moods i config.
  const MOODS = [
    { id: "on", name: "All ON", pct: 100, k: 4000 },
    { id: "off", name: "All OFF", off: true },
    { id: "merehygge", name: "Mere hygge", pct: 60, k: 2700 },
    { id: "hygge30", name: "Hygge 30%", pct: 30, k: 2200 },
    { id: "kaffe", name: "Kaffe stemning", pct: 80, k: 3000 },
  ];
  // Fælles lysstyring: hurtigfarver som [navn, farvetone 0-360, farvestyrke 0-100]
  const LCOLORS = [["Rød", 0, 100], ["Orange", 28, 95], ["Gul", 48, 85], ["Grøn", 130, 85], ["Turkis", 178, 80], ["Blå", 225, 90], ["Lilla", 275, 80], ["Pink", 325, 70]];
  const COLOR_MODES = ["hs", "xy", "rgb", "rgbw", "rgbww"];
  const hsCss = (h, s) => `hsl(${Math.round(h)},100%,${Math.round(100 - s / 2)}%)`;
  const WDAYS = [["mon", "Ma"], ["tue", "Ti"], ["wed", "On"], ["thu", "To"], ["fri", "Fr"], ["sat", "Lø"], ["sun", "Sø"]];
  const moodGlow = (m) => (m.off ? "#5a5a60" : m.k <= 2400 ? "#e9b464" : m.k <= 3000 ? "#efcd86" : "#f3ead2");
  const DK_COMP = { "Spanish LALIGA": "La Liga", "Spanish Copa del Rey": "Copa del Rey", "Spanish Supercopa": "Supercopa", "English Premier League": "Premier League", "Danish Superliga": "Superligaen", "English Premier League": "Premier League", "UEFA Champions League": "Champions League", "UEFA Europa League": "Europa League", "UEFA Conference League": "Conference League", "English FA Cup": "FA Cup", "English Carabao Cup": "Liga Cup", "Danish Cup": "Pokalturneringen", "UEFA Nations League": "Nations League", "UEFA European Championship Qualifying": "EM-kvalifikation", "FIFA World Cup Qualifying - UEFA": "VM-kvalifikation", "International Friendly": "Landskamp", "Club Friendly": "Træningskamp", "Danish Mens Handball League": "HTH Go Ligaen", "EHF Champions League": "Champions League" };
  const DK_TEAM = { Denmark: "Danmark", "F.C. København": "FC København", "Bosnia-Herzegovina": "Bosnien", Portugal: "Portugal", Norway: "Norge", Sweden: "Sverige", Germany: "Tyskland", England: "England", Spain: "Spanien", France: "Frankrig", Italy: "Italien", Netherlands: "Holland", Scotland: "Skotland", Slovenia: "Slovenien" };
  const FLAG = { Danmark: "🇩🇰", USA: "🇺🇸", Angola: "🇦🇴", Slovenien: "🇸🇮", Serbien: "🇷🇸", Uruguay: "🇺🇾", Italien: "🇮🇹", "Saudi-Arabien": "🇸🇦", Tunesien: "🇹🇳", Egypten: "🇪🇬", "Kap Verde": "🇨🇻", Grækenland: "🇬🇷", Tyrkiet: "🇹🇷", Færøerne: "🇫🇴", Algeriet: "🇩🇿", Argentina: "🇦🇷", Brasilien: "🇧🇷", Kroatien: "🇭🇷", Chile: "🇨🇱", Polen: "🇵🇱", Kuwait: "🇰🇼", Qatar: "🇶🇦", Nordmakedonien: "🇲🇰", Japan: "🇯🇵", Island: "🇮🇸", Bahrain: "🇧🇭", Norge: "🇳🇴", Sverige: "🇸🇪", Tyskland: "🇩🇪", Frankrig: "🇫🇷", Spanien: "🇪🇸", Bosnien: "🇧🇦", Portugal: "🇵🇹" };
  const shortTeam = (n) => String(n || "").replace(/ Håndbold$| Handball$| HK$/, "").replace(/^Aalborg$/, "Aalborg");
  const dartName = (n) => String(n || "").replace(/^Paddy Power World Darts Championship/, "VM i dart").replace(/^BetMGM Premier League Night/, "Premier League Darts, aften").replace(/^Winmau World Masters/, "World Masters").replace(/Round (\d)/, "runde $1").replace(/ ?Day (\d+)/, ", dag $1").replace(/Quarter[- ]Finals?/i, "kvartfinaler").replace(/Semi[- ]Finals?/i, "semifinaler").replace(/\bFinal\b/, "finale").replace(/\s+/g, " ").replace(/^([^,]*[a-z]), (dag \d+)$/, (m, n, d) => (/runde/.test(n) ? m : `${n} ${d}`)).replace(/ (runde|dag|kvartfinaler|semifinaler|finale)/, " · $1");
  // Rækkerne i Wikipedias programtabeller: kampnr. | runde | spiller 1 | stilling | spiller 2 | sæt …
  const parseDartTable = (html) => {
    const out = {};
    const doc = new DOMParser().parseFromString(html, "text/html");
    doc.querySelectorAll("sup, style, .reference").forEach((x) => x.remove());
    const txt = (c) => (c?.textContent || "").replace(/\s+/g, " ").trim();
    const player = (c) => txt(c).replace(/\s*[([][^)\]]*[)\]]/g, "").replace(/\s+\d+(\.\d+)?$/, "").replace(/^['"’\s]+/, "").trim();
    for (const tr of doc.querySelectorAll("table.wikitable tr")) {
      const c = [...tr.children];
      const no = parseInt(txt(c[0]), 10);
      if (c.length < 4 || !/^\d{1,3}$/.test(txt(c[0])) || no > 127) continue;
      const ok = (n) => /^\p{L}.*\s\p{L}/u.test(n) && !/winner|match|tbd|tbc/i.test(n);
      const i = ok(player(c[1])) ? 1 : 2; // runden står kun i sessionens første række (rowspan)
      const a = player(c[i]), b = player(c[i + 2]);
      if (ok(a) && ok(b)) out[no] = [a, b, /\d\s*[–-]\s*\d/.test(txt(c[i + 1]))];
    }
    return out;
  };
  const F1_DK = { "Saudi Arabian": "Saudi-Arabien", Australian: "Australien", Japanese: "Japan", Chinese: "Kina", Canadian: "Canada", Portuguese: "Portugal", British: "Storbritannien", Austrian: "Østrig", Belgian: "Belgien", Hungarian: "Ungarn", Dutch: "Holland", Italian: "Italien", Spanish: "Spanien", Azerbaijan: "Aserbajdsjan", Turkish: "Tyrkiet", "United States": "USA", Mexican: "Mexico", Brazilian: "Brasilien" };
  const CAR_LOCAL = "/local/familieskaerm/tesla.svg";
  // ---------------------------------------------------------------------------
  // Styling
  // ---------------------------------------------------------------------------
  const CSS = `
  :host { all: initial; display:block; position:fixed; inset:0; background:#0e0e0f; z-index:0;
    font-family: Poppins, Inter, "Segoe UI", system-ui, sans-serif; color:#f4f4f5; -webkit-font-smoothing:antialiased; }
  * { box-sizing:border-box; }
  button { font:inherit; color:inherit; border:0; background:none; cursor:pointer; padding:0; -webkit-tap-highlight-color: transparent; }
  .stage { position:absolute; left:0; top:0; width:1280px; height:776px; transform-origin:0 0; }
  :host { --card:#1a2120; --card2:#1b2523; --line:#2c3735; --muted:#a9b3b0;
    /* Den grønne baggrund i alle bokse på alle faner */
    --cardbg:radial-gradient(circle at 62% 40%,#2c3d39 0,#202c29 40%,#141615 100%); --muted2:#6b6b70; --accent:#8fb3ad; --accent2:#6d8883;
    --yellow:#c9b866; --green:#8db596; --red:#b9737b; --blue:#abd6df; --amber:#c9b866; }

  header { position:absolute; left:20px; right:20px; top:18px; height:50px; display:flex; align-items:center; }
  .brand { display:flex; align-items:center; gap:12px; flex:none; white-space:nowrap; }
  .brand > * { flex:none; }
  .subs { display:flex; gap:4px; margin-left:8px; background:#1a2120; border:1px solid #2e3b38; border-radius:12px; padding:3px; }
  .subs button { height:28px; padding:0 11px; border-radius:9px; font-size:13px; font-weight:600; color:#9a9aa0; }
  .subs button.on { background:#2b3d39; color:#eee; }
  .brand img { width:40px; height:40px; border-radius:10px; object-fit:cover; }
  .brand small { display:block; font-size:13px; color:#b9b9be; line-height:1.1; }
  .brand b { display:block; font-size:21px; font-weight:700; line-height:1.15; letter-spacing:-.2px; }
  nav { flex:1; display:flex; justify-content:center; gap:4px; }
  nav button { width:34px; height:44px; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#9cc3bd; position:relative; }
  nav button.on::after { content:""; position:absolute; bottom:0; width:24px; height:3px; border-radius:2px; background:#f2f2f2; }
  .clock { width:200px; flex:none; text-align:right; }
  .clock b { display:block; font-size:25px; font-weight:700; letter-spacing:-.3px; line-height:1.05; }
  .clock small { font-size:13px; color:#b9b9be; }

  main { position:absolute; left:16px; right:16px; top:80px; bottom:48px; }
  .card { background:var(--cardbg); border:1px solid #2e3b38; border-radius:16px; padding:18px; position:absolute; overflow:hidden; }
  .seasonbg { position:absolute; left:16px; right:16px; top:80px; height:672px; border-radius:18px; overflow:hidden; background:#212525; }
  .seasonbg > * { position:absolute; inset:0; width:100%; height:100%; }
  .seasonbg img { object-fit:cover; object-position:50% 100%; }
  .seasonbg .night { background:linear-gradient(180deg, rgba(8,16,46,.62) 0, rgba(8,16,46,.42) 60%, rgba(8,16,46,.14) 100%); }
  .seasonbg .gold { background:radial-gradient(120% 90% at 50% 0, rgba(166,152,79,.22), rgba(0,0,0,.5) 70%, rgba(0,0,0,.1) 100%); }
  .seasonbg.dim::after { content:""; position:absolute; inset:0; background:rgba(18,22,23,.62); }
  .calanim { pointer-events:none; overflow:hidden; }
  .calanim i { position:absolute; display:block; will-change:transform; }
  .calanim .fall { top:-24px; animation:fsFall linear infinite; }
  .calanim .fall > i { position:static; animation:fsSway ease-in-out infinite alternate; }
  .calanim .flake { border-radius:50%; background:#fff; }
  .calanim .rain { top:-40px; width:1.5px; height:26px; background:linear-gradient(rgba(190,215,225,0), rgba(190,215,225,.55)); animation:fsRain linear infinite; }
  .calanim .fly { left:0; top:0; animation:fsFly 46s linear infinite; }
  .calanim .fly.b { animation-name:fsFlyB; animation-duration:58s; }
  .calanim .hum { position:static; animation:fsHum .9s ease-in-out infinite alternate; }
  .calanim .fly.b .hum { animation-duration:1.6s; }
  .calanim .wing { transform-box:fill-box; transform-origin:50% 100%; animation:fsWing .09s linear infinite alternate; }
  .calanim .flap { transform-box:fill-box; transform-origin:0 50%; animation:fsFlap .32s ease-in-out infinite alternate; }
  .calanim .flap.l { transform-origin:100% 50%; }
  .calanim .glow { width:6px; height:6px; border-radius:50%; background:#ffe58a; box-shadow:0 0 10px 4px rgba(255,220,110,.45); animation:fsGlow ease-in-out infinite; }
  .seasonbg.still .calanim * { animation-play-state:paused; }
  @keyframes fsFall { to { transform:translateY(720px); } }
  @keyframes fsSway { from { transform:translateX(-16px) rotate(-35deg); } to { transform:translateX(16px) rotate(50deg); } }
  @keyframes fsRain { to { transform:translate(-26px,740px); } }
  @keyframes fsHum { from { transform:translateY(-6px) rotate(-5deg); } to { transform:translateY(6px) rotate(5deg); } }
  @keyframes fsWing { to { transform:scaleY(.45); } }
  @keyframes fsFlap { to { transform:scaleX(.25); } }
  @keyframes fsGlow { 0%,100% { opacity:0; transform:translate(0,0); } 40% { opacity:.95; } 60% { opacity:.3; } 80% { opacity:.9; transform:translate(26px,-30px); } }
  @keyframes fsFly { 0% { transform:translate(-50px,560px); } 12% { transform:translate(230px,490px); } 20% { transform:translate(330px,580px); } 34% { transform:translate(640px,520px); } 44% { transform:translate(800px,590px); } 60% { transform:translate(1290px,440px); } 60.01% { transform:translate(1290px,440px) scaleX(-1); } 74% { transform:translate(900px,330px) scaleX(-1); } 100% { transform:translate(-60px,420px) scaleX(-1); } }
  @keyframes fsFlyB { 0% { transform:translate(1290px,520px); } 16% { transform:translate(1020px,430px); } 30% { transform:translate(860px,560px); } 48% { transform:translate(560px,470px); } 64% { transform:translate(400px,590px); } 82% { transform:translate(150px,500px); } 100% { transform:translate(-60px,380px); } }
  @media (prefers-reduced-motion:reduce) { .calanim { display:none; } }
  main.season .btn { white-space:nowrap; flex:none; }
  main.season .card { height:672px !important; background:transparent; border-color:rgba(255,255,255,.12); }
  main.season .card.plan { padding:14px 28px; }
  main.season .btn:not(.on):not(.newev) { background:#1a1f20; }
  main.season .card.plan .newev svg { color:#16140c; }
  .daychip { display:flex; align-items:center; gap:7px; padding:0 7px 0 0; border-radius:7px; background:rgba(22,26,27,.82); min-width:0; }
  .pcell:hover::after, .pcell:active::after { content:"+"; position:absolute; right:10px; top:0; color:#e9e3cf; opacity:.7; font-size:16px; }
  main.season .card .muted, main.season .card .caltitle span { color:#dcd8c8 !important; }
  main.season .card .caltitle { font-weight:700; letter-spacing:-.3px; text-shadow:0 1px 8px rgba(0,0,0,.5); white-space:nowrap; }
  .evchip { display:block; flex:0 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; background:rgba(22,26,27,.88); border-left:3px solid; border-radius:7px; padding:0 9px 0 7px; color:#f6f4ec; font-weight:600; font-size:14.5px; }
  .evchip.two { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; white-space:normal; overflow-wrap:anywhere; font-size:13px; line-height:15.5px !important; padding-top:1px; padding-bottom:1px; }
  .evchip.two.small { font-size:11px; line-height:11px !important; padding-top:0; padding-bottom:0; }
  .holi { font-size:11.5px; color:#e9c3ce; white-space:nowrap; overflow:hidden; min-width:0; }
  .evchip.two.three { -webkit-line-clamp:3; font-size:11px; line-height:11px !important; padding-top:0; padding-bottom:0; }
  .holi.two { font-size:9.5px; letter-spacing:-.35px; line-height:10.5px; white-space:normal; }
  .evchip.vac { background:rgba(84,75,38,.95); color:#f3ebc4; }
  .evchip.vacf { background:rgba(45,70,65,.95); color:#d9ebe6; }
  form.dialog:not(.isvac) .vaconly, form.dialog.isvac .aptonly { display:none !important; }
  /* Rolig kalender: samme mørke teal, neutrale knapper og dæmpede farver som resten af skærmen */
  .seasonbg.calm { isolation:isolate; }
  .seasonbg.calm img { filter:saturate(.6) brightness(.95); }
  .seasonbg.calm .calanim { opacity:.45; filter:saturate(.4); }
  .seasonbg.calm::before { content:""; position:absolute; inset:0; z-index:1; background:radial-gradient(90% 110% at 60% 40%, rgba(52,82,76,.5), rgba(30,42,40,.3) 75%); }
  main.calm .card { filter:saturate(.72); }
  main.calm .calbtn { background:#1a1f20 !important; border:1px solid #333338 !important; border-radius:12px !important; color:#f6f4ec !important; font-weight:600 !important; }
  main.calm .card.plan .newev { background:#2b3d39 !important; border-color:#45605a !important; color:#f6f4ec !important; }
  main.calm .card.plan .newev svg { color:#f6f4ec; }
  main.calm .pcol { color:#dcd8c8 !important; font-size:13px !important; letter-spacing:1px !important; }
  main.calm .pcol::before { content:""; display:inline-block; width:8px; height:8px; border-radius:50%; background:var(--c); margin-right:7px; vertical-align:1px; }
  main.calm .plr.holy { background:rgba(255,255,255,.04) !important; }
  main.calm .plr.today { background:rgba(109,136,131,.24) !important; }
  main.calm .plr.red .daychip > span:not(.holi) { color:#c9a3a8 !important; }
  main.calm .evchip { border-left-width:3px; background:rgba(22,28,28,.86); }
  main.calm .evchip.vac, main.calm .evchip.vacf, main.calm .evchip.meet { color:#f6f4ec; background:rgba(38,50,48,.92); }
  main.calm .evchip.imp { background:rgba(74,50,54,.9); }
  .evchip.meet { background:rgba(46,74,84,.94); color:#d9eef4; }
  .evchip.imp { background:rgba(108,58,66,.92); }
  .lbl { font-size:11.5px; font-weight:600; letter-spacing:2.2px; color:#a7a7ad; text-transform:uppercase; }
  .lbl.accent { color:var(--accent); }
  .row { display:flex; align-items:center; }
  .between { display:flex; justify-content:space-between; align-items:center; }
  .muted { color:var(--muted); }
  .pill { font-size:13px; padding:5px 11px; border-radius:999px; background:var(--card2); color:#d6d6db; font-weight:500; white-space:nowrap; }
  .pill.outline { background:#232a30; border:1px solid #4a5560; color:#cfd8e0; }
  .pill.yellow { background:#c9b866; color:#2a2410; font-weight:600; }
  .pill.warn { background:#3a2e1b; color:#c9b866; font-weight:600; }
  .pill.accent { background:#26332f; color:#dedcc3; font-weight:600; }
  .tile { background:rgba(10,14,13,.38); border-radius:12px; padding:12px 14px; }
  .hh .tile { padding:8px 14px; } .hh .tile .v { font-size:18px; margin:0; }
  .tile .k { font-size:13px; color:#a7a7ad; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .tile .v { font-size:19px; font-weight:700; margin-top:2px; white-space:nowrap; }
  .tile .v small { font-size:13px; color:#a7a7ad; font-weight:500; }
  .btn { background:var(--card2); border:1px solid #333338; border-radius:12px; height:42px; display:flex; align-items:center; justify-content:center; gap:8px; font-weight:600; font-size:14px; }
  .btn svg { color:var(--accent); }
  .btn.on { background:#2b3d39; border-color:#45605a; }
  /* Handlingsfarver: grøn = op/høj/tænd · gul = lav · rød = ned/fra/sluk */
  .c-up { background:rgba(139,159,150,.20) !important; border-color:#8b9f96 !important; color:#d3e3dc !important; }
  .c-low { background:rgba(183,174,102,.18) !important; border-color:#b7ae66 !important; color:#e8dfa6 !important; }
  .c-down { background:rgba(154,103,108,.22) !important; border-color:#9a676c !important; color:#e6bcc0 !important; }
  .c-up svg { color:#b9d0c6 !important; } .c-low svg { color:#e0d48a !important; } .c-down svg { color:#e0a9ae !important; }
  .c-up.sel { background:#8b9f96 !important; color:#101412 !important; } .c-up.sel svg { color:#101412 !important; }
  .c-low.sel { background:#b7ae66 !important; color:#14120a !important; }
  .c-down.sel { background:#9a676c !important; color:#fff !important; }
  .c-dim { opacity:.55; }
  .btn:active { transform:scale(.97); }
  .lrange { -webkit-appearance:none; appearance:none; display:block; width:100%; height:28px; margin:4px 0 0; padding:0; border:0; border-radius:14px; background:var(--tr); outline:none; cursor:pointer; touch-action:none; }
  .lrange::-webkit-slider-thumb { -webkit-appearance:none; width:28px; height:28px; border-radius:50%; background:#fff; border:5px solid #1b2523; box-shadow:0 0 0 1.5px #fff; }
  .lrange::-moz-range-thumb { width:18px; height:18px; border-radius:50%; background:#fff; border:5px solid #1b2523; box-shadow:0 0 0 1.5px #fff; }
  .lseg { display:flex; gap:4px; padding:4px; border-radius:12px; background:rgba(10,14,13,.38); }
  .lseg button { flex:1; height:34px; border-radius:9px; font-size:13px; font-weight:600; color:#a7a7ad; }
  .lseg button.on { background:#45605a; color:#fff; }
  .big { font-weight:700; letter-spacing:-1px; }
  .sep { border-top:1px solid var(--line); }
  .ellipsis { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .bar { height:8px; border-radius:4px; background:#36423f; overflow:hidden; }
  .bar > i { display:block; height:100%; background:linear-gradient(90deg,#6d8883,#a9c9c3); border-radius:4px; }

  /* overlay */
  .overlay { position:absolute; inset:0; background:rgba(0,0,0,.6); display:flex; align-items:center; justify-content:center; z-index:20; }
  .dialog { width:520px; background:var(--cardbg); border:1px solid #2e3b38; border-radius:18px; padding:22px; }
  .dialog h3 { margin:0 0 14px; font-size:20px; }
  .dialog input, .dialog select { width:100%; height:44px; border-radius:10px; border:1px solid #3a3a3f; background:var(--card2); color:#fff; padding:0 12px; font:inherit; font-size:15px; margin-bottom:10px; }
  .dialog .row { gap:10px; }
  .dialog input[data-ch=hptime]::-webkit-calendar-picker-indicator { position:absolute; inset:0; width:100%; height:100%; opacity:0; }
  .dialog input[data-ch=hptime] { position:relative; }
  .mcell > * { flex:none; }
  form.dialog:has([name=allday]:checked) .times { display:none; }
  .dialog input:checked + .who { background:color-mix(in srgb, var(--c) 30%, transparent); }
  .ib { flex:1; min-width:0; height:62px; padding:0 2px; flex-direction:column; gap:4px; font-size:11.5px; line-height:1.1; color:#cfd8d4; }
  .ib span { max-width:100%; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .ib.on { background:var(--accent); border-color:var(--accent); color:#fff; } .ib.on svg { color:#fff; }
  .ib.xl { height:66px; font-size:12.5px; } .ib.dim { opacity:.4; pointer-events:none; }
  .ichip { display:flex; align-items:center; gap:10px; background:rgba(10,14,13,.38); border-radius:12px; padding:0 12px; height:46px; min-width:0; color:var(--accent); }
  .ichip b { display:block; color:#fff; font-size:15px; line-height:1.2; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } .ichip small { display:block; color:#a7a7ad; font-size:11px; line-height:1.2; }
  .primary { background:var(--accent); color:#fff; border-color:var(--accent); }
  .primary svg { color:#fff; }

  /* screensaver */
  .saver { position:absolute; inset:0; background:#000; z-index:30; }
  .saver .blk { position:absolute; transition: left 2s ease, top 2s ease; }
  .saver .t { font-size:140px; font-weight:700; letter-spacing:-5px; line-height:1; }
  .saver .d { font-size:26px; color:#bbb; margin-top:6px; }
  .saver .info { display:flex; gap:28px; margin-top:26px; font-size:20px; color:#ddd; align-items:center; }
  .toast { position:absolute; left:50%; bottom:14px; transform:translateX(-50%); background:#26332f; color:#c9b866; padding:8px 14px; border-radius:10px; font-size:13px; z-index:40; }
  `;

  // ---------------------------------------------------------------------------
  // Panelet
  // ---------------------------------------------------------------------------
  class FamilieSkaerm extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" });
      this.cfg = DEFAULTS;
      this.page = (location.hash || "").replace("#", "") || "home";
      if (!ALLPAGES.find((p) => p[0] === this.page)) this.page = "home";
      this.data = { daily: [], hourly: [], events: [], todo: [], browse: {}, elHist: null, roomHist: {}, fixtures: {}, sugg: null, suggQ: "" };
      this.ui = { room: null, calMonth: startOfDay(new Date()), calDay: startOfDay(new Date()), ballTab: "next", dialog: null, calView: null, calHide: [] };
      try { if (globalThis.FSJukebox && localStorage.getItem("fs_musik_visning") === "juke") this.ui.sub = { music: "juke" }; } catch (e) {}
      this.lastTouch = Date.now();
      this.saver = false;
      // Hvis HA satte panel/hass før elementet blev defineret (fx via loader.js), så hent dem ind
      for (const k of ["panel", "narrow", "route", "hass"]) {
        if (Object.prototype.hasOwnProperty.call(this, k)) {
          const val = this[k];
          delete this[k];
          if (k === "panel" || k === "hass") queueMicrotask(() => (this[k] = val));
        }
      }
    }

    set panel(p) {
      this.cfg = merge(DEFAULTS, p?.config || {});
    }
    setConfig(c) {
      this.cfg = merge(DEFAULTS, c || {});
    }
    set hass(h) {
      const first = !this._hass;
      this._hass = h;
      if (first) this._init();
      this._schedule();
    }
    get hass() {
      return this._hass;
    }

    connectedCallback() {
      if (!document.getElementById("fs-poppins")) {
        const l = document.createElement("link");
        l.id = "fs-poppins";
        l.rel = "stylesheet";
        l.href = "https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap";
        document.head.appendChild(l);
      }
      this._fit = () => this._resize();
      window.addEventListener("resize", this._fit);
      this._tick = setInterval(() => this._everyMinute(), 15000);
      const wake = () => {
        this.lastTouch = Date.now();
        this._wakeTap = this.saver; // trykket, der vækker skærmen, må ikke også ramme knappen nedenunder
        if (this.saver) {
          this.saver = false;
          this._render();
        }
      };
      this.shadowRoot.addEventListener("pointerdown", wake, true);
      for (const n of ["mousedown", "click"]) this.shadowRoot.addEventListener(n, (e) => {
        if (!this._wakeTap) return;
        if (n === "click") this._wakeTap = false;
        e.preventDefault();
        e.stopImmediatePropagation();
      }, true);
      // Rulning med finger eller hjul udsætter næste gentegning et øjeblik (se _schedule)
      this.shadowRoot.addEventListener("scroll", (e) => {
        const l = e.target;
        if (l._fsTop != null && Math.abs(l.scrollTop - l._fsTop) < 1) return void (l._fsTop = null); // skærmen satte den selv
        l._fsTop = null;
        this._rolling = Date.now() + 500;
      }, true);
      this._build();
    }
    disconnectedCallback() {
      window.removeEventListener("resize", this._fit);
      clearInterval(this._tick);
      clearInterval(this._slow);
      this._photos?.stop();
      this._robots?.stop();
      (this._unsubs || []).forEach((u) => typeof u === "function" && u());
      this._unsubs = [];
      this._inited = false;
    }

    _build() {
      if (this._built) return;
      this._built = true;
      this.nyt = globalThis.FSNyt?.on() ? globalThis.FSNyt : null;
      this.shadowRoot.innerHTML = `<style>${this.nyt ? this.nyt.tone(CSS) + this.nyt.CSS : CSS}</style><div class="stage"><header></header><main></main><div id="ov"></div></div>`;
      this.stage = this.shadowRoot.querySelector(".stage");
      this._zoomInit();
      this.shadowRoot.addEventListener("click", (e) => this._click(e));
      // Autoudfyld fra varekataloget, mens der skrives (uden at tegne hele skærmen om)
      this.shadowRoot.addEventListener("input", (e) => {
        const t = e.target;
        if (t?.name !== "item" || !t.closest?.('form[data-f="todo"]')) return;
        const box = this.shadowRoot.getElementById("catsugg");
        if (!box) return;
        const q = t.value.trim().toLowerCase();
        if (q.length < 2) return void (box.innerHTML = "");
        const hits = catItems.filter((x) => x.k.startsWith(q)).concat(catItems.filter((x) => !x.k.startsWith(q) && x.k.includes(q))).slice(0, 10);
        box.innerHTML = hits
          .map((x) => `<button type="button" data-a="todo_add" data-v="${esc(x.n)}" style="display:flex;align-items:center;gap:6px;padding:6px 11px 6px 8px;border-radius:10px;font-size:13px;font-weight:600;background:#f4f4f5;color:#111;border-left:5px solid ${CAT_META[x.c]?.[0] || "#8fb3ad"}"><span style="font-size:17px;line-height:1">${itemIcon(x.n, x.c)}</span>${esc(x.n)} <span style="color:#777;font-weight:400;font-size:11.5px">${esc(x.c)}</span></button>`)
          .join("");
      });
      this.shadowRoot.addEventListener("change", (e) => {
        const t = e.target;
        if (t?.dataset?.prev && ["event", "evedit"].includes(t.form?.dataset.f)) this._editFollow(t);
        if (t?.name === "type" && t.form) this._vacPick(t.form);
        if (t?.name === "scope" || t?.name === "cal") { const b = t.form?.querySelector('[data-a="evdel"]'); if (b) { delete b.dataset.ask; b.textContent = "🗑 Slet"; } }
        if (t?.dataset?.ch === "vptime") { t.blur(); this._vacPlanSet("time", t.value); this._render(); }
        if (t?.dataset?.ch === "hptime") { t.blur(); this._hpEdit("time", t.dataset.v, t.value); this._render(); }
        if (t?.dataset?.ch === "lset") {
          this._sliding = false;
          t.blur(); // ellers tegnes skærmen ikke om, så længe skyderen har fokus
          this._lightSet(t.dataset.e.split(","), { [t.dataset.k]: +t.value });
          this._render();
        }
      });
      // Skærmen må ikke tegnes om, mens en skyder trækkes
      this.shadowRoot.addEventListener("pointerdown", (e) => { if (e.target?.dataset?.ch === "lset") this._sliding = true; });
      for (const n of ["pointerup", "pointercancel"]) window.addEventListener(n, () => { if (this._sliding) setTimeout(() => { if (this._sliding) { this._sliding = false; this._schedule(); } }, 50); });
      this.shadowRoot.addEventListener("input", (e) => {
        const t = e.target;
        if (t?.dataset?.ch !== "lset") return;
        const out = t.previousElementSibling?.querySelector("b");
        if (out) out.textContent = t.dataset.k === "k" ? `${Math.round(t.value / 100) * 100} K` : `${t.value} %`;
        if (t.dataset.k === "b") t.style.setProperty("--tr", this._briTrack(+t.value));
      });
      this.shadowRoot.addEventListener("submit", (e) => {
        e.preventDefault();
        this._submit(e.target);
      });
      this._resize();
    }

    _resize() {
      if (!this.stage) return;
      const w = this.clientWidth || window.innerWidth;
      const h = this.clientHeight || window.innerHeight;
      const s = Math.min(w / 1280, h / 776);
      const ox = (w - 1280 * s) / 2;
      const oy = (h - 776 * s) / 2;
      this.stage.style.transform = `translate(${ox}px, ${oy}px) scale(${s})`;
    }

    async _init() {
      if (this._inited) return;
      this._inited = true;
      this._build();
      if (this.cfg.kiosk) {
        try {
          this.dispatchEvent(new CustomEvent("hass-dock-sidebar", { detail: { dock: "always_hidden" }, bubbles: true, composed: true }));
        } catch (e) {}
      }
      this._unsubs = [];
      const conn = this._hass.connection;
      const we = this.cfg.weather.entity;
      if (conn && we) {
        for (const type of ["daily", "hourly"]) {
          try {
            const u = await conn.subscribeMessage(
              (m) => {
                this.data[type] = m.forecast || [];
                this._schedule();
              },
              { type: "weather/subscribe_forecast", forecast_type: type, entity_id: we }
            );
            this._unsubs.push(u);
          } catch (e) {
            console.warn("Familieskærm: vejrudsigt", type, e);
          }
        }
      }
      this._loadSlow();
      this._slow = setInterval(() => this._loadSlow(), 10 * 60 * 1000);
    }

    // Fotos (SmugMug): fanen dukker op, når integrationen familie_smugmug findes i Home Assistant
    async _loadPhotos() {
      if (!globalThis.FSPhotos) return;
      this._photos ||= new globalThis.FSPhotos(this);
      const had = this._photos.available;
      await this._photos.refresh();
      if (had !== this._photos.available) this._schedule();
    }

    async _loadSlow() {
      this._loadPhotos();
      await Promise.all([this._loadEvents(), this._loadTodo(), this._loadUse().then(() => this._loadElHist()), this._loadUse("heat"), this._loadUse("water"), this._loadLaundry(), this._loadSport(), this._loadBrowse(), this._loadSheet()]);
      this._schedule();
    }

    _members() {
      const C = this.cfg.calendar;
      // De første dæmpede kalenderfarver vises i den lysere udgave, der kan læses på de mørke felter
      const lift = { "#8fc0cb": "#92c7cf", "#c9b866": "#d8c36e", "#d8a36a": "#dda473", "#c77d8b": "#df8da4", "#8fb3ad": "#9dc5b4" };
      const m = (C.members || []).filter((x) => x && x.calendar).map((x) => ({ ...x, color: (!C.calm && lift[String(x.color).toLowerCase()]) || x.color }));
      if (m.length) return m;
      const pal = ["#6d8883", "#8fc0cb", "#c9b866", "#dedcc3", "#a6984f"];
      return (C.shared || []).map((c, i) => ({ name: this.a(c, "friendly_name") || c, calendar: c, color: pal[i % pal.length] }));
    }
    _evVisible(e) {
      return true; // filtre fjernet
    }

    async _loadEvents() {
      const h = this._hass;
      const from = addDays(new Date(this.ui.calMonth.getFullYear(), this.ui.calMonth.getMonth(), 1), -7);
      const to = addDays(new Date(this.ui.calMonth.getFullYear(), this.ui.calMonth.getMonth() + 1, 1), 45);
      const nowTo = addDays(new Date(), 60);
      const end = to > nowTo ? to : nowTo;
      const start = from < startOfDay(new Date()) ? from : startOfDay(new Date());
      const out = [], miss = []; // miss = kalendere, der ikke kunne hentes i denne omgang
      for (const mem of this._members()) {
        const cal = mem.calendar;
        try {
          const evs = await h.callApi("GET", `calendars/${cal}?start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}`);
          for (const e of evs || []) {
            const allDay = !!e.start?.date;
            const s = allDay ? new Date(e.start.date + "T00:00:00") : new Date(e.start.dateTime);
            const en = allDay ? new Date(e.end.date + "T00:00:00") : new Date(e.end.dateTime);
            out.push({ title: e.summary || "", start: s, end: en, allDay, cal, who: mem.name, color: mem.color || "#6d8883", where: e.location || "", uid: e.uid, rid: e.recurrence_id, rrule: e.rrule, desc: e.description || "" });
          }
        } catch (err) {
          console.warn("Familieskærm: kalender", cal, err);
          this._evKeep(out, miss, cal, mem.name);
        }
      }
      await this._loadWork(start, end, out, miss);
      await this._loadWaste(start, end, out, miss);
      out.sort((a, b) => a.start - b.start);
      this.data.events = out;
      this.data.evMiss = miss;
    }
    // En kalender svarede ikke: behold de aftaler, der sidst blev hentet, og husk at sige det på skærmen
    _evKeep(out, miss, cal, name) {
      out.push(...this.data.events.filter((e) => e.cal === cal));
      if (!miss.includes(name)) miss.push(name);
    }
    vEvMiss() {
      const m = this.data.evMiss || [];
      return m.length ? `<span class="ellipsis" style="color:#e6bcc0;font-weight:600">⚠ Kan ikke hente ${esc(m.join(", "))}. Aftaler kan mangle.</span>` : "";
    }

    async _loadWaste(start, end, out, miss) {
      // Affaldstømning som almindelige heldagsnoter med Odense-piktogrammer (calendar.waste = { calendar, member })
      const Wc = this.cfg.calendar.waste || {};
      const cal = Wc.calendar || Object.keys(this._hass.states).find((k) => k.startsWith("calendar.affalddk"));
      if (!cal || Wc === false) return;
      const mems = this._members();
      const mem = mems.find((m) => m.name === (Wc.member || "Andet")) || mems[mems.length - 1] || { name: "Affald", color: "#6b6b70" };
      try {
        const evs = await this._hass.callApi("GET", `calendars/${cal}?start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}`);
        for (const e of evs || []) {
          const d = new Date(e.start.date ? e.start.date + "T00:00:00" : e.start.dateTime);
          const s0 = startOfDay(d);
          out.push({ title: e.summary || "Affald", start: s0, end: addDays(s0, 1), allDay: true, cal, who: mem.name, color: mem.color || "#6b6b70", where: "", uid: e.uid, desc: "", waste: true, ro: true });
        }
      } catch (err) {
        console.warn("Familieskærm: affaldskalender", err);
        this._evKeep(out, miss, cal, "affaldsdage");
      }
    }

    async _loadWork(start, end, out, miss) {
      // Arbejdskalender → kun "Far i <by>" på heldagsaftaler. Titler, tider og deltagere bruges ikke.
      const W = this.cfg.calendar.work;
      if (!W || !W.calendar || !this._hass.states[W.calendar]) return;
      const mem = this._members().find((m) => m.name === W.member) || { name: W.member || "Far", color: "#8fc0cb" };
      try {
        const evs = await this._hass.callApi("GET", `calendars/${W.calendar}?start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}`);
        const norm = (t) => String(t || "").trim().toLowerCase();
        const offDays = new Set();
        const hits = [];
        for (const e of evs || []) {
          if (!e.start?.date) continue; // kun heldagsaftaler
          const t = norm(e.summary);
          if ((W.off || []).some((o) => t === o || t.startsWith(o + " "))) {
            for (let d = new Date(e.start.date + "T00:00:00"); d < new Date(e.end.date + "T00:00:00"); d = addDays(d, 1)) offDays.add(d.toDateString());
            continue;
          }
          const city = Object.keys(W.places || {}).find((c) => (W.places[c] || []).some((w) => t === w || t.startsWith(w + " ") || t.endsWith(" " + w)));
          if (city) hits.push({ city, s: new Date(e.start.date + "T00:00:00"), en: new Date(e.end.date + "T00:00:00") });
        }
        for (const x of hits) {
          for (let d = x.s; d < x.en; d = addDays(d, 1)) {
            if (offDays.has(d.toDateString())) continue;
            out.push({ title: `${W.label || mem.name} i ${x.city}`, start: d, end: addDays(d, 1), allDay: true, cal: W.calendar, who: mem.name, color: mem.color || "#8fc0cb", where: "", work: true });
          }
        }
      } catch (err) {
        console.warn("Familieskærm: arbejdskalender", err);
        this._evKeep(out, miss, W.calendar, `${mem.name}s rejsedage`);
      }
    }

    async _loadTodo() {
      const e = this.cfg.shopping.entity;
      if (!e || !this._hass.states[e]) return;
      try {
        const r = await this._hass.callWS({ type: "todo/item/list", entity_id: e });
        this.data.todo = r.items || [];
      } catch (err) {}
    }

    // Forbrugsfilteret bruges til strøm (Eloverblik), varme (Watts On og/eller asfyn.dk) og vand (asfyn.dk)
    _useKey(kind) {
      return { heat: "useHeat", water: "useWater" }[kind] || "use";
    }
    _useKind() {
      return { heatuse: "heat", water: "water" }[this.page] || "el";
    }

    async _useIds(kind) {
      if (kind === "el") return [this.cfg.power.eloverblik_statistic].filter(Boolean);
      const fixed = kind === "heat" ? this.cfg.heating.use_statistic : this.cfg.heating.water_statistic;
      if (fixed) return [fixed];
      const all = await this._hass.callWS({ type: "recorder/list_statistic_ids", statistic_type: "sum" });
      // asfyn-integrationen viser kun kloak, når vand og kloak deler måler. Det er de samme m³
      const re = kind === "heat" ? /^(kmd_easy_energy:energy_|asfyn:heat_.*_gj$)/ : /^asfyn:(water|kloak)_.*_m3$/;
      return (Array.isArray(all) ? all : []).map((x) => x.statistic_id).filter((id) => re.test(id));
    }

    // Alle døgn hentes på én gang, timerne først når et døgn vises
    async _loadUse(kind = "el") {
      const key = this._useKey(kind);
      try {
        const ids = await this._useIds(kind);
        if (!ids.length) return;
        const costOf = (id) => (kind !== "heat" ? null : id.includes(":energy_") ? id.replace(":energy_", ":cost_") : /^asfyn:.*_gj$/.test(id) ? id.replace(/_gj$/, "_cost") : null);
        const r = await this._hass.callWS({ type: "recorder/statistics_during_period", start_time: new Date(2015, 0, 1).toISOString(), statistic_ids: ids.concat(ids.map(costOf).filter(Boolean)), period: "day", types: ["change"], ...(kind === "el" ? {} : { units: { energy: "kWh", volume: "m³" } }) });
        // Flere serier (to kilder, ny måler eller ny opsætning): den nyeste vises, og de andre fylder kun tiden før den.
        // Watts On har timer og foretrækkes derfor, så længe den højst er tre dage bagud
        const rank = (id) => (r[id]?.length ? +new Date(r[id][r[id].length - 1].start) + (id.startsWith("kmd_") ? 3 * 86400000 : id.startsWith("asfyn:water") ? 1 : 0) : 0);
        const order = ids.filter((id) => r[id]?.length).sort((x, y) => rank(y) - rank(x));
        if (!order.length) return;
        const id = order[0], cost = costOf(id);
        let days = [], from = null;
        for (const q of order) {
          const kr = new Map((r[costOf(q)] || []).map((x) => [+new Date(x.start), x.change]));
          const own = r[q].filter((x) => x.change != null).map((x) => ({ t: startOfDay(new Date(x.start)), v: x.change, kr: kr.get(+new Date(x.start)) ?? null }));
          if (q === id) from = own[0]?.t;
          days = own.filter((x) => !days.length || x.t < days[0].t).concat(days);
        }
        if (!days.length || !from) return;
        const last = days[days.length - 1].t;
        const daily = id.startsWith("asfyn:"); // asfyn.dk har kun hele døgn
        const old = this.data[key]?.id === id ? this.data[key] : null;
        const hours = { ...old?.hours };
        for (const k in hours) if (!hours[k].length) delete hours[k]; // prøv igen, hvis hentningen fejlede
        const U = { id, cost, days, first: days[0].t, last, hours, daily, hourFrom: from, open: false };
        if (!daily) {
          // Varmen kommer løbende, så de to seneste døgn kan have fået flere timer siden sidst
          if (kind === "heat") for (const d of [last, addDays(last, -1)]) delete hours[d.toDateString()];
          await this._loadUseHours(last, kind, U);
          if (kind === "heat") {
            await this._loadUseHours(addDays(last, -1), kind, U);
            const n = (d) => U.hours[d.toDateString()]?.length || 0;
            U.open = n(last) < 23 && n(last) < n(addDays(last, -1)); // det seneste døgn er ikke slut endnu
          }
        }
        if (kind === "el") {
          const w = await this._hass.callWS({ type: "recorder/statistics_during_period", start_time: addDays(last, -6).toISOString(), end_time: addDays(last, 1).toISOString(), statistic_ids: [id], period: "hour", types: ["change"] });
          this.data.useWeek = (w[id] || []).map((x) => x.change).filter((x) => x != null);
        }
        if (kind === "water") U.dish = await this._loadDishRuns(addDays(last, -6), addDays(last, 1));
        this.data[key] = U; // først nu, så skærmen ikke viser en halvt hentet serie
      } catch (err) {
        console.warn("Familieskærm: forbrugsstatistik", err);
      }
    }

    // Opvaske i perioden fra Home Connect. HA gemmer kun ca. 10 døgns historik, så tallet er pr. dækket døgn
    async _loadDishRuns(from, to) {
      const P = this.cfg.appliances?.dishwasher, op = `sensor.${P}_operation_state`, pr = `select.${P}_active_program`;
      if (!P || !this._hass.states[op]) return null;
      try {
        const r = await this._hass.callWS({ type: "history/history_during_period", start_time: from.toISOString(), end_time: to.toISOString(), entity_ids: [op, pr], minimal_response: true, no_attributes: true });
        const at = (x) => (x.lu ?? x.lc) * 1000, S = r[op] || [], progs = r[pr] || [];
        if (!S.length) return null;
        let running = S[0].s === "run", n = 0, l = 0;
        for (const x of S.slice(1)) {
          if (x.s === "run" && !running) {
            running = true;
            n++;
            const prog = progs.filter((y) => at(y) <= at(x) + 120000 && /program_/.test(y.s)).pop()?.s || "";
            l += /eco_50/.test(prog) ? 9.5 : /pre_rinse/.test(prog) ? 4 : 13; // liter: eco fra databladet, de andre er typiske tal
          } else if (/^(finished|ready|inactive|aborting)$/.test(x.s)) running = false;
        }
        const days = Math.max(1, (to - Math.max(from, at(S[0]))) / 86400000);
        return { n, days: Math.round(days), span: days, perDay: l / days };
      } catch (err) {
        console.warn("Familieskærm: opvaske", err);
        return null;
      }
    }

    async _loadUseHours(day, kind = "el", U = this.data[this._useKey(kind)]) {
      const k = day.toDateString();
      if (U.hours[k]) return;
      const id = U.id, pid = kind === "heat" ? U.cost : this.cfg.power.price;
      U.hours[k] = [];
      U.busy = k;
      try {
        const r = await this._hass.callWS({ type: "recorder/statistics_during_period", start_time: day.toISOString(), end_time: addDays(day, 1).toISOString(), statistic_ids: pid ? [id, pid] : [id], period: "hour", types: ["change", "state"], ...(kind === "heat" ? { units: { energy: "kWh" } } : {}) });
        const price = new Map((r[pid] || []).map((x) => [+new Date(x.start), kind === "heat" ? x.change : x.state]));
        U.hours[k] = (r[id] || []).filter((x) => x.change != null).map((x) => {
          const p = price.get(+new Date(x.start)) ?? null;
          return kind === "heat" ? { t: new Date(x.start), v: x.change, kr: p } : { t: new Date(x.start), v: x.change, p, kr: p != null ? x.change * p : null };
        });
      } catch (err) {
        console.warn("Familieskærm: timeforbrug", err);
      }
      if (U.busy === k) U.busy = null;
      this._schedule();
    }

    async _loadElHist() {
      if (this.data.use) return; // priserne følger med timerne fra statistikken
      // Pris-historik for eloverblik-dagen (til farver og kr pr. time)
      const p = this.cfg.power.price;
      if (!p || !this._hass.states[p]) return;
      const d = this._elDate();
      try {
        const r = await this._hass.callWS({
          type: "history/history_during_period",
          start_time: startOfDay(d).toISOString(),
          end_time: addDays(startOfDay(d), 1).toISOString(),
          entity_ids: [p],
          minimal_response: true,
          no_attributes: true,
        });
        const arr = r[p] || [];
        const hours = Array(24).fill(null);
        let last = null;
        let idx = 0;
        for (let hr = 0; hr < 24; hr++) {
          const t = startOfDay(d).getTime() + hr * 3600000 + 1800000;
          while (idx < arr.length && (arr[idx].lu ?? arr[idx].lc) * 1000 <= t) {
            last = parseFloat(arr[idx].s);
            idx++;
          }
          hours[hr] = isNaN(last) ? null : last;
        }
        this.data.elHist = hours;
      } catch (err) {}
    }

    async _loadRoomHist(room) {
      if (!room?.climate) return;
      const id = room.sensor || room.climate;
      try {
        const r = await this._hass.callWS({
          type: "history/history_during_period",
          start_time: new Date(Date.now() - 24 * 3600000).toISOString(),
          entity_ids: [id],
          minimal_response: false,
          no_attributes: !!room.sensor,
        });
        const arr = (r[id] || [])
          .map((x) => ({ t: (x.lu ?? x.lc) * 1000, v: room.sensor ? parseFloat(x.s) : parseFloat(x.a?.current_temperature) }))
          .filter((x) => !isNaN(x.v));
        this.data.roomHist[room.name] = arr;
        this._schedule();
      } catch (err) {}
    }

    async _sdb(path) {
      // TheSportsDB via Home Assistant (rest_command.fs_sportsdb) – caches 50 min (gratis nøgle: 30 kald/min)
      const key = "fs_sdb_" + path;
      let c = null;
      try {
        c = JSON.parse(localStorage.getItem(key) || "null");
      } catch (e) {}
      if (c && Date.now() - c.t < 50 * 60000) return c.d;
      try {
        const r = await this._hass.callWS({ type: "call_service", domain: "rest_command", service: "fs_sportsdb", service_data: { path }, return_response: true });
        const res = r?.response;
        if (res?.status === 200 && res.content && typeof res.content === "object") {
          localStorage.setItem(key, JSON.stringify({ t: Date.now(), d: res.content }));
          return res.content;
        }
      } catch (e) {}
      return c?.d || null;
    }

    async _dartMatches(page) {
      // Kampprogrammet fra Wikipedia: { kampnr: [spiller, spiller, spillet?] } – caches 10 min
      const key = "fs_dart_" + page;
      let c = null;
      try {
        c = JSON.parse(localStorage.getItem(key) || "null");
      } catch (e) {}
      if (c && Date.now() - c.t < 10 * 60000) return c.d;
      try {
        const r = await fetch(`https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(page)}&prop=text&format=json&formatversion=2&origin=*`);
        const html = r.ok ? (await r.json()).parse?.text : null;
        const d = html ? parseDartTable(html) : {};
        if (Object.keys(d).length) {
          try {
            localStorage.setItem(key, JSON.stringify({ t: Date.now(), d }));
          } catch (e) {}
          return d;
        }
      } catch (e) {}
      return c?.d || {};
    }

    async _f1Races(url, year) {
      // Årets løb – caches 6 timer, og seneste kendte kalender bruges, hvis nettet svigter
      const key = "fs_f1_" + year;
      let c = null;
      try {
        c = JSON.parse(localStorage.getItem(key) || "null");
      } catch (e) {}
      if (c && Date.now() - c.t < 6 * 3600000) return c.d;
      try {
        const r = await fetch(url.replace("{year}", year));
        const d = r.ok ? (await r.json()).races : null;
        if (Array.isArray(d)) {
          try {
            localStorage.setItem(key, JSON.stringify({ t: Date.now(), d }));
          } catch (e) {}
          return d;
        }
      } catch (e) {}
      return c?.d || [];
    }

    async _loadSport() {
      const S = this.cfg.sport || {};
      const tvMap = S.tv || {};
      const tvFor = (comp) => {
        const k = Object.keys(tvMap).find((x) => comp && String(comp).toLowerCase().includes(x.toLowerCase()));
        return k ? tvMap[k] : "";
      };
      const out = [];
      const E = "https://site.api.espn.com/apis/site/v2/sports/soccer/all/teams/";
      this.data.sportTeams = this.data.sportTeams || {};
      await Promise.all(
        (S.football || []).map(async (t) => {
          if (!t.espn) return;
          for (const fx of [true]) {
            try {
              const d = await (await fetch(E + t.espn + "/schedule" + (fx ? "?fixture=true" : ""))).json();
              if (d.team) this.data.sportTeams[t.key || t.name] = { logo: d.team.logo || d.team.logos?.[0]?.href || "", standing: d.team.standingSummary || "" };
              for (const ev of d.events || []) {
                const c = ev.competitions?.[0];
                if (!c) continue;
                const side = (h) => {
                  const x = c.competitors.find((y) => y.homeAway === h) || {};
                  const n = x.team?.displayName || "";
                  return { n: DK_TEAM[n] || n, sh: DK_TEAM[n] || x.team?.shortDisplayName || n, logo: x.team?.logos?.[0]?.href || x.team?.logo || "", sc: x.score?.displayValue ?? (typeof x.score === "string" ? x.score : null) };
                };
                const comp = ev.league?.name || "";
                out.push({ id: "e" + ev.id, sport: "fod", team: t.key || t.name, date: new Date(ev.date), comp: DK_COMP[comp] || comp, home: side("home"), away: side("away"), state: c.status?.type?.state || (fx ? "pre" : "post"), clock: c.status?.type?.shortDetail || "", tv: tvFor(comp) });
              }
            } catch (e) {}
          }
        })
      );
      const hasSdb = !!this._hass.services?.rest_command?.fs_sportsdb;
      const sdbEv = (e) => {
        const ts = e.strTimestamp ? new Date(/Z$|[+-]\d\d:?\d\d$/.test(e.strTimestamp) ? e.strTimestamp : e.strTimestamp + "Z") : new Date(`${e.dateEvent}T${(e.strTime || "00:00:00").slice(0, 8)}Z`);
        const H = shortTeam(e.strHomeTeam), A = shortTeam(e.strAwayTeam);
        if (e.strHomeTeamBadge) this.data.sportTeams[H] = { ...(this.data.sportTeams[H] || {}), logo: e.strHomeTeamBadge, sport: "hånd" };
        if (e.strAwayTeamBadge) this.data.sportTeams[A] = { ...(this.data.sportTeams[A] || {}), logo: e.strAwayTeamBadge, sport: "hånd" };
        return { id: "s" + e.idEvent, sport: "hånd", team: "", date: ts, comp: DK_COMP[e.strLeague] || e.strLeague || "", home: { n: H, logo: e.strHomeTeamBadge || "" }, away: { n: A, logo: e.strAwayTeamBadge || "" }, state: "pre", tv: e.strTVStation || tvFor(e.strLeague) };
      };
      if (hasSdb) {
        for (const L of S.handball_leagues || []) {
          const d = await this._sdb(`eventsnextleague.php?id=${L.id}`);
          const first = (d?.events || [])[0];
          for (const e of d?.events || []) out.push(sdbEv(e));
          const r0 = parseInt(first?.intRound || "0", 10);
          if (first && r0 > 0 && L.rounds > 0) {
            for (let r = r0; r < r0 + L.rounds; r++) {
              const x = await this._sdb(`eventsround.php?id=${L.id}&r=${r}&s=${encodeURIComponent(first.strSeason)}`);
              for (const e of x?.events || []) if (!(e.intHomeScore !== null && e.intHomeScore !== undefined && e.intHomeScore !== "")) out.push(sdbEv(e));
            }
          }
        }
      }
      const D = S.darts || {};
      const none = { n: "" };
      const timed = new Set(); // "turnering|dag" med kendte sessionstider
      for (const T of D.sessions || []) {
        const live = T.wiki ? await this._dartMatches(T.wiki) : {};
        const matchesIn = ([, , , first, count]) => Array.from({ length: count || 0 }, (_, i) => live[first + i] || T.matches?.[first + i]).filter(Boolean);
        const drawAt = {}; // runde -> den session, der viser opgør uden dag
        for (const [round] of Object.entries(T.draw || {})) {
          const inRound = (T.list || []).filter((x) => x[1] === round);
          if (inRound.length && !inRound.some((x) => matchesIn(x).length)) drawAt[inRound[0][0]] = T.draw[round];
        }
        for (const session of T.list || []) {
          const [start, round, hours] = session;
          const date = new Date(start);
          timed.add(T.name + "|" + startOfDay(date).getTime());
          out.push({ id: "ds" + start, sport: "dart", team: "Dart", date, end: +date + (hours || 4) * 3600000, comp: T.place || "PDC", title: `${T.name} · ${round}`, matches: matchesIn(session), draw: drawAt[start], home: none, away: none, state: "pre", tv: T.tv || D.tv || "" });
        }
      }
      const W = S.handball_wc;
      if (W?.groups) {
        const at = (d, t) => new Date(`2027-01-${d}T${t}:00${W.tz}`);
        const add = (date, hours, x) => out.push({ sport: "hånd", team: "", date, end: +date + hours * 3600000, home: none, away: none, state: "pre", tv: W.tv, ...x });
        for (const m of W.groups.split("|")) {
          const [, d, t, g, h, a] = m.match(/^(\d+) (\S+) (\S) (Saudi-Arabien|[^-]+)-(.+)$/);
          add(at(d, t), 2, { id: "hwc" + m, comp: `VM · gruppe ${g}`, home: { n: h, logo: "" }, away: { n: a, logo: "" }, tv: W.tv_match?.[`${h}-${a}`] || W.tv, always: h === "Danmark" || a === "Danmark" });
        }
        for (const [d, t, what, hours, note] of W.later || []) add(at(d, t), hours, { id: `hwc${d}${t}`, comp: note || "VM 2027", title: `${W.name} · ${what}`, always: true });
      }
      if (S.f1?.url) {
        const y = new Date().getFullYear();
        for (const year of [y, y + 1]) {
          for (const race of await this._f1Races(S.f1.url, year)) {
            if (race.canceled) continue;
            for (const [k, label, hours] of [["sprint", "Sprintløb", 1], ["gp", "Grand Prix", 2.5]]) {
              const at = race.sessions?.[k];
              if (!at) continue;
              const date = new Date(at);
              out.push({ id: `f1${year}${race.slug}${k}`, sport: "f1", team: "Formel 1", date, end: +date + hours * 3600000, noTime: !!race.tbc, comp: race.location || "Formel 1", title: `${label} · ${F1_DK[race.name] || race.name}`, home: none, away: none, state: "pre", tv: S.f1.tv?.[k] || "" });
            }
          }
        }
      }
      if (D.league && hasSdb) {
        const d = await this._sdb(`eventsnextleague.php?id=${D.league}`);
        for (const e of d?.events || []) {
          const ts = !e.strTime || /^00:00/.test(e.strTime) ? new Date(`${e.dateEvent}T12:00:00`) : e.strTimestamp ? new Date(/Z$|[+-]\d\d:?\d\d$/.test(e.strTimestamp) ? e.strTimestamp : e.strTimestamp + "Z") : new Date(`${e.dateEvent}T${e.strTime.slice(0, 8)}Z`);
          if (timed.has(dartName(e.strEvent).split(" · ")[0] + "|" + startOfDay(ts).getTime())) continue;
          out.push({ id: "d" + e.idEvent, sport: "dart", team: "Dart", date: ts, noTime: !e.strTime || /^00:00/.test(e.strTime), comp: e.strVenue || "PDC", title: dartName(e.strEvent), home: { n: "" }, away: { n: "" }, state: "pre", tv: D.tv || "" });
        }
      }
      const now = Date.now();
      for (const f of S.fixtures || []) {
        const d = new Date(f.date);
        if (isNaN(d)) continue;
        out.push({ id: "m" + f.team + f.date, sport: f.sport || "hånd", team: f.team, date: d, comp: f.comp || "", home: { n: f.home, logo: "", sc: f.home_score ?? null }, away: { n: f.away, logo: "", sc: f.away_score ?? null }, state: d.getTime() + 2 * 3600000 < now ? "post" : d.getTime() < now ? "in" : "pre", tv: f.tv || tvFor(f.comp) });
      }
      for (const e of out) if (e.sport === "fod" && /Premier League/.test(e.comp) && e.date.getDay() === 6 && e.date.getHours() === 13 && e.date.getMinutes() === 30) e.tv = "Prime Video";
      for (const e of out) if (e.sport === "dart" && /^VM i dart/.test(e.title || "")) e.tv = "Viaplay / TV3 Sport / See";
      const seen = new Set();
      this.data.sport = out.filter((e) => !isNaN(e.date) && !seen.has(e.id) && seen.add(e.id)).sort((x, y) => x.date - y.date);
      this.data.sportNoSdb = !hasSdb;
      this._schedule();
    }

    async _loadBrowse() {
      try {
        const all = await this._sp("library", { kind: "playlists" });
        if (!Array.isArray(all)) throw new Error("Uventet svar");
        this.data.browse.playlists = all;
        this._fsSpotify = true;
        this._schedule();
        const others = this._loadAccounts();
        for (const k of ["recent", "top", "top_short", "top_long", "liked", "albums", "artists", "shows"]) {
          try {
            this.data.browse[k] = await this._sp("library", { kind: k });
          } catch (e) {
            this.data.browse[k] = this.data.browse[k] || [];
          }
        }
        await others;
        this._schedule();
        return;
      } catch (e) {
        if (this._fsSpotify) return; // midlertidig fejl: behold det, der allerede er hentet
      }
      // Gennemse via en afspiller der understøtter det (Spotify-kontoen kun når en enhed er aktiv; Sonos altid)
      const sp = this.cfg.spotify || {};
      const cands = [sp.entity, ...(sp.speakers || []).map((x) => x.entity)].filter((x) => this.s(x));
      const e = cands.find((x) => (this.a(x, "supported_features") || 0) & 131072);
      if (!e) return;
      this._browseVia = e;
      try {
        let root = await this._hass.callWS({ type: "media_player/browse_media", entity_id: e });
        const lib = (root.children || []).find((c) => /^spotify:\/\//.test(c.media_content_id || "") && !/playlist|album|recent/i.test(c.title || ""));
        if (lib) root = await this._hass.callWS({ type: "media_player/browse_media", entity_id: e, media_content_id: lib.media_content_id, media_content_type: lib.media_content_type });
        const find = (re) => (root.children || []).find((c) => re.test(c.title || "") || re.test(c.media_content_id || ""));
        const map = { playlists: find(/playlist/i), liked: find(/liked|saved_tracks/i), albums: find(/album/i), artists: find(/followed_artists|^artists$/i), shows: find(/podcast|saved_shows/i), recent: find(/recent|senest/i), top: find(/top.tracks/i) };
        for (const [k, node] of Object.entries(map)) {
          if (!node) continue;
          try {
            const r = await this._hass.callWS({
              type: "media_player/browse_media",
              entity_id: e,
              media_content_id: node.media_content_id,
              media_content_type: node.media_content_type,
            });
            this.data.browse[k] = r.children || [];
          } catch (err) {
            this.data.browse[k] = this.data.browse[k] || [];
          }
        }
      } catch (err) {
        console.warn("Familieskærm: spotify browse", err);
      }
    }

    // Flere i familien kan have deres egen Spotify logget ind i Home Assistant (familie_spotify 1.2)
    async _loadAccounts() {
      let list;
      try {
        list = await this._sp("accounts");
      } catch (e) {
        if (e?.code === "unknown_command") this.data.browse.accounts = [];
        return;
      }
      const old = this.data.browse.accounts || [];
      const kinds = ["playlists", "recent", "top", "top_short", "top_long", "liked", "albums", "artists", "shows"];
      this.data.browse.accounts = await Promise.all(list.map(async (acc) => {
        const o = { ...acc };
        for (const kind of kinds) o[kind] = await this._sp("library", { kind, account: acc.id }).catch(() => old.find((x) => x.id === acc.id)?.[kind] || []);
        return o;
      }));
      this._schedule();
    }

    async _loadSheet() {
      const sh = this.cfg.neighborhood?.sheet;
      if (!sh?.config_entry) return;
      try {
        const r = await this._hass.callWS({
          type: "call_service",
          domain: "google_sheets",
          service: "get_sheet",
          service_data: { config_entry: sh.config_entry, ...(sh.worksheet ? { worksheet: sh.worksheet } : {}), rows: 300 },
          return_response: true,
        });
        const rows = r?.response?.range || [];
        this.data.sheetPeople = parsePeopleRows(rows);
      } catch (err) {
        console.warn("Familieskærm: Google Sheets", err);
      }
    }

    // Ny dag: kalenderen følger med til i dag, men ikke mens en dialog er åben
    _newDay() {
      const t = startOfDay(new Date());
      if (sameDay(t, this._today ||= t) || this.ui.dialog) return;
      const followed = sameDay(this.ui.calDay, this._today);
      if (!followed && Date.now() - this.lastTouch < 120000) return; // nogen bladrer lige nu
      this._today = t;
      this.ui.calDay = t;
      this.ui.calMonth = new Date(t.getFullYear(), t.getMonth(), 1);
      this._loadEvents().then(() => this._schedule());
    }

    _everyMinute() {
      this._newDay();
      const idle = (this.cfg.screensaver.idle_minutes || 5) * 60000;
      if (this._photos?.frame) return; // fotorammen dækker skærmen
      if (this.cfg.screensaver.enabled && !this.saver && !this.ui.dialog && Date.now() - this.lastTouch > idle) {
        if (this._photos?.available && this._photos.settings.saver && this._photos.status.photos) return void this._photos.play({ saver: true });
        this.saver = true;
      }
      this._render();
    }

    _schedule() {
      if (this._pending) return;
      const latest = Date.now() + 5000;
      const run = () => {
        // Vent (højst 5 sekunder), mens der rulles i en liste: tegnes den om under fingeren, stopper rulningen
        if (Date.now() < Math.min(this._rolling || 0, latest)) return void (this._pending = setTimeout(run, 200));
        this._pending = null;
        this._render();
      };
      this._pending = setTimeout(run, 250);
    }
    // Skifter indholdet, men lader listerne blive, hvor man har rullet hen. key = samme visning som sidst
    _swap(root, html, key) {
      const lists = () => [...root.querySelectorAll('[style*="overflow:auto"],[style*="overflow-y:auto"]')];
      const top = root._fsKey === key ? lists().map((l) => l.scrollTop) : [];
      const side = root._fsKey === key ? [...root.querySelectorAll("[data-scroll]")].map((l) => [l.dataset.scroll, l.scrollLeft]) : [];
      root._fsKey = key;
      root.innerHTML = html;
      for (const [k, x] of side) if (x) { const l = root.querySelector(`[data-scroll="${k}"]`); if (l) l.scrollLeft = x; }
      if (top.some(Boolean)) lists().forEach((l, i) => { if (top[i]) { l.scrollTop = top[i]; l._fsTop = l.scrollTop; } });
    }

    // --- state helpers
    s(id) {
      if (!id) return undefined;
      if (id === CONN) return this._connState();
      const st = this._hass?.states?.[id];
      // Bilen: Tesla Fleet vækker ikke bilen, og efter en HA-genstart er alt "unknown" til bilen vågner.
      // Vis derfor sidst kendte værdi (gemt på iPad'en) i stedet for tomme felter.
      const cp = this.cfg?.car?.prefix;
      if (!cp || !id.includes(cp)) return st;
      const last = this._carStore();
      const bad = !st || st.state === "unknown" || st.state === "unavailable";
      // Bagklap og frunk melder "open", når Home Assistant endnu ikke har hørt fra bilen. Tro kun på dem, når låsen er kendt.
      const blind = !bad && /^cover\./.test(id) && !this._carHeard();
      if (!bad && !blind) {
        if (last[id]?.state !== st.state || last[id]?.t !== st.last_updated) {
          last[id] = { state: st.state, attributes: st.attributes, t: st.last_updated };
          this._carSave();
        }
        return st;
      }
      const c = last[id];
      if (c) return { entity_id: id, state: c.state, attributes: c.attributes || {}, last_updated: c.t, stale: true };
      return blind ? { ...st, state: "unknown" } : st;
    }
    // Sidst kendte bilværdier på denne skærm. "_seen" = hvornår bilen selv sidst sendte data
    _carStore() {
      if (this._carLast) return this._carLast;
      let c = {};
      try { c = JSON.parse(localStorage.getItem("fs_car_last") || "{}") || {}; } catch (e) {}
      if (!c._v) {
        // Fra før v1.07: falsk "open" fra bagklap og frunk kan være gemt, og tidspunktet var genstarten af Home Assistant
        for (const k of ["trunk", "frunk"]) delete c[this.ce(k)];
        c._v = 2;
        c._seen = ["lock", "cable", "climate"].map((k) => c[this.ce(k)]?.t).filter(Boolean).sort().pop() || null;
      }
      return (this._carLast = c);
    }
    _carSave() {
      clearTimeout(this._carLastT);
      this._carLastT = setTimeout(() => { try { localStorage.setItem("fs_car_last", JSON.stringify(this._carLast)); } catch (e) {} }, 2000);
    }
    // Har Home Assistant hørt fra bilen siden sin egen genstart? Låsen får først en værdi, når bilen svarer
    _carHeard() {
      const l = this._hass?.states?.[this.ce("lock")];
      return !l || (l.state !== "unknown" && l.state !== "unavailable");
    }
    // Hvornår bilen sidst selv sendte data (ikke hvornår Home Assistant genstartede)
    _carSeen() {
      const last = this._carStore(), st = this._hass?.states?.[this.ce("status")];
      if (this._carHeard() && st) {
        const t = st.state === "on" ? new Date().toISOString() : st.state === "off" ? st.last_changed : null;
        if (t && (!last._seen || new Date(t) - new Date(last._seen) > 60000)) {
          last._seen = t;
          this._carSave();
        }
      }
      return last._seen ? new Date(last._seen) : null;
    }
    // Åben, lukket eller ukendt. Findes en samlet dørsensor ikke, bruges bilens enkelte døre
    _carOpen(key) {
      let ids = [this.ce(key)];
      if (key === "doors" && !this._hass?.states?.[ids[0]]) ids = Object.keys(this._hass?.states || {}).filter((k) => k.startsWith(`binary_sensor.${this.cfg.car.prefix}_`) && this._hass.states[k].attributes?.device_class === "door");
      const v = ids.map((k) => this.v(k));
      if (v.some((x) => x === "open" || x === "on")) return true;
      return v.length && v.every((x) => x === "closed" || x === "off") ? false : null;
    }
    _carLockPill() {
      const l = this.v(this.ce("lock"));
      return `<span class="pill warn">${l === "locked" ? I.lock(12) + " Låst" : l === "unlocked" ? I.unlock(12) + " Ulåst" : I.lock(12) + " Lås ukendt"}</span>`;
    }
    // Ladekablet: true, false eller null, når det ikke vides
    _carCable() {
      const c = this.v(this.ce("cable"));
      return c === "on" ? true : c === "off" ? false : null;
    }
    v(id) {
      return this.s(id)?.state;
    }
    n(id) {
      const x = parseFloat(this.v(id));
      return isNaN(x) ? null : x;
    }
    a(id, k) {
      return this.s(id)?.attributes?.[k];
    }
    // Aktiv afspiller: valgt højttaler > en der spiller > Spotify-kontoen (hvis den kan styres) > første højttaler
    _sonosList() {
      const cfgS = (this.cfg.spotify?.speakers || []).filter((x) => this.s(x.entity));
      const seen = new Set(cfgS.map((x) => x.entity));
      const auto = Object.values(this._hass?.entities || {}).filter((e) => e.platform === "sonos" && e.entity_id.startsWith("media_player.") && !seen.has(e.entity_id) && this.s(e.entity_id) && !e.hidden && !e.disabled_by)
        .map((e) => ({ entity: e.entity_id, name: (this.a(e.entity_id, "friendly_name") || e.entity_id).replace(/^media_player\./, "") }));
      return [...cfgS, ...auto];
    }
    // ---- computeren (iMac'en) som højttaler gennem Spotify Connect. Den er ikke en Sonos og kan ikke spille i takt med
    // rummene. Den styres gennem Spotify-kontoen, men kun når kontoen spiller på netop den, ellers ville vi styre en mobil
    _connPoll() {
      const c = this.cfg.spotify?.connect;
      if (!c?.match || this._connOff || !this._hass || Date.now() - (this._connT || 0) < 20000) return;
      this._connT = Date.now();
      this._sp("devices").then((l) => {
        const m = String(c.match).toLowerCase();
        this._connDev = l.find((d) => d.name.toLowerCase().includes(m)) || null;
      }, (e) => {
        if (e?.code === "unknown_command") this._connOff = true; // familie_spotify er ældre end 1.4.0
      }).then(() => this._drawMusic());
    }
    _drawMusic() {
      const x = this.page === "juke" ? this._juke : this.page === "music" ? this._music : null;
      if (x?.root?.isConnected) x.update();
    }
    _connActive() {
      const st = this._hass?.states?.[this.cfg.spotify?.entity];
      return this._connDev && st && st.attributes.source === this._connDev.name ? st : null;
    }
    _connState() {
      if (this._connDev === undefined) return undefined;
      const st = this._connActive();
      return st ? { ...st, entity_id: CONN } : { entity_id: CONN, state: this._connDev ? "idle" : "unavailable", attributes: {} };
    }
    _connName() { return this.cfg.spotify?.connect?.name || "Computeren"; }
    _speakerList() {
      return this._connDev === undefined ? this._sonosList() : [...this._sonosList(), { entity: CONN, name: this._connName() }];
    }
    // context = playliste, album, kunstner eller podcast; uris = løse sange; offset = sangen, der startes ved
    async _connPlay(data = {}) {
      if (!this._connDev) throw new Error(`Åbn Spotify på ${this._connName()}, og prøv igen`);
      return this._sp("connect_play", { device: this._connDev.id, ...JSON.parse(JSON.stringify(data)) });
    }
    async _connCall(service, data) {
      if (this._connActive()) return this._hass.callService("media_player", service, { ...data, entity_id: this.cfg.spotify.entity });
      if (/^media_play(_pause)?$/.test(service)) return this._connPlay();
      throw new Error(`Start musikken på ${this._connName()} først`);
    }
    player() {
      const sp = this.cfg.spotify || {};
      const spk = (sp.speakers || []).map((x) => x.entity).filter((e) => this.s(e));
      // En højttaler med tv-lyd bruges kun, når man selv har valgt den, mens tv'et var tændt. Ellers afbryder næste sang tv'et
      const c = this.ui.speaker;
      if (c && this.s(c)) {
        if (!this._isTv(c)) this.ui.speakerTv = false;
        if (!this._isTv(c) || this.ui.speakerTv) return c;
      }
      const playing = spk.find((e) => this.v(e) === "playing" && !this._isTv(e));
      if (playing) return (this._lastPlayer = playing);
      // Styr aldrig Spotify-kontoen, når der er højttalere: den følger den mobil, der sidst spillede, og har ingen kø
      if (this._lastPlayer && !this._isTv(this._lastPlayer)) return this._lastPlayer; // bliv ved den, der lige er sat på pause
      return spk.find((e) => !this._isTv(e) && this.v(e) !== "unavailable") || spk[0] || sp.entity;
    }
    // Spiller højttaleren lyden fra fjernsynet, selv eller som en del af en gruppe?
    _isTv(e) {
      const tv = (x) => this.a(x, "source") === "TV" || /^x-sonos-htastream/.test(this.a(x, "media_content_id") || "");
      return tv(e) || tv((this.a(e, "group_members") || [])[0]);
    }
    _pickSpeaker(e) {
      this.ui.speaker = e;
      this.ui.speakerTv = this._isTv(e);
    }
    // Kaldes, før der sættes musik på: rummet holdes fast, og er det koblet på et andet rums tv-lyd, tages det ud,
    // så tv'et spiller videre
    async _readySpeaker() {
      const p = this.player(), lead = () => this.a(p, "group_members")?.[0] || p;
      if (lead() !== p && this._isTv(lead())) {
        await this._hass.callService("media_player", "unjoin", { entity_id: p });
        for (let i = 0; i < 30 && lead() !== p; i++) await new Promise((r) => setTimeout(r, 100));
        if (lead() !== p) throw new Error("Rummet kunne ikke kobles fra tv-lyden. Prøv igen");
      }
      this._pickSpeaker(p);
    }
    // At koble et rum med tv-lyd på musikken slukker tv-lyden, så det kræver to tryk
    _tvOk(e) {
      if (!this._isTv(e) || (this._tvAsk?.e === e && Date.now() - this._tvAsk.t < 6000)) return true;
      this._tvAsk = { e, t: Date.now() };
      this._toast(`${this._sonosList().find((x) => x.entity === e)?.name || "Rummet"} spiller tv-lyd. Tryk igen for at skifte til musik`);
      return false;
    }

    // Netto madspild: [{ desc, img, newP, oldP, pct, stock, unit, end }]
    netto() {
      const id = this.cfg.netto?.madspild;
      const cl = this.a(id, "clearances");
      if (!Array.isArray(cl)) return null;
      return cl
        .map((c) => ({
          desc: c?.product?.description || "Vare",
          img: c?.product?.image || null,
          newP: c?.offer?.newPrice,
          oldP: c?.offer?.originalPrice,
          pct: c?.offer?.percentDiscount,
          stock: c?.offer?.stock,
          unit: c?.offer?.stockUnit,
          end: c?.offer?.endTime,
        }))
        .sort((x, y) => (y.pct || 0) - (x.pct || 0));
    }
    nettoStore() {
      const st = this.a(this.cfg.netto?.madspild, "store");
      return st?.name || "Netto";
    }
    async _suggest(q) {
      const svc = this.cfg.netto?.suggest;
      q = (q || "").trim();
      if (!svc || q.length < 2) return;
      this.data.suggQ = q;
      this.data.sugg = "loading";
      this._render();
      try {
        const r = await this._hass.callWS({ type: "call_service", domain: "rest_command", service: svc, service_data: { query: q }, return_response: true });
        const c = r?.response?.content;
        const arr = Array.isArray(c) ? c : c?.suggestions || c?.products || [];
        this.data.sugg = arr.slice(0, 8).map((x) => ({ title: x.title || x.name || x.description || "", price: x.price ?? null, img: x.img || x.image || null })).filter((x) => x.title);
      } catch (e) {
        this.data.sugg = [];
        this._toast("Varesøgning virker ikke endnu – mangler salling_token i secrets.yaml?");
      }
      this._render();
    }

    // Bilbillede: car.image fra config, ellers lokalt foto i HA (/local/familieskaerm/tesla.svg), ellers tegningen
    carVis() {
      const img = (u) => `<img src="${esc(this.nyt ? this.nyt.hvidBil(this, u) : u)}" alt="" style="width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 10px 12px rgba(0,0,0,.55))">`;
      if (safeUrl(this.cfg.car.image)) return img(this.cfg.car.image);
      if (this._carOk) return img(CAR_LOCAL);
      if (this._carOk === undefined) {
        this._carOk = false;
        const t = new Image();
        t.addEventListener("load", () => { this._carOk = true; this._render(); });
        t.src = CAR_LOCAL;
      }
      return carSvg();
    }

    async _todoAdd(name) {
      const e = this.cfg.shopping.entity;
      name = (name || "").trim();
      if (!name) return;
      const same = this.data.todo.find((i) => baseName(i.summary).toLowerCase() === name.toLowerCase());
      if (same && same.status !== "completed") await this._todoQty(same, qtyOf(same) + 1);
      else if (same) await this._todoQty(same, 1, { status: "needs_action" });
      else await this.call("todo", "add_item", { entity_id: e, item: name, ...(this._todoDesc() ? { description: "1 stk" } : {}) });
      await this._loadTodo();
    }

    _todoDesc() {
      return (Number(this.a(this.cfg.shopping.entity, "supported_features")) & 64) === 64;
    }

    _todoQty(it, n, extra = {}) {
      const d = { entity_id: this.cfg.shopping.entity, item: it.uid, ...extra };
      if (this._todoDesc()) d.description = `${n} stk`;
      else {
        const nn = n > 1 ? `${baseName(it.summary)} ×${n}` : baseName(it.summary);
        if (nn !== it.summary) d.rename = nn;
      }
      return Object.keys(d).length > 2 ? this.call("todo", "update_item", d) : Promise.resolve();
    }

    async call(domain, service, data) {
      // Tesla: bilen skal være vågen før en kommando. Væk den automatisk og prøv igen, hvis den er offline.
      const cp = this.cfg?.car?.prefix;
      const ids = [].concat(data?.entity_id || []);
      if (ids[0] === CONN) return this._connCall(service, data).catch((e) => this._toast(e?.message || "Fejl"));
      const isCar = cp && ids.some((i) => String(i).includes(cp)) && !ids.some((i) => /_wake$/.test(i));
      const off = (e) => /online|offline|asleep|sleep|sover|not available|unavailable|timed? ?out/i.test(e?.message || "");
      try {
        if (isCar) await this._carAwake();
        return await this._hass.callService(domain, service, data);
      } catch (e) {
        if (isCar && off(e)) {
          try {
            await this._carAwake(true);
            return await this._hass.callService(domain, service, data);
          } catch (e2) {
            this._toast("Bilen svarer ikke – prøv igen om lidt");
            return;
          }
        }
        this._toast(e.message || "Fejl");
      }
    }
    // Vækker Teslaen (button.*_wake venter selv til bilen er online) – deles af samtidige kommandoer
    _carAwake(force) {
      const st = this._hass?.states?.[this.ce("status")]?.state;
      if (!force && st === "on" && Date.now() - (this._carWokeAt || 0) < 9e5) return Promise.resolve();
      if (!force && st === "on") return Promise.resolve();
      if (this._carWaking) return this._carWaking;
      this._toast("💤 Vækker bilen … et øjeblik");
      this._carWaking = (async () => {
        try {
          await this._hass.callService("button", "press", { entity_id: this.ce("wake") });
        } catch (e) {}
        const t0 = Date.now();
        while (Date.now() - t0 < 40000) {
          if (this._hass?.states?.[this.ce("status")]?.state === "on") break;
          await new Promise((r) => setTimeout(r, 2000));
        }
        await new Promise((r) => setTimeout(r, 1500));
        this._carWokeAt = Date.now();
      })().finally(() => (this._carWaking = null));
      return this._carWaking;
    }
    _toast(msg) {
      const ov = this.shadowRoot.getElementById("ov");
      const t = document.createElement("div");
      t.className = "toast";
      t.textContent = msg;
      ov.appendChild(t);
      setTimeout(() => t.remove(), 3500);
    }

    // Tesla-entiteter (Tesla Fleet / Teslemetry / Tessie)
    ce(key) {
      const c = this.cfg.car;
      if (c.entities?.[key]) return c.entities[key];
      const p = c.prefix;
      const map = {
        battery: `sensor.${p}_battery_level`,
        range: `sensor.${p}_battery_range`,
        odometer: `sensor.${p}_odometer`,
        charging: `sensor.${p}_charging`,
        charger_power: `sensor.${p}_charger_power`,
        charge_energy: `sensor.${p}_charge_energy_added`,
        charge_range: `sensor.${p}_charge_range_added`,
        time_to_full: `sensor.${p}_time_to_full_charge`,
        cable: `binary_sensor.${p}_charge_cable`,
        charge_switch: `switch.${p}_charge`,
        charge_limit: `number.${p}_charge_limit`,
        charge_current: `number.${p}_charge_current`,
        climate: `climate.${p}_climate`,
        inside_temp: `sensor.${p}_inside_temperature`,
        outside_temp: `sensor.${p}_outside_temperature`,
        defrost: `switch.${p}_defrost`,
        lock: `lock.${p}_lock`,
        seat_fl: `select.${p}_seat_heater_front_left`,
        seat_fr: `select.${p}_seat_heater_front_right`,
        seat_rl: `select.${p}_seat_heater_rear_left`,
        seat_rr: `select.${p}_seat_heater_rear_right`,
        wheel: `select.${p}_steering_wheel_heater`,
        tire_fl: `sensor.${p}_tire_pressure_front_left`,
        tire_fr: `sensor.${p}_tire_pressure_front_right`,
        tire_rl: `sensor.${p}_tire_pressure_rear_left`,
        tire_rr: `sensor.${p}_tire_pressure_rear_right`,
        doors: `binary_sensor.${p}_doors`,
        windows: `cover.${p}_windows`,
        trunk: `cover.${p}_trunk`,
        frunk: `cover.${p}_frunk`,
        sentry: `switch.${p}_sentry_mode`,
        flash: `button.${p}_flash_lights`,
        honk: `button.${p}_honk_horn`,
        location: `device_tracker.${p}_location`,
        status: `binary_sensor.${p}_status`,
        wake: `button.${p}_wake`,
      };
      return map[key];
    }

    // -------------------------------------------------------------------------
    // Render
    // -------------------------------------------------------------------------
    _render() {
      if (!this._hass || !this.stage) return;
      // Undlad at gentegne mens der skrives i en dialog
      const active = this.shadowRoot.activeElement;
      if (active && (active.tagName === "INPUT" || active.tagName === "SELECT")) return;
      if (this._sliding && this.page === "light" && !this.saver) return; // en skyder trækkes lige nu
      if (this._zooming && this.page === "light" && !this.saver) return; // tegnes igen, når zoom er færdig
      const now = new Date();
      const title = (SUBS[mainOf(this.page)] || []).find((p) => p[0] === this.page)?.[1] || ALLPAGES.find((p) => p[0] === this.page)[1];
      const main = mainOf(this.page);
      const subs = SUBS[main] ? `<div class="subs">${SUBS[main].filter(([k]) => (k !== "camlog" || globalThis.FSKameraHistorik) && (k !== "dns" || globalThis.FSDns) && (k !== "juke" || globalThis.FSJukebox) && (k !== "heatuse" || this.data.useHeat) && (k !== "water" || this.data.useWater)).map(([k, t]) => `<button data-a="page" data-v="${k}" class="${k === this.page ? "on" : ""}">${t}</button>`).join("")}</div>` : "";
      const logo = safeUrl(this.cfg.logo) ? `<img src="${esc(this.cfg.logo)}">` : I.logo(40);
      const nav = `<nav>${PAGES.filter(([k]) => (k !== "photo" || this._photos?.available) && (k !== "fest" || globalThis.FSFester) && (k !== "serier" || globalThis.FSSerier) && (k !== "opskrifter" || globalThis.FSOpskrifter) && (k !== "skriv" || globalThis.FSSkriv)).map(([k]) => `<button data-a="page" data-v="${k}" class="${k === main ? "on" : ""}" aria-label="${k}">${I[k === "light" ? "bulb" : k === "appl" ? "appl" : k === "heat" ? "thermo" : k === "power" ? "meter" : k === "music" ? "music" : k === "cal" ? "cal" : k === "map" ? "map" : k](22)}</button>`).join("")}</nav>`;
      if (this.nyt) this.nyt.header(this, TOOLS, { now, nav, subs });
      else this.stage.querySelector("header").innerHTML = `
        <div class="brand">${logo}<div><small>${esc(this.cfg.title)}</small><b>${esc(title)}</b></div>${subs}</div>
        ${nav}
        <div class="clock">${globalThis.FSNyt ? `<button data-a="design" aria-label="Skift design" style="float:left;width:44px;height:44px;color:#6b7a76">${globalThis.FSNyt.PAL}</button>` : ""}<b>${hhmm(now)}</b><small>${DAYS[now.getDay()]} ${now.getDate()}. ${MONTHS[now.getMonth()]}</small></div>`;
      const fn = { light: this.pLight, home: this.pHome, car: this.pCar, heat: this.pHeat, heatuse: () => this.pMeter("heat"), water: () => this.pMeter("water"), power: this.pPower, cal: this.pCal, weather: this.pWeather, music: this.pMusic, juke: this.pMusic, ball: this.pBall, map: this.pMap, house: this.pHouse, camlog: () => "", appl: this.pAppl, net: this.pNet, dns: () => "", serier: () => "", opskrifter: () => "", photo: this.pPhoto, fest: () => "", festplan: () => "", skriv: () => "" }[this.page];
      let html = "";
      this.nyt?.background(this);
      try {
        html = this.nyt && this.page === "home" ? this.nyt.home(this, TOOLS, now) : fn.call(this, now);
        if (this.nyt && html) html = this.nyt.tone(html);
      } catch (e) {
        console.error(e);
        html = `<div class="card" style="inset:0"><div class="lbl">Fejl</div><p>${esc(e.message)}</p></div>`;
      }
      const mainEl = this.stage.querySelector("main");
      let bgEl = null;
      if (this.page === "cal") { const sd = this.ui.calDay instanceof Date ? this.ui.calDay : now; bgEl = this._calBg(sd, now); }
      mainEl.classList.toggle("season", this.page === "cal");
      mainEl.classList.toggle("calm", this.page === "cal" && !!this.cfg.calendar.calm);
      mainEl.classList.toggle("plan", (this.ui.calView || this.cfg.calendar.view || "plan") === "plan");
      if (this.page === "photo" && this._photos?.available) this._photos.mount(mainEl); // har sin egen DOM
      else if (this.page === "juke" && globalThis.FSJukebox) (this._juke ||= new globalThis.FSJukebox(this)).mount(mainEl);
      else if (this.page === "music" && globalThis.FSMusik) (this._music ||= new globalThis.FSMusik(this)).mount(mainEl); // har sin egen DOM
      else if (mainOf(this.page) === "fest" && globalThis.FSFester) (this._fest ||= new globalThis.FSFester(this)).mount(mainEl, this.page === "fest"); // har sin egen DOM
      else if (this.page === "skriv" && globalThis.FSSkriv) (this._skriv ||= new globalThis.FSSkriv(this)).mount(mainEl); // har sin egen DOM
      else if (this.page === "serier" && globalThis.FSSerier) (this._serier ||= new globalThis.FSSerier(this, TOOLS)).mount(mainEl); // har sin egen DOM
      else if (this.page === "opskrifter" && globalThis.FSOpskrifter) (this._opskrifter ||= new globalThis.FSOpskrifter(this, TOOLS)).mount(mainEl); // har sin egen DOM
      else if (this.page === "dns" && globalThis.FSDns) (this._dns ||= new globalThis.FSDns(this, TOOLS)).mount(mainEl); // har sin egen DOM
      else if (this.page === "camlog" && globalThis.FSKameraHistorik) (this._camlog ||= new globalThis.FSKameraHistorik(this)).mount(mainEl, this._cams());
      else {
        this._swap(mainEl, html, [this.page, this.ui.sportView, this.ui.sportKind].join("|"));
      }
      mainEl._fsHtml = !!html;
      this.nyt?.followAll(this);
      this._robotFill(mainEl);
      const snaps = mainEl.querySelector("[data-snaps]");
      if (snaps && globalThis.FSKameraHistorik) (this._camlog ||= new globalThis.FSKameraHistorik(this)).billeder(snaps, this._cams());
      if (this.page === "home" && this._photos?.available) mainEl.querySelector("[data-memories]")?.replaceWith(this._photos.memories());
      // Baggrunden ligger uden for <main>, så hverken billedet eller animationerne starter forfra ved opdatering
      const oldBg = this.stage.querySelector(".seasonbg");
      if (oldBg && oldBg !== bgEl) oldBg.remove();
      if (this.page === "cal") this._fitPlan(mainEl);
      if (bgEl) {
        if (!bgEl.isConnected) mainEl.before(bgEl);
        bgEl.classList.toggle("calm", !!this.cfg.calendar.calm);
        bgEl.classList.toggle("dim", !mainEl.classList.contains("plan"));
        bgEl.classList.toggle("still", !!this.saver);
      }
      this.stage.querySelectorAll("img[data-tile]").forEach((i) => {
        if (this._badTiles?.has(i.src)) i.style.visibility = "hidden";
        else i.addEventListener("error", () => { if (i.dataset.fb && i.src !== i.dataset.fb) { i.src = i.dataset.fb; return; } (this._badTiles ||= new Set()).add(i.src); i.style.visibility = "hidden"; });
      });
      // Kameraernes billedformat læses af selve billedet, så fx en kvadratisk dørklokke får sin egen form
      this.stage.querySelectorAll("img[data-cam]").forEach((i) => {
        const learn = () => {
          const q = i.naturalWidth / i.naturalHeight, id = i.dataset.cam;
          if (!(q > 0.2 && q < 5) || Math.abs(q / (this._camRatio?.[id] || 16 / 9) - 1) < 0.02) return;
          (this._camRatio ||= {})[id] = q;
          if (this.page === "house") this._render();
        };
        if (i.complete) learn(); else i.addEventListener("load", learn, { once: true });
      });
      this._renderOverlay(now);
      if (this.page === "light") { this._sceneAttach(); if (!this.saver) this._catLife(); }
      if (this.saver) this._catPause();
    }

    _renderOverlay(now) {
      const ov = this.shadowRoot.getElementById("ov");
      const toasts = [...ov.querySelectorAll(".toast")];
      // En åben aftale-formular tegnes ikke om, når Home Assistant sender nyt – ellers forsvinder det indtastede
      if (!this.saver && ["event", "evedit"].includes(this.ui.dialog) && ov.querySelector(`form[data-f="${this.ui.dialog}"]`)) return;
      // Et åbent tidsfelt må heller ikke tegnes om, mens der vælges
      if (!this.saver && this.ui.dialog === "hpplan" && ov.contains(this.shadowRoot.activeElement) && this.shadowRoot.activeElement.matches("input")) return;
      let html = "";
      if (this.saver) html = this.vSaver(now);
      else if (this.ui.dialog === "event") html = this.vEventDialog();
      else if (this.ui.dialog === "evedit") html = this.vEditDialog();
      else if (this.ui.dialog === "shift") html = this.vShiftDialog();
      else if (this.ui.dialog === "vacation") html = this.vVacation();
      else if (this.ui.dialog === "timesheet") html = this.vTimesheet();
      else if (this.ui.dialog === "shopping") html = this.vShopping();
      else if (this.ui.dialog === "netto") html = this.vNetto();
      else if (this.ui.dialog === "sportfav") html = this.vSportFav();
      else if (this.ui.dialog === "robotmap") html = this.vRobotMap();
      else if (this.ui.dialog === "vplans") html = this.vVacPlans();
      else if (this.ui.dialog === "port") html = this.vPort();
      else if (this.ui.dialog === "hpplan") html = this.vPumpDialog();
      this._swap(ov, html, this.saver ? "saver" : this.ui.dialog);
      this._robotFill(ov);
      const vf = ov.querySelector("form.isvac");
      if (vf) this._vacPick(vf);
      toasts.forEach((t) => ov.appendChild(t));
    }

    // ------------------------------------------------------------------ widgets
    vPrice(now) {
      const pr = this._prices();
      const cur = pr.current;
      const level = cur == null || pr.mean == null ? "" : cur < pr.mean * 0.85 ? "Billig pris" : cur > pr.mean * 1.15 ? "Dyr pris" : "Normal pris";
      const cheap = this._cheapest(pr, now);
      // Ligger de billigste timer på den anden side af midnat, skal det stå der
      const when = !cheap || cheap.from.getDate() === now.getDate() ? "" : cheap.from.getHours() < 6 ? "i nat " : "i morgen ";
      return `
        <div class="between"><span class="lbl">Strøm</span>${level ? `<span class="pill" style="background:rgba(10,14,13,.38);border:1px solid #3b524d;display:flex;align-items:center;gap:7px"><i style="width:8px;height:8px;border-radius:50%;background:${pr.all.length ? this._priceColor(pr.all.map((x) => x.p))(cur) : "#8db596"}"></i>${level}</span>` : ""}</div>
        <div style="margin-top:10px" class="row"><span class="big" style="font-size:42px">${nf(cur, 2)}</span><span style="font-size:17px;color:#a7a7ad;margin-left:10px;margin-top:10px">kr/kWh inkl. tarif og moms</span></div>
        <div class="muted" style="font-size:13px;margin-top:2px">I dag ${nf(pr.min, 2)} – ${nf(pr.max, 2)} kr</div>
        ${
          cheap
            ? `<div style="margin-top:12px;height:44px;border-radius:12px;background:#1f2a28;border:1px solid #3b524d;display:flex;align-items:center;gap:10px;padding:0 16px;font-size:16px">
            <span style="color:var(--accent)">${I.bolt(16)}</span><span style="white-space:nowrap">Billigst ${when}kl. ${pad(cheap.from.getHours())}.00–${pad(cheap.to.getHours())}.00 · <b>${nf(cheap.avg, 2)} kr</b></span></div>`
            : ""
        }`;
    }

    _prices() {
      const id = this.cfg.power.price;
      const st = this.s(id);
      const attr = st?.attributes || {};
      const toHourly = (raw) => {
        if (!Array.isArray(raw)) return [];
        const by = new Map();
        for (const r of raw) {
          const t = new Date(r.hour || r.start || r.time);
          const price = parseFloat(r.price ?? r.value);
          if (isNaN(t) || isNaN(price)) continue;
          const k = new Date(t.getFullYear(), t.getMonth(), t.getDate(), t.getHours()).getTime();
          if (!by.has(k)) by.set(k, []);
          by.get(k).push(price);
        }
        return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([k, v]) => ({ t: new Date(k), p: v.reduce((a, b) => a + b, 0) / v.length }));
      };
      const today = toHourly(attr.raw_today);
      const tomorrow = attr.tomorrow_valid === false ? [] : toHourly(attr.raw_tomorrow);
      const all = [...today, ...tomorrow];
      const ps = today.map((x) => x.p);
      const cur = parseFloat(st?.state);
      return {
        today,
        tomorrow,
        all,
        current: isNaN(cur) ? null : cur,
        min: ps.length ? Math.min(...ps) : attr.today_min ?? null,
        max: ps.length ? Math.max(...ps) : attr.today_max ?? null,
        mean: ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : attr.today_mean ?? null,
      };
    }

    _cheapest(pr, now, len = 3) {
      const h0 = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours()).getTime();
      const fut = pr.all.filter((x) => x.t.getTime() >= h0);
      let best = null;
      for (let i = 0; i + len <= fut.length; i++) {
        const w = fut.slice(i, i + len);
        if (w[len - 1].t - w[0].t !== (len - 1) * 3600000) continue;
        const avg = w.reduce((a, b) => a + b.p, 0) / len;
        if (!best || avg < best.avg) best = { from: w[0].t, to: new Date(w[len - 1].t.getTime() + 3600000), avg };
      }
      return best;
    }

    // Dæmpet skala: det laveste er støvet grønt, det normale grågrønt, og kun det høje bliver rødbrunt
    _scaleStops() {
      return [[0, toneRgb("low")], [0.25, [102, 124, 117]], [0.6, toneRgb("mid")], [0.75, toneRgb("over")], [1, toneRgb("high")]];
    }
    _priceColor(list, minSpan) {
      const stops = this._scaleStops();
      const lo = Math.min(...list), hi = Math.max(...list), mid = (lo + hi) / 2;
      // Er værdierne næsten ens, holdes farverne på midten
      const span = Math.max(hi - lo, minSpan ?? Math.abs(mid) * 0.25, 0.01);
      return (v, light = 0) => {
        const x = Math.max(0, Math.min(1, 0.5 + (v - mid) / span));
        const i = Math.max(1, stops.findIndex(([at]) => x <= at));
        const [a0, c0] = stops[i - 1], [a1, c1] = stops[i], f = (x - a0) / (a1 - a0);
        return `rgb(${c0.map((c, k) => { const m = c + (c1[k] - c) * f; return Math.round(m + (255 - m) * light); }).join(",")})`;
      };
    }

    // De to dyreste og de to billigste timer, der får pris på: mindst 5 timer mellem to af samme slags
    _priceMarks(list) {
      const pick = (dir) => {
        const out = [];
        list.map((p, i) => ({ p, i })).sort((a, b) => dir * (a.p - b.p) || a.i - b.i).forEach((x) => {
          const top = [x.i - 1, x.i + 1].every((j) => list[j] == null || dir * (list[j] - x.p) >= 0);
          if (out.length < 2 && top && out.every((o) => Math.abs(o.i - x.i) >= 5)) out.push(x);
        });
        return out.map((x) => x.i);
      };
      const low = pick(1);
      return { low, high: pick(-1).filter((i) => low.every((l) => Math.abs(l - i) >= 2)) };
    }

    vPriceBars(now, height, showValues = false) {
      const pr = this._prices();
      const h0 = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() - 2).getTime();
      let bars = pr.all.filter((x) => x.t.getTime() >= h0);
      const slots = 24;
      if (!bars.length) return `<div class="muted" style="font-size:13px">Ingen prisdata – tjek ${esc(this.cfg.power.price)}</div>`;
      bars = bars.slice(0, slots);
      const ps = bars.map((x) => x.p);
      const color = this._priceColor(ps);
      const marks = this._priceMarks(ps);
      const max = Math.max(...ps);
      const barH = (p) => Math.max(14, (p / max) * (height - 40));
      const curH = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours()).getTime();
      const startH = bars[0].t.getHours();
      const w = 100 / slots;
      let html = `<div style="position:relative;height:${height}px">`;
      bars.forEach((b, i) => {
        const col = color(b.p);
        const hh = barH(b.p);
        const high = marks.high.includes(i);
        if (high || marks.low.includes(i)) {
          // Mærket står over den højeste af søjlen og dens naboer, så det aldrig ligger oven i en søjle
          const y = Math.max(...[i - 1, i, i + 1].filter((j) => bars[j]).map((j) => barH(bars[j].p)));
          html += `<div style="position:absolute;left:clamp(13px,${(i + 0.37) * w}%,calc(100% - 13px));bottom:${24 + y}px;transform:translateX(-50%);font-size:11.5px;line-height:14px;font-weight:700;z-index:1;color:${color(b.p, 0.35)}">${nf(b.p, 2)}</div>`;
        }
        html += `<div style="position:absolute;left:${i * w}%;width:${w * 0.74}%;bottom:22px;height:${hh}px;background:${col};border-radius:4px"></div>`;
        if (b.t.getTime() === curH)
          html += `<div style="position:absolute;left:${i * w - w * 0.13}%;bottom:22px;height:${height - 14}px;border-left:2px dotted #9a9aa0"></div>`;
      });
      for (let i = 0; i < slots; i++) {
        const hr = (startH + i) % 24;
        if (hr % 3 === 0) html += `<div style="position:absolute;left:${i * w}%;width:${w * 0.74}%;bottom:0;text-align:center;font-size:11px;color:#8e8e93">${pad(hr)}</div>`;
      }
      return html + `</div>`;
    }

    vWeatherSmall() {
      const we = this.cfg.weather.entity;
      const st = this.s(we);
      const a = st?.attributes || {};
      const d0 = this.data.daily[0] || {};
      const ws = this._wind(a.wind_speed, a.wind_speed_unit);
      const gust = this._wind(a.wind_gust_speed, a.wind_speed_unit);
      // Pilen peger den vej, vinden blæser. Guld fra 8 m/s (frisk vind), rødbrun fra 14 m/s (hård vind)
      const wCol = (v) => (v >= 14 ? "#c98a91" : v >= 8 ? "#c9b866" : "#abd6df");
      const wArrow = (v, deg, s) => (typeof deg === "number" ? `<span style="display:inline-flex;color:${wCol(v)}">${I.arrow(s, (deg + 180) % 360)}</span>` : "");
      const tile = (top, d) => `<div class="tile" style="padding:7px 2px 6px;text-align:center"><div class="muted" style="font-size:12px">${top}</div><div style="height:51px;margin-top:-6px;display:flex;justify-content:center">${wIcon(d.condition, 56, false, this._wind(d.wind_speed, a.wind_speed_unit))}</div><div style="font-weight:700;font-size:14px;position:relative">${nf(d.temperature, 0)}°</div></div>`;
      const row = (list) => (list.length ? `<div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px">${list.join("")}</div>` : "");
      const hours = this.data.hourly.filter((x) => new Date(x.datetime) > new Date()).filter((x, i) => i % 2 === 0).slice(0, 6);
      return `<div style="height:100%;display:flex;flex-direction:column;justify-content:space-between">
        <div class="between"><span class="lbl">Vejret</span><button data-a="page" data-v="weather" class="muted" style="font-size:12.5px">Se mere ›</button></div>
        <div class="row" style="gap:14px">${wIcon(st?.state, 74)}<span class="big" style="font-size:54px">${nf(a.temperature, 0)}°</span>
          <div style="margin-left:6px"><div style="font-size:19px;font-weight:500">${esc(COND[st?.state] || st?.state || "–")}</div>
          <div class="muted" style="font-size:13px">Min <span style="color:#abd6df">${nf(d0.templow, 0)}°</span> · Max <span style="color:#c9b866">${nf(d0.temperature, 0)}°</span></div>
          ${ws == null ? "" : `<div class="row muted" style="font-size:13px;gap:5px;margin-top:3px">${wArrow(ws, a.wind_bearing, 13)}<span><b style="color:#eee;font-weight:600">${nf(ws, 0)} m/s</b>${typeof a.wind_bearing === "number" ? ` fra ${bearingTxt(a.wind_bearing)}` : ""}${gust != null ? ` · stød ${nf(gust, 0)}` : ""}</span></div>`}</div></div>
        ${row(hours.map((d) => tile(`${pad(new Date(d.datetime).getHours())}.00`, d)))}
        ${row(this.data.daily.slice(0, 6).map((d) => { const t = new Date(d.datetime); return tile(`${DAYS[t.getDay()].slice(0, 3)} ${t.getDate()}.`, d); }))}
      </div>`;
    }

    _wind(v, unit) {
      if (v == null) return null;
      const u = (unit || this._hass?.config?.unit_system?.wind_speed || "km/h").toLowerCase();
      if (u.includes("km")) return v / 3.6;
      if (u.includes("mph")) return v * 0.447;
      if (u.includes("kn")) return v * 0.514;
      return v;
    }

    _rooms() {
      const seen = new Set();
      const out = [];
      for (const f of this.cfg.heating.floors || [])
        for (const r of f.rooms || []) {
          if (!r.climate || r.part || seen.has(r.name)) continue;
          seen.add(r.name);
          out.push(r);
        }
      for (const r of this.cfg.heating.extra || []) if (r.climate && !seen.has(r.name)) out.push(r);
      return out;
    }
    _roomInfo(r) {
      const cur = r.sensor ? this.n(r.sensor) : parseFloat(this.a(r.climate, "current_temperature"));
      const tgt = parseFloat(this.a(r.climate, "temperature"));
      const heating = this.a(r.climate, "hvac_action") === "heating";
      let status = isNaN(cur) ? "Ingen data" : "";
      if (!isNaN(cur) && !isNaN(tgt)) status = cur < tgt - 0.3 ? "Under mål" : cur > tgt + 0.3 ? "Over mål" : "Ved mål";
      return { cur: isNaN(cur) ? null : cur, tgt: isNaN(tgt) ? null : tgt, heating, status };
    }

    vHeatRooms() {
      const order = this.cfg.heating.overview || [];
      const rank = (r) => (order.includes(r.name) ? order.indexOf(r.name) : order.length);
      const rooms = this._rooms().sort((a, b) => rank(a) - rank(b));
      const heating = rooms.filter((r) => this._roomInfo(r).heating).length;
      const tile = (r) => {
        const i = this._roomInfo(r);
        return `<button data-a="room" data-v="${esc(r.name)}" style="min-width:0;padding:0 2px;border-radius:10px;text-align:center;line-height:1;display:flex;flex-direction:column;justify-content:center;gap:3px;background:${i.heating ? "rgba(109,136,131,.45)" : "rgba(10,14,13,.38)"}">
          <span class="ellipsis" style="width:100%;font-size:10.8px;letter-spacing:-.25px;line-height:13px;color:#d0d5d3">${esc(r.name)}</span>
          <b style="font-size:15px;color:${i.heating ? "#a9cbc5" : "#f4f4f5"}">${nf(i.cur, 1)}°</b>
          <span class="muted" style="font-size:10.5px">${i.status === "Ingen data" ? "ingen data" : `mål ${nf(i.tgt, 1)}°`}</span></button>`;
      };
      return `<div style="height:100%;display:flex;flex-direction:column;gap:7px">
        <div class="between"><span class="lbl">Varme</span><span style="font-size:12.5px"><span style="color:var(--accent)">● ${heating} varmer</span> <button data-a="page" data-v="heat" class="muted">· Indstil ›</button></span></div>
        <div style="flex:1;min-height:0;display:grid;grid-template-columns:repeat(${Math.max(1, Math.ceil(rooms.length / 2))},minmax(0,1fr));grid-auto-rows:minmax(0,1fr);gap:6px">${rooms.map(tile).join("")}</div>
      </div>`;
    }

    vWaste() {
      const today = startOfDay(new Date());
      const W = this.cfg.waste || [];
      return `<div style="display:grid;grid-template-columns:repeat(${Math.max(1, Math.min(5, W.length))},minmax(0,1fr));gap:8px">${W
        .map((w) => {
          const st = this.v(w.entity);
          let days = null;
          if (st != null) {
            if (/^\d+$/.test(st)) days = +st;
            else {
              const d = new Date(st.length <= 10 ? st + "T00:00:00" : st);
              if (!isNaN(d)) days = Math.round((startOfDay(d) - today) / 86400000);
            }
            const dt = this.a(w.entity, "days_to") ?? this.a(w.entity, "days");
            if (days == null && dt != null) days = +dt;
          }
          const when = days == null ? null : addDays(today, days);
          const rel = days == null ? "afventer data" : days === 0 ? "i dag" : days === 1 ? "i morgen" : `om ${days} dage`;
          const hot = days != null && days <= 1;
          return `<div class="tile" style="padding:8px 6px;text-align:center;min-width:0;${hot ? "border:1px solid #b7ae66;" : ""}"><div style="font-size:22px;line-height:1;display:flex;gap:2px;justify-content:center;height:22px">${w.icons && w.icons.length ? w.icons.map((k) => picto(k, w.icons.length > 2 ? 19 : 22)).join("") : esc(w.icon || wasteIcon(w.name))}</div><div class="ellipsis" style="font-size:12px;color:#a7a7ad;margin-top:4px">${esc(w.name)}</div><div style="font-weight:700;font-size:13.5px;margin-top:1px">${when ? `${DAYS[when.getDay()].slice(0, 3)} ${when.getDate()}/${when.getMonth() + 1}` : "–"}</div><div style="font-size:11.5px;color:${hot ? "#e3d68e" : "#8e8e93"}">${rel}</div></div>`;
        })
        .join("")}</div>`;
    }

    _upcoming(now, n = 3) {
      const t0 = startOfDay(now);
      return this.data.events.filter((e) => e.end > now && !(e.allDay && e.start <= t0)).slice(0, n);
    }
    _todayAllDay(now) {
      return this.data.events.find((e) => e.allDay && e.start <= now && e.end > now) || this.data.events.find((e) => !e.allDay && sameDay(e.start, now) && e.end > now);
    }

    // ------------------------------------------------------------------ pages
    pHome(now) {
      const today = this._todayAllDay(now);
      const up = this._upcoming(now, 4).filter((e) => e !== today).slice(0, this.vEvMiss() && today ? 3 : 4);
      const bat = this.n(this.ce("battery"));
      const cab = this._carCable();
      const inside = this.n(this.ce("inside_temp"));
      const locked = this.v(this.ce("lock")) === "locked";
      const climOn = !/^(off|unknown|unavailable|undefined)$/.test(String(this.v(this.ce("climate"))));
      const isOn = (k) => !/^(off|fra|unknown|unavailable|undefined|null|)$/i.test(String(this.v(this.ce(k))));
      const seatOn = isOn("seat_fl");
      const charging = this.v(this.ce("charge_switch")) === "on";
      const range = this.n(this.ce("range"));
      const carBtn = (act, on, icon, text) => `<button ${act} class="btn" style="height:47px;padding:0 2px;flex-direction:column;gap:3px;font-size:11px;line-height:1;white-space:nowrap;${on ? "background:#45605a;border-color:#8fb3ad;color:#fff" : ""}">${icon(17)}${text}</button>`;
      const mp = this.s(this.player());
      const playing = mp?.state === "playing";
      const todo = this.data.todo.filter((i) => i.status === "needs_action").length;
      const nettoN = this.netto()?.length || 0;
      const C1 = 0, C2 = 419, C3 = 837, W = 411;
      // Fælles rækker, så boksene flugter på tværs af de tre kolonner. Bilen fylder række 2 og 3.
      const R1 = "top:0;height:368px", R2 = "top:377px;height:151px", R3 = "top:537px;height:111px", R23 = "top:377px;height:271px";
      return `
      <div class="card" style="left:${C1}px;width:${W}px;${R1}">
        <div class="between"><span class="lbl accent">Kommende · fælles</span><button data-a="page" data-v="cal" class="muted" style="font-size:12.5px">Kalender ›</button></div>
        ${this.vEvMiss() ? `<div class="row" style="font-size:12.5px;margin-top:6px">${this.vEvMiss()}</div>` : ""}
        ${
          today
            ? `<div style="margin-top:14px;border-radius:12px;padding:12px 16px;background:linear-gradient(90deg,#9cbdb7,#6d8883)"><div style="font-size:12.5px;color:#0f1c1a">I DAG · ${today.allDay ? "Hele dagen" : hhmm(today.start)}</div><div style="font-size:21px;font-weight:700;color:#0b1513">${esc(today.title)}</div></div>`
            : `<div style="margin-top:14px;border-radius:12px;padding:16px;background:rgba(10,14,13,.38)" class="muted">Intet i dag</div>`
        }
        <div style="margin-top:8px">${up
          .map(
            (e) => `<div class="row sep" style="gap:14px;padding:8px 0">
            <div style="width:40px;height:40px;border-radius:8px;background:rgba(10,14,13,.38);text-align:center;line-height:1.05;padding-top:4px;border-left:3px solid ${esc(e.color || "#6d8883")}"><div style="font-weight:700;font-size:16px">${e.start.getDate()}</div><div class="muted" style="font-size:10px">${MON3[e.start.getMonth()].toUpperCase()}</div></div>
            <div style="min-width:0"><div class="ellipsis" style="font-weight:600;font-size:14.5px">${evT(e)}</div><div class="muted" style="font-size:12.5px">${cap(DAYS[e.start.getDay()])} · ${e.allDay ? "hele dagen" : hhmm(e.start)}${isHoliday(e) ? ` · <span style="color:#c2777f">Helligdag</span>` : e.waste ? ` · <span style="color:#8e8e93">Tømning</span>` : e.who ? ` · <span style="color:${esc(e.color)}">${esc(e.who)}</span>` : ""}</div></div></div>`
          )
          .join("")}</div>
      </div>

      <div style="position:absolute;left:${C1}px;width:${W}px;${R2}"><div data-memories class="muted" style="height:100%;border-radius:16px;background:#1b2523;display:flex;align-items:center;justify-content:center;font-size:14px">Dagens minder er på vej</div></div>

      <div class="card" style="left:${C1}px;width:${W}px;${R3};padding:12px 14px">
        <div class="row" style="gap:14px;height:100%">
          <div style="width:62px;height:62px;border-radius:10px;background:#26332f;display:flex;align-items:center;justify-content:center;overflow:hidden;flex:none">${
            safeUrl(mp?.attributes?.entity_picture) ? `<img src="${esc(mp.attributes.entity_picture)}" style="width:100%;height:100%;object-fit:cover">` : I.note(24)
          }</div>
          <div style="flex:1;min-width:0"><div class="lbl accent">Spotify</div><div class="ellipsis" style="font-weight:700;font-size:16.5px">${esc(mp?.attributes?.media_title || "Ingen musik lige nu")}</div><div class="muted ellipsis" style="font-size:13px">${esc(mp?.attributes?.media_artist || "Start Spotify på en højttaler")}</div></div>
          <button data-a="mp" data-v="media_previous_track" class="btn" style="width:44px;height:44px">${I.prev(16)}</button>
          <button data-a="mp" data-v="media_play_pause" class="btn" style="width:46px;height:44px;background:#f4f4f5;color:#111">${playing ? I.pause(18) : I.play(18)}</button>
          <button data-a="mp" data-v="media_next_track" class="btn" style="width:44px;height:44px">${I.next(16)}</button>
        </div>
      </div>

      <div class="card" style="left:${C2}px;width:${W}px;${R1}">${this.vPrice(now)}<div style="position:absolute;left:18px;right:18px;bottom:12px">${this.vPriceBars(now, 134)}</div></div>

      <div class="card" style="left:${C2}px;width:${W}px;${R23}">
        <div class="between"><span class="row" style="gap:10px"><span class="lbl">${esc(this.cfg.car.name)}</span></span>${this._carLockPill()}</div>
        <div class="row" style="justify-content:space-between;height:80px;margin-top:0">
          <div style="white-space:nowrap"><span class="big" style="font-size:38px">${nf(bat, 0)}</span><span style="color:var(--accent);font-weight:700;font-size:18px">%</span>${range ? `<span class="muted" style="font-size:13px;margin-left:8px">${nf(range, 0)} km</span>` : ""}
            <div class="muted" style="font-size:12.5px;margin-top:4px">${charging ? "Lader" : cab ? "Tilsluttet" : cab == null ? "Kabel ukendt" : "Ikke tilsluttet"} · Kabine ${nf(inside, 0)}°</div></div>
          <div style="width:200px;height:76px;margin-right:16px">${this.carVis()}</div></div>
        <div class="bar" style="margin-top:9px"><i style="width:${bat || 0}%"></i></div>
        <div style="position:absolute;left:18px;right:18px;bottom:14px;display:grid;grid-template-columns:repeat(4,1fr);gap:7px">
          ${carBtn(`data-a="car_clim" data-v="${climOn ? "off" : "on"}"`, climOn, I.fan, climOn ? "Sluk klima" : "Klima")}
          ${carBtn('data-a="car_seat"', seatOn, I.seat, "Sædevarme")}
          ${carBtn('data-a="car_seat" data-v="wheel"', isOn("wheel"), I.wheel, "Ratvarme")}
          ${carBtn(`data-a="toggle" data-e="${esc(this.ce("defrost"))}" data-v="${isOn("defrost") ? "off" : "on"}"`, isOn("defrost"), I.defrost, "Afis rude")}
          ${carBtn(`data-a="car_lock" data-v="${locked ? "unlock" : "lock"}"`, locked && this.ui.unlockAsk, locked ? I.unlock : I.lock, locked ? (this.ui.unlockAsk ? "Tryk igen" : "Lås op") : "Lås")}
          ${carBtn(`data-a="toggle" data-e="${esc(this.ce("charge_switch"))}" data-v="${charging ? "off" : "on"}"`, charging, I.plug, charging ? "Stop ladning" : "Start ladning")}
          ${carBtn(`data-a="toggle" data-e="${esc(this.ce("sentry"))}" data-v="${isOn("sentry") ? "off" : "on"}"`, isOn("sentry"), I.shield, "Sentry")}
          ${carBtn(`data-a="press" data-e="${esc(this.ce("flash"))}"`, false, I.lights, "Blink lys")}
        </div>
      </div>

      <div class="card" style="left:${C3}px;width:${W}px;${R1}">${this.vWeatherSmall()}</div>
      <div class="card" style="left:${C3}px;width:${W}px;${R2};padding:12px 14px">${this.vHeatRooms()}</div>
      <div class="card" style="left:${C3}px;width:${W}px;${R3};padding:12px 14px;display:flex;flex-direction:column;justify-content:space-between">
        <div class="between"><span style="font-size:18px;font-weight:700">Hvad skal vi have?</span><span style="font-size:12.5px;color:#ddd">${todo ? `${todo} ting på listen` : "Listen er tom"}${
          nettoN ? ` · <button data-a="dialog" data-v="netto" style="color:#9fd3a8;font-weight:600;font-size:12.5px">${nettoN} madspild ›</button>` : ""
        }</span></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <button data-a="dialog" data-v="shopping" class="btn" style="height:46px;border-radius:23px;background:rgba(40,40,44,.85);color:#fff">${I.cart(18).replace("currentColor", "#fff")} Indkøbsliste</button>
          <button data-a="recipes" class="btn" style="height:46px;border-radius:23px;background:#f4f4f5;color:#111">${I.chef(18)} Opskrifter</button>
        </div>
      </div>`;
    }

    pCar() {
      const e = (k) => this.ce(k);
      const bat = this.n(e("battery"));
      const limit = this.n(e("charge_limit"));
      const amps = this.n(e("charge_current"));
      const cab = this._carCable();
      const inside = this.n(e("inside_temp"));
      const locked = this.v(e("lock")) === "locked";
      const power = this.n(e("charger_power"));
      const ttf = this.n(e("time_to_full"));
      const charging = this.v(e("charge_switch")) === "on";
      const chargingState = this.v(e("charging"));
      const odo = this.n(e("odometer"));
      const added = this.n(e("charge_energy"));
      const addedR = this.n(e("charge_range"));
      const clim = this.s(e("climate"));
      const climOn = !!clim && !/^(off|unknown|unavailable)$/.test(clim.state);
      const tgt = clim?.attributes?.temperature;
      const defrost = this.v(e("defrost")) === "on";
      // Dæktryk vises altid i bar. Home Assistant kan levere psi eller kPa; mangler enheden, afgøres den af tallets størrelse
      const tire = (k) => {
        const v = this.n(e(k));
        if (v == null || isNaN(v)) return v;
        const u = String(this.a(e(k), "unit_of_measurement") || (v > 100 ? "kpa" : v > 10 ? "psi" : "bar")).toLowerCase();
        return u === "psi" ? v * 0.0689476 : u === "kpa" ? v / 100 : v;
      };
      const seatRow = (label, key, opts, labels) => {
        const st = this.s(e(key));
        const cur = st?.state;
        const options = st?.attributes?.options || opts;
        return `<div class="row" style="gap:8px;margin-top:10px"><div style="width:90px;font-size:14px">${label}</div>${options
          .slice(0, 4)
          .map((o, i) => {
            const on = o === cur;
            const n4 = Math.min(4, options.length);
            return `<button data-a="sel" data-e="${esc(e(key))}" data-v="${esc(o)}" class="btn" style="flex:1;height:44px;${tempBtn(n4 > 1 ? i / (n4 - 1) : 1, on)}">${labels[i] || esc(o)}</button>`;
          })
          .join("")}</div>`;
      };
      const secRow = (k, key) => {
        const o = this._carOpen(key);
        return `<div class="between" style="font-size:14px;margin-top:8px"><span>${k}</span><b style="color:${o == null ? "#8e8e93" : o ? "#b9737b" : "#8db596"}">${o == null ? "Ukendt" : o ? "Åben" : "Lukket"}</b></div>`;
      };
      const fmtTtf = ttf ? `${Math.floor(ttf)} t ${Math.round((ttf % 1) * 60)} min` : "–";
      const live = this._hass?.states?.[e("status")]?.state;
      const asleep = live !== "on";
      const since = this._carSeen();
      const sinceTxt = since ? (sameDay(since, new Date()) ? "kl. " : `${since.getDate()}/${since.getMonth() + 1} kl. `) + hhmm(since) : "";
      const sleepPill = asleep
        ? `<button data-a="press" data-e="${esc(e("wake"))}" class="pill" style="background:var(--card2);border:1px solid #45605a;color:#8fb3ad;cursor:pointer" title="Vækker bilen, så data hentes">💤 Sover · Væk bilen</button>`
        : "";
      return `
      <div class="card" style="left:0;top:0;width:411px;height:648px">
        <div class="between"><span class="lbl">${esc(this.cfg.car.name)}</span><span class="row" style="gap:6px">${sleepPill}${this._carLockPill()}</span></div>
        <div style="height:200px;margin:6px 20px 0">${this.carVis()}</div>
        <div class="between" style="align-items:baseline;margin-top:6px"><div><span class="big" style="font-size:52px">${nf(bat, 0)}</span> <span style="color:var(--accent);font-weight:700;font-size:20px">%</span></div><span class="muted" style="font-size:13px">Ladegrænse ${nf(limit, 0)} %</span></div>
        <div class="bar" style="height:9px;margin-top:4px"><i style="width:${bat || 0}%"></i></div>
        <div style="font-size:13px;margin-top:8px;color:#ddd">${cab ? "Tilsluttet" : cab == null ? "Kabel ukendt" : "Ikke tilsluttet"} · Kabine ${nf(inside, 0)}°${asleep && sinceTxt ? `<span class="muted"> · data fra ${sinceTxt}</span>` : ""}</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px">
          <div class="tile"><div class="k">Kørt</div><div class="v">${odo == null ? "–" : nf(odo, 0) + " km"}</div></div>
          <div class="tile"><div class="k">Sidste ladning</div><div class="v">${added == null ? "–" : nf(added, 1) + " kWh"}</div></div>
          <div class="tile"><div class="k">Tilføjet</div><div class="v">${addedR == null ? "–" : "+" + nf(addedR, 0) + " km"}</div></div>
        </div>
        <div style="position:absolute;left:16px;right:16px;bottom:16px;display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <button data-a="car_clim" data-v="${climOn ? "off" : "on"}" class="btn ${climOn ? "c-down" : "c-up"}" style="height:50px">${I.fan(16)} ${climOn ? "Sluk klima" : "Tænd klima"}</button>
          <button data-a="car_lock" data-v="${locked ? "unlock" : "lock"}" class="btn ${locked && this.ui.unlockAsk ? "c-down" : ""}" style="height:50px">${I.lock(16)} ${locked ? (this.ui.unlockAsk ? "Tryk igen" : "Lås op") : "Lås"}</button>
          <button data-a="press" data-e="${esc(e("flash"))}" class="btn" style="height:50px">${I.lights(16)} Blink lys</button>
          <button data-a="press" data-e="${esc(e("honk"))}" class="btn" style="height:50px">${I.pin(16)} Find bil (dyt)</button>
        </div>
      </div>

      <div class="card" style="left:419px;top:0;width:411px;height:370px">
        <div class="between"><span class="lbl">Ladning</span><span class="pill">● ${charging ? "Lader" : cab ? "Tilsluttet" : cab == null ? "Ukendt" : "Ledig"}</span></div>
        <div style="font-size:14px;margin-top:12px;color:#ddd">${esc(this.cfg.car.charger_name)} · ${cab ? "kabel tilsluttet" : cab == null ? "kabel ukendt" : "kabel ikke tilsluttet"}</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px">
          <div class="tile"><div class="k">Effekt</div><div class="v">${nf(power, 1)} kW</div></div>
          <div class="tile"><div class="k">Tid tilbage</div><div class="v">${charging ? fmtTtf : "–"}</div></div>
          <div class="tile"><div class="k">Status</div><div class="v ellipsis">${esc(CHG[String(chargingState).toLowerCase()] || (chargingState && !/^(unknown|unavailable)$/.test(chargingState) ? cap(String(chargingState)) : "–"))}</div></div>
        </div>
        <div class="muted" style="font-size:12.5px;margin-top:10px">Sidste ladning ${added == null ? "–" : nf(added, 1) + " kWh"}</div>
        ${[
          ["Ladegrænse", "charge_limit", limit, "%", 5],
          ["Ladestrøm", "charge_current", amps, "A", 1],
        ]
          .map(
            ([l, k, v, u, step]) => `<div class="between" style="margin-top:12px"><span style="font-size:14px">${l}</span><div class="row" style="gap:10px">
          <button data-a="num" data-e="${esc(e(k))}" data-v="${-step}" class="btn c-down" style="width:46px;height:42px">−</button>
          <b style="width:80px;text-align:center;font-size:20px">${nf(v, 0)} ${u}</b>
          <button data-a="num" data-e="${esc(e(k))}" data-v="${step}" class="btn c-up" style="width:46px;height:42px">+</button></div></div>`
          )
          .join("")}
        <button data-a="toggle" data-e="${esc(e("charge_switch"))}" data-v="${charging ? "off" : "on"}" class="btn ${charging ? "c-down" : "c-up"}" style="width:100%;height:46px;margin-top:12px">${I.plug(16)} ${charging ? "Stop ladning" : "Start ladning"}</button>
      </div>

      <div class="card" style="left:419px;top:379px;width:411px;height:269px">
        <div class="lbl">Dæktryk</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px">
          ${[
            ["Venstre for", "tire_fl"],
            ["Højre for", "tire_fr"],
            ["Venstre bag", "tire_rl"],
            ["Højre bag", "tire_rr"],
          ]
            .map(([l, k]) => `<div class="tile" style="height:88px"><div class="k">${l}</div><div class="v" style="font-size:25px;margin-top:6px">${nf(tire(k), 1)} <small>bar</small></div></div>`)
            .join("")}
        </div>
      </div>

      <div class="card" style="left:837px;top:0;width:411px;height:189px">
        <div class="between"><span class="lbl">Klima</span><span class="pill">${climOn ? "Tændt" : "Slukket"}</span></div>
        <div class="muted" style="font-size:13px;margin-top:8px">Kabine nu ${nf(inside, 0)}°</div>
        <div class="between" style="margin-top:8px"><span style="font-size:14px">Måltemperatur</span><div class="row" style="gap:10px">
          <button data-a="car_temp" data-v="-0.5" class="btn" style="width:46px;height:42px;${tempBtn(0, false)};opacity:1">−</button><b style="width:80px;text-align:center;font-size:20px">${nf(tgt, 1)}°</b><button data-a="car_temp" data-v="0.5" class="btn" style="width:46px;height:42px;${tempBtn(1, false)};opacity:1">+</button></div></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px">
          <button data-a="car_clim" data-v="${climOn ? "off" : "on"}" class="btn ${climOn ? "c-down" : "c-up"}">${I.fan(16)} ${climOn ? "Sluk klima" : "Tænd klima"}</button>
          <button data-a="toggle" data-e="${esc(e("defrost"))}" data-v="${defrost ? "off" : "on"}" class="btn ${defrost ? "c-up sel" : ""}">${I.defrost(16)} Forrude</button>
        </div>
      </div>

      <div class="card" style="left:837px;top:198px;width:411px;height:291px">
        <div class="lbl">Sæder og rat</div>
        ${seatRow("Fører", "seat_fl", ["off", "low", "medium", "high"], ["Fra", "1", "2", "3"])}
        ${seatRow("Passager", "seat_fr", ["off", "low", "medium", "high"], ["Fra", "1", "2", "3"])}
        ${seatRow("Bag venstre", "seat_rl", ["off", "low", "medium", "high"], ["Fra", "1", "2", "3"])}
        ${seatRow("Rat", "wheel", ["off", "low", "high"], ["Fra", "Lav", "Høj"])}
      </div>

      <div class="card" style="left:837px;top:498px;width:411px;height:150px">
        <div class="lbl">Sikkerhed</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;column-gap:24px;margin-top:6px">
          ${secRow("Døre", "doors")}${secRow("Bagklap", "trunk")}
          ${secRow("Vinduer", "windows")}${secRow("Frunk", "frunk")}
          <div class="between" style="font-size:14px;margin-top:8px"><span>Sentry</span><button data-a="toggle" data-e="${esc(e("sentry"))}" data-v="${this.v(e("sentry")) === "on" ? "off" : "on"}"><b style="color:${this.v(e("sentry")) === "on" ? "#8db596" : "#8e8e93"}">${{ on: "Til", off: "Fra" }[this.v(e("sentry"))] || "Ukendt"}</b></button></div>
        </div>
      </div>`;
    }

    pHeat() {
      const rooms = this._rooms();
      // Start på et rum med data: først det foretrukne, ellers det første, der har en termostat
      const pref = [this.cfg.heating.overview?.[0], ...rooms.map((r) => r.name)].map((n) => rooms.find((r) => r.name === n)).filter(Boolean);
      if (!this.ui.room && pref[0] && rooms.some((r) => this._hass.states[r.climate])) this.ui.room = (pref.find((r) => this._roomInfo(r).cur != null) || pref[0]).name;
      const sel = rooms.find((r) => r.name === this.ui.room) || rooms[0];
      if (sel && Date.now() - (this._histLoading?.[sel.name] || 0) > 6e5) {
        this._histLoading = { ...(this._histLoading || {}), [sel.name]: Date.now() };
        this._loadRoomHist(sel);
      }
      const floors = this.cfg.heating.floors || [];
      const one = floors.length === 1;
      const plan = floors
        .slice(0, 2)
        .map((f, fi) => {
          // Rum uden for stueplanen (udestuen) får målene fra opsætningen eller 3D-huset
          const extra = fi ? [] : (this.cfg.heating.extra || []).map((r) => (r.x != null ? r : { ...HOUSE3D.rooms.find((q) => q.name === r.name && !q.part), ...r })).filter((r) => r.climate && r.x != null);
          const FW = Math.max(f.w || 100, ...extra.map((r) => r.x + r.w)), FH = Math.max(f.h || 60, ...extra.map((r) => r.y + r.h));
          const fW = one ? 780 : 620;
          const fH = Math.min(one ? 520 : 290, (fW * FH) / FW);
          const sx = fW / FW, sy = fH / FH;
          let rects = "";
          let labels = "";
          for (const r of [...(f.rooms || []), ...extra]) {
            const x = r.x * sx, y = r.y * sy, w = r.w * sx, h = r.h * sy;
            if (r.outdoor) {
              rects += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#hatch)" stroke="#3a3a3f" stroke-dasharray="3 3"/>`;
              labels += `<text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" fill="#6b6b70" font-size="10" letter-spacing="2">${esc(r.name.toUpperCase())}</text>`;
              continue;
            }
            const info = r.climate ? this._roomInfo(r) : null;
            const selected = sel && r.name === sel.name && r.climate;
            const fill = !info ? "#17201e" : info.status === "Under mål" ? "url(#gBlue)" : info.status === "Over mål" ? "url(#gOrange)" : info.status === "Ved mål" ? "url(#gBeige)" : "#1a201f";
            rects += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${selected ? "#6d8883" : "#7c7f86"}" stroke-width="${selected ? 3 : 4}" ${r.climate ? `data-a="room" data-v="${esc(r.name)}" style="cursor:pointer"` : ""}/>`;
            if (r.part) continue;
            const cx = x + w / 2, cy = y + h / 2;
            if (info) {
              const small = w < 110 || h < 110;
              const tiny = w < 75;
              const nm = tiny ? r.name.replace(/værelse/i, "v.") : r.name;
              labels += `<g pointer-events="none"><text x="${cx}" y="${cy - (small ? 16 : 24)}" text-anchor="middle" fill="#e8e8ea" font-size="${tiny ? 8.5 : 10.5}" font-weight="700" letter-spacing="${tiny ? 0.8 : 1.8}">${esc(nm.toUpperCase())}</text>
                <text x="${cx}" y="${cy + (small ? 6 : 12)}" text-anchor="middle" fill="#fff" font-size="${tiny ? 17 : small ? 22 : 32}" font-weight="700">${nf(info.cur, 1)}°</text>
                <text x="${cx}" y="${cy + (small ? 22 : 34)}" text-anchor="middle" fill="#dedcc3" font-size="${tiny ? 9.5 : 11}">${info.status === "Ingen data" ? "ingen data" : this.v(r.climate) === "off" ? "slukket" : `${info.heating ? "● " : ""}mål ${nf(info.tgt, 1)}°`}</text></g>`;
            } else labels += `<text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="#6b6b70" font-size="10" letter-spacing="1.6" pointer-events="none">${esc(r.name.toUpperCase())}</text>`;
          }
          return `<div style="margin:${fi ? 16 : one ? (extra.length ? 90 : 130) : 0}px 0 0 ${one ? 24 : 100}px"><div class="lbl" style="font-size:10.5px;margin-bottom:10px">${esc(f.name)}${fi === 0 ? ` <span style="text-transform:none;letter-spacing:0;color:#6b6b70">· tryk på et farvet rum</span>` : ""}</div>
            <svg width="${fW}" height="${fH}" viewBox="-4 -4 ${fW + 8} ${fH + 8}" style="overflow:visible">
            <defs><radialGradient id="gBeige"><stop offset="0" stop-color="#3b524d"/><stop offset="1" stop-color="#1d2826"/></radialGradient>
            <radialGradient id="gOrange"><stop offset="0" stop-color="#5e3a3f"/><stop offset="1" stop-color="#2a1c1f"/></radialGradient>
            <radialGradient id="gBlue"><stop offset="0" stop-color="#2f4a66"/><stop offset="1" stop-color="#1c2530"/></radialGradient>
            <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="#2c2c30" stroke-width="3"/></pattern></defs>
            ${rects}${labels}</svg></div>`;
        })
        .join("");
      const si = sel ? this._roomInfo(sel) : {};
      const pump = !!sel && this._isPump(sel.climate);
      const hist = sel ? this.data.roomHist[sel.name] || [] : [];
      const all = rooms.map((r) => ({ r, i: this._roomInfo(r) })).filter((x) => x.i.cur != null);
      const avg = all.length ? all.reduce((a, b) => a + b.i.cur, 0) / all.length : null;
      const heatingRooms = all.filter((x) => x.i.heating);
      const cold = all.slice().sort((a, b) => a.i.cur - b.i.cur)[0];
      const warm = all.slice().sort((a, b) => b.i.cur - a.i.cur)[0];
      return `
      <div class="card" style="left:0;top:0;width:832px;height:648px;padding:16px 0">
        <div style="position:absolute;right:28px;top:18px;display:flex;gap:16px;font-size:11.5px;color:#a7a7ad">
          <span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#8fc0cb"></i> Under mål</span>
          <span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#6d8883"></i> Ved mål</span>
          <span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#885359"></i> Over mål</span></div>
        ${plan}
      </div>
      ${pump ? this.vPump(sel, si, hist) : `<div class="card" style="left:841px;top:0;width:407px;height:404px">
        <div class="between"><span class="lbl">Valgt rum</span><span class="pill">${si.status === "Ingen data" ? "Ingen data" : si.heating ? "Varmer" : "Hviler"}</span></div>
        <div style="font-size:24px;font-weight:700;margin-top:4px">${esc(sel?.name || "–")}</div>
        <div class="muted" style="font-size:13px">${esc(sel?.desc || "")}</div>
        <div class="row" style="align-items:flex-end;gap:10px;margin-top:2px"><span class="big" style="font-size:56px;line-height:1.05">${nf(si.cur, 1)}°</span><span style="color:#dedcc3;font-weight:600;font-size:14px;margin-bottom:14px">${si.status === "Ingen data" ? "Ingen termostat i Home Assistant" : esc(si.status || "")}</span></div>
        <div class="tile between" style="margin-top:6px;padding:12px 14px"><div><div class="k">Måltemperatur</div><div style="font-size:23px;font-weight:700"><span style="color:#c9b866;font-size:14px">●</span> ${nf(si.tgt, 1)}°</div></div>
          <div class="row" style="gap:10px"><button data-a="room_t" data-v="-0.5" class="btn" ${si.tgt == null ? "disabled" : ""} style="width:58px;height:58px;font-size:24px;${tempBtn(0, false)};opacity:${si.tgt == null ? 0.3 : 1}">−</button><button data-a="room_t" data-v="0.5" class="btn" ${si.tgt == null ? "disabled" : ""} style="width:58px;height:58px;font-size:24px;${tempBtn(1, false)};opacity:${si.tgt == null ? 0.3 : 1}">+</button></div></div>
        ${this.vTempBars(hist, si.tgt, 84)}
      </div>
`}
      ${pump && this._hpSelect(sel.climate) ? this.vPumpPlan(sel) : `<div class="card" style="left:841px;top:413px;width:407px;height:235px">
        <div class="lbl">Hele huset</div>
        <div class="hh" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px">
          <div class="tile"><div class="k">Gennemsnit</div><div class="v">${nf(avg, 1)}°</div><div class="k">${all.length} ${all.length === 1 ? "zone" : "zoner"}</div></div>
          <div class="tile"><div class="k">Varmer nu</div><div class="v"><span style="color:var(--accent)">${heatingRooms.length}</span> <small>/ ${all.length}</small></div><div class="k ellipsis">${esc(heatingRooms.map((x) => x.r.name).join(", ") || "Ingen")}</div></div>
          <div class="tile"><div class="k">Koldeste</div><div class="v">${nf(cold?.i.cur, 1)}°</div><div class="k">${esc(cold?.r.name || "–")}</div></div>
          <div class="tile"><div class="k">Varmeste</div><div class="v">${nf(warm?.i.cur, 1)}°</div><div class="k">${esc(warm?.r.name || "–")}</div></div>
        </div>
      </div>`}`;
    }

    // Seneste døgn som timesøjler i samme farveskala som elpris og forbrug; måltemperaturen er den stiplede linje
    vTempBars(pts, target, height) {
      const head = (t) => `<div class="between" style="margin-top:10px;font-size:13px"><span class="muted">Seneste døgn</span><span class="muted">${t}</span></div>`;
      const HR = 3600000, now = Date.now(), first = new Date().setMinutes(0, 0, 0) - 23 * HR;
      // Gennemsnit pr. time, vægtet efter hvor længe hver måling gjaldt
      const bars = Array.from({ length: 24 }, (_, i) => {
        const a = first + i * HR, b = Math.min(a + HR, now);
        let sum = 0, dur = 0;
        pts.forEach((p, k) => {
          const d = Math.min(b, pts[k + 1]?.t ?? now) - Math.max(a, p.t);
          if (d > 0) { sum += p.v * d; dur += d; }
        });
        return { v: dur ? sum / dur : null, h: new Date(a).getHours() };
      });
      const vals = bars.map((x) => x.v).filter((v) => v != null);
      if (!vals.length) return head("") + `<div class="muted" style="height:${height}px;font-size:13px;padding-top:20px;text-align:center">Ingen målinger</div>`;
      // Temperaturer ligger tæt, så søjlerne begynder lidt under den laveste værdi i stedet for ved 0°
      const all = target == null ? vals : [...vals, target];
      const lo = Math.min(...all) - 1, hi = Math.max(...all), H = height - 32;
      const px = (v) => Math.max(5, ((v - lo) / (hi - lo)) * H);
      const color = this._priceColor(vals, 2), w = 100 / 24;
      const marks = Math.max(...vals) - Math.min(...vals) < 0.2 ? { low: [], high: [] } : this._priceMarks(bars.map((x) => x.v ?? NaN));
      const html = bars.map((x, i) => {
        if (x.v == null) return "";
        const y = Math.max(...[i - 1, i, i + 1].map((j) => (bars[j]?.v == null ? 0 : px(bars[j].v))));
        const mark = marks.low[0] === i || marks.high[0] === i ? `<div style="position:absolute;left:clamp(13px,${(i + 0.37) * w}%,calc(100% - 13px));bottom:${18 + y}px;transform:translateX(-50%);font-size:11.5px;line-height:14px;font-weight:700;color:${color(x.v, 0.35)}">${nf(x.v, 1)}°</div>` : "";
        return `${mark}<div style="position:absolute;left:${i * w}%;width:${w * 0.74}%;bottom:17px;height:${px(x.v)}px;background:${color(x.v)};border-radius:4px"></div>`;
      }).join("");
      const ticks = bars.map((x, i) => (x.h % 3 ? "" : `<div style="position:absolute;left:${i * w}%;width:${w * 0.74}%;bottom:0;display:flex;justify-content:center;font-size:11px;line-height:13px;color:#8e8e93">${pad(x.h)}</div>`)).join("");
      const line = target == null ? "" : `<div style="position:absolute;left:0;right:0;bottom:${17 + px(target)}px;border-top:1.5px dashed #c9b866"></div>`;
      const v = pts.map((x) => x.v);
      return head(`min ${nf(Math.min(...v), 1)}° · max ${nf(Math.max(...v), 1)}°`) + `<div style="position:relative;height:${height}px">${html}${line}${ticks}</div>`;
    }

    // ------------------------------------------------------------------ varmepumpe (Daikin Onecta)
    _isPump(id) {
      return (this.a(id, "hvac_modes") || []).includes("cool");
    }
    // Enhedens øvrige entiteter: valg af tidsplan (select) og kontoens opdater-knap
    _hpSelect(id) {
      const R = this._hass.entities || {}, dev = R[id]?.device_id;
      return dev ? Object.values(R).find((e) => e.device_id === dev && e.platform === "daikin_onecta" && e.translation_key === "schedule")?.entity_id : undefined;
    }
    async _hpFetch(id) {
      const r = await this._hass.callWS({ type: "call_service", domain: "daikin_onecta", service: "get_schedule_data", target: { entity_id: id }, return_response: true });
      const plans = r?.response?.[id]?.schedules;
      if (!plans) throw new Error("Daikin sendte ingen tidsplaner");
      (this.data.hp ||= {})[id] = plans;
      return plans;
    }
    // Beder Daikins sky om de nyeste data, så ændringer fra appen er med
    async _hpRefresh(wait) {
      const b = Object.values(this._hass.entities || {}).find((e) => e.platform === "daikin_onecta" && e.translation_key === "refresh");
      if (!b) return;
      const press = () => this._hass.callService("button", "press", { entity_id: b.entity_id });
      try { await press(); } catch (e) {
        // Lige efter en kommando beder integrationen om op til et halvt minuts pause, før den henter igen
        const s = +(/(\d+)\s*se[ck]/.exec(e.message || "")?.[1] || 0);
        if (!wait || !s || s > 60) throw e;
        await new Promise((r) => setTimeout(r, (s + 1) * 1000));
        await press();
      }
    }
    // Planerne i rækkefølge. opt = navnet i select-entiteten (planens navn eller nummer)
    _hpPlans(id, src) {
      const data = src || this.data.hp?.[id];
      const mode = data && ("any" in data ? "any" : Object.keys(data)[0]);
      if (!mode) return [];
      const opts = (this.a(this._hpSelect(id), "options") || []).filter((o) => o !== "off");
      return Object.entries(data[mode]).map(([sid, p], i) => {
        const name = p.name?.value && p.name.value !== "undefined" ? p.name.value : "";
        return { mode, sid, p, name: name || `Tidsplan ${i + 1}`, short: name || String(i + 1), opt: opts.includes(name || sid) ? name || sid : opts[i], locked: !!p.meta?.isReadOnly };
      });
    }
    _hpActs(p, day) {
      return Object.entries(p.actions?.[day] || {}).sort(([a], [b]) => (a < b ? -1 : 1)).map(([t, x]) => ({ t, min: +t.slice(0, 2) * 60 + +t.slice(3, 5), x }));
    }
    _hpText(x) {
      if (!x) return "–";
      const quiet = x.fanSpeed?.currentMode === "quiet" ? " · stille" : "";
      return x.operationMode === "off" ? "Slukker" : `${HP_MODES[x.operationMode] || x.operationMode}${x.roomTemperature != null ? ` ${nf(x.roomTemperature, x.roomTemperature % 1 ? 1 : 0)}°` : ""}${quiet}`;
    }
    // Døgnet som et bånd: hvert felt varer til næste tidspunkt, og natten arver fra dagen før
    _hpStrip(p, di, height, nowMin) {
      let prev = null;
      for (let k = 1; k <= 7 && !prev; k++) prev = this._hpActs(p, HP_DAYS[(di + 7 - k) % 7]).pop()?.x || null;
      const acts = this._hpActs(p, HP_DAYS[di]);
      const segs = [{ min: 0, x: prev }, ...acts].map((a, i, l) => ({ ...a, to: l[i + 1]?.min ?? 1440 })).filter((a) => a.to > a.min);
      return `<div style="position:relative;height:${height}px;border-radius:8px;overflow:hidden;background:rgba(10,14,13,.38)">${segs.map(({ min, to, x }) => {
        const m = x?.operationMode, off = !m || m === "off", pc = (to - min) / 14.4;
        const bg = off ? "transparent" : m === "cooling" ? "rgb(111,146,163)" : m.startsWith("heating") ? `rgb(${tempCol(((x.roomTemperature ?? 20) - 14) / 9).join(",")})` : "#6d8883";
        const lab = pc < 7 ? "" : off ? "fra" : x.roomTemperature != null ? `${nf(x.roomTemperature, x.roomTemperature % 1 ? 1 : 0)}°` : HP_MODES[m] || "";
        return `<div style="position:absolute;left:${min / 14.4}%;width:${pc}%;top:0;bottom:0;background:${bg};border-left:${min ? "1.5px solid #121817" : "0"};display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:${off ? "#8e8e93" : "#fff"}">${lab}</div>`;
      }).join("")}${nowMin == null ? "" : `<div style="position:absolute;left:${nowMin / 14.4}%;top:0;bottom:0;border-left:2px dotted #fff"></div>`}</div>`;
    }
    _hpNext(p) {
      const n = new Date(), m = n.getHours() * 60 + n.getMinutes(), di = (n.getDay() + 6) % 7;
      for (let k = 0; k <= 7; k++) {
        const a = this._hpActs(p, HP_DAYS[(di + k) % 7]).find((x) => k || x.min > m);
        if (a) return `${k === 0 ? "" : k === 1 ? "i morgen " : `${DAYS[(di + k + 1) % 7]} `}kl. ${a.t.slice(0, 5).replace(":", ".")} · ${this._hpText(a.x)}`;
      }
      return null;
    }

    vPump(r, si, hist) {
      const id = r.climate, st = this.v(id), gone = !st || st === "unavailable" || st === "unknown", on = !gone && st !== "off", has = this.a(id, "hvac_modes") || [];
      const names = { heat: "Varme", cool: "Køling", heat_cool: "Auto", auto: "Auto", dry: "Affugter", fan_only: "Blæser" };
      const modes = ["heat", "cool", "heat_cool", "auto"].filter((m) => has.includes(m));
      const noT = gone || si.tgt == null;
      const step = (d, t, c) => `<button data-a="room_t" data-v="${d}" class="btn" ${noT ? "disabled" : ""} aria-label="${d < 0 ? "Koldere" : "Varmere"}" style="width:58px;height:52px;font-size:24px;${tempBtn(c, false)};opacity:${noT ? 0.3 : 1}">${t}</button>`;
      return `<div class="card" style="left:841px;top:0;width:407px;height:404px">
        <div class="between"><span class="lbl">Valgt rum</span><span class="pill">${gone ? "Ingen forbindelse" : on ? `Tændt · ${names[st] || esc(st)}` : "Slukket"}</span></div>
        <div class="between" style="margin-top:4px"><div style="min-width:0"><div style="font-size:24px;font-weight:700">${esc(r.name)}</div><div class="muted ellipsis" style="font-size:13px">Varmepumpe${on && si.status ? ` · ${esc(si.status.toLowerCase())}` : ""}</div></div><span class="big" style="font-size:50px;line-height:1.05">${nf(si.cur, 1)}°</span></div>
        <div class="row" style="gap:8px;margin-top:10px"><button data-a="hpmode" data-e="${esc(id)}" data-v="${on ? "off" : "on"}" class="btn ${on ? "c-down" : "c-up"}" ${gone ? "disabled" : ""} style="width:92px;height:44px">${on ? "Sluk" : "Tænd"}</button>
          <div class="lseg" style="flex:1">${modes.map((m) => `<button data-a="hpmode" data-e="${esc(id)}" data-v="${m}" class="${st === m ? "on" : ""}" ${gone ? "disabled" : ""} aria-pressed="${st === m}">${names[m]}</button>`).join("")}</div></div>
        <div class="tile between" style="margin-top:10px;padding:9px 14px"><div><div class="k">Måltemperatur</div><div style="font-size:23px;font-weight:700"><span style="color:#c9b866;font-size:14px">●</span> ${nf(si.tgt, 1)}°</div></div>
          <div class="row" style="gap:10px">${step(-0.5, "−", 0)}${step(0.5, "+", 1)}</div></div>
        ${this.vTempBars(hist, si.tgt, 100)}
      </div>`;
    }

    vPumpPlan(r) {
      const id = r.climate, sel = this._hpSelect(id), cur = this.v(sel), plans = this._hpPlans(id);
      if (Date.now() - (this._hpAt?.[id] || 0) > 6e5) {
        (this._hpAt ||= {})[id] = Date.now();
        this._hpFetch(id).then(() => { this._hpErr = null; }, (e) => { this._hpErr = e.message || "fejl"; }).then(() => this._schedule());
      }
      const act = plans.find((x) => x.opt === cur), n = new Date();
      const chip = (o, t) => `<button data-a="hpuse" data-e="${esc(sel)}" data-v="${esc(o)}" class="${cur === o ? "on" : ""} ellipsis" aria-pressed="${cur === o}">${esc(t)}</button>`;
      const body = act
        ? `<div style="margin-top:12px">${this._hpStrip(act.p, (n.getDay() + 6) % 7, 34, n.getHours() * 60 + n.getMinutes())}</div>
          <div class="between muted" style="font-size:11px;margin-top:3px"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
          <div class="ellipsis" style="font-size:14px;margin-top:8px"><span class="muted">Næste:</span> ${esc(this._hpNext(act.p) || "ingen tidspunkter")}</div>`
        : `<div class="muted" style="font-size:13.5px;margin-top:22px;line-height:1.5">${plans.length ? (cur === "off" ? "Ingen tidsplan er slået til. Varmepumpen følger kun knapperne ovenfor." : "Kan ikke se, hvilken tidsplan der er i brug.") : this._hpErr ? `Kunne ikke hente tidsplaner: ${esc(this._hpErr)}` : "Henter tidsplaner …"}</div>`;
      return `<div class="card" style="left:841px;top:413px;width:407px;height:235px">
        <div class="between"><span class="lbl">Tidsplan</span>${plans.length ? `<button data-a="hpopen" data-e="${esc(id)}" class="btn" style="height:36px;padding:0 14px;font-size:13px;margin:-8px 0">Se og ret ›</button>` : ""}</div>
        ${plans.length ? `<div class="lseg" style="margin-top:14px">${chip("off", "Fra")}${plans.filter((x) => x.opt).map((x) => chip(x.opt, x.short)).join("")}</div>` : ""}
        ${body}
      </div>`;
    }

    async _hpOpen(id) {
      const X = (this.ui.hp = { id, day: (new Date().getDay() + 6) % 7, busy: "Henter fra Daikin …" });
      this.ui.dialog = "hpplan";
      try { await this._hpRefresh(); } catch (e) { X.warn = "Viser de senest hentede planer. Daikin kunne ikke spørges igen lige nu."; }
      try {
        const data = await this._hpFetch(id), plans = this._hpPlans(id), cur = this.v(this._hpSelect(id));
        Object.assign(X, { base: data, draft: JSON.parse(JSON.stringify(data)), sid: (plans.find((x) => x.opt === cur) || plans[0])?.sid, at: Date.now() });
      } catch (e) { X.warn = "Kunne ikke hente tidsplaner: " + (e.message || "fejl"); }
      X.busy = null;
      this._schedule();
    }
    _hpChanged(X) {
      return X.draft ? this._hpPlans(X.id, X.draft).filter((x) => JSON.stringify(x.p) !== JSON.stringify(X.base[x.mode][x.sid])) : [];
    }
    // Rettelser sker i en kopi, og intet sendes til Daikin, før der trykkes Gem
    _hpEdit(what, key, x) {
      const X = this.ui.hp;
      if (!X?.draft || X.busy) return;
      if (what === "plan") return void (X.sid = key);
      if (what === "day") return void (X.day = +key);
      const P = this._hpPlans(X.id, X.draft).find((q) => q.sid === X.sid), day = HP_DAYS[X.day];
      if (!P || P.locked) return;
      const all = (P.p.actions ||= {}), D = (all[day] ||= {}), A = D[key];
      if (what === "time") {
        const t = /^\d\d:\d\d$/.test(x || "") ? `${x}:00` : null;
        if (!A || !t || t === key) return;
        if (D[t]) return this._toast(`Der er allerede et tidspunkt kl. ${x.replace(":", ".")}`);
        delete D[key];
        D[t] = A;
      } else if (what === "mode" && A) {
        if (x === "off") D[key] = { operationMode: "off" };
        else D[key] = { ...A, operationMode: x, roomTemperature: this._hpClamp(X.id, x, A.roomTemperature ?? 20), fanSpeed: A.fanSpeed || { currentMode: "auto" } };
      } else if (what === "temp" && A?.roomTemperature != null) A.roomTemperature = this._hpClamp(X.id, A.operationMode, A.roomTemperature + +x);
      else if (what === "fan" && A) A.fanSpeed = { currentMode: A.fanSpeed?.currentMode === "quiet" ? "auto" : "quiet" };
      else if (what === "del") delete D[key];
      else if (what === "add") {
        const free = ["07:00:00", "22:00:00", "16:00:00", "09:00:00", "12:00:00", "19:00:00", "14:00:00"].find((t) => !D[t]);
        if (Object.keys(D).length < HP_MAX && free) D[free] = { operationMode: "heating", roomTemperature: 20, fanSpeed: { currentMode: "auto" } };
      } else if (what === "copy") {
        for (const d of key === "all" ? HP_DAYS : HP_DAYS.slice(0, 5)) if (d !== day) all[d] = JSON.parse(JSON.stringify(D));
        this._toast(key === "all" ? "Kopieret til alle dage" : "Kopieret til hverdagene");
      }
    }
    _hpClamp(id, mode, t) {
      // Daikin tillader ikke køling eller auto under 18°
      const lo = Math.max(this.a(id, "min_temp") ?? 10, mode.startsWith("heating") ? 0 : 18), hi = this.a(id, "max_temp") ?? 30;
      return Math.min(hi, Math.max(lo, Math.round(t * 2) / 2));
    }
    async _hpSave() {
      const X = this.ui.hp, mine = X && !X.busy ? this._hpChanged(X) : [];
      if (!mine.length) return;
      X.busy = "Gemmer hos Daikin …";
      this._render();
      try {
        // Daikin erstatter alle planer på én gang: hent de nyeste, og læg kun de rettede planer ind i dem
        if (X.warn || Date.now() - X.at > 60000) await this._hpRefresh(true);
        const now = JSON.parse(JSON.stringify(await this._hpFetch(X.id)));
        if (mine.some((m) => JSON.stringify(now[m.mode]?.[m.sid]) !== JSON.stringify(X.base[m.mode][m.sid]))) throw new Error("planen er ændret i Daikin-appen imens. Luk, og åbn den igen");
        const send = {};
        for (const m of mine) (send[m.mode] ||= now[m.mode])[m.sid] = m.p;
        await this._hass.callService("daikin_onecta", "set_schedule_data", { entity_id: X.id, schedules: send });
        await this._hpFetch(X.id);
        if (this.ui.hp === X) this.ui.dialog = null;
        this._toast("Tidsplanen er gemt hos Daikin");
      } catch (e) {
        X.busy = null;
        this._toast("Ikke gemt: " + (e.message || e.code || "fejl"));
      }
    }

    vPumpDialog() {
      const X = this.ui.hp || {}, plans = X.draft ? this._hpPlans(X.id, X.draft) : [], P = plans.find((x) => x.sid === X.sid);
      const sel = this._hpSelect(X.id), cur = this.v(sel), dirty = this._hpChanged(X), room = this._rooms().find((r) => r.climate === X.id);
      const b = (what, key, x, t, cls = "", css = "", more = "") => `<button type="button" data-a="hpe" data-v="${what}" data-e="${esc(key)}" ${x == null ? "" : `data-x="${esc(x)}"`} class="${cls}" style="${css}" ${more}>${t}</button>`;
      const top = `<div class="between" style="margin-bottom:14px"><h3 style="margin:0">Tidsplaner · ${esc(room?.name || "varmepumpe")}</h3><button type="button" data-a="close" aria-label="Luk" class="muted" style="font-size:26px;width:44px;height:44px">×</button></div>`;
      if (!P) return `<div class="overlay"><div class="dialog" style="width:1120px">${top}<div class="muted" style="height:380px;display:flex;align-items:center;justify-content:center;font-size:15px">${esc(X.busy || X.warn || "Ingen tidsplaner")}</div></div></div>`;
      const day = HP_DAYS[X.day], acts = this._hpActs(P.p, day);
      const week = HP_DAYS.map((d, i) => `<button type="button" data-a="hpe" data-v="day" data-e="${i}" aria-pressed="${i === X.day}" style="display:grid;grid-template-columns:84px 1fr;align-items:center;gap:10px;width:100%;padding:7px 10px;border-radius:12px;text-align:left;${i === X.day ? "background:#2b3d39" : ""}"><span style="font-size:14px;font-weight:${i === X.day ? 700 : 500}">${cap(DAYS[(i + 1) % 7])}</span>${this._hpStrip(P.p, i, 32)}</button>`).join("");
      const off = P.locked ? "disabled" : "";
      const rows = acts.map(({ t, x }) => {
        const m = x.operationMode, opts = [["heating", "Varme"], ["cooling", "Køling"], ["auto", "Auto"], ["off", "Sluk"]];
        if (!opts.some(([k]) => k === m)) opts.splice(3, 0, [m, HP_MODES[m] || m]);
        const temp = m === "off" || x.roomTemperature == null ? "" : `${b("temp", t, -0.5, "−", "btn", `width:40px;height:40px;font-size:20px;${tempBtn(0, false)};opacity:1`, `${off} aria-label="Koldere"`)}<b style="width:48px;text-align:center;font-size:16px">${nf(x.roomTemperature, 1)}°</b>${b("temp", t, 0.5, "+", "btn", `width:40px;height:40px;font-size:20px;${tempBtn(1, false)};opacity:1`, `${off} aria-label="Varmere"`)}`;
        const quiet = x.fanSpeed?.currentMode === "quiet";
        return `<div class="tile" style="padding:9px 10px;display:grid;grid-template-columns:104px 1fr 40px;gap:8px 10px;align-items:center">
          <input type="time" data-ch="hptime" data-v="${esc(t)}" value="${esc(t.slice(0, 5))}" ${off} aria-label="Tidspunkt" style="margin:0;height:40px;padding:0 6px;text-align:center;font-weight:600">
          <div class="lseg" style="padding:3px">${opts.map(([k, n]) => b("mode", t, k, esc(n), m === k ? "on" : "", "", `${off} aria-pressed="${m === k}"`)).join("")}</div>
          ${b("del", t, null, "×", "btn c-down", "width:40px;height:40px;font-size:20px", `${off} aria-label="Slet tidspunkt"`)}
          ${m === "off" ? "" : `<div class="row" style="grid-column:2/4;gap:6px;justify-content:space-between"><div class="row" style="gap:6px">${temp}</div>${b("fan", t, null, quiet ? "Stille blæser" : "Normal blæser", `btn ${quiet ? "on" : ""}`, "height:40px;padding:0 14px;font-size:13px", `${off} aria-pressed="${quiet}"`)}</div>`}</div>`;
      }).join("");
      const note = X.busy || X.warn || (P.locked ? "Denne plan kan kun ændres i Daikin-appen." : dirty.length ? `Ikke gemt: ${dirty.map((x) => x.name).join(", ")}` : "Ændringer gælder også i Daikin-appen.");
      return `<div class="overlay"><div class="dialog" style="width:1120px;padding:20px">${top}
        <div class="between" style="margin-bottom:12px"><div class="lseg" style="min-width:540px">${plans.map((x) => b("plan", x.sid, null, `${esc(x.name)}${x.opt === cur ? ' <span style="color:#c9b866">· i brug</span>' : ""}`, x.sid === X.sid ? "on" : "", "padding:0 10px;white-space:nowrap")).join("")}</div>
          ${P.opt === cur ? `<button type="button" data-a="hpuse" data-e="${esc(sel)}" data-v="off" class="btn c-down" style="padding:0 16px">Slå tidsplan fra</button>` : P.opt ? `<button type="button" data-a="hpuse" data-e="${esc(sel)}" data-v="${esc(P.opt)}" class="btn c-up" style="padding:0 16px">Brug ${esc(P.name)}</button>` : ""}</div>
        <div style="display:grid;grid-template-columns:minmax(0,1fr) 500px;gap:20px;height:440px">
          <div><div style="display:flex;flex-direction:column;gap:6px">${week}</div><div class="between muted" style="font-size:11px;margin:4px 10px 0 104px"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div></div>
          <div style="display:flex;flex-direction:column;min-height:0">
            <div class="between" style="margin-bottom:8px"><b style="font-size:16px">${cap(DAYS[(X.day + 1) % 7])}</b>${b("add", "", null, "+ Tidspunkt", "btn c-up", `height:38px;padding:0 14px;font-size:13px;${acts.length >= HP_MAX ? "opacity:.35" : ""}`, acts.length >= HP_MAX ? "disabled" : off)}</div>
            <div style="flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:8px">${rows || `<div class="muted" style="font-size:14px;padding:30px 0;text-align:center">Ingen tidspunkter denne dag</div>`}</div>
            <div class="row" style="gap:8px;margin-top:10px"><span class="muted" style="font-size:13px">Kopiér dagen til</span>${b("copy", "week", null, "Hverdage", "btn", "flex:1;height:38px;font-size:13px", off)}${b("copy", "all", null, "Alle dage", "btn", "flex:1;height:38px;font-size:13px", off)}</div></div></div>
        <div class="between" style="margin-top:14px"><span style="font-size:13.5px;color:${X.warn ? "#d79a9f" : dirty.length ? "#c9b866" : "#a7a7ad"}">${esc(note)}</span>
          <div class="row" style="gap:10px"><button type="button" data-a="close" class="btn" style="height:46px;padding:0 20px">${dirty.length ? "Fortryd" : "Luk"}</button><button type="button" data-a="hpsave" class="btn c-up sel" ${dirty.length && !X.busy ? "" : "disabled"} style="height:46px;padding:0 24px;${dirty.length && !X.busy ? "" : "opacity:.35"}">Gem</button></div></div></div></div>`;
    }

    _elDate() {
      if (this.data.use) return this.data.use.last;
      const md = this.a(this.cfg.power.eloverblik_total, "metering_date") || this.a(this.cfg.power.eloverblik_hour_prefix + "0_1", "metering_date");
      if (md) {
        const d = new Date(md);
        if (!isNaN(d)) return d;
      }
      return addDays(startOfDay(new Date()), -2);
    }

    // Søjlerne til den valgte opløsning. part = perioden er ikke fuldt dækket af data
    // back = samme periode sidste år. Er året ikke slut, tælles der kun til og med samme dag som i år
    _useRows(kind = "el", back = null) {
      const U = this.data[this._useKey(kind)], want = this.ui.usePer || "hour", per = U.daily && want === "hour" ? "day" : want;
      const at = back?.at || new Date(Math.min(U.last, Math.max(per === "hour" ? U.hourFrom : U.first, this.ui.useAt || U.last)));
      const y = at.getFullYear();
      if (per === "hour") {
        const day = startOfDay(at), k = day.toDateString();
        if (back && (day < U.hourFrom || day > U.last)) return { per, at, rows: [] };
        if (!U.hours[k]) this._loadUseHours(day, kind);
        const rows = U.hours[k].map((x) => ({ v: x.v, kr: x.kr, lab: pad(x.t.getHours()), tick: x.t.getHours() % 3 === 0 }));
        return { per, at, rows, busy: U.busy === k, title: `${cap(DAYS[day.getDay()])} ${day.getDate()}. ${MON3[day.getMonth()]} ${y}`, unit: "time", prev: day > U.hourFrom, next: day < U.last };
      }
      const monday = (d) => addDays(d, -((d.getDay() + 6) % 7));
      const isoYear = (d) => addDays(monday(d), 3).getFullYear();
      const P = {
        day: { from: (d) => d, to: (d) => addDays(d, 1), in: (d) => d.getFullYear() === y && d.getMonth() === at.getMonth(), lab: (d) => d.getDate(), title: `${cap(MONTHS[at.getMonth()])} ${y}`, unit: "dag", span: (d) => d.getFullYear() * 12 + d.getMonth() },
        week: { from: monday, to: (d) => addDays(d, 7), in: (d) => isoYear(d) === isoYear(at), lab: isoWeek, title: `Uger i ${isoYear(at)}`, unit: "uge", span: isoYear },
        month: { from: (d) => new Date(d.getFullYear(), d.getMonth(), 1), to: (d) => new Date(d.getFullYear(), d.getMonth() + 1, 1), in: (d) => d.getFullYear() === y, lab: (d) => MON3[d.getMonth()], title: `Måneder i ${y}`, unit: "måned", span: (d) => d.getFullYear() },
        year: { from: (d) => new Date(d.getFullYear(), 0, 1), to: (d) => new Date(d.getFullYear() + 1, 0, 1), in: () => true, lab: (d) => d.getFullYear(), title: "Alle år", unit: "år", span: () => 0 },
      }[per];
      const by = new Map();
      for (const d of U.days) {
        if (!P.in(d.t) || (back?.until && d.t > back.until)) continue;
        const k = +P.from(d.t);
        const o = by.get(k) || { v: 0, kr: 0 };
        by.set(k, { v: o.v + d.v, kr: o.kr == null || d.kr == null ? null : o.kr + d.kr });
      }
      const end = U.open ? U.last : addDays(U.last, 1);
      const rows = [...by].map(([k, { v, kr }]) => {
        const d = new Date(k);
        return { v, kr, t: d, lab: P.lab(d), tick: per !== "week" || isoWeek(d) % 4 === 1, part: d < U.first || P.to(d) > end, go: { day: U.daily || d < U.hourFrom ? null : "hour", month: "day", year: "month" }[per] };
      });
      return { per, at, rows, title: P.title, unit: P.unit, prev: P.span(at) > P.span(U.first), next: P.span(at) < P.span(U.last) };
    }

    // Samme periode sidste år, lagt ind på rækkerne som "was" (timer, datoer, ugenumre og måneder parres)
    _useLastYear(kind, R) {
      const U = this.data[this._useKey(kind)], { per, at, rows } = R, L = U.last;
      const monday = (d) => addDays(d, -((d.getDay() + 6) % 7));
      const wkYear = (d) => addDays(monday(d), 3).getFullYear();
      const back = { at: per === "hour" ? new Date(at.getFullYear() - 1, at.getMonth(), at.getDate()) : per === "week" ? new Date(wkYear(at) - 1, 0, 4) : new Date(at.getFullYear() - 1, at.getMonth(), 1) };
      const now = per === "hour" ? false : !R.next; // den viste periode er den nyeste og måske ikke slut
      if (now) {
        const end = U.open ? addDays(L, -1) : L;
        back.until = per === "week" ? addDays(monday(back.at), (isoWeek(end) - 1) * 7 + ((end.getDay() + 6) % 7)) : new Date(end.getFullYear() - 1, end.getMonth(), end.getDate());
      }
      const old = new Map(this._useRows(kind, back).rows.map((x) => [x.lab, x]));
      let a = 0, b = 0;
      for (const x of rows) {
        const o = old.get(x.lab);
        if (!o) continue;
        x.was = o.v;
        if ((o.t && o.t < U.first) || (x.t && x.t < U.first)) continue; // kun hele perioder i procenten
        a += x.v;
        b += o.v;
      }
      if (per === "day") {
        // Et sprunget døgn tælles med i det næste, så måneder sammenlignes på summen og ikke dag for dag
        const all = [...old.values()], open = now && U.open;
        a = rows.reduce((t, x) => t + x.v, 0) - (open ? U.days[U.days.length - 1].v : 0);
        b = U.first <= back.at ? all.reduce((t, x) => t + x.v, 0) : 0;
      }
      if (now && U.open && per !== "day" && b) a -= U.days[U.days.length - 1].v; // dagen i dag har ingen modpart endnu
      return b > 0 ? { sum: b, pct: Math.round((a / b - 1) * 100) } : null;
    }

    vUse(kind = "el", H = 126) {
      const U = this.data[this._useKey(kind)];
      if (!U) return `<div class="between"><span class="lbl">Forbrug</span></div><div class="muted" style="font-size:13px;margin-top:14px">Venter på forbrugsdata fra ${kind === "heat" ? "fjernvarmen" : kind === "water" ? "vandmåleren" : `Eloverblik (${esc(this.cfg.power.eloverblik_statistic || "")})`}</div>`;
      const R = this._useRows(kind), rows = R.rows;
      const cmp = !!this.ui.useCmp && R.per !== "year", was = cmp ? this._useLastYear(kind, R) : null;
      const seg = [["hour", "Time"], ["day", "Dag"], ["week", "Uge"], ["month", "Måned"], ["year", "År"]].filter(([k]) => k !== "hour" || !U.daily).map(([k, t]) => `<button data-a="useper" data-v="${k}" class="btn ${R.per === k ? "on" : ""}" style="height:36px;padding:0 13px;font-size:13.5px">${t}</button>`).join("");
      const cmpBtn = R.per === "year" ? "" : `<button data-a="usecmp" class="btn ${cmp ? "on" : ""}" style="height:36px;padding:0 12px;font-size:13.5px;margin-right:8px" aria-pressed="${cmp}"><i style="display:inline-block;width:9px;height:9px;border-radius:3px;background:#abd6df;opacity:${cmp ? 0.9 : 0.4};margin-right:7px"></i>Sidste år</button>`;
      const nav = (v, on, t, l) => `<button data-a="usenav" data-v="${v}" aria-label="${l}" class="btn" ${on ? "" : "disabled"} style="width:38px;height:36px;padding:0;font-size:18px;${on ? "" : "opacity:.3"}">${t}</button>`;
      const sum = rows.reduce((a, b) => a + b.v, 0);
      const full = rows.filter((x) => !x.part);
      const kr = (kind === "heat" || R.per === "hour") && rows.length && rows.every((x) => x.kr != null) ? rows.reduce((a, b) => a + b.kr, 0) : null;
      const avg = R.per !== "hour" && full.length ? full.reduce((a, b) => a + b.v, 0) / (R.per === "day" ? Math.max(full.length, full[full.length - 1].t.getDate() - (full[0].t.getMonth() === U.first.getMonth() && full[0].t.getFullYear() === U.first.getFullYear() ? U.first.getDate() - 1 : 0)) : full.length) : null;
      const L = U.last;
      const grad = this._scaleStops().map(([at, c]) => `rgb(${c.join(",")}) ${at * 100}%`).join(",");
      // En halv måned skal ikke ligne en sparemåned: ufærdige perioder tæller ikke med i farveskalaen
      const color = this._priceColor((full.length ? full : rows).map((x) => x.v).concat(rows.length ? [] : [0]));
      const max = Math.max(kind === "water" ? 0.001 : 0.1, ...rows.map((x) => Math.max(x.v, x.was || 0))), w = 100 / (rows.length || 1);
      // Vand vises i liter pr. dag og ellers i m³
      const litre = kind === "water" && R.per === "day";
      const dec = kind === "water" ? (litre ? 0 : 1) : R.per === "hour" || R.per === "day" ? 1 : 0;
      const val = (v) => nf(litre ? v * 1000 : v, dec);
      const bars = rows.map((x, i) => {
        const px = (v) => Math.max(6, (v / max) * (H - 38)), h = px(x.v), col = color(x.v);
        // Med sammenligning står sidste år som en smal, lys søjle til venstre for årets
        const pos = cmp ? "left:35%;width:58%;max-width:none" : "left:50%;transform:translateX(-50%);width:86%;max-width:96px";
        const ghost = cmp && x.was != null ? `<div style="position:absolute;left:7%;width:25%;bottom:18px;height:${px(x.was)}px;border-radius:4px;background:#abd6df;opacity:.6"></div>${rows.length <= 12 ? `<div style="position:absolute;left:-12%;width:63%;bottom:${px(x.was) + 20}px;text-align:center;font-size:11px;color:#abd6df;opacity:.85">${val(x.was)}</div>` : ""}` : "";
        return `<div ${x.go ? `data-a="usego" data-v="${x.go}" data-e="${+x.t}"` : ""} style="position:absolute;left:${i * w}%;width:${w}%;top:0;bottom:0;${x.go ? "cursor:pointer" : ""}">
          ${ghost}<div style="position:absolute;${pos};bottom:18px;height:${h}px;box-sizing:border-box;border-radius:4px;background:${col};${x.part ? "opacity:.55;border:1.5px dashed #e8eeec" : ""}"></div>
          <div style="position:absolute;${cmp ? "left:20%;width:88%" : "left:-10px;right:-10px"};bottom:${h + 20}px;text-align:center;font-size:${rows.length > 40 ? 10.5 : 12}px;font-weight:600;color:${color(x.v, 0.35)}">${val(x.v)}</div>
          ${x.tick ? `<div style="position:absolute;left:-10px;right:-10px;bottom:0;text-align:center;font-size:11.5px;color:#8e8e93">${x.lab}</div>` : ""}</div>`;
      }).join("");
      return `<div class="between" style="gap:14px;white-space:nowrap">
          <div class="row" style="gap:8px"><span class="lbl" style="margin-right:4px">Forbrug</span>${nav(-1, R.prev, "‹", "Tidligere")}<b style="min-width:172px;text-align:center;font-size:14.5px">${R.title}</b>${nav(1, R.next, "›", "Senere")}
            ${R.next ? `<button data-a="usenav" data-v="0" class="btn" style="height:36px;padding:0 12px;font-size:13px">Seneste</button>` : ""}
            <span style="font-size:14px;margin-left:8px"><b>${rows.length ? nf(sum, sum < 1000 ? 1 : 0) : "–"} ${kind === "water" ? "m³" : "kWh"}</b>${kr != null ? ` · <b style="color:#c9b866">${nf(kr, 0)} kr</b>` : ""}${cmp ? `<span class="muted"> · </span>${!was ? `<span class="muted">ingen tal fra sidste år</span>` : `<b style="color:${was.pct > 0 ? "#d79a9f" : "#9ccdb0"}">${was.pct === 0 ? "det samme som" : `${Math.abs(was.pct)} % ${was.pct > 0 ? "mere" : "mindre"} end`} sidste år</b>`}` : avg != null ? `<span class="muted"> · gns. ${val(avg)}${kind === "water" ? (litre ? " liter" : " m³") : ""} pr. ${R.unit}</span>` : ""}</span></div>
          <div class="row" style="gap:6px">${kind === "el" ? `<button data-a="usesplit" class="btn" style="height:36px;padding:0 12px;font-size:13.5px">Fordeling</button>` : ""}${cmpBtn}${seg}</div></div>
        <div style="position:relative;height:${H}px;margin-top:6px">${bars || `<div class="muted" style="font-size:13px;padding-top:40px;text-align:center">${R.busy ? "Henter forbrug …" : "Ingen data for denne dag"}</div>`}</div>
        <div class="between muted" style="font-size:11.5px;position:absolute;left:18px;right:18px;bottom:8px"><span>${{ heat: "Fjernvarme", water: "Vand" }[kind] || "Eloverblik"} · data til og med ${DAYS[L.getDay()]} ${L.getDate()}. ${MON3[L.getMonth()]}${rows.some((x) => x.part) ? " · stiplet = ikke hele perioden" : ""}</span>
          <span class="row" style="gap:7px">lavt<i style="width:110px;height:7px;border-radius:4px;background:linear-gradient(90deg,${grad})"></i>højt forbrug</span></div>`;
    }

    // Hvor stor en del af vandet der højst er varmt: fjernvarmen i juni-august går næsten kun til varmt vand.
    // 10 -> 55 grader, blandet til 38 grader ved hanen. Tab i beholder og rør gør det rigtige tal lavere
    _hotShare() {
      const W = this.data[this._useKey("water")], Q = this.data[this._useKey("heat")];
      if (!W || !Q) return null;
      for (let y = W.last.getFullYear(); y >= W.last.getFullYear() - 1; y--) {
        const a = new Date(y, 5, 1), b = new Date(y, 8, 1);
        const sum = (U) => (U.first <= a && U.last >= addDays(b, -1) ? U.days.filter((x) => x.t >= a && x.t < b).reduce((t, x) => t + x.v, 0) : 0);
        const w = sum(W), q = sum(Q);
        if (w > 0 && q > 0) return { share: Math.min(0.5, ((q / (1.163 * 45)) * (45 / 28)) / w) };
      }
      return null;
    }

    // Vask og tørring melder ikke selv noget, så antallet pr. uge sættes på skærmen (gemmes på brugeren i HA).
    // Pr. gang: tørretumbler fra databladet; vaskemaskine og de andre opvaske er tal for tilsvarende modeller
    _laundry() {
      const A = this.cfg.appliances || {}, L = this.data.laundry || {};
      const one = (k, d) => ({ n: L[k] ?? d.week, set: L[k] != null, kwh: d.kwh, l: d.liter || 0 });
      return { wash: one("wash", { week: 4, kwh: 0.8, liter: 45, ...A.washer }), dry: one("dry", { week: 3, kwh: 1.18, ...A.dryer }) };
    }
    async _loadLaundry() {
      try {
        const u = await this._hass.callWS({ type: "frontend/get_user_data", key: "familieskaerm_vask" });
        this.data.laundry = u?.value || {};
      } catch (e) {}
    }

    // Stribe og kolonner til en fordeling. x.step = tæller, der kan ændres med - og +
    _splitView(title, right, total, parts, fmt) {
      const b = (k, d, t, l) => `<button data-a="laundry" data-v="${k}|${d}" class="btn" aria-label="${l}" style="width:30px;height:26px;padding:0;font-size:16px;line-height:1">${t}</button>`;
      return `<div class="between"><span class="lbl">${title}</span><span class="row muted" style="font-size:12.5px;gap:12px">${right}</span></div>
        <div style="display:flex;gap:3px;height:14px;margin-top:9px;border-radius:6px;overflow:hidden">${parts.map((x) => `<i style="flex:${Math.max(x.v, total / 1000)} 1 0;min-width:5px;background:${x.c}"></i>`).join("")}</div>
        <div style="display:grid;grid-template-columns:repeat(${parts.length},1fr);gap:16px;margin-top:10px">${parts.map((x) => `<div>
          <div class="row" style="gap:8px;font-size:13.5px;white-space:nowrap"><i style="width:10px;height:10px;border-radius:3px;background:${x.c};flex:none"></i><b>${x.t}</b></div>
          <div style="font-size:14px;margin-top:3px;white-space:nowrap">ca. ${fmt(x.v)}<span class="muted"> · ${nf((x.v / total) * 100, 0)} %</span></div>
          ${x.step ? `<div class="row muted" style="gap:7px;font-size:12px;margin-top:2px;white-space:nowrap">${b(x.step, -1, "−", `Færre: ${x.t}`)}<span><b style="color:#fff">${x.n}</b> pr. uge</span>${b(x.step, 1, "+", `Flere: ${x.t}`)}</div>`
          : `<div class="muted" style="font-size:12px;margin-top:3px;white-space:nowrap">${x.tag} · ${x.n}</div>`}</div>`).join("")}</div>`;
    }

    // Hvad bruger strømmen? Totalen er målt af Eloverblik; Daikin måler selv varmepumpen, og resten regnes ud
    vPowerSplit() {
      const U = this.data.use, back = `<button data-a="usesplit" class="btn" style="height:36px;padding:0 13px;font-size:13.5px">Vis søjler</button>`;
      const E = this.data.useWeek;
      if (!U || !E?.length) return `<div class="between"><span class="lbl">Hvad bruger strømmen?</span>${back}</div><div class="muted" style="font-size:13px;margin-top:20px">Henter timeforbrug …</div>`;
      const days = Math.max(1, E.length / 24), total = E.reduce((a, b) => a + b, 0) / days;
      // Bilen lader med omkring 11 kW: timer over 3,5 kWh, minus husets normale time
      const quiet = E.filter((v) => v < 3.5).sort((a, b) => a - b), base = quiet[quiet.length >> 1] || 0;
      const car = E.filter((v) => v >= 3.5).reduce((a, v) => a + v - base, 0) / days;
      let left = Math.max(0, total - car);
      const take = (v) => { const x = Math.min(left, Math.max(0, v || 0)); left -= x; return x; };
      const L = this._laundry(), dish = this.data[this._useKey("water")]?.dish, now = new Date();
      const hpId = Object.keys(this._hass.entities || {}).find((k) => this._hass.entities[k].platform === "daikin_onecta" && this._hass.entities[k].translation_key === "heatingmonthlyelectricalconsumption");
      const hp = hpId ? this.n(hpId) : null, mDays = Math.max(1, (now - new Date(now.getFullYear(), now.getMonth(), 1)) / 86400000);
      const wash = take((L.wash.n * L.wash.kwh) / 7), dry = take((L.dry.n * L.dry.kwh) / 7), dw = take(dish ? (dish.n / dish.span) * 0.94 : 0), pump = take(hp != null ? hp / mDays : 0);
      const parts = [
        { t: "Bilen", v: car, c: "#abd6df", tag: "Beregnet", n: "timer over 3,5 kWh" },
        ...(hp != null ? [{ t: "Varmepumpe", v: pump, c: "#6d8883", tag: "Målt", n: `snit i ${MONTHS[now.getMonth()]}` }] : []),
        { t: "Vaskemaskine", v: wash, c: "#885359", step: "wash", n: L.wash.n },
        { t: "Tørretumbler", v: dry, c: "#a6984f", step: "dry", n: L.dry.n },
        ...(dish ? [{ t: "Opvaskemaskine", v: dw, c: "#dedcc3", tag: "Beregnet", n: `${dish.n} på ${dish.days} døgn` }] : []),
        { t: "Resten", v: left, c: "#737b70", tag: "Resten", n: "lys, mad, IT m.m." },
      ];
      return this._splitView("Hvad bruger strømmen?", `<span>Målt: <b style="color:#fff">${nf(total, 1)} kWh pr. døgn</b> · 7 døgn til ${U.last.getDate()}. ${MON3[U.last.getMonth()]}</span>${back}`, total, parts, (v) => `${nf(v, 1)} kWh`)
        + `<div class="muted" style="font-size:11.5px;position:absolute;left:18px;bottom:8px">Kun købt strøm. Fordelingen er et skøn: vask og tørring regnes ud fra antal pr. uge.</div>`;
    }

    // Hvad bruger vandet? Kun det samlede tal er målt; hver del er mærket med, hvor sikker den er
    vWaterSplit() {
      const U = this.data[this._useKey("water")];
      const from = addDays(U.last, -6), week = U.days.filter((x) => x.t >= from);
      if (!week.length) return "";
      const total = (week.reduce((a, b) => a + b.v, 0) * 1000) / 7;
      const hot = this._hotShare(), dish = U.dish;
      const L = this._laundry().wash;
      const bath = total * (hot?.share ?? 0.45), toilet = total * 0.29, wash = Math.min(dish?.perDay || 0, total * 0.2);
      const laundry = Math.min((L.n * L.l) / 7, Math.max(0, total - bath - toilet - wash));
      const parts = [
        { t: "Bad og varmt vand", v: bath, c: "#6d8883", tag: hot ? "Beregnet" : "Anslået", n: hot ? "Højst, ud fra sommervarmen" : "Typisk dansk andel" },
        { t: "Toilet", v: toilet, c: "#abd6df", tag: "Anslået", n: "Typisk dansk andel" },
        { t: "Vaskemaskine", v: laundry, c: "#885359", step: "wash", n: L.n },
        ...(dish ? [{ t: "Opvaskemaskine", v: wash, c: "#a6984f", tag: "Beregnet", n: `${dish.n} ${dish.n === 1 ? "vask" : "vaske"} på ${dish.days} døgn` }] : []),
        { t: dish ? "Køkken og resten" : "Opvask, køkken og resten", v: Math.max(0, total - bath - toilet - laundry - wash), c: "#737b70", tag: "Resten", n: "Det, der er tilbage" },
      ];
      return this._splitView("Hvad bruger vandet?", `<span>Målt: <b style="color:#fff">${nf(total, 0)} liter pr. døgn</b> · seneste 7 døgn · fordelingen er et skøn</span>`, total, parts, (v) => `${nf(v, 0)} liter`);
    }

    // Fjernvarme og vand: nøgletal øverst og samme filter som strømmen nedenunder
    pMeter(kind) {
      const U = this.data[this._useKey(kind)], water = kind === "water";
      if (!U) return `<div class="card" style="left:0;top:0;width:1248px;height:648px">${this.vUse(kind)}</div>`;
      const days = U.open && U.days.length > 1 ? U.days.slice(0, -1) : U.days;
      const D = days[days.length - 1];
      const sum = (l) => ({ n: l.length, v: l.reduce((a, b) => a + b.v, 0), kr: l.length && l.every((x) => x.kr != null) ? l.reduce((a, b) => a + b.kr, 0) : null });
      // Måleren springer nogle døgn over, og forbruget lægges så på næste døgn. Snit regnes derfor pr. kalenderdag
      const span = (from) => Math.round((startOfDay(D.t) - startOfDay(new Date(Math.max(from, days[0].t)))) / 86400000) + 1;
      const prev = days[days.length - 2], gap = prev ? span(prev.t) - 1 : 1;
      const wk = sum(days.filter((x) => x.t < D.t && x.t >= addDays(D.t, -7)));
      if (wk.n) wk.n = Math.max(1, span(addDays(D.t, -7)) - gap);
      const mo = sum(days.filter((x) => x.t.getFullYear() === D.t.getFullYear() && x.t.getMonth() === D.t.getMonth()));
      const yr = sum(days.filter((x) => x.t.getFullYear() === D.t.getFullYear()));
      mo.n = span(new Date(D.t.getFullYear(), D.t.getMonth(), 1));
      yr.n = span(new Date(D.t.getFullYear(), 0, 1));
      const upto = `til ${D.t.getDate()}. ${MON3[D.t.getMonth()]}`;
      const diff = wk.n && wk.v > 0 ? Math.round((D.v / gap / (wk.v / wk.n) - 1) * 100) : null;
      const krTxt = (x) => (x != null ? ` · <b style="color:#c9b866">${nf(x, 0)} kr</b>` : "");
      const card = (i, title, right, v, unit, foot) => `<div class="card" style="left:${i * 314}px;top:0;width:306px;height:150px">
          <div class="between"><span class="lbl">${title}</span><span class="muted" style="font-size:12.5px">${right}</span></div>
          <div class="row" style="align-items:baseline;gap:8px;margin-top:10px"><span class="big" style="font-size:40px">${v}</span><span class="muted" style="font-size:16px">${unit}</span></div>
          <div class="muted" style="font-size:13px;margin-top:8px">${foot}</div></div>`;
      const ents = this._hass.entities || {};
      const temp = (k) => { const id = Object.keys(ents).find((e) => ents[e].platform === "kmd_easy_energy" && ents[e].translation_key === k); return id ? this.n(id) : null; };
      const ret = temp("return_temperature"), fwd = temp("forward_temperature");
      // Måneden indtil nu mod de samme dage sidste år
      const y0 = D.t.getFullYear() - 1, m0 = D.t.getMonth();
      const ly = U.first <= new Date(y0, m0, 1) ? sum(days.filter((x) => x.t.getFullYear() === y0 && x.t.getMonth() === m0 && x.t.getDate() <= D.t.getDate())) : null;
      const yd = ly?.v > 0 ? Math.round((mo.v / ly.v - 1) * 100) : null;
      const unit = water ? "m³" : "kWh", big = (v) => nf(v, water ? 1 : 0);
      const perDay = (x) => (water ? `${nf((x.v / x.n) * 1000, 0)} liter pr. døgn` : `${nf(x.v / x.n, 1)} pr. døgn`);
      return `
      ${card(0, gap > 1 ? `Seneste ${gap} døgn samlet` : "Seneste hele døgn", `${cap(DAYS[D.t.getDay()])} ${D.t.getDate()}. ${MON3[D.t.getMonth()]}`, water ? nf(D.v * 1000, 0) : nf(D.v, 1), water ? "liter" : unit, `${diff == null ? "" : diff === 0 ? "Som ugen før" : `${Math.abs(diff)} % ${diff > 0 ? "over" : "under"} ugen før`}${krTxt(D.kr)}`)}
      ${card(1, cap(MONTHS[m0]), upto, big(mo.v), unit, `${perDay(mo)}${krTxt(mo.kr)}`)}
      ${card(2, `${D.t.getFullYear()} indtil nu`, upto, big(yr.v), unit, `${perDay(yr)}${krTxt(yr.kr)}`)}
      ${!water && ret != null ? card(3, "Returtemperatur", fwd != null ? `Fremløb ${nf(fwd, 0)}°` : "", nf(ret, 0), "°C", "Jo lavere, jo bedre udnyttes varmen") : card(3, `${cap(MONTHS[m0])} ${y0}`, upto, ly?.n ? big(ly.v) : "–", ly?.n ? unit : "", yd == null ? "Ingen tal fra sidste år" : yd === 0 ? "Det samme i år" : `${Math.abs(yd)} % ${yd > 0 ? "mere" : "mindre"} i år`)}
      <div class="card" style="left:0;top:159px;width:1248px;height:${water ? 326 : 489}px">${this.vUse(kind, water ? 233 : 396)}</div>
      ${water ? `<div class="card" style="left:0;top:494px;width:1248px;height:154px">${this.vWaterSplit()}</div>` : ""}
      `;
    }

    pPower(now) {
      const P = this.cfg.power;
      const U = this.data.use;
      const elDate = this._elDate();
      const uh = U?.hours[U.last.toDateString()] || [];
      const hours = uh.length ? uh.map((x) => x.v) : Array.from({ length: 24 }, (_, i) => this.n(`${P.eloverblik_hour_prefix}${i}_${i + 1}`));
      const total = (U ? U.days[U.days.length - 1].v : this.n(P.eloverblik_total)) ?? (hours.some((x) => x != null) ? hours.reduce((a, b) => a + (b || 0), 0) : null);
      const prices = uh.length ? uh.map((x) => x.p) : this.data.elHist || [];
      const kr = hours.map((k, i) => (k != null && prices[i] != null ? k * prices[i] : null));
      const krSum = kr.some((x) => x != null) ? kr.reduce((a, b) => a + (b || 0), 0) : null;
      let peak = -1, peakV = -1;
      hours.forEach((v, i) => v != null && v > peakV && ((peakV = v), (peak = uh.length ? uh[i].t.getHours() : i)));
      // Året gøres op til og med det seneste døgn med data, så snittet ikke trækkes ned af de manglende dage
      const yEnd = U ? U.last : now, yNo = yEnd.getFullYear();
      const year = U ? U.days.filter((x) => x.t.getFullYear() === yNo).reduce((a, b) => a + b.v, 0) : this.n(P.year_total);
      const doy = Math.max(1, Math.round((startOfDay(yEnd) - new Date(yNo, 0, 1)) / 86400000) + (U ? 1 : 0));
      const perDay = year != null ? year / doy : null;
      const dayTxt = `${cap(DAYS[elDate.getDay()])} ${elDate.getDate()}. ${MON3[elDate.getMonth()]}`;
      return `
      <div class="card" style="left:0;top:0;width:411px;height:229px">${this.vPrice(now)}</div>
      <div class="card" style="left:419px;top:0;width:411px;height:229px">
        <div class="between"><span class="lbl">Seneste døgn</span><span class="muted" style="font-size:12.5px">${dayTxt} · Eloverblik</span></div>
        <div class="row" style="align-items:baseline;gap:8px;margin-top:8px"><span class="big" style="font-size:40px">${nf(total, 1)}</span><span class="muted" style="font-size:16px">kWh</span><span style="font-size:27px;font-weight:700;color:#c9b866;margin-left:12px">${krSum == null ? "" : nf(krSum, 0) + " kr"}</span></div>
        <div style="font-size:13px;color:#ccc;margin-top:8px">Gns. pris betalt <b>${krSum != null && total ? nf(krSum / total, 2) + " kr/kWh" : "–"}</b></div>
        <div style="font-size:13px;color:#ccc;margin-top:4px">Største forbrug kl. ${peak >= 0 ? `${pad(peak)}–${pad(peak + 1)}: <b>${nf(peakV, 1)} kWh</b>` : "–"}</div>
        ${this.vSolar()}
      </div>
      <div class="card" style="left:837px;top:0;width:411px;height:229px">
        <div class="between"><span class="lbl">${yNo} indtil nu</span><span class="muted" style="font-size:12.5px">${U ? `til ${yEnd.getDate()}. ${MON3[yEnd.getMonth()]}` : "kWh"}</span></div>
        <div class="row" style="align-items:baseline;gap:8px;margin-top:10px"><span class="big" style="font-size:40px">${nf(year, 0)}</span><span class="muted" style="font-size:16px">kWh</span></div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1.25fr;gap:8px;margin-top:12px">
          <div class="tile"><div class="v" style="font-size:17px">${nf(perDay, 1)}</div><div class="k" style="font-size:11.5px">kWh pr. døgn</div></div>
          <div class="tile"><div class="v" style="font-size:17px">${nf(perDay != null ? perDay * 30.4 : null, 0)}</div><div class="k" style="font-size:11.5px">kWh pr. md.</div></div>
          <div class="tile"><div class="v" style="font-size:17px">${nf(perDay != null ? perDay * 365 : null, 0)}</div><div class="k" style="font-size:11.5px">kWh/år (prognose)</div></div>
        </div>
      </div>
      <div class="card" style="left:0;top:238px;width:1248px;height:190px"><div class="lbl">Elpris · i dag og i morgen</div><div style="margin-top:18px">${this.vPriceBars(now, 120)}</div></div>
      <div class="card" style="left:0;top:437px;width:1248px;height:211px">
        ${this.ui.useSplit ? this.vPowerSplit() : this.vUse()}
      </div>`;
    }

    // Tal fra Growatt. Findes de valgte sensorer ikke, findes de selv ud fra integrationen growatt_server
    _solar() {
      const S = this.cfg.solar || {}, st = this._hass.states, ents = this._hass.entities || {};
      const by = {};
      for (const k in ents) if (ents[k].platform === "growatt_server" && st[k]) by[ents[k].translation_key] ??= k;
      const num = (...ids) => { for (const id of ids) { const v = id && st[id] ? this.n(id) : null; if (v != null) return v; } return null; };
      const watt = (id) => { const v = num(id); return v != null && /kw/i.test(st[id].attributes?.unit_of_measurement || "") ? v * 1000 : v; };
      const w = (k) => watt(by[k]);
      const p1 = w("mix_wattage_pv_1"), p2 = w("mix_wattage_pv_2");
      const time = by.mix_last_update ? new Date(st[by.mix_last_update].state) : null;
      return {
        // Panelerne hver for sig er mest præcise; den samlede sensor viser 0 ved lidt lys
        now: watt(S.power) ?? (p1 != null || p2 != null ? (p1 || 0) + (p2 || 0) : w("mix_wattage_pv_all") ?? w("total_output_power")),
        today: num(S.today, by.mix_solar_generation_today, by.total_energy_today),
        soc: num(by.mix_statement_of_charge), charge: w("mix_battery_charge"), discharge: w("mix_battery_discharge_w"),
        out: w("mix_export_to_grid"), in: w("mix_import_from_grid"),
        sold: num(by.mix_export_to_grid_today),
        old: time && !isNaN(time) && Date.now() - time > 2 * 3600000 ? time : null,
      };
    }

    vSolar() {
      const S = this.cfg.solar || {};
      if (!S.enabled) return "";
      const G = this._solar(), exp = this.n(S.export);
      if (G.now == null && G.today == null && G.soc == null && exp == null) return "";
      const kw = (v) => (v == null ? "–" : v < 1000 ? `${nf(v, 0)} W` : `${nf(v / 1000, 1)} kW`);
      const on = (v) => v != null && v >= 10; // småstrøm er støj
      const bat = on(G.charge) ? `lader ${kw(G.charge)}` : on(G.discharge) ? `giver ${kw(G.discharge)}` : "hviler";
      const net = on(G.out) ? `sælger <b>${kw(G.out)}</b>` : on(G.in) ? `køber <b>${kw(G.in)}</b>` : "";
      const old = G.old ? `<span style="color:#d79a9f">data ${sameDay(G.old, new Date()) ? "" : `${G.old.getDate()}/${G.old.getMonth() + 1} `}kl. ${hhmm(G.old)}</span>` : "";
      const line = (a) => `<div class="row" style="gap:14px;height:19px">${a.filter(Boolean).join("")}</div>`;
      return `<div style="position:absolute;left:18px;right:18px;bottom:8px;font-size:13px;color:#ccc;border-top:1px solid #2c2c2e;padding-top:5px;white-space:nowrap">
        ${line([`<span style="color:#c9b866">☀ <b style="color:#eee">${esc(S.label || "Solceller")}</b></span>`, `<span>nu <b>${kw(G.now)}</b></span>`, `<span>i dag <b>${nf(G.today, 1)} kWh</b></span>`, G.soc == null && exp != null ? `<span>solgt <b>${nf(exp, 1)} kWh</b></span>` : ""])}
        ${G.soc == null ? "" : line([`<span>Batteri <b>${nf(G.soc, 0)} %</b> · ${bat}</span>`, old || (net ? `<span>${net}</span>` : ""), G.sold != null && !old ? `<span>solgt i dag <b>${nf(G.sold, 1)}</b></span>` : ""])}</div>`;
    }

    pCal(now) {
      const C = this.cfg.calendar;
      const view = this.ui.calView || C.view || "plan";
      const mem = this._members();
      const hide = []; // filtre fjernet (brugeren: blev ikke brugt)
      const evs = this.data.events.filter((e) => this._evVisible(e));
      const evOn = (d) => evs.filter((e) => e.start < addDays(d, 1) && e.end > d && !(e.allDay && e.end <= d));
      const sd = this.ui.calDay;
      const H0 = C.day_start ?? 7, H1 = C.day_end ?? 22;
      const chip = (e, fs = 12, two, tap) => `<div class="evchip" ${tap ? this._evTap(e) : ""} style="${two ? "white-space:normal;max-height:32px;line-height:14.5px;" : ""}font-size:${fs}px;border-color:${esc(e.color)};padding:1px 5px;margin-top:3px">${e.allDay ? "" : hhmm(e.start) + " "}${evT(e)}</div>`;

      // ---- titel + navigation
      // "Uge" = de 7 dage fra den valgte dag (på en væg er det mere nyttigt end man–søn)
      const weekStart = startOfDay(sd);
      const wk = (d) => {
        const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
        const dn = t.getUTCDay() || 7;
        t.setUTCDate(t.getUTCDate() + 4 - dn);
        return Math.ceil(((t - new Date(Date.UTC(t.getUTCFullYear(), 0, 1))) / 86400000 + 1) / 7);
      };
      const m = this.ui.calMonth;
      const half = sd.getDate() <= 15 ? 0 : 1;
      const lastD = new Date(sd.getFullYear(), sd.getMonth() + 1, 0).getDate();
      const title =
        view === "plan"
          ? `${cap(MONTHS[sd.getMonth()])} ${sd.getFullYear()} <span class="muted" style="font-weight:500;font-size:15px">· ${half ? `16.–${lastD}.` : "1.–15."}</span>`
          : view === "month"
          ? `${cap(MONTHS[m.getMonth()])} ${m.getFullYear()}`
          : view === "week"
          ? `${sameDay(weekStart, now) ? "Næste 7 dage" : `Uge ${wk(weekStart)}`} · ${weekStart.getDate()}. ${MON3[weekStart.getMonth()]} – ${addDays(weekStart, 6).getDate()}. ${MON3[addDays(weekStart, 6).getMonth()]}`
          : `${cap(DAYS[sd.getDay()])} ${sd.getDate()}. ${MONTHS[sd.getMonth()]}`;
      const seg = (k, t) => `<button data-a="calview" data-v="${k}" class="btn ${view === k ? "on" : ""}" style="height:34px;padding:0 14px;font-size:13.5px">${t}</button>`;
      const chips = mem
        .map((p) => {
          const off = hide.includes(p.name);
          return `<button data-a="calwho" data-v="${esc(p.name)}" style="display:flex;align-items:center;gap:6px;height:30px;padding:0 11px;border-radius:15px;font-size:13px;font-weight:600;border:1.5px solid ${esc(p.color)};background:${off ? "transparent" : esc(p.color) + "33"};color:${off ? "#7a7a80" : "#eee"}"><span style="width:9px;height:9px;border-radius:50%;background:${off ? "transparent" : esc(p.color)};border:1.5px solid ${esc(p.color)}"></span>${esc(p.name)}</button>`;
        })
        .join("");
      const mood = this._calMood(sd || now, now);
      const moodTxt = mood.names.length ? `Tillykke ${esc(mood.names.join(" og "))} 🎉` : mood.newYear ? "Godt nytår 🥂" : "";
      const inset = view === "plan" ? 52 : 0; // fri af pynten i hjørnet
      const head = `<div class="between" style="height:36px"><div class="row" style="gap:12px;align-items:baseline;min-width:0;padding-left:${inset}px"><span class="caltitle" style="font-size:${view === "plan" ? 28 : 23}px;line-height:36px">${title}</span><span class="ellipsis" style="font-size:15px;color:#e9e3cf;text-shadow:0 1px 6px rgba(0,0,0,.5)">${moodTxt || (view === "week" ? [] : ["Vintertid ❄️","Vinter · vintergækker","Forår på vej 🌱","Forår · blomstring 🌸","Lyse maj-dage 🌼","Sommer ved vandet ⛵","Sommerferie ☀️","Sensommer · høst 🌾","Æblehøst 🍎","Efterår 🍂","November-hygge 🕯️","Juletid ✨"])[(sd || now).getMonth()] || ""}</span></div>
          <div class="row" style="gap:6px">${seg("plan", "Plan")}${seg("month", "Måned")}${seg("week", "Uge")}${seg("day", "Dag")}
          <span style="width:8px"></span><button data-a="calnav" data-v="-1" class="btn" style="width:44px;height:34px">‹</button><button data-a="caltoday" class="btn" style="height:34px;padding:0 12px;font-size:13.5px">I dag</button><button data-a="calnav" data-v="1" class="btn" style="width:44px;height:34px">›</button></div></div>
        <div class="row" style="gap:8px;margin-top:10px;min-height:34px;justify-content:flex-end;padding-right:${view === "plan" ? 128 : 0}px"><span class="muted ellipsis" style="margin-right:auto;min-width:0;padding-left:${inset}px;font-size:13px;text-shadow:0 1px 6px rgba(0,0,0,.7)">${this.vEvMiss() || "Tryk på en tom plads for en ny aftale · tryk på en aftale for at rette den"}</span>${(this.cfg.calendar.plan_columns || []).filter((c) => c && c.hours).map((c) => `<button data-a="timesheet" data-v="${esc(c.name)}" class="calbtn" style="white-space:nowrap;flex:none;display:flex;align-items:center;gap:6px;height:30px;padding:0 12px;border-radius:15px;font-size:13px;font-weight:700;border:1.5px solid #b7ae66;background:rgba(183,174,102,.16);color:#e8dfa6;height:34px">${c.icon || "🕒"} Timer · ${esc(c.name)}</button>`).join("")}${this._vacPeople().length ? `<button data-a="vacation" class="calbtn" style="white-space:nowrap;flex:none;display:flex;align-items:center;gap:6px;height:34px;padding:0 12px;border-radius:15px;font-size:13px;font-weight:700;border:1.5px solid #8fb3ad;background:rgba(109,136,131,.22);color:#d3e3dc">🏖️ Ferie</button>` : ""}</div>`;

      // ---- tidsgitter (uge/dag)
      const grid = (days, height) => {
        const hours = H1 - H0, ph = height / hours;
        const colW = 100 / days.length;
        let allDayRow = "", body = "";
        let maxAll = 0;
        days.forEach((d, i) => {
          const ad = evOn(d).filter((e) => e.allDay);
          maxAll = Math.max(maxAll, Math.min(ad.length, 2));
          allDayRow += `<div style="position:absolute;left:${i * colW}%;width:${colW}%;padding:0 3px">${ad.slice(0, 2).map((e) => chip(e, 11.5, false, true)).join("")}${ad.length > 2 ? `<div class="muted" style="font-size:11px">+${ad.length - 2}</div>` : ""}</div>`;
          const timed = evOn(d).filter((e) => !e.allDay);
          // simple kolonne-fordeling ved overlap
          const lanes = [];
          timed.forEach((e) => {
            let l = lanes.findIndex((end) => end <= e.start);
            if (l < 0) { lanes.push(e.end); l = lanes.length - 1; } else lanes[l] = e.end;
            e._lane = l;
          });
          const nl = Math.max(1, lanes.length);
          timed.forEach((e) => {
            const s0 = Math.max(H0, e.start < d ? H0 : e.start.getHours() + e.start.getMinutes() / 60);
            const e0 = Math.min(H1, e.end >= addDays(d, 1) ? H1 : e.end.getHours() + e.end.getMinutes() / 60);
            if (e0 <= H0 || s0 >= H1) return;
            const top = (s0 - H0) * ph, h = Math.max(20, (e0 - s0) * ph - 2);
            const w = colW / nl;
            body += `<button ${this._evTap(e)} style="position:absolute;top:${top}px;left:calc(${i * colW + e._lane * w}% + 2px);width:calc(${w}% - 4px);height:${h}px;background:rgba(22,26,27,.9);border-left:3px solid ${esc(e.color)};border-radius:7px;padding:3px 6px;text-align:left;overflow:hidden">
              <div class="ellipsis" style="font-size:12.5px;font-weight:600">${evT(e)}</div>${h > 34 ? `<div class="muted" style="font-size:11px">${hhmm(e.start)}–${hhmm(e.end)}${days.length === 1 && e.where ? " · " + esc(e.where) : ""}</div>` : ""}${days.length === 1 && h > 50 ? `<div style="font-size:11px;color:${esc(e.color)}">${esc(e.who)}</div>` : ""}</button>`;
          });
        });
        let lines = "";
        for (let hh = H0; hh <= H1; hh++) lines += `<div style="position:absolute;left:0;right:0;top:${(hh - H0) * ph}px;border-top:1px solid #2e3b38"></div><div style="position:absolute;left:-40px;top:${(hh - H0) * ph - 7}px;width:34px;text-align:right;font-size:11px;color:#77777d">${hh < H1 ? pad(hh) : ""}</div>`;
        const nowLine = days.some((d) => sameDay(d, now)) && now.getHours() >= H0 && now.getHours() < H1
          ? `<div style="position:absolute;left:${days.findIndex((d) => sameDay(d, now)) * colW}%;width:${colW}%;top:${(now.getHours() + now.getMinutes() / 60 - H0) * ph}px;border-top:2px solid #b9737b"><span style="position:absolute;left:-5px;top:-6px;width:10px;height:10px;border-radius:50%;background:#b9737b"></span></div>` : "";
        const dayHead = days
          .map((d, i) => {
            const isT = sameDay(d, now), isS = sameDay(d, sd);
            return `<button data-a="calday" data-v="${d.getTime()}" style="position:absolute;left:${i * colW}%;width:${colW}%;text-align:center;padding:2px 0;border-radius:8px;${isS && days.length > 1 ? "background:#1d2826;" : ""}"><span class="muted" style="font-size:12px">${DAYS[d.getDay()].slice(0, 3)}</span> <span style="${isT ? "display:inline-flex;width:26px;height:26px;border-radius:50%;background:#c9b866;color:#111;align-items:center;justify-content:center;" : ""}font-weight:700;font-size:15px">${d.getDate()}</span></button>`;
          })
          .join("");
        const allH = maxAll ? maxAll * 21 + 6 : 0;
        return `<div style="position:relative;margin:12px 0 0 40px;height:32px">${dayHead}</div>
          ${allH ? `<div style="position:relative;margin-left:40px;height:${allH}px;border-bottom:1px solid #333">${allDayRow}</div>` : ""}
          <div style="position:relative;margin:10px 0 0 40px;height:${height - allH}px">${lines.replace(/top:\d+(\.\d+)?px/g, (x) => x)}${nowLine}${body}</div>`;
      };

      if (view === "plan") return this.vPlan(now, head, evOn, half, lastD);
      let main = "";
      if (view === "month") {
        const first = new Date(m.getFullYear(), m.getMonth(), 1);
        const gridStart = addDays(first, -((first.getDay() + 6) % 7));
        let cells = "";
        for (let i = 0; i < 42; i++) {
          const d = addDays(gridStart, i);
          const inMonth = d.getMonth() === m.getMonth();
          const isToday = sameDay(d, now), isSel = sameDay(d, sd);
          const de = evOn(d), weekend = i % 7 >= 5;
          cells += `<button data-a="calday" data-v="${d.getTime()}" class="mcell" style="text-align:left;display:flex;flex-direction:column;justify-content:flex-start;align-items:stretch;border-radius:10px;padding:5px 7px;height:72px;overflow:hidden;${inMonth ? `background:rgba(255,255,255,${weekend ? 0.03 : 0.07});` : ""}${isSel ? "border:1.5px solid #6d8883;background:#1d2826;" : ""}opacity:${inMonth ? 1 : 0.45}">
            <div class="between" style="font-weight:700;font-size:15px">${isToday ? `<span style="display:inline-flex;width:23px;height:23px;border-radius:50%;background:#c9b866;color:#111;align-items:center;justify-content:center;font-size:13px">${d.getDate()}</span>` : d.getDate()}${de.length > 2 ? `<span class="muted" style="font-size:11px;font-weight:500">+${de.length - 2}</span>` : ""}</div>
            ${de.slice(0, 2).map((e) => chip(e, 11.5, de.length === 1)).join("")}</button>`;
        }
        main = `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:5px;margin-top:10px">${["man", "tir", "ons", "tor", "fre", "lør", "søn"].map((x) => `<div class="muted" style="font-size:12px;padding-left:8px">${x}</div>`).join("")}</div>
          <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:5px;margin-top:4px">${cells}</div>`;
      } else if (view === "week") main = grid(Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), 430);
      else main = grid([startOfDay(sd)], 430);

      // ---- højre kolonne
      const dayEvs = evOn(sd);
      const coming = evs.filter((e) => e.start >= addDays(startOfDay(sd), 1)).slice(0, 6);
      const evRow = (e) => `<div ${this._evTap(e)} style="cursor:pointer;margin-top:8px;border-radius:10px;background:${esc(e.color)}22;padding:8px 12px;border-left:3px solid ${esc(e.color)}"><div class="between"><span class="ellipsis" style="font-weight:600;font-size:14.5px">${evT(e)}</span><span style="font-size:11.5px;color:${esc(e.color)};flex:none;margin-left:8px">${esc(e.who || "")}</span></div><div class="muted" style="font-size:12.5px">${e.allDay ? "Hele dagen" : `${hhmm(e.start)}–${hhmm(e.end)}`}${e.where ? " · " + esc(e.where) : ""}</div></div>`;
      return `
      <div class="card" style="left:0;top:0;width:877px;height:648px">${head}${main}</div>
      <div class="card" style="left:885px;top:0;width:363px;height:648px">
        <div class="between"><span class="lbl">Valgt dag</span>${sameDay(sd, now) ? `<span class="pill warn">I dag</span>` : ""}</div>
        <div style="font-size:21px;font-weight:700;margin-top:8px">${cap(DAYS[sd.getDay()])} ${sd.getDate()}. ${MONTHS[sd.getMonth()]}</div>
        <div style="max-height:250px;overflow:hidden">${dayEvs.length ? dayEvs.slice(0, 4).map(evRow).join("") : `<div class="muted" style="margin-top:10px;font-size:14px">Ingen aftaler – en fri dag ☕</div>`}</div>
        <div class="lbl" style="margin-top:14px">Kommende</div>
        <div style="margin-top:2px">${coming
          .map(
            (e) => `<div ${this._evTap(e)} class="row sep" style="cursor:pointer;gap:12px;padding:6px 0"><div style="width:34px;text-align:center;line-height:1.05;border-left:3px solid ${esc(e.color)}"><div style="font-weight:700;font-size:16px">${e.start.getDate()}</div><div class="muted" style="font-size:10.5px">${MON3[e.start.getMonth()]}</div></div>
          <div class="ellipsis" style="flex:1;font-weight:600;font-size:14px">${evT(e)}</div><div class="muted" style="font-size:12px">${e.allDay ? "" : hhmm(e.start)}</div></div>`
          )
          .join("")}</div>
        <button data-a="dialog" data-v="event" class="btn newev" style="position:absolute;left:16px;right:16px;bottom:14px;height:50px;background:#2b3d39;border-color:#45605a;font-size:15px">${I.plus(16)} Ny aftale</button>
      </div>`;
    }

    // Lange aftaler i Plan: brug først tomme felter til højre (som på papir), ellers to linjer i en lidt højere række.
    _fitPlan(root) {
      const over = (x) => x.scrollWidth > x.clientWidth + 1;
      let room = 84; // så meget må rækkerne vokse i alt, før de dækker for meget af kattene
      root.querySelectorAll(".holi").forEach((x) => over(x) && x.classList.add("two"));
      root.querySelectorAll(".plr").forEach((row) => {
        let tall = false;
        row.querySelectorAll(".plc").forEach((cell) => {
          const wrap = cell.querySelector(".plw");
          const chips = [...wrap.querySelectorAll(":scope > .evchip")];
          if (!chips.some(over)) return;
          const badge = cell.lastElementChild !== wrap;
          const need = chips.reduce((a, x) => a + x.scrollWidth + 7, 0) - wrap.clientWidth;
          let extra = 0;
          for (let n = cell.nextElementSibling; !badge && extra < need && n && n.matches(".plc") && n.children.length === 1 && !n.querySelector(".plw").children.length; n = n.nextElementSibling) extra += n.offsetWidth;
          if (extra) {
            wrap.style.marginRight = `${4 - extra}px`;
            cell.style.overflow = "visible";
            cell.style.zIndex = 2;
          }
          const long = chips.filter(over);
          if (!long.length) return;
          if (!tall && room >= 8) { tall = true; room -= 8; row.style.height = `${row.offsetHeight + 8}px`; }
          long.forEach((x) => x.classList.add("two", ...(tall ? [] : ["small"])));
          if (tall) long.filter((x) => x.scrollHeight > x.clientHeight + 2).forEach((x) => x.classList.add("three"));
        });
      });
    }
    // Dagens stemning oven på månedsbilledet: fødselsdag, nytår og aften/nat. Kun når den viste måned er den aktuelle.
    _calMood(sd, now) {
      const C = this.cfg.calendar;
      if (sd.getMonth() !== now.getMonth() || sd.getFullYear() !== now.getFullYear()) return { names: [] };
      const md = `${now.getMonth()}-${now.getDate()}`;
      const names = (C.birthdays || []).filter((b) => { const d = new Date(b.date); return `${d.getMonth()}-${d.getDate()}` === md; }).map((b) => b.name);
      for (const e of this.data.events) {
        const m = /^(.*?)\s*\((?:f\.|født)\s*\d{4}\)\s*$/i.exec(e.title || "");
        if (m && e.allDay && sameDay(e.start, now)) names.push(m[1]);
      }
      const h = now.getHours();
      return { names, newYear: md === "11-31" || md === "0-1", night: h >= (C.night_from ?? 20) || h < (C.night_to ?? 6) };
    }
    _calBg(sd, now) {
      const C = this.cfg.calendar, mo = sd.getMonth();
      const src = (i) => { const own = C.backgrounds?.[i + 1]; return own && safeUrl(own) ? own : `${C.background_base}${pad(i + 1)}.webp`; };
      const mood = this._calMood(sd, now);
      const key = [src(mo), mood.names.length > 0, !!mood.newYear, !!mood.night].join("|");
      if (this._cbg?.key === key) return this._cbg.el;
      const el = document.createElement("div");
      el.className = "seasonbg";
      const img = new Image();
      img.alt = "";
      img.onerror = () => { const t = document.createElement("template"); t.innerHTML = this._seasonBg(mo); img.replaceWith(t.content); };
      img.src = src(mo);
      el.append(img);
      el.insertAdjacentHTML("beforeend", this._moodSvg(mood) + (C.animations === false ? "" : this._calAnim(mo, mood.night)));
      this._cbg = { key, el };
      for (const i of [(mo + 1) % 12, (mo + 11) % 12]) new Image().src = src(i); // nabomåneder klar, når der bladres
      return el;
    }
    // Små animationer efter måned. Kun transform/opacity og få elementer, så iPad'en kan følge med. Ligger bag aftalerne.
    _calAnim(mo, night) {
      let seed = 97 + mo * 131;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      const f1 = (n) => n.toFixed(1);
      const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
      // falder ned over hele fladen; negativ forsinkelse, så de er spredt fra start
      const fall = (n, dur, inner) => many(n, (i) => { const t = dur * (0.75 + rnd() * 0.6); return `<i class="fall" style="left:${f1(((i + rnd()) / n) * 98)}%;animation-duration:${f1(t)}s;animation-delay:-${f1(rnd() * t)}s"><i style="animation-duration:${f1(2.6 + rnd() * 2.4)}s;animation-delay:-${f1(rnd() * 4)}s">${inner(i)}</i></i>`; });
      const flake = (i) => {
        if (i % 4 === 0) return `<svg width="16" height="16" viewBox="-8 -8 16 16" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".8">${[0, 60, 120].map((a) => `<path transform="rotate(${a})" d="M0-7V7M-2-5 0-3 2-5M-2 5 0 3 2 5" fill="none"/>`).join("")}</svg>`;
        const d = f1(3 + rnd() * 4);
        return `<i class="flake" style="position:static;width:${d}px;height:${d}px;opacity:${f1(0.5 + rnd() * 0.4)}"></i>`;
      };
      const leaf = (cols) => (i) => `<svg width="18" height="18" viewBox="0 0 20 20" opacity=".9"><path d="M10 1C16 5 17 12 10 17 3 12 4 5 10 1Z" fill="${cols[i % cols.length]}"/><path d="M10 4V19" stroke="rgba(60,30,10,.55)" stroke-width="1"/></svg>`;
      const petal = (i) => `<svg width="12" height="12" viewBox="0 0 12 12" opacity=".85"><path d="M6 0C11 3 10 9 6 12 2 9 1 3 6 0Z" fill="${i % 2 ? "#f7d3dd" : "#fdeef2"}"/></svg>`;
      const heart = () => `<svg width="13" height="13" viewBox="0 0 24 24" opacity=".8"><path fill="#df8da4" d="M12 21C4 15 1 11 1 7a5.5 5.5 0 0 1 11-1.500A5.500 5.500 0 0 1 23 7c0 4-3 8-11 14z"/></svg>`;
      const bee = `<i class="fly"><i class="hum"><svg width="36" height="30" viewBox="0 0 36 30"><g class="wing"><ellipse cx="15" cy="8" rx="5" ry="8" fill="#e8f3f6" opacity=".8" transform="rotate(-18 15 8)"/><ellipse cx="21" cy="8" rx="4.500" ry="7.500" fill="#fff" opacity=".75" transform="rotate(14 21 8)"/></g><ellipse cx="17" cy="19" rx="11" ry="7.500" fill="#f0b93a"/><path d="M12 12.500q-2.500 6.500 0 13M17.500 11.500q-2.500 7.500 0 15" stroke="#3a2a1c" stroke-width="3" fill="none"/><circle cx="27" cy="18" r="5.500" fill="#4a3524"/><circle cx="28.800" cy="16.800" r="1.700" fill="#fff"/><circle cx="29.200" cy="17" r=".9" fill="#111"/><path d="M28 13q1-4 4-4M30.500 14q2-2.500 4-2" stroke="#3a2a1c" stroke-width="1" fill="none"/></svg></i></i>`;
      const butterfly = (a, b) => `<i class="fly b"><i class="hum"><svg width="30" height="26" viewBox="0 0 30 26"><g class="flap l"><path d="M15 13C8-2-1 3 2 10c1 3 7 4 13 3Z" fill="${a}"/><path d="M15 13C7 13 3 18 6 22c3 3 8-2 9-9Z" fill="${b}"/></g><g class="flap"><path d="M15 13C22-2 31 3 28 10c-1 3-7 4-13 3Z" fill="${a}"/><path d="M15 13c8 0 12 5 9 9-3 3-8-2-9-9Z" fill="${b}"/></g><path d="M15 7V20" stroke="#4a3524" stroke-width="2" stroke-linecap="round"/></svg></i></i>`;
      const glow = (n) => many(n, () => `<i class="glow" style="left:${f1(4 + rnd() * 90)}%;top:${f1(380 + rnd() * 220)}px;animation-duration:${f1(5 + rnd() * 5)}s;animation-delay:-${f1(rnd() * 9)}s"></i>`);
      const rain = (n) => many(n, () => { const t = 1.1 + rnd() * 0.7; return `<i class="rain" style="left:${f1(rnd() * 101)}%;animation-duration:${f1(t)}s;animation-delay:-${f1(rnd() * t)}s"></i>`; });
      const autumn = ["#e08a3c", "#c9562c", "#e7b04a"];
      const html = [
        () => fall(24, 15, flake),
        () => fall(12, 16, flake) + fall(4, 20, heart),
        () => fall(8, 18, petal) + (night ? "" : bee),
        () => fall(12, 17, petal) + (night ? "" : bee + butterfly("#f3dc8a", "#e8c65a")),
        () => fall(7, 19, petal) + (night ? glow(8) : bee + butterfly("#bfe0c4", "#8fc49a")),
        () => (night ? glow(14) : bee + butterfly("#f6f0dc", "#e9d9a8")),
        () => (night ? glow(12) : bee + butterfly("#a9d6e4", "#7fb9cc")),
        () => (night ? glow(12) : bee + butterfly("#f6d98a", "#e9a94c")),
        () => fall(9, 15, leaf(autumn)),
        () => fall(14, 14, leaf(autumn)),
        () => rain(30) + fall(4, 15, leaf(["#b89a4a", "#8f7a3c"])),
        () => fall(24, 15, flake),
      ][mo]();
      return `<div class="calanim">${html}</div>`;
    }
    _moodSvg({ names, newYear, night }) {
      const W = 1248, H = 672;
      let seed = 4711;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      const f1 = (n) => n.toFixed(1);
      let out = "", g = "";
      if (night) {
        out += `<div class="night"></div>`;
        for (let i = 0; i < 90; i++) g += `<circle cx="${f1(rnd() * W)}" cy="${f1(rnd() * 430)}" r="${f1(0.5 + rnd() * 1.1)}" fill="#fff" opacity="${f1(0.25 + rnd() * 0.55)}"/>`;
      }
      if (newYear) {
        out += `<div class="gold"></div>`;
        for (const [x, y, r, c] of [[668, 56, 44, "#f3e3a6"], [345, 330, 56, "#d8c36e"], [1130, 290, 66, "#f3e3a6"], [660, 330, 54, "#a6984f"]]) {
          for (let k = 0; k < 22; k++) {
            const a = (k / 22) * Math.PI * 2, l = r * (0.75 + rnd() * 0.35), ca = Math.cos(a), sa = Math.sin(a);
            g += `<path d="M${f1(x + ca * r * 0.25)} ${f1(y + sa * r * 0.25)}L${f1(x + ca * l)} ${f1(y + sa * l)}" stroke="${c}" stroke-width="1.6" stroke-linecap="round" opacity=".6"/><circle cx="${f1(x + ca * (l + 5))}" cy="${f1(y + sa * (l + 5))}" r="1.8" fill="${c}" opacity=".9"/>`;
          }
        }
      }
      if (names.length) {
        // guirlande med Dannebrog og konfetti
        const y = (x) => 1 + Math.abs(Math.sin((x / W) * Math.PI * 4)) * 5;
        let d = "M0 1";
        for (let x = 0; x <= W; x += 12) d += `L${x} ${f1(y(x))}`;
        g += `<path d="${d}" stroke="#dedcc3" stroke-width="1.5" fill="none" opacity=".8"/>`;
        for (let x = 18; x < W; x += 44) g += `<g transform="translate(${x},${f1(y(x))})"><path d="M0 0h14v10h-14z" fill="#c8102e"/><path d="M4 0h2v10h-2zM0 4h14v2h-14z" fill="#fff"/></g>`;
        const cs = ["#92c7cf", "#d8c36e", "#dda473", "#df8da4", "#9dc5b4"];
        for (let i = 0; i < 110; i++) { const x = rnd() * W, yy = 24 + rnd() * 600; g += `<rect x="${f1(x)}" y="${f1(yy)}" width="7" height="4" rx="1" fill="${cs[i % 5]}" opacity="${f1(0.45 + rnd() * 0.4)}" transform="rotate(${Math.round(rnd() * 180)} ${f1(x)} ${f1(yy)})"/>`; }
      }
      return out + (g ? `<svg viewBox="0 0 ${W} ${H}">${g}</svg>` : "");
    }

    // Tegnet reservebaggrund til kalenderen: varm, blød "animationsfilm"-stil (Pixar-agtig) – dybde i lag, diset luft,
    // runde trækroner med lys/skygge, glødende vinduer og lysstråler. Ingen eksterne billeder.
    // Vises kun, hvis månedsbilledet ikke kan hentes (se _calBg).
    _seasonBg(mo) {
      if (this._sbg?.mo === mo) return this._sbg.html;
      const W = 1248, H = 648;
      let seed = 11 + mo * 977;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      const f1 = (n) => n.toFixed(1);
      // sky0, sky1, horisont, sol, lag (fjern→nær), løv lys/mørk (null = bart), sne, motiv, nat
      const M = [
        ["#7f9fc0", "#c9d6e2", "#f3e6d6", "#fff1dc", ["#b9c8d8", "#d2dce6", "#e6ecf1", "#f4f6f8"], null, 1, "frost", 0],
        ["#8aa7c2", "#d3dce4", "#f4e4cf", "#ffefd6", ["#aebfcd", "#c9d5dd", "#dde5ea", "#eef1f2"], null, 0.6, "snowdrop", 0],
        ["#86b4d6", "#cfe1ea", "#f6ecd2", "#fff3d6", ["#9fb8b4", "#97b28a", "#8fae74", "#a3c27c"], ["#c8dc9a", "#7f9f5e"], 0, "anemone", 0],
        ["#7fb6df", "#cfe6f0", "#fbefd4", "#fff4d8", ["#a3bfc0", "#93b88e", "#88b46e", "#9fca78"], ["#f7d9e2", "#d59aab"], 0, "blossom", 0],
        ["#6fb1e3", "#c9e6f4", "#fdf0d0", "#fff5d6", ["#9fc0c6", "#8fbb86", "#f0d64e", "#8cc062"], ["#b6dc7c", "#5f9a46"], 0, "rape", 0],
        ["#5ea9e6", "#bfe3f6", "#fff0cc", "#fff6d4", ["#a8cdd8", "#6fb2cf", "#f3dfa8", "#9cc46a"], ["#98cc68", "#4f8a3e"], 0, "sea", 0],
        ["#4fa3ea", "#b7e2f8", "#ffe9c2", "#fff3cc", ["#a9cfdc", "#5fadd4", "#f6e2ae", "#e9cf8c"], ["#8fc462", "#447e38"], 0, "beach", 0],
        ["#6aa9dc", "#cfe2ea", "#ffe2b0", "#ffedc4", ["#b9c9b4", "#c9c07a", "#e6c463", "#d9ad4c"], ["#9ab85c", "#5d7f38"], 0, "wheat", 0],
        ["#7aa9d2", "#d6e0e2", "#ffdcae", "#ffe9c0", ["#b8c4b6", "#a9b47e", "#9eae68", "#a7b86c"], ["#9fbb62", "#5d7c3c"], 0, "apple", 0],
        ["#7a9fc4", "#dcd6d0", "#ffcf98", "#ffe2b4", ["#c6b8a8", "#c99b66", "#b98552", "#a67748"], ["#f0a54c", "#b8542e"], 0, "autumn", 0],
        ["#6e7f96", "#b9bcc0", "#e9cba6", "#f6dcb8", ["#a3a8ac", "#8e948a", "#7c846f", "#6f775f"], ["#b88a55", "#7a5434"], 0, "fog", 0],
        ["#1c2a4a", "#3d4f78", "#c08a78", "#fff0d0", ["#5d6f92", "#8496b4", "#b9c6d8", "#e6edf4"], null, 1, "xmas", 1],
      ][mo];
      const [sky0, sky1, hor, sunC, LY, leaf, snow, motif, night] = M;
      const mix = (a, b, t) => { const A = a.match(/\w\w/g).map((x) => parseInt(x, 16)), B = b.match(/\w\w/g).map((x) => parseInt(x, 16)); return "#" + A.map((x, i) => Math.round(x + (B[i] - x) * t).toString(16).padStart(2, "0")).join(""); };
      const sunX = night ? 960 : [300, 360, 420, 520, 640, 760, 820, 760, 660, 520, 400, 960][mo], sunY = night ? 110 : [250, 235, 215, 190, 170, 150, 150, 170, 200, 230, 255, 110][mo];
      let defs = `<linearGradient id="sbsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky0}"/><stop offset=".5" stop-color="${sky1}"/><stop offset=".78" stop-color="${hor}"/></linearGradient>
        <radialGradient id="sbsun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffffff" stop-opacity="1"/><stop offset=".12" stop-color="${sunC}" stop-opacity=".95"/><stop offset=".4" stop-color="${sunC}" stop-opacity=".35"/><stop offset="1" stop-color="${sunC}" stop-opacity="0"/></radialGradient>
        <radialGradient id="sbglow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd98a" stop-opacity=".9"/><stop offset=".35" stop-color="#ffb860" stop-opacity=".35"/><stop offset="1" stop-color="#ff9a40" stop-opacity="0"/></radialGradient>
        <radialGradient id="sbvig" cx=".5" cy=".45" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#0a0c14" stop-opacity="${night ? 0.55 : 0.35}"/></radialGradient>
        <filter id="sbb1"><feGaussianBlur stdDeviation="1.2"/></filter><filter id="sbb3"><feGaussianBlur stdDeviation="3"/></filter><filter id="sbb8" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="8"/></filter><filter id="sbb20" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="22"/></filter>`;
      // lag-gradienter m. lys kant øverst (rim light) og dis mod horisonten
      LY.forEach((c, i) => { defs += `<linearGradient id="sbl${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(c, sunC, 0.35)}"/><stop offset=".08" stop-color="${c}"/><stop offset="1" stop-color="${mix(c, night ? "#0d1426" : "#2c3a2a", 0.28 + i * 0.05)}"/></linearGradient>`; });
      if (leaf) defs += `<radialGradient id="sbleaf" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="${mix(leaf[0], "#fff8dc", 0.35)}"/><stop offset=".45" stop-color="${leaf[0]}"/><stop offset="1" stop-color="${leaf[1]}"/></radialGradient>`;
      defs += `<radialGradient id="sbcloud" cx=".45" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="${mix("#ffffff", sky1, 0.25)}"/><stop offset="1" stop-color="${mix(sky1, sky0, 0.4)}"/></radialGradient>
        <linearGradient id="sbroof" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${snow ? "#ffffff" : "#8a4a3a"}"/><stop offset="1" stop-color="${snow ? "#c9d4e4" : "#5a2e26"}"/></linearGradient>
        <linearGradient id="sbwall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${night ? "#9a5a4c" : motif === "xmas" || snow ? "#b8604e" : "#e9dcc2"}"/><stop offset="1" stop-color="${night ? "#6a3a32" : motif === "xmas" || snow ? "#8e4438" : "#c9b898"}"/></linearGradient>`;
      const hillP = (base, amp, fA, fB, ph) => { let d = `M-20 ${H + 20}`; for (let x = -20; x <= W + 20; x += 16) d += ` L${x} ${f1(base + Math.sin(x * fA + ph) * amp + Math.sin(x * fB + ph * 1.7) * amp * 0.4)}`; return d + ` L${W + 20} ${H + 20}Z`; };
      const hy = (base, amp, fA, fB, ph, x) => base + Math.sin(x * fA + ph) * amp + Math.sin(x * fB + ph * 1.7) * amp * 0.4;
      let svg = `<rect width="${W}" height="${H}" fill="url(#sbsky)"/>`;
      // sol/måne + lysstråler
      if (night) {
        svg += `<circle cx="${sunX}" cy="${sunY}" r="140" fill="url(#sbsun)" opacity=".35"/><circle cx="${sunX}" cy="${sunY}" r="30" fill="#fbf3dc"/><circle cx="${sunX + 9}" cy="${sunY - 6}" r="26" fill="${sky0}" opacity=".18"/>`;
        svg += [...Array(70)].map(() => { const r = 0.5 + rnd() * 1.4; return `<circle cx="${f1(rnd() * W)}" cy="${f1(rnd() * 300)}" r="${f1(r)}" fill="#fff" opacity="${f1(0.35 + rnd() * 0.6)}"${r > 1.5 ? ' filter="url(#sbb1)"' : ""}/>`; }).join("");
      } else {
        svg += `<circle cx="${sunX}" cy="${sunY}" r="260" fill="url(#sbsun)"/>`;
        svg += `<g opacity="${motif === "fog" ? 0.18 : 0.12}" filter="url(#sbb8)">${[...Array(7)].map((_, k) => { const a = (k - 3) * 0.2 + Math.PI / 2, l = 900; return `<polygon points="${sunX},${sunY} ${f1(sunX + Math.cos(a - 0.04) * l)},${f1(sunY + Math.sin(a - 0.04) * l)} ${f1(sunX + Math.cos(a + 0.04) * l)},${f1(sunY + Math.sin(a + 0.04) * l)}" fill="#fff6dc"/>`; }).join("")}</g>`;
      }
      // puffede skyer m. lys top
      for (let k = 0; k < 6; k++) {
        const cx = rnd() * W, cy = 50 + rnd() * 150, sc = 0.6 + rnd() * 0.8;
        svg += `<g opacity="${night ? 0.18 : 0.8}" transform="translate(${f1(cx)},${f1(cy)}) scale(${f1(sc)})"><ellipse cx="0" cy="18" rx="120" ry="16" fill="${mix(sky1, sky0, 0.3)}" opacity=".5" filter="url(#sbb8)"/>${[[-70, 4, 34], [-30, -14, 46], [20, -20, 52], [68, -4, 38], [100, 8, 26]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#sbcloud)"/>`).join("")}</g>`.replace("<g opacity", `<g filter="url(#sbb1)" opacity`);
      }
      // fjerne lag med dis
      const lay = [[318, 26, 0.0042, 0.011], [360, 22, 0.0035, 0.013], [410, 20, 0.003, 0.01], [470, 26, 0.0026, 0.009]];
      const sea = motif === "sea" || motif === "beach";
      lay.forEach(([b, a, fa, fb], i) => {
        if (sea && i === 1) { // hav med glitrende striber
          svg += `<rect x="-20" y="${b - 4}" width="${W + 40}" height="${H - b + 4}" fill="url(#sbl1)"/>` + [...Array(40)].map(() => { const x = rnd() * W, y = b + rnd() * 70; const near = Math.abs(x - sunX) < 220; return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(10 + rnd() * 40)}" height="1.6" rx=".8" fill="#fff" opacity="${f1(near ? 0.75 : 0.3)}"/>`; }).join("");
          svg += `<g transform="translate(${sunX + 120},${b + 18})"><path d="M-22 0 h44 l-7 8 h-30z" fill="#fbf6ec"/><path d="M0 -2 v-44 l22 41z" fill="#ffffff"/><path d="M-3 -2 v-34 l-16 32z" fill="#f2ebdc"/><ellipse cy="10" rx="30" ry="3" fill="#fff" opacity=".35"/></g>`;
          return;
        }
        svg += `<path d="${hillP(b, a, fa, fb, mo * (i + 1) * 0.9)}" fill="url(#sbl${i})"/>`;
        // dis-bånd foran hvert lag
        if (i < 3) svg += `<rect x="-40" y="${b + 6}" width="${W + 80}" height="40" fill="${hor}" opacity="${night ? 0.08 : 0.22}" filter="url(#sbb20)"/>`;
        // trækroner på lag 1–2
        if (i === 1 || i === 2) {
          const n = i === 1 ? 14 : 8, s0 = i === 1 ? 0.55 : 0.95;
          for (let k = 0; k < n; k++) {
            const x = (k + rnd() * 0.8) * (W / n); if (sea && i === 2 && x > 320 && x < 980) continue;
            const y = hy(b, a, fa, fb, mo * (i + 1) * 0.9, x) + 6, s = s0 * (0.8 + rnd() * 0.5);
            svg += this._sbTree(x, y, s, leaf, snow, night, motif, rnd, mix, sunX, i === 1 ? 0.45 : 0);
          }
        }
      });
      // hus: rundt, varmt, glødende vinduer (+ julelys og røg)
      const hx = 820 + (mo % 3) * 40, hb = hy(410, 20, 0.003, 0.01, mo * 3 * 0.9, hx + 70) + 30;
      const warm = night || snow || motif === "fog" || motif === "autumn";
      svg += `<g transform="translate(${hx},${f1(hb)})">
        <ellipse cx="70" cy="4" rx="110" ry="10" fill="#000" opacity=".18" filter="url(#sbb3)"/>
        <rect x="0" y="-54" width="140" height="56" rx="6" fill="url(#sbwall)"/>
        <path d="M-12 -50 Q70 -104 152 -50 Q150 -42 140 -44 Q70 -88 0 -44 Q-10 -42 -12 -50Z" fill="url(#sbroof)"/>
        <path d="M-6 -50 Q70 -98 146 -50 L140 -46 Q70 -90 0 -46Z" fill="${snow ? "#ffffff" : "#a9604c"}" opacity="${snow ? 0.9 : 0.35}"/>
        <rect x="102" y="-96" width="14" height="30" rx="3" fill="${night ? "#5a3a34" : "#8a5a4a"}"/>${snow ? `<rect x="100" y="-99" width="18" height="6" rx="3" fill="#fff"/>` : ""}
        ${[14, 40, 86, 112].map((x) => `<rect x="${x}" y="-38" width="16" height="18" rx="3" fill="${warm ? "#ffd27a" : "#dfeaf0"}"/><path d="M${x + 8} -38 v18 M${x} -29 h16" stroke="${warm ? "#c9843a" : "#b9c6cc"}" stroke-width="1.4"/>`).join("")}
        <rect x="62" y="-40" width="16" height="42" rx="7" fill="${night ? "#3a2420" : "#6a4434"}"/><circle cx="74" cy="-18" r="1.5" fill="#f3d27a"/>
        ${warm ? `<ellipse cx="70" cy="-26" rx="140" ry="70" fill="url(#sbglow)" opacity="${night ? 0.9 : 0.45}"/>` : ""}
        ${motif === "xmas" ? `<path d="M-8 -48 Q35 -34 70 -48 Q105 -34 148 -48" stroke="#2a3020" stroke-width="1" fill="none"/>${[...Array(15)].map((_, k) => { const t = k / 14, x = -8 + t * 156, y = -48 + Math.sin(t * Math.PI * 2) ** 2 * 13; return `<circle cx="${f1(x)}" cy="${f1(y)}" r="2.4" fill="${["#ffd36e", "#ff8a6a", "#9fd6ff", "#ffe9a8"][k % 4]}"/><circle cx="${f1(x)}" cy="${f1(y)}" r="7" fill="${["#ffd36e", "#ff8a6a", "#9fd6ff", "#ffe9a8"][k % 4]}" opacity=".25" filter="url(#sbb3)"/>`; }).join("")}
          <g transform="translate(-40,2)"><path d="M0 0 L12 -46 L24 0Z" fill="#2f5a3e"/><path d="M3 -14 L12 -50 L21 -14Z" fill="#3c6e4c"/>${[[8, -10], [16, -20], [10, -30], [14, -6]].map(([x, y], k) => `<circle cx="${x}" cy="${y}" r="2" fill="${k % 2 ? "#ffd36e" : "#ff8a6a"}"/>`).join("")}<path d="M12 -56 l2 4 l4 1 l-3 3 l1 4 l-4 -2 l-4 2 l1 -4 l-3 -3 l4 -1z" fill="#ffe27a"/></g>` : ""}
        ${warm ? [0, 1, 2, 3].map((k) => `<circle cx="${110 + k * 7}" cy="${-104 - k * 16}" r="${7 + k * 4}" fill="#fff" opacity="${f1(0.28 - k * 0.05)}" filter="url(#sbb3)"/>`).join("") : ""}</g>`;
      // særlige motiver i forgrund
      if (motif === "wheat") svg += [...Array(5)].map((_, k) => { const x = 120 + k * 170 + rnd() * 50, y = 520 + rnd() * 40; return `<g transform="translate(${f1(x)},${f1(y)})"><ellipse cy="14" rx="40" ry="7" fill="#000" opacity=".15" filter="url(#sbb3)"/><ellipse rx="32" ry="24" fill="#e3b85c"/><ellipse cx="-6" cy="-4" rx="20" ry="14" fill="none" stroke="#b98a3a" stroke-width="2"/><ellipse cx="-10" cy="-10" rx="12" ry="6" fill="#f6d88a" opacity=".7"/></g>`; }).join("");
      if (motif === "apple" || motif === "blossom" || motif === "autumn") {
        const x = 150, y = 600, c = motif === "blossom" ? ["#fbe3ea", "#e7a9ba"] : motif === "apple" ? ["#a9cc6c", "#5f8a3c"] : ["#f4b45a", "#c0602e"];
        svg += `<path d="M${x} ${y} C${x - 10} ${y - 80} ${x + 30} ${y - 140} ${x + 10} ${y - 210}" stroke="#5a4232" stroke-width="22" fill="none" stroke-linecap="round"/><path d="M${x + 12} ${y - 160} q60 -30 110 -20" stroke="#5a4232" stroke-width="9" fill="none" stroke-linecap="round"/>`;
        svg += `<radialGradient id="sbbig" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${mix(c[0], "#ffffff", 0.3)}"/><stop offset=".5" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></radialGradient>`;
        for (const [dx, dy, r] of [[-60, -230, 80], [30, -270, 90], [120, -220, 72], [190, -190, 56], [-10, -180, 70], [80, -170, 64]]) svg += `<circle cx="${x + dx}" cy="${y + dy}" r="${r}" fill="url(#sbbig)"/>`;
        if (motif === "apple") svg += [...Array(16)].map(() => `<circle cx="${f1(x - 100 + rnd() * 300)}" cy="${f1(y - 300 + rnd() * 150)}" r="6" fill="#d23c30"/><circle cx="${f1(x - 100 + rnd() * 300)}" cy="${f1(y - 300 + rnd() * 150)}" r="1.6" fill="#fff" opacity=".6"/>`).join("");
      }
      // forgrunds-ramme: mørk, blød bakke m. græs/blomster i bokeh
      svg += `<path d="${hillP(600, 18, 0.004, 0.012, mo)}" fill="${mix(LY[3], night ? "#0a1020" : "#1e2a1c", 0.5)}"/>`;
      const fl = { snowdrop: ["#ffffff", "#5f8a5a"], anemone: ["#fffaf0", "#6f9a5e"], blossom: ["#ffe17a", "#6f9a5e"], rape: ["#ffe45a", "#6f9a4e"], sea: ["#fff6e6", "#7aa060"], beach: ["#e9b6d8", "#8aa064"], wheat: ["#e8604e", "#8a9a5a"], apple: ["#f6e6b0", "#6f8a4a"], autumn: ["#f0a04c", "#7a6a3c"] }[motif];
      if (fl) svg += [...Array(60)].map(() => { const x = rnd() * W, y = 590 + rnd() * 60, r = 2 + rnd() * 3.5, blur = rnd() < 0.3; return `<path d="M${f1(x)} ${f1(y + 14)} q2 -8 0 -14" stroke="${fl[1]}" stroke-width="1.6" fill="none"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${fl[0]}"${blur ? ' filter="url(#sbb3)" opacity=".7"' : ""}/>`; }).join("");
      if (motif === "fog" || motif === "frost") svg += [380, 450, 520].map((y, k) => `<ellipse cx="${W / 2}" cy="${y}" rx="${W}" ry="34" fill="#f6f2ea" opacity="${motif === "fog" ? 0.42 - k * 0.08 : 0.25}" filter="url(#sbb20)"/>`).join("");
      if (motif === "autumn") svg += [...Array(30)].map(() => `<ellipse cx="${f1(rnd() * W)}" cy="${f1(rnd() * H)}" rx="5" ry="2.6" fill="${["#f0a04c", "#d0602e", "#f4c75a"][Math.floor(rnd() * 3)]}" transform="rotate(${Math.round(rnd() * 180)})" opacity=".85"/>`).join("");
      if (motif === "rape" || motif === "sea" || motif === "beach" || motif === "wheat") svg += [...Array(18)].map(() => `<circle cx="${f1(rnd() * W)}" cy="${f1(250 + rnd() * 300)}" r="${f1(2 + rnd() * 5)}" fill="#fff8dc" opacity="${f1(0.15 + rnd() * 0.25)}" filter="url(#sbb3)"/>`).join("");
      if (snow) svg += [...Array(120)].map(() => { const r = 0.8 + rnd() * 2.6; return `<circle cx="${f1(rnd() * W)}" cy="${f1(rnd() * H)}" r="${f1(r)}" fill="#fff" opacity="${f1(0.55 + rnd() * 0.4)}"${r > 2.6 ? ' filter="url(#sbb1)"' : ""}/>`; }).join("");
      svg += `<rect width="${W}" height="${H}" fill="url(#sbvig)"/>`;
      const html = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${svg}</svg>`;
      this._sbg = { mo, html };
      return html;
    }
    _sbTree(x, y, s, leaf, snow, night, motif, rnd, mix, sunX, haze) {
      const f1 = (n) => n.toFixed(1);
      let t = `<g transform="translate(${f1(x)},${f1(y)}) scale(${f1(s)})" opacity="${f1(1 - haze * 0.35)}"><ellipse cy="2" rx="34" ry="6" fill="#000" opacity=".14"/>`;
      if (!leaf) { // bart vintertræ: rund silhuet af grene + sne på toppen
        t += `<path d="M-3 0 L-2 -40 L2 -40 L3 0Z" fill="${night ? "#2a2630" : "#6a5648"}"/>`;
        for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (k - 4) * 0.28, l = 26 + rnd() * 16, by = -22 - k * 2; t += `<path d="M0 ${by} q${f1(Math.cos(a) * l * 0.4)} ${f1(Math.sin(a) * l * 0.7)} ${f1(Math.cos(a) * l)} ${f1(Math.sin(a) * l)}" stroke="${night ? "#2a2630" : "#6a5648"}" stroke-width="2" fill="none" stroke-linecap="round"/>`; }
        if (snow) t += `<ellipse cy="-62" rx="26" ry="9" fill="#fff" opacity=".85"/><ellipse cx="-14" cy="-48" rx="10" ry="4" fill="#fff" opacity=".75"/><ellipse cx="16" cy="-44" rx="9" ry="3.5" fill="#fff" opacity=".75"/>`;
        return t + "</g>";
      }
      const pine = rnd() < 0.2 && motif !== "blossom" && motif !== "apple";
      t += `<path d="M-4 0 Q-3 -20 -2 -34 L2 -34 Q3 -20 4 0Z" fill="#6a4c3a"/>`;
      if (pine) return t + `<path d="M-24 -18 Q0 -90 24 -18 Q0 -10 -24 -18Z" fill="${mix(leaf[1], "#1e3a2a", 0.5)}"/><path d="M-6 -70 Q0 -88 8 -60" stroke="${mix(leaf[0], "#ffffff", 0.2)}" stroke-width="3" fill="none" opacity=".5"/></g>`;
      t += `<circle cx="-14" cy="-40" r="22" fill="url(#sbleaf)"/><circle cx="14" cy="-42" r="24" fill="url(#sbleaf)"/><circle cx="0" cy="-60" r="28" fill="url(#sbleaf)"/>`;
      t += `<ellipse cx="${x < sunX ? 8 : -8}" cy="-72" rx="12" ry="6" fill="#fffbe6" opacity=".35"/>`;
      return t + "</g>";
    }
    // Gør en aftale trykbar: data-a="evopen" åbner den til rettelse
    _evTap(e) {
      const key = `${e.cal}|${e.uid || e.title}|${e.start.getTime()}`;
      (this._evs ||= {})[key] = e;
      return `data-a="evopen" data-v="${esc(key)}"`;
    }
    vPlan(now, head, evOn, half, lastD) {
      const C = this.cfg.calendar;
      const sd = this.ui.calDay;
      const mem = this._members();
      const hide = []; // filtre fjernet (brugeren: blev ikke brugt)
      const famName = C.family === undefined ? "Familie" : C.family;
      // plan_columns: navne (= medlemmer) eller objekter { name, from: [medlemmer], color, birthdays: true, hours: true }
      const pal = ["#92c7cf", "#d8c36e", "#dda473", "#df8da4", "#9dc5b4", "#dedcc3"];
      let cols = (C.plan_columns || [])
        .map((c, i) => {
          if (typeof c === "string") {
            const m = mem.find((x) => x.name === c);
            return m ? { ...m, from: [m.name] } : null;
          }
          const from = c.from || [c.name];
          const m0 = mem.find((x) => from.includes(x.name));
          return { ...c, from, color: c.color || m0?.color || pal[i % pal.length] };
        })
        .filter(Boolean);
      if (!cols.length) cols = mem.filter((m) => m.name !== famName).map((m) => ({ ...m, from: [m.name] }));
      const famM = famName && mem.find((m) => m.name === famName);
      const fam = famM && !cols.some((c) => c.from.includes(famName)) ? { ...famM, from: [famName] } : null;
      const jobRe = new RegExp("^\\s*" + (C.job_prefix || "Job") + "\\b", "i");
      const hol = dkHolidays(sd.getFullYear());
      const bdays = (C.birthdays || []).map((b) => ({ ...b, d: new Date(b.date) })).filter((b) => !isNaN(b.d));
      const from = half ? 16 : 1, to = half ? lastD : 15;
      const rows = to - from + 1;
      const RH = Math.floor(422 / rows);
      const dayW = 220;
      const allCols = (fam ? [fam] : []).concat(cols);
      const txt = (e, d) => {
        const multi = !e.allDay && !sameDay(e.start, addDays(e.end, e.end.getHours() || e.end.getMinutes() ? 0 : -1));
        const cont = e.start < d;
        const t = e.allDay ? "" : cont ? "" : `kl. ${e.start.getHours()}${e.start.getMinutes() ? "." + pad(e.start.getMinutes()) : ""} `;
        let s = `${cont ? "↳ " : ""}${t}${evT(e)}`;
        if (jobRe.test(e.title) && !e.allDay) s += ` <b>= ${halfH((e.end - e.start) / 3600000)} t</b>`;
        return s;
      };
      const chipP = (col, html, cls = "", attr = "") => `<span class="evchip${cls}" ${attr} style="border-color:${esc(col)};line-height:${RH - 4}px">${html}</span>`;
      const pill = (e, d, col) => {
        const imp = /!/.test(e.title);
        return chipP(VAC[vacType(e)]?.col || col, txt(e, d), vacType(e) ? " " + VAC[vacType(e)].cls : imp ? " imp" : "", this._evTap(e));
      };
      let body = "";
      let weekJob = [], weekDiff = [];
      for (let i = 0; i < rows; i++) {
        const d = new Date(sd.getFullYear(), sd.getMonth(), from + i);
        const dow = d.getDay();
        const weekend = dow === 0 || dow === 6;
        const h = hol[`${d.getMonth()}-${d.getDate()}`];
        const red = dow === 0 || h?.red;
        const isT = sameDay(d, now);
        const de = evOn(d).filter((e) => !isHoliName(e, h)); // helligdagen står allerede ved datoen
        const moon = moonOn(d);
        // job-timer pr. uge og person
        allCols.forEach((c, ci) => { if (c.hours) de.filter((e) => !e.allDay && c.from.includes(e.who) && sameDay(e.start, d)).forEach((e) => { weekJob[ci] = (weekJob[ci] || 0) + (e.end - e.start) / 3600000; weekDiff[ci] = (weekDiff[ci] || 0) + shiftDiff(e); }); });
        const bd = bdays.filter((b) => b.d.getMonth() === d.getMonth() && b.d.getDate() === d.getDate());
        const endOfWeek = dow === 0 || i === rows - 1;
        const flag = `<span style="display:inline-block;width:14px;height:10px;background:#c8102e;position:relative;vertical-align:-1px;margin-right:4px"><i style="position:absolute;left:4px;top:0;width:2px;height:10px;background:#fff"></i><i style="position:absolute;left:0;top:4px;width:14px;height:2px;background:#fff"></i></span>`;
        const famLayer = "";
        const cells = allCols
          .map((c, ci) => {
            const ce = de.filter((e) => c.from.includes(e.who) && !hide.includes(e.who));
            // flerdagsaftaler: tekst første dag, derefter kun en klamme (farvet streg) som på papir
            const bars = ce.filter((e) => e.allDay && (e.end - e.start) > 86400000 * 1.5 && e.start < d && !(d.getDate() === from));
            const shown = ce.filter((e) => !bars.includes(e));
            const vb = bars.find(vacType); // ferie fylder hele feltet alle dage, så perioden er tydelig
            const barHtml = vb ? `<span style="position:absolute;inset:0;background:${VAC[vacType(vb)].col}2e;border-left:4px solid ${VAC[vacType(vb)].col}"></span>` : bars.length ? `<span style="position:absolute;left:3px;top:0;bottom:0;width:4px;background:${esc(c.color)};opacity:.75;border-radius:2px"></span>` : "";
            const label = (e) => {
              if (e.allDay && (e.end - e.start) > 86400000 * 1.5) {
                const last = addDays(e.end, -1);
                return chipP(VAC[vacType(e)]?.col || c.color, `${evT(e)} <span style="opacity:.8;font-weight:500">→ ${last.getDate()}. ${MON3[last.getMonth()]}</span>`, vacType(e) ? " " + VAC[vacType(e)].cls : "", this._evTap(e));
              }
              if (c.hours && !e.allDay) {
                const cont = e.start < d;
                const key = `${e.cal}|${e.uid || ""}|${e.start.getTime()}`;
                (this._shifts = this._shifts || {})[key] = e;
                return chipP(isMeeting(e) ? "#abd6df" : c.color, `${isMeeting(e) ? "👥" : c.icon || "🕒"} ${cont ? "↳ " : tShort(e.start)}–${tShort(e.end)}`, isMeeting(e) ? " meet" : "", `data-a="shift" data-v="${esc(key)}"`) + (cont ? "" : diffPill(shiftDiff(e), true));
              }
              return pill(e, d, c.color);
            };
            let items = shown.map((e) => {
              const m = c.birthdays && /^(.*?)\s*\((?:f\.|født|gift)\s*(\d{4})\)\s*$/i.exec(e.title);
              if (!m) return label(e);
              const love = /♥|bryllup/i.test(m[1]);
              return chipP(c.color, `${love ? "" : flag}${esc(m[1])} ${d.getFullYear() - +m[2]} år`, "", this._evTap(e));
            });
            if (c.birthdays) items = bd.map((b) => chipP(c.color, `${flag}${esc(b.name)} ${d.getFullYear() - b.d.getFullYear()} år`)).concat(items);
            let badge = "";
            if (c.hours && endOfWeek && weekJob[ci] > 0) {
              badge = `<span style="position:absolute;right:4px;top:50%;transform:translateY(-50%);display:flex;align-items:center;background:rgba(20,22,22,.85);border-radius:12px"><span style="border:1.5px solid ${esc(c.color)};border-radius:12px;padding:0 7px;line-height:18px;font-size:13px;font-weight:700;color:#f6f4ec">${halfH(weekJob[ci])} ${items.length ? "t" : "t/uge"}</span>${diffPill(weekDiff[ci] || 0, true)}</span>`;
              weekJob[ci] = 0;
              weekDiff[ci] = 0;
            }
            const padR = badge ? (/diff|[+−]\d/.test(badge) ? 130 : items.length ? 52 : 80) : 0;
            const ncal = !items.length && !badge && !c.birthdays ? mem.find((x) => c.from.includes(x.name))?.calendar : null;
            return `<div ${vb && !items.length ? `${this._evTap(vb)} class="plc"` : ncal ? `data-a="calnew" data-v="${d.getTime()}|${esc(ncal)}" class="pcell plc"` : `class="plc"`} style="position:relative;flex:${c === fam ? 1.15 : 1} 1 0;width:0;min-width:0;overflow:hidden;border-left:1px solid rgba(255,255,255,.1)">${barHtml}<div class="plw" style="display:flex;align-items:center;gap:4px;height:100%;margin:0 ${4 + padR}px 0 ${bars.length ? 11 : 5}px">${items.join("")}</div>${badge}</div>`;
          })
          .join("");
        body += `<button data-a="calplan" data-v="${d.getTime()}" class="plr${isT ? " today" : h?.red ? " holy" : ""}${red ? " red" : ""}" style="position:relative;display:flex;width:100%;height:${RH}px;text-align:left;border-top:1px solid rgba(255,255,255,${dow === 1 ? 0.38 : 0.1});background:${isT ? "rgba(216,195,110,.15)" : h?.red ? "rgba(223,141,164,.1)" : weekend ? "rgba(0,0,0,.12)" : "transparent"}">
          <div style="width:${dayW}px;flex:none;display:flex;align-items:center;gap:6px;padding-left:6px;overflow:hidden">
            <span style="width:20px;font-size:13px;color:#b9b7aa">${dow === 1 ? isoWeek(d) : ""}</span>
            <span class="daychip" style="height:${RH - 3}px"><span style="width:26px;text-align:right;font-weight:700;font-size:18px;line-height:1;color:${red ? "#e59ab0" : "#f6f4ec"}">${isT ? `<span style="display:inline-flex;width:24px;height:24px;border-radius:50%;background:#d8c36e;color:#16140c;align-items:center;justify-content:center;font-size:14.5px">${d.getDate()}</span>` : d.getDate()}</span>
            <span style="font-size:13px;font-weight:500;flex:none;color:${red ? "#e59ab0" : "#dcd8c8"};text-transform:uppercase;width:31px">${DAYS[dow].slice(0, 3)}</span>
            <span class="holi">${h ? `${holiIcon(h.n) ? holiIcon(h.n) + " " : ""}${esc(h.n)}` : ""}</span></span>
            <span style="width:12px;flex:none;margin-left:auto;margin-right:4px;display:flex">${moonIcon(moon)}</span></div>
          ${cells}
          ${famLayer}
        </button>`;
      }
      const colHead = `<div style="display:flex;margin-top:6px;height:26px;align-items:flex-end;padding-bottom:4px">
        <div style="width:${dayW}px;flex:none;padding-left:6px;font-size:13px;color:#dcd8c8">UGE · DAG</div>
        ${allCols.map((c) => `<div class="pcol" style="--c:${esc(c.color)};flex:${c === fam ? 1.15 : 1} 1 0;width:0;min-width:0;box-sizing:border-box;padding-left:9px;font-size:15px;font-weight:700;letter-spacing:.4px;white-space:nowrap;color:${esc(c.color)};text-transform:uppercase">${esc(c.name)}</div>`).join("")}</div>`;
      return `<div class="card plan" style="left:0;top:0;width:1248px;height:672px">
        <div style="position:relative">${head}<button data-a="dialog" data-v="event" class="btn newev" style="position:absolute;right:0;top:46px;height:34px;padding:0 16px;background:#a6984f;border-color:#c9b866;color:#16140c;font-weight:700;font-size:13.5px">${I.plus(14)} Ny aftale</button></div>
        ${colHead}<div style="border-bottom:1px solid rgba(255,255,255,.1)">${body}</div></div>`;
    }

    pWeather(now) {
      const W = this.cfg.weather;
      const st = this.s(W.entity);
      const a = st?.attributes || {};
      const d0 = this.data.daily[0] || {};
      const wind = this._wind(a.wind_speed, a.wind_speed_unit);
      const gust = this._wind(a.wind_gust_speed, a.wind_speed_unit);
      const hourly = this.data.hourly.filter((h) => new Date(h.datetime) >= new Date(now.getTime() - 3600000)).slice(0, 12);
      const rainToday = d0.precipitation_probability;
      const sun = this.s(W.sun);
      const rise = sun?.attributes?.next_rising ? new Date(sun.attributes.next_rising) : null;
      const set = sun?.attributes?.next_setting ? new Date(sun.attributes.next_setting) : null;
      const moon = this.s(W.moon) ? this.v(W.moon) : moonPhase(now);
      const isNight = sun?.state === "below_horizon";
      const hot = wxTone(st?.state, isNight);
      const tile = (k, v, u, sub, tone, extra = "") =>
        `<div class="tile" style="height:85px;position:relative;padding:7px 14px 7px 16px;background:linear-gradient(120deg,rgba(${tone},.26),rgba(${tone},.09)),var(--card2);box-shadow:inset 3px 0 0 rgba(${tone},.85)"><div class="k" style="color:#c4c4c4">${k}</div><div style="font-size:24px;font-weight:700;line-height:1.3">${v}<span style="font-size:14px;color:#a7a7ad;font-weight:500"> ${u}</span></div><div class="k" style="font-size:12.5px;color:#b4b4b8">${sub}</div>${extra}</div>`;
      return `
      <div class="card" style="left:0;top:0;width:762px;height:336px;background:radial-gradient(90% 120% at 12% 20%,rgba(${hot},.34),rgba(${hot},.08) 75%),var(--cardbg)">
        <div class="between"><span class="lbl">${esc(W.location)} · lige nu</span><span style="display:flex;gap:8px">${fishWind(wind) ? `<span class="pill" style="display:inline-flex;align-items:center;gap:7px;background:rgba(166,152,79,.24);color:#dedcc3">${fishIcon(24)}Fiskevejr</span>` : ""}${rainToday != null ? `<span class="pill" style="background:rgba(171,214,223,.16);color:#abd6df">Regn i dag ${nf(rainToday, 0)} %</span>` : ""}</span></div>
        <div class="row" style="gap:18px;margin-top:4px">${wIcon(st?.state, 96, isNight)}<span class="big" style="font-size:70px;color:${outCol(a.temperature)}">${nf(a.temperature, 0)}°</span>
          <div><div style="font-size:22px;font-weight:600">${esc(COND[st?.state] || st?.state || "–")}</div><div class="muted" style="font-size:13.5px;color:#b4b4b8">Min ${nf(d0.templow, 0)}° · Max ${nf(d0.temperature, 0)}° · Vind ${nf(wind, 0)} m/s</div></div></div>
        <div class="lbl" style="margin-top:2px;font-size:11px">Næste 12 timer</div>
        <div style="display:grid;grid-template-columns:repeat(12,1fr);gap:6px;margin-top:8px;text-align:center">
          ${hourly
            .map((h) => {
              const t = new Date(h.datetime);
              const pp = h.precipitation_probability;
              const mm = h.precipitation;
              const pct = pp != null ? pp : mm != null ? Math.min(100, mm * 50) : 0;
              const ws = this._wind(h.wind_speed, a.wind_speed_unit);
              return `<div><div class="muted" style="font-size:12px">${pad(t.getHours())}</div><div style="height:34px;display:flex;justify-content:center;margin-top:2px">${wIcon(h.condition, 32, t.getHours() < 7 || t.getHours() > 17)}</div>
              <div style="font-weight:700;font-size:14px;color:${outCol(h.temperature)}">${nf(h.temperature, 0)}°</div>
              <div style="height:4px;border-radius:2px;background:rgba(171,214,223,.16);margin:6px 4px 0"><i style="display:block;height:100%;width:${pct}%;background:#abd6df;border-radius:2px"></i></div>
              <div style="font-size:11.5px;margin-top:3px;color:${pct >= 50 ? "#abd6df" : "#a0a0a5"}">${pp != null ? nf(pp, 0) + "%" : mm != null ? nf(mm, 1) + " mm" : ""}</div>
              <div class="muted" style="font-size:11.5px">${nf(ws, 0)} m/s</div>${fishWind(ws) ? `<div style="display:flex;justify-content:center;margin-top:1px">${fishIcon(22)}</div>` : ""}</div>`;
            })
            .join("")}
        </div>
      </div>
      <div class="card" style="left:771px;top:0;width:477px;height:336px">
        <div class="lbl">Detaljer</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px">
          ${tile("Vind", nf(wind, 0), "m/s", `Fra ${bearingTxt(a.wind_bearing)}${gust != null ? ` · stød ${nf(gust, 0)}` : ""}`, WX.teal, `<span style="position:absolute;right:12px;top:12px;color:var(--accent)">${I.arrow(16, ((a.wind_bearing || 0) + 180) % 360)}</span>`)}
          ${tile("Luftfugtighed", nf(a.humidity, 0), "%", a.dew_point != null ? `Dugpunkt ${nf(a.dew_point, 0)}°` : "", WX.blaa)}
          ${tile("Lufttryk", nf(a.pressure, 0), "hPa", a.pressure == null ? "" : a.pressure < 1000 ? "Lavtryk" : a.pressure > 1020 ? "Højtryk" : "Normalt", WX.gron)}
          ${tile("UV-indeks", nf(a.uv_index ?? 0, 0), "", (a.uv_index ?? 0) < 3 ? "Lav" : (a.uv_index ?? 0) < 6 ? "Moderat" : "Høj", (a.uv_index ?? 0) >= 6 ? WX.rod : WX.guld)}
          ${tile("Sol", rise ? hhmm(rise) : "–", "op", set ? `${hhmm(set)} ned` : "", WX.guld)}
          ${tile("Måne", esc(MOON[moon] || moon || "–"), "", a.cloud_coverage != null ? `Skydække ${nf(a.cloud_coverage, 0)} %` : "", WX.creme)}
        </div>
      </div>
      <div class="card" style="left:0;top:345px;width:1248px;height:303px">
        <div class="lbl">Næste 6 dage</div>
        <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin-top:12px">
          ${this.data.daily
            .slice(0, 6)
            .map((d, i) => {
              const t = new Date(d.datetime);
              const lo = d.templow ?? 0, hi = d.temperature ?? 0;
              const left = Math.max(0, Math.min(92, ((lo + 5) / 25) * 100));
              const right = Math.max(left + 8, Math.min(100, ((hi + 5) / 25) * 100));
              const pp = d.precipitation_probability;
              const tone = wxTone(d.condition);
              const ws = this._wind(d.wind_speed, a.wind_speed_unit);
              return `<div class="tile" style="height:240px;position:relative;padding-top:8px;padding-bottom:6px;text-align:center;background:linear-gradient(180deg,rgba(${tone},${i === 0 ? ".42" : ".26"}),rgba(${tone},.07)),var(--card2);${i === 0 ? "box-shadow:inset 0 0 0 1.5px rgba(143,179,173,.75)" : ""}">
                <div style="font-weight:700;font-size:15px;margin-top:2px;${i === 0 ? "color:var(--accent)" : ""}">${i === 0 ? "I dag" : cap(DAYS_SHORT[t.getDay()])}</div>
                <div class="muted" style="font-size:12.5px;color:#b4b4b8">${t.getDate()}/${t.getMonth() + 1}</div>
                <div style="height:56px;display:flex;justify-content:center;margin-top:8px">${wIcon(d.condition, 54)}</div>
                <div class="muted" style="font-size:13.5px;margin-top:6px;color:#c4c4c4">${esc(COND[d.condition] || d.condition || "")}</div>
                <div style="font-size:20px;font-weight:700;margin-top:2px;color:${outCol(hi)}">${nf(hi, 0)}° <span class="muted" style="font-size:15px;font-weight:500">${nf(lo, 0)}°</span></div>
                <div style="height:5px;border-radius:3px;background:rgba(255,255,255,.1);margin:7px 14px 0;position:relative"><i style="position:absolute;left:${left}%;width:${right - left}%;height:100%;border-radius:3px;background:linear-gradient(90deg,${outCol(lo)},${outCol(hi)})"></i></div>
                <div style="font-size:13px;font-weight:600;color:#abd6df;margin-top:8px">${pp != null ? nf(pp, 0) + " % regn" : d.precipitation != null ? nf(d.precipitation, 1) + " mm regn" : ""}</div>
                <div class="muted" style="font-size:12.5px;color:#b4b4b8">${nf(ws, 0)} m/s</div>${fishWind(ws) ? `<span style="position:absolute;right:14px;top:14px">${fishIcon(32)}</span>` : ""}</div>`;
            })
            .join("")}
        </div>
      </div>`;
    }

    // Siden ligger i musik.js og har sin egen DOM (se _render). Dette vises kun, hvis filen ikke kunne hentes
    pMusic() {
      return `<div class="card" style="inset:0"><div class="lbl">Spotify</div><p class="muted">Siden kunne ikke hentes. Genindlæs skærmen for at prøve igen.</p></div>`;
    }

    // spotify:playlist:… ud fra begge former for id
    _spUri(it) {
      return it?.uri || /spotify:\w+:\w+$/.exec(decodeURIComponent(it?.media_content_id || ""))?.[0] || null;
    }
    // Egen integration (familie_spotify): alle elementer, søgning og "senest brugt". Findes den ikke, bruges HA's egen liste (48 stk.)
    async _sp(cmd, data) {
      return this._hass.callWS({ type: `familie_spotify/${cmd}`, ...data });
    }
    _used(uri) {
      if (this._fsSpotify && uri) this._sp("used", { uri }).then(() => ["playlists", "albums", "artists", "shows"].forEach((k) => {
        // flyt straks det brugte forrest, så rækkefølgen passer næste gang listen vises
        for (const b of [this.data.browse, ...(this.data.browse.accounts || [])]) {
          const l = b[k], n = (l || []).findIndex((x) => this._spUri(x) === uri);
          if (n > 0) b[k] = [l[n], ...l.slice(0, n), ...l.slice(n + 1)];
        }
      })).catch(() => {});
    }
    // Alle Sonos-højttalere fast i bunden af Spotify-siden: vælg, spil med, lydløs og lydstyrke uden at skifte fane
    _sonosBar(master, spk) {
      const grp = this.a(master, "group_members") || [master];
      const vols = spk.map((x) => this._vol(x.entity));
      const on = this._sonosOn();
      const same = on.every((e) => this._vol(e) === this._vol(on[0]));
      const allIn = grp.length > 1 && on.every((e) => grp.includes(e) || this._isTv(e));
      // Med computeren er der seks felter, så de gøres lidt smallere, for at alle kan ses uden at rulle
      const six = this._connDev !== undefined, B = six ? 36 : 38;
      const rnd = `width:${B}px;height:38px;border-radius:19px;padding:0;flex:none;`;
      const tile = (x, i) => {
        const e = x.entity, st = this.s(e), at = st?.attributes || {}, vol = vols[i];
        const isM = e === master, inG = grp.includes(e), muted = at.is_volume_muted, off = !st || st.state === "unavailable";
        const sub = off ? "Ikke på nettet" : this._isTv(e) ? "Tv-lyd" : isM ? (st.state === "playing" ? "♪ Spiller" : "Valgt") : inG ? "Spiller med" : st.state === "playing" ? `♪ ${esc(at.media_title || "Spiller")}` : "Ledig";
        return `<div style="flex:1 0 ${six ? 172 : 190}px;min-width:0;height:108px;box-sizing:border-box;padding:10px ${six ? 9 : 12}px;border-radius:16px;position:relative;overflow:hidden;background:var(--cardbg);border:1.5px solid ${isM ? "#8fb3ad" : inG ? "rgba(143,179,173,.4)" : "#2e3b38"};${off ? "opacity:.45;" : ""}">
          <div class="between" style="gap:5px"><button data-a="speaker" data-v="${esc(e)}" style="flex:1;min-width:0;height:38px;text-align:left"><div class="ellipsis" style="font-weight:700;font-size:14px">${esc(x.name)}</div><div class="ellipsis" style="font-size:11.5px;color:${inG ? "#a9c7c2" : "#8e8e93"}">${sub}</div></button>
            ${isM || master === CONN ? "" : `<button data-a="sgroup" data-v="${esc(e)}" class="btn" aria-label="${inG ? "Fjern fra gruppen" : "Spil med"}" style="height:34px;border-radius:17px;padding:0 8px;flex:none;font-size:12px;white-space:nowrap;${inG ? "background:#8b9f96;border-color:#8b9f96;color:#111" : ""}">${inG ? "✓ Med" : "Tilføj"}</button>`}</div>
          <div class="between" style="margin-top:8px"><button data-a="smute" data-v="${esc(e)}" class="btn" aria-label="Lydløs" style="${rnd}${muted ? "background:#9a676c;border-color:#9a676c;color:#fff" : ""}">${muted ? "🔇" : I.vol(14)}</button>
            <div class="row" style="gap:${six ? 2 : 4}px"><button data-a="svolstep" data-v="${esc(e)}|-5" class="btn" aria-label="Lavere" style="${rnd}font-size:20px">−</button><span style="width:${six ? 38 : 44}px;text-align:center;font-weight:700;font-size:${six ? 13 : 14}px;${muted ? "color:#8e8e93" : ""}">${vol}%</span><button data-a="svolstep" data-v="${esc(e)}|5" class="btn" aria-label="Højere" style="${rnd}font-size:20px">+</button></div></div>
          <i style="position:absolute;left:0;bottom:0;height:3px;width:${vol}%;background:${muted ? "#5a5a60" : "#8fb3ad"}"></i></div>`;
      };
      return `<div style="position:absolute;left:0;top:540px;width:1248px;height:108px;display:flex;gap:9px;overflow-x:auto">
        ${spk.map(tile).join("")}
        ${this._connTile(master)}
        ${spk.length > 1 ? `<div style="flex:0 0 ${six ? 188 : 204}px;height:108px;box-sizing:border-box;padding:10px 12px;border-radius:16px;background:var(--cardbg);border:1.5px solid rgba(201,184,102,.45)">
          <button data-a="svolsame" class="btn" style="width:100%;height:38px;padding:0;border-radius:19px;font-size:13.5px;white-space:nowrap;${same ? "background:#3a3626;border-color:#6b6238;color:#dedcc3" : "background:#c9b866;border-color:#c9b866;color:#2a2410"}">${same ? "✓ Ens lydstyrke" : "Ens lydstyrke"} · ${this._volSame()}%</button>
          <div class="row" style="gap:6px;margin-top:8px"><button data-a="${allIn ? "sgnone" : "sgall"}" class="btn" style="flex:1;height:38px;padding:0;border-radius:19px;font-size:13px;white-space:nowrap">${allIn ? "Opdel" : "Hele huset"}</button><button data-a="svolallstep" data-v="-5" class="btn" aria-label="Alle lavere" style="${rnd}font-size:20px">−</button><button data-a="svolallstep" data-v="5" class="btn" aria-label="Alle højere" style="${rnd}font-size:20px">+</button></div></div>` : ""}
      </div>`;
    }

    _connTile(master) {
      const st = this._connState();
      if (!st) return "";
      const isM = master === CONN, off = st.state === "unavailable", on = !!this._connActive(), playing = st.state === "playing", vol = this._vol(CONN);
      const b = (d, l, t) => `<button data-a="svolstep" data-v="${CONN}|${d}" class="btn" aria-label="${l}" style="width:36px;height:38px;border-radius:19px;padding:0;flex:none;font-size:20px">${t}</button>`;
      return `<div style="flex:0 0 140px;height:108px;box-sizing:border-box;padding:10px 12px;border-radius:16px;position:relative;overflow:hidden;background:var(--cardbg);border:1.5px solid ${isM ? "#8fb3ad" : "#2e3b38"};${off ? "opacity:.6;" : ""}">
          <button data-a="speaker" data-v="${CONN}" style="display:block;width:100%;height:38px;text-align:left"><div class="ellipsis" style="font-weight:700;font-size:14px">${esc(this._connName())}</div><div class="ellipsis" style="font-size:11.5px;color:${isM ? "#a9c7c2" : "#8e8e93"}">${off ? "Åbn Spotify på den" : playing ? "♪ Spiller" : isM ? "Valgt" : "Ledig"}</div></button>
          ${on ? `<div class="between" style="margin-top:8px">${b(-5, "Lavere", "−")}<span style="font-weight:700;font-size:14px">${vol}%</span>${b(5, "Højere", "+")}</div><i style="position:absolute;left:0;bottom:0;height:3px;width:${vol}%;background:#8fb3ad"></i>` : ""}</div>`;
    }
    // Kan den vælges nu? Ellers vis hvorfor
    _connReady() {
      if (this._connDev) return true;
      this._connT = 0;
      this._connPoll();
      this._toast(`Åbn Spotify på ${this._connName()}. Den kan vælges her kort efter`);
      return false;
    }

    _sonosOn() {
      return this._sonosList().map((x) => x.entity).filter((e) => this.v(e) !== "unavailable");
    }
    // Niveauet "Ens lydstyrke" sætter alle til: den valgte højttalers (ellers den første)
    _volSame() {
      const on = this._sonosOn(), m = this.player();
      return this._vol(on.includes(m) ? m : on[0]);
    }
    // Rum, der til- og fravælges hurtigt efter hinanden, samles til ét kald, og kaldene sendes ét ad gangen.
    // Sendes de samtidig, venter Home Assistant på hver sin gruppe, og de fejler efter 30 sekunder
    _sonosGroup(master, list, on) {
      if (master === CONN || list.includes(CONN)) return this._toast(`${this._connName()} kan ikke spille sammen med rummene. Vælg enten den eller et rum`);
      const w = (this._sgWait ||= new Map());
      list.forEach((e) => w.set(e, { master, on }));
      clearTimeout(this._sgTimer);
      this._sgTimer = setTimeout(() => this._sonosFlush(), 700);
    }
    async _sonosFlush() {
      if (this._sgBusy || !this._sgWait?.size) return;
      this._sgBusy = true;
      const all = [...this._sgWait];
      this._sgWait.clear();
      const send = async (service, data) => {
        try { await this._hass.callService("media_player", service, data); } catch (e) { this._toast(e?.message || "Rummene kunne ikke samles"); }
      };
      const inG = (m, e) => (this.a(m, "group_members") || []).includes(e);
      const off = all.filter(([e, x]) => !x.on && inG(x.master, e)).map(([e]) => e);
      if (off.length) await send("unjoin", { entity_id: off });
      for (const m of new Set(all.filter(([, x]) => x.on).map(([, x]) => x.master))) {
        const add = all.filter(([e, x]) => x.on && x.master === m && e !== m && !inG(m, e)).map(([e]) => e);
        if (add.length) await send("join", { entity_id: m, group_members: add });
      }
      this._sgBusy = false;
      this._sonosFlush();
    }
    _setVol(e, pct) {
      (this._volWant ||= {})[e] = { v: pct, t: Date.now() };
      this.call("media_player", "volume_set", { entity_id: e, volume_level: pct / 100 });
    }

    // Lydstyrke i %. Efter et tryk bruges den ønskede værdi kort, så hurtige tryk lægges sammen
    _vol(e) {
      const w = this._volWant?.[e];
      return w && Date.now() - w.t < 2000 ? w.v : Math.round((this.a(e, "volume_level") || 0) * 100);
    }

    _sportFavs() {
      let f = null;
      try {
        f = JSON.parse(localStorage.getItem("fs_sport_favs") || "null");
      } catch (e) {}
      return new Set((Array.isArray(f) ? f : this.cfg.sport?.favorites || []).map((x) => String(x).toLowerCase()));
    }

    _sportFavToggle(name) {
      const cur = [...this._sportFavs()];
      const k = String(name).toLowerCase();
      const all = this._sportNames();
      const next = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k];
      // gem med pæne navne
      localStorage.setItem("fs_sport_favs", JSON.stringify(next.map((x) => all.find((n) => n.toLowerCase() === x) || x)));
    }

    _sportNames() {
      const S = this.cfg.sport || {};
      const hb = new Set(["Danmark"]);
      for (const e of this.data.sport || []) if (e.sport === "hånd") [e.home.n, e.away.n].forEach((n) => n && hb.add(n));
      return [...(S.football || []).map((t) => t.name), ...[...hb].sort((a, b) => a.localeCompare(b, "da")), ...((S.darts || {}).top20 || [])];
    }

    _sportUi() {
      const S = this.cfg.sport || {};
      const D = S.darts || {};
      const favs = this._sportFavs();
      const isFav = (n) => !!n && favs.has(String(n).toLowerCase());
      const star = (n) => (isFav(n) ? `<span style="color:#d8c97a;font-size:.95em;margin-left:3px">★</span>` : "");
      const svcs = (S.services || []).map((x) => (typeof x === "string" ? { name: x, covers: [x] } : x));
      const viaMine = (tv) => {
        const t = String(tv || "").toLowerCase();
        return svcs.filter((v) => (v.covers || [v.name]).some((c) => t.includes(String(c).toLowerCase()))).map((v) => v.name);
      };
      const tvPill = (tv, big) => {
        const parts = String(tv || "").split(" / ").map((x) => x.trim()).filter(Boolean);
        const one = (c) => {
          const mine = viaMine(c).length > 0;
          return `<span title="${mine ? "I har adgang" : ""}" style="display:inline-flex;align-items:center;gap:5px;background:${mine ? "rgba(141,181,150,.22)" : "rgba(201,184,102,.12)"};color:${mine ? "#a9d0b2" : "#cfc293"};border-radius:7px;padding:${big ? "4px 8px" : "2px 7px"};font-size:${big ? 12 : 11.5}px;font-weight:600;white-space:nowrap">${mine ? "✓ " : ""}${esc(c)}</span>`;
        };
        return `<span style="display:inline-flex;flex-wrap:wrap;gap:4px;justify-content:flex-end;align-items:center">${parts.length ? parts.map(one).join("") : `<span class="muted" style="font-size:11.5px">TV ukendt</span>`}</span>`;
      };
      const logo = (o, sz) => {
        if (safeUrl(o.logo)) return `<img src="${esc(o.logo)}" style="width:${sz}px;height:${sz}px;object-fit:contain;flex:none">`;
        if (FLAG[o.n]) return `<span style="font-size:${Math.round(sz * 0.8)}px;line-height:${sz}px;width:${sz}px;text-align:center;flex:none">${FLAG[o.n]}</span>`;
        return `<span style="width:${sz}px;height:${sz}px;border-radius:50%;background:var(--card2);display:inline-flex;align-items:center;justify-content:center;font-size:${Math.round(sz * 0.36)}px;font-weight:700;color:#c7c7cc;flex:none">${esc(String(o.n || "?").slice(0, 3).toUpperCase())}</span>`;
      };
      const dartFav = (D.top20 || []).some(isFav);
      const evFav = (e) => isFav(e.home.n) || isFav(e.away.n) || (e.sport === "dart" && dartFav) || e.sport === "f1" || !!e.always;
      return { S, D, favs, isFav, star, tvPill, logo, evFav };
    }

    pBall(now) {
      const { S, D, isFav, star, tvPill, logo, evFav } = this._sportUi();
      const view = this.ui.sportView || "fav";
      const kind = this.ui.sportKind || "all";
      const emo = (sp) => ({ hånd: "🤾", dart: "🎯", f1: "🏎️" }[sp] || "⚽");
      const dayTxt = (d) => {
        const diff = Math.round((startOfDay(d) - startOfDay(now)) / 86400000);
        const base = `${DAYS_SHORT[d.getDay()]} ${d.getDate()}. ${MON3[d.getMonth()]}`;
        return diff === 0 ? `I dag · ${base}` : diff === 1 ? `I morgen · ${base}` : base;
      };
      const up = (this.data.sport || [])
        .filter((e) => e.state !== "post" && (e.end ? e.end > now : e.date > now - 3 * 3600000))
        .map((e) => (e.end && !e.noTime && e.date <= now ? { ...e, state: "in" } : e));
      const when = (e) => (e.state === "in" ? "Live nu" : dayTxt(e.date).replace(/ · .*/, "") + (e.noTime ? "" : ` kl. ${hhmm(e.date)}`));
      const shown = up.filter((e) => (kind === "all" || e.sport === kind) && (view === "all" || evFav(e))).slice(0, 120);
      const chip = (a, v, label, on) => `<button data-a="${a}" data-v="${v}" class="btn" style="height:38px;padding:0 14px;font-size:13.5px;${on ? "background:var(--accent);border-color:var(--accent);color:#fff" : ""}">${label}</button>`;
      const bar = `<div style="position:absolute;left:0;top:0;width:1247px;height:40px;display:flex;align-items:center;gap:8px">
        ${chip("sview", "fav", "★ Mine favoritter", view === "fav")}${chip("sview", "all", "Vis alt", view === "all")}
        <span style="width:14px"></span>
        ${chip("skind", "all", "Alle sportsgrene", kind === "all")}${chip("skind", "fod", "⚽ Fodbold", kind === "fod")}${chip("skind", "hånd", "🤾 Håndbold", kind === "hånd")}${chip("skind", "dart", "🎯 Dart", kind === "dart")}${chip("skind", "f1", "🏎️ Formel 1", kind === "f1")}
        <span style="flex:1"></span>${chip("dialog", "sportfav", "☆ Vælg favoritter", false)}</div>`;
      let lastDay = "";
      // Enkeltkampene i en dartsession i spillerækkefølge. Resultater vises med vilje ikke.
      const duels = (e) =>
        (e.matches || []).length
          ? `<div class="duels" style="margin:-2px 0 8px 189px;display:grid;gap:5px">${e.matches
              .map(([a, b, done], i) => `<div class="ellipsis" style="font-size:13px;${done ? "opacity:.5" : ""}"><span class="muted" style="display:inline-block;width:20px">${i + 1}.</span>${esc(a)}${star(a)} – ${esc(b)}${star(b)}${done ? ' <span class="muted" style="font-size:12px">· spillet</span>' : ""}</div>`)
              .join("")}</div>`
          : e.draw
            ? `<div class="duels" style="margin:-2px 0 8px 189px"><div class="muted" style="font-size:12px;margin-bottom:5px">Kendte opgør i runden · dag ikke offentliggjort</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:5px 14px">${e.draw.map(([a, b]) => `<div class="ellipsis" style="font-size:13px">${esc(a)}${star(a)} – ${esc(b)}${star(b)}</div>`).join("")}</div></div>`
            : "";
      const rows = shown
        .map((e) => {
          const head = "";
          const dk = dayTxt(e.date).replace(/ · .*/, "");
          const name = e.title
            ? `<b class="ellipsis" style="font-size:14px">${esc(e.title)}</b>`
            : `${logo(e.home, 24)}<b class="ellipsis" style="font-size:14px">${esc(e.home.sh || e.home.n)}${star(e.home.n)} – ${esc(e.away.sh || e.away.n)}${star(e.away.n)}</b>${logo(e.away, 24)}`;
          return `${head}<div class="sep row" style="gap:12px;padding:7px 0;align-items:center">
            <div style="width:150px;flex:none;font-size:13.5px;white-space:nowrap;color:${e.state === "in" ? "#b9737b" : "#fff"}">${e.state === "in" ? "<b>Live nu</b>" : `<span style="color:#d8c97a;font-weight:600">${esc(dk)}</span>${e.noTime ? ` <span class="muted" style="font-size:12px">tid ukendt</span>` : ` <b>${hhmm(e.date)}</b>`}`}</div>
            <span style="font-size:15px;flex:none">${emo(e.sport)}</span>
            <div class="row" style="gap:8px;flex:1;min-width:0;align-items:center">${name}</div>
            <div class="muted ellipsis" style="width:110px;font-size:12.5px;flex:none">${esc(e.comp)}</div>
            <div style="width:210px;flex:none;text-align:right">${tvPill(e.tv)}</div></div>${duels(e)}`;
        })
        .join("");
      const empty = this.data.sport ? (view === "fav" ? "Ingen kommende kampe for dine favoritter – tryk ‘Vis alt’ eller vælg flere favoritter." : "Ingen kommende kampe") : "Henter kampe …";
      // favoritter: næste kamp pr. hold
      const favTeams = this._sportNames().filter((n) => isFav(n) && !(D.top20 || []).includes(n));
      const favRows = favTeams
        .map((n) => ({ n, e: up.find((x) => x.home.n === n || x.away.n === n) }))
        .sort((a, b) => (a.e ? a.e.date : Infinity) - (b.e ? b.e.date : Infinity))
        .map(({ n, e }) => {
          const info = (this.data.sportTeams || {})[n] || {};
          const lg = info.logo || (e ? (e.home.n === n ? e.home.logo : e.away.logo) : "");
          const opp = e ? (e.home.n === n ? `mod ${e.away.sh || e.away.n}` : `ude mod ${e.home.sh || e.home.n}`) : "Ingen kampe fundet";
          return `<div class="sep row" style="gap:10px;padding:8px 0;align-items:center">${logo({ n, logo: lg }, 28)}
            <div style="flex:1;min-width:0"><div class="ellipsis" style="font-size:14px;font-weight:700">${esc(n)}${star(n)}</div>
            <div class="muted ellipsis" style="font-size:12px">${e ? `${esc(dayTxt(e.date).replace(/ · .*/, ""))} ${e.noTime ? "" : "kl. " + hhmm(e.date)} · ` : ""}${esc(opp)}</div></div>
            ${e ? `<div style="flex:none;max-width:150px">${tvPill(e.tv)}</div>` : ""}</div>`;
        })
        .join("");
      const majors = (D.majors || []).map((m) => ({ ...m, f: new Date(m.from + "T00:00:00"), t: new Date(m.to + "T23:59:59") })).filter((m) => m.t >= now);
      const nextDart = up.find((e) => e.sport === "dart");
      const myDarts = (D.top20 || []).filter(isFav);
      const dartHtml = `${nextDart ? `<div class="sep" style="padding:7px 0"><div class="between" style="gap:8px"><b class="ellipsis" style="font-size:13.5px">${esc(nextDart.title)}</b><span style="flex:none;font-size:12.5px;color:#d8c97a;font-weight:600">${esc(when(nextDart))}</span></div><div class="muted ellipsis" style="font-size:11.5px">Næste session · ${esc(nextDart.comp)}</div></div>` : ""}
        ${majors
          .slice(0, nextDart ? 2 : 3)
          .map((m) => {
            const on = m.f <= now;
            return `<div class="sep" style="padding:7px 0"><div class="between" style="gap:8px"><b class="ellipsis" style="font-size:13.5px">${on ? '<span style="color:#b9737b">● </span>' : ""}${esc(m.name)}</b><span style="flex:none;font-size:12.5px;color:#d8c97a;font-weight:600">${on ? `til ${m.t.getDate()}. ${MON3[m.t.getMonth()]}` : `${m.f.getDate()}. ${MON3[m.f.getMonth()]}`}</span></div><div class="muted ellipsis" style="font-size:11.5px">${esc(m.place || "")}</div></div>`;
          })
          .join("")}
        <div class="muted ellipsis" style="font-size:12px;margin-top:8px">Dine spillere: ${myDarts.length ? myDarts.map((n) => `<b style="color:#fff">${esc(n)}</b>${star(n)}`).join(", ") : "ingen valgt"}</div>`;
      return `${bar}
        <div class="card" style="left:0;top:48px;width:828px;height:568px;display:flex;flex-direction:column"><div class="between"><div class="lbl">Kommende kampe · hvor ser du dem</div><span class="muted" style="font-size:11.5px">${shown.length} kampe · ✓ grøn = det har I</span></div>
          <div style="flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;margin-top:2px;padding-right:4px">${rows || `<div class="muted" style="font-size:13px;margin-top:12px">${empty}</div>`}</div></div>
        <div class="card" style="left:836px;top:48px;width:411px;height:318px;display:flex;flex-direction:column"><div class="lbl">★ Dine hold · næste kamp</div>
          <div style="flex:1;overflow-y:auto;margin-top:2px">${favRows || `<div class="muted" style="font-size:13px;margin-top:12px">Ingen favorithold valgt.</div>`}</div></div>
        <div class="card" style="left:836px;top:374px;width:411px;height:242px;overflow:hidden"><div class="between"><div class="lbl">🎯 Dart</div>${tvPill(D.tv)}</div><div style="margin-top:2px">${dartHtml}</div></div>`;
    }

    vSportFav() {
      const { S, D, isFav } = this._sportUi();
      const names = this._sportNames();
      const fb = (S.football || []).map((t) => t.name);
      const dt = D.top20 || [];
      const hb = names.filter((n) => !fb.includes(n) && !dt.includes(n));
      const btn = (n) => `<button type="button" data-a="sfav" data-v="${esc(n)}" class="btn" style="height:38px;padding:0 12px;font-size:13.5px;justify-content:flex-start;${isFav(n) ? "background:rgba(201,184,102,.18);border-color:rgba(216,201,122,.6);color:#fff" : ""}"><span style="color:${isFav(n) ? "#d8c97a" : "#6b6b70"};margin-right:6px">${isFav(n) ? "★" : "☆"}</span>${esc(n)}</button>`;
      const sec = (t, arr) => `<div class="lbl" style="margin:14px 0 8px">${t}</div><div style="display:flex;flex-wrap:wrap;gap:8px">${arr.map(btn).join("")}</div>`;
      return `<div class="overlay"><div class="dialog" style="width:980px;max-height:700px;overflow:auto">
        <div class="between"><h3>Vælg favoritter</h3><button type="button" data-a="close" class="muted" style="font-size:22px">×</button></div>
        <div class="muted" style="font-size:13px">Tryk for at slå til/fra. Favoritter får ★ og vises under ‘Mine favoritter’.</div>
        ${sec("⚽ Fodbold", fb)}${sec("🤾 Håndbold", hb)}${sec("🎯 Dart · PDC top 20", dt)}
        <div class="row" style="margin-top:18px;justify-content:flex-end"><button type="button" data-a="close" class="btn primary" style="height:44px;padding:0 24px">Færdig</button></div></div></div>`;
    }

    pAppl(now) {
      const A = this.cfg.appliances || {};
      const st = (e) => this.s(e);
      const val = (e) => this.s(e)?.state;
      const on = (e) => val(e) === "on";
      const svc = (d) => `data-a="svc" data-d='${esc(JSON.stringify(d))}'`;
      // Knap med ikon over en kort tekst
      const ib = (icon, label, attr, cls = "") => `<button ${attr} class="btn ib ${cls}">${icon}<span>${esc(label)}</span></button>`;
      const row = (body, top = 6) => `<div style="display:flex;gap:6px;margin-top:${top}px">${body}</div>`;
      const foot = (body) => `<div style="display:flex;gap:8px;position:absolute;left:16px;right:16px;bottom:16px">${body}</div>`;
      const chip = (icon, name, value) => `<div class="ichip" style="flex:1">${aIcon(icon, 22)}<span style="min-width:0"><b>${value}</b><small>${name}</small></span></div>`;
      const top = (icon, pct, col, title, sub, right = "") => `<div style="display:flex;align-items:center;gap:14px;margin-top:10px">${aRing(icon, pct, col)}<div style="flex:1;min-width:0"><div style="font-size:26px;font-weight:700;line-height:1.15">${title}</div><div class="muted ellipsis" style="font-size:13px;margin-top:2px">${sub}</div></div>${right}</div>`;
      const tog = (e, label, icon) => (st(e) ? ib(aIcon(icon), label, `data-a="toggle" data-e="${esc(e)}"`, on(e) ? "c-up sel" : "") : "");
      const ago = (t) => {
        const d = new Date(t);
        if (isNaN(d)) return "–";
        const diff = Math.round((startOfDay(now) - startOfDay(d)) / 86400000);
        return `${diff === 0 ? "I dag" : diff === 1 ? "I går" : `${d.getDate()}. ${MON3[d.getMonth()]}`} kl. ${hhmm(d)}`;
      };
      // ---------------- opvaskemaskine
      const P = A.dishwasher || "";
      const de = (x) => `${x}.${P}_`;
      const ops = { inactive: "Slukket", ready: "Klar", delayedstart: "Udskudt start", run: "Kører", pause: "Pause", actionrequired: "Kræver handling", finished: "Færdig", error: "Fejl", aborting: "Afbryder" };
      const PROG = { intensiv_70: "Intensiv 70°", auto_2: "Auto 45–65°", eco_50: "Eco 50°", quick_45: "Kvik 45°", pre_rinse: "Forskyl", quick_65: "Kvik 65°", machine_care: "Maskinpleje", kurz_60: "Kort 60°", mixed_load: "Blandet", night_wash: "Nat (stille)", super_60: "Super 60°" };
      const PICON = { intensiv_70: "pot", auto_2: "auto", eco_50: "leaf", quick_45: "quick", quick_65: "quick", kurz_60: "clock", mixed_load: "mixed", night_wash: "moon", super_60: "star" };
      const pName = (o) => PROG[String(o || "").replace(/^dishcare_dishwasher_program_/, "")] || String(o || "–").replace(/^dishcare_dishwasher_program_/, "").replace(/_/g, " ");
      const opState = val(de("sensor") + "operation_state");
      const running = ["run", "delayedstart", "pause"].includes(opState);
      const prog = parseFloat(val(de("sensor") + "program_progress"));
      const fin = new Date(val(de("sensor") + "program_finish_time"));
      const selE = de("select") + "selected_program";
      const sel = val(selE);
      const opts = this.a(selE, "options") || [];
      const door = val(de("sensor") + "dor");
      const dwOk = !!st(de("sensor") + "operation_state");
      const dwHtml = !dwOk
        ? `<div class="muted" style="margin-top:14px">Opvaskemaskinen blev ikke fundet (Home Connect).</div>`
        : `${top("dish", running ? prog : 0, "var(--accent)", esc(ops[opState] || opState || "–"), running ? `${esc(pName(val(de("select") + "active_program") || sel))}${!isNaN(prog) ? ` · ${Math.round(prog)} %` : ""}` : esc(pName(sel)) + (on(de("binary_sensor") + "remote_start") ? "" : " · slå fjernstart til på maskinen"))}
           ${row(chip("door", "Låge", door === "open" ? "Åben" : door === "closed" ? "Lukket" : "–") + (running ? chip("clock", "Færdig kl.", isNaN(fin) ? "–" : hhmm(fin)) : chip("remote", "Fjernstart", on(de("binary_sensor") + "remote_start") ? "Klar" : "Fra")), 12)}
           <div class="lbl" style="margin:12px 0 0">Program</div>
           <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:8px">${opts
             .filter((o) => !/pre_rinse|machine_care/.test(o))
             .slice(0, 9)
             .map((o) => ib(aIcon(PICON[String(o).replace(/^dishcare_dishwasher_program_/, "")] || "dish"), pName(o), svc({ d: "select", s: "select_option", x: { entity_id: selE, option: o } }), o === sel ? "on" : ""))
             .join("")}</div>
           <div class="lbl" style="margin:12px 0 0">Tilvalg</div>
           ${row(tog(de("switch") + "half_load", "Halv fyld", "half") + tog(de("switch") + "vario_speed", "VarioSpeed", "speed") + tog(de("switch") + "intensive_zone", "Intensiv zone", "zone"), 8)}
           ${foot((running ? ib(aIcon("stop"), "Stop", svc({ d: "button", s: "press", x: { entity_id: de("button") + "stop_program" } }), "xl c-down") : ib(aIcon("play"), "Start " + pName(sel), svc({ d: "select", s: "select_option", x: { entity_id: de("select") + "active_program", option: sel } }), `xl primary c-up ${on(de("binary_sensor") + "remote_start") ? "" : "dim"}`))
             + (st(de("switch") + "power") ? ib(aIcon("power"), on(de("switch") + "power") ? "Tændt" : "Tænd", `data-a="toggle" data-e="${esc(de("switch") + "power")}"`, `xl ${on(de("switch") + "power") ? "c-up sel" : ""}`) : ""))}`;
      // ---------------- robotstøvsuger
      const R = this._vacuum();
      const V = R.id;
      const vp = String(V || "").replace(/^vacuum\./, "");
      const vs = (x) => `sensor.${vp}_${x}`;
      const vb = (x) => `binary_sensor.${vp}_${x}`;
      const vState = val(V);
      const VST = { docked: "I dock", cleaning: "Gør rent", returning: "Kører hjem", idle: "Venter", paused: "Pause", error: "Fejl" };
      const SST = { charging: "Lader", charging_complete: "Fuldt opladet", cleaning: "Gør rent", returning_home: "Kører hjem", idle: "Venter", paused: "Pause", emptying_the_bin: "Tømmer", washing_the_mop: "Vasker moppe", drying_the_mop: "Tørrer moppe" };
      const batt = R.dreame ? R.battery : parseFloat(val(vs("batteri")));
      const warn = R.dreame ? R.warnings : [
        [vb("vandmangel"), "Mangler vand"],
        [vb("dock_beholder_til_snavset_vand"), "Tøm beholder med snavset vand"],
        [vb("dock_beholder_til_rent_vand"), "Fyld rent vand i docken"],
        [vb("dock_rengoringsvaeske"), "Fyld rengøringsvæske"],
      ].filter(([e]) => on(e)).map(([, t]) => t);
      const err = val(vs("vacuum_error"));
      if (!R.dreame && err && !["none", "unknown", "unavailable"].includes(err)) warn.unshift("Fejl: " + err);
      const cons = [
        ["Hovedbørste", vs("hovedborste_restlevetid"), 300],
        ["Sidebørste", vs("sideborste_restlevetid"), 200],
        ["Filter", vs("filter_restlevetid"), 150],
      ];
      const modeE = R.dreame ? R.find("select", "cleaning_mode") : `select.${vp}_rengoringstilstand`;
      const MODE = R.dreame ? R.modes : { vacuum: "Støvsug", mop: "Mop", vac_and_mop: "Støvsug + mop", vac_followed_by_mop: "Støvsug, så mop" };
      const fans = R.dreame ? R.fans : { quiet: "Stille", balanced: "Normal", turbo: "Turbo", max: "Max" };
      const fan = this.a(V, "fan_speed");
      const planned = R.dreame ? this._vacPlans().filter((p) => p.on).length : 0;
      // Kortet vises i boksen, mens den er ude at køre. Ellers ligger det bag knappen
      const vMap = !!this._robotsReady() && this._robotRuns("vacuum");
      const mini = (icon, label, attr, badge) => `<button ${attr} class="btn ib" style="flex:none;width:60px;position:relative">${aIcon(icon)}<span>${label}</span>${badge ? `<i style="position:absolute;top:-5px;right:-5px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#a6984f;color:#fff;font:600 11.5px/20px inherit;font-style:normal;text-align:center">${badge}</i>` : ""}</button>`;
      const quick = `<div style="display:flex;gap:6px">${this._robotsReady() ? mini("rooms", "Rum", 'data-a="robotmap" data-v="vacuum"') : ""}${R.dreame ? mini("plan", "Tidsplan", 'data-a="vplans"', planned) : ""}</div>`;
      const wear = R.dreame ? R.wear : cons.map(([n, e, max]) => [n, Math.max(0, (parseFloat(val(e)) / max) * 100)]).filter(([, p]) => !isNaN(p));
      const WICON = { Hovedbørste: "brush", Sidebørste: "side", Filter: "filter", Moppe: "mop", Sensorer: "eye" };
      const DST = { "charging completed": "Fuldt opladet", charging: "Oplader", sweeping: "Støvsuger", mopping: "Mopper", "sweeping and mopping": "Støvsuger og mopper", returning: "Kører hjem", "returning to charge": "Kører hjem", drying: "Tørrer mopper", washing: "Vasker mopper", paused: "Pause", idle: "Venter", sleeping: "Sover" };
      const status = [R.dreame ? DST[String(R.status || "").toLowerCase().replace(/_/g, " ")] || R.status : SST[val(vs("status"))] || val(vs("status")) || "", isNaN(batt) ? "" : `${Math.round(batt)} %`].filter(Boolean).join(" · ");
      const vacHtml = !st(V)
        ? `<div class="muted" style="margin-top:14px">Robotstøvsugeren blev ikke fundet.</div>`
        : `${top("robot", batt, batt < 20 ? TONE.high : TONE.low, esc(VST[vState] || vState), esc(status), quick)}
           ${warn.length ? `<div style="margin-top:10px;padding:8px 10px;border-radius:10px;background:rgba(185,115,123,.16);color:#e0a3aa;font-size:13px;font-weight:600">⚠ ${warn.map(esc).join(" · ")}</div>` : ""}
           ${vMap ? this._robotSlot("vacuum", warn.length ? 180 : 226) : row(R.dreame ? chip("area", "Areal sidst", R.area) + chip("clock", "Tid sidst", R.time) : chip("clock", "Sidst", esc(ago(val(vs("seneste_rengoring_begyndt"))))) + chip("area", "Areal sidst", `${esc(val(vs("rengoringsareal")) ?? "–")} m²`), 12)}
           ${vMap ? "" : `<div class="lbl" style="margin:14px 0 0">Tilstand</div>`}
           ${row((this.a(modeE, "options") || []).filter((o) => MODE[o]).slice(0, 4).map((o) => ib(aIcon(MODEICON[o]), MODE[o].replace("Støvsug, så mop", "Støv, så mop").replace("Støvsug + mop", "Begge dele"), svc({ d: "select", s: "select_option", x: { entity_id: modeE, option: o } }), val(modeE) === o ? "on" : "")).join(""), vMap ? 10 : 8)}
           ${row(Object.entries(fans).map(([k, l], i) => ib(aBars(i + 1), l, svc({ d: "vacuum", s: "set_fan_speed", x: { entity_id: V, fan_speed: k } }), fan === k ? "on" : "")).join(""))}
           ${vMap || !wear.length ? "" : `<div class="lbl" style="margin:14px 0 0">Vedligehold</div><div style="display:flex;gap:6px;margin-top:8px">${wear.map(([n, p]) => `<div style="flex:1;display:flex;align-items:center;gap:8px;min-width:0">${aRing(WICON[n] || "star", p, p < 15 ? TONE.high : p < 35 ? TONE.over : TONE.low, 46)}<span style="min-width:0"><b style="display:block;font-size:14px;line-height:1.2">${Math.round(p)} %</b><small class="muted" style="display:block;font-size:11px;line-height:1.2">${n}</small></span></div>`).join("")}</div>`}
           ${foot((vState === "cleaning" ? ib(aIcon("pause"), "Pause", svc({ d: "vacuum", s: "pause", x: { entity_id: V } }), "xl c-down") : ib(aIcon("play"), "Gør rent", svc({ d: "vacuum", s: "start", x: { entity_id: V } }), "xl primary c-up"))
             + ib(aIcon("dock"), "Hjem", svc({ d: "vacuum", s: "return_to_base", x: { entity_id: V } }), "xl") + ib(aIcon("find"), "Find", svc({ d: "vacuum", s: "locate", x: { entity_id: V } }), "xl"))}`;
      // ---------------- plæneklipper
      const M = this._mowerId();
      const mState = val(M);
      const MST = { mowing: "Klipper", docked: "I dock", paused: "Pause", returning: "Kører hjem", error: "Fejl", idle: "Venter" };
      const mBattE = M && Object.keys(this._hass.states).find((e) => e.startsWith("sensor.") && e.includes(M.replace("lawn_mower.", "")) && /batter/.test(e));
      const mBatt = parseFloat(val(mBattE));
      const home = val(A.mower_tracker);
      const month = now.getMonth();
      const season = month >= 3 && month <= 9;
      // Slukket om vinteren: Navimow bliver ved med at melde den sidste tilstand, så netværket afgør, om klipperen er tændt
      const asleep = !season && home !== "home" && !["mowing", "returning", "paused", "error"].includes(mState);
      const mowHtml = !st(M)
        ? `<div style="margin-top:10px"><div style="font-size:24px;font-weight:700">Ikke koblet på endnu</div>
             <div class="muted" style="font-size:13px;margin-top:4px">${home ? `På hjemmenetværket: <b style="color:${home === "home" ? "#8db596" : "#c9b866"}">${home === "home" ? "ja" : "nej (vinterpause?)"}</b>` : ""}</div>
             <div style="font-size:60px;text-align:center;margin:26px 0 10px">🌱</div>
             <div class="tile" style="font-size:13px;line-height:1.5">Navimow-integrationen er lagt klar i Marketplace. Installér den, genstart Home Assistant og log ind med din Navimow-konto – så dukker klipperen op her af sig selv.</div></div>`
        : asleep
        ? `<div style="position:absolute;inset:60px 24px 40px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
             <div style="font-size:84px;line-height:1.2">❄️</div>
             <div style="font-size:30px;font-weight:700;margin-top:14px">I vinterhi</div>
             <div class="muted" style="font-size:14px;margin-top:6px;line-height:1.5">Kort og knapper kommer igen,<br>når klipperen tændes.</div></div>`
        : `${top("mower", mBatt, mBatt < 20 ? TONE.high : TONE.low, esc(MST[mState] || mState), `${!isNaN(mBatt) ? `Batteri ${Math.round(mBatt)} %` : ""}${!season ? " · vintersæson" : ""}`)}
           ${this._robotsReady() ? this._robotSlot("mower", 370 - (this._port() ? 134 : 0)) : ""}
           ${foot((mState === "mowing" ? ib(aIcon("pause"), "Pause", svc({ d: "lawn_mower", s: "pause", x: { entity_id: M } }), "xl c-down") : ib(aIcon("play"), "Klip", svc({ d: "lawn_mower", s: "start_mowing", x: { entity_id: M } }), "xl primary c-up"))
             + ib(aIcon("dock"), "Hjem", svc({ d: "lawn_mower", s: "dock", x: { entity_id: M } }), "xl"))}`;
      // ---------------- garageport: kort øverst i højre kolonne, klipperen rykker ned under det
      const G = this._port();
      const portHtml = !G ? "" : `<div class="card" style="left:836px;top:0;width:411px;height:126px"><div class="between"><div class="lbl">Garageport</div><span class="muted" style="font-size:12px">LiftMaster · myQ</span></div>
        <div style="display:flex;align-items:center;gap:14px;margin-top:8px"><span style="width:62px;height:62px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;border:3px solid ${G.color};color:${G.color}">${aIcon(G.icon, 30)}</span>
          <div style="flex:1;min-width:0"><div style="font-size:26px;font-weight:700;line-height:1.15">${G.text}</div><div class="muted ellipsis" style="font-size:13px;margin-top:2px">${G.state === "open" && !G.canClose ? "Luk med fjernbetjening" : G.ok ? (G.since ? esc(`Sidst brugt ${ago(G.since).toLowerCase()}`) : "") : "Ingen forbindelse til myQ"}</div></div>
          ${G.next && (G.next === "open" || G.canClose) ? ib(aIcon(G.next === "open" ? "portopen" : "port"), G.next === "open" ? "Åbn" : "Luk", 'data-a="port"', `xl ${G.next === "open" ? "c-up" : "c-down"}`).replace('class="btn ib', 'style="flex:none;width:84px" class="btn ib') : ""}</div></div>`;
      const mTop = G ? 134 : 0;
      const card = (x, title, sub, body, y = 0) => `<div class="card" style="left:${x}px;top:${y}px;width:411px;height:${616 - y}px"><div class="between"><div class="lbl">${title}</div><span class="muted" style="font-size:12px">${sub}</span></div>${body}</div>`;
      return card(0, "Opvaskemaskine", "Siemens · Home Connect", dwHtml) + card(418, esc(R.dreame ? R.name : "Robotstøvsuger"), R.dreame ? "Robotstøvsuger" : esc(this.a(V, "friendly_name") || "Roborock"), vacHtml) + portHtml + card(836, "Plæneklipper", "Segway Navimow", mowHtml, mTop);
    }

    // ---------------- garageport (cover fra MyQ). Kommandoer går altid gennem spørgsmålet i vPort
    _port() {
      const H = this._hass, ents = H.entities || {}, S = H.states;
      const id = this.cfg.appliances?.garage_door || Object.keys(ents).find((e) => e.startsWith("cover.") && ents[e].platform === "myq" && S[e]);
      const st = id && S[id];
      if (!st) return null;
      const X = { closed: ["Lukket", "#8fb3ad", "open"], open: ["Åben", "#c9b866", "close"], opening: ["Åbner …", "#c9b866", null], closing: ["Lukker …", "#c9b866", null] }[st.state];
      return { id, canClose: !!this.cfg.appliances?.garage_remote_close, state: st.state, ok: !!X, text: X ? X[0] : "Ukendt", color: X ? X[1] : "#8e8e93", next: X ? X[2] : null, icon: !X || st.state === "closed" ? "port" : "portopen", since: X && X[2] ? st.attributes?.last_action_at : null };
    }
    vPort() {
      const G = this._port(), ask = this.ui.portAsk, open = ask === "open";
      const stale = !G || G.next !== ask;
      return `<div class="overlay"><div class="dialog" style="width:460px;text-align:center">
        <div style="color:${G?.color || "#8e8e93"}">${aIcon(open ? "portopen" : "port", 72)}</div>
        <h3 style="margin:10px 0 6px;font-size:24px">${stale ? "Porten har ændret sig" : open ? "Åbn garageporten?" : "Luk garageporten?"}</h3>
        <div class="muted" style="font-size:14.5px;line-height:1.5">${stale ? `Status er nu: ${esc((G?.text || "ukendt").toLowerCase())}.` : open ? (G.canClose ? "Der bliver åbent ind til garagen, til porten lukkes igen." : "Den kan ikke lukkes herfra. Hav fjernbetjeningen klar, eller brug knappen i garagen.") : "Se efter, at der er fri bane under porten."}</div>
        <div style="display:flex;gap:10px;margin-top:22px"><button type="button" data-a="close" class="btn" style="flex:1;height:56px;font-size:16px">${stale ? "Luk vinduet" : "Fortryd"}</button>
          ${stale ? "" : `<button type="button" data-a="portgo" class="btn ${open ? "c-up" : "c-down"} sel" style="flex:1;height:56px;font-size:16px">Ja, ${open ? "åbn" : "luk"}</button>`}</div></div></div>`;
    }
    // ---------------- robotter på kort (robotter.js tegner, familie_robotter i Home Assistant leverer)
    _mowerId() {
      return this.cfg.appliances?.mower || Object.keys(this._hass.states).find((e) => e.startsWith("lawn_mower."));
    }
    _robotId(kind) {
      return kind === "mower" ? this._mowerId() : this._vacuum().id;
    }
    // Støvsugeren. En Dreame (integrationen dreame_vacuum) findes af sig selv; ellers bruges den, der står i opsætningen.
    // Entiteterne slås op på enhed og oversættelsesnøgle, så navnet og sproget i Home Assistant er ligegyldigt
    _vacuum() {
      const H = this._hass, ents = H.entities || {};
      const id = Object.keys(ents).find((e) => e.startsWith("vacuum.") && ents[e].platform === "dreame_vacuum" && H.states[e]);
      if (!id) return { id: this.cfg.appliances?.vacuum, dreame: false };
      const mine = Object.keys(ents).filter((e) => H.states[e] && (e === id || (ents[id].device_id && ents[e].device_id === ents[id].device_id)));
      const find = (domain, ...keys) => {
        for (const k of keys) {
          const own = mine.filter((e) => e.startsWith(domain + "."));
          const hit = own.find((e) => ents[e].translation_key === k) || own.find((e) => e.endsWith("_" + k) && !e.endsWith("wifi_" + k));
          if (hit) return hit;
        }
        return null;
      };
      const NONE = ["", "none", "no_error", "no_warning", "unknown", "unavailable"];
      const state = (e) => (e && !["unknown", "unavailable"].includes(H.states[e].state) ? H.states[e].state : null);
      const pretty = (o) => { const t = String(o).replace(/_/g, " "); return t.charAt(0).toUpperCase() + t.slice(1); };
      const text = (e) => (state(e) == null ? "" : H.formatEntityState?.(H.states[e]) || pretty(state(e)));
      const num = (e) => (e ? parseFloat(H.states[e].state) : NaN);
      const amount = (e, unit) => (isNaN(num(e)) ? "–" : `${Math.round(num(e))} ${unit}`);
      const error = find("sensor", "error"), water = find("sensor", "low_water_warning");
      const warnings = [];
      if (state(error) && !NONE.includes(state(error).toLowerCase())) warnings.push("Fejl: " + text(error));
      if (state(water) && !NONE.includes(state(water).toLowerCase())) warnings.push(text(water));
      for (const [k, name] of [["dirty_water_tank_status", "Snavset vand"], ["clean_water_tank_status", "Rent vand"], ["dust_bag_status", "Støvpose"]]) {
        const e = find("sensor", k);
        if (/full|missing|not_installed|empty|low/i.test(state(e) || "")) warnings.push(`${name}: ${text(e).toLowerCase()}`);
      }
      const MODES = { sweeping: "Støvsug", mopping: "Mop", sweeping_and_mopping: "Støvsug + mop", mopping_after_sweeping: "Støvsug, så mop" };
      const FANS = { quiet: "Stille", silent: "Stille", standard: "Normal", strong: "Turbo", turbo: "Max" };
      const label = (list, names) => Object.fromEntries((list || []).map((o) => [o, names[String(o).toLowerCase()] || pretty(o)]));
      const battery = num(find("sensor", "battery_level", "battery"));
      return {
        id, find, warnings, dreame: true,
        // Home Assistant sætter enhedens og entitetens navn sammen, og her er de ens: "X60 … X60 …"
        name: "Dreame " + String(H.states[id].attributes.friendly_name || "").trim().replace(/^(.+?)\s+\1$/, "$1").replace(/^Dreame\s+/i, "").replace(/\s+Pro\b.*$/i, ""),
        status: text(find("sensor", "state") || find("sensor", "status")),
        battery: isNaN(battery) ? parseFloat(H.states[id].attributes.battery_level) : battery,
        area: amount(find("sensor", "cleaned_area"), "m²"),
        time: amount(find("sensor", "cleaning_time"), "min"),
        modes: label(this.a(find("select", "cleaning_mode"), "options"), MODES),
        fans: label((H.states[id].attributes.fan_speed_list || []).slice(0, 4), FANS),
        // De tre dele, der først skal skiftes eller renses
        wear: [["Hovedbørste", "main_brush_left"], ["Sidebørste", "side_brush_left"], ["Filter", "filter_left"], ["Moppe", "mop_pad_left"], ["Sensorer", "sensor_dirty_left"]]
          .map(([n, k]) => [n, num(find("sensor", k))]).filter(([, p]) => !isNaN(p)).sort((a, b) => a[1] - b[1]).slice(0, 3),
        map: find("camera", "map"),
      };
    }
    _robotRuns(kind) {
      return ["cleaning", "mowing", "returning", "paused"].includes(this.v(this._robotId(kind)));
    }
    _robotsReady() {
      if (!this._robots && globalThis.FSRobotter) {
        const self = this;
        this._robots = new globalThis.FSRobotter({
          get hass() { return self._hass; },
          nyt: () => this._schedule(),
          kører: (k) => ["cleaning", "mowing", "returning"].includes(this.v(this._robotId(k))),
          // Dreame-integrationen tegner selv kortet med robot og rute som et kamerabillede
          kamera: (k) => { const R = k === "vacuum" && this._vacuum(); return R && R.dreame ? { state: R.map && this._hass.states[R.map] } : null; },
          // Home Assistants eget kortbillede, hvis live-kortet ikke er sat op
          billede: (k) => {
            const own = (this._robotId(k) || "").split(".")[1], id = own && Object.keys(this._hass.states).find((e) => e.startsWith(`image.${own}`)), url = id && this.a(id, "entity_picture");
            return safeUrl(url) ? url : null;
          },
        });
      }
      return this._robots;
    }
    _robotSlot(kind, h) {
      return `<button data-a="robotmap" data-v="${kind}" aria-label="Vis stort kort" style="display:block;width:100%;height:${h}px;margin-top:12px;border-radius:12px"><div data-robot="${kind}" style="height:100%"></div></button>`;
    }
    _robotFill(root) {
      root.querySelectorAll("[data-robot]").forEach((box) => {
        const el = this._robotsReady()?.element(box.dataset.robot, box.dataset.big === "1");
        if (el) box.replaceChildren(el);
      });
    }
    // ---------------- støvsugerens tidsplaner. Hver plan er en automation i Home Assistant (id fs_stov_…),
    // så den kører, selv om skærmen er slukket. Planen ligger også i "variables", så den kan rettes igen
    _vacPlans() {
      return Object.values(this._hass.states)
        .filter((st) => st.entity_id.startsWith("automation.") && String(st.attributes.id || "").startsWith("fs_stov_"))
        .map((st) => ({ id: st.attributes.id, entity: st.entity_id, name: String(st.attributes.friendly_name || "").replace(/^Støvsuger:\s*/, ""), on: st.state === "on" }))
        .sort((a, b) => a.name.localeCompare(b.name, "da"));
    }
    _vacRooms() {
      const rooms = this.a(this._vacuum().map, "rooms") || {};
      return Object.entries(rooms).map(([k, o]) => ({ id: +(o.id ?? o.room_id ?? k), name: String(o.name || `Rum ${k}`) })).filter((o) => o.id).sort((a, b) => a.name.localeCompare(b.name, "da"));
    }
    _vacPlanNew() {
      const R = this._vacuum(), modes = Object.keys(R.modes || {}), fans = Object.keys(R.fans || {});
      const mode = this.v(R.find("select", "cleaning_mode")), fan = this.a(R.id, "fan_speed");
      return { id: null, time: "10:00", days: ["mon", "tue", "wed", "thu", "fri"], rooms: [], mode: modes.includes(mode) ? mode : modes[0], fan: fans.includes(fan) ? fan : fans[0] };
    }
    _vacPlanConfig(p) {
      const R = this._vacuum(), days = WDAYS.map(([k]) => k).filter((k) => p.days.includes(k)), key = days.join(",");
      const dayText = days.length === 7 ? "hver dag" : key === "mon,tue,wed,thu,fri" ? "hverdage" : key === "sat,sun" ? "weekend" : WDAYS.filter(([k]) => days.includes(k)).map(([, n]) => n).join(" ");
      const known = this._vacRooms(), names = p.rooms.map((id) => known.find((o) => o.id === id)?.name || p.names?.[id] || `Rum ${id}`);
      const modeE = R.find("select", "cleaning_mode"), actions = [];
      if (p.mode && modeE) actions.push({ action: "select.select_option", target: { entity_id: modeE }, data: { option: p.mode } }, { delay: { seconds: 3 } });
      if (p.fan) actions.push({ action: "vacuum.set_fan_speed", target: { entity_id: R.id }, data: { fan_speed: p.fan }, continue_on_error: true }, { delay: { seconds: 3 } });
      actions.push(p.rooms.length ? { action: "dreame_vacuum.vacuum_clean_segment", target: { entity_id: R.id }, data: { segments: p.rooms } } : { action: "vacuum.start", target: { entity_id: R.id } });
      return {
        alias: `Støvsuger: kl. ${p.time.replace(":", ".")} ${dayText} · ${names.length ? names.join(", ") : "Hele huset"}`,
        description: "Oprettet fra familieskærmen. Ret den på skærmen under Apparater > Tidsplan",
        variables: { fs_plan: { time: p.time, days, rooms: p.rooms, names: Object.fromEntries(p.rooms.map((id, i) => [id, names[i]])), mode: p.mode || null, fan: p.fan || null } },
        triggers: [{ trigger: "time", at: p.time + ":00" }],
        // Er den allerede i gang, sat på pause eller i fejl, springes turen over
        conditions: [...(days.length === 7 ? [] : [{ condition: "time", weekday: days }]), { condition: "state", entity_id: R.id, state: ["docked", "idle", "returning"] }],
        actions,
        mode: "single",
      };
    }
    async _vacPlanOpen(id) {
      this.ui.vplanAsk = false;
      if (!id) return void (this.ui.vplan = this._vacPlanNew());
      try {
        const c = await this._hass.callApi("GET", `config/automation/config/${id}`), p = c.variables?.fs_plan;
        if (!p) throw new Error("planen er ændret uden for skærmen");
        this.ui.vplan = { id, time: p.time, days: p.days || [], rooms: p.rooms || [], names: p.names, mode: p.mode, fan: p.fan };
      } catch (err) {
        this._toast("Planen kunne ikke åbnes: " + (err.body?.message || err.message || "fejl"));
      }
    }
    async _vacPlanSave() {
      const p = this.ui.vplan;
      if (!p || this.ui.vplanBusy) return;
      if (!p.days.length) return void this._toast("Vælg mindst én dag");
      if (!/^\d\d:\d\d$/.test(p.time || "")) return void this._toast("Vælg et tidspunkt");
      this.ui.vplanBusy = true;
      try {
        await this._hass.callApi("POST", `config/automation/config/${p.id || "fs_stov_" + Date.now()}`, this._vacPlanConfig(p));
        this.ui.vplan = null;
        this._toast("Tidsplanen er gemt");
      } catch (err) {
        this._toast("Kunne ikke gemme: " + (err.body?.message || err.message || "kræver en administrator-bruger"));
      }
      this.ui.vplanBusy = false;
    }
    async _vacPlanDelete() {
      if (!this.ui.vplanAsk) return void (this.ui.vplanAsk = true);
      try {
        await this._hass.callApi("DELETE", `config/automation/config/${this.ui.vplan.id}`);
        this.ui.vplan = null;
        this._toast("Tidsplanen er slettet");
      } catch (err) {
        this._toast("Kunne ikke slette: " + (err.body?.message || err.message || "kræver en administrator-bruger"));
      }
      this.ui.vplanAsk = false;
    }
    _vacPlanSet(what, x) {
      const p = this.ui.vplan;
      if (!p) return;
      this.ui.vplanAsk = false;
      const flip = (list, k) => (list.includes(k) ? list.filter((y) => y !== k) : [...list, k]);
      if (what === "day") p.days = flip(p.days, x);
      else if (what === "days") p.days = x.split(",");
      else if (what === "room") p.rooms = x === "" ? [] : flip(p.rooms, +x);
      else p[what] = x;
    }
    vVacPlans() {
      const R = this._vacuum(), plans = this._vacPlans(), p = this.ui.vplan;
      const chip = (what, x, label, on, extra = "", icon = "") => `<button type="button" data-a="vplanset" data-v="${what}" data-x="${esc(String(x))}" class="btn" style="height:42px;padding:0 14px;font-size:13.5px;${on ? "background:var(--accent);border-color:var(--accent);color:#fff;" : ""}${extra}">${on ? icon.replace('style="', 'style="color:#fff;') : icon}${esc(label)}</button>`;
      const row = (title, body) => `<div class="lbl" style="margin:16px 0 8px">${title}</div><div style="display:flex;flex-wrap:wrap;gap:6px">${body}</div>`;
      const list = plans.map((o) => `<div class="tile" style="padding:10px 12px;margin-bottom:8px;display:flex;align-items:center;gap:8px;${p?.id === o.id ? "outline:2px solid var(--accent)" : ""}">
          <button type="button" data-a="vplanopen" data-v="${esc(o.id)}" style="flex:1;min-width:0;min-height:44px;text-align:left;font-size:14px;line-height:1.35;${o.on ? "" : "opacity:.5"}">${esc(o.name)}</button>
          <button type="button" data-a="toggle" data-e="${esc(o.entity)}" class="btn ${o.on ? "c-up sel" : ""}" style="height:42px;padding:0 12px;font-size:12.5px">${o.on ? "Aktiv" : "Pause"}</button></div>`).join("");
      const rooms = this._vacRooms();
      const editor = !p
        ? `<div class="muted" style="height:100%;display:flex;align-items:center;justify-content:center;text-align:center;font-size:14px;line-height:1.5">${plans.length ? "Tryk på en plan for at rette den,<br>eller lav en ny." : "Lav den første plan med knappen Ny plan."}</div>`
        : `<div class="row" style="gap:12px;align-items:center"><input type="time" data-ch="vptime" value="${esc(p.time)}" style="width:150px;margin:0">
             ${chip("days", "mon,tue,wed,thu,fri", "Hverdage", false)}${chip("days", "sat,sun", "Weekend", false)}${chip("days", WDAYS.map(([k]) => k).join(","), "Hver dag", false)}</div>
           ${row("Dage", WDAYS.map(([k, n]) => chip("day", k, n, p.days.includes(k), "flex:1;padding:0")).join(""))}
           ${row("Rum", chip("room", "", "Hele huset", !p.rooms.length) + rooms.map((o) => chip("room", o.id, o.name, p.rooms.includes(o.id))).join(""))}
           ${row("Tilstand", Object.entries(R.modes || {}).map(([k, n]) => chip("mode", k, n, p.mode === k, "", aIcon(MODEICON[k], 20))).join(""))}
           ${row("Sugestyrke", Object.entries(R.fans || {}).map(([k, n], i) => chip("fan", k, n, p.fan === k, "", aBars(i + 1, 20))).join(""))}
           <div class="row" style="gap:8px;margin-top:22px"><button type="button" data-a="vplansave" class="btn primary c-up sel" style="flex:1;height:48px">${p.id ? "Gem ændringer" : "Gem plan"}</button>
             <button type="button" data-a="vplanopen" data-v="-" class="btn" style="height:48px;padding:0 18px">Fortryd</button>
             ${p.id ? `<button type="button" data-a="vplandel" class="btn c-down" style="height:48px;padding:0 18px">${this.ui.vplanAsk ? "Tryk igen for at slette" : "Slet"}</button>` : ""}</div>`;
      return `<div class="overlay"><div class="dialog" style="width:1100px;padding:20px">
        <div class="between" style="margin-bottom:14px"><h3 style="margin:0">Tidsplan for ${esc(R.dreame ? R.name : "støvsugeren")}</h3><button type="button" data-a="close" aria-label="Luk" class="muted" style="font-size:26px;width:44px;height:44px">×</button></div>
        <div style="display:grid;grid-template-columns:360px 1fr;gap:24px;height:590px"><div style="display:flex;flex-direction:column;min-height:0"><div style="flex:1;overflow:auto;padding:2px">${list || `<div class="muted" style="font-size:14px;padding:6px 0">Ingen planer endnu.</div>`}</div>
          <button type="button" data-a="vplanopen" data-v="" class="btn" style="height:48px;margin-top:10px">＋ Ny plan</button></div>
        <div style="overflow:auto;padding:2px">${editor}</div></div></div></div>`;
    }
    vRobotMap() {
      const kind = this.ui.robot === "mower" ? "mower" : "vacuum", id = this._robotId(kind), st = this.v(id), own = (id || "").split(".")[1];
      const NAMES = { docked: "I dock", cleaning: "Gør rent", mowing: "Klipper", returning: "Kører hjem", idle: "Venter", paused: "Pause", error: "Fejl" };
      const num = (x, unit, dec = 0) => { const n = this.n(x); return n == null ? "–" : `${n.toLocaleString("da-DK", { maximumFractionDigits: dec })} ${unit}`; };
      const live = this._robots?.data(kind);
      const R = kind === "vacuum" ? this._vacuum() : {};
      const bat = Object.keys(this._hass.states).find((e) => e.startsWith(`sensor.${own}`) && /batter/.test(e));
      const facts = [["Status", esc(NAMES[st] || st || "–")], ["Batteri", R.dreame ? (isNaN(R.battery) ? "–" : `${Math.round(R.battery)} %`) : num(bat, "%")]];
      if (R.dreame) facts.push(["Areal", R.area], ["Tid", R.time]);
      else if (kind === "vacuum") facts.push(["Areal", num(`sensor.${own}_rengoringsareal`, "m²", 1)], ["Tid", num(`sensor.${own}_rengoringstid`, "min")], ["Forløb", num(`sensor.${own}_rengoringsforlob`, "%")]);
      else facts.push(["Forløb", live?.forloeb != null && st === "mowing" ? `${Math.round(live.forloeb)} %` : "–"], ["Sidst set", live?.set ? `${new Date(live.set * 1000).getDate()}. ${MON3[new Date(live.set * 1000).getMonth()]} kl. ${hhmm(new Date(live.set * 1000))}` : "–"]);
      const d = kind === "vacuum" ? "vacuum" : "lawn_mower", busy = st === "cleaning" || st === "mowing";
      const rooms = kind === "vacuum" ? this._robots?.rum() || [] : [], picked = rooms.filter((r) => r.valgt), choose = kind === "vacuum" && !busy && live;
      const hint = !choose ? "" : rooms.length < 2 ? "Rumvalg virker, når støvsugerens app har et gemt kort, der er delt i rum." : picked.length ? "" : "Tryk på de rum, der skal gøres rent.";
      const act = (label, s, cls) => `<button data-a="svc" data-d='${esc(JSON.stringify({ d, s, x: { entity_id: id } }))}' class="btn ${cls}" style="height:46px">${label}</button>`;
      return `<div class="overlay"><div class="dialog" style="width:1180px;padding:20px">
        <div class="between" style="margin-bottom:14px"><h3 style="margin:0">${kind === "vacuum" ? esc(R.name || "Robotstøvsuger") : "Plæneklipper"} på kort${hint ? ` <span class="muted" style="font-size:14px;font-weight:500;margin-left:12px">${hint}</span>` : ""}</h3><button type="button" data-a="close" aria-label="Luk" class="muted" style="font-size:26px;width:44px;height:44px">×</button></div>
        <div style="display:grid;grid-template-columns:1fr 210px;gap:16px"><div data-robot="${kind}" data-big="1" style="height:560px"></div>
        <div style="display:flex;flex-direction:column;gap:8px">${facts.map(([k, t]) => `<div class="ichip" style="height:54px">${aIcon({ Status: kind === "vacuum" ? "robot" : "mower", Batteri: "battery", Areal: "area", Tid: "clock", Forløb: "path" }[k] || "clock", 24)}<span style="min-width:0"><b>${t}</b><small>${k}</small></span></div>`).join("")}
          <div style="flex:1"></div>
          <button data-a="robotturn" data-v="${kind}" class="btn" style="height:46px">${aIcon("turn", 20)} Drej kortet</button>
          ${choose && picked.length ? `<button data-a="robotclean" class="btn primary c-up sel" style="height:auto;min-height:46px;padding:8px 10px;font-size:13.5px;line-height:1.3">${aIcon("play", 20)} Gør ${picked.length === 1 ? esc(picked[0].navn) : `${picked.length} rum`} rent</button>` : busy ? act(aIcon("pause", 20) + " Pause", "pause", "c-down") : act(aIcon("play", 20) + (kind === "vacuum" ? " Gør alt rent" : " Klip"), kind === "vacuum" ? "start" : "start_mowing", "c-up")}
          ${act(aIcon("dock", 20) + " Hjem", kind === "vacuum" ? "return_to_base" : "dock", "")}</div></div></div></div>`;
    }

    pPhoto() {
      return `<div class="card" style="inset:0;display:flex;align-items:center;justify-content:center;color:#a7a7ad">Fotos er ikke sat op i Home Assistant endnu</div>`;
    }
    // Historik til Netværk-graferne. kind "h" = recorder-historik, "s" = langtidsstatistik (time-middel). Hentes højst hvert 5. minut.
    async _loadNetSeries(key, ids, hours, kind) {
      this.data.netHist ||= {};
      (this._netBusy ||= {})[key] = true;
      const start = new Date(Date.now() - hours * 3600000).toISOString();
      const out = {};
      try {
        if (kind === "s") {
          const r = await this._hass.callWS({ type: "recorder/statistics_during_period", start_time: start, statistic_ids: ids, period: "hour", types: ["mean", "max"] });
          ids.forEach((id) => (out[id] = (r[id] || []).map((x) => ({ t: typeof x.start === "number" ? x.start : Date.parse(x.start), v: x.mean ?? x.max })).filter((x) => x.v != null && !isNaN(x.v))));
          // de nyeste resultater er endnu ikke i statistikken: tag også historikken med
          const h = await this._hass.callWS({ type: "history/history_during_period", start_time: start, entity_ids: ids, minimal_response: true, no_attributes: true });
          ids.forEach((id) => {
            const last = out[id].length ? out[id][out[id].length - 1].t + 3600000 : 0;
            (h[id] || []).forEach((x) => { const t = (x.lu ?? x.lc) * 1000, v = parseFloat(x.s); if (t > last && !isNaN(v)) out[id].push({ t, v }); });
          });
        } else {
          const r = await this._hass.callWS({ type: "history/history_during_period", start_time: start, entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false });
          ids.forEach((id) => (out[id] = (r[id] || []).map((x) => ({ t: (x.lu ?? x.lc) * 1000, v: parseFloat(x.s) })).filter((x) => !isNaN(x.v) && !isNaN(x.t))));
        }
      } catch (err) {}
      this.data.netHist[key] = { at: Date.now(), d: out };
      this._netBusy[key] = false;
      this._schedule();
    }

    // Største forbrugere over en periode: HA's statistik for UniFi's båndbreddesensorer (middel MB/s pr. 5 min/time/dag/måned) → GB pr. enhed
    async _loadNetPeak(range, ids) {
      const R = { h: [1, "5minute"], d: [24, "hour"], w: [168, "hour"], m: [720, "day"], y: [8760, "month"] }[range] || [24, "hour"];
      this.data.netPeak ||= {};
      (this._netPeakBusy ||= {})[range] = true;
      const out = {};
      let first = null;
      try {
        const start = Date.now() - R[0] * 3600000;
        const r = await this._hass.callWS({ type: "recorder/statistics_during_period", start_time: new Date(start).toISOString(), statistic_ids: ids, period: R[1], types: ["mean", "max"] });
        // det nyeste stykke (indeværende time/dag/måned) findes kun som 5-min-statistik: læg det til
        const tEnd = (x) => (typeof x.end === "number" ? x.end : Date.parse(x.end));
        if (R[1] !== "5minute") {
          const ends = ids.map((id) => ((r[id] || []).length ? tEnd(r[id][r[id].length - 1]) : start));
          const from = Math.max(start, Date.now() - 10 * 86400000, Math.min(...ends));
          const r5 = await this._hass.callWS({ type: "recorder/statistics_during_period", start_time: new Date(from).toISOString(), statistic_ids: ids, period: "5minute", types: ["mean", "max"] });
          ids.forEach((id, i) => (r[id] = (r[id] || []).concat((r5[id] || []).filter((x) => (typeof x.start === "number" ? x.start : Date.parse(x.start)) >= ends[i]))));
        }
        ids.forEach((id) => {
          let mbytes = 0, peak = 0;
          (r[id] || []).forEach((x) => {
            const t0 = typeof x.start === "number" ? x.start : Date.parse(x.start);
            const t1 = typeof x.end === "number" ? x.end : Date.parse(x.end);
            if (x.mean != null) mbytes += x.mean * Math.max(0, (t1 - t0) / 1000);
            peak = Math.max(peak, x.max ?? x.mean ?? 0);
            if (first == null || t0 < first) first = t0;
          });
          out[id] = { mb: mbytes, peak: peak * 8 };
        });
      } catch (err) {}
      this.data.netPeak[range] = { at: Date.now(), d: out, first };
      this._netPeakBusy[range] = false;
      this._schedule();
    }

    // Log over enheder der kommer på og går af netværket (HA's logbog, seneste døgn). Hentes højst hvert 2. minut.
    async _loadNetLog(ids) {
      this._netLogBusy = true;
      try {
        const r = await this._hass.callWS({ type: "logbook/get_events", start_time: new Date(Date.now() - 24 * 3600000).toISOString(), entity_ids: ids });
        this.data.netLog = { at: Date.now(), d: (r || []).filter((x) => x.state === "home" || x.state === "not_home").map((x) => ({ e: x.entity_id, on: x.state === "home", t: x.when * 1000 })).sort((a, b) => b.t - a.t) };
      } catch (err) {
        this.data.netLog = { at: Date.now(), d: [] };
      }
      this._netLogBusy = false;
      this._schedule();
    }

    // Lille SVG-graf: series = [{ pts:[{t,v}], col, fill, sw, dash }] mellem t0 og t1, delt i buckets.
    _netChart(series, t0, t1, opt = {}) {
      const W = opt.w || 379, Hh = opt.h || 110, pad = { l: 30, r: 4, t: 6, b: opt.noX ? 4 : 15 };
      const iw = W - pad.l - pad.r, ih = Hh - pad.t - pad.b;
      const B = opt.buckets || 96, step = (t1 - t0) / B;
      const bucketize = (pts) => {
        const sum = Array(B).fill(0), n = Array(B).fill(0);
        let last = null, j = 0;
        const sorted = pts.slice().sort((a, b) => a.t - b.t);
        while (j < sorted.length && sorted[j].t < t0) last = sorted[j++].v;
        for (let b = 0; b < B; b++) {
          const end = t0 + (b + 1) * step;
          while (j < sorted.length && sorted[j].t < end) { sum[b] += sorted[j].v; n[b]++; last = sorted[j++].v; }
          if (!n[b] && last != null && opt.hold !== false && t0 + b * step <= Date.now()) { sum[b] = last; n[b] = 1; }
        }
        return sum.map((x, b) => (n[b] ? x / n[b] : null));
      };
      const bs = series.map((s) => ({ ...s, b: bucketize(s.pts || []) }));
      const nice = (m) => { const e = Math.pow(10, Math.floor(Math.log10(m))); const f = m / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e; };
      const max = opt.max || nice(Math.max(opt.min || 1, ...bs.flatMap((s) => s.b.filter((x) => x != null))));
      const X = (b) => pad.l + (b + 0.5) * (iw / B), Y = (v) => pad.t + ih - (Math.min(v, max) / max) * ih;
      const path = (arr) => { let d = "", pen = false; arr.forEach((v, b) => { if (v == null) { pen = false; return; } d += `${pen ? "L" : "M"}${X(b).toFixed(1)},${Y(v).toFixed(1)}`; pen = true; }); return d; };
      const area = (arr) => {
        const segs = []; let cur = [];
        arr.forEach((v, b) => { if (v == null) { if (cur.length) segs.push(cur); cur = []; } else cur.push([b, v]); });
        if (cur.length) segs.push(cur);
        return segs.map((sg) => `M${X(sg[0][0]).toFixed(1)},${Y(0)}` + sg.map(([b, v]) => `L${X(b).toFixed(1)},${Y(v).toFixed(1)}`).join("") + `L${X(sg[sg.length - 1][0]).toFixed(1)},${Y(0)}Z`).join("");
      };
      const fmt = (v) => (v >= 10 || v === 0 ? String(Math.round(v)) : v.toFixed(1).replace(".", ","));
      const grid = (opt.grid || [0, 0.5, 1]).map((f) => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${Y(max * f)}" y2="${Y(max * f)}" stroke="rgba(255,255,255,.07)"/><text x="${pad.l - 5}" y="${Y(max * f) + 3.5}" text-anchor="end" font-size="9.5" fill="#8e8e93">${fmt(max * f)}</text>`).join("");
      const ticks = (opt.ticks || []).map(([t, l]) => { const x = pad.l + ((t - t0) / (t1 - t0)) * iw; return x < pad.l || x > W - pad.r - 12 ? "" : `<line x1="${x}" x2="${x}" y1="${pad.t}" y2="${pad.t + ih}" stroke="rgba(255,255,255,.05)"/>${opt.noX ? "" : `<text x="${x}" y="${Hh - 3}" text-anchor="middle" font-size="9.5" fill="#8e8e93">${l}</text>`}`; }).join("");
      const ref = opt.ref ? `<line x1="${pad.l}" x2="${W - pad.r}" y1="${Y(opt.ref)}" y2="${Y(opt.ref)}" stroke="#a6984f" stroke-dasharray="3 4" opacity=".7"/>` : "";
      const body = bs.map((s) => `${s.fill ? `<path d="${area(s.b)}" fill="${s.fill}"/>` : ""}<path d="${path(s.b)}" fill="none" stroke="${s.col}" stroke-width="${s.sw || 1.8}" stroke-linejoin="round" stroke-linecap="round" ${s.dash ? `stroke-dasharray="${s.dash}"` : ""}/>`).join("");
      const dots = bs.filter((s) => s.dots).map((s) => s.b.map((v, b) => (v == null ? "" : `<circle cx="${X(b).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="1.8" fill="${s.col}"/>`)).join("")).join("");
      return `<svg viewBox="0 0 ${W} ${Hh}" width="100%" height="${Hh}" style="display:block">${grid}${ticks}${ref}${body}${dots}</svg>`;
    }

    // UniFi: finder selv alt udstyr via entitetsregistret (UniFi Network Plus eller den indbyggede UniFi Network)
    pNet(now) {
      const N = this.cfg.network || {};
      const H = this._hass;
      const ents = H.entities || {};
      const devs = H.devices || {};
      const PLAT = N.platforms || ["unifi_network_plus", "unifi"];
      const val = (e) => this.s(e)?.state;
      const num = (e) => { const x = parseFloat(val(e)); return isNaN(x) ? null : x; };
      const ok = (e) => e && !["unavailable", "unknown"].includes(val(e));
      const unit = (e) => this.a(e, "unit_of_measurement");
      const key = (e) => `${ents[e]?.translation_key || ""} ${e}`.toLowerCase();
      const dot = (ok) => `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${ok === true ? "#8db596" : ok === false ? "#b9737b" : "#6b6b70"};margin-right:7px;flex:none"></span>`;
      const r0 = (x, d = 0) => (x == null ? "–" : x.toLocaleString("da-DK", { maximumFractionDigits: d, minimumFractionDigits: d }));
      const mb = (x) => (x == null ? "–" : r0(x, x < 10 ? 1 : 0));
      const since = (t) => {
        const d = typeof t === "number" ? new Date(t < 1e12 ? t * 1000 : t) : new Date(t);
        if (isNaN(d)) return "–";
        const m = Math.max(0, Math.round((now - d) / 60000));
        return m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} t` : `${Math.round(m / 1440)} d`;
      };
      const usePlat = PLAT.find((p) => Object.keys(ents).some((e) => ents[e].platform === p && this.s(e)));
      const all = Object.keys(ents).filter((e) => ents[e].platform === usePlat && this.s(e));
      if (!all.length)
        return `<div class="card" style="left:0;top:0;width:1247px;height:616px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
          <div style="font-size:64px">🛜</div><div style="font-size:26px;font-weight:700;margin-top:10px">UniFi er ikke koblet på endnu</div>
          <div class="muted" style="font-size:15px;max-width:560px;margin-top:10px;line-height:1.5">Tilføj UniFi-integrationen i Home Assistant med adressen på Dream Machine og et lokalt UniFi-login. Så dukker routeren, switchen, access points og alle enheder op her af sig selv.</div></div>`;
      const byDev = {};
      all.forEach((e) => { (byDev[ents[e].device_id || "_"] ||= []).push(e); });
      const find = (list, re, dom = "sensor.") => list.find((e) => e.startsWith(dom) && re.test(key(e)));
      let ctl = null;
      const infra = [], clients = [];
      // Sonos: rum, par, sub og surround (sensor.sonos_enheder fra unifi_grupper)
      const SON = this.a(N.sonos_entity || "sensor.sonos_enheder", "speakers") || {};
      Object.entries(byDev).forEach(([id, list]) => {
        const dv = devs[id] || {};
        const model = String(dv.model || "");
        const name = dv.name_by_user || dv.name || id;
        const tracker = list.find((e) => e.startsWith("device_tracker."));
        if (/controller/i.test(model) || list.some((e) => /wan_download|wan_link/.test(key(e)))) {
          ctl = { list };
          return;
        }
        if (/ubiquiti/i.test(dv.manufacturer || "") && model && !tracker) {
          const kind = /^(udm|uxg|usg|ucg|udr|ux)|dream|gateway/i.test(model) ? "gw" : /^us|switch/i.test(model) ? "sw" : /^(ua|u6|u7|uap)|ap/i.test(model) ? "ap" : "other";
          const cpu = find(list, /cpu/);
          const radios = list.filter((e) => e.startsWith("sensor.") && /channel_utilization/.test(key(e))).map((e) => ({ band: /rai\d|_5g|na_/.test(e) ? "5 GHz" : /_6g|6e/.test(e) ? "6 GHz" : "2,4 GHz", v: num(e) })).sort((a, b) => a.band.localeCompare(b.band));
          infra.push({
            id, name, model, kind, list, radios,
            on: cpu ? ok(cpu) : null,
            hot: val(find(list, /overheat/, "binary_sensor.")) === "on",
            cpu: num(cpu), mem: num(find(list, /memory|hukommelse/)),
            cl: num(find(list, /client|klient/)),
            sat: num(find(list, /satisfaction/)),
            poe: num(list.find((e) => e.startsWith("sensor.") && unit(e) === "W" && /poe/.test(key(e)) && !/port_\d/.test(e))),
            ports: num(find(list, /active_ports/)),
            uplink: val(find(list, /uplink/)),
            upd: list.find((e) => e.startsWith("update.") && val(e) === "on"),
            locate: find(list, /locate/, "switch."),
          });
          return;
        }
        if (tracker) {
          const A = this.s(tracker).attributes;
          const mac = String(A.mac || "").toLowerCase();
          const so = SON[mac];
          const nm = so ? `${so.room}${so.role ? " · " + so.role : ""}` : ents[tracker]?.name || A.friendly_name || name;
          clients.push({ e: tracker, name: nm, sub: so ? `Sonos ${so.model || ""}`.trim() : "", mac, on: val(tracker) === "home", ip: A.ip, wired: A.is_wired === true, guest: A.is_guest === true, ssid: A.essid, net: A.network, last: A.last_seen || this.s(tracker).last_changed });
        }
      });
      const ORDER = { gw: 0, sw: 1, ap: 2, other: 3 };
      infra.sort((a, b) => ORDER[a.kind] - ORDER[b.kind] || a.name.localeCompare(b.name, "da"));
      const gw = infra.find((d) => d.kind === "gw");
      const byMac = {};
      clients.forEach((c) => (byMac[c.mac] = c));
      // ---------------- data: Internet
      const C = ctl ? ctl.list : [];
      const cs = (re) => find(C, re);
      const wanE = C.find((e) => e.startsWith("binary_sensor.") && /wan_link/.test(key(e)) && !/wan2/.test(e));
      const wanOk = wanE ? val(wanE) === "on" : gw ? gw.on : null;
      const isp = val(cs(/isp_name/));
      const dlE = cs(/wan_download/), ulE = cs(/wan_upload/), latE = cs(/wan_latency/);
      const dl = num(dlE), ul = num(ulE), lat = num(latE);
      const avail = num(cs(/wan_availability/)), usage = num(cs(/monthly_usage/));
      // Hastighedstest: Speedtest.net i HA (hver time) – ellers UniFi's egen test
      const st = N.speedtest || {};
      const stE = {
        dl: st.download || (this.s("sensor.speedtest_download") ? "sensor.speedtest_download" : null),
        ul: st.upload || (this.s("sensor.speedtest_upload") ? "sensor.speedtest_upload" : null),
        ping: st.ping || (this.s("sensor.speedtest_ping") ? "sensor.speedtest_ping" : null),
      };
      const uSt = { dl: cs(/speedtest_download/), ul: cs(/speedtest_upload/), ping: cs(/speedtest_ping/) };
      const sv = (k) => (num(stE[k]) > 0 ? num(stE[k]) : num(uSt[k]) > 0 ? num(uSt[k]) : null);
      const sDl = sv("dl"), sUl = sv("ul"), sPing = sv("ping");
      const stWhen = ok(stE.dl) ? this.s(stE.dl).last_updated : val(cs(/speedtest_last_run/));
      // ---------------- historik (lazy)
      const range = this.ui.netRange || 24;
      const want = (k, ids, hours, kind, maxAge) => {
        ids = ids.filter(Boolean);
        if (!ids.length) return null;
        const c = this.data.netHist?.[k];
        if ((!c || Date.now() - c.at > maxAge) && !this._netBusy?.[k]) this._loadNetSeries(k, ids, hours, kind);
        return c ? c.d : null;
      };
      const trHist = want("tr" + range, [dlE, ulE, latE], range, "h", 5 * 60000);
      const spHist = want("sp", [stE.dl, stE.ul, uSt.dl, uSt.ul], 30 * 24, "s", 10 * 60000);
      const t0 = now.getTime() - range * 3600000;
      const ticks = [];
      if (range === 24) for (let hh = 0; hh < 24; hh += 6) { const d = new Date(now); d.setHours(hh, 0, 0, 0); const t = d.getTime() > now.getTime() ? d.getTime() - 86400000 : d.getTime(); ticks.push([t, String(hh).padStart(2, "0")]); }
      else for (let i = 6; i >= 0; i--) { const d = startOfDay(new Date(now.getTime() - i * 86400000)); ticks.push([d.getTime() + 43200000, DAYS[d.getDay()].slice(0, 3)]); }
      const inR = (pts, from) => (pts || []).filter((x) => x.t >= from);
      const stats = (pts) => (pts.length ? { min: Math.min(...pts.map((x) => x.v)), max: Math.max(...pts.map((x) => x.v)), avg: pts.reduce((s, x) => s + x.v, 0) / pts.length } : null);
      // ---------------- Internet (venstre)
      const s30 = now.getTime() - 30 * 86400000;
      const spPts = (a, b) => inR([...(spHist?.[a] || []), ...(spHist?.[b] || [])].filter((x) => x.v > 0), s30);
      const pDl = spPts(stE.dl, uSt.dl), pUl = spPts(stE.ul, uSt.ul);
      const sDs = stats(pDl);
      const plan = N.plan_mbit || null; // jeres abonnement (Mbit/s) – stiplet guld linje
      const wTicks = [];
      for (let i = 28; i >= 0; i -= 7) { const d = startOfDay(new Date(now.getTime() - i * 86400000)); wTicks.push([d.getTime(), `${d.getDate()}/${d.getMonth() + 1}`]); }
      const trDl = inR(trHist?.[dlE], t0), trUl = inR(trHist?.[ulE], t0), trLat = inR(trHist?.[latE], t0);
      // Live svartid: HA's Ping-integration mod 1.1.1.1 (opdateres hvert 5. sek. af automationen fs_ping_live) → graf over de seneste 10 min
      const pingE = N.ping || (this.s("sensor.internet_svartid") ? "sensor.internet_svartid" : null);
      const jitE = N.ping_jitter || (this.s("sensor.internet_jitter") ? "sensor.internet_jitter" : null);
      const lossE = N.ping_loss || (this.s("sensor.internet_pakketab") ? "sensor.internet_pakketab" : null);
      const PW = 10 * 60000, pT0 = now.getTime() - PW;
      let pingPts = null, sLive = null;
      if (pingE) {
        const seed = want("ping", [pingE], 0.2, "h", 30 * 60000);
        const B = (this._pingBuf ||= { pts: [], seeded: false, lu: null });
        if (seed && !B.seeded) { B.pts = (seed[pingE] || []).concat(B.pts); B.seeded = true; }
        const st = this.s(pingE);
        const v = parseFloat(st?.state);
        if (st && st.last_updated !== B.lu && !isNaN(v)) { B.lu = st.last_updated; B.pts.push({ t: Date.parse(st.last_updated), v }); }
        B.pts = B.pts.filter((x) => x.t >= pT0 - 60000).sort((a, b) => a.t - b.t);
        pingPts = B.pts;
        sLive = stats(inR(pingPts, pT0));
      }
      const pTicks = [];
      for (let m = 2; m < 10; m += 2) pTicks.push([pT0 + m * 60000, `−${10 - m} min`]);
      const pingNow = pingE ? num(pingE) : null, jit = jitE ? num(jitE) : null, loss = lossE ? num(lossE) : null;
      const latCol = (v) => (v == null ? "#8fb3ad" : v < 20 ? "#8fb3ad" : v < 60 ? "#c9b866" : "#b9737b");
      const sDl24 = stats(trDl), sUl24 = stats(trUl), sLat = stats(trLat);
      const lbl = (t, extra = "") => `<div class="between" style="margin:12px 0 4px"><div class="lbl">${t}</div>${extra}</div>`;
      const legend = (col, t) => `<span style="display:inline-flex;align-items:center;gap:5px"><span style="width:9px;height:9px;border-radius:3px;background:${col}"></span>${t}</span>`;
      const gwHtml = `<div class="between" style="margin-top:8px"><div><div style="font-size:26px;font-weight:700;display:flex;align-items:center">${dot(wanOk)}${wanOk === false ? "Ingen forbindelse" : "Online"}</div>
             <div class="muted" style="font-size:12.5px;margin-top:1px">${esc(isp || "Internet")}${avail != null ? ` · oppe ${r0(avail, avail < 100 ? 1 : 0)} %` : ""}${usage != null ? ` · ${r0(usage, 0)} GB denne måned` : ""}</div></div><div style="font-size:38px">🌐</div></div>
           ${lbl("Trafik", `<div class="row" style="gap:4px">${[24, 168].map((hh) => `<button data-a="netr" data-v="${hh}" class="btn" style="height:24px;padding:0 9px;font-size:11px;${range === hh ? "background:var(--accent2);border-color:var(--accent2);color:#fff" : ""}">${hh === 24 ? "24 t" : "7 d"}</button>`).join("")}</div>`)}
           <div style="display:flex;gap:14px;align-items:baseline;font-size:12px" class="muted">${legend("#abd6df", `↓ <b style="font-size:17px;color:var(--text,#fff)">${mb(dl)}</b>`)}${legend("#c9b866", `↑ <b style="font-size:17px;color:var(--text,#fff)">${mb(ul)}</b>`)}<span>Mbit/s nu</span></div>
           ${trHist ? this._netChart([{ pts: trHist[dlE] || [], col: "#abd6df", fill: "rgba(171,214,223,.18)" }, { pts: trHist[ulE] || [], col: "#c9b866", sw: 1.4 }], t0, now.getTime(), { h: 112, buckets: range === 24 ? 96 : 84, ticks }) : `<div class="muted" style="height:112px;display:flex;align-items:center;justify-content:center;font-size:12.5px">Henter historik …</div>`}
           <div class="muted" style="font-size:11px;display:flex;gap:10px;margin-top:1px">${sDl24 ? `<span>top ↓ ${mb(sDl24.max)}</span><span>snit ↓ ${mb(sDl24.avg)}</span>` : ""}${sUl24 ? `<span>top ↑ ${mb(sUl24.max)}</span>` : ""}</div>
           ${pingE
             ? `${lbl(`Svartid <span style="color:#8db596;font-weight:700;letter-spacing:0">● live</span>`, `<span class="muted" style="font-size:11.5px">nu <b style="font-size:15px;color:${latCol(pingNow)}">${r0(pingNow, pingNow != null && pingNow < 10 ? 1 : 0)} ms</b>${sLive ? ` · snit ${r0(sLive.avg)} · max ${r0(sLive.max)}` : ""}${jit != null ? ` · jitter ${r0(jit, 1)}` : ""}${loss ? ` · <span style="color:#b9737b">tab ${r0(loss)} %</span>` : ""}</span>`)}
                ${this._netChart([{ pts: pingPts || [], col: latCol(sLive?.max), fill: "rgba(143,179,173,.14)", sw: 1.5 }], pT0, now.getTime(), { h: 58, buckets: 60, ticks: pTicks, min: 10, grid: [0, 0.5, 1] })}`
             : `${lbl("Svartid", `<span class="muted" style="font-size:11.5px">nu <b style="color:var(--text,#fff)">${r0(lat)} ms</b>${sLat ? ` · snit ${r0(sLat.avg)} · max ${r0(sLat.max)}` : ""}</span>`)}
           ${trHist ? this._netChart([{ pts: trHist[latE] || [], col: "#8fb3ad", sw: 1.4 }], t0, now.getTime(), { h: 40, buckets: range === 24 ? 96 : 84, ticks, noX: true, min: 10, grid: [0, 1] }) : ""}`}
           ${lbl("Hastighed · 30 dage", `<span class="muted" style="font-size:11.5px">${stWhen ? `seneste test ${since(stWhen)} siden` : "ingen test endnu"}</span>`)}
           <div style="display:flex;gap:14px;align-items:baseline;font-size:12px" class="muted">${legend("#abd6df", `↓ <b style="font-size:17px;color:var(--text,#fff)">${mb(sDl)}</b>`)}${legend("#c9b866", `↑ <b style="font-size:17px;color:var(--text,#fff)">${mb(sUl)}</b>`)}<span>Mbit/s · ping <b style="color:var(--text,#fff)">${r0(sPing)}</b> ms</span></div>
           ${pDl.length + pUl.length ? this._netChart([{ pts: pDl, col: "#abd6df", sw: 1.4, dots: pDl.length < 40 }, { pts: pUl, col: "#c9b866", sw: 1.2, dots: pUl.length < 40 }], s30, now.getTime(), { h: 104, buckets: 120, ticks: wTicks, hold: false, ref: plan }) : ""}
           <div class="muted" style="font-size:11px;margin-top:1px">${sDs ? `↓ laveste ${mb(sDs.min)} · snit ${mb(sDs.avg)} · bedste ${mb(sDs.max)} Mbit/s · ${pDl.length} tests` : "Home Assistant tester hastigheden hver time (Speedtest.net)."}</div>`;
      // ---------------- Netværkskort (midten)
      const online = clients.filter((c) => c.on);
      const view = this.ui.netView || "top";
      const wiredOn = online.filter((c) => c.wired).length;
      const byName = {};
      infra.forEach((d) => (byName[d.name] = d));
      const parent = (d) => (d.kind === "gw" ? "_inet" : byName[d.uplink] ? d.uplink : gw ? gw.name : "_inet");
      const kids = {};
      infra.forEach((d) => (kids[parent(d)] ||= []).push(d));
      const levels = [];
      const walk = (p, l) => (kids[p] || []).forEach((d) => { (levels[l] ||= []).push(d); walk(d.name, l + 1); });
      walk("_inet", 0);
      const VW = 379, top0 = 70, LH = 112, NH = 66;
      const maxRow = Math.max(1, ...levels.map((r, l) => r.length + (l === levels.length - 1 && wiredOn ? 1 : 0)));
      const NW = Math.min(170, Math.floor(VW / maxRow) - 8);
      const pos = {};
      levels.forEach((row, l) => {
        const n = row.length + (l === levels.length - 1 && wiredOn ? 1 : 0);
        row.forEach((d, i) => (pos[d.name] = { x: (VW * (i + 0.5)) / n, y: top0 + l * LH, w: Math.min(190, Math.floor(VW / n) - 8) }));
      });
      const lastL = levels.length - 1;
      const swNode = infra.find((d) => d.kind === "sw");
      const wiredPos = wiredOn && lastL >= 0 ? { x: (VW * (levels[lastL].length + 0.5)) / (levels[lastL].length + 1), y: top0 + lastL * LH } : null;
      void NW;
      const VH = Math.max(250, top0 + (lastL + 1) * LH - 14);
      const tNow = Date.now();
      const flow = (x1, y1, x2, y2, load, col) => {
        const dur = Math.max(0.5, 3.2 - Math.log10(1 + Math.max(0, load)) * 1.1);
        const delay = -((tNow / 1000) % dur);
        return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="rgba(255,255,255,.10)" stroke-width="3"/>
          <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="2.2" stroke-dasharray="3 9" stroke-linecap="round" style="animation:fsflow ${dur.toFixed(2)}s linear infinite;animation-delay:${delay.toFixed(2)}s"/>`;
      };
      let links = "";
      const nodeH = NH / 2;
      void nodeH;
      if (gw && pos[gw.name]) links += flow(VW / 2, 26, pos[gw.name].x, pos[gw.name].y - nodeH, (dl || 0) + (ul || 0), "#abd6df");
      infra.forEach((d) => { const p = pos[d.name], q = pos[parent(d)]; if (p && q && d.kind !== "gw") links += flow(q.x, q.y + nodeH, p.x, p.y - nodeH, (d.cl || 0) * 2, d.kind === "ap" ? "#8fb3ad" : "#abd6df"); });
      if (wiredPos && swNode && pos[swNode.name] && wiredPos.y > pos[swNode.name].y) links += flow(pos[swNode.name].x, pos[swNode.name].y + nodeH, wiredPos.x, wiredPos.y - 16, wiredOn, "#a6984f");
      const IK = { gw: "🌐", sw: "🔀", ap: "📶", other: "▫️" };
      const node = (d) => {
        const p = pos[d.name];
        if (!p) return "";
        const st = d.hot ? false : d.on;
        const line2 = d.kind === "ap"
          ? (d.radios.length ? d.radios.map((r) => `<span style="display:inline-flex;align-items:center;gap:3px">${r.band.replace(" GHz", "")}<span style="display:inline-block;width:22px;height:5px;border-radius:3px;background:rgba(255,255,255,.12);overflow:hidden"><span style="display:block;height:100%;width:${Math.min(100, r.v || 0)}%;background:${(r.v || 0) > 60 ? TONE.high : (r.v || 0) > 35 ? TONE.over : TONE.low}"></span></span></span>`).join(" ") : "")
          : d.kind === "sw" ? `${d.poe != null ? `⚡ ${r0(d.poe, 1)} W` : ""}${d.ports != null ? ` · ${Math.round(d.ports)} porte` : ""}`
          : `${d.cpu != null ? `CPU ${Math.round(d.cpu)} %` : ""}${d.mem != null ? ` · RAM ${Math.round(d.mem)} %` : ""}`;
        return `<div style="position:absolute;left:${(p.x - p.w / 2).toFixed(0)}px;top:${(p.y - NH / 2).toFixed(0)}px;width:${p.w}px;height:${NH}px;box-sizing:border-box;border-radius:12px;background:var(--card2);border:1px solid ${st === false ? "#885359" : "rgba(255,255,255,.08)"};padding:6px 9px;font-size:11px">
            <div class="between"><div class="ellipsis" style="font-weight:700;font-size:12.5px;display:flex;align-items:center">${dot(st)}${IK[d.kind]} ${esc(d.name)}</div>${d.upd ? `<span title="ny firmware" style="color:#d8cb8a">⬆</span>` : ""}</div>
            <div class="muted ellipsis" style="margin-top:3px">${d.cl != null ? `👥 ${Math.round(d.cl)}` : ""}${d.sat != null ? ` · <span style="color:${d.sat >= 90 ? "#8db596" : d.sat >= 70 ? "#c9b866" : "#b9737b"}">${Math.round(d.sat)} %</span>` : ""}${d.kind === "ap" && d.cpu != null ? ` · CPU ${Math.round(d.cpu)} %` : ""}</div>
            <div class="muted ellipsis" style="margin-top:2px">${line2}</div></div>`;
      };
      const mapHtml = `<div style="position:relative;height:${VH}px;margin-top:6px">
          <svg viewBox="0 0 ${VW} ${VH}" width="100%" height="${VH}" style="position:absolute;inset:0"><style>@keyframes fsflow{to{stroke-dashoffset:-12}}</style>${links}</svg>
          <div style="position:absolute;left:${VW / 2 - 70}px;top:4px;width:140px;height:22px;border-radius:11px;background:rgba(171,214,223,.14);color:#abd6df;font-size:11.5px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:5px">☁️ ${esc(isp || "Internet")}</div>
          ${infra.map(node).join("")}
          ${wiredPos ? `<button data-a="netv" data-v="wired" style="position:absolute;left:${wiredPos.x - NW / 2}px;top:${wiredPos.y - 16}px;width:${NW}px;height:32px;border-radius:10px;background:rgba(166,152,79,${view === "wired" ? ".32" : ".14"});border:1px solid ${view === "wired" ? "#a6984f" : "transparent"};color:#d8cb8a;font-size:12px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:4px">🔌 ${wiredOn} på kabel ›</button>` : ""}</div>`;
      // hændelser: hvem kom på / gik af
      const trackers = clients.map((c) => c.e);
      if ((!this.data.netLog || Date.now() - this.data.netLog.at > 120000) && !this._netLogBusy && trackers.length) this._loadNetLog(trackers);
      const cByE = {};
      clients.forEach((c) => (cByE[c.e] = c));
      const ev = (this.data.netLog?.d || []).filter((x) => cByE[x.e]).slice(0, Math.max(3, Math.floor((616 - 64 - VH - 30) / 27)));
      const evHtml = ev.length
        ? ev.map((x) => `<div style="display:flex;align-items:center;gap:8px;font-size:12.5px;padding:4px 2px;border-top:1px solid rgba(255,255,255,.05)"><span class="muted" style="width:40px;flex:none">${hhmm(new Date(x.t))}</span><span style="color:${x.on ? "#8db596" : "#b9737b"};flex:none;width:14px">${x.on ? "↗" : "↘"}</span><span class="ellipsis" style="font-weight:600">${esc(cByE[x.e].name)}</span><span class="muted" style="margin-left:auto;flex:none">${x.on ? "kom på" : "gik af"}</span></div>`).join("")
        : `<div class="muted" style="font-size:12.5px">${this.data.netLog ? "Ingen ændringer det seneste døgn" : "Henter …"}</div>`;
      const nOk = infra.filter((d) => d.on !== false).length;
      const midHtml = `${mapHtml}<div class="lbl" style="margin:10px 0 2px">Seneste hændelser</div>${evHtml}`;
      // ---------------- Enheder (højre) – alias fra UniFi, grupperet efter UniFi-grupperne (sensor.unifi_grupper)
      const G = this.a(N.groups_entity || "sensor.unifi_grupper", "groups") || {};
      const gNames = Object.keys(G);
      const gOf = {};
      gNames.forEach((g) => (G[g] || []).forEach((m) => { (gOf[String(m).toLowerCase()] ||= []).push(g); }));
      const OTHER = "Øvrige";
      clients.forEach((c) => { c.groups = gOf[c.mac] || []; c.group = c.groups[0] || OTHER; });
      const base = view === "all" ? clients : view === "wired" ? online.filter((c) => c.wired) : online;
      const chip = (a, k, l, on) => `<button data-a="${a}" data-v="${esc(k)}" class="btn" style="height:28px;padding:0 10px;font-size:11.5px;flex:none;${on ? "background:var(--accent2);border-color:var(--accent2);color:#fff" : ""}">${l}</button>`;
      const pager = (pg, pages) => (pages > 1 ? `<div class="row" style="gap:8px;position:absolute;left:16px;right:16px;bottom:14px;align-items:center">
          <button data-a="netpg" data-v="${pg - 1}" class="btn" style="flex:1;height:36px;${pg === 0 ? "opacity:.35;pointer-events:none" : ""}">‹</button>
          <span class="muted" style="font-size:12.5px;min-width:60px;text-align:center">${pg + 1} / ${pages}</span>
          <button data-a="netpg" data-v="${pg + 1}" class="btn" style="flex:1;height:36px;${pg >= pages - 1 ? "opacity:.35;pointer-events:none" : ""}">›</button></div>` : "");
      const head = `<div class="between" style="margin-top:8px"><div><span style="font-size:28px;font-weight:700">${online.length}</span> <span class="muted" style="font-size:13px">online af ${clients.length}</span></div></div>
          <div class="row" style="gap:5px;margin-top:6px;flex-wrap:wrap">${chip("netv", "top", "⚡ Trafik nu", view === "top")}${Object.values(this.hass.entities || {}).some((r) => r.platform === "unifi" && r.translation_key === "client_bandwidth_tx") ? chip("netv", "peak", "📈 Største", view === "peak") : ""}${chip("netv", "online", "Online", view === "online")}${chip("netv", "all", "Alle", view === "all")}</div>${view === "wired" ? `<div class="between" style="margin-top:8px;font-size:12.5px"><span style="color:#d8cb8a;font-weight:600">🔌 Kun enheder på kabel</span><button data-a="netv" data-v="online" class="btn" style="height:26px;padding:0 10px;font-size:11.5px">✕ Vis alle</button></div>` : ""}`;
      let clHtml;
      // Live trafik pr. enhed: UniFi's top_clients (op til 25, opdateres hvert 30. sek.) → Mbit/s ud fra ændringen i bytes
      const topE = cs(/top_clients/);
      const tops = this.a(topE, "clients") || [];
      const snap = this.s(topE)?.last_updated;
      const P = (this._netTopPrev ||= { snap: null, t: 0, b: {}, dn: {}, up: {}, hist: {} });
      if (snap && snap !== P.snap) {
        const t = Date.parse(snap);
        const dt = (t - P.t) / 1000;
        if (P.t && dt > 5) {
          tops.forEach((c) => {
            const pb = P.b[c.mac];
            if (!pb) return;
            // UniFi set fra access point/switch: tx = sendt TIL enheden (download), rx = modtaget FRA enheden (upload)
            const dn = c.tx_bytes >= pb.tx ? ((c.tx_bytes - pb.tx) * 8) / dt / 1e6 : 0;
            const up = c.rx_bytes >= pb.rx ? ((c.rx_bytes - pb.rx) * 8) / dt / 1e6 : 0;
            P.dn[c.mac] = dn;
            P.up[c.mac] = up;
            (P.hist[c.mac] ||= []).push(dn + up);
            if (P.hist[c.mac].length > 30) P.hist[c.mac].shift();
          });
        }
        P.snap = snap;
        P.t = t;
        P.b = Object.fromEntries(tops.map((c) => [c.mac, { tx: c.tx_bytes || 0, rx: c.rx_bytes || 0 }]));
      }
      // Bedre kilde: core-UniFi's båndbreddesensorer pr. enhed (client_bandwidth_rx/tx, MB/s) dækker ALLE enheder, ikke kun top 25
      const BW = {}, BWE = {};
      Object.entries(this.hass.entities || {}).forEach(([e, r]) => {
        if (r.platform !== "unifi" || !/client_bandwidth_(rx|tx)/.test(r.translation_key || "")) return;
        const mac = String((this.hass.devices[r.device_id]?.connections || []).find((c) => c[0] === "mac")?.[1] || "").toLowerCase();
        if (mac) (BWE[mac] ||= {})[/_tx$/.test(r.translation_key) ? "tx" : "rx"] = e;
        const v = num(e);
        if (!mac || v == null) return;
        (BW[mac] ||= {})[/_tx$/.test(r.translation_key) ? "dn" : "up"] = v * 8; // MB/s → Mbit/s; tx = til enheden
      });
      const bwOn = Object.keys(BW).length > 0;
      if (bwOn) {
        const sig = Object.entries(BW).map(([m, v]) => `${m}${v.dn}${v.up}`).join("|");
        if (sig !== P.bwSig) {
          P.bwSig = sig;
          P.dn = {}; P.up = {};
          const nowT = Date.now();
          P.avg ||= {}; P.seen ||= {};
          Object.entries(BW).forEach(([m, v]) => {
            P.dn[m] = v.dn || 0; P.up[m] = v.up || 0;
            const r = P.dn[m] + P.up[m];
            // glidende gennemsnit (~ de seneste minutter) → rolig rækkefølge
            P.avg[m] = P.avg[m] == null ? r : P.avg[m] * 0.85 + r * 0.15;
            if (r >= 0.05) P.seen[m] = nowT;
            (P.hist[m] ||= []).push(r);
            if (P.hist[m].length > 30) P.hist[m].shift();
          });
        }
      }
      if (view === "peak") {
        const rg = this.ui.netPeakRange || "d";
        const ids = Object.values(BWE).flatMap((x) => [x.rx, x.tx]).filter(Boolean);
        const PK = this.data.netPeak?.[rg];
        if ((!PK || Date.now() - PK.at > (rg === "h" ? 120000 : 600000)) && !this._netPeakBusy?.[rg]) this._loadNetPeak(rg, ids);
        const RL = { h: "Time", d: "Dag", w: "Uge", m: "Måned", y: "År" };
        const gb = (m) => (m == null ? "–" : m >= 1000 ? `${(m / 1000).toLocaleString("da-DK", { maximumFractionDigits: m >= 10000 ? 0 : 1 })} GB` : `${Math.round(m).toLocaleString("da-DK")} MB`);
        const nameOf = (mac) => byMac[mac]?.name || this.hass.states[BWE[mac]?.tx || BWE[mac]?.rx]?.attributes.friendly_name?.replace(/ (RX|TX)$/, "") || mac;
        const rows = PK ? Object.entries(BWE).map(([mac, x]) => {
          const dn = PK.d[x.tx]?.mb || 0, up = PK.d[x.rx]?.mb || 0;
          return { mac, name: nameOf(mac), dn, up, tot: dn + up, peak: Math.max(PK.d[x.tx]?.peak || 0, 0) + Math.max(PK.d[x.rx]?.peak || 0, 0), wired: byMac[mac]?.wired };
        }).filter((r) => r.tot >= 0.5).sort((a, b) => b.tot - a.tot) : [];
        const sum = rows.reduce((a, r) => a + r.tot, 0);
        const maxT = Math.max(1, ...rows.map((r) => r.tot));
        const rank = (i) => (i === 0 ? "high" : i < 3 ? "over" : "mid"), rankCol = (i) => TONE[rank(i)];
        const rangeStart = Date.now() - { h: 1, d: 24, w: 168, m: 720, y: 8760 }[rg] * 3600000;
        const since = PK?.first && PK.first > rangeStart + 3600000 ? new Date(PK.first) : null;
        clHtml = head + `<div class="row" style="gap:4px;margin:9px 0 6px">${Object.entries(RL).map(([k, t]) => chip("netpr", k, t, rg === k)).join("")}</div>
          <div class="muted" style="font-size:11.5px;margin-bottom:6px">${PK ? `I alt <b style="color:var(--text,#fff)">${gb(sum)}</b> · ${rows.length} enheder${since ? ` · målt siden ${since.toLocaleString("da-DK", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : ""}` : "Henter …"}</div>
          <div style="display:grid;gap:5px">${rows.slice(0, 9).map((r, i) => `<div class="tile" style="padding:6px 11px">
            <div class="between" style="font-size:13px;gap:8px"><span class="ellipsis" style="font-weight:600;display:flex;align-items:center;gap:7px"><span style="flex:none;width:18px;height:18px;border-radius:50%;background:${rankCol(i)};color:#fff;font-size:10.5px;font-weight:800;display:inline-flex;align-items:center;justify-content:center">${i + 1}</span>${r.wired ? "🔌" : "📶"} ${esc(r.name)}</span><span style="flex:none;font-weight:700;color:${toneText(rank(i))}">${gb(r.tot)}</span></div>
            <div style="height:4px;border-radius:3px;background:rgba(255,255,255,.08);margin-top:4px;overflow:hidden;display:flex"><div style="height:100%;width:${(100 * r.dn) / maxT}%;background:${rankCol(i)}"></div><div style="height:100%;width:${(100 * r.up) / maxT}%;background:${rankCol(i)};opacity:.45"></div></div>
            <div class="muted" style="font-size:11px;margin-top:3px;display:flex;gap:10px"><span>↓ ${gb(r.dn)} · ↑ ${gb(r.up)}</span><span>top ${mb(r.peak)} Mbit/s</span><span>${sum ? Math.round((100 * r.tot) / sum) : 0} % af alt</span></div></div>`).join("")}${PK && !rows.length ? `<div class="muted" style="font-size:12.5px">Ingen målinger endnu i perioden – tallene kommer, efterhånden som HA samler statistik.</div>` : ""}</div>`;
      } else if (view === "top") {
        const sig = (dbm) => { if (dbm == null) return ""; const n = dbm >= -55 ? 4 : dbm >= -65 ? 3 : dbm >= -75 ? 2 : 1; return `<span title="${dbm} dBm" style="display:inline-flex;gap:1px;align-items:flex-end;height:10px">${[1, 2, 3, 4].map((i) => `<span style="width:3px;height:${i * 2.5}px;border-radius:1px;background:${i <= n ? (n <= 1 ? TONE.high : n === 2 ? TONE.over : TONE.low) : "rgba(255,255,255,.15)"}"></span>`).join("")}</span>`; };
        const rate = (c) => (P.dn[c.mac] || 0) + (P.up[c.mac] || 0);
        const measured = Object.keys(P.dn).length > 0;
        // alle online enheder (+ top_clients for GB/signal), nøgle = mac i små bogstaver
        const topBy = Object.fromEntries(tops.map((c) => [String(c.mac).toLowerCase(), c]));
        const pool = bwOn
          ? online.map((c) => ({ ...(topBy[c.mac] || {}), mac: c.mac, name: c.name, is_wired: c.wired, total_bytes: topBy[c.mac]?.total_bytes }))
          : tops.map((c) => ({ ...c, mac: String(c.mac).toLowerCase() }));
        // Rolig liste: sortér efter gennemsnit over nogle minutter, og lad en enhed blive stående 3 min efter den sidst var aktiv
        const A = P.avg || {}, SEEN = P.seen || {};
        const key = (c) => (bwOn ? A[c.mac] ?? rate(c) : rate(c));
        const ranked = pool.slice().sort((a, b) => key(b) - key(a) || (b.total_bytes || 0) - (a.total_bytes || 0) || String(a.name).localeCompare(String(b.name), "da"));
        const isAct = (c) => rate(c) >= 0.05 || key(c) >= 0.05 || Date.now() - (SEEN[c.mac] || 0) < 180000;
        const active = ranked.filter(isAct);
        const quiet = ranked.filter((c) => !isAct(c)).sort((a, b) => String(a.name).localeCompare(String(b.name), "da"));
        const sumNow = pool.reduce((s, c) => s + rate(c), 0);
        const maxR = Math.max(1, ...ranked.map(rate));
        const spark = (arr, col = "#abd6df") => {
          if (!arr || arr.length < 2) return "";
          const m = Math.max(0.5, ...arr), w = 60, hh = 16;
          return `<svg width="${w}" height="${hh}" style="flex:none"><path d="${arr.map((v, i) => `${i ? "L" : "M"}${((i / (arr.length - 1)) * w).toFixed(1)},${(hh - 1 - (v / m) * (hh - 2)).toFixed(1)}`).join("")}" fill="none" stroke="${col}" stroke-width="1.4"/></svg>`;
        };
        // farve efter trafik: rødbrun = meget, dæmpet rødbrun = en del, grågrøn = lidt, grå = stille
        const lvl = (r) => (r >= 10 ? "high" : r >= 2 ? "over" : r >= 0.05 ? "mid" : null);
        const row = (c) => {
          const cc = byMac[String(c.mac).toLowerCase()];
          const nm = cc?.name || c.name;
          const r = measured ? rate(c) : null;
          const tone = lvl(r || 0), col = TONE[tone] || "#6b6b70", txt = tone ? toneText(tone) : "#6b6b70";
          return `<div class="tile" style="padding:6px 11px">
            <div class="between" style="font-size:13px;gap:8px"><span class="ellipsis" style="font-weight:600;display:flex;align-items:center;gap:6px"><span style="width:9px;height:9px;border-radius:50%;background:${col};flex:none"></span>${c.is_wired ? "🔌" : "📶"} ${esc(nm)}</span>${spark(P.hist[c.mac], txt)}<span style="flex:none;font-weight:700;min-width:74px;text-align:right;color:${txt}">${mb(r)} <small class="muted" style="font-weight:500">Mbit/s</small></span></div>
            <div style="height:4px;border-radius:3px;background:rgba(255,255,255,.08);margin-top:4px;overflow:hidden"><div style="height:100%;width:${Math.max(2, (100 * (r || 0)) / maxR)}%;background:${col}"></div></div>
            <div class="muted" style="font-size:11px;margin-top:3px;display:flex;gap:10px;align-items:center"><span>↓ ${mb(P.dn[c.mac] ?? null)} · ↑ ${mb(P.up[c.mac] ?? null)}</span>${c.total_bytes != null ? `<span>${(c.total_bytes / 1e9).toLocaleString("da-DK", { maximumFractionDigits: 1 })} GB i alt</span>` : ""}${c.is_wired ? "" : `<span style="display:inline-flex;gap:4px;align-items:center">${sig(c.signal_dbm)} ${c.signal_dbm ?? ""} dBm</span>`}</div></div>`;
        };
        clHtml = head + `<div class="between" style="margin:8px 0 6px;font-size:11.5px"><span class="muted">${measured ? `I alt <b style="color:var(--text,#fff)">${mb(sumNow)} Mbit/s</b> · ${bwOn ? `${pool.length} målt · sorteret efter de sidste minutter` : "hvert 30. sek."}` : "Måler … første tal om ca. 30 sek."}</span><span class="muted" style="display:flex;gap:7px">${[[TONE.high, "10+"], [TONE.over, "2–10"], [TONE.mid, "<2"]].map(([c, t]) => `<span style="display:inline-flex;align-items:center;gap:3px"><span style="width:7px;height:7px;border-radius:50%;background:${c}"></span>${t}</span>`).join("")}</span></div>
          <div style="display:grid;gap:5px">${(measured ? active : ranked.slice(0, 6)).slice(0, 8).map(row).join("")}${measured && !active.length ? `<div class="muted" style="font-size:12.5px">Ingen enheder bruger nettet lige nu</div>` : ""}</div>
          ${measured && quiet.length ? `<div class="muted" style="font-size:11.5px;margin-top:8px;line-height:1.5">Stille: ${quiet.slice(0, 12).map((c) => esc(byMac[String(c.mac).toLowerCase()]?.name || c.name)).join(" · ")}${quiet.length > 12 ? ` +${quiet.length - 12}` : ""}</div>` : ""}`;
      } else {
        const gSel = this.ui.netGroup || "";
        const list = (gSel ? base.filter((c) => (gSel === OTHER ? !c.groups.length : c.groups.includes(gSel))) : base).slice();
        const order = [...gNames, OTHER];
        const rows = [];
        if (gNames.length && !gSel) {
          order.forEach((g) => {
            const m = list.filter((c) => c.group === g).sort((a, b) => b.on - a.on || a.name.localeCompare(b.name, "da"));
            if (!m.length) return;
            rows.push({ hdr: g, n: m.length });
            m.forEach((c) => rows.push(c));
          });
        } else list.sort((a, b) => b.on - a.on || a.name.localeCompare(b.name, "da")).forEach((c) => rows.push(c));
        const per = 11;
        const pages = Math.max(1, Math.ceil(rows.length / per));
        const pg = Math.min(this.ui.netPage || 0, pages - 1);
        const slice = rows.slice(pg * per, pg * per + per);
        if (slice.length && !slice[0].hdr && gNames.length && !gSel) slice.unshift({ hdr: slice[0].group, cont: true });
        const cnt = (g) => base.filter((c) => (g === OTHER ? !c.groups.length : c.groups.includes(g))).length;
        const gChips = gNames.length
          ? `<div style="display:flex;gap:5px;overflow-x:auto;margin-top:8px;padding-bottom:2px;scrollbar-width:none">${chip("netg", "", "Alle grupper", !gSel)}${order
              .map((g) => [g, cnt(g)])
              .filter(([, n]) => n)
              .map(([g, n]) => chip("netg", g, `${esc(g)} <span style="opacity:.7;margin-left:3px">${n}</span>`, gSel === g))
              .join("")}</div>`
          : "";
        const clRow = (c) =>
          c.hdr
            ? `<div class="lbl" style="margin:6px 2px 0;font-size:11px;display:flex;justify-content:space-between"><span>${esc(c.hdr)}${c.cont ? " (fortsat)" : ""}</span>${c.n ? `<span class="muted" style="letter-spacing:0">${c.n}</span>` : ""}</div>`
            : `<div class="tile" style="padding:6px 11px;display:flex;align-items:center;justify-content:space-between;gap:8px;opacity:${c.on ? 1 : 0.55}">
            <div class="ellipsis" style="display:flex;align-items:center;font-size:13.5px;font-weight:600">${dot(c.on)}<span style="margin-right:6px;font-size:12px">${c.wired ? "🔌" : "📶"}</span><span class="ellipsis">${esc(c.name)}</span>${c.sub ? ` <span class="muted" style="font-size:11px;margin-left:6px;font-weight:500;flex:none">${esc(c.sub)}</span>` : ""}${c.guest ? ` <span class="muted" style="font-size:11px;margin-left:5px">gæst</span>` : ""}</div>
            <span class="muted" style="font-size:11.5px;flex:none">${c.on ? esc(c.ip || "") : `sidst ${since(c.last)}`}</span></div>`;
        clHtml = head + gChips + `<div style="display:grid;gap:4px;margin-top:6px">${slice.map(clRow).join("") || `<div class="muted">Ingen enheder</div>`}</div>` + pager(pg, pages);
      }
      const card = (x, title, sub, body) => `<div class="card" style="left:${x}px;top:0;width:411px;height:616px"><div class="between"><div class="lbl">${title}</div><span class="muted" style="font-size:12px">${sub}</span></div>${body}</div>`;
      return card(0, "Internet", esc(gw ? gw.model : "UniFi"), gwHtml) + card(418, "Netværkskort", `${nOk} af ${infra.length} online`, midHtml) + card(836, "Enheder på netværket", "UniFi", clHtml);
    }

    // Alle kameraer: de opsatte og dem, Home Assistant selv har fundet
    _cams() {
      const H = this.cfg.house || {};
      const cams = (H.cameras || []).filter((c) => this.s(c.entity));
      // Kameraer fra UniFi Protect og Arlo, der ikke står i opsætningen, kommer med af sig selv. Robotternes kort er også "kameraer" i HA, men hører ikke til her
      const robot = (e) => /dreame_vacuum|roborock|navimow|familie_robotter/.test(this._hass.entities?.[e]?.platform || "");
      cams.push(
        ...Object.keys(this._hass.states)
          .filter((e) => e.startsWith("camera.") && !/_(medium|low)_resolution|_package|_insecure/.test(e) && !robot(e) && !cams.some((c) => c.entity === e))
          .map((e) => ({ entity: e, name: (this.a(e, "friendly_name") || e).replace(/ (High|Medium) Resolution Channel$/i, ""), source: /arlo/.test(e + (this._hass.entities?.[e]?.platform || "")) ? "Arlo" : "Protect" }))
      );
      cams.sort((a, b) => (b.source === "Arlo") - (a.source === "Arlo")); // Arlo øverst
      return cams;
    }

    // Billeder, som Dreame selv tager af ting på gulvet. De ligger på kortkameraet i "obstacle_picture": {"3: Sko %87 (Køkken)": adresse}.
    // Hvert billede hentes én gang og gemmes i browseren, for hver hentning går gennem Dreames sky.
    _dreamePics() {
      const R = this._vacuum();
      if (!R.dreame) return null;
      const store = (this._dreameStore ||= new Map());
      const pics = Object.entries((R.map && this.a(R.map, "obstacle_picture")) || {}).flatMap(([key, url]) => {
        const m = String(key).match(/^(\d+): (.+?)(?: %(\d+))?((?: \(.+?\))*)$/);
        const q = new URL(url, location.href).searchParams;
        const extra = m ? [...m[4].matchAll(/\((.+?)\)/g)].map((x) => x[1]) : [];
        if (extra.some((x) => /^(manually ignored|automatically ignored|hidden|error)$/i.test(x))) return [];
        return [{ id: `foto:${q.get("v") || q.get("index")}`, url, what: m ? m[2] : key, room: extra[0] || "" }];
      });
      for (const [id, x] of store) if (!pics.some((p) => p.id === id)) { if (x.src) URL.revokeObjectURL(x.src); store.delete(id); }
      this._dreameWait = pics;
      this._dreameLoad();
      return { name: R.name, pics: pics.map((p) => ({ ...p, src: store.get(p.id)?.src || "", failed: !!store.get(p.id)?.failed })) };
    }
    async _dreameLoad() {
      if (this._dreameBusy) return;
      this._dreameBusy = true;
      const store = this._dreameStore;
      const next = () => (this._dreameWait || []).find((p) => { const x = store.get(p.id); return !x || (x.failed && Date.now() - x.failed > 300000); });
      for (let p; (p = next()); ) {
        try {
          const res = await fetch(p.url);
          if (!res.ok) throw new Error(res.status);
          const src = URL.createObjectURL(await res.blob());
          store.set(p.id, { src });
        } catch (e) {
          console.warn("Familieskærm: Dreame-billede", e);
          store.set(p.id, { failed: Date.now() });
        }
        if (this.page === "house") this._render();
      }
      this._dreameBusy = false;
    }

    pHouse(now) {
      const H = this.cfg.house || {};
      const ago = (t) => {
        const m = Math.round((now - new Date(t)) / 60000);
        return m < 1 ? "lige nu" : m < 60 ? `${m} min siden` : m < 1440 ? `${Math.round(m / 60)} t siden` : `${Math.round(m / 1440)} d siden`;
      };
      const tick = Math.floor(Date.now() / 10000);
      const cams = this._cams();
      const big = this.ui.cam && cams.find((c) => c.entity === this.ui.cam);
      const ratio = (c) => this._camRatio?.[c.entity] || 16 / 9; // måles, når billedet er hentet
      // Seneste bevægelse pr. kamera: sensor og kamera hører sammen, når de sidder på samme enhed
      const hist = !!globalThis.FSKameraHistorik;
      const dev = (e) => this._hass.entities?.[e]?.device_id;
      const sensors = [...new Set([...(H.motion || []).map((m) => m.entity), ...Object.keys(this._hass.states).filter((e) => e.startsWith("binary_sensor.") && ["motion", "occupancy"].includes(this.a(e, "device_class")))])];
      const moved = (c) => {
        const st = sensors.filter((e) => dev(e) && dev(e) === dev(c.entity)).map((e) => this.s(e)).filter((x) => x && ["on", "off"].includes(x.state));
        return st.some((x) => x.state === "on") ? "on" : st.map((x) => x.last_changed).sort().pop();
      };
      const camImg = (c, w, h) => {
        const st = this.s(c.entity);
        const pic = st?.attributes?.entity_picture;
        const off = !pic || st.state === "unavailable";
        const src = off ? "" : esc(pic.startsWith("data:") ? pic : pic + (pic.includes("?") ? "&" : "?") + "_=" + tick);
        // Passer billedet ikke helt til feltet, fyldes kanten med det samme billede sløret. Selve billedet vises helt
        const fill = Math.abs(w / h / ratio(c) - 1) > 0.02 ? `<img src="${src}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:blur(14px) brightness(.55);transform:scale(1.15)">` : "";
        const t = moved(c);
        const log = hist && !big ? `<button data-a="camlog" data-v="${esc(c.entity)}" aria-label="Historik for ${esc(c.name)}" style="position:absolute;left:8px;top:7px;background:rgba(0,0,0,.6);border-radius:8px;padding:4px 9px;font-size:12px;font-weight:600;color:#dfe9e6">${w > 250 ? "Historik" : ""}${t ? `${w > 250 ? " · " : ""}${t === "on" ? "nu" : ago(t).replace(w > 250 ? "" : " siden", "")}` : w > 250 ? "" : "Historik"} ›</button>` : "";
        return `<div style="position:relative;flex:none"><button data-a="cam" data-v="${esc(c.entity)}" style="position:relative;display:block;flex:none;width:${w}px;height:${h}px;border-radius:12px;overflow:hidden;background:#111">
          ${off ? `<div class="muted" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:14px">Kamera offline</div>` : `${fill}<img src="${src}" data-cam="${esc(c.entity)}" alt="" style="position:relative;display:block;width:100%;height:100%;object-fit:contain">`}
          <span style="position:absolute;left:10px;bottom:8px;background:rgba(0,0,0,.55);border-radius:8px;padding:3px 9px;font-size:13px;font-weight:600">${esc(c.name)}</span>
          ${c.source ? `<span style="position:absolute;right:10px;top:8px;background:rgba(0,0,0,.55);border-radius:8px;padding:2px 8px;font-size:11.5px;color:${c.source === "Arlo" ? "#9fd3c7" : "#8fb8f0"}">${esc(c.source)}</span>` : ""}</button>${log}</div>`;
      };
      const D = this._dreamePics();
      const photo = D?.pics.find((p) => p.id === this.ui.cam);
      const strip = !!D && !big;
      const camH = strip ? (D.pics.length ? 576 - 158 : 576 - 34) : 576; // plads til Dreames billeder under kameraerne
      const tag = (p) => esc([p.what, p.room].filter(Boolean).join(" · "));
      let thumb = 112, camHtml, camW = 789; // camW = billedblokkens bredde; kortet følger med, og højre side får resten
      if (!cams.length) camHtml = `<div class="muted" style="margin-top:14px;font-size:14px">Ingen kameraer endnu. Tilføj UniFi Protect og Arlo i Home Assistant – så dukker de op her af sig selv.</div>`;
      else {
        const all = camGrid(cams.map(ratio), 789, camH, 10);
        if (!photo) thumb = Math.max(112, Math.min(170, Math.floor(576 - 56 - all.rows.reduce((n, q) => n + q.h + 10, 0)))); // luften under kameraerne bruges på større billeder
        camW = Math.max(600, Math.ceil(all.w));
        const show = big ? [big] : cams;
        const bw = big && Math.min(camW, 576 * ratio(big));
        const rows = big ? [{ h: bw / ratio(big), items: [{ i: 0, w: bw }] }] : all.rows;
        camHtml = `<div style="position:absolute;left:18px;top:52px;width:${camW}px;height:${camH}px;display:flex;flex-direction:column;justify-content:${big ? "center" : "flex-start"};gap:10px">${rows
          .map((r) => `<div style="display:flex;justify-content:${big ? "center" : "flex-start"};gap:10px">${r.items.map((t) => camImg(show[t.i], t.w, r.h)).join("")}</div>`)
          .join("")}</div>`;
        if (photo) camHtml = `<div style="position:absolute;left:18px;top:52px;width:${camW}px;height:${camH}px;border-radius:12px;overflow:hidden;background:#111">${photo.src ? `<img src="${photo.src}" alt="${tag(photo)}" style="width:100%;height:100%;object-fit:contain">` : ""}<span style="position:absolute;left:10px;bottom:8px;background:rgba(0,0,0,.6);border-radius:8px;padding:4px 10px;font-size:14px;font-weight:600">${tag(photo)}</span></div>`;
      }
      if (strip) camHtml += `<div style="position:absolute;left:18px;bottom:18px;width:${camW}px">
        <div class="between"><span class="lbl">${esc(D.name)}</span><span class="muted" style="font-size:12.5px">${D.pics.length ? "Fra seneste rengøring" : "Ingen billeder fra seneste rengøring"}</span></div>
        ${D.pics.length ? `<div data-scroll="dreame" style="display:flex;gap:8px;margin-top:8px;overflow-x:auto;overflow-y:hidden">${D.pics.map((p) => `<button data-a="cam" data-v="${esc(p.id)}" aria-label="${tag(p)}" style="position:relative;flex:none;width:${Math.round((thumb * 4) / 3)}px;height:${thumb}px;border-radius:12px;overflow:hidden;background:#111${p === photo || p.id === photo?.id ? ";box-shadow:inset 0 0 0 2px var(--accent)" : ""}">${p.src ? `<img src="${p.src}" alt="" style="width:100%;height:100%;object-fit:cover${p.id === photo?.id ? ";opacity:.55" : ""}">` : `<span class="muted" style="font-size:12px">${p.failed ? "Kunne ikke hentes" : "Henter …"}</span>`}<span class="ellipsis" style="position:absolute;left:6px;bottom:6px;max-width:calc(100% - 12px);box-sizing:border-box;background:rgba(0,0,0,.6);border-radius:7px;padding:2px 7px;font-size:11.5px;font-weight:600">${tag(p)}</span></button>`).join("")}</div>` : ""}</div>`;
      return `
      <div class="card" style="left:0;top:0;width:${camW + 38}px;height:648px">
        <div class="between"><span class="lbl">Kameraer</span>${photo ? `<button data-a="cam" data-v="" class="pill">← Alle kameraer</button>` : big ? `<span class="row" style="gap:8px">${globalThis.FSKameraHistorik ? `<button data-a="camlog" data-v="${esc(big.entity)}" class="pill accent">Historik</button>` : ""}<button data-a="cam" data-v="" class="pill">← Alle kameraer</button></span>` : `<span class="muted" style="font-size:12.5px">Tryk for stort billede · opdateres hvert 10. sek.</span>`}</div>
        ${camHtml}
      </div>
      <div class="card" style="left:${camW + 46}px;top:0;width:${1202 - camW}px;height:648px">
        <div data-snaps>${hist ? "" : `<span class="muted" style="font-size:13.5px">Billederne kunne ikke indlæses</span>`}</div>
      </div>`;
    }

    pMap(now) {
      const N = this.cfg.neighborhood || {};
      // Husnummer: "nr" (anbefalet). "no" læses af YAML som false, så den nøgle tages også med.
      const hn = (x) => String(x?.nr ?? x?.no ?? x?.house ?? x?.false ?? "");
      const people = (this.data.sheetPeople?.length ? this.data.sheetPeople : N.people || []).map((q) => ({ ...q, no: hn(q), first: q.first || "", last: q.last || "" }));
      const houses = (N.houses || []).map((h) => ({ ...h, no: hn(h) })).filter((h) => h.lat && h.lon);
      const byNo = (no) => people.filter((p) => String(p.no) === String(no));
      if (!this.ui.house) this.ui.house = String(N.home || houses[0]?.no || "");
      const sel = houses.find((h) => String(h.no) === this.ui.house) || houses[0];
      // Kort: satellit-fliser (Esri World Imagery), beregnet så alle huse er med
      const MW = 800, MH = 648;
      const z = N.zoom || 19;
      let map = `<div class="muted" style="padding:20px">Ingen huse med koordinater i opsætningen</div>`;
      if (houses.length) {
        const pts = houses.map((h) => ({ h, ...merc(h.lat, h.lon, z) }));
        const minX = Math.min(...pts.map((p) => p.x)), maxX = Math.max(...pts.map((p) => p.x));
        const minY = Math.min(...pts.map((p) => p.y)), maxY = Math.max(...pts.map((p) => p.y));
        const scale = Math.min(1.6, Math.min((MW - 160) / Math.max(1, maxX - minX), (MH - 140) / Math.max(1, maxY - minY)));
        const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
        // synligt område i fliserne (før skalering)
        const vw = MW / scale, vh = MH / scale;
        const x0 = cx - vw / 2, y0 = cy - vh / 2;
        let tiles = "";
        // Skarpere kort: hent fliser i højere zoom (retina-iPad), så de ikke forstørres
        const dpr = Math.max(1, window.devicePixelRatio || 1);
        const TZ = Math.min(N.max_zoom || 20, z + Math.max(0, Math.ceil(Math.log2(scale * dpr) - 0.15)));
        const f = Math.pow(2, TZ - z);
        const tsz = 256 / f; // flise-størrelse i z-pixels
        const src = N.tiles || "https://clarity.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
        const fb = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
        const url = (t, X, Y) => t.replace("{z}", TZ).replace("{y}", Y).replace("{x}", X);
        // grundlag i normal zoom (findes altid) – skarpe fliser lægges ovenpå og skjules, hvis de mangler
        if (TZ > z)
          for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x0 + vw) / 256); tx++)
            for (let ty = Math.floor(y0 / 256); ty <= Math.floor((y0 + vh) / 256); ty++)
              tiles += `<img data-tile src="${fb.replace("{z}", z).replace("{y}", ty).replace("{x}", tx)}" style="position:absolute;left:${(tx * 256 - x0) * scale}px;top:${(ty * 256 - y0) * scale}px;width:${256 * scale + 1}px;height:${256 * scale + 1}px" alt="">`;
        for (let tx = Math.floor(x0 / tsz); tx <= Math.floor((x0 + vw) / tsz); tx++)
          for (let ty = Math.floor(y0 / tsz); ty <= Math.floor((y0 + vh) / tsz); ty++)
            tiles += `<img data-tile data-fb="${url(fb, tx, ty)}" src="${url(src, tx, ty)}" style="position:absolute;left:${(tx * tsz - x0) * scale}px;top:${(ty * tsz - y0) * scale}px;width:${tsz * scale + 0.6}px;height:${tsz * scale + 0.6}px;image-rendering:auto" alt="">`;
        const markers = pts
          .map((p) => {
            const x = (p.x - x0) * scale, y = (p.y - y0) * scale;
            const home = String(p.h.no) === String(N.home);
            const on = sel && p.h.no === sel.no;
            const fn = byNo(p.h.no).map((q) => q.first.split(" ")[0]).filter(Boolean);
            const names = fn.length > 3 ? `${fn.slice(0, 2).join(", ")} +${fn.length - 2}` : fn.join(", ");
            const left = x < MW / 2;
            return `<button data-a="house" data-v="${esc(p.h.no)}" style="position:absolute;left:${x}px;top:${y}px;transform:translate(-50%,-50%);z-index:${on ? 3 : 2}">
              <div style="width:${on ? 40 : 32}px;height:${on ? 40 : 32}px;border-radius:50%;background:${home ? "#8fb3ad" : on ? "#f4f4f5" : "rgba(20,20,22,.85)"};color:${on && !home ? "#111" : "#fff"};border:2px solid ${home ? "#dedcc3" : on ? "#8fb3ad" : "rgba(255,255,255,.75)"};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:${on ? 15 : 13}px;box-shadow:0 3px 10px rgba(0,0,0,.5)">${esc(p.h.no)}</div>
              ${names ? `<div style="position:absolute;top:50%;${left ? "right" : "left"}:${on ? 46 : 38}px;transform:translateY(-50%);white-space:nowrap;background:${on ? "rgba(244,244,245,.95)" : "rgba(14,14,15,.82)"};color:${on ? "#111" : home ? "#dedcc3" : "#fff"};padding:4px 10px;border-radius:9px;font-size:13px;font-weight:600;box-shadow:0 2px 8px rgba(0,0,0,.45)">${esc(names)}</div>` : ""}
            </button>`;
          })
          .join("");
        // Simpel vej-tegning under satellitbilledet (ses hvis billederne ikke kan hentes)
        const sorted = pts.slice().sort((a, b) => a.y - b.y);
        const P = (p) => [(p.x - x0) * scale, (p.y - y0) * scale];
        const [nx, ny] = P(sorted[0]), [sx2, sy2] = P(sorted[sorted.length - 1]);
        const midX = pts.reduce((a, p) => a + (p.x - x0) * scale, 0) / pts.length;
        const road = `<svg width="${MW}" height="${MH}" style="position:absolute;inset:0"><path d="M${midX} ${Math.max(0, ny - 60)} L${midX} ${sy2 + 10}" stroke="#3a3d3a" stroke-width="34" stroke-linecap="round" fill="none"/><circle cx="${midX}" cy="${sy2 + 10}" r="34" fill="#3a3d3a"/>${pts
          .map((p) => {
            const [x, y] = P(p);
            const w = 70, h = 46, dx = x < midX ? -w + 22 : -22;
            return `<rect x="${x + dx}" y="${y - h / 2}" width="${w}" height="${h}" rx="6" fill="#2a2f29" stroke="#3b423a"/>`;
          })
          .join("")}</svg>`;
        void nx; void sx2;
        map = `<div style="position:absolute;inset:0;overflow:hidden;border-radius:16px;background:#1f241e">${road}
          <div style="position:absolute;inset:0;filter:brightness(.72) saturate(.85) contrast(1.05)">${tiles}</div>
          <div style="position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 45%,rgba(0,0,0,.45) 100%)"></div>
          ${markers}
          <div class="lbl" style="position:absolute;left:18px;top:16px;color:#eee;text-shadow:0 1px 4px #000">${esc(N.street || "")} · ${houses.length} huse</div>
          <div style="position:absolute;right:10px;bottom:6px;font-size:9.5px;color:rgba(255,255,255,.55)">Billeder © Esri, Maxar, Earthstar Geographics</div></div>`;
      }
      // Valgt hus
      const res = sel ? byNo(sel.no) : [];
      const age = (b) => {
        if (!b) return null;
        let a = now.getFullYear() - b.y;
        if (now.getMonth() < b.m || (now.getMonth() === b.m && now.getDate() < b.d)) a--;
        return a;
      };
      const resHtml = res.length
        ? res
            .map((q) => {
              const b = parseBirthday(q.birthday);
              const a = age(b);
              const tel = String(q.phone || "").replace(/\D/g, "");
              const telTxt = tel.length === 8 ? tel.replace(/(\d{2})(?=\d)/g, "$1 ") : q.phone || "";
              return `<div class="row sep" style="gap:12px;padding:8px 0;align-items:flex-start">
                <div style="width:36px;height:36px;border-radius:50%;background:#2b3835;display:flex;align-items:center;justify-content:center;font-weight:700;color:#dedcc3;flex:none">${esc((q.first[0] || "") + (q.last[0] || ""))}</div>
                <div style="flex:1;min-width:0"><div class="ellipsis" style="font-weight:600;font-size:15px">${esc(q.first)} ${esc(q.last)}</div>
                <div class="muted ellipsis" style="font-size:12.5px">${b ? `🎂 ${b.d}. ${MONTHS[b.m]}${a != null && a < 120 ? ` · ${a} år` : ""}` : "Fødselsdag ukendt"}</div>
                ${tel || q.email ? `<div class="ellipsis" style="font-size:12.5px;color:#bfc4c0;margin-top:1px">${tel ? `<a href="tel:${esc(tel)}" style="color:inherit;text-decoration:none">☎ ${esc(telTxt)}</a>` : ""}${tel && q.email ? " · " : ""}${q.email ? `<a href="mailto:${esc(q.email)}" style="color:inherit;text-decoration:none">${esc(q.email)}</a>` : ""}</div>` : ""}</div></div>`;
            })
            .join("")
        : `<div class="muted" style="font-size:14px;margin-top:8px">Ingen beboere i listen</div>`;
      // Kommende fødselsdage i vænget
      const t0 = startOfDay(now);
      const bdays = people
        .map((q) => {
          const b = parseBirthday(q.birthday);
          if (!b) return null;
          let next = new Date(now.getFullYear(), b.m, b.d);
          if (b.m === 1 && b.d === 29 && next.getMonth() !== 1) next = new Date(now.getFullYear(), 1, 28);
          if (next < t0) next = new Date(now.getFullYear() + 1, b.m, b.d);
          return { q, next, turns: next.getFullYear() - b.y, days: Math.round((next - t0) / 86400000) };
        })
        .filter(Boolean)
        .sort((a, b) => a.days - b.days)
        .slice(0, 3);
      const homes = new Set(people.map((p) => String(p.no))).size;
      return `
      <div class="card" style="left:0;top:0;width:${MW}px;height:${MH}px;padding:0">${map}</div>
      <div class="card" style="left:809px;top:0;width:439px;height:392px">
        <div class="between"><span class="lbl">Valgt hus · tryk på et hus</span>${sel && String(sel.no) === String(N.home) ? `<span class="pill accent">Os</span>` : `<span class="muted" style="font-size:12.5px">${res.length} beboer${res.length === 1 ? "" : "e"}</span>`}</div>
        <div style="font-size:22px;font-weight:700;margin-top:6px">${esc(N.street || "")} ${esc(sel?.no || "")}</div>
        <div style="margin-top:2px;max-height:300px;overflow:auto">${resHtml}</div>
      </div>
      <div class="card" style="left:809px;top:401px;width:439px;height:247px">
        <div class="between"><span class="lbl">Fødselsdage i vænget</span><span class="muted" style="font-size:12.5px">${homes} husstande · ${people.length} beboere</span></div>
        <div style="margin-top:6px">${bdays
          .map(
            (x) => `<button data-a="house" data-v="${esc(x.q.no)}" class="row sep" style="gap:14px;padding:8px 0;width:100%;text-align:left">
          <div style="width:40px;text-align:center;line-height:1.05;flex:none"><div style="font-weight:700;font-size:17px">${x.next.getDate()}</div><div class="muted" style="font-size:11px">${MON3[x.next.getMonth()]}</div></div>
          <div style="flex:1;min-width:0"><div class="ellipsis" style="font-weight:600;font-size:14.5px">${esc(x.q.first)} ${esc(x.q.last)}</div><div class="muted" style="font-size:12.5px">Nr. ${esc(x.q.no)}${x.turns < 120 ? ` · fylder ${x.turns} år` : ""}</div></div>
          <span class="pill ${x.days === 0 ? "yellow" : x.days <= 7 ? "accent" : ""}">${x.days === 0 ? "I dag 🎉" : x.days === 1 ? "I morgen" : `om ${x.days} d`}</span></button>`
          )
          .join("")}</div>
      </div>`;
    }

    // ---------------------------------------------------------------- overlays
    vSaver(now) {
      const st = this.s(this.cfg.weather.entity);
      const ev = this._todayAllDay(now) || this._upcoming(now, 1)[0];
      const bat = this.n(this.ce("battery"));
      const h = now.getHours();
      const { night_start: ns, night_end: ne } = this.cfg.screensaver;
      const night = ns > ne ? h >= ns || h < ne : h >= ns && h < ne;
      // Flyt hele indholdet lidt hvert minut (mod indbrænding)
      const m = Math.floor(now.getTime() / 60000);
      const dx = ((m * 7) % 25) - 12;
      const dy = ((m * 11) % 21) - 10;
      const greet = h < 5 ? "God nat" : h < 10 ? "God morgen" : h < 12 ? "God formiddag" : h < 18 ? "God eftermiddag" : "God aften";
      const logo = safeUrl(this.cfg.logo) ? `<img src="${esc(this.cfg.logo)}" style="width:44px;height:44px;border-radius:12px;object-fit:cover">` : I.logo(44);
      let evTxt = "";
      if (ev) {
        const today = ev.start <= now;
        const day = today ? "I dag" : sameDay(ev.start, addDays(now, 1)) ? "I morgen" : `${cap(DAYS[ev.start.getDay()])} ${ev.start.getDate()}. ${MON3[ev.start.getMonth()]}`;
        evTxt = `${day} · ${ev.allDay ? "hele dagen" : hhmm(ev.start)}`;
      }
      const card = (icon, title, sub) => `<div style="flex:1;height:80px;border-radius:16px;background:#141b1a;border:1px solid #2e3b38;display:flex;align-items:center;gap:16px;padding:0 20px">
        ${icon}<div style="min-width:0"><div class="ellipsis" style="font-size:19px;font-weight:600">${title}</div><div class="ellipsis" style="font-size:14px;color:#8e8e93">${sub}</div></div></div>`;
      const evDate = ev ? (ev.start <= now ? now : ev.start) : null;
      return `<div class="saver" style="opacity:${night ? 0.35 : 1}"><div style="position:absolute;inset:0;transform:translate(${dx}px,${dy}px);transition:transform 2s ease">
        <div class="row" style="position:absolute;left:48px;top:40px;gap:14px">${logo}<div><div style="font-size:13px;color:#a7a7ad">${esc(this.cfg.title)}</div><div style="font-size:20px;font-weight:700;line-height:1.1">${greet}</div></div></div>
        <div style="position:absolute;left:0;right:0;top:222px;text-align:center">
          <div style="font-size:190px;font-weight:300;letter-spacing:-4px;line-height:1;color:#f4f4f6">${pad(h)}<span data-prik="" style="display:inline-block;width:22px;height:22px;border-radius:50%;background:#c9b866;margin:0 4px 6px"></span>${pad(now.getMinutes())}</div>
          <div style="font-size:24px;color:#a7a7ad;margin-top:30px">${cap(DAYS[now.getDay()])} ${now.getDate()}. ${MONTHS[now.getMonth()]}</div></div>
        <div style="position:absolute;left:48px;right:48px;top:617px;display:flex;gap:12px">
          ${st ? card(wIcon(st.state, 44), `${nf(st.attributes.temperature, 0)}° ${esc(COND[st.state] || st.state)}`, `${esc(this.cfg.weather.location)} lige nu`) : ""}
          ${ev ? card(`<div style="width:40px;height:40px;border-radius:10px;background:#24302d;color:#8fb3ad;font-size:19px;font-weight:600;display:flex;align-items:center;justify-content:center;flex:none">${evDate.getDate()}</div>`, evT(ev), evTxt) : card(`<div style="width:40px;height:40px;border-radius:10px;background:#24302d;flex:none"></div>`, "Ingen aftaler", "Kalenderen er tom")}
          ${bat != null ? card(`<div style="width:40px;height:40px;border-radius:10px;background:#3a2f12;color:#c9b866;font-size:12.5px;font-weight:700;display:flex;align-items:center;justify-content:center;flex:none">${nf(bat, 0)}%</div>`, `Bilen ${nf(bat, 0)} %`, esc(this.cfg.car.name)) : ""}
        </div>
        <div style="position:absolute;left:0;right:0;top:718px;text-align:center;font-size:13px;letter-spacing:1px;color:#6b6b70">Tryk for at åbne</div>
      </div></div>`;
    }

    // Gem faktisk mødt/gået på én vagt (kun denne forekomst); planlagt tid bevares i beskrivelsen
    async _saveShift(ev, ns, ne) {
      const pl = shiftPlan(ev);
      const rest = (ev.desc || "").replace(/Planlagt\s+\d{1,2}[.:]\d{2}\s*[–-]\s*\d{1,2}[.:]\d{2}\s*/i, "").trim();
      const desc = `Planlagt ${tShort(pl.ps)}–${tShort(pl.pe)}${rest ? "\n" + rest : ""}`;
      const msg = { type: "calendar/event/update", entity_id: ev.cal, uid: ev.uid, event: { summary: ev.title, dtstart: isoTz(ns), dtend: isoTz(ne), description: desc } };
      if (ev.rid) msg.recurrence_id = ev.rid;
      try {
        await this._hass.callWS(msg);
        const m = Math.round(((ne - ns) - (pl.pe - pl.ps)) / 60000);
        this._toast(`Vagt gemt · ${m ? fmtDiff(m) : "som planlagt"}`);
      } catch (e) {
        this._toast("Kunne ikke gemme vagten: " + (e.message || e.code || "fejl"));
      }
      await this._loadEvents();
      if (this.ui.tsName) this._loadTimesheet();
      this._render();
    }
    vShiftDialog() {
      const ev = (this._shifts || {})[this.ui.shiftKey];
      if (!ev) return "";
      const pl = shiftPlan(ev);
      const hm = (x) => `${pad(x.getHours())}:${pad(x.getMinutes())}`;
      const m = shiftDiff(ev);
      return `<div class="overlay"><form class="dialog" data-f="shift" style="width:520px">
        <div class="between"><h3>${isMeeting(ev) ? "👥 Personalemøde" : "🕒 Vagt"} ${DAYS[ev.start.getDay()]} ${ev.start.getDate()}. ${MONTHS[ev.start.getMonth()]}</h3><button type="button" data-a="close" class="muted" style="font-size:22px">×</button></div>
        <div class="muted" style="font-size:14px;margin-bottom:12px">Planlagt <b style="color:#eee">${tShort(pl.ps)}–${tShort(pl.pe)}</b> · ${halfH((pl.pe - pl.ps) / 3600000)} t${pl.edited ? ` · rettet ${diffPill(m)}` : ""}${isMeeting(ev) && ev.where ? ` · ${esc(ev.where)}` : ""}</div>
        <div class="row" style="gap:12px"><label style="flex:1"><div class="muted" style="font-size:12.5px;margin-bottom:4px">Mødt</div><input name="s" type="time" value="${hm(ev.start)}" required></label>
        <label style="flex:1"><div class="muted" style="font-size:12.5px;margin-bottom:4px">Gået</div><input name="e" type="time" value="${hm(ev.end)}" required></label></div>
        <div class="muted" style="font-size:12px;margin:4px 0 10px">Over- og undertid regnes ud fra den planlagte vagt og lægges ind i ugen og i timeoversigten.</div>
        <button type="button" data-a="evfull" class="btn" style="width:100%;margin-bottom:8px">Ret dag, titel eller hele rækken af vagter</button>
        <div class="row" style="margin-top:6px;gap:8px"><button type="button" data-a="shiftdel" class="btn c-down" style="flex:1">${this.ui.shiftDelAsk ? `Ja, slet ${isMeeting(ev) ? "mødet" : "vagten"}` : `🗑 Slet ${isMeeting(ev) ? "møde" : "vagt"}`}</button>${pl.edited ? `<button type="button" data-a="shiftreset" class="btn" style="flex:1">Som planlagt</button>` : ""}<button type="submit" class="btn primary" style="flex:1">Gem</button></div>
        ${this.ui.shiftDelAsk ? `<div class="muted" style="font-size:12.5px;margin-top:8px;color:#e6bcc0">Vagten fjernes kun denne dag (fx ved ferie eller sygdom). Tryk igen for at slette.</div>` : ""}
      </form></div>`;
    }
    async _loadTimesheet() {
      const C = this.cfg.calendar;
      const col = (C.plan_columns || []).find((c) => c && c.name === this.ui.tsName) || {};
      const names = col.from || [col.name];
      const cals = this._members().filter((m) => names.includes(m.name)).map((m) => m.calendar);
      const mo = this.ui.tsMonth;
      const y0 = new Date(mo.getFullYear(), 0, 1);
      const end = new Date(mo.getFullYear(), mo.getMonth() + 1, 1);
      const out = [];
      let failed = false;
      for (const cal of cals) {
        try {
          const evs = await this._hass.callApi("GET", `calendars/${cal}?start=${encodeURIComponent(y0.toISOString())}&end=${encodeURIComponent(end.toISOString())}`);
          for (const e of evs || []) {
            if (e.start?.date) continue;
            out.push({ title: e.summary || "", start: new Date(e.start.dateTime), end: new Date(e.end.dateTime), cal, uid: e.uid, rid: e.recurrence_id, rrule: e.rrule, desc: e.description || "" });
          }
        } catch (err) {
          console.warn("Familieskærm: timer", cal, err);
          failed = true;
        }
      }
      out.sort((a, b) => a.start - b.start);
      this.data.ts = { key: `${this.ui.tsName}|${mo.getTime()}`, evs: out, failed };
      this._render();
    }
    vTimesheet() {
      const mo = this.ui.tsMonth;
      const ts = this.data.ts;
      const ready = ts && ts.key === `${this.ui.tsName}|${mo.getTime()}`;
      const evs = ready ? ts.evs : [];
      const now = new Date();
      const inMonth = evs.filter((e) => e.start.getMonth() === mo.getMonth() && e.start.getFullYear() === mo.getFullYear());
      const sum = (list) => list.reduce((a, e) => { const p = shiftPlan(e); a.p += (p.pe - p.ps) / 3600000; a.f += (e.end - e.start) / 3600000; a.d += shiftDiff(e); return a; }, { p: 0, f: 0, d: 0 });
      const weeks = {};
      inMonth.forEach((e) => { const w = isoWeek(e.start); (weeks[w] = weeks[w] || []).push(e); });
      const hcell = (h) => `${halfH(h)} t`;
      const row = (label, t, bold) => `<div class="row sep" style="padding:8px 4px;font-size:14px;${bold ? "font-weight:700" : ""}"><span style="flex:1.3">${label}</span><span style="flex:1;text-align:right">${hcell(t.p)}</span><span style="flex:1;text-align:right">${hcell(t.f)}</span><span style="flex:1.2;text-align:right">${t.d ? diffPill(t.d) : `<span class="muted">±0</span>`}</span></div>`;
      const mTot = sum(inMonth);
      const ytd = sum(evs.filter((e) => e.start <= now));
      const meets = inMonth.filter(isMeeting);
      const devs = inMonth.filter((e) => shiftDiff(e));
      return `<div class="overlay"><div class="dialog" style="width:760px;max-height:620px;overflow:auto">
        <div class="between"><h3>🕒 Timer · ${esc(this.ui.tsName || "")}</h3><div class="row" style="gap:6px"><button data-a="tsnav" data-v="-1" class="btn" style="width:40px;height:34px">‹</button><b style="min-width:130px;text-align:center">${cap(MONTHS[mo.getMonth()])} ${mo.getFullYear()}</b><button data-a="tsnav" data-v="1" class="btn" style="width:40px;height:34px">›</button><button data-a="close" class="muted" style="font-size:22px;margin-left:8px">×</button></div></div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:12px 0 14px">
          <div class="tile"><div class="k">Planlagt i ${MONTHS[mo.getMonth()]}</div><div class="v">${hcell(mTot.p)}</div></div>
          <div class="tile"><div class="k">Faktisk i ${MONTHS[mo.getMonth()]}</div><div class="v">${hcell(mTot.f)}</div></div>
          <div class="tile"><div class="k">Saldo i år (til i dag)</div><div class="v" style="color:${ytd.d > 0 ? "#e3d68e" : ytd.d < 0 ? "#a9c8d6" : "#eee"}">${fmtDiff(ytd.d)}</div></div></div>
        ${ready && ts.failed ? `<div style="color:#e6bcc0;font-weight:600;margin-bottom:10px">⚠ Kalenderen kunne ikke hentes. Timerne er ikke rigtige lige nu.</div>` : ""}
        ${!ready ? `<div class="muted">Henter vagter …</div>` : `
        <div class="row" style="padding:0 4px 6px;font-size:11.5px;letter-spacing:1px;color:#8e8e93"><span style="flex:1.3">UGE</span><span style="flex:1;text-align:right">PLANLAGT</span><span style="flex:1;text-align:right">FAKTISK</span><span style="flex:1.2;text-align:right">OVER / UNDER</span></div>
        ${Object.keys(weeks).map((w) => row(`Uge ${w}`, sum(weeks[w]))).join("")}
        ${row(cap(MONTHS[mo.getMonth()]) + " i alt", mTot, true)}
        ${meets.length ? `<div class="row sep" style="padding:8px 4px;font-size:13.5px;color:#abd6df"><span style="flex:1.3">👥 Heraf personalemøder</span><span style="flex:1;text-align:right">${hcell(sum(meets).p)}</span><span style="flex:1;text-align:right">${hcell(sum(meets).f)}</span><span style="flex:1.2"></span></div>` : ""}
        <div class="lbl" style="margin-top:16px">Rettede vagter</div>
        ${devs.length ? devs.map((e) => { const p = shiftPlan(e); return `<div class="row sep" style="padding:7px 4px;font-size:13.5px"><span style="flex:1.3">${cap(DAYS[e.start.getDay()]).slice(0, 3)} ${e.start.getDate()}/${e.start.getMonth() + 1}</span><span style="flex:2" class="muted">planlagt ${tShort(p.ps)}–${tShort(p.pe)} · mødt ${tShort(e.start)}–${tShort(e.end)}</span><span style="flex:1.2;text-align:right">${diffPill(shiftDiff(e))}</span></div>`; }).join("") : `<div class="muted" style="font-size:13.5px;margin-top:6px">Ingen rettelser i ${MONTHS[mo.getMonth()]} endnu. Tryk på en vagt i kalenderen for at rette mødt/gået.</div>`}`}
      </div></div>`;
    }
    // ---- Ferie og feriefridage
    _vacPeople() {
      const C = this.cfg.calendar, V = C.vacation || {}, mem = this._members();
      if (V.people?.length) return mem.filter((m) => V.people.includes(m.name));
      const skip = (C.plan_columns || []).filter((c) => c && (c.hours || c.birthdays)).flatMap((c) => c.from || [c.name]);
      return mem.filter((m) => m.calendar !== C.default_create && !skip.includes(m.name));
    }
    _vacTypePick(type) {
      return `<div class="row" style="gap:8px;margin-bottom:12px">${[["", "Aftale", "#8e8e93"], ["ferie", "🏖️ Ferie", VAC.ferie.col], ["feriefri", "🌴 Feriefridag", VAC.feriefri.col]].map(([v, t, c]) => `<label style="cursor:pointer"><input type="radio" name="type" value="${v}" ${v === type ? "checked" : ""} style="display:none"><span class="who" style="display:inline-flex;align-items:center;height:34px;padding:0 13px;border-radius:10px;border:1.5px solid ${c};font-size:14px;font-weight:600;--c:${c}">${t}</span></label>`).join("")}</div>`;
    }
    // Typen er valgt i en formular: ferie er altid hele dage og hører til en person
    _vacPick(form) {
      const type = form.type.value, vac = !!type;
      form.classList.toggle("isvac", vac);
      const t = form.title, names = Object.values(VAC).map((x) => x.n);
      if (vac && (!t.value.trim() || names.includes(t.value.trim()))) t.value = VAC[type].n;
      else if (!vac && names.includes(t.value.trim())) t.value = "";
      const ok = this._vacPeople().map((p) => p.calendar);
      form.querySelectorAll('input[name="cal"]').forEach((i) => {
        const hide = vac && !ok.includes(i.value);
        i.parentElement.style.display = hide ? "none" : "";
        if (hide) i.checked = false;
      });
    }
    _vacYear(d) {
      const m0 = (+this.cfg.calendar.vacation?.year_start || 9) - 1;
      return d.getMonth() >= m0 ? d.getFullYear() : d.getFullYear() - 1;
    }
    async _loadVacation() {
      const y = this.ui.vacYear, m0 = (+this.cfg.calendar.vacation?.year_start || 9) - 1;
      const from = new Date(y, m0, 1), to = new Date(y + 1, m0, 1), rows = [];
      let failed = false;
      try {
        const u = await this._hass.callWS({ type: "frontend/get_user_data", key: "familieskaerm_ferie" });
        this.data.vacDays = u?.value || {};
      } catch (e) {}
      for (const p of this._vacPeople()) {
        const set = { ferie: new Set(), feriefri: new Set() }, list = [];
        try {
          const evs = await this._hass.callApi("GET", `calendars/${p.calendar}?start=${encodeURIComponent(from.toISOString())}&end=${encodeURIComponent(to.toISOString())}`);
          for (const e of evs || []) {
            if (!e.start?.date) continue;
            const ev = { title: e.summary || "", desc: e.description || "", allDay: true, start: new Date(e.start.date + "T00:00:00"), end: new Date(e.end.date + "T00:00:00") };
            const t = vacType(ev);
            if (!t) continue;
            let n = 0;
            for (let d = ev.start < from ? from : ev.start; d < ev.end && d < to; d = addDays(d, 1)) {
              if (d.getDay() % 6 === 0 || dkHolidays(d.getFullYear())[`${d.getMonth()}-${d.getDate()}`]?.red) continue; // weekend og helligdage koster ikke
              n++;
              set[t].add(ymd(d));
            }
            list.push({ ...ev, t, n });
          }
        } catch (e) {
          failed = true;
        }
        list.sort((a, b) => a.start - b.start);
        rows.push({ p, set, list });
      }
      if (this.ui.vacYear !== y) return; // der er bladret videre imens
      this.data.vac = { y, rows, failed };
      this._render();
    }
    _vacAllow(name, t) {
      return this.data.vacDays?.[`${name}|${t}`] ?? this.cfg.calendar.vacation?.days?.[name]?.[t] ?? null;
    }
    vVacation() {
      const y = this.ui.vacYear, V = this.data.vac, today = ymd(new Date());
      const ready = V && V.y === y, m0 = (+this.cfg.calendar.vacation?.year_start || 9) - 1;
      const per = `1. ${MON3[m0]} ${y} – ${new Date(y + 1, m0, 0).getDate()}. ${MON3[(m0 + 11) % 12]} ${m0 ? y + 1 : y}`;
      const cell = (x, col = "#eee", w = 1) => `<span style="flex:${w};text-align:right;font-weight:700;color:${col}">${x}</span>`;
      const sm = "width:34px;height:32px;padding:0;font-size:17px;flex:none";
      const person = ({ p, set, list }) => `<div class="tile" style="padding:14px 16px;border-top:3px solid ${esc(p.color)}">
        <div style="font-size:17px;font-weight:700;color:${esc(p.color)}">${esc(p.name)}</div>
        <div class="row" style="gap:6px;font-size:11px;letter-spacing:.4px;color:#a7a7ad;margin-top:8px"><span style="flex:1.9"></span><span style="flex:1;text-align:right">HOLDT</span><span style="flex:1;text-align:right">PLANLAGT</span><span style="flex:1;text-align:right">TILBAGE</span></div>
        ${Object.entries(VAC).map(([t, x]) => {
          const all = [...set[t]], used = all.filter((d) => d <= today).length, al = this._vacAllow(p.name, t), rest = al == null ? null : al - all.length;
          return `<div class="sep" style="padding:8px 0"><div class="row" style="gap:6px;font-size:15px"><span style="flex:1.9;font-weight:600;white-space:nowrap">${x.ic} ${x.pl}</span>${cell(used)}${cell(all.length - used)}${cell(rest == null ? "–" : rest, rest == null ? "#8e8e93" : rest < 0 ? "#e59ab0" : "#b9d0c6")}</div>
            <div class="row muted" style="gap:8px;font-size:12.5px;margin-top:4px"><span style="flex:1">${al == null ? "Dage om året er ikke sat" : `Dage om året: <b style="color:#eee">${al}</b>`}</span><button type="button" data-a="vacdays" data-v="${esc(`${p.name}|${t}|-1`)}" class="btn" style="${sm}">−</button><button type="button" data-a="vacdays" data-v="${esc(`${p.name}|${t}|1`)}" class="btn" style="${sm}">+</button></div></div>`;
        }).join("")}
        <div class="sep" style="padding-top:8px;max-height:150px;overflow:auto">${list.length ? list.map((e) => { const l = addDays(e.end, -1); return `<div class="row" style="gap:8px;font-size:13px;padding:3px 0"><span class="ellipsis" style="flex:1">${evT(e)}</span><span class="muted" style="white-space:nowrap">${e.start.getDate()}. ${MON3[e.start.getMonth()]}${sameDay(e.start, l) ? "" : ` – ${l.getDate()}. ${MON3[l.getMonth()]}`}</span><b style="width:52px;text-align:right">${e.n} ${e.n === 1 ? "dag" : "dage"}</b></div>`; }).join("") : `<div class="muted" style="font-size:13px">Ingen ferie i perioden endnu.</div>`}</div></div>`;
      return `<div class="overlay"><div class="dialog" style="width:860px;max-height:660px;overflow:auto">
        <div class="between"><h3 style="margin:0">🏖️ Ferie og feriefridage</h3><div class="row" style="gap:6px"><button data-a="vacnav" data-v="-1" class="btn" style="width:40px;height:34px">‹</button><b style="min-width:210px;text-align:center;font-size:14.5px">${per}</b><button data-a="vacnav" data-v="1" class="btn" style="width:40px;height:34px">›</button><button data-a="close" class="muted" style="font-size:22px;margin-left:8px;width:36px;height:36px">×</button></div></div>
        <div class="muted" style="font-size:12.5px;margin:8px 0 12px">Kun hverdage tæller. Weekender og helligdage trækkes ikke fra.</div>
        ${!ready ? `<div class="muted">Henter ferie …</div>` : `${V.failed ? `<div style="color:#e6bcc0;font-size:13px;margin-bottom:8px">En kalender kunne ikke hentes, så tallene kan mangle dage.</div>` : ""}<div style="display:grid;grid-template-columns:repeat(${Math.min(2, V.rows.length)},1fr);gap:12px">${V.rows.map(person).join("")}</div>`}
      </div></div>`;
    }
    vEventDialog() {
      const d = this.ui.calDay;
      const iso = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      const mem = this._members();
      const def = this.cfg.calendar.default_create;
      return `<div class="overlay"><form class="dialog" data-f="event" style="width:560px">
        <div class="between"><h3>Ny aftale</h3><button type="button" data-a="close" class="muted" style="font-size:22px">×</button></div>
        ${this._vacPeople().length ? this._vacTypePick("") : ""}
        <input name="title" placeholder="Hvad skal der ske?" required>
        <div class="muted" style="font-size:12.5px;margin:2px 0 6px">Hvem</div>
        <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:12px">${mem
          .map(
            (p, i) => `<label style="cursor:pointer"><input type="radio" name="cal" value="${esc(p.calendar)}" ${p.calendar === (this.ui.newCal || def) || (!def && !this.ui.newCal && i === 0) ? "checked" : ""} style="display:none"><span class="who" style="display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 13px;border-radius:17px;border:1.5px solid ${esc(p.color)};font-size:14px;font-weight:600;--c:${esc(p.color)}"><i style="width:10px;height:10px;border-radius:50%;background:${esc(p.color)}"></i>${esc(p.name)}</span></label>`
          )
          .join("")}</div>
        <div class="row"><input name="date" type="date" value="${iso}" data-prev="${iso}" required><span class="vaconly muted" style="margin-bottom:10px;white-space:nowrap">til og med</span><input class="vaconly" name="dend" type="date" value="${iso}"><input class="aptonly" name="time" type="time" placeholder="Fra"><input class="aptonly" name="tend" type="time" placeholder="Til"></div>
        <div class="vaconly muted" style="font-size:12px;margin:-4px 0 8px">Kun hverdage tæller. Weekender og helligdage trækkes ikke fra.</div>
        <div class="aptonly"><div class="muted" style="font-size:12px;margin:-4px 0 8px">Uden klokkeslæt bliver det en heldagsaftale. Uden sluttid varer den en time. Er sluttiden før starttiden, slutter den næste dag.</div>
        <div class="row" style="gap:8px;align-items:center"><span class="muted" style="font-size:12.5px;width:64px">Gentag</span>
          <select name="rep" style="flex:1.4;margin:0">${[["", "Ingen gentagelse"], ["FREQ=DAILY", "Hver dag"], ["FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", "Hverdage (man–fre)"], ["FREQ=WEEKLY", "Hver uge"], ["FREQ=WEEKLY;INTERVAL=2", "Hver 2. uge"], ["FREQ=MONTHLY", "Hver måned (samme dato)"], ["MONTHLY_POS", "Hver måned (fx 2. tirsdag)"], ["FREQ=YEARLY", "Hvert år"]].map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select>
          <select name="repend" style="flex:1;margin:0"><option value="">Uden slut</option><option value="count">Antal gange …</option><option value="until">Indtil dato …</option></select></div>
        <div class="row" style="gap:8px;margin-top:6px"><span style="width:64px"></span><input name="repn" type="number" min="1" max="500" placeholder="Antal gange" style="flex:1;margin:0"><input name="repuntil" type="date" style="flex:1;margin:0"></div>
        <div class="muted" style="font-size:12px;margin:2px 0 8px 72px">Udfyld antal eller slutdato kun hvis gentagelsen skal stoppe.</div></div>
        <input name="where" placeholder="Sted (valgfrit)">
        <div class="row" style="margin-top:6px"><button type="button" data-a="close" class="btn" style="flex:1">Annuller</button><button type="submit" class="btn primary" style="flex:1">Opret</button></div>
      </form></div>`;
    }

    // Hvad må der gøres ved en aftale? 1 = opret, 2 = slet, 4 = ret (Home Assistants CalendarEntityFeature)
    _calCan(cal, bit) {
      const f = this.a(cal, "supported_features");
      return f == null || !!(f & bit);
    }
    vEditDialog() {
      const ev = this.ui.editEv;
      if (!ev) return "";
      const day = (d) => `${cap(DAYS[d.getDay()])} ${d.getDate()}. ${MONTHS[d.getMonth()]}`;
      const x = `<button type="button" data-a="close" class="muted" style="font-size:22px;width:44px;height:44px;margin:-10px -12px 0 0">×</button>`;
      if (ev.ro || ev.work || !ev.uid || !this._calCan(ev.cal, 4)) {
        const why = ev.waste ? "Tømmedage hentes automatisk og kan ikke rettes her." : ev.work ? "Rejsedage hentes fra arbejdskalenderen i Outlook og skal rettes dér." : "Denne kalender kan kun læses her.";
        return `<div class="overlay"><div class="dialog" style="width:460px"><div class="between"><h3>${evT(ev)}</h3>${x}</div>
          <div style="font-size:15px">${day(ev.start)} · ${ev.allDay ? "hele dagen" : `${hhmm(ev.start)}–${hhmm(ev.end)}`}</div>
          <div class="muted" style="font-size:13.5px;margin:10px 0 16px">${why}</div><button type="button" data-a="close" class="btn" style="width:100%">Luk</button></div></div>`;
      }
      const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
      const last = ev.allDay ? addDays(ev.end, -1) : ev.end;
      const mem = this._members().filter((p) => p.calendar === ev.cal || (this._calCan(p.calendar, 1) && this._calCan(ev.cal, 2)));
      const pick = (name, val, on, html, col) => `<label style="cursor:pointer"><input type="radio" name="${name}" value="${esc(val)}" ${on ? "checked" : ""} style="display:none"><span class="who" style="display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 13px;border-radius:18px;border:1.5px solid ${esc(col)};font-size:14px;font-weight:600;--c:${esc(col)}">${html}</span></label>`;
      const lbl = (t) => `<div class="muted" style="font-size:12.5px;margin-bottom:4px">${t}</div>`;
      const isP = this._vacPeople().some((p) => p.calendar === ev.cal), vt = isP ? vacType(ev) : "";
      const birth = /\((?:f\.|født|gift)\s*\d{4}\)\s*$/i.test(ev.title);
      return `<div class="overlay"><form class="dialog${vt ? " isvac" : ""}" data-f="evedit" style="width:560px">
        <div class="between"><h3>Ret aftale</h3>${x}</div>
        ${isP ? this._vacTypePick(vt) : ""}
        <input name="title" value="${esc(ev.title)}" placeholder="Hvad skal der ske?" required autocomplete="off">
        ${birth ? `<div class="muted" style="font-size:12px;margin:-4px 0 10px">Behold årstallet i parentes, så regnes alderen ud.</div>` : ""}
        ${lbl("Hvem")}<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:12px">${mem.map((p) => pick("cal", p.calendar, p.calendar === ev.cal, `<i style="width:10px;height:10px;border-radius:50%;background:${esc(p.color)}"></i>${esc(p.name)}`, p.color)).join("")}</div>
        <div class="row" style="align-items:flex-end"><label style="flex:1">${lbl("Fra dag")}<input name="date" type="date" value="${ymd(ev.start)}" data-prev="${ymd(ev.start)}" required></label>
          <label style="flex:1">${lbl("Til dag")}<input name="dend" type="date" value="${ymd(last)}" required></label>
          <label class="aptonly" style="cursor:pointer;margin-bottom:10px"><input type="checkbox" name="allday" ${ev.allDay ? "checked" : ""} style="display:none"><span class="who" style="display:inline-flex;align-items:center;height:44px;padding:0 14px;border-radius:10px;border:1.5px solid #6d8883;font-size:14px;font-weight:600;--c:#6d8883">Hele dagen</span></label></div>
        <div class="row times aptonly"><label style="flex:1">${lbl("Fra kl.")}<input name="time" type="time" value="${ev.allDay ? "09:00" : hm(ev.start)}" data-prev="${ev.allDay ? "09:00" : hm(ev.start)}"></label>
          <label style="flex:1">${lbl("Til kl.")}<input name="tend" type="time" value="${ev.allDay ? "10:00" : hm(ev.end)}"></label></div>
        <input name="where" value="${esc(ev.where || "")}" placeholder="Sted (valgfrit)" autocomplete="off">
        ${ev.rrule ? `${lbl(`Aftalen gentages ${rruleText(ev.rrule)}. Hvad skal rettes eller slettes?`)}<div class="row" style="gap:8px;margin-bottom:12px">${pick("scope", "one", !birth, "Kun denne dag", "#c9b866")}${pick("scope", "all", birth, "Denne og alle kommende", "#c9b866")}</div>` : ""}
        <div class="row" style="margin-top:6px">${this._calCan(ev.cal, 2) ? `<button type="button" data-a="evdel" class="btn c-down" style="flex:1">🗑 Slet</button>` : ""}<button type="submit" class="btn primary" style="flex:1.4">Gem</button></div>
      </form></div>`;
    }
    // Til-dag og til-tid følger med, når starten flyttes, så aftalen beholder sin længde
    _editFollow(t) {
      const f = t.form, prev = t.dataset.prev;
      if (!t.value || !prev) return;
      if (t.name === "date") {
        const n = dayDiff(new Date(prev + "T00:00"), new Date(t.value + "T00:00"));
        if (f.dend.value) f.dend.value = ymd(addDays(new Date(f.dend.value + "T00:00"), n));
      } else if (f.tend.value) {
        const min = (x) => +x.slice(0, 2) * 60 + +x.slice(3, 5);
        const m = (((min(f.tend.value) + min(t.value) - min(prev)) % 1440) + 1440) % 1440;
        f.tend.value = `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
      }
      t.dataset.prev = t.value;
    }
    // Forekomster i en gentaget aftale fra og med ev. Uden slutdato ses to år frem.
    async _series(cal, from, rrule) {
      const p = rruleParts(rrule), bounded = !!(p.COUNT || p.UNTIL);
      const to = addDays(from, bounded ? 3660 : 800);
      const evs = await this._hass.callApi("GET", `calendars/${cal}?start=${encodeURIComponent(startOfDay(from).toISOString())}&end=${encodeURIComponent(to.toISOString())}`);
      return { bounded, list: (evs || []).map((e) => ({ uid: e.uid, rid: e.recurrence_id, rrule: e.rrule, title: e.summary, start: new Date(e.start.date ? e.start.date + "T00:00:00" : e.start.dateTime) })) };
    }
    async _evDelete(ev, all) {
      const del = (rid, range) => this._hass.callWS({ type: "calendar/event/delete", entity_id: ev.cal, uid: ev.uid, ...(rid ? { recurrence_id: rid } : {}), ...(range ? { recurrence_range: range } : {}) });
      if (!all || !ev.rrule) return del(ev.rid);
      // Dage, der er rettet enkeltvis, ligger for sig selv og skal også væk
      const { list } = await this._series(ev.cal, ev.start, ev.rrule);
      await del(ev.rid, "THISANDFUTURE");
      for (const x of list) if (x.uid === ev.uid && !x.rrule && x.rid && x.start >= ev.start) await del(x.rid);
    }
    async _evSave(ev, n) {
      const ws = (m) => this._hass.callWS(m);
      const event = { summary: n.title, location: n.where, dtstart: n.allDay ? ymd(n.start) : isoTz(n.start), dtend: n.allDay ? ymd(n.end) : isoTz(n.end) };
      if (n.desc || ev.desc) event.description = n.desc || "";
      if (!n.all || !ev.rrule) {
        if (n.cal === ev.cal) return ws({ type: "calendar/event/update", entity_id: ev.cal, uid: ev.uid, ...(ev.rid ? { recurrence_id: ev.rid } : {}), event });
        // Ny person = anden kalender. Opret først, slet bagefter, så intet kan gå tabt.
        await ws({ type: "calendar/event/create", entity_id: n.cal, event });
        return this._evDelete(ev, false);
      }
      // "Denne og alle kommende": ny række fra denne dag, og den gamle stoppes dagen før.
      // (HA's egen opdatering af en række overser ny varighed og genopliver slettede dage.)
      const { bounded, list } = await this._series(ev.cal, ev.start, ev.rrule);
      const old = list.filter((x) => x.uid === ev.uid && x.rrule && x.start >= ev.start);
      const p = rruleParts(ev.rrule), monthly = /MONTHLY|YEARLY/.test(p.FREQ);
      const diff = dayDiff(ev.start, n.start), mi = (d) => d.getFullYear() * 12 + d.getMonth(), mdiff = mi(n.start) - mi(ev.start);
      // Den nye række slutter samme sted som den gamle (månedlige: samme måned)
      const lastOld = old.length ? old[old.length - 1].start : ev.start;
      const lastNew = monthly ? new Date(lastOld.getFullYear(), lastOld.getMonth() + mdiff + 1, 0) : addDays(lastOld, diff);
      event.rrule = rruleMove(ev.rrule, ev.start, n.start, bounded ? ymd(lastNew).replace(/-/g, "") + (n.allDay ? "" : "T235959") : "");
      const before = new Set((n.cal === ev.cal ? list : (await this._series(n.cal, n.start, ev.rrule)).list).map((x) => x.uid));
      await ws({ type: "calendar/event/create", entity_id: n.cal, event });
      await ws({ type: "calendar/event/delete", entity_id: ev.cal, uid: ev.uid, recurrence_id: ev.rid, recurrence_range: "THISANDFUTURE" });
      // Dage, der var slettet eller rettet enkeltvis i den gamle række, må ikke dukke op igen
      if ((monthly && ev.start.getDate() > 28 && !p.BYDAY) || (diff && /,/.test(p.BYDAY || ""))) return;
      const key = monthly ? (d) => String(mi(d)) : ymd;
      const keep = new Set(old.map((x) => monthly ? String(mi(x.start) + mdiff) : ymd(addDays(x.start, diff))));
      for (const x of (await this._series(n.cal, n.start, ev.rrule)).list) {
        if (x.rrule && !before.has(x.uid) && x.title === n.title && x.start < addDays(lastNew, 1) && !keep.has(key(x.start))) await ws({ type: "calendar/event/delete", entity_id: n.cal, uid: x.uid, recurrence_id: x.rid });
      }
    }

    _moods() {
      const m = this.cfg.lights?.moods;
      return Array.isArray(m) && m.length ? m : MOODS;
    }

    // Lysdioden på et UniFi-accesspoint ("AP Gang LED") – vises som diode i stedet for lampe
    _isApLed(id) {
      const t = (x) => " " + String(x || "").toLowerCase().replace(/[^a-z0-9æøå]+/g, " ") + " ";
      return [this.s(id)?.attributes?.friendly_name, id].some((x) => / ap .*led /.test(t(x)));
    }
    _lightIds() {
      const L = this.cfg.lights || {};
      return (L.entities && L.entities.length ? L.entities : Object.keys(this._hass.states).filter((k) => k.startsWith("light.") && !this._isLightGroup(k))).filter((id) => this.s(id));
    }
    // Philips Hue laver også et "lys" for hvert rum og hver zone. De er grupper af de samme pærer og må ikke tælle med som lamper
    _isLightGroup(id) {
      const a = this.s(id)?.attributes || {};
      return !!a.is_hue_group || Array.isArray(a.entity_id);
    }
    _lightCaps(id) {
      const m = this.a(id, "supported_color_modes") || [];
      const color = m.some((x) => COLOR_MODES.includes(x));
      return { color, white: color || m.includes("color_temp"), dim: !m.length || m.some((x) => x !== "onoff"), off: this.v(id) === "unavailable" };
    }
    // Fælles styring: sender kun det, den enkelte lampe kan, og samler ens lamper i ét kald.
    // x = { on } eller { b: lysstyrke % } eller { k: kelvin } eller { h: farvetone, s: farvestyrke }
    _lightSet(all, x) {
      const ids = all.filter((id) => this.s(id) && !this._lightCaps(id).off);
      if (!ids.length) return;
      if (x.on != null) return void this.call("light", x.on ? "turn_on" : "turn_off", { entity_id: ids });
      const now = this._lightNow(all), groups = new Map();
      if (x.h != null || x.s != null) x = { h: x.h ?? now.h, s: x.s ?? now.s };
      for (const id of ids) {
        const c = this._lightCaps(id), d = {};
        if (x.b != null) { if (c.dim) d.brightness_pct = x.b; }
        else if (x.k != null) {
          if (!c.white) continue;
          d.color_temp_kelvin = Math.max(this.a(id, "min_color_temp_kelvin") || 0, Math.min(this.a(id, "max_color_temp_kelvin") || 99999, x.k));
        } else {
          if (!c.color) continue;
          d.hs_color = [x.h, x.s];
        }
        const key = JSON.stringify(d);
        if (!groups.has(key)) groups.set(key, { ...d, entity_id: [] });
        groups.get(key).entity_id.push(id);
      }
      // Vis valget med det samme; lamperne melder først tilbage lidt efter
      const key = all.join();
      this._lset = { key, v: { ...(this._lset?.key === key && Date.now() < this._lset.t ? this._lset.v : {}), ...x }, t: Date.now() + 4000 };
      clearTimeout(this._lsetT);
      this._lsetT = setTimeout(() => this._schedule(), 4100);
      groups.forEach((d) => this.call("light", "turn_on", d));
    }
    // Det, skyderne skal vise for en gruppe lamper: gennemsnittet af de tændte
    _lightNow(ids) {
      const on = ids.filter((id) => this.v(id) === "on"), avg = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
      const b = avg(on.filter((id) => this._lightCaps(id).dim).map((id) => ((this.a(id, "brightness") ?? 255) / 255) * 100));
      const k = avg(on.map((id) => this.a(id, "color_temp_kelvin")).filter((v) => v > 0));
      const c = on.map((id) => this._lightHs(id)).find(Boolean);
      const r = { b: b == null ? 50 : Math.max(1, Math.round(b)), k: k == null ? 2700 : Math.round(k), h: c ? Math.round(c[0]) : 28, s: c ? Math.round(c[1]) : 95, isK: k != null, isC: !!c };
      if (this._lset?.key !== ids.join() || Date.now() > this._lset.t) return r;
      const v = this._lset.v;
      return { ...r, ...v, isK: v.k != null || r.isK, isC: v.h != null || r.isC };
    }
    // [farvetone, farvestyrke], når lampen lyser i en farve (ikke hvidt)
    _lightHs(id) {
      const hs = this.a(id, "hs_color");
      return this.v(id) === "on" && COLOR_MODES.includes(this.a(id, "color_mode")) && Array.isArray(hs) ? hs : null;
    }
    _briTrack(p) { return `linear-gradient(90deg,#8a7f4c,#e6d58c ${p}%,#26302e ${p}%)`; }
    // Skydere og farver for én eller flere lamper – bruges af hele huset, et rum og en enkelt lampe
    _lightCtl(ids) {
      const live = ids.filter((id) => !this._lightCaps(id).off), caps = live.map((id) => this._lightCaps(id)), n = this._lightNow(ids), e = esc(ids.join(","));
      const nCol = caps.filter((c) => c.color).length, nWhite = caps.filter((c) => c.white).length;
      if (!live.length) return "";
      const tab = nCol && (this.ui.lTab || (n.isC && !n.isK ? "c" : "w")) === "c" ? "c" : "w";
      const range = (k, name, val, min, max, step, track, txt) => `${txt ? `<div class="between" style="margin-top:8px;font-size:13px"><span class="muted">${name}</span><b style="font-weight:600">${txt}</b></div>` : `<div style="height:6px"></div>`}<input type="range" class="lrange" aria-label="${name}" data-ch="lset" data-k="${k}" data-e="${e}" min="${min}" max="${max}" step="${step}" value="${val}" style="--tr:${track}">`;
      let h = caps.some((c) => c.dim) ? range("b", "Lysstyrke", n.b, 1, 100, 1, this._briTrack(n.b), `${n.b} %`) : "";
      if (nCol) h += `<div class="lseg" style="margin-top:11px"><button type="button" data-a="ltab" data-v="w" class="${tab === "w" ? "on" : ""}">Hvidt lys</button><button type="button" data-a="ltab" data-v="c" class="${tab === "c" ? "on" : ""}">Farve</button></div>`;
      if (tab === "c") {
        h += `<div style="display:grid;grid-template-columns:repeat(8,1fr);gap:5px;margin-top:10px">${LCOLORS.map(([nm, hh, ss]) => `<button type="button" data-a="lcol" data-e="${e}" data-v="${hh},${ss}" aria-label="${nm}" style="height:32px;border-radius:10px;background:${hsCss(hh, ss)};${n.isC && Math.abs(n.h - hh) < 4 && Math.abs(n.s - ss) < 6 ? "box-shadow:0 0 0 2px #1c1c1e,0 0 0 4px #fff" : ""}"></button>`).join("")}</div>`;
        h += range("h", "Farvetone", n.h, 0, 360, 1, "linear-gradient(90deg,#f00,#ff0 16.7%,#0f0 33.3%,#0ff 50%,#00f 66.7%,#f0f 83.3%,#f00)", "");
        h += range("s", "Farvestyrke", n.s, 0, 100, 1, `linear-gradient(90deg,#fff,${hsCss(n.h, 100)})`, `${n.s} %`);
        if (nCol < live.length) h += `<div class="muted" style="font-size:12px;margin-top:8px">${nCol} af ${live.length} kan vise farver. Resten ændres ikke.</div>`;
      } else if (nWhite) {
        const w = live.filter((id) => this._lightCaps(id).white);
        const lo = Math.min(...w.map((id) => this.a(id, "min_color_temp_kelvin") || 2200)), hi = Math.max(...w.map((id) => this.a(id, "max_color_temp_kelvin") || 6500));
        const kel = [[2200, "Lys"], [2700, "Varm"], [3500, "Hvid"], [4500, "Neutral"], [6000, "Kold"]].filter(([v]) => v >= lo - 100 && v <= hi + 100);
        const kv = Math.max(lo, Math.min(hi, n.k));
        h += `<div class="row" style="gap:5px;margin-top:10px">${kel.map(([v, nm], i) => `<button type="button" data-a="lkel" data-e="${e}" data-v="${v}" class="btn" style="flex:1;min-width:0;height:36px;font-size:11.5px;padding:0;${tempBtn(1 - i / Math.max(1, kel.length - 1), n.isK && Math.abs(n.k - v) < 300)}">${nm}</button>`).join("")}</div>`;
        h += range("k", "Varm til kold", kv, lo, hi, 50, "linear-gradient(90deg,#ffb35c,#ffe2b8 40%,#fff 65%,#cfe2ff)", `${Math.round(kv / 100) * 100} K`);
        if (nWhite < live.length) h += `<div class="muted" style="font-size:12px;margin-top:8px">${nWhite} af ${live.length} kan skifte tone. Resten ændres ikke.</div>`;
      }
      return h;
    }
    _lightPower(ids) {
      const e = esc(ids.join(","));
      return `<div class="row" style="gap:8px;margin-top:10px"><button type="button" data-a="lpow" data-e="${e}" data-v="1" class="btn c-up" style="flex:1;height:42px">Tænd alle</button><button type="button" data-a="lpow" data-e="${e}" data-v="0" class="btn c-down" style="flex:1;height:42px">Sluk alle</button></div>`;
    }
    // Hvilke lamper den fælles styring gælder. AP-lysdioder er kun med, når de vælges enkeltvis
    _lightScope(ids) {
      const sc = this.ui.lScope || "all";
      if (sc === "pick") return ids.filter((id) => this.ui.lPick?.has(id));
      return ids.filter((id) => !this._isApLed(id) && (sc === "all" || this.v(id) === "on"));
    }
    _lightAll(ids) {
      const sc = this.ui.lScope || "all", sel = this._lightScope(ids), lost = sel.filter((id) => this._lightCaps(id).off).length;
      const txt = sc === "pick" ? (sel.length ? `${sel.length} valgt. Tryk på lamper eller rum for at vælge til og fra.` : "Tryk på de lamper eller rum på tegningen, du vil styre samlet.")
        : sel.length ? `${sel.length} ${sel.length === 1 ? "lampe" : "lamper"}${lost ? ` (${lost} offline)` : ""}${sc === "all" && ids.some((id) => this._isApLed(id)) ? " · uden AP-lysdioder" : ""}` : sc === "on" ? "Ingen lamper er tændt." : "Ingen lamper endnu.";
      return `<div class="lbl">Styr flere lamper</div>
        <div class="lseg" style="margin-top:9px">${[["all", "Alle"], ["on", "Kun tændte"], ["pick", "Vælg selv"]].map(([v, t]) => `<button type="button" data-a="lscope" data-v="${v}" class="${sc === v ? "on" : ""}">${t}</button>`).join("")}</div>
        <div class="muted" style="font-size:12.5px;margin-top:8px;line-height:1.4">${txt}</div>
        ${sel.length ? this._lightPower(sel) + this._lightCtl(sel) : ""}`;
    }

    _moodAction(m, ids) {
      if (m.off) return { action: "light.turn_off", target: { entity_id: ids } };
      const data = { brightness_pct: m.pct ?? 100 };
      if (m.k) data.color_temp_kelvin = m.k;
      return { action: "light.turn_on", target: { entity_id: ids }, data };
    }

    async _applyMood(id) {
      const m = this._moods().find((x) => x.id === id);
      if (!m) return;
      for (const e of this._lightIds()) {
        if (m.off) { this.call("light", "turn_off", { entity_id: e }); continue; }
        const d = { entity_id: e, brightness_pct: m.pct ?? 100 };
        const lo = this.a(e, "min_color_temp_kelvin"), hi = this.a(e, "max_color_temp_kelvin");
        if (m.k && (this.a(e, "supported_color_modes") || []).some((x) => x !== "onoff" && x !== "brightness")) d.color_temp_kelvin = Math.max(lo || 0, Math.min(hi || 99999, m.k));
        this.call("light", "turn_on", d);
      }
    }

    _wizPlans() {
      return Object.values(this._hass.states)
        .filter((st) => st.entity_id.startsWith("automation.") && String(st.attributes.id || "").startsWith("fs_wiz_"))
        .map((st) => ({ id: st.attributes.id, entity: st.entity_id, name: (st.attributes.friendly_name || "").replace(/^WiZ:\s*/, ""), on: st.state === "on" }))
        .sort((a, b) => a.name.localeCompare(b.name));
    }

    async _wizPlanSave(fd) {
      const t = fd.get("t") || "07:00";
      const days = fd.getAll("d");
      const m = this._moods().find((x) => x.id === fd.get("m"));
      if (!m || !days.length) return;
      const dayTxt = days.length === 7 ? "hver dag" : days.join(",") === "mon,tue,wed,thu,fri" ? "hverdage" : days.join(",") === "sat,sun" ? "weekend" : WDAYS.filter(([k]) => days.includes(k)).map(([, n]) => n).join(" ");
      const id = "fs_wiz_" + Date.now();
      const cfg = {
        alias: `WiZ: kl. ${t} ${m.name} (${dayTxt})`,
        description: "Oprettet fra familieskærmen",
        triggers: [{ trigger: "time", at: t + ":00" }],
        conditions: days.length === 7 ? [] : [{ condition: "time", weekday: days }],
        actions: [this._moodAction(m, this._lightIds())],
        mode: "single",
      };
      try {
        await this._hass.callApi("POST", `config/automation/config/${id}`, cfg);
        this.ui.planMsg = "Gemt ✓";
      } catch (err) {
        this.ui.planMsg = "Kunne ikke gemme (kræver administrator-bruger)";
      }
    }

    pLight() {
      const ids = this._lightIds();
      const rowOf = (id) => {
          const st = this.s(id);
          const on = st.state === "on";
          const pct = on && st.attributes.brightness != null ? Math.round((st.attributes.brightness / 255) * 100) : null;
          const nm = st.attributes.friendly_name || id;
          return `<div class="row sep" style="gap:10px;padding:9px 0">
            <button type="button" data-a="toggle" data-e="${esc(id)}" style="width:44px;height:44px;border-radius:50%;background:${on ? "#c9b866" : "#1b2523"};color:${on ? "#2a2410" : "#8e8e93"};display:flex;align-items:center;justify-content:center">${this._isApLed(id) ? `<svg width="26" height="26" viewBox="-12 -12 24 24">${DIODE}</svg>` : I.lights(20)}</button>
            <div style="flex:1;min-width:0"><div class="ellipsis" style="font-weight:600;font-size:15px">${esc(nm)}</div><div class="muted" style="font-size:12.5px">${on ? (pct != null ? pct + " %" : "Tændt") : st.state === "unavailable" ? "Ikke forbundet" : "Slukket"}</div></div>
            <button type="button" data-a="dim" data-e="${esc(id)}" data-v="-25" class="btn c-down" style="width:46px">−</button>
            <button type="button" data-a="dim" data-e="${esc(id)}" data-v="25" class="btn c-up" style="width:46px">+</button></div>`;
      };
      const moods = this._moods();
      const moodBtns = moods
        .map((m) => {
          const g = moodGlow(m);
          return `<button type="button" data-a="mood" data-v="${esc(m.id)}" style="display:flex;flex-direction:column;align-items:center;gap:4px;flex:1;min-width:52px">
            <span style="width:48px;height:48px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle,${g}66 0%,${g}22 55%,transparent 72%);color:${m.off ? "#c8c8cc" : "#fff6df"}">${m.off ? `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v8"/><path d="M6.3 6.6a8 8 0 1 0 11.4 0"/></svg>` : m.id === "on" ? `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v8"/><path d="M6.3 6.6a8 8 0 1 0 11.4 0"/></svg>` : `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>`}</span>
            <span style="font-size:11px;font-weight:600;text-align:center;line-height:1.2">${esc(m.name)}</span></button>`;
        })
        .join("");
      const plans = this._wizPlans();
      const planRows = plans.length
        ? plans.map((p) => `<div class="row sep" style="gap:10px;padding:8px 0"><span style="flex:1;font-size:14px;${p.on ? "" : "opacity:.5"}">${esc(p.name)}</span><button type="button" data-a="toggle" data-e="${esc(p.entity)}" class="pill ${p.on ? "accent" : ""}" style="border:0">${p.on ? "Aktiv" : "Pause"}</button><button type="button" data-a="wizplan_del" data-v="${esc(p.id)}" style="color:#b9737b;font-size:20px;width:30px">×</button></div>`).join("")
        : `<div class="muted" style="font-size:13px;padding:4px 0 6px">Ingen planer endnu.</div>`;
      const dayBox = WDAYS.map(([k, n]) => `<label style="display:flex;align-items:center;gap:4px;font-size:13px;padding:6px 8px;border-radius:9px;background:var(--card2)"><input type="checkbox" name="d" value="${k}" checked style="accent-color:#6d8883;margin:0;width:16px;height:16px;padding:0">${n}</label>`).join("");
      const planForm = `        <form data-f="wizplan" style="margin-top:8px;display:flex;flex-direction:column;gap:8px">
          <div class="row" style="gap:8px"><input type="time" name="t" value="07:00" required style="width:130px;margin:0"><select name="m" style="flex:1;margin:0">${moods.map((m) => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join("")}</select><button type="submit" class="btn primary" style="width:96px;height:44px">Gem</button></div>
          <div class="row" style="gap:6px;flex-wrap:wrap">${dayBox}</div>
          ${this.ui.planMsg ? `<div class="muted" style="font-size:12.5px">${esc(this.ui.planMsg)}</div>` : ""}
        </form>`;
      return this._lightPlan(ids, rowOf, moodBtns, planRows, planForm);
    }

    // Lys-fanen: lamper på husets plantegning (tryk = tænd/sluk, vælg for dæmpning)
    // Lys-fanen: 3D-hus (isometrisk, mørkt) med lamper, lys, vejr og tre katte
    // ---------------------------------------------------------------------------
    _house() {
      const L = this.cfg.lights || {};
      if (L.house) return L.house;
      return HOUSE3D;
    }
    _proj3d(W, H, view = null) { // view = { z: zoom, x, y: midtpunkt i meter } – null viser hele huset og haven
      const hs = this._house(), yaw = ((L3D.yaw) * Math.PI) / 180, cs = Math.cos(yaw), sn = Math.sin(yaw);
      const cx = hs.w / 2, cy = hs.h / 2, P = L3D.pitch, Q = L3D.rise;
      const raw = (X, Y, Z) => { const x = (X - cx) * cs - (Y - cy) * sn, y = (X - cx) * sn + (Y - cy) * cs; return [x, y * P - Z * Q, y]; };
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      const pad = L3D.pad;
      for (const [X, Y] of [[-5.4, -1.9], [hs.w + 5.6, -1.9], [-5.4, hs.h + 2.0], [hs.w + 5.6, hs.h + 2.0]]) for (const Z of [0, L3D.wall * 0.6]) { const p = raw(X, Y, Z); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      const s0 = Math.min(W / (x1 - x0), H / (y1 - y0)), s = s0 * (view?.z || 1);
      let ox = (W - (x1 - x0) * s0) / 2 - x0 * s0, oy = (H - (y1 - y0) * s0) / 2 - y0 * s0;
      if (view) { // hold udsnittet inden for det viste område
        const r = raw(view.x, view.y, 0), z = view.z, hold = (v, d) => Math.max(d / 2 / z, Math.min(d - d / 2 / z, v));
        const mx = hold(ox + r[0] * s0, W), my = hold(oy + r[1] * s0, H);
        ox = W / 2 - (mx - ox) * z; oy = H / 2 - (my - oy) * z;
      }
      const p = (X, Y, Z = 0) => { const r = raw(X, Y, Z); return [ox + r[0] * s, oy + r[1] * s, r[2]]; };
      const inv = (sx, sy) => { const x = (sx - ox) / s, y = (sy - oy) / s / P; return [cx + x * cs + y * sn, cy - x * sn + y * cs]; };
      return { p, inv, s, s0, cs, sn, P, Q };
    }
    // --- zoom på 3D-huset: tryk på et rum, knib, dobbelttryk eller knapperne. Lamperne kan betjenes hele tiden
    _roomView(name) {
      const pr = this._proj3d(LW, LH), q = [];
      this._house().rooms.filter((r) => r.name === name).forEach((r) => { for (const X of [r.x, r.x + r.w]) for (const Y of [r.y, r.y + r.h]) for (const Z of [0, L3D.wall]) q.push(pr.p(X, Y, Z)); });
      if (!q.length) return null;
      const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const c = pr.inv((x0 + x1) / 2, (y0 + y1) / 2);
      return { z: Math.max(1.6, Math.min(ZMAX * 0.8, 0.8 * Math.min(LW / (x1 - x0), LH / (y1 - y0)))), x: c[0], y: c[1] };
    }
    _zoomTo(view, ms = 420) { // glidende zoom: billedet skaleres først, derefter tegnes det skarpt
      const v = view && view.z > 1.02 ? { ...view, z: Math.min(ZMAX, view.z) } : null;
      const el = this.shadowRoot.getElementById("fsworld"), a = this._proj3d(LW, LH, this._lview), b = this._proj3d(LW, LH, v), k = b.s / a.s, p = a.p(0, 0), q = b.p(0, 0);
      this._lview = v;
      clearTimeout(this._zoomT);
      const done = () => { this._zooming = false; this._render(); };
      if (!el || !ms) return done();
      this._zooming = true;
      el.style.transition = `transform ${ms}ms cubic-bezier(.3,.7,.2,1)`;
      el.style.transform = `translate(${q[0] - p[0] * k}px,${q[1] - p[1] * k}px) scale(${k})`;
      this._zoomT = setTimeout(done, ms + 20);
    }
    _zoomBy(f) {
      const v = this._lview, pr = this._proj3d(LW, LH, v), c = pr.inv(LW / 2, LH / 2);
      this._zoomTo({ z: (v?.z || 1) * f, x: c[0], y: c[1] }, 260);
    }
    _zoomInit() { // knib og træk. Et træk tæller ikke som tryk på rum eller lampe
      const pt = new Map(), root = this.shadowRoot;
      let g = null, off = 0;
      const at = (e) => { const r = root.getElementById("fsview").getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * LW, ((e.clientY - r.top) / r.height) * LH]; };
      const mid = () => { const q = [...pt.values()]; return q.length > 1 ? { x: (q[0][0] + q[1][0]) / 2, y: (q[0][1] + q[1][1]) / 2, d: Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]) } : { x: q[0][0], y: q[0][1], d: 0 }; };
      const start = () => { const m = mid(), pr = this._proj3d(LW, LH, this._lview); g = { m, z: this._lview?.z || 1, pr, c: pr.inv(m.x, m.y), moved: g?.moved || false }; };
      const target = () => { const m = mid(), z = Math.max(1, Math.min(ZMAX, g.z * (g.m.d && m.d ? m.d / g.m.d : 1))), s = g.pr.s0 * z, c = g.pr.p(g.c[0], g.c[1]); // punktet under fingrene bliver under fingrene
        const k = s / g.pr.s, cx = c[0] + (LW / 2 - m.x) / k, cy = c[1] + (LH / 2 - m.y) / k, q = g.pr.inv(cx, cy); return z > 1.02 ? { z, x: q[0], y: q[1] } : null; };
      root.addEventListener("pointerdown", (e) => {
        if (this.page !== "light" || this._zooming && !g || !e.composedPath().some((n) => n.id === "fsview") || pt.size > 1) return;
        pt.set(e.pointerId, at(e)); start(); if (pt.size === 1) g.moved = false;
      });
      window.addEventListener("pointermove", this._zMove = (e) => {
        if (!g || !pt.has(e.pointerId)) return;
        if (!root.getElementById("fsview")) { pt.clear(); g = null; this._zooming = false; return; }
        pt.set(e.pointerId, at(e));
        const m = mid();
        if (!g.moved && Math.hypot(m.x - g.m.x, m.y - g.m.y) < 9 && Math.abs(m.d - g.m.d) < 9) return;
        if (pt.size === 1 && !this._lview && !g.view) return; // intet at trække i, når hele huset vises
        g.moved = true; this._zooming = true;
        const v = (g.view = target()), b = this._proj3d(LW, LH, v), a = this._proj3d(LW, LH, this._lview), k = b.s / a.s, p = a.p(0, 0), q = b.p(0, 0), el = root.getElementById("fsworld");
        el.style.transition = "none"; el.style.transform = `translate(${q[0] - p[0] * k}px,${q[1] - p[1] * k}px) scale(${k})`;
      });
      window.addEventListener("pointerup", this._zUp = (e) => {
        if (!pt.delete(e.pointerId) || !g) return;
        if (g.moved) { off = Date.now(); if (pt.size) { this._lview = g.view; this._zooming = false; this._render(); this._zooming = true; start(); g.moved = true; g.view = this._lview; return; } this._lview = g.view; this._zooming = false; g = null; setTimeout(() => this._render(), 0); }
        else if (!pt.size) g = null;
      });
      window.addEventListener("pointercancel", this._zUp);
      root.addEventListener("click", (e) => { if (Date.now() - off < 350 && e.composedPath().some((n) => n.id === "fsview")) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
      root.addEventListener("wheel", (e) => { if (this.page !== "light" || !e.composedPath().some((n) => n.id === "fsview")) return; e.preventDefault(); if (this._zooming) return; const m = at(e), v = this._lview, z0 = v?.z || 1, z = Math.max(1, Math.min(ZMAX, z0 * Math.exp(-e.deltaY * 0.0022))), pr = this._proj3d(LW, LH, v), k = z / z0, q = pr.inv(m[0] + (LW / 2 - m[0]) / k, m[1] + (LH / 2 - m[1]) / k); clearTimeout(this._wheelT); this._lview = z > 1.02 ? { z, x: q[0], y: q[1] } : null; this._wheelT = setTimeout(() => this._render(), 30); }, { passive: false });
    }
    // --- omgivelser og vejr: lærrederne bevares, når kortet tegnes om, så intet blinker eller starter forfra
    _sceneAttach() {
      const root = this.shadowRoot, g = this._scGeo;
      if (!g || !root.getElementById("fsview")) return;
      const st = (this._sc ||= { env: document.createElement("canvas"), mid: document.createElement("canvas"), wx: document.createElement("canvas"), dw: 1 });
      const sharp = (this.stage.getBoundingClientRect().width / 1280 || 1) * (window.devicePixelRatio || 1);
      g.d = Math.max(1, Math.min(2, sharp)); st.dw = Math.max(1, Math.min(1.5, sharp));
      for (const k of ["env", "mid", "wx"]) { const c = st[k]; c.style.cssText = `position:absolute;left:0;top:0;width:${LW}px;height:${LH}px;pointer-events:none`; root.getElementById("fs" + k).replaceWith(c); c.dataset.k = k; }
      for (const [c, d] of [[st.mid, g.d], [st.wx, st.dw]]) { const w = Math.round(LW * d), h = Math.round(LH * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }
      const v = this._lview, base = [v ? [v.z, v.x, v.y].map((n) => n.toFixed(3)) : 0, g.mo, g.cond, g.d], key = [...base, g.tesla, Math.round(g.el / 2), Math.round(g.az / 8)].join();
      if (st.key !== key) { st.key = key; SCENE.drawEnv(st.env, g); }
      const wk = [...base, Math.round(g.el), Math.round(g.az / 4), g.wind, g.bearing, g.mowing, g.cover].join();
      if (st.wk !== wk) { st.wk = wk; SCENE.setup(st, g); }
      if (this._scRAF) return;
      const step = (ts) => {
        if (!st.wx.isConnected || this.saver && document.hidden) { this._scRAF = null; return; }
        this._scRAF = requestAnimationFrame(step);
        if (this.saver || ts - (st.t || 0) < 31) return;
        const dt = Math.min(0.1, (ts - (st.t || ts)) / 1000); st.t = ts;
        try { SCENE.tick(st, ts / 1000, dt); } catch (e) { console.error(e); cancelAnimationFrame(this._scRAF); }
      };
      this._scRAF = requestAnimationFrame(step);
    }
    _lampPos() {
      if (!this._lpos) { try { this._lpos = JSON.parse(localStorage.getItem("fs_light_pos") || "{}"); } catch (e) { this._lpos = {}; } }
      return this._lpos;
    }
    _catSprite(c, i, kitten) {
      // naturtro rød/orange tabby set ovenfra (krop m. skuldre/hofter, striber, ører, poter, hale)
      const id = "fsc" + i, dk = "#7a3a12", lt = kitten ? "#f2c08a" : "#eab07a";
      const stripes = [-6.5, -3.8, -1.2, 1.4, 4].map((x, k) => `<path d="M${x} -4.6 q${k % 2 ? 1.2 : -1.2} 4.6 0 9.2" fill="none" stroke="${dk}" stroke-width="${k === 2 ? 1.5 : 1.1}" opacity=".45" stroke-linecap="round"/>`).join("");
      const tailStr = [-12, -15, -18].map((x) => `<path d="M${x} -1.6 v3.2" stroke="${dk}" stroke-width="1.1" opacity=".5"/>`).join("");
      return `<defs><radialGradient id="${id}" cx=".55" cy=".45" r=".7"><stop offset="0" stop-color="${lt}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="#9c5220"/></radialGradient>
        <radialGradient id="${id}h" cx=".6" cy=".45" r=".7"><stop offset="0" stop-color="${lt}"/><stop offset="1" stop-color="${c}"/></radialGradient></defs>
        <ellipse rx="12" ry="5.5" cx="1" cy="3.5" fill="#000" opacity=".32"/>
        <g class="walk">
          <g class="tail"><path d="M-8.5 0 C-13 0.5 -17 -1 -21 -4.5" fill="none" stroke="url(#${id})" stroke-width="3" stroke-linecap="round"/>${tailStr}</g>
          <g class="lf"><ellipse cx="5.5" cy="-4.6" rx="1.8" ry="1.3" fill="${lt}"/><ellipse cx="-5.5" cy="4.6" rx="1.8" ry="1.3" fill="${lt}"/></g>
          <g class="rf"><ellipse cx="5.5" cy="4.6" rx="1.8" ry="1.3" fill="${lt}"/><ellipse cx="-5.5" cy="-4.6" rx="1.8" ry="1.3" fill="${lt}"/></g>
          <path d="M-9 0 C-9 -4.6 -5 -5.2 -1 -4.4 C3 -3.8 6 -5 8 -3.4 C9.6 -2 9.6 2 8 3.4 C6 5 3 3.8 -1 4.4 C-5 5.2 -9 4.6 -9 0Z" fill="url(#${id})"/>
          ${stripes}
          <path d="M-7.5 0 H6" stroke="${dk}" stroke-width="1.4" opacity=".35" stroke-linecap="round"/>
          <g transform="translate(10.2,0)">
            <path d="M-0.6 -2.6 L1.2 -5.8 L3 -2.4Z M-0.6 2.6 L1.2 5.8 L3 2.4Z" fill="${c}" stroke="#9c5220" stroke-width=".4"/>
            <path d="M0.4 -2.9 L1.3 -4.7 L2.2 -2.7Z M0.4 2.9 L1.3 4.7 L2.2 2.7Z" fill="#e7a7a0" opacity=".8"/>
            <ellipse rx="3.9" ry="3.6" fill="url(#${id}h)"/>
            <path d="M-2.4 -1 q1.5 1 0 2 M-1 -1.7 q1.6 1.7 0 3.4" fill="none" stroke="${dk}" stroke-width=".7" opacity=".5"/>
            <ellipse cx="3.3" rx="1.6" ry="1.5" fill="#f6dcc0"/><circle cx="4.6" r=".55" fill="#c97b74"/>
          </g>
        </g>
        <g class="sleep" style="display:none">
          <circle r="7.6" fill="url(#${id})"/>
          ${[0, 1, 2, 3].map((k) => `<path d="M${-5 + k * 2.6} -6.5 q2 6.5 0 13" fill="none" stroke="${dk}" stroke-width="1" opacity=".38"/>`).join("")}
          <path d="M6.5 3.5 C4 8.5 -3 9.2 -7 5" fill="none" stroke="url(#${id})" stroke-width="3" stroke-linecap="round"/>
          <g transform="translate(3.6,-2.4) rotate(-30)"><path d="M-0.8 -2.4 L0.8 -5 L2.4 -2.2Z M-0.8 2.4 L0.8 5 L2.4 2.2Z" fill="${c}"/><ellipse rx="3.6" ry="3.3" fill="url(#${id}h)"/><path d="M1.2 -1.2 q.8 .5 1.6 0 M1.2 1.2 q.8 -.5 1.6 0" stroke="${dk}" stroke-width=".55" fill="none"/></g>
        </g>`;
    }
    // Kattenes liv ligger i mappen katteliv/. Kan det ikke hentes, eller er det slået fra (cats.enabled: false), bruges de enkle katte herunder
    _catLife() {
      const K = globalThis.KatteLiv, c = this.cfg.cats || {};
      if (!K || c.enabled === false || !this._scGeo) return this._catStart();
      try { K.hent(this, c).attach(this._scGeo); } catch (e) { console.error("Katteliv:", e); this._catStart(); }
    }
    // Kattene fra kalenderen dukker op bag felterne på pauseskærmen
    _catPause() {
      const K = globalThis.KatteLiv, c = this.cfg.cats || {}, el = this.shadowRoot.querySelector(".saver"); if (!K || !el || c.enabled === false || c.on_saver !== true) return; // fravalgt af familien; cats.on_saver: true henter dem frem igen
      try { K.hent(this, c).pause.attach(el, el.style.opacity < 1); } catch (e) { console.error("Katteliv:", e); }
    }
    _catStart() {
      if (this._catRAF) return;
      const step = (ts) => {
        const g = this.shadowRoot.getElementById("fscats");
        if (!g || !this._catGeo) { this._catRAF = null; return; }
        this._catRAF = requestAnimationFrame(step);
        if (ts - (this._catT || 0) < 33) return;
        const dt = Math.min(0.2, (ts - (this._catT || ts)) / 1000);
        this._catT = ts;
        this._catTick(g, dt, ts / 1000);
      };
      this._catRAF = requestAnimationFrame(step);
    }
    _catTick(g, dt, t) {
      const G = this._catGeo, R = G.rooms;
      if (!R.length) return;
      const rnd = (a, b) => a + Math.random() * (b - a);
      const roomAt = (x, y) => R.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
      const spot = (r) => { r = r || R[Math.floor(Math.random() * R.length)]; return { p: [rnd(r.x + 0.45, r.x + r.w - 0.45), rnd(r.y + 0.45, r.y + r.h - 0.45)], r }; };
      // vej gennem døre (BFS over rum)
      const route = (from, to) => {
        const a = roomAt(from[0], from[1])?.name, b = roomAt(to[0], to[1])?.name;
        if (!a || !b || a === b) return [to];
        const prev = { [a]: null }, q = [a];
        while (q.length) { const n = q.shift(); if (n === b) break; for (const d of G.doors) { const m = d.a === n ? d.b : d.b === n ? d.a : null; if (m && !(m in prev)) { prev[m] = { n, d }; q.push(m); } } }
        if (!(b in prev)) return [to];
        const path = []; let n = b;
        while (prev[n]) { const { n: pn, d } = prev[n]; const fwd = d.a === pn; path.unshift(fwd ? d.pb : d.pa, d.p, fwd ? d.pa : d.pb); n = pn; }
        // path er bygget baglæns pr. dør: [før, dør, efter] skal være [i pn, dør, i n]
        const out = []; n = b;
        const seq = [];
        while (prev[n]) { seq.unshift(prev[n]); n = prev[n].n; }
        for (const { n: pn, d } of seq) { const inA = d.a === pn; out.push(inA ? d.pa : d.pb, d.p, inA ? d.pb : d.pa); }
        out.push(to);
        return out;
      };
      const n = Math.max(0, Math.min(6, this.cfg.lights?.cats ?? 3));
      // hyggepladser (m, z = højde): senge, sofa, daybeds. Ude: græsplænen syd for bryggers/alrum.
      const COZY = (this.cfg.lights?.cat_spots || [[13.4, 1.75, 0.58], [23.3, 1.4, 0.61], [23.9, 4.25, 0.42], [25.75, 4.7, 0.42], [23.4, 6.0, 0.42], [18.5, 1.9, 0.45], [8.25, 1.7, 0.42], [23.5, 8.4, 0.42]]).map((q) => ({ x: q[0], y: q[1], z: q[2] || 0 }));
      const DOOR = { in: [17.6, 9.25], d: [17.6, 9.77], out: [17.6, 10.45] }; // terrassedøren i gavlfremspringet
      const OUT = [{ x: 13.3, y: 10.3, w: 6.3, h: 3.5 }, { x: 27.6, y: -0.6, w: 5.4, h: 13.6 }]; // terrasse, græsplæne øst
      const isOut = (c) => c.y > 7.85 + 0.05 && !roomAt(c.x, c.y) || c.x > 26.4;
      const outSpot = () => { const o = OUT[Math.random() < 0.35 ? 0 : 1]; return [rnd(o.x + 0.3, o.x + o.w - 0.3), rnd(o.y + 0.3, o.y + o.h - 0.3)]; };
      const zone = (q) => (q[0] > 26.4 ? 1 : 0);
      const op = (a, b) => (zone(a) === zone(b) ? [b] : zone(a) === 0 ? [[20.1, 13.6], [27.3, 13.6], b] : [[27.3, 13.6], [20.1, 13.6], b]);
      const wet = /rain|pour|snow|hail|lightning/.test(G.cond || "");
      const go = (c, to, mode) => {
        const from = [c.x, c.y], fo = isOut(c), to_ = !roomAt(to[0], to[1]);
        let p;
        if (fo && to_) p = op(from, to);
        else if (fo) p = [...op(from, DOOR.out).slice(0, -1), DOOR.out, DOOR.d, DOOR.in, ...route(DOOR.in, to)];
        else if (to_) p = [...route(from, DOOR.in), DOOR.d, DOOR.out, ...op(DOOR.out, to)];
        else p = route(from, to);
        c.path = p; c.mode = mode || "walk"; c.z = 0;
      };
      if (!this._cats || this._cats.length !== n) {
        // 2 voksne + 1 killing (lights.kittens = antal killinger, sidst i rækken)
        const cols = ["#d27a32", "#c46a26", "#de8a40", "#cf7633", "#b9632a", "#e08f4a"], kits = this.cfg.lights?.kittens ?? 1;
        this._cats = [...Array(n)].map((_, i) => { const s = spot(); return { x: s.p[0], y: s.p[1], z: 0, path: [], mode: "sit", until: t + rnd(1, 5), ang: rnd(0, 6.28), ph: rnd(0, 6), col: cols[i], kit: i >= n - kits }; });
        const ms = spot(); this._mouse = { x: ms.p[0], y: ms.p[1], vx: 0, vy: 0, ang: 0 };
      }
      const g2 = this.shadowRoot.getElementById("fscats2") || g;
      if (!this._catEls || !this._catEls[0]?.isConnected) {
        g.innerHTML = `<g id="fsmouse"><ellipse rx="3.2" ry="2" fill="#8d9192"/><circle cx="3" r="1.4" fill="#9a9e9f"/><circle cx="3.4" cy="-1.3" r=".8" fill="#c99"/><circle cx="3.4" cy="1.3" r=".8" fill="#c99"/><path d="M-3 0 q-3 2 -6 0" stroke="#7a7e80" stroke-width=".6" fill="none"/></g>`;
        this._catEls = this._cats.map((c, i) => { const w = document.createElementNS("http://www.w3.org/2000/svg", "g"); w.innerHTML = `<g class="body">${this._catSprite(c.col, i, c.kit)}</g><text class="zz" x="6" y="-10" font-size="9" font-weight="700" fill="#dfe6f2" style="display:none">z</text>`; g.appendChild(w); return w; });
      }
      const pr = G.pr, M = this._mouse;
      // legetøjsmus glider og bremser
      if (M.vx || M.vy) {
        M.x += M.vx * dt; M.y += M.vy * dt; const f = Math.max(0, 1 - dt * 2.2); M.vx *= f; M.vy *= f;
        const r = roomAt(M.x, M.y) || M.r;
        if (r) { M.r = r; if (M.x < r.x + 0.2 || M.x > r.x + r.w - 0.2) { M.vx = -M.vx; M.x = Math.max(r.x + 0.2, Math.min(r.x + r.w - 0.2, M.x)); } if (M.y < r.y + 0.2 || M.y > r.y + r.h - 0.2) { M.vy = -M.vy; M.y = Math.max(r.y + 0.2, Math.min(r.y + r.h - 0.2, M.y)); } }
        M.ang += dt * Math.hypot(M.vx, M.vy) * 3;
        if (Math.hypot(M.vx, M.vy) < 0.03) { M.vx = M.vy = 0; }
      }
      const decide = (c) => {
        const others = this._cats.filter((o) => o !== c), r = Math.random(), sleepy = G.night ? 0.45 : 0.22;
        const play = c.kit ? 0.45 : 0.2;
        if (r < sleepy && !c.kit || r < sleepy * 0.6) { const z = COZY[Math.floor(Math.random() * COZY.length)]; go(c, [z.x + rnd(-0.2, 0.2), z.y + rnd(-0.2, 0.2)]); c.next = { mode: "sleep", z: z.z }; return; }
        if (r < sleepy + play * 0.5) { go(c, [M.x, M.y], "stalk"); c.hunt = 2 + Math.floor(rnd(0, 4)); return; }
        if (others.length && r < sleepy + play) { // drille: snig hen til en anden og slås for sjov
          const o = others[Math.floor(Math.random() * others.length)];
          if (!isOut(o) && !isOut(c)) { go(c, [o.x - 0.25, o.y], "run"); c.tease = o; return; }
        }
        if (!c.kit && !G.night && !wet && r < sleepy + play + 0.2 && !isOut(c)) { go(c, outSpot()); c.outLeft = 2 + Math.floor(rnd(0, 3)); return; }
        if (isOut(c)) { if (c.outLeft > 0) { c.outLeft--; go(c, outSpot(), Math.random() < 0.25 ? "run" : "walk"); if (Math.random() < 0.35) c.next = { mode: "sit", dur: rnd(4, 10) }; } else { const s = spot(); go(c, s.p); } return; }
        const s = spot(Math.random() < 0.35 ? roomAt(c.x, c.y) : null); go(c, s.p);
      };
      this._cats.forEach((c, i) => {
        if (G.night && isOut(c) && !c.path.length) { const s = spot(); go(c, s.p); }
        if (c.mode === "walk" || c.mode === "run" || c.mode === "stalk") {
          if (c.mode === "stalk") c.path[c.path.length - 1] = [M.x, M.y];
          const tg = c.path[0];
          if (c.mode === "stalk" && Math.hypot(M.x - c.x, M.y - c.y) < 0.18) { // slå til musen
            const a = rnd(0, 6.28), v = rnd(1.4, 2.6); M.vx = Math.cos(a) * v; M.vy = Math.sin(a) * v; M.r = roomAt(M.x, M.y) || M.r;
            c.hunt = (c.hunt || 1) - 1; c.mode = "pounce"; c.until = t + rnd(0.6, 1.4); c.path = [];
          } else if (!tg) {
            if (c.tease && !c.tease.path.length && Math.hypot(c.tease.x - c.x, c.tease.y - c.y) < 0.6) { const o = c.tease; o.mode = c.mode = "tussle"; o.until = c.until = t + rnd(1.8, 3.2); o.z = 0; o.foe = c; c.foe = o; c.tease = null; }
            else if (c.next) { c.mode = c.next.mode; c.z = c.next.z || 0; c.until = t + (c.next.dur || (c.mode === "sleep" ? rnd(25, 70) : rnd(2, 6))); c.next = null; }
            else { c.tease = null; c.mode = "sit"; c.until = t + rnd(2, 7); }
          } else {
            const dx = tg[0] - c.x, dy = tg[1] - c.y, dist = Math.hypot(dx, dy);
            const near = c.mode === "stalk" && Math.hypot(M.x - c.x, M.y - c.y) < 0.9;
            const sp = (c.mode === "run" ? 2.0 : c.mode === "stalk" ? (near ? 2.6 : 0.4) : 0.65) * (c.kit ? 1.15 : 1);
            if (dist < 0.06) c.path.shift();
            else {
              const k = Math.min(1, (sp * dt) / dist);
              c.x += dx * k; c.y += dy * k;
              const a0 = pr.p(c.x, c.y), a1 = pr.p(c.x + dx, c.y + dy);
              const want = Math.atan2(a1[1] - a0[1], a1[0] - a0[0]);
              let da = want - c.ang; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
              c.ang += da * Math.min(1, dt * 9);
              c.ph += dt * (c.mode === "run" || near ? 16 : c.mode === "stalk" ? 4 : 7);
            }
          }
        } else if (t > c.until) {
          if (c.mode === "pounce" && c.hunt > 0 && !M.vx === false || c.mode === "pounce" && c.hunt > 0) { go(c, [M.x, M.y], "stalk"); }
          else if (c.mode === "tussle" && c.foe) { const o = c.foe; c.foe = o.foe = null; if (Math.random() < 0.5) { const s = spot(roomAt(o.x, o.y)); go(o, s.p, "run"); go(c, s.p, "run"); } else { o.mode = "sit"; o.until = t + rnd(1, 3); decide(c); } }
          else if (c.mode !== "tussle") decide(c);
        } else c.ph += dt * (c.mode === "sleep" ? 0.8 : c.mode === "tussle" ? 14 : 2);
        const el = this._catEls[i];
        if (!el) return;
        const up = (c.z || 0) > 0.05, par = up ? g2 : g;
        if (el.parentNode !== par) par.appendChild(el);
        const asleep = c.mode === "sleep", body = el.firstChild, zz = el.lastChild;
        if (el._m !== asleep) { el._m = asleep; body.querySelector(".walk").style.display = asleep ? "none" : ""; body.querySelector(".sleep").style.display = asleep ? "" : "none"; zz.style.display = asleep ? "" : "none"; }
        let ang = c.ang, sx = 1, sy = L3D.pitch, hop = 0;
        if (c.mode === "tussle" && c.foe) { const a0 = pr.p(c.x, c.y), a1 = pr.p(c.foe.x, c.foe.y); ang = Math.atan2(a1[1] - a0[1], a1[0] - a0[0]) + Math.sin(c.ph) * 0.5; hop = Math.abs(Math.sin(c.ph * 0.5)) * 3; }
        if (c.mode === "stalk") { sx = 1.08; sy = 0.7; }
        if (c.mode === "pounce") { sx = 1.15; hop = Math.max(0, Math.sin((c.until - t) * 4)) * 4; }
        const bob = asleep ? 1 + Math.sin(c.ph) * 0.03 : 1, sp = pr.p(c.x, c.y, c.z || 0), k = (pr.s / 27) * bob * (c.kit ? 0.62 : 1);
        el.setAttribute("transform", `translate(${sp[0].toFixed(1)},${(sp[1] - hop).toFixed(1)})`);
        body.setAttribute("transform", `rotate(${((ang * 180) / Math.PI).toFixed(1)}) scale(${(k * sx).toFixed(3)},${(k * sy).toFixed(3)})`);
        if (asleep) { const f = (t * 0.5 + i * 0.3) % 1; zz.setAttribute("transform", `translate(${(f * 6).toFixed(1)},${(-f * 12).toFixed(1)})`); zz.setAttribute("opacity", (1 - f).toFixed(2)); zz.textContent = f < 0.5 ? "z" : "Z"; }
        else {
          body.querySelector(".tail").setAttribute("transform", `rotate(${(Math.sin(c.ph) * (c.mode === "sit" ? 12 : c.mode === "stalk" ? 30 : 22)).toFixed(1)} -8.5 0)`);
          const st = c.mode === "walk" || c.mode === "run" || c.mode === "stalk" || c.mode === "tussle" ? Math.sin(c.ph * 1.3) * 1.6 : 0;
          body.querySelector(".lf").setAttribute("transform", `translate(${st.toFixed(2)},0)`);
          body.querySelector(".rf").setAttribute("transform", `translate(${(-st).toFixed(2)},0)`);
        }
      });
      const me = this.shadowRoot.getElementById("fsmouse");
      if (me) { const mp = pr.p(M.x, M.y), mk = pr.s / 27; me.setAttribute("transform", `translate(${mp[0].toFixed(1)},${mp[1].toFixed(1)}) rotate(${((M.ang * 180) / Math.PI).toFixed(0)}) scale(${mk.toFixed(3)},${(mk * L3D.pitch).toFixed(3)})`); }
    }
    _lightPlan(ids, rowOf, moodBtns, planRows, planForm) {
      const L = this.cfg.lights || {};
      const hs = this._house(), rooms = hs.rooms;
      const W = LW, H = LH;
      const pr = this._proj3d(W, H, this._lview), P = pr.p, s = pr.s, Z = s / pr.s0;
      const AMAP = Object.assign({ stue: "Opholdsstue", "tv stue": "Opholdsstue", køkken: "Alrum", entre: "Bryggers", alrum: "Alrum", soveværelse: "Soveværelse", badeværelse: "Bad 1", "drengenes badeværelse": "Bad 2", garage: "Garage", udestue: "Udestue", kontor: "Kontor", bryggers: "Bryggers", entré: "Bryggers", gang: "Gang" }, L.area_rooms || {});
      const areaOf = (id) => { const e = this._hass.entities?.[id]; const dev = e?.device_id && this._hass.devices?.[e.device_id]; const ar = e?.area_id || dev?.area_id; return (ar && this._hass.areas?.[ar]?.name) || ""; };
      const roomOf = (id) => { const a = areaOf(id); const n = AMAP[a.toLowerCase()] || a; return rooms.find((r) => !r.part && r.name.toLowerCase() === n.toLowerCase()); };
      const picking = this.ui.lScope === "pick" && !this.ui.lampEdit, picked = (id) => (picking ? !!this.ui.lPick?.has(id) : this.ui.lamp === id);
      const inRoom = (p) => rooms.find((r) => p[0] >= r.x && p[0] <= r.x + r.w && p[1] >= r.y && p[1] <= r.y + r.h);
      const saved = this._lampPos(), cfgPos = L.pos || {};
      // faste pladser efter navn (lights.pos_by_name) – vinder over HA-området
      const norm = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9æøå]+/g, " ");
      const namePos = {};
      ids.forEach((id) => {
        const k = Object.keys(L.pos_by_name || {}).find((n) => norm(this.s(id)?.attributes?.friendly_name).includes(norm(n)) || norm(id).includes(norm(n)));
        if (!k) return;
        namePos[id] = L.pos_by_name[k];
        // en ældre, gemt placering på skærmen ryddes én gang; flyttes lampen siden, gælder den nye
        try {
          const flag = "fs_light_named_" + id, val = namePos[id].join(",");
          if (localStorage.getItem(flag) !== val) {
            if (saved[id]) { delete saved[id]; localStorage.setItem("fs_light_pos", JSON.stringify(saved)); }
            localStorage.setItem(flag, val);
          }
        } catch (e) {}
      });
      const byRoom = {};
      ids.forEach((id) => { if (namePos[id]) return; const r = roomOf(id); if (r) (byRoom[r.name] = byRoom[r.name] || []).push(id); });
      const pos = {}, unplaced = [];
      ids.forEach((id) => {
        const p = saved[id] || cfgPos[id] || namePos[id];
        if (p) return void (pos[id] = p);
        const r = roomOf(id);
        if (!r) return void unplaced.push(id);
        const list = byRoom[r.name], i = list.indexOf(id), n = list.length;
        const cols = n > 3 ? Math.ceil(n / 2) : n, row = Math.floor(i / cols), rows = Math.ceil(n / cols), c = i % cols;
        pos[id] = [r.x + (r.w * (c + 1)) / (cols + 1), r.y + (r.h * (row + 1)) / (rows + 1)];
      });
      const bri = (id) => { const st = this.s(id); return st?.state === "on" ? Math.round(((st.attributes.brightness ?? 255) / 255) * 100) : 0; };
      const edit = !!this.ui.lampEdit;
      // Vejr og sol
      const wst = this.s(this.cfg.weather?.entity), cond = wst?.state || "";
      const sun = this.s(this.cfg.weather?.sun || "sun.sun");
      const night = sun ? sun.state === "below_horizon" : new Date().getHours() < 7 || new Date().getHours() > 17;
      const az = +(sun?.attributes?.azimuth ?? 180) + (+L.north_deg || 0), el = +(sun?.attributes?.elevation ?? (night ? -15 : 20));
      const sdx = Math.sin((az * Math.PI) / 180), sdy = -Math.cos((az * Math.PI) / 180);
      const wind = +(wst?.attributes?.wind_speed ?? 3), sky = SCENE.light(cond, el);
      const lit = {};
      ids.forEach((id) => { if (pos[id] && this.v(id) === "on") { const r = inRoom(pos[id]); if (r) lit[r.name] = Math.max(lit[r.name] || 0, bri(id)); } });
      const anyLit = Object.keys(lit).length;
      const dark = Math.max(1 - sky.day, sky.clear ? 0 : 0.22);
      const mix = (a, b, t) => { const A = a.match(/\w\w/g).map((x) => parseInt(x, 16)), B = b.match(/\w\w/g).map((x) => parseInt(x, 16)); return "#" + A.map((x, i) => Math.round(x + (B[i] - x) * t).toString(16).padStart(2, "0")).join(""); };
      const pts = (arr) => arr.map((q) => q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" ");
      // farver: mørkt, teal-tonet (som eksempel 2) men med detaljer (eksempel 1)
      const C = {
        ground: mix("#1d2a29", "#0c1214", dark), grass: mix("#22302a", "#0e1513", dark),
        wood: mix("#6d7774", "#1b2224", dark), ltile: mix("#959b97", "#22292a", dark), tile: mix("#5b666c", "#171c20", dark), conc: mix("#565d5f", "#151a1c", dark), glass: mix("#5a6765", "#161d1e", dark),
        wallTop: mix("#f1f2ee", "#5d6a6a", dark), wallS: mix(sky.sun > 0.3 ? "#b3bab6" : "#9aa5a2", "#2c3637", dark), wallE: mix("#a7b1ae", "#38443f", dark),
        brickS: mix(sky.sun > 0.3 ? "#d3c6b2" : "#b0a697", "#3a3a38", dark), brickE: mix("#a89d8d", "#33342f", dark), // facadens lyse mursten
        furn: mix("#7f8e8c", "#3a4646", dark), furnTop: mix("#9fadab", "#4a5757", dark),
      };
      const floorCol = (r) => (r.floor === "ltile" ? C.ltile : r.floor === "tile" ? C.tile : r.floor === "conc" ? C.conc : r.floor === "glass" ? C.glass : C.wood);
      // --- gulve
      let defs = "", floors = "", glows = "", tints = "";
      rooms.forEach((r, i) => {
        const poly = [P(r.x, r.y), P(r.x + r.w, r.y), P(r.x + r.w, r.y + r.h), P(r.x, r.y + r.h)];
        defs += `<clipPath id="rc${i}"><polygon points="${pts(poly)}"/></clipPath>`;
        const selR = this.ui.lroom === r.name && !this.ui.lamp;
        floors += `<polygon points="${pts(poly)}" fill="${floorCol(r)}" ${r.floor === "tile" || r.floor === "ltile" || !r.floor ? `style="fill:url(#${r.floor === "tile" ? "tileP" : r.floor === "ltile" ? "ltileP" : "woodP"})"` : ""} data-a="lplan" data-v="${esc(r.name)}"/>`;
        if (r.floor === "tile" || !r.floor) floors += `<polygon points="${pts(poly)}" fill="${floorCol(r)}" opacity=".0" data-a="lplan" data-v="${esc(r.name)}"/>`;
        const lv = lit[r.name];
        if (lv) tints += `<polygon points="${pts(poly)}" fill="#ffcf85" opacity="${(0.08 + lv / 600).toFixed(3)}" pointer-events="none"/>`;
        else if (night) tints += `<polygon points="${pts(poly)}" fill="#05080a" opacity=".35" pointer-events="none"/>`;
        if (selR) tints += `<polygon points="${pts(poly)}" fill="none" stroke="#8fb3ad" stroke-width="2.5" pointer-events="none"/>`;
      });
      for (const id of ids) {
        if (!pos[id] || this.v(id) !== "on") continue;
        const r = inRoom(pos[id]); const ri = rooms.indexOf(r); const b = bri(id);
        const c = P(pos[id][0], pos[id][1]), rad = (2.2 + b / 30) * s;
        glows += `<g clip-path="${ri >= 0 ? `url(#rc${ri})` : ""}" pointer-events="none"><ellipse cx="${c[0]}" cy="${c[1]}" rx="${rad}" ry="${rad * pr.P}" fill="url(#lglow)" opacity="${(0.45 + b / 180).toFixed(2)}"/></g>`;
      }
      // --- prismer (vægge og møbler), malet bagfra og frem
      const prisms = [];
      const box = (x0, y0, x1, y1, z0, z1, top, side, side2, extra = "") => {
        const lx = x1 - x0, ly = y1 - y0, n = Math.max(1, Math.ceil(Math.max(lx, ly) / 0.9));
        for (let k = 0; k < n; k++) {
          const ov = k < n - 1 ? 0.04 : 0, a0 = lx >= ly ? x0 + (lx * k) / n : x0, a1 = lx >= ly ? x0 + (lx * (k + 1)) / n + ov : x1;
          const b0 = lx >= ly ? y0 : y0 + (ly * k) / n, b1 = lx >= ly ? y1 : y0 + (ly * (k + 1)) / n + ov;
          const c = P((a0 + a1) / 2, (b0 + b1) / 2, 0);
          let svg = "";
          const face = (q, f) => (svg += `<polygon points="${pts(q)}" fill="${f}" stroke="${f.startsWith("rgba") ? "none" : f}" stroke-width=".5" stroke-linejoin="round" ${extra}/>`);
          // synlige sider: syd (+y) og øst/vest alt efter yaw
          const lastY = lx >= ly || k === n - 1, lastX = lx < ly || k === n - 1, firstX = lx < ly || k === 0;
          if (pr.cs > 0 && lastY) face([P(a0, b1, z0), P(a1, b1, z0), P(a1, b1, z1), P(a0, b1, z1)], side);
          if (pr.sn > 0) { if (lastX) face([P(a1, b0, z0), P(a1, b1, z0), P(a1, b1, z1), P(a1, b0, z1)], side2); }
          else if (firstX) face([P(a0, b0, z0), P(a0, b1, z0), P(a0, b1, z1), P(a0, b0, z1)], side2);
          face([P(a0, b0, z1), P(a1, b0, z1), P(a1, b1, z1), P(a0, b1, z1)], top);
          prisms.push({ d: c[2] + z0 * 0.001, svg });
        }
      };
      const WH = L3D.wall, gate = this._port();
      for (const w of hs.walls) {
        const t = w.t / 2, [x0, y0, x1, y1] = w.h != null ? [w.a, w.h - t, w.b, w.h + t] : [w.v - t, w.a, w.v + t, w.b];
        if (w.k === "win" || w.k === "hwin") {
          const sill = w.k === "hwin" ? 0.95 : 0.06;
          box(x0, y0, x1, y1, 0, sill, C.wallTop, C.wallS, C.wallE);
          box(x0, y0, x1, y1, sill, WH, "rgba(171,214,223,.22)", "rgba(171,214,223,.30)", "rgba(171,214,223,.22)", "");
        } else if (w.k === "glass") {
          box(x0, y0, x1, y1, 0, 0.5, mix("#8a6f5c", "#3a3029", dark), mix("#6b5546", "#2b231e", dark), mix("#7a6252", "#30271f", dark));
          box(x0, y0, x1, y1, 0.5, WH, "rgba(171,214,223,.18)", "rgba(171,214,223,.26)", "rgba(171,214,223,.2)");
        } else if (w.k === "port") {
          const up = gate && ["open", "opening", "closing"].includes(gate.state); // åben port: kun karmen foroven står tilbage
          box(x0, y0, x1, y1, up ? WH - 0.14 : 0, WH, up ? "#c9b866" : mix("#6f7c7b", "#2a3333", dark), mix("#56615f", "#222a2a", dark), mix("#647170", "#263030", dark));
        } else { const outS = w.h != null && w.t > 0.2 && !inRoom([(w.a + w.b) / 2, w.h + 0.3]), outE = w.v != null && w.t > 0.2 && !inRoom([w.v + 0.3, (w.a + w.b) / 2]); box(x0, y0, x1, y1, 0, WH, C.wallTop, outS ? C.brickS : C.wallS, outE || w.v == null && Math.abs(w.b - hs.w) < 0.3 ? C.brickE : C.wallE); }
      }
      const extrude = (poly, z0, z1, top, side) => {
        const cx = poly.reduce((a, q) => a + q[0], 0) / poly.length, cy = poly.reduce((a, q) => a + q[1], 0) / poly.length;
        let svg = "";
        poly.forEach((a, i) => {
          const b = poly[(i + 1) % poly.length], mx = (a[0] + b[0]) / 2 - cx, my = (a[1] + b[1]) / 2 - cy;
          let nx = b[1] - a[1], ny = -(b[0] - a[0]);
          if (nx * mx + ny * my < 0) { nx = -nx; ny = -ny; }
          const len = Math.hypot(nx, ny) || 1, vis = (nx / len) * pr.sn + (ny / len) * pr.cs;
          if (vis > 0.01) svg += `<polygon points="${pts([P(a[0], a[1], z0), P(b[0], b[1], z0), P(b[0], b[1], z1), P(a[0], a[1], z1)])}" fill="${mix(side, "#000000", 0.25 - vis * 0.2)}"/>`;
        });
        svg += `<polygon points="${pts(poly.map((q) => P(q[0], q[1], z1)))}" fill="${top}"/>`;
        return { d: P(cx, cy)[2] + z0 * 0.001, svg };
      };
      for (const f of hs.furniture) {
        if (f.shape === "boat") {
          const hull = mix(f.c, "#101416", dark * 0.7), z0 = f.z || 0, z1 = z0 + f.h;
          const b = extrude(f.pts, z0, z1, hull, mix(hull, "#2a3b44", 0.25));
          // åben aluminiumsjolle: indvendig bund, 3 tofter, grøn stribe, Mercury 40 hk (sort kappe) på agterspejlet
          const inner = [[1.35, 1.35], [1.8, 0.92], [2.55, 0.68], [5.2, 0.68], [5.2, 2.02], [2.55, 2.02], [1.8, 1.78]];
          b.svg += `<polygon points="${pts(inner.map((q) => P(q[0], q[1], z1)))}" fill="${mix("#7d8789", "#15191a", dark * 0.7)}"/>`;
          b.svg += `<polyline points="${pts([[1.55, 1.92], [2.45, 2.2], [5.35, 2.2]].map((q) => P(q[0], q[1], z0 + f.h * 0.62)))}" fill="none" stroke="${mix("#4f6b5a", "#121614", dark * 0.7)}" stroke-width="${(pr.s * 0.07).toFixed(1)}"/>`;
          for (const tx of [2.2, 3.55, 4.85]) b.svg += extrude([[tx, 0.68], [tx + 0.3, 0.68], [tx + 0.3, 2.02], [tx, 2.02]], z1 - 0.06, z1 + 0.02, mix("#d6dcdd", "#202526", dark * 0.7), mix("#9aa3a5", "#191d1e", dark * 0.7)).svg;
          const cowl = mix("#17191a", "#050606", dark * 0.5);
          b.svg += extrude([[5.35, 1.27], [5.5, 1.27], [5.5, 1.43], [5.35, 1.43]], 0.25, z1, mix("#2a2d2e", "#080909", dark * 0.5), cowl).svg; // skaft
          b.svg += extrude([[5.42, 1.1], [5.9, 1.12], [6.02, 1.35], [5.9, 1.58], [5.42, 1.6]], z1 + 0.05, z1 + 0.55, mix("#26292a", "#070808", dark * 0.5), cowl).svg; // kappe
          const lp = P(5.72, 1.35, z1 + 0.56);
          b.svg += `<text x="${lp[0].toFixed(1)}" y="${(lp[1] + 2).toFixed(1)}" text-anchor="middle" font-size="${Math.max(4, pr.s * 0.13).toFixed(1)}" font-weight="800" fill="#e8ecec" opacity="${(1 - dark * 0.5).toFixed(2)}" transform="rotate(${(-Math.atan2(pr.sn, pr.cs) * 180 / Math.PI).toFixed(1)} ${lp[0].toFixed(1)} ${lp[1].toFixed(1)})" letter-spacing=".3">MERCURY</text>`;
          b.svg += extrude([[5.0, 1.32], [5.42, 1.32], [5.42, 1.38], [5.0, 1.38]], z1 + 0.25, z1 + 0.3, "#3a3d3e", "#2a2d2e").svg; // rorpind
          b.d += 1.5; // over traileren
          prisms.push(b);
          continue;
        }
        if (f.c && f.c.startsWith("rgba")) { box(f.x, f.y, f.x + f.w, f.y + f.d, f.z || 0, (f.z || 0) + f.h, f.c, f.c, f.c); continue; }
        const top = f.c ? mix(f.c, "#101416", dark * 0.7) : C.furnTop, side = mix(top, "#000000", 0.32), side2 = mix(top, "#000000", 0.2);
        box(f.x, f.y, f.x + f.w, f.y + f.d, f.z || 0, (f.z || 0) + f.h, top, side, side2);
      }
      prisms.sort((a, b) => a.d - b.d);
      // --- sollys ind gennem vinduerne og lys ud gennem dem om aftenen
      let sunIn = "", spill = "";
      const glints = [];
      for (const w of hs.walls) {
        if (!/win|glass/.test(w.k)) continue;
        const h = w.h != null, m = (w.a + w.b) / 2, c = h ? w.h : w.v, inA = h ? inRoom([m, c - 0.3]) : inRoom([c - 0.3, m]), inB = h ? inRoom([m, c + 0.3]) : inRoom([c + 0.3, m]);
        const out = inA && !inB ? 1 : inB && !inA ? -1 : 0, r = out > 0 ? inA : inB;
        if (!r || (!out && w.k !== "glass")) continue;
        const face = out * (h ? sdy : sdx), A = h ? [w.a, c] : [c, w.a], B = h ? [w.b, c] : [c, w.b];
        if (sky.sun > 0.02 && face > 0.12) {
          const k = Math.min(2.4, 1 / Math.tan((Math.max(el, 8) * Math.PI) / 180)), z0 = (w.k === "hwin" ? 0.95 : 0.1) * k, z1 = 1.9 * k, q = (p, z) => P(p[0] - sdx * z, p[1] - sdy * z);
          sunIn += `<g clip-path="url(#rc${rooms.indexOf(r)})"><polygon points="${pts([q(A, z0), q(B, z0), q(B, z1), q(A, z1)])}" fill="#ffe2a6" opacity="${(0.34 * sky.sun * Math.min(1, face + 0.3) * (w.k === "glass" ? 0.6 : 1)).toFixed(2)}"/></g>`;
          glints.push(h ? [m, c, WH * 0.8] : [c, m, WH * 0.8]);
        }
        const lv = lit[r.name];
        if (lv && out && dark > 0.45) { const e = 2.6, sp = 0.5, q = h ? [[w.a, c], [w.b, c], [w.b + sp, c + out * e], [w.a - sp, c + out * e]] : [[c, w.a], [c, w.b], [c + out * e, w.b + sp], [c + out * e, w.a - sp]]; const a = P(m, c), g0 = h ? P(m, c) : P(c, m), g1 = h ? P(m, c + out * e) : P(c + out * e, m), gid = "sp" + glints.length + "_" + Math.round(m * 10) + (h ? "h" : "v") + Math.round(c * 10); defs += `<linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="${g0[0].toFixed(1)}" y1="${g0[1].toFixed(1)}" x2="${g1[0].toFixed(1)}" y2="${g1[1].toFixed(1)}"><stop offset="0" stop-color="#ffd48a" stop-opacity="${(0.55 * dark * (0.4 + lv / 160)).toFixed(2)}"/><stop offset="1" stop-color="#ffc870" stop-opacity="0"/></linearGradient>`; spill += `<polygon points="${pts(q.map((p) => P(p[0], p[1])))}" fill="url(#${gid})"/>`; }
      }
      const mower = Object.keys(this._hass.states).find((e) => e.startsWith("lawn_mower."));
      this._scGeo = { pr, W, H, hs, s0: pr.s0, real: hs === HOUSE3D, cond, el, az, sd: [sdx, sdy], night, wind, bearing: wst?.attributes?.wind_bearing, cover: wst?.attributes?.cloud_coverage, mo: new Date().getMonth(), tesla: !/^(not_home|away)$/.test(this.v(this.ce("location")) || ""), mowing: !!mower && this.v(mower) === "mowing", glints, lit, dark, sky };
      // --- lamper
      const BULB = `<path d="M-3 6h6M-2 8.6h4M0-9a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 0-9z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
      let lamps = "";
      for (const id of ids) {
        if (!pos[id]) continue;
        const c = P(pos[id][0], pos[id][1], 0.25), b = bri(id), on = this.v(id) === "on", un = this.v(id) === "unavailable", sel = picked(id), hs = this._lightHs(id);
        const f = P(pos[id][0], pos[id][1], 0);
        lamps += `<line x1="${f[0]}" y1="${f[1]}" x2="${c[0]}" y2="${c[1]}" stroke="${on ? "#ffe3a0" : "#8fa3a0"}" stroke-width="1" stroke-dasharray="2 3" opacity=".5" pointer-events="none"/>
          <g data-a="lamp" data-e="${esc(id)}" transform="translate(${c[0].toFixed(1)},${c[1].toFixed(1)})" style="cursor:pointer;pointer-events:auto;color:${on ? "#2a2410" : un ? "#5a5a5f" : "#dfe6e4"}">
          <circle r="24" fill="transparent"/>
          ${on ? `<circle r="22" fill="url(#lglow)" opacity=".9"/>` : ""}
          <circle r="16" fill="${hs ? hsCss(...hs) : on ? "#f1d98a" : "rgba(28,36,37,.75)"}" stroke="${sel ? "#8fb3ad" : on ? "#fff3c4" : "rgba(223,230,228,.55)"}" stroke-width="${sel ? 3 : 1.4}"/>${sel && picking ? `<circle r="20.5" fill="none" stroke="#fff" stroke-width="2.5"/>` : ""}${this._isApLed(id) ? DIODE : BULB}
          ${on ? `<text y="31" text-anchor="middle" fill="#ffe9b0" stroke="#1a1c16" stroke-opacity=".6" stroke-width="2.4" paint-order="stroke" stroke-linejoin="round" font-size="10.5" font-weight="700" pointer-events="none">${b} %</text>` : un ? `<text y="31" text-anchor="middle" fill="#6b6b70" font-size="9.5" pointer-events="none">offline</text>` : ""}</g>`;
      }
      const gw = gate && hs.openings.find((o) => o.k === "port");
      if (gw) {
        const m = (gw.a + gw.b) / 2, c = gw.v != null ? P(gw.v, m, WH) : P(m, gw.h, WH);
        const x = Math.max(34, c[0]), g = gate.color;
        if (c[0] > -20 && c[0] < W + 20 && c[1] > -20 && c[1] < H + 20) lamps += `<g ${edit ? "" : 'data-a="port"'} role="button" aria-label="Garageport: ${gate.text}" transform="translate(${x.toFixed(1)},${c[1].toFixed(1)})" style="cursor:pointer;pointer-events:${edit ? "none" : "auto"};color:${g}">
          <circle r="28" fill="transparent"/><rect x="-20" y="-20" width="40" height="40" rx="12" fill="rgba(18,26,28,.88)" stroke="${g}" stroke-width="2"/>
          <g transform="translate(-13,-13)">${aIcon(gate.icon, 26)}</g>
          <text y="34" text-anchor="middle" fill="${g}" stroke="#10191b" stroke-opacity=".7" stroke-width="2.6" paint-order="stroke" stroke-linejoin="round" font-size="11.5" font-weight="700">${gate.text}</text></g>`;
      }
      // rumnavne
      const RN = L.room_names || {};
      // Egne navne på flere ord deles over to linjer ved det mellemrum, der giver de mest lige lange linjer
      const lines2 = (t) => { const w = t.trim().split(/\s+/); if (w.length < 2) return [t]; const cut = w.map((_, i) => [w.slice(0, i).join(" "), w.slice(i).join(" ")]).slice(1); return cut.sort((a, b) => Math.max(a[0].length, a[1].length) - Math.max(b[0].length, b[1].length))[0]; };
      const labels = rooms.filter((r) => !r.part && !r.nolabel).map((r) => { const c = P(r.x + r.w / 2, r.y + Math.min(0.75, r.h * 0.25), 0); const nm = String(RN[r.name] || r.name).toUpperCase(), nl = RN[r.name] ? lines2(nm) : [nm], len = Math.max(...nl.map((t) => t.length)); const fs = Math.max(6, Math.min((r.w * s < 70 ? 8 : 10) * Math.min(1.5, Math.sqrt(Z)), (r.w * s * 0.92) / (len * 0.78))), x = c[0].toFixed(1); return `<text x="${x}" y="${(c[1] + 4 - (nl.length - 1) * fs * 0.58).toFixed(1)}" text-anchor="middle" fill="${lit[r.name] ? "#fff1cc" : "rgba(240,244,243,.86)"}" stroke="#10191b" stroke-opacity=".5" stroke-width="2.2" paint-order="stroke" stroke-linejoin="round" font-size="${fs.toFixed(1)}" font-weight="600" letter-spacing="${fs < 8 ? 0.6 : 1.3}" pointer-events="none">${nl.length > 1 ? nl.map((t, i) => `<tspan x="${x}" dy="${i ? (fs * 1.16).toFixed(1) : 0}">${esc(t)}</tspan>`).join("") : esc(nm)}</text>`; }).join("");
      this._catEls = null; this._catGeo = { pr, night, cond, rooms: rooms.filter((r) => !/garage|depot/i.test(r.name)), doors: hs.doorsGraph || (hs.doorsGraph = this._doorGraph(hs)) };
      const on = ids.filter((id) => this.v(id) === "on").length;
      const unpl = unplaced.length ? `<div class="row" style="gap:6px;flex-wrap:wrap;position:absolute;left:16px;bottom:12px;align-items:center"><span class="muted" style="font-size:12px">Ikke placeret:</span>${unplaced.map((id) => `<button type="button" data-a="lamp" data-e="${esc(id)}" class="pill" style="cursor:pointer;${picked(id) ? "box-shadow:0 0 0 2px #8fb3ad;color:#fff" : ""}">${this._isApLed(id) ? `<svg width="16" height="16" viewBox="-12 -12 24 24" style="vertical-align:-3px">${DIODE}</svg>` : "💡"} ${esc(this.s(id).attributes.friendly_name || id)}</button>`).join("")}</div>` : "";
      const floorM = `matrix(${[pr.cs * Z, pr.sn * pr.P * Z, -pr.sn * Z, pr.cs * pr.P * Z, ...P(0, 0).slice(0, 2)].map((v) => v.toFixed(4)).join(" ")})`; // gulvenes fuger følger væggene
      const zb = "width:auto;height:46px;border-radius:14px;background:rgba(18,26,28,.82);border:1px solid rgba(223,230,228,.22);color:#eef2f1;font-weight:600";
      this._lampRoom = Object.fromEntries(ids.map((id) => [id, pos[id] && inRoom(pos[id])?.name])); // til valg af et helt rum
      // Højre panel
      let side = "";
      const lid = this.ui.lamp && this.s(this.ui.lamp) ? this.ui.lamp : null;
      if (lid) {
        const st = this.s(lid), b = bri(lid), lon = st.state === "on";
        side = `<div class="between"><span class="lbl">${esc(inRoom(pos[lid] || [-9, -9])?.name || areaOf(lid) || "Lampe")}</span><button type="button" data-a="lamp_x" class="muted" style="font-size:20px">×</button></div>
          <div style="font-size:19px;font-weight:700;margin-top:2px" class="ellipsis">${esc(st.attributes.friendly_name || lid)}</div>
          <div style="display:flex;justify-content:center;margin:14px 0 6px"><button type="button" data-a="toggle" data-e="${esc(lid)}" style="width:118px;height:118px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:${lon ? "radial-gradient(circle,#2b3d39 55%,#45605a 56%,#45605a 60%,transparent 61%),radial-gradient(circle,rgba(241,217,138,.55),transparent 70%)" : "radial-gradient(circle,#1b2523 55%,#3a3a3f 56%,#3a3a3f 60%,transparent 61%)"};color:${lon ? "#f1d98a" : "#8e8e93"}"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v8"/><path d="M6.3 6.6a8 8 0 1 0 11.4 0"/></svg></button></div>
          <div class="muted" style="text-align:center;font-size:13px">${lon ? `Tændt · ${b} %` : st.state === "unavailable" ? "Ikke forbundet" : "Slukket"}</div>
          ${this._lightCtl([lid])}
          ${edit ? `<div class="muted" style="font-size:12.5px;margin-top:12px">Tryk på gulvet, hvor lampen sidder.</div>` : ""}`;
      } else if (this.ui.lroom) {
        const list = ids.filter((id) => pos[id] && inRoom(pos[id])?.name === this.ui.lroom);
        const litN = list.filter((id) => this.v(id) === "on");
        side = `<div class="between"><span class="lbl">Rum</span><button type="button" data-a="lamp_x" class="muted" style="font-size:20px">×</button></div>
          <div style="font-size:19px;font-weight:700;margin-top:2px">${esc(this.ui.lroom)}</div>
          <div class="muted" style="font-size:12.5px">${litN.length} af ${list.length} lys tændt</div>
          ${list.length ? `${this._lightPower(list)}${this._lightCtl(list)}<div style="height:12px"></div>${list.map(rowOf).join("")}` : `<div class="muted" style="font-size:13px;margin-top:10px">Ingen lamper i rummet endnu.</div>`}`;
      } else side = this._lightAll(ids);
      return `
        <div class="card" style="left:0;top:0;width:916px;height:648px;padding:0;overflow:hidden;background:var(--cardbg)">
          <div class="between" style="position:absolute;left:18px;right:18px;top:14px;z-index:2"><span class="lbl" data-katte>Lys i huset${edit ? ` <span style="text-transform:none;letter-spacing:0;color:#c9b866">· vælg en lampe, og tryk hvor den sidder</span>` : ""}</span>
            <span class="row" style="gap:6px">${wst ? `<span class="row muted" style="gap:4px;font-size:12.5px;margin-right:6px">${wIcon(cond, 20, night)} ${nf(wst.attributes.temperature, 0)}° ${esc(COND[cond] || cond)}</span>` : ""}${edit && Object.keys(saved).length ? `<button type="button" data-a="lamp_reset" class="pill" style="cursor:pointer">Nulstil placering</button>` : ""}<button type="button" data-a="lamp_edit" class="pill ${edit ? "accent" : ""}" style="cursor:pointer;border:0">${edit ? "✓ Færdig" : "✥ Flyt lamper"}</button></span></div>
          <div id="fsview" style="position:absolute;left:16px;top:46px;width:${W}px;height:${H}px;overflow:hidden;border-radius:14px;touch-action:none;user-select:none;-webkit-user-select:none"><div id="fsworld" style="position:absolute;inset:0;transform-origin:0 0"><i id="fsenv"></i><i id="fsmid"></i>
          <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="position:absolute;left:0;top:0">
            <defs>${defs}<radialGradient id="lglow"><stop offset="0" stop-color="#fff0c0" stop-opacity=".95"/><stop offset=".35" stop-color="#f1d98a" stop-opacity=".45"/><stop offset="1" stop-color="#f1d98a" stop-opacity="0"/></radialGradient>
              <pattern id="woodP" width="40" height="7" patternUnits="userSpaceOnUse" patternTransform="${floorM}"><rect width="40" height="7" fill="${C.wood}"/><path d="M0 6.5H40M22 0v7" stroke="#000" stroke-opacity=".18" stroke-width=".8"/></pattern>
              <pattern id="tileP" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="${floorM}"><rect width="12" height="12" fill="${C.tile}"/><path d="M0 11.5H12M11.5 0V12" stroke="#000" stroke-opacity=".22" stroke-width=".8"/></pattern>
              <pattern id="ltileP" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="${floorM}"><rect width="22" height="22" fill="${C.ltile}"/><path d="M0 21.5H22M21.5 0V22" stroke="#000" stroke-opacity=".16" stroke-width=".8"/></pattern></defs>
            <g pointer-events="none">${spill}</g>
            <g data-pr="1">${floors}</g><g pointer-events="none">${sunIn}</g>${tints}${glows}
            <g id="fscats" pointer-events="none"></g>
            <g pointer-events="none">${prisms.map((x) => x.svg).join("")}</g><g id="fscats2" pointer-events="none"></g>
            ${labels}</svg><i id="fscat"></i><i id="fswx"></i>
          <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="position:absolute;left:0;top:0;pointer-events:none">${lamps}</svg></div></div>
          <div style="position:absolute;right:28px;bottom:28px;display:flex;gap:8px;z-index:2">${this._lview ? `<button type="button" data-a="lzoom" data-v="all" class="btn" style="${zb};padding:0 16px;font-size:13.5px">⌂ Hele huset</button>` : ""}<button type="button" data-a="lzoom" data-v="out" aria-label="Zoom ud" class="btn" style="${zb};width:46px;font-size:22px;${this._lview ? "" : "opacity:.45"}">−</button><button type="button" data-a="lzoom" data-v="in" aria-label="Zoom ind" class="btn" style="${zb};width:46px;font-size:22px">+</button></div>
          ${unpl}
          ${!ids.length ? `<div class="muted" style="position:absolute;left:18px;bottom:14px">Ingen lys fundet endnu. WiZ og Philips Hue dukker op her, når de er tilføjet i Home Assistant.</div>` : ""}</div>
        <div class="card" id="lside" style="left:925px;top:0;width:323px;height:648px;overflow:auto">
          <div class="between"><span class="lbl">Stemninger</span><span class="muted" style="font-size:12.5px">${on}/${ids.length} tændt${on ? ` · <button data-a="lights_off" style="color:#e0a9ae;font-size:12.5px">⏻ Sluk alt</button>` : ""}</span></div>
          <div class="row" style="gap:3px;flex-wrap:wrap;align-items:flex-start;margin-top:6px">${moodBtns}</div>
          <div style="border-top:1px solid #2c2c30;margin:10px 0 6px;padding-top:10px">${side}</div>
          <button type="button" data-a="lplans" class="between" style="width:100%;height:34px"><span class="lbl">Planlæg</span><span class="muted" style="font-size:12.5px">${this._wizPlans().length || "Ingen"} ${this._wizPlans().length === 1 ? "plan" : "planer"} ${this.ui.lPlans ? "▴" : "▾"}</span></button>
          ${this.ui.lPlans ? planRows + planForm : ""}</div>`;
    }
    _doorGraph(hs) {
      const roomAt = (x, y) => hs.rooms.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
      const out = [];
      for (const o of hs.openings) {
        if (o.k !== "door" && o.k !== "open") continue;
        const m = (o.a + o.b) / 2;
        const [pa, pb, p] = o.h != null ? [[m, o.h - 0.45], [m, o.h + 0.45], [m, o.h]] : [[o.v - 0.45, m], [o.v + 0.45, m], [o.v, m]];
        const a = roomAt(...pa)?.name, b = roomAt(...pb)?.name;
        if (a && b && a !== b) out.push({ a, b, pa, pb, p });
      }
      return out;
    }

    vShopping() {
      const items = this.data.todo;
      const open = items.filter((i) => i.status !== "completed");
      const done = items.filter((i) => i.status === "completed");
      const cats = Object.keys(CATALOG);
      const cat = this.ui.cat || cats[0];
      const onList = new Map(open.map((i) => [baseName(i.summary).toLowerCase(), qtyOf(i)]));
      const col = (c) => CAT_META[c]?.[0] || "#8fb3ad";
      const tile = (n) => {
        const q = onList.get(n.toLowerCase()), on = !!q, c = col(cat);
        return `<button type="button" data-a="todo_add" data-v="${esc(n)}" style="display:flex;align-items:center;gap:6px;padding:6px 11px 6px 8px;border-radius:10px;font-size:13px;font-weight:500;background:${on ? c + "40" : c + "1f"};border:1px solid ${on ? c : c + "55"}"><span style="font-size:17px;line-height:1">${itemIcon(n, cat)}</span>${esc(n)}${on ? ` <span style="min-width:20px;height:20px;border-radius:10px;background:${c};color:#111;font-size:11.5px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;padding:0 5px">${q}</span>` : ""}</button>`;
      };
      const row = (it) => {
        const nm = baseName(it.summary), q = qtyOf(it), c = col(itemCat(nm)), done = it.status === "completed";
        const sb = "width:32px;height:32px;border-radius:16px;background:var(--card2);display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:600;flex:none";
        return `<div class="row sep" style="gap:8px;padding:7px 0;${done ? "opacity:.45" : ""}">
            <button type="button" data-a="todo_toggle" data-v="${esc(it.uid)}" class="row" style="gap:10px;flex:1;min-width:0;text-align:left;${done ? "text-decoration:line-through" : ""}">
              <span style="width:24px;height:24px;border-radius:7px;border:2px solid ${c};display:flex;align-items:center;justify-content:center;color:${c};flex:none">${done ? I.check(14) : ""}</span>
              <span style="font-size:19px;line-height:1">${itemIcon(nm, itemCat(nm))}</span><span class="ellipsis">${esc(nm)}</span></button>
            ${done ? "" : `<button type="button" data-a="todo_qty" data-v="${esc(it.uid)}" data-e="-1" style="${sb}">−</button><span style="min-width:22px;text-align:center;font-weight:700">${q}</span><button type="button" data-a="todo_qty" data-v="${esc(it.uid)}" data-e="1" style="${sb}">+</button>`}
            <button type="button" data-a="todo_del" data-v="${esc(it.uid)}" style="${sb};background:none;color:#b9737b" title="Slet">×</button></div>`;
      };
      return `<div class="overlay"><form class="dialog" data-f="todo" style="width:980px;height:600px;display:grid;grid-template-columns:1fr 330px;gap:22px;padding:20px">
        <div style="display:flex;flex-direction:column;min-height:0">
          <div class="between"><h3 style="margin:0">Find varer</h3><span class="muted" style="font-size:12.5px">${catItems.length} almindelige dagligvarer</span></div>
          <div class="row" style="gap:8px;margin-top:10px;position:relative"><input name="item" autocomplete="off" placeholder="Skriv fx mæl, rug, kaffe …" style="margin:0">
            ${this.cfg.netto?.api ? `<button type="button" data-a="suggest" class="btn" style="width:auto;padding:0 14px;white-space:nowrap">Søg Salling</button>` : ""}
            <button type="submit" class="btn primary" style="width:60px">${I.plus(16)}</button></div>
          <div id="catsugg" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;min-height:0"></div>
          ${this.vSugg()}
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:12px">${cats
            .map((c) => `<button type="button" data-a="cat" data-v="${esc(c)}" class="pill" style="cursor:pointer;font-size:12.5px;padding:5px 11px;background:${c === cat ? col(c) : col(c) + "26"};color:${c === cat ? "#111" : "#e6e6e9"};border:1px solid ${col(c)}88">${CAT_META[c]?.[1] || ""} ${esc(c)}</button>`)
            .join("")}</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:12px;overflow:auto;align-content:flex-start;flex:1">${CATALOG[cat]
            .split("|")
            .map(tile)
            .join("")}</div>
        </div>
        <div style="display:flex;flex-direction:column;min-height:0;border-left:1px solid #2c2c30;padding-left:20px">
          <div class="between"><h3 style="margin:0">Indkøbsliste</h3><button type="button" data-a="close" class="muted" style="font-size:22px">×</button></div>
          <div class="between" style="margin-top:2px"><span class="muted" style="font-size:12.5px">${open.length} varer${done.length ? ` · ${done.length} i kurven` : ""}</span>${done.length ? `<button type="button" data-a="todo_clear" style="font-size:12.5px;color:#b9737b;font-weight:600">Ryd afkrydsede</button>` : ""}</div>
          <div style="margin-top:6px;overflow:auto;flex:1">${items.length ? [...open, ...done].map(row).join("") : `<div class="muted" style="margin-top:10px">Listen er tom – tryk på en vare til venstre</div>`}</div>
        </div></form></div>`;
    }

    vSugg() {
      const sg = this.data.sugg;
      if (!sg) return "";
      if (sg === "loading") return `<div class="muted" style="margin-top:10px">Søger …</div>`;
      if (!sg.length) return `<div class="muted" style="margin-top:10px">Ingen forslag</div>`;
      return `<div style="margin-top:10px;display:grid;grid-template-columns:1fr 1fr;gap:8px">${sg
        .map(
          (x) => `<button type="button" data-a="todo_add" data-v="${esc(x.title)}" class="row" style="gap:8px;padding:8px;border-radius:10px;background:var(--card2);text-align:left;font-size:13px">
          ${safeUrl(x.img) ? `<img src="${esc(x.img)}" style="width:34px;height:34px;object-fit:contain;border-radius:6px;background:#fff">` : ""}
          <span style="flex:1">${esc(x.title)}${x.price != null ? `<br><span class="muted">${nf(x.price, 2)} kr</span>` : ""}</span>${I.plus(14)}</button>`
        )
        .join("")}</div>`;
    }

    vNetto() {
      const list = this.netto() || [];
      return `<div class="overlay"><div class="dialog" style="width:640px;max-height:600px;overflow:auto">
        <div class="between"><h3>Madspild · ${esc(this.nettoStore())}</h3><button type="button" data-a="close" class="muted" style="font-size:22px">×</button></div>
        <div class="muted" style="font-size:12.5px;margin-bottom:8px">Nedsatte varer tæt på udløb. Lageret er et skøn. Tryk + for at sætte på indkøbslisten.</div>
        ${
          list.length
            ? list
                .map(
                  (x) => `<div class="row sep" style="gap:12px;padding:8px 0">
            ${safeUrl(x.img) ? `<img src="${esc(x.img)}" style="width:44px;height:44px;object-fit:contain;border-radius:8px;background:#fff">` : `<span style="width:44px"></span>`}
            <div style="flex:1;font-size:14px">${esc(x.desc)}<div class="muted" style="font-size:12.5px">${x.stock != null ? `${nf(x.stock, 0)} ${esc(x.unit === "kg" ? "kg" : "stk")} tilbage` : ""}</div></div>
            <div style="text-align:right;font-size:14px"><b style="color:#9fd3a8">${x.newP != null ? nf(x.newP, 2) + " kr" : ""}</b>
              <div class="muted" style="font-size:12px;text-decoration:line-through">${x.oldP != null ? nf(x.oldP, 2) + " kr" : ""}</div></div>
            <span style="width:44px;text-align:center;font-weight:700;color:var(--accent)">${x.pct != null ? "−" + nf(x.pct, 0) + "%" : ""}</span>
            <button type="button" data-a="todo_add" data-v="${esc(x.desc)}" class="btn" style="width:42px">${I.plus(16)}</button></div>`
                )
                .join("")
            : `<div class="muted">Ingen madspild-varer lige nu</div>`
        }</div></div>`;
    }

    // ----------------------------------------------------------------- actions
    async _click(e) {
      const el = e.composedPath().find((x) => x.dataset && x.dataset.a);
      if (!el) return;
      const { a, v, e: ent } = el.dataset;
      const car = (k) => this.ce(k);
      switch (a) {
        case "cam":
          this.ui.cam = v || null;
          break;
        case "camlog":
          (this._camlog ||= new globalThis.FSKameraHistorik(this)).vælg(v, el.dataset.p);
          this.ui.cam = null;
          this.page = "camlog";
          (this.ui.sub ||= {}).house = "camlog";
          history.replaceState(null, "", "#camlog");
          break;
        case "page":
          this.ui.sub = this.ui.sub || {};
          {
            const pg = SUBS[v] && mainOf(this.page) !== v ? this.ui.sub[v] || v : v;
            this.page = pg;
            this.ui.unlockAsk = 0;
            this.ui.sub[mainOf(pg)] = pg;
            if (mainOf(pg) === "music") try { localStorage.setItem("fs_musik_visning", pg); } catch (e) {} // husk valget af Spotify eller jukebox
            history.replaceState(null, "", "#" + pg);
          }
          break;
        case "room":
          this.ui.room = v;
          if (this.page !== "heat") this.page = "heat";
          break;
        case "room_t": {
          const r = this._rooms().find((x) => x.name === this.ui.room);
          const t = parseFloat(this.a(r?.climate, "temperature"));
          if (r && !isNaN(t)) this.call("climate", "set_temperature", { entity_id: r.climate, temperature: Math.round((t + +v) * 2) / 2 });
          break;
        }
        case "mp":
          this.call("media_player", v, { entity_id: this.player() });
          break;
        case "svolstep": {
          const [e, d] = v.split("|");
          this._setVol(e, Math.max(0, Math.min(100, this._vol(e) + +d)));
          break;
        }
        case "svolsame": { const t = this._volSame(); this._sonosOn().forEach((e) => this._setVol(e, t)); break; }
        case "svolallstep": this._sonosOn().forEach((e) => this._setVol(e, Math.max(0, Math.min(100, this._vol(e) + +v)))); break;
        case "smute": this.call("media_player", "volume_mute", { entity_id: v, is_volume_muted: !this.a(v, "is_volume_muted") }); break;
        case "sgroup": {
          const m = this.player(), g = this.a(m, "group_members") || [m];
          if (g.includes(v) || this._tvOk(v)) this._sonosGroup(m, [v], !g.includes(v));
          break;
        }
        case "sgall": { // rum med tv-lyd er ikke med
          const m = this.player();
          this._sonosGroup(m, this._sonosOn().filter((e) => e !== m && !this._isTv(e)), true);
          break;
        }
        case "sgnone": { const m = this.player(); this._sonosGroup(m, (this.a(m, "group_members") || []).filter((e) => e !== m), false); break; }
        case "car_clim": {
          const id = car("climate");
          this.call("climate", `turn_${v}`, { entity_id: id });
          break;
        }
        case "car_temp": {
          const id = car("climate");
          const t = parseFloat(this.a(id, "temperature"));
          if (!isNaN(t)) this.call("climate", "set_temperature", { entity_id: id, temperature: Math.round((t + +v) * 2) / 2 });
          break;
        }
        case "car_seat": {
          const id = car(v || "seat_fl"); // sæde eller rat: skifter mellem fra og højeste trin
          const opts = this.a(id, "options") || ["off", "low", "medium", "high"];
          const cur = this.v(id);
          this.call("select", "select_option", { entity_id: id, option: cur === opts[0] ? opts[opts.length - 1] : opts[0] });
          break;
        }
        case "car_lock": {
          const id = car("lock");
          // Lås op kræver et tryk mere inden for 5 sek. (og ikke et dobbelttryk)
          if (v === "unlock") {
            const ask = this.ui.unlockAsk;
            if (ask && Date.now() - ask < 600) break;
            clearTimeout(this._unlockT);
            this.ui.unlockAsk = ask ? 0 : Date.now();
            if (!ask) {
              this._unlockT = setTimeout(() => { this.ui.unlockAsk = 0; this._schedule(); }, 5000);
              break;
            }
          }
          this.call("lock", v, { entity_id: id });
          break;
        }
        case "sel":
          this.call("select", "select_option", { entity_id: ent, option: v });
          break;
        case "num": {
          const cur = this.n(ent);
          const mn = this.a(ent, "min") ?? -Infinity, mx = this.a(ent, "max") ?? Infinity;
          if (cur != null) this.call("number", "set_value", { entity_id: ent, value: Math.max(mn, Math.min(mx, cur + +v)) });
          break;
        }
        case "toggle":
          // Bilens knapper har v = det, der stod på knappen. Status kan nå at skifte, mens bilen vækkes
          this.call("homeassistant", v ? `turn_${v}` : "toggle", { entity_id: ent });
          break;
        case "press":
          this.call("button", "press", { entity_id: ent });
          break;
        case "svc": {
          try {
            const d = JSON.parse(el.dataset.d || "{}");
            this.call(d.d, d.s, d.x || {});
          } catch (e) {}
          break;
        }
        case "mood":
          this._applyMood(v);
          break;
        case "wizplan_del":
          try { await this._hass.callApi("DELETE", `config/automation/config/${v}`); } catch (err) {}
          break;
        case "lights_off":
          this.call("light", "turn_off", { entity_id: "all" });
          break;
        case "calm":
          this.ui.calMonth = new Date(this.ui.calMonth.getFullYear(), this.ui.calMonth.getMonth() + +v, 1);
          this._loadEvents().then(() => this._schedule());
          break;
        case "house":
          this.ui.house = v;
          if (this.page !== "map") this.page = "map";
          break;
        case "calday":
          this.ui.calDay = new Date(+v);
          break;
        case "shiftdel": {
          if (!this.ui.shiftDelAsk) { this.ui.shiftDelAsk = true; break; }
          this.ui.shiftDelAsk = false;
          const ev = (this._shifts || {})[this.ui.shiftKey];
          this.ui.dialog = null;
          if (ev) {
            const msg = { type: "calendar/event/delete", entity_id: ev.cal, uid: ev.uid };
            if (ev.rid) msg.recurrence_id = ev.rid;
            this._hass.callWS(msg).then(() => this._toast("Vagten er slettet")).catch((e) => this._toast("Kunne ikke slette: " + (e.message || e.code || "fejl"))).then(() => this._loadEvents()).then(() => { if (this.ui.tsName) this._loadTimesheet(); this._render(); });
          }
          break;
        }
        case "shift":
          this.ui.shiftDelAsk = false;
          this.ui.shiftKey = v;
          this.ui.dialog = "shift";
          break;
        case "shiftreset": {
          const ev = (this._shifts || {})[this.ui.shiftKey];
          if (ev) { const pl = shiftPlan(ev); this.ui.dialog = null; this._saveShift(ev, pl.ps, pl.pe); }
          break;
        }
        case "vacation":
          this.ui.vacYear = this._vacYear(this.ui.calDay || new Date());
          this.data.vac = null;
          this.ui.dialog = "vacation";
          this._loadVacation();
          break;
        case "useper":
          this.ui.usePer = v;
          break;
        case "usesplit":
          this.ui.useSplit = !this.ui.useSplit;
          break;
        case "laundry": { // antal pr. uge gemmes på brugeren i HA, så det også gælder på andre skærme
          const [k, step] = v.split("|");
          this.data.laundry = { ...(this.data.laundry || {}), [k]: Math.min(40, Math.max(0, this._laundry()[k].n + +step)) };
          this._hass.callWS({ type: "frontend/set_user_data", key: "familieskaerm_vask", value: this.data.laundry }).catch((e) => this._toast("Kunne ikke gemme: " + (e.message || e.code || "fejl")));
          break;
        }
        case "usecmp":
          this.ui.useCmp = !this.ui.useCmp;
          break;
        case "usenav": {
          const K = this._useKind(), { at, per } = this._useRows(K), n = +v;
          // Måneds- og årsskift går via den 1., så fx 31. marts ikke springer februar over
          const to = !n ? null : per === "hour" ? addDays(at, n) : per === "day" ? new Date(at.getFullYear(), at.getMonth() + n, 1) : new Date(addDays(at, per === "week" ? 3 - ((at.getDay() + 6) % 7) : 0).getFullYear() + n, 0, per === "week" ? 4 : 1);
          this.ui.useAt = to && to < this.data[this._useKey(K)].last ? to : null;
          break;
        }
        case "usego": // tryk på en søjle: år → måneder → dage → timer
          this.ui.usePer = v;
          this.ui.useAt = new Date(Math.max(+ent, this.data[this._useKey(this._useKind())].first));
          break;
        case "vacnav":
          this.ui.vacYear += +v;
          this._loadVacation();
          break;
        case "vacdays": { // dage om året gemmes i Home Assistant på brugeren, så de også gælder på andre skærme
          const [name, t, step] = v.split("|"), cur = this._vacAllow(name, t);
          const n = cur == null ? (t === "ferie" ? 25 : 5) : Math.max(0, cur + +step);
          this.data.vacDays = { ...(this.data.vacDays || {}), [`${name}|${t}`]: n };
          this._hass.callWS({ type: "frontend/set_user_data", key: "familieskaerm_ferie", value: this.data.vacDays }).catch((e) => this._toast("Kunne ikke gemme: " + (e.message || e.code || "fejl")));
          break;
        }
        case "timesheet":
          this.ui.tsName = v;
          this.ui.tsMonth = this.ui.tsMonth || new Date(new Date().getFullYear(), new Date().getMonth(), 1);
          this.ui.dialog = "timesheet";
          this._loadTimesheet();
          break;
        case "tsnav":
          this.ui.tsMonth = new Date(this.ui.tsMonth.getFullYear(), this.ui.tsMonth.getMonth() + +v, 1);
          this._loadTimesheet();
          break;
        case "calnew": { // tryk på tom celle → ny aftale den dag for den person
          const [ts, cal] = v.split("|");
          this.ui.calDay = new Date(+ts); this.ui.newCal = cal; this.ui.dialog = "event";
          break;
        }
        case "calplan":
          this.ui.calDay = new Date(+v);
          this.ui.calView = "day";
          break;
        case "calview":
          this.ui.calView = v;
          if (v === "month") this.ui.calMonth = new Date(this.ui.calDay.getFullYear(), this.ui.calDay.getMonth(), 1);
          break;
        case "calwho": {
          const h = this.ui.calHide || [];
          this.ui.calHide = h.includes(v) ? h.filter((x) => x !== v) : [...h, v];
          break;
        }
        case "caltoday":
          this.ui.calDay = startOfDay(new Date());
          this.ui.calMonth = new Date(this.ui.calDay.getFullYear(), this.ui.calDay.getMonth(), 1);
          this._loadEvents().then(() => this._schedule());
          break;
        case "calnav": {
          const view = this.ui.calView || this.cfg.calendar.view || "week";
          if (view === "plan") {
            const d0 = this.ui.calDay, h = d0.getDate() <= 15 ? 0 : 1;
            const idx = d0.getFullYear() * 24 + d0.getMonth() * 2 + h + +v;
            const y = Math.floor(idx / 24), mo = Math.floor((idx % 24) / 2), hh = idx % 2;
            this.ui.calDay = new Date(y, mo, hh ? 16 : 1);
            this.ui.calMonth = new Date(y, mo, 1);
          } else if (view === "month") {
            this.ui.calMonth = new Date(this.ui.calMonth.getFullYear(), this.ui.calMonth.getMonth() + +v, 1);
            this.ui.calDay = new Date(this.ui.calMonth);
          } else {
            this.ui.calDay = addDays(this.ui.calDay, (view === "week" ? 7 : 1) * +v);
            const mm = new Date(this.ui.calDay.getFullYear(), this.ui.calDay.getMonth(), 1);
            if (mm.getTime() !== this.ui.calMonth.getTime()) this.ui.calMonth = mm;
          }
          this._loadEvents().then(() => this._schedule());
          break;
        }
        case "dialog":
          this.ui.dialog = v; this.ui.newCal = null;
          if (v === "shopping") this._loadTodo().then(() => this._schedule());
          break;
        case "evopen": {
          const ev = (this._evs || {})[v];
          if (!ev) break;
          this.ui.editEv = ev;
          this.ui.dialog = "evedit";
          break;
        }
        case "evfull":
          this.shadowRoot.activeElement?.blur?.();
          this.ui.editEv = (this._shifts || {})[this.ui.shiftKey];
          this.ui.dialog = "evedit";
          break;
        case "evdel": {
          const ev = this.ui.editEv, form = el.closest("form");
          const all = !!ev?.rrule && form.scope?.value === "all";
          if (!el.dataset.ask) { // første tryk spørger, uden at tegne formularen om
            el.dataset.ask = "1";
            el.textContent = all ? "Ja, slet alle kommende" : "Ja, slet aftalen";
            return;
          }
          form.querySelectorAll("button").forEach((b) => (b.disabled = true));
          try {
            await this._evDelete(ev, all);
            this._toast(all ? "Aftalen og alle kommende er slettet" : "Aftalen er slettet");
          } catch (err) {
            this._toast("Kunne ikke slette: " + (err.message || err.code || "fejl"));
          }
          this.shadowRoot.activeElement?.blur?.();
          this.ui.dialog = null;
          await this._loadEvents();
          if (this.ui.tsName) this._loadTimesheet();
          break;
        }
        case "close":
          this.shadowRoot.activeElement?.blur?.();
          this.ui.dialog = null;
          break;
        case "hpmode":
          this.call("climate", v === "off" ? "turn_off" : v === "on" ? "turn_on" : "set_hvac_mode", { entity_id: ent, ...(v === "on" || v === "off" ? {} : { hvac_mode: v }) });
          break;
        case "hpuse":
          this.call("select", "select_option", { entity_id: ent, option: v });
          break;
        case "hpopen":
          this._hpOpen(ent);
          break;
        case "hpe":
          this._hpEdit(v, ent, el.dataset.x);
          break;
        case "hpsave":
          await this._hpSave();
          break;
        case "port": {
          const G = this._port();
          if (!G?.next) { this._toast(G?.ok ? "Porten kører. Vent, til den er færdig" : "Der er ingen forbindelse til porten"); break; }
          if (G.next === "close" && !G.canClose) { this._toast("Porten kan kun lukkes med fjernbetjeningen eller knappen i garagen"); break; }
          this.ui.portAsk = G.next;
          this.ui.dialog = "port";
          // Spørgsmålet må ikke blive stående på væggen, hvor den næste kan komme til at trykke ja
          const at = (this._portAt = Date.now());
          setTimeout(() => { if (this._portAt === at && this.ui.dialog === "port") { this.ui.dialog = null; this._render(); } }, 20000);
          break;
        }
        case "portgo": {
          const G = this._port(), ask = this.ui.portAsk;
          if (this.ui.dialog !== "port" || !G || !ask || G.next !== ask) break; // status er skiftet: vinduet viser den nye
          this.ui.dialog = null;
          this.ui.portAsk = null;
          this._toast(ask === "open" ? "Åbner garageporten" : "Lukker garageporten");
          this._hass.callService("cover", ask === "open" ? "open_cover" : "close_cover", { entity_id: G.id }).catch((e) => this._toast("Porten svarede ikke: " + (e?.message || "fejl")));
          break;
        }
        case "vplans":
          this.ui.vplan = null;
          this.ui.dialog = "vplans";
          break;
        case "vplanopen":
          if (v === "-") this.ui.vplan = null;
          else await this._vacPlanOpen(v);
          break;
        case "vplanset":
          this._vacPlanSet(v, el.dataset.x);
          break;
        case "vplansave":
          await this._vacPlanSave();
          break;
        case "vplandel":
          await this._vacPlanDelete();
          break;
        case "robotmap":
          this.ui.robot = v;
          this.ui.dialog = "robotmap";
          break;
        case "robotroom":
          if (this.v(this._robotId("vacuum")) === "cleaning") this._toast(`${this._vacuum().name || "Støvsugeren"} er i gang. Send den hjem, før du vælger rum`);
          else this._robots?.vælg(+v);
          break;
        case "robotclean": {
          const rooms = this._robots?.rum().filter((r) => r.valgt) || [];
          if (!rooms.length) break;
          try {
            const R = this._vacuum();
            if (R.dreame) await this._hass.callService("dreame_vacuum", "vacuum_clean_segment", { entity_id: R.id, segments: rooms.map((r) => r.id) });
            else await this._hass.callService("vacuum", "send_command", { entity_id: this._robotId("vacuum"), command: "app_segment_clean", params: [{ segments: rooms.map((r) => r.id), repeat: 1 }] });
            this._robots.vælg(null);
            this._toast(`${this._vacuum().name || "Støvsugeren"} gør ${rooms.map((r) => r.navn).join(", ")} rent`);
          } catch (err) {
            this._toast((this._vacuum().name || "Støvsugeren") + " kunne ikke startes: " + (err.message || err.code || "fejl"));
          }
          break;
        }
        case "robotturn":
          this._robots?.drej(v);
          break;
        case "sfav":
          this._sportFavToggle(v);
          break;
        case "netv":
          this.ui.netView = v;
          this.ui.netPage = 0;
          break;
        case "netpr":
          this.ui.netPeakRange = v || "d";
          break;
        case "netr":
          this.ui.netRange = parseInt(v, 10) || 24;
          break;
        case "netg":
          this.ui.netGroup = v || "";
          this.ui.netPage = 0;
          break;
        case "netpg":
          this.ui.netPage = Math.max(0, parseInt(v, 10) || 0);
          break;
        case "sview":
          this.ui.sportView = v;
          break;
        case "skind":
          this.ui.sportKind = v;
          break;
        case "ltab":
          this.ui.lTab = v;
          break;
        case "lcol": {
          const [h, s] = v.split(",").map(Number);
          this._lightSet(ent.split(","), { h, s });
          break;
        }
        case "lkel":
          this._lightSet(ent.split(","), { k: +v });
          break;
        case "lpow":
          this._lightSet(ent.split(","), { on: v === "1" });
          break;
        case "lscope":
          this.ui.lScope = v;
          this.ui.lPick = new Set();
          if (v === "pick") this.ui.lampEdit = false;
          break;
        case "lplans":
          this.ui.lPlans = !this.ui.lPlans;
          break;
        case "lamp":
          if (this.ui.lScope === "pick" && !this.ui.lampEdit) {
            const p = (this.ui.lPick ||= new Set());
            p.has(ent) ? p.delete(ent) : p.add(ent);
            break;
          }
          if (this.ui.lampEdit) this.ui.lamp = this.ui.lamp === ent ? null : ent;
          else {
            this.call("light", "toggle", { entity_id: ent });
            this.ui.lamp = ent;
          }
          this.ui.lroom = null;
          break;
        case "lamp_x":
          this.ui.lamp = null;
          this.ui.lroom = null;
          break;
        case "lzoom":
          if (v === "all") { this.ui.lroom = null; this._zoomTo(null); } else this._zoomBy(v === "in" ? 1.6 : 1 / 1.6);
          break;
        case "lamp_edit":
          this.ui.lampEdit = !this.ui.lampEdit;
          if (this.ui.lScope === "pick") this.ui.lScope = "all";
          break;
        case "lamp_reset":
          this._lpos = {};
          try { localStorage.removeItem("fs_light_pos"); } catch (x) {}
          break;
        case "lplan":
          if (this.ui.lampEdit && this.ui.lamp) {
            const svg = el.ownerSVGElement, r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
            const px = vb.x + ((e.clientX - r.left) / r.width) * vb.width, py = vb.y + ((e.clientY - r.top) / r.height) * vb.height;
            const q = this._catGeo.pr.inv(px, py), P = this._lampPos();
            P[this.ui.lamp] = [Math.round(q[0] * 100) / 100, Math.round(q[1] * 100) / 100];
            try { localStorage.setItem("fs_light_pos", JSON.stringify(P)); } catch (x) {}
          } else if (this.ui.lScope === "pick") { // hele rummet vælges til eller fra
            const p = (this.ui.lPick ||= new Set()), l = this._lightIds().filter((id) => this._lampRoom?.[id] === v && !this._isApLed(id)), full = l.length && l.every((id) => p.has(id));
            l.forEach((id) => (full ? p.delete(id) : p.add(id)));
          } else {
            const same = this.ui.lroom === v && !this.ui.lamp && this._lview;
            this.ui.lroom = same ? null : v;
            this.ui.lamp = null;
            this._zoomTo(same ? null : this._roomView(v)); // samme rum igen = tilbage til hele huset
          }
          break;
        case "dim": {
          const st = this.s(ent);
          const cur = st?.state === "on" ? Math.round(((st.attributes.brightness ?? 255) / 255) * 100) : 0;
          const nxt = Math.max(0, Math.min(100, cur + Number(v)));
          if (nxt === 0) this.call("light", "turn_off", { entity_id: ent });
          else this.call("light", "turn_on", { entity_id: ent, brightness_pct: nxt });
          break;
        }
        case "todo_toggle": {
          const it = this.data.todo.find((x) => x.uid === v);
          if (it) {
            await this.call("todo", "update_item", { entity_id: this.cfg.shopping.entity, item: it.uid, status: it.status === "completed" ? "needs_action" : "completed" });
            await this._loadTodo();
          }
          break;
        }
        case "suggest": {
          const inp = this.shadowRoot.querySelector('form[data-f="todo"] input[name="item"]');
          inp?.blur?.();
          await this._suggest(inp?.value);
          return;
        }
        case "speaker":
          if (v === CONN && !this._connReady()) break;
          this._pickSpeaker(v);
          break;
        case "todo_qty": {
          const it = this.data.todo.find((x) => x.uid === v);
          if (it) {
            const n = qtyOf(it) + Number(ent);
            if (n < 1) await this.call("todo", "remove_item", { entity_id: this.cfg.shopping.entity, item: it.uid });
            else await this._todoQty(it, n);
            await this._loadTodo();
          }
          break;
        }
        case "todo_del":
          await this.call("todo", "remove_item", { entity_id: this.cfg.shopping.entity, item: v });
          await this._loadTodo();
          break;
        case "todo_clear":
          await this.call("todo", "remove_completed_items", { entity_id: this.cfg.shopping.entity });
          await this._loadTodo();
          break;
        case "cat":
          this.ui.cat = v;
          break;
        case "todo_add":
          if (v) {
            await this._todoAdd(v);
            const inp = this.shadowRoot.querySelector('form[data-f="todo"] input[name="item"]');
            if (inp) inp.value = "";
            const cs = this.shadowRoot.getElementById("catsugg");
            if (cs) cs.innerHTML = "";
          }
          break;
        case "design":
          if (this.nyt) this.nyt.panel(this);
          else globalThis.FSNyt?.toggle();
          return;
        case "recipes":
          if (globalThis.FSOpskrifter && !this.cfg.shopping.recipes_url) { this.page = "opskrifter"; history.replaceState(null, "", "#opskrifter"); break; }
          if (safeUrl(this.cfg.shopping.recipes_url)) window.open(this.cfg.shopping.recipes_url, "_blank");
          else this._toast("Sæt shopping.recipes_url i opsætningen");
          break;
      }
      this._render();
    }

    async _submit(form) {
      const f = form.dataset.f;
      const fd = new FormData(form);
      const vac = (f === "event" || f === "evedit") && fd.get("type") ? String(fd.get("type")) : "";
      if (vac && !fd.get("cal")) return void this._toast("Vælg først, hvem ferien gælder for");
      if (f === "event" && vac) {
        const date = fd.get("date"), last = fd.get("dend") > date ? fd.get("dend") : date;
        const ev = { summary: fd.get("title").trim() || VAC[vac].n, description: vacDesc("", vac), dtstart: date, dtend: ymd(addDays(new Date(last + "T00:00:00"), 1)) };
        if ((fd.get("where") || "").trim()) ev.location = fd.get("where").trim();
        const btn = form.querySelector('[type="submit"]');
        btn.disabled = true;
        this.shadowRoot.activeElement?.blur?.();
        try {
          await this._hass.callWS({ type: "calendar/event/create", entity_id: fd.get("cal"), event: ev });
        } catch (e) {
          btn.disabled = false;
          return void this._toast("Kunne ikke oprette: " + (e.message || e.code || "fejl"));
        }
        this.ui.dialog = null;
        this._toast(`${VAC[vac].n} oprettet`);
        await this._loadEvents();
      } else if (f === "event") {
        const title = fd.get("title");
        const date = fd.get("date");
        const time = fd.get("time");
        const data = { entity_id: fd.get("cal") || this.cfg.calendar.default_create, summary: title };
        if ((fd.get("where") || "").trim()) data.location = fd.get("where").trim();
        if (time) {
          const s = new Date(`${date}T${time}`);
          const tend = fd.get("tend");
          let en = tend ? new Date(`${date}T${tend}`) : new Date(s.getTime() + 60 * 60000);
          if (+en === +s) en = new Date(s.getTime() + 60 * 60000);
          else if (en < s) en.setDate(en.getDate() + 1); // hen over midnat
          const loc = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
          data.start_date_time = loc(s);
          data.end_date_time = loc(en);
        } else {
          const s = new Date(`${date}T00:00:00`);
          const en = addDays(s, 1);
          data.start_date = date;
          data.end_date = `${en.getFullYear()}-${pad(en.getMonth() + 1)}-${pad(en.getDate())}`;
        }
        const btn = form.querySelector('[type="submit"]');
        btn.disabled = true;
        this.shadowRoot.activeElement?.blur?.();
        let rep = fd.get("rep") || "", done = "Aftalen er oprettet";
        try {
          if (rep) {
            const sd0 = new Date(`${date}T${time || "00:00"}`);
            if (rep === "MONTHLY_POS") {
              const n = Math.ceil(sd0.getDate() / 7);
              rep = `FREQ=MONTHLY;BYDAY=${n >= 5 ? -1 : n}${["SU", "MO", "TU", "WE", "TH", "FR", "SA"][sd0.getDay()]}`;
            }
            const n = parseInt(fd.get("repn"), 10), u = fd.get("repuntil");
            if (n > 0) rep += `;COUNT=${n}`;
            else if (u) rep += `;UNTIL=${u.replace(/-/g, "")}${time ? "T235959" : ""}`;
            const ev = { summary: title, rrule: rep };
            if (data.location) ev.location = data.location;
            if (time) { ev.dtstart = isoTz(new Date(data.start_date_time.replace(" ", "T"))); ev.dtend = isoTz(new Date(data.end_date_time.replace(" ", "T"))); }
            else { ev.dtstart = data.start_date; ev.dtend = data.end_date; }
            await this._hass.callWS({ type: "calendar/event/create", entity_id: data.entity_id, event: ev });
            done = "Gentagen aftale oprettet";
          } else await this._hass.callService("calendar", "create_event", data);
        } catch (e) {
          btn.disabled = false;
          return void this._toast("Kunne ikke oprette: " + (e.message || e.code || "fejl")); // formularen bliver stående
        }
        this.ui.dialog = null;
        this._toast(done);
        await this._loadEvents();
      } else if (f === "evedit") {
        const ev = this.ui.editEv, allDay = !!vac || !!fd.get("allday");
        const at = (d, t) => new Date(`${d}T${allDay ? "00:00" : t || "09:00"}`);
        const start = at(fd.get("date"), fd.get("time"));
        let end = at(fd.get("dend"), fd.get("tend") || fd.get("time"));
        if (end < start && fd.get("dend") < fd.get("date")) end = at(fd.get("date"), fd.get("tend") || fd.get("time"));
        if (allDay) end = addDays(end < start ? start : end, 1);
        else if (end.getTime() === start.getTime()) end = new Date(start.getTime() + 3600000);
        else if (end < start) end.setDate(end.getDate() + 1); // hen over midnat
        const btns = form.querySelectorAll("button");
        btns.forEach((b) => (b.disabled = true));
        this.shadowRoot.activeElement?.blur?.();
        try {
          await this._evSave(ev, { title: fd.get("title").trim() || ev.title, where: (fd.get("where") || "").trim(), cal: fd.get("cal") || ev.cal, all: fd.get("scope") === "all", allDay, start, end, desc: fd.has("type") ? vacDesc(ev.desc, vac, fd.get("title")) : ev.desc });
        } catch (err) {
          btns.forEach((b) => (b.disabled = false));
          this._toast("Kunne ikke gemme: " + (err.message || err.code || "fejl"));
          await this._loadEvents();
          return; // formularen bliver stående, så intet skal tastes igen
        }
        this.ui.dialog = null;
        this._toast(`Gemt · ${DAYS[start.getDay()].slice(0, 3)} ${start.getDate()}. ${MON3[start.getMonth()]}${allDay ? "" : " kl. " + hhmm(start)}`);
        await this._loadEvents();
        if (this.ui.tsName) this._loadTimesheet();
      } else if (f === "shift") {
        const ev = (this._shifts || {})[this.ui.shiftKey];
        if (ev) {
          const day = new Date(ev.start);
          const at = (hm) => { const [h, m] = String(hm).split(":").map(Number); const x = new Date(day); x.setHours(h, m || 0, 0, 0); return x; };
          const ns = at(fd.get("s")), ne0 = at(fd.get("e"));
          const ne = ne0 <= ns ? addDays(ne0, 1) : ne0;
          this.ui.dialog = null;
          this.shadowRoot.activeElement?.blur?.();
          await this._saveShift(ev, ns, ne);
        }
      } else if (f === "wizplan") {
        await this._wizPlanSave(fd);
        this.shadowRoot.activeElement?.blur?.();
        setTimeout(() => this._render(), 1500);
      } else if (f === "todo") {
        const item = (fd.get("item") || "").trim();
        if (item) await this._todoAdd(item);
        this.data.sugg = null;
        this.data.suggQ = "";
        this.shadowRoot.activeElement?.blur?.();
      }
      this._render();
    }
  }

  // Hjælpere til de sider, der ligger i egne filer (nyt.js, serier.js, opskrifter.js, dns.js)
  const TOOLS = { esc, nf, pad, hhmm, cap, sameDay, safeUrl, evT, wIcon, COND, DAYS, MONTHS, MON3, I, moodGlow };
  if (!customElements.get("familie-skaerm")) customElements.define("familie-skaerm", FamilieSkaerm);
  console.info(`%c FAMILIESKÆRM %c v${VERSION} `, "background:#8fb3ad;color:#fff;font-weight:700", "background:#222;color:#fff");
})();
