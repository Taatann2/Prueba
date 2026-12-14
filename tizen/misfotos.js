/*
 * Mis fotos (solo en la versión Samsung de este fork): las fotos del salvapantallas, en vez de las de los picks.
 *
 * tizen/misfotos.py mete en el paquete las fotos de docs/misfotos/ y escribe aquí abajo su lista (LOCAL) y la
 * dirección del fotos.json publicado con GitHub Pages (REMOTE). Con internet, la lista sale de ese fotos.json
 * (como mucho una vez por hora); si no carga, o una foto no carga, se usan las incluidas, sin avisar de nada.
 *
 * ES5, como el resto de web/: Tizen 4 corre un Chromium de 2017.
 */
var MisFotos = (function () {
  'use strict';
  var LOCAL = /*LOCAL*/[];
  var REMOTE = /*REMOTE*/'';
  var HOUR = 3600000, TIMEOUT = 15000;
  var remote = [], bad = {}, checkedAt = 0;

  /** Solo nombres de imagen sencillos o direcciones https: nada de "..", ni otras carpetas raras. */
  function cleanList(data, base) {
    var list = data instanceof Array ? data : data && data.fotos instanceof Array ? data.fotos : [], out = [];
    for (var i = 0; i < list.length && out.length < 200; i++) {
      var n = list[i];
      if (typeof n !== 'string') continue;
      n = n.replace(/^\s+|\s+$/g, '');
      if (/^https:\/\/[^\s"'()]+\.(jpe?g|png|webp)$/i.test(n)) out.push(n);
      else if (/^[A-Za-z0-9_\-][A-Za-z0-9_\-. ]*\.(jpe?g|png|webp)$/i.test(n) && n.indexOf('..') < 0) out.push(base + encodeURIComponent(n));
    }
    return out;
  }

  /**
   * Pide el fotos.json publicado, como mucho una vez por hora, y solo si la tele dice que hay red. Si no hay red o la
   * lista no llega, vuelve a probar a los 10 minutos.
   */
  function refresh() {
    var now = Date.now();
    if (!REMOTE || now - checkedAt < HOUR) return;
    if (navigator.onLine === false) return;
    checkedAt = now;
    function retrySoon() { checkedAt = Date.now() - HOUR + 10 * 60000; }
    try {
      var x = new XMLHttpRequest(), base = REMOTE.replace(/[^\/]*$/, '');
      // ?h= cambia cada hora: así ni la tele ni GitHub dan una lista vieja de más de una hora.
      x.open('GET', REMOTE + '?h=' + Math.floor(now / HOUR), true);
      x.timeout = TIMEOUT;
      x.onload = function () {
        if (x.status !== 200) { retrySoon(); return; }
        try {
          var list = cleanList(JSON.parse(x.responseText), base);
          if (list.length) { remote = list; bad = {}; }
        } catch (e) { retrySoon(); }
      };
      x.onerror = x.ontimeout = retrySoon;
      x.send();
    } catch (e) { retrySoon(); }
  }

  /** Hay una lista publicada en uso (con internet), no solo las incluidas. */
  function online() {
    for (var i = 0; i < remote.length; i++) if (!bad[remote[i]]) return true;
    return false;
  }

  function localAt(i) { return LOCAL.length ? 'misfotos/' + encodeURIComponent(LOCAL[i % LOCAL.length]) : null; }

  /**
   * La foto número i, ya descargada (done recibe su dirección, o null si no hay ninguna): de la lista publicada si la
   * hay, y si esa foto no carga, la incluida que toque.
   */
  function photo(i, done) {
    var good = remote.filter(function (u) { return !bad[u]; });
    var url = good.length ? good[i % good.length] : null, fallback = localAt(i), finished = false;
    if (!url) { done(fallback); return; }
    var img = new Image(), timer = setTimeout(function () { failed(); }, TIMEOUT);
    function ok() { if (finished) return; finished = true; clearTimeout(timer); done(url); }
    function failed() { if (finished) return; finished = true; clearTimeout(timer); bad[url] = true; done(fallback); }
    img.onload = ok;
    img.onerror = failed;
    img.src = url;
  }

  return {
    /** Hay fotos que mostrar: incluidas, o una lista publicada que buscar. */
    available: function () { return LOCAL.length > 0 || !!REMOTE; },
    refresh: refresh,
    online: online,
    photo: photo
  };
})();

/*
 * Mis fotos de fondo en la pantalla de inicio, mientras no hay picks (sin clave de TMDB: home.js pone "no-picks" en
 * body y el reloj grande a la vista). Nítidas, en una capa propia sobre el fondo de la app, con el texto en blanco.
 * Cambian cada 10 minutos con la lista publicada, cada 20 con solo las incluidas. Con picks, el fondo vuelve a ser el
 * suyo. Detrás de otra app no hace nada.
 */
(function () {
  'use strict';
  var FAST = 10 * 60000, SLOW = 20 * 60000, CHECK = 2000;
  // Empieza en una foto al azar: así no repite la misma que el salvapantallas.
  var layers = null, front = 0, index = Math.floor(Math.random() * 1000), changedAt = 0, shown = false, wanted = '';

  function build() {
    var sky = document.getElementById('sky');
    if (!sky) return false;
    var css = document.createElement('style');
    css.textContent =
      '#misfondo { position: absolute; left: 0; top: 0; width: 100%; height: 100%; opacity: 0;' +
      ' -webkit-transition: opacity 1.2s; transition: opacity 1.2s; }' +
      '#misfondo.on { opacity: 1; }' +
      '#misfondo .foto { position: absolute; left: 0; top: 0; width: 100%; height: 100%; background-size: cover;' +
      ' background-position: center; opacity: 0; -webkit-transition: opacity 2.4s; transition: opacity 2.4s; }' +
      '#misfondo .foto.on { opacity: 1; }' +
      // Sombra a la izquierda (el reloj) y abajo (las apps), para que se lea el texto en cualquier foto.
      '#misfondo .sombra { position: absolute; left: 0; top: 0; width: 100%; height: 100%;' +
      ' background: -webkit-linear-gradient(left, rgba(0, 0, 0, 0.55), rgba(0, 0, 0, 0.1) 60%, rgba(0, 0, 0, 0.25));' +
      ' background: linear-gradient(to right, rgba(0, 0, 0, 0.55), rgba(0, 0, 0, 0.1) 60%, rgba(0, 0, 0, 0.25)); }' +
      '.misfondo #clock, .misfondo #clock .date, .misfondo #quotes, .misfondo #smallclock { color: #FFF;' +
      ' text-shadow: 0 2px 14px rgba(0, 0, 0, 0.55); }' +
      '.misfondo #clock .date { color: rgba(255, 255, 255, 0.88); }' +
      '.misfondo #quotes svg { fill: rgba(255, 255, 255, 0.8); }';
    document.head.appendChild(css);
    var box = document.createElement('div');
    box.id = 'misfondo';
    layers = [document.createElement('div'), document.createElement('div')];
    layers[0].className = layers[1].className = 'foto';
    box.appendChild(layers[0]);
    box.appendChild(layers[1]);
    var shade = document.createElement('div');
    shade.className = 'sombra';
    box.appendChild(shade);
    // Bajo .lift (el oscurecido al abrir el cajón) y sobre .veil (el velo blanco del fondo de la app).
    sky.insertBefore(box, sky.querySelector('.lift'));
    return true;
  }

  function show(on) {
    if (on === shown) return;
    shown = on;
    var cls = ' ' + document.body.className + ' ';
    document.body.className = (on ? cls + 'misfondo ' : cls.replace(' misfondo ', ' ')).replace(/^\s+|\s+$/g, '');
    document.getElementById('misfondo').className = on ? 'on' : '';
  }

  function next() {
    changedAt = Date.now();
    MisFotos.refresh();
    var i = index++;
    MisFotos.photo(i, function (url) {
      if (!url) return;
      wanted = url;
      var back = layers[1 - front];
      back.style.backgroundImage = 'url("' + url + '")';
      setTimeout(function () {
        if (wanted !== url) return;
        back.className = 'foto on';
        layers[front].className = 'foto';
        front = 1 - front;
        show(document.body.className.indexOf('no-picks') >= 0);
      }, 60);
    });
  }

  function tick() {
    if (!MisFotos.available() || document.hidden) return;
    if (!layers && !build()) return;
    var noPicks = (' ' + document.body.className + ' ').indexOf(' no-picks ') >= 0;
    if (!noPicks) { show(false); return; }
    MisFotos.refresh();   // como mucho una vez por hora (o a los 10 minutos tras un fallo)
    var every = MisFotos.online() ? FAST : SLOW;
    if (!changedAt || Date.now() - changedAt >= every) next();
    else if (layers[front].className === 'foto on') show(true);
  }

  setInterval(tick, CHECK);
  setTimeout(tick, 300);
})();
