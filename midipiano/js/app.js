{
const NAMES=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
const NL={C:'do',D:'re',E:'mi',F:'fa',G:'sol',A:'la',B:'si'};
const KEYMAP=['a','w','s','e','d','f','t','g','y','h','u','j','k','o','l','p',';',"'"];
const keysEl=document.getElementById('keys'),nowEl=document.getElementById('now'),octEl=document.getElementById('oct');
let base=4,snd='piano',sustain=false,vol=.7,showLbl=true,ctx=null,master=null,comp=null;
const voices=new Map(),held=new Set(),pointers=new Map();

const soundBtn=document.getElementById('sound');
let silentEl=null;
function silentUrl(){ // 0,5 s stilte als WAV, zodat iOS de audio als 'media' behandelt (ook met stil-schakelaar)
  const n=4000,b=new ArrayBuffer(44+n),v=new DataView(b),w=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};
  w(0,'RIFF');v.setUint32(4,36+n,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);
  v.setUint32(24,8000,true);v.setUint32(28,8000,true);v.setUint16(32,1,true);v.setUint16(34,8,true);w(36,'data');v.setUint32(40,n,true);
  for(let i=0;i<n;i++)v.setUint8(44+i,128);
  return URL.createObjectURL(new Blob([b],{type:'audio/wav'}));
}
function updateSound(){const ok=ctx&&ctx.state==='running';soundBtn.hidden=!!ok}
function audio(){
  if(!ctx){
    try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC){nowEl.textContent='Deze browser ondersteunt geen geluid';return null}
    ctx=new AC();
    comp=ctx.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;
    master=ctx.createGain();master.gain.value=vol;master.connect(comp);comp.connect(ctx.destination);
    ctx.onstatechange=updateSound;
  }
  if(ctx.state!=='running'){
    const p=ctx.resume();if(p&&p.then)p.then(updateSound).catch(()=>{});
  }
  return ctx;
}
function unlock(){
  if(!audio())return;
  try{const s=ctx.createBufferSource();s.buffer=ctx.createBuffer(1,1,22050);s.connect(ctx.destination);s.start(0)}catch(e){}
  try{if(!silentEl){silentEl=new Audio(silentUrl());silentEl.loop=true;silentEl.setAttribute('playsinline','')}
    const p=silentEl.play();if(p&&p.catch)p.catch(()=>{})}catch(e){}
  updateSound();
}
['pointerdown','pointerup','touchend','click','keydown'].forEach(t=>document.addEventListener(t,unlock,{capture:true,passive:true}));
soundBtn.addEventListener('click',unlock);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ctx)ctx.resume().then(updateSound).catch(()=>{})});
const freq=m=>440*2**((m-69)/12);

