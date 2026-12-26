import bpy, math, bmesh, os, sys
from mathutils import Vector
from math import sin,cos,pi,sqrt
base=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/模型/'
T=2*pi
def mat(name,c,rough=.38,metal=0,emit=0):
 m=bpy.data.materials.new(name);m.use_nodes=True
 p=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
 col=tuple(((x/255+.055)/1.055)**2.4 for x in bytes.fromhex(c))+(1,)
 m.diffuse_color=col
 for key,value in [('Base Color',col),('Roughness',rough),('Metallic',metal),('Emission Color',col),('Emission Strength',emit)]:p.inputs[key].default_value=value
 return m
def empty(name,p=(0,0,0),parent=None):
 obj=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(obj)
 obj.parent=parent;obj.location=p;obj.empty_display_size=.075
 return obj
def surface(name,m,rings,parent=None,closed=False):
 n=len(rings[0]);h=len(rings);f=[]
 for i in range(h if closed else h-1):
  a=i*n;b=(i+1)%h*n
  for j in range(n):k=(j+1)%n;f.append((a+j,a+k,b+k,b+j))
 if not closed:f.extend([list(range(n))[::-1],list(range(n*(h-1),n*h))])
 geo=bpy.data.meshes.new(name);geo.from_pydata([v for ring in rings for v in ring],[],f);geo.update()
 bm=bmesh.new();bm.from_mesh(geo)
 bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
 for face in bm.faces:face.smooth=True
 bm.to_mesh(geo);bm.free()
 ob=bpy.data.objects.new(name,geo);bpy.context.collection.objects.link(ob);ob.parent=parent or root;geo.materials.append(m);return ob
