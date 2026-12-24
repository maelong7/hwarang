  /* --- page-turn reading (쪽 넘김) --- */
  P = (function(){
    var pager=$('pager'), pv=$('pv'), stage=$('pstage'), pcol=$('pcol'), phead=$('phead'), pfoot=$('pfoot'), pspine=$('pspine'), pbot=$('pbot'), pbRange=$('pbRange'), pbNum=$('pbNum'), pbTitle=$('pbTitle');
    var root=document.documentElement;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var mode = LS.get('hrhs-mode') === 'page' ? 'page' : 'scroll';
    var anim = LS.get('hrhs-anim') || (reduce ? 'none' : 'book');
    var secs = [].slice.call(document.querySelectorAll('main > section.ch, main > section.appx'));
    var cur = -1, page = 0, pages = 1, map = [], G = null, busy = false, open = false;
    var NAMES = {intro:'소개 글', maps:'부록 · 지도', cast:'부록 · 인물 소개', crests:'부록 · 오계 문장', talk:'댓글'};

    function secIdx(id){ for (var i=0;i<secs.length;i++) if (secs[i].id===id) return i; return -1; }
    function titleOf(i){ var s=secs[i]; if (!s) return ''; if (NAMES[s.id]) return NAMES[s.id]; var n=+s.getAttribute('data-ch'); return n + '장 · ' + TITLES[n]; }

    /* columns: one page on phones, two side by side on wide screens. The gap keeps the next page just off screen. */
    function geom(){
      var W = window.innerWidth, H = pv.clientHeight;
      var fs = parseFloat(getComputedStyle(root).getPropertyValue('--fs')) || 18;
      var measure = fs * 34;
      var Hw = window.innerHeight, cols = (W >= 980 || (W >= 600 && W / Hw >= .74)) ? 2 : 1, side = W < 600 ? 22 : 44, colW, gap, left;
      if (cols === 1) { colW = Math.floor(Math.min(measure, W - side*2)); left = Math.floor((W - colW)/2); gap = Math.max(left, 1); }
      else { gap = side*2; colW = Math.floor(Math.min(measure, (W - side*2 - gap)/2)); gap = Math.max(gap, Math.ceil((W - 2*colW)/3)); left = Math.floor((W - 2*colW - gap)/2); }
      pager.style.setProperty('--ph', H + 'px');
      var spine = cols === 2 ? left + colW + gap/2 : 0;
      pspine.style.display = cols === 2 ? 'block' : 'none'; pspine.style.left = spine + 'px';
      return {W:W, H:H, cols:cols, colW:colW, gap:gap, left:left, spine:spine, step:cols*(colW+gap)};
    }
    function styleCol(node){
      node.style.cssText = 'left:'+G.left+'px;width:'+(G.cols*G.colW+(G.cols-1)*G.gap)+'px;height:'+G.H+'px;column-width:'+G.colW+'px;column-count:'+G.cols+';column-gap:'+G.gap+'px;';
    }
    function fill(node, i){
      var s = secs[i], c = s.cloneNode(true);
      [].forEach.call(c.querySelectorAll('[id]'), function(n){ n.setAttribute('data-id', n.id); n.removeAttribute('id'); });
      [].forEach.call(c.querySelectorAll('img[loading]'), function(im){ im.removeAttribute('loading'); });
      node.className = 'pcol ' + s.className;
      node.textContent = '';
      while (c.firstChild) node.appendChild(c.firstChild);
      var e = document.createElement('span'); e.className = 'pend'; node.appendChild(e);
    }
    function pageAt(node, r0){ var rs = node.getClientRects(); return rs.length ? Math.max(0, Math.floor((rs[0].left - r0 + 2) / G.step)) : -1; }
    function countPages(node){ var r0 = node.getBoundingClientRect().left; var end = node.querySelector('.pend').getBoundingClientRect().left - r0; return Math.max(1, Math.floor((end + 2) / G.step) + 1); }
    function measure(){
      var r0 = pcol.getBoundingClientRect().left;
      pages = countPages(pcol);
      map = [];
      [].forEach.call(pcol.querySelectorAll('p[data-id]'), function(p){ var pg = pageAt(p, r0); if (pg >= 0) map.push([p.getAttribute('data-id'), pg]); });
    }
    function anchor(){
      if (cur < 0) return null;
      for (var i=0;i<map.length;i++) { if (map[i][1] === page) return map[i][0]; if (map[i][1] > page) return i > 0 ? map[i-1][0] : map[i][0]; }
      return map.length && page > 0 ? map[map.length-1][0] : secs[cur].id;
    }
    function paint(){
      if (cur < 0) return;
      var t = titleOf(cur); phead.textContent = t; where.textContent = t; pbTitle.textContent = t;
      pbRange.max = pages; pbRange.value = page + 1; pbNum.textContent = (page+1) + ' / ' + pages + '쪽';
      pfoot.textContent = (page+1) + ' / ' + pages;
      prog.style.width = ((page+1)/pages*100) + '%';
      var id = anchor(), ch = chOf(id);
      if (ch && id !== lastSaved) { lastSaved = id; LS.set(KEY + '-pos', id); if (ch > maxRead) { maxRead = ch; LS.set(KEY + '-max', ch); } paintToc(ch); }
    }
    function show(p){ page = Math.max(0, Math.min(pages-1, p)); pcol.style.transform = 'translateX(' + (-page*G.step) + 'px)'; paint(); }
    function load(i, pg, id){
      cur = i; G = geom(); fill(pcol, i); styleCol(pcol); pcol.style.transform = 'none'; measure();
      if (id) { for (var k=0;k<map.length;k++) if (map[k][0] === id) { pg = map[k][1]; break; } }
      if (pg === 'last') pg = pages - 1;
      show(pg || 0);
    }
    function chrome(on){ bar.classList.toggle('hide', !on); pbot.classList.toggle('on', on); }
    function openUI(){ if (!open) { open = true; root.classList.add('pgopen'); pager.classList.add('on'); chrome(false); guard(); } }
    function openSection(id, pg){ var i = secIdx(id); if (i < 0) return false; openUI(); load(i, pg); return true; }
    function openAt(id){
      var el = document.getElementById(id); if (!el) return false;
      var s = el.closest('main > section'); var i = s ? secIdx(s.id) : -1; if (i < 0) return false;
      openUI(); load(i, 0, id === s.id ? null : id); return true;
    }
    function close(){ if (open && history.state && history.state.pg) { popSkip = true; try { history.back(); } catch (_) { popSkip = false; } } open = false; cur = -1; root.classList.remove('pgopen'); pager.classList.remove('on'); pbot.classList.remove('on'); bar.classList.remove('hide'); }
    function relayout(){
      if (!open || cur < 0 || busy) return;
      var id = anchor(), ratio = page / pages;
      if (id && id !== secs[cur].id) load(cur, 0, id); else { load(cur, 0); show(Math.floor(ratio * pages)); }
    }

    /* turning. A is the earlier page, B the later one; p is how far A has turned away (0 = A lies flat, 1 = B shows).
       Going forward p runs 0 -> 1, going back 1 -> 0. The stage underneath always shows B while a turn runs. */
    function target(dir){
      if (dir > 0) { if (page < pages-1) return {i:cur, pg:page+1}; if (cur < secs.length-1) return {i:cur+1, pg:0}; return null; }
      if (page > 0) return {i:cur, pg:page-1}; if (cur > 0) return {i:cur-1, pg:'last'}; return {cover:true};
    }
    function commitTo(t){ if (t.i === cur) show(t.pg); else load(t.i, t.pg); }
    function colOf(i, pg){
      var col;
      if (i === cur) { col = pcol.cloneNode(true); col.removeAttribute('id'); if (pg === undefined) return col; }
      else { col = document.createElement('div'); fill(col, i); styleCol(col); }
      return col;
    }
    function placeCol(col, pg){ if (pg === 'last') pg = countPages(col) - 1; col.style.transform = 'translateX(' + (-pg*G.step) + 'px)'; }
    function layer(cls){ var d = document.createElement('div'); d.className = cls; pv.appendChild(d); return d; }
    function begin(dir, y){
      var t = target(dir); if (!t) return null;
      if (t.cover) { close(); window.scrollTo(0, 0); return null; }
      chrome(false);
      if (anim === 'none') { commitTo(t); return null; }
      var A = dir > 0 ? {i:cur, pg:page} : t, B = dir > 0 ? t : {i:cur, pg:page};
      var T = {dir:dir, A:A, B:B, a:anim, p: dir > 0 ? 0 : 1, x0: G.cols === 2 ? G.spine : 0};
      T.cy = (y === undefined || y === null) ? G.H * .88 : Math.max(0, Math.min(G.H, y));
      var front = document.createElement('div'); front.className = 'psheet';
      var fc = A.i === cur && A.pg === page ? colOf(cur) : (function(){ var c = colOf(A.i); placeCol(c, A.pg); return c; })();
      front.appendChild(fc);
      if (dir > 0) commitTo(B);
      if (anim === 'slide') { front.classList.add('slide'); pv.appendChild(front); T.front = front; frame(T, T.p); return T; }
      T.cast = layer('pcast');
      pv.appendChild(front); T.front = front;
      var wrap = layer('pflapw'), flap = document.createElement('div'); flap.className = 'pflap'; wrap.appendChild(flap);
      var inner = document.createElement('div'); inner.className = 'pinner';
      if (G.cols === 2) {
        /* in a spread the back of the turning leaf is the new left page: mirror it once here, the fold mirrors it back */
        inner.appendChild(colOf(cur)); inner.style.transform = 'translateX(' + (2*T.x0) + 'px) scaleX(-1)';
      } else {
        inner.appendChild(fc.cloneNode(true)); var veil = document.createElement('div'); veil.className = 'pveil'; inner.appendChild(veil);
      }
      flap.appendChild(inner);
      T.gloss = document.createElement('div'); T.gloss.className = 'pgloss'; flap.appendChild(T.gloss);
      T.wrap = wrap; T.flap = flap;
      frame(T, T.p);
      return T;
    }
    /* keep the part of a polygon where f(point) >= 0 */
    function cut(poly, f){
      var out = [];
      for (var i=0;i<poly.length;i++) {
        var a = poly[i], b = poly[(i+1) % poly.length], fa = f(a), fb = f(b);
        if (fa >= 0) out.push(a);
        if ((fa >= 0) !== (fb >= 0)) { var k = fa / (fa - fb); out.push([a[0] + (b[0]-a[0])*k, a[1] + (b[1]-a[1])*k]); }
      }
      return out;
    }
    function cssPoly(pts){ return pts.length < 3 ? 'polygon(0 0,0 0,0 0)' : 'polygon(' + pts.map(function(q){ return q[0].toFixed(1) + 'px ' + q[1].toFixed(1) + 'px'; }).join(',') + ')'; }
    function frame(T, p, fy){
      T.p = p;
      var W = G.W, H = G.H;
      if (T.a === 'slide') {
        T.front.style.transform = 'translateX(' + (-p*W) + 'px)';
        stage.style.transform = 'translateX(' + ((1-p)*W) + 'px)';
        return;
      }
      var x0 = T.x0, span = 2*(W - x0);
      /* the outer edge of the leaf (at height cy) is carried to C; the fold is the line halfway, square to the move */
      var cx = W - p*span, cy = fy === undefined ? T.cy - Math.sin(Math.PI*p) * H * .07 : fy;
      var dx = W - cx, dy = T.cy - cy, len = Math.sqrt(dx*dx + dy*dy);
      if (len < .5) { T.front.style.clipPath = ''; T.wrap.style.visibility = 'hidden'; T.cast.style.visibility = 'hidden'; return; }
      var th = Math.atan2(dy, dx), lim = .42 * Math.min(1, p * 4);
      th = Math.max(-lim, Math.min(lim, th));
      var nx = Math.cos(th), ny = Math.sin(th), mx = (W + cx) / 2, my = (T.cy + cy) / 2;
      var s = function(q){ return (q[0]-mx)*nx + (q[1]-my)*ny; };
      var rect = [[x0,0],[W,0],[W,H],[x0,H]];
      var lifted = cut(rect, s), flat = cut(rect, function(q){ return -s(q); });
      if (x0 > 0) flat = [[0,0]].concat(flat, [[0,H]]);
      T.front.style.clipPath = cssPoly(flat);
      T.wrap.style.visibility = T.cast.style.visibility = '';
      var k = mx*nx + my*ny, a = 1 - 2*nx*nx, b = -2*nx*ny, d = 1 - 2*ny*ny;
      T.flap.style.clipPath = cssPoly(lifted);
      T.flap.style.transform = 'matrix(' + a + ',' + b + ',' + b + ',' + d + ',' + (2*k*nx) + ',' + (2*k*ny) + ')';
      var deep = 0; lifted.forEach(function(q){ deep = Math.max(deep, s(q)); });
      var deg = th * 180 / Math.PI, strip = 'translate(' + mx + 'px,' + my + 'px) rotate(' + deg + 'deg) translateY(-50%)';
      T.gloss.style.transform = strip; T.gloss.style.width = Math.max(1, deep) + 'px';
      T.cast.style.transform = strip; T.cast.style.width = Math.max(30, Math.min(W*.35, deep*.9 + 20)) + 'px';
      T.cast.style.opacity = Math.min(1, (1 - p) * 3) * Math.min(1, p * 6);
    }
    function finish(T){
      var atA = T.p < .5;
      if (atA) commitTo(T.A);
      [T.front, T.wrap, T.cast].forEach(function(n){ if (n) n.remove(); });
      stage.style.transform = '';
    }
    function animate(T, to, done){
      var from = T.p, dur = (T.a === 'book' ? 560 : 320) * Math.max(.35, Math.abs(to - from)), t0 = null, fy0 = T.fy;
      function step(ts){
        if (t0 === null) t0 = ts;
        var x = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - x, 3);
        var fy = fy0 === undefined ? undefined : fy0 + (T.cy - fy0) * e;
        frame(T, from + (to - from) * e, fy);
        if (x < 1) requestAnimationFrame(step); else { T.p = to; done(); }
      }
      requestAnimationFrame(step);
    }
    function go(dir){
      if (busy) return;
      var T = begin(dir); if (!T) return;
      busy = true; animate(T, dir > 0 ? 1 : 0, function(){ finish(T); busy = false; });
    }

    /* taps and swipes. A swipe that starts right at the screen edge is left alone: phones use it for going back. */
    var sx = null, sy = 0, st = 0, drag = null, moved = false, EDGE = 24;
    pager.addEventListener('pointerdown', function(e){
      if (busy || e.button > 0 || e.target.closest('a,button')) { sx = null; return; }
      sx = e.clientX; sy = e.clientY; st = performance.now(); moved = false; drag = null;
    });
    pager.addEventListener('pointermove', function(e){
      if (sx === null) return;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          moved = true;
          var edge = e.pointerType !== 'mouse' && (sx < EDGE || sx > window.innerWidth - EDGE);
          if (!edge) { drag = begin(dx < 0 ? 1 : -1, sy - pv.getBoundingClientRect().top); if (drag) busy = true; }
          try { pager.setPointerCapture(e.pointerId); } catch (_) {}
        } else if (Math.abs(dy) > 16) moved = true;
      }
      if (drag) {
        var W = G.W, span = drag.a === 'slide' ? W : (W - drag.x0) * 1.5;
        var p = drag.dir > 0 ? -dx / span : 1 - dx / span;
        var fy = drag.a === 'book' ? Math.max(0, Math.min(G.H, drag.cy + dy * .6)) : undefined;
        drag.fy = fy; frame(drag, Math.min(1, Math.max(0, p)), fy);
      }
    });
    function end(e){
      if (sx === null) return;
      var dx = e.clientX - sx, dy = e.clientY - sy, dt = performance.now() - st;
      if (drag) {
        var T = drag; drag = null;
        var done = T.dir > 0 ? T.p : 1 - T.p;
        var flick = dt < 320 && Math.abs(dx) > 30 && (T.dir > 0 ? dx < 0 : dx > 0);
        var ok = e.type !== 'pointercancel' && (done > .25 || flick);
        animate(T, (T.dir > 0) === ok ? 1 : 0, function(){ finish(T); busy = false; });
      } else if (e.type === 'pointerup' && (!moved || (Math.abs(dx) < 16 && Math.abs(dy) < 16)) && dt < 700) {
        var x = e.clientX, W = window.innerWidth;
        if (x < W * .3) go(-1); else if (x > W * .7) go(1); else chrome(!pbot.classList.contains('on'));
      }
      sx = null;
    }
    pager.addEventListener('pointerup', end);
    pager.addEventListener('pointercancel', end);
    pbRange.addEventListener('input', function(){ if (!busy) show(+pbRange.value - 1); });
    $('pbPrev').addEventListener('click', function(){ if (!busy && cur > 0) load(cur - 1, 0); });
    $('pbNext').addEventListener('click', function(){ if (!busy && cur < secs.length - 1) load(cur + 1, 0); });
    pbot.addEventListener('pointerdown', function(e){ e.stopPropagation(); });
    pager.addEventListener('click', function(e){
      var a = e.target.closest('a'); if (!a) return;
      var h = a.getAttribute('href') || '';
      if (h.charAt(0) !== '#') return;
      e.preventDefault(); e.stopPropagation();
      var id = h.slice(1);
      if (secIdx(id) >= 0) { openSection(id, 0); return; }
      var n = pcol.querySelector('[data-id="' + id + '"]');
      if (n) show(pageAt(n, pcol.getBoundingClientRect().left) + page);
    });
    document.addEventListener('keydown', function(e){
      if (!open || document.querySelector('.sheet.on')) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(-1); }
    });
    var wheelAt = 0;
    pager.addEventListener('wheel', function(e){
      e.preventDefault();
      var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(d) < 12 || performance.now() - wheelAt < 450) return;
      wheelAt = performance.now(); go(d > 0 ? 1 : -1);
    }, {passive:false});
    var rz;
    window.addEventListener('resize', function(){ clearTimeout(rz); rz = setTimeout(relayout, 160); });
    pcol.addEventListener('load', function(){ clearTimeout(rz); rz = setTimeout(relayout, 160); }, true);

    /* The phone's back gesture should not throw the reader out of the book. While pages are open there is one
       extra history step; going back uses it up, the page stays, and a note offers the way out. */
    var popSkip = false;
    function guard(){ try { if (!(history.state && history.state.pg)) history.pushState({pg:1}, ''); } catch (_) {} }
    window.addEventListener('popstate', function(){
      if (popSkip) { popSkip = false; return; }
      if (!open) return;
      guard();
      toast('뒤로 가기를 해도 읽던 쪽은 그대로 두었어요. 쪽을 넘길 때는 화면 가장자리보다 조금 안쪽을 밀어 주세요.', '나가기', function(){ popSkip = true; open = false; try { history.go(-2); } catch (_) {} });
    });

    /* settings: scroll or pages, and the turning effect */
    function paintSeg(){
      [].forEach.call(document.querySelectorAll('#modeSeg button'), function(b){ b.setAttribute('aria-pressed', b.getAttribute('data-m') === mode ? 'true' : 'false'); });
      [].forEach.call(document.querySelectorAll('#animSeg button'), function(b){ b.setAttribute('aria-pressed', b.getAttribute('data-a') === anim ? 'true' : 'false'); });
      $('animRow').classList.toggle('off', mode !== 'page');
    }
    function setMode(m){
      if (m === mode) return;
      var id = open ? anchor() : currentPara();
      if (m === 'page') { mode = 'page'; LS.set('hrhs-mode', 'page'); paintSeg(); var sv = LS.get(KEY + '-pos'); if (!(id && openAt(id)) && !(sv && openAt(sv))) openSection(secs[0].id, 0); }
      else {
        mode = 'scroll'; LS.set('hrhs-mode', 'scroll'); close(); paintSeg();
        if (id) { var el = document.getElementById(id); if (el) { window.scrollTo({top: el.getBoundingClientRect().top + window.scrollY - barH() - 16}); lastY = window.scrollY; } }
      }
    }
    [].forEach.call(document.querySelectorAll('#modeSeg button'), function(b){ b.onclick = function(){ setMode(b.getAttribute('data-m')); closeSheets(); }; });
    [].forEach.call(document.querySelectorAll('#animSeg button'), function(b){ b.onclick = function(){ anim = b.getAttribute('data-a'); LS.set('hrhs-anim', anim); paintSeg(); }; });
    paintSeg();

    return { mode: function(){ return mode; }, busy: function(){ return busy; }, isOpen: function(){ return open; }, anchor: anchor, openAt: openAt,
      openSection: openSection, close: close, relayout: relayout, repaint: paint, go: go };
  })();
