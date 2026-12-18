'use strict';
const $=id=>document.getElementById(id);
const fmt=x=>Math.abs(x)<1e-8?'0':Number(x.toPrecision(5)).toString().replace('.',',');
const node=(x,y,support='free',fy=0,fx=0,m=0)=>({x,y,support,fy,fx,m});
const rect=()=>({shape:'rect',b:100,h:200,E:210});
const bar=(a,b,qy=0)=>({a,b,qx:0,qy,sec:rect()});
const supports={free:'Libero',pin:'Cerniera · blocca X, Y',roller:'Carrello · blocca Y',wall:'Carrello · blocca X',fixed:'Incastro'};
const examples={
  simple:()=>({nodes:[node(0,0,'pin'),node(6,0,'roller')],bars:[bar(0,1,-8)]}),
  end:()=>({nodes:[node(0,0,'fixed'),node(3,0,'free',-5)],bars:[bar(0,1)]}),
  frame:()=>({nodes:[node(0,0,'fixed'),node(0,3,'free',0,4),node(5,3),node(5,0,'pin')],bars:[bar(0,1),bar(1,2,-6),bar(2,3)]}),
  continuous:()=>({nodes:[node(0,0,'pin'),node(4,0,'roller'),node(7,0,'roller')],bars:[bar(0,1,-7),bar(1,2,-4)]}),
  empty:()=>({nodes:[],bars:[]})
};
let model=examples.simple(),pick='b0',active=0,fraction=.5,mode='select',start=null,drag=null;
let result,error,scale=80,cx=3,cy=0,historyStack=[];
const scene=$('scene'),width=()=>scene.clientWidth,height=()=>scene.clientHeight;
const pixel=({x,y})=>[width()/2+(x-cx)*scale,height()/2-(y-cy)*scale];
const length=e=>distance(model.nodes[e.a],model.nodes[e.b]);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const interp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const sectionPoint=(e,t)=>interp(model.nodes[e.a],model.nodes[e.b],t);
const options=(list,id)=>Object.entries(list).map(([v,label])=>'<option value="'+v+'" '+(v==id?'selected':'')+'>'+label+'</option>').join('');
const barName=e=>'N'+(e.a+1)+' → N'+(e.b+1);
const field=(key,label,value,min='')=>'<label>'+label+'<input type="number" step="any" required '+(min!==''?'min="'+min+'"':'')+' data-key="'+key+'" value="'+value+'"></label>';
const fields=(...list)=>'<div class="fields">'+list.join('')+'</div>';
function snapshot(){return JSON.stringify(model)}
let mergeNotice='';
function record(old=snapshot()){
  mergeNotice='';
  historyStack.push(old);
  if(historyStack.length>60) historyStack.shift();
}
function resolveRetraces(data){
  const merged=Beam.mergeRetraced(data);
  if(!merged)return false;
  record(JSON.stringify(data));
  data.bars=merged.bars;
  const names=merged.joints.map(i=>'N'+(i+1)).join(', ');
  mergeNotice='Tratti ripassati uniti automaticamente in '+names+'. Usa Annulla per ripristinare lo schema precedente.';
  return true;
}
function selectItem(id){
  pick=id;
  if(id[0]==='b'){active=+id.slice(1);fraction=.5}
}
function setMode(m){
  mode=m;start=null;drag=null;
  for(const id of ['draw','select','pan']) $(id).setAttribute('aria-pressed',String(m===id));
  scene.style.cursor=m==='pan'?'grab':m==='draw'?'crosshair':'default';
  $('hint').textContent={select:'Seleziona un tratto o trascina un nodo.',draw:'Scegli il primo punto sulla griglia.',pan:'Trascina per spostare la vista.'}[m];
  draw();
}
function fit(){
  const X=model.nodes.map(n=>n.x),Y=model.nodes.map(n=>n.y);
  if(!X.length){cx=cy=0;scale=65}
  else{
    cx=(Math.min(...X)+Math.max(...X))/2;cy=(Math.min(...Y)+Math.max(...Y))/2;
    // Lascia spazio alle reazioni e ai controlli sul bordo inferiore.
    scale=Math.min(240,(width()-145)/Math.max(.01,Math.max(...X)-Math.min(...X)),(height()-220)/Math.max(.01,Math.max(...Y)-Math.min(...Y)));
    cy-=30/scale;
  }
  draw();
}
function reset(data){
  result=null;model=data;active=0;fraction=.5;pick=model.bars.length?'b0':'';
  setMode(pick?'select':'draw');fit();refresh();
}
function refresh(keepFields=false){
  result=null;error='';
  try {result=Beam.solve(model)} catch(e){error=e.message}
  const msg=$('status');
  msg.className=!result||result.approx?'warn':'';
  msg.textContent=error||(result.degree?'Iperstatico di grado '+result.degree:'Isostatico')+
    (result.complete?' · Analisi aggiornata':result.approx?' · Stima con rigidezze assunte (100 × 200 mm, E = 210 GPa). Completa tutti i tratti per risultati definitivi.':' · Aggiungi le proprietà ai tratti per completare il calcolo delle tensioni e della deformata.');
  $('undo').disabled=!historyStack.length;
  $('def').disabled=!result?.complete;
  $('overlay').disabled=!result;
  $('showReactions').disabled=!result;
  $('part').innerHTML=options(model.bars.map(barName),active);
  const items={};
  model.nodes.forEach((_,i)=>items['n'+i]='Nodo '+(i+1));
  model.bars.forEach((e,i)=>items['b'+i]=barName(e));
  $('pick').innerHTML=options(items,pick);
  if(mergeNotice)msg.textContent+=' · '+mergeNotice;
  checkJoints(msg);
  if(!keepFields)inspector();
  draw();charts();probe();reactions();
}
// Un nodo interno a un segmento non lo collega finché non è un estremo.
// Mostra una proposta modificabile con Annulla, senza alterare l'importazione.
function checkJoints(msg){
  const {nodes,bars}=model;
  const joints=new Set(),pieces=new Map();
  let repeated=false,conflict=false;
  for(const bar of bars){
    const a=nodes[bar.a],b=nodes[bar.b];
    const dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy);
    const cuts=[{i:bar.a,t:0},{i:bar.b,t:1}];
    nodes.forEach((n,i)=>{
      if(i===bar.a||i===bar.b)return;
      const t=((n.x-a.x)*dx+(n.y-a.y)*dy)/(L*L);
      if(t>0&&t<1&&Math.abs((n.x-a.x)*dy-(n.y-a.y)*dx)<1e-7*L){
        joints.add('N'+(i+1));cuts.push({i,t});
      }
    });
    cuts.sort((p,q)=>p.t-q.t);
    for(let j=1;j<cuts.length;j++){
      const from=cuts[j-1].i,to=cuts[j].i;
      const id=Math.min(from,to)+'-'+Math.max(from,to);
      const previous=pieces.get(id);
      if(previous){
        repeated=true;
        if(previous.qx!==bar.qx||previous.qy!==bar.qy||
           JSON.stringify(previous.sec)!==JSON.stringify(bar.sec))conflict=true;
      }else pieces.set(id,{...bar,a:from,b:to,sec:bar.sec?{...bar.sec}:null});
    }
  }
  if(!joints.size)return;
  msg.className='warn';
  const note=document.createElement('div');
  note.textContent=(repeated?'Tratti sovrapposti. ':'')+'Nodi su aste passanti senza collegamento in '+[...joints].join(', ')+'. ';
  if(conflict)note.textContent+='Controlla i tratti con carichi o sezioni differenti.';
  else if(pieces.size<=1000){
    const button=document.createElement('button');
    button.textContent=repeated?'Collega e rimuovi i doppioni':'Collega i nodi';
    button.onclick=()=>{
      record();reset({nodes,bars:[...pieces.values()]});
    };
    note.append(button);
  }
  msg.append(note);
}
function dimensions(section){
  const p=Beam.section(section);
  return 'A = '+fmt(p.A*1e6)+' mm² · I = '+fmt(p.I*1e12)+' mm⁴';
}
function inspector(){
  const panel=$('inspector'),idx=+pick.slice(1);
  if(!pick){panel.innerHTML='<p>Disegna la prima trave. Poi seleziona un nodo per aggiungere un vincolo, una forza o un momento.</p>';return}
  if(pick[0]==='n'){
    const n=model.nodes[idx];
    panel.innerHTML='<h3>Coordinate globali</h3>'+fields(field('x','X · m',n.x),field('y','Y · m',n.y))+
      '<h3>Vincolo esterno</h3><select aria-label="Vincolo" data-key="support">'+options(supports,n.support)+'</select>'+
      '<h3>Carichi concentrati</h3>'+fields(field('fx','Fx → · kN',n.fx),field('fy','Fy ↑ · kN',n.fy),field('m','Mz ↺ · kN m',n.m))+
      '<p>Usa valori negativi per invertire il verso. Le modifiche si applicano a tutti i tratti collegati.</p>';
  } else {
    const e=model.bars[idx],s=e.sec,L=length(e);
    let form='<p>Proprietà facoltative. Asse locale x da '+barName(e)+'.</p>';
    if(s){
      form='<select data-key="shape" aria-label="Sezione">'+options({rect:'Rettangolo pieno',circle:'Cerchio pieno'},s.shape)+'</select>'+
        fields(field('b',s.shape==='circle'?'Diametro · mm':'Base · mm',s.b,.001),s.shape==='circle'?'':field('h','Altezza · mm',s.h,.001),field('E','Modulo E · GPa',s.E,.001))+
        '<p id="dimensions">'+dimensions(s)+'</p><button id="copy">Applica proprietà a tutti</button>';
    }
    panel.innerHTML='<h3>Carico uniforme · <span>L = '+fmt(L)+' m</span></h3>'+
      fields(field('qx','qx → · kN/m',e.qx),field('qy','qy ↑ · kN/m',e.qy))+
      '<h3><label><input id="has" type="checkbox" '+(s?'checked':'')+'> Sezione e materiale</label></h3>'+form+
      '<h3>Inserisci nodo</h3><div class="row"><label>Distanza da N'+(e.a+1)+' · m<input type="number" id="at" step="any" value="'+Number((L/2).toPrecision(8))+'"></label><button id="split">Dividi</button></div><button id="delete" class="danger">Elimina tratto</button>';
    $('has').onchange=ev=>{record();e.sec=ev.target.checked?rect():null;refresh()};
    if(s) $('copy').onclick=()=>{record();model.bars.forEach(b=>b.sec={...s});refresh()};
    $('split').onclick=()=>{
      const t=$('at').valueAsNumber/L;
      if(!(t*L>1e-6&&(1-t)*L>1e-6)) return alert('Scegli una distanza interna al tratto.');
      const point=sectionPoint(e,t);
      let j=model.nodes.findIndex(n=>distance(n,point)<1e-6);
      if(j<0&&model.nodes.length>=150)return alert('Limite di 150 nodi.');
      if(j>=0 && model.bars.some(b=>[b.a,b.b].includes(j)&&[b.a,b.b].some(k=>k===e.a||k===e.b))) return alert('Il tratto esiste già.');
      record();
      if(j<0) j=model.nodes.push(node(point.x,point.y))-1;
      model.bars.splice(idx,1,{...e,b:j},{...e,a:j,sec:s?{...s}:null});
      selectItem('n'+j);setMode('select');refresh();
    };
    $('delete').onclick=()=>{
      record();model.bars.splice(idx,1);
      const used=[...new Set(model.bars.flatMap(b=>[b.a,b.b]))].sort((a,b)=>a-b);
      model.nodes=used.map(k=>model.nodes[k]);
      model.bars.forEach(b=>{b.a=used.indexOf(b.a);b.b=used.indexOf(b.b)});
      reset(model);
    };
  }
  panel.onchange=ev=>{
    const f=ev.target,key=f.dataset.key;
    if(!key)return;
    const entity=pick[0]==='n'?model.nodes[idx]:model.bars[idx];
    const obj=['shape','E','b','h'].includes(key)?entity.sec:entity;
    if(!f.checkValidity()){f.reportValidity();f.value=obj[key];return}
    const value=f.tagName==='SELECT'?f.value:f.valueAsNumber;
    if(typeof value==='number'&&(!Number.isFinite(value)||Math.abs(value)>1e10)){
      f.value=obj[key];return alert('Valore fuori scala.');
    }
    if(['x','y'].includes(key)&&model.nodes.some(n=>n!==obj&&distance(n,{...obj,[key]:value})<1e-6)){
      f.value=obj[key];return alert('Esiste già un nodo in questa posizione.');
    }
    record();obj[key]=value;
    if(key==='x'||key==='y'){
      if(resolveRetraces(model))result=null;
      active=Math.min(active,model.bars.length-1);
      fit();
    }
    if(key==='b'||key==='h')$('dimensions').textContent=dimensions(obj);
    refresh(f.tagName==='INPUT');
  };
}