// Eén klinkende noot. t = starttijd op de audioklok, vel = aanslagsterkte 0..1
function voice(m,t,vel=1,gn=1){
  const f=freq(m),out=ctx.createGain(),filt=ctx.createBiquadFilter(),amp=ctx.createGain();
  amp.gain.value=(.35+.65*vel)*gn;out.connect(amp);amp.connect(master);
  filt.type='lowpass';filt.Q.value=.7;filt.connect(out);
  const oscs=[];
  const add=(type,mult,amp,detune=0)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.value=f*mult;o.detune.value=detune;g.gain.value=amp;o.connect(g);g.connect(filt);o.start(t);oscs.push(o)};
  if(snd==='piano'){
    add('triangle',1,.55);add('sine',2,.22,2);add('sine',3,.09,-3);add('sine',4,.04);
    const decay=Math.max(1.2,4.5-(m-48)*.06);
    filt.frequency.setValueAtTime(Math.min(f*9,12000),t);filt.frequency.exponentialRampToValueAtTime(Math.max(f*2,300),t+decay*.6);
    out.gain.setValueAtTime(0,t);out.gain.linearRampToValueAtTime(.5,t+.006);out.gain.exponentialRampToValueAtTime(.18,t+.25);out.gain.exponentialRampToValueAtTime(.0008,t+decay);
  }else if(snd==='orgel'){
    add('sine',1,.4);add('sine',2,.28);add('sine',3,.14);add('sine',4,.1);add('sine',.5,.18);
    filt.frequency.value=6000;out.gain.setValueAtTime(0,t);out.gain.linearRampToValueAtTime(.32,t+.03);
  }else{
    add('sawtooth',1,.28,-7);add('sawtooth',1,.28,7);add('square',.5,.12);
    filt.Q.value=4;filt.frequency.setValueAtTime(f*1.5,t);filt.frequency.exponentialRampToValueAtTime(Math.min(f*6,9000),t+.08);filt.frequency.exponentialRampToValueAtTime(f*2.5,t+.6);
    out.gain.setValueAtTime(0,t);out.gain.linearRampToValueAtTime(.3,t+.02);out.gain.setTargetAtTime(.22,t+.05,.2);
  }
  return {out,oscs};
}
// ---------- Blaasinstrumenten (zelf opgebouwd uit boventonen, geen samples) ----------
// h = sterkte van de boventonen, att = aanzet, cut = filter (× grondtoon), brass = koperen 'blaas'-aanzet
const WINDS={
  fluit:   {name:'Fluit',    h:[1,.12,.05,.02],                          att:.07,cut:6,  breath:.05, vib:5,  vibd:.004,rel:.12,gain:.55},
  hobo:    {name:'Hobo',     h:[1,.9,.75,.6,.45,.35,.25,.18,.12,.08],    att:.03,cut:10, breath:.012,vib:5.5,vibd:.003,rel:.08,gain:.30},
  klarinet:{name:'Klarinet', h:[1,.03,.55,.03,.35,.02,.22,.02,.12],      att:.04,cut:7,  breath:.02, vib:0,  vibd:0,   rel:.08,gain:.42},
  trompet: {name:'Trompet',  h:[1,.9,.8,.7,.6,.5,.4,.3,.2,.15],          att:.03,cut:3.2,brass:true, vib:5,  vibd:.002,rel:.10,gain:.26},
  hoorn:   {name:'Hoorn',    h:[1,.6,.35,.2,.1,.05],                     att:.08,cut:3.5,breath:0,   vib:4.5,vibd:.002,rel:.15,gain:.48},
  trombone:{name:'Trombone', h:[1,.8,.65,.5,.4,.3,.22,.15,.1],           att:.05,cut:2.2,brass:true, vib:4.5,vibd:.002,rel:.12,gain:.32},
  fagot:   {name:'Fagot',    h:[.6,1,.7,.5,.4,.3,.2,.12],                att:.04,cut:6,  breath:.012,vib:4.5,vibd:.002,rel:.10,gain:.40},
  tuba:    {name:'Tuba',     h:[1,.7,.45,.25,.12,.06],                   att:.07,cut:2.6,brass:true, vib:0,  vibd:0,   rel:.14,gain:.50}
};
const waves={};let noiseBuf=null;
function waveOf(id){
  if(!waves[id]){const h=WINDS[id].h,re=new Float32Array(h.length+1),im=new Float32Array(h.length+1);h.forEach((a,i)=>im[i+1]=a);waves[id]=ctx.createPeriodicWave(re,im)}
  return waves[id];
}
function noise(){
  if(!noiseBuf){noiseBuf=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
  return noiseBuf;
}
function windVoice(m,t,vel,id,gn=1){
  const w=WINDS[id],f=freq(m),out=ctx.createGain(),amp=ctx.createGain(),filt=ctx.createBiquadFilter();
  amp.gain.value=(.4+.6*vel)*w.gain*gn;out.connect(amp);amp.connect(master);
  filt.type='lowpass';filt.Q.value=.5;filt.connect(out);
  const o=ctx.createOscillator();o.setPeriodicWave(waveOf(id));o.frequency.value=f;o.connect(filt);o.start(t);
  const oscs=[o];
  if(w.vib){ // vibrato dat pas na de aanzet begint
    const lfo=ctx.createOscillator(),lg=ctx.createGain();lfo.frequency.value=w.vib;
    lg.gain.setValueAtTime(0,t);lg.gain.setValueAtTime(0,t+.18);lg.gain.linearRampToValueAtTime(f*w.vibd,t+.5);
    lfo.connect(lg);lg.connect(o.frequency);lfo.start(t);oscs.push(lfo);
  }
  const cut=Math.min(f*w.cut,14000);
  if(w.brass){filt.frequency.setValueAtTime(f*1.1,t);filt.frequency.linearRampToValueAtTime(Math.min(cut*1.8,14000),t+w.att*1.5);filt.frequency.setTargetAtTime(cut,t+w.att*1.5,.15)}
  else filt.frequency.value=cut;
  if(w.breath){ // lucht/adem
    const n=ctx.createBufferSource(),bp=ctx.createBiquadFilter(),ng=ctx.createGain();
    n.buffer=noise();n.loop=true;bp.type='bandpass';bp.frequency.value=Math.min(f*2,9000);bp.Q.value=1.2;
    ng.gain.setValueAtTime(w.breath*3,t);ng.gain.setTargetAtTime(w.breath,t+w.att,.08);
    n.connect(bp);bp.connect(ng);ng.connect(out);n.start(t,Math.random()*.5);oscs.push(n);
  }
  out.gain.setValueAtTime(0,t);out.gain.linearRampToValueAtTime(1,t+w.att);out.gain.setTargetAtTime(.85,t+w.att,.25);
  return{out,oscs,rel:w.rel};
}
// ---------- Koorstemmen (formant-synthese: stembandtoon door 'mondfilters') ----------
// Klinkers: formanten (Hz) voor een vrouwen- [0] en mannenstem [1]; daartussen wordt gemengd op toonhoogte.
// a = sterkte per formant. 'a' en 'u' zijn dezelfde als de oorspronkelijke 'aa' en 'oe'.
const VOW={
  a:{f:[[800,1150,2900,3900],[650,1080,2650,3500]],a:[1,.5,.25,.12]},
  e:{f:[[560,2150,2900,3900],[500,1750,2500,3500]],a:[1,.42,.25,.1]},
  i:{f:[[320,2600,3200,4000],[280,2250,2950,3600]],a:[1,.3,.28,.1]},
  o:{f:[[480,860,2800,3800],[440,800,2500,3400]],a:[1,.4,.12,.06]},
  u:{f:[[350,700,2700,3800],[300,640,2400,3300]],a:[1,.32,.12,.06]},
  y:{f:[[320,1850,2600,3800],[280,1700,2350,3400]],a:[1,.32,.2,.08]},  // ü (Fins y)
  ä:{f:[[820,1900,2850,3900],[660,1700,2450,3500]],a:[1,.45,.25,.1]},
  ö:{f:[[460,1550,2650,3800],[420,1400,2400,3400]],a:[1,.38,.18,.08]},
  ə:{f:[[520,1400,2700,3800],[480,1300,2500,3400]],a:[1,.4,.2,.08]}
};
const CHOIR={
  'koor-tekst':{name:'Koor (tekst)',text:true},
  'koor-aa':{name:'Koor (aa)',v:'a'},
  'koor-oe':{name:'Koor (oe)',v:'u'}
};
// Medeklinkers. k: soort; d: duur (s); f: formanten (voor stemhebbende); amp: stemvolume; nf/nq/na: ruisfilter en -sterkte
const CONS={
  m:{k:'nas',d:.07,f:[250,1100,2400,3400],amp:.4}, n:{k:'nas',d:.06,f:[250,1650,2600,3500],amp:.4}, ŋ:{k:'nas',d:.06,f:[250,2000,2700,3500],amp:.38},
  l:{k:'liq',d:.055,f:[360,1300,2700,3600],amp:.6}, r:{k:'r',d:.07,f:[480,1300,2400,3400],amp:.6},
  j:{k:'liq',d:.045,f:[300,2300,3000,3800],amp:.55}, v:{k:'liq',d:.05,f:[300,950,2300,3400],amp:.45,nf:3500,nq:.6,na:.015},
  w:{k:'liq',d:.045,f:[300,750,2300,3400],amp:.5},
  b:{k:'vplo',d:.045,nf:800,nq:1,na:.06}, d:{k:'vplo',d:.04,nf:2800,nq:1,na:.06}, g:{k:'vplo',d:.045,nf:1800,nq:1.4,na:.06},
  p:{k:'plo',d:.06,nf:900,nq:1,na:.12}, t:{k:'plo',d:.055,nf:3200,nq:1,na:.11}, k:{k:'plo',d:.065,nf:1900,nq:1.5,na:.13},
  s:{k:'fri',d:.07,nf:5200,nq:2.2,na:.075}, z:{k:'fri',d:.07,nf:5000,nq:2.2,na:.05,amp:.35},
  ʃ:{k:'fri',d:.08,nf:2800,nq:2,na:.09}, ʒ:{k:'fri',d:.07,nf:2600,nq:2,na:.06,amp:.35},
  f:{k:'fri',d:.07,nf:4000,nq:.6,na:.05}, x:{k:'fri',d:.07,nf:1500,nq:1.4,na:.08},
  h:{k:'h',d:.06,na:.1}
};
// Lettergreep → { on:[medeklinkers], v:[klinkers], co:[medeklinkers] }  (algemene, Latijns geschreven uitspraak)
const VMAP={a:'a',á:'a',à:'a',â:'a',e:'e',é:'e',è:'e',ê:'e',ë:'e',i:'i',í:'i',ì:'i',î:'i',ï:'i',o:'o',ó:'o',ò:'o',ô:'o',å:'o',
  u:'u',ú:'u',ù:'u',û:'u',y:'y',ü:'y',ä:'ä',æ:'ä',ö:'ö',ø:'ö',õ:'ö',ă:'ə',â:'ə',ı:'ə'};
function parseSyl(raw){
  let s=String(raw).toLowerCase().normalize('NFC').replace(/[^\p{L}]/gu,'');
  s=s.replace(/sch|sh|š|ş|ș|ch(?=[eiéèy])|ć|č/g,'ʃ').replace(/ž|zh/g,'ʒ').replace(/ch|kh|h(?=$)/g,'x')
     .replace(/ng/g,'ŋ').replace(/ph/g,'f').replace(/th/g,'t').replace(/qu/g,'kw').replace(/q/g,'k').replace(/c(?=[eiy])/g,'s').replace(/c/g,'k')
     .replace(/x(?=[aeiouyäö])/g,'ks').replace(/ts|tz|ț/g,'ts').replace(/dž|dz/g,'dʒ');
  const isV=ch=>VMAP[ch]!=null;
  const chars=[...s],out={on:[],v:[],co:[]};let i=0;
  while(i<chars.length&&!isV(chars[i])){out.on.push(chars[i]);i++}
  while(i<chars.length&&isV(chars[i])){const v=VMAP[chars[i]];if(out.v[out.v.length-1]!==v)out.v.push(v);i++}
  while(i<chars.length){if(!isV(chars[i]))out.co.push(chars[i]);i++}
  // 'y' en 'j' vóór een klinker zijn glijklanken
  if(!out.v.length&&out.on.length){const last=out.on[out.on.length-1];if(last==='j'||last==='w'){out.on.pop();out.v.push(last==='j'?'i':'u')}}
  if(out.v.length>2)out.v=[out.v[0],out.v[out.v.length-1]];
  if(!out.v.length)out.v=['ə'];
  out.on=out.on.filter(c=>CONS[c]);out.co=out.co.filter(c=>CONS[c]);
  return out;
}
// Bij het laden: elke noot krijgt zijn klanken. Noten zonder lettergreep (melisma) houden de klinker van de vorige vast.
function prepareLyrics(song){
  for(const t of song.tracks){
    t.hasLyr=t.notes.some(n=>n.lyr!=null&&n.lyr.trim());
    if(!t.hasLyr)continue;
    let last=null,lastEnd=-9;
    for(const n of t.notes){
      if(n.lyr!=null&&n.lyr.trim()){const p=parseSyl(n.lyr);n.sy=p;last=p.v[p.v.length-1]}
      else if(last&&n.time-lastEnd<1.5)n.sy={on:[],v:[last],co:[],cont:true};
      lastEnd=Math.max(lastEnd,n.time+n.dur);
    }
  }
}
function choirVoice(m,t,vel,id,gn=1,dur=1,sy=null){
  const c=CHOIR[id],f=freq(m),out=ctx.createGain(),amp=ctx.createGain();
  amp.gain.value=(.45+.55*vel)*gn*(c.text?1.45:2.1);
  const mix=Math.max(0,Math.min(1,(m-50)/14)); // 0 = mannenstem, 1 = vrouwenstem
  const fm=fs=>fs[1].map((x,i)=>x+(fs[0][i]-x)*mix);
  if(!c.text||!sy)sy={on:[],v:[c.v||'a'],co:[]};
  const now=ctx.currentTime;
  // medeklinkers vooraan: grotendeels vóór de tel, zoals zangers doen
  const onD0=sy.on.reduce((a,k)=>a+CONS[k].d,0),scale=onD0>0?Math.min(1,Math.min(.16,dur*.4)/onD0):1;
  const onD=onD0*scale,ts=Math.max(now,t-onD*.6),tv=ts+onD;
  const src=ctx.createGain();src.gain.value=.5;
  const vg=ctx.createGain(); // stemvolume (stil bij stemloze medeklinkers)
  const oscs=[];
  [-9,0,8].forEach((cents,k)=>{
    const o=ctx.createOscillator();o.type='sawtooth';o.frequency.value=f;o.detune.value=cents+(Math.random()*4-2);
    const lfo=ctx.createOscillator(),lg=ctx.createGain();lfo.frequency.value=5+k*.35+Math.random()*.3;
    lg.gain.setValueAtTime(0,tv);lg.gain.setValueAtTime(0,tv+.2);lg.gain.linearRampToValueAtTime(f*.006,tv+.6);
    lfo.connect(lg);lg.connect(o.frequency);o.connect(vg);o.start(ts);lfo.start(ts+Math.random()*.1);oscs.push(o,lfo);
  });
  vg.connect(src);
  // adem door de mondfilters
  const br=ctx.createBufferSource(),bg=ctx.createGain();br.buffer=noise();br.loop=true;
  bg.gain.setValueAtTime(.06,tv);bg.gain.setTargetAtTime(.02,tv+.1,.1);br.connect(bg);bg.connect(src);br.start(ts,Math.random()*.5);oscs.push(br);
  // mondfilters (formanten), in te stellen per klank
  const V0=VOW[sy.v[0]]||VOW.a,F0=fm(V0.f),bps=[],fgs=[];
  F0.forEach((F,i)=>{
    const bp=ctx.createBiquadFilter(),g=ctx.createGain();
    bp.type='bandpass';bp.frequency.value=F;bp.Q.value=F/(60+i*40);g.gain.value=V0.a[i]*(i?1:1.4);
    src.connect(bp);bp.connect(g);g.connect(out);bps.push(bp);fgs.push(g);
  });
  const setF=(fs,at,tc)=>fs.forEach((F,i)=>tc?bps[i].frequency.setTargetAtTime(F,at,tc):bps[i].frequency.setValueAtTime(F,at));
  const setA=(as,at,tc)=>as.forEach((A,i)=>{const v=A*(i?1:1.4);tc?fgs[i].gain.setTargetAtTime(v,at,tc):fgs[i].gain.setValueAtTime(v,at)});
  // ruis voor s, f, h en plofklanken (buiten de mondfilters om)
  let ns=null,ng=null,nf=null;
  const needN=[...sy.on,...sy.co].some(k=>CONS[k].na);
  if(needN){
    ns=ctx.createBufferSource();ns.buffer=noise();ns.loop=true;ng=ctx.createGain();ng.gain.value=0;nf=ctx.createBiquadFilter();nf.type='bandpass';
    const nlp=ctx.createBiquadFilter();nlp.type='lowpass';nlp.frequency.value=6500;nlp.Q.value=.5; // geen schelle hoogte
    ns.connect(nf);nf.connect(nlp);nlp.connect(ng);ng.connect(out);ns.start(ts,Math.random()*.5);oscs.push(ns);
  }
  const noiseAt=(C,a,b,vowF2)=>{ // ruis van a tot b
    nf.frequency.setValueAtTime(C.k==='h'?vowF2:C.nf,a);nf.Q.setValueAtTime(C.k==='h'?2:C.nq,a);
    ng.gain.setValueAtTime(0,a);ng.gain.linearRampToValueAtTime(C.na,a+Math.min(.02,(b-a)/2));
    ng.gain.setValueAtTime(C.na,Math.max(a+.01,b-.015));ng.gain.linearRampToValueAtTime(0,b);
  };
  const burst=(C,at)=>{nf.frequency.setValueAtTime(C.nf,at);nf.Q.setValueAtTime(C.nq,at);ng.gain.setValueAtTime(C.na,at);ng.gain.setTargetAtTime(0,at+.004,.012)};
  // één medeklinker van a tot b
  const cons=(k,a,b,vF2)=>{
    const C=CONS[k];
    if(C.k==='nas'||C.k==='liq'||C.k==='r'){
      vg.gain.setValueAtTime(C.amp,a);setF(fm([C.f,C.f]),a);setA([1,.3,.15,.06],a);
      if(C.k==='r'){for(let x=a;x<b-.02;x+=.036){vg.gain.setValueAtTime(C.amp*.3,x+.018);vg.gain.setValueAtTime(C.amp,x+.036)}}
      if(C.na)noiseAt(C,a,b,vF2);
    }else if(C.k==='plo'){vg.gain.setValueAtTime(0,a);burst(C,Math.max(a,b-.02))}
    else if(C.k==='vplo'){vg.gain.setValueAtTime(.18,a);setF([250,900,2400,3400],a);burst(C,Math.max(a,b-.015))}
    else{ // fri, h
      vg.gain.setValueAtTime(C.amp||0,a);if(C.amp)setF([250,1500,2500,3400],a);noiseAt(C,a,b,vF2);
    }
  };
  const vF=v=>fm((VOW[v]||VOW.a).f);
  vg.gain.setValueAtTime(sy.on.length?0:1,ts);
  let x=ts;for(const k of sy.on){const d=CONS[k].d*scale;cons(k,x,x+d,vF(sy.v[0])[1]);x+=d}
  // klinker(s)
  setF(vF(sy.v[0]),tv,sy.on.length?.025:0);setA((VOW[sy.v[0]]||VOW.a).a,tv,sy.on.length?.02:0);
  vg.gain.setTargetAtTime(1,tv,sy.cont?.005:.015);
  const end=t+dur,coD0=sy.co.reduce((a,k)=>a+CONS[k].d,0),coD=Math.min(coD0*1.2,dur*.3),coStart=Math.max(tv+.06,end-coD);
  if(sy.v.length>1){const tb=tv+(coStart-tv)*.55;setF(vF(sy.v[1]),tb,.05);setA((VOW[sy.v[1]]||VOW.a).a,tb,.05)}
  // medeklinkers achteraan, net vóór het einde van de noot
  if(sy.co.length&&coStart<end){
    let y=coStart;const sc=(end-coStart)/Math.max(coD0,.001);
    for(const k of sy.co){const d=CONS[k].d*sc,C=CONS[k];
      if(C.k==='plo'||C.k==='vplo'){vg.gain.setTargetAtTime(0,y,.01)} // sluiting, de plof volgt in de volgende lettergreep
      else cons(k,y,y+d,vF(sy.v[sy.v.length-1])[1]);
      y+=d}
  }
  // Envelope als een zanger: zachte inzet, even aanzwellen, dan rustig dragen; dof → helder bij de inzet
  const att=(c.text?.05:.09)+(c.text?.08:.14)*(1-vel);
  out.gain.setValueAtTime(0,ts);out.gain.setTargetAtTime(1,ts,(sy.on.length?.012:att/3));out.gain.setTargetAtTime(.82,tv+att*1.6,.45);
  const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.Q.value=.4;
  out.connect(lp);lp.connect(amp);amp.connect(master);
  lp.frequency.setValueAtTime(Math.min(f*2.5,2500),ts);lp.frequency.setTargetAtTime(c.text?8000:6500,tv+.02,att/2);
  return{out,oscs,rel:.7};
}
// Welk blaasinstrument past bij deze stem? Eerst op naam, anders op toonhoogte.
function suggestWind(t){
  const n=t.name.toLowerCase().trim(),avg=(t.min+t.max)/2;
  if(/solo/.test(n))return'trompet';
  if(/^s(\b|opr)|sopr/.test(n))return'fluit';
  if(/^m(\b|ezz)|mezzo/.test(n))return'hobo';
  if(/^a(\b|lt)|\balt/.test(n))return'klarinet';
  if(/^t(\b|en)|tenor/.test(n))return'hoorn';
  if(/bari/.test(n))return'trombone';
  if(/^b(\b|as)|\bbas|mann|heren/.test(n))return avg<45?'tuba':'fagot';
  return avg>=67?'fluit':avg>=62?'klarinet':avg>=55?'hoorn':avg>=48?'trombone':'fagot';
}
const relTime=()=>snd==='piano'?.35:snd==='orgel'?.08:.25;
// Laat een noot los op tijdstip t (mag in de toekomst liggen)
function release(v,t,rel){
  const g=v.out.gain;
  if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(t);
  else{g.cancelScheduledValues(t);if(t<=ctx.currentTime+.005)g.setValueAtTime(Math.max(g.value,.0001),t)}
  g.setTargetAtTime(0,t,rel/4);
  v.oscs.forEach(o=>{try{o.stop(t+rel*1.5+.05)}catch(e){}});
}
function start(m){
  if(!audio())return;stop(m,true);
  voices.set(m,voice(m,ctx.currentTime,1));
}
function stop(m,now){
  const v=voices.get(m);if(!v||!ctx)return;voices.delete(m);
  release(v,ctx.currentTime,now?.02:relTime());
}

function noteOn(m){
  if(held.has(m))return;held.add(m);start(m);mark(m,true);
  const n=NAMES[m%12];nowEl.textContent=n+(Math.floor(m/12)-1)+(NL[n]?' · '+NL[n]:'');
}
function noteOff(m){
  if(!held.has(m))return;held.delete(m);mark(m,false);
  if(!sustain)stop(m);
}
function mark(m,on){const el=keysEl.querySelector('[data-m="'+m+'"]');if(el)el.classList.toggle('on',on)}

function whiteCount(){const w=keysEl.clientWidth||window.innerWidth;return Math.max(8,Math.min(22,Math.floor(w/46)))}
// Witte toetsen tellen: wIdx(60) = 35 (C4); wMidi doet het omgekeerde
const WPC=[0,2,4,5,7,9,11],WLET=[0,0,1,1,2,3,3,4,4,5,5,6];
const wIdx=m=>Math.floor(m/12)*7+WLET[m%12],wMidi=d=>Math.floor(d/7)*12+WPC[((d%7)+7)%7];
let view=null; // {start,n}: door de MIDI-speler gekozen uitsnede (start = index eerste witte toets)
function render(anim){
  for(const m of [...held])noteOff(m);
  const old=keysEl.dataset.sw?+keysEl.dataset.sw:null;
  const startD=view?view.start:wIdx(12*(base+1)),n=view?view.n:whiteCount(),startM=wMidi(startD);
  const whites=[];for(let i=0;i<n;i++)whites.push(wMidi(startD+i));
  const kw=(keysEl.clientWidth||window.innerWidth)/n,narrow=kw<30;
  keysEl.style.setProperty('--kw',kw.toFixed(1)+'px'); // hoogte volgt de toetsbreedte (zie style.css)
  keysEl.classList.toggle('narrow',narrow);
  const ww=100/n;let ki=0;const kmap={};
  for(let x=startM;x<=whites[whites.length-1]&&ki<KEYMAP.length;x++){kmap[x]=KEYMAP[ki++]}
  let html='';
  whites.forEach((w,i)=>{
    const n2=NAMES[w%12];
    html+='<div class="w" data-m="'+w+'"><span class="lab">'+(showLbl&&(!narrow||n2==='C')?n2+(n2==='C'?(Math.floor(w/12)-1):''):'')+(kmap[w]?'<kbd>'+kmap[w].toUpperCase()+'</kbd>':'')+'</span></div>';
    const b=w+1;
    if(i<whites.length-1&&[1,3,6,8,10].includes(b%12)){
      html+='<div class="b" data-m="'+b+'" style="left:calc('+(ww*(i+1))+'% - '+(ww*.3)+'%);width:'+(ww*.6)+'%"><span class="lab">'+(kmap[b]?'<kbd>'+kmap[b].toUpperCase()+'</kbd>':'')+'</span></div>';
    }
  });
  keysEl.innerHTML=html;keysEl.dataset.start=startM;keysEl.dataset.sw=startD;keysEl.kmap=kmap;
  const nm=m=>NAMES[m%12]+(Math.floor(m/12)-1);octEl.textContent=nm(startM)+'–'+nm(whites[whites.length-1]);repaintAll();
  // zacht meeschuiven
  if(anim&&old!=null&&old!==startD&&keysEl.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const dx=Math.max(-1,Math.min(1,(startD-old)/n))*keysEl.clientWidth*.5;
    keysEl.animate([{transform:'translateX('+dx+'px)',opacity:.55},{transform:'none',opacity:1}],{duration:380,easing:'cubic-bezier(.2,.7,.2,1)'});
  }
}

// Aanraking en muis, met glijden over toetsen
function keyAt(x,y){const el=document.elementFromPoint(x,y);const k=el&&el.closest('[data-m]');return k&&keysEl.contains(k)?+k.dataset.m:null}
keysEl.addEventListener('pointerdown',e=>{e.preventDefault();const m=keyAt(e.clientX,e.clientY);pointers.set(e.pointerId,m);if(m!=null)noteOn(m);try{keysEl.setPointerCapture(e.pointerId)}catch(_){}});
keysEl.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId))return;const m=keyAt(e.clientX,e.clientY),old=pointers.get(e.pointerId);
  if(m!==old){if(old!=null&&![...pointers.entries()].some(([id,v])=>id!==e.pointerId&&v===old))noteOff(old);pointers.set(e.pointerId,m);if(m!=null)noteOn(m)}
});
const up=e=>{const m=pointers.get(e.pointerId);pointers.delete(e.pointerId);if(m!=null&&![...pointers.values()].includes(m))noteOff(m)};
keysEl.addEventListener('pointerup',up);keysEl.addEventListener('pointercancel',up);
keysEl.addEventListener('contextmenu',e=>e.preventDefault());

