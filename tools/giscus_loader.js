(function(){var C=__CFG__;
  var box=document.querySelector('#talk .giscus'); if(!box) return; var loaded=false;
  function theme(){ var t=document.documentElement.dataset.theme; if(!t) t=(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light'; return t==='dark'?'dark_dimmed':'light'; }
  function load(){ if(loaded) return; loaded=true; var s=document.createElement('script'); s.src='https://giscus.app/client.js'; s.async=true; s.crossOrigin='anonymous';
    var a={'data-repo':C.repo,'data-repo-id':C.repoId,'data-category':C.category,'data-category-id':C.categoryId,'data-mapping':'specific','data-term':C.term||'1부','data-strict':'1','data-reactions-enabled':'1','data-emit-metadata':'0','data-input-position':'top','data-theme':theme(),'data-lang':'ko','data-loading':'lazy'};
    for(var k in a) s.setAttribute(k,a[k]); box.appendChild(s); }
  function send(){ var f=document.querySelector('iframe.giscus-frame'); if(f&&f.contentWindow) f.contentWindow.postMessage({giscus:{setConfig:{theme:theme()}}},'https://giscus.app'); }
  new MutationObserver(send).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  if(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').addEventListener) matchMedia('(prefers-color-scheme: dark)').addEventListener('change',send);
  if('IntersectionObserver' in window){ var io=new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.isIntersecting){ load(); io.disconnect(); } }); },{rootMargin:'800px 0px'}); io.observe(box); } else load();
})();
