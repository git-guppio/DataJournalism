/* Storia per i genitori (genitori.html) – v0.2
   Scrollytelling a capitoli con messaggi di Elena in forma di chat, pittogrammi (equilibrio, culle,
   sala d'attesa) e "la tua regione" che accompagna il lettore dal quiz iniziale alla scheda finale. */
(function () {
  const G = window.Grafici;
  const { D, PER_KEY, REG, f1, f0, NOME_FASCIA } = G;
  const riduci = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = id => document.getElementById(id);
  const stato = { sel: null, pre: {}, post: {} };
  const FONTE = "Fonte: elaborazione dell'autore (indice ITAMI) su dati Istat e Ministero della Salute, anno 2023.";

  /* Punto di aggancio per la misura dei KPI (KR1.2 quiz, KR2.1 scroll, CTA).
     In pubblicazione va collegato allo strumento di analytics; qui registra solo in console. */
  function registraKPI(evento, dati) { console.debug("[KPI]", evento, dati || ""); }

  // preposizioni davanti ai nomi delle regioni ("del Piemonte", "nelle Marche")
  const GENERE = { "Piemonte": "m", "Trentino-Alto Adige": "m", "Veneto": "m", "Friuli-Venezia Giulia": "m", "Lazio": "m", "Molise": "m",
    "Emilia-Romagna": "v", "Umbria": "v", "Abruzzo": "v", "Marche": "p" };
  const di = r => ({ m: "del ", v: "dell'", p: "delle " }[GENERE[r.nome]] || "della ") + r.nome;
  const inR = r => ({ Lazio: "nel ", Veneto: "nel ", Molise: "nel ", Marche: "nelle " }[r.nome] || "in ") + r.nome;
  const maiuscola = s => s.charAt(0).toUpperCase() + s.slice(1);
  const colDiv = d3.scaleDiverging([88, 100, 112],
    d3.piecewise(d3.interpolateLab, ["#b8322f", "#eaa79f", "#f0efec", "#9ec5f4", "#1c5cab"])).clamp(true);
  const tr = sel => riduci ? sel : sel.transition().duration(800).ease(d3.easeCubicOut);

  /* cornice comune delle figure (come in grafici.js) */
  function cornice(el, o) {
    const fig = d3.select(el).append("figure").attr("class", "figura").style("margin", 0);
    const titolo = fig.append("p").attr("class", "titolo").text(o.titolo || "");
    fig.append("p").attr("class", "sottotitolo").text(o.sottotitolo || "");
    const leg = fig.append("div").attr("class", "legenda").html(o.legenda || "");
    const area = fig.append("div").attr("class", "area");
    fig.append("p").attr("class", "fonte").text(o.fonte || FONTE);
    return { fig, titolo, leg, area };
  }
  const misura = area => { const b = area.node().getBoundingClientRect(); return { w: Math.max(260, b.width), h: Math.max(200, b.height) }; };

  /* ================= Equilibrio: le 4 aree di una regione ================= */
  class Equilibrio {
    constructor(el) {
      this.c = cornice(el, {
        sottotitolo: "Punteggio per area: media dei 3 indicatori dell'area (100 = media delle regioni), anno 2023",
        legenda: `<span><i style="background:#1c5cab"></i>sopra la media</span><span><i style="background:#b8322f"></i>sotto la media</span>`,
      });
      this.dim = "";
    }
    regione(step) { return step === 1 ? "valle " : step === 2 ? "calabr" : (stato.sel || "campan"); }
    update({ step }) {
      const r = PER_KEY.get(this.regione(step));
      const { w, h } = misura(this.c.area);
      const doms = D.domini;
      if (this.dim !== `${w}x${h}`) {
        this.dim = `${w}x${h}`;
        this.c.area.selectAll("*").remove();
        const stretto = w < 420;
        const m = this.m = { t: 80, r: 16, b: 26, l: stretto ? 104 : 140 };
        const svg = this.svg = this.c.area.append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("role", "img");
        this.x = d3.scaleLinear().domain([80, 130]).range([m.l, w - m.r]).clamp(true);
        this.y = d3.scaleBand().domain(doms.map(d => d.id)).range([m.t, h - m.b]).padding(0.35);
        const { x, y } = this;
        this.nome = svg.append("text").attr("x", 0).attr("y", 24).attr("class", "etichetta-forte").style("font-size", "20px").style("font-family", "var(--f-titoli)");
        this.punt = svg.append("text").attr("x", 0).attr("y", 46).style("font-size", "13px");
        svg.append("g").attr("class", "griglia").selectAll("line").data([90, 110, 120]).join("line")
          .attr("x1", d => x(d)).attr("x2", d => x(d)).attr("y1", m.t - 6).attr("y2", h - m.b);
        svg.append("g").attr("class", "asse").attr("transform", `translate(0,${h - m.b})`)
          .call(d3.axisBottom(x).tickValues([80, 90, 100, 110, 120, 130]).tickFormat(f0).tickSizeOuter(0)).call(g => g.select(".domain").remove());
        svg.append("line").attr("x1", x(100)).attr("x2", x(100)).attr("y1", m.t - 10).attr("y2", h - m.b).attr("stroke", "var(--ink-2)").attr("stroke-width", 1.5);
        svg.append("text").attr("x", x(100)).attr("y", m.t - 14).attr("text-anchor", "middle").style("font-size", "11px").text("media = 100");
        const g = svg.append("g").selectAll("g").data(doms).join("g").attr("transform", d => `translate(0,${y(d.id)})`);
        g.append("text").attr("x", m.l - 10).attr("y", y.bandwidth() / 2).attr("dy", "0.35em").attr("text-anchor", "end")
          .attr("class", "etichetta-forte").style("font-size", stretto ? "12px" : "13.5px").text(d => d.nome);
        g.append("rect").attr("class", "b").attr("x", x(100)).attr("width", 0).attr("height", y.bandwidth()).attr("rx", 6);
        g.append("text").attr("class", "v").attr("y", y.bandwidth() / 2).attr("dy", "0.35em").style("font-size", "14px").style("font-weight", 700).attr("x", x(100));
        this.g = g;
      }
      const { x } = this;
      const v = d => r.domini[d.id];
      const forte = doms.slice().sort((a, b) => v(b) - v(a))[0], debole = doms.slice().sort((a, b) => v(a) - v(b))[0];
      this.c.titolo.text(`${r.nome}: più forte in ${forte.nome.toLowerCase()}, più debole in ${debole.nome.toLowerCase()}`);
      this.svg.attr("aria-label", `${r.nome}: punteggio per le quattro aree`);
      this.nome.text(r.nome + (step === 0 && stato.sel ? " · la tua regione" : step === 0 ? " · la regione di Chiara" : ""));
      this.punt.text(`Punteggio complessivo ${f1(r.itami)}, ${r.rank}° posto su 20`);
      tr(this.g.select("rect.b")).attr("x", d => Math.min(x(100), x(v(d)))).attr("width", d => Math.abs(x(v(d)) - x(100))).attr("fill", d => colDiv(v(d)));
      tr(this.g.select("text.v")).attr("x", d => v(d) >= 100 ? x(v(d)) + 6 : x(v(d)) - 6).attr("text-anchor", d => v(d) >= 100 ? "start" : "end");
      this.g.select("text.v").text(d => f0(v(d)));
    }
  }

  /* ================= Culle: 100 bambini sotto i 3 anni ================= */
  const CULLA = "M3 10.5h18v.8a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM3.6 9.5A8.4 8.4 0 0 1 12 1.6v7.9zM4 19q8-4 16 0v1.5q-8-4-16 0z";
  class Culle {
    constructor(el) {
      this.c = cornice(el, {
        titolo: "Su 100 bambini sotto i 3 anni, quanti trovano posto al nido?",
        sottotitolo: "Ogni culla è un bambino di 0-2 anni; in blu chi ha un posto al nido. Anno 2023",
        fonte: "Fonte: Istat, Offerta di nidi e servizi integrativi per la prima infanzia, 2023. Obiettivi: Consiglio europeo (2002 e 2022).",
        legenda: `<span><i style="background:#2a78d6"></i>ha un posto</span><span><i style="background:#eadfd9"></i>non ha un posto</span><span><i style="background:transparent;border:2px dashed var(--corallo)"></i>obiettivi UE: 33 e 45 (2030)</span>`,
      });
      this.cap = this.c.area.append("div").attr("class", "pitto-cap");
      this.dim = "";
    }
    caso(step) {
      if (step <= 1) return { nome: "Italia", v: D.riferimenti.nidi_italia_2023 };
      if (step === 2) return { nome: "Campania", v: PER_KEY.get("campan").valori.SERV_1, nota: "la regione di Chiara" };
      if (step === 3) return { nome: "Umbria", v: PER_KEY.get("umbria").valori.SERV_1 };
      const r = PER_KEY.get(stato.sel || "campan");
      return { nome: r.nome, v: r.valori.SERV_1, nota: stato.sel ? "la tua regione" : "la regione di Chiara" };
    }
    update({ step }) {
      const { w, h } = misura(this.c.area);
      const k = this.caso(step);
      this.cap.html(`<span class="pitto-num">${f1(k.v)}</span><span class="pitto-txt"><b>${k.nome}</b>${k.nota ? ` (${k.nota})` : ""}: posti al nido ogni 100 bambini</span>`);
      const altoCap = this.cap.node().offsetHeight + 6;
      if (this.dim !== `${w}x${h}x${altoCap}`) {
        this.dim = `${w}x${h}x${altoCap}`;
        this.c.area.select("svg").remove();
        const lato = Math.max(8, Math.min((w - 4) / 10, (h - altoCap - 4) / 10));
        const svg = this.svg = this.c.area.append("svg").attr("viewBox", `0 0 ${lato * 10 + 4} ${lato * 10 + 4}`)
          .style("height", `${lato * 10 + 4}px`).style("width", `${lato * 10 + 4}px`).attr("role", "img");
        const s = lato / 24 * 0.86;
        const g = svg.selectAll("g.cella").data(d3.range(100)).join("g").attr("class", "cella")
          .attr("transform", i => `translate(${2 + (i % 10) * lato},${2 + Math.floor(i / 10) * lato})`);
        g.filter(i => i === 32 || i === 44).append("rect").attr("class", "obiettivo").attr("x", 1).attr("y", 1)
          .attr("width", lato - 2).attr("height", lato - 2).attr("rx", 6).attr("fill", "none")
          .attr("stroke", "var(--corallo)").attr("stroke-width", 2).attr("stroke-dasharray", "4 3");
        g.append("path").attr("d", CULLA).attr("transform", `translate(${lato * 0.07},${lato * 0.05}) scale(${s})`).attr("fill", "#eadfd9");
        this.celle = g;
      }
      const n = Math.round(k.v);
      this.svg.attr("aria-label", `${k.nome}: ${f1(k.v)} posti al nido ogni 100 bambini`);
      this.celle.select("rect.obiettivo").attr("opacity", step >= 1 ? 1 : 0);
      const p = this.celle.select("path");
      (riduci ? p : p.transition().duration(300).delay(i => (i < n ? i : 100 - i) * 9)).attr("fill", i => i < n ? "#2a78d6" : "#eadfd9");
    }
  }

  /* ================= Sala d'attesa: bambini per pediatra ================= */
  const BIMBO = "M12 2.5a3.6 3.6 0 1 1 0 7.2 3.6 3.6 0 0 1 0-7.2zM5.5 22v-6.5a6.5 6.5 0 0 1 13 0V22z";
  const CROCE = "M10.8 13h2.4v2.4h2.4v2.4h-2.4v2.4h-2.4v-2.4H8.4v-2.4h2.4z";
  class Sala {
    constructor(el) {
      this.c = cornice(el, {
        titolo: "Quanti bambini aspettano lo stesso pediatra",
        sottotitolo: "Residenti di 0-14 anni per pediatra di libera scelta, anno 2023. Più figure ci sono, più bambini deve seguire ogni pediatra",
        fonte: "Fonte: Ministero della Salute, Annuario statistico del SSN 2023; elaborazione dell'autore. Media semplice delle 20 regioni.",
        legenda: `<span><svg width="16" height="16" viewBox="0 0 24 24"><path d="${BIMBO}" fill="#2a78d6"/></svg>= 100 bambini</span><span><svg width="16" height="16" viewBox="0 0 24 24"><path d="${BIMBO}" fill="var(--corallo)"/><path d="${CROCE}" fill="#fff"/></svg>il pediatra</span>`,
      });
    }
    righe(step) {
      const media = { k: "media", nome: "Media delle regioni", v: D.medie_regioni.SERV_3 };
      const reg = key => { const r = PER_KEY.get(key); return { k: key, nome: r.nome, v: r.valori.SERV_3 }; };
      if (step === 0) return [media];
      const rr = [reg("piemon"), media, reg("toscan")];
      if (step >= 2 && stato.sel && !["piemon", "toscan"].includes(stato.sel)) rr.push({ ...reg(stato.sel), tua: true });
      if (step >= 2 && stato.sel) rr.forEach(x => { if (x.k === stato.sel) x.tua = true; });
      return rr;
    }
    update({ step }) {
      const { w, h } = misura(this.c.area);
      const righe = this.righe(step);
      this.c.area.selectAll("*").remove();
      const s = Math.max(10, Math.min(44, (w - 70) / 14.6, (h - 10) / 4 - 30)), altoRiga = s + 30;
      const svg = this.c.area.append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("role", "img")
        .attr("aria-label", righe.map(r => `${r.nome}: ${f0(r.v)} bambini per pediatra`).join("; "));
      const g = svg.selectAll("g.riga").data(righe).join("g").attr("transform", (d, i) => `translate(0,${Math.max(8, (h - righe.length * altoRiga) / 2) + i * altoRiga})`);
      g.append("text").attr("y", 14).attr("class", d => d.tua || d.k === "media" ? "etichetta-forte" : null).style("font-size", "13px")
        .text(d => `${d.nome}${d.tua ? " · la tua regione" : ""}: ${f0(d.v)}`);
      const icone = g.append("g").attr("transform", "translate(0,20)");
      icone.append("path").attr("d", BIMBO).attr("transform", `scale(${s / 24})`).attr("fill", "var(--corallo)");
      icone.append("path").attr("d", CROCE).attr("transform", `scale(${s / 24})`).attr("fill", "#fff");
      icone.each(function (d, ri) {
        const n = d.v / 100, pieni = Math.floor(n), frazione = n - pieni;
        const sel = d3.select(this);
        const col = d.tua ? "var(--evidenza)" : d.k === "media" ? "#7d9cc4" : "#2a78d6";
        for (let i = 0; i <= pieni; i++) {
          const fr = i < pieni ? 1 : frazione;
          if (fr <= 0.02) continue;
          const id = `clip-${ri}-${i}-${Math.random().toString(36).slice(2, 7)}`;
          const x0 = s * 1.3 + i * s * 0.98;
          if (fr < 1) sel.append("clipPath").attr("id", id).append("rect").attr("x", x0).attr("y", 0).attr("width", s * fr).attr("height", s);
          const p = sel.append("path").attr("d", BIMBO).attr("fill", col)
            .attr("transform", `translate(${x0},0) scale(${s / 24})`).attr("clip-path", fr < 1 ? `url(#${id})` : null);
          if (!riduci) p.attr("opacity", 0).transition().delay(ri * 120 + i * 45).duration(300).attr("opacity", 1);
        }
      });
    }
  }

  /* ================= grafici delle sezioni ================= */
  const grafici = {
    evento: new G.Mappa("#fig-evento", {
      modo: "due", titolo: "Due bambine, stessa età",
      sottotitolo: "Le regioni italiane", fonte: "Storie di fantasia; confini: openpolis (CC-BY 4.0).",
    }),
    quadro: [
      new G.Mappa("#fig-quadro-mappa", {
        modo: "fasce", titolo: "Sopra la media solo il Centro-Nord, ma non tutto il Nord",
        sottotitolo: "Punteggio di accoglienza per regione (100 = regione nella media in tutti i 12 indicatori), anno 2023. Tocca una regione per sceglierla",
      }),
      new G.Classifica("#fig-quadro-barre", {
        titolo: "Quindici punti separano la prima regione dall'ultima",
        sottotitolo: "Punteggio di accoglienza per regione, distanza da 100 (regione nella media in tutti i 12 indicatori), anno 2023",
      }),
    ],
    equilibrio: new Equilibrio("#fig-equilibrio"),
    nido: new Culle("#fig-nido"),
    pediatra: new Sala("#fig-pediatra"),
    parco: new G.Zoom("#fig-parco", {
      codice: "URB_1", forma: "barre", ordine: "desc",
      titolo: "Verde urbano: da 319 a 11 metri quadrati per abitante",
      sottotitolo: "m² di verde urbano per abitante nei comuni capoluogo, anno 2023",
      fonte: "Fonte: Istat, BES dei territori 2025 (dati ambientali nelle città). I dati si riferiscono ai comuni capoluogo.",
      unitaTip: "m² di verde per abitante (capoluoghi)",
      evidenzia: { 1: ["trenti", "molise", "puglia"], 2: ["puglia"] },
      riquadroAuto: 2,
    }),
  };
  const passoCorrente = {};

  function aggiorna(id, step) {
    passoCorrente[id] = step;
    if (id === "quadro") {
      $("fig-quadro-mappa").hidden = step >= 2;
      $("fig-quadro-barre").hidden = step < 2;
      grafici.quadro[step >= 2 ? 1 : 0].update({ step, sel: stato.sel });
      d3.selectAll("#fig-quadro-mappa path.regione").style("cursor", "pointer")
        .on("click.sel", (ev, f) => impostaRegione(f.properties.key, "mappa"));
      return;
    }
    // nel parco, il passo "la tua regione" (3) mostra il grafico pulito, con la sola regione scelta
    grafici[id].update({ step: id === "parco" && step === 3 ? 0 : step, sel: stato.sel });
  }
  function aggiornaTutti() {
    Object.keys(grafici).forEach(id => aggiorna(id, passoCorrente[id] || 0));
    testiPersonali();
  }

  /* ================= la tua regione ================= */
  function testiPersonali() {
    const r = stato.sel ? PER_KEY.get(stato.sel) : null;
    const scegli = "Scegli la tua regione dal menu in alto («La tua regione?») o toccala sulla mappa: te la mostro in ogni grafico.";
    $("testo-tua-regione").innerHTML = r
      ? `E la tua regione? <strong>${r.nome}</strong> è al <strong>${r.rank}° posto</strong> su 20, con un punteggio di <strong>${f1(r.itami)}</strong>: <strong>${NOME_FASCIA[r.fascia]}</strong>.`
      : `E la tua regione? ${scegli}`;
    $("tua-equilibrio").textContent = r ? `Nel grafico vedi la tua regione, ${r.nome}.` : "Nel grafico vedi la Campania, la regione di Chiara.";
    if (r) {
      const n = r.valori.SERV_1, p = r.valori.SERV_3, v = r.valori.URB_1, mp = D.medie_regioni.SERV_3;
      $("tua-nido").innerHTML = `E nella tua regione? ${maiuscola(inR(r))} ci sono <strong>${f1(n)} posti ogni 100 bambini</strong>: ` +
        (n >= 45 ? "già sopra il nuovo obiettivo europeo per il 2030." : n >= 33 ? "sopra l'obiettivo europeo del 33, ma ancora lontano dal 45 del 2030." : "sotto l'obiettivo europeo del 33.");
      $("tua-pediatra").innerHTML = `E ${inR(r)}? <strong>${f0(p)} bambini per ogni pediatra</strong>, ${p > mp ? "più" : "meno"} della media delle regioni (${f0(mp)}).` +
        (p > mp ? " Più bambini vuol dire meno tempo per ognuno." : "");
      $("tua-parco").innerHTML = `Nei capoluoghi ${di(r)} ci sono <strong>${f1(v)} m² di verde per abitante</strong>` +
        (v < D.riferimenti.posto_auto_m2 ? ": anche qui, meno di un posto auto." : `: ${posVerde(r)}ª regione su 20.`);
    } else {
      $("tua-nido").innerHTML = `E nella tua regione? ${scegli}`;
      $("tua-pediatra").innerHTML = `E nella tua regione? ${scegli}`;
      $("tua-parco").innerHTML = `E nella tua regione? ${scegli}`;
    }
  }
  // per il verde la media semplice (65 m²) e' trainata da Trentino-Alto Adige e Molise: si usa la posizione
  const posVerde = r => REG.filter(x => x.valori.URB_1 > r.valori.URB_1).length + 1;
  function impostaRegione(key, origine) {
    stato.sel = key || null;
    ["tua-regione", "regione-pre", "regione-post"].forEach(id => { $(id).value = key || ""; });
    aggiornaTutti();
    if (stato.post.pos && stato.post.nido) valuta();
    if (origine) registraKPI("regione-" + origine, key);
  }

  /* ================= scrollytelling ================= */
  function avviaScroll() {
    const mobile = window.matchMedia("(max-width: 820px)").matches;
    document.querySelectorAll("section.scrolly").forEach(sec => {
      const id = sec.dataset.grafico;
      scrollama().setup({ step: sec.querySelectorAll(".step"), offset: mobile ? 0.72 : 0.55 })
        .onStepEnter(({ element }) => {
          sec.querySelectorAll(".step").forEach(s => s.classList.toggle("attivo", s === element));
          aggiorna(id, +element.dataset.step);
          registraKPI("sezione", `${id}:${element.dataset.step}`);
        });
      aggiorna(id, 0);
    });
    let t, larg = window.innerWidth;
    window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { if (window.innerWidth !== larg) { larg = window.innerWidth; aggiornaTutti(); } }, 200); });
  }

  /* nuvolette: "sta scrivendo…" e poi il messaggio */
  function nuvolette() {
    const steps = [...document.querySelectorAll(".step")];
    if (riduci || !("IntersectionObserver" in window)) { steps.forEach(s => s.classList.add("letto")); return; }
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { setTimeout(() => e.target.classList.add("letto"), 650); io.unobserve(e.target); }
    }), { threshold: 0.35 });
    steps.forEach(s => io.observe(s));
  }
  function rivelazioni() {
    const els = [...document.querySelectorAll(".affiora, #ritorno-foto")];
    if (riduci || !("IntersectionObserver" in window)) { els.forEach(e => e.classList.add("visto")); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("visto"); io.unobserve(e.target); } }),
      { threshold: 0.25 });
    els.forEach(e => io.observe(e));
  }
  function capitoliEProgresso() {
    const link = [...document.querySelectorAll(".capitoli a[data-cap]")];
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(es => es.forEach(e => {
        if (!e.isIntersecting) return;
        const c = +e.target.dataset.cap;
        link.forEach(a => {
          const n = +a.dataset.cap;
          a.classList.toggle("attivo", n === c); a.classList.toggle("letto", n < c);
          if (n === c) a.setAttribute("aria-current", "step"); else a.removeAttribute("aria-current");
        });
      }), { rootMargin: "-40% 0px -55% 0px" });
      document.querySelectorAll("[data-cap]:not(a)").forEach(s => io.observe(s));
    }
    const bar = $("progresso"); let raf = 0;
    const frame = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, window.pageYOffset / max).toFixed(4) : 0})`;
    };
    window.addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(frame); }, { passive: true });
    frame();
  }

  /* ================= quiz ================= */
  const OPZ_POS = [["sopra", "Sopra la media"], ["in linea", "In linea"], ["sotto", "Sotto la media"]];
  const OPZ_NIDO = [["lombar", "Lombardia"], ["umbria", "Umbria"], ["lazio", "Lazio"]];
  const NIDO_GIUSTA = d3.greatest(REG, r => r.valori.SERV_1).key;
  const opzioniRegioni = sel => REG.slice().sort((a, b) => a.nome.localeCompare(b.nome, "it")).forEach(r => {
    const o = document.createElement("option"); o.value = r.key; o.textContent = r.nome; sel.appendChild(o);
  });

  function costruisciQuiz(radice, quale) {
    const box = document.querySelector(radice);
    const sel = box.querySelector("select");
    opzioniRegioni(sel);
    sel.addEventListener("change", () => {
      stato[quale].regione = sel.value || null;
      impostaRegione(sel.value || stato.sel, "quiz-" + quale);
    });
    function gruppo(css, opzioni, campo) {
      const c = box.querySelector(css);
      opzioni.forEach(([v, t]) => {
        const b = document.createElement("button"); b.type = "button"; b.dataset.v = v; b.textContent = t;
        b.setAttribute("aria-pressed", "false");
        b.addEventListener("click", () => {
          stato[quale][campo] = v;
          c.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
          registraKPI(`quiz-${quale}`, { campo, v });
          if (quale === "post") valuta();
          else box.querySelector(".esito").textContent = "Grazie! Tieni a mente la tua risposta: la ritroverai alla fine.";
        });
        c.appendChild(b);
      });
    }
    gruppo(".scelte-pos", OPZ_POS, "pos");
    gruppo(".scelte-nido", OPZ_NIDO, "nido");
  }

  function valuta() {
    const p = stato.post, box = $("quiz-post");
    const reg = stato.sel;
    const esito = box.querySelector(".esito");
    if (!reg || !p.pos || !p.nido) { esito.textContent = "Scegli la regione e rispondi a entrambe le domande per vedere il risultato."; return; }
    const r = PER_KEY.get(reg);
    box.querySelectorAll(".scelte-pos button").forEach(b => b.classList.toggle("giusta", b.dataset.v === r.fascia));
    box.querySelectorAll(".scelte-nido button").forEach(b => b.classList.toggle("giusta", b.dataset.v === NIDO_GIUSTA));
    const ok = (p.pos === r.fascia) + (p.nido === NIDO_GIUSTA);
    const pre = stato.pre;
    const okPre = pre.pos && pre.nido ? (pre.pos === PER_KEY.get(pre.regione || reg).fascia) + (pre.nido === NIDO_GIUSTA) : null;
    esito.innerHTML = `Risposte corrette: <strong>${ok} su 2</strong>` + (okPre !== null ? ` (all'inizio: ${okPre} su 2).` : ".") +
      ` Il record dei posti al nido è dell'<strong>Umbria</strong>: ${f1(PER_KEY.get("umbria").valori.SERV_1)} ogni 100 bambini.`;
    schedaTua(r);
    registraKPI("quiz-esito", { ok, okPre });
  }
  function schedaTua(r) {
    const m = D.medie_regioni, n = r.valori.SERV_1, p = r.valori.SERV_3, v = r.valori.URB_1;
    const debole = Object.entries(r.domini).sort((a, b) => a[1] - b[1])[0];
    const nomeDom = D.domini.find(d => d.id === debole[0]).nome.toLowerCase();
    const box = $("scheda-tua");
    box.hidden = false;
    box.innerHTML = `<p class="occhiello">La tua regione in 3 numeri</p><h3>${r.nome}</h3>` +
      `<p class="posto">${r.rank}° posto su 20 · punteggio ${f1(r.itami)} · ${NOME_FASCIA[r.fascia]}. L'area da migliorare è ${nomeDom}.</p>` +
      `<div class="tre">` +
      `<div><b>${f1(n)}</b><span>posti al nido ogni 100 bambini</span><em>obiettivo UE: 33</em></div>` +
      `<div><b>${f0(p)}</b><span>bambini per ogni pediatra</span><em>media delle regioni: ${f0(m.SERV_3)}</em></div>` +
      `<div><b>${f1(v)} m²</b><span>di verde per abitante nei capoluoghi</span><em>${posVerde(r)}ª regione su 20</em></div>` +
      `</div>`;
    stato.testoCondivisione = `${r.nome} è al ${r.rank}° posto su 20 per le risorse dedicate ai bambini: ${f1(n)} posti al nido ogni 100 bambini, ${f0(p)} bambini per pediatra. E la tua regione?`;
  }

  function avviaCondivisione() {
    const b = $("condividi");
    b.addEventListener("click", async () => {
      const url = location.origin + location.pathname;
      const dati = { title: "Stessa età, diverse opportunità", text: stato.testoCondivisione || "Quanto è a misura di bambino la tua regione?", url };
      registraKPI("cta", "condividi");
      try {
        if (navigator.share) await navigator.share(dati);
        else { await navigator.clipboard.writeText(`${dati.text} ${url}`); b.textContent = "Testo e link copiati"; }
      } catch (e) { /* condivisione annullata */ }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    opzioniRegioni($("tua-regione"));
    $("tua-regione").addEventListener("change", e => impostaRegione(e.target.value || null, "menu"));
    costruisciQuiz("#quiz-pre", "pre");
    costruisciQuiz("#quiz-post", "post");
    avviaCondivisione();
    avviaScroll();
    testiPersonali();
    nuvolette(); rivelazioni(); capitoliEProgresso();
    // KR2.1: profondita' di scroll (arrivo in fondo alla storia)
    new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { registraKPI("fine-storia"); o.disconnect(); } })
      .observe($("quiz-post"));
  });
})();