// Toetsenbord
const down=new Map();
window.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.target.tagName==='INPUT')return;
  const k=e.key.toLowerCase();
  if(k===' '){e.preventDefault();if(!e.repeat)setSus(!sustain);return}
  if(k==='z'){shift(-1);return}if(k==='x'){shift(1);return}
  if(e.repeat||down.has(k))return;
  const km=keysEl.kmap||{};const m=Object.keys(km).find(x=>km[x]===k);
  if(m!=null){e.preventDefault();down.set(k,+m);noteOn(+m)}
});
window.addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(down.has(k)){noteOff(down.get(k));down.delete(k)}});
window.addEventListener('blur',()=>{for(const m of [...held])noteOff(m);down.clear()});

function shift(d){if(P.playing&&follow)setFollow(false);if(view){base=Math.max(1,Math.min(6,Math.floor(wMidi(view.start)/12)-1));view=null}const nb=Math.max(1,Math.min(6,base+d));base=nb;render(true);save()}
function setSus(v){sustain=v;document.getElementById('sus').setAttribute('aria-pressed',v);if(!v&&ctx)for(const m of [...voices.keys()])if(!held.has(m))stop(m)}
function save(){try{localStorage.setItem('piano',JSON.stringify({base,snd,vol,showLbl}))}catch(e){}}

