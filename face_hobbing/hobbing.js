'use strict';
// Machine frame = work frame at psi = 0 (gear axis +z, pitch apex at the origin).
// display maps it to the world: cradle axis along +x, gear axis horizontal.
const display=group(scene),cradle=group(display),drum=group(cradle),cutter=group(cradle),head=group(cutter),
 crown=group(cradle),work=group(display),gear=group(work),onGear=group(gear),
 hardware=group(scene),surface=group(scene),drawGroup=group(scene);
for(const g of [display,cradle,drum,cutter,head,crown,work,gear,onGear])g.matrixAutoUpdate=false;
const M4=()=>new T.Matrix4();
let member='pinion',side='drive',groups='5',mode='machine',metric='dev',part,flank,model,rows,cols,cw;
let playing=true,time=.42,angle,elevation,zoom,drag,selected=-1,dirty=true,width,height;
let points,fields,lines,nominalLines,engaged,cutLine,heat,limit,phiNow,thetaNow,psiNow,assemblies=[];

// ---------------------------------------------------------------- frames
function toolPose(){const m=part.tool;return M4().set(...m[0],...m[1],...m[2],...m[3])}
function aboutAxis(point,dir,a){
 const p=V(...point),R=M4().makeRotationAxis(V(...dir).normalize(),a);
 return M4().makeTranslation(p.x,p.y,p.z).multiply(R).multiply(M4().makeTranslation(-p.x,-p.y,-p.z));
}
const poly=(c,x)=>c.reduceRight((s,v)=>s*x+v,0);
function placeDisplay(){
 const X=V(...part.cradle.dir).normalize(),Y=X.clone().cross(V(0,0,1)).normalize();
 if(Y.y<0)Y.negate();
 const Z=X.clone().cross(Y),B=M4().makeBasis(X,Y,Z).invert();
 // centre the cutting zone (mean point of the concave flank) at the world origin
 const c=V(...part.concave.xyz[part.concave.shape[0]>>1][part.concave.first]).applyMatrix4(B);
 display.matrix.copy(M4().makeTranslation(-c.x,-c.y,-c.z).multiply(B));
 display.updateMatrixWorld(true);
}

