/* Dossier per i decisori: sintesi, quadro, squilibri, schede regionali, dati, metodo. */
(function () {
  const G = window.Grafici;
  const { D, REG, PER_KEY, f0, f1, f2, NOME_FASCIA } = G;
  const IND = D.indicatori;
  const UNITA_BREVE = {
    SICU_1: "per 100.000 bambini", SICU_2: "anni", SICU_3: "% di misurazioni", URB_1: "m²/ab.",
    URB_2: "km/100 km²", URB_3: "posti-km/ab.", SERV_1: "posti/100 bambini", SERV_2: "punti",
    SERV_3: "bambini/pediatra", LIB_1: "per 10.000 ab.", LIB_2: "per 100.000 ab.", LIB_3: "per 100.000 ab.",
  };
  const fmtVal = (c, v) => (["URB_3", "SERV_3"].includes(c) ? f0(v) : f1(v));
  const colDiv = d3.scaleDiverging([88, 100, 112],
    d3.piecewise(d3.interpolateLab, ["#b8322f", "#eaa79f", "#f0efec", "#9ec5f4", "#1c5cab"])).clamp(true);
  function registraKPI(evento, dati) { console.debug("[KPI]", evento, dati || ""); }
  const stato = { sel: "piemon" };

  /* ---------- 1. sintesi (valori calcolati dai dati) ---------- */
  function sintesi() {
    const ord = REG.slice().sort((a, b) => a.rank - b.rank);
    const primo = ord[0], ultimo = ord[ord.length - 1];
    const sottoNidi = REG.filter(r => r.valori.SERV_1 < D.riferimenti.nidi_ue_2010);
    const conDebole = REG.filter(r => d3.min(Object.values(r.z)) < 100).length;
    document.getElementById("r-divario").innerHTML = `${f1(primo.itami - ultimo.itami)} <small>punti</small>`;
    document.getElementById("t-divario").textContent =
      `separano ${primo.nome} (${f1(primo.itami)}) e ${ultimo.nome} (${f1(ultimo.itami)}) nel punteggio di accoglienza (media = 100).`;
    document.getElementById("r-nidi").innerHTML = `${sottoNidi.length} <small>regioni</small>`;
    document.getElementById("t-nidi").textContent =
      `sotto l'obiettivo UE di ${D.riferimenti.nidi_ue_2010} posti nido ogni 100 bambini: sono tutte del Mezzogiorno.`;
    document.getElementById("r-debole").innerHTML = `${conDebole} <small>su 20</small>`;
    document.getElementById("t-debole").textContent =
      "le regioni con almeno un indicatore sotto la media, anche le prime della classifica. Le risorse non si compensano.";
  }

  /* ---------- 4. scheda regionale ---------- */
  class Scheda {
    constructor(el) {
      this.el = d3.select(el);
      const fig = this.el.append("figure").attr("class", "figura").style("margin", 0);
      this.titolo = fig.append("p").attr("class", "titolo");
      fig.append("p").attr("class", "sottotitolo")
        .text("Distanza dalla media delle regioni (100) per ciascun indicatore; a destra = meglio della media, a sinistra = peggio. Anno 2023");
      fig.append("div").attr("class", "legenda").html(
        `<span><i style="background:#1c5cab"></i>meglio della media</span><span><i style="background:#b8322f"></i>peggio della media</span><span><i style="background:transparent;border:2px solid #0b0b0b"></i>priorità</span>`);
      this.area = fig.append("div").attr("class", "area");
      fig.append("p").attr("class", "fonte").text("Fonte: elaborazione dell'autore (indice ITAMI) su dati Istat e Ministero della Salute, anno 2023. Valori standardizzati: media 100, deviazione standard 10.");
    }
    update(key) {
      const r = PER_KEY.get(key);
      const prio = IND.slice().sort((a, b) => r.z[a.codice] - r.z[b.codice]).slice(0, 2).map(i => i.codice);
      this.titolo.text(`${r.nome}: ${r.rank}° posto, punteggio ${f1(r.itami)} (${NOME_FASCIA[r.fascia]})`);
      const b = this.area.node().getBoundingClientRect();
      const w = Math.max(300, b.width), h = Math.max(380, b.height);
      const stretto = w < 560;
      this.area.selectAll("*").remove();
      const m = { t: 30, r: stretto ? 8 : 190, b: 22, l: stretto ? 138 : 190 };
      const svg = this.area.append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("role", "img")
        .attr("aria-label", `Profilo degli indicatori di ${r.nome}`);
      const righe = [];
      D.domini.forEach(dm => {
        righe.push({ tipo: "dom", id: "d-" + dm.id, nome: dm.nome });
        IND.filter(i => i.dominio === dm.id).forEach(i => righe.push({ tipo: "ind", id: i.codice, i }));
      });
      const y = d3.scaleBand().domain(righe.map(d => d.id)).range([m.t, h - m.b]).padding(0.25);
      const x = d3.scaleLinear().domain([70, 130]).range([m.l, w - m.r]);
      svg.append("g").attr("class", "griglia").selectAll("line").data([80, 90, 110, 120]).join("line")
        .attr("x1", d => x(d)).attr("x2", d => x(d)).attr("y1", m.t - 6).attr("y2", h - m.b);
      svg.append("g").attr("class", "asse").attr("transform", `translate(0,${h - m.b})`)
        .call(d3.axisBottom(x).tickValues([70, 80, 90, 100, 110, 120, 130]).tickFormat(f0).tickSizeOuter(0))
        .call(g => g.select(".domain").remove());
      svg.append("line").attr("x1", x(100)).attr("x2", x(100)).attr("y1", m.t - 12).attr("y2", h - m.b)
        .attr("stroke", "var(--ink-2)").attr("stroke-width", 1.5);
      svg.append("text").attr("x", x(100)).attr("y", m.t - 16).attr("text-anchor", "middle").style("font-size", "11px").text("media = 100");
      if (!stretto) svg.append("text").attr("x", w - m.r + 12).attr("y", m.t - 16).style("font-size", "11px").text("valore della regione");

      const g = svg.append("g").selectAll("g").data(righe).join("g").attr("transform", d => `translate(0,${y(d.id)})`);
      g.filter(d => d.tipo === "dom").append("text").attr("x", 0).attr("y", y.bandwidth()).attr("class", "etichetta-forte")
        .style("font-size", "12px").style("fill", "var(--ink)").text(d => d.nome.toUpperCase());
      const ind = g.filter(d => d.tipo === "ind");
      const z = d => Math.max(70, Math.min(130, r.z[d.id]));
      ind.append("rect").attr("x", d => Math.min(x(100), x(z(d)))).attr("width", d => Math.abs(x(z(d)) - x(100)))
        .attr("height", y.bandwidth()).attr("rx", 3).attr("fill", d => colDiv(r.z[d.id]))
        .attr("stroke", d => prio.includes(d.id) ? "#0b0b0b" : "none").attr("stroke-width", 2);
      ind.append("text").attr("x", m.l - 10).attr("y", y.bandwidth() / 2).attr("dy", "0.35em").attr("text-anchor", "end")
        .attr("class", d => prio.includes(d.id) ? "etichetta-forte" : null)
        .text(d => (prio.includes(d.id) ? "● " : "") + d.i.breve);
      ind.append("text").attr("y", y.bandwidth() / 2).attr("dy", "0.35em").style("font-size", "11px")
        .attr("x", d => r.z[d.id] >= 100 ? x(z(d)) + 5 : x(z(d)) - 5).attr("text-anchor", d => r.z[d.id] >= 100 ? "start" : "end")
        .style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3)
        .text(d => f0(r.z[d.id]));
      if (!stretto) ind.append("text").attr("x", w - m.r + 12).attr("y", y.bandwidth() / 2).attr("dy", "0.35em")
        .style("font-size", "11.5px").attr("class", d => prio.includes(d.id) ? "etichetta-forte" : null)
        .text(d => `${fmtVal(d.id, r.valori[d.id])} ${UNITA_BREVE[d.id]}`);
      ind.append("rect").attr("x", 0).attr("width", w).attr("height", y.bandwidth()).attr("fill", "transparent")
        .on("pointerenter pointermove", (ev, d) => {
          const t = d3.select(".tooltip").style("opacity", 1)
            .html(`<b>${d.i.breve}</b>${r.nome}: ${fmtVal(d.id, r.valori[d.id])} ${UNITA_BREVE[d.id]}<br>Media delle regioni: ${fmtVal(d.id, D.medie_regioni[d.id])}<br>Punteggio standardizzato: ${f1(r.z[d.id])}`);
          t.style("left", (ev.clientX + 14) + "px").style("top", (ev.clientY + 14) + "px");
        })
        .on("pointerleave", () => d3.select(".tooltip").style("opacity", 0));

      // testo di sintesi
      const forza = IND.slice().sort((a, b) => r.z[b.codice] - r.z[a.codice])[0];
      const descr = c => { const i = IND.find(i => i.codice === c); return `<strong>${i.breve}</strong> (${fmtVal(c, r.valori[c])} ${UNITA_BREVE[c]}; media delle regioni ${fmtVal(c, D.medie_regioni[c])})`; };
      document.getElementById("sintesi-regione").innerHTML =
        `<p><span class="tag forza">Punto di forza</span>${descr(forza.codice)}</p>` +
        `<p><span class="tag priorita">Priorità 1</span>${descr(prio[0])}</p>` +
        `<p style="margin:0"><span class="tag priorita">Priorità 2</span>${descr(prio[1])}</p>`;
      document.querySelectorAll(".nome-regione").forEach(e => { e.textContent = r.nome; });
    }
  }

  /* ---------- 6. tabella ordinabile + CSV ---------- */
  function tabella() {
    const cols = [
      { k: "nome", t: "Regione", v: r => r.nome, f: v => v },
      { k: "itami", t: "Punteggio di accoglienza", v: r => r.itami, f: f2 },
      { k: "rank", t: "Posizione", v: r => r.rank, f: f0 },
      ...IND.map(i => ({ k: i.codice, t: `${i.breve} (${UNITA_BREVE[i.codice]})`, v: r => r.valori[i.codice], f: v => fmtVal(i.codice, v) })),
    ];
    const tab = d3.select("#tabella");
    const th = tab.append("thead").append("tr").selectAll("th").data(cols).join("th").attr("scope", "col").text(c => c.t);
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
    th.on("click", (ev, c) => { ord = { k: c.k, dir: ord.k === c.k ? -ord.dir : 1 }; disegna(); });
    disegna();
    tabella.ridisegna = disegna;

    document.getElementById("scarica-csv").addEventListener("click", () => {
      const intest = ["regione", "punteggio_accoglienza", "posizione", ...IND.map(i => i.codice)];
      const righe = REG.slice().sort((a, b) => a.rank - b.rank)
        .map(r => [r.nome, r.itami, r.rank, ...IND.map(i => r.valori[i.codice])].map(v => String(v).replace(".", ",")).join(";"));
      const legenda = IND.map(i => `# ${i.codice}: ${i.etichetta}`).join("\n");
      const blob = new Blob(["﻿" + legenda + "\n" + intest.join(";") + "\n" + righe.join("\n")], { type: "text/csv;charset=utf-8" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "itami_regioni_2023.csv"; a.click();
      registraKPI("download-csv");
    });
  }

  /* ---------- 7. slope chart: classifica originale vs corretta ---------- */
  function slope(el) {
    const area = d3.select(el).select(".area");
    const b = area.node().getBoundingClientRect();
    const w = Math.max(300, b.width), h = Math.max(380, b.height);
    area.selectAll("*").remove();
    const m = { t: 30, r: 150, b: 10, l: 150 };
    const svg = area.append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("role", "img")
      .attr("aria-label", "Confronto tra classifica originale e classifica corretta");
    const y = d3.scalePoint().domain(d3.range(1, 21)).range([m.t, h - m.b]);
    const x0 = m.l, x1 = w - m.r;
    const sposta = r => Math.abs(r.rank - r.rank_originale) >= 3;
    svg.append("text").attr("x", x0).attr("y", 12).attr("text-anchor", "middle").attr("class", "etichetta-forte").text("Originale");
    svg.append("text").attr("x", x1).attr("y", 12).attr("text-anchor", "middle").attr("class", "etichetta-forte").text("Corretta");
    const g = svg.append("g").selectAll("g").data(REG).join("g");
    g.append("line").attr("x1", x0).attr("x2", x1).attr("y1", r => y(r.rank_originale)).attr("y2", r => y(r.rank))
      .attr("stroke", r => sposta(r) ? "var(--evidenza)" : "var(--serie-tenue)").attr("stroke-width", r => sposta(r) ? 2.5 : 1.5);
    g.append("circle").attr("cx", x0).attr("cy", r => y(r.rank_originale)).attr("r", 4).attr("fill", r => sposta(r) ? "var(--evidenza)" : "var(--serie-tenue)");
    g.append("circle").attr("cx", x1).attr("cy", r => y(r.rank)).attr("r", 4).attr("fill", r => sposta(r) ? "var(--evidenza)" : "var(--serie-tenue)");
    g.append("text").attr("x", x0 - 10).attr("y", r => y(r.rank_originale)).attr("dy", "0.35em").attr("text-anchor", "end")
      .attr("class", r => sposta(r) ? "etichetta-forte" : null).style("font-size", "11px").text(r => `${r.rank_originale}. ${r.nome}`);
    g.append("text").attr("x", x1 + 10).attr("y", r => y(r.rank)).attr("dy", "0.35em")
      .attr("class", r => sposta(r) ? "etichetta-forte" : null).style("font-size", "11px").text(r => `${r.rank}. ${r.nome}`);
  }

  /* ---------- avvio ---------- */
  document.addEventListener("DOMContentLoaded", () => {
    sintesi();
    const mappa = new G.Mappa("#d-mappa", {
      modo: "fasce", titolo: "Il Centro-Nord è più accogliente per i bambini",
      sottotitolo: "Punteggio di accoglienza per regione, in 3 fasce (100 = media delle regioni), anno 2023",
    });
    const classifica = new G.Classifica("#d-classifica", {
      titolo: "Quindici punti separano la prima regione dall'ultima",
      sottotitolo: "Punteggio di accoglienza, distanza dalla media (100), anno 2023",
    });
    const heat = new G.Heatmap("#d-heatmap", {
      titolo: "Ogni regione ha almeno un punto debole: 12 indicatori a confronto",
      sottotitolo: "Punteggio standardizzato per indicatore (100 = media delle regioni; valori alti = situazione migliore), regioni ordinate per punteggio complessivo, anno 2023",
      colonne: IND.map(i => ({ id: i.codice, nome: i.breve, dominio: i.dominio })),
    });
    const zoom = [
      new G.Zoom("#d-nido", {
        codice: "SERV_1", forma: "punti", ordine: "desc", dominio: [0, 55],
        titolo: "Nidi: 7 regioni del Sud sotto l'obiettivo UE",
        sottotitolo: "Posti ogni 100 bambini di 0-2 anni, 2023",
        fonte: "Fonte: Istat, nidi e servizi integrativi 2023. Obiettivi UE: 33% (2002), 45% al 2030 (2022).",
        unitaTip: "posti ogni 100 bambini 0-2 anni",
        riferimenti: [{ v: 33, testo: "33", ancora: "end" }, { v: 45, testo: "45 (2030)", ancora: "start", riga: 1 }],
        evidenziaSotto: { step: 0, soglia: 33 },
      }),
      new G.Zoom("#d-pediatra", {
        codice: "SERV_3", forma: "barre", ordine: "desc", formato: f0,
        titolo: "Pediatri: il carico più alto è in Piemonte",
        sottotitolo: "Residenti 0-14 anni per pediatra, 2023 (più lunga = peggio)",
        fonte: "Fonte: Ministero della Salute, Annuario SSN 2023. Media semplice delle regioni.",
        unitaTip: "bambini 0-14 per pediatra",
        riferimenti: [{ v: D.medie_regioni.SERV_3, testo: `media ${f0(D.medie_regioni.SERV_3)}`, ancora: "start" }],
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
    ];
    const scheda = new Scheda("#d-scheda");

    const sel = document.getElementById("scelta-regione");
    REG.slice().sort((a, b) => a.nome.localeCompare(b.nome, "it")).forEach(r => {
      const o = document.createElement("option"); o.value = r.key; o.textContent = r.nome; sel.appendChild(o);
    });
    sel.value = stato.sel;

    function disegnaTutto() {
      mappa.update({ step: 1, sel: stato.sel });
      classifica.update({ step: 0, sel: stato.sel });
      heat.update({ step: 0, sel: stato.sel });
      zoom.forEach(z => z.update({ step: 0, sel: stato.sel }));
      scheda.update(stato.sel);
      slope("#d-slope");
      if (tabella.ridisegna) tabella.ridisegna();
    }
    sel.addEventListener("change", () => { stato.sel = sel.value; disegnaTutto(); registraKPI("scheda", stato.sel); });
    tabella();
    disegnaTutto();

    document.getElementById("scarica-scheda").addEventListener("click", () => {
      registraKPI("cta-scarica-scheda", stato.sel);
      document.body.classList.add("stampa-scheda");
      window.print();
      setTimeout(() => document.body.classList.remove("stampa-scheda"), 500);
    });
    let t;
    window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(disegnaTutto, 200); });
  });
})();