document.getElementById('down').onclick=()=>shift(-1);
document.getElementById('up').onclick=()=>shift(1);
document.getElementById('sus').onclick=()=>setSus(!sustain);
document.getElementById('lbl').onclick=e=>{showLbl=!showLbl;e.currentTarget.setAttribute('aria-pressed',showLbl);render();save()};
document.getElementById('vol').oninput=e=>{vol=e.target.value/100;if(master)master.gain.setTargetAtTime(vol,ctx.currentTime,.02);save()};
document.querySelectorAll('[data-snd]').forEach(b=>b.onclick=()=>{snd=b.dataset.snd;document.querySelectorAll('[data-snd]').forEach(x=>x.setAttribute('aria-pressed',x===b));save()});

try{const s=JSON.parse(localStorage.getItem('piano')||'{}');
  if(s.base)base=s.base;if(s.snd)snd=s.snd;if(typeof s.vol==='number')vol=s.vol;if(typeof s.showLbl==='boolean')showLbl=s.showLbl;
  document.getElementById('vol').value=Math.round(vol*100);document.getElementById('lbl').setAttribute('aria-pressed',showLbl);
  document.querySelectorAll('[data-snd]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.snd===snd));
}catch(e){}

// Metronoom: klikken worden vooruit ingepland op de audioklok, zodat het tempo strak blijft
let bpm=100,beats=4,mvol=.6,mOn=false,mTimer=null,nextT=0,beatI=0,mGain=null;const taps=[];
const tempoEl=document.getElementById('tempo'),tempoV=document.getElementById('tempov'),tempoP=document.getElementById('tempop'),dotsEl=document.getElementById('dots'),mplay=document.getElementById('mplay');
function drawDots(){dotsEl.innerHTML=Array.from({length:beats},(_,i)=>'<i class="'+(i===0?'a':'')+'"></i>').join('')}
function setBpm(v){bpm=Math.max(20,Math.min(300,Math.round(v)));updateTempoUI();saveM()}
// Eén tempo-regeling: met een lied is het een percentage van het lied-tempo, zonder lied de metronoom in BPM
const songMode=()=>!!(P.song&&P.song.bpm);
function updateTempoUI(){
  tempoV.textContent=bpm;
  if(songMode()){tempoEl.min=50;tempoEl.max=150;tempoEl.step=5;tempoEl.value=Math.round(P.rate*100);tempoP.hidden=false;tempoP.textContent=Math.round(P.rate*100)+'%';tempoEl.setAttribute('aria-label','Tempo van het lied in procenten')}
  else{tempoEl.min=40;tempoEl.max=240;tempoEl.step=1;tempoEl.value=bpm;tempoP.hidden=true;tempoEl.setAttribute('aria-label','Tempo van de metronoom in BPM')}
}
function setRate(r){
  r=Math.max(.5,Math.min(1.5,Math.round(r*20)/20));
  if(P.playing){P.anchorPos=songPos();P.anchorCtx=ctx.currentTime}
  P.rate=r;setBpm(curSongBpm()*r);
}
function curSongBpm(){const tl=P.song.tempos;let cur=P.song.bpm;if(tl)for(const x of tl){if(x.t<=songPos())cur=x.bpm;else break}return cur}
function click(t,i){
  const acc=i===0,o=ctx.createOscillator(),g=ctx.createGain();
  o.type='sine';o.frequency.value=acc?1760:1100;o.connect(g);g.connect(mGain);
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(acc?1:.6,t+.002);g.gain.exponentialRampToValueAtTime(.0001,t+.06);
  o.start(t);o.stop(t+.08);
  setTimeout(()=>{if(!mOn)return;const j=i%dotsEl.children.length;[...dotsEl.children].forEach((d,k)=>d.classList.toggle('on',k===j))},Math.max(0,(t-ctx.currentTime)*1000));
}
function sched(){
  if(midiDrivesMetro()){nextT=ctx.currentTime+.05;beatI=0;return} // de MIDI-speler tikt nu de tellen
  while(nextT<ctx.currentTime+.12){click(nextT,beatI%beats);nextT+=60/bpm;beatI++}
}
function ensureMGain(){if(!mGain){mGain=ctx.createGain();mGain.connect(comp)}mGain.gain.value=mvol*.5}
const midiDrivesMetro=()=>typeof P!=='undefined'&&P.playing&&P.song&&P.song.beats&&P.song.beats.length>0;
// Metronoom volgt het lied: tempo en maatsoort uit de MIDI
function metroFromSong(song){
  if(!song||!song.bpm)return;
  setBpm(song.bpm*P.rate);
  const n=song.timeSig?song.timeSig.num:4,b=[2,3,4,6].includes(n)?n:4;
  beats=b;beatI=0;document.querySelectorAll('[data-beats]').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.beats===b));drawDots();saveM();
}
function setMetro(on){
  if(on){unlock();if(!ctx)return;
    ensureMGain();
    mOn=true;beatI=0;nextT=ctx.currentTime+.08;sched();mTimer=setInterval(sched,25);
  }else{mOn=false;clearInterval(mTimer);[...dotsEl.children].forEach(d=>d.classList.remove('on'))}
  mplay.setAttribute('aria-pressed',mOn);
}
function saveM(){try{localStorage.setItem('piano-metro',JSON.stringify({bpm,beats,mvol}))}catch(e){}}
mplay.onclick=()=>setMetro(!mOn);
tempoEl.oninput=e=>songMode()?setRate(+e.target.value/100):setBpm(+e.target.value);
document.getElementById('bdown').onclick=()=>songMode()?setRate(P.rate-.05):setBpm(bpm-1);
document.getElementById('bup').onclick=()=>songMode()?setRate(P.rate+.05):setBpm(bpm+1);
document.getElementById('mvol').oninput=e=>{mvol=e.target.value/100;if(mGain)mGain.gain.setTargetAtTime(mvol*.5,ctx.currentTime,.02);saveM()};
document.getElementById('tap').onclick=()=>{
  const now=performance.now();if(taps.length&&now-taps[taps.length-1]>2000)taps.length=0;
  taps.push(now);if(taps.length>5)taps.shift();
  if(taps.length>1){const d=(taps[taps.length-1]-taps[0])/(taps.length-1);songMode()?setRate(60000/d/curSongBpm()):setBpm(60000/d)}
};
document.querySelectorAll('[data-beats]').forEach(b=>b.onclick=()=>{
  beats=+b.dataset.beats;beatI=0;document.querySelectorAll('[data-beats]').forEach(x=>x.setAttribute('aria-pressed',x===b));drawDots();saveM()});
