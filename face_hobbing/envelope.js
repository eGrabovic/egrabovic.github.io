'use strict';
// Crown-centred frame. The cradle roll cancels between cutter and crown.
// Invert the crown rotation from cycle(), then apply the local spindle spin.
function crownAngle(theta){
 return -Math.sign(part.cradle.toolDir[2])*part.kappa*theta/part.psi[1];
}
function rollingPose(theta){
 const [x,y]=part.cradle.origin,a=crownAngle(theta);
 return M4().makeRotationZ(a+theta).setPosition(-x*cos(a)+y*sin(a),-x*sin(a)-y*cos(a),0);
}
function rollingRadii(){
 const base=part.radial*part.crown/(part.groups+part.crown);
 return [base,part.radial-base];
}

const sweep=group(scene);
let sweepModel,sweepLap,spindle,pole,otherGroups;
function sweepLine(parent,points,color,opacity,order,dashed=false){
 const options={color,transparent:true,opacity,depthWrite:false,depthTest:false};
 const material=dashed?new T.LineDashedMaterial({...options,dashSize:1.6,gapSize:1}):new T.LineBasicMaterial(options);
 const line=new T.Line(new T.BufferGeometry().setFromPoints(points),material);
 if(dashed)line.computeLineDistances();
 line.renderOrder=order;parent.add(line);
}
function buildSweep(lap){
 clear(sweep);sweepModel=model;sweepLap=lap;
 const [base,rolling]=rollingRadii(),z=part.refHeight;
 const color=flank==='concave'?0x51efda:0xffb763;
 const label=$('edgeKey');
 label.style.setProperty('--c','#'+color.toString(16));
 label.textContent=(flank==='concave'?'Outside':'Inside')+' blade sweep';
 // Keep each group's endpoints separate. Nc is fractional, so a full
 // circuit of the centre does not restore the cutter's starting phase.
 const period=tau/crownAngle(1),steps=Math.ceil(160*(1+period/tau));
 const poses=Array.from({length:steps+1},(_,i)=>rollingPose(period*(lap+i/steps)));
 otherGroups=group(sweep);
 spindle=group(sweep);spindle.matrixAutoUpdate=false;
 for(let k=0;k<part.groups;k++){
  const parent=k?otherGroups:sweep;
  const phase=part.phase[flank]+k*tau/part.groups;
  // The rake outline starts at the head face, reaches the corner,
  // then spans the tip land. The clearance side does not generate.
  const solid=model.solid;
  const edge=solid.vertices.slice(0,solid.edge+1).reverse().map(p=>V(...rz(p,phase)));
  const ref=V(...rz([part.radius,0,z],phase));
  // Retain every sample around the corner and thin the nearly straight shank.
  const profile=edge.filter((p,i)=>i<2||p.z>=-solid.fields.EDGERADIUS||i%4===0||i===edge.length-1);
  const grid=poses.map(m=>profile.map(p=>p.clone().applyMatrix4(m).toArray()));
  const material=new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,
   opacity:k?.055:.24,depthWrite:false,depthTest:false});
  material.forceSinglePass=true;
  mesh(parent,patch(grid),material);
  sweepLine(parent,poses.map(m=>ref.clone().applyMatrix4(m)),color,k?.22:.98,1);
  sweepLine(spindle,edge,color,1,6);
  dot(spindle,ref,color,k?5:10);
  if(!k)sweepLine(spindle,[V(0,0,z),ref],color,.95,6);
 }
 const circle=(parent,r,c,opacity,dashed=false)=>sweepLine(parent,
  Array.from({length:241},(_,i)=>V(r*cos(tau*i/240),r*sin(tau*i/240),z)),c,opacity,4,dashed);
 circle(sweep,base,0xa6cafe,1,true);
 circle(spindle,part.radius,0xe3f0ff,.55);
 circle(spindle,rolling,0xffd778,1);
 dot(sweep,V(0,0,z),0xa6cafe,6);
 dot(spindle,V(0,0,z),0xffd778,6);
 pole=group(sweep);dot(pole,V(0,0,z),0xffffff,8);
}
function updateSweep(){
 const lap=Math.floor(crownAngle(thetaNow)/tau);
 if(sweepModel!==model||sweepLap!==lap)buildSweep(lap);
 otherGroups.visible=$('allBlades').checked;
 spindle.matrix.copy(rollingPose(thetaNow));
 pole.position.setFromMatrixPosition(spindle.matrix).setLength(rollingRadii()[0]);
}
