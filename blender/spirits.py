"""01 墨团, 02 团雪. Board-scale versions of the two approved maquettes.
The in-game rig switches the two poses of the eyes and mouth at runtime.
"""

import bpy, bmesh, os
from mathutils import Vector
from math import sin, cos, pi, sqrt

base = os.path.dirname(os.path.abspath(__file__)) + '/'
T = 2 * pi
detail = False


def label(name):
    return ('Fine_' if detail else '') + name


def mat(name, c, rough=0.38, metal=0, emit=0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    col = tuple(((x / 255 + 0.055) / 1.055) ** 2.4 for x in bytes.fromhex(c)) + (1,)
    m.diffuse_color = col
    for key, value in [
        ('Base Color', col),
        ('Roughness', rough),
        ('Metallic', metal),
        ('Emission Color', col),
        ('Emission Strength', emit),
    ]:
        p.inputs[key].default_value = value
    return m


def empty(name, p=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(label(name), None)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = p
    obj.empty_display_size = 0.075
    return obj


def surface(name, m, rings, parent=None, closed=False):
    n = len(rings[0])
    h = len(rings)
    f = []
    for i in range(h if closed else h - 1):
        a = i * n
        b = (i + 1) % h * n
        for j in range(n):
            k = (j + 1) % n
            f.append((a + j, a + k, b + k, b + j))
    if not closed:
        f.extend([list(range(n))[::-1], list(range(n * (h - 1), n * h))])
    geo = bpy.data.meshes.new(label(name))
    geo.from_pydata([v for ring in rings for v in ring], [], f)
    geo.update()
    bm = bmesh.new()
    bm.from_mesh(geo)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    for face in bm.faces:
        face.smooth = True
    bm.to_mesh(geo)
    bm.free()
    ob = bpy.data.objects.new(label(name), geo)
    bpy.context.collection.objects.link(ob)
    ob.parent = parent or root
    geo.materials.append(m)
    return ob


def oval(name, m, p, r, parent=None, n=24):
    n = (16 if max(r) < 0.081 else n) if detail else (6 if max(r) < 0.081 else 8 if n < 40 else 10)
    a, b, c = r
    rings = []
    steps = n // 2 if detail else (4 if n == 6 else 5 if n == 8 else 7)
    for j in range(1, steps):
        t = pi * (j / steps if detail else 0.103 + 0.794 * (j - 1) / (steps - 2))
        rings.append(
            [(a * sin(t) * cos(T * i / n), b * sin(t) * sin(T * i / n), -c * cos(t)) for i in range(n)]
        )
    ob = surface(name, m, rings, parent)
    ob.location = p
    return ob


def revolve(name, m, path, scale=0.93, n=None):
    n = n or (96 if detail else 20)
    if not detail:
        # Keep the rounded silhouette but omit subpixel profile steps in distant views.
        path = [v for i, v in enumerate(path) if i == len(path) - 1 or i % 2 == 0]
    return surface(
        name, m, [[(r * cos(T * i / n), r * sin(T * i / n) * scale, z) for i in range(n)] for z, r in path]
    )


def tube(name, m, fn, r, parent=None, N=24):
    rings = []
    N = N if detail else 10 if name == 'Smile' else 5
    sides = 12 if detail else 4
    for j in range(N + 1):
        t = j / N
        pt = Vector(fn(t))
        axis = (Vector(fn(min(1, t + 0.001))) - Vector(fn(max(0, t - 0.001)))).normalized()
        u = axis.cross(Vector((0, 1, 0))).normalized()
        v = axis.cross(u)
        rings.append([pt + (cos(T * i / sides) * u + sin(T * i / sides) * v) * r(t) for i in range(sides)])
    return surface(name, m, rings, parent)


def sculpt(dark):
    global root
    root = empty('Motuan' if dark else 'Tuanxue')
    shell = mat(
        'Ink glaze' if dark else 'Lunar porcelain',
        '302B39' if dark else 'FFF0D9',
        0.48 if dark else 0.345,
        0.1 if dark else 0.02,
    )
    soft = mat('Paws', '30283A' if dark else 'FFECCF', 0.41)
    gold = mat('Satin brass', 'F3B950', 0.28, 0.78)
    red = mat('Cinnabar', 'E76044', 0.34)
    face = mat(
        'Mint jade' if dark else 'Dark cocoa',
        '42F6CF' if dark else '43202A',
        0.26,
        0.12,
        0.33 if dark else 0,
    )
    shine = mat('Catch light', 'E2FFFA' if dark else 'FFF9ED', 0.18, 0, 0.48)
    ear = mat('Ear inset', '150F22' if dark else 'FF967C', 0.52)
    blush = mat('Dimples', '574056' if dark else 'FB765A', 0.44)
    profile = [
        (0.18, 0.61),
        (0.192, 0.711),
        (0.213, 0.786),
        (0.248, 0.839),
        (0.302, 0.894),
        (0.39, 0.956),
        (0.49, 0.991),
        (0.60, 1),
        (0.715, 0.992),
        (0.83, 0.969),
        (0.95, 0.928),
        (1.065, 0.87),
        (1.18, 0.798),
        (1.295, 0.696),
        (1.39, 0.584),
        (1.47, 0.448),
        (1.53, 0.296),
        (1.563, 0.155),
        (1.573, 0.032),
    ]

    def radius(z):
        for (a, x), (b, y) in zip(profile, profile[1:]):
            if a <= z <= b:
                return x + (y - x) * (z - a) / (b - a)
        return 0.1

    def depth(x, z):
        return -0.93 * sqrt(max(0.001, radius(z) ** 2 - x * x))

    revolve('Stone', shell, profile)
    revolve(
        'Foot rim',
        gold if dark else red,
        [
            (0.181, 0.69),
            (0.185, 0.76),
            (0.20, 0.802),
            (0.22, 0.829),
            (0.251, 0.857),
            (0.266, 0.856),
            (0.272, 0.837),
        ],
    )
    for s in [-1, 1]:
        tag = 'L' if s < 0 else 'R'
        oval('Foot' + tag, soft, (0.405 * s, -0.143, 0.124), (0.195, 0.24, 0.128)).rotation_euler.z = (
            s * 0.19
        )
        anchor = empty('Ear' + tag, (0.493 * s, -0.023, 1.313), root)
        # Rounded outer shell folds into a recessed ear bowl.
        if dark:
            hull = []
            facets = 36 if detail else 10
            for t in [0, 0.09, 0.2, 0.32, 0.45, 0.58, 0.7, 0.81, 0.89, 0.945, 0.975, 0.992, 0.999][
                :: 1 if detail else 2
            ]:
                w = 0.322 * (1 - t) ** 0.59
                hull.append(
                    [
                        (
                            (0.216 * s * t**0.85) + w * cos(a),
                            w * 0.69 * sin(a) + 0.03 * t,
                            0.45 * t - 0.084 + 0.09 * cos(a) * (-s) * (1 - t),
                        )
                        for a in [T * i / facets for i in range(facets)]
                    ]
                )
            ob = surface('Ear shell ' + tag, shell, hull, anchor)
            ob.scale.z = 1.15
            # inset curved triangle on front
            rings = []
            steps, facets = (18, 24) if detail else (6, 6)
            for j in range(1, steps):
                t = j / steps
                u = 0.22 + 0.64 * t
                w = 0.32 * (1 - u) ** 0.59
                rings.append(
                    [
                        (
                            0.216 * s * u**0.85 + cos(a) * w * 0.67 * sin(t * pi) ** 0.36,
                            -0.653 * w + 0.025 * u + 0.026 * sin(a),
                            (0.45 * u - 0.084) * 1.15 + 0.026,
                        )
                        for a in [T * k / facets for k in range(facets)]
                    ]
                )
            surface('Ear velvet ' + tag, ear, rings, anchor)
        else:
            anchor.rotation_euler.y = s * 0.33
            oval('Ear shell ' + tag, shell, (0, 0, 0.271), (0.204, 0.157, 0.496), anchor, 40)
            rings = []
            steps, facets = (32, 36) if detail else (6, 8)
            for j in range(1, steps):
                t = j / steps
                z = 0.334 - 0.311 * cos(pi * t)
                w = 0.113 * sin(pi * t)
                rings.append(
                    [
                        (
                            w * cos(a),
                            -0.157
                            * sqrt(max(0.001, 1 - (w * cos(a) / 0.204) ** 2 - ((z - 0.271) / 0.496) ** 2))
                            - 0.004
                            - 0.009 * sin(a) * sin(pi * t),
                            z,
                        )
                        for a in [T * k / facets for k in range(facets)]
                    ]
                )
            surface('Ear velvet ' + tag, ear, rings, anchor)
            anchor.location.x = 0.385 * s
        x = s * 0.341
        z = 0.867
        eye = empty('Eye' + tag, (x, depth(x, z) - 0.01, z), root)
        eye.rotation_euler.z = s * 0.345
        eye.rotation_euler.x = -0.29
        oval('Gem eye ' + tag, face, (0, 0, 0), (0.088, 0.048, 0.134), eye, 32)
        oval('Reflection ' + tag, shine, (-0.023, -0.043, 0.045), (0.021, 0.008, 0.028), eye, 16)
        happy = empty('Laugh' + tag, eye.location, root)
        happy.rotation_euler = eye.rotation_euler
        tube(
            'Smile eye ' + tag,
            face,
            lambda t: (0.212 * (t - 0.5), -0.018, 0.079 * sin(pi * t) - 0.031),
            lambda t: 0.007 + 0.018 * sin(pi * t) ** 0.4,
            happy,
        )
        brow = empty('Brow' + tag, (x, depth(x, 1.07) - 0.015, 1.07), root)
        brow.rotation_euler.z = s * 0.397
        brow.rotation_euler.x = -0.48
        tube(
            'Brow arc ' + tag,
            face,
            lambda t: (
                s * (t - 0.5) * 0.245,
                0.007 * (2 * t - 1) ** 2,
                0.083 * (t - 0.5) + 0.019 * sin(pi * t),
            ),
            lambda t: 0.004 + 0.024 * sin(pi * t) ** 0.54,
            brow,
        )
        for j in range(1 if dark else 2):
            x = s * (0.568 + j * 0.092)
            z = 0.741 + j * 0.007
            oval(
                'Cheek ' + tag + str(j), blush, (x, depth(x, z), z), (0.031, 0.02, 0.035)
            ).rotation_euler.z = s * 0.62
        arm = empty('Arm' + tag, (s * 0.849, -0.328, 0.554), root)
        arm.rotation_euler.z = -s * 1.265
        arm.rotation_euler.y = s * 0.32
        oval('Sleeve ' + tag, soft, (s * 0.138, 0, 0), (0.197, 0.131, 0.134), arm)
        band = revolve(
            'Cuff ' + tag,
            gold,
            [
                (-0.043, 0.131),
                (-0.034, 0.147),
                (-0.014, 0.155),
                (0.014, 0.155),
                (0.036, 0.149),
                (0.042, 0.133),
            ],
            1,
            36 if detail else 9,
        )
        band.parent = arm
        band.location.x = s * 0.163
        band.rotation_euler.y = pi / 2
        oval('Fist ' + tag, soft, (s * 0.314, -0.007, -0.036), (0.154, 0.148, 0.151), arm, 32)
        oval('Thumb ' + tag, soft, (s * 0.344, -0.099, 0.029), (0.08, 0.068, 0.082), arm)
    mouth = empty('Mouth', (0, depth(0, 0.747) - 0.018, 0.747), root)
    tube(
        'Smile',
        face,
        lambda t: (
            0.246 * (t - 0.5),
            0.009 * (2 * t - 1) ** 2,
            (-0.035 * abs(sin(T * t)) ** 0.97) if dark else (0.022 - 0.062 * sin(pi * t)),
        ),
        lambda t: 0.011 + 0.005 * sin(pi * t),
        mouth,
        32,
    )
    laugh = empty('Joy', mouth.location, root)
    laugh.rotation_euler.x = -0.172
    berry = mat('Mulberry', '541F2E' if not dark else '28BCB6', 0.4, 0, 0.11)
    oval('Open', berry, (0, -0.007, -0.04), (0.102, 0.028, 0.112), laugh)
    oval(
        'Tongue',
        mat('Berry', 'FA7760' if not dark else '9BFFEF', 0.29, 0, 0.24),
        (0, -0.029, -0.09),
        (0.071, 0.011, 0.046),
        laugh,
    )
    if dark:
        rings = []
        steps, facets = (32, 24) if detail else (7, 6)
        for i in range(1, steps):
            t = i / steps
            z = 1.131 + 0.212 * t
            x = 0.089 * sin(t * pi) ** 0.68 * (1.39 - 1.26 * t)
            rings.append(
                [
                    (x * cos(a), depth(0, z) - 0.023 + 0.034 * sin(a) * sin(pi * t), z)
                    for a in [T * k / facets for k in range(facets)]
                ]
            )
        surface('Dew', face, rings)
    else:

        def moon(t):
            x = 0.272 * (t - 0.5)
            z = 1.234 - 0.09 * sin(t * pi)
            return x, depth(x, z) - 0.012, z

        tube('Moon', red, moon, lambda t: 0.003 + 0.03 * sin(t * pi) ** 0.7)
    oval('Tail', soft, (0, 0.861, 0.487), (0.149, 0.154, 0.152), root, 32)
    for i in range(5):
        x = (i - 2) * 0.118
        z = 0.778 - 0.024 * (i - 2) ** 2
        oval('Star' + str(i), gold, (x, -depth(x, z) + 0.005, z), (0.041, 0.031, 0.041))
    return root


def save(dark):
    global detail
    bpy.ops.wm.read_factory_settings(use_empty=True)
    name = '墨团' if dark else '团雪'
    detail = False
    small = sculpt(dark)
    detail = True
    sculpt(dark)
    bpy.context.view_layer.update()
    bpy.ops.export_scene.gltf(
        filepath=base + '../assets/' + ('ink' if dark else 'snow') + '.glb',
        export_format='GLB',
        export_yup=True,
    )
    # Both rigs have exactly the same pivots. Show the full-quality one in Blender.
    for m in [small, *small.children_recursive]:
        m.hide_set(True)
        m.hide_render = True
    # In Blender the alternate expression can be shown from the Outliner.
    for name2 in ['Joy', 'LaughL', 'LaughR']:
        alt = bpy.data.objects[label(name2)]
        for m in alt.children:
            m.hide_set(True)
            m.hide_render = True
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            sp = area.spaces.active
            sp.region_3d.view_distance = 4.6
            sp.region_3d.view_location = (0, 0, 0.87)
            sp.region_3d.view_rotation = (0.766, 0.643, 0, 0)
            sp.shading.color_type = 'MATERIAL'
            sp.overlay.show_overlays = False
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=base + name + '.blend', compress=True)


for dark in [True, False]:
    save(dark)