window.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='m'&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&e.target.tagName!=='INPUT')setMetro(!mOn)});
try{const s=JSON.parse(localStorage.getItem('piano-metro')||'{}');
  if(s.bpm)bpm=s.bpm;if(s.beats)beats=s.beats;if(typeof s.mvol==='number')mvol=s.mvol;
  document.getElementById('mvol').value=Math.round(mvol*100);
  document.querySelectorAll('[data-beats]').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.beats===beats));
}catch(e){}

// ---------- MIDI-speler ----------
const COLORS=['#c2410c','#1d4ed8','#15803d','#a21caf','#b45309','#0e7490','#be123c','#4d7c0f','#7c3aed','#0f766e'];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nn=m=>NAMES[m%12]+(Math.floor(m/12)-1);
const mmss=s=>{s=Math.max(0,s);return Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')};
const P={song:null,events:[],idx:0,playing:false,anchorCtx:0,anchorPos:0,rate:1,active:new Set(),timers:new Set(),state:[],mine:-1,vMine:1,vOther:1,timer:null,dragging:false,inst:[],kind:'klavier',bIdx:0};
const lit=new Map(); // midi -> {n, color}
const el={name:document.getElementById('songName'),info:document.getElementById('songInfo'),play:document.getElementById('pplay'),stop:document.getElementById('pstop'),
  time:document.getElementById('ptime'),seek:document.getElementById('seek'),mine:document.getElementById('mine'),voices:document.getElementById('voices'),empty:document.getElementById('empty'),layout:document.getElementById('layout'),
  tracks:document.getElementById('tracks'),file:document.getElementById('file')};

function paint(m){
  const k=keysEl.querySelector('[data-m="'+m+'"]');if(!k)return;
  const l=lit.get(m);
  if(l&&l.n>0){k.classList.add('midi');k.style.setProperty('--hl',l.color)}else{k.classList.remove('midi');k.style.removeProperty('--hl')}
}
function repaintAll(){for(const m of lit.keys())paint(m)}
function later(fn,ms){const id=setTimeout(()=>{P.timers.delete(id);fn()},Math.max(0,ms));P.timers.add(id)}
function light(m,t,d,color){
  const ms=(t-ctx.currentTime)*1000;
  later(()=>{const l=lit.get(m)||{n:0};l.n++;l.color=color;lit.set(m,l);paint(m)},ms);
  later(()=>{const l=lit.get(m);if(l){l.n--;if(l.n<=0)lit.delete(m)}paint(m)},ms+d*1000-15);
}
function clearLights(){for(const id of P.timers)clearTimeout(id);P.timers.clear();const ms=[...lit.keys()];lit.clear();ms.forEach(paint)}

// Hoe luid klinkt stem ti? (0 = niet)
function trackGain(ti){
  const st=P.state[ti]||'aan',g=st==='uit'?0:st==='zacht'?.3:1;
  if(P.mine<0)return g;
  const v=ti===P.mine?P.vMine:P.vOther;   // schuif 0..1, gehoor-vriendelijk opgeschaald
  return g*Math.pow(v,1.7)*(ti===P.mine?1.3:1);
}
const audible=ti=>trackGain(ti)>0;
const songPos=()=>P.playing?P.anchorPos+(ctx.currentTime-P.anchorCtx)*P.rate:P.anchorPos;

function tick(){
  const pos=songPos(),ahead=pos+.2*P.rate,ev=P.events;
  while(P.idx<ev.length&&ev[P.idx].time<ahead){
    const n=ev[P.idx++];
    const gn=trackGain(n.track);if(n.time<pos-.05||gn<=0)continue;
    const t=P.anchorCtx+(n.time-P.anchorPos)/P.rate,d=Math.max(.05,n.dur/P.rate);
    const inst=P.inst[n.track],v=CHOIR[inst]?choirVoice(n.midi,t,n.vel,inst,gn,d,n.sy):WINDS[inst]?windVoice(n.midi,t,n.vel,inst,gn):voice(n.midi,t,n.vel,gn);release(v,t+d,v.rel||relTime());
    P.active.add(v);later(()=>P.active.delete(v),(t+d-ctx.currentTime)*1000+1500);
    light(n.midi,t,d,COLORS[n.track%COLORS.length]);
  }
  // metronoom op de tellen van het lied
  const bt=P.song.beats||[];
  while(P.bIdx<bt.length&&bt[P.bIdx].t<ahead){
    const b=bt[P.bIdx++];if(!mOn||b.t<pos-.05)continue;
    ensureMGain();click(P.anchorCtx+(b.t-P.anchorPos)/P.rate,b.k);
  }
  // tempowissels in het lied tonen
  const tl=P.song.tempos;if(tl&&tl.length>1){let cur=tl[0].bpm;for(const x of tl){if(x.t<=pos)cur=x.bpm;else break}const shown=Math.round(cur*P.rate);if(shown!==bpm)setBpm(shown)}
  if(follow)followView(pos);
  showPos(pos);
  if(P.idx>=ev.length&&pos>P.song.duration+.4){pause();P.anchorPos=0;showPos(0)}
}
function showPos(pos){
  const dur=P.song?P.song.duration:0;
  el.time.textContent=mmss(Math.min(pos,dur))+' / '+mmss(dur);
  if(!P.dragging)el.seek.value=Math.min(pos,dur);
}
function firstIdx(pos){let i=0;while(i<P.events.length&&P.events[i].time<pos-.001)i++;return i}
function play(){
  if(!P.song||P.playing)return;unlock();if(!ctx)return;
  if(P.anchorPos>=P.song.duration)P.anchorPos=0;
  P.anchorCtx=ctx.currentTime+.06;P.idx=firstIdx(P.anchorPos);P.playing=true;
  const bt=P.song.beats||[];P.bIdx=0;while(P.bIdx<bt.length&&bt[P.bIdx].t<P.anchorPos-.001)P.bIdx++;
  if(follow)followView(P.anchorPos,true);
  tick();P.timer=setInterval(tick,25);cancelAnimationFrame(raf);raf=requestAnimationFrame(staffLoop);
  el.play.textContent='Pauze';el.play.setAttribute('aria-pressed','true');
}
function pause(keepView){
  if(!P.playing)return;
  P.anchorPos=Math.max(0,songPos());P.playing=false;clearInterval(P.timer);
  for(const v of P.active)release(v,ctx.currentTime,.03);P.active.clear();clearLights();cancelAnimationFrame(raf);drawStaff();
  el.play.textContent='Afspelen';el.play.setAttribute('aria-pressed','false');
  if(!keepView&&view){view=null;render(true)} // klavier is weer van jou
}
function seek(pos){const was=P.playing;pause(was);P.anchorPos=pos;showPos(pos);if(was)play();else drawStaff()}

function loadSong(song,title){
  pause();prepareLyrics(song);P.song=song;P.anchorPos=0;P.rate=1;
  P.state=song.tracks.map(t=>t.drums?'uit':'aan');
  P.events=[];song.tracks.forEach((t,ti)=>t.notes.forEach(n=>P.events.push({...n,track:ti})));
  P.events.sort((a,b)=>a.time-b.time);
  setKind(P.kind);
  el.name.textContent=title||song.name||'Naamloos';
  const pitched=song.tracks.filter(t=>!t.drums);
  const lo=Math.min(...pitched.map(t=>t.min)),hi=Math.max(...pitched.map(t=>t.max));
  el.info.textContent=(song.name&&song.name!==title?song.name+' · ':'')+song.tracks.length+(song.tracks.length===1?' stem':' stemmen')+' · '+mmss(song.duration)+(isFinite(lo)?' · bereik '+nn(lo)+'–'+nn(hi):'')+(song.split&&song.split.length?' · gesplitst: '+song.split.join('; '):'');
  el.seek.max=song.duration;el.seek.disabled=el.play.disabled=el.stop.disabled=false;
  P.maxDur=Math.max(...P.events.map(n=>n.dur),0);
  // Mijn stem: onthouden op naam, zodat 'S' bij elk lied weer gekozen wordt
  let pref='';try{pref=localStorage.getItem('piano-mine')||''}catch(e){}
  P.mine=pref?song.tracks.findIndex(t=>t.name===pref):-1;
  el.mine.innerHTML='<option value="-1">Geen</option>'+song.tracks.map((t,i)=>'<option value="'+i+'">'+esc(t.name)+'</option>').join('');
  el.mine.value=String(P.mine);updateModeUI();
  renderTracks();showPos(0);showStaff();metroFromSong(song);updateTempoUI();
}
// Zet het klavier zo dat het bereik lo–hi zo goed mogelijk in beeld is
// ---------- Klavier volgt de muziek ----------
const followBtn=document.getElementById('followBtn');
let follow=true,lastFollow=0,lastChange=0;
try{if(localStorage.getItem('piano-follow')==='0')follow=false}catch(e){}
followBtn.setAttribute('aria-pressed',follow);
function setFollow(v){follow=v;followBtn.setAttribute('aria-pressed',follow);try{localStorage.setItem('piano-follow',follow?'1':'0')}catch(e){}if(follow&&P.song&&P.playing)followView(songPos(),true)}
followBtn.onclick=()=>setFollow(!follow);
function followView(pos,force){
  const now=performance.now();
  if(!force&&now-lastFollow<300)return;lastFollow=now;
  // toonhoogtes van wat nu klinkt en de komende 3 seconden (hoorbare stemmen)
  const ps=[],ev=P.events;
  for(let i=lowerBound(pos-(P.maxDur||4));i<ev.length;i++){
    const n=ev[i];if(n.time>pos+3)break;
    if(n.time+n.dur<pos-.2||!audible(n.track)||P.song.tracks[n.track].drums)continue;
    ps.push(n.midi);
  }
  if(!ps.length)return;
  ps.sort((a,b)=>a-b);
  const lo=ps[Math.floor(.05*(ps.length-1))],hi=ps[Math.ceil(.95*(ps.length-1))]; // uitschieters negeren
  const loD=wIdx(lo)-1,hiD=wIdx(hi)+1,need=hiD-loD+1;
  const W=keysEl.clientWidth||window.innerWidth,minN=Math.max(7,Math.floor(W/62)),maxN=Math.max(minN,Math.floor(W/17));
  const cur=view||{start:+keysEl.dataset.sw,n:whiteCount()};
  const covers=cur.start<=loD&&cur.start+cur.n-1>=hiD;
  const tooWide=cur.n>Math.max(minN,Math.ceil(need*2))+2;
  if(covers&&!tooWide)return;                       // past nog: niets doen
  if(!force&&covers&&now-lastChange<2500)return;    // alleen te ruim: rustig aan
  const n=Math.max(minN,Math.min(maxN,Math.ceil(need*1.3)+1));
  let start=Math.round((loD+hiD+1)/2-n/2);
  start=Math.max(wIdx(21),Math.min(wIdx(108)-n+1,start));
  if(view&&view.start===start&&view.n===n)return;
  view={start,n};lastChange=now;render(true);
}
function fitRange(lo,hi){
  if(!isFinite(lo))return;
  const semis=whiteCount()/7*12,center=(lo+hi)/2;
  const from=Math.min(lo,Math.max(center-semis/2,hi-semis+1));
  const nb=Math.max(1,Math.min(6,Math.floor((from+1)/12)-1));
  const had=view;view=null;
  if(nb!==base||had){base=nb;render(true);save()}
}
function fitToAudible(){
  const ts=P.song.tracks.filter((t,i)=>audible(i)&&!t.drums);if(!ts.length)return;
  fitRange(Math.min(...ts.map(t=>t.min)),Math.max(...ts.map(t=>t.max)));
}
// Klank per stem: klavier, koor of blazers
function setKind(k){
  P.kind=k;document.querySelectorAll('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.kind===k));
  try{localStorage.setItem('piano-kind',k)}catch(e){}
  if(P.song)P.inst=P.song.tracks.map(t=>t.drums||k==='klavier'?'klavier':k==='koor'?(t.hasLyr?'koor-tekst':'koor-aa'):suggestWind(t));
}
const opt=(id,name,sel)=>'<option value="'+id+'"'+(sel===id?' selected':'')+'>'+name+'</option>';
const instOptions=(sel)=>opt('klavier','Klavier',sel)+
  '<optgroup label="Koor">'+Object.entries(CHOIR).map(([id,c])=>opt(id,c.name,sel)).join('')+'</optgroup>'+
  '<optgroup label="Blazers">'+Object.entries(WINDS).map(([id,w])=>opt(id,w.name,sel)).join('')+'</optgroup>';
const STATES=['aan','zacht','uit'],STLABEL={aan:'Aan',zacht:'Zacht',uit:'Uit'};
function renderTracks(){
  const s=P.song;if(!s){el.tracks.innerHTML='';return}
  el.tracks.innerHTML=s.tracks.map((t,i)=>{
    const st=P.state[i]||'aan';
    return '<li class="'+(audible(i)?'':'silent')+(i===P.mine?' mine-row':'')+'"><i class="sw" style="background:'+COLORS[i%COLORS.length]+'"></i>'+
    '<span class="tn">'+esc(t.name)+'</span><select data-inst="'+i+'" aria-label="Instrument voor '+esc(t.name)+'">'+instOptions(P.inst[i]||'klavier')+'</select>'+
    '<button data-state="'+i+'" class="st-'+st+'" aria-label="'+esc(t.name)+': '+STLABEL[st]+'. Tik om te wisselen">'+STLABEL[st]+'</button>'+
    '<span class="tr">'+nn(t.min)+'–'+nn(t.max)+' · '+t.notes.length+' noten</span></li>'}).join('');
}
function mixChanged(){lyrShown=null;renderTracks();drawStaff();if(follow&&P.song&&P.playing)followView(songPos(),true)}
const vMine=document.getElementById('vMine'),vOther=document.getElementById('vOther');
function updateModeUI(){
  vMine.value=Math.round(P.vMine*100);vOther.value=Math.round(P.vOther*100);
  document.getElementById('vMineO').textContent=vMine.value+'%';document.getElementById('vOtherO').textContent=vOther.value+'%';
  document.getElementById('mix').classList.toggle('off',P.mine<0);
}
el.tracks.addEventListener('click',e=>{
  const b=e.target.closest('button[data-state]');if(!b)return;
  const i=+b.dataset.state;P.state[i]=STATES[(STATES.indexOf(P.state[i]||'aan')+1)%3];mixChanged();
});
el.mine.onchange=()=>{
  P.mine=+el.mine.value;
  try{localStorage.setItem('piano-mine',P.mine>=0?P.song.tracks[P.mine].name:'')}catch(e){}
  updateModeUI();mixChanged();
};
let mixT=0;
function onMix(){
  P.vMine=vMine.value/100;P.vOther=vOther.value/100;updateModeUI();
  try{localStorage.setItem('piano-mix',JSON.stringify([P.vMine,P.vOther]))}catch(e){}
  clearTimeout(mixT);mixT=setTimeout(mixChanged,120); // niet bij elke pixel opnieuw tekenen
}
vMine.oninput=onMix;vOther.oninput=onMix;
try{const m=JSON.parse(localStorage.getItem('piano-mix')||'null');if(m){P.vMine=m[0];P.vOther=m[1]}}catch(e){}
el.tracks.addEventListener('change',e=>{
  const s=e.target.closest('select[data-inst]');if(!s)return;
  P.inst[+s.dataset.inst]=s.value;
  // knoppen tonen 'eigen keuze' als de stemmen gemengd zijn
  const ks=new Set(P.inst.filter((x,i)=>!P.song.tracks[i].drums).map(x=>CHOIR[x]?'koor':WINDS[x]?'blazers':'klavier'));
  document.querySelectorAll('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',ks.size===1&&ks.has(b.dataset.kind)));
});
document.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>{setKind(b.dataset.kind);renderTracks()});
try{P.kind=localStorage.getItem('piano-kind')||(localStorage.getItem('piano-winds')==='1'?'blazers':'klavier')}catch(e){P.kind='klavier'}
setKind(P.kind);
el.play.onclick=()=>P.playing?pause():play();
el.stop.onclick=()=>{pause();P.anchorPos=0;showPos(0);drawStaff();if(songMode())setBpm(P.song.bpm*P.rate)};
el.seek.addEventListener('pointerdown',()=>P.dragging=true);
el.seek.addEventListener('change',()=>{P.dragging=false;seek(+el.seek.value)});
el.seek.addEventListener('input',()=>{el.time.textContent=mmss(+el.seek.value)+' / '+mmss(P.song?P.song.duration:0)});


