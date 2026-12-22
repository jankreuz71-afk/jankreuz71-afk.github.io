// Kalenderen med katteøjne: årstid, danske mærkedage, måne og pynt. Alt slår selv til og fra efter datoen.
export default (K) => {
  const dag = 864e5, D = (y, m, d) => new Date(y, m - 1, d).getTime();
  K.påske = (y) => { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return D(y, Math.floor(n / 31), (n % 31) + 1); };
  K.måne = (t) => ((((t - Date.UTC(2000, 0, 6, 18, 14)) / dag) % 29.530588) + 29.530588) % 29.530588 / 29.530588; // 0 = nymåne, 0.5 = fuldmåne

  // Sættet af mærker, der gælder lige nu, fx {vinter, juletid, advent, aften}
  K.mærkedage = (nu, hus = {}) => {
    const s = new Set(), y = nu.getFullYear(), m = nu.getMonth() + 1, d = nu.getDate(), t = nu.getHours() + nu.getMinutes() / 60, i0 = D(y, m, d), ud = nu.getDay();
    const om = (a, b = a) => i0 >= a - 36e5 && i0 <= b + 36e5, sæt = (n, k) => k && s.add(n), nte = (mm, uge, nr) => { let a = new Date(y, mm - 1, 1); while (a.getDay() !== uge) a = new Date(y, mm - 1, a.getDate() + 1); return a.getTime() + (nr - 1) * 7 * dag; };
    s.add(m < 3 || m === 12 ? "vinter" : m < 6 ? "forår" : m < 9 ? "sommer" : "efterår");
    s.add(t < 5 || t >= 23 ? "nat" : t < 9 ? "morgen" : t < 17 ? "dag" : "aften");
    sæt("juletid", m === 12 || (m === 1 && d <= 6)); sæt("advent", m === 12 && d < 24); sæt("juletræ", (m === 12 && d >= 13) || (m === 1 && d <= 5)); sæt("jul", m === 12 && d >= 23 && d <= 26); sæt("juleaften", m === 12 && d === 24); sæt("lucia", m === 12 && (d === 13 || (d === 12 && t > 16)));
    sæt("nytårsaften", (m === 12 && d === 31) || (m === 1 && d === 1 && t < 2)); sæt("nytårsdag", m === 1 && d === 1); sæt("hellig3", m === 1 && (d === 5 || d === 6)); sæt("kyndelmisse", m === 2 && d === 2); sæt("valentin", m === 2 && d === 14); sæt("skuddag", m === 2 && d === 29);
    const på = K.påske(y); sæt("fastelavn", om(på - 51 * dag, på - 48 * dag)); sæt("påske", om(på - 7 * dag, på + dag)); sæt("pinse", om(på + 49 * dag, på + 50 * dag));
    sæt("aprilsnar", m === 4 && d === 1); sæt("lysfest", m === 5 && d === 4 && t > 18); sæt("morsdag", om(nte(5, 0, 2))); sæt("grundlovsdag", m === 6 && d === 5); sæt("valdemarsdag", m === 6 && d === 15); sæt("student", m === 6 && d >= 20 && d <= 29); sæt("sankthans", m === 6 && d === 23);
    sæt("kattedag", (m === 8 && d === 8) || (m === 2 && d === 17)); sæt("kræftegilde", m === 8 && d >= 14 && d <= 31 && (ud === 5 || ud === 6)); sæt("stjerneskud", (m === 8 && d >= 10 && d <= 14) || (m === 12 && (d === 13 || d === 14))); sæt("skolestart", m === 8 && d >= 9 && d <= 14);
    sæt("efterårsferie", m === 10 && d >= 11 && d <= 21); sæt("halloween", (m === 10 && d >= 25) || (m === 11 && d === 1)); sæt("halloweenaften", m === 10 && d === 31); sæt("mortensaften", m === 11 && d === 10); sæt("høst", m === 9); sæt("badesæson", m >= 6 && m <= 8);
    sæt("flagdag", (m === 1 && d === 1) || (m === 4 && d === 9) || (m === 5 && (d === 5 || d === 26)) || (m === 6 && (d === 5 || d === 15)) || (m === 9 && d === 5) || (m === 10 && d === 15) || om(på) || om(på + 39 * dag) || om(på + 49 * dag) || (m === 12 && d === 25) || !!hus.fødselsdag);
    sæt("fødselsdag", !!hus.fødselsdag); sæt("fredag13", ud === 5 && d === 13); sæt("weekend", ud === 0 || ud === 6); sæt("fredagaften", ud === 5 && t > 17); sæt("mandagmorgen", ud === 1 && t < 11);
    const måne = K.måne(nu.getTime()); sæt("fuldmåne", Math.abs(måne - 0.5) < 0.035); sæt("nymåne", måne < 0.03 || måne > 0.97);
    return s;
  };

  // Pynt, der bare står der i perioden. hus = øjebliksbillede fra huset.js, g = geometri og lys fra skærmen
  // Julelysene hænger på det sorte hegn om fliserne: ned langs tværhegnet og hen til plænen, i buer fra stolpe til stolpe.
  // Stolperne står for hver 1,85 m som i black() i familieskaerm.js
  const bue = (fra, til, punkt) => { const l = [], n = Math.max(2, Math.round((til - fra) / 0.46)); for (let i = 0; i < n; i++) l.push(punkt(fra + ((til - fra) * i) / n, 1.36 - Math.sin((i / n) * Math.PI) * 0.2)); return l; };
  const HEGNSLYS = [...[[8, 9.85], [9.85, 11.7], [11.7, 13.55], [13.55, 14.25]].flatMap(([a, b]) => bue(a, b, (y, z) => [10.8, y, z])), ...[[10.8, 12.5], ...[0, 1, 2, 3, 4, 5, 6].map((i) => [12.5 + i * 1.85, 14.35 + i * 1.85])].flatMap(([a, b]) => bue(a, b, (x, z) => [x, 14.3, z])), [25.45, 14.3, 1.36]];

  K.pynt = (s, hus, g) => {
    const l = [], ny = (id, type, x, y, mere) => l.push({ id: "pynt_" + id, type, x, y, z: 0, ...mere });
    (K.SKÅLE || []).forEach((q, i) => ny("skål" + i, "skål", q.x, q.y, { fyld: 0.8, skala: 0.85 })); if (K.VAND) ny("vand", "skål", K.VAND.x, K.VAND.y, { vand: true, skala: 0.85 });
    if (s.has("juletræ")) { ny("juletræ", "juletræ", 25.75, 7.25, { h: 1.55 }); ny("gave1", "gave", 25.15, 7.3, { f: "#885359", g: "#e2c25a", h: 0.2, b: 0.3 }); ny("gave2", "gave", 25.45, 6.75, { f: "#6d8883", g: "#f4f1ea", b: 0.36, h: 0.16, v: 0.4 }); }
    if (s.has("juletid")) { ny("lys1", "lyskæde", 18.5, 14.3, { punkter: HEGNSLYS, frit: true }); const q = []; for (let i = 0; i <= 17; i++) q.push([20.4 + i * 0.35, 12.45, 1.22 - Math.abs(Math.sin(i * 0.8)) * 0.12]); ny("lys2", "lyskæde", 23, 12.45, { punkter: q, frit: true }); }
    if (s.has("advent")) ny("krans", "lys", K.BORD.x, K.BORD.y, { z: K.BORD.z, antal: 4, slukket: K.adventslys(g.nu), f: "#885359", møbel: true });
    if (s.has("halloween")) { ny("græskar1", "græskar", 8.3, 8.75); ny("græskar2", "græskar", 14.2, 10.6); ny("græskar3", "græskar", 7.6, 9.1, { lille: true }); }
    if (s.has("påske")) { for (let i = 0; i < 4; i++) ny("æg" + i, "æg", 14 + i * 1.1, 10.7 + (i % 2) * 0.4, { f: ["#e9c46a", "#abd6df", "#d98a9a", "#8fb3ad"][i], f2: "#fff" }); }
    if (s.has("flagdag") && !g.night) ny("flagstang", "flagstang", 28.6, 1.2);
    if (s.has("fødselsdag")) { ny("kage", "kage", K.BORD.x, K.BORD.y, { z: K.BORD.z, flag: true, møbel: true }); for (let i = 0; i < 3; i++) ny("ballon" + i, "ballon", 16.65 + i * 0.28, 9.35, { f: ["#885359", "#abd6df", "#a6984f"][i], n: i * 2 }); }
    if (s.has("lysfest")) for (const [i, o] of (g.hs?.openings || []).filter((o) => o.k === "win" && o.h != null).slice(0, 7).entries()) ny("fred" + i, "lys", (o.a + o.b) / 2, o.h + (o.h < 1 ? 0.3 : -0.3), { antal: 2 });
    if (s.has("sankthans") && !hus.regn) ny("bål", "bål", 30.2, 4.6, { k: 2 });
    if (hus.regn && !hus.frost) { ny("pyt1", "pyt", 13.9, 11.6); ny("pyt2", "pyt", 4.4, 10.8); ny("pyt3", "pyt", 29.3, 9.2); }
    if (hus.sneLigger && !s.has("sommer")) ny("snemand", "snemand", 31, 3.2, {});
    return l;
  };
  K.adventslys = (nu) => { // hvor mange af de fire lys der endnu ikke er tændt
    const y = nu.getFullYear(), jul = new Date(y, 11, 24), a4 = new Date(y, 11, 24 - (jul.getDay() || 7) + (jul.getDay() === 0 ? 7 : 0)); let n = 0; for (let i = 0; i < 4; i++) if (nu >= new Date(y, 11, a4.getDate() - 21 + i * 7)) n++; return 4 - n;
  };
};
