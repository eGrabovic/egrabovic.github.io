'use strict';
const machine=group(scene),base=group(machine),X=group(machine),B=group(X),A=group(B),
 Y=group(machine),Z=group(Y),C=group(Z),blank=group(A),cup=group(C),surface=group(scene);
const assemblies=[X,Y,Z,A,B,C];
const cradle=buildCradle();
let classic=true;
const hardware=[];
function buildMachine(){
 // Slab, levelling feet, moving table, rails and the X ball screw.
 box(base,iron,-11,-116,-22,314,26,202);
 box(base,steel,-11,-101,-22,312,5,199);
 box(base,black,-11,-110,79,302,9,2);
 box(base,mint,-11,-109,80,302,2,2);
 for(const x of [-145,122])for(const z of [-97,56]){
  cyl(base,black,x,-134,z,12,10);cyl(base,steel,x,-130,z,9,6);
 }
 for(const x of [-31,41]){
  box(base,iron,x,-97,-26,13,5,175);
  box(base,edge,x,-93,-26,9,5,175);
  for(let j=0;j<14;j++)cyl(base,black,x,-90,-106+j*12,1,1);
  for(const z of [-36,16])box(X,steel,x,-89,z,16,9,22);
 }
 cyl(base,steel,4,-92,-23,3,155,'z');
 for(let i=-95;i<48;i+=4)cyl(base,edge,4,-92,i,3.3,1,'z',3.3,12);
 box(base,iron,4,-91,55,17,15,14);
 box(X,steel,3,-82,-10,99,10,90);
 cyl(X,black,0,-75,0,39,7);cyl(X,mint,0,-72,0,39.4,1.4);
 cyl(B,steel,0,-68,0,38,7);
 for(let i=0;i<24;i++)cyl(B,black,33*cos(tau*i/24),-64,33*sin(tau*i/24),1.25,1);
 // Trunnion arm and work spindle bearing block.
 box(B,iron,0,-60,52,54,10,122);
 box(B,shell,0,-38,91,47,37,44);
 box(B,steel,0,-25,92,48,5,47);
 box(B,shell,0,0,90,54,54,53);
 for(const x of [-25,25])box(B,steel,x,-19,85,5,67,48);
 cyl(B,iron,0,0,124,21,24,'z');
 for(let z=116;z<=133;z+=4)cyl(B,steel,0,0,z,22,1.5,'z');
 cyl(B,black,0,0,138,20,6,'z');
 for(const [z,r,d,c] of [[63,26,5,steel],[59,22,4,black],[56,20,2,mint]])cyl(B,c,0,0,z,r,d,'z');
 for(const [z,r,d,c] of [[51,18,8,steel],[45,15,6,iron],[39,12,7,edge],[31,6,16,iron]])cyl(A,c,0,0,z,r,d,'z');
 for(let j=0;j<8;j++)cyl(A,j?black:brass,15*cos(j*PI/4),15*sin(j*PI/4),46,1.6,2,'z');
 // Fixed column and vertical guides.
 box(base,iron,-119,-93,0,86,12,104);
 box(base,shell,-129,0,0,57,177,89);
 box(base,steel,-129,90,0,60,7,92);
 box(base,iron,-129,96,0,50,5,84);
 box(base,blue,-129,0,45,46,167,3);
 box(base,iron,-129,0,47,36,151,1);
 for(let y=-66;y<=68;y+=7)box(base,steel,-129,y,48,29,2,2);
 for(const z of [-30,30]){
  box(base,iron,-99,0,z,8,169,16);
  box(base,edge,-94,0,z,5,169,9);
  for(let i=-78;i<80;i+=12)cyl(base,iron,-91,i,z,1.2,1,'x');
  box(Y,steel,-89,0,z,9,59,15);
 }
 cyl(base,steel,-95,0,0,4,173);
 for(let j=-80;j<=80;j+=4)cyl(base,edge,-95,j,0,4.4,1,'y',4.4,12);
 cyl(base,iron,-104,102,0,11,14);cyl(base,mint,-104,109,0,11,2);
 box(Y,iron,-78,0,0,19,68,81);
 box(Y,shell,-64,0,0,23,61,73);
 for(const y of [-25,25])for(const z of [-29,29])cyl(Y,iron,-52,y,z,2.5,2,'x',2.5,6);
 for(const [x,r,d,c] of [[-60,25,48,steel],[-44,26,10,iron],[-38,26,3,mint],[-32,23,10,steel],[-26,19,4,black]])cyl(Z,c,x,0,0,r,d,'x');
 for(const [x,r,d,c] of [[-21,16,7,steel],[-16,18,4,iron],[-13,20,3,edge]])cyl(C,c,x,0,0,r,d,'x');
 for(let j=0;j<10;j++)cyl(C,j?iron:brass,-11,16*cos(j*tau/10),16*sin(j*tau/10),1.5,2,'x');
 // Operator pendant on the stationary bed.
 cyl(base,iron,130,-47,43,4,105);
 box(base,black,121,13,45,41,61,10);
 box(base,shell,121,13,51,39,58,4);
 box(base,iron,121,23,54,34,29,3);
 box(base,blue,121,23,56,30,25,1);
 for(let j=0;j<5;j++)box(base,j?edge:mint,118,31-j*4,57,16+j*1.5,1,1);
 for(let i=0;i<6;i++)for(let j=0;j<3;j++)box(base,i===5?mint:steel,107+4*i,4-4*j,54,3,3,2);
 cyl(base,brass,134,0,54,5,3,'z');cyl(base,red,134,0,57,3.4,5,'z');
 box(base,mint,121,-11,54,33,1.8,1);
 for(const p of [base,...assemblies])hardware.push(batch(p));
}
buildMachine();