// ---------------------------------------------------------------- hardware
function rz([x,y,z],a){return [x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z]}
function buildWork(){
 clear(gear);
 const n=part.teeth,step=tau/n,lo=part.convex.xyz,hi=part.concave.xyz;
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
 mesh(gear,g,mat(0xe5bc77,{metalness:.38,roughness:.42}));
 const polar=p=>[Math.hypot(p[0],p[1]),p[2]],body=part.blank;
 lathe(gear,[polar(root[0][0]),polar(root.at(-1)[0]),[body[2][1],body[2][0]],
    [5.8,body[2][0]],[5.8,body[4][0]],[body[5][1],body[5][0]],polar(root[0][0])],0xb98748);
 // work spindle nose and arbor behind the blank
 const back=max(...body.map(b=>b[0]));
 for(const [z,r,d,c] of [[back+3,9,6,steel],[back+9,12,6,iron],[back+14,14,4,mint]])cyl(gear,c,0,0,z,r,d,'z');
 batch(gear);gear.add(onGear);
}
function buildCutter(){
 clear(head);clear(crown);clear(cutter);cutter.add(head);
 const r=part.radius,nb=part.groups,z0=part.refHeight;
 // head body below the blade tips (tool z < 0), clamping ring and blade slots
 lathe(cutter,[[0,-4.2],[r+3,-4.2],[r+3,-9],[r-6,-11],[0,-11]],0x557a90);
 lathe(cutter,[[r-9,-4.1],[r+2.2,-4.1],[r+2.2,-4.6],[r-9,-4.6]],0x207889);
 for(let j=0;j<12;j++)cyl(cutter,j?iron:brass,(r-14)*cos(j*tau/12),(r-14)*sin(j*tau/12),-4,1.1,.6,'z');
 batch(cutter);cutter.add(head);
 // stick blades (pygears.bevel.facehobbed.blade): solid per face group, the
 // cutting edge drawn on it, outside blades (mint) and inside blades (amber)
 const shade={rake:1,relief:.62,tip:.8,rear:.45,shank:.35};
 for(const f of ['concave','convex']){
  const s=part[f].solid,edge=s.vertices.slice(0,s.edge).map(p=>V(...p)),col=new T.Color(f==='concave'?mint:brass);
  const solids=Object.entries(s.faces).map(([name,tri])=>{
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(s.vertices.flat(),3));
   g.setIndex(tri.flat());g.computeVertexNormals();
   const c=name==='shank'?new T.Color(steel):col.clone().multiplyScalar(shade[name]);
   return [g,mat(c,{flatShading:name!=='relief',metalness:.42,roughness:.42})];
  });
  for(let k=0;k<nb;k++){
   const holder=group(head);holder.rotation.z=part.phase[f]+k*tau/nb;
   holder.userData={flank:f,k};
   for(const [g,m] of solids)holder.add(new T.Mesh(g,m));
   const line=new T.Line(new T.BufferGeometry().setFromPoints(edge),new T.LineBasicMaterial({color:col}));
   line.renderOrder=5;holder.add(line);
  }
 }
 // crown-gear blade paths (extended epicycloids), repeated every crown pitch
 const O=part.cradle.origin;
 for(const f of ['concave','convex']){
  const pts=part[f].crown.map(p=>V(...p)),col=f==='concave'?0x59ead6:0xffc470;
  for(let k=-4;k<=4;k++){
   const R=aboutAxis(O,[0,0,1],k*tau/part.crown);
   const g=new T.BufferGeometry().setFromPoints(pts.map(p=>p.clone().applyMatrix4(R)));
   crown.add(new T.Line(g,new T.LineBasicMaterial({color:col,transparent:true,opacity:k?.35:.9})));
  }
 }
 // rolling circles: crown (about the cradle axis) and cutter (about the cutter axis)
 const [rc,rt]=rollingRadii();
 const circle=(cx,cy,rad,col,parent)=>{
  const pts=Array.from({length:97},(_,i)=>V(cx+rad*cos(i*tau/96),cy+rad*sin(i*tau/96),z0));
  const line=new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineDashedMaterial({color:col,dashSize:1,gapSize:.8}));
  line.computeLineDistances();parent.add(line);
 };
 circle(O[0],O[1],rc,0xa3b8cc,crown);circle(0,0,rt,0xa3b8cc,cutter);
}
function buildMachine(){
 clear(hardware);clear(drum);
 // cradle drum in the tool frame plane behind the head
 const O=part.cradle.origin,Rd=part.radial+part.radius+12;
 drum.matrix.copy(toolPose());
 cyl(drum,steel,O[0],O[1],-14,Rd,6,'z');cyl(drum,mint,O[0],O[1],-11,Rd+.5,.8,'z');
 cyl(drum,blue,O[0],O[1],-10.5,Rd-1,.5,'z');
 cyl(drum,iron,O[0],O[1],-10,Rd-8,1,'z');
 cyl(drum,steel,0,0,-9,part.radius+3,3,'z');
 cyl(drum,iron,0,0,-12.5,part.radius+5,3,'z');
 for(let j=0;j<24;j++)cyl(drum,black,O[0]+(Rd-4)*cos(j*tau/24),O[1]+(Rd-4)*sin(j*tau/24),-10.8,1,.6,'z');
 batch(drum);assemblies=[drum,cutter,gear];
 // stationary housings in world coordinates
 display.updateMatrixWorld(true);
 const C=V(...part.cradle.point).applyMatrix4(display.matrixWorld);
 const g0=V(0,0,0).applyMatrix4(display.matrixWorld),ga=V(0,0,1).transformDirection(display.matrixWorld);
 const back=max(...part.blank.map(b=>b[0]))+18,W=V(0,0,back).applyMatrix4(display.matrixWorld);
 const floor=min(C.y-Rd-14,W.y-30);
 box(hardware,shell,C.x-34,(floor+C.y+Rd+8)/2,C.z,30,C.y+Rd+8-floor,2*Rd+24);
 box(hardware,iron,C.x-18.5,(floor+C.y+Rd+8)/2,C.z,2,C.y+Rd+8-floor,2*Rd+16);
 box(hardware,blue,C.x-34,C.y+Rd+9,C.z,26,2,2*Rd);
 const work=group(hardware);
 const spindle=cyl(work,shell,0,0,0,17,40,'y');spindle.quaternion.setFromUnitVectors(V(0,1,0),ga);
 spindle.position.copy(W).addScaledVector(ga,20);
 const col=box(work,shell,W.x+ga.x*22,(floor+W.y)/2,W.z+ga.z*22,30,W.y-floor,34);
 const post=col.position;
 box(work,blue,post.x,floor+8,post.z,43,12,44);
 box(work,iron,post.x,floor+3,post.z,54,5,50);
 for(const dz of [-16,16])box(work,steel,post.x,floor+2,post.z+dz,102,4,9);
 for(const s of [0,4,9,36]){
  const ring=cyl(work,s===4?mint:iron,0,0,0,18,3);
  ring.quaternion.copy(spindle.quaternion);
  ring.position.copy(W).addScaledVector(ga,s);
 }
 box(hardware,iron,0,floor-8,0,254,16,232);box(hardware,steel,0,floor+.5,0,252,2,230);
 box(hardware,mint,0,floor-6,116,249,1.2,1);
 for(const x of [-104,104])for(const z of [-96,96])cyl(hardware,black,x,floor-20,z,9,8);
 batch(hardware);
}

