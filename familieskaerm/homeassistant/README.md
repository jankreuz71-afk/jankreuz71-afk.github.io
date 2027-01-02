# SmugMug i familieskærmen

Integrationen `familie_smugmug` henter private SmugMug-billeder til fanen **Fotos** og den digitale fotoramme. Testet i Home Assistant 2026.12.3.

## Installation

1. Kopiér mappen `custom_components/familie_smugmug` til `/config/custom_components/familie_smugmug`.
2. Kopiér `packages/smugmug.yaml` til `/config/packages/smugmug.yaml`, og skriv dit SmugMug-navn ved `nickname`.
3. `smugmug_oauth_header` i `secrets.yaml` bruges uændret. Den skal være af typen `oauth_signature_method="PLAINTEXT"`; andre signaturer gælder kun ét kald. `oauth_nonce` og `oauth_timestamp` skal være skabeloner som i eksemplet i `tests/fake_smugmug.py`, så de er nye ved hvert kald.
4. Vælg Udviklerværktøjer > YAML > Kontrollér konfiguration, og genstart Home Assistant.

Fanen Fotos dukker op af sig selv, når integrationen svarer. Første gang hentes listen over alle album, nyeste først. Skærmen kan bruges imens.

Fjern igen: slet `packages/smugmug.yaml` og genstart. Så forsvinder fanen, og resten af skærmen er uændret.

## Sådan virker det

| Del | Hvordan |
|---|---|
| Synkronisering | Hvert 15. minut hentes albumlisten. Kun album, der er ændret siden sidst, læses igen. |
| Billeder | Hentes første gang de vises og gemmes i `/config/.cache/familie_smugmug` (ikke i `www`, ikke i backup). |
| Oprydning | Over `cache_mb` slettes de billeder, der er vist for længst siden. Billeder, der ikke er vist i `cache_days` dage, slettes dagligt. |
| Favoritter og valg | Gemmes i Home Assistant (`.storage`), er fælles for alle skærme og kommer med i backup. |
| På denne dag | Bruger billedets optagedato. Er der ingen fra datoen, vises tre dage før og efter. |
| Udelades | Videoer og billeder, der er skjult på SmugMug. |

## Sikkerhed

- Alle adresser under `/api/familie_smugmug/` kræver et gyldigt Home Assistant-login.
- Loginheaderen sendes kun krypteret til `smugmug.com`, heller ikke videre ved omdirigering, og skrives aldrig i loggen.
- Integrationen læser kun. Den kan ikke ændre eller slette noget på SmugMug.

## Test

`pip install homeassistant==2026.12.3 pytest pytest-asyncio pillow` og derefter `pytest tests`. Testene bruger en efterligning af SmugMug, ikke den rigtige konto.

## Sammenlign med Google Fotos

Åbn `/api/familie_smugmug/compare/index.html` på Home Assistants adresse i en browser, der er logget ind med "Husk mig". Siden finder ud af, hvilke filer fra en Google Takeout-eksport der også ligger på SmugMug. Den læser kun: intet slettes, og billederne forlader ikke computeren.

1. **Hent listen.** Home Assistant henter navn, størrelse, dato og filaftryk (MD5) for alle filer på SmugMug, også videoer og skjulte billeder. Listen ligger i `/config/.cache/familie_smugmug/catalog.db` og kan fortsætte efter en afbrydelse.
2. **Vælg zip-filerne** fra Google Takeout. De skal ikke pakkes ud.
3. **Se resultatet**, og hent det eventuelt som CSV. "Kontrollér billedindhold" sammenligner de usikre billeder visuelt.

| Gruppe | Krav |
|---|---|
| Identisk på SmugMug | Samme størrelse og filaftryk |
| Samme billede, anden fil | Samme navn, tidspunkt og billedindhold |
| Kun delvist på SmugMug | Billedet er identisk, men Live-bevægelsen eller den redigerede udgave mangler |
| Usikker | Kun navn eller tidspunkt passer. Alle videoer, der findes begge steder, havner her, fordi SmugMug omkoder dem |
| Kun i Google | Intet passer |

Test: `node --test tests/motor.test.mjs`.

# Robotter på kort

Integrationen `familie_robotter` leverer live-kortene over robotstøvsugeren og plæneklipperen på fanen **Apparater**. Den læser kun og kan ikke styre robotterne.

## Installation

1. Kopiér `custom_components/familie_robotter` til `/config/custom_components/familie_robotter`.
2. Kopiér `packages/familie_robotter.yaml` til `/config/packages/familie_robotter.yaml`.
3. Kontrollér konfigurationen, og genstart Home Assistant.

Fjern igen: slet `packages/familie_robotter.yaml` og genstart. Så vises Home Assistants eget kortbillede af støvsugeren.

## Vælg rum

Tryk på "Vælg rum" i støvsugerboksen, tryk på rummene på kortet, og tryk "Gør … rent". Rummene og deres navne kommer fra Roborock-appen, som skal have et gemt kort, der er delt i rum. Skærmen sender kommandoen `app_segment_clean` via Home Assistants egen Roborock-integration.

## Dreame-støvsuger

Skærmen finder selv en støvsuger fra integrationen [Dreame Vacuum](https://dv.tasshack.com/) (`dreame_vacuum`) og viser den i stedet for `appliances.vacuum`. Kortet er integrationens eget kamerabillede, så `familie_robotter` bruges kun til plæneklipperen. Rummene kommer fra kameraets `rooms` og `calibration_points`, og rengøring af rum startes med `dreame_vacuum.vacuum_clean_segment`. Vælg kontotypen Dreamehome ved opsætningen; en lokal forbindelse eller Matter giver intet kort.

## Sådan virker det

| Robot | Hvordan |
|---|---|
| Støvsuger (Roborock) | Kortet hentes via den indbyggede Roborock-integration, højst hvert 3. sekund og kun mens nogen ser på det. Home Assistants eget kortbillede står stille, når robotten kører uden et gemt kort; det gør dette ikke. |
| Plæneklipper | Lytter med på Navimow-integrationens forbindelse. Klipperen sender kun sin position, ikke plænens omrids, så plænen tegner sig, efterhånden som den kører. Kanalen er ikke dokumenteret af Segway og kan ændre sig. |

Test: som ovenfor plus `python-roborock==7.26.1 vacuum-map-parser-roborock==0.1.5 navimow-sdk paho-mqtt`.
