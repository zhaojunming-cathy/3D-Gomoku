import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import ink from '../模型/墨团.glb'
import snow from '../模型/团雪.glb'
import ref1 from '../../美术概念/弈境-02-造型设定/原图/01-墨团.png'
import ref2 from '../../美术概念/弈境-02-造型设定/原图/02-团雪.png'
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s)),{sin,cos,PI}=Math
const V=T.Vector3
async function main(){
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=.76;const canvas=renderer.domElement
$('#stage').append(canvas)
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.05,80)
const ctrl=new OrbitControls(camera,canvas)
ctrl.enablePan=false;ctrl.enableDamping=true;ctrl.dampingFactor=.14;ctrl.autoRotateSpeed=2.1
ctrl.minDistance=2.35;ctrl.maxDistance=28
const pmrem=new T.PMREMGenerator(renderer)
const room=new RoomEnvironment()
scene.environment=pmrem.fromScene(room,.045).texture;scene.environmentIntensity=.54
room.dispose();pmrem.dispose()
function light(c,k,x,y,z){
 const l=new T.DirectionalLight(c,k);l.position.set(x,y,z);scene.add(l)
}
light(0xffeedb,1.52,-3,6,4);light(0xffe4c3,1.64,3,4,-4);light(0xdbeeff,.57,4,1,2)
scene.add(new T.HemisphereLight(0xfff5e7,0xe5bb9d,.31))
const base=new T.Group();scene.add(base)
function disk(r,h,y,c,m=.18){
 const obj=new T.Mesh(new T.CylinderGeometry(r,r,h,128),new T.MeshStandardMaterial({color:c,roughness:.48,metalness:m}))
 obj.position.y=y;base.add(obj)
}
disk(2.92,.165,-.134,0x21544c);disk(2.93,.028,-.216,0xc69246,.67);disk(2.98,.036,-.048,0xd8aa61,.53);disk(2.956,.029,-.016,0xd9ac76)
for(const r of [2.66,2.71,2.91]){
 const o=new T.Mesh(new T.TorusGeometry(r,.008,6,160),new T.MeshBasicMaterial({color:0xab733c}))
 o.rotation.x=PI/2;base.add(o)
}
const cn=document.createElement('canvas');cn.width=cn.height=128
const ctx=cn.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64)
for(const [n,a] of [[0,.96],[.45,.6],[.76,.125],[1,0]])grad.addColorStop(n,'rgba(47,22,10,'+a+')')
ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
const map=new T.CanvasTexture(cn)
function shadow(parent,x,z,w,h,y=.003){
 const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,opacity:.72,depthWrite:false}))
 o.rotation.x=-PI/2;o.position.set(x,y,z);parent.add(o);return o
}
shadow(base,0,0,8.4,8.4,-.24)
const clay=new T.MeshStandardMaterial({color:0xbcb5aa,roughness:.74})
const loader=new GLTFLoader()
const models=await Promise.all([ink,snow].map(async(data,index)=>{
 const g=new T.Group();scene.add(g)
 const model=(await loader.parseAsync(data.slice().buffer,'')).scene;g.add(model)
 const lookup={}
 model.traverse(o=>{
  lookup[o.name]=o
  if(o.isMesh){if(o.name==='Stone'){
    const geo=o.geometry
    const pos=geo.attributes.position
    const uv=[]
    for(let j=0;j<pos.count;j++)uv.push((pos.getX(j)+1)*.49,pos.getY(j)*.61)
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    const c=document.createElement('canvas');c.width=c.height=1024
    const brush=c.getContext('2d')
    brush.fillStyle='#bfbfbf';brush.fillRect(0,0,1024,1024)
    let seed=77
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    for(let j=0;j<98000;j++){
     const x=rand()*1024,y=rand()*1024
     brush.strokeStyle=rand()>.5?'#ffffff48':'#684e3c32'
     brush.lineWidth=.5+rand()*2
     brush.beginPath();brush.moveTo(x,y);brush.lineTo(x+rand()*11,y+(512-x)*.007+rand()*2);brush.stroke()
    }
    const tex=new T.CanvasTexture(c)
    o.material.bumpMap=tex;o.material.bumpScale=.0024
   }
   o.orig=o.material;if(o.name.startsWith('Star'))o.material=o.orig=o.material.clone()}
  o.rot=o.rotation.clone()
 })
 const sh=shadow(g,0,.02,2.6,2.29)
 for(let s of [-1,1])shadow(g,.405*s,.142,.72,.87)
 return {model,g,sh,lookup}
}))
let mode=0,tm=0,hold=false,frozen=false,mono=false,action='',when=-10,active=-1,linkage=0
const pd=new T.PointLight(0x4affde,0,2.2);scene.add(pd)
const spark=new T.Group();scene.add(spark)
for(let i=0;i<9;i++){
 const p=new T.Mesh(new T.OctahedronGeometry(.045),new T.MeshBasicMaterial({color:i%2?0x5bffde:0xffef99}));spark.add(p)
}
function view(which){
 const d=(mode?6.65:9.16)*Math.max(1,(mode?.91:1.28)/camera.aspect)
 ctrl.target.set(0,.82,0)
 const angles={front:[0,.001],side:[PI/2,.06],back:[PI,.09],top:[0,PI/2-.001],home:[0,.217]}
 const [a,h]=angles[which]
 camera.position.setFromSphericalCoords(d,PI/2-h,a).add(ctrl.target);ctrl.update()
}
function resize(){
 renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();view('home')
}
resize();window.addEventListener('resize',resize)
const toggle=(id,v)=>$(id).classList.toggle('on',v)
function reset(){
 hold=false;frozen=false;ctrl.autoRotate=false;action='';linkage=0
 for(const k of ['#link','#pose','#spin'])toggle(k,false)
 view('home')
}
function select(n){
 mode=n;reset()
 models.forEach(({g},i)=>g.visible=!mode||mode===i+1)
 all('#select button').forEach((b,i)=>b.classList.toggle('on',i===mode))
 $('.status').textContent=['墨团　 ×　 团雪','墨团　／　黑曜石 · 水滴纹','团雪　／　白瓷 · 月牙纹'][mode]
 $('#link').textContent=mode?'伸手蓄力':'牵手蓄力'
}
all('#select button').forEach((b,i)=>b.onclick=()=>select(i))
all('#views button').forEach((b,i)=>b.onclick=()=>{ctrl.autoRotate=false;toggle('#spin',false);if(i===1&&!mode){view("side");camera.position.set(9,2,6);ctrl.update();return};view(['front','side','back','top'][i])})
$('#home').onclick=reset
$('#clay').onclick=()=>{
 mono=!mono;toggle('#clay',mono)
 for(const {model} of models)model.traverse(o=>{if(o.isMesh)o.material=mono?clay:o.orig})
}
$('#spin').onclick=()=>{ctrl.autoRotate=!ctrl.autoRotate;toggle('#spin',ctrl.autoRotate)}
$('#pose').onclick=()=>{frozen=!frozen;toggle('#pose',frozen)}
function play(a,n=-1){
 frozen=false;toggle('#pose',false);active=n
 hold=a==='link'?!hold:false;toggle('#link',hold)
 when=tm;action=a
}
for(const a of ['jump','shock','link'])$('#'+a).onclick=()=>play(a)
function ref(i){
 $('dialog img').src=i?ref2:ref1
 toggle('#black',!i);toggle('#white',i)
}
$('#black').onclick=()=>ref(0);$('#white').onclick=()=>ref(1)
$('#ref').onclick=()=>{ref(mode===2);$('dialog').showModal()}
$('#close').onclick=()=>$('dialog').close()
let start
canvas.addEventListener('pointerdown',e=>{start=e})
canvas.addEventListener('pointerup',e=>{
 if(!start||Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>5)return
 const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera)
 const hit=ray.intersectObjects(models.filter(q=>q.g.visible).map(q=>q.model),true)[0]
 if(hit)play('jump',models.findIndex(q=>q.lookup[hit.object.name]===hit.object))
})
let last=performance.now()
function frame(ms){
 const dt=frozen?0:Math.max(0,Math.min(.077,(ms-last)/1000));last=ms;tm+=dt;ctrl.update()
 linkage+=(+hold-linkage)*(1-Math.exp(-dt*8))
 const t=tm
 base.visible=camera.position.y>.08
 base.scale.setScalar(mode?.64:1)
 for(let i=0;i<2;i++){
  const {g,model,sh,lookup:L}=models[i],s=i?1:-1
  const u=active===-1||i===active?Math.max(0,t-when-i*.08):9
  const jump=action==='jump'&&u<.85?Math.max(0,sin(PI*(u-.08)/.65)):0
  const shock=action==='shock'&&u<1.18?sin(PI*u/1.18):0
  const breath=.014*sin(t*2.53+i*1.8)
  const bounce=action==='jump'&&u<1.2?.18*Math.exp(-18*Math.abs(u-.743))+.124*Math.exp(-25*Math.abs(u-.06)):0
  g.position.x=mode?0:s*(1.37-.076*linkage)
  sh.material.opacity=.84-.45*(jump+shock)
  model.position.set(0,.002+jump*.69+.31*shock,-.48*shock)
  model.rotation.y=(mode?0:-s*.162)*(1-linkage)
  model.rotation.z=-s*(.01*sin(t*1.77)+jump*.135+shock*.29)
  model.rotation.x=-shock*.74
  model.scale.set(1+breath*.23+bounce*.5,1-breath-bounce+.05*jump,1)
  for(let side of ['L','R']){
   const k=side==='L'?-1:1
   const eye=L['Eye'+side],ear=L['Ear'+side],arm=L['Arm'+side],brow=L['Brow'+side]
   eye.scale.y=(1-.935*Math.max(0,cos(2.01*t+i*2.4))**125)*(1+.22*shock)
   ear.rotation.z=ear.rot.z+k*(.046*sin(t*3+i)+.29*shock+.135*jump)
   arm.rotation.y=arm.rot.y+(mode||k===-s?k*1.265*linkage:0)
   arm.rotation.z=arm.rot.z+k*(.32*linkage+.048*sin(3*t+i)+.95*jump+1.06*shock)
   brow.rotation.z=brow.rot.z+k*(linkage*.31-.65*shock)
  }
  for(let j=0;j<5;j++){
   let star=L['Star'+j]
   star.orig.emissive.setHex(i?0xff5722:0x39ffe0)
   star.orig.emissiveIntensity=hold&&u>.16*j?1.24:0
  }
 }
 const pulse=linkage*(mode?0:1)
 pd.position.set(0,.54,.72);pd.intensity=pulse*(.42+.18*sin(tm*7))
 spark.visible=pulse>.1
 spark.children.forEach((p,i)=>{
  const a=(tm*.98+i*.117)%1
  p.position.set(cos(i*12)*a*.33,.64+a*.81,.41+sin(i)*.12)
  p.scale.setScalar(pulse*sin(PI*a));p.scale.y*=1.76
 })
 renderer.render(scene,camera)
 requestAnimationFrame(frame)
}
$('#wait').remove();requestAnimationFrame(frame)
}
main().catch(e=>{console.error(e);$('#wait').textContent='请用支持 WebGL 2 的浏览器打开。'+e.message})
