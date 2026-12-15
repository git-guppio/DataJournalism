/* Dashboard per lo staff (dashboard.html): applicazione a schermo intero con menu laterale.
   Pagine: Home (panoramica della regione), Confronto tra regioni, Esplora un indicatore, Download, Info.
   La regione scelta nella barra in alto vale per tutte le pagine; pagina e scelte stanno nell'indirizzo.
   Dati da window.ITAMI (data/dati.js), gli stessi della storia e del dossier. */
(function () {
  const D = window.ITAMI;
  const REG = D.regioni, IND = D.indicatori;
  const PER_KEY = new Map(REG.map(r => [r.key, r]));
  const $ = id => document.getElementById(id);

  const it = d3.formatLocale({ decimal: ",", thousands: ".", grouping: [3], currency: ["€", ""] });
  const f0 = it.format(",.0f"), f1 = it.format(",.1f");
  const segno = v => (v >= 0 ? "+" : "−") + f1(Math.abs(v));

  /* ---------- metadati ---------- */
  const NORD = ["Piemonte", "Valle d'Aosta", "Lombardia", "Trentino-Alto Adige", "Veneto", "Friuli-Venezia Giulia", "Liguria", "Emilia-Romagna"];
  const CENTRO = ["Toscana", "Umbria", "Marche", "Lazio"];
  const SIGLA = { "Trentino-Alto Adige": "TAA", "Valle d'Aosta": "VDA", "Umbria": "UMB", "Friuli-Venezia Giulia": "FVG",
    "Emilia-Romagna": "EMR", "Toscana": "TOS", "Marche": "MAR", "Veneto": "VEN", "Lombardia": "LOM", "Sardegna": "SAR",
    "Molise": "MOL", "Abruzzo": "ABR", "Lazio": "LAZ", "Basilicata": "BAS", "Liguria": "LIG", "Piemonte": "PIE",
    "Puglia": "PUG", "Calabria": "CAL", "Sicilia": "SIC", "Campania": "CAM" };
  const UNITA_BREVE = {
    SIC_1: "per 100.000 bambini", SIC_2: "anni", SIC_3: "% di misurazioni", URB_1: "m²/ab.",
    URB_2: "km/100 km²", URB_3: "posti-km/ab.", SER_1: "posti/100 bambini", SER_2: "punti",
    SER_3: "bambini/pediatra", LIB_1: "per 10.000 ab.", LIB_2: "per 100.000 ab.", LIB_3: "per 100.000 ab.",
  };
  const FONTE = {
    SIC_1: "Istat, Incidenti stradali in Italia 2023; popolazione 0-14 al 1° gennaio 2023 (POSAS)",
    SIC_2: "Istat, BES dei territori, edizione 2025",
    SIC_3: "Istat, BES – Rapporto nazionale (comuni capoluogo)",
    URB_1: "Istat, BES dei territori, edizione 2025 (comuni capoluogo)",
    URB_2: "Istat, Dati ambientali nelle città 2023 – Mobilità urbana ed Energia (comuni capoluogo)",
    URB_3: "Istat, BES dei territori, edizione 2025 (comuni capoluogo)",
    SER_1: "Istat, Offerta di nidi e servizi integrativi per la prima infanzia 2023",
    SER_2: "Istat, BES dei territori 2025: scuola dell'infanzia e competenze INVALSI (sub-indice)",
    SER_3: "Ministero della Salute, Annuario statistico del SSN 2023",
    LIB_1: "Istat, Report Non Profit 2023",
    LIB_2: "Istat, Noi Italia 2026 (dati 2022)",
    LIB_3: "Istat, Noi Italia 2026 (dati 2022)",
  };
  const AVVISO = {
    SIC_1: "Nelle regioni piccole i casi sono pochi (0 in Molise, 3 in Valle d'Aosta): il tasso è instabile.",
    SIC_3: "Dati dei soli comuni capoluogo.",
    URB_1: "Dati dei soli comuni capoluogo; distribuzione molto sbilanciata (Trentino-Alto Adige e Molise oltre 300 m²).",
    URB_2: "Dati dei soli comuni capoluogo.", URB_3: "Dati dei soli comuni capoluogo.",
    SER_3: "Conta i residenti di 0-13 anni, ma la scelta del pediatra è obbligatoria solo fino a 6 anni.",
    LIB_2: "Dato 2022, l'ultimo disponibile.", LIB_3: "Dato 2022, l'ultimo disponibile.",
  };
  const NOME_DOM = Object.fromEntries(D.domini.map(d => [d.id, d.nome]));
  const ind = c => IND.find(i => i.codice === c);
  const negativo = c => ind(c).polarita === "-";
  const fmtVal = (c, v) => (["URB_3", "SER_3"].includes(c) ? f0(v) : f1(v));
  const NOME_FASCIA = { sotto: "sotto la media", "in linea": "in linea con la media", sopra: "sopra la media" };
  const CLASSE_FASCIA = { sotto: "f-sotto", "in linea": "f-linea", sopra: "f-sopra" };
  const HEX_FASCIA = { sotto: "#86b6ef", "in linea": "#2a78d6", sopra: "#104281" };
  const colDiv = d3.scaleDiverging([86, 100, 114], d3.piecewise(d3.interpolateLab, ["#b8322f", "#eaa79f", "#f0efec", "#9ec5f4", "#1c5cab"])).clamp(true);
  const AMBRA = "#e0a526", COL_A = "#2d5277", COL_B = "#d9822b";

  // statistiche per regione
  REG.forEach(r => {
    r.area = NORD.includes(r.nome) ? "Nord" : CENTRO.includes(r.nome) ? "Centro" : "Mezzogiorno";
    const z = IND.map(i => r.z[i.codice]);
    r.media = d3.mean(z); r.penalita = r.media - r.itami;
    const ord = IND.slice().sort((a, b) => r.z[a.codice] - r.z[b.codice]);
    r.prio = ord.slice(0, 2).map(i => i.codice); r.forza = ord[ord.length - 1].codice;
  });
  REG.slice().sort((a, b) => b.penalita - a.penalita).forEach((r, i) => { r.rankPen = i + 1; });
  const posInd = (r, c) => REG.filter(x => x.z[c] > r.z[c]).length + 1;   // posizione su 20 nell'indicatore (1 = migliore)

  /* ---------- stato condiviso, letto e scritto nell'indirizzo ---------- */
  const PAGINE = ["home", "confronto", "esplora", "download", "info"];
  const q = new URLSearchParams(location.search);
  const trova = k => k && REG.find(r => r.key.trim() === k.trim().toLowerCase());
  const stato = {
    pagina: PAGINE.includes(location.hash.slice(1)) ? location.hash.slice(1) : "home",
    sel: (trova(q.get("regione")) || PER_KEY.get("piemon")).key,
    b: (trova(q.get("b")) || PER_KEY.get("toscan")).key,
    ind: IND.some(i => i.codice === q.get("ind")) ? q.get("ind") : "SER_1",
    unita: q.get("unita") === "punteggi" ? "punteggi" : "valori",
    unitaTab: "valori",
  };
  if (stato.b === stato.sel) stato.b = stato.sel === "trenti" ? "toscan" : "trenti";
  const urlVista = () => {
    const p = new URLSearchParams({ regione: stato.sel.trim() });
    if (stato.pagina === "confronto") p.set("b", stato.b.trim());
    if (stato.pagina === "esplora") { p.set("ind", stato.ind); p.set("unita", stato.unita); }
    return `${location.origin}${location.pathname}?${p}#${stato.pagina}`;
  };
  function salvaUrl() { try { history.replaceState(null, "", urlVista().replace(location.origin, "")); } catch (e) { /* file:// */ } }
  function registraKPI(evento, dati) { console.debug("[KPI]", evento, dati || ""); }

  /* ---------- tooltip ---------- */
  const tip = d3.select("body").append("div").attr("class", "tooltip").attr("role", "status");
  function mostraTip(ev, html) {
    tip.html(html).style("opacity", 1);
    const w = tip.node().offsetWidth, h = tip.node().offsetHeight;
    let x = ev.clientX + 14, y = ev.clientY + 14;
    if (x + w > innerWidth - 8) x = ev.clientX - w - 14;
    if (y + h > innerHeight - 8) y = ev.clientY - h - 14;
    tip.style("left", x + "px").style("top", y + "px");
  }
  const nascondiTip = () => tip.style("opacity", 0);
  const conTip = (sel, html) => sel.on("pointerenter pointermove", (ev, d) => mostraTip(ev, html(d))).on("pointerleave", nascondiTip);

  /* ---------- aiuti per i grafici ---------- */
  function tela(id, etichetta) {
    const el = $(id); el.innerHTML = "";
    const w = Math.max(220, el.clientWidth), h = Math.max(120, el.clientHeight);
    const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("preserveAspectRatio", "xMidYMid meet")
      .attr("role", "img").attr("aria-label", etichetta);
    return { svg, w, h };
  }
  function mappa(id, colore, etichetta, tipHtml) {
    const { svg, w, h } = tela(id, etichetta);
    const proj = d3.geoIdentity().reflectY(true).fitExtent([[4, 4], [w - 4, h - 4]], D.geo), path = d3.geoPath(proj);
    const reg = f => PER_KEY.get(f.properties.key);
    svg.append("g").selectAll("path").data(D.geo.features).join("path").attr("class", "reg-mappa").attr("d", path)
      .attr("fill", f => colore(reg(f))).attr("tabindex", 0).attr("role", "button")
      .attr("aria-label", f => `${reg(f).nome}: selezionare`)
      .call(conTip, f => tipHtml(reg(f)))
      .on("click", (ev, f) => seleziona(f.properties.key, "mappa"))
      .on("keydown", (ev, f) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); seleziona(f.properties.key, "mappa"); } });
    const fs = D.geo.features.find(f => f.properties.key === stato.sel);
    svg.append("path").attr("d", path(fs)).attr("fill", "none").attr("stroke", AMBRA).attr("stroke-width", 3).attr("pointer-events", "none");
    const [cx, cy] = path.centroid(fs);
    svg.append("text").attr("x", cx).attr("y", cy).attr("text-anchor", "middle").attr("dy", "0.35em").attr("class", "sel-et")
      .attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 3).attr("pointer-events", "none").text(SIGLA[PER_KEY.get(stato.sel).nome]);
  }
  const schedaTipItami = r => `<b>${r.nome}</b>ITAMI ${f1(r.itami)} · ${r.rank}ª su 20<br>${NOME_FASCIA[r.fascia]}`;
  // barre divergenti da 100, raggruppate per area; serie = [{chiave, colore, valore(c)}]
  function barreIndicatori(id, regione, serie, etichetta, conSimboli) {
    const { svg, w, h } = tela(id, etichetta);
    const righe = [];
    D.domini.forEach(dom => { righe.push({ tipo: "dom", dom }); IND.filter(i => i.dominio === dom.id).forEach(i => righe.push({ tipo: "ind", i })); });
    const stretto = w < 460;
    const m = { t: 16, r: 44, b: 4, l: stretto ? 118 : 168 };
    const passo = (h - m.t - m.b) / righe.length;
    const tutti = serie.flatMap(s => IND.map(i => s.valore(i.codice)));
    const lim = Math.max(14, d3.max(tutti, v => Math.abs(v - 100)) * 1.05);
    const x = d3.scaleLinear().domain([100 - lim, 100 + lim]).range([m.l, w - m.r]);
    svg.append("g").attr("class", "asse").attr("transform", `translate(0,${m.t - 4})`)
      .call(d3.axisTop(x).ticks(stretto ? 4 : 7).tickSize(0).tickFormat(f0)).call(g => g.select(".domain").remove());
    svg.append("line").attr("class", "asse-cento").attr("x1", x(100)).attr("x2", x(100)).attr("y1", m.t - 2).attr("y2", h - m.b);
    const g = svg.append("g").selectAll("g").data(righe).join("g").attr("transform", (d, k) => `translate(0,${m.t + passo * (k + .5)})`);
    g.filter(d => d.tipo === "dom").append("text").attr("class", "ind-dom").attr("x", 0).attr("dy", "0.35em").text(d => NOME_DOM[d.dom.id]);
    const gi = g.filter(d => d.tipo === "ind");
    gi.append("text").attr("x", m.l - 8).attr("dy", "0.35em").attr("text-anchor", "end")
      .attr("class", d => "ind-nome" + (conSimboli && (regione.forza === d.i.codice || regione.prio.includes(d.i.codice)) ? " forte" : ""))
      .text(d => (conSimboli ? (regione.forza === d.i.codice ? "★ " : regione.prio.includes(d.i.codice) ? "▲ " : "") : "") + d.i.breve);
    const bh = Math.min(16, passo * .62) / serie.length;
    serie.forEach((s, k) => {
      const off = (k - (serie.length - 1) / 2) * (bh + 1);
      gi.append("rect").attr("y", off - bh / 2).attr("height", bh)
        .attr("x", d => Math.min(x(100), x(s.valore(d.i.codice)))).attr("width", d => Math.abs(x(s.valore(d.i.codice)) - x(100)))
        .attr("fill", d => s.colore ? s.colore : colDiv(s.valore(d.i.codice))).attr("rx", 2)
        .call(conTip, d => { const r = PER_KEY.get(s.chiave);
          return `<b>${r.nome} · ${d.i.breve}</b>${fmtVal(d.i.codice, r.valori[d.i.codice])} ${UNITA_BREVE[d.i.codice]} (media ${fmtVal(d.i.codice, D.medie_regioni[d.i.codice])})<br>punteggio ${f1(r.z[d.i.codice])} · ${posInd(r, d.i.codice)}ª su 20`; });
      if (serie.length === 1) gi.append("text").attr("class", "val").attr("x", w - m.r + 6).attr("dy", "0.35em").text(d => f1(s.valore(d.i.codice)));
    });
  }
  function barreDomini(id, serie, etichetta) {
    const { svg, w, h } = tela(id, etichetta);
    const m = { t: 16, r: 44, b: 4, l: w < 400 ? 104 : 140 }, passo = (h - m.t - m.b) / D.domini.length;
    const tutti = serie.flatMap(s => D.domini.map(d => PER_KEY.get(s.chiave).domini[d.id]));
    const lim = Math.max(10, d3.max(tutti, v => Math.abs(v - 100)) * 1.1);
    const x = d3.scaleLinear().domain([100 - lim, 100 + lim]).range([m.l, w - m.r]);
    svg.append("g").attr("class", "asse").attr("transform", `translate(0,${m.t - 4})`)
      .call(d3.axisTop(x).ticks(5).tickSize(0).tickFormat(f0)).call(g => g.select(".domain").remove());
    svg.append("line").attr("class", "asse-cento").attr("x1", x(100)).attr("x2", x(100)).attr("y1", m.t - 2).attr("y2", h - m.b);
    const g = svg.append("g").selectAll("g").data(D.domini).join("g").attr("transform", (d, k) => `translate(0,${m.t + passo * (k + .5)})`);
    g.append("text").attr("class", "ind-nome").attr("x", m.l - 8).attr("dy", "0.35em").attr("text-anchor", "end").text(d => d.nome);
    const bh = Math.min(22, passo * .6) / serie.length;
    serie.forEach((s, k) => {
      const r = PER_KEY.get(s.chiave), off = (k - (serie.length - 1) / 2) * (bh + 1);
      g.append("rect").attr("y", off - bh / 2).attr("height", bh).attr("rx", 2)
        .attr("x", d => Math.min(x(100), x(r.domini[d.id]))).attr("width", d => Math.abs(x(r.domini[d.id]) - x(100)))
        .attr("fill", d => s.colore || colDiv(r.domini[d.id])).call(conTip, d => `<b>${r.nome} · ${d.nome}</b>punteggio medio ${f1(r.domini[d.id])}`);
      if (serie.length === 1) g.append("text").attr("class", "val").attr("x", w - m.r + 6).attr("dy", "0.35em").text(d => f1(r.domini[d.id]));
    });
  }

  /* ===================== HOME ===================== */
  function kpiCard(et, val, sub, classe) {
    return `<div class="kpi ${classe || ""}"><span class="k-et">${et}</span><span class="k-val ${/^[\d−+<]/.test(val) ? "" : "testo"}">${val}</span><span class="k-sub">${sub}</span></div>`;
  }
  function home() {
    const r = PER_KEY.get(stato.sel), d = r.itami - 100;
    const sopra = IND.filter(i => r.z[i.codice] > 100).length, moltoSotto = IND.filter(i => r.z[i.codice] < 90).length;
    const voce = c => ind(c).breve;
    const dett = c => `${fmtVal(c, r.valori[c])} ${UNITA_BREVE[c]} (media ${fmtVal(c, D.medie_regioni[c])})`;
    $("h-kpi").innerHTML = [
      kpiCard("Punteggio ITAMI", f1(r.itami), `<span class="${d >= 0 ? "su" : "giu"}">${d >= 0 ? "▲" : "▼"} ${segno(d)}</span> rispetto a 100`, CLASSE_FASCIA[r.fascia]),
      kpiCard("Posizione", `${r.rank}ª <small>su 20</small>`, NOME_FASCIA[r.fascia], CLASSE_FASCIA[r.fascia]),
      kpiCard("Indicatori sopra la media", `${sopra} <small>su 12</small>`, `${12 - sopra} sotto, di cui ${moltoSotto} oltre 10 punti sotto`),
      kpiCard("Squilibrio", `−${f1(r.penalita)}`, `punti tolti alla media dei 12 punteggi (${f1(r.media)}); ${r.rankPen}ª su 20 per squilibrio (1ª = la più squilibrata)`),
      kpiCard("Punto di forza", voce(r.forza), dett(r.forza)),
      kpiCard("Priorità", r.prio.map(voce).join(" · "), r.prio.map(dett).join("; ")),
    ].join("");
    mappa("h-mappa", x => HEX_FASCIA[x.fascia], "Mappa delle regioni per fascia di punteggio ITAMI", schedaTipItami);
    $("h-mappa-leg").innerHTML = [["sopra", "sopra 101"], ["in linea", "99-101"], ["sotto", "sotto 99"]]
      .map(([f, t]) => `<span><i style="background:${HEX_FASCIA[f]}"></i>${NOME_FASCIA[f]} (${t})</span>`).join("") + `<span><i class="sel"></i>${r.nome}</span>`;
    $("h-ind-tit").textContent = `${r.nome}: i 12 indicatori rispetto alla media delle regioni`;
    barreIndicatori("h-indicatori", r, [{ chiave: r.key, valore: c => r.z[c] }], `Punteggi dei 12 indicatori di ${r.nome}`, true);
    barreDomini("h-domini", [{ chiave: r.key }], `Punteggi delle 4 aree di ${r.nome}`);
    posizione(r);
    tre(r);
  }
  function posizione(r) {
    $("h-pos-tit").textContent = `${r.nome} è ${r.rank}ª su 20`;
    const { svg, w, h } = tela("h-posizione", "Punteggio ITAMI delle 20 regioni");
    const m = { l: 10, r: 10, t: 10, b: 24 };
    const x = d3.scaleLinear().domain([90, 107]).range([m.l, w - m.r]);
    [["sotto", 90, 99], ["in linea", 99, 101], ["sopra", 101, 107]].forEach(([f, a, b]) =>
      svg.append("rect").attr("x", x(a)).attr("width", x(b) - x(a)).attr("y", m.t).attr("height", h - m.t - m.b).attr("fill", HEX_FASCIA[f]).attr("opacity", .12));
    svg.append("g").attr("class", "asse").attr("transform", `translate(0,${h - m.b})`).call(d3.axisBottom(x).tickValues([90, 95, 99, 101, 105]).tickSize(3).tickFormat(f0));
    // punti impilati quando sono vicini
    const rr = Math.max(4, Math.min(7, (h - m.t - m.b) / 9)), corsie = [];
    const ord = REG.slice().sort((a, b) => a.itami - b.itami);
    ord.forEach(d => { const px = x(d.itami); let k = 0; while ((corsie[k] ?? -99) > px - 2 * rr - 1) k++; corsie[k] = px; d._k = k; });
    const base = h - m.b - rr - 3;
    const g = svg.append("g").selectAll("circle").data(ord).join("circle").attr("cx", d => x(d.itami)).attr("cy", d => base - d._k * (2 * rr + 1))
      .attr("r", rr).attr("fill", d => d.key === stato.sel ? AMBRA : HEX_FASCIA[d.fascia]).attr("stroke", "#fff").style("cursor", "pointer")
      .call(conTip, schedaTipItami).on("click", (ev, d) => seleziona(d.key, "posizione"));
    g.filter(d => d.key === stato.sel).raise();
    const sx = x(r.itami), sy = base - r._k * (2 * rr + 1), ty = m.t + 12;
    svg.insert("line", "g").attr("x1", sx).attr("x2", sx).attr("y1", ty + 4).attr("y2", sy - rr).attr("stroke", AMBRA).attr("stroke-width", 1.5);
    svg.append("text").attr("x", sx).attr("y", ty).attr("text-anchor", sx > w - 70 ? "end" : sx < 70 ? "start" : "middle").attr("class", "sel-et")
      .attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 3).text(`${r.nome} ${f1(r.itami)}`);
  }
  function tre(r) {
    $("h-tre").innerHTML = "";
    ["SER_1", "SER_3", "URB_1"].forEach(c => {
      const v = r.valori[c], md = D.medie_regioni[c], pos = posInd(r, c);
      const card = d3.select("#h-tre").append("div").attr("class", "tre-card");
      card.append("span").attr("class", "t-nome").text(ind(c).breve);
      card.append("span").attr("class", "t-val").text(fmtVal(c, v));
      card.append("span").attr("class", "t-unita").text(UNITA_BREVE[c]);
      card.append("span").attr("class", "t-cfr").text(`media ${fmtVal(c, md)} · ${pos}ª su 20`);
      const vals = REG.map(x => x.valori[c]), W = 200, H = 26;
      const x = d3.scaleLinear().domain(negativo(c) ? [d3.max(vals), d3.min(vals)] : d3.extent(vals)).range([4, W - 4]);
      const s = card.append("svg").attr("viewBox", `0 0 ${W} ${H + 10}`).attr("aria-hidden", "true");
      s.append("line").attr("x1", 4).attr("x2", W - 4).attr("y1", H / 2).attr("y2", H / 2).attr("stroke", "#dde3eb").attr("stroke-width", 6).attr("stroke-linecap", "round");
      s.selectAll("circle.o").data(REG).join("circle").attr("cx", d => x(d.valori[c])).attr("cy", H / 2).attr("r", 2.4).attr("fill", "#9fb2c8");
      s.append("line").attr("x1", x(md)).attr("x2", x(md)).attr("y1", 3).attr("y2", H - 3).attr("stroke", "#14263c").attr("stroke-width", 1.5);
      s.append("circle").attr("cx", x(v)).attr("cy", H / 2).attr("r", 6).attr("fill", AMBRA).attr("stroke", "#fff").attr("stroke-width", 1.5);
      s.append("text").attr("x", 4).attr("y", H + 8).attr("font-size", 8).text("peggio");
      s.append("text").attr("x", W - 4).attr("y", H + 8).attr("font-size", 8).attr("text-anchor", "end").text("meglio");
    });
  }

  /* ===================== CONFRONTO ===================== */
  function confronto() {
    const a = PER_KEY.get(stato.sel), b = PER_KEY.get(stato.b);
    $("c-nome-a").textContent = a.nome; $("f-regione-b").value = b.key;
    d3.select("#f-regione-b").selectAll("option").property("disabled", function () { return this.value === a.key; });
    const coppia = (va, vb) => `<span class="k-coppia"><span><i class="pallino a"></i>${va}</span><span><i class="pallino b"></i>${vb}</span></span>`;
    const sopra = r => IND.filter(i => r.z[i.codice] > 100).length;
    $("c-kpi").innerHTML = [
      kpiCard("Punteggio ITAMI", coppia(f1(a.itami), f1(b.itami)), `differenza ${segno(a.itami - b.itami)} punti`),
      kpiCard("Posizione", coppia(`${a.rank}ª`, `${b.rank}ª`), `${NOME_FASCIA[a.fascia]} · ${NOME_FASCIA[b.fascia]}`),
      kpiCard("Indicatori sopra la media", coppia(sopra(a), sopra(b)), "su 12"),
      kpiCard("Squilibrio", coppia(`−${f1(a.penalita)}`, `−${f1(b.penalita)}`), "punti tolti alla media dei 12 punteggi"),
    ].join("");
    const meglioA = IND.filter(i => a.z[i.codice] > b.z[i.codice]);
    const dist = IND.slice().sort((x, y) => Math.abs(b.z[y.codice] - a.z[y.codice]) - Math.abs(b.z[x.codice] - a.z[x.codice]))[0];
    const chi = a.z[dist.codice] > b.z[dist.codice] ? a : b, altra = chi === a ? b : a;
    $("c-sintesi").innerHTML = `<strong>${a.nome}</strong> è avanti in <strong>${meglioA.length}</strong> indicatori su 12, <strong>${b.nome}</strong> in ${12 - meglioA.length}. ` +
      `Il distacco maggiore è su ${dist.breve.toLowerCase()}, a favore di ${chi.nome}: ` +
      `${fmtVal(dist.codice, chi.valori[dist.codice])} contro ${fmtVal(dist.codice, altra.valori[dist.codice])} ${UNITA_BREVE[dist.codice]}.`;
    $("c-ind-tit").textContent = `${a.nome} e ${b.nome}: i 12 indicatori`;
    barreIndicatori("c-indicatori", a, [{ chiave: a.key, colore: COL_A, valore: c => a.z[c] }, { chiave: b.key, colore: COL_B, valore: c => b.z[c] }],
      `Punteggi dei 12 indicatori di ${a.nome} e ${b.nome}`, false);
    barreDomini("c-domini", [{ chiave: a.key, colore: COL_A }, { chiave: b.key, colore: COL_B }], `Punteggi delle 4 aree di ${a.nome} e ${b.nome}`);
    const t = d3.select("#c-valori"); t.html("");
    t.append("thead").append("tr").html(`<th>Indicatore</th><th class="n"><i class="pallino a"></i> ${SIGLA[a.nome]}</th><th class="n"><i class="pallino b"></i> ${SIGLA[b.nome]}</th><th class="n">Media</th><th>Unità</th>`);
    const tb = t.append("tbody");
    D.domini.forEach(dom => {
      tb.append("tr").attr("class", "dom").html(`<td colspan="5">${dom.nome}</td>`);
      IND.filter(i => i.dominio === dom.id).forEach(i => {
        const c = i.codice, ma = a.z[c] > b.z[c], mb = b.z[c] > a.z[c];
        tb.append("tr").html(`<td>${i.breve}</td><td class="n ${ma ? "meglio" : ""}">${fmtVal(c, a.valori[c])}</td><td class="n ${mb ? "meglio" : ""}">${fmtVal(c, b.valori[c])}</td><td class="n">${fmtVal(c, D.medie_regioni[c])}</td><td>${UNITA_BREVE[c]}</td>`);
      });
    });
  }

  /* ===================== ESPLORA ===================== */
  const punteggi = () => stato.unita === "punteggi";
  const valore = r => punteggi() ? r.z[stato.ind] : r.valori[stato.ind];
  const fmt = v => punteggi() ? f1(v) : fmtVal(stato.ind, v);
  const rifEsp = () => punteggi() ? 100 : D.medie_regioni[stato.ind];
  function coloreEsp(r) {
    if (punteggi()) return colDiv(r.z[stato.ind]);
    const v = REG.map(x => x.valori[stato.ind]);
    return d3.scaleSequential(d3.interpolateRgb("#dbe8f8", "#0d366b")).domain(negativo(stato.ind) ? [d3.max(v), d3.min(v)] : d3.extent(v))(r.valori[stato.ind]);
  }
  function esplora() {
    const I = ind(stato.ind), r = PER_KEY.get(stato.sel), c = stato.ind;
    $("f-ind").value = c;
    const ord = REG.slice().sort((x, y) => y.z[c] - x.z[c]), primo = ord[0], ultimo = ord[19], pos = posInd(r, c);
    const u = punteggi() ? "punteggio (100 = media delle regioni)" : I.unita;
    $("e-scheda").innerHTML = `<h3>${I.breve}</h3><dl>` +
      `<dt>Che cosa</dt><dd>${I.etichetta}</dd><dt>Unità</dt><dd>${I.unita}</dd><dt>Verso</dt><dd>${negativo(c) ? "un valore alto è un male (meno è meglio)" : "un valore alto è un bene"}</dd>` +
      `<dt>Area</dt><dd>${NOME_DOM[I.dominio]}</dd><dt>Fonte</dt><dd>${FONTE[c]}, anno 2023</dd>` +
      `<dt>Media</dt><dd>${fmtVal(c, D.medie_regioni[c])} ${UNITA_BREVE[c]}</dd>` +
      `<dt>Migliore</dt><dd>${primo.nome} (${fmtVal(c, primo.valori[c])})</dd><dt>Peggiore</dt><dd>${ultimo.nome} (${fmtVal(c, ultimo.valori[c])})</dd>` +
      `<dt>${r.nome}</dt><dd><strong>${fmtVal(c, r.valori[c])} ${UNITA_BREVE[c]}</strong>, ${pos}ª su 20</dd></dl>` +
      (AVVISO[c] ? `<p class="avviso">${AVVISO[c]}</p>` : "");
    $("e-mappa-tit").textContent = `${I.breve}: la mappa`;
    $("e-mappa-sot").textContent = `${punteggi() ? "Punteggio standardizzato" : I.unita}, 2023.${negativo(c) ? " Più scuro = situazione migliore, cioè valore più basso." : " Più scuro = situazione migliore."}`;
    mappa("e-mappa", coloreEsp, `Mappa delle regioni per ${I.breve}`, x => `<b>${x.nome}</b>${I.breve}: ${fmtVal(c, x.valori[c])} ${UNITA_BREVE[c]}<br>punteggio ${f1(x.z[c])} · ${posInd(x, c)}ª su 20`);
    $("e-mappa-leg").innerHTML = punteggi()
      ? `<span>peggio della media</span><span><i class="grad" style="background:linear-gradient(90deg,#b8322f,#eaa79f,#f0efec,#9ec5f4,#1c5cab)"></i></span><span>meglio</span><span><i class="sel"></i>${r.nome}</span>`
      : `<span>situazione peggiore</span><span><i class="grad" style="background:linear-gradient(90deg,#dbe8f8,#0d366b)"></i></span><span>migliore</span><span><i class="sel"></i>${r.nome}</span>`;
    // classifica
    $("e-class-tit").textContent = `Prima ${primo.nome}, ultima ${ultimo.nome}; ${r.nome} ${pos}ª`;
    $("e-class-sot").textContent = `${u}; asta dalla ${punteggi() ? "media (100)" : "media delle regioni"}.${negativo(c) ? " In testa i valori più bassi." : ""}`;
    const { svg, w, h } = tela("e-classifica", `Classifica delle regioni per ${I.breve}`);
    const stretto = w < 380, m = { t: 18, r: 46, b: 4, l: stretto ? 86 : 132 }, passo = (h - m.t - m.b) / 20;
    const x = d3.scaleLinear().domain(d3.extent(ord.map(valore).concat(rifEsp()))).nice().range([m.l, w - m.r]);
    svg.append("g").attr("class", "asse").attr("transform", `translate(0,${m.t - 4})`)
      .call(d3.axisTop(x).ticks(stretto ? 3 : 5).tickSize(0).tickFormat(v => Number.isInteger(v) ? f0(v) : fmt(v))).call(g => g.select(".domain").remove());
    svg.append("line").attr("class", "rif").attr("x1", x(rifEsp())).attr("x2", x(rifEsp())).attr("y1", m.t - 2).attr("y2", h - m.b);
    const g = svg.append("g").selectAll("g").data(ord).join("g").attr("transform", (d, k) => `translate(0,${m.t + passo * (k + .5)})`).style("cursor", "pointer")
      .call(conTip, d => `<b>${d.nome}</b>${fmtVal(c, d.valori[c])} ${UNITA_BREVE[c]} · punteggio ${f1(d.z[c])}`).on("click", (ev, d) => seleziona(d.key, "classifica"));
    g.append("rect").attr("x", 0).attr("y", -passo / 2).attr("width", w).attr("height", passo).attr("fill", d => d.key === stato.sel ? "#fbf1db" : "transparent");
    g.append("text").attr("x", m.l - 8).attr("dy", "0.35em").attr("text-anchor", "end").attr("class", d => d.key === stato.sel ? "sel-et" : "ind-nome")
      .text((d, k) => `${k + 1}. ${stretto && d.nome.length > 11 ? SIGLA[d.nome] : d.nome}`);
    g.append("line").attr("x1", x(rifEsp())).attr("x2", d => x(valore(d))).attr("stroke", coloreEsp).attr("stroke-width", 3);
    g.append("circle").attr("cx", d => x(valore(d))).attr("r", Math.min(5, passo * .3)).attr("fill", d => d.key === stato.sel ? AMBRA : coloreEsp(d)).attr("stroke", "#fff");
    g.append("text").attr("class", "val").attr("x", w - m.r + 6).attr("dy", "0.35em").text(d => fmt(valore(d)));
    bande(r);
  }
  function bande(r) {
    $("e-bande-tit").textContent = `Dove si colloca ${r.nome} in ciascun indicatore`;
    const { svg, w, h } = tela("e-bande", `Posizione di ${r.nome} tra la regione peggiore e la migliore nei 12 indicatori`);
    const stretto = w < 560, m = { t: 6, r: stretto ? 64 : 150, b: 12, l: stretto ? 118 : 170 }, passo = (h - m.t - m.b) / IND.length;
    const g = svg.append("g").selectAll("g").data(IND).join("g").attr("class", d => "banda-riga" + (d.codice === stato.ind ? " attiva" : ""))
      .attr("transform", (d, k) => `translate(0,${m.t + passo * k})`).attr("tabindex", 0).attr("role", "button")
      .attr("aria-label", d => `${d.breve}: esplorare questo indicatore`)
      .on("click", (ev, d) => impostaIndicatore(d.codice))
      .on("keydown", (ev, d) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); impostaIndicatore(d.codice); } });
    g.append("rect").attr("class", "banda-bg").attr("x", 0).attr("width", w).attr("height", passo).attr("fill", "transparent").attr("rx", 4);
    const cy = passo / 2;
    g.append("text").attr("x", m.l - 10).attr("y", cy).attr("dy", "0.35em").attr("text-anchor", "end").attr("class", "ind-nome").text(d => d.breve);
    g.each(function (d) {
      const c = d.codice, vals = REG.map(x => x.valori[c]);
      const x = d3.scaleLinear().domain(negativo(c) ? [d3.max(vals), d3.min(vals)] : d3.extent(vals)).range([m.l, w - m.r]);
      const s = d3.select(this);
      s.append("line").attr("x1", m.l).attr("x2", w - m.r).attr("y1", cy).attr("y2", cy).attr("stroke", "#dde3eb").attr("stroke-width", Math.min(10, passo * .4)).attr("stroke-linecap", "round");
      s.selectAll("circle.o").data(REG).join("circle").attr("cx", x0 => x(x0.valori[c])).attr("cy", cy).attr("r", 2.2).attr("fill", "#9fb2c8");
      s.append("line").attr("x1", x(D.medie_regioni[c])).attr("x2", x(D.medie_regioni[c])).attr("y1", cy - passo * .32).attr("y2", cy + passo * .32).attr("stroke", "#14263c").attr("stroke-width", 1.5);
      s.append("circle").attr("cx", x(r.valori[c])).attr("cy", cy).attr("r", Math.min(6, passo * .26)).attr("fill", AMBRA).attr("stroke", "#fff").attr("stroke-width", 1.5)
        .call(conTip, () => `<b>${r.nome} · ${d.breve}</b>${fmtVal(c, r.valori[c])} ${UNITA_BREVE[c]} · ${posInd(r, c)}ª su 20<br>da ${fmtVal(c, negativo(c) ? d3.max(vals) : d3.min(vals))} (peggiore) a ${fmtVal(c, negativo(c) ? d3.min(vals) : d3.max(vals))} (migliore); media ${fmtVal(c, D.medie_regioni[c])}`);
      s.append("text").attr("x", w - m.r + 8).attr("y", cy).attr("dy", "0.35em").attr("class", "val").text(stretto ? `${posInd(r, c)}ª` : `${fmtVal(c, r.valori[c])} · ${posInd(r, c)}ª su 20`);
    });
    svg.append("text").attr("x", m.l).attr("y", h - 1).attr("font-size", 9).text("← peggiore");
    svg.append("text").attr("x", w - m.r).attr("y", h - 1).attr("font-size", 9).attr("text-anchor", "end").text("migliore →");
  }

  /* ===================== DOWNLOAD ===================== */
  let ordTab = { k: "rank", dir: 1 };
  function download() {
    const r = PER_KEY.get(stato.sel);
    $("dl-reg-btn").textContent = `Scarichi la scheda di ${r.nome}`;
    const pun = stato.unitaTab === "punteggi";
    $("dl-tab-sot").textContent = `${pun ? "Punteggi standardizzati (100 = media delle regioni)" : "Valori originali"}, anno 2023. Clicchi un'intestazione per ordinare; in evidenza ${r.nome}.`;
    const cols = [
      { k: "nome", t: "Regione", v: x => x.nome, f: v => v },
      { k: "itami", t: "ITAMI", u: "punteggio", v: x => x.itami, f: f1 },
      { k: "rank", t: "Pos.", v: x => x.rank, f: f0 },
      ...IND.map(i => ({ k: i.codice, t: i.breve, u: pun ? "punteggio" : UNITA_BREVE[i.codice], v: x => pun ? x.z[i.codice] : x.valori[i.codice], f: v => pun ? f1(v) : fmtVal(i.codice, v) })),
    ];
    const tab = d3.select("#dl-tabella"); tab.selectAll("thead, tbody").remove();
    const th = tab.append("thead").append("tr").selectAll("th").data(cols).join("th").attr("scope", "col").attr("tabindex", 0)
      .attr("class", c => c.k === "nome" ? null : "n").html(c => `${c.t}${c.u ? `<small>${c.u}</small>` : ""}`);
    const tb = tab.append("tbody");
    const disegna = () => {
      const c = cols.find(c => c.k === ordTab.k);
      const dati = REG.slice().sort((a, b) => { const va = c.v(a), vb = c.v(b); return (typeof va === "string" ? va.localeCompare(vb, "it") : va - vb) * ordTab.dir; });
      th.attr("aria-sort", d => d.k === ordTab.k ? (ordTab.dir > 0 ? "ascending" : "descending") : null);
      tb.selectAll("tr").data(dati, d => d.key).join("tr").classed("selezionata", d => d.key === stato.sel)
        .selectAll("td").data(x => cols.map(c => ({ v: c.f(c.v(x)), n: c.k !== "nome" }))).join("td").attr("class", d => d.n ? "n" : null).text(d => d.v);
      tb.selectAll("tr").order();
    };
    const ordina = (ev, c) => { ordTab = { k: c.k, dir: ordTab.k === c.k ? -ordTab.dir : (c.k === "nome" || c.k === "rank" ? 1 : -1) }; disegna(); };
    th.on("click", ordina).on("keydown", (ev, c) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ordina(ev, c); } });
    disegna();
  }
  const num = v => String(v).replace(".", ",");
  function salva(nome, righe, legenda) {
    const blob = new Blob(["﻿" + (legenda ? legenda.join("\n") + "\n" : "") + righe.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nome; a.click();
    registraKPI("download", nome);
  }
  const testa = ["# Stessa età, diverse opportunità – ITAMI 2023. Elaborazione di L. Abrusci su dati Istat e Ministero della Salute.",
    "# Punteggi: z-score con media 100 e deviazione standard 10, verso allineato (valori alti = situazione migliore)."];
  function scarica(tipo) {
    if (tipo === "tutti") {
      const intest = ["regione", "ripartizione", "itami", "posizione", "fascia", ...IND.map(i => i.codice), ...IND.map(i => i.codice + "_punteggio")];
      salva("itami_2023.csv", [intest.join(";"), ...REG.slice().sort((a, b) => a.rank - b.rank).map(r =>
        [r.nome, r.area, num(r.itami), r.rank, r.fascia, ...IND.map(i => num(r.valori[i.codice])), ...IND.map(i => num(r.z[i.codice]))].join(";"))],
        testa.concat(IND.map(i => `# ${i.codice}: ${i.etichetta}; unità: ${i.unita}; fonte: ${FONTE[i.codice]}`)));
    } else if (tipo === "regione") {
      const r = PER_KEY.get(stato.sel);
      salva(`itami_2023_${r.key.trim()}.csv`, ["indicatore;codice;area;valore;unita;punteggio;media_regioni;posizione_su_20;fonte",
        ...IND.map(i => [i.breve, i.codice, NOME_DOM[i.dominio], num(r.valori[i.codice]), i.unita, num(r.z[i.codice]), num(D.medie_regioni[i.codice]), posInd(r, i.codice), FONTE[i.codice]].join(";")),
        ["Punteggio ITAMI", "ITAMI", "", num(r.itami), "punteggio composito", "", "99,16", r.rank, "Elaborazione dell'autore"].join(";")],
        testa.concat([`# Regione: ${r.nome} (${r.area}), ${NOME_FASCIA[r.fascia]}`]));
    } else {
      salva("itami_2023_metadati.csv", ["codice;indicatore;descrizione;area;unita;verso;fonte",
        ...IND.map(i => [i.codice, i.breve, i.etichetta, NOME_DOM[i.dominio], i.unita, negativo(i.codice) ? "alto = male" : "alto = bene", FONTE[i.codice]].join(";"))], testa);
    }
  }

  /* ===================== INFO ===================== */
  function info() {
    const t = d3.select("#i-indicatori"); if (!t.select("tbody").empty()) return;
    t.append("thead").append("tr").html("<th>Area</th><th>Indicatore</th><th>Unità</th><th>Verso</th><th>Fonte</th>");
    t.append("tbody").selectAll("tr").data(IND).join("tr").html(i =>
      `<td>${NOME_DOM[i.dominio]}</td><td><b>${i.breve}</b></td><td>${i.unita}</td><td class="verso" title="${negativo(i.codice) ? "un valore alto è un male" : "un valore alto è un bene"}">${negativo(i.codice) ? "−" : "+"}</td><td>${FONTE[i.codice]}</td>`);
  }

  /* ===================== navigazione e aggiornamenti ===================== */
  const DISEGNA = { home, confronto, esplora, download, info };
  function mostra(pagina, registra) {
    stato.pagina = pagina;
    document.querySelectorAll(".pagina").forEach(p => { p.hidden = p.id !== "p-" + pagina; });
    document.querySelectorAll(".menu-voci a[data-pagina]").forEach(a => a.classList.toggle("attiva", a.dataset.pagina === pagina));
    $("titolo-pagina").textContent = $("p-" + pagina).dataset.titolo;
    document.title = `${$("p-" + pagina).dataset.titolo} – Dashboard ITAMI`;
    nascondiTip(); DISEGNA[pagina](); salvaUrl();
    if (registra) registraKPI("pagina", pagina);
  }
  function seleziona(key, origine) {
    if (!PER_KEY.has(key)) return;
    stato.sel = key; $("f-regione").value = key;
    if (stato.b === key) stato.b = key === "trenti" ? "toscan" : "trenti";
    nascondiTip(); DISEGNA[stato.pagina](); salvaUrl();
    if (origine) registraKPI("selezione-" + origine, key);
  }
  function impostaIndicatore(c) { stato.ind = c; nascondiTip(); esplora(); salvaUrl(); registraKPI("indicatore", c); }
  function premi(gruppo, val) { document.querySelectorAll(`#${gruppo} .tasto`).forEach(b => b.setAttribute("aria-pressed", b.dataset.unita === val ? "true" : "false")); }

  document.addEventListener("DOMContentLoaded", () => {
    const opzioni = REG.slice().sort((a, b) => a.nome.localeCompare(b.nome, "it"));
    opzioni.forEach(r => { $("f-regione").add(new Option(r.nome, r.key)); $("f-regione-b").add(new Option(r.nome, r.key)); });
    D.domini.forEach(dom => {
      const og = document.createElement("optgroup"); og.label = dom.nome;
      IND.filter(i => i.dominio === dom.id).forEach(i => og.appendChild(new Option(i.breve, i.codice)));
      $("f-ind").appendChild(og);
    });
    $("f-regione").value = stato.sel; $("f-regione-b").value = stato.b; $("f-ind").value = stato.ind;
    premi("f-unita", stato.unita);

    $("f-regione").addEventListener("change", e => seleziona(e.target.value, "barra"));
    $("f-regione-b").addEventListener("change", e => { stato.b = e.target.value; confronto(); salvaUrl(); registraKPI("confronto-b", stato.b); });
    $("f-ind").addEventListener("change", e => impostaIndicatore(e.target.value));
    document.querySelectorAll("#f-unita .tasto").forEach(b => b.addEventListener("click", () => { stato.unita = b.dataset.unita; premi("f-unita", stato.unita); esplora(); salvaUrl(); }));
    document.querySelectorAll("#f-unita-tab .tasto").forEach(b => b.addEventListener("click", () => { stato.unitaTab = b.dataset.unita; premi("f-unita-tab", stato.unitaTab); download(); }));
    document.querySelectorAll("[data-scarica]").forEach(b => b.addEventListener("click", () => scarica(b.dataset.scarica)));
    $("copia-vista").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(urlVista()); $("esito-copia").textContent = "Link copiato."; }
      catch (e) { $("esito-copia").textContent = urlVista(); }
      registraKPI("copia-link", urlVista());
    });
    const app = $("app"), apri = $("menu-apri");
    // etichette del menu: solo quando e' compresso (aperto, o in alto sugli schermi stretti, i nomi si leggono gia')
    const tip = document.createElement("div");
    tip.className = "menu-tip"; tip.hidden = true; tip.setAttribute("aria-hidden", "true");
    document.body.appendChild(tip);
    const stretto = window.matchMedia("(max-width: 1000px), (max-height: 620px)");   // come in dashboard.css
    const nascondi = () => { tip.hidden = true; };
    const etichetta = el => {
      if (app.classList.contains("menu-aperto") || stretto.matches) return nascondi();
      const b = el.getBoundingClientRect();
      tip.textContent = el === apri ? "Apra il menu" : el.textContent.trim();
      tip.style.left = `${$("menu").getBoundingClientRect().right + 8}px`;
      tip.style.top = `${b.top + b.height / 2}px`;
      tip.hidden = false;
    };
    [apri, ...document.querySelectorAll(".menu-voci a")].forEach(el => {
      el.addEventListener("pointerenter", e => { if (e.pointerType !== "touch") etichetta(el); });
      el.addEventListener("pointerleave", nascondi);
      el.addEventListener("focus", () => { if (el.matches(":focus-visible")) etichetta(el); });
      el.addEventListener("blur", nascondi);
      el.addEventListener("click", nascondi);
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape") nascondi(); });
    apri.addEventListener("click", () => { const a = app.classList.toggle("menu-aperto"); apri.setAttribute("aria-expanded", a); setTimeout(() => DISEGNA[stato.pagina](), 280); });
    addEventListener("hashchange", () => { const p = location.hash.slice(1); if (PAGINE.includes(p) && p !== stato.pagina) mostra(p, true); });

    mostra(stato.pagina, false);
    // ridisegno quando cambia lo spazio disponibile
    let t, dim = "";
    new ResizeObserver(() => {
      const nuova = `${$("contenuto").clientWidth}x${$("contenuto").clientHeight}`;
      if (nuova === dim) return; dim = nuova;
      clearTimeout(t); t = setTimeout(() => DISEGNA[stato.pagina](), 150);
    }).observe($("contenuto"));
  });
})();
