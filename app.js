const $=i=>document.getElementById(i),v=$('v');
const POSES=['frente','lado','costas'];
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const br=d=>d.split('-').reverse().join('/');
const db=new Promise((ok,no)=>{const q=indexedDB.open('evolucao',1);q.onupgradeneeded=()=>{q.result.createObjectStore('fotos',{keyPath:'id'});q.result.createObjectStore('medidas',{keyPath:'data'})};q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
const tx=async(store,mode,fn)=>{const d=await db;return new Promise((ok,no)=>{const t=d.transaction(store,mode),q=fn(t.objectStore(store));t.oncomplete=()=>ok(q?.result);t.onerror=t.onabort=()=>no(t.error)})};
const all=s=>tx(s,'readonly',o=>o.getAll()),put=(s,x)=>tx(s,'readwrite',o=>o.put(x)),del=(s,k)=>tx(s,'readwrite',o=>o.delete(k));

document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{
 document.querySelectorAll('nav button,section').forEach(e=>e.classList.toggle('on',e===b||e.id===b.dataset.tab));
 if(b.dataset.tab!=='foto')stop();if(b.dataset.tab==='comp')compare();if(b.dataset.tab==='med')history_();});

// ---------- camera ----------
let stream,facing='user',timer;
function stop(){clearInterval(timer);$('count').textContent='';stream?.getTracks().forEach(t=>t.stop());stream=null;v.srcObject=null;$('shot').disabled=true}
async function start(){
 stop();
 try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:facing,width:{ideal:1440},height:{ideal:1920}},audio:false});
  v.srcObject=stream;v.style.transform=facing==='user'?'scaleX(-1)':'';await v.play();$('shot').disabled=false;ghost();}
 catch{$('msg').textContent='A câmera não abriu. Permita o acesso no navegador, ou use "Da galeria".'}
}
async function ghost(){
 const l=(await all('fotos')).filter(f=>f.pose===$('pose').value).pop(),g=$('ghost');
 g.hidden=!l;if(l){g.src=l.img;g.style.transform='';$('msg').textContent='A sombra é a sua última foto ('+br(l.data)+'). Encaixe o corpo nela.'}
}
$('start').onclick=start;$('pose').onchange=ghost;
$('flip').onclick=()=>{facing=facing==='user'?'environment':'user';if(stream)start()};
function toJpeg(src,w,h){const s=Math.min(1,1600/Math.max(w,h)),c=document.createElement('canvas');c.width=w*s;c.height=h*s;c.getContext('2d').drawImage(src,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.85)}
async function save(img,data){
 const pose=$('pose').value;
 try{await put('fotos',{id:data+'_'+pose,data,pose,img});$('msg').textContent='Salva: '+pose+', '+br(data)+'.';navigator.storage?.persist?.()}
 catch{$('msg').textContent='Não consegui salvar (memória cheia?).'}
}
let ctx;
const beep=f=>{if(!ctx)return;const o=ctx.createOscillator();o.frequency.value=f;o.connect(ctx.destination);o.start();o.stop(ctx.currentTime+.12)};
$('shot').onclick=()=>{
 clearInterval(timer);try{ctx=ctx||new AudioContext();ctx.resume()}catch{}
 let n=10;$('count').textContent=n;
 timer=setInterval(async()=>{n--;if(n>0){$('count').textContent=n;if(n<=3)beep(660);return}
  clearInterval(timer);$('count').textContent='';beep(990);
  await save(toJpeg(v,v.videoWidth,v.videoHeight),today());ghost();},1000);
};
$('impdate').value=today();
$('imp').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const i=new Image(),u=URL.createObjectURL(f);i.src=u;
 try{await i.decode();await save(toJpeg(i,i.naturalWidth,i.naturalHeight),$('impdate').value||today())}catch{$('msg').textContent='Não consegui abrir essa imagem.'}URL.revokeObjectURL(u)};

// ---------- comparar ----------
async function compare(){
 const fotos=await all('fotos'),datas=[...new Set(fotos.map(f=>f.data))].sort();
 for(const [id,def] of [['a',datas[0]],['b',datas.at(-1)]]){const s=$(id),cur=datas.includes(s.value)?s.value:def;s.innerHTML=datas.map(d=>`<option value="${d}">${br(d)}</option>`).join('');s.value=cur||''}
 const get=d=>fotos.find(f=>f.data===d&&f.pose===$('cpose').value);
 for(const [id,sel] of [['ia','a'],['ib','b']]){const f=get($(sel).value);if(f)$(id).src=f.img;else $(id).removeAttribute('src')}
}
$('a').onchange=$('b').onchange=$('cpose').onchange=compare;
$('delp').onclick=async()=>{const d=$('b').value;if(d&&confirm('Apagar a foto de '+$('cpose').value+' de '+br(d)+'?')){await del('fotos',d+'_'+$('cpose').value);compare()}};
async function share(name,blob){
 const file=new File([blob],name,{type:blob.type});
 if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]});return}catch(e){if(e.name==='AbortError')return}}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