def oval(name,m,p,r,parent=None,n=24):
 a,b,c=r
 rings=[]
 for j in range(1,n//2):
  t=pi*j/(n//2)
  rings.append([(a*sin(t)*cos(T*i/n),b*sin(t)*sin(T*i/n),-c*cos(t)) for i in range(n)])
 ob=surface(name,m,rings,parent);ob.location=p;return ob
def revolve(name,m,path,scale=.93,n=96):
 return surface(name,m,[[(r*cos(T*i/n),r*sin(T*i/n)*scale,z) for i in range(n)] for z,r in path])
def tube(name,m,fn,r,parent=None,N=24):
 rings=[]
 for j in range(N+1):
  t=j/N;pt=Vector(fn(t));axis=(Vector(fn(min(1,t+.001)))-Vector(fn(max(0,t-.001)))).normalized()
  u=axis.cross(Vector((0,1,0))).normalized();v=axis.cross(u)
  rings.append([pt+(cos(T*i/12)*u+sin(T*i/12)*v)*r(t) for i in range(12)])
 return surface(name,m,rings,parent)
def sculpt(dark):
 global root
 bpy.ops.wm.read_factory_settings(use_empty=True)
 name='墨团' if dark else '团雪'
 root=empty('Motuan' if dark else 'Tuanxue')
 shell=mat('Ink glaze' if dark else 'Lunar porcelain','302B39' if dark else 'FFF0D9',.48 if dark else .345,.1 if dark else .02)
 soft=mat('Paws','30283A' if dark else 'FFECCF',.41)
 gold=mat('Satin brass','F3B950',.28,.78)
 red=mat('Cinnabar','E76044',.34)
 face=mat('Mint jade' if dark else 'Dark cocoa','42F6CF' if dark else '43202A',.26,.12,.33 if dark else 0)
 shine=mat('Catch light','E2FFFA' if dark else 'FFF9ED',.18,0,.48)
 ear=mat('Ear inset','150F22' if dark else 'FF967C',.52)
 blush=mat('Dimples','574056' if dark else 'FB765A',.44)
 profile=[(.18,.61),(.192,.711),(.213,.786),(.248,.839),(.302,.894),(.39,.956),(.49,.991),(.60,1),(.715,.992),(.83,.969),(.95,.928),(1.065,.87),(1.18,.798),(1.295,.696),(1.39,.584),(1.47,.448),(1.53,.296),(1.563,.155),(1.573,.032)]
 def radius(z):
  for (a,x),(b,y) in zip(profile,profile[1:]):
   if a<=z<=b:return x+(y-x)*(z-a)/(b-a)
  return .1
 def depth(x,z):return -.93*sqrt(max(.001,radius(z)**2-x*x))
 revolve('Stone',shell,profile)
 revolve('Foot rim',gold if dark else red,[(.181,.69),(.185,.76),(.20,.802),(.22,.829),(.251,.857),(.266,.856),(.272,.837)])
 for s in [-1,1]:
  tag='L' if s<0 else 'R'
  oval('Foot'+tag,soft,(.405*s,-.143,.124),(.195,.24,.128)).rotation_euler.z=s*.19
  anchor=empty('Ear'+tag,(.493*s,-.023,1.313),root)
  # Rounded outer shell folds into a recessed ear bowl.
  if dark:
   hull=[]
   for t in [0,.09,.2,.32,.45,.58,.7,.81,.89,.945,.975,.992,.999]:
    w=.322*(1-t)**.59
    hull.append([((.216*s*t**.85)+w*cos(a),w*.69*sin(a)+.03*t,.45*t-.084+.09*cos(a)*(-s)*(1-t)) for a in [T*i/36 for i in range(36)]])
   ob=surface('Ear shell '+tag,shell,hull,anchor)
   ob.scale.z=1.15
   # inset curved triangle on front
   rings=[]
   for j in range(1,18):
    t=j/18;u=.22+.64*t;w=.32*(1-u)**.59
    rings.append([(.216*s*u**.85+cos(a)*w*.67*sin(t*pi)**.36,-.653*w+.025*u+.026*sin(a),(.45*u-.084)*1.15+.026) for a in [T*k/24 for k in range(24)]])
   surface('Ear velvet '+tag,ear,rings,anchor)
  else:
   anchor.rotation_euler.y=s*.33
   oval('Ear shell '+tag,shell,(0,0,.271),(.204,.157,.496),anchor,40)
   rings=[]
   for j in range(1,32):
    t=j/32;z=.334-.311*cos(pi*t);w=.113*sin(pi*t)
    rings.append([(w*cos(a),-.157*sqrt(max(.001,1-(w*cos(a)/.204)**2-((z-.271)/.496)**2))-.004-.009*sin(a)*sin(pi*t),z) for a in [T*k/36 for k in range(36)]])
   surface('Ear velvet '+tag,ear,rings,anchor)
   anchor.location.x=.385*s
  x=s*.341;z=.867
  eye=empty('Eye'+tag,(x,depth(x,z)-.01,z),root);eye.rotation_euler.z=s*.345;eye.rotation_euler.x=-.29
  oval('Gem eye '+tag,face,(0,0,0),(.088,.048,.134),eye,32)
  oval('Reflection '+tag,shine,(-.023,-.043,.045),(.021,.008,.028),eye,16)
  brow=empty('Brow'+tag,(x,depth(x,1.07)-.015,1.07),root)
  brow.rotation_euler.z=s*.397;brow.rotation_euler.x=-.48
  tube('Brow arc '+tag,face,lambda t:(s*(t-.5)*.245,.007*(2*t-1)**2,.083*(t-.5)+.019*sin(pi*t)),lambda t:.004+.024*sin(pi*t)**.54,brow)
  for j in range(1 if dark else 2):
   x=s*(.568+j*.092);z=.741+j*.007
   oval('Cheek '+tag+str(j),blush,(x,depth(x,z),z),(.031,.02,.035)).rotation_euler.z=s*.62
  arm=empty('Arm'+tag,(s*.849,-.328,.554),root);arm.rotation_euler.z=-s*1.265;arm.rotation_euler.y=s*.32
  oval('Sleeve '+tag,soft,(s*.138,0,0),(.197,.131,.134),arm)
  band=revolve('Cuff '+tag,gold,[(-.043,.131),(-.034,.147),(-.014,.155),(.014,.155),(.036,.149),(.042,.133)],1,36)
  band.parent=arm;band.location.x=s*.163;band.rotation_euler.y=pi/2
  oval('Fist '+tag,soft,(s*.314,-.007,-.036),(.154,.148,.151),arm,32)
  oval('Thumb '+tag,soft,(s*.344,-.099,.029),(.08,.068,.082),arm)
 mouth=empty('Mouth',(0,depth(0,.747)-.018,.747),root)
 tube('Smile',face,lambda t:(.246*(t-.5),.009*(2*t-1)**2,(-.035*abs(sin(T*t))**.97) if dark else (.04*sin(pi*t)-.036)),lambda t:.011+.005*sin(pi*t),mouth,32)
 if dark:
  rings=[]
  for i in range(1,32):
   t=i/32;z=1.131+.212*t;x=.089*sin(t*pi)**.68*(1.39-1.26*t)
   rings.append([(x*cos(a),depth(0,z)-.023+.034*sin(a)*sin(pi*t),z) for a in [T*k/24 for k in range(24)]])
  surface('Dew',face,rings)
 else:
  def moon(t):
   x=.272*(t-.5);z=1.234-.09*sin(t*pi)
   return x,depth(x,z)-.012,z
  tube('Moon',red,moon,lambda t:.003+.03*sin(t*pi)**.7)
 oval('Tail',soft,(0,.861,.487),(.149,.154,.152),root,32)
 for i in range(5):
  x=(i-2)*.118;z=.778-.024*(i-2)**2
  oval('Star'+str(i),gold,(x,-depth(x,z)+.005,z),(.041,.031,.041))
 bpy.context.view_layer.update()
 bpy.ops.export_scene.gltf(filepath=base+name+'.glb',export_format='GLB',export_yup=True)
 for area in bpy.context.screen.areas:
  if area.type=='VIEW_3D':
   sp=area.spaces.active;sp.region_3d.view_distance=4.6;sp.region_3d.view_location=(0,0,.87)
   sp.region_3d.view_rotation=(.766,.643,0,0);sp.shading.color_type='MATERIAL';sp.overlay.show_overlays=False
 bpy.context.preferences.filepaths.save_version=0
 bpy.ops.wm.save_as_mainfile(filepath=base+name+'.blend',compress=True)
for dark in [True,False]:sculpt(dark)
