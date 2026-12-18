// Piano XY, kN, m. Sezioni in mm, modulo elastico in GPa.
const Beam = (() => {
  const constraints = {free:[], pin:[0,1], roller:[1], wall:[0], fixed:[0,1,2]};
  function section({shape,b,h,E}) {
    if (!(E>0 && b>0 && (shape==='circle'||h>0))) throw Error('Verifica le dimensioni della sezione e il modulo E.');
    const round=shape==='circle', d=b/1000, H=round?d:h/1000;
    const A=round?Math.PI*d*d/4:d*H, I=round?Math.PI*d**4/64:d*H**3/12;
    return {A,I,W:2*I/H,EA:E*1e6*A,EI:E*1e6*I,shear:round?4/3:1.5};
  }
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const mul=(A,x)=>A.map(row=>dot(row,x));
  const zeros=n=>Array(n).fill(0);
  const matrix=n=>Array.from({length:n},()=>zeros(n));
  // Fattorizzazione di Cholesky con equilibratura diagonale.
  function linear(K,f) {
    const n=f.length,L=matrix(n),s=K.map((r,i)=>Math.sqrt(r[i]));
    const x=zeros(n);
    for(let i=0;i<n;i++) {
      for(let j=0;j<=i;j++) {
        let v=K[i][j]/s[i]/s[j];
        for(let k=0;k<j;k++) v-=L[i][k]*L[j][k];
        if(i===j && !(v>1e-12)) throw Error('Sistema labile o mal condizionato. Controlla vincoli, collegamenti e rigidezze.');
        L[i][j]=i===j?Math.sqrt(v):v/L[j][j];
      }
      x[i]=(f[i]/s[i]-dot(L[i],x))/L[i][i];
    }
    for(let i=n-1;i>=0;i--) {
      for(let j=i+1;j<n;j++) x[i]-=L[j][i]*x[j];
      x[i]/=L[i][i];
    }
    return x.map((v,i)=>v/s[i]);
  }
  function element(nodes,e) {
    const a=nodes[e.a],b=nodes[e.b], dx=b.x-a.x,dy=b.y-a.y;
    const L=Math.hypot(dx,dy), c=dx/L,s=dy/L;
    if(!(L>1e-6)) throw Error('Due estremi coincidono.');
    const props=section(e.sec||{shape:'rect',b:100,h:200,E:210});
    const k=props.EA/L, r=props.EI/L, p=6*r/L, t=2*p/L;
    const K=[
      [ k,0,0,-k,0,0],[0,t,p,0,-t,p],[0,p,4*r,0,-p,2*r],
      [-k,0,0,k,0,0],[0,-t,-p,0,t,-p],[0,p,2*r,0,-p,4*r]
    ];
    const R=[[c,s,0,0,0,0],[-s,c,0,0,0,0],[0,0,1,0,0,0],
             [0,0,0,c,s,0],[0,0,0,-s,c,0],[0,0,0,0,0,1]];
    const qx=c*e.qx+s*e.qy,qy=-s*e.qx+c*e.qy;
    const f=[qx*L/2,qy*L/2,qy*L*L/12,qx*L/2,qy*L/2,-qy*L*L/12];
    const ids=[e.a,e.b].flatMap(i=>[3*i,3*i+1,3*i+2]);
    return {L,c,s,props,K,R,qx,qy,f,ids};
  }
  function solve({nodes,bars}) {
    if(!bars.length) throw Error('Disegna un tratto scegliendo due punti sulla griglia.');
    if(nodes.length>150) throw Error('Limite di 150 nodi per il calcolo locale.');
    const n=nodes.length*3,K=matrix(n),F=nodes.flatMap(a=>[a.fx,a.fy,a.m]);
    const free=zeros(n).map((_,i)=>i).filter(i=>!constraints[nodes[Math.floor(i/3)].support].includes(i%3));
    const elements=bars.map(e=>element(nodes,e));
    for(const el of elements) {
      const cols=el.R.map((_,j)=>el.R.map(row=>row[j]));
      cols.forEach((v,i)=>{
        const kv=mul(el.K,v),I=el.ids[i];
        F[I]+=dot(v,el.f);
        cols.forEach((w,j)=>K[I][el.ids[j]]+=dot(w,kv));
      });
    }
    const X=linear(free.map(i=>free.map(j=>K[i][j])),free.map(i=>F[i]));
    const U=zeros(n);
    free.forEach((i,j)=>U[i]=X[j]);
    const reactions=mul(K,U).map((v,i)=>v-F[i]);
    if(![...U,...reactions].every(Number.isFinite)) throw Error('Valori fuori scala.');
    const complete=bars.every(e=>e.sec);
    const degree=3*bars.length-free.length;
    return {U,reactions,degree,complete,approx:degree>0&&!complete,
      parts:elements.map((el,i)=>fields(el,el.ids.map(j=>U[j]),!!bars[i].sec))};
  }
  // Polinomi in ascisse locali crescenti. Si integrano N e M,
  // mantenendo il termine quartico della freccia sotto carico uniforme.
  const combine=(a,b,k,h)=>zeros(Math.max(a.length,b.length)).map((_,i)=>k*(a[i]||0)+h*(b[i]||0));
  const integral=(p,a,k)=>[a,...p.map((v,i)=>v*k/(i+1))];
  const value=(p,x)=>p.reduceRight((s,v)=>s*x+v,0);
  const derivative=p=>p.slice(1).map((v,i)=>v*(i+1));
  function fields(el,U,hasSection) {
    const {R,K,f,L,c,s,qx,qy,props:{EA,EI,A,W,shear}}=el;
    const D=mul(R,U), [fx,fy,m]=mul(K,D).map((v,i)=>v-f[i]);
    const N=[-fx,-qx], T=[fy,qy], M=integral(T,-m,1);
    const u=integral(N,D[0],1/EA), theta=integral(M,D[2],1/EI), v=integral(theta,D[1],1);
    const polynomials={N,T,M,ux:combine(u,v,1000*c,-1000*s),uy:combine(u,v,1000*s,1000*c),rot:theta.map(v=>v*1000)};
    if(hasSection) Object.assign(polynomials,{
      top:combine(N,M,.001/A,-.001/W),bottom:combine(N,M,.001/A,.001/W),
      tau:T.map(x=>shear*x*.001/A)
    });
    return {L,polynomials,at:x=>Object.fromEntries(Object.entries(polynomials).map(([k,p])=>[k,value(p,x)]))};
  }
  // Zeri interni per intervalli monotoni, incluse le radici multiple.
  function roots(p,L) {
    while(p.length && p[p.length-1]===0) p=p.slice(0,-1);
    if(p.length<2) return [];
    const marks=[0,...roots(derivative(p),L),L],out=[];
    for(let i=1;i<marks.length;i++) {
      let a=marks[i-1],b=marks[i],fa=value(p,a),fb=value(p,b);
      if(fa===0&&a>0) out.push(a);
      if(fa*fb>=0) continue;
      for(let j=0;j<52;j++) {
        const mid=(a+b)/2;
        if(value(p,mid)*fa>0) a=mid; else b=mid;
      }
      out.push((a+b)/2);
    }
    return out;
  }
  const stations=(p,L)=>[0,...roots(derivative(p),L),L];
  // Aste collineari ripassate a partire dallo stesso nodo. Due aste su
  // semirette opposte, o che si incrociano senza nodo, restano distinte.
  function mergeRetraced({nodes,bars}) {
    const pieces=[],attached=nodes.map(()=>[]),joints=new Set();
    function sameData(u,v){
      return u.qx===v.qx && u.qy===v.qy &&
        ['shape','E','b','h'].every(key=>u.sec?.[key]===v.sec?.[key]);
    }
    function add(edge){
      pieces.push(edge);
      attached[edge.a].push(edge);
      attached[edge.b].push(edge);
    }
    function detach(edge){
      pieces.splice(pieces.indexOf(edge),1);
      for(const i of [edge.a,edge.b])attached[i].splice(attached[i].indexOf(edge),1);
    }
    function insert(edge){
      for(const i of [edge.a,edge.b]){
        const j=edge.a===i?edge.b:edge.a;
        const x=nodes[j].x-nodes[i].x,y=nodes[j].y-nodes[i].y;
        for(const other of attached[i]){
          const k=other.a===i?other.b:other.a;
          const u=nodes[k].x-nodes[i].x,v=nodes[k].y-nodes[i].y;
          if(x*u+y*v<=0||Math.abs(x*v-y*u)>1e-8*Math.min(Math.hypot(x,y),Math.hypot(u,v)))continue;
          if(!sameData(edge,other))return false;
          if(j===k)return true;
          // Conserva il verso della prima asta sulla parte comune.
          if(x*x+y*y>u*u+v*v){
            joints.add(k);
            return insert({...edge,a:edge.a===i?k:j,b:edge.b===i?k:j});
          }
          joints.add(j);
          detach(other);
          const copy=()=>other.sec?{...other.sec}:null;
          return insert({...other,b:j,sec:copy()})&&insert({...other,a:j,sec:copy()});
        }
      }
      add(edge);
      return true;
    }
    for(const edge of bars)if(!insert(edge))return null;
    return joints.size||pieces.length<bars.length?{bars:pieces,joints:[...joints]}:null;
  }
  return {solve,section,stations,value,mergeRetraced};
})();
if(typeof module!=='undefined') module.exports=Beam;
