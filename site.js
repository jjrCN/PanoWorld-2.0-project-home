"use strict";
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const motion=matchMedia("(prefers-reduced-motion: reduce)");
const nav=$("#links"),menu=$("#menu");
function toggleMenu(value){nav.classList.toggle("open",value);menu.setAttribute("aria-expanded",value);updateNav()}
function updateNav(){
 $("#head").classList.toggle("stuck",scrollY>20||nav.classList.contains("open"));
 const visible=all("main section").filter(s=>s.getBoundingClientRect().top<innerHeight*.33).pop();
 for(const a of nav.querySelectorAll("a"))a.classList.toggle("active",a.hash==="#"+visible?.id)
}
menu.onclick=()=>toggleMenu(!nav.classList.contains("open"));
$("#head").addEventListener("click",e=>{if(e.target.closest("a"))toggleMenu(false)});
addEventListener("keydown",e=>{if(e.key==="Escape")toggleMenu(false)});
addEventListener("scroll",updateNav,{passive:true});updateNav();
const movie=$("#movie"), play=$("#play");
function watch(time){
 if(time!=null)movie.currentTime=time;
 movie.play().catch(()=>{play.hidden=false});
}
$("#watch").onclick=()=>watch(0);
play.onclick=()=>watch();
movie.onplay=()=>{play.hidden=true};
movie.onended=()=>{play.hidden=false};
const cues=all("#chapters button");
for(const c of cues)c.onclick=()=>{watch(+c.dataset.time);if(movie.getBoundingClientRect().top<0)movie.scrollIntoView({block:"center"})}
function markChapter(){
 const current=cues.filter(c=>+c.dataset.time<=movie.currentTime).pop();
 for(const c of cues)c.setAttribute("aria-current",current===c)
}
movie.ontimeupdate=markChapter;markChapter();
const orbit=$(".orbit"),angle=$("#angle"),turn=$("#spinToggle");
const spins=all(".spin");
const loadSpins=new IntersectionObserver(([entry])=>{
 if(entry.isIntersecting){for(const s of spins)s.style.backgroundImage="url("+s.dataset.src+")";loadSpins.disconnect()}
},{rootMargin:"600px"});
loadSpins.observe(orbit);
let spinId;
function orient(n){
 n=((Math.round(n)%60)+60)%60;
 for(const s of spins)s.style.backgroundPosition=(n%10)*100/9+"% "+Math.floor(n/10)*20+"%";
 angle.value=n;$("#deg").textContent=Math.round(360*n*6/359)+"°";
}
function pause(){clearInterval(spinId);spinId=null;turn.textContent="Play";turn.setAttribute("aria-label","Play rotation")}
function rotate(){
 if(spinId)return pause();
 spinId=setInterval(()=>orient(+angle.value+1),130);
 turn.textContent="Pause";turn.setAttribute("aria-label","Pause rotation")
}
turn.onclick=rotate;angle.oninput=()=>{pause();orient(+angle.value)};orient(+angle.value);
new IntersectionObserver(([e])=>{if(!e.isIntersecting)pause()}).observe(orbit);
function drag(el,fn,start=()=>{}){
 let x,y;
 el.onpointerdown=e=>{if(!e.isPrimary)return;el.setPointerCapture(e.pointerId);x=e.clientX;y=e.clientY;start()};
 el.onpointermove=e=>{if(!el.hasPointerCapture(e.pointerId))return;fn(e.clientX-x,e.clientY-y);x=e.clientX;y=e.clientY}
}
let pos;drag(orbit,dx=>orient(pos+=dx/Math.max(5,orbit.clientWidth/95)),()=>{pause();pos=+angle.value});
const descriptions={
 teaser:"The reconstruction network runs twice. First it recovers a source asset. Then it reconstructs each new panorama sequence as a separate asset.",
 inverse:"Predicted Gaussian centers anchor features in a multiscale voxel pyramid. Room queries exchange geometric information with building and content queries.",
 diversity:"The same style reference guides four independent branches. From L0 to L3, the geometry ranges from a complete white model to a new layout. The bottom row shows the geometry recovered after generation.",
 comparison:"Input-view renderings, room polygons and oriented 3D boxes. The crops show where fine details and small objects are difficult to recover.",
 rounds:"Successive rounds use different style references. Dashed orange outlines show the recovered structure against the original blue annotations. Round 0 is the initial reconstruction."
};
for(const group of all(".switches")){
 const figure=group.nextElementSibling, buttons=[...group.children];
 for(const b of buttons)b.onclick=()=>{
  const name=b.dataset.fig;
  for(const option of buttons)option.setAttribute("aria-pressed",option===b);
  figure.querySelector("a").href=figure.querySelector("img").src=name+".webp";
  figure.querySelector("img").alt=descriptions[name];
  figure.querySelector("figcaption").textContent=descriptions[name]
 };
 buttons[0].click()
}
function program(gl,vs,fs){
 const pr=gl.createProgram();
 for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
  gl.attachShader(pr,sh)
 }
 gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));
 gl.useProgram(pr);return pr
}
function positions(gl,pr,data,count){
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
 const a=gl.getAttribLocation(pr,"a");gl.vertexAttribPointer(a,count,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(a)
}
function resize(gl,el){
 const r=Math.min(devicePixelRatio,1.65);
 el.width=Math.round(el.clientWidth*r);el.height=Math.round(el.clientHeight*r);gl.viewport(0,0,el.width,el.height)
}
function tour(){
 const names=["Mid-century","Nordic","Natural wood","Cream","New Chinese","French","Modern","American"];
 const el=$("#pano"),gl=el.getContext("webgl",{alpha:false,antialias:false}),rad=Math.PI/180;
 let current=0,loaded=false,yaw=-144,pitch=-5,draw,upload;
 if(gl){
 const pr=program(gl,'attribute vec2 a;varying vec2 pos;void main(){pos=a;gl_Position=vec4(a,0.,1.);}',
 'precision highp float; varying vec2 pos; uniform vec3 view; uniform sampler2D img;void main(){vec3 p=vec3(pos*vec2(view.z,1.)*.68,1.);float c=cos(view.y),s=sin(view.y);p.yz=mat2(c,-s,s,c)*p.yz;vec2 uv=vec2(.5+(atan(p.x,p.z)+view.x)/6.28318531,.5-asin(normalize(p).y)/3.14159265);gl_FragColor=texture2D(img,uv);}');
 positions(gl,pr,[-1,-1,3,-1,-1,3],2);
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 const u=gl.getUniformLocation(pr,"view");
 draw=()=>{if(loaded){gl.uniform3f(u,yaw*rad,pitch*rad,el.width/el.height);gl.drawArrays(gl.TRIANGLES,0,3)}};
 upload=img=>{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);gl.generateMipmap(gl.TEXTURE_2D)};
 new ResizeObserver(()=>{resize(gl,el);draw()}).observe(el);
 }else{
 el.style.backgroundSize="auto 200%";el.style.backgroundRepeat="repeat-x";
 upload=img=>el.style.backgroundImage="url("+img.src+")";
 draw=()=>{el.style.backgroundPosition=(el.clientWidth/2-(.5+yaw/360)*4*el.clientHeight)+"px "+(50-pitch/90*100)+"%"}
 }
 function move(dx,dy){$(".hint").hidden=true;yaw-=dx;pitch=Math.min(72,Math.max(-72,pitch+dy));draw()}
 drag(el,(x,y)=>move(x*80/el.clientHeight,y*80/el.clientHeight));
 el.onkeydown=e=>{const step={ArrowUp:[0,4],ArrowDown:[0,-4],ArrowLeft:[5,0],ArrowRight:[-5,0]}[e.key];if(step){e.preventDefault();move(...step)}};
 $("#reset").onclick=()=>{yaw=-144;pitch=-5;draw()};
 function choose(i){
  current=i;const im=new Image();
  im.onload=()=>{if(current!==i)return;upload(im);loaded=true;draw();$("#styleName").textContent=names[i];all("#styles button").forEach((b,n)=>b.setAttribute("aria-pressed",i===n))};
  im.onerror=()=>{$("#styleName").textContent="View unavailable"};
  im.src="living-"+(i+1)+".webp"
 }
 names.forEach((name,i)=>{let b=document.createElement("button");b.textContent=name;b.onclick=()=>choose(i);$("#styles").append(b)});
 choose(0)
}
const tourLoad=new IntersectionObserver(([e])=>{if(e.isIntersecting){tourLoad.disconnect();tour()}},{rootMargin:"450px"});
tourLoad.observe($("#viewer"));
// A decorative sphere of samples from the generated panorama. No depth is inferred.
function cloud(image){
 const hero=$("#hero"),el=$("#dust"),gl=el.getContext("webgl",{alpha:true,antialias:false});
 if(!gl)return;
 const data=[],map=document.createElement("canvas"),ctx=map.getContext("2d");
 map.width=1440;map.height=720;ctx.drawImage(image,0,0,1440,720);
 const px=ctx.getImageData(0,0,1440,720).data;
 let seed=22;const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const lum=(x,y)=>px[4*(1440*y+(x+1440)%1440)+1]/255;
 for(let k=0;k<(innerWidth<750?69000:150000);k++){
  const x=Math.floor(random()*760)-308,y=60+Math.floor(random()*600),v=lum(x,y);
  const edge=Math.min(1,3.8*(Math.abs(lum(x+3,y)-lum(x-3,y))+Math.abs(lum(x,y-3)-lum(x,y+3))));
  if(random()>.115+.38*v*v+.84*edge)continue;
  data.push((x-144)*Math.PI/720,(360-y)*Math.PI/720,Math.min(1,.55*v+.78*edge),random())
 }
 const pr=program(gl,`
 attribute vec4 a;
 uniform vec4 params;
 uniform vec3 pointer;
 varying vec4 tint;
 void main(){
  float tm=params.x,ar=params.y,r=a.w,phase=r*61.9;
  float yaw=a.x+.082*sin(tm*.22)-pointer.x*.06;
  float pitch=a.y+.07+.022*sin(tm*.34)-pointer.y*.04;
  float noise=sin(phase+tm*.6);
  float scatter=.004+.10*pow(r,7.);
  vec3 dir=vec3(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch));
  vec2 p=dir.xy/max(dir.z,.12)/vec2(ar,1.)*1.22;
  p+=scatter*vec2(noise,cos(phase+tm*.47));
  vec2 from=(p-pointer.xy)*vec2(ar,1.);
  float dist=length(from);
  float field=pointer.z*exp(-dist*dist*8.);
  p+=field*(from*.54+vec2(-from.y,from.x)*.37)/vec2(ar,1.);
  float rim=smoothstep(.23,1.13,length(p*vec2(1.26,.92)));
  float reveal=.74+.26*cos(yaw*6.-tm*.64);
  float opacity=(.18+a.z)*(.09+rim*1.2)*reveal;
  opacity+=.78*field;
  if(dir.z<.03)opacity=0.;
  vec3 col=mix(vec3(.26,.69,1.),vec3(.65,.63,1.),smoothstep(-1.,.02,p.x+.18*noise));
  col=mix(col,vec3(1.,.47,.32),smoothstep(-.38,.8,p.x+.14*sin(a.y*5.)+r*.22));
  col=mix(col,vec3(1.,.93,.77),smoothstep(.75,1.,r)*.84);
  tint=vec4(col,opacity);
  gl_PointSize=params.z*(1.25+1.5*a.z+4.5*pow(r,21.)+.9*field);
  gl_Position=vec4(p,0.,1.);
 }`,`
 precision mediump float;varying vec4 tint;
 void main(){float t=length(gl_PointCoord-.5);gl_FragColor=vec4(tint.rgb,tint.a*(1.-smoothstep(.14,.5,t)));}`);
 positions(gl,pr,data,4);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 const u=gl.getUniformLocation(pr,"params"),p=gl.getUniformLocation(pr,"pointer");
 let x=0,y=0,a=0,tx=0,ty=0,ta=0,run=false,id,last=0,t=0;
 function paint(){
 gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform4f(u,t,el.width/el.height,el.width/el.clientWidth,0);
 gl.uniform3f(p,x,y,a);gl.drawArrays(gl.POINTS,0,data.length/4)
 }
 function step(now){
  if(!run||motion.matches||document.hidden)return;
  id=requestAnimationFrame(step);
  if(now-last<30)return;
  t+=Math.min(.06,(now-last)/1000);last=now;
  x+=(tx-x)*.105;y+=(ty-y)*.105;a+=(ta-a)*.12;paint()
 }
 function start(){cancelAnimationFrame(id);paint();step(performance.now())}
 new ResizeObserver(()=>{resize(gl,el);paint()}).observe(hero);
 new IntersectionObserver(([e])=>{run=e.isIntersecting;start()}).observe(hero);
 document.addEventListener("visibilitychange",start);motion.addEventListener("change",start);
 const point=e=>{const b=hero.getBoundingClientRect();tx=e.clientX/b.width*2-1;ty=1-(e.clientY-b.top)/b.height*2;ta=1};
 hero.addEventListener("pointermove",point,{passive:true});hero.addEventListener("pointerdown",point,{passive:true});
 const leave=()=>tx=ty=ta=0;
 hero.addEventListener("pointerleave",leave);hero.addEventListener("pointercancel",leave);
 hero.addEventListener("pointerup",e=>{if(e.pointerType!=="mouse")leave()});
 hero.classList.add("lit")
}
const scene=new Image();scene.onload=()=>cloud(scene);scene.src="living-8.webp";
