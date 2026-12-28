/* Nav TV — injected into every page (and every frame) opened by the module.
   1. No new tab or pop-up can ever open (the TV browser freezes on them).
   2. Common ad blocks are hidden; frames from ad servers are emptied.
   3. Remote-control navigation: arrows move between links, OK clicks,
      Back goes back, colour keys for home / address / favourite. */
(function () {
  'use strict';
  if (window.__navtv) return;
  window.__navtv = 1;

  var HOME = 'http://127.0.0.1:8081/module/gh%2Fvey-code%2Fnavtv/index.html';
  var isTop = window === window.top;
  var onHome = location.href.indexOf(HOME) === 0;

  var AD_HOSTS = /(^|\.)(doubleclick\.net|googlesyndication\.com|googleadservices\.com|adservice\.google\.|amazon-adsystem\.com|adnxs\.com|taboola\.com|outbrain\.com|criteo\.(com|net)|popads\.net|popcash\.net|propellerads\.com|adsterra\.com|exoclick\.com|juicyads\.com|trafficjunky\.(com|net)|hilltopads\.net|onclickads\.net|adcash\.com|mgid\.com|revcontent\.com|yllix\.com|clickadu\.com|a-ads\.com|smartadserver\.com|pubmatic\.com|rubiconproject\.com|openx\.net|teads\.tv|zedo\.com|bidvertiser\.com)$/i;

  // ---- 1. Block pop-ups and new tabs -------------------------------------
  var fakeWin = {
    closed: true, opener: null, close: function () {}, focus: function () {}, blur: function () {},
    postMessage: function () {}, document: { write: function () {}, close: function () {} },
    location: { href: '', replace: function () {}, assign: function () {} }
  };
  function noOpen() { return fakeWin; }
  try { Object.defineProperty(window, 'open', { value: noOpen, writable: false, configurable: false }); }
  catch (e) { window.open = noOpen; }
  try { window.showModalDialog = noOpen; } catch (e) {}

  // An ad frame: empty it and stop.
  if (!isTop && AD_HOSTS.test(location.hostname)) {
    try { document.documentElement.innerHTML = ''; window.stop(); } catch (e) {}
    return;
  }

  function hostOf(url) { var a = document.createElement('a'); a.href = url; return a.hostname; }

  // Links: never in a new tab; links to ad servers do nothing.
  document.addEventListener('click', function (e) {
    var a = e.target;
    while (a && a.tagName !== 'A') a = a.parentNode;
    if (!a || !a.href) return;
    if (AD_HOSTS.test(hostOf(a.href))) { e.preventDefault(); e.stopPropagation(); return; }
    var t = (a.getAttribute('target') || '').toLowerCase();
    if (t && t !== '_self' && t !== '_top' && t !== '_parent') {
      e.preventDefault(); e.stopPropagation();
      (isTop ? window : window.top).location.href = a.href;
    }
  }, true);
  // Forms posted to a new window stay in the page.
  document.addEventListener('submit', function (e) {
    var f = e.target; if (f && f.target && f.target !== '_self') f.target = '_self';
  }, true);

  if (!isTop) return;

  // ---- 2. Hide common ad blocks -------------------------------------------
  var css = [
    'ins.adsbygoogle', '.adsbygoogle', '[id^="google_ads"]', '[id^="div-gpt-ad"]', '[class*="ad-slot"]',
    '[class*="adslot"]', '[class*="ad-banner"]', '[id*="ad-banner"]', '[class*="advert"]', '[id*="advert"]',
    '.ad', '.ads', '#ad', '#ads', '.publicite', '[id^="taboola"]',
    '[class*="taboola"]', '[class*="outbrain"]', 'iframe[src*="doubleclick"]', 'iframe[src*="googlesyndication"]',
    'iframe[src*="adserver"]', 'iframe[id*="google_ads"]'
  ].join(',') + '{display:none!important}' +
    '*:focus{outline:5px solid #ffcc00!important;outline-offset:2px!important}' +
    '#__navtv_toast{position:fixed;left:50%;bottom:40px;transform:translateX(-50%);z-index:2147483647;' +
    'background:rgba(0,0,0,.85);color:#fff;font:28px sans-serif;padding:16px 30px;border-radius:10px}';

  function addStyle() {
    if (document.getElementById('__navtv_css')) return;
    var s = document.createElement('style'); s.id = '__navtv_css'; s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }

  // Remove frames that come from ad servers, also those added later.
  function sweep(root) {
    var fr = (root || document).querySelectorAll ? (root || document).querySelectorAll('iframe[src]') : [];
    for (var i = 0; i < fr.length; i++) {
      if (AD_HOSTS.test(hostOf(fr[i].src)) && fr[i].parentNode) fr[i].parentNode.removeChild(fr[i]);
    }
  }
  function start() {
    addStyle(); sweep();
    try {
      new MutationObserver(function (m) {
        for (var i = 0; i < m.length; i++)
          for (var j = 0; j < m[i].addedNodes.length; j++) {
            var n = m[i].addedNodes[j];
            if (n.nodeType === 1) { if (n.tagName === 'IFRAME') sweep(n.parentNode); else if (n.querySelector) sweep(n); }
          }
      }).observe(document.documentElement, { childList: true, subtree: true });
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  // Some ad scripts send the whole page to an ad site: stop that.
  try {
    var origAssign = window.location.assign.bind(window.location);
    window.location.assign = function (u) { if (!AD_HOSTS.test(hostOf(u))) origAssign(u); };
  } catch (e) {}

  if (onHome) return; // the home page has its own remote handling

  // ---- 3. Remote-control navigation ---------------------------------------
  var toastT;
  function toast(t) {
    var d = document.getElementById('__navtv_toast');
    if (!d) { d = document.createElement('div'); d.id = '__navtv_toast'; document.body.appendChild(d); }
    d.textContent = t; d.style.display = 'block';
    clearTimeout(toastT); toastT = setTimeout(function () { d.style.display = 'none'; }, 2500);
  }

  var SEL = 'a[href],button,input:not([type=hidden]),select,textarea,[onclick],[role=button],[role=link],[tabindex]:not([tabindex="-1"]),summary';
  function visible(el, r) {
    if (r.width < 4 || r.height < 4) return false;
    var s = window.getComputedStyle(el);
    return s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0';
  }

  function move(dir) {
    var cur = document.activeElement;
    if (!cur || cur === document.body || cur === document.documentElement) cur = null;
    var vh = window.innerHeight, vw = window.innerWidth;
    var from = cur ? cur.getBoundingClientRect() : { left: 0, right: 0, top: dir === 'down' ? -1 : vh, bottom: dir === 'down' ? -1 : vh, width: 0, height: 0 };
    var fx = from.left + from.width / 2, fy = from.top + from.height / 2;
    var els = document.querySelectorAll(SEL), best = null, bestScore = 1e9;
    for (var i = 0; i < els.length; i++) {
      var el = els[i]; if (el === cur) continue;
      var r = el.getBoundingClientRect();
      if (r.bottom < -vh || r.top > 2 * vh) continue; // only near the screen: keeps it fast
      if (!visible(el, r)) continue;
      var x = r.left + r.width / 2, y = r.top + r.height / 2, main, side;
      if (dir === 'down') { if (r.top < from.bottom - 2 && y <= fy + 2) continue; main = y - fy; side = Math.abs(x - fx); }
      else if (dir === 'up') { if (r.bottom > from.top + 2 && y >= fy - 2) continue; main = fy - y; side = Math.abs(x - fx); }
      else if (dir === 'right') { if (r.left < from.right - 2 && x <= fx + 2) continue; main = x - fx; side = Math.abs(y - fy); }
      else { if (r.right > from.left + 2 && x >= fx - 2) continue; main = fx - x; side = Math.abs(y - fy); }
      if (main <= 0) continue;
      var score = main + side * (dir === 'up' || dir === 'down' ? 1.5 : 3);
      if (score < bestScore) { bestScore = score; best = el; }
    }
    // Nothing near in that direction: scroll the page instead.
    if (!best || (dir === 'down' && best.getBoundingClientRect().top > vh * 1.2) || (dir === 'up' && best.getBoundingClientRect().bottom < -vh * 0.2)) {
      if (dir === 'down' || dir === 'up') { window.scrollBy(0, (dir === 'down' ? 1 : -1) * vh * 0.6); return; }
      if (!best) return;
    }
    if (!best.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA|SUMMARY)$/.test(best.tagName)) best.setAttribute('tabindex', '-1');
    best.focus();
    var br = best.getBoundingClientRect();
    if (br.top < 0 || br.bottom > vh) best.scrollIntoView({ block: 'center' });
  }

  function typing() {
    var a = document.activeElement;
    return a && (a.tagName === 'TEXTAREA' || a.isContentEditable || (a.tagName === 'INPUT' && !/^(button|submit|checkbox|radio|reset|image)$/i.test(a.type)));
  }

  window.addEventListener('keydown', function (e) {
    var k = e.keyCode, handled = true;
    if (typing() && (k === 37 || k === 39)) return; // let the cursor move in text fields
    switch (k) {
      case 37: move('left'); break;
      case 38: move('up'); break;
      case 39: move('right'); break;
      case 40: move('down'); break;
      case 13:
        var a = document.activeElement;
        if (a && a !== document.body && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) a.click(); else handled = false;
        break;
      case 10009: // Back
        if (typing()) { document.activeElement.blur(); break; }
        if (history.length > 1) history.back(); else location.href = HOME;
        break;
      case 427: window.scrollBy(0, -window.innerHeight * 0.9); break; // CH+
      case 428: window.scrollBy(0, window.innerHeight * 0.9); break;  // CH-
      case 403: location.href = HOME; break;                          // red: home
      case 404: location.href = HOME + '#url'; break;                 // green: address bar
      case 405:                                                       // yellow: favourite
        location.href = HOME + '#add=' + encodeURIComponent(location.href) + '|' + encodeURIComponent(document.title || location.hostname);
        break;
      case 406: location.reload(); break;                             // blue: reload
      default: handled = false;
    }
    if (handled) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  window.addEventListener('load', function () {
    try { if (sessionStorage.getItem('__navtv_tip')) return; sessionStorage.setItem('__navtv_tip', '1'); } catch (e) {}
    toast('Rouge : accueil · Vert : adresse · Jaune : favori ★ · Bleu : recharger');
  });
})();
