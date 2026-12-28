/* Nav TV v9 — injected at the start of every page and frame opened by the module.
   1. A pop-up or new tab never opens a new window (the TV freezes on those):
      it is shown in a panel above the page, closed with Back.
   2. Remote-control mouse: the arrows move a pointer, OK clicks where it is,
      the page scrolls when the pointer reaches an edge.
   3. Common ad blocks are hidden. */
(function () {
  'use strict';
  if (window.__navtv) return;
  window.__navtv = 1;

  var HOME = 'http://127.0.0.1:8081/module/gh%2Fvey-code%2Fnavtv%409ff4d82/index.html';
  var isTop = window === window.top;
  var onHome = location.href.indexOf(HOME) === 0;

  // ---- 1. Pop-ups and new tabs -------------------------------------------
  function absUrl(u) { try { var a = document.createElement('a'); a.href = u || ''; return a.href; } catch (e) { return ''; } }
  function popup(url) {
    url = absUrl(url);
    if (!url || /^javascript:/i.test(url)) return;
    if (isTop) { showPopup(url); return; }
    try { window.top.__navtvPopup(url); } catch (e) { try { window.top.postMessage({ navtvPopup: url }, '*'); } catch (e2) {} }
  }
  var fakeWin = {
    closed: false, opener: null, name: '', close: function () { closePopup(); }, focus: function () {}, blur: function () {},
    postMessage: function () {}, document: { write: function () {}, writeln: function () {}, open: function () {}, close: function () {} },
    location: { href: '', replace: function (u) { popup(u); }, assign: function (u) { popup(u); } }
  };
  function fakeOpen(url) { if (url) popup(url); return fakeWin; }
  try { Object.defineProperty(window, 'open', { value: fakeOpen, writable: false, configurable: false }); }
  catch (e) { window.open = fakeOpen; }

  function newTarget(t) { t = (t || '').toLowerCase(); return t && t !== '_self' && t !== '_top' && t !== '_parent'; }

  // Ad scripts often click a hidden link with target=_blank: catch it at the source.
  try {
    var aClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (this.href && newTarget(this.target)) { popup(this.href); return; }
      return aClick.apply(this, arguments);
    };
    var aDispatch = HTMLAnchorElement.prototype.dispatchEvent;
    HTMLAnchorElement.prototype.dispatchEvent = function (ev) {
      if (ev && ev.type === 'click' && this.href && newTarget(this.target)) { popup(this.href); return false; }
      return aDispatch.apply(this, arguments);
    };
    var fSubmit = HTMLFormElement.prototype.submit;
    HTMLFormElement.prototype.submit = function () { if (newTarget(this.target)) this.target = '_self'; return fSubmit.apply(this, arguments); };
  } catch (e) {}

  document.addEventListener('click', function (e) {
    var a = e.target;
    while (a && a.tagName !== 'A') a = a.parentNode;
    if (a && a.href && newTarget(a.getAttribute('target'))) { e.preventDefault(); popup(a.href); }
  }, true);
  document.addEventListener('submit', function (e) {
    var f = e.target; if (f && newTarget(f.target)) f.target = '_self';
  }, true);

  // ---- Pointer actions, shared by the page and every frame ----------------
  // The page cannot click inside a frame from another site, but this script
  // also runs inside that frame: the page sends it the click position.
  function fire(el, type, x, y) {
    var ev;
    try { ev = new MouseEvent(type, { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0, buttons: type === 'mousedown' ? 1 : 0 }); }
    catch (e) { ev = document.createEvent('MouseEvents'); ev.initMouseEvent(type, true, true, window, 1, x, y, x, y, false, false, false, false, 0, null); }
    el.dispatchEvent(ev);
  }
  var hoverEl = null;
  function act(kind, x, y) {
    var el = document.elementFromPoint(x, y);
    if (!el) return null;
    if (el.tagName === 'IFRAME' || el.tagName === 'FRAME') {
      var r = el.getBoundingClientRect();
      try { el.contentWindow.postMessage({ navtv: kind, x: x - r.left - (el.clientLeft || 0), y: y - r.top - (el.clientTop || 0) }, '*'); } catch (e) {}
      return el;
    }
    if (kind === 'move') {
      if (el !== hoverEl) { if (hoverEl) fire(hoverEl, 'mouseout', x, y); hoverEl = el; fire(el, 'mouseover', x, y); }
      fire(el, 'mousemove', x, y);
      return el;
    }
    fire(el, 'mousedown', x, y); fire(el, 'mouseup', x, y);
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable) { el.focus(); if (el.tagName !== 'SELECT') return el; }
    if (typeof el.click === 'function') el.click(); else fire(el, 'click', x, y);
    return el;
  }
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || (d.navtv !== 'click' && d.navtv !== 'move') || e.source !== window.parent) return;
    act(d.navtv, d.x, d.y);
  });

  if (!isTop) {
    var FWD = { 37: 1, 38: 1, 39: 1, 40: 1, 13: 1, 10009: 1, 403: 1, 404: 1, 405: 1, 406: 1, 427: 1, 428: 1 };
    window.addEventListener('keydown', function (e) {
      var a = document.activeElement, k = e.keyCode;
      var inText = a && (a.tagName === 'TEXTAREA' || a.isContentEditable || (a.tagName === 'INPUT' && !/^(button|submit|checkbox|radio|reset|image|range)$/i.test(a.type)));
      if (inText && k !== 10009) return;
      if (!FWD[k]) return;
      e.preventDefault(); e.stopPropagation();
      try { window.top.postMessage({ navtvKey: k }, '*'); } catch (err) {}
    }, true);
    return;
  }

  var box = null, boxFrame = null;
  function showPopup(url) {
    if (!document.body) { setTimeout(function () { showPopup(url); }, 200); return; }
    if (!box) {
      box = document.createElement('div');
      box.id = '__navtv_pop';
      box.innerHTML = '<div id="__navtv_popbar">Fenêtre pop-up · <b>Retour</b> pour la fermer · <b>OK</b> sur cette barre : l\'ouvrir en grand</div><iframe id="__navtv_popfr"></iframe>';
      document.body.appendChild(box);
      boxFrame = document.getElementById('__navtv_popfr');
    }
    boxFrame.src = url; box.setAttribute('data-url', url);
    box.style.display = 'block';
  }
  function closePopup() {
    if (!box || box.style.display === 'none') return false;
    box.style.display = 'none'; boxFrame.src = 'about:blank';
    return true;
  }
  window.__navtvPopup = showPopup;
  window.addEventListener('message', function (e) { if (e.data && e.data.navtvPopup) showPopup(e.data.navtvPopup); });

  // ---- Styles: ad blocks, pointer, pop-up panel ---------------------------
  var css = [
    'ins.adsbygoogle', '.adsbygoogle', '[id^="google_ads"]', '[id^="div-gpt-ad"]', '[class*="ad-slot"]',
    '[class*="adslot"]', '[class*="ad-banner"]', '[id*="ad-banner"]', '[id^="taboola"]', '[class*="taboola"]',
    '[class*="outbrain"]', 'iframe[src*="doubleclick"]', 'iframe[src*="googlesyndication"]', 'iframe[id*="google_ads"]'
  ].join(',') + '{display:none!important}' +
    '#__navtv_cur{position:fixed;left:0;top:0;width:44px;height:44px;z-index:2147483647;pointer-events:none;' +
    'background:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\'%3E%3Cpath d=\'M3 2l7.5 19 2.6-7.9L21 10.5z\' fill=\'%23ffcc00\' stroke=\'%23000\' stroke-width=\'1.6\' stroke-linejoin=\'round\'/%3E%3C/svg%3E") no-repeat;background-size:44px 44px}' +
    '#__navtv_pop{position:fixed;left:6%;top:6%;width:88%;height:88%;z-index:2147483646;background:#fff;' +
    'box-shadow:0 0 0 9999px rgba(0,0,0,.6);border-radius:10px;overflow:hidden;display:none}' +
    '#__navtv_popbar{height:64px;line-height:64px;padding:0 24px;background:#1d4e89;color:#fff;font:26px sans-serif}' +
    '#__navtv_popfr{width:100%;height:calc(100% - 64px);border:0;background:#fff}' +
    '#__navtv_toast{position:fixed;left:50%;bottom:40px;transform:translateX(-50%);z-index:2147483647;' +
    'background:rgba(0,0,0,.85);color:#fff;font:26px sans-serif;padding:14px 28px;border-radius:10px;pointer-events:none}';
  function addStyle() {
    if (document.getElementById('__navtv_css')) return;
    var s = document.createElement('style'); s.id = '__navtv_css'; s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }
  if (document.documentElement) addStyle();
  document.addEventListener('DOMContentLoaded', addStyle);

  // Diagnostic: show the page's own script errors for its first 20 seconds,
  // so we can see when a site uses code too recent for the TV.
  var errs = [], t0 = Date.now();
  window.addEventListener('error', function (e) {
    if (!e || e.target !== window || Date.now() - t0 > 20000 || errs.length >= 3) return;
    var src = (e.filename || '').replace(/^https?:\/\//, '').split('/')[0];
    var m = (e.message || 'Erreur') + (src ? ' — ' + src : '') + (e.lineno ? ' (ligne ' + e.lineno + ')' : '');
    if (errs.indexOf(m) >= 0) return;
    errs.push(m);
    function show() {
      if (!document.body) return setTimeout(show, 300);
      var d = document.getElementById('__navtv_err');
      if (!d) {
        d = document.createElement('div'); d.id = '__navtv_err';
        d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483647;background:rgba(150,0,0,.92);color:#fff;font:22px sans-serif;padding:10px 20px;pointer-events:none;white-space:pre-line';
        document.documentElement.appendChild(d);
      }
      d.textContent = 'Erreurs du site :\n' + errs.join('\n');
      clearTimeout(d.__t); d.__t = setTimeout(function () { d.style.display = 'none'; }, 15000);
      d.style.display = 'block';
    }
    show();
  }, true);

  if (onHome) return; // the home page has its own remote handling

  // ---- 2. Remote-control mouse --------------------------------------------
  var cx = 960, cy = 400, cur = null, lastKey = 0, lastDir = 0, speed = 10, toastT;
  function vw() { return window.innerWidth || 1920; }
  function vh() { return window.innerHeight || 1080; }
  // The pointer is put last in the page, after everything else, so that even
  // full-screen cookie or consent windows stay underneath it.
  function ensureCursor() {
    var root = document.documentElement;
    if (!root) return;
    if (!cur) { cur = document.createElement('div'); cur.id = '__navtv_cur'; }
    if (cur.parentNode !== root || root.lastChild !== cur) { root.appendChild(cur); addStyle(); }
    draw();
  }
  function draw() { if (cur) cur.style.transform = 'translate(' + (cx - 4) + 'px,' + (cy - 2) + 'px)'; }
  function toast(t) {
    if (!document.body) return;
    var d = document.getElementById('__navtv_toast');
    if (!d) { d = document.createElement('div'); d.id = '__navtv_toast'; document.body.appendChild(d); }
    d.textContent = t; d.style.display = 'block';
    clearTimeout(toastT); toastT = setTimeout(function () { d.style.display = 'none'; }, 3000);
  }

  var moveT = 0;
  function hover() {
    var now = Date.now(); if (now - moveT < 120) return; moveT = now;
    act('move', cx, cy);
  }
  function clickHere() {
    if (cur) { cur.style.opacity = '.4'; setTimeout(function () { if (cur) cur.style.opacity = '1'; }, 150); }
    act('click', cx, cy);
  }
  // Scroll whatever can scroll under the pointer, else the page.
  function scrollAt(dy, dx) {
    var el = document.elementFromPoint(cx, cy);
    while (el && el !== document.body && el !== document.documentElement) {
      var s = window.getComputedStyle(el);
      if (dy && /(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 2) {
        var b = el.scrollTop; el.scrollTop += dy; if (el.scrollTop !== b) return;
      }
      if (dx && /(auto|scroll)/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 2) {
        var c = el.scrollLeft; el.scrollLeft += dx; if (el.scrollLeft !== c) return;
      }
      el = el.parentNode;
    }
    window.scrollBy(dx || 0, dy || 0);
  }
  function moveCursor(dx, dy, k) {
    var now = Date.now();
    speed = (k === lastDir && now - lastKey < 220) ? Math.min(speed + 6, 70) : 14;
    lastKey = now; lastDir = k;
    var nx = cx + dx * speed, ny = cy + dy * speed, M = 30;
    if (ny > vh() - M) { scrollAt(ny - (vh() - M) + 40, 0); ny = vh() - M; }
    if (ny < M) { scrollAt(-(M - ny) - 40, 0); ny = M; }
    if (nx > vw() - M) { scrollAt(0, nx - (vw() - M)); nx = vw() - M; }
    if (nx < 4) { scrollAt(0, nx - 4); nx = 4; }
    cx = nx; cy = ny; ensureCursor(); draw(); hover();
  }

  function typing() {
    var a = document.activeElement;
    return a && (a.tagName === 'TEXTAREA' || a.isContentEditable || (a.tagName === 'INPUT' && !/^(button|submit|checkbox|radio|reset|image|range|color|file)$/i.test(a.type)));
  }

  function handleKey(k) {
    var handled = true;
    var popOpen = box && box.style.display !== 'none';
    switch (k) {
      case 37: moveCursor(-1, 0, k); break;
      case 38: moveCursor(0, -1, k); break;
      case 39: moveCursor(1, 0, k); break;
      case 40: moveCursor(0, 1, k); break;
      case 13:
        if (popOpen && cy < box.getBoundingClientRect().top + 64 && cy > box.getBoundingClientRect().top) {
          var u = box.getAttribute('data-url'); closePopup(); location.href = u; break;
        }
        clickHere(); break;
      case 10009: // Back
        if (closePopup()) break;
        if (history.length > 1) history.back(); else location.href = HOME;
        break;
      case 427: scrollAt(-vh() * 0.8, 0); break; // CH+
      case 428: scrollAt(vh() * 0.8, 0); break;  // CH-
      case 403: location.href = HOME; break;      // red: home
      case 404: location.href = HOME + '#url'; break; // green: address bar
      case 405: location.href = HOME + '#add=' + encodeURIComponent(location.href) + '|' + encodeURIComponent(document.title || location.hostname); break;
      case 406: // blue: open the embedded player under the pointer in full page, else reload
        var fr = document.elementFromPoint(cx, cy);
        if (fr && (fr.tagName === 'IFRAME' || fr.tagName === 'FRAME') && fr.src && !/^about:/.test(fr.src)) location.href = fr.src;
        else location.reload();
        break;
      default: handled = false;
    }
    return handled;
  }
  var lastEv = null;
  function onKey(e) {
    if (e === lastEv) return; lastEv = e;
    var k = e.keyCode;
    if (typing()) {
      if (k === 10009 || k === 65385 || k === 38 || k === 40) { document.activeElement.blur(); e.preventDefault(); }
      return; // the TV keyboard handles the rest
    }
    // A frame of the page (a video player...) has the focus: take it back.
    var a = document.activeElement;
    if (a && (a.tagName === 'IFRAME' || a.tagName === 'FRAME')) { try { a.blur(); window.focus(); } catch (err) {} }
    if (handleKey(k)) { e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); }
  }
  window.addEventListener('keydown', onKey, true);
  document.addEventListener('keydown', onKey, true);
  // Keys pressed while a frame has the focus are sent here by that frame.
  window.addEventListener('message', function (e) {
    if (e.data && typeof e.data.navtvKey === 'number') handleKey(e.data.navtvKey);
  });

  function ready() {
    addStyle(); ensureCursor(); setInterval(ensureCursor, 2000);
    try { window.focus(); } catch (e) {}
    try { if (sessionStorage.getItem('__navtv_tip')) return; sessionStorage.setItem('__navtv_tip', '1'); } catch (e) {}
    toast('Flèches : souris · OK : cliquer · CH± : défiler · Retour : fermer / revenir · Rouge : accueil · Jaune : favori');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
