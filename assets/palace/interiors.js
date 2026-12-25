(function(root){
'use strict';
// Permanent surface geometry: finishes remain present even when images fail.
function create(THREE,world){
 const buffers=new Map(),colorCache=new Map(),specs=[];let tiles=0,mats=0,medallions=0;
 function bucket(name){if(!buffers.has(name))buffers.set(name,{p:[],c:[]});return buffers.get(name);}
 function face(name,points,color,shade=1){const b=bucket(name);let rgb=colorCache.get(color);if(!rgb){const c=new THREE.Color(color);rgb=[c.r,c.g,c.b];colorCache.set(color,rgb);}for(const i of[0,1,2,0,2,3]){b.p.push(...points[i]);b.c.push(rgb[0]*shade,rgb[1]*shade,rgb[2]*shade);}}
 function rect(name,x0,z0,x1,z1,y,color,shade=1){if(x1-x0<.001||z1-z0<.001)return;face(name,[[x0,y,z0],[x0,y,z1],[x1,y,z1],[x1,y,z0]],color,shade);}
 function noise(x,z){const n=Math.sin(x*17.13+z*43.17)*43758.5453;return n-Math.floor(n);}
 const palette={audience:['#7c837e',.80,.80,false],state:['#68757a',.88,.88,false],study:['#7d8076',.92,.60,true],library:['#777c76',.70,.70,false],residence:['#817b6e',.70,.70,true],court:['#758080',1.0,.56,true],office:['#7b8076',.75,.75,false],pavilion:['#7d847e',.86,.60,true],tower:['#717c7b',.85,.60,true]};
 function pave(x0,z0,x1,z1,y,color,tw,td,offset=false){
  rect('joints',x0,z0,x1,z1,y+.002,'#424e51');
  let row=0;for(let z=z0;z<z1-.002;z+=td,row++){const shift=offset&&row%2?tw/2:0;for(let x=x0-shift;x<x1-.002;x+=tw){const a=Math.max(x0,x)+.009,b=Math.min(x1,x+tw)-.009,c=z+.009,d=Math.min(z1,z+td)-.009;if(b<=a||d<=c)continue;rect('paving',a,c,b,d,y+.008,color,.93+noise(x,z)*.13);tiles++;}}
 }
 function band(x0,z0,x1,z1,y,width,color){
  rect('paving',x0,z0,x1,z0+width,y,color);rect('paving',x0,z1-width,x1,z1,y,color);rect('paving',x0,z0+width,x0+width,z1-width,y,color);rect('paving',x1-width,z0+width,x1,z1-width,y,color);
 }
 function woven(x,z,w,d,y,muted=false){
  mats++;const edge=.13,x0=x-w/2,z0=z-d/2,x1=x+w/2,z1=z+d/2;
  rect('woven',x0,z0,x1,z0+edge,y,'#5e5743');rect('woven',x0,z1-edge,x1,z1,y,'#5e5743');rect('woven',x0,z0+edge,x0+edge,z1-edge,y,'#5e5743');rect('woven',x1-edge,z0+edge,x1,z1-edge,y,'#5e5743');
  let row=0;for(let pz=z0+edge;pz<z1-edge;pz+=.14,row++){let col=0;for(let px=x0+edge;px<x1-edge;px+=.44,col++)rect('woven',px,pz,Math.min(x1-edge,px+.44),Math.min(z1-edge,pz+.14),y,muted?'#928873':'#a39a7a',((row+col)%2?.91:1.01)+noise(px,pz)*.025);}
  for(const side of[-1,1])rect('woven',x0+edge*1.5,z+side*(d/2-edge*2)-.015,x1-edge*1.5,z+side*(d/2-edge*2)+.015,y+.0025,'#665d46');
 }
 function lotus(x,z,y){
  medallions++;const a=1.12;rect('paving',x-a,z-a,x+a,z+a,y,'#48565a');rect('paving',x-a+.08,z-a+.08,x+a-.08,z+a-.08,y+.001,'#87908b');
  const b=bucket('woven'),c=new THREE.Color('#5d6d6c');
  function triangle(p,q,r){for(const v of[p,r,q]){b.p.push(...v);b.c.push(c.r,c.g,c.b);}}
  for(let k=0;k<8;k++){const angle=k*Math.PI/4,points=[];for(let j=0;j<=16;j++){const t=j/16*Math.PI*2,u=Math.sin(t)*.17,v=.42-Math.cos(t)*.34;points.push([x+Math.sin(angle)*v+Math.cos(angle)*u,y+.002,z+Math.cos(angle)*v-Math.sin(angle)*u]);}for(let j=1;j<points.length-2;j++)triangle(points[0],points[j],points[j+1]);}
 }
 function trimHall(h,front){
  const y=h.base+.38,half=h.w/2;
  if(h.style!=='pavilion')for(const side of[-1,1]){const x=h.x+side*(half-.38);face('joinery',[[x,y-.30,h.z-h.d/2+.1],[x,y+.30,h.z-h.d/2+.1],[x,y+.30,h.z+h.d/2-.1],[x,y-.30,h.z+h.d/2-.1]],'#635342');}
  if(!['court','study','pavilion'].includes(h.style)){
   const bay=h.w/h.bays,span=h.bays>=9?bay*1.5:bay*.5;
   rect('woven',h.x-span-.15,front-.10,h.x+span+.15,front+.10,h.base+.013,'#645442');
  }
 }
 for(const h of world.halls){
  const p=palette[h.style]||palette.office,outer={x0:h.x-h.w/2-2.86,x1:h.x+h.w/2+2.86,z0:h.z-h.d/2-2.86,z1:h.z+h.d/2+2.86},open=['court','study','pavilion'].includes(h.style),inside={x0:h.x-h.w/2+.42,x1:h.x+h.w/2-.42,z0:h.z-h.d/2+.42,z1:h.z+h.d/2-(open?.42:2.35)},y=h.base;
  // Four veranda strips surround the room without overlapping its finished surface.
  pave(outer.x0,outer.z0,outer.x1,inside.z0,y,'#687578',1.05,.58,true);pave(outer.x0,inside.z1,outer.x1,outer.z1,y,'#687578',1.05,.58,true);pave(outer.x0,inside.z0,inside.x0,inside.z1,y,'#687578',1.05,.58,true);pave(inside.x1,inside.z0,outer.x1,inside.z1,y,'#687578',1.05,.58,true);
  pave(inside.x0,inside.z0,inside.x1,inside.z1,y,p[0],p[1],p[2],p[3]);band(inside.x0,inside.z0,inside.x1,inside.z1,y+.010,.19,'#4c5b5b');band(inside.x0+.22,inside.z0+.22,inside.x1-.22,inside.z1-.22,y+.011,.035,'#9b9e8e');
  const cx=(inside.x0+inside.x1)/2,cz=(inside.z0+inside.z1)/2,iw=inside.x1-inside.x0,id=inside.z1-inside.z0;
  if(h.style==='audience')for(const side of[-1,1])woven(h.x+side*h.w*.235,h.z,Math.min(8.6,iw*.29),Math.min(12,id*.68),y+.015);
  if(h.style==='state')for(const side of[-1,1])woven(h.x+side*h.w*.24,h.z+1,Math.min(9,iw*.22),Math.min(16,id*.60),y+.015,true);
  if(h.style==='study'||h.style==='library')for(const side of[-1,1])woven(h.x+side*h.w*.23,h.z+h.d*.14,Math.min(4.6,iw*.26),Math.min(6.2,id*.32),y+.015,h.style==='library');
  if(h.style==='residence')woven(cx,cz,iw*.64,id*.56,y+.015);
  if(h.style==='office')for(const side of[-1,1])woven(h.x+side*h.w*.32,h.z-h.d*.26,4.5,3.2,y+.015,true);
  if(h.style==='state'||h.style==='audience')lotus(h.x,inside.z1-3.0,y+.012);
  trimHall(h,inside.z1+.15);specs.push({title:h.title,style:h.style,base:h.base,inside,outer,finish:p[0]});
 }
 // Finish the walkable gallery slabs and the existing low seat surfaces as well.
 for(const b of world.boxes){
  if(b.kind==='platform'&&(b.w===5||b.d===5))pave(b.x-b.w/2+.07,b.z-b.d/2+.07,b.x+b.w/2-.07,b.z+b.d/2-.07,b.y+b.h/2,'#717c7b',.95,.55,true);
  if(b.kind==='mat')woven(b.x,b.z,b.w-.03,b.d-.03,b.y+b.h/2+.002,true);
 }
 const group=new THREE.Group();group.name='palace-interior-finishes';const resources=[],meshes={};
 for(const[name,b]of buffers){if(!b.p.length)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));g.computeVertexNormals();g.computeBoundingSphere();const offset=name==='joints'?-1:name==='paving'?-2:-3,mat=new THREE.MeshLambertMaterial({vertexColors:true,side:name==='joinery'?THREE.DoubleSide:THREE.FrontSide,polygonOffset:true,polygonOffsetFactor:offset,polygonOffsetUnits:offset}),mesh=new THREE.Mesh(g,mat);mesh.name='palace-interior-'+name;group.add(mesh);resources.push(g,mat);meshes[name]=mesh;}
 group.userData={hallFinishes:specs,tiles,mats,medallions,usesImages:false};
 return{group,meshes,specs,tiles,mats,medallions,batches:group.children.length,dispose(){for(const r of resources)r.dispose();}};
}
// Sculpted Tang palace figures, imperial furnishings, gnarled pines, Taihu rocks, pond bridge and lotus pads in one merged batch.
function artisans(THREE,world,townPeople,groundAt,env){
 const pos=[],col=[],idx=[],colors=new Map(),pi=Math.PI,tau=2*pi;
 const hash=(x,y,z)=>{const n=Math.sin(x*12.9898+y*78.233+z*39.13)*43758.5453;return n-Math.floor(n);};
 const color=hex=>{if(!colors.has(hex))colors.set(hex,new THREE.Color(hex));return colors.get(hex);};
 const mix=(a,b,t)=>a+(b-a)*t;
 let ox=0,oz=0,cs=1,sn=0;
 function local(x,z,a=0){ox=x;oz=z;cs=Math.cos(a);sn=Math.sin(a);}
 function vtx(p,c,s){const v=color(c);pos.push(ox+p[0]*cs-p[2]*sn,p[1],oz+p[0]*sn+p[2]*cs);col.push(v.r*s,v.g*s,v.b*s);}
 function quad(a,b,c,d,h,s=1,t=s){const i=pos.length/3;vtx(a,h,s);vtx(b,h,s);vtx(c,h,t);vtx(d,h,t);idx.push(i,i+1,i+2,i,i+2,i+3);}
 function box(x,y,z,w,h,d,c,s=1){
  const l=x-w/2,r=x+w/2,a=z-d/2,b=z+d/2,t=y+h/2,f=y-h/2;
  const p=[l,t,a],q=[r,t,a],u=[r,t,b],v=[l,t,b],P=[l,f,a],Q=[r,f,a],U=[r,f,b],V=[l,f,b];
  quad(p,q,u,v,c,s*1.12);quad(P,Q,U,V,c,s*.45);
  quad(p,q,Q,P,c,.88*s,.62*s);quad(v,u,U,V,c,s,.76*s);quad(p,v,V,P,c,s*.68);quad(q,u,U,Q,c,s*.78);
 }
 function turn(x,z,rings,n=12,ratio=1,fold=0){
  let last;
  for(const [y,r,c,power=1] of rings){
   const row=[];
   for(let i=0;i<=n;i++){
    const t=i*tau/n,R=r*(1+(i%2)*fold);
    row.push([x+R*Math.cos(t),y,z+ratio*R*Math.sin(t)]);
    if(i&&last){const l=.82+.18*Math.cos(t-1.05);quad(last[i],last[i-1],row[i-1],row[i],c,l*power*.92,l*power);}
   }
   last=row;
  }
 }
 function beam(a,b,w,d,c,power=1){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dx,dz),full=Math.hypot(len,dy);
  if(full<1e-5)return;
  const nx=len?-dz/len:1,nz=len?dx/len:0;
  const at=(p,i,j)=>[p[0]+i*nx*w/2+j*nz*dy/full*d/2,p[1]-j*len/full*d/2,p[2]+i*nz*w/2-j*nx*dy/full*d/2];
  const row=p=>[at(p,1,-1),at(p,-1,-1),at(p,-1,1),at(p,1,1)],A=row(a),B=row(b);
  for(let i=0;i<4;i++){const j=(i+1)%4;quad(A[i],B[i],B[j],A[j],c,power*[1.14,.78,.5,.84][i]);}
 }
 const gold='#dca85b',copper='#9b6638',ink='#1d2530',red='#9e3626',teal='#356862',dark='#362326',wood='#5c3829',paper='#ead8b1';

 function palaceFigure(x,y0,z,yaw,cfg){
  local(x,z,yaw);
  const {cloth,border,sash,skin='#e8b88f',hair='#221f28',female=false,beard=false,elder=false,royal=false,tablet=false,guard=false}=cfg;
  const lathe=(u,v,rs,n=16,aspect=1,pleat=0)=>turn(u,v,rs.map(([h,...r])=>[y0+h,...r]),n,aspect,pleat);
  function oval(u,h,v,rx,ry,rz,c,n=10,soft=false){
   const rings=[];for(let j=0;j<=6;j++){const t=pi*j/6;rings.push([h-ry*Math.cos(t),rx*Math.sin(t),c,soft?.96+.1*j/6:.72+.36*j/6]);}lathe(u,v,rings,n,rz/rx);
  }
  const stitch=(A,B,r,c)=>beam([A[0],y0+A[1],A[2]],[B[0],y0+B[1],B[2]],r,r*.65,c);
  // Boots & layered Tang court robe with natural vertical drapery pleats.
  for(const s of [-1,1])oval(s*.14,.09,.07,.12,.085,.22,ink,8);
  lathe(0,0,[[.08,.44],[.15,.44,border],[.22,.43,sash],[.66,.35,cloth],[.98,.28,cloth]],24,.78,.055);
  lathe(0,0,[[.95,.29],[1.12,.30,cloth],[1.42,.36,cloth],[1.58,.38,cloth],[1.68,.31,cloth],[1.75,.20,cloth],[1.80,.12,border]],20,.77);
  // Imperial jade-plaque court belt (蹀躞带) & hanging pendant sashes.
  lathe(0,0,[[.95,.315],[.99,.326,gold],[1.06,.324,sash],[1.095,.316,gold]],18,.84);
  oval(0,1.03,.275,.07,.05,.028,gold,8);
  for(let k=-2;k<=2;k++)oval(k*.11,1.03,.25-Math.abs(k)*.03,.032,.038,.018,k%2?gold:'#69a896',6);
  for(const s of [-1,1]){
   oval(s*.29,1.64,.01,.12,.085,.14,cloth,10);
   stitch([s*.14,1.76,.11],[s*.18,1.64,.24],.07,border);
   stitch([s*.18,1.64,.24],[0,1.44,.29],.068,border);
   stitch([s*.12,1.01,.25],[s*.18,.52,.28],.042,sash);
   oval(s*.18,.50,.28,.034,.055,.026,gold,8);
   // Wide Tang court sleeves folded calmly in front.
   const bend=tablet?.28:female?.24:.21;
   const rows=[[0,.05,.005,cloth],[-.08,.13,.025,cloth],[-.28,.16,.07,cloth],[-.46,.21,.15,cloth],[-.58,.23,.21,border],[-.66,.22,.23,sash],[-.72,.19,.24,gold],[-.74,.09,.24,cloth]];
   let prev;
   for(let j=0;j<rows.length;j++){
    const [a,r,f,c]=rows[j],w=Math.max(0,-a/.74),row=[];
    for(let i=0;i<=14;i++){
     const t=i*tau/14,fl=1+.04*Math.sin(t*6);
     row.push([s*.36-s*w*.22+r*Math.cos(t)*fl,y0+1.63+a-.06*w*(1-Math.sin(t)),f*(bend/.21)+r*Math.sin(t)*fl]);
     if(j&&i){const l=.7+.28*Math.cos(t-1.0);quad(prev[i-1],prev[i],row[i],row[i-1],c,l*1.08,l*.86);}
    }
    prev=row;
   }
   oval(s*.14,1.02,bend+.18,.062,.065,.068,skin,8);
  }
  if(royal)oval(0,1.38,.305,.085,.085,.022,gold,10);
  if(female){
   // Flowing Tang silk shawl (披帛) over shoulders.
   for(const s of [-1,1]){
    stitch([s*.16,1.74,.16],[s*.38,1.42,.18],.062,'#d49b56');
    stitch([s*.38,1.42,.18],[s*.34,.82,.26],.054,'#e4b672');
    stitch([s*.34,.82,.26],[s*.22,.36,.32],.045,gold);
   }
  }
  if(tablet)box(0,y0+1.26,.41,.11,.56,.035,paper,1.1);
  // Neck & sculpted Tang head with soft warm skin lighting.
  lathe(0,0,[[1.74,.118],[1.84,.098,skin,1.02],[1.96,.106,skin,1.04]],14,.92);
  oval(0,2.16,.012,female?.242:.255,.285,female?.238:.25,skin,18,true);
  // Nose bridge, brows, eyes & mouth.
  beam([0,y0+2.21,.252],[0,y0+2.10,.282],.044,.038,skin,.92);
  for(const s of [-1,1]){
   oval(s*.245,2.14,-.005,.038,.062,.038,skin,8);
   // Eyes with white sclera, dark iris and eyelid line.
   box(s*.092,y0+2.17,.238,.082,.036,.024,'#f8ebda',1.05);
   oval(s*.092,2.17,.249,.023,.021,.012,'#261816',8);
   beam([s*.046,y0+2.192,.242],[s*.138,y0+2.192+(female?.008:0),.236],.014,.014,hair);
   // Eyebrows (willow arch for empress/women, heroic straight for emperor/officials).
   beam([s*.042,y0+2.225,.244],[s*.148,y0+2.232+(female?-.006:.008),.228],female?.015:.022,.015,elder?'#7b726c':'#2d2224');
   if(female)oval(s*.135,2.11,.212,.045,.026,.018,'#d97c74',6);
  }
  box(0,y0+2.035,.245,female?.078:.092,.024,.02,female?'#c94943':'#a25d51',1.05);
  if(beard){
   const bc=elder?'#6e6a68':hair;
   for(const s of [-1,1])stitch([s*.02,2.055,.258],[s*.095,2.02,.235],.028,bc);
   lathe(0,.228,[[1.74,.015],[1.86,.065,bc],[1.98,.085,bc],[2.02,.05,bc]],10,.55);
  }
  // Hair & Tang imperial headwear.
  lathe(0,-.045,[[2.04,.17],[2.22,.258,hair],[2.36,.272,hair],[2.48,.22,hair],[2.54,.08,hair]],16,.95);
  if(female){
   for(const s of [-1,1]){
    oval(s*.13,2.38,.16,.14,.09,.10,hair,12);
    oval(s*.21,2.24,.10,.055,.14,.06,hair,8);
    stitch([s*.26,2.08,.04],[s*.26,1.94,.04],.012,gold);
    oval(s*.26,1.93,.04,.024,.032,.02,border,6);
   }
   oval(0,2.54,-.04,.16,.15,.14,hair,14);
   // Empress golden phoenix crown / hairpin ornament.
   for(let j=-2;j<=2;j++){
    const a=j*.35;
    oval(Math.sin(a)*.17,2.46+Math.cos(a)*.06,.19,.036,.042,.024,j===0?'#c43a2f':gold,8);
   }
   stitch([-.26,2.52,-.02],[.26,2.60,-.02],.028,gold);
   if(royal)for(const s of [-1,1])stitch([s*.24,2.58,.01],[s*.28,2.34,.06],.012,gold);
  }else if(royal){
   // Emperor Li Shimin's black gauze Yishanguan (翼善冠) with upturned back wings & gold jewel.
   lathe(0,.008,[[2.31,.28],[2.36,.30,gold],[2.44,.29,ink],[2.58,.24,ink],[2.68,.14,ink],[2.72,0,ink]],18,1.02);
   for(const s of [-1,1]){
    stitch([s*.12,2.48,-.18],[s*.18,2.78,-.24],.055,ink);
    stitch([s*.14,2.56,-.20],[s*.18,2.76,-.24],.02,gold);
   }
   oval(0,2.44,.302,.052,.054,.02,gold,8);
   oval(0,2.44,.318,.028,.03,.012,'#c83b2c',6);
  }else if(guard){
   // Palace guard helmet/cap with bronze finial.
   lathe(0,0,[[2.31,.285],[2.37,.305,copper],[2.52,.25,ink],[2.66,.12,copper],[2.78,.02,gold]],14,1.02);
  }else{
   // Tang court official Futou cap with horizontal wings.
   lathe(0,.008,[[2.31,.282],[2.36,.302,sash],[2.45,.296,ink],[2.61,.235,ink],[2.68,.11,ink],[2.70,0,ink]],16,1.02);
   oval(0,2.44,.305,.046,.044,.016,gold,8);
   for(const s of [-1,1])stitch([s*.15,2.44,-.12],[s*.48,2.48,-.18],.065,ink);
  }
 }
 // 1. Three core Zhenguan historical figures in Liangyi Hall, Study, and Library.
 palaceFigure(0,.36,-48,0,{cloth:'#b88936',border:'#f0cf82',sash:'#963426',royal:true,beard:true}); // Li Shimin
 palaceFigure(-27,.36,3,0,{cloth:'#523b66',border:'#d6c299',sash:'#9e6936',beard:true,elder:true,tablet:true}); // Wei Zheng
 palaceFigure(27,.36,-7,0,{cloth:'#2d6b64',border:'#f0d494',sash:'#b24b3a',skin:'#f4c9a4',female:true,royal:true}); // Empress Zhangsun

 // 2. All 8 palace duty workers & their carved worktables (replacing blocky townActors).
 const workerStyles={
  gate:{cloth:'#4b5563',border:'#d6a85c',sash:'#8c3326',guard:true},
  clerk:{cloth:'#3b536b',border:'#dcc48f',sash:'#684135',tablet:true},
  lamp:{cloth:'#7d432e',border:'#eab66a',sash:'#385a56'},
  wood:{cloth:'#664b39',border:'#d2b07a',sash:'#3e4c59'},
  scribe:{cloth:'#52655a',border:'#e3cfa0',sash:'#784434',tablet:true},
  water:{cloth:'#325d62',border:'#d8c28c',sash:'#8a4b32'},
  flower:{cloth:'#88475a',border:'#f0cf99',sash:'#3c6862',female:true,skin:'#f2c59e'},
  ball:{cloth:'#7c4c33',border:'#e6bc74',sash:'#365268'}
 };
 for(const n of townPeople||[]){
  const y0=groundAt?groundAt(n.point[0],n.point[1]):0;
  const tag=n.id.replace('palace-','');
  palaceFigure(n.point[0],y0,n.point[1],0,workerStyles[tag]||{cloth:'#475e66',border:'#dcc28b',sash:'#6e3e2f'});
  // Carved lacquer worktable in front of each worker.
  local(n.point[0],n.point[1]+1.15,0);
  box(0,y0+.72,0,1.16,.11,.88,'#6c3926');
  box(0,y0+.78,0,1.06,.03,.78,gold);
  for(const sx of [-.48,.48])for(const sz of [-.34,.34])turn(sx,sz,[[y0,.06],[y0+.08,.065,copper],[y0+.66,.048,wood]],8);
  if(n.prop==='lamp')turn(0,0,[[y0+.79,.16],[y0+.85,.22,dark],[y0+1.26,.22,'#ffbb58',1.9],[y0+1.34,.26,red],[y0+1.44,0,gold]],10);
  else if(n.prop==='plant'){
   turn(0,0,[[y0+.79,.18],[y0+1.04,.24,teal],[y0+1.08,.26,gold]],10);
   for(let j=0;j<5;j++){const a=j*tau/5;beam([0,y0+1.05,0],[Math.cos(a)*.22,y0+1.38+.08*(j%2),Math.sin(a)*.22],.05,.05,'#48805c');}
  }else if(n.prop==='ball'){
   turn(-.12,0,[[y0+.79,.08],[y0+.95,.18,'#e5cb94'],[y0+1.11,0,'#c9a66b']],10);
   beam([.24,y0+.82,-.34],[.24,y0+.84,.36],.05,.05,wood);
  }else{
   for(let i=0;i<3;i++)box(0,y0+.83+i*.06,0,.62,.045,.42,i%2?paper:'#465a72');
  }
 }

 // 3. Sculpted imperial folding screens (屏风), gilded Boshan censers & study bookcases.
 function foldingScreen(x,y0,z,w,h,panels){
  local(x,z,0);
  const pw=w/panels;
  for(let i=0;i<panels;i++){
   const px=-w/2+(i+.5)*pw,zig=(i%2?.12:-.12);
   box(px,y0+h/2,zig,pw-.04,h,.18,'#4f2a22');
   box(px,y0+h/2,zig+.1,pw-.24,h-.42,.04,'#c9a66b');
   // Painted mountain silhouette relief cleanly offset in front of the silk panel.
   for(let m=0;m<3;m++){
    const mh=.55+m*.45,my=y0+.55+mh*.4,dz=zig+.145+m*.006;
    quad([px-pw*.38,y0+.45,dz],[px+pw*.38,y0+.45,dz],[px+(m-1)*pw*.18,my+mh,dz],[px-(m-1)*pw*.1,my+mh*.8,dz],['#2f4c49','#45675e','#647e6c'][m]);
   }
   for(const s of [-1,1]){
    box(px,y0+h/2+s*(h/2-.08),zig+.09,pw-.02,.12,.12,gold);
    box(px+s*(pw/2-.04),y0+h/2,zig+.09,.09,h,.12,copper);
   }
  }
 }
 foldingScreen(0,.36,-54,10,4.2,5);
 foldingScreen(0,1.8,111,12,4.5,6);
 // Twin gilded bronze Boshan incense burners in Taiji Hall.
 for(const sx of [-18,18]){
  local(sx,117,0);
  turn(0,0,[[1.8,.72],[1.96,.75,'#6b6e72'],[2.12,.58,copper],[2.42,.26,gold],[2.95,.22,copper],[3.15,.55,gold],[3.48,.62,'#e5b665'],[3.72,.45,copper],[4.18,.22,gold],[4.48,.04,gold]],14);
 }
 // Sculpted multi-tier timber bookcases packed with scrolls in Wei Zheng's study.
 for(const bx of [-33,-21])for(const bz of [-2,16]){
  local(bx,bz,0);
  const y0=.36;
  box(0,y0+1.15,-.44,2.05,2.3,.08,wood);
  for(const s of [-1,1])box(s*.98,y0+1.15,0,.12,2.3,.96,wood);
  for(let j=0;j<5;j++){
   const sy=y0+.24+j*.48;
   box(0,sy,0,2.04,.09,.96,'#6e3e2c');
   box(0,sy+.03,.49,2.04,.03,.03,gold);
   if(j<4)for(let k=-3;k<=3;k++)box(k*.24,sy+.18,.18,.17,.26,.54,['#3b5268','#964133','#d6ba86','#3c6b5e'][Math.abs(k+j)%4]);
  }
 }

 // 4. Gnarled Tang palace pines & courtyard trees (replacing boxy trees).
 function palaceTree(x,z,scale=1,isPine=true){
  local(x,z,hash(x,7,z)*tau);
  const bark='#543a2f',s=scale;
  turn(0,0,[[0,.75*s],[.28*s,.62*s,'#3c4b39'],[.55*s,.44*s,bark]],9,.88,.14);
  const topY=(isPine?4.1:4.8)*s;
  beam([0,0,0],[.22*s,topY*.55,0],.62*s,.58*s,bark);
  beam([.22*s,topY*.55,0],[-.15*s,topY,.12*s],.42*s,.4*s,'#68493a');
  for(let i=0;i<5;i++){
   const a=i*tau/5;
   beam([0,.5*s,0],[Math.cos(a)*.95*s,.04,Math.sin(a)*.95*s],.2*s,.22*s,bark);
  }
  const nB=isPine?8:10;
  for(let j=0;j<nB;j++){
   const a=j*2.4+x,r=(1-j/(nB+2))*(isPine?2.85:2.55)*s,by=(isPine?2.65:3.1)*s+j*.32*s;
   const cx=Math.cos(a)*r,cz=Math.sin(a)*r;
   beam([0,by-.75*s,0],[cx,by,cz],.19*s,.18*s,bark);
   const R=(isPine?1.55:1.25)*s*(.85+.25*hash(x,j,z));
   const h1=isPine?'#1a3e38':'#1d4a3d',h2=isPine?'#2c6152':'#347056',h3=isPine?'#4b8269':'#5a916b';
   turn(cx,cz,[[by-.42*s,0],[by-.12*s,R*.88,h1],[by+.08*s,R,h2],[by+.44*s,R*.68,h3],[by+.78*s,0,h3]],9,.82,.22);
  }
 }
 for(const b of world.boxes){
  if(b.kind==='tree'&&b.replaced)palaceTree(b.x,b.z,b.pineScale||1,!!b.pineScale);
 }

 // 5. Sculpted Taihu scholar rocks (太湖石) replacing dodecahedrons in the rockery.
 for(const b of world.boxes){
  if(b.kind==='garden-rock'&&b.replaced){
   local(b.x,b.z,hash(b.x,13,b.z)*tau);
   const r=b.w*.45,h=b.h;
   turn(0,0,[[0,r*1.12],[h*.16,r*1.04,'#495658'],[h*.38,r*.78,'#606e6f'],[h*.64,r*.92,'#758380'],[h*.86,r*.64,'#6b7a74'],[h,r*.32,'#4e6d57'],[h*1.06,0,'#638064']],9,.78,.28);
   // Secondary crag & mossy stone footing.
   turn(r*.52,r*.28,[[0,r*.58],[h*.35,r*.44,'#536062'],[h*.62,r*.28,'#798782'],[h*.72,0,'#54735a']],7,.8,.24);
  }
 }

 // 6. Sculpted pond bridge balustrades, lotus-bud posts, bridge lanterns, curled 3D lotus pads & garden blooms.
 {
  local(-46,-126,0);
  for(const sz of [-1.95,1.95]){
   box(0,.58,sz,33.2,.11,.15,'#9e9788');
   box(0,.98,sz,33.2,.13,.18,red);
   box(0,1.07,sz,33.2,.05,.2,gold);
   for(let px=-15.5;px<=15.5;px+=1.25)box(px,.62,sz,.08,.68,.09,'#b7ad9a');
   for(let px=-15;px<=15;px+=5){
    box(px,.64,sz,.24,1.05,.24,'#a9a08f');
    turn(px,sz,[[1.14,.17],[1.24,.19,copper],[1.36,.13,'#ead4a3'],[1.48,0,gold]],8);
    if(Math.abs(px)===5||Math.abs(px)===15){
     turn(px,sz,[[1.28,.15],[1.38,.22,dark],[1.45,.2,gold],[1.86,.2,'#ffbc58',2.2],[1.96,.3,ink],[2.16,0,gold]],8);
    }
   }
  }
 }
 // Curled 3D lotus pads on the pond.
 for(const b of world.boxes){
  if(b.kind==='lotus-pad'&&b.replaced){
   local(b.x,b.z,hash(b.x,29,b.z)*tau);
   const r=.68;
   for(let i=0;i<11;i++){
    const a0=i*tau/12,a1=(i+1)*tau/12;
    quad([0,.17,0],[Math.cos(a0)*r*.55,.18,Math.sin(a0)*r*.55],[Math.cos(a0)*r,.22,Math.sin(a0)*r],[Math.cos(a1)*r,.22,Math.sin(a1)*r],i%2?'#36684c':'#487d5a',.75,1.15);
   }
  }else if(b.kind==='garden-bloom'&&b.replaced){
   local(b.x,b.z,hash(b.x,37,b.z)*tau);
   beam([0,.26,0],[.04,.84,.02],.055,.055,'#3f6e4c');
   for(let j=0;j<5;j++){
    const a=j*tau/5;
    quad([0,.84,0],[Math.cos(a-.35)*.16,.9,Math.sin(a-.35)*.16],[Math.cos(a)*.28,.95,Math.sin(a)*.28],[Math.cos(a+.35)*.16,.9,Math.sin(a+.35)*.16],b.color==='lotusFlower'?'#e8b8b4':'#78a377',.8,1.25);
   }
   turn(0,0,[[.84,.06],[.91,.07,gold],[.95,0,'#f8e09e']],6);
  }
 }

 // 7. Taiji Hall (太极殿) grand upper double-eave hipped roof (重檐庑殿上层), gilded chiwei, marble terrace balustrades & forecourt bronze cranes/censers.
 {
  const A=27.8,B=13.8,R=A-B*.86,baseY=17.4,topY=23.3,lift=1.55,steps=5;
  // Upper clerestory drum & warm lattice windows above the lower roof slope (well behind & above the y=11.15 plaque).
  local(0,125,0);
  box(0,16.4,0,48.6,2.1,21.2,'#522d28');
  for(const s of [-1,1]){
   box(0,15.55,s*10.75,49.4,.26,.48,teal);
   box(0,17.32,s*10.85,49.8,.28,.54,red);
   box(0,17.50,s*10.92,50.2,.11,.58,gold);
   for(let j=-22;j<=22;j+=4){
    box(j,16.45,s*10.68,2.6,1.18,.12,'#e2a35c',1.15);
    for(let k=-1;k<=1;k++)box(j+k*.68,16.45,s*10.76,.08,1.20,.08,dark);
    box(j+2,17.12,s*11.05,.56,.32,.64,copper);
   }
  }
  // Four swept hipped slopes with outward/upward normals for MeshLambertMaterial.
  for(let face=0;face<4;face++){
   const end=face>=2,L=end?B:A;
   local(0,125,face===0?0:face===1?pi:face===2?pi/2:-pi/2);
   const pt=(u,t,dy=0)=>{
    const corner=Math.pow(Math.abs(u),3.6);
    const y=mix(topY,baseY,1-Math.pow(1-t,1.52))+lift*corner*(.22+.78*t)+dy;
    return end?[u*B*t,y,mix(R,A,t)]:[u*mix(R,A,t),y,B*t];
   };
   const cols=Math.ceil(L*1.3)*2;
   for(let i=0;i<cols;i++){
    const u=i*2/cols-1,v=(i+1)*2/cols-1,k=(i%2?.86:1.08)*(end?.92:1);
    for(let j=0;j<steps;j++){
     const a=j/steps,b=(j+1)/steps;
     quad(pt(u,a),pt(u,b),pt(v,b),pt(v,a),'#3b5563',k*(1.12-a*.28),k*(.92-b*.24));
    }
    quad(pt(u,1),pt(u,1,-.26),pt(v,1,-.26),pt(v,1),ink,.95);
    quad(pt(u,1,-.25),pt(u,1,-.38),pt(v,1,-.38),pt(v,1,-.25),gold,.95);
   }
   if(!end)for(const side of [-1,1]){
    for(let j=0;j<steps;j++)beam(pt(side,j/steps,.14),pt(side,(j+1)/steps,.14),.34,.30,'#4f626e');
    const tip=pt(side,1,.14),up=[tip[0]+side*.52,tip[1]+.42,tip[2]+.42];
    beam(tip,up,.30,.32,ink);beam(up,[up[0]+side*.22,up[1]+.58,up[2]+.16],.20,.20,gold);
   }
  }
  local(0,125,0);
  const ry=topY+lift*.22;
  box(0,ry+.18,0,2*R+.5,.38,.52,'#4e606b');
  box(0,ry+.41,0,2*R+.6,.12,.34,gold);
  // Twin monumental gilded Tang Chiwei (鎏金鸱尾) crowning the main ridge.
  for(const s of [-1,1]){
   const p=[s*(R-.5),ry+.22,0],q=[s*(R+.45),ry+.72,0],r=[s*(R+.72),ry+1.68,0];
   beam(p,q,.54,.46,'#465661');beam(q,r,.44,.38,gold);
   beam(r,[r[0]-s*.52,ry+1.96,0],.28,.20,gold);
  }
  // Carved white-stone terrace balustrades around Taiji Hall platform (leaving central 8-unit stairs open).
  for(const sz of [-1,1]){
   const z=sz*17.86;
   for(const s of [-1,1]){
    const x0=4.5,x1=33.8,len=x1-x0,mx=s*(x0+len/2);
    box(mx,1.8+.46,z,len,.11,.18,'#aba596');
    box(mx,1.8+.92,z,len,.13,.20,'#c8c0ae');
    box(mx,1.8+1.01,z,len,.04,.22,gold);
    for(let px=x0+.6;px<x1;px+=1.45)box(s*px,1.8+.52,z,.09,.78,.10,'#bdb5a3');
    for(let px=x0;px<=x1;px+=5.8){
     box(s*px,1.8+.56,z,.26,1.12,.26,'#b5ad9c');
     turn(s*px,z,[[2.92,.18],[3.04,.20,copper],[3.18,.14,'#efe0b9'],[3.32,0,gold]],8);
    }
   }
  }
  for(const sx of [-1,1]){
   const x=sx*33.86;
   box(x,1.8+.46,0,.18,.11,35.6,'#aba596');
   box(x,1.8+.92,0,.20,.13,35.6,'#c8c0ae');
   for(let pz=-17.2;pz<=17.2;pz+=1.6)box(x,1.8+.52,pz,.10,.78,.09,'#bdb5a3');
   for(let pz=-17.8;pz<=17.8;pz+=5.9){
    box(x,1.8+.56,pz,.26,1.12,.26,'#b5ad9c');
    turn(x,pz,[[2.92,.18],[3.04,.20,copper],[3.18,.14,'#efe0b9'],[3.32,0,gold]],8);
   }
  }
  // Twin gilded bronze cranes (鎏金仙鹤) & tripod censers (三足香鼎) flanking the forecourt stairs.
  for(const s of [-1,1]){
   local(s*7.6,146.4,0);
   box(0,.34,0,1.24,.68,1.24,'#7a807d');box(0,.72,0,1.34,.10,1.34,'#aca697');
   for(const lx of [-.11,.11])beam([lx,.77,0],[lx,1.52,-.04],.05,.05,copper);
   turn(0,-.06,[[1.44,.08],[1.62,.26,gold],[1.84,.24,'#e8be6b'],[1.98,.08,gold]],12,1.45);
   beam([0,1.86,.16],[0,2.48,.28],.09,.10,gold);
   beam([0,2.46,.27],[0,2.56,.52],.055,.055,copper);
   turn(0,.28,[[2.44,.07],[2.54,.09,red],[2.58,0,gold]],8);
   local(s*12.4,146.4,0);
   box(0,.28,0,1.56,.56,1.56,'#767d7a');
   for(let k=0;k<3;k++){const a=k*tau/3;beam([Math.cos(a)*.46,.56,Math.sin(a)*.46],[Math.cos(a)*.34,1.18,Math.sin(a)*.34],.15,.15,copper);}
   turn(0,0,[[1.08,.36],[1.26,.64,copper],[1.62,.68,gold],[1.74,.56,copper],[1.84,.62,gold],[2.16,.24,gold],[2.38,0,gold]],14);
  }
 }

 // 8. Sculpted Taiji Hall imperial throne dais (须弥座御榻、龙纹凭几与宫灯烛台), Liangyi seats, 5 evidence desks, Empress silk stand & ballcourt goal.
 {
  // Taiji Hall Sumeru dais fascia (preserving paved stone tiles at y=2.408).
  local(0,116,0);
  box(0,1.90,0,10.16,.20,5.16,'#6e685f');
  box(0,2.08,0,9.86,.22,4.86,'#4d2a22');
  box(0,2.29,0,10.12,.21,5.12,'#7c412d');
  box(0,2.385,0,10.22,.03,5.22,gold);
  for(let px=-4.5;px<=4.5;px+=1.5)for(const sz of [-2.46,2.46])box(px,2.08,sz,.14,.22,.12,gold);
  // Low carved perimeter rail along back & sides of the dais.
  box(0,2.68,-2.42,9.9,.09,.12,red);box(0,2.74,-2.42,9.94,.04,.14,gold);
  for(const sx of [-4.92,4.92]){
   box(sx,2.68,-.35,.12,.09,4.2,red);box(sx,2.74,-.35,.14,.04,4.24,gold);
   for(const pz of [-2.42,-.35,1.72])turn(sx,pz,[[2.40,.11],[2.80,.09,red],[2.90,.12,gold],[2.98,0,gold]],8);
  }
  // Imperial brocade carpet, carved Tang couch-throne (御榻), curved gilded armrest (凭几) & twin palace candlestands.
  box(0,2.418,-.2,4.4,.018,3.2,'#8c3125');
  box(0,2.428,-.2,4.1,.012,2.9,'#b88b44');
  local(0,115,0);
  box(0,2.52,0,3.24,.20,1.92,'#4f2720');
  box(0,2.80,0,3.06,.38,1.76,'#7a3126');
  box(0,3.01,0,3.16,.07,1.86,gold);
  box(0,3.06,.04,2.86,.08,1.58,'#c89643');
  // Three-panel carved gilded lattice throne screenback.
  for(const [bx,bw,bh] of [[0,1.42,1.26],[-1.12,.86,1.04],[1.12,.86,1.04]]){
   box(bx,3.04+bh/2,-.82,bw,bh,.12,'#4d251f');
   box(bx,3.04+bh/2,-.75,bw-.16,bh-.18,.05,'#b8893c');
   box(bx,3.04+bh+.04,-.82,bw+.10,.09,.16,gold);
  }
  // Curved dragon-gold Pingji armrest (凭几) on the couch.
  beam([-.68,3.34,.36],[.68,3.34,.36],.14,.10,gold);
  for(const sx of [-.56,0,.56])turn(sx,.36,[[3.08,.05],[3.30,.035,copper]],8);
  // Twin tall gilded palace candlestands flanking the throne.
  for(const sx of [-3.65,3.65]){
   turn(sx,.2,[[2.41,.34],[2.52,.30,copper],[2.65,.14,gold],[3.85,.08,red],[3.96,.26,gold],[4.05,.22,copper],[4.42,.18,'#ffbe5c',1.9],[4.54,.24,red],[4.68,0,gold]],12);
  }

  // Two carved official seats in Liangyi Hall.
  for(const sx of [-10,10]){
   local(sx,-48,0);
   const y0=.36;
   box(0,y0+.42,0,2.24,.16,1.32,wood);
   box(0,y0+.54,0,2.08,.10,1.18,red);
   box(0,y0+.59,0,2.12,.03,1.22,gold);
   for(const lx of [-.96,.96])for(const lz of [-.52,.52])turn(lx,lz,[[y0,.08],[y0+.36,.065,wood]],8);
   box(0,y0+1.06,-.58,2.18,1.02,.12,wood);
   box(0,y0+1.06,-.51,1.92,.80,.05,'#8e3629');
   box(0,y0+1.58,-.58,2.26,.08,.16,gold);
  }

  // Five carved Tang evidence desks with scrolls, inkstones & brush rests (leaving echo zones at [-5,-41] and [5,-41] clear).
  for(const [dx,dz,hasEcho] of [[-31,11,false],[-24,10,false],[25,1,false],[-5,-41,true],[5,-41,true]]){
   local(dx,dz,0);
   const y0=.36,top=y0+1.015;
   box(0,top-.07,0,3.18,.14,1.78,'#563024');
   box(0,top-.01,0,3.02,.03,1.62,'#344d4b');
   for(const s of [-1,1]){
    box(0,top-.015,s*.83,3.06,.028,.035,gold);
    box(s*1.52,top-.015,0,.035,.028,1.64,gold);
    box(s*1.22,y0+.48,0,.22,.92,1.42,wood);
    box(s*1.22,y0+.10,0,.30,.16,1.54,copper);
    box(0,top-.20,s*.72,2.46,.12,.09,red);
   }
   if(!hasEcho){
    box(-.12,top+.022,.04,1.88,.03,1.08,paper);
    for(const s of [-1,1])turn(-.12+s*.96,.04,[[top+.01,.045],[top+.05,.045,gold]],8,22);
    for(let i=-2;i<=2;i++)box(-.12+i*.32,top+.042,.04,.045,.012,.72,ink);
   }else{
    box(-1.05,top+.022,.04,.66,.028,1.02,paper);
   }
   turn(1.16,-.42,[[top,.09],[top+.045,.105,ink],[top+.06,.085,dark]],12,.75);
   turn(1.18,.36,[[top,.07],[top+.22,.085,teal],[top+.24,.095,gold]],10);
   beam([1.18,top+.20,.36],[1.24,top+.44,.40],.025,.025,copper);
  }

  // Empress Zhangsun's carved rosewood garment stand & draped plain-sleeve silk robe (33, -2).
  {
   local(33,-2,0);
   const y0=.36;
   for(const sx of [-1.2,1.2]){
    box(sx,y0+.08,0,.26,.14,.58,copper);
    turn(sx,0,[[y0+.14,.09],[y0+1.66,.075,wood],[y0+1.76,.10,gold]],10);
   }
   box(0,y0+1.62,0,2.92,.11,.14,wood);
   box(0,y0+1.70,0,3.12,.06,.16,gold);
   box(0,y0+1.32,0,2.44,.07,.09,red);
   // Draped pleated pale-silk garment with plain mended cuffs.
   for(let i=-3;i<=3;i++){
    const px=i*.24,fold=(i%2?.025:-.025);
    box(px,y0+1.02,fold,.23,1.16,.11,i%2?'#c7cbb6':'#dce0cc');
   }
   for(const sx of [-.86,.86])box(sx,y0+1.26,0,.24,.68,.13,'#aeb7a8');
  }

  // Palace ballcourt carved Tang polo goal screen (z=62, x=96) & crescent mallet racks (x=80, 112).
  {
   local(96,62,0);
   for(const sx of [-6.5,6.5]){
    turn(sx,0,[[0,.52],[.32,.46,'#7c827e'],[.44,.38,copper],[3.18,.32,red],[3.32,.40,gold]],12);
   }
   box(0,3.04,0,14.4,.44,.62,red);
   box(0,3.30,0,14.9,.14,.74,gold);
   box(0,3.46,0,15.3,.18,.84,'#3e5258');
   // Framed side lattice screens leaving the central 4-unit ground scoring mouth [x=-2..2, y=0..1.95] completely open.
   for(const sx of [-4,4]){
    box(sx,1.04,0,3.92,1.98,.28,'#4f2b23');
    box(sx,1.04,0,3.56,1.62,.34,'#8d3427');
    for(const k of [-1,1]){
     box(sx,1.04+k*.82,0,3.68,.08,.38,gold);
     box(sx+k*1.78,1.04,0,.08,1.68,.38,gold);
    }
    turn(sx,0,[[.90,.36],[1.18,.36,gold]],12,.12);
   }
   box(0,2.32,0,4.1,.68,.34,'#4f2b23');
   box(0,2.32,0,3.74,.44,.40,teal);
   box(0,1.98,0,4.16,.09,.42,gold);
  }
  for(const rx of [80,112]){
   local(rx,87,0);
   box(0,.72,0,3.04,.12,1.18,wood);
   box(0,.79,0,2.88,.03,1.02,'#8d3629');
   for(const sx of [-1.25,1.25])for(const sz of [-.42,.42])turn(sx,sz,[[0,.08],[.66,.065,wood]],8);
   local(rx,91,0);
   box(0,.10,0,1.56,.16,.56,'#6e7572');
   for(const sx of [-.62,.62])turn(sx,0,[[.16,.08],[2.68,.065,wood],[2.78,.09,gold]],8);
   box(0,2.42,0,1.42,.10,.14,red);box(0,1.18,0,1.42,.08,.12,copper);
   for(let i=-1;i<=1;i++){
    const mx=i*.42;
    beam([mx,.24,0],[mx,2.64,-.04],.065,.065,'#9c6c42');
    beam([mx,.26,0],[mx+.22,.16,.18],.08,.12,copper);
    beam([mx+.22,.16,.18],[mx+.36,.22,.28],.07,.10,gold);
   }
  }
 }

 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
 g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
 const mat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
 const u=env||{day:{value:.18},autumn:{value:0},snow:{value:0}};
 mat.onBeforeCompile=shader=>{
  shader.uniforms.dayFactor=u.day;shader.uniforms.seasonAutumn=u.autumn;shader.uniforms.seasonSnow=u.snow;
  shader.vertexShader='varying vec3 artW;varying vec3 artN;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n artW=(modelMatrix*vec4(position,1.)).xyz;artN=normalize(mat3(modelMatrix)*normal);');
  shader.fragmentShader='uniform float dayFactor,seasonAutumn,seasonSnow;varying vec3 artW;varying vec3 artN;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float gDom=diffuseColor.g-max(diffuseColor.r*1.08,diffuseColor.b*.94);
   float isTree=smoothstep(.02,.09,gDom)*smoothstep(1.8,3.2,artW.y);
   if(seasonAutumn>.01&&isTree>.01){
    float h=fract(sin(dot(floor(artW.xz*.25),vec2(12.9898,78.233)))*43758.5453);
    vec3 aut=mix(vec3(.82,.54,.14),vec3(.70,.22,.12),smoothstep(.35,.78,h))*(.75+diffuseColor.g*1.2);
    diffuseColor.rgb=mix(diffuseColor.rgb,aut,seasonAutumn*isTree*.85);
   }
   if(seasonSnow>.01){
    float up=smoothstep(.48,.86,abs(artN.y))*smoothstep(.5,1.2,artW.y);
    float outdoor=step(13.5,artW.y)+step(36.,abs(artW.x))+step(140.,artW.z)+step(-68.,-artW.z);
    vec3 sc=mix(vec3(.72,.80,.90),vec3(.92,.95,.99),dayFactor);
    diffuseColor.rgb=mix(diffuseColor.rgb,sc,seasonSnow*up*clamp(outdoor,0.,1.)*.72);
   }
  `);
 };
 const mesh=new THREE.Mesh(g,mat);mesh.name='palace-artisans';
 return {mesh,batches:1,triangles:idx.length/3,dispose(){g.dispose();mat.dispose();}};
}
root.ChanganPalaceInteriors={create,artisans};
})(typeof window!=='undefined'?window:globalThis);