let jszip=null;
function loadJSZip(){
  if(window.JSZip)return Promise.resolve(window.JSZip);
  return jszip||(jszip=new Promise((ok,fail)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';s.onload=()=>ok(window.JSZip);s.onerror=()=>fail(new Error('Zip-ondersteuning kon niet laden. Pak het bestand eerst uit.'));document.head.appendChild(s)}));
}
async function openFile(f){
  if(!f)return;
  el.info.textContent='Bezig met laden…';
  try{
    let buf=await f.arrayBuffer(),name=f.name;
    if(/\.zip$/i.test(name)){
      const Z=await loadJSZip(),zip=await Z.loadAsync(buf);
      const entry=Object.values(zip.files).find(z=>!z.dir&&/\.midi?$/i.test(z.name)&&!/(^|\/)(__MACOSX\/|\._)/.test(z.name));
      if(!entry)throw new Error('Geen MIDI-bestand gevonden in deze zip.');
      buf=await entry.async('arraybuffer');name=entry.name.split('/').pop();
    }
    if(!/\.(midi?|zip)$/i.test(f.name)&&!/midi|zip/.test(f.type||''))throw new Error('Kies een MIDI-bestand (.mid) of een .mid.zip.');
    loadSong(MidiParser.splitVoices(MidiParser.parse(buf)),name.replace(/\.(midi?|zip)$/ig,'').replace(/\.midi?$/i,''));
  }catch(err){el.info.textContent=err.message||'Dit bestand kon niet worden gelezen.'}
}
// iPhone/iPad: het accept-filter maakt .mid-bestanden vaak grijs in de bestandskiezer; daar laten we het weg
const isIOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
if(isIOS)el.file.removeAttribute('accept');
el.file.addEventListener('change',()=>{openFile(el.file.files[0]);el.file.value=''});
document.addEventListener('dragover',e=>{e.preventDefault();document.body.classList.add('drop')});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('drop')});
document.addEventListener('drop',e=>{e.preventDefault();document.body.classList.remove('drop');openFile(e.dataTransfer.files[0])});