function rz([x,y,z],a){return [x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z]}
function workpiece(){
 clear(blank);clear(cup);
 const n=part.teeth,step=tau/n,lo=part.convex.xyz,hi=part.concave.xyz;
 // Bridge the slot bottom, top land and both end faces.
 const sign=member==='pinion'?1:-1;
 const grids=[lo,hi,lo.map((row,i)=>[row[0],hi[i][0]]),
              hi.map((row,i)=>[row.at(-1),rz(lo[i].at(-1),sign*step)])];
 for(const i of [0,lo.length-1]){
  const a=hi[i],b=lo[i].map(p=>rz(p,sign*step));
  grids.push(a.map((p,j)=>[p,b[j]]));
 }
 const root=lo.map((a,i)=>[a[0],hi[i][0],rz(a[0],sign*step)]);
 const pos=[],indices=[];
 for(const grid of grids){
  const g=patch(grid),v=g.attributes.position.array;
  for(let j=0;j<n;j++){
   const off=pos.length/3;
   for(let i=0;i<v.length;i+=3)pos.push(...rz(v.subarray(i,i+3),step*j));
   for(const a of g.index.array)indices.push(a+off);
  }
  g.dispose();
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(indices);g.computeVertexNormals();
 mesh(blank,g,mat(0xe5bc77,{metalness:.38,roughness:.42}));
 const polar=p=>[Math.hypot(p[0],p[1]),p[2]],body=part.blank;
 lathe(blank,[polar(root[0][0]),polar(root.at(-1)[0]),[body[2][1],body[2][0]],
    [5.8,body[2][0]],[5.8,body[4][0]],[body[5][1],body[5][0]],polar(root[0][0])],0xb98748);
 const prof=model.wheel,side=flank==='concave'?1:-1,r=prof[0][0],end=prof.at(-1);
 cup.rotation.y=PI/2;
 lathe(cup,[...prof,[r-side*1.25,end[1]],[r-side*.12,0],prof[0]],0xc3e6ee);
 lathe(cup,[[end[0],end[1]],[end[0]+side*.5,-9],[r-side*2,-9],[r-side*1.25,end[1]],[end[0],end[1]]],0x207889);
 lathe(cup,[[r+1.6,-9],[r+1.6,-11],[17,-14],[6,-14],[6,-9],[r+1.6,-9]],0x557a90);
 for(let j=0;j<12;j++){
  const a=j*tau/12;
  cyl(cup,j?iron:brass,21*cos(a),21*sin(a),-8.8,1.4,.7,'z');
 }
 box(cup,brass,r,0,-9.8,4,2,3);
 batch(cup);
}

const sliders=['Profile crown','Tip relief','Root relief','Lead crown','Toe relief','Heel relief','Twist'];
const example=[3,2,1,4,2,2,1];
const axes=['Work slide','Vertical carriage','Wheel infeed','Work spindle','Swivel table'];
const names='XYZABC',descriptions=[
 'X moves the work table horizontally on the bed rails.',
 'Y lifts the spindle carriage along the column.',
 'Z advances the cup toward the work and retracts for indexing.',
 'A rolls the blank during generation and indexes between slots.',
 'B sets the shaft angle. Small fitted swivel corrections vary with roll.',
 'C rotates the dressed cup. Its rotational phase is free.'];
let member='pinion',side='drive',mode='machine',metric='removal',part,flank,model,
 coeff,fields,corrected,points,width,height,limit,selected=-1,dirty=true;
let playing=true,time=.363,slot=0,spin=0,angle,elevation,zoom,drag;
let rows,cols,activeMesh,heat,lines,hot,nominal,reference,mark;
const vecDot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const poly=(a,q)=>a.reduceRight((s,v)=>s*q+v,0);
function choose(id,fn){
 const buttons=Array.from($(id).querySelectorAll('button'));
 for(const b of buttons)b.onclick=()=>{
  for(const a of buttons)a.classList.toggle('on',a===b);
  fn(b.dataset.v);dirty=true;
 };
}
function setView(m=mode){
 mode=m;angle=m==='machine'?(classic?.72:.18):m==='wheel'?.06:0;
 elevation=m==='machine'?.32:m==='wheel'?(member==='pinion'?-1.15:1.15):.49;zoom=m==='wheel'?1.1:1;
 $('labels').disabled=m!=='machine';$('ghost').disabled=m==='flank';
 dirty=true;
}
function toggleJoint(i){
 selected=selected===i?-1:i;
 for(let j=0;j<(classic?9:5);j++){
  $('joint'+j).classList.toggle('on',selected===j);
  if(!classic)hardware[j+1].material.emissive.set(j===selected?0x08766f:0);
 }
 $('jointHint').textContent=(classic?cradle.tips:descriptions)[selected]||'Select a joint to highlight the assembly and its axis.';
 dirty=true;
}
function setMachine(type='cradle'){
 classic=type==='cradle';
 for(const b of $('layout').children)b.setAttribute('aria-pressed',String(b.dataset.v===type));
 (classic?cradle.work:A).add(blank);
 (classic?cradle.wheel:C).add(cup);
 $('motionText').textContent=classic?
  'The drum rolls the eccentric wheel head as the work spindle turns. The sliding base withdraws the work for indexing. Free wheel spin is separate from the nine settings. Select a joint to see its axis.':
  'X carries the B swivel and A work spindle. Y carries the Z ram and wheel spindle. The five positioning axes reproduce the cradle motion. The wheel retracts for indexing.';
 $('joints').replaceChildren();
 const titles=classic?cradle.titles:axes,codes=classic?cradle.codes:names;
 titles.forEach((title,j)=>{
  const b=document.createElement('button');b.className='joint';b.id='joint'+j;
  b.innerHTML='<b>'+codes[j]+'</b><span>'+title+'</span><output id="j'+j+'"></output>';
  if(classic){
   b.firstChild.style.background=j<4?'#164244':'#463529';
   b.firstChild.style.color=j<4?'#62e8dd':'#ffbd66';
  }
  $('joints').append(b);b.onclick=()=>toggleJoint(j);
 });
 toggleJoint(-1);setView();recompute();
}
choose('layout',setMachine);
sliders.forEach((s,j)=>{
 if(j===0||j===3||j===6){
  const h=document.createElement('h3');h.textContent=j===0?'Profile · form to tip':j===3?'Lead · toe to heel':'Flank twist';$('knobs').append(h);
 }
 const label=document.createElement('label');label.className='knob';
 label.innerHTML='<span>'+s+'</span><input id="s'+j+'" type="range" min="'+(j===6?-4:0)+'" max="'+(j===6?4:8)+'" step=".5" value="'+example[j]+'"><output id="o'+j+'"></output>';
 $('knobs').append(label);$('s'+j).oninput=recompute;
});
function settings(){
 part=geometry[member];flank=side==='drive'?part.drive:(part.drive==='concave'?'convex':'concave');
 model=part[flank];[rows,cols]=model.shape;
 $('info').textContent=flank[0].toUpperCase()+flank.slice(1)+' · Ø '+(model.wheel[0][0]*2).toFixed(2)+' mm cup at the edge';
 slot=0;workpiece();recompute();if(mode==='wheel')setView();
}
function color(t){
 const ramp=[[41,68,122],[20,116,148],[71,209,189],[255,221,125]];
 const f=clamp(t)*3,i=min(2,Math.floor(f));return ramp[i].map((x,j)=>round(mix(x,ramp[i+1][j],f-i)));
}
function fieldAt(field,u,v){
 const x=u*(rows-1),y=v*(cols-1),i=min(rows-2,Math.floor(x)),j=min(cols-2,Math.floor(y));
 const k=i*cols+j;
 return mix(mix(field[k],field[k+1],y-j),mix(field[k+cols],field[k+cols+1],y-j),x-i);
}
function palette(){
 const field=fields[metric],lo=min(...field,0),hi=max(...field,0);
 limit=[lo,hi];
 const norm=v=>(v-lo)/max(1e-8,hi-lo);
 heat=document.createElement('canvas');heat.width=360;heat.height=130;
 const c=heat.getContext('2d'),im=c.createImageData(360,130);
 for(let j=0;j<130;j++)for(let i=0;i<360;i++)
  im.data.set([...color(norm(fieldAt(field,i/359,1-j/129))),255],4*(j*360+i));
 c.putImageData(im,0,0);
 $('low').textContent=lo.toFixed(1)+' µm';$('high').textContent=hi.toFixed(1)+' µm';
 $('metric').textContent={error:'Fit minus target',target:'Requested removal',removal:'Predicted removal'}[metric];
 const rgb=field.flatMap(t=>new T.Color('rgb('+color(norm(t)).join(',')+')').toArray());
 activeMesh.geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));dirty=true;
}
// A level set of generating roll on the working grid is a contact line.
// Clip it triangle by triangle, including partial lines at the boundaries.
function contour(field,phi){
 const result=[];
 function tri(a,b,c){
  const line=[];
  for(const [j,k] of [[a,b],[b,c],[c,a]]){
   if((field[j]<phi)===(field[k]<phi))continue;
   const t=(phi-field[j])/(field[k]-field[j]);
   const u=mix(Math.floor(j/cols),Math.floor(k/cols),t)/(rows-1);
   const v=mix(j%cols,k%cols,t)/(cols-1);
   line.push([u,v,...points[j].map((p,l)=>mix(p,points[k][l],t))]);
  }
  if(line.length===2)result.push(...line);
 }
 for(let i=0;i<rows-1;i++)for(let j=0;j<cols-1;j++){
  const a=i*cols+j;tri(a,a+cols,a+cols+1);tri(a,a+cols+1,a+1);
 }
 return result;
}
function recompute(){
 const input=sliders.map((_,j)=>Number($('s'+j).value));
 input.forEach((v,j)=>$('o'+j).textContent=v.toFixed(1)+' µm');
 const apply=a=>a.map(row=>vecDot(row,input));
 coeff=apply(model.fit);
 const delta=apply(model.shift);
 corrected=model.phi.map((v,i)=>v+delta[i]);
 const relief=x=>max(0,2*x-1)**2;
 const target=model.phi.map((_,i)=>{
  const x=2*(i%cols)/(cols-1)-1,y=2*Math.floor(i/cols)/(rows-1)-1;
  return vecDot([x*x,relief(x),relief(-x),y*y,relief(-y),relief(y),x*y],input);
 });
 const removal=apply(model.removal),error=removal.map((x,i)=>x-target[i]);
 fields={removal,target,error};
 $('rms').textContent='RMS error '+Math.sqrt(vecDot(error,error)/error.length).toFixed(2)+' µm';
 $('fit').textContent='Peak roll shift '+(max(...delta.map(abs))*deg).toFixed(3)+'° · dressing and '+(classic?'Xb / Xp / γ':'Z / B')+' corrections.';
 clear(surface);
 const raw=model.xyz.flatMap(row=>row.slice(model.first));
 points=raw.map((p,i)=>p.map((x,j)=>x+model.normals[i][j]*removal[i]/1000));
 const grid=Array.from({length:rows},(_,i)=>Array.from({length:cols},(_,j)=>develop(i/(rows-1),j/(cols-1))));
 activeMesh=mesh(surface,patch(grid),mat(0xffffff,{vertexColors:true,metalness:.03}));
 lines=Array.from({length:13},(_,i)=>contour(corrected,mix(...model.range,(i+.5)/13)));
 updateGain();palette();
}
function develop(u,v){return [(u-.5)*15,(v-.5)*5,-fieldAt(fields.removal,u,v)*.091]}
function updateGain(){
 const gain=Number($('gain').value);
 reference=corrected.map((v,i)=>mix(model.phi[i],v,gain));
 mark=Array.from({length:13},(_,i)=>contour(reference,mix(...model.range,(i+.5)/13)));
 dirty=true;
}
const drawGroup=group(scene);
function stroke(parent,pts,color,alpha=1){
 if(!pts.length)return;
 const g=new T.BufferGeometry().setFromPoints(pts);
 const line=new T.LineSegments(g,new T.LineBasicMaterial({color,transparent:true,opacity:alpha,depthTest:false,depthWrite:false}));
 line.renderOrder=10;parent.add(line);
}
function chart(phi,cut){
 const c=$('chart').getContext('2d'),w=$('chart').clientWidth,h=$('chart').clientHeight;
 const ratio=min(2,devicePixelRatio);
 if(c.canvas.width!==round(w*ratio)||c.canvas.height!==round(h*ratio)){
  c.canvas.width=round(w*ratio);c.canvas.height=round(h*ratio);
 }
 c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h);
 const l=41,r=w-6,b=h-23,t=6;
 c.drawImage(heat,l,t,r-l,b-t);
 c.font='11px system-ui';c.fillStyle='#bdd0e2';
 for(const [x,y,s] of [[4,15,'Tip'],[4,b,'Form'],[l,b+17,'Toe'],[r-22,b+17,'Heel'],[(l+r)/2-23,b+17,'Midface']])c.fillText(s,x,y);
 function path(pts,col,width,dashed=false){
  c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.lineCap='round';
  let i=0;
  for(const [u,v] of pts){
   const f=i++%2?'lineTo':'moveTo';
   c[dashed&&!(Math.floor(v*30)%2)?'moveTo':f](mix(l,r,u),mix(b,t,v));
  }
  c.stroke();
 }
 if($('family').checked)for(const p of mark)path(p,'#e1faff88',1);
 if(cut){
  if($('nominal').checked)path(nominal,'#ffb351',2.2,true);
  const a=contour(reference,phi);
  path(a,'#0b172a',4);path(a,'white',2.25);
 }
}
// For the rotationally symmetric cup, preserve three centre coordinates
// and two coordinates of the spindle direction. The nearby A branch
// avoids unwinding the table when the work passes +/- 180 degrees.
function fiveAxis(){
 const G=cradle.work.matrixWorld.clone().invert().multiply(cradle.wheel.matrixWorld);
 const t=V().setFromMatrixPosition(G),n=V(1,0,0).transformDirection(G);
 let a=Math.atan2(n.y,-n.x);
 a+=tau*round((cradle.work.rotation.z-a)/tau);
 const b=PI-Math.asin(clamp(n.z,-1,1));
 const p=t.clone().applyAxisAngle(V(0,0,1),a).applyAxisAngle(V(0,1,0),b);
 const pose=[-p.z,p.y,p.x,a,b];
 const fmt=(v,j)=>v.toFixed(j);
 $('relative').innerHTML='Centre ('+t.toArray().map(x=>fmt(x,3)).join(', ')+') mm<br>Axis ('+
   n.toArray().map(x=>fmt(x,5)).join(', ')+')';
 $('converted').innerHTML=pose.slice(0,3).map((v,i)=>names[i]+' '+fmt(v,3)).join(' · ')+
   ' mm<br>A '+fmt(a*deg,3)+'° · B '+fmt(b*deg,3)+'°';
 return pose;
}
function cycle(){
 const progress=clamp(time/.72),back=clamp((time-.79)/.14),smooth=t=>t*t*(3-2*t);
 const f=progress-smooth(back);
 const q=2*f-1;
 const infeed=poly(coeff.slice(4,11),q)*.001-21*smooth(clamp(min((time-.72)/.07,(1-time)/.07)));
 const index=(slot+smooth(back))*tau/part.teeth;
 const swing=poly(coeff.slice(11),q)/30000;
 const phi=mix(...model.range,f),cut=time<=.72;
 const chain=cradle.pose(model.settings,phi,infeed,swing,index,spin);
 const pose=fiveAxis();
 $('spinReadout').textContent=(spin*deg).toFixed(1)+'°';
 X.position.z=pose[0];Y.position.y=pose[1];Z.position.x=pose[2];
 A.rotation.z=pose[3];B.rotation.y=pose[4];C.rotation.x=spin;
 const state=cut?'Generating':time<.79?'Retract':time<.93?'Index':'Approach';
 $('stage').textContent=state+' · Slot '+(slot+1)+' / '+part.teeth;
 $('time').value=round(time*1000);$('roll').textContent='φ '+(deg*phi).toFixed(1)+'°';
 const readings=classic?chain:pose;
 readings.forEach((x,i)=>{
  const linear=classic?[1,4,5,7].includes(i):i<3;
  $('j'+i).textContent=linear?x.toFixed(3)+' mm':(x*deg).toFixed(3)+'°';
 });
 hot=cut?contour(corrected,phi):[];nominal=cut?contour(model.phi,phi):[];
 chart(phi,cut);
}

