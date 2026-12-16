'use strict';
let hob,count,gashes,beta,cs,sn,r,k,D,lead,feed;
const N=36,R=36,alpha=PI/9,rb=R*cos(alpha),d=PI/(2*N)+Math.tan(alpha)-alpha;
let tMin;
const tMax=Math.sqrt(((R+2)/rb)**2-1);
function point(t,h,phase){
 const a=phase+h*(d-t+Math.atan(t)),rho=rb*Math.hypot(1,t);
 const x=-rho*sin(a),y=rho*cos(a),nx=-h*cos(a-h*Math.atan(t)),ny=-h*sin(a-h*Math.atan(t));
 const z=hob?0:-Math.tan(beta)*x;
 const F=h*rb*(cs+k)+D*nx*cs-sn*ny*z;
 return {x,y,z,F};
}
function station(t,h){
 let phase=h*(t-d-alpha);
 if(!hob)for(let i=0;i<6;i++){
  const f=point(t,h,phase).F;
  phase-=f*1e-6/(point(t,h,phase+1e-6).F-f);
 }
 const {x,y,z,F}=point(t,h,phase);
 const B=(PI/N-phase)/k,u=x*cs-z*sn,v=y-D,rho=Math.hypot(u,v);
 const a=Math.atan2(u,-v);
 return {phase,x,y,z,F,a,rho,angle:a-B,s:sn*x+cs*z+lead*(a-B)};
}
const tool=group(scene),work=group(scene),bed=group(scene),head=group(scene),slide=group(scene),overlay=group(scene);
const lin=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));
const axis=V(0,0,1),rad=(a,r,s)=>[r*sin(a),-r*cos(a),s];
function addPatches(parent,patches,c){
 const pos=[],idx=[];
 for(const a of patches){
  const g=patch(a),off=pos.length/3;
  for(const x of g.attributes.position.array)pos.push(x);
  for(const x of g.index.array)idx.push(off+x);
  g.dispose();
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
 return mesh(parent,g,c);
}
function gear(){
 const grids=[];
 const root=p=>[p[0]*(R-2.5)/rb,p[1]*(R-2.5)/rb,p[2]];
 for(let i=0;i<N;i++){
  const theta=(i+.5)*tau/N;
  function flank(h,angle){
   return lin(15,f=>{
    const {x,y}=point(tMax*f,h,angle);
    return [[x,y,-10],[x,y,10]];
   });
  }
  const a=flank(-1,theta),b=flank(1,theta),c=flank(-1,theta+tau/N);
  grids.push(a,b,[a.at(-1),b.at(-1)],[b[0],b[0].map(root),c[0].map(root),c[0]]);
  for(let j=0;j<2;j++)grids.push([[root(a[0][j]),root(b[0][j])],...a.map((p,l)=>[p[j],b[l][j]])]);
 }
 addPatches(work,grids,0xecc17a);
 lathe(work,[[10,-10],[R-2.5,-10],[R-2.5,10],[10,10],[10,-10]],0xc7904c);
 cyl(work,steel,0,0,0,10,25,'z');
 cyl(work,black,0,0,13,9,3,'z');cyl(work,shell,0,0,15,7,3,'z',7,6);
 for(let i=0;i<8;i++){
  const a=tau*i/8;cyl(work,iron,23*cos(a),23*sin(a),10.05,3,1,'z');
  cyl(work,i?steel:brass,23*cos(a),23*sin(a),10.7,2,1,'z',2,6);
 }
 batch(work);
}
function support(){
 box(bed,iron,0,-59,-20,212,16,146);box(bed,steel,0,-50,-20,211,4,144);
 box(bed,mint,0,-57,53,204,1.3,1);
 box(bed,shell,0,-7,-61,62,81,44);
 for(const [z,r,d,c] of [[-40,29,8,iron],[-34,28,5,mint],[-29,26,6,steel],[-23,21,6,black],[-16,18,8,steel]])cyl(bed,c,0,0,z,r,d,'z');
 box(bed,shell,81,22,-47,38,140,58);
 box(bed,blue,81,17,-17,33,119,2);
 for(let i=-34;i<70;i+=6)box(bed,iron,81,i,-15,24,2,2);
 box(bed,iron,81,92,-47,40,5,60);
 for(const x of [70,90])box(bed,steel,x,89,-15,6,6,110);
 box(slide,iron,80,94,0,32,7,38);
 for(const x of [68,92])cyl(slide,steel,x,77,0,3,33);
 batch(slide);
 batch(bed);
}
function spindle(){
 clear(head);
 // The axial slide carries the crossed-axis spindle and its tilt bearing.
 const e=V(0,0,1).applyAxisAngle(V(0,1,0),beta);
 const p=e.clone().multiplyScalar(hob?47:38);
 const arm=group(head);arm.rotation.y=beta;
 for(const [z,rad,len,c] of [[18,6,32,iron],[29,10,7,steel],[34,12,4,mint],[46,14,20,shell],[58,12,4,iron]])
  cyl(arm,c,0,0,z,rad,len,'z');
 batch(arm);
 box(head,steel,80,24,0,32,9,35);
 box(head,shell,(p.x+79)/2,24,0,83-p.x,11,26);
 box(head,iron,p.x,24,p.z/2,23,11,p.z+24);
 cyl(head,steel,p.x,16,p.z,10,9);
 batch(head);
}
function cutter(){
 clear(tool);spindle();
 const grids=[],core=r-2.4;
 const edges=[-1,1].map(h=>lin(18,v=>station(mix(tMin,tMax,v),h)));
 if(hob){
  // Axial section at tool azimuth zero. A radial flute interrupts
  // the screw between the back of each land and the next cutting edge.
  const step=tau*lead/count;
  for(let j=0;j<gashes;j++){
   const a=tau*j/gashes;
   for(let i=-9;i<=9;i++){
    const offset=i*step-lead*a;
    if(abs(offset)>19)continue;
    const ring=[...edges[0].slice().reverse(),...edges[1].map(p=>({...p,s:p.s+step}))];
    const tooth=lin(5,t=>{
     const angle=a-(1-t)*tau/gashes*.68;
     return ring.map(p=>rad(angle,p.rho-.28*(1-t),p.s+offset+lead*(a-angle)));
    });
    grids.push(tooth);
    for(const row of [tooth[0],tooth.at(-1)])grids.push(row.map(v=>[v,[v[0]*core/Math.hypot(v[0],v[1]),v[1]*core/Math.hypot(v[0],v[1]),v[2]]]));
   }
  }
  cyl(tool,blue,0,0,0,core,45,'z');
  for(const h of [-1,1])cyl(tool,steel,0,0,24*h,10,3,'z');
 }else{
  for(let i=0;i<count;i++){
   const a=tau*i/count;
   const body=lin(6,t=>{
    const z=10*t;
    const ring=[...edges[0].slice().reverse(),...edges[1].map(p=>({...p,angle:p.angle+tau/count}))];
    return ring.map(p=>rad(a+p.angle-z/lead,p.rho-.48*t,z));
   });
   grids.push(body);
   for(const row of [body[0],body.at(-1)]){
    grids.push(row.map(v=>[v,[v[0]*core/Math.hypot(v[0],v[1]),v[1]*core/Math.hypot(v[0],v[1]),v[2]]]));
   }
   for(const j of [0,body[0].length-1])grids.push(body.map(row=>[row[j],row[j].map((x,i)=>i===2?x:x*.88)]));
  }
  cyl(tool,blue,0,0,5,core,10,'z');
  cyl(tool,steel,0,0,-.8,11,2,'z');
  cyl(tool,black,0,0,-2,7,2,'z',7,6);
 }
 addPatches(tool,grids,0xa7e3ed);batch(tool);
}
let hand=1,time=.48,mode='machine',heading,elev,zoom,playing=true,dirty=true,drag;
let trace,events,travel,turns;
function setup(){
 count=Number($('tool').value);gashes=hob?Number($('angle').value):0;
 beta=hob?Math.acos(count/18):Number($('angle').value)/deg;
 cs=cos(beta);sn=sin(beta);k=count/N;r=count/cs;D=R+r;lead=r/Math.tan(beta);
 let a=.06,b=.34;
 for(let j=0;j<35;j++){
  const t=(a+b)/2;
  if(station(t,1).rho>r+2.35)a=t;else b=t;
 }
 tMin=(a+b)/2;
 cutter();paths();
 $('toolval').textContent=count;$('angleval').textContent=hob?gashes:(beta*deg).toFixed(0)+'°';
 $('ratio').textContent='One tool turn advances '+count+' work '+(count===1?'tooth':'teeth')+' ('+(360*k).toFixed(1)+'°).';
 $('slide').textContent=hob?'The hob lead angle is '+(90-beta*deg).toFixed(2)+'°. The synchronized rotations generate the spur profile.':'The crossed axes produce '+(tau*r*sn).toFixed(1)+' mm of axial sliding per tool turn at the pitch point, before feed.';
 $('edgeInfo').textContent='Active involute from radius '+(rb*Math.hypot(1,tMin)).toFixed(2)+' to 38 mm. Tool pitch diameter '+(2*r).toFixed(1)+' mm.';
 setView();
}
function paths(){
 trace=lin(160,u=>({...station(mix(tMin,tMax,u),hand),u}));
 // The conjugate profile moves through one tooth pitch periodically.
 // Index every radial gash crossing over the roll interval of one flank.
 events=[];
 if(hob)for(let i=1;i<trace.length;i++){
  const p=trace[i-1],q=trace[i],step=tau/gashes;
  const lo=min(p.angle,q.angle),hi=max(p.angle,q.angle);
  for(let j=Math.ceil(lo/step);j*step<hi;j++){
   const u=(j*step-p.angle)/(q.angle-p.angle);
   const v=mix(p.u,q.u,u);
   events.push({...station(mix(tMin,tMax,v),hand),u:v});
  }
 }
 updateFeed();
}
function updateFeed(){
 feed=Number($('feed').value);travel=28;turns=travel/(feed*k);
 $('feedval').textContent=feed+' mm';dirty=true;
}
// Angular velocities are +B about (sin A,0,cos A) and -kB about +Z.
// Use the axial lever from the cutter centre, not the world z coordinate.
function slidingSpeed(p,slideZ,n){
 const vx=cs*(D-p.y)-k*p.y,vy=(cs+k)*p.x-sn*(p.z-slideZ);
 const vz=sn*(p.y-D)-k*feed/tau;
 return tau*n*Math.hypot(vx,vy,vz)/1000;
}
function rates(now,f){
 const n=Number($('rpm').value);
 const speed=x=>x.toFixed(2)+' m/min';
 $('rpmval').textContent=n;
 $('workrpm').textContent='−'+(k*n).toFixed(1)+' rpm';
 $('rimSpeed').textContent=speed(tau*r*n/1000);
 $('workSpeed').textContent=speed(tau*R*k*n/1000);
 $('feedSpeed').textContent=(n*k*feed).toFixed(1)+' mm/min';
 $('pitchSpeed').textContent=speed(slidingSpeed({x:0,y:R,z:f},f,n));
 const values=now.slice().sort((a,b)=>a.u-b.u).map(p=>slidingSpeed(p,f,n).toFixed(2));
 $('sliding').textContent=values.length?values.join(' · ')+' m/min':'No contact';
 $('rateNote').textContent='Pitch sliding before feed is '+speed(tau*r*sn*n/1000)+
  '. Contacts run from root to tip. At 1×, playback is slowed 40 times.';
}
function configure(type){
 hob=type==='hob';time=.48;
 $('rates').hidden=hob;
 for(const b of $('process').children)b.classList.toggle('on',b.dataset.v===type);
 $('method').textContent=hob?'Gashed hob':'Crossed-axis skiving';
 $('intro').textContent=hob?'Each flute exposes a row of cutting edges on a helical thread. The hob turns in step with the work while the slide traverses the face.':'The pinion cutter rolls against the work at a shaft angle. The resulting sliding motion drives its leading edge across the tooth surface.';
 $('toolLabel').textContent=hob?'Starts':'Cutter teeth';$('setting').textContent=hob?'Flutes':'Shaft angle';
 Object.assign($('tool'),hob?{min:1,max:3,value:1}:{min:18,max:28,value:20});
 Object.assign($('angle'),hob?{min:8,max:16,value:12}:{min:15,max:35,value:25});
 $('reading').textContent=hob?'Mint is the continuous worm reference. Amber flashes at gash crossings, then fades. Dots in the history are individual generating events.':'The leading edge traces a curved path along the face. Amber marks all teeth generating this flank at the current spindle angles.';
 $('dot').textContent=hob?'● Recent gash crossing':'● Edge contact';
 document.title=(hob?'Spur gear hobbing':'Spur gear power skiving')+' · SpyGO';
 setup();
}
function setView(m=mode){
 mode=m;heading=m==='machine'?-.48:m==='mesh'?-.38:-.42;
 elev=m==='machine'?.28:m==='mesh'?.18:.10;zoom=1;dirty=true;
}
function choose(id,fn){
 const list=Array.from($(id).querySelectorAll('button'));
 for(const b of list)b.onclick=()=>{
  list.forEach(a=>a.classList.toggle('on',a===b));fn(b.dataset.v);dirty=true;
 };
}
choose('side',v=>{hand=Number(v);paths()});choose('views',setView);
choose('process',v=>{location.hash=v;configure(v)});
window.onhashchange=()=>{if((location.hash!=='#skive')!==hob)configure(location.hash==='#skive'?'skive':'hob')};
for(const id of ['tool','angle'])$(id).oninput=setup;
$('feed').oninput=updateFeed;
$('rpm').oninput=()=>dirty=true;
for(const [i,name] of ['Axial slide','Tool rotation','Work rotation','Shaft angle','Centre distance'].entries()){
 const a=document.createElement('div');a.className='joint';
 a.innerHTML='<b>'+('ZBCAX'[i])+'</b><span>'+name+'</span><output id="j'+i+'"></output>';
 $('joints').append(a);
}

function render(){
 const B=time*turns*tau,C=-k*B,f=travel*(.5-time);
 tool.rotation.set(0,beta,B%tau,'YXZ');tool.position.set(0,D,f);
 head.position.set(0,D,f);slide.position.z=f;work.rotation.z=C%tau;
 const body=tool.children[0].material;
 body.transparent=$('ghost').checked;body.opacity=body.transparent?.27:1;body.depthWrite=!body.transparent;
 $('time').value=round(time*20000);$('roll').textContent=f.toFixed(2)+' mm';
 $('stage').textContent=(abs(f)<=10?'Traverse':f>0?'Entry':'Exit')+' · '+(time*100).toFixed(0)+'%';
 [f,B*deg%360,C*deg%360,beta*deg,D].forEach((a,i)=>$('j'+i).textContent=a.toFixed(2)+(i===0||i===4?' mm':'°'));
 const history=[],now=[],guide=trace.map(p=>({...p,z:p.z+f})).filter(p=>abs(p.z)<=10);
 const currentWork=-C*N/tau;
 // j labels a work tooth. Its roll reaches sample p at work pitch j + p.offset.
 const offset=p=>.5-p.phase*N/tau;
 const at=(p,j)=>({...p,z:p.z+travel/2-feed*(j+offset(p))/N});
 const lo=min(offset(trace[0]),offset(trace.at(-1))),hi=max(offset(trace[0]),offset(trace.at(-1)));
 const first=max(-3,Math.floor(currentWork-travel*N/feed)-3);
 const step=max(1,Math.ceil(N/feed/4));
 for(let j=first;j<currentWork+4;j++){
  if(hob){
   for(const p of events){
    const age=currentWork-j-offset(p);
    if(age<0||j+offset(p)<0)continue;
    const h=at(p,j);
    if(abs(h.z)>10)continue;
    if(j%step===0)history.push([h]);
    if(age<count/gashes*.80)now.push({...h,fade:1-age*gashes/count});
   }
  }else{
   if(j%step===0){
    const row=trace.filter(p=>j+offset(p)>=0&&j+offset(p)<=currentWork).map(p=>at(p,j)).filter(p=>abs(p.z)<=10);
    if(row.length)history.push(row);
   }
   if(currentWork>=j+lo&&currentWork<=j+hi){
    let a=0,b=1;
    for(let n=0;n<22;n++){
     const u=(a+b)/2,p=station(mix(tMin,tMax,u),hand);
     if((offset(p)<currentWork-j)===(hand===-1))a=u;else b=u;
    }
    const p=station(mix(tMin,tMax,a),hand);
    if(abs(p.z+f)<=10)now.push({...p,z:p.z+f,u:a,fade:1});
   }
  }
 }
 if(!hob)rates(now,f);
 plot(guide,history,now);
 if(!renderer)return;
 clear(overlay);
 if($('show').checked){
  if(guide.length){
   const g=new T.BufferGeometry().setFromPoints(guide.map(p=>V(p.x,p.y,p.z)));
   const obj=new T.Line(g,new T.LineBasicMaterial({color:0x5affdf,depthTest:false,transparent:true}));
   obj.renderOrder=10;overlay.add(obj);
  }
  for(const p of now){
   const dot=mesh(overlay,new T.SphereGeometry(mode==='machine'?1.4:.6,12,8),new T.MeshBasicMaterial({
    color:0xffae35,depthTest:false,transparent:true,opacity:p.fade}),p.x,p.y,p.z);
   dot.renderOrder=12;
  }
 }
 bed.visible=head.visible=slide.visible=mode==='machine';
 const w=$('view').clientWidth,h=$('view').clientHeight;renderer.setSize(w,h,false);
 const aspect=w/h,half=(mode==='machine'?max(123,158/aspect):mode==='mesh'?max(66,72/aspect):max(18,26/aspect))/zoom;
 const center=mode==='machine'?V(0,14,-20):mode==='mesh'?V(0,21,0):V(0,R,f);
 camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();
 camera.position.copy(center).addScaledVector(V(sin(heading)*cos(elev),sin(elev),cos(heading)*cos(elev)),760);
 camera.lookAt(center);renderer.render(scene,camera);
}
function plot(guide,history,now){
 const graph=$('chart'),ctx=graph.getContext('2d'),w=graph.clientWidth,h=graph.clientHeight;
 if(graph.width!==w*2||graph.height!==h*2){graph.width=w*2;graph.height=h*2}
 ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,w,h);
 const l=41,r=w-6,t=6,b=h-23,X=z=>mix(l,r,(z+10)/20),Y=v=>mix(b,t,v);
 const bg=ctx.createLinearGradient(0,t,0,b);bg.addColorStop(0,'#17637a');bg.addColorStop(1,'#18314f');
 ctx.fillStyle=bg;ctx.fillRect(l,t,r-l,b-t);
 ctx.font='11px system-ui';ctx.fillStyle='#c2d7e8';
 for(const [x,y,s] of [[4,15,'Tip'],[4,b,'Form'],[l,b+17,'−10'],[r-22,b+17,'+10'],[(r+l)/2-20,b+17,'Z (mm)']])ctx.fillText(s,x,y);
 function curve(pts,color,width){
  ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;
  pts.forEach(a=>ctx.lineTo(X(a.z),Y(a.u)));ctx.stroke();
 }
 if($('family').checked)for(const row of history){
  if(hob){ctx.fillStyle='#c2e6f4a0';ctx.fillRect(X(row[0].z)-1,Y(row[0].u)-1,2,2)}
  else curve(row,'#d0effc66',1);
 }
 curve(guide,'#78ffe1',2.4);
 for(const a of now){
  ctx.globalAlpha=a.fade;ctx.beginPath();ctx.arc(X(a.z),Y(a.u),4,0,tau);ctx.fillStyle='#ffbf59';ctx.fill();
 }
 ctx.globalAlpha=1;
}
function play(b){
 playing=b;$('play').textContent=b?'Ⅱ':'▶';$('play').setAttribute('aria-label',b?'Pause':'Play');
}
$('time').oninput=e=>{play(false);time=Number(e.target.value)/20000;dirty=true};
$('play').onclick=()=>play(!playing);
$('start').onclick=()=>{time=0;dirty=true};
for(const id of ['ghost','family','show'])$(id).oninput=()=>dirty=true;
$('reset').onclick=()=>setView();
$('view').onpointerdown=e=>{drag=[e.clientX,e.clientY,heading,elev];e.target.setPointerCapture(e.pointerId)};
$('view').onpointermove=e=>{
 if(!drag)return;
 heading=drag[2]-(e.clientX-drag[0])*.009;elev=clamp(drag[3]+(e.clientY-drag[1])*.009,-1.5,1.5);dirty=true;
};
$('view').onlostpointercapture=()=>drag=null;
$('view').onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0012),.42,6);dirty=true};
new ResizeObserver(()=>dirty=true).observe($('scene'));
let last=performance.now();
function frame(now){
 const dt=clamp((now-last)/1000,0,.12)*Number($('speed').value);last=now;
 if(playing)time=(time+dt/(hob?max(18,turns*.27):turns*60*40/Number($('rpm').value)))%1;
 if(playing||dirty){render();dirty=false}
 requestAnimationFrame(frame);
}
support();configure(location.hash==='#skive'?'skive':'hob');gear();requestAnimationFrame(frame);