// ---------------------------------------------------------------- data views
function choose(id,fn){
 const buttons=Array.from($(id).querySelectorAll('button'));
 for(const b of buttons)b.onclick=()=>{
  for(const a of buttons)a.classList.toggle('on',a===b);
  fn(b.dataset.v);dirty=true;
 };
}
const knobs=[['Blade angle','arcmin',-10,10,.5,4],['Blade curvature','1/m',-5,5,.25,2],['Blade radius','mm',-.5,.5,.025,.1]];
knobs.forEach(([s,u,a,b,st,ex],j)=>{
 const label=document.createElement('label');label.className='knob';
 label.innerHTML='<span>'+s+'</span><input id="s'+j+'" type="range" min="'+a+'" max="'+b+'" step="'+st+'" value="0"><output id="o'+j+'"></output>';
 $('knobs').append(label);$('s'+j).oninput=recompute;
});
const joints=[['C','Cradle roll φ','cradle'],['S','Cutter spindle','cutter'],['A','Work spindle','work'],
 ['','Roll part Ra·φ',''],['','Index part (Nb/Nw)·θ','']];
const descriptions=['The cradle carries the cutter head and rolls the virtual crown gear through the generating roll.',
 'The cutter spindle spins the blade groups. Each group cuts the next slot.',
 'The work spindle combines the generating roll and the continuous indexing.'];