const overlay=document.createElement('canvas');$('overlay').append(overlay);
function labels(){
 const c=overlay.getContext('2d'),d=min(devicePixelRatio,2);
 overlay.width=round(width*d);overlay.height=round(height*d);c.scale(d,d);
 if(!$('labels').checked||mode!=='machine')return;
 const offsets=classic?cradle.anchors:[[3,-79,24],[-68,24,32],[-42,20,0],[0,13,46],[18,-63,0],[-13,0,20]];
 const pins=classic?cradle.pins:[[.42,.84],[.14,.16],[.33,.12],[.75,.19],[.77,.76],[.24,.64]];
 for(let j=0;j<(classic?9:5);j++){
  const point=V(...offsets[j]);
  const a=(classic?cradle.links:assemblies)[j];
  if(classic?j===8:j===3||j===5)point.add(a.position).applyMatrix4(a.parent.matrixWorld);else a.localToWorld(point);
  point.project(camera);
  const x=(1+point.x)*width/2,y=(1-point.y)*height/2;
  if(x<0||x>width||y<0||y>height)continue;
  const px=pins[j][0]*width,py=pins[j][1]*height;
  const codes=classic?cradle.codes:names;
  const title=classic?['Cradle','Radial','Swivel','Tilt','Base','Offset','Root','Head','Work']:['Slide','Lift','Infeed','Work','Swivel','Cup'];
  const text=codes[j]+(width>590?'  '+title[j]:'');
  c.font='600 12px system-ui';c.textAlign='center';
  const w=c.measureText(text).width+18,col=j<(classic?4:3)?'#5df2db':'#ffc470';
  c.strokeStyle=col;c.lineWidth=j===selected?2:1;
  c.beginPath();c.moveTo(x,y);c.lineTo(px,py);c.stroke();
  c.fillStyle=col;c.beginPath();c.arc(x,y,3,0,tau);c.fill();
  c.fillStyle='#0a1525ed';c.beginPath();c.roundRect(px-w/2,py-12,w,24,6);c.fill();c.stroke();
  c.fillStyle=col;c.fillText(text,px,py+4);
 }
}
function draw(){
 cycle();
 if(!renderer)return;
 width=$('scene').clientWidth;height=$('scene').clientHeight;
 renderer.setSize(width,height,false);
 machine.visible=!classic&&mode!=='flank';surface.visible=mode==='flank';
 cradle.root.visible=classic&&mode!=='flank';
 if(classic)cradle.show(mode,$('ghost').checked,selected);
 hardware.forEach((g,j)=>g.visible=mode==='machine'||j===4||j===6);
 const ghost=$('ghost').checked;
 for(const item of [cup.children[0],hardware[6]]){
  item.material.transparent=ghost;item.material.opacity=ghost?.24:1;item.material.depthWrite=!ghost;
 }
 const aspect=width/height;
 const half=(mode==='machine'?max(162,211/aspect):mode==='wheel'?max(51,76/aspect):max(5,9/aspect))/zoom;
 camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();
 const center=mode==='machine'?V(-10,-22,-22):mode==='wheel'?(classic?
  cradle.work.getWorldPosition(V()).lerp(cradle.wheel.getWorldPosition(V()),.5):V(0,Y.position.y*.5,-4)):V(0,0,0);
 camera.position.copy(center).addScaledVector(V(sin(angle)*cos(elevation),sin(elevation),cos(angle)*cos(elevation)),800);
 camera.lookAt(center);camera.updateMatrixWorld();machine.updateMatrixWorld(true);
 clear(drawGroup);
 const workTransform=(classic?cradle.work:A).matrixWorld.clone().multiply(new T.Matrix4().makeRotationZ(-slot*tau/part.teeth));
 if(classic&&selected>=0&&mode==='machine'){
  // Draw only the selected axis, leaving the mechanism visible.
  const link=cradle.links[selected],a=V(...cradle.anchors[selected]);
  const dir=V(...[[1,0,0],[0,0,1],[1,0,0],[0,0,1],[1,0,0],[0,1,0],[0,1,0],[0,0,1],[0,0,1]][selected]);
  if(![1,4,5,7].includes(selected))a.copy(dir.clone().multiplyScalar(a.dot(dir)));
  const pts=[];
  const toWorld=v=>link.localToWorld(v);
  for(let n=-60;n<60;n+=8)pts.push(toWorld(a.clone().addScaledVector(dir,n)),toWorld(a.clone().addScaledVector(dir,n+5)));
  stroke(drawGroup,pts,0xffffff);
 }
 const project=([u,v,x,y,z])=>mode==='flank'?V(...develop(u,v)):V(x,y,z).applyMatrix4(workTransform);
 if(mode==='flank'||mode==='wheel'){
  if($('family').checked)stroke(drawGroup,lines.flat().map(project),0xc0eaf8,.38);
  if($('nominal').checked)stroke(drawGroup,nominal.map(project),0xffb351);
 }
 const path=hot.map(project);
 stroke(drawGroup,path,0xffffff);
 if(path.length){
  const pos=new T.BufferGeometry().setFromPoints(path);
  const dots=new T.Points(pos,new T.PointsMaterial({color:0x5fffe3,size:mode==='machine'?3:4,
    sizeAttenuation:false,depthTest:false,transparent:true}));
  dots.renderOrder=12;drawGroup.add(dots);
 }
 renderer.render(scene,camera);labels();
}
choose('modes',m=>setView(m));
choose('part',m=>{member=m;settings()});
choose('side',s=>{side=s;settings()});
choose('measure',s=>{metric=s;palette()});
$('gain').onchange=updateGain;
for(const id of ['nominal','family','labels','ghost'])$(id).onchange=()=>dirty=true;
$('reset').onclick=()=>setView();
$('zero').onclick=()=>{sliders.forEach((_,i)=>$('s'+i).value=0);recompute()};
$('example').onclick=()=>{example.forEach((x,i)=>$('s'+i).value=x);recompute()};
function play(b){
 playing=b;$('play').textContent=b?'Ⅱ':'▶';$('play').setAttribute('aria-label',b?'Pause':'Play');
}
$('time').oninput=e=>{play(false);time=Number(e.target.value)/1000;dirty=true};
$('play').onclick=()=>play(!playing);
$('start').onclick=()=>{time=slot=spin=0;dirty=true};
$('view').onpointerdown=e=>{drag=[e.clientX,e.clientY,angle,elevation];e.target.setPointerCapture(e.pointerId)};
$('view').onpointermove=e=>{
 if(!drag)return;
 angle=drag[2]-(e.clientX-drag[0])*.009;elevation=clamp(drag[3]+(e.clientY-drag[1])*.009,-1.5,1.5);dirty=true;
};
$('view').onlostpointercapture=()=>drag=null;
$('view').onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0012),.42,6);dirty=true};
new ResizeObserver(()=>dirty=true).observe($('scene'));
let last=performance.now();
function frame(now){
 const dt=clamp((now-last)/1000,0,.12)*Number($('speed').value);last=now;
 if(playing){
  time+=dt/13;spin=(spin+dt*tau*.83)%tau;
  if(time>1){time-=1;slot=(slot+1)%part.teeth}
 }
 if(playing||dirty){draw();dirty=false}
 requestAnimationFrame(frame);
}
settings();setMachine();requestAnimationFrame(frame);
