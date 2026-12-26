"""Small hand-modeling toolkit shared by the game sculpts (Blender 4.5).
Coordinates here match the stage: X right, Y up, Z toward the viewer.
Each independently moving part retains a local origin in the .blend and GLB.
"""

import bpy
from math import sin, cos, pi, sqrt
from mathutils import Vector as V, Euler
from pathlib import Path
from functools import lru_cache

ROOT = Path(__file__).resolve().parent
TAU = 2 * pi
ZERO = (0.0, 0.0, 0.0)
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
gold, ivory, jade, red = 'EDB658', 'FFE8C7', '215252', 'C74A2E'
sides = ((-1, 'L'), (1, 'R'))


def begin():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    materials.clear()
    pieces.clear()


def convert(v):
    return v[0], -v[2], v[1]


def group(name, pos=ZERO, parent=None):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = convert(pos)
    obj.empty_display_size = 0.045
    return obj


@lru_cache(None)
def rgb(c):
    return V(
        tuple(
            (((v / 255 + 0.055) / 1.055) ** 2.4 if v > 10 else v / (255 * 12.92)) for v in bytes.fromhex(c)
        )
    )


def paint(c):
    return rgb(c) if isinstance(c, str) else V(c)


def mix(a, b, k):
    return paint(a).lerp(paint(b), max(0, min(1, k)))


materials = {}
pieces = []


def material(kind):
    if kind not in materials:
        m = bpy.data.materials.new(kind)
        m.use_nodes = True
        p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        rough, metal = {
            'Clay': (0.66, 0),
            'Jewel': (0.25, 0.095),
            'Brass': (0.35, 0.62),
            'Leaf': (0.83, 0),
            'Glaze': (0.38, 0.1),
            'Flame': (0.38, 0.02),
            'Hair': (0.44, 0.033),
            'Silk': (0.62, 0.025),
            'Skin': (0.69, 0.0),
        }[kind]
        p.inputs['Roughness'].default_value = rough
        p.inputs['Metallic'].default_value = metal
        c = m.node_tree.nodes.new('ShaderNodeVertexColor')
        c.layer_name = 'Pigment'
        c.location = (-500, 140)
        m.node_tree.links.new(c.outputs['Color'], p.inputs['Base Color'])
        materials[kind] = m
    return materials[kind]


def spline(seq, steps):
    """Catmull-Rom through hand set stations. End stations are interpolated too."""
    if steps <= 1:
        return seq
    out = []
    for i in range(len(seq) - 1):
        a, b, c, d = seq[max(i - 1, 0)], seq[i], seq[i + 1], seq[min(i + 2, len(seq) - 1)]
        for j in range(steps):
            t = j / steps
            out.append(
                b + ((c - a) + ((a * 2 - b * 5 + c * 4 - d) + (b * 3 - a - c * 3 + d) * t) * t) * (0.5 * t)
            )
    out.append(seq[-1])
    return out


def palette(c, t):
    if not isinstance(c, list):
        return paint(c)
    p = min(1, max(0, t)) * (len(c) - 1)
    i = min(len(c) - 2, int(p))
    return mix(c[i], c[i + 1], p - i)


