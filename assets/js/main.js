/* Miraré · comportamiento de la landing. Sin dependencias. */
(function () {
  'use strict';
  var doc = document;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* El trazo del techo: longitud real en pantalla para dibujarlo completo */
  var roofs = doc.querySelectorAll('.hero-roof, .cierre__roof');
  function measureRoofs() {
    roofs.forEach(function (svg) {
      var line = svg.querySelector('polyline');
      var r = svg.getBoundingClientRect();
      var sx = r.width / 1000, sy = r.height / 100;
      var pts = line.getAttribute('points').trim().split(/\s+/).map(function (p) { return p.split(',').map(Number); });
      var len = 0;
      for (var i = 1; i < pts.length; i++) {
        len += Math.hypot((pts[i][0] - pts[i - 1][0]) * sx, (pts[i][1] - pts[i - 1][1]) * sy);
      }
      svg.style.setProperty('--len', Math.ceil(len + 20) + 'px');
    });
  }
  measureRoofs();
  window.addEventListener('resize', measureRoofs, { passive: true });

  /* Cabecera: se vuelve sólida al bajar */
  var head = doc.querySelector('[data-head]');
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      head.classList.toggle('is-solid', window.scrollY > 8);
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Menú en el celular */
  var btn = doc.querySelector('[data-menu-btn]');
  var label = doc.querySelector('[data-menu-label]');
  var nav = doc.querySelector('[data-nav]');
  function setMenu(open) {
    head.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    label.textContent = open ? 'Cerrar menú' : 'Menú';
    doc.documentElement.style.overflow = open ? 'hidden' : '';
    /* con el menú abierto, el resto de la página no se puede tocar ni recorrer con teclado */
    [doc.querySelector('main'), doc.querySelector('.site-foot')].forEach(function (el) { if (el) el.inert = open; });
    if (open) { var first = nav.querySelector('a'); if (first) first.focus(); }
  }
  btn.addEventListener('click', function () { setMenu(btn.getAttribute('aria-expanded') !== 'true'); });
  nav.addEventListener('click', function (e) { if (e.target.closest('a') && head.classList.contains('is-open')) setMenu(false); });
  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && head.classList.contains('is-open')) { setMenu(false); btn.focus(); }
  });
  window.matchMedia('(min-width: 900px)').addEventListener('change', function (m) { if (m.matches) setMenu(false); });

  /* Revelados al bajar: el vidrio se abre, el texto sube.
     El contenido nunca depende de la animación: el estado oculto (clase .reveal-on en <html>)
     solo se activa cuando el observador responde por primera vez, y un rescate muestra
     todo lo que ya está en pantalla o arriba de ella (a los 4 s y cada vez que se deja de desplazar). */
  var html = doc.documentElement;
  var items = Array.prototype.slice.call(doc.querySelectorAll('[data-reveal]'));
  function showAll() { items.forEach(function (el) { el.classList.add('is-in'); }); }
  function inOrAbove(r) { return r.top < (window.innerHeight || html.clientHeight); }
  if (!('IntersectionObserver' in window) || reduce.matches) {
    showAll();
  } else {
    var armed = false;
    var io = new IntersectionObserver(function (entries) {
      var first = !armed;
      if (first) { armed = true; html.classList.add('reveal-on'); }
      entries.forEach(function (en) {
        if (en.isIntersecting || (first && inOrAbove(en.boundingClientRect))) {
          en.target.classList.add('is-in'); io.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
    items.forEach(function (el) { io.observe(el); });

    var rescue = function () {
      items.forEach(function (el) {
        if (!el.classList.contains('is-in') && inOrAbove(el.getBoundingClientRect())) { el.classList.add('is-in'); io.unobserve(el); }
      });
    };
    setTimeout(function () {
      if (!armed) { io.disconnect(); showAll(); } else { rescue(); }
    }, 4000);
    var idle = null;
    window.addEventListener('scroll', function () {
      clearTimeout(idle);
      idle = setTimeout(function () { if (armed) rescue(); }, 600);
    }, { passive: true });
  }

  /* Sección activa en el menú. La terraza y la fogata cuentan como Cafetería y el cierre como Galería;
     en la portada no se marca ninguna. */
  var links = {};
  nav.querySelectorAll('a').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
  var spyMap = { 'inicio': null, 'la-idea': 'la-idea', 'el-lugar': 'el-lugar', 'cafeteria': 'cafeteria', 'terraza': 'cafeteria',
    'fogata': 'cafeteria', 'glamping': 'glamping', 'galeria': 'galeria', 'cierre': 'galeria' };
  function setCurrent(key) {
    Object.keys(links).forEach(function (k) {
      if (k === key) links[k].setAttribute('aria-current', 'true'); else links[k].removeAttribute('aria-current');
    });
  }
  if ('IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && en.target.id in spyMap) setCurrent(spyMap[en.target.id]);
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(spyMap).forEach(function (id) { var s = doc.getElementById(id); if (s) spy.observe(s); });
  }

  /* Galería: visor a pantalla completa, táctil y con teclado */
  var lb = doc.querySelector('[data-lb]');
  var stage = lb.querySelector('[data-lb-stage]');
  var capEl = lb.querySelector('[data-lb-cap]');
  var idxEl = lb.querySelector('[data-lb-i]');
  var thumbs = Array.prototype.slice.call(doc.querySelectorAll('.gal-item'));
  var current = 0;
  var opener = null;

  function build(i) {
    var t = thumbs[i];
    var pic = doc.createElement('picture');
    var s1 = doc.createElement('source'); s1.type = 'image/avif'; s1.srcset = t.dataset.avif; s1.sizes = '100vw';
    var s2 = doc.createElement('source'); s2.type = 'image/webp'; s2.srcset = t.dataset.webp; s2.sizes = '100vw';
    var img = doc.createElement('img');
    img.src = t.dataset.src; img.width = +t.dataset.w; img.height = +t.dataset.h;
    img.alt = t.dataset.alt; img.decoding = 'async';
    pic.appendChild(s1); pic.appendChild(s2); pic.appendChild(img);
    return pic;
  }
  function show(i) {
    current = (i + thumbs.length) % thumbs.length;
    var next = build(current);
    var old = stage.querySelector('picture');
    if (old && !reduce.matches) {
      old.classList.add('is-leaving');
      setTimeout(function () { if (old.parentNode) old.parentNode.removeChild(old); }, 400);
    } else if (old) { old.parentNode.removeChild(old); }
    stage.style.setProperty('--ar', thumbs[current].dataset.w + ' / ' + thumbs[current].dataset.h);
    stage.appendChild(next);
    capEl.textContent = thumbs[current].dataset.cap;
    idxEl.textContent = String(current + 1);
    [current + 1, current - 1].forEach(function (n) {
      var t = thumbs[(n + thumbs.length) % thumbs.length];
      var pre = new Image(); pre.src = t.dataset.src;
    });
  }
  function open(i, from) {
    opener = from || null;
    show(i);
    if (typeof lb.showModal === 'function') lb.showModal(); else lb.setAttribute('open', '');
    doc.documentElement.style.overflow = 'hidden';
    lb.querySelector('[data-lb-close]').focus();
  }
  function close() {
    if (typeof lb.close === 'function') lb.close(); else lb.removeAttribute('open');
  }
  lb.addEventListener('close', function () {
    doc.documentElement.style.overflow = '';
    stage.innerHTML = '';
    if (opener) opener.focus();
  });
  thumbs.forEach(function (t, i) { t.addEventListener('click', function () { open(i, t); }); });
  var openBtn = doc.querySelector('[data-gal-open]');
  if (openBtn) openBtn.addEventListener('click', function () { open(0, openBtn); });
  lb.querySelector('[data-lb-close]').addEventListener('click', close);
  lb.querySelector('[data-lb-prev]').addEventListener('click', function () { show(current - 1); });
  lb.querySelector('[data-lb-next]').addEventListener('click', function () { show(current + 1); });
  lb.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); show(current + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); show(current - 1); }
  });
  var x0 = null, y0 = null;
  stage.addEventListener('pointerdown', function (e) { x0 = e.clientX; y0 = e.clientY; });
  stage.addEventListener('pointerup', function (e) {
    if (x0 === null) return;
    var dx = e.clientX - x0, dy = e.clientY - y0;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) show(current + (dx < 0 ? 1 : -1));
    x0 = y0 = null;
  });
  stage.addEventListener('pointercancel', function () { x0 = y0 = null; });
})();
