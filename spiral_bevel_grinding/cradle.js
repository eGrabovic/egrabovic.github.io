'use strict';
// Physical split of the nine factors in facemilled/kinematics.py.
// World axes are the cradle datum turned 180 degrees about y. Hence
// inv(work) * tool * Ry(pi/2) is exactly gear_tool_kinem(settings).
// Wheel cutting speed is a free spin after the nine positioning joints.
function buildCradle(){
 const root=group(scene),bed=group(root);
 const q=group(root),radial=group(q),swivel=group(radial),tilt=group(swivel),wheel=group(tilt);
 const slide=group(root),rise=group(slide),rootAngle=group(rise),head=group(rootAngle),work=group(head);
 const links=[q,radial,swivel,tilt,slide,rise,rootAngle,head,work];
 const codes=['q','S','ζ','σ','Xb','E','γ','Xp','W'];
 const titles=['Cradle roll','Radial setting','Swivel','Tilt','Sliding base','Vertical offset','Root angle','Head setting','Work roll'];
 const tips=[
  'The drum rolls around the horizontal cradle axis and carries the eccentric wheel head.',
  'The slide sets the distance from the cradle centre to the swivel axis.',
  'Swivel turns the tilt plane around the radial slide’s spindle centre.',
  'Tilt inclines the cup axis in the swivel plane. This pair uses zero tilt.',
  'The work slide approaches and withdraws along the cradle axis.',
  'The vertical ways offset the work spindle relative to the cradle centre.',
  'The work head swings around a vertical pivot to set the machine root angle.',
  'The head moves along its own spindle axis to set the centre-to-back distance.',
  'The spindle rolls with the cradle and advances one pitch on return.'
 ];
 const pins=[[.21,.1],[.11,.34],[.13,.58],[.25,.78],[.55,.86],[.91,.64],[.79,.81],[.88,.34],[.68,.125]];
 const anchors=[[-77,57,12],[-61,17,4],[-49,0,12],[-35,-6,12],
   [32,-89,38],[0,-60,24],[0,-49,39],[16,6,96],[0,16,48]];
 // Rigid headstock with a graduated annular bearing around the drum.
 box(bed,iron,-11,-116,-18,307,31,205);
 box(bed,steel,-11,-100,-18,305,5,205);
 box(bed,black,-11,-115,85,294,12,2);
 box(bed,mint,-11,-114,86,294,2,2);
 for(const x of [-135,110])for(const z of [-96,60])cyl(bed,iron,x,-136,z,13,9);
 box(bed,steel,-115,-63,0,71,68,155);
 box(bed,black,-115,-91,0,79,9,175);
 cyl(bed,steel,-115,0,0,87,64,'x',87,112);
 cyl(bed,iron,-84,0,0,84,8,'x',84,112);
 cyl(bed,edge,-81,0,0,79,5,'x',79,112);
 cyl(bed,black,-79,0,0,75,5,'x',75,112);
 for(let i=0;i<60;i++){
  const a=i*tau/60;
  const tick=box(bed,i%5?iron:black,-78,77*cos(a),77*sin(a),1,i%5?2.4:5,i%5?.7:1.6);
  tick.rotation.x=a;
 }
 for(const z of [-30,30]){
  box(bed,black,36,-95,z,177,6,14);
  box(bed,edge,36,-92,z,177,3.8,9);
  for(let j=0;j<13;j++)cyl(bed,iron,-43+j*13,-90,z,1.3,1);
 }
 cyl(bed,steel,38,-91,0,4,179,'x');
 for(let i=-49;i<=121;i+=5)cyl(bed,edge,i,-91,0,4.4,1,'x',4.4,12);
 cyl(bed,iron,120,-91,0,8,17,'x');
 // Cradle plate, radial ways and the moving counterweight.
 cyl(q,blue,-76,0,0,72,6,'x',72,112);
 cyl(q,iron,-72,0,0,67,4,'x',67,112);
 cyl(q,steel,-70,0,0,52,2,'x',52,80);
 for(let i=0;i<20;i++){
  const a=i*tau/20;
  cyl(q,black,-69,59*cos(a),59*sin(a),2.3,3,'x',2.3,6);
 }
 box(q,brass,-69,0,64,5,5,14);
 box(q,black,-63,0,43,13,42,21);
 box(q,blue,-55,0,43,4,36,17);
 for(const y of [-17,17]){
  box(q,black,-66,y,-16,9,12,84);
  box(q,edge,-61,y,-16,4,7,82);
 }
 cyl(q,brass,-61,0,-15,2.4,78,'z');
 for(let z=-49;z<19;z+=4)cyl(q,steel,-61,0,z,2.7,1,'z',2.7,12);
 box(radial,blue,-56,0,0,9,48,48);
 cyl(radial,black,-51,0,0,24,7,'x');
 cyl(radial,mint,-47,0,0,24,2,'x');
 cyl(swivel,steel,-44,0,0,22,6,'x');
 for(let i=0;i<10;i++){
  const a=i*tau/10;
  cyl(swivel,i?black:brass,-40,19*cos(a),19*sin(a),1.6,2,'x',1.6,6);
 }
 for(const z of [-15,15]){
  box(swivel,blue,-35,0,z,16,24,6);
  cyl(swivel,brass,-33,0,1.28*z,6,4,'z');
 }
 cyl(tilt,steel,-31,0,0,12,19,'x');
 cyl(tilt,iron,-23,0,0,16,6,'x');
 cyl(tilt,mint,-20,0,0,16,1.6,'x');
 cyl(wheel,steel,-16,0,0,15,7,'x');
 cyl(wheel,black,-13,0,0,18,3,'x');
 // Sliding base, vertical setting, swinging work base, head and arbor.
 box(slide,iron,4,-86,0,105,10,86);
 for(const z of [-30,30])box(slide,blue,3,-80,z,93,4,15);
 box(slide,steel,3,-75,0,74,13,68);
 for(const x of [-24,24])for(const z of [-22,22])cyl(slide,edge,x,-68,z,5,20);
 box(rise,blue,1,-62,0,68,10,63);
 cyl(rise,iron,0,-56,0,34,6);
 cyl(rise,mint,0,-53,0,34.4,1.5);
 cyl(rootAngle,steel,0,-49,0,32,6);
 for(let j=0;j<24;j++)cyl(rootAngle,black,29*cos(j*tau/24),-46,29*sin(j*tau/24),1.2,1.4);
 box(rootAngle,iron,0,-44,56,48,9,123);
 for(const x of [-16,16])box(rootAngle,edge,x,-38,79,8,4,74);
 box(head,blue,0,-33,86,51,9,55);
 box(head,shell,0,-3,86,48,53,49);
 box(head,steel,0,23,86,48,4,49);
 cyl(head,iron,0,0,119,19,19,'z');
 for(let z=112;z<129;z+=4)cyl(head,steel,0,0,z,20,1.4,'z');
 cyl(head,black,0,0,130,17,5,'z');
 cyl(head,steel,0,0,61,23,7,'z');
 cyl(head,iron,0,0,56,21,5,'z');
 cyl(head,mint,0,0,53,19.5,2,'z');
 for(const [z,r,d,c] of [[49,17,6,steel],[44,15,4,iron],[39,12,7,edge],[31,6,16,iron]])cyl(work,c,0,0,z,r,d,'z');
 for(let j=0;j<8;j++)cyl(work,j?black:brass,14*cos(j*PI/4),14*sin(j*PI/4),45,1.5,2,'z');
 const fixed=batch(bed),hardware=links.map(batch),hub=batch(wheel);
 function pose(settings,phi,infeed,swing,index,spin){
  let [s,i,j,e,b,roll,w,m,g]=settings.map(row=>poly(row,phi));
  // Map the CNC fit back to the cradle. Preserve the apex while changing
  // the root angle, then translate the work opposite the requested feed.
  const gamma=g-swing,xp=m*cos(g)/cos(gamma);
  const xb=b-infeed+m*sin(g)-xp*sin(gamma);
  slide.position.x=xb;rise.position.y=-e;
  rootAngle.rotation.y=PI-gamma;head.position.z=xp;work.rotation.z=w+index;
  q.rotation.x=roll;radial.position.z=-s;
  swivel.rotation.x=-j;tilt.rotation.z=-i;wheel.rotation.x=spin;
  root.updateMatrixWorld(true);
  return [roll,s,j,i,xb,e,gamma,xp,w+index];
 }
 function show(mode,ghost,selected){
  fixed.visible=mode==='machine';
  hardware.forEach((g,j)=>{
   g.visible=mode==='machine'||j===8;
   g.material.emissive.set(j===selected?0x0b9075:0);
  });
  hub.material.transparent=ghost;hub.material.opacity=ghost?.24:1;hub.material.depthWrite=!ghost;
 }
 return {root,work,wheel,pose,show,links,anchors,pins,codes,titles,tips};
}
