/*
 * Katteliv – de tre kattes eget liv i 3D-huset på fanen Lys.
 *
 * Alt kører lokalt i browseren: ingen netkald, og Home Assistant bliver kun læst (se huset.js).
 * Delene er almindelige moduler, der hver udvider objektet K. De hentes med samme ?t= som denne fil,
 * så en ny version aldrig blandes med gamle dele fra browserens lager.
 *
 * Nye aktiviteter: tilføj dem i en fil under aktiviteter/ (se README.md). Resten finder selv ud af det.
 */
const q = new URL(import.meta.url).search;
const DELE = [
  "kerne", "konfiguration", "personligheder", "verden", "navigation", "krop", "tegning", "rekvisitter", "saeson", "huset", "kat", "motor", "levn",
  "aktiviteter/hvile", "aktiviteter/hverdag", "aktiviteter/leg", "aktiviteter/sammen", "aktiviteter/hjemmet", "aktiviteter/ude", "aktiviteter/aarstider", "aktiviteter/sjaeldne", "aktiviteter/ekstra",
  "panel", "pausebilleder", "pause", "liv",
];

const K = { version: "1.0" };
const dele = await Promise.all(DELE.map((f) => import(new URL(`./${f}.js${q}`, import.meta.url).href)));
for (const d of dele) d.default(K);
globalThis.KatteLiv = K;
export default K;
