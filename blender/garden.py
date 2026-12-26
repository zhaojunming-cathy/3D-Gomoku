"""Blender 4.5 • three reusable Z-up garden props; GLB exports as Y-up."""
import bpy, math, os
from mathutils import Vector
from math import pi,sin,cos
root=os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(label,color,metal=0,rough=.5,glow=0):
    m=bpy.data.materials.new(label)
    m.use_nodes=True
    node=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    value=[(i/255.)**2.2 for i in bytes.fromhex(color)]+[1]
    m.diffuse_color=value
    for name,v in [('Base Color',value),('Metallic',metal),('Roughness',rough),('Emission Color',value),('Emission Strength',glow)]:
        node.inputs[name].default_value=v
    return m
gold=mat('Honey bronze','e9a347',.48,.3)
lacquer=mat('Cinnabar','a13b22')
ink=mat('Blackwood','49282b')
tile=mat('Kingfisher','226366',.14)
edge=mat('Tile ridge','418b86')
jade=mat('Jade','2f776c',.12,.24)
stone=mat('Sandstone','b0ab86')
shade=mat('Lichen','60776b')
paper=mat('Lantern','ffbc5e',0,.5,1.6)
red=mat('Silk','e64717',0,.5,.25)
def start():
    global blocks
    blocks={}
def mesh(m,verts,faces):
    v,f=blocks.setdefault(m,([],[]))
    n=len(v);v.extend(verts);f.extend([tuple(i+n for i in face) for face in faces])
def finish(name,x):
    parent=bpy.data.objects.new(name,None)
    bpy.context.scene.collection.objects.link(parent)
    for m,(v,f) in blocks.items():
        geo=bpy.data.meshes.new(m.name)
        geo.from_pydata(v,[],f);geo.update()
        ob=bpy.data.objects.new(name+'_'+m.name,geo)
        bpy.context.scene.collection.objects.link(ob)
        ob.parent=parent;ob.data.materials.append(m)
        import bmesh
        bm=bmesh.new();bm.from_mesh(geo)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        for face in bm.faces: face.smooth=True
        for e in bm.edges:
            if e.calc_face_angle(0)>.76:e.smooth=False
        bm.to_mesh(geo);bm.free()
    parent.location.x=x
def point(a,r,h):return (cos(a)*r,sin(a)*r,h)
def spin(m,path,n=24,center=(0,0,0)):
    c=Vector(center)
    pts=[c+Vector(point((i+.5)*2*pi/n,r,h)) for r,h in path for i in range(n)]
    faces=[]
    for k in range(len(path)-1):
        for i in range(n):
            x=k*n+i;y=k*n+(i+1)%n
            faces.append((x,y,y+n,x+n))
    if path[0]!=path[-1] and abs(path[0][1]-path[-1][1])>1e-5:faces.extend([list(range(n))[::-1],list(range(len(pts)-n,len(pts)))])
    mesh(m,pts,faces)
def ring(m,r,h,w,n=40):
    spin(m,[(r+cos(a*pi/4)*w,h+sin(a*pi/4)*w) for a in range(9)],n)
def beam(m,a,b,r,n=8):
    axis=(Vector(b)-Vector(a)).normalized()
    u=axis.orthogonal().normalized()*r
    v=axis.cross(u)
    verts=[Vector(c)+cos(k*2*pi/n)*u+sin(k*2*pi/n)*v for c in (a,b) for k in range(n)]
    faces=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    mesh(m,verts,faces)