class Clay:
    def __init__(self, name, parent=None, pos=ZERO, kind='Clay', smooth=True):
        self.name, self.kind, self.parent, self.pos, self.smooth = name, kind, parent, pos, smooth
        self.points, self.faces, self.colors = [], [], []
        pieces.append(self)

    def add(self, points, c):
        base = len(self.points)
        self.points.extend(convert(p) for p in points)
        cols = c if isinstance(c, list) else [paint(c)] * len(points)
        for col in cols:
            self.colors.extend((*paint(col), 1.0))
        return base

    def rings(self, rows, colors, closed=False):
        n, h = len(rows[0]), len(rows)
        base = len(self.points)
        for row, col in zip(rows, colors):
            self.add(row, col)
        for i in range(h if closed else h - 1):
            a = base + i * n
            b = base + (i + 1) % h * n
            for j in range(n):
                k = (j + 1) % n
                self.faces.append((a + j, a + k, b + k, b + j))
        if not closed:
            self.faces.append(tuple(range(base + n - 1, base - 1, -1)))
            self.faces.append(tuple(range(base + (h - 1) * n, base + h * n)))

    def skin(self, c, stations, n=18, pos=ZERO, rot=ZERO, steps=1, shape=None):
        """Sections (height, radius X, radius Z, [shift Z, shift X]), bottom to top."""
        points = [V(p[:3]) for p in stations]
        shifts = [V((p[4] if len(p) > 4 else 0, 0, p[3] if len(p) > 3 else 0)) for p in stations]
        points, shifts = spline(points, steps), spline(shifts, steps)
        mat = Euler(rot).to_matrix()
        rows, colors = [], []
        for k, (p, q) in enumerate(zip(points, shifts)):
            t = k / (len(points) - 1)
            y, rx, rz = p
            col = palette(c, t)
            row, clr = [], []
            for j in range(n):
                a = TAU * j / n
                v = V((max(0.0001, rx) * cos(a), y, -max(0.0001, rz) * sin(a)))
                color = col
                if shape:
                    v, color = shape(v, col, a, t)
                row.append(mat @ (v + q) + V(pos))
                clr.append(color)
            rows.append(row)
            colors.append(clr)
        self.rings(rows, colors)

    def oval(self, c, pos, r, n=14, rot=ZERO, shape=None):
        x, y, z = (r, r, r) if isinstance(r, (int, float)) else r
        m = max(4, n // 2)
        profile = [(-y * cos(pi * i / m), x * sin(pi * i / m), z * sin(pi * i / m)) for i in range(m + 1)]
        self.skin(c, profile, n, pos, rot, shape=shape)

    def path(self, c, points, r, n=9, steps=3, normal=Z, flute=0, closed=False):
        """Swept brushstroke, with variable elliptical sections (width, depth)."""
        pts = spline([V(p) for p in points], steps)
        if not isinstance(r, list):
            r = [r] * len(points)
        assert len(r) == len(points), (self.name, len(r), len(points))
        radii = spline([V(t if isinstance(t, tuple) else (t, t)) for t in r], steps)
        rows, colors = [], []
        prev = None
        for k, (p, (w, h)) in enumerate(zip(pts, radii)):
            t = k / (len(pts) - 1)
            before = pts[(k - 1) % len(pts) if closed else max(0, k - 1)]
            after = pts[(k + 1) % len(pts) if closed else min(len(pts) - 1, k + 1)]
            direction = (after - before).normalized()
            # A stable frame avoids flips around a tight curl or a near-vertical tangent.
            u = direction.cross(V(normal))
            if u.length < 0.035:
                u = (prev - direction * direction.dot(prev)) if prev is not None else direction.orthogonal()
            u.normalize()
            if prev is not None and u.dot(prev) < 0:
                u = -u
            prev = u
            v = direction.cross(u)
            row, clr = [], []
            col = palette(c, t)
            for j in range(n):
                a = TAU * j / n
                ridge = cos(5 * a + 0.72 * t) * flute
                row.append(p + (max(0.0001, w) * cos(a) * u + max(0.0001, h) * sin(a) * v) * (1 + ridge))
                clr.append(col * (1 + ridge * 1.3))
            rows.append(row)
            colors.append(clr)
        self.rings(rows, colors, closed)

    def hoop(self, c, pos, r, tube, n=24, m=7, rot=ZERO):
        x, z = (r, r) if isinstance(r, (float, int)) else r
        mat = Euler(rot).to_matrix()
        self.path(
            c,
            [V(pos) + mat @ V((x * cos(i * TAU / n), 0, z * sin(i * TAU / n))) for i in range(n)],
            tube,
            m,
            1,
            mat @ V(Y),
            closed=True,
        )

    def chip(self, c, pos, dim, rot=ZERO, n=8):
        """Faceted diamond or lozenge."""
        x, y, z = dim
        self.skin(c, [(-y, 0.001, 0.001), (0, x, z), (y, 0.001, 0.001)], n, pos, rot)

    def relief(self):
        """Project embroidery onto the current +Z-facing surface before adding trim."""
        from mathutils.bvhtree import BVHTree

        surface = BVHTree.FromPolygons([V((x, z, -y)) for x, y, z in self.points], self.faces)

        def on_surface(x, y, offset=0.004):
            pt = surface.ray_cast(V((x, y, 16.0)), V((0, 0, -1)))[0]
            if pt is None:
                raise ValueError((self.name, x, y))
            return pt + V((0, 0, offset))

        return on_surface

    def finish(self):
        if not self.points:
            return
        geo = bpy.data.meshes.new(self.name)
        geo.from_pydata(self.points, [], self.faces)
        geo.update()
        pigment = geo.color_attributes.new(name='Pigment', type='FLOAT_COLOR', domain='POINT')
        pigment.data.foreach_set('color', self.colors)
        geo.color_attributes.active_color = pigment
        if self.smooth:
            geo.polygons.foreach_set('use_smooth', [True] * len(geo.polygons))
        obj = bpy.data.objects.new(self.name, geo)
        obj.parent = self.parent
        obj.location = convert(self.pos)
        bpy.context.collection.objects.link(obj)
        geo.materials.append(material(self.kind))
        return obj


def bake_creases():
    """Soft, short-range contact shading in the Pigment layer. Bake shared meshes once."""
    from mathutils.bvhtree import BVHTree

    objects, seen, points, polys = [], set(), [], []
    for ob in bpy.context.scene.objects:
        if ob.type != 'MESH' or ob.data in seen:
            continue
        seen.add(ob.data)
        geo = ob.data
        start = len(points)
        objects.append((ob, start))
        points.extend(ob.matrix_world @ v.co for v in geo.vertices)
        polys.extend(tuple(start + i for i in f.vertices) for f in geo.polygons)
    tree = BVHTree.FromPolygons(points, polys)
    # Low-discrepancy directions on the unit sphere. The same sky is sampled on
    # nearby vertices so an untextured cheek keeps a continuous gradient.
    sky = []
    for k in range(22):
        z = 1 - (k + 0.5) / 11
        r = sqrt(1 - z * z)
        a = k * 2.399963
        sky.append(V((r * cos(a), r * sin(a), z)))
    for ob, start in objects:
        geo = ob.data
        if geo.materials[0].name in ('Jewel', 'Flame'):
            continue
        normals = ob.matrix_world.to_3x3().inverted().transposed()
        layer = geo.color_attributes['Pigment'].data
        strength = 0.32 if geo.materials[0].name in ('Skin', 'Brass') else 0.466
        for k, v in enumerate(geo.vertices):
            normal = (normals @ v.normal).normalized()
            origin = points[start + k] + 0.005 * normal
            coverage = 0
            for direction in sky:
                cosine = normal.dot(direction)
                if cosine < 0.055:
                    continue
                hit = tree.ray_cast(origin, direction, 0.26)[3]
                if hit is not None:
                    coverage += cosine * (1 - hit / 0.26) ** 1.5
            near = min(1, coverage / 5.5) * strength
            r, g, b, a = layer[k].color
            layer[k].color = (r * (1 - near), g * (1 - near * 0.99), b * (1 - near * 0.88), a)


def save(name, asset, at=(0, 2, 0), distance=14, assemble=None):
    for p in pieces:
        p.finish()
    if assemble:
        assemble()
    bpy.context.view_layer.update()
    if asset in ('cast', 'guardians'):
        bake_creases()
    bpy.ops.export_scene.gltf(
        filepath=str(ROOT.parent / 'assets' / (asset + '.glb')),
        export_format='GLB',
        export_yup=True,
        export_vertex_color='ACTIVE',
        export_materials='EXPORT',
    )
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            sp = area.spaces.active
            sp.region_3d.view_distance = distance
            sp.region_3d.view_location = convert(at)
            sp.region_3d.view_rotation = (0.766, 0.643, 0, 0)
            sp.shading.color_type = 'VERTEX'
            sp.overlay.show_overlays = False
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / (name + '.blend')), compress=True)