$('board').onclick=async()=>{
 const fotos=await all('fotos'),ds=[$('a').value,$('b').value];
 const rows=POSES.filter(p=>ds.some(d=>fotos.some(f=>f.data===d&&f.pose===p)));
 if(!rows.length){$('cmsg').textContent='Ainda não há fotos.';return}
 const W=600,H=800,T=50,c=document.createElement('canvas');c.width=W*2;c.height=rows.length*(H+T);const g=c.getContext('2d');
 g.fillStyle='#111';g.fillRect(0,0,c.width,c.height);g.font='bold 28px sans-serif';g.textAlign='center';
 for(const[r,p] of rows.entries())for(const[k,d] of ds.entries()){
  const x=k*W,y=r*(H+T);g.fillStyle='#fff';g.fillText((k?'DEPOIS ':'ANTES ')+br(d)+' · '+p,x+W/2,y+34);
  const f=fotos.find(f=>f.data===d&&f.pose===p);if(!f)continue;
  const i=new Image();i.src=f.img;await i.decode();const s=Math.min(W/i.width,H/i.height);g.drawImage(i,x+(W-i.width*s)/2,y+T+(H-i.height*s)/2,i.width*s,i.height*s);
 }
 c.toBlob(b=>share('quadro-'+ds[0]+'-a-'+ds[1]+'.jpg',b),'image/jpeg',.9);
};

// ---------- medidas ----------
const num=s=>{const n=parseFloat(String(s??'').replace(',','.'));return n>0?n:null};
const gordura=m=>{const{cintura:c,pescoco:p,altura:h}=m;if(!c||!p||!h||c<=p)return null;const g=495/(1.0324-.19077*Math.log10(c-p)+.15456*Math.log10(h))-450;return g>2&&g<60?g:null};
const form=$('form'),F=form.elements;F.data.value=today();
const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:1});
async function history_(){
 const m=await all('medidas');if(!F.altura.value){const a=[...m].reverse().find(x=>x.altura);if(a)F.altura.value=a.altura}
 $('hist').textContent='';
 for(let i=m.length-1;i>=0;i--){const x=m[i],prev=m[i-1],g=gordura(x),el=document.createElement('div');el.className='item';
  const dif=prev?' ('+(x.peso>=prev.peso?'+':'')+fmt(x.peso-prev.peso)+')':'';
  const extra=[['cintura','cintura'],['peito','peito'],['braco','braço'],['coxa','coxa']].filter(([k])=>x[k]).map(([k,n])=>n+' '+fmt(x[k])).join(' · ');
  const s=document.createElement('span');s.textContent=br(x.data)+': '+fmt(x.peso)+' kg'+dif+(g?' · gordura ~'+fmt(g)+'%':'')+(extra?' · '+extra:'');
  const b=document.createElement('button');b.textContent='×';b.setAttribute('aria-label','Apagar');b.onclick=async()=>{if(confirm('Apagar as medidas de '+br(x.data)+'?')){await del('medidas',x.data);history_()}};
  el.append(s,b);$('hist').append(el)}
}
form.onsubmit=async e=>{e.preventDefault();const m={data:F.data.value};for(const k of ['peso','altura','pescoco','cintura','peito','braco','coxa'])m[k]=num(F[k].value);
 if(!m.peso){alert('Informe o peso.');return}await put('medidas',m);for(const k of ['peso','pescoco','cintura','peito','braco','coxa'])F[k].value='';history_()};

// ---------- backup ----------
$('exp').onclick=async()=>share('evolucao-backup-'+today()+'.json',new Blob([JSON.stringify({fotos:await all('fotos'),medidas:await all('medidas')})],{type:'application/json'}));
$('res').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
 try{const d=JSON.parse(await f.text());
  for(const x of d.fotos)if(x.id&&String(x.img).startsWith('data:image/')&&/^\d{4}-\d\d-\d\d$/.test(x.data))await put('fotos',x);
  for(const x of d.medidas)if(/^\d{4}-\d\d-\d\d$/.test(x.data))await put('medidas',x);
  alert('Backup restaurado.');compare();history_()}
 catch{alert('Esse arquivo não é um backup válido.')}};
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
