// Vitrine (accueil) : parallaxe, défilement par section, inclinaison 3D qui suit la souris, apparitions au défilement,
// titre qui monte mot à mot, survol des boutons en cercle, barre de progression. Coupé si « Réduire les animations » est actif,
// et figé pour l'export PNG du canevas (navigator.webdriver).
(function () {
  const reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fige = reduit || navigator.webdriver;
  const html = document.documentElement;
  if (fige) { html.classList.add("fige"); return; }
  const tactile = matchMedia("(pointer: coarse)").matches;

  // ── Titre : chaque mot monte, l'un après l'autre ──
  let n = 0;
  document.querySelectorAll(".titre-mots").forEach((h) => {
    const marcher = (el) => {
      [...el.childNodes].forEach((x) => {
        if (x.nodeType === 3) {
          const frag = document.createDocumentFragment();
          x.textContent.split(/(\s+)/).forEach((m) => {
            if (!m) return;
            if (/^\s+$/.test(m)) { frag.appendChild(document.createTextNode(m)); return; }
            const o = document.createElement("span"); o.className = "mot";
            const i = document.createElement("span"); i.textContent = m; i.style.animationDelay = 120 + n++ * 90 + "ms";
            o.appendChild(i); frag.appendChild(o);
          });
          x.replaceWith(frag);
        } else if (x.nodeType === 1 && x.tagName !== "BR") marcher(x);
      });
    };
    marcher(h);
  });

  // ── Apparitions au défilement ──
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("vu"); io.unobserve(e.target); } }), { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll("[data-revele], [data-cascade]").forEach((el) => io.observe(el));

  // ── Images qui glissent dans leur cadre ──
  document.querySelectorAll("[data-parallaxe-img]").forEach((el) => {
    const cadre = document.createElement("span"); cadre.className = "cadre-px";
    const img = document.createElement("span"); img.className = "img-px";
    cadre.appendChild(img); el.prepend(cadre);
  });

  // ── Barre de progression du défilement ──
  const barre = document.createElement("div"); barre.className = "progression"; document.body.appendChild(barre);

  // ── Défilement par section : un coup de molette = la section suivante, qui se cale en haut de l'écran.
  //    Seulement si la page défile vraiment (pas dans le canevas, où l'écran est affiché en entier).
  let cible = scrollY, courant = scrollY, enCours = false;
  const max = () => document.documentElement.scrollHeight - innerHeight;
  const defile = max() > 40 && !tactile;
  const arrets = () => {
    const pts = [0, ...[...document.querySelectorAll(".rencontre, .moment, .bande, .services, .reperes")]
      .map((el) => el.getBoundingClientRect().top + scrollY - (el.matches(".bande") ? 0 : 60)), max()];
    return [...new Set(pts.map((v) => Math.max(0, Math.min(max(), Math.round(v)))))].sort((x, y) => x - y);
  };
  function aller(y) {
    const depart = scrollY, ecart = y - depart, t0 = performance.now(), duree = 950;
    if (Math.abs(ecart) < 2) return;
    enCours = true;
    const doux = (t) => 1 - Math.pow(1 - t, 4);
    const pas = (t) => {
      const p = Math.min(1, (t - t0) / duree);
      scrollTo(0, depart + ecart * doux(p));
      if (p < 1) requestAnimationFrame(pas); else setTimeout(() => { enCours = false; }, 120);
    };
    requestAnimationFrame(pas);
  }
  function suivante(sens) {
    const a = arrets(), y = scrollY;
    const t = sens > 0 ? a.find((v) => v > y + 8) : [...a].reverse().find((v) => v < y - 8);
    aller(t === undefined ? (sens > 0 ? max() : 0) : t);
  }
  if (defile) {
    let cumul = 0, dernier = 0;
    addEventListener("wheel", (e) => {
      if (e.ctrlKey) return;
      e.preventDefault();
      if (enCours) return;
      const maint = performance.now();
      if (maint - dernier > 250) cumul = 0;
      dernier = maint; cumul += e.deltaY;
      if (Math.abs(cumul) > 40) { suivante(Math.sign(cumul)); cumul = 0; }
    }, { passive: false });
    addEventListener("keydown", (e) => {
      if (/input|textarea/i.test(document.activeElement.tagName)) return;
      const sens = { ArrowDown: 1, PageDown: 1, " ": 1, ArrowUp: -1, PageUp: -1 }[e.key];
      if (e.key === "Home") { e.preventDefault(); aller(0); return; }
      if (e.key === "End") { e.preventDefault(); aller(max()); return; }
      if (!sens) return;
      e.preventDefault(); if (!enCours) suivante(sens);
    });
    document.addEventListener("click", (e) => {
      const a = e.target.closest('a[href^="#"]'); if (!a) return;
      const el = document.getElementById(a.getAttribute("href").slice(1));
      if (!el || el.matches(".modale, .panneau-notifs, .menu-moi")) return;
      e.preventDefault(); aller(Math.min(max(), el.getBoundingClientRect().top + scrollY - 60));
    });
  }


  const fonds = [...document.querySelectorAll("[data-parallaxe]")];
  const imgs = [...document.querySelectorAll("[data-parallaxe-img]")];
  const couches = [...document.querySelectorAll("[data-defile]")];
  function image() {
    const y = scrollY;
    fonds.forEach((f) => { f.style.transform = `translate3d(0, ${y * parseFloat(f.dataset.parallaxe)}px, 0) scale(${1.06 + Math.min(y, 900) / 9000})`; });
    imgs.forEach((el) => {
      const r = el.getBoundingClientRect(), c = (r.top + r.height / 2 - innerHeight / 2);
      el.querySelector(".img-px").style.transform = `translate3d(0, ${c * -parseFloat(el.dataset.parallaxeImg)}px, 0)`;
    });
    const hautHero = Math.min(1, y / 700);
    couches.forEach((c) => { c.style.transform = `translate3d(0, ${y * parseFloat(c.dataset.defile)}px, 0)`; c.style.opacity = 1 - hautHero * .95; });
    barre.style.transform = `scaleX(${max() > 0 ? y / max() : 0})`;
    requestAnimationFrame(image);
  }
  requestAnimationFrame(image);

  // ── Inclinaison 3D qui suit la souris, avec reflet ──
  if (!tactile) document.querySelectorAll("[data-tilt]").forEach((el) => {
    const fort = parseFloat(el.dataset.tilt) || 8;
    const reflet = document.createElement("span"); reflet.className = "reflet"; el.appendChild(reflet);
    el.addEventListener("mousemove", (e) => {
      const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.classList.add("suit");
      el.style.transform = `perspective(1000px) rotateX(${(.5 - py) * 2 * fort}deg) rotateY(${(px - .5) * 2 * fort}deg) scale(1.02)`;
      el.style.setProperty("--rx", px * 100 + "%"); el.style.setProperty("--ry", py * 100 + "%");
    });
    el.addEventListener("mouseleave", () => { el.classList.remove("suit"); el.style.transform = ""; });
  });

  // ── Survol des boutons : la couleur part du point d'entrée de la souris et s'étend en cercle ──
  document.querySelectorAll(".btn").forEach((b) => {
    const poser = (e) => {
      const r = b.getBoundingClientRect();
      b.style.setProperty("--hx", e.clientX - r.left + "px");
      b.style.setProperty("--hy", e.clientY - r.top + "px");
      b.style.setProperty("--d", Math.hypot(r.width, r.height) * 2.2 + "px");
    };
    b.addEventListener("mouseenter", poser);
    b.addEventListener("mouseleave", poser);
  });
})();
