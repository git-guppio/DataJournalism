/* Storia per i genitori: scrollytelling + quiz prima/dopo. */
(function () {
  const G = window.Grafici;
  const { PER_KEY, REG, f1, f0, f2, NOME_FASCIA } = G;
  const stato = { sel: null, pre: {}, post: {} };

  /* Punto di aggancio per la misura dei KPI (KR1.2 quiz, KR2.1 scroll, CTA).
     In pubblicazione va collegato allo strumento di analytics; qui registra solo in console. */
  function registraKPI(evento, dati) { console.debug("[KPI]", evento, dati || ""); }

  /* ---------- grafici delle sezioni ---------- */
  const SUD = ["abruzz", "molise", "basili", "puglia", "calabr", "campan", "sicili"];
  const grafici = {
    evento: new G.Mappa("#fig-evento", {
      modo: "due", titolo: "Due bambine, stessa età",
      sottotitolo: "Le regioni italiane", fonte: "Storie di fantasia; confini: openpolis (CC-BY 4.0).",
    }),
    quadro: [
      new G.Mappa("#fig-quadro-mappa", {
        modo: "fasce", titolo: "Il Centro-Nord è più accogliente per i bambini",
        sottotitolo: "Punteggio di accoglienza per regione (100 = media delle regioni), anno 2023",
      }),
      new G.Classifica("#fig-quadro-barre", {
        titolo: "Quindici punti separano la prima regione dall'ultima",
        sottotitolo: "Punteggio di accoglienza per regione, distanza dalla media (100), anno 2023",
      }),
    ],
    squilibri: new G.Heatmap("#fig-squilibri", {
      titolo: "Nessuna regione è forte in tutto",
      sottotitolo: "Punteggio per area (media dei 3 indicatori; 100 = media delle regioni), anno 2023",
      evidenzia: { 1: "valle ", 2: "calabr" },
    }),
    nido: new G.Zoom("#fig-nido", {
      codice: "SERV_1", forma: "punti", ordine: "desc", dominio: [0, 55],
      titolo: "Le regioni sotto l'obiettivo europeo per i nidi sono tutte al Sud",
      sottotitolo: "Posti autorizzati nei servizi per la prima infanzia ogni 100 bambini di 0-2 anni, per regione, anno 2023",
      fonte: "Fonte: Istat, Offerta di nidi e servizi integrativi per la prima infanzia, 2023. Obiettivi: Consiglio europeo (2002 e 2022).",
      unitaTip: "posti ogni 100 bambini 0-2 anni",
      riferimenti: [
        { v: 33, testo: "obiettivo UE: 33", daStep: 1, ancora: "end" },
        { v: 45, testo: "nuovo obiettivo UE 2030: 45", daStep: 2, riga: 1, ancora: "middle" },
      ],
      evidenziaSotto: { step: 2, soglia: 33 },
      evidenzia: { 3: ["umbria"] },
    }),
    pediatra: new G.Zoom("#fig-pediatra", {
      codice: "SERV_3", forma: "barre", ordine: "desc",
      titolo: "Quanti bambini per ogni pediatra: il Piemonte è ultimo",
      sottotitolo: "Residenti di 0-14 anni per pediatra di libera scelta, per regione, anno 2023 (più è lunga la barra, peggio è)",
      fonte: "Fonte: Ministero della Salute, Annuario statistico del SSN 2023; elaborazione dell'autore. La media è quella semplice delle 20 regioni.",
      formato: f0, unitaTip: "bambini 0-14 per pediatra",
      riferimenti: [{ v: G.D.medie_regioni.SERV_3, testo: `media delle regioni: ${f0(G.D.medie_regioni.SERV_3)}`, daStep: 0, ancora: "start" }],
      evidenzia: { 1: ["piemon", "toscan"] },
    }),
    parco: new G.Zoom("#fig-parco", {
      codice: "URB_1", forma: "barre", ordine: "desc",
      titolo: "Verde urbano: da 319 a 11 metri quadrati per abitante",
      sottotitolo: "Metri quadrati di verde urbano per abitante nei comuni capoluogo, per regione, anno 2023",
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
      document.getElementById("fig-quadro-mappa").hidden = step >= 2;
      document.getElementById("fig-quadro-barre").hidden = step < 2;
      grafici.quadro[step >= 2 ? 1 : 0].update({ step, sel: stato.sel });
      if (step === 1) testoTuaRegione();
      return;
    }
    grafici[id].update({ step, sel: stato.sel });
  }
  function aggiornaTutti() {
    Object.keys(grafici).forEach(id => aggiorna(id, passoCorrente[id] || 0));
  }

  function testoTuaRegione() {
    const el = document.getElementById("testo-tua-regione");
    if (!stato.sel) {
      el.innerHTML = "Non hai scelto una regione nel quiz iniziale. Passa il dito o il mouse sulla mappa per scoprire il punteggio di ciascuna.";
      return;
    }
    const r = PER_KEY.get(stato.sel);
    el.innerHTML = `La tua regione, <strong>${r.nome}</strong>, è al <strong>${r.rank}° posto</strong> su 20, con un punteggio di <strong>${f1(r.itami)}</strong>: <strong>${NOME_FASCIA[r.fascia]}</strong>.`;
  }

  /* ---------- scrollama ---------- */
  function avviaScroll() {
    const mobile = window.matchMedia("(max-width: 820px)").matches;
    document.querySelectorAll("section.scrolly").forEach(sec => {
      const id = sec.dataset.grafico;
      const sc = scrollama();
      sc.setup({ step: sec.querySelectorAll(".step"), offset: mobile ? 0.68 : 0.55 })
        .onStepEnter(({ element }) => {
          sec.querySelectorAll(".step").forEach(s => s.classList.toggle("attivo", s === element));
          aggiorna(id, +element.dataset.step);
          registraKPI("sezione", `${id}:${element.dataset.step}`);
        });
      aggiorna(id, 0);
    });
    let t;
    window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(aggiornaTutti, 200); });
  }

  /* ---------- quiz ---------- */
  const OPZ_POS = [["sopra", "Sopra la media"], ["in linea", "In linea"], ["sotto", "Sotto la media"]];
  const OPZ_NIDO = [["lombar", "Lombardia"], ["umbria", "Umbria"], ["lazio", "Lazio"]];
  const NIDO_GIUSTA = d3.greatest(REG, r => r.valori.SERV_1).key;

  function costruisciQuiz(radice, quale) {
    const box = document.querySelector(radice);
    const sel = box.querySelector("select");
    REG.slice().sort((a, b) => a.nome.localeCompare(b.nome, "it")).forEach(r => {
      const o = document.createElement("option"); o.value = r.key; o.textContent = r.nome; sel.appendChild(o);
    });
    sel.addEventListener("change", () => {
      stato[quale].regione = sel.value || null;
      stato.sel = sel.value || stato.sel;
      if (quale === "pre") document.querySelector("#quiz-post select").value = sel.value;
      aggiornaTutti();
      if (quale === "post") valuta();
    });
    function gruppo(sel, opzioni, campo) {
      const c = box.querySelector(sel);
      opzioni.forEach(([v, t]) => {
        const b = document.createElement("button"); b.type = "button"; b.dataset.v = v; b.textContent = t;
        b.setAttribute("aria-pressed", "false");
        b.addEventListener("click", () => {
          stato[quale][campo] = v;
          c.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
          registraKPI(`quiz-${quale}`, { campo, v });
          if (quale === "post") valuta();
          else document.querySelector("#quiz-pre .esito").textContent = "Grazie! Tieni a mente la tua risposta: la ritroverai alla fine.";
        });
        c.appendChild(b);
      });
    }
    gruppo(".scelte-pos", OPZ_POS, "pos");
    gruppo(".scelte-nido", OPZ_NIDO, "nido");
  }

  function valuta() {
    const p = stato.post, box = document.querySelector("#quiz-post");
    const reg = p.regione || stato.sel;
    const esito = box.querySelector(".esito");
    if (!reg || !p.pos || !p.nido) { esito.textContent = "Rispondi a entrambe le domande per vedere il risultato."; return; }
    const r = PER_KEY.get(reg);
    box.querySelectorAll(".scelte-pos button").forEach(b => b.classList.toggle("giusta", b.dataset.v === r.fascia));
    box.querySelectorAll(".scelte-nido button").forEach(b => b.classList.toggle("giusta", b.dataset.v === NIDO_GIUSTA));
    const ok = (p.pos === r.fascia) + (p.nido === NIDO_GIUSTA);
    const pre = stato.pre;
    const okPre = pre.pos ? (pre.pos === PER_KEY.get(pre.regione || reg).fascia) + (pre.nido === NIDO_GIUSTA) : null;
    const debole = Object.entries(r.domini).sort((a, b) => a[1] - b[1])[0];
    const nomeDom = G.D.domini.find(d => d.id === debole[0]).nome.toLowerCase();
    esito.innerHTML = `Risposte corrette: <strong>${ok} su 2</strong>` +
      (okPre !== null ? ` (all'inizio: ${okPre} su 2).` : ".") +
      `<br><strong>${r.nome}</strong>: ${r.rank}° posto su 20, ${NOME_FASCIA[r.fascia]}. ` +
      `L'area da migliorare è <strong>${nomeDom}</strong>. ` +
      `Il record dei posti al nido è dell'<strong>Umbria</strong>: ${f1(PER_KEY.get("umbria").valori.SERV_1)} ogni 100 bambini.`;
    registraKPI("quiz-esito", { ok, okPre });
  }

  /* ---------- condivisione ---------- */
  function avviaCondivisione() {
    const b = document.getElementById("condividi");
    b.addEventListener("click", async () => {
      const dati = { title: document.title, text: "Stessa età, diverse opportunità: quanto è a misura di bambino la tua regione?", url: location.href };
      registraKPI("cta", "condividi");
      try {
        if (navigator.share) await navigator.share(dati);
        else { await navigator.clipboard.writeText(location.href); b.textContent = "Link copiato"; }
      } catch (e) { /* condivisione annullata */ }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    costruisciQuiz("#quiz-pre", "pre");
    costruisciQuiz("#quiz-post", "post");
    avviaCondivisione();
    avviaScroll();
    // KR2.1: profondita' di scroll (arrivo in fondo alla storia)
    new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { registraKPI("fine-storia"); o.disconnect(); } })
      .observe(document.getElementById("quiz-post"));
  });
})();