const teal='#5ae7d2',gold='#ffbf76',white='#eaf3ff',blue='#89bcff',muted='#a3b8d1';
const line=(x,y,X,Y,color,w=1,attr='')=>'<line x1="'+x+'" y1="'+y+'" x2="'+X+'" y2="'+Y+'" stroke="'+color+'" stroke-width="'+w+'" '+attr+'/>';
const label=(x,y,txt,color=white,anchor='middle')=>'<text x="'+x+'" y="'+y+'" fill="'+color+'" text-anchor="'+anchor+'" stroke="#0d1926" stroke-width="4" paint-order="stroke">'+txt+'</text>';
const circle=(x,y,r,fill,attr='')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" '+attr+'/>';
function support(type){
  if(type==='free')return '';
  if(type==='fixed'){
    let hatch=line(-6,-18,-6,18,blue,3);
    for(let i=-16;i<=15;i+=6)hatch+=line(-6,i,-14,i+5,blue);
    return hatch;
  }
  return '<g transform="rotate('+(type==='wall'?90:0)+')" stroke="'+blue+'" stroke-width="1.7" fill="#16293a"><path d="M0 3L-12 21H12Z"/>'+
    (type==='pin'?line(-17,22,17,22,blue):circle(-7,25,3,blue)+circle(7,25,3,blue)+line(-16,29,16,29,blue))+'</g>';
}
const reactionColor='#d5adff';
function reactionArrows(i,x,y){
  if(!result||!$('showReactions').checked)return '';
  const supportType=model.nodes[i].support;
  if(supportType==='free')return '';
  const [rx,ry,m]=result.reactions.slice(3*i,3*i+3);
  const arrow='marker-end="url(#reactionTip)"';
  const side=x<width()/2?-1:1;
  const group=(key,value,unit,shape)=>
    '<g data-reaction="'+key+'" data-node="'+i+'" pointer-events="none"><title>N'+(i+1)+' · '+key+' = '+fmt(value)+' '+unit+'</title>'+shape+'</g>';
  // Le frecce mantengono il proprio asse anche quando si inverte il carico.
  const vector=(x1,y1,x2,y2,forward)=>forward?
    line(x1,y1,x2,y2,reactionColor,2.4,arrow):line(x2,y2,x1,y1,reactionColor,2.4,arrow);
  const quote=(x,y,v,unit)=>label(x,y,fmt(Math.abs(v))+' '+unit,reactionColor);
  let out='';
  if(supportType!=='roller'&&fmt(rx)!=='0'){
    const gap=supportType==='wall'&&side<0?34:18;
    const caption=side*Math.max(0,Math.min(58,(side<0?x:width()-x)-4*(fmt(Math.abs(rx)).length+3)-4));
    out+=group('Rx',rx,'kN',vector(side*gap,0,side*(gap+34),0,rx*side>0)+quote(caption,16,rx,'kN'));
  }
  if(supportType!=='wall'&&fmt(ry)!=='0'){
    const gap=supportType==='roller'?34:supportType==='pin'?28:23;
    out+=group('Ry',ry,'kN',vector(0,gap+35,0,gap,ry>0)+quote(0,gap+51,ry,'kN'));
  }
  if(supportType==='fixed'&&fmt(m)!=='0'){
    const dir=Math.sign(m);
    const path='M'+(dir*28)+' -6 A28 28 0 0 '+(m>0?0:1)+' '+(-dir*28)+' -6';
    out+=group('Mz',m,'kN·m','<path d="'+path+'" stroke="'+reactionColor+'" fill="none" stroke-width="2.4" '+arrow+'/>'+quote(0,-44,m,'kN·m'));
  }
  return out;
}
function draw(ghost){
  const W=width(),H=height(),step=+$('step').value;
  let gap=step*scale;
  if(!Number.isFinite(gap)||gap<=0)return;
  while(gap<12) gap*=2;
  const [ox,oy]=pixel({x:0,y:0});
  let s='<defs><pattern id="grid" width="'+gap+'" height="'+gap+'" x="'+ox+'" y="'+oy+'" patternUnits="userSpaceOnUse">'+circle(1,1,1,'#364c64')+'</pattern>'+
    '<marker id="arrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="'+gold+'"/></marker>'+
    '<marker id="reactionTip" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L5 3L0 6Z" fill="'+reactionColor+'"/></marker></defs>'+
    '<rect width="100%" height="100%" fill="url(#grid)"/>'+
    line(0,oy,W,oy,'#253b50')+line(ox,0,ox,H,'#253b50');
  const arrow='marker-end="url(#arrow)"';
  const overlay=result&&quantities.forces.find(q=>q[0]===$('overlay').value);
  if(overlay){
    const amp=Math.min(58,W*.09)*Number($('gain').value)/100;
    s+='<g pointer-events="none">'+diagram(overlay,model.nodes.map(pixel),W,H,amp,true)+'</g>';
  }
  model.bars.forEach((e,i)=>{
    const [x,y]=pixel(model.nodes[e.a]),[X,Y]=pixel(model.nodes[e.b]);
    const L=length(e)*scale,C=(X-x)/L,S=(Y-y)/L;
    s+='<g data-pick="b'+i+'">'+line(x,y,X,Y,'transparent',23)+line(x,y,X,Y,pick==='b'+i?teal:white,5,'stroke-linecap="round"');
    if(!overlay&&L>75)s+='<g transform="translate('+((x+X)/2)+' '+((y+Y)/2)+') rotate('+(Math.atan2(S,C)*180/Math.PI+(C<0?180:0))+')">'+label(0,21,fmt(length(e))+' m',muted)+'</g>';
    const q=Math.hypot(e.qx,e.qy);
    if(q&&!overlay){
      const vx=e.qx/q,vy=-e.qy/q;
      const offset=Math.abs(C*vy-S*vx)<.34?24:0,dx=S*offset,dy=-C*offset;
      const ax=x+dx-38*vx,ay=y+dy-38*vy;
      s+=line(ax,ay,X+dx-38*vx,Y+dy-38*vy,gold);
      const n=Math.max(2,Math.min(60,Math.floor(L/35)));
      for(let j=0;j<n;j++){
        const a=ax+(X-x)*(j+.5)/n,b=ay+(Y-y)*(j+.5)/n;
        s+=line(a,b,a+vx*32,b+vy*32,gold,1.4,arrow);
      }
      s+=label(ax+(X-x)/2,ay+(Y-y)/2-8,fmt(q)+' kN/m',gold);
    }
    s+='</g>';
  });
  $('factor').textContent='';
  if(result?.complete&&$('def').checked){
    const paths=result.parts.map((p,i)=>Array.from({length:61},(_,j)=>{
      const v=p.at(j*p.L/60),[x,y]=pixel(sectionPoint(model.bars[i],j/60));
      return {x,y,u:v.ux/1000,v:v.uy/1000};
    }));
    const max=paths.reduce((m,p)=>Math.max(m,...p.map(n=>Math.hypot(n.u,n.v))),0);
    const factor=max?48/(max*scale):1;
    $('factor').textContent='×'+fmt(factor);
    for(const points of paths)s+='<polyline pointer-events="none" fill="none" stroke="'+blue+'" stroke-width="2" points="'+points.map(n=>[n.x+n.u*scale*factor,n.y-n.v*scale*factor].join(',')).join(' ')+'"/>';
  }
  model.nodes.forEach((n,i)=>{
    const [x,y]=pixel(n),chosen=pick==='n'+i;
    s+='<g data-pick="n'+i+'" transform="translate('+x+' '+y+')">'+support(n.support)+circle(0,0,14,'transparent')+
      circle(0,0,chosen?7:5,chosen?teal:'#0c1622','stroke="'+(chosen?teal:white)+'" stroke-width="2"')+
      (overlay?'':label(n.support==='fixed'&&result&&$('showReactions').checked?-38:-12,-11,'N'+(i+1),chosen?teal:white,'end'));
    const F=Math.hypot(n.fx,n.fy);
    if(F&&!overlay){
      const a=-n.fx/F,b=n.fy/F;
      s+=line(52*a,52*b,9*a,9*b,gold,2,arrow)+label(52*a,52*b-8,fmt(F)+' kN',gold);
    }
    if(n.m&&!overlay)s+='<path d="M-19 0 A19 19 0 1 '+(n.m>0?0:1)+' 0 -19" fill="none" stroke="'+gold+'" stroke-width="2" '+arrow+'/>'+label(24,28,fmt(n.m)+' kN m',gold,'start');
    s+=reactionArrows(i,x,y)+'</g>';
  });
  if(start){
    const [x,y]=pixel(start);
    if(ghost){
      const [X,Y]=pixel(ghost);
      s+=line(x,y,X,Y,teal,2,'stroke-dasharray="6 4" pointer-events="none"')+label((x+X)/2,(y+Y)/2-12,fmt(distance(start,ghost))+' m',teal);
    }
    s+=circle(x,y,6,teal);
  }
  if(result&&mode==='select'){
    const [x,y]=pixel(sectionPoint(model.bars[active],fraction));
    s+=circle(x,y,4,gold,'pointer-events="none"');
  }
  s+='<g pointer-events="none" transform="translate(24 '+(H-23)+')">'+line(0,0,23,0,muted)+line(0,0,0,-23,muted)+label(32,4,'X',muted)+label(0,-29,'Y',muted)+'</g>';
  scene.innerHTML=s;
}
function point(ev,attach=true){
  const r=scene.getBoundingClientRect(),step=+$('step').value;
  const snap=a=>+(Math.round(a/step)*step).toFixed(8);
  const x=cx+(ev.clientX-r.left-width()/2)/scale,y=cy-(ev.clientY-r.top-height()/2)/scale;
  const found=attach&&model.nodes.find(n=>distance(n,{x,y})*scale<13);
  return found?{x:found.x,y:found.y}:{x:snap(x),y:snap(y)};
}
function append(p){
  if(start){
    if(distance(p,start)<1e-6)return;
    const find=p=>model.nodes.findIndex(n=>distance(p,n)<1e-6);
    let a=find(start),b=find(p);
    if(model.bars.some(e=>e.a===a&&e.b===b||e.a===b&&e.b===a))return;
    if(model.nodes.length+(a<0)+(b<0)>150)return alert('Limite di 150 nodi.');
    record();
    if(a<0)a=model.nodes.push(node(start.x,start.y))-1;
    if(b<0)b=model.nodes.push(node(p.x,p.y))-1;
    model.bars.push({a,b,qx:0,qy:0,sec:null});
    resolveRetraces(model);
    selectItem('b'+(model.bars.length-1));refresh();
  }
  start=p;draw();
  $('hint').textContent='Scegli il prossimo estremo. Esc o Seleziona per finire.';
}
scene.onpointerdown=ev=>{
  if(ev.button!==0)return;
  const id=ev.target.closest('[data-pick]')?.dataset.pick;
  if(mode==='draw'){append(point(ev));return}
  if(mode==='select'&&id){
    selectItem(id);refresh();
    if(id[0]==='b')return;
  }
  scene.setPointerCapture(ev.pointerId);
  drag={x:ev.clientX,y:ev.clientY,cx,cy,old:snapshot(),id:mode==='pan'?null:id};
};
scene.onpointermove=ev=>{
  const p=point(ev,!drag);
  $('coords').textContent='X '+fmt(p.x)+'   Y '+fmt(p.y)+' m';
  if(drag){
    const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<4)return;
    drag.moved=true;
    if(drag.id){
      const n=model.nodes[+drag.id.slice(1)];
      if(!model.nodes.some(k=>k!==n&&distance(k,p)<1e-6)){
        Object.assign(n,p);refresh();
      }
    }else{cx=drag.cx-dx/scale;cy=drag.cy+dy/scale;draw()}
  }else if(start)draw(p);
};
scene.onpointerup=scene.onpointercancel=()=>{
  if(drag?.id&&snapshot()!==drag.old){
    record(drag.old);
    resolveRetraces(model);
    active=Math.min(active,model.bars.length-1);
    refresh();
  }
  drag=null;
};
scene.onpointerleave=()=>{$('coords').textContent=''};

