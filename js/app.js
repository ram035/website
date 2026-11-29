/* =========================================================
   app.js — portfolio con thumbnails responsive de 200x250px
   Ramiro Piedrabuena · https://ramiropiedrabuena.website
   ========================================================= */
(function () {
  "use strict";

  var DATA_URL = "data/projects.json";
  /* id de la página que abre el botón BIO: una subpágina sin token que el
     panel crea sola y se edita desde ahí (BIO_ID en admin/js/admin.js). */
  var BIO_PAGINA = "bio";

  var stage   = document.getElementById("stage");
  var layer   = document.getElementById("tokens");
  var stageUi = document.getElementById("stageUi");

  var data       = null;
  var thumbnails = [];        // { p, el, img, fb, sp, titulo, cats }
  var lastOrigin = null;

  /* ---------------- helpers ---------------- */

  function tipoDe(p) {
    var k = p && p.kind;
    if (k === "bulletin" || k === "page") return "page";
    return k === "html" ? "html" : "project";
  }

  function esPortfolio(p) { return !!p && tipoDe(p) === "project"; }
  function tieneToken(p) { return !(p.token && p.token.show === false); }
  function conToken() {
    return data && Array.isArray(data.projects) ? data.projects.filter(tieneToken) : [];
  }

  function findProject(id) {
    if (!data || !Array.isArray(data.projects)) return null;
    for (var i = 0; i < data.projects.length; i++) {
      var p = data.projects[i];
      if (p.id === id) return p;
      if (Array.isArray(p.aliases) && p.aliases.indexOf(id) >= 0) return p;
    }
    return null;
  }

  /* Rectángulo del thumbnail en la pantalla, para animar la apertura y cierre. */
  function tokenRect(id) {
    for (var i = 0; i < thumbnails.length; i++) {
      if (thumbnails[i].p.id === id) {
        var r = thumbnails[i].el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > (window.innerHeight || 0)) return null;
        return r;
      }
    }
    return null;
  }

  /* ---------------- texto que aparece sobre la miniatura ---------------- */

  /* El nombre del proyecto en el idioma actual. Si falta en ese idioma se usa
     el del otro: es un nombre propio y es mejor que dejar el velo vacío. */
  function nombreDe(p) {
    var t = p.title;
    return I18N.tx(t) || (t && (t.es || t.en)) || p.id;
  }

  function categoriasDe(p) {
    var vocabulario = siteTags("category");
    return projectTags(p, "category").map(function (id) {
      return I18N.tx(vocabulario.filter(function (x) { return x.id === id; })[0]);
    }).filter(Boolean).join(" · ");
  }

  function pintarInfo(t) {
    var cats = categoriasDe(t.p);
    t.titulo.textContent = nombreDe(t.p);
    t.cats.textContent = cats;
    t.cats.hidden = !cats;
  }

  /* ---------------- construcción de thumbnails ---------------- */

  function buildThumbnail(p) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "thumbnail";
    btn.dataset.id = p.id;

    var title = I18N.tx(p.title);
    btn.setAttribute("aria-label", (I18N.t("openProject") || "Abrir proyecto") + ": " + (title || p.id));

    var imgSrc = p.token && p.token.image;
    var img = null;
    var fb = null;
    var sp = null;

    if (imgSrc) {
      img = document.createElement("img");
      img.className = "thumbnail__img";
      if (/\.svg($|\?)/i.test(imgSrc)) {
        img.classList.add("thumbnail__img--contain");
      }
      img.loading = "lazy";
      img.alt = title || "";
      img.src = imgSrc;
      btn.appendChild(img);
    }

    fb = document.createElement("div");
    fb.className = "thumbnail__fallback";
    sp = document.createElement("span");
    sp.textContent = title || p.id;
    fb.appendChild(sp);

    if (imgSrc) {
      fb.hidden = true;
      img.addEventListener("error", function () {
        img.hidden = true;
        fb.hidden = false;
      });
    }
    btn.appendChild(fb);

    var info = document.createElement("span");
    info.className = "thumbnail__info";
    info.setAttribute("aria-hidden", "true");   // el botón ya tiene su aria-label
    var titulo = document.createElement("span");
    titulo.className = "thumbnail__title";
    var cats = document.createElement("span");
    cats.className = "thumbnail__cats";
    info.appendChild(titulo);
    info.appendChild(cats);
    btn.appendChild(info);

    btn.addEventListener("click", function () {
      openProject(p.id);
    });

    layer.appendChild(btn);
    var t = { p: p, el: btn, img: img, fb: fb, sp: sp, titulo: titulo, cats: cats };
    pintarInfo(t);
    return t;
  }

  function render() {
    layer.innerHTML = "";
    thumbnails = conToken().map(buildThumbnail);
  }

  /* ---------------- ruteo y navegación de proyectos ---------------- */

  function openProject(id, skipHash) {
    var p = findProject(id);
    if (!p) return;
    lastOrigin = tokenRect(id);
    if (!skipHash) {
      if (location.hash !== "#/p/" + id) location.hash = "#/p/" + id;
      else window.ProjectView.open(p, false, lastOrigin);
    } else {
      window.ProjectView.open(p, false, lastOrigin);
    }
  }

  function closeProject() {
    if (window.ProjectView.nivel && window.ProjectView.nivel() > 0) {
      history.back();
      return;
    }
    var id = window.ProjectView.currentId();
    if (location.hash) {
      history.replaceState(null, "", location.pathname + location.search);
    }
    // abierta desde un enlace de la superficie: se cierra hacia el mismo lugar
    var enlace = enlaceDeOrigen && enlaceDeOrigen.id === id ? enlaceDeOrigen.rect : null;
    window.ProjectView.close(enlace || (id ? tokenRect(id) : lastOrigin));
  }

  /* ---------------- pasar de un proyecto a otro ---------------- */

  function listaNavegable() {
    if (!data || !Array.isArray(data.projects)) return [];
    return data.projects.filter(function (p) {
      return esPortfolio(p) && passes(p) && tieneToken(p);
    });
  }

  function ubicacion() {
    var lista = listaNavegable();
    var id = window.ProjectView.currentId();
    for (var i = 0; i < lista.length; i++) {
      if (lista[i].id === id) return { lista: lista, i: i };
    }
    return { lista: lista, i: -1 };
  }

  function vecino(paso) {
    var u = ubicacion();
    if (u.i < 0 || u.lista.length < 2) return null;
    return u.lista[(u.i + paso + u.lista.length) % u.lista.length];
  }

  function irAProyecto(paso) {
    var p = vecino(paso);
    if (!p) return;
    lastOrigin = tokenRect(p.id);
    history.replaceState(null, "", location.pathname + location.search + "#/p/" + p.id);
    window.ProjectView.swap(p);
    actualizarNav();
  }

  function actualizarNav() {
    var u = ubicacion();
    var hay = u.i >= 0 && u.lista.length > 1;
    var prev = document.getElementById("btnPrev");
    var next = document.getElementById("btnNext");
    if (prev) prev.hidden = !hay;
    if (next) next.hidden = !hay;
    var pv = document.getElementById("projectView");
    if (pv) pv.classList.toggle("tiene-nav", hay);
  }

  var origenEnlace = null;
  var enlaceDeOrigen = null;
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href^="#/p/"]');
    if (a) origenEnlace = a.getBoundingClientRect();
  }, true);

  function syncFromHash() {
    var m = /^#\/p\/([A-Za-z0-9_-]+)$/.exec(location.hash || "");
    if (m) {
      var p = findProject(m[1]);
      if (p) {
        if (p.id !== m[1]) {
          history.replaceState(null, "", location.pathname + location.search + "#/p/" + p.id);
        }
        var abierto = window.ProjectView.currentId();
        if (!abierto) {
          // si se llegó por un enlace (BIO), la ventana crece desde él
          if (origenEnlace) lastOrigin = origenEnlace;
          enlaceDeOrigen = origenEnlace ? { id: p.id, rect: origenEnlace } : null;
          window.ProjectView.open(p, false, origenEnlace || tokenRect(p.id));
        } else if (abierto !== p.id) {
          if (window.ProjectView.pila && window.ProjectView.pila().indexOf(p.id) >= 0) {
            window.ProjectView.cerrarHasta(p.id);
          } else if (window.ProjectView.abrirCapa) {
            window.ProjectView.abrirCapa(p, origenEnlace || window.ProjectView.tomarOrigen());
          } else {
            window.ProjectView.swap(p);
          }
        }
        origenEnlace = null;
        actualizarNav();
        return;
      }
    }
    window.ProjectView.close(lastOrigin);
  }

  /* ---------------- filtros por hashtag ---------------- */

  var TAG_GROUPS = ["category", "industry"];
  var active = { category: [], industry: [] };

  function siteTags(group) {
    var t = (data && data.site && data.site.tags) || {};
    return Array.isArray(t[group]) ? t[group] : [];
  }

  function projectTags(p, group) {
    var t = p.tags || {};
    return Array.isArray(t[group]) ? t[group] : [];
  }

  function passes(p) {
    if (!esPortfolio(p)) return true;
    return TAG_GROUPS.every(function (g) {
      if (!active[g].length) return true;
      var mine = projectTags(p, g);
      return active[g].some(function (id) { return mine.indexOf(id) >= 0; });
    });
  }

  function applyFilters() {
    thumbnails.forEach(function (t) {
      var fuera = !passes(t.p);
      t.el.classList.toggle("is-filtered-out", fuera);
    });
    actualizarNav();
    var any = TAG_GROUPS.some(function (g) { return active[g].length > 0; });
    var clear = document.getElementById("btnClearFilters");
    if (clear) clear.hidden = !any;
    Array.prototype.forEach.call(
      document.querySelectorAll("#filters [data-tag]"),
      function (b) {
        b.setAttribute("aria-pressed",
          active[b.dataset.group].indexOf(b.dataset.tag) >= 0 ? "true" : "false");
      }
    );
  }

  function toggleTag(group, id) {
    var i = active[group].indexOf(id);
    if (i >= 0) active[group].splice(i, 1);
    else active[group].push(id);
    applyFilters();
  }

  function buildFilters() {
    var box = document.getElementById("filters");
    if (!box) return;
    var shown = false;

    TAG_GROUPS.forEach(function (g) {
      var groupEl = box.querySelector('[data-group="' + g + '"]');
      if (!groupEl) return;
      var tagsEl = groupEl.querySelector(".filters__tags");
      if (!tagsEl) return;
      tagsEl.innerHTML = "";

      var used = siteTags(g).filter(function (tag) {
        return data.projects.some(function (p) {
          return projectTags(p, g).indexOf(tag.id) >= 0;
        });
      });

      used.forEach(function (tag) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "stage-ui__btn";
        b.dataset.group = g;
        b.dataset.tag = tag.id;
        b.setAttribute("aria-pressed", "false");
        b.addEventListener("click", function () { toggleTag(g, tag.id); });
        tagsEl.appendChild(b);
      });

      groupEl.hidden = used.length === 0;
      if (used.length) shown = true;

      active[g] = active[g].filter(function (id) {
        return used.some(function (tag) { return tag.id === id; });
      });
    });

    box.hidden = !shown;
    labelFilters();
    applyFilters();
  }

  function labelFilters() {
    TAG_GROUPS.forEach(function (g) {
      var groupEl = document.querySelector('#filters [data-group="' + g + '"]');
      if (!groupEl) return;
      var visibles = 0;
      Array.prototype.forEach.call(groupEl.querySelectorAll("[data-tag]"), function (b) {
        var tag = siteTags(g).filter(function (x) { return x.id === b.dataset.tag; })[0];
        var nombre = I18N.tx(tag);
        b.hidden = !nombre;
        if (nombre) { b.textContent = "#" + nombre; visibles++; }
      });
      groupEl.hidden = visibles === 0;
    });
    var btnClear = document.getElementById("btnClearFilters");
    if (btnClear) btnClear.textContent = I18N.t("allTags");
  }

  /* ---------------- fondo, tema y mantenimiento ---------------- */

  function applyBackground(bg) {
    if (!bg) return;
    var s = document.body.style;

    if (bg.color) s.backgroundColor = bg.color;

    if (typeof bg.image === "string") {
      var ruta = bg.image.trim();
      if (!ruta) s.backgroundImage = "none";
      else s.backgroundImage = 'url("' + ruta.replace(/["'()\\]/g, "") + '")';
    }

    if (bg.repeat) s.backgroundRepeat = bg.repeat;

    var medida = bg.size === "custom" ? (bg.sizeCustom || "") : bg.size;
    if (medida) s.backgroundSize = medida;

    var lugar = bg.position === "custom" ? (bg.positionCustom || "") : bg.position;
    if (lugar) s.backgroundPosition = lugar;

    if (bg.attachment) s.backgroundAttachment = bg.attachment;
  }

  function applyUi(modo) {
    var tema = modo === "clear" ? "clear" : "dark";
    document.documentElement.setAttribute("data-ui", tema);
  }

  var MANT_TEXTO = {
    en: "Website under maintenance, check back soon! Sorry for the inconvenience.",
    es: "Sitio en mantenimiento, ¡volvé pronto! Disculpá las molestias."
  };

  function enMantenimiento(site) {
    return !!(site && site.maintenance && site.maintenance.on);
  }

  function mostrarMantenimiento(site) {
    var m = site.maintenance;
    var aviso = document.createElement("p");
    aviso.className = "mantenimiento";
    aviso.setAttribute("role", "status");
    document.body.appendChild(aviso);
    document.body.classList.add("en-mantenimiento");
    function pintar() {
      var lang = I18N.get();
      aviso.textContent = I18N.tx(m.message) || MANT_TEXTO[lang] || MANT_TEXTO.en;
      aviso.lang = lang;
      Array.prototype.forEach.call(
        document.querySelectorAll("#langSwitch [data-lang]"),
        function (b) { b.setAttribute("aria-pressed", String(b.dataset.lang === lang)); }
      );
    }
    I18N.onChange(pintar);
    pintar();
  }

  function applySite(site) {
    if (!site) return;
    applyBackground(site.background);
    applyUi(site.ui);
    if (site.title) document.title = site.title;
    var nameEl = document.getElementById("siteName");
    if (nameEl) {
      nameEl.textContent = site.title || "";
      if (site.showLabel === false && stageUi) stageUi.style.display = "none";
    }
  }

  /* ---------------- botón BIO ---------------- */

  // sólo aparece si la página existe: así nunca queda un enlace a la nada
  function armarBio() {
    var b = document.getElementById("btnBio");
    var p = findProject(BIO_PAGINA);
    if (!b || !p) return;
    b.href = "#/p/" + p.id;
    b.hidden = false;
  }

  /* ---------------- idioma ---------------- */

  function applyLang() {
    if (data && enMantenimiento(data.site)) return;
    var lang = I18N.get();

    var btnClose = document.getElementById("btnClose");
    if (btnClose) btnClose.setAttribute("aria-label", I18N.t("closeProject"));

    [["btnPrev", "prevProject"], ["btnNext", "nextProject"]].forEach(function (par) {
      var b = document.getElementById(par[0]);
      if (b) { b.setAttribute("aria-label", I18N.t(par[1])); b.title = I18N.t(par[1]); }
    });

    var bio = document.getElementById("btnBio");
    if (bio) { bio.setAttribute("aria-label", I18N.t("bio")); bio.title = I18N.t("bio"); }

    var back = document.getElementById("btnBack");
    if (back) back.textContent = I18N.t("back");

    if (stage) {
      stage.setAttribute("aria-label",
        lang === "es" ? "Portfolio de proyectos" : "Portfolio of projects");
    }

    Array.prototype.forEach.call(
      document.querySelectorAll("#langSwitch [data-lang]"),
      function (b) { b.setAttribute("aria-pressed", b.dataset.lang === lang ? "true" : "false"); }
    );

    thumbnails.forEach(function (t) {
      var name = I18N.tx(t.p.title);
      t.el.setAttribute("aria-label", (I18N.t("openProject") || "Abrir proyecto") + ": " + (name || t.p.id));
      if (t.img) t.img.alt = name || "";
      if (t.sp) t.sp.textContent = name || t.p.id;
      pintarInfo(t);
    });

    labelFilters();
    if (window.ProjectView && window.ProjectView.refresh) window.ProjectView.refresh();
  }

  var PAIS_URL    = "geo/pais.json";
  var PAIS_ESPERA = 1500;

  function idiomaPorPais() {
    var pedido = fetch(PAIS_URL, { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return j && j.lang; })
      .catch(function () { return null; });
    var espera = new Promise(function (listo) {
      window.setTimeout(function () { listo(null); }, PAIS_ESPERA);
    });
    return Promise.race([pedido, espera]);
  }

  /* ---------------- arranque ---------------- */

  function boot() {
    window.ProjectView.init(closeProject);

    I18N.onChange(applyLang);

    Array.prototype.forEach.call(
      document.querySelectorAll("#langSwitch [data-lang]"),
      function (b) {
        b.addEventListener("click", function () { I18N.set(b.dataset.lang); });
      }
    );

    var bPrev = document.getElementById("btnPrev");
    var bNext = document.getElementById("btnNext");
    if (bPrev) window.ProjectView.alPulsar(bPrev, function () { irAProyecto(-1); });
    if (bNext) window.ProjectView.alPulsar(bNext, function () { irAProyecto(1); });

    var clearBtn = document.getElementById("btnClearFilters");
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        TAG_GROUPS.forEach(function (g) { active[g] = []; });
        applyFilters();
      });
    }

    window.addEventListener("hashchange", syncFromHash);

    var idioma = I18N.elegido() ? Promise.resolve(null) : idiomaPorPais();
    var datos = fetch(DATA_URL, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
    idioma.then(function (lang) { I18N.init(lang); });

    Promise.all([idioma, datos])
      .then(function (res) {
        data = res[1];
        if (!Array.isArray(data.projects)) data.projects = [];
        applySite(data.site);
        if (enMantenimiento(data.site)) { mostrarMantenimiento(data.site); return; }
        render();
        armarBio();
        buildFilters();
        applyLang();
        actualizarNav();
        syncFromHash();
      })
      .catch(function (err) {
        console.error("No se pudo cargar " + DATA_URL, err);
        if (layer) {
          layer.innerHTML =
            '<p style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);' +
            'background:#fff;padding:18px 22px;font-size:13px;max-width:80vw;text-align:center">' +
            I18N.t("loadError") + "</p>";
        }
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
