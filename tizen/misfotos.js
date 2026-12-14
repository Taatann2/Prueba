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

  /** Pide el fotos.json publicado, como mucho una vez por hora, y solo si la tele dice que hay red. */
  function refresh() {
    var now = Date.now();
    if (!REMOTE || now - checkedAt < HOUR) return;
    checkedAt = now;
    if (navigator.onLine === false) return;
    try {
      var x = new XMLHttpRequest(), base = REMOTE.replace(/[^\/]*$/, '');
      // ?h= cambia cada hora: así ni la tele ni GitHub dan una lista vieja de más de una hora.
      x.open('GET', REMOTE + '?h=' + Math.floor(now / HOUR), true);
      x.timeout = TIMEOUT;
      x.onload = function () {
        if (x.status !== 200) return;
        try {
          var list = cleanList(JSON.parse(x.responseText), base);
          if (list.length) { remote = list; bad = {}; }
        } catch (e) {}
      };
      x.onerror = x.ontimeout = function () {};
      x.send();
    } catch (e) {}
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
    photo: photo
  };
})();
