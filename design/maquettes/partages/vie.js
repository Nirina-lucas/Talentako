// Interactions de la maquette Talentako (même principe qu'Astek Life Hub) : ce qu'on peut cliquer change vraiment.
// Filtres et onglets (la pastille glisse), j'aime, étoiles, interrupteurs ; boutons qui chargent avant l'écran suivant ;
// chiffres qui montent au chargement (700 ms) ; onde au clic ; messages qui s'effacent.
(function () {
  const reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Chiffres et prix : 0 → valeur en 300 ms (« 250 000 Ar », « 4,8 », « 14 »)
  function monter(el) {
    const n = [...el.childNodes].find((x) => x.nodeType === 3 && /\d/.test(x.textContent));
    if (!n) return;
    const m = n.textContent.match(/^(\s*)(\d(?:[\d  ]*\d)?)(,\d+)?(.*)$/s);
    if (!m) return;
    const entier = parseInt(m[2].replace(/\D/g, ""), 10);
    const dec = m[3] ? m[3].length - 1 : 0;
    const cible = entier + (dec ? parseFloat("0." + m[3].slice(1)) : 0);
    if (!(cible >= 2) || reduit || navigator.webdriver) return;
    const t0 = performance.now(), duree = 700;
    const fmt = (v) => {
      const s = dec ? v.toFixed(dec).replace(".", ",") : String(Math.round(v));
      const [e, d] = s.split(",");
      return e.replace(/\B(?=(\d{3})+(?!\d))/g, " ") + (d ? "," + d : "");
    };
    const pas = (t) => {
      const p = Math.min(1, (t - t0) / duree), v = cible * (1 - Math.pow(1 - p, 3));
      n.textContent = m[1] + fmt(p < 1 ? v : cible) + m[4];
      if (p < 1) requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
  }
  document.querySelectorAll(".budget, .carte-chat .prix, .prop .prix, .infos .prix, .chiffres b, .reperes b, .badge b, .offre b, .estim b").forEach(monter);

  // Messages en bas de l'écran : s'effacent tout seuls
  function toast(texte) {
    const t = document.createElement("div");
    t.className = "toast";
    t.innerHTML = '<i><svg class="i"><use href="#i-coche"/></svg></i>' + texte;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add("part"), 3500);
    setTimeout(() => t.remove(), 4000);
  }
  window.talentakoToast = toast;

  // Pastille qui glisse entre les filtres d'une même rangée
  const hotes = [...document.querySelectorAll(".onglets")].filter((h) => { const p = [...h.querySelectorAll(".puce")]; return p.length && p.every((x) => x.offsetTop === p[0].offsetTop); });
  function placer(h, sans) {
    const g = h.querySelector(".glisse"), a = h.querySelector(".puce.on");
    if (!g) return;
    if (!a) { g.style.opacity = 0; return; }
    g.classList.toggle("sans", !!sans);
    g.style.opacity = 1;
    g.style.top = a.offsetTop + "px";
    g.style.height = a.offsetHeight + "px";
    g.style.width = a.offsetWidth + "px";
    g.style.transform = `translateX(${a.offsetLeft}px)`;
  }
  hotes.forEach((h) => {
    if (h.querySelectorAll(".puce.on").length > 1) return;
    const g = document.createElement("span");
    g.className = "glisse";
    h.prepend(g);
    h.classList.add("glisse-hote");
    placer(h, true);
  });
  document.fonts && document.fonts.ready.then(() => hotes.forEach((h) => placer(h, true)));

  // Onglets du menu : pastille qui glisse, d'une page à l'autre
  const nav = document.querySelector("header nav");
  const hdr = document.querySelector("header[data-actif]");
  if (nav && hdr) {
    const actif = nav.querySelector(`a[data-p="${hdr.dataset.actif}"]`);
    const g = document.createElement("span");
    g.className = "glisse";
    nav.prepend(g);
    nav.classList.add("glisse-nav");
    const poser = (a, sans) => {
      if (!a) { g.style.opacity = 0; return; }
      g.classList.toggle("sans", !!sans);
      g.style.opacity = 1;
      Object.assign(g.style, { top: a.offsetTop + "px", height: a.offsetHeight + "px", width: a.offsetWidth + "px", transform: `translateX(${a.offsetLeft}px)` });
    };
    if (actif) actif.classList.add("actif-nav");
    let avant = null;
    try { avant = JSON.parse(sessionStorage.getItem("onglet-glisse") || "null"); sessionStorage.removeItem("onglet-glisse"); } catch (_) {}
    if (avant && actif && !reduit) {
      g.classList.add("sans");
      Object.assign(g.style, { top: actif.offsetTop + "px", height: actif.offsetHeight + "px", width: avant.w + "px", transform: `translateX(${avant.x}px)` });
      g.getBoundingClientRect();
      requestAnimationFrame(() => requestAnimationFrame(() => poser(actif, false)));
    } else poser(actif, true);
    document.fonts && document.fonts.ready.then(() => { if (!g.classList.contains("sans") || !avant) poser(actif, !avant); });
    nav.addEventListener("click", (e) => {
      const a = e.target.closest("a"); if (!a || a === actif) return;
      const href = a.getAttribute("href"); if (!href || href.startsWith("#")) return;
      e.preventDefault();
      sessionStorage.setItem("onglet-glisse", JSON.stringify({ x: actif ? actif.offsetLeft : a.offsetLeft, w: actif ? actif.offsetWidth : a.offsetWidth }));
      if (actif) actif.classList.remove("actif-nav");
      a.classList.add("actif-nav");
      poser(a, false);
      setTimeout(() => { location.href = href; }, reduit ? 0 : 380);
    });
  }

  // Barre d'onglets mobile : la pastille glisse d'un onglet à l'autre, d'une page à l'autre
  const om = document.querySelector(".onglets-mobile");
  if (om && getComputedStyle(om).display !== "none") {
    const actifM = om.querySelector(`a[data-p="${om.dataset.actif}"]`);
    const gm = document.createElement("span"); gm.className = "glisse-m"; om.prepend(gm); om.classList.add("avec-glisse");
    const poserM = (a, sans) => {
      if (!a) { gm.style.opacity = 0; return; }
      gm.classList.toggle("sans", !!sans); gm.style.opacity = 1;
      Object.assign(gm.style, { top: a.offsetTop + "px", height: a.offsetHeight + "px", width: a.offsetWidth + "px", transform: `translateX(${a.offsetLeft}px)` });
    };
    if (actifM) actifM.classList.add("actif-m");
    let avantM = null;
    try { avantM = JSON.parse(sessionStorage.getItem("onglet-mobile-glisse") || "null"); sessionStorage.removeItem("onglet-mobile-glisse"); } catch (_) {}
    if (avantM && actifM && !reduit) {
      gm.classList.add("sans");
      Object.assign(gm.style, { top: actifM.offsetTop + "px", height: actifM.offsetHeight + "px", width: avantM.w + "px", transform: `translateX(${avantM.x}px)` });
      gm.getBoundingClientRect();
      requestAnimationFrame(() => requestAnimationFrame(() => poserM(actifM, false)));
    } else poserM(actifM, true);
    om.addEventListener("click", (e) => {
      const a = e.target.closest("a"); if (!a || a === actifM) return;
      const href = a.getAttribute("href"); if (!href) return;
      e.preventDefault();
      sessionStorage.setItem("onglet-mobile-glisse", JSON.stringify({ x: actifM ? actifM.offsetLeft : a.offsetLeft, w: actifM ? actifM.offsetWidth : a.offsetWidth }));
      if (actifM) actifM.classList.remove("actif-m");
      om.dataset.actif = a.dataset.p; a.classList.add("actif-m");
      setTimeout(() => poserM(a, false), 20);
      setTimeout(() => { location.href = href; }, reduit ? 0 : 360);
    });
  }

  // Onde au clic, depuis le point touché
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest(".btn");
    if (!b || reduit) return;
    const r = b.getBoundingClientRect(), d = Math.hypot(Math.max(e.clientX - r.left, r.right - e.clientX), Math.max(e.clientY - r.top, r.bottom - e.clientY)) * 2;
    const o = document.createElement("span");
    o.className = "onde";
    Object.assign(o.style, { width: d + "px", height: d + "px", left: e.clientX - r.left - d / 2 + "px", top: e.clientY - r.top - d / 2 + "px" });
    b.appendChild(o);
    setTimeout(() => o.remove(), 800);
  });

  document.addEventListener("click", (e) => {
    const a = e.target.closest("a, .puce, .bascule, .vis, .etoiles-choix svg, .tuiles-cat a");
    if (!a) return;

    // Puces de filtre : une seule active par rangée (la pastille glisse) ; catégories de formulaire : plusieurs possibles
    if (a.matches(".puce") && a.tagName !== "A") {
      const rangee = a.parentElement;
      const multiple = !!rangee.closest("#avis, .bloc, .disc");
      if (multiple) a.classList.toggle("on");
      else { rangee.querySelectorAll(".puce").forEach((x) => x.classList.remove("on")); a.classList.add("on"); }
      a.classList.remove("vient"); void a.offsetWidth; if (a.classList.contains("on")) a.classList.add("vient");
      if (rangee.classList.contains("glisse-hote")) placer(rangee, false);
      return;
    }
    // Tuiles de catégorie : sur place
    if (a.closest(".tuiles-cat")) {
      e.preventDefault();
      a.parentElement.querySelectorAll("a").forEach((x) => x.classList.remove("on"));
      a.classList.add("on");
      a.scrollIntoView({ behavior: reduit ? "auto" : "smooth", inline: "nearest", block: "nearest" });
      return;
    }
    // Interrupteurs
    if (a.matches(".bascule, .vis")) { a.classList.toggle("off"); if (a.matches(".vis")) a.lastChild.textContent = a.classList.contains("off") ? "Masqué" : "Visible"; return; }
    // J'aime : le cœur se remplit et le compteur bouge
    if (a.matches(".reactions .r") && a.querySelector('use[href="#i-coeur"]')) {
      e.preventDefault();
      const n = [...a.childNodes].find((x) => x.nodeType === 3 && /\d/.test(x.textContent));
      const aime = !a.classList.contains("aime");
      a.classList.toggle("aime", aime);
      a.classList.remove("vient"); void a.offsetWidth; if (aime) a.classList.add("vient");
      if (n) n.textContent = n.textContent.replace(/\d+/, (d) => String(parseInt(d, 10) + (aime ? 1 : -1)));
      return;
    }
    // Étoiles de la fenêtre d'avis
    if (a.matches(".etoiles-choix svg")) {
      const toutes = [...a.parentElement.querySelectorAll("svg")], i = toutes.indexOf(a);
      toutes.forEach((x, j) => { x.classList.toggle("plein", j <= i); x.classList.remove("vient"); });
      void a.offsetWidth; a.classList.add("vient");
      const mot = a.parentElement.querySelector("span");
      if (mot) mot.textContent = ["Décevant", "Moyen", "Bien", "Très bien", "Excellent"][i];
      return;
    }

    // Actions principales : un temps de chargement court, puis l'écran suivant
    if (a.tagName !== "A" || !a.classList.contains("btn-accent")) return;
    const href = a.getAttribute("href") || "";
    if (!href || href.startsWith("#") || reduit) return;
    e.preventDefault();
    a.classList.add("charge");
    setTimeout(() => { a.classList.remove("charge"); location.href = href; }, 650);
  });

  // Messagerie : toucher une conversation ouvre le fil
  document.querySelectorAll(".conv").forEach((c) => c.addEventListener("click", () => { location.href = "5-Messagerie.html"; }));

  // Étoiles de la carte d'avis : survol progressif
  document.querySelectorAll(".etoiles").forEach((r) => {
    const toutes = [...r.querySelectorAll("a")];
    toutes.forEach((s, i) => {
      s.addEventListener("mouseenter", () => toutes.forEach((x, j) => x.classList.toggle("on", j <= i)));
    });
    r.addEventListener("mouseleave", () => toutes.forEach((x) => x.classList.remove("on")));
  });
})();
