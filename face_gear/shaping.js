'use strict';
// Reference axes intersect at the origin. Angular velocities are +X for
// the cutter and +Y for the work, with wg/ws = k at the pitch point.
const teeth=84,shaper=24,k=shaper/teeth,alpha=PI/9,rb=24*cos(alpha);
const pitch=tau/shaper,delta=pitch/4+Math.tan(alpha)-alpha;
const q=x=>Math.acos(rb/(k*x));
const outer=Math.sqrt((26/rb)**2-1);
const rollAt=(x,t,h)=>h*(t-delta-q(x));
const tip=x=>(23/rb-cos(q(x)))/sin(q(x));
function involute(t,phase,h,x){
 const theta=phase+h*(delta-t+Math.atan(t)),rho=rb*Math.hypot(1,t);
 return [x,-rho*cos(theta),-rho*sin(theta)];
}
// n dot (ex cross p - k ey cross p) = 0 gives
// cos(phase + h*(delta-t)) = rb/(k*x), with h = +/- 1.
function envelope(x,t,h){
 const phi=rollAt(x,t,h);
 return V(...involute(t,phi,h,x)).applyAxisAngle(V(0,1,0),-k*phi).toArray();
}
const lin=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));
const bed=group(scene),ram=group(scene),tool=group(ram),face=group(scene);
const rotY=([x,y,z],a)=>[x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a)];
const rotX=([x,y,z],a)=>[x,y*cos(a)-z*sin(a),y*sin(a)+z*cos(a)];
function pattern(parent,n,grids,c,rot){
 const vs=[],is=[];
 for(const a of grids){
  const g=patch(a),p=g.attributes.position.array;
  for(let j=0;j<n;j++){
   const off=vs.length/3;
   for(let i=0;i<p.length;i+=3)vs.push(...rot(p.subarray(i,i+3),j*tau/n));
   for(const v of g.index.array)is.push(off+v);
  }
  g.dispose();
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(vs,3));geo.setIndex(is);geo.computeVertexNormals();
 return mesh(parent,geo,c);
}
function gear(){
 const [a,b]=[1,-1].map(h=>lin(14,u=>{
  const x=mix(82,90,u);
  return lin(10,v=>envelope(x,mix(outer,tip(x),v),h));
 }));
 const next=p=>rotY(p,tau/teeth);
 const floor=a.map((row,i)=>[row[0],b[i][0]]),top=a.map((row,i)=>[row.at(-1),next(b[i].at(-1))]);
 const walls=[];
 for(const i of [0,a.length-1]){
  const side=a[i].map((p,j)=>[p,next(b[i][j])]);
  const bottom=p=>[p[0],-29,p[2]];
  walls.push(side,[side[0],side[0].map(bottom)],[floor[i],floor[i].map(bottom)]);
 }
 pattern(face,teeth,[a,b,floor,top,...walls],0xe8bd77,rotY);
 const body=lathe(face,[[82,-29],[90,-29],[90,-34],[87,-36],[31,-36],[28,-34],[28,-31],[80,-31],[82,-29]],0xb98441);
 body.rotation.x=-PI/2;
 for(let i=0;i<12;i++){
  const t=tau*i/12;
  cyl(face,iron,60*cos(t),-30.8,60*sin(t),6,1);
  cyl(face,steel,60*cos(t),-30.2,60*sin(t),4,1,'y',4,6);
 }
 cyl(face,steel,0,-38,0,85,5);cyl(face,iron,0,-42,0,76,4);cyl(face,mint,0,-44,0,76,1);
 cyl(face,iron,0,-32,0,27,12);cyl(face,steel,0,-26,0,22,3);
}
function cutter(){
 const [a,b]=[1,-1].map(h=>lin(18,v=>[0,10].map(x=>involute(mix(0,outer,v),0,h,x))));
 const next=p=>rotX(p,pitch);
 const ends=[0,1].map(i=>a.map((row,j)=>[row[i],b[j][i]]));
 const bottom=p=>[p[0],p[1]*.957,p[2]*.957];
 const bases=[a[0],a[0].map(bottom),b[0].map(p=>next(bottom(p))),b[0].map(next)];
 const caps=[0,1].map(i=>[a[0][i],b[0][i]].map(p=>[p,bottom(p)]));
 pattern(tool,shaper,[a,b,[a.at(-1),b.at(-1)],bases,...ends,...caps],0x97d8e5,rotX);
 cyl(tool,steel,5.1,0,0,21.6,10,'x');
 cyl(tool,blue,-.4,0,0,17,1,'x');
 cyl(tool,iron,-1,0,0,8,2,'x');cyl(tool,shell,-2,0,0,6,2,'x',6,6);
 for(let j=0;j<8;j++)cyl(tool,j?iron:brass,-1,13*cos(tau*j/8),13*sin(tau*j/8),1.6,1,'x');
 cyl(tool,steel,32,0,0,8,45,'x');
 batch(tool);
}
function frameBase(){
 box(bed,iron,39,-75,0,294,19,201);box(bed,steel,39,-64,0,294,4,201);
 box(bed,mint,39,-71,101,289,1.8,2);
 cyl(bed,black,0,-54,0,79,16);cyl(bed,steel,0,-47,0,78,4);
 box(bed,shell,152,-26,0,55,70,72);box(bed,iron,152,12,0,55,8,70);
 for(const z of [-25,25])box(bed,steel,149,18,z,76,6,9);
 box(bed,blue,153,-20,37,43,59,3);
 for(let y=-39;y<=1;y+=5)box(bed,iron,153,y,39,29,2,2);
 box(ram,steel,53,0,0,26,38,42);box(ram,iron,64,23,0,62,7,60);
 cyl(ram,iron,37,0,0,16,6,'x');cyl(ram,mint,34,0,0,16,2,'x');
 cyl(ram,shell,31,0,0,13,5,'x');
 for(const p of [bed,ram])batch(p);
}
gear();cutter();frameBase();
const trace=group(scene);
let mode='machine',hand=1,playing=true,time=.45,heading,elev,zoom,drag,dirty=true;
const jointNames=['Ram travel','Shaper angle','Work angle','Return lift'];
for(let i=0;i<4;i++){
 const a=document.createElement('div');a.className='joint';
 a.innerHTML='<b>'+('XACY'[i])+'</b><span>'+jointNames[i]+'</span><output id="j'+i+'"></output>';
 $('joints').append(a);
}
function setView(m=mode){
 mode=m;heading=m==='machine'?-.48:m==='mesh'?-1.03:-.93;
 elev=m==='machine'?.55:m==='mesh'?.26:.18;zoom=1;dirty=true;
}
function choose(id,fn){
 const list=Array.from($(id).querySelectorAll('button'));
 for(const b of list)b.onclick=()=>{
  list.forEach(a=>a.classList.toggle('on',a===b));fn(b.dataset.v);dirty=true;
 };
}
choose('side',v=>hand=Number(v));choose('views',setView);
function contact(x,phi){
 const t=hand*phi+delta+q(x);
 return {p:V(...involute(t,phi,hand,x)),u:(x-82)/8,v:(t-tip(x))/(outer-tip(x)),t};
}
function track(phi){
 return lin(96,v=>contact(82+8*v,phi)).filter(a=>a.v>=0&&a.v<=1);
}
function render(){
 const roll=(time-.5)*pitch,n=Number($('rate').value),moving=$('motion').checked;
 const stroke=time*n*tau,going=sin(stroke)>=0,x=moving?86+6*cos(stroke):81;
 const lift=moving&&!going?1.7*sin(stroke)**2:0;
 tool.rotation.x=roll;face.rotation.y=roll*k;ram.position.set(x,lift,0);
 const material=tool.children[0].material;
 material.transparent=$('ghost').checked;material.opacity=material.transparent?.26:1;material.depthWrite=!material.transparent;
 $('time').value=round(time*2000);$('roll').textContent=(roll*deg).toFixed(2)+'°';
 $('rateval').textContent=n;
 $('stage').textContent=!moving?'Ideal roll':going?'Cutting stroke':'Return · lifted';
 $('stroke').textContent=moving?'Feed per cutting stroke '+(360/teeth/n).toFixed(3)+'° at the work spindle.':'The shaper spans the face for an ideal continuous roll.';
 [x,roll*deg,k*roll*deg,lift].forEach((a,i)=>$('j'+i).textContent=a.toFixed(3)+(i===0||i===3?' mm':'°'));
 const lines=[],dots=[];
 clear(trace);
 for(let j=-3;j<=3;j++){
  const phi=roll+j*pitch,line=track(phi);
  if(line.length<2)continue;
  lines.push(line);
  if($('show').checked){
   const g=new T.BufferGeometry().setFromPoints(line.map(a=>a.p));
   const obj=new T.Line(g,new T.LineBasicMaterial({color:0x5affdf,depthTest:false,transparent:true}));
   obj.renderOrder=10;trace.add(obj);
  }
  if(moving&&going&&x>=82&&x<=90){
   const dot=contact(x,phi);
   if(dot.v<0||dot.v>1)continue;
   dots.push(dot);
   if($('show').checked){
    const o=mesh(trace,new T.SphereGeometry(mode==='machine'?1.5:.48,14,9),
     new T.MeshBasicMaterial({color:0xffae35,depthTest:false,transparent:true}));
    o.position.copy(dot.p);o.renderOrder=12;
   }
  }
 }
 $('count').textContent=lines.length+' roll line'+(lines.length===1?'':'s')+' · '+dots.length+' cutting point'+(dots.length===1?'':'s');
 plot(lines,dots);
 if(!renderer)return;
 bed.visible=mode==='machine';
 const w=$('view').clientWidth,h=$('view').clientHeight;renderer.setSize(w,h,false);
 const aspect=w/h,half=(mode==='machine'?max(130,190/aspect):mode==='mesh'?max(42,65/aspect):max(14,24/aspect))/zoom;
 const center=mode==='machine'?V(27,-33,0):mode==='mesh'?V(84,-9,0):V(86,-23,0);
 camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();
 camera.position.copy(center).addScaledVector(V(sin(heading)*cos(elev),sin(elev),cos(heading)*cos(elev)),760);
 camera.lookAt(center);renderer.render(scene,camera);
}
function plot(lines,dots){
 const graph=$('chart'),ctx=graph.getContext('2d'),w=graph.clientWidth,h=graph.clientHeight;
 graph.width=w*2;graph.height=h*2;ctx.scale(2,2);
 const l=41,r=w-6,t=6,b=h-23,X=u=>mix(l,r,u),Y=v=>mix(t,b,v);
 const bg=ctx.createLinearGradient(0,t,0,b);bg.addColorStop(0,'#17637a');bg.addColorStop(1,'#18314f');
 ctx.fillStyle=bg;ctx.fillRect(l,t,r-l,b-t);
 ctx.font='11px system-ui';ctx.fillStyle='#c2d7e8';
 for(const [x,y,s] of [[4,15,'Tip'],[4,b,'Root'],[l,b+17,'Inner · 82'],[r-78,b+17,'Outer · 90 mm']])ctx.fillText(s,x,y);
 function curve(pts,color,width){
  ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;
  pts.forEach(a=>ctx.lineTo(X(a.u),Y(a.v)));ctx.stroke();
 }
 if($('family').checked)for(let i=-13;i<=13;i++)curve(track(i*.038),'#d0effc66',1);
 for(const a of lines)curve(a,'#78ffe1',2.4);
 if($('motion').checked&&ram.position.x>=82&&ram.position.x<=90){
  const u=(ram.position.x-82)/8;curve([{u,v:0},{u,v:1}],'#ffffff80',1);
 }
 for(const a of dots){
  ctx.beginPath();ctx.arc(X(a.u),Y(a.v),4.4,0,tau);ctx.fillStyle='#ffbf59';ctx.fill();
 }
}
function play(b){
 playing=b;$('play').textContent=b?'Ⅱ':'▶';$('play').setAttribute('aria-label',b?'Pause':'Play');
}
$('time').oninput=e=>{play(false);time=Number(e.target.value)/2000;dirty=true};
$('play').onclick=()=>play(!playing);
$('start').onclick=()=>{time=0;dirty=true};
for(const id of ['ghost','motion','family','rate','show'])$(id).oninput=()=>dirty=true;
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
 if(playing)time=(time+dt/(Number($('rate').value)*2.1))%1;
 if(playing||dirty){render();dirty=false}
 requestAnimationFrame(frame);
}
setView();requestAnimationFrame(frame);
