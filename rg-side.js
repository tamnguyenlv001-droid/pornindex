// RedGIFs side feed for model pages: auto-searches the pornstar's name. PC only.
(function(){
  if(window.__rgSideDone)return;window.__rgSideDone=true;
  var h1=document.querySelector('h1');
  var name=h1?h1.textContent.replace(/\s+Videos\s*$/,'').trim():'';
  var style=document.createElement('style');
  style.textContent=
    '.rg-side{position:fixed;top:0;right:0;bottom:0;width:300px;z-index:50;display:flex;flex-direction:column;background:#111;border-left:1px solid #262633;overflow:hidden}'
    +'.rg-side-head{display:flex;border-bottom:1px solid #333}'
    +'.rg-side-head button{flex:1;background:none;border:0;color:#9a9aa8;font-weight:700;font-size:15px;padding:11px;cursor:pointer;border-bottom:2px solid transparent}'
    +'.rg-side-head button.on{color:#fff;border-bottom-color:#fff}'
    +'.rg-search{display:flex;gap:6px;padding:8px;border-bottom:1px solid #262633}'
    +'.rg-search input{flex:1;min-width:0;background:#15151f;color:#fff;border:1px solid #333344;border-radius:8px;padding:9px 10px;font-size:14px}'
    +'.rg-search button{background:linear-gradient(90deg,#ff2e88,#ff8a00);color:#fff;border:0;border-radius:8px;font-weight:800;padding:9px 12px;cursor:pointer}'
    +'.rg-feed{flex:1;overflow-y:auto;scroll-snap-type:y mandatory;scrollbar-width:thin;color:#9a9aa8;padding:0}'
    +'.rg-card{position:relative;height:100%;scroll-snap-align:start;background:#000}'
    +'.rg-card iframe{width:100%;height:100%;border:0;display:block}'
    +'.rg-meta{position:absolute;left:0;right:0;bottom:0;padding:26px 10px 10px;background:linear-gradient(transparent,rgba(0,0,0,.8));color:#fff;font-size:13px;pointer-events:none}'
    +'.rg-meta b{font-size:15px}'
    +'@media(min-width:1100px){body{margin-left:20px;margin-right:330px}}'
    +'@media(max-width:1099px){.rg-side{display:none}}';
  document.head.appendChild(style);
  var aside=document.createElement('aside');
  aside.className='rg-side';
  aside.innerHTML='<div class="rg-side-head"><button type="button" id="rg-foryou">For You</button><button type="button" id="rg-trending" class="on">Trending</button></div>'
    +'<form class="rg-search" id="rg-search"><input id="rg-q" placeholder="Search RedGIFs…" autocomplete="off"><button type="submit">Search</button></form>'
    +'<div class="rg-feed" id="rg-feed">Loading RedGIFs…</div>';
  document.body.appendChild(aside);
  var feed=document.getElementById('rg-feed');
  var esc=function(s){return String(s||'').replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});};
  var fmt=function(n){n=+n||0;return n>=1e6?(n/1e6).toFixed(1).replace(/\.0$/,'')+'M':n>=1e3?Math.round(n/1e3)+'K':''+n;};
  function load(kind,q){
    document.getElementById('rg-foryou').classList.toggle('on',kind==='foryou'&&!q);
    document.getElementById('rg-trending').classList.toggle('on',kind==='trending'&&!q);
    feed.innerHTML='Loading RedGIFs…';
    fetch('/api/redgifs?kind='+kind+(q?'&q='+encodeURIComponent(q):''))
      .then(function(r){return r.json();})
      .then(function(d){
        var gifs=(d.gifs||[]).filter(function(g){return !/teen|underage|schoolgirl/i.test((g.id||'')+' '+((g.tags||[]).join(' ')));});
        if(!gifs.length&&q){load('trending');document.getElementById('rg-q').value=q;return;}
        feed.innerHTML=gifs.map(function(g,i){
          return '<div class="rg-card"><iframe '+(i?'loading="lazy" ':'')+'scrolling="no" allowfullscreen src="https://www.redgifs.com/ifr/'+esc(g.id)+'"></iframe>'
            +'<div class="rg-meta"><b>'+esc(g.userName||'RedGIFs')+'</b> · ◉ '+fmt(g.views)+' · ♡ '+fmt(g.likes)
            +'<br>'+(g.tags||[]).slice(0,3).map(function(x){return '#'+esc(x.replace(/\s+/g,''));}).join(' ')+'</div></div>';
        }).join('')||'No GIFs found.';
        feed.scrollTop=0;
      })
      .catch(function(){feed.innerHTML='RedGIFs could not load.';});
  }
  document.getElementById('rg-foryou').onclick=function(){load('foryou');};
  document.getElementById('rg-trending').onclick=function(){document.getElementById('rg-q').value='';load('trending');};
  document.getElementById('rg-search').onsubmit=function(e){e.preventDefault();load('trending',document.getElementById('rg-q').value.trim());};
  if(name){document.getElementById('rg-q').value=name;load('trending',name);}
  else load('trending');
})();
