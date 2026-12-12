/* Grafici comuni (D3 v7). Ogni grafico e' una classe con:
     constructor(contenitore, opzioni) -> costruisce la cornice (titolo, legenda, fonte)
     update(stato)                      -> disegna/aggiorna; stato = { step, sel }
   I dati arrivano da window.ITAMI (data/dati.js). */
(function () {
  const D = window.ITAMI;
  const REG = D.regioni;
  const PER_KEY = new Map(REG.map(r => [r.key, r]));
  const COS = Math.cos(42 * Math.PI / 180);

  const it = d3.formatLocale({ decimal: ",", thousands: ".", grouping: [3], currency: ["€", ""] });
  const f1 = it.format(",.1f"), f0 = it.format(",.0f"), f2 = it.format(",.2f");

  const COLORE_FASCIA = {
    sotto: "var(--fascia-sotto)", "in linea": "var(--fascia-linea)", sopra: "var(--fascia-sopra)",
  };
  const NOME_FASCIA = { sotto: "sotto la media", "in linea": "in linea con la media", sopra: "sopra la media" };
  const BREVI = {
    "Trentino-Alto Adige": "Trentino-A. Adige", "Friuli-Venezia Giulia": "Friuli-V. Giulia",
    "Emilia-Romagna": "Emilia-Romagna", "Valle d'Aosta": "Valle d'Aosta",
  };
  const nome = (r, stretto) => (stretto && BREVI[r.nome]) || r.nome;
  const FONTE = "Fonte: elaborazione dell'autore (indice ITAMI) su dati Istat e Ministero della Salute, anno 2023.";

  /* ---------- tooltip unico ---------- */
  const tip = d3.select("body").append("div").attr("class", "tooltip").attr("role", "status");
  function mostraTip(ev, html) {
    tip.html(html).style("opacity", 1);
    const w = tip.node().offsetWidth, h = tip.node().offsetHeight;
    let x = ev.clientX + 14, y = ev.clientY + 14;
    if (x + w > window.innerWidth - 8) x = ev.clientX - w - 14;
    if (y + h > window.innerHeight - 8) y = ev.clientY - h - 14;
    tip.style("left", x + "px").style("top", y + "px");
  }
  const nascondiTip = () => tip.style("opacity", 0);
  function conTip(sel, html) {
    sel.on("pointerenter pointermove", (ev, d) => mostraTip(ev, html(d))).on("pointerleave", nascondiTip);
  }

  /* ---------- cornice di una figura ---------- */
  function cornice(el, o) {
    const fig = d3.select(el).append("figure").attr("class", "figura").style("margin", 0);
    fig.append("p").attr("class", "titolo").text(o.titolo);
    if (o.sottotitolo) fig.append("p").attr("class", "sottotitolo").text(o.sottotitolo);
    const leg = fig.append("div").attr("class", "legenda");
    if (o.legenda) leg.html(o.legenda);
    const area = fig.append("div").attr("class", "area");
    fig.append("p").attr("class", "fonte").text(o.fonte || FONTE);
    return { fig, leg, area };
  }
  function legendaFasce() {
    return ["sopra", "in linea", "sotto"].map(f =>
      `<span><i style="background:${COLORE_FASCIA[f]}"></i>${NOME_FASCIA[f]}</span>`).join("");
  }
  function dimensioni(area) {
    const b = area.node().getBoundingClientRect();
    return { w: Math.max(260, b.width), h: Math.max(220, b.height) };
  }

  /* ================================================================
     Mappa: modalita' "fasce" (coropletica) o "due" (Trento e Napoli)
     ================================================================ */
  class Mappa {
    constructor(el, o) {
      this.o = o;
      this.c = cornice(el, o);
      if (o.modo === "fasce") this.c.leg.html(legendaFasce());
    }
    update(stato) {
      this.stato = stato;
      const { w, h } = dimensioni(this.c.area);
      let svg = this.c.area.select("svg");
      if (svg.empty() || +svg.attr("data-w") !== w || +svg.attr("data-h") !== h) {
        this.c.area.selectAll("*").remove();
        svg = this.c.area.append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("data-w", w).attr("data-h", h)
          .attr("role", "img").attr("aria-label", this.o.titolo);
        this.proj = d3.geoIdentity().reflectY(true).fitExtent([[4, 4], [w - 4, h - 4]], D.geo);
        const path = d3.geoPath(this.proj);
        svg.append("g").selectAll("path").data(D.geo.features).join("path")
          .attr("class", "regione").attr("d", path)
          .call(conTip, f => {
            const r = PER_KEY.get(f.properties.key);
            return `<b>${r.nome}</b>Punteggio di accoglienza: ${f2(r.itami)}<br>${r.rank}° posto su 20 · ${NOME_FASCIA[r.fascia]}`;
          });
        svg.append("g").attr("class", "pin");
      }
      const sel = stato.sel;
      svg.selectAll("path.regione")
        .classed("selezionata", f => this.o.modo === "fasce" && stato.step >= 1 && f.properties.key === sel)
        .attr("fill", f => {
          const r = PER_KEY.get(f.properties.key);
          if (this.o.modo === "due") return "#e1e0d9";
          return COLORE_FASCIA[r.fascia];
        });
      // in "fasce" la regione selezionata va in primo piano
      if (sel) svg.selectAll("path.regione").filter(f => f.properties.key === sel).raise();

      const pin = svg.select("g.pin");
      pin.selectAll("*").remove();
      if (this.o.modo === "due") {
        const punti = [
          { n: "Sofia", c: "Trento", lon: 11.12, lat: 46.07, s: 0, col: "var(--fascia-sopra)" },
          { n: "Chiara", c: "Napoli", lon: 14.27, lat: 40.85, s: 1, col: "var(--fascia-sotto)" },
        ].filter(p => stato.step >= p.s);
        const g = pin.selectAll("g").data(punti).join("g")
          .attr("transform", p => `translate(${this.proj([p.lon * COS, p.lat])})`);
        g.append("circle").attr("r", 9).attr("fill", p => p.col).attr("stroke", "#fff").attr("stroke-width", 2.5);
        g.append("text").attr("x", 15).attr("y", -2).attr("class", "etichetta-forte").style("font-size", "15px").text(p => p.n);
        g.append("text").attr("x", 15).attr("y", 15).text(p => `nata a ${p.c}`);
      } else if (sel && stato.step >= 1) {
        const f = D.geo.features.find(f => f.properties.key === sel);
        const [x, y] = d3.geoPath(this.proj).centroid(f);
        const r = PER_KEY.get(sel);
        const g = pin.append("g").attr("transform", `translate(${x},${y})`);
        const t = g.append("text").attr("class", "etichetta-forte").attr("text-anchor", x > w * 0.6 ? "end" : "start")
          .attr("x", x > w * 0.6 ? -10 : 10).attr("y", 4).style("font-size", "14px")
          .style("paint-order", "stroke").style("stroke", "#fff").style("stroke-width", 4)
          .text(`${r.nome}: ${r.rank}°`);
      }
    }
  }

  /* ================================================================
     Classifica: barre divergenti dal valore 100 (regione nella media in tutti gli indicatori)
     ================================================================ */
  class Classifica {
    constructor(el, o) {
      this.o = o;
      this.c = cornice(el, o);
      this.c.leg.html(legendaFasce());
    }
    update(stato) {
      const { w, h } = dimensioni(this.c.area);
      const stretto = w < 480;
      this.c.area.selectAll("*").remove();
      const m = { t: 18, r: 46, b: 22, l: stretto ? 118 : 150 };
      const svg = this.c.area.append("svg").attr("viewBox", `0 0 ${w} ${h}`)
        .attr("role", "img").attr("aria-label", this.o.titolo);
      const dati = REG.slice().sort((a, b) => a.rank - b.rank);
      const y = d3.scaleBand().domain(dati.map(d => d.key)).range([m.t, h - m.b]).padding(0.22);
      const x = d3.scaleLinear().domain([90, 108]).range([m.l, w - m.r]);
      svg.append("g").attr("class", "griglia").selectAll("line").data(x.ticks(6)).join("line")
        .attr("x1", d => x(d)).attr("x2", d => x(d)).attr("y1", m.t - 4).attr("y2", h - m.b);
      svg.append("g").attr("class", "asse").attr("transform", `translate(0,${h - m.b})`)
        .call(d3.axisBottom(x).ticks(6).tickFormat(f0).tickSizeOuter(0)).call(g => g.select(".domain").remove());
      svg.append("line").attr("x1", x(100)).attr("x2", x(100)).attr("y1", m.t - 10).attr("y2", h - m.b)
        .attr("stroke", "var(--ink-2)").attr("stroke-width", 1.5);
      svg.append("text").attr("x", x(100)).attr("y", m.t - 12).attr("text-anchor", "middle").style("font-size", "11px")
        .text("100");
      const riga = svg.append("g").selectAll("g").data(dati).join("g").attr("transform", d => `translate(0,${y(d.key)})`);
      riga.append("rect")
        .attr("x", d => Math.min(x(100), x(d.itami))).attr("width", d => Math.abs(x(d.itami) - x(100)))
        .attr("height", y.bandwidth()).attr("rx", 3).attr("fill", d => COLORE_FASCIA[d.fascia]);
      riga.append("text").attr("x", m.l - 8).attr("y", y.bandwidth() / 2).attr("dy", "0.35em").attr("text-anchor", "end")
        .attr("class", d => d.key === stato.sel ? "etichetta-forte" : null)
        .text(d => (d.key === stato.sel ? "▸ " : "") + nome(d, stretto));
      riga.append("text").attr("y", y.bandwidth() / 2).attr("dy", "0.35em")
        .attr("x", d => d.itami >= 100 ? x(d.itami) + 5 : x(d.itami) - 5)
        .attr("text-anchor", d => d.itami >= 100 ? "start" : "end")
        .style("font-size", "11px").text(d => f1(d.itami));
      riga.append("rect").attr("x", 0).attr("width", w).attr("height", y.bandwidth()).attr("fill", "transparent")
        .call(conTip, d => `<b>${d.nome}</b>${d.rank}° posto · punteggio ${f2(d.itami)}<br>${NOME_FASCIA[d.fascia]}`);
    }
  }

  /* ================================================================
     Heat map: regioni x 4 domini (media degli z-score del dominio)
     ================================================================ */
  const colDiv = d3.scaleDiverging([88, 100, 112],
    d3.piecewise(d3.interpolateLab, ["#b8322f", "#eaa79f", "#f0efec", "#9ec5f4", "#1c5cab"])).clamp(true);

  class Heatmap {
    constructor(el, o) {
      this.o = o;
      this.c = cornice(el, o);
      const stops = d3.range(0, 1.01, 0.1).map(t => colDiv(88 + 24 * t)).join(",");
      this.c.leg.html(`<span>sotto la media</span><span><i class="gradiente" style="background:linear-gradient(90deg,${stops})"></i></span><span>sopra la media</span>`);
    }
    update(stato) {
      const { w, h } = dimensioni(this.c.area);
      const stretto = w < 480;
      this.c.area.selectAll("*").remove();
      const aCapo = stretto || !!this.o.colonne;
      const m = { t: this.o.colonne ? 72 : (stretto ? 46 : 40), r: 4, b: 4, l: stretto ? 118 : 150 };
      const svg = this.c.area.append("svg").attr("viewBox", `0 0 ${w} ${h}`)
        .attr("role", "img").attr("aria-label", this.o.titolo);
      const dati = REG.slice().sort((a, b) => a.rank - b.rank);
      const dom = this.o.colonne || D.domini.map(d => ({ id: d.id, nome: d.nome }));
      const x = d3.scaleBand().domain(dom.map(d => d.id)).range([m.l, w - m.r]).padding(0.06);
      const y = d3.scaleBand().domain(dati.map(d => d.key)).range([m.t, h - m.b]).padding(0.08);
      const evid = (this.o.evidenzia || {})[stato.step];
      svg.append("g").selectAll("text").data(dom).join("text")
        .attr("x", d => x(d.id) + x.bandwidth() / 2).attr("y", m.t - 8).attr("text-anchor", "middle")
        .attr("class", "etichetta-forte").style("font-size", (stretto || this.o.colonne) ? "10.5px" : "12px")
        .each(function (d) {
          const parole = d.nome.split(" ");
          const t = d3.select(this);
          if (aCapo && parole.length > 1) {
            t.append("tspan").attr("x", t.attr("x")).attr("dy", "-1.1em").text(parole[0]);
            t.append("tspan").attr("x", t.attr("x")).attr("dy", "1.1em").text(parole.slice(1).join(" "));
          } else t.text(d.nome);
        });
      if (this.o.colonne) {
        D.domini.forEach(dm => {
          const cols = dom.filter(c => c.dominio === dm.id);
          const x0 = x(cols[0].id), x1 = x(cols[cols.length - 1].id) + x.bandwidth();
          svg.append("line").attr("x1", x0 + 2).attr("x2", x1 - 2).attr("y1", m.t - 50).attr("y2", m.t - 50)
            .attr("stroke", "var(--axis)");
          svg.append("text").attr("x", (x0 + x1) / 2).attr("y", m.t - 56).attr("text-anchor", "middle")
            .style("font-size", "11.5px").style("fill", "var(--ink)").text(dm.nome);
        });
      }
      const riga = svg.append("g").selectAll("g").data(dati).join("g")
        .attr("transform", d => `translate(0,${y(d.key)})`)
        .attr("opacity", d => !evid || evid === d.key ? 1 : 0.28);
      riga.append("text").attr("x", m.l - 8).attr("y", y.bandwidth() / 2).attr("dy", "0.35em").attr("text-anchor", "end")
        .attr("class", d => (d.key === stato.sel || d.key === evid) ? "etichetta-forte" : null)
        .text(d => (d.key === stato.sel ? "▸ " : "") + nome(d, stretto));
      const val = (r, id) => this.o.colonne ? r.z[id] : r.domini[id];
      riga.selectAll("rect").data(r => dom.map(d => ({ r, d }))).join("rect")
        .attr("x", c => x(c.d.id)).attr("width", x.bandwidth()).attr("height", y.bandwidth()).attr("rx", 3)
        .attr("fill", c => colDiv(val(c.r, c.d.id)))
        .call(conTip, c => {
          const v = val(c.r, c.d.id);
          let html = `<b>${c.r.nome} · ${c.d.nome}</b>Punteggio ${f1(v)} (${v >= 100 ? "sopra" : "sotto"} la media di 100)`;
          if (!this.o.colonne) {
            html += "<br>" + D.indicatori.filter(i => i.dominio === c.d.id)
              .map(i => `${i.breve}: ${f1(c.r.z[i.codice])}`).join("<br>");
          } else {
            const ind = D.indicatori.find(i => i.codice === c.d.id);
            html += `<br>Valore: ${f1(c.r.valori[c.d.id])} ${ind.unita}`;
          }
          return html;
        });
      if (evid && !this.o.colonne) {
        // valori nella riga evidenziata: solo li', etichette selettive
        riga.filter(d => d.key === evid).selectAll("text.v").data(r => dom.map(d => ({ r, d }))).join("text")
          .attr("class", "v").attr("x", c => x(c.d.id) + x.bandwidth() / 2).attr("y", y.bandwidth() / 2).attr("dy", "0.35em")
          .attr("text-anchor", "middle").style("font-size", "11px").style("font-weight", 600)
          .style("fill", c => Math.abs(val(c.r, c.d.id) - 100) > 8 ? "#fff" : "#0b0b0b")
          .text(c => f0(val(c.r, c.d.id)));
      }
    }
  }

  /* ================================================================
     Barre orizzontali o punti per un indicatore (zoom)
     o = { codice, ordine: "desc"|"asc", forma: "barre"|"punti", dominio:[a,b],
           riferimenti: [{v, testo, daStep}], evidenzia: {step: [keys]},
           evidenziaSotto: {step, soglia}, riquadroAuto: step }
     ================================================================ */
  class Zoom {
    constructor(el, o) {
      this.o = o;
      this.c = cornice(el, o);
      if (o.legenda) this.c.leg.html(o.legenda);
    }
    update(stato) {
      const o = this.o;
      const { w, h } = dimensioni(this.c.area);
      const stretto = w < 480;
      this.c.area.selectAll("*").remove();
      const m = { t: 22, r: 54, b: 22, l: stretto ? 118 : 150 };
      const svg = this.c.area.append("svg").attr("viewBox", `0 0 ${w} ${h}`)
        .attr("role", "img").attr("aria-label", o.titolo);
      const v = r => r.valori[o.codice];
      const dati = REG.slice().sort((a, b) => o.ordine === "asc" ? v(a) - v(b) : v(b) - v(a));
      const y = d3.scaleBand().domain(dati.map(d => d.key)).range([m.t, h - m.b]).padding(0.25);
      const x = d3.scaleLinear().domain(o.dominio || [0, d3.max(dati, v)]).nice().range([m.l, w - m.r]);
      const nTick = Math.max(2, Math.min(6, Math.floor((w - m.l - m.r) / 60)));
      svg.append("g").attr("class", "griglia").selectAll("line").data(x.ticks(nTick)).join("line")
        .attr("x1", d => x(d)).attr("x2", d => x(d)).attr("y1", m.t - 4).attr("y2", h - m.b);
      svg.append("g").attr("class", "asse").attr("transform", `translate(0,${h - m.b})`)
        .call(d3.axisBottom(x).ticks(nTick).tickFormat(f0).tickSizeOuter(0)).call(g => g.select(".domain").remove());

      const evidSet = new Set((o.evidenzia || {})[stato.step] || []);
      const sotto = o.evidenziaSotto && stato.step >= o.evidenziaSotto.step ? o.evidenziaSotto.soglia : null;
      const inEvidenza = d => evidSet.has(d.key) || (sotto !== null && v(d) < sotto) || d.key === stato.sel;
      const qualcosa = evidSet.size > 0 || sotto !== null;
      const colore = d => !qualcosa ? "var(--serie)" : inEvidenza(d) ? "var(--evidenza)" : "var(--serie-tenue)";

      const riga = svg.append("g").selectAll("g").data(dati).join("g").attr("transform", d => `translate(0,${y(d.key)})`);
      if (o.forma === "punti") {
        riga.append("line").attr("x1", m.l).attr("x2", d => x(v(d))).attr("y1", y.bandwidth() / 2).attr("y2", y.bandwidth() / 2)
          .attr("stroke", "var(--grid)").attr("stroke-width", 2);
        riga.append("circle").attr("cx", d => x(v(d))).attr("cy", y.bandwidth() / 2).attr("r", Math.min(7, y.bandwidth() / 2 + 1))
          .attr("fill", colore).attr("stroke", "var(--surface)").attr("stroke-width", 2);
      } else {
        riga.append("rect").attr("x", x(0)).attr("width", d => Math.max(1, x(v(d)) - x(0))).attr("height", y.bandwidth())
          .attr("rx", 3).attr("fill", colore);
      }
      riga.append("text").attr("x", m.l - 8).attr("y", y.bandwidth() / 2).attr("dy", "0.35em").attr("text-anchor", "end")
        .attr("class", d => inEvidenza(d) && qualcosa || d.key === stato.sel ? "etichetta-forte" : null)
        .text(d => (d.key === stato.sel ? "▸ " : "") + nome(d, stretto));
      // valori: solo per gli elementi evidenziati (o per tutti se nulla e' evidenziato e le righe sono poche)
      riga.filter(d => qualcosa ? inEvidenza(d) : d.key === stato.sel).append("text")
        .attr("x", d => x(v(d)) + (o.forma === "punti" ? 11 : 5)).attr("y", y.bandwidth() / 2).attr("dy", "0.35em")
        .attr("class", "etichetta-forte").style("font-size", "11.5px")
        .style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).text(d => (o.formato || f1)(v(d)));
      riga.append("rect").attr("x", 0).attr("width", w).attr("height", y.bandwidth()).attr("fill", "transparent")
        .call(conTip, d => `<b>${d.nome}</b>${(o.formato || f1)(v(d))} ${o.unitaTip}`);

      (o.riferimenti || []).filter(r => stato.step >= (r.daStep || 0)).forEach((r, i) => {
        svg.append("line").attr("class", "riferimento").attr("x1", x(r.v)).attr("x2", x(r.v))
          .attr("y1", m.t - 6).attr("y2", h - m.b);
        svg.append("text").attr("x", x(r.v)).attr("y", m.t - 10 - (r.riga || 0) * 13).attr("text-anchor", r.ancora || "middle")
          .attr("class", "etichetta-forte").style("font-size", "11.5px")
          .style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 4).text(r.testo);
      });

      if (o.riquadroAuto !== undefined && stato.step >= o.riquadroAuto) this.riquadroAuto(svg, w, h, m);
    }
    // confronto in scala: posto auto (2,5 x 5 m) vs verde pro capite della Puglia
    riquadroAuto(svg, w, h, m) {
      const verde = PER_KEY.get("puglia").valori.URB_1, lato = Math.sqrt(verde);
      const s = Math.min(16, (w - m.l) / 22);
      const gx = w - m.r - 2.5 * s - lato * s - 42, gy = h - m.b - 5 * s - 56;
      const g = svg.append("g").attr("transform", `translate(${gx},${gy})`);
      g.append("rect").attr("x", -12).attr("y", -36).attr("width", 2.5 * s + lato * s + 52).attr("height", 5 * s + 72)
        .attr("rx", 10).attr("fill", "var(--surface)").attr("stroke", "var(--border)");
      g.append("text").attr("x", 0).attr("y", -16).attr("class", "etichetta-forte").text("In scala:");
      g.append("rect").attr("width", 2.5 * s).attr("height", 5 * s).attr("rx", 2)
        .attr("fill", "none").attr("stroke", "var(--ink-2)").attr("stroke-width", 1.5).attr("stroke-dasharray", "4 3");
      g.append("rect").attr("x", 2.5 * s + 28).attr("y", 5 * s - lato * s).attr("width", lato * s).attr("height", lato * s)
        .attr("rx", 2).attr("fill", "var(--evidenza)");
      g.append("text").attr("x", 0).attr("y", 5 * s + 16).style("font-size", "11px").text("posto auto");
      g.append("text").attr("x", 0).attr("y", 5 * s + 29).style("font-size", "11px").text("12,5 m²");
      g.append("text").attr("x", 2.5 * s + 28).attr("y", 5 * s + 16).style("font-size", "11px").text("verde Puglia");
      g.append("text").attr("x", 2.5 * s + 28).attr("y", 5 * s + 29).style("font-size", "11px").text(`${f1(verde)} m²`);
    }
  }

  window.Grafici = { Mappa, Classifica, Heatmap, Zoom, PER_KEY, REG, D, f0, f1, f2, NOME_FASCIA };
})();
