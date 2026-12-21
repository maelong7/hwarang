  /* --- page-turn reading (쪽 넘김) --- */
  P = (function(){
    var pager=$('pager'), pv=$('pv'), stage=$('pstage'), pcol=$('pcol'), phead=$('phead'), pfoot=$('pfoot');
    var root=document.documentElement;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var mode = LS.get('hrhs-mode') === 'page' ? 'page' : 'scroll';
    var anim = LS.get('hrhs-anim') || (reduce ? 'none' : 'book');
    var secs = [].slice.call(document.querySelectorAll('main > section.ch, main > section.appx'));
    var cur = -1, page = 0, pages = 1, map = [], G = null, busy = false, open = false;
    var NAMES = {maps:'부록 · 지도', cast:'부록 · 인물 소개', crests:'부록 · 오계 문장', talk:'댓글'};

    function secIdx(id){ for (var i=0;i<secs.length;i++) if (secs[i].id===id) return i; return -1; }
    function titleOf(i){ var s=secs[i]; if (!s) return ''; if (NAMES[s.id]) return NAMES[s.id]; var n=+s.getAttribute('data-ch'); return n + '장 · ' + TITLES[n]; }

    /* columns: one page on phones, two side by side on wide screens. The gap keeps the next page just off screen. */
    function geom(){
      var W = window.innerWidth, H = pv.clientHeight;
      var fs = parseFloat(getComputedStyle(root).getPropertyValue('--fs')) || 18;
      var measure = fs * 34;
      var cols = W >= 980 ? 2 : 1, side = W < 600 ? 22 : 44, colW, gap, left;
      if (cols === 1) { colW = Math.floor(Math.min(measure, W - side*2)); left = Math.floor((W - colW)/2); gap = Math.max(left, 1); }
      else { gap = side*2; colW = Math.floor(Math.min(measure, (W - side*2 - gap)/2)); gap = Math.max(gap, Math.ceil((W - 2*colW)/3)); left = Math.floor((W - 2*colW - gap)/2); }
      pager.style.setProperty('--ph', H + 'px');
      return {W:W, H:H, cols:cols, colW:colW, gap:gap, left:left, step:cols*(colW+gap)};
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
      var t = titleOf(cur); phead.textContent = t; where.textContent = t;
      pfoot.textContent = (page+1) + ' / ' + pages;
      prog.style.width = ((page+1)/pages*100) + '%';
      var id = anchor(), ch = chOf(id);
      if (ch && id !== lastSaved) { lastSaved = id; LS.set('hrhs-pos', id); if (ch > maxRead) { maxRead = ch; LS.set('hrhs-max', ch); } paintToc(ch); }
    }
    function show(p){ page = Math.max(0, Math.min(pages-1, p)); pcol.style.transform = 'translateX(' + (-page*G.step) + 'px)'; paint(); }
    function load(i, pg, id){
      cur = i; G = geom(); fill(pcol, i); styleCol(pcol); pcol.style.transform = 'none'; measure();
      if (id) { for (var k=0;k<map.length;k++) if (map[k][0] === id) { pg = map[k][1]; break; } }
      if (pg === 'last') pg = pages - 1;
      show(pg || 0);
    }
    function openUI(){ if (!open) { open = true; root.classList.add('pgopen'); pager.classList.add('on'); bar.classList.add('hide'); } }
    function openSection(id, pg){ var i = secIdx(id); if (i < 0) return false; openUI(); load(i, pg); return true; }
    function openAt(id){
      var el = document.getElementById(id); if (!el) return false;
      var s = el.closest('main > section'); var i = s ? secIdx(s.id) : -1; if (i < 0) return false;
      openUI(); load(i, 0, id === s.id ? null : id); return true;
    }
    function close(){ open = false; cur = -1; root.classList.remove('pgopen'); pager.classList.remove('on'); bar.classList.remove('hide'); }
    function relayout(){
      if (!open || cur < 0 || busy) return;
      var id = anchor(), ratio = page / pages;
      if (id && id !== secs[cur].id) load(cur, 0, id); else { load(cur, 0); show(Math.floor(ratio * pages)); }
    }

    /* turning */
    function target(dir){
      if (dir > 0) { if (page < pages-1) return {i:cur, pg:page+1}; if (cur < secs.length-1) return {i:cur+1, pg:0}; return null; }
      if (page > 0) return {i:cur, pg:page-1}; if (cur > 0) return {i:cur-1, pg:'last'}; return {cover:true};
    }
    function commitTo(t){ if (t.i === cur) show(t.pg); else load(t.i, t.pg); }
    function sheetOf(i, pg){
      var sh = document.createElement('div'); sh.className = 'psheet';
      var col;
      if (i === cur) { col = pcol.cloneNode(true); col.removeAttribute('id'); }
      else { col = document.createElement('div'); fill(col, i); styleCol(col); }
      sh.appendChild(col);
      var shade = document.createElement('div'); shade.className = 'pshade'; sh.appendChild(shade);
      pv.appendChild(sh);
      if (pg === 'last') pg = countPages(col) - 1;
      col.style.transform = 'translateX(' + (-pg*G.step) + 'px)';
      return sh;
    }
    function begin(dir){
      var t = target(dir); if (!t) return null;
      if (t.cover) { close(); window.scrollTo(0, 0); return null; }
      if (anim === 'none') { commitTo(t); return null; }
      var T = {dir:dir, t:t, a:anim, back:{i:cur, pg:page}, p:0};
      if (dir > 0) { T.sheet = sheetOf(cur, page); commitTo(t); }
      else T.sheet = sheetOf(t.i, t.pg);
      T.sheet.classList.add(anim);
      frame(T, 0);
      return T;
    }
    function frame(T, p){
      var s = T.sheet.style, sh = T.sheet.lastChild.style, W = G.W;
      if (T.a === 'book') {
        var k = T.dir > 0 ? p : 1 - p;
        s.transform = 'rotateY(' + (-100*k) + 'deg)';
        sh.opacity = Math.min(1, k*1.3);
      } else {
        s.transform = 'translateX(' + (T.dir > 0 ? -p*W : -(1-p)*W) + 'px)';
        stage.style.transform = 'translateX(' + (T.dir > 0 ? (1-p)*W : p*W) + 'px)';
      }
    }
    function finish(T, ok){
      if (T.dir > 0 && !ok) commitTo(T.back);
      if (T.dir < 0 && ok) commitTo(T.t);
      T.sheet.remove(); stage.style.transform = '';
    }
    function animate(T, from, to, done){
      var dur = (T.a === 'book' ? 460 : 300) * Math.max(.35, Math.abs(to - from)), t0 = null;
      function step(ts){
        if (t0 === null) t0 = ts;
        var x = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - x, 3);
        frame(T, from + (to - from) * e);
        if (x < 1) requestAnimationFrame(step); else done();
      }
      requestAnimationFrame(step);
    }
    function go(dir){
      if (busy) return;
      var T = begin(dir); if (!T) return;
      busy = true; animate(T, 0, 1, function(){ finish(T, true); busy = false; });
    }

    /* taps and swipes */
    var sx = null, sy = 0, st = 0, drag = null, moved = false;
    pager.addEventListener('pointerdown', function(e){
      if (busy || e.button > 0 || e.target.closest('a,button')) { sx = null; return; }
      sx = e.clientX; sy = e.clientY; st = performance.now(); moved = false; drag = null;
    });
    pager.addEventListener('pointermove', function(e){
      if (sx === null) return;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          moved = true; drag = begin(dx < 0 ? 1 : -1); if (drag) busy = true;
          try { pager.setPointerCapture(e.pointerId); } catch (_) {}
        } else if (Math.abs(dy) > 12) moved = true;
      }
      if (drag) { drag.p = Math.min(1, Math.max(0, (drag.dir > 0 ? -dx : dx) / G.W)); frame(drag, drag.p); }
    });
    function end(e){
      if (sx === null) return;
      var dx = e.clientX - sx, dt = performance.now() - st;
      if (drag) {
        var T = drag; drag = null;
        var ok = e.type !== 'pointercancel' && (T.p > .25 || (dt < 320 && Math.abs(dx) > 30 && (T.dir > 0 ? dx < 0 : dx > 0)));
        animate(T, T.p, ok ? 1 : 0, function(){ finish(T, ok); busy = false; });
      } else if (!moved && e.type === 'pointerup') {
        var x = e.clientX, W = window.innerWidth;
        if (x < W * .3) go(-1); else if (x > W * .7) go(1); else bar.classList.toggle('hide');
      }
      sx = null;
    }
    pager.addEventListener('pointerup', end);
    pager.addEventListener('pointercancel', end);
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

    /* settings: scroll or pages, and the turning effect */
    function paintSeg(){
      [].forEach.call(document.querySelectorAll('#modeSeg button'), function(b){ b.setAttribute('aria-pressed', b.getAttribute('data-m') === mode ? 'true' : 'false'); });
      [].forEach.call(document.querySelectorAll('#animSeg button'), function(b){ b.setAttribute('aria-pressed', b.getAttribute('data-a') === anim ? 'true' : 'false'); });
      $('animRow').classList.toggle('off', mode !== 'page');
    }
    function setMode(m){
      if (m === mode) return;
      var id = open ? anchor() : currentPara();
      if (m === 'page') { mode = 'page'; LS.set('hrhs-mode', 'page'); paintSeg(); if (id) openAt(id); }
      else {
        mode = 'scroll'; LS.set('hrhs-mode', 'scroll'); close(); paintSeg();
        if (id) { var el = document.getElementById(id); if (el) { window.scrollTo({top: el.getBoundingClientRect().top + window.scrollY - barH() - 16}); lastY = window.scrollY; } }
      }
    }
    [].forEach.call(document.querySelectorAll('#modeSeg button'), function(b){ b.onclick = function(){ setMode(b.getAttribute('data-m')); closeSheets(); }; });
    [].forEach.call(document.querySelectorAll('#animSeg button'), function(b){ b.onclick = function(){ anim = b.getAttribute('data-a'); LS.set('hrhs-anim', anim); paintSeg(); }; });
    paintSeg();

    return { mode: function(){ return mode; }, isOpen: function(){ return open; }, anchor: anchor, openAt: openAt,
      openSection: openSection, close: close, relayout: relayout, repaint: paint, go: go };
  })();
