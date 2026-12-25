(function(root){
'use strict';
function create(THREE,hex,rain=false){
 const geometry=new THREE.SphereGeometry(1800,40,24);
 const uniforms={
  horizonColor:{value:new THREE.Color(/^[a-f0-9]{6}$/i.test(hex)?'#'+hex:'#1b2c3a').convertLinearToSRGB()},
  cloudCover:{value:rain?1:0},
  dayFactor:{value:.18},
  sunY:{value:.06},
  seasonSnow:{value:0},
  seasonAutumn:{value:0}
 };
 const material=new THREE.ShaderMaterial({
  side:THREE.BackSide,depthWrite:false,depthTest:false,fog:false,toneMapped:false,uniforms,
  vertexShader:'varying vec3 skyDirection;void main(){skyDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position.z=gl_Position.w;}',
  fragmentShader:`precision highp float;uniform vec3 horizonColor;uniform float cloudCover,dayFactor,sunY,seasonSnow,seasonAutumn;varying vec3 skyDirection;
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),mix(hash(i+vec2(0.0,1.0)),hash(i+1.0),f.x),f.y);}
  void main(){
   vec3 d=normalize(skyDirection);float h=max(0.0,d.y);
   vec3 nightCol=mix(horizonColor,vec3(.018,.035,.070),pow(h,.48));
   vec3 zenithDay=mix(vec3(.13,.33,.58),vec3(.26,.38,.50),seasonSnow*.55);
   zenithDay=mix(zenithDay,vec3(.17,.31,.50),seasonAutumn*.35);
   vec3 horDay=mix(horizonColor,vec3(.78,.84,.90),seasonSnow*.45);
   vec3 dayCol=mix(horDay,zenithDay,pow(h,.62));
   vec3 color=mix(nightCol,dayCol,dayFactor);
   vec2 uv=vec2(atan(d.x,d.z),asin(clamp(d.y,-1.0,1.0)));
   vec2 skyP=d.xz/(h+.32);
   float cloud=noise(skyP*1.9)*.65+noise(skyP*4.4+vec2(3.1,1.7))*.35;
   vec3 cTint=mix(vec3(.30,.34,.39),vec3(.78,.80,.82),dayFactor);
   color+=cTint*smoothstep(.62,.90,cloud)*mix(.10,.26,dayFactor)*smoothstep(0.0,.08,h);
   float nightMask=(1.0-cloudCover)*(1.0-smoothstep(.15,.72,dayFactor));
   vec2 cell=floor(uv*120.0),local=fract(uv*120.0)-.5;
   float star=step(.992,hash(cell))*(1.0-smoothstep(0.0,.075,length(local)))*.45*smoothstep(.07,.4,h);
   vec3 moonDir=normalize(vec3(-.45,.40,-.72));
   float dist=length(d-moonDir);
   float disc=1.0-smoothstep(.017,.019,dist);
   float craters=.86+.08*noise(d.xz*480.0);
   float halo=exp(-dist*36.0)*.055;
   color+=(vec3(star)+vec3(.63,.66,.63)*disc*craters+vec3(.55,.59,.64)*halo)*nightMask;
   if(dayFactor>.05){
    vec3 sunDir=normalize(vec3(-.38,max(.08,sunY),-.86));
    float sd=length(d-sunDir);
    float sVis=(1.0-cloudCover)*smoothstep(.05,.45,dayFactor);
    color+=sVis*(vec3(.30,.20,.09)*exp(-sd*7.0)+vec3(.58,.48,.32)*exp(-sd*28.0));
    color=mix(color,vec3(1.0,.97,.86),sVis*(1.0-smoothstep(.026,.034,sd)));
   }
   gl_FragColor=vec4(color,1.0);
  }`
 });
 const mesh=new THREE.Mesh(geometry,material);mesh.name='palace-night-sky';mesh.frustumCulled=false;mesh.renderOrder=-1000;
 function setAtmosphere({horizonHex,day,sunY,snow,autumn,rain}){
  if(/^[a-f0-9]{6}$/i.test(horizonHex))uniforms.horizonColor.value.set('#'+horizonHex).convertLinearToSRGB();
  if(day!==undefined)uniforms.dayFactor.value=day;
  if(sunY!==undefined)uniforms.sunY.value=sunY;
  if(snow!==undefined)uniforms.seasonSnow.value=snow;
  if(autumn!==undefined)uniforms.seasonAutumn.value=autumn;
  if(rain!==undefined)uniforms.cloudCover.value=rain?1:0;
 }
 return{mesh,setAtmosphere,update(camera){mesh.position.copy(camera.position);},dispose(){geometry.dispose();material.dispose();}};
}
root.ChanganPalaceSky={create};
})(typeof window!=='undefined'?window:globalThis);
