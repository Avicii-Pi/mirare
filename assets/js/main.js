/* Miraré · comportamiento de la landing. Sin dependencias. */
(function () {
  'use strict';
  var doc = document;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* Video de portada: solo se inserta si hay ruta en data-video-v (teléfono) o data-video-h (escritorio).
     Con movimiento reducido o ahorro de datos, queda la foto. El video aparece con fundido cuando ya se
     reproduce; si falla, se quita y la foto sigue ahí, sin parpadeo. */
  var heroMedia = doc.querySelector('[data-hero-media]');
  /* acercamiento lento de la foto (CSS): solo con JS y sin movimiento reducido; sin JS la foto queda quieta */
  if (heroMedia && !reduce.matches) heroMedia.classList.add('hero-zoom');
  var saveData = navigator.connection && navigator.connection.saveData;
  if (heroMedia && !reduce.matches && !saveData) {
    var vsrc = window.matchMedia('(max-width: 899px)').matches ? heroMedia.getAttribute('data-video-v') : heroMedia.getAttribute('data-video-h');
    if (vsrc) {
      var v = doc.createElement('video');
      var still = heroMedia.querySelector('img');
      v.className = 'hero-video';
      v.muted = true; v.defaultMuted = true; v.loop = true; v.autoplay = true; v.playsInline = true;
      ['muted', 'playsinline', 'autoplay', 'loop'].forEach(function (a) { v.setAttribute(a, ''); });
      v.setAttribute('preload', 'metadata');
      v.setAttribute('aria-hidden', 'true');
      v.setAttribute('tabindex', '-1');
      if (still) v.poster = still.currentSrc || still.src;
      v.addEventListener('playing', function () { heroMedia.classList.add('has-video'); }, { once: true });
      v.addEventListener('error', function () { heroMedia.classList.remove('has-video'); if (v.parentNode) v.parentNode.removeChild(v); }, { once: true });
      v.src = vsrc;
      heroMedia.appendChild(v);
      var tryPlay = v.play();
      if (tryPlay && tryPlay.catch) tryPlay.catch(function () { /* sin reproducción automática: queda la foto */ });
    }
  }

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
  function inOrAbove(r) { return r.top < (window.innerHeight || html.clientHeight); }

  /* Superficie en m²: cuenta de 0 al valor real al entrar en pantalla. El valor real está en el HTML;
     solo se pone en cero lo que todavía no se ve, y la caja queda fija para que nada se mueva. */
  function fmt(v) { return v.toFixed(2).replace('.', ','); }
  function prepCount(el) {
    var num = el.querySelector('.metraje__num');
    if (!num || el.dataset.ready) return;
    /* ancho exacto del valor final, en em: no cambia al contar ni al terminar y sigue a la letra si cambia la pantalla */
    var fs = parseFloat(window.getComputedStyle(num).fontSize) || 1;
    num.style.width = (num.getBoundingClientRect().width / fs).toFixed(4) + 'em';
    num.textContent = fmt(0);
    el.dataset.ready = '1';
  }
  function runCount(el) {
    var num = el.querySelector('.metraje__num');
    var end = parseFloat(el.dataset.count);
    if (!num || !el.dataset.ready || el.dataset.done) return;
    el.dataset.done = '1';
    var t0 = null, dur = 1400;
    function tick(t) {
      if (t0 === null) t0 = t;
      var k = Math.min(1, (t - t0) / dur);
      var e = 1 - Math.pow(2, -10 * k);
      num.textContent = fmt(k < 1 ? end * e : end);
      if (k < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  function reveal(el) {
    el.classList.add('is-in');
    if (el.dataset.reveal === 'count') runCount(el);
  }
  function showAll() { items.forEach(function (el) { el.classList.add('is-in'); }); }

  if (!('IntersectionObserver' in window) || reduce.matches) {
    showAll();
  } else {
    var armed = false;
    var io = new IntersectionObserver(function (entries) {
      var first = !armed;
      if (first) { armed = true; html.classList.add('reveal-on'); }
      entries.forEach(function (en) {
        if (en.isIntersecting || (first && inOrAbove(en.boundingClientRect))) {
          reveal(en.target); io.unobserve(en.target);
        } else if (first && en.target.dataset.reveal === 'count') {
          prepCount(en.target);
        }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
    items.forEach(function (el) { io.observe(el); });

    var rescue = function () {
      items.forEach(function (el) {
        if (!el.classList.contains('is-in') && inOrAbove(el.getBoundingClientRect())) { reveal(el); io.unobserve(el); }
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

  /* Carruseles: deslizar con el dedo, botones visibles y flechas del teclado */
  doc.querySelectorAll('[data-carousel]').forEach(function (c) {
    var track = c.querySelector('[data-track]');
    var slides = Array.prototype.slice.call(track.children);
    var n = slides.length;
    var ci = c.querySelector('[data-ci]');
    var prev = c.querySelector('[data-prev]');
    var next = c.querySelector('[data-next]');
    /* sirve también para láminas de anchos distintos (la galería): todo se mide por la posición de cada una */
    function off(i) { return slides[i].offsetLeft - slides[0].offsetLeft; }
    function maxScroll() { return Math.max(0, track.scrollWidth - track.clientWidth); }
    function idx() {
      var x = track.scrollLeft, best = 0;
      for (var i = 1; i < n; i++) { if (Math.abs(off(i) - x) < Math.abs(off(best) - x)) best = i; }
      return best;
    }
    function update() {
      if (getComputedStyle(track).overflowX === 'visible') return;
      var x = track.scrollLeft, w = track.clientWidth;
      var atEnd = x >= maxScroll() - 2;
      var first = idx(), last = first;
      for (var j = first + 1; j < n; j++) { if (off(j) + slides[j].offsetWidth <= x + w + 2) last = j; }
      if (atEnd) last = n - 1;
      if (ci) ci.textContent = last > first ? (first + 1) + '–' + (last + 1) : String(first + 1);
      if (prev) prev.disabled = track.scrollLeft <= 2;
      if (next) next.disabled = atEnd;
    }
    function go(i) {
      i = Math.max(0, Math.min(i, n - 1));
      var left = Math.min(off(i), maxScroll());
      track.scrollTo({ left: left, behavior: reduce.matches ? 'auto' : 'smooth' });
    }
    var busy = false;
    track.addEventListener('scroll', function () {
      if (busy) return; busy = true;
      requestAnimationFrame(function () { update(); busy = false; });
    }, { passive: true });
    if (prev) prev.addEventListener('click', function () { go(idx() - 1); });
    if (next) next.addEventListener('click', function () { go(track.scrollLeft >= maxScroll() - 2 ? n - 1 : idx() + 1); });
    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(idx() + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx() - 1); }
    });
    window.addEventListener('resize', update, { passive: true });
    update();
  });

  /* Movimiento ligado al desplazamiento: profundidad en las imágenes (la foto se mueve más lento
     que su marco), los momentos que se expanden a pantalla completa y los tres tiempos de
     "Refugios del viento". Todo sale de la posición de la página (no depende de observadores),
     solo usa transform y opacidad, y no se activa con movimiento reducido. En los tres tiempos el JS solo marca el paso
     activo; el fundido entre las tres miradas lo hace el CSS. */
  if (!reduce.matches) {
    var vh = window.innerHeight;
    var par = Array.prototype.slice.call(doc.querySelectorAll('.pane:not(.carrusel__pane) > picture'));
    var xps = Array.prototype.slice.call(doc.querySelectorAll('[data-xp]')).map(function (el) {
      return { el: el, frame: el.querySelector('.xp__frame'), pic: el.querySelector('.xp__frame > picture'),
        copy: el.querySelector('.xp__copy'), k0: parseFloat(el.getAttribute('data-xp')) || 0.74 };
    });
    var vi = doc.querySelector('[data-viento]');
    var viSteps = vi ? Array.prototype.slice.call(vi.querySelectorAll('.viento__step')) : [];
    var viPin = vi ? vi.querySelector('.viento__pin') : null;
    var viCur = -1;
    var viTop = 0;
    var clamp01 = function (v) { return v < 0 ? 0 : (v > 1 ? 1 : v); };
    var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
    if (vi) vi.classList.add('viento--live');
    /* El lugar: pausa al bajar. La escena queda fija con sticky (CSS, scroll nativo); aquí solo se pone la clase y,
       durante la pausa, la foto se acerca muy despacio según el avance (1,05 en escritorio, 1,02 en el teléfono;
       reversible al subir). La parte fija es el bloque entero en escritorio y la foto en el teléfono. */
    var lug = doc.querySelector('[data-lugar]');
    var lugFixed = lug ? [lug.querySelector('.lugar__pin'), lug.querySelector('.lugar__media')] : [];
    var lugPic = lug ? lug.querySelector('.lugar__media > picture') : null;
    var lugSt = null, lugRun = 0, lugK = 1, lugOx = 0, lugOy = 0;
    if (lug) lug.classList.add('lugar--live');
    /* altura a la que se fija la escena (bajo la cabecera) */
    var measurePin = function () {
      viTop = viPin ? (parseFloat(window.getComputedStyle(viPin).top) || 0) : 0;
      /* qué parte queda fija en esta pantalla y cuánto dura la pausa (el espaciador ::after de su contenedor) */
      lugSt = null; lugRun = 0;
      lugFixed.forEach(function (el) { if (el && window.getComputedStyle(el).position === 'sticky') lugSt = el; });
      if (lugSt) {
        var lcs = window.getComputedStyle(lug);
        var lo = (lcs.getPropertyValue('--lzo') || '50% 50%').trim().split(/\s+/);
        lugRun = parseFloat(window.getComputedStyle(lugSt.parentNode, '::after').height) || 0;
        lugK = parseFloat(lcs.getPropertyValue('--lzk')) || 1;
        /* punto del acercamiento, medido desde el centro de la foto (el origen de la profundidad no cambia) */
        lugOx = ((parseFloat(lo[0]) || 50) / 100 - 0.5) * lugPic.offsetWidth;
        lugOy = ((parseFloat(lo[1]) || 50) / 100 - 0.5) * lugPic.offsetHeight;
      }
    };
    measurePin();
    xps.forEach(function (x) { x.el.classList.add('xp--live'); });

    var frame = function () {
      /* primero se mide todo, después se escribe */
      var pr = par.map(function (p) { return p.parentNode.getBoundingClientRect(); });
      var xr = xps.map(function (x) { return x.el.getBoundingClientRect(); });
      var vr = vi ? vi.getBoundingClientRect() : null;
      var pinH = viPin ? viPin.getBoundingClientRect().height : 0;
      /* avance de la pausa de El lugar: 0 antes de fijarse, 1 al soltarse. Mientras está fija, el espacio entre su borde
         inferior y el de su contenedor se consume desde el largo de la pausa hasta cero. */
      var lugZ = 1;
      if (lugSt && lugRun > 0) {
        var lgap = lugSt.parentNode.getBoundingClientRect().bottom - lugSt.getBoundingClientRect().bottom;
        var lp = clamp01(1 - lgap / lugRun);
        lugZ = 1 + (lugK - 1) * lp * lp * (3 - 2 * lp);
      }

      par.forEach(function (p, i) {
        var r = pr[i];
        if (r.bottom < -80 || r.top > vh + 80) return;
        /* escala 1,07: deja un 3,5 % de margen por lado; el recorrido usa ±3 %, así nunca asoma el fondo
           y la foto pierde el mínimo de nitidez. Mientras la escena está fija, su marco no se mueve y la profundidad
           se detiene con él; en El lugar se suma el acercamiento de la pausa. */
        var t = clamp01((vh - r.top) / (vh + r.height));
        var tf = 'translate3d(0,' + ((0.5 - t) * r.height * 0.06).toFixed(1) + 'px,0) scale(1.07)';
        if (p === lugPic && lugZ > 1) {
          tf += ' translate(' + lugOx.toFixed(1) + 'px,' + lugOy.toFixed(1) + 'px) scale(' + lugZ.toFixed(4) + ') translate(' + (-lugOx).toFixed(1) + 'px,' + (-lugOy).toFixed(1) + 'px)';
        }
        p.style.transform = tf;
      });
      xps.forEach(function (x, i) {
        var r = xr[i];
        var p = clamp01(-r.top / Math.max(1, r.height - vh));
        var e = easeOut(clamp01(p / 0.6));
        x.frame.style.transform = 'scale(' + (x.k0 + (1 - x.k0) * e).toFixed(4) + ')';
        if (x.pic) x.pic.style.transform = 'scale(' + (1 + (1 - e) * 0.1).toFixed(4) + ')';
        if (x.copy) {
          var o = clamp01((p - 0.42) / 0.3);
          x.copy.style.opacity = o.toFixed(3);
          x.copy.style.transform = 'translate3d(0,' + ((1 - o) * 28).toFixed(1) + 'px,0)';
        }
      });
      if (vi) {
        /* escena y texto están fijos: el tiempo actual sale del avance dentro de la sección.
           Antes de que la escena asome no hay mirada activa, así el fundido y el acercamiento
           empiezan cuando se ven. */
        var n = 0;
        if (vr.top < vh) {
          var room = Math.max(1, vr.height - pinH);
          var pg = clamp01((viTop - vr.top) / room);
          n = Math.min(viSteps.length, Math.floor(pg * viSteps.length) + 1);
        }
        if (n !== viCur) {
          viCur = n;
          vi.setAttribute('data-step', String(n));
          viSteps.forEach(function (s, i) { s.classList.toggle('is-current', i + 1 === n); });
        }
      }
    };
    var queued = false;
    var queue = function () {
      if (queued) return; queued = true;
      requestAnimationFrame(function () { queued = false; frame(); });
    };
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', function () { vh = window.innerHeight; measurePin(); queue(); }, { passive: true });
    frame();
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