// ---------- Meelopende notenbalk ----------
const staffBox=document.getElementById('staffBox'),staffCv=document.getElementById('staff'),staffBtn=document.getElementById('staffBtn');
const LETTER=[0,0,1,1,2,3,3,4,4,5,5,6],SHARP=[0,1,0,1,0,0,1,0,1,0,1,0];
const dia=m=>Math.floor(m/12)*7+LETTER[m%12]; // diatonische stap; C4 = 35
const MUSICFONT='"Noto Music","Apple Symbols","Segoe UI Symbol",serif';
let staffOn=true,raf=0,geom=null;
try{if(localStorage.getItem('piano-staff')==='0')staffOn=false}catch(e){}
staffBtn.setAttribute('aria-pressed',staffOn);
function lowerBound(t){let lo=0,hi=P.events.length;while(lo<hi){const mid=(lo+hi)>>1;if(P.events[mid].time<t)lo=mid+1;else hi=mid}return lo}
// ---------- Tekst meelezen ----------
const lyrLine=document.getElementById('lyricLine'),lyrBtn=document.getElementById('lyrBtn');
let lyrOn=true,lyrShown=null,lyrActive=-1;
try{if(localStorage.getItem('piano-lyr')==='0')lyrOn=false}catch(e){}
lyrBtn.setAttribute('aria-pressed',lyrOn);
lyrBtn.onclick=()=>{lyrOn=!lyrOn;lyrBtn.setAttribute('aria-pressed',lyrOn);try{localStorage.setItem('piano-lyr',lyrOn?'1':'0')}catch(e){}lyrShown=null;drawStaff()};
// Van welke stem lezen we de tekst? Mijn stem, anders de eerste hoorbare stem met tekst.
function lyricTrack(){
  const ts=P.song?P.song.tracks:[];
  if(P.mine>=0&&ts[P.mine]&&ts[P.mine].hasLyr)return P.mine;
  let first=-1;for(let i=0;i<ts.length;i++)if(ts[i].hasLyr){if(audible(i))return i;if(first<0)first=i}
  return first;
}
// Zinnen: nieuwe zin na een leesteken of een pauze van meer dan 1,2 s
function phrases(ti){
  const t=P.song.tracks[ti];if(t._phr)return t._phr;
  const out=[];let cur=null,prevEnd=-9,prevTxt='';
  for(const n of t.notes){
    if(n.lyr==null||!n.lyr.trim())continue;
    if(!cur||/[,.!?:;]\s*$/.test(prevTxt)||n.time-prevEnd>1.2){cur={start:n.time,items:[]};out.push(cur)}
    cur.items.push({t:n.time,text:n.lyr.trim(),wordEnd:/\s$/.test(n.lyr)});
    prevEnd=n.time+n.dur;prevTxt=n.lyr;
  }
  return t._phr=out;
}
function updateLyrics(){
  const ti=P.song&&lyrOn?lyricTrack():-1;
  document.body.classList.toggle('has-lyrics',ti>=0);
  if(ti<0){lyrLine.hidden=true;lyrShown=null;return}
  lyrLine.hidden=false;
  const pos=songPos(),ph=phrases(ti);
  let k=0;while(k+1<ph.length&&ph[k+1].start-.6<=pos)k++;
  const key=ti+':'+k;
  if(lyrShown!==key){
    const p=ph[k],col=COLORS[ti%COLORS.length];
    lyrLine.innerHTML='<i class="ldot" style="background:'+col+'" title="'+esc(P.song.tracks[ti].name)+'"></i>'+
      (p?p.items.map((it,j)=>'<span data-j="'+j+'">'+esc(it.text)+(it.wordEnd?' ':'')+'</span>').join(''):'');
    lyrShown=key;lyrActive=-2;
  }
  const p=ph[k];let a=-1;if(p)for(let j=0;j<p.items.length;j++)if(p.items[j].t<=pos+.03)a=j;
  if(a!==lyrActive){lyrActive=a;lyrLine.querySelectorAll('span').forEach((s,j)=>{s.className=j===a?'on':j<a?'done':''})}
}
function drawStaff(){
  updateLyrics();
  if(!staffOn||!P.song)return;
  const W=staffCv.clientWidth,H=staffCv.clientHeight;if(!W||!H)return;
  const dpr=window.devicePixelRatio||1;
  if(staffCv.width!==Math.round(W*dpr)||staffCv.height!==Math.round(H*dpr)){staffCv.width=Math.round(W*dpr);staffCv.height=Math.round(H*dpr)}
  const c=staffCv.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);
  const cs=getComputedStyle(staffBox),ink=cs.color,felt=cs.getPropertyValue('--felt').trim()||'#8c1d2c';
  const lti=lyrOn?lyricTrack():-1;
  const g=H<130?H/17:Math.max(7,Math.min(11,H/24)),half=g/2,lift=lti>=0?g*.9:0,Y=d=>H/2-lift-(d-35)*half;
  const clefW=Math.round(g*4.4),x0=clefW+Math.round(Math.min(W*.16,110)),pps=Math.max(55,Math.min(110,W/10));
  const pos=songPos();geom={x0,pps,pos};
  const LINES=[25,27,29,31,33,37,39,41,43,45];
  // notenbalken
  c.strokeStyle=ink;c.globalAlpha=.5;c.lineWidth=1;c.beginPath();
  for(const d of LINES){const y=Math.round(Y(d))+.5;c.moveTo(0,y);c.lineTo(W,y)}
  c.moveTo(1.5,Y(45));c.lineTo(1.5,Y(25));c.stroke();
  // inhoud rechts van de sleutels
  c.save();c.beginPath();c.rect(clefW,0,W-clefW,H);c.clip();
  const t0=pos-(x0-clefW)/pps,t1=pos+(W-x0)/pps;
  if(P.song.bars){c.globalAlpha=.3;c.beginPath();for(const b of P.song.bars){if(b<t0||b>t1)continue;const x=Math.round(x0+(b-pos)*pps)+.5;c.moveTo(x,Y(45));c.lineTo(x,Y(25))}c.stroke()}
  const ev=P.events;
  for(let i=lowerBound(t0-(P.maxDur||4));i<ev.length;i++){
    const n=ev[i];if(n.time>t1)break;if(n.time+n.dur<t0)continue;
    const x=x0+(n.time-pos)*pps,w=Math.max(2,n.dur*pps),d=dia(n.midi),y=Y(d),hx=x+g*.62;
    const col=COLORS[n.track%COLORS.length],on=audible(n.track),act=n.time<=pos&&pos<n.time+n.dur;
    const gv=trackGain(n.track),a=gv<=0?.15:gv<.9?.5:1;
    // hulplijnen
    c.globalAlpha=.5*Math.max(a,.4);c.strokeStyle=ink;c.beginPath();
    const led=[];if(d>=47)for(let k=47;k<=d;k+=2)led.push(k);if(d<=23)for(let k=23;k>=d;k-=2)led.push(k);if(d===35)led.push(35);
    for(const k of led){const ly=Math.round(Y(k))+.5;c.moveTo(hx-g*1.05,ly);c.lineTo(hx+g*1.05,ly)}c.stroke();
    // duur als staart
    c.globalAlpha=.25*a;c.fillStyle=col;c.beginPath();
    if(c.roundRect)c.roundRect(x,y-half*.5,w,half);else c.rect(x,y-half*.5,w,half);c.fill();
    // nootkop
    c.globalAlpha=a;c.beginPath();c.ellipse(hx,y,g*(act?.78:.64),g*(act?.56:.46),-.35,0,Math.PI*2);c.fill();
    if(act&&on){c.lineWidth=1.5;c.strokeStyle=ink;c.stroke();c.lineWidth=1}
    if(SHARP[n.midi%12]){c.font=Math.round(g*1.5)+'px '+MUSICFONT;c.textAlign='right';c.textBaseline='middle';c.fillStyle=on?ink:col;c.fillText('♯',hx-g*.8,y);c.fillStyle=col}
  }
  // lettergrepen onder de notenbalk
  if(lti>=0){
    const fz=H<130?10:12,yb=H-Math.max(5,g*.6);let lastX=-1e9;
    c.textAlign='left';c.textBaseline='alphabetic';
    for(let i=lowerBound(t0-(P.maxDur||4));i<ev.length;i++){
      const n=ev[i];if(n.time>t1)break;if(n.track!==lti||n.lyr==null||!n.lyr.trim())continue;
      const act=n.time<=pos+.03&&pos<n.time+n.dur,txt=n.lyr.trim()+(/\s$/.test(n.lyr)?'':'-');
      c.font=(act?'700 ':'400 ')+fz+'px Figtree,sans-serif';
      const x=x0+(n.time-pos)*pps,w=c.measureText(txt).width;
      if(x<lastX+3&&!act)continue;
      c.globalAlpha=n.time+n.dur<pos?.45:1;c.fillStyle=act?felt:ink;c.fillText(txt,x,yb);lastX=x+w;
    }
    c.globalAlpha=1;
  }
  c.restore();
  // sleutels
  c.globalAlpha=1;c.fillStyle=ink;c.textAlign='left';c.textBaseline='alphabetic';
  c.font=Math.round(g*4.6)+'px '+MUSICFONT;c.fillText('\u{1D11E}',g*.4,Y(39)+g*1.3);
  c.font=Math.round(g*3.3)+'px '+MUSICFONT;c.fillText('\u{1D122}',g*.5,Y(31)+g*1.25);
  // afspeellijn
  c.strokeStyle=felt;c.lineWidth=2;c.globalAlpha=.9;c.beginPath();c.moveTo(x0,6);c.lineTo(x0,H-6);c.stroke();c.globalAlpha=1;c.lineWidth=1;
}
function staffLoop(){drawStaff();if(P.playing)raf=requestAnimationFrame(staffLoop)}
function showStaff(){const has=!!P.song;lyrShown=null;if(!has)updateLyrics();staffBox.hidden=!(staffOn&&has);el.empty.hidden=has;el.voices.hidden=!has;voicesBtn.hidden=!has;el.layout.classList.toggle('has-song',has);if(!staffBox.hidden)drawStaff()}
staffBtn.onclick=()=>{staffOn=!staffOn;staffBtn.setAttribute('aria-pressed',staffOn);try{localStorage.setItem('piano-staff',staffOn?'1':'0')}catch(e){}showStaff()};
staffCv.addEventListener('pointerdown',e=>{ // tik op de notenbalk om daarheen te springen
  if(!geom||!P.song)return;const r=staffCv.getBoundingClientRect();
  seek(Math.max(0,Math.min(P.song.duration,geom.pos+(e.clientX-r.left-geom.x0)/geom.pps)));drawStaff();
});
const staffRO=new ResizeObserver(()=>drawStaff());staffRO.observe(staffCv);
if(document.fonts&&document.fonts.load)document.fonts.load('40px "Noto Music"','\u{1D11E}\u{1D122}').then(()=>drawStaff()).catch(()=>{});

