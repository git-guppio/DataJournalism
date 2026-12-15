/* Dossier per i decisori (decisori.html) – v0.2
   Una sola selezione condivisa ("stato.sel") collega mappa, classifica, scheda regionale,
   heat map, confronto, zoom e tabella. Dati da window.ITAMI (data/dati.js), grafici comuni da grafici.js. */
(function () {
  const G = window.Grafici;
  const { D, REG, PER_KEY, f0, f1, f2, NOME_FASCIA } = G;
  const IND = D.indicatori;
  const riduci = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = id => document.getElementById(id);

  const UNITA_BREVE = {
    SIC_1: "per 100.000 bambini", SIC_2: "anni", SIC_3: "% di misurazioni", URB_1: "m²/ab.",
    URB_2: "km/100 km²", URB_3: "posti-km/ab.", SER_1: "posti/100 bambini", SER_2: "punti",
    SER_3: "bambini/pediatra", LIB_1: "per 10.000 ab.", LIB_2: "per 100.000 ab.", LIB_3: "per 100.000 ab.",
  };
  const fmtVal = (c, v) => (["URB_3", "SER_3"].includes(c) ? f0(v) : f1(v));
  const segno = v => (v >= 0 ? "+" : "−") + f1(Math.abs(v));
  const colDiv = d3.scaleDiverging([88, 100, 112],
    d3.piecewise(d3.interpolateLab, ["#b8322f", "#eaa79f", "#f0efec", "#9ec5f4", "#1c5cab"])).clamp(true);
  const COLORE_FASCIA = { sotto: "var(--fascia-sotto)", "in linea": "var(--fascia-linea)", sopra: "var(--fascia-sopra)" };
  const HEX_FASCIA = { sotto: "#86b6ef", "in linea": "#2a78d6", sopra: "#104281" };

  // ripartizioni Istat, raggruppate in tre aree
  const NORD = ["Piemonte", "Valle d'Aosta", "Lombardia", "Trentino-Alto Adige", "Veneto", "Friuli-Venezia Giulia", "Liguria", "Emilia-Romagna"];
  const CENTRO = ["Toscana", "Umbria", "Marche", "Lazio"];
  const area = r => NORD.includes(r.nome) ? "Nord" : CENTRO.includes(r.nome) ? "Centro" : "Mezzogiorno";

  // articoli e preposizioni davanti ai nomi delle regioni ("del Piemonte", "nelle Marche")
  const GENERE = { "Piemonte": "m", "Trentino-Alto Adige": "m", "Veneto": "m", "Friuli-Venezia Giulia": "m", "Lazio": "m", "Molise": "m",
    "Emilia-Romagna": "fv", "Umbria": "fv", "Abruzzo": "mv", "Marche": "p" };
  const di = r => ({ m: "del ", fv: "dell'", mv: "dell'", p: "delle " }[GENERE[r.nome]] || "della ") + r.nome;
  const inR = r => ({ Lazio: "nel ", Veneto: "nel ", Molise: "nel ", Marche: "nelle " }[r.nome] || "in ") + r.nome;

  // statistiche per regione: media semplice dei 12 z, punto di forza, priorita'
  REG.forEach(r => {
    const z = IND.map(i => r.z[i.codice]);
    r.media = d3.mean(z);
    r.penalita = r.media - r.itami;
    const ord = IND.slice().sort((a, b) => r.z[a.codice] - r.z[b.codice]);
    r.prio = ord.slice(0, 2).map(i => i.codice);
    r.forza = ord[ord.length - 1].codice;
    r.area = area(r);
  });
  const ORDINATE = REG.slice().sort((a, b) => a.rank - b.rank);
  const indic = c => IND.find(i => i.codice === c);

  function registraKPI(evento, dati) { console.debug("[KPI]", evento, dati || ""); }

  /* ---------- stato condiviso e indirizzo ---------- */
  const daUrl = new URLSearchParams(location.search).get("regione");
  const trovata = daUrl && REG.find(r => r.key.trim() === daUrl.trim().toLowerCase());
  const stato = { sel: trovata ? trovata.key : "piemon", hover: null, b: "toscan", area: "tutte" };
  if (stato.b === stato.sel) stato.b = "trenti";
  const urlScheda = () => `${location.origin}${location.pathname}?regione=${encodeURIComponent(stato.sel.trim())}#regione`;

  /* ================= animazioni di base ================= */
  function rivelazioni() {
    const els = [...document.querySelectorAll(".affiora, #righe, #mappa-wrap")];
    if (!("IntersectionObserver" in window) || riduci) { els.forEach(e => e.classList.add("visto")); document.body.classList.add("no-anim"); return; }
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("visto"); io.unobserve(e.target); }
    }), { threshold: 0.12, rootMargin: "0px 0px -5% 0px" });
    els.forEach(e => io.observe(e));
  }
  const fmtN = (v, dec) => v.toLocaleString("it-IT", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  function progressoEParallasse() {
    const bar = $("progresso");
    let raf = 0;
    const frame = () => {
      raf = 0;
      const y = window.pageYOffset || 0, max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max).toFixed(4) : 0})`;
    };
    const chiedi = () => { if (!raf) raf = requestAnimationFrame(frame); };
    window.addEventListener("scroll", chiedi, { passive: true });
    window.addEventListener("resize", chiedi);
    chiedi();
  }
  function indiceAttivo() {
    const link = [...document.querySelectorAll(".indice ul a")];
    const sezioni = link.map(a => document.querySelector(a.getAttribute("href")));
    // scorre solo la barra dell'indice: scrollIntoView muoverebbe anche la pagina e bloccherebbe la rotellina
    const barra = document.querySelector(".indice ul");
    const centra = a => {
      const r = a.getBoundingClientRect(), b = barra.getBoundingClientRect();
      barra.scrollLeft += r.left + r.width / 2 - (b.left + b.width / 2);
    };
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      link.forEach(a => {
        const on = a.getAttribute("href") === "#" + e.target.id;
        a.classList.toggle("attivo", on);
        if (on) { a.setAttribute("aria-current", "true"); centra(a); }
        else a.removeAttribute("aria-current");
      });
    }), { rootMargin: "-45% 0px -50% 0px" });
    sezioni.forEach(s => s && io.observe(s));
  }

  /* ================= copertina: referto e mappa ================= */
  const SIGLA = { "Trentino-Alto Adige": "TAA", "Valle d'Aosta": "VDA", "Umbria": "UMB", "Friuli-Venezia Giulia": "FVG",
    "Emilia-Romagna": "EMR", "Toscana": "TOS", "Marche": "MAR", "Veneto": "VEN", "Lombardia": "LOM", "Sardegna": "SAR",
    "Molise": "MOL", "Abruzzo": "ABR", "Lazio": "LAZ", "Basilicata": "BAS", "Liguria": "LIG", "Piemonte": "PIE",
    "Puglia": "PUG", "Calabria": "CAL", "Sicilia": "SIC", "Campania": "CAM" };
  function copertina() {
    const primo = ORDINATE[0], ultimo = ORDINATE[ORDINATE.length - 1];
    const conta = f => REG.filter(r => r.fascia === f).length;
    $("ref-esito").textContent = `${f1(primo.itami - ultimo.itami)} punti tra la prima regione (${primo.nome}) e l'ultima (${ultimo.nome}); ` +
      `${conta("sopra")} regioni sopra la media, ${conta("in linea")} in linea, ${conta("sotto")} sotto.`;
    // mappa: un clic seleziona la regione e porta alla mappa interattiva della sezione 02
    const W = 560, geo = D.geo;
    const proj = d3.geoIdentity().reflectY(true).fitWidth(W - 4, geo);
    const [[, y0], [, y1]] = d3.geoPath(proj).bounds(geo);
    const H = Math.ceil(y1 - y0 + 4);
    proj.fitExtent([[2, 2], [W - 2, H - 2]], geo);
    const path = d3.geoPath(proj), perPos = f => PER_KEY.get(f.properties.key);
    const testo = r => `${r.nome}: ${f1(r.itami)}, ${r.rank}ª su 20`;
    const voci = d3.select("#cop-mappa").append("svg").attr("viewBox", `0 0 ${W} ${H}`)
      .attr("role", "group").attr("aria-label", "Mappa delle 20 regioni colorate per punteggio di accoglienza")
      .selectAll("a").data(geo.features.slice().sort((a, b) => perPos(a).rank - perPos(b).rank)).join("a")
      .attr("href", "#quadro").attr("aria-label", f => testo(perPos(f)))
      .on("click", (ev, f) => seleziona(f.properties.key, "copertina"))
      // la regione attiva passa in primo piano, altrimenti le vicine ne coprono il bordo
      .on("pointerenter", function () { if (this.nextSibling) this.parentNode.appendChild(this); });
    voci.append("path").attr("d", path).attr("fill", f => HEX_FASCIA[perPos(f).fascia]);
    voci.append("title").text(f => testo(perPos(f)));
  }

  /* ================= 01 sintesi ================= */
  function sintesi() {
    const primo = ORDINATE[0], ultimo = ORDINATE[ORDINATE.length - 1];
    const sottoNidi = REG.filter(r => r.valori.SER_1 < D.riferimenti.nidi_ue_2010);
    const tutteMezzogiorno = sottoNidi.every(r => r.area === "Mezzogiorno");
    const deboli = REG.filter(r => d3.min(IND, i => r.z[i.codice]) < 90);
    const tuttiSopra = REG.filter(r => d3.min(IND, i => r.z[i.codice]) >= 100).length;
    const set = (id, v, dec) => { $(id).textContent = fmtN(v, dec); };
    set("k-divario", +(primo.itami - ultimo.itami).toFixed(1), 1);
    $("t-divario").textContent = `separano ${primo.nome} (${f1(primo.itami)}), prima, e ${ultimo.nome} (${f1(ultimo.itami)}), ultima, nel punteggio di accoglienza.`;
    set("k-nidi", sottoNidi.length, 0);
    $("t-nidi").textContent = `sotto l'obiettivo UE di ${D.riferimenti.nidi_ue_2010} posti nido ogni 100 bambini di 0-2 anni${tutteMezzogiorno ? ": sono tutte del Mezzogiorno" : ""}.`;
    set("k-deboli", deboli.length, 0);
    const deboliTop = deboli.filter(r => r.rank <= 6).map(r => r.nome);
    $("t-deboli").textContent = `le regioni con almeno un indicatore oltre 10 punti sotto la media (una deviazione standard)` +
      (deboliTop.length ? `, tra cui ${deboliTop.join(" e ")}, nelle prime sei.` : ".") +
      (tuttiSopra === 0 ? " E nessuna regione è sopra la media in tutti i 12 indicatori." : "");
    const sopra = REG.filter(r => r.fascia === "sopra");
    const sopraCN = sopra.every(r => r.area !== "Mezzogiorno");
    $("lead-quadro").innerHTML = `Le ${sopra.length} regioni sopra la media sono ${sopraCN ? "tutte del Centro-Nord" : "in prevalenza del Centro-Nord"}. ` +
      `Ma Piemonte (${PER_KEY.get("piemon").rank}ª) e Liguria (${PER_KEY.get("liguri").rank}ª) sono sotto la media, mentre Molise e Sardegna sono in linea. ` +
      `<strong>Passi il mouse su una regione, o la selezioni: qui compaiono punteggio, punto di forza e priorità.</strong>`;
  }

  /* ================= 02 mappa interattiva ================= */
  const mappa = {};
  function costruisciMappa() {
    const W = 560;
    const proj = d3.geoIdentity().reflectY(true).fitWidth(W, D.geo);
    const path = d3.geoPath(proj);
    const [[, y0], [, y1]] = path.bounds(D.geo);
    const H = Math.ceil(y1 - y0 + 4);
    proj.fitExtent([[2, 2], [W - 2, H - 2]], D.geo);
    mappa.path = path;
    const svg = d3.select("#mappa").append("svg").attr("viewBox", `0 0 ${W} ${H}`);
    const perPos = f => PER_KEY.get(f.properties.key);
    svg.append("g").selectAll("path").data(D.geo.features).join("path")
      .attr("class", "reg").attr("d", path).attr("fill", f => HEX_FASCIA[perPos(f).fascia])
      .style("--k", f => perPos(f).rank)
      .attr("tabindex", 0).attr("role", "button")
      .attr("aria-label", f => { const r = perPos(f); return `${r.nome}, ${r.rank}ª su 20, punteggio ${f1(r.itami)}`; })
      .on("pointerenter focus", (ev, f) => hover(f.properties.key))
      .on("pointerleave blur", () => hover(null))
      .on("click", (ev, f) => seleziona(f.properties.key, "mappa"))
      .on("keydown", (ev, f) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); seleziona(f.properties.key, "mappa"); } });
    mappa.hover = svg.append("path").attr("id", "m-hover");
    mappa.sel = svg.append("path").attr("id", "m-sel");
    mappa.etich = svg.append("text").attr("class", "etich");
    // legenda con il numero di regioni per fascia
    const fasce = ["sotto", "in linea", "sopra"];
    const etF = { sotto: "sotto 99", "in linea": "99–101", sopra: "sopra 101" };
    $("legenda-fasce").innerHTML = `<h3>Punteggio di accoglienza 2023</h3><div class="lf">` + fasce.map(f => {
      const n = REG.filter(r => r.fascia === f).length;
      return `<div><i style="background:${COLORE_FASCIA[f]}"></i><span><b>${NOME_FASCIA[f]}</b><br>${etF[f]} · ${n} regioni</span></div>`;
    }).join("") + "</div>";
  }
  function featureDi(key) { return D.geo.features.find(f => f.properties.key === key); }
  function hover(key) {
    stato.hover = key;
    mappa.hover.attr("d", key ? mappa.path(featureDi(key)) : null);
    carta();
  }
  function aggiornaMappa() {
    const f = featureDi(stato.sel);
    mappa.sel.attr("d", mappa.path(f));
    const [x, y] = mappa.path.centroid(f);
    mappa.etich.attr("x", x).attr("y", y).text(PER_KEY.get(stato.sel).rank + "ª")
      .style("fill", PER_KEY.get(stato.sel).fascia === "sotto" ? "#0f1d2e" : "#fff");
    carta();
  }
  const MIN = 88, MAX = 108, pct = v => (Math.max(MIN, Math.min(MAX, v)) - MIN) / (MAX - MIN) * 100;
  function barraDiv(v) {
    const sx = v >= 100 ? pct(100) : pct(v), w = Math.abs(pct(v) - pct(100));
    return `<div class="dtraccia"><span class="carta-rif" style="left:${pct(100)}%"></span><span class="carta-barra" style="left:${sx}%;width:${w}%;background:${COLORE_FASCIA[v >= 101 ? "sopra" : v >= 99 ? "in linea" : "sotto"]}"></span></div>` +
      `<div class="dscala" aria-hidden="true">${[90, 95, 100, 105].map(t => `<span style="left:${pct(t)}%">${t}</span>`).join("")}</div>`;
  }
  const voceBreve = (r, c) => `${indic(c).breve} (${fmtVal(c, r.valori[c])} ${UNITA_BREVE[c]}; media ${fmtVal(c, D.medie_regioni[c])})`;
  function carta() {
    const r = PER_KEY.get(stato.hover || stato.sel), d = r.itami - 100;
    $("carta").innerHTML =
      `<div class="carta-top"><span>${r.rank}ª su 20</span><span>${r.area}</span></div>` +
      `<div class="carta-nome">${r.nome}</div>` +
      `<div class="carta-riga"><div class="carta-big">${f1(r.itami)}</div><div class="carta-gap ${d >= 0 ? "su" : "giu"}">${d >= 0 ? "▲" : "▼"} ${segno(d)} rispetto a 100 · ${NOME_FASCIA[r.fascia]}</div></div>` +
      barraDiv(r.itami) +
      `<p><b>Punto di forza:</b> ${voceBreve(r, r.forza)}.</p>` +
      `<p><b>Priorità:</b> ${r.prio.map(c => voceBreve(r, c)).join("; ")}.</p>` +
      (stato.hover && stato.hover !== stato.sel
        ? `<p class="nota" style="margin:0">Clicchi per selezionare ${r.nome} in tutto il dossier.</p>`
        : `<a class="apri" href="#regione">Apra la scheda completa ↓</a>`);
  }

  /* ================= 02 classifica a barre (HTML) ================= */
  function costruisciClassifica() {
    const righe = $("righe");
    ["95", "100", "105"].forEach(t => righe.style.setProperty("--x" + t, pct(+t) + "%"));
    $("scala").innerHTML = [90, 95, 100, 105].map(t => `<span class="${t === 100 ? "rif" : ""}" style="left:${pct(t)}%">${t === 100 ? "100" : t}</span>`).join("");
    ORDINATE.forEach((r, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "riga"; b.dataset.key = r.key; b.setAttribute("aria-pressed", "false");
      b.setAttribute("aria-label", `${r.nome}, ${r.rank}ª su 20, punteggio ${f1(r.itami)}`);
      const sx = r.itami >= 100 ? pct(100) : pct(r.itami), w = Math.abs(pct(r.itami) - pct(100));
      b.innerHTML = `<span class="nome-reg"><em>${r.rank}</em><span>${r.nome}</span></span>` +
        `<span class="binario"><span class="bar" style="left:${sx}%;width:${w}%;--c:${COLORE_FASCIA[r.fascia]};--o:${r.itami >= 100 ? "0%" : "100%"};--rit:${i * 45}ms"></span></span>` +
        `<span class="v">${f1(r.itami)}</span>`;
      b.addEventListener("click", () => seleziona(r.key, "classifica"));
      b.addEventListener("pointerenter", () => hover(r.key));
      b.addEventListener("pointerleave", () => hover(null));
      righe.appendChild(b);
    });
    document.querySelectorAll(".tasto[data-area]").forEach(c => c.addEventListener("click", () => {
      stato.area = c.dataset.area;
      document.querySelectorAll(".tasto[data-area]").forEach(o => o.setAttribute("aria-pressed", o === c ? "true" : "false"));
      [...righe.children].forEach(b => b.classList.toggle("attenuata", stato.area !== "tutte" && PER_KEY.get(b.dataset.key).area !== stato.area));
      d3.selectAll("#mappa .reg").attr("opacity", f => stato.area === "tutte" || PER_KEY.get(f.properties.key).area === stato.area ? 1 : 0.25);
    }));
  }
  function aggiornaClassifica() {
    [...$("righe").children].forEach(b => b.setAttribute("aria-pressed", b.dataset.key === stato.sel ? "true" : "false"));
  }

  /* ================= 03 scheda regionale ================= */
  class Scheda {
    constructor(el) {
      const fig = d3.select(el).append("figure").attr("class", "figura").style("margin", 0);
      this.titolo = fig.append("p").attr("class", "titolo");
      fig.append("p").attr("class", "sottotitolo")
        .text("Distanza dalla media delle regioni (100) per ciascun indicatore: a destra meglio della media, a sinistra peggio. Anno 2023");
      fig.append("div").attr("class", "legenda").html(
        `<span><i style="background:#1c5cab"></i>meglio della media</span><span><i style="background:#b8322f"></i>peggio della media</span><span><i style="background:transparent;border:2px solid #0b0b0b"></i>priorità</span>`);
      this.area = fig.append("div").attr("class", "area");
      fig.append("p").attr("class", "fonte").text("Fonte: elaborazione dell'autore (indice ITAMI) su dati Istat e Ministero della Salute, anno 2023. Valori standardizzati: media 100, deviazione standard 10.");
    }
    update(key) {
      const r = PER_KEY.get(key), prio = r.prio;
      this.titolo.text(`${r.nome}: ${r.rank}° posto, punteggio ${f1(r.itami)} (${NOME_FASCIA[r.fascia]})`);
      const b = this.area.node().getBoundingClientRect();
      const w = Math.max(300, b.width), h = Math.max(380, b.height);
      const stretto = w < 560;
      this.area.selectAll("*").remove();
      const m = { t: 30, r: stretto ? 8 : 190, b: 22, l: stretto ? 138 : 190 };
      const svg = this.area.append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("role", "img")
        .attr("aria-label", `Profilo dei 12 indicatori di ${r.nome}. Priorità: ${prio.map(c => indic(c).breve).join(" e ")}.`);
      const righe = [];
      D.domini.forEach(dm => {
        righe.push({ tipo: "dom", id: "d-" + dm.id, nome: dm.nome });
        IND.filter(i => i.dominio === dm.id).forEach(i => righe.push({ tipo: "ind", id: i.codice, i }));
      });
      const y = d3.scaleBand().domain(righe.map(d => d.id)).range([m.t, h - m.b]).padding(0.25);
      const x = d3.scaleLinear().domain([70, 140]).range([m.l, w - m.r]);
      svg.append("g").attr("class", "griglia").selectAll("line").data([80, 90, 110, 120, 130]).join("line")
        .attr("x1", d => x(d)).attr("x2", d => x(d)).attr("y1", m.t - 6).attr("y2", h - m.b);
      svg.append("g").attr("class", "asse").attr("transform", `translate(0,${h - m.b})`)
        .call(d3.axisBottom(x).tickValues([70, 80, 90, 100, 110, 120, 130]).tickFormat(f0).tickSizeOuter(0))
        .call(g => g.select(".domain").remove());
      svg.append("line").attr("x1", x(100)).attr("x2", x(100)).attr("y1", m.t - 12).attr("y2", h - m.b)
        .attr("stroke", "var(--navy-900)").attr("stroke-width", 1.5);
      svg.append("text").attr("x", x(100)).attr("y", m.t - 16).attr("text-anchor", "middle").style("font-size", "11px").text("media = 100");
      if (!stretto) svg.append("text").attr("x", w - m.r + 12).attr("y", m.t - 16).style("font-size", "11px").text("valore della regione");

      const g = svg.append("g").selectAll("g").data(righe).join("g").attr("transform", d => `translate(0,${y(d.id)})`);
      g.filter(d => d.tipo === "dom").append("text").attr("x", 0).attr("y", y.bandwidth()).attr("class", "etichetta-forte")
        .style("font-size", "11.5px").style("letter-spacing", ".08em").style("fill", "var(--marco)").text(d => d.nome.toUpperCase());
      const ind = g.filter(d => d.tipo === "ind");
      const z = d => Math.max(70, Math.min(140, r.z[d.id]));
      const barre = ind.append("rect").attr("height", y.bandwidth()).attr("rx", 3).attr("fill", d => colDiv(r.z[d.id]))
        .attr("stroke", d => prio.includes(d.id) ? "#0b0b0b" : "none").attr("stroke-width", 2);
      if (riduci) barre.attr("x", d => Math.min(x(100), x(z(d)))).attr("width", d => Math.abs(x(z(d)) - x(100)));
      else barre.attr("x", x(100)).attr("width", 0).transition().duration(800).delay((d, i) => i * 35).ease(d3.easeCubicOut)
        .attr("x", d => Math.min(x(100), x(z(d)))).attr("width", d => Math.abs(x(z(d)) - x(100)));
      ind.append("text").attr("x", m.l - 10).attr("y", y.bandwidth() / 2).attr("dy", "0.35em").attr("text-anchor", "end")
        .attr("class", d => prio.includes(d.id) ? "etichetta-forte" : null)
        .text(d => (prio.includes(d.id) ? "● " : "") + d.i.breve);
      ind.append("text").attr("y", y.bandwidth() / 2).attr("dy", "0.35em").style("font-size", "11px")
        .attr("x", d => r.z[d.id] >= 100 ? x(z(d)) + 5 : x(z(d)) - 5).attr("text-anchor", d => r.z[d.id] >= 100 ? "start" : "end")
        .style("paint-order", "stroke").style("stroke", "#fff").style("stroke-width", 3)
        .text(d => f0(r.z[d.id]));
      if (!stretto) ind.append("text").attr("x", w - m.r + 12).attr("y", y.bandwidth() / 2).attr("dy", "0.35em")
        .style("font-size", "11.5px").attr("class", d => prio.includes(d.id) ? "etichetta-forte" : null)
        .text(d => `${fmtVal(d.id, r.valori[d.id])} ${UNITA_BREVE[d.id]}`);
      ind.append("rect").attr("x", 0).attr("width", w).attr("height", y.bandwidth()).attr("fill", "transparent")
        .on("pointerenter pointermove", (ev, d) => {
          const t = d3.select(".tooltip").style("opacity", 1)
            .html(`<b>${d.i.breve}</b>${r.nome}: ${fmtVal(d.id, r.valori[d.id])} ${UNITA_BREVE[d.id]}<br>Media delle regioni: ${fmtVal(d.id, D.medie_regioni[d.id])}<br>Punteggio standardizzato: ${f1(r.z[d.id])}`);
          t.style("left", Math.min(ev.clientX + 14, window.innerWidth - 270) + "px").style("top", (ev.clientY + 14) + "px");
        })
        .on("pointerleave", () => d3.select(".tooltip").style("opacity", 0));
    }
  }
  function sintesiRegione() {
    const r = PER_KEY.get(stato.sel);
    const voce = (c, tit, col) => `<div style="--c:${col}"><dt>${tit}</dt><dd><strong>${indic(c).breve}</strong>` +
      `${fmtVal(c, r.valori[c])} ${UNITA_BREVE[c]}; media delle regioni ${fmtVal(c, D.medie_regioni[c])}</dd></div>`;
    $("reg-sintesi").innerHTML =
      `<div><div class="reg-big">${f1(r.itami)}</div><div class="reg-big-cap">${r.rank}ª su 20 · ${NOME_FASCIA[r.fascia]}</div></div>` +
      `<dl class="reg-dl">${voce(r.forza, "Punto di forza", "#104281")}${voce(r.prio[0], "Priorità 1", "#9b2b28")}${voce(r.prio[1], "Priorità 2", "#9b2b28")}</dl>`;
    document.querySelectorAll(".di-regione").forEach(e => { e.textContent = di(r); });
  }

  /* ================= 04 confronto tra due regioni ================= */
  class Confronto {
    constructor(el) {
      const fig = d3.select(el).append("figure").attr("class", "figura").style("margin", 0);
      this.titolo = fig.append("p").attr("class", "titolo");
      fig.append("p").attr("class", "sottotitolo").text("Punteggio standardizzato per indicatore (100 = media delle regioni; più a destra = situazione migliore), anno 2023");
      this.leg = fig.append("div").attr("class", "legenda");
      this.area = fig.append("div").attr("class", "area");
      fig.append("p").attr("class", "fonte").text("Fonte: elaborazione dell'autore (indice ITAMI) su dati Istat e Ministero della Salute, anno 2023.");
      this.dim = null;
    }
    costruisci() {
      const b = this.area.node().getBoundingClientRect();
      const w = Math.max(300, b.width), h = Math.max(380, b.height);
      this.dim = `${w}x${h}`;
      this.stretto = w < 620;
      this.area.selectAll("*").remove();
      const m = this.m = { t: 26, r: this.stretto ? 12 : 230, b: 22, l: this.stretto ? 128 : 190 };
      const svg = this.svg = this.area.append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("role", "img");
      const righe = [];
      D.domini.forEach(dm => {
        righe.push({ tipo: "dom", id: "d-" + dm.id, nome: dm.nome });
        IND.filter(i => i.dominio === dm.id).forEach(i => righe.push({ tipo: "ind", id: i.codice, i }));
      });
      this.y = d3.scaleBand().domain(righe.map(d => d.id)).range([m.t, h - m.b]).padding(0.25);
      this.x = d3.scaleLinear().domain([70, 135]).range([m.l, w - m.r]).clamp(true);
      const { x, y } = this;
      svg.append("g").attr("class", "griglia").selectAll("line").data([80, 90, 110, 120, 130]).join("line")
        .attr("x1", d => x(d)).attr("x2", d => x(d)).attr("y1", m.t - 6).attr("y2", h - m.b);
      svg.append("g").attr("class", "asse").attr("transform", `translate(0,${h - m.b})`)
        .call(d3.axisBottom(x).tickValues([70, 80, 90, 100, 110, 120, 130]).tickFormat(f0).tickSizeOuter(0))
        .call(g => g.select(".domain").remove());
      svg.append("line").attr("x1", x(100)).attr("x2", x(100)).attr("y1", m.t - 10).attr("y2", h - m.b)
        .attr("stroke", "var(--navy-900)").attr("stroke-width", 1.5);
      svg.append("text").attr("x", x(100)).attr("y", m.t - 14).attr("text-anchor", "middle").style("font-size", "11px").text("media = 100");
      const g = svg.append("g").selectAll("g").data(righe).join("g").attr("transform", d => `translate(0,${y(d.id)})`);
      g.filter(d => d.tipo === "dom").append("text").attr("y", y.bandwidth()).attr("class", "etichetta-forte")
        .style("font-size", "11.5px").style("letter-spacing", ".08em").style("fill", "var(--marco)").text(d => d.nome.toUpperCase());
      const ind = this.ind = g.filter(d => d.tipo === "ind");
      ind.append("text").attr("x", m.l - 10).attr("y", y.bandwidth() / 2).attr("dy", "0.35em").attr("text-anchor", "end").text(d => d.i.breve);
      ind.append("line").attr("class", "cl").attr("y1", y.bandwidth() / 2).attr("y2", y.bandwidth() / 2)
        .attr("x1", x(100)).attr("x2", x(100)).attr("stroke", "var(--axis)").attr("stroke-width", 3);
      const rr = Math.min(7, y.bandwidth() / 2 + 1);
      ind.append("circle").attr("class", "cb").attr("cy", y.bandwidth() / 2).attr("cx", x(100)).attr("r", rr)
        .attr("fill", "var(--cfr-b)").attr("stroke", "#fff").attr("stroke-width", 1.5);
      ind.append("circle").attr("class", "ca").attr("cy", y.bandwidth() / 2).attr("cx", x(100)).attr("r", rr)
        .attr("fill", "var(--cfr-a)").attr("stroke", "#fff").attr("stroke-width", 1.5);
      if (!this.stretto) {
        ind.append("text").attr("class", "va").attr("x", w - m.r + 14).attr("y", y.bandwidth() / 2).attr("dy", "0.35em").style("font-size", "11.5px").style("fill", "var(--cfr-a)").style("font-weight", 700);
        ind.append("text").attr("class", "vb").attr("x", w - m.r + 120).attr("y", y.bandwidth() / 2).attr("dy", "0.35em").style("font-size", "11.5px").style("fill", "#a4561a").style("font-weight", 700);
        this.intA = svg.append("text").attr("x", w - m.r + 14).attr("y", m.t - 14).style("font-size", "11px").attr("class", "etichetta-forte");
        this.intB = svg.append("text").attr("x", w - m.r + 120).attr("y", m.t - 14).style("font-size", "11px").attr("class", "etichetta-forte");
      }
      ind.append("rect").attr("width", w).attr("height", y.bandwidth()).attr("fill", "transparent")
        .on("pointerenter pointermove", (ev, d) => {
          const a = PER_KEY.get(stato.sel), b2 = PER_KEY.get(stato.b);
          d3.select(".tooltip").style("opacity", 1)
            .html(`<b>${d.i.breve}</b>${a.nome}: ${fmtVal(d.id, a.valori[d.id])} (${f0(a.z[d.id])})<br>${b2.nome}: ${fmtVal(d.id, b2.valori[d.id])} (${f0(b2.z[d.id])})<br>${UNITA_BREVE[d.id]}; tra parentesi il punteggio standardizzato`)
            .style("left", Math.min(ev.clientX + 14, window.innerWidth - 270) + "px").style("top", (ev.clientY + 14) + "px");
        })
        .on("pointerleave", () => d3.select(".tooltip").style("opacity", 0));
    }
    update() {
      const b = this.area.node().getBoundingClientRect();
      if (this.dim !== `${Math.max(300, b.width)}x${Math.max(380, b.height)}`) this.costruisci();
      const a = PER_KEY.get(stato.sel), bb = PER_KEY.get(stato.b), { x } = this;
      this.titolo.text(`${a.nome} e ${bb.nome}: dove si distanziano`);
      this.leg.html(`<span><i style="background:var(--cfr-a);border-radius:50%"></i>${a.nome} (A)</span><span><i style="background:var(--cfr-b);border-radius:50%"></i>${bb.nome} (B)</span>`);
      this.svg.attr("aria-label", `Confronto dei 12 indicatori tra ${a.nome} e ${bb.nome}`);
      const t = sel => riduci ? sel : sel.transition().duration(750).ease(d3.easeCubicInOut);
      t(this.ind.select(".cl")).attr("x1", d => x(a.z[d.id])).attr("x2", d => x(bb.z[d.id]));
      t(this.ind.select(".ca")).attr("cx", d => x(a.z[d.id]));
      t(this.ind.select(".cb")).attr("cx", d => x(bb.z[d.id]));
      if (!this.stretto) {
        this.ind.select(".va").text(d => `${fmtVal(d.id, a.valori[d.id])}`);
        this.ind.select(".vb").text(d => `${fmtVal(d.id, bb.valori[d.id])}`);
        this.intA.text(a.nome.length > 15 ? a.nome.slice(0, 14) + "." : a.nome);
        this.intB.text(bb.nome.length > 15 ? bb.nome.slice(0, 14) + "." : bb.nome);
      }
    }
  }
  function testiConfronto() {
    const a = PER_KEY.get(stato.sel), b = PER_KEY.get(stato.b);
    $("cfr-a").value = a.key; $("cfr-b").value = b.key;
    const scheda = (r, col) => `<div style="--c:${col}"><span class="cfr-nome">${r.nome}</span><span class="cfr-val">${f1(r.itami)}</span>` +
      `<span class="cfr-pos">${r.rank}ª su 20 · ${NOME_FASCIA[r.fascia]} · media dei 12 indicatori ${f1(r.media)}, penalità per squilibrio −${f1(r.penalita)}</span></div>`;
    $("cfr-punteggi").innerHTML = scheda(a, "var(--cfr-a)") + scheda(b, "#a4561a");
    if (a.key === b.key) { $("cfr-sintesi").textContent = "Sta confrontando la stessa regione: ne scelga un'altra come regione B."; return; }
    const meglioA = IND.filter(i => a.z[i.codice] > b.z[i.codice]).length;
    const dist = IND.slice().sort((p, q) => Math.abs(b.z[q.codice] - a.z[q.codice]) - Math.abs(b.z[p.codice] - a.z[p.codice]))[0];
    const c = dist.codice, avanti = a.z[c] > b.z[c] ? a : b, indietro = avanti === a ? b : a;
    const alto = a.itami >= b.itami ? a : b;
    let testo = `Distacco nel punteggio: <strong>${f1(Math.abs(a.itami - b.itami))} punti a favore ${di(alto)}</strong>. ` +
      `Su 12 indicatori, <strong>${meglioA} sono migliori ${inR(a)}</strong> e ${12 - meglioA} ${inR(b)}. ` +
      `La distanza maggiore riguarda <strong>${dist.breve.toLowerCase()}</strong>: ${fmtVal(c, avanti.valori[c])} ${inR(avanti)} contro ${fmtVal(c, indietro.valori[c])} ${inR(indietro)} (${UNITA_BREVE[c]}), a vantaggio ${di(avanti)}.`;
    const mediaAlta = a.media >= b.media ? a : b, altra = mediaAlta === a ? b : a;
    if (mediaAlta !== alto) testo += ` Da notare: la media degli indicatori è più alta ${inR(mediaAlta)}, ma lo squilibrio costa di più (−${f1(mediaAlta.penalita)} punti contro −${f1(altra.penalita)}).`;
    else if (Math.abs(a.penalita - b.penalita) > 0.5) {
      const sq = a.penalita > b.penalita ? a : b, eq = sq === a ? b : a;
      testo += ` Lo squilibrio pesa di più ${inR(sq)}: −${f1(sq.penalita)} punti rispetto alla media dei suoi indicatori, contro −${f1(eq.penalita)}.`;
    }
    $("cfr-sintesi").innerHTML = testo;
  }

  /* ================= 04 tabella ordinabile + CSV ================= */
  function tabella() {
    const cols = [
      { k: "nome", t: "Regione", v: r => r.nome, f: v => v },
      { k: "itami", t: "Punteggio di accoglienza", v: r => r.itami, f: f2 },
      { k: "rank", t: "Posizione", v: r => r.rank, f: f0 },
      ...IND.map(i => ({ k: i.codice, t: `${i.breve} (${UNITA_BREVE[i.codice]})`, v: r => r.valori[i.codice], f: v => fmtVal(i.codice, v) })),
    ];
    const tab = d3.select("#tabella");
    const th = tab.append("thead").append("tr").selectAll("th").data(cols).join("th").attr("scope", "col").attr("tabindex", 0).text(c => c.t);
    const tb = tab.append("tbody");
    let ord = { k: "rank", dir: 1 };
    function disegna() {
      const c = cols.find(c => c.k === ord.k);
      const dati = REG.slice().sort((a, b) => {
        const va = c.v(a), vb = c.v(b);
        return (typeof va === "string" ? va.localeCompare(vb, "it") : va - vb) * ord.dir;
      });
      th.attr("aria-sort", d => d.k === ord.k ? (ord.dir > 0 ? "ascending" : "descending") : null);
      tb.selectAll("tr").data(dati, d => d.key).join("tr").classed("selezionata", d => d.key === stato.sel)
        .selectAll("td").data(r => cols.map(c => c.f(c.v(r)))).join("td").text(d => d);
      tb.selectAll("tr").order();
    }
    const ordina = (ev, c) => { ord = { k: c.k, dir: ord.k === c.k ? -ord.dir : 1 }; disegna(); };
    th.on("click", ordina).on("keydown", (ev, c) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ordina(ev, c); } });
    disegna();
    tabella.ridisegna = disegna;
    $("scarica-csv").addEventListener("click", () => {
      const intest = ["regione", "punteggio_accoglienza", "posizione", ...IND.map(i => i.codice)];
      const righe = ORDINATE.map(r => [r.nome, r.itami, r.rank, ...IND.map(i => r.valori[i.codice])].map(v => String(v).replace(".", ",")).join(";"));
      const legenda = IND.map(i => `# ${i.codice}: ${i.etichetta}`).join("\n");
      const blob = new Blob(["﻿" + legenda + "\n" + intest.join(";") + "\n" + righe.join("\n")], { type: "text/csv;charset=utf-8" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "itami_regioni_2023.csv"; a.click();
      registraKPI("download-csv");
    });
  }

  /* ================= 04 metodo: media contro ITAMI ================= */
  const mi = { ord: "itami" };
  const perMedia = REG.slice().sort((a, b) => b.media - a.media);
  perMedia.forEach((r, i) => { r.rankMedia = i + 1; });
  function mediaItami() {
    const el = $("mi-grafico");
    const W = Math.max(300, el.clientWidth), stretto = W < 560;
    const m = { t: 26, r: 46, b: 30, l: stretto ? 112 : 170 }, passo = 24;
    const H = m.t + m.b + passo * REG.length;
    const x = d3.scaleLinear().domain([89, 109]).range([m.l, W - m.r]);
    el.innerHTML = "";
    const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("width", "100%");
    svg.append("g").attr("class", "mi-asse").attr("transform", `translate(0,${m.t - 8})`)
      .call(d3.axisTop(x).tickValues([90, 95, 100, 105]).tickSize(0).tickFormat(d => d)).call(g => g.select(".domain").remove());
    svg.append("line").attr("class", "mi-cento").attr("x1", x(100)).attr("x2", x(100)).attr("y1", m.t - 4).attr("y2", H - m.b + 4);
    const rigaY = r => m.t + passo * ((mi.ord === "media" ? r.rankMedia : r.rank) - 0.5);
    const g = svg.append("g").selectAll("g").data(REG, r => r.key).join("g")
      .attr("class", r => "mi-riga" + (Math.abs(r.rankMedia - r.rank) >= 2 ? " sposta" : "") + (r.key === stato.sel ? " scelta" : ""))
      .attr("transform", r => `translate(0,${rigaY(r)})`);
    g.append("text").attr("class", "mi-nome").attr("x", m.l - 10).attr("dy", "0.35em").attr("text-anchor", "end");
    g.append("line").attr("class", "mi-pen").attr("x1", r => x(r.itami)).attr("x2", r => x(r.media));
    g.append("circle").attr("class", "mi-media").attr("cx", r => x(r.media)).attr("r", 4.5);
    g.append("circle").attr("class", "mi-itami").attr("cx", r => x(r.itami)).attr("r", 5);
    g.append("text").attr("class", "mi-val").attr("x", W - m.r + 6).attr("dy", "0.35em");
    const etichette = () => {
      g.select(".mi-nome").text(r => `${mi.ord === "media" ? r.rankMedia : r.rank}. ${stretto && r.nome.length > 13 ? (SIGLA[r.nome] || r.nome) : r.nome}`);
      g.select(".mi-val").text(r => f1(mi.ord === "media" ? r.media : r.itami));
    };
    etichette();
    mi.riordina = () => {
      (riduci ? g : g.transition().duration(900).ease(d3.easeCubicInOut)).attr("transform", r => `translate(0,${rigaY(r)})`);
      etichette(); testoMediaItami();
    };
    testoMediaItami();
  }
  function testoMediaItami() {
    const ord = (a, b) => a.rank - b.rank;
    const salgono = REG.filter(r => r.rankMedia - r.rank >= 2).sort(ord);
    const scendono = REG.filter(r => r.rank - r.rankMedia >= 2).sort(ord);
    const fermi = ORDINATE.slice(0, 3).concat(ORDINATE.slice(-3)).every(r => r.rank === r.rankMedia);
    const el = n => [8, 11].includes(n) ? "l'" : "la ";   // dall'8ª, all'11ª
    const elenco = a => a.map(r => `${r.nome} (dal${el(r.rankMedia)}${r.rankMedia}ª al${el(r.rank)}${r.rank}ª)`).join(", ");
    $("mi-esito").innerHTML = (mi.ord === "media"
      ? "<strong>Ordinate per media.</strong> Passi al punteggio ITAMI per vedere l'effetto dello squilibrio. "
      : "<strong>Ordinate per punteggio ITAMI.</strong> ") +
      `Passando dalla sola media all'ITAMI salgono ${elenco(salgono)}; scendono ${elenco(scendono)}, che hanno punteggi più disomogenei.` +
      (fermi ? " Le prime tre e le ultime tre regioni restano al loro posto." : "") +
      (perMedia[0].rank !== 1 ? ` In testa c'è ${ORDINATE[0].nome}, davanti a ${perMedia[0].nome}, prima per media ma più squilibrata.` : "");
  }

  /* ================= selezione condivisa ================= */
  let grafici = null;
  function seleziona(key, origine) {
    if (!PER_KEY.has(key)) return;
    stato.sel = key;
    if (stato.b === key) stato.b = key === "trenti" ? "valle " : "trenti";
    $("scelta-regione").value = key;
    try { history.replaceState(null, "", `?regione=${encodeURIComponent(key.trim())}${location.hash}`); } catch (e) { /* file:// */ }
    aggiornaMappa(); aggiornaClassifica(); sintesiRegione();
    if (grafici) disegnaGrafici();
    if (origine) registraKPI("selezione-" + origine, key);
  }
  // i grafici degli approfondimenti si disegnano solo a riquadro aperto: da chiusi non hanno misure
  const PANNELLI = {
    squilibri: () => grafici.heat.update({ step: 0, sel: stato.sel }),
    confronto: () => grafici.confronto.update(),
    programmazione: () => grafici.zoom.forEach(z => z.update({ step: 0, sel: stato.sel })),
    metodo: () => mediaItami(),
  };
  function disegnaGrafici() {
    grafici.scheda.update(stato.sel);
    testiConfronto();
    if (tabella.ridisegna) tabella.ridisegna();
    Object.keys(PANNELLI).forEach(id => { if ($(id).open) PANNELLI[id](); });
  }
  function approfondimenti() {
    const apri = id => {
      const d = id && $(id);
      if (!d || !d.matches("details.appr")) return null;
      d.open = true;
      return d;
    };
    document.querySelectorAll("details.appr").forEach(d => {
      d.addEventListener("toggle", () => {
        if (!d.open) return;
        if (PANNELLI[d.id]) PANNELLI[d.id]();
        registraKPI("apre-approfondimento", d.id);
      });
      d.querySelector(".appr-chiudi").addEventListener("click", () => {
        d.open = false;
        d.querySelector("summary").focus({ preventScroll: true });
        d.scrollIntoView({ block: "start", behavior: "instant" });
      });
    });
    // un link a un approfondimento lo apre prima che la pagina ci arrivi
    document.addEventListener("click", ev => {
      const a = ev.target.closest && ev.target.closest('a[href^="#"]');
      if (a) apri(a.getAttribute("href").slice(1));
    });
    window.addEventListener("hashchange", () => apri(location.hash.slice(1)));
    const d = apri(location.hash.slice(1));
    if (d) d.scrollIntoView({ block: "start", behavior: "instant" });
  }

  /* ================= avvio ================= */
  document.addEventListener("DOMContentLoaded", () => {
    rivelazioni(); progressoEParallasse(); indiceAttivo();
    copertina();
    sintesi();
    costruisciMappa(); costruisciClassifica();

    const opzioni = REG.slice().sort((a, b) => a.nome.localeCompare(b.nome, "it"));
    ["scelta-regione", "cfr-a", "cfr-b"].forEach(id => {
      const s = $(id);
      opzioni.forEach(r => { const o = document.createElement("option"); o.value = r.key; o.textContent = r.nome; s.appendChild(o); });
    });

    grafici = {
      heat: new G.Heatmap("#d-heatmap", {
        titolo: "Nessuna regione è sopra la media in tutti i 12 indicatori",
        sottotitolo: "Punteggio standardizzato per indicatore (100 = media delle regioni; valori alti = situazione migliore), regioni ordinate per punteggio complessivo, anno 2023",
        colonne: IND.map(i => ({ id: i.codice, nome: i.breve, dominio: i.dominio })),
      }),
      scheda: new Scheda("#d-scheda"),
      confronto: new Confronto("#d-confronto"),
      zoom: [
        new G.Zoom("#d-nido", {
          codice: "SER_1", forma: "punti", ordine: "desc", dominio: [0, 55],
          titolo: "Nidi: 7 regioni del Mezzogiorno sotto l'obiettivo UE",
          sottotitolo: "Posti ogni 100 bambini di 0-2 anni, 2023",
          fonte: "Fonte: Istat, nidi e servizi integrativi 2023. Obiettivi UE: 33% (2002), 45% al 2030 (2022).",
          unitaTip: "posti ogni 100 bambini 0-2 anni",
          riferimenti: [{ v: 33, testo: "33", ancora: "end" }, { v: 45, testo: "45 (2030)", ancora: "start", riga: 1 }],
          evidenziaSotto: { step: 0, soglia: 33 },
        }),
        new G.Zoom("#d-pediatra", {
          codice: "SER_3", forma: "barre", ordine: "desc", formato: f0,
          titolo: "Pediatri: il carico più alto è in Piemonte",
          sottotitolo: "Residenti 0-13 anni per pediatra, 2023 (più lunga = peggio)",
          fonte: "Fonte: Ministero della Salute, Annuario SSN 2023. Media semplice delle regioni.",
          unitaTip: "bambini 0-13 per pediatra",
          riferimenti: [{ v: D.medie_regioni.SER_3, testo: `media ${f0(D.medie_regioni.SER_3)}`, ancora: "start" }],
          evidenzia: { 0: ["piemon", "valle "] },
        }),
        new G.Zoom("#d-verde", {
          codice: "URB_1", forma: "barre", ordine: "desc",
          titolo: "Verde urbano: divario di 30 volte",
          sottotitolo: "m² di verde per abitante nei capoluoghi, 2023",
          fonte: "Fonte: Istat, BES dei territori 2025. Dati riferiti ai comuni capoluogo.",
          unitaTip: "m² per abitante (capoluoghi)",
          evidenzia: { 0: ["puglia", "sicili", "campan"] },
        }),
      ],
    };
    tabella();
    seleziona(stato.sel);

    $("scelta-regione").addEventListener("change", e => seleziona(e.target.value, "scheda"));
    $("cfr-a").addEventListener("change", e => seleziona(e.target.value, "confronto"));
    $("cfr-b").addEventListener("change", e => { stato.b = e.target.value; grafici.confronto.update(); testiConfronto(); registraKPI("confronto-b", stato.b); });
    document.querySelectorAll(".interruttore .tasto").forEach(b => b.addEventListener("click", () => {
      mi.ord = b.dataset.ord;
      document.querySelectorAll(".interruttore .tasto").forEach(o => o.setAttribute("aria-pressed", o === b ? "true" : "false"));
      if (mi.riordina) mi.riordina();
      registraKPI("metodo-ordina", mi.ord);
    }));
    document.querySelectorAll("#cfr-preset .tasto").forEach(c => c.addEventListener("click", () => {
      stato.b = c.dataset.b; seleziona(c.dataset.a, "preset");
    }));

    const stampa = () => {
      registraKPI("cta-scarica-scheda", stato.sel);
      document.body.classList.add("stampa-scheda");
      window.print();
    };
    window.addEventListener("afterprint", () => document.body.classList.remove("stampa-scheda"));
    $("scarica-scheda").addEventListener("click", stampa);
    document.querySelectorAll("[data-scarica]").forEach(b => b.addEventListener("click", stampa));
    $("copia-link").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(urlScheda()); $("esito-copia").textContent = "Link copiato."; }
      catch (e) { $("esito-copia").textContent = urlScheda(); }
      registraKPI("copia-link", stato.sel);
    });

    approfondimenti();

    let t, larg = window.innerWidth;
    window.addEventListener("resize", () => {
      clearTimeout(t);
      t = setTimeout(() => { if (window.innerWidth !== larg) { larg = window.innerWidth; disegnaGrafici(); } }, 200);
    });
  });
})();
