'use strict';
const $=id=>document.getElementById(id), T=THREE;
const {sin,cos,PI,min,max,abs,round}=Math, tau=2*PI, deg=180/PI;
const clamp=(x,a=0,b=1)=>max(a,min(x,b)), mix=(a,b,t)=>a+(b-a)*t;
const V=(...a)=>new T.Vector3(...a), group=parent=>{const g=new T.Group();parent.add(g);return g};
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,3000);
let renderer;
try{
 renderer=new T.WebGLRenderer({canvas:$('view'),alpha:true,antialias:true});
 renderer.setPixelRatio(min(devicePixelRatio,2));
}catch(e){$('error').hidden=false}
scene.add(new T.HemisphereLight(0xe4f6ff,0x939fbc,1.65));
for(const [x,y,z,c,p] of [[-5,9,5,0xffffff,2.1],[4,2,-6,0xc0eaff,2.5],[4,1,4,0xffdbac,.75]]){
 const light=new T.DirectionalLight(c,p);light.position.set(x,y,z);scene.add(light);
}
const shell=0x9cadbd,steel=0x637b91,iron=0x25394b,black=0x142130,edge=0xdce9ef,
 mint=0x19bda9,brass=0xe79c41,red=0xe75542,blue=0x28688a;
const mat=(color,props={})=>new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:.48,metalness:.27,...props});
function mesh(p,geo,color,x=0,y=0,z=0){
 const obj=new T.Mesh(geo,color.isMaterial?color:mat(color));
 obj.position.set(x,y,z);p.add(obj);return obj;
}
function box(p,c,x,y,z,w,h,d){
 return mesh(p,new T.BoxGeometry(w,h,d),c,x,y,z);
}
function cyl(p,c,x,y,z,r,len,ax='y',r2=r,n=48){
 const a=mesh(p,new T.CylinderGeometry(r2,r,len,n),c,x,y,z);
 if(ax==='x')a.rotation.z=-PI/2;
 if(ax==='z')a.rotation.x=PI/2;
 return a;
}
// Combine rigid hardware within each link to keep the draw count low.
function batch(p){
 const pos=[],norm=[],col=[];
 for(const a of [...p.children]){
  if(!a.isMesh)continue;
  a.updateMatrix();
  const g=a.geometry.index?a.geometry.toNonIndexed():a.geometry;
  g.applyMatrix4(a.matrix);
  for(const x of g.attributes.position.array)pos.push(x);
  for(const x of g.attributes.normal.array)norm.push(x);
  const c=a.material.color;
  for(let i=0;i<g.attributes.position.count;i++)col.push(c.r,c.g,c.b);
  a.geometry.dispose();a.material.dispose();p.remove(a);
 }
 const g=new T.BufferGeometry();
 for(const [k,v] of Object.entries({position:pos,normal:norm,color:col}))g.setAttribute(k,new T.Float32BufferAttribute(v,3));
 return mesh(p,g,mat(0xffffff,{vertexColors:true}));
}
function clear(parent){
 for(const obj of [...parent.children]){
  obj.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});parent.remove(obj);
 }
}
function patch(grid){
 const g=new T.BufferGeometry(),pts=[],ind=[],n=grid[0].length;
 for(let i=0;i<grid.length;i++)for(let j=0;j<n;j++){
  pts.push(...grid[i][j]);
  const a=i*n+j;
  if(i&&j)ind.push(a-n-1,a-1,a,a-n-1,a,a-n);
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(ind);g.computeVertexNormals();return g;
}
function lathe(p,profile,c){
 const g=new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),112);
 g.rotateX(PI/2);return mesh(p,g,c);
}