joints.forEach(([k,name],j)=>{
 const b=document.createElement('button');b.className='joint'+(k?'':' fixed');b.id='joint'+j;
 b.innerHTML='<b>'+(k||'·')+'</b><span>'+name+'</span><output id="j'+j+'"></output>';
 $('joints').append(b);if(k)b.onclick=()=>toggleJoint(j);
});
function toggleJoint(i){
 selected=selected===i?-1:i;
 for(let j=0;j<3;j++)$('joint'+j).classList.toggle('on',selected===j);
 $('jointHint').textContent=descriptions[selected]||'Select an axis to highlight its moving assembly.';
 dirty=true;
}
function settings(){
 const previousFlank=flank;
 part=geometry.members[member][groups];
 flank=side==='drive'?part.drive:(part.drive==='concave'?'convex':'concave');
 if(mode==='blade'&&flank!==previousFlank)angle=-angle;
 model=part[flank];[rows,cols]=model.shape;cw=cols-model.first;
 const blade=flank==='concave'?'outside':'inside';
 $('info').textContent=flank[0].toUpperCase()+flank.slice(1)+' flank · cut by the '+blade+' blades · phase '+(part.phase[flank]*deg).toFixed(2)+'° in the group';
 const gap=model.solid.clearance.opposite;
 $('clearanceNote').hidden=gap>=0;
 $('clearanceNote').textContent='Interference · The nominal '+blade+' blade crosses the opposite working flank by '+(-gap).toFixed(3)+' mm in the sampled sweep.';
 const [rc]=rollingRadii();
 const facts=[['Blade groups Nb',part.groups],['Crown teeth Nc',part.crown.toFixed(3)],['Work teeth Nw',part.teeth],
  ['Radial setting',part.radial.toFixed(3)+' mm'],['  face milling',part.milledRadial.toFixed(3)+' mm'],
  ['Cradle angle shift',(part.cradleShift*deg).toFixed(3)+'°'],['Cutter radius r0',part.radius.toFixed(3)+' mm'],
  ['Blade offset δ',(part.offset*deg).toFixed(3)+'°'],['Inside − outside phase',(((part.phase.convex-part.phase.concave)*deg%(360/part.groups)+360/part.groups)%(360/part.groups)).toFixed(2)+'°'],
  ['Rolling radii',rc.toFixed(2)+' / '+(part.radial-rc).toFixed(2)+' mm'],['Ratio of roll',part.psi[1].toFixed(5)]];
 $('facts').innerHTML=facts.map(([a,b])=>'<span>'+a+'</span><b>'+b+'</b>').join('');
 placeDisplay();buildWork();buildCutter();buildMachine();recompute();
}
const at=(a,i)=>a[Math.floor(i/cw)][model.first+i%cw];
function recompute(){
 const input=knobs.map((_,j)=>Number($('s'+j).value));
 input.forEach((v,j)=>$('o'+j).textContent=v.toFixed(j==2?3:2)+' '+knobs[j][1]);
 const n=rows*cw,idx=Array.from({length:n},(_,i)=>i);
 const micro=idx.map(i=>model.response.reduce((s,r,k)=>s+at(r,i)*input[k],0));
 fields={dev:idx.map(i=>at(model.dev,i)),micro};
 points=idx.map(i=>at(model.xyz,i));
 const phi=idx.map(i=>at(model.phi,i)),lo=min(...phi),hi=max(...phi);
 fields.phi=phi;fields.theta=idx.map(i=>at(model.theta,i));fields.milled=idx.map(i=>at(model.milledPhi,i));
 lines=Array.from({length:13},(_,i)=>contour(fields.phi,mix(lo,hi,(i+.5)/13)));
 nominalLines=null;
 clear(surface);
 const grid=Array.from({length:rows},(_,i)=>Array.from({length:cw},(_,j)=>develop(i/(rows-1),j/(cw-1))));
 surface.userData.mesh=mesh(surface,patch(grid),mat(0xffffff,{vertexColors:true,metalness:.03}));
 palette();
}
function color(t){
 const ramp=[[41,68,122],[20,116,148],[71,209,189],[255,221,125]];
 const f=clamp(t)*3,i=min(2,Math.floor(f));return ramp[i].map((x,j)=>round(mix(x,ramp[i+1][j],f-i)));
}
function fieldAt(field,u,v){
 const x=u*(rows-1),y=v*(cw-1),i=min(rows-2,Math.floor(x)),j=min(cw-2,Math.floor(y)),k=i*cw+j;
 return mix(mix(field[k],field[k+1],y-j),mix(field[k+cw],field[k+cw+1],y-j),x-i);
}
function develop(u,v){return [(u-.5)*15,(v-.5)*5,fields?fieldAt(fields[metric],u,v)*(metric==='dev'?.012:.06):0]}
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
 $('metric').textContent={dev:'Hobbed − milled normal offset (+ = more material)',micro:'Blade modification (+ = more material)'}[metric];
 const m=surface.userData.mesh;
 const grid=Array.from({length:rows},(_,i)=>Array.from({length:cw},(_,j)=>develop(i/(rows-1),j/(cw-1))));
 m.geometry.dispose();m.geometry=patch(grid);
 m.geometry.setAttribute('color',new T.Float32BufferAttribute(field.flatMap(t=>new T.Color('rgb('+color(norm(t)).join(',')+')').toArray()),3));
 dirty=true;
}
// Level set of a nodal field on the working grid: [u, v, x, y, z, theta] segments.
function contour(field,level){
 const result=[];
 function tri(a,b,c){
  const line=[];
  for(const [j,k] of [[a,b],[b,c],[c,a]]){
   if((field[j]<level)===(field[k]<level))continue;
   const t=(level-field[j])/(field[k]-field[j]);
   line.push([mix(Math.floor(j/cw),Math.floor(k/cw),t)/(rows-1),mix(j%cw,k%cw,t)/(cw-1),
    ...points[j].map((p,l)=>mix(p,points[k][l],t)),mix(fields.theta[j],fields.theta[k],t)]);
  }
  if(line.length===2)result.push(...line);
 }
 for(let i=0;i<rows-1;i++)for(let j=0;j<cw-1;j++){
  const a=i*cw+j;tri(a,a+cw,a+cw+1);tri(a,a+cw+1,a+1);
 }
 return result;
}
// The blade of this flank that is in the slot: cutter angle reduced by whole group periods.
function engagement(line,theta){
 if(!line.length)return {pass:0,point:null};
 const period=tau/part.groups,ths=line.map(p=>p[5]),mid=(min(...ths)+max(...ths))/2;
 const pass=round((theta-mid)/period),t=theta-pass*period;
 for(let i=0;i<line.length;i+=2){
  const a=line[i],b=line[i+1];
  if((a[5]<t)===(b[5]<t))continue;
  const s=(t-a[5])/(b[5]-a[5]);
  return {pass,point:a.map((x,l)=>mix(x,b[l],s))};
 }
 return {pass,point:null};
}