const quantities={
  forces:[['N','N','kN',teal],['T','T','kN',blue],['M','M','kN m',gold]],
  stress:[['top','σ (+y)','MPa',blue],['bottom','σ (−y)','MPa',teal],['tau','τ','MPa',gold]],
  movement:[['ux','uX','mm',teal],['uy','uY','mm',blue],['rot','θ','mrad',gold]]
};
// Le coordinate dello schermo hanno Y verso il basso. Per il momento si
// disegna sul lato teso, cioè su -y locale quando M è positivo.
function diagramData(key){
  const values=result.parts.map(({polynomials,L})=>{
    const p=polynomials[key];
    return p?Beam.stations(p,L).map(x=>({t:x/L,v:Beam.value(p,x)})):[];
  });
  const peak=Math.max(0,...values.flat().map(q=>Math.abs(q.v)));
  return {values,peak:peak<1e-8?0:peak};
}
function axesFor(points){
  return model.bars.map(({a,b})=>{
    const [x,y]=points[a],[X,Y]=points[b];
    const dx=X-x,dy=Y-y,len=Math.hypot(dx,dy);
    return {x,y,X,Y,dx,dy,len,nx:dy/len,ny:-dx/len};
  });
}
function diagram([key,title,unit,color],points,W,H,amp,overlay=false){
  const axes=axesFor(points),{values,peak}=diagramData(key);
  const gain=peak?(key==='M'?-1:1)*amp/peak:0;
  let fills='',curves='',members='',marks='',annotations='',probeMark='';
  const labels=[],boxes=points.map(([x,y])=>({x,y,w:8,h:8}));
  if(overlay)points.forEach(([x,y],i)=>{
    const type=model.nodes[i].support;
    if(type==='pin'||type==='roller')boxes.push({x,y:y+16,w:17,h:16});
    if(type==='wall')boxes.push({x:x-16,y,w:16,h:17});
    if(type==='fixed')boxes.push({x:x-10,y,w:8,h:19});
    if(type!=='free'&&$('showReactions').checked){
      const [rx,ry,m]=result.reactions.slice(3*i,3*i+3);
      if(fmt(rx)!=='0')boxes.push({x:x+(x<W/2?-35:35),y:y+8,w:36,h:21});
      if(fmt(ry)!=='0')boxes.push({x,y:y+55,w:20,h:36});
      if(fmt(m)!=='0')boxes.push({x,y:y-30,w:42,h:26});
    }
  });
  const overlap=({x,y,w,h})=>boxes.some(b=>Math.abs(x-b.x)<w+b.w&&Math.abs(y-b.y)<h+b.h);
  function annotate(x,y,text,ink,sx,sy,attrs=''){
    const w=4+3.75*text.length,h=9;
    const directions=[[sx,sy],[-sx,-sy],[0,-1],[0,1],[1,0],[-1,0],[1,-1],[-1,-1],[1,1],[-1,1]];
    let chosen;
    for(const step of [6,18,32,48]){
      for(const [u,v] of directions){
        const tx=x+u*(w+step),ty=y+v*(h+step);
        const box={x:tx,y:ty,w,h};
        if(tx<w||tx>W-w||ty<h||ty>H-h||overlap(box))continue;
        if(axes.some(a=>{
          const t=Math.max(0,Math.min(1,((tx-a.x)*a.dx+(ty-a.y)*a.dy)/(a.len*a.len)));
          return Math.abs(tx-a.x-a.dx*t)<w+2&&Math.abs(ty-a.y-a.dy*t)<h+2;
        }))continue;
        chosen=box;break;
      }
      if(chosen)break;
    }
    if(!chosen&&!attrs)return;
    chosen??={x:Math.min(W-w,Math.max(w,x)),y:Math.min(H-h,Math.max(h,y-14)),w,h};
    boxes.push(chosen);
    const leader=Math.hypot(x-chosen.x,y-chosen.y)>23?
      line(x,y,chosen.x,chosen.y,ink,1,'opacity=".55"'):'';
    annotations+='<g '+attrs+'>'+leader+label(chosen.x,chosen.y+4,text,ink)+'</g>';
  }
  axes.forEach(({x,y,X,Y,dx,dy,len,nx,ny},i)=>{
    const {L,polynomials}=result.parts[i],p=polynomials[key];
    const axis=t=>[x+t*dx,y+t*dy];
    const curve=t=>{
      const d=gain*Beam.value(p,L*t);
      return [x+t*dx+nx*d,y+t*dy+ny*d];
    };
    if(!overlay){
      members+='<g data-member="'+i+'"><title>'+barName(model.bars[i])+' · '+fmt(L)+' m</title>'+
        line(x,y,X,Y,'transparent',14)+line(x,y,X,Y,i===active?white:'#9cb0c5',i===active?3:2,p?'':'stroke-dasharray="4 4"')+'</g>';
    }
    if(!p) return;
    if(peak){
      const samples=Array.from({length:65},(_,j)=>curve(j/64).join(',')).join(' ');
      const attr='data-member="'+i+'"';
      fills+='<polygon '+attr+' points="'+x+','+y+' '+samples+' '+X+','+Y+'" fill="'+color+'" fill-opacity=".12"/>';
      const n=Math.max(1,Math.min(150,Math.ceil(len/13)));
      for(let j=0;j<=n;j++){
        fills+=line(...axis(j/n),...curve(j/n),color,1,'opacity="'+(j===0||j===n ? .9 : .34)+'" pointer-events="none"');
      }
      curves+='<polyline '+attr+' points="'+samples+'" fill="none" stroke="'+color+'" stroke-width="2.2" stroke-linejoin="round"/>';
    }
    if(i===active){
      const a=axis(fraction),b=curve(fraction);
      probeMark=line(...a,...b,white,1.5,'stroke-dasharray="3 3"')+
        circle(...a,3.8,white)+circle(...b,3.5,color,'stroke="#0b1521" stroke-width="1"');
    }
    if(!peak)return;
    for(const {t,v} of values[i]){
      const [px,py]=curve(t),text=fmt(v);
      if(labels.some(q=>text===q.text&&Math.hypot(px-q.x,py-q.y)<4))continue;
      const sign=Math.sign(gain*v)||1;
      labels.push({x:px,y:py,text,i,t,sx:nx*sign,sy:ny*sign});
    }
  });
  if(!overlay)points.forEach(([x,y])=>{marks+=circle(x,y,3,'#0b1521','stroke="#afc7dc" stroke-width="1.5"')});
  for(const {x,y} of labels)boxes.push({x,y,w:3,h:3});
  for(const {x,y,text,i,t,sx,sy} of labels){
    const attrs='data-station="'+t+'" data-index="'+i+'"';
    marks+='<g '+attrs+'>'+circle(x,y,2.7,color)+'</g>';
    annotate(x,y,text,color,sx,sy,attrs);
  }
  points.forEach(([x,y],j)=>annotate(x,y,'N'+(j+1),muted,0,-1));
  return fills+curves+members+marks+'<g pointer-events="none">'+probeMark+'</g>'+annotations;
}
function charts(){
  const target=$('charts'),group=$('group').value;
  $('legend').textContent='';
  $('chartTools').hidden=true;
  if(!result){target.innerHTML='<p>I diagrammi appariranno quando lo schema sarà stabile.</p>';return}
  if((group==='movement'&&!result.complete)||(group==='stress'&&!model.bars.some(e=>e.sec))){
    target.innerHTML='<p>Assegna sezione e modulo elastico '+(group==='movement'?'a tutti i tratti.':'al tratto da analizzare.')+'</p>';return
  }
  const list=quantities[group],choice=$('which').value;
  $('chartTools').hidden=false;
  const X=model.nodes.map(n=>n.x),Y=model.nodes.map(n=>n.y);
  const xmin=Math.min(...X),ymax=Math.max(...Y);
  const dx=Math.max(...X)-xmin,dy=ymax-Math.min(...Y);
  const W=Math.max(260,target.clientWidth);
  const padX=Math.min(105,W*.19),padY=32;
  const amp=Math.min(65,W*.095)*Number($('gain').value)/100;
  const marginX=padX+Math.max(0,amp-Math.min(65,W*.095));
  const horizontal=(W-2*marginX)/Math.max(dx,1e-9);
  const zoom=Math.min(horizontal,(choice==='all'?310:430)/Math.max(dy,1e-9));
  const H=Math.ceil(dy*zoom+2*(padY+amp));
  const points=model.nodes.map(n=>[(W-dx*zoom)/2+(n.x-xmin)*zoom,(H-dy*zoom)/2+(ymax-n.y)*zoom]);
  const axes=axesFor(points);
  const names={N:'Sforzo normale',T:'Taglio',M:'Momento flettente',top:'Fibra +y',bottom:'Fibra −y',tau:'Taglio massimo',ux:'Spostamento X',uy:'Spostamento Y',rot:'Rotazione'};
  target.innerHTML=list.filter(([key])=>choice==='all'||key===choice).map(q=>{
    const [key,title,unit,color]=q;
    const part=result.parts[active],x=fraction*part.L,value=part.at(x)[key];
    return '<div class="plot"><div class="plotTitle" style="color:'+color+'"><b>'+title+'</b> '+names[key]+' <span>'+unit+'</span><output><span>x = '+fmt(x)+' m</span> · '+(value==null?'—':fmt(value))+'</output></div>'+
      '<svg data-quantity="'+key+'" width="100%" viewBox="0 0 '+W+' '+H+'" aria-label="'+names[key]+' in '+unit+'">'+
      diagram(q,points,W,H,amp)+'</svg></div>';
  }).join('');
  target.onclick=ev=>{
    const svg=ev.target.closest('svg');
    if(!svg)return;
    const station=ev.target.closest('[data-station]');
    if(station){
      selectItem('b'+station.dataset.index);fraction=+station.dataset.station;
    }else{
      const {x,y}=new DOMPoint(ev.clientX,ev.clientY).matrixTransform(svg.getScreenCTM().inverse());
      const member=ev.target.closest('[data-member]');
      let best=Infinity,index=-1,position=0;
      axes.forEach((a,i)=>{
        if(member&&+member.dataset.member!==i)return;
        const t=Math.max(0,Math.min(1,((x-a.x)*a.dx+(y-a.y)*a.dy)/(a.len*a.len)));
        const gap=Math.hypot(x-a.x-t*a.dx,y-a.y-t*a.dy);
        if(gap<best){best=gap;index=i;position=t}
      });
      if(index<0||(!member&&best>14))return;
      selectItem('b'+index);fraction=position;
    }
    setMode('select');refresh();
  };
  $('legend').textContent='Clicca una quota o un tratto per leggere la sezione. '+
    (group==='forces'?'M è disegnato sul lato delle fibre tese. N e T positivi seguono +y locale.':'I valori positivi seguono +y locale.')+
    (group==='stress'&&!result.complete?' Il tratteggio indica una sezione mancante.':'');
}
function chartOptions(){
  $('which').innerHTML=options({all:'Tutti',...Object.fromEntries(quantities[$('group').value].map(([key,title])=>[key,title]))},'all');
  charts();
}
function probe(){
  const out=$('probe');
  if(!result){out.innerHTML='<p>In attesa di uno schema stabile.</p>';return}
  const p=result.parts[active];
  out.innerHTML='<p id="distance"></p><input type="range" id="slider" aria-label="Posizione lungo il tratto" min="0" max="1" step=".0001" value="'+fraction+'"><div class="data" id="values"></div>';
  function read(){
    const x=fraction*p.L,v=p.at(x);
    $('distance').textContent='x = '+fmt(x)+' m da N'+(model.bars[active].a+1)+' su '+fmt(p.L)+' m';
    const keys=[...quantities.forces,...quantities.stress,...(result.complete?quantities.movement:[])];
    $('values').innerHTML=keys.filter(([key])=>key in v).map(([key,title,unit])=>'<div>'+title+' · '+unit+'<b>'+fmt(v[key])+'</b></div>').join('');
  }
  $('slider').oninput=ev=>{fraction=+ev.target.value;read();charts();draw()};
  read();
}
function reactions(){
  let rows='';
  if(result)model.nodes.forEach((n,i)=>{
    if(n.support==='free')return;
    rows+='<tr><td>N'+(i+1)+'</td>'+result.reactions.slice(3*i,3*i+3).map(v=>'<td>'+fmt(v)+'</td>').join('')+'</tr>';
  });
  $('reactions').innerHTML=rows?'<table><thead><tr><th></th><th>X kN</th><th>Y kN</th><th>M kN m</th></tr></thead><tbody>'+rows+'</tbody></table>':'—';
}
function verify(data){
  const {nodes,bars}=data;
  if(!Array.isArray(nodes)||!Array.isArray(bars)||nodes.length>150||bars.length>1000)throw Error();
  const valid=x=>Number.isFinite(x)&&Math.abs(x)<=1e10;
  const used=new Set(),pairs=new Set();
  for(const [i,n] of nodes.entries()){
    if(![n.x,n.y,n.fx,n.fy,n.m].every(valid)||!Object.hasOwn(supports,n.support)||typeof n.support!=='string')throw Error();
    if(nodes.slice(0,i).some(k=>distance(k,n)<1e-6))throw Error();
  }
  for(const {a,b,qx,qy,sec} of bars){
    const pair=[a,b].sort((x,y)=>x-y).join(':');
    if(![a,b].every(i=>Number.isInteger(i)&&nodes[i])||a===b||pairs.has(pair)||![qx,qy].every(valid))throw Error();
    if(sec!==null&&(!['rect','circle'].includes(sec.shape)||![sec.b,sec.h,sec.E].every(v=>valid(v)&&v>0)))throw Error();
    pairs.add(pair);used.add(a);used.add(b);
  }
  if(used.size!==nodes.length)throw Error();
  return data;
}
for(const m of ['draw','select','pan'])$(m).onclick=()=>setMode(m);
$('fit').onclick=fit;
$('step').onchange=$('def').onchange=$('showReactions').onchange=()=>draw();
$('plus').onclick=()=>{scale=Math.min(1e7,scale*1.35);draw()};
$('minus').onclick=()=>{scale=Math.max(1e-8,scale/1.35);draw()};
$('pick').onchange=ev=>{selectItem(ev.target.value);setMode('select');refresh()};
$('part').onchange=ev=>{selectItem('b'+ev.target.value);setMode('select');refresh()};
$('group').onchange=chartOptions;
$('which').onchange=charts;
$('gain').oninput=()=>{charts();draw()};
$('overlay').onchange=()=>draw();
$('new').onclick=()=>{record();reset(examples.empty())};
$('example').onchange=ev=>{
  if(!ev.target.value)return;
  record();reset(examples[ev.target.value]());ev.target.value='';
};
$('undo').onclick=()=>{mergeNotice='';if(historyStack.length)reset(JSON.parse(historyStack.pop()))};
document.addEventListener('keydown',ev=>{
  if(ev.key==='Escape')setMode('select');
  if((ev.ctrlKey||ev.metaKey)&&ev.key==='z'&&ev.target.tagName!=='INPUT'){ev.preventDefault();$('undo').click()}
});
$('save').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([snapshot()],{type:'application/json'}));
  a.download='travi.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
$('open').onclick=()=>$('file').click();
$('file').onchange=async ev=>{
  const file=ev.target.files[0];if(!file)return;
  try{
    if(file.size>2e6)throw Error();
    const data=verify(JSON.parse(await file.text()));
    record();resolveRetraces(data);reset(data);
  }catch{alert('File non valido. Usa uno schema JSON salvato da questo editor.')}
  ev.target.value='';
};
new ResizeObserver(()=>{fit();charts()}).observe(scene);
reset(model);
chartOptions();