def roof(h,r,n):
    div=6 if n==6 else 8
    def coord(a,b,t):
        k=r*(1.0-.92*t)
        edge=Vector(point(a,k,0)).lerp(Vector(point(a+2*pi/n,k,0)),b)
        edge.z=h+r*(.44*t*t+.05*t+.126*(2*b-1)**4*(1-t)**3)
        return edge
    for side in range(n):
        a=side*2*pi/n
        for j in range(div+1):
            p=[coord(a,j/div,i/4) for i in range(5)]
            if j<div:
                q=[coord(a,(j+1)/div,i/4) for i in range(5)]
                mesh(tile,p+q,[(i,i+5,i+6,i+1) for i in range(4)])
                beam(gold,p[0],q[0],.016*r)
                beam(ink,p[0]-Vector((0,0,.04*r)),q[0]-Vector((0,0,.04*r)),.032*r)
                for i in range(4):beam(gold if j==0 else edge,p[i],p[i+1],r*(.019 if j==0 else .009),5)
            if j==0:beam(gold,p[0],p[0]+Vector(point(a,.055*r,.09*r)),.016*r)
    spin(ink,[(r*.8,h-.05*r),(.09*r,h+.46*r)],n)
    spin(gold,[(.14*r,h+.44*r),(.067*r,h+.51*r),(.09*r,h+.56*r),(.01*r,h+.72*r)],16)
start()
spin(shade,[(1.93,0),(1.96,.1),(1.84,.2),(1.8,.42)],8)
spin(stone,[(1.9,.36),(1.94,.48),(1.84,.53)],8)
for k in range(8):
    a=(k+.5)*pi/4
    p=point(a,1.47,0)
    spin(lacquer,[(.11,.5),(.09,2.66)],12,p)
    for h in (.55,.77,2.31,2.54):spin(gold,[(.132,h),(.13,h+.08)],12,p)
    for h in (2.33,2.55,.76,1.02):
        if h<2 and k%2:continue
        beam(ink if h>2 else lacquer,point(a,1.47,h),point(a+pi/4,1.47,h),.072)
    if k%2==0:
        for j in range(1,5):
            u=Vector(p).lerp(Vector(point(a+pi/4,1.47,0)),j*.2)
            beam(gold,u+Vector((0,0,.76)),u+Vector((0,0,1.02)),.029)
    b=point(a,1.89,0)
    spin(red,[(.08,1.95),(.16,2.03),(.16,2.26),(.08,2.33)],12,b)
    spin(gold,[(.025,1.79),(.024,2.87)],8,b)
spin(ink,[(1.9,2.52),(1.9,2.65)],8)
roof(2.68,2.68,8)
finish('Pavilion',-6)
start()
spin(stone,[(.59,0),(.61,.08),(.49,.17),(.45,.28),(.29,.36),(.18,.9),(.32,1.12),(.57,1.23),(.53,1.32)],8)
spin(shade,[(.49,.15),(.44,.22)],8)
spin(paper,[(.386,1.31),(.39,1.94)],6)
for j in range(6):
    a=(j+.5)*pi/3
    beam(ink,point(a,.40,1.27),point(a,.40,1.96),.045)
    beam(gold,point(a,.40,1.62),point(a+pi/3,.40,1.62),.022)
roof(2,.79,6)
finish('Lantern',0)
start()
spin(jade,[(.65,0),(.68,.08),(.66,.16),(.88,.26),(1.09,.48),(1.17,.78),(1.15,1.02),(1.06,1.22),(.93,1.32),(.87,1.31),(.84,1.26),(.97,1.04),(1.01,.77),(.9,.57),(.6,.32),(.04,.3)],48)
for r,h,w in [(.661,.09,.038),(.945,1.31,.04),(1.07,1.199,.021),(1.16,.75,.015)]:ring(gold,r,h,w)
for j in range(16):
    a=j*pi/8
    for d in (-1,1):
        pts=[point(a,.907,.284),point(a+d*.108,1.048,.417),point(a+d*.095,1.15,.613),point(a,1.166,.717)]
        for k in range(3):beam(gold,pts[k],pts[k+1],.018,5)
finish('Bowl',5)
bpy.ops.wm.save_as_mainfile(filepath=root+'/云庭.blend',compress=True)
bpy.ops.export_scene.gltf(filepath=root+'/../assets/garden.glb',export_format='GLB',export_yup=True)