// ---------------------------------------------------------------- chart
function chart(){
 const c=$('chart').getContext('2d'),w=$('chart').clientWidth,h=$('chart').clientHeight;
 const ratio=min(2,devicePixelRatio);
 if(c.canvas.width!==round(w*ratio)||c.canvas.height!==round(h*ratio)){c.canvas.width=round(w*ratio);c.canvas.height=round(h*ratio)}
 c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h);
 const l=41,r=w-6,b=h-23,t=6;
 c.drawImage(heat,l,t,r-l,b-t);
 c.font='11px system-ui';c.fillStyle='#bdd0e2';
 for(const [x,y,s] of [[4,15,'Tip'],[4,b,'Form'],[l,b+17,'Toe'],[r-22,b+17,'Heel'],[(l+r)/2-23,b+17,'Midface']])c.fillText(s,x,y);
 function path(pts,col,width,dashed=false){
  c.strokeStyle=col;c.lineWidth=width;c.lineCap='round';c.setLineDash(dashed?[5,4]:[]);c.beginPath();
  for(let i=0;i<pts.length;i+=2){c.moveTo(mix(l,r,pts[i][0]),mix(b,t,pts[i][1]));c.lineTo(mix(l,r,pts[i+1][0]),mix(b,t,pts[i+1][1]))}
  c.stroke();c.setLineDash([]);
 }
 if($('family').checked)for(const p of lines)path(p,'#e1faff66',1);
 if($('nominal').checked)path(contour(fields.milled,phiNow),'#ffb351',2,true);
 path(cutLine,'#0b172a',4);path(cutLine,'white',2.25);
 if(engaged.point){
  const [u,v]=engaged.point;c.fillStyle='#5fffe3';c.strokeStyle='#0b172a';c.lineWidth=2;
  c.beginPath();c.arc(mix(l,r,u),mix(b,t,v),5,0,tau);c.fill();c.stroke();
 }
}