def box(clay, c, pos, size, b=0.04, angle=0, corner=None, steps=3):
    """A bevelled rectangular solid with independent edge and corner radii."""
    x, h, z = [i / 2 for i in size]
    b = min(x * 0.78, z * 0.78, h * 0.76, b)
    corner = min(x * 0.94, z * 0.94, max(b, corner or b))
    mat = Euler((0, angle, 0)).to_matrix()
    rows, colors = [], []
    for y, w in [
        (-h, b * 1.1),
        (-h, b),
        (-h + 0.28 * b, 0.27 * b),
        (-h + b, 0),
        (h - b, 0),
        (h - 0.28 * b, 0.27 * b),
        (h, b),
        (h, b * 1.1),
    ]:
        ring = []
        for k in range(4):
            a = (0.5 + k) * pi / 2
            cx, cz = (x - corner) * (1 if cos(a) > 0 else -1), (z - corner) * (-1 if sin(a) > 0 else 1)
            for j in range(steps + 1):
                v = (k + j / steps) * pi / 2
                r = max(0.001, corner - w)
                ring.append(mat @ V((cx + r * cos(v), y, cz - r * sin(v))) + V(pos))
        rows.append(ring)
        colors.append(palette(c, 0.5 + y / (2 * h)))
    clay.rings(rows, colors)


def drops(clay, pos, w, col=gold, num=5):
    for j in range(num):
        t = (j - (num - 1) * 0.5) * 2 / (num - 1)
        clay.oval(col, V(pos) + V((w * 0.5 * t, -w * 0.16 * t * t, 0)), w * 0.067, 8)