// Voorbeeld: Vader Jacob als driestemmige canon (traditioneel, vrij van rechten)
function demoSong(){
  const mel=[[60,1],[62,1],[64,1],[60,1],[60,1],[62,1],[64,1],[60,1],[64,1],[65,1],[67,2],[64,1],[65,1],[67,2],
    [67,.5],[69,.5],[67,.5],[65,.5],[64,1],[60,1],[67,.5],[69,.5],[67,.5],[65,.5],[64,1],[60,1],[60,1],[55,1],[60,2],[60,1],[55,1],[60,2]];
  const beat=60/100,parts=[['Sopranen',0,0],['Alten',0,8],['Mannen',-12,16]];
  const tracks=parts.map(([name,tr,entry])=>{
    const notes=[];let b=entry;
    for(let r=0;r<2;r++)for(const[m,len]of mel){notes.push({midi:m+tr,time:b*beat,dur:len*beat*.92,vel:.8});b+=len}
    const ms=notes.map(n=>n.midi);return{name,channel:0,drums:false,min:Math.min(...ms),max:Math.max(...ms),notes};
  });
  const dur=Math.max(...tracks.map(t=>{const l=t.notes[t.notes.length-1];return l.time+l.dur}));
  const bars=Array.from({length:Math.ceil(dur/(4*beat))+1},(_,i)=>i*4*beat);
  return{name:'Traditioneel, canon in drie stemmen',bpm:100,timeSig:{num:4,den:4},tempos:[{t:0,bpm:100}],beats:bars.flatMap(b=>[0,1,2,3].map(k=>({t:b+k*beat,k}))),bars:Array.from({length:Math.ceil(dur/(4*beat))+1},(_,i)=>i*4*beat),duration:Math.max(...tracks.map(t=>{const l=t.notes[t.notes.length-1];return l.time+l.dur})),tracks};
}
document.querySelectorAll('.js-demo').forEach(b=>b.onclick=()=>loadSong(demoSong(),'Vader Jacob'));
// Stemmen als uitschuifpaneel (telefoon liggend)
const voicesBtn=document.getElementById('voicesBtn');
function openVoices(v){document.body.classList.toggle('voices-open',v);voicesBtn.setAttribute('aria-expanded',v)}
voicesBtn.onclick=()=>openVoices(!document.body.classList.contains('voices-open'));
document.getElementById('voicesClose').onclick=()=>openVoices(false);
document.addEventListener('pointerdown',e=>{if(document.body.classList.contains('voices-open')&&!e.target.closest('#voices,#voicesBtn'))openVoices(false)});
// Instellingen
const setBtn=document.getElementById('setBtn'),setPanel=document.getElementById('settings');
function openSettings(v){setPanel.hidden=!v;setBtn.setAttribute('aria-expanded',v)}
setBtn.onclick=()=>openSettings(setPanel.hidden);
document.addEventListener('pointerdown',e=>{if(!setPanel.hidden&&!e.target.closest('.setwrap'))openSettings(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!setPanel.hidden){openSettings(false);setBtn.focus()}});

const touchOnly=matchMedia('(hover:none)').matches;
if(touchOnly){document.body.classList.add('hidekbd');document.getElementById('hint').textContent='Tip: schuif met je vinger over de toetsen voor een glissando. Draai je telefoon voor meer toetsen.'}
setBpm(bpm);drawDots();render();
let lastN=whiteCount();
const ro=new ResizeObserver(()=>{const n=whiteCount();if(view){render();return}if(n!==lastN){lastN=n;render()}});ro.observe(keysEl);
}