// ---------------------------------------------------------------- cycle
// One loop = one generating roll. The cutter angle is tied to the roll (fixed
// spin / roll ratio, slowed for viewing), so scrubbing is reproducible.
const TURNS=24;
function cycle(){
 phiNow=mix(...part.roll,time);thetaNow=TURNS*tau*time;
 const roll=poly(part.psi,phiNow),index=part.kappa*thetaNow;psiNow=roll+index;
 cradle.matrix.copy(aboutAxis(part.cradle.point,part.cradle.dir,phiNow));
 cutter.matrix.copy(toolPose());
 head.matrix.makeRotationZ(thetaNow);
 // the crown gear turns against the cradle by alpha = kappa theta/Ra (indexing)
 const alpha=crownAngle(thetaNow);
 crown.matrix.copy(toolPose()).multiply(aboutAxis(part.cradle.origin,[0,0,1],-alpha));
 gear.matrix.makeRotationZ(psiNow);
 cutLine=contour(fields.phi,phiNow);engaged=engagement(cutLine,thetaNow);
 // the line rides on the slot of the blade in the cutting zone
 // stored flanks are closed onto the milled tooth (rotation); the blade at its
 // phase cuts them kappa*phase - rotation (whole pitches) away, pass by pass
 onGear.matrix.makeRotationZ(part.kappa*part.phase[flank]-part.rotation[flank]-part.kappa*engaged.pass*tau/part.groups);
 $('stage').textContent=mode==='envelope'?'Crown orbit · '+(alpha*deg%360).toFixed(1)+'°':
  mode==='blade'?(flank==='concave'?'Outside':'Inside')+' blade · '+flank+' flank':
  'Generating roll · all '+part.teeth+' slots in one roll';
 $('time').value=round(time*1000);$('roll').textContent='φ '+(deg*phiNow).toFixed(2)+'°';
 const vals=[phiNow*deg,(thetaNow*deg)%360,(psiNow*deg)%360,roll*deg,index*deg%360];
 vals.forEach((x,i)=>$('j'+i).textContent=x.toFixed(2)+'°');
 const blade=flank==='concave'?'outside':'inside';
 $('engage').textContent=engaged.point?'Engaged: '+blade+' blade, pass '+(((engaged.pass%part.groups)+part.groups)%part.groups+1)+' of '+part.groups:'No '+blade+' blade on this line now';
 chart();
}

