/* DanielPro: text-only notices and aggregate installer clicks on this origin. */
(() => {
  'use strict';
  const app = 'tako';
  if (location.hostname !== app + '.danielpro.dev') return;
  const endpoint = 'https://danielpro.dev/platform-info.php?app=' + app;
  const lang = () => /^en\b/i.test(document.documentElement.lang) ? 'en' : 'pt';
  let paused = false;
  const download = true;
  // Match the CMS publication policy even when a cached response is old.
  function assetURL(value,ext) {
    if(typeof value!=='string'||value.length>480||!value.startsWith('https://')||/[\s\\?#]/.test(value))return '';
    try{
      const parsed=new URL(value);
      if(parsed.username||parsed.password||parsed.protocol!=='https:'||parsed.search||parsed.hash)return '';
      if(parsed.origin!==location.origin&&(ext||parsed.origin!=='https://danielpro.dev'))return '';
      if(ext){
        if(!/^(exe|msi|apk|zip|appimage|dmg|deb)$/.test(ext)||!parsed.pathname.toLowerCase().endsWith('.'+ext))return '';
      }else if(!/\.(png|jpe?g|webp|avif)$/i.test(parsed.pathname))return '';
      return parsed.href;
    }catch{return ''}
  }
  function publishedFiles(data){
    const out=[];
    if(!download||!data||typeof data!=='object'||Array.isArray(data))return out;
    for(const [ext,row] of Object.entries(data)){
      if(!row||typeof row.version!=='string'||!row.version.trim()||row.version.length>32)continue;
      const url=assetURL(row.url,ext);
      if(ext&&url)out.push([ext,{url,version:row.version}]);
    }
    return out;
  }
  function installer(target) {
    const a = target.closest?.('a[href]');
    if (!a || a.origin !== location.origin) return '';
    const ext = a.pathname.match(/\.(exe|msi|apk|zip|appimage|dmg|deb)$/i);
    return ext ? ext[1].toLowerCase() : '';
  }
  function record(e) {
    if (!e.isTrusted || e.defaultPrevented || (e.type === 'auxclick' && e.button !== 1)) return;
    const ext = installer(e.target);
    if (!ext) return;
    if (paused) {
      e.preventDefault();
      e.stopImmediatePropagation();
      document.getElementById('dp-web-note')?.focus();
      return;
    }
    if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;
    fetch(endpoint, {method:'POST', body:ext, redirect:'error',credentials:'omit', keepalive:true, referrerPolicy:'no-referrer'}).catch(()=>{});
  }
  if (download) {
    document.addEventListener('click', record, true);
    document.addEventListener('auxclick', record, true);
  }
  fetch(endpoint, {cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer'}).then(r=>r.ok?r.json():null).then(info=>{
    if (!info || info.app !== app) return;
    paused = download && info.paused === true;
    if (!navigator.globalPrivacyControl && navigator.doNotTrack!=='1') {
      let via='direct';
      try {
        const host=document.referrer ? new URL(document.referrer).hostname : '';
        via=!host?'direct':host.endsWith('.danielpro.dev')||host==='danielpro.dev'?'network':/(^|\.)(google|bing|duckduckgo)\./.test(host)?'search':/(^|\.)(facebook|instagram|linkedin|tiktok|twitter|pinterest|x)\./.test(host)?'social':'other';
      } catch {}
      fetch(endpoint,{method:'POST',body:'view-'+via,redirect:'error',credentials:'omit',keepalive:true,referrerPolicy:'no-referrer'}).catch(()=>{});
    }
    const files=publishedFiles(info.files);
    if(files.length&&!paused)document.querySelectorAll('a[href]').forEach(a=>{
      const file=files.find(([ext])=>ext===installer(a));
      if(!file)return;
      a.href=file[1].url;
      if(a.hasAttribute('download'))a.download='';
      a.title=file[1].version;
    });
    const c=info.content && typeof info.content==='object' ? info.content : null;
    const imageURL=assetURL(c?.image);
    if(c||files.length){
      const wrap=document.createElement('aside');
      const meta=(name,val,attr='name')=>{
        if(!val)return;
        let el=document.head.querySelector('meta['+attr+'="'+name+'"]');
        if(!el){el=document.createElement('meta');el.setAttribute(attr,name);document.head.append(el)}
        el.content=val;
      };
      const root=wrap.attachShadow({mode:'closed'});
      const draw=()=>{
        const en=lang()==='en', t=c?.[lang()]||{};
        root.replaceChildren();
        const card=document.createElement('div');
        card.style.cssText='background:linear-gradient(119deg,#eff6ff,#eefff8);color:#142842;font:16px/1.65 system-ui;border-radius:22px;margin:36px auto;box-sizing:border-box;width:min(92%,1040px);padding:clamp(20px,4vw,48px);overflow-wrap:anywhere';
        const add=(tag,txt,parent=card)=>{const el=document.createElement(tag);el.textContent=txt;el.style.whiteSpace='pre-line';parent.append(el);return el};
        if(t.title)document.title=t.title;
        meta('description',t.description);meta('og:title',t.title,'property');meta('og:description',t.description,'property');
        meta('robots',c?.index);meta('og:image',imageURL,'property');
        if(imageURL){const im=add('img','');im.referrerPolicy='no-referrer';im.src=imageURL;im.alt=t.title||'';im.loading='lazy';im.style.cssText='width:100%;max-height:400px;object-fit:contain;border-radius:12px'}
        if(t.title)add('h2',t.title);
        if(t.description)add('p',t.description);
        if(t.features)add('p',t.features);
        if(t.price)add('strong',t.price);
        if(t.faq)for(const pair of t.faq.split('\n')){
          const [q,...answer]=pair.split('|');if(!q)continue;
          if(!answer.length){add('p',q);continue}
          const d=add('details','');d.style.marginTop='12px';add('summary',q,d).style.cursor='pointer';add('p',answer.join('|'),d);
        }
        if(!paused)for(const [ext,v] of files){
          const a=add('a',(en?'Download ':'Baixar ')+v.version+' · '+ext.toUpperCase());
          a.referrerPolicy='no-referrer';a.href=v.url;a.style.cssText='display:block;width:fit-content;padding:10px 18px;margin-top:16px;color:white;background:#185394;border-radius:12px';
        }
        if(card.childElementCount)root.append(card);
      };
      draw();new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
      const footer=document.querySelector('body > footer,main + footer,#root > footer');
      if(footer)footer.before(wrap);else document.body.append(wrap);
    }
    if (!info.pt && !info.en && !paused) return;
    const box=document.createElement('aside');
    box.id='dp-web-note';
    box.tabIndex=-1;
    const root=box.attachShadow({mode:'closed'});
    const note=document.createElement('div'), label=document.createElement('span'), close=document.createElement('button');
    note.setAttribute('role','status');
    note.style.cssText='position:fixed;bottom:max(18px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);z-index:2147483000;display:flex;align-items:center;gap:14px;width:max-content;max-width:min(500px,88vw);max-height:35vh;overflow:auto;box-sizing:border-box;padding:14px 16px;border-radius:16px;box-shadow:0 8px 35px #09172d2b;font:550 14px/1.5 system-ui;color:#132842;text-align:left;overflow-wrap:anywhere;background:linear-gradient(120deg,#fff,'+(paused?'#ffe4d6':'#bbf3e1')+')';
    close.type='button';
    close.style.cssText='border:0;border-radius:50%;background:#10294812;color:#142a40;min-width:34px;min-height:34px;font:22px system-ui;cursor:pointer';
    close.textContent='×';
    const refresh=()=>{
      const en=lang()==='en';
      label.textContent=[info[lang()]||info.pt||info.en,paused?(en?'Downloads are temporarily paused.':'Transferências temporariamente suspensas.'):''].filter(Boolean).join(' ');
      close.setAttribute('aria-label',en?'Close':'Fechar');
    };
    close.onclick=()=>{note.style.display='none';box.blur()};
    box.onfocus=()=>{note.style.display='flex'};
    refresh();
    new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    note.append(label,close);root.append(note);document.body.append(box);
  }).catch(()=>{});
})();