// ---------------------------------------------------------------- render
const overlay=document.createElement('canvas');$('overlay').append(overlay);
function labels(){
 const c=overlay.getContext('2d'),d=min(devicePixelRatio,2);
 overlay.width=round(width*d);overlay.height=round(height*d);c.scale(d,d);
 const blade=mode==='blade';
 if(!blade&&(!$('labels').checked||mode!=='machine'))return;
 const anchors=blade?inspection.userData[$('focusTip').checked?'detail':'full']:
  [[part.cradle.point,display,'C  Cradle',[.16,.14]],[[0,0,0],cutter,'S  Cutter',[.42,.86]],[[0,0,0],gear,'A  Work',[.8,.2]]];
 anchors.forEach(([p,obj,text,pin],j)=>{
  const point=V(...p).applyMatrix4(obj.matrixWorld);
  point.project(camera);
  const x=(1+point.x)*width/2,y=(1-point.y)*height/2;
  if(x<0||x>width||y<0||y>height)return;
  const px=pin[0]*width,py=pin[1]*height,col=j===2?'#ffc470':'#5df2db';
  c.font='600 12px system-ui';c.textAlign='center';
  const w=c.measureText(text).width+18;
  c.strokeStyle=col;c.lineWidth=!blade&&j===selected?2:1;
  c.beginPath();c.moveTo(x,y);c.lineTo(px,py);c.stroke();
  c.fillStyle=col;c.beginPath();c.arc(x,y,3,0,tau);c.fill();
  c.fillStyle='#0a1525ed';c.beginPath();c.roundRect(px-w/2,py-12,w,24,6);c.fill();c.stroke();
  c.fillStyle=col;c.fillText(text,px,py+4);
 });
}
function stroke(parent,pts,color,alpha=1){
 if(!pts.length)return;
 const g=new T.BufferGeometry().setFromPoints(pts);
 const line=new T.LineSegments(g,new T.LineBasicMaterial({color,transparent:true,opacity:alpha,depthTest:false,depthWrite:false}));
 line.renderOrder=10;parent.add(line);
}
function dot(parent,p,color,size){
 const pts=new T.Points(new T.BufferGeometry().setFromPoints([p]),new T.PointsMaterial({color,size,sizeAttenuation:false,depthTest:false,transparent:true}));
 pts.renderOrder=12;parent.add(pts);
}
// A clone shares the holder's buffers. Only buildCutter owns and disposes them.
const inspection=group(scene);
let inspected;
function inspectBlade(){
 const holder=head.children.find(h=>h.userData.flank===flank&&h.userData.k===0);
 if(inspected===holder)return;
 inspected=holder;inspection.clear();
 const local=holder.clone();
 local.rotation.set(0,0,0);
 const box=new T.Box3().setFromObject(local);
 inspection.add(local);
 inspection.rotation.set(PI/2,0,PI,'ZXY');
 const center=box.getCenter(V());
 const s=model.solid,b=s.fields;
 const tip=V(...s.vertices[s.edge-1]).lerp(V(...s.vertices[s.edge]),.5);
 const outer=flank==='concave',left=outer?.18:.82,right=1-left;
 function pins(detail){
  const edge=s.vertices.slice(0,s.edge);
  const z=detail?-.48:-2.3;
  const closest=edge.reduce((a,b)=>abs(a[2]-z)<abs(b[2]-z)?a:b);
  const i=edge.indexOf(closest);
  const relief=V(...closest).lerp(V(...s.vertices[s.outline+i]),.55);
  const rake=detail?tip.clone().add(V(0,0,-.8)):V(...s.vertices[2*s.outline]);
  return [[tip.toArray(),inspection,'Tip land',[right,.13]],
          [closest,inspection,'Cutting edge',[left,.69]],
          [relief.toArray(),inspection,'Side relief',[left,.22]],
          [rake.toArray(),inspection,'Rake face',[right,.68]]];
 }
 inspection.userData={half:.59*box.getSize(V()).length(),center,tip,full:pins(false),detail:pins(true)};
 $('bladeStats').textContent='Corner R '+b.EDGERADIUS.toFixed(3)+' mm · Tip land '+s.tipLand.toFixed(3)+
  ' mm · Side relief '+b.SIDERELIEF.toFixed(1)+'° · Tip relief '+b.TIPRELIEF.toFixed(1)+
  '° · Mounting phase '+(part.phase[flank]*deg).toFixed(2)+'°';
}
function setView(m=mode){
 mode=m;angle=m==='machine'?.65:m==='cutter'?.62:0;elevation=m==='machine'?.29:m==='cutter'?.19:.49;zoom=1;
 const flower=m==='envelope';
 if(flower)elevation=0;
 if(m==='blade'){angle=flank==='concave'?-.60:.60;elevation=.44}
 $('tipOption').style.display=m==='blade'?'flex':'none';
 $('bladeKey').hidden=m!=='blade';
 $('envelope').checked=flower;
 $('groupOption').style.display=flower?'flex':'none';
 $('sweepKey').hidden=!flower;
 for(const id of ['labels','paths','ghost'])$(id).parentNode.style.display=flower||m==='blade'?'none':'flex';
 for(const button of $('modes').children)button.classList.toggle('on',button.dataset.v===m);
 $('labels').disabled=m!=='machine';$('paths').disabled=m==='flank';$('ghost').disabled=m==='flank';dirty=true;
}
function draw(){
 cycle();
 if(!renderer)return;
 width=$('scene').clientWidth;height=$('scene').clientHeight;renderer.setSize(width,height,false);
 sweep.visible=mode==='envelope';
 inspection.visible=mode==='blade';
 display.visible=mode==='machine'||mode==='cutter';surface.visible=mode==='flank';
 if(inspection.visible){
  inspectBlade();
  const focus=$('focusTip').checked?inspection.userData.tip:inspection.userData.center;
  inspection.position.copy(focus).applyQuaternion(inspection.quaternion).negate();
 }
 hardware.visible=drum.visible=mode==='machine';
 crown.visible=mode!=='flank'&&$('paths').checked;
 const ghost=$('ghost').checked;
 for(const m of gear.children)if(m.material){m.material.transparent=ghost;m.material.opacity=ghost?.3:1;m.material.depthWrite=!ghost}
 for(const [j,a] of assemblies.entries())a.traverse(o=>{if(o.isMesh&&o.material.emissive)o.material.emissive.set(j===selected?0x08766f:0)});
 const aspect=width/height;
 const half=(inspection.visible?($('focusTip').checked?1.5:inspection.userData.half)/min(1,aspect):
  sweep.visible?(part.radial+part.radius+6)/min(1,aspect):
  mode==='machine'?max(144,184/aspect):mode==='cutter'?max(49,62/aspect):max(5,9/aspect))/zoom;
 camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();
 const center=mode==='machine'?V(-12,-19,0):mode==='cutter'?
  cutter.getWorldPosition(V()).multiplyScalar(.5):V(0,0,0);
 camera.position.copy(center).addScaledVector(V(sin(angle)*cos(elevation),sin(elevation),cos(angle)*cos(elevation)),800);
 camera.up.set(0,1,0);camera.lookAt(center);camera.updateMatrixWorld();scene.updateMatrixWorld(true);
 clear(drawGroup);clear(onGear);
 if(sweep.visible){
  updateSweep();
 }else if(mode==='flank'){
  const project=([u,v])=>V(...develop(u,v));
  if($('family').checked)stroke(drawGroup,lines.flat().map(project),0xc0eaf8,.38);
  if($('nominal').checked)stroke(drawGroup,contour(fields.milled,phiNow).map(project),0xffb351);
  stroke(drawGroup,cutLine.map(project),0xffffff);
  if(engaged.point)dot(drawGroup,project(engaged.point),0x5fffe3,9);
 }else if(display.visible){
  const project=p=>V(p[2],p[3],p[4]);
  stroke(onGear,cutLine.map(project),0xffffff);
  if(engaged.point)dot(onGear,project(engaged.point),0x5fffe3,mode==='machine'?6:9);
  // highlight the blade in contact: blade k sits at theta + k 2 pi/Nb, k = -pass
  const k=((-engaged.pass)%part.groups+part.groups)%part.groups;
  for(const h of head.children){
   const on=engaged.point&&h.userData.flank===flank&&h.userData.k===k;
   for(const o of h.children)if(o.isLine)o.material.color.set(on?0xffffff:h.userData.flank==='concave'?mint:brass);
  }
 }
 renderer.render(scene,camera);labels();
}
let previousView;
$('envelope').onchange=()=>{
 if($('envelope').checked){
  previousView={mode,angle,elevation,zoom};setView('envelope');
 }else{
  setView(previousView.mode);
  ({angle,elevation,zoom}=previousView);
 }
};
$('allBlades').onchange=()=>dirty=true;
$('focusTip').onchange=()=>{zoom=1;dirty=true};
choose('modes',m=>setView(m));
choose('part',m=>{member=m;settings()});
choose('side',s=>{side=s;settings()});
choose('groups',g=>{groups=g;settings()});
choose('measure',s=>{metric=s;palette()});
for(const id of ['nominal','family','labels','ghost','paths'])$(id).onchange=()=>dirty=true;
$('reset').onclick=()=>setView();
$('zero').onclick=()=>{knobs.forEach((_,i)=>$('s'+i).value=0);recompute()};
$('example').onclick=()=>{knobs.forEach((k,i)=>$('s'+i).value=k[5]);recompute()};
function play(b){playing=b;$('play').textContent=b?'Ⅱ':'▶';$('play').setAttribute('aria-label',b?'Pause':'Play')}
$('time').oninput=e=>{play(false);time=Number(e.target.value)/1000;dirty=true};
$('play').onclick=()=>play(!playing);
$('start').onclick=()=>{time=0;dirty=true};
$('view').onpointerdown=e=>{drag=[e.clientX,e.clientY,angle,elevation];e.target.setPointerCapture(e.pointerId)};
$('view').onpointermove=e=>{
 if(!drag)return;
 angle=drag[2]-(e.clientX-drag[0])*.009;elevation=clamp(drag[3]+(e.clientY-drag[1])*.009,-1.5,1.5);dirty=true;
};
$('view').onlostpointercapture=()=>drag=null;
$('view').onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0012),.4,8);dirty=true};
new ResizeObserver(()=>dirty=true).observe($('scene'));
let last=performance.now();
function frame(now){
 const dt=clamp((now-last)/1000,0,.12)*Number($('speed').value);last=now;
 if(playing){time+=dt/24;if(time>1)time-=1}
 if(playing||dirty){draw();dirty=false}
 requestAnimationFrame(frame);
}
settings();setView();requestAnimationFrame(frame);
