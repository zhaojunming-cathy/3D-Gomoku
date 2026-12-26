"""05 云庭草木. Sculpted root flares, brush-like pine needles and five-petal rosettes."""

import os, sys, random

sys.path.insert(0, os.path.dirname(__file__))
from clay import *

begin()
rng = random.Random(5328)
R = rng.uniform
bark = ['613728', '774635', '4B2D27']
leaves = ['405529', '779336', 'C4C552']
rock = ['354C48', '6D8280', 'AFAD84']


def leaf(m, c, p, t, w, h, normal=Y, bend=ZERO):
    # A closed ridged leaf, with no alpha cut-out or billboarding.
    p, t = V(p), V(t)
    u = (t - p).normalized()
    d = u.cross(V(normal)).normalized()
    if d.length < 0.1:
        d = u.orthogonal().normalized()
    n = u.cross(d)
    a = m.add([p], [palette(c, 0)])
    rows = []
    for k, f in enumerate((0.42, 0.76)):
        o = p.lerp(t, f) + V(bend) * sin(pi * f)
        rows.append(
            m.add(
                [o + d * w, o + n * h, o - d * w, o - n * h],
                [palette(c, f) * mul for mul in (1.0, 0.89, 1.01, 1.13)],
            )
        )
        w *= 0.72
        h *= 0.71
    b = m.add([t], [palette(c, 1)])
    l, q = rows
    for j in range(4):
        k = (j + 1) % 4
        m.faces.extend([(a, l + k, l + j), (l + j, l + k, q + k, q + j), (q + j, q + k, b)])


def flower(m, o, w, normal, tone):
    normal = V(normal).normalized()
    u = normal.orthogonal().normalized()
    v = normal.cross(u)
    for j in range(5):
        a = j * TAU / 5
        d = u * cos(a) + v * sin(a)
        p = o + normal * w * 0.056
        m.path(
            tone,
            [p + d * w * t + normal * w * (t - 0.25) ** 2 * 0.51 for t in [0, 0.36, 0.74, 0.932, 1]],
            [
                (s * w, h * w)
                for s, h in [(0.051, 0.018), (0.31, 0.122), (0.366, 0.151), (0.271, 0.085), (0.058, 0.023)]
            ],
            6,
            1,
            normal,
        )
    m.oval(['DC7028', 'FFDF73'], o + normal * (w * 0.122), w * 0.193, 7)


def spray(m, o, sz, pink):
    if pink:
        # Shadowed buds fill the canopy; full flowers turn independently.
        cherry = ['A63746', 'F35D68', 'FFA087']
        m.oval(cherry, o, (sz * 0.77, sz * 0.52, sz * 0.64), 10)
        for j in range(12):
            a = j * 2.4
            t = 0.19 + 1.109 * (j / 11)
            d = V((cos(a) * sin(t), cos(t), sin(a) * sin(t)))
            p = o + sz * d * 0.653
            m.oval(cherry, p, sz * R(0.175, 0.378), 7)
            if j in (0, 2, 4, 6, 8, 10):
                tone = rng.choice(
                    [
                        ['F27461', 'FFA278', 'FFD5B3'],
                        ['DF3A4B', 'FF8179', 'FFAB98'],
                        ['FB7762', 'FFD0A7', 'FFF4D1'],
                    ]
                )
                flower(m, p + d * sz * 0.229, sz * R(0.362, 0.515), d, tone)
    else:
        tone = ['123F3F', '24614E', '65A465']
        m.oval(tone, o, (sz * 1.11, sz * 0.374, sz * 0.757), 12)
        for j in range(29):
            a = 2.4 * j
            h = 1.376 * sqrt(j / 28)
            d = V((cos(a) * sin(h) * 1.256, cos(h) * 0.568, sin(a) * sin(h) * 0.929))
            c = ['0D433F', '216453', rng.choice(['6AA36A', '4A9465', '9DB861'])]
            p = o + sz * d * 0.457
            leaf(
                m,
                c,
                p,
                o + sz * d * R(0.96, 1.196) + V((0, 0.132 * sz, 0)),
                sz * 0.178,
                sz * 0.135,
                Y,
                (0, -0.076 * sz, 0),
            )


def plant(pink):
    name = 'Apricot' if pink else 'Pine'
    root = group(name, (-5 if pink else 5, 0, 0))
    wood = Clay(name + 'Bark', root)
    bud = Clay(name + 'Crown', root, kind='Leaf')
    moss = Clay(name + 'Base', root, kind='Leaf')
    for i in range(11):
        a = i * 2.4
        v = V((cos(a), 0, sin(a)))
        p = v * R(0.88, 1.79)
        moss.oval(rock, p, (R(0.47, 0.728), R(0.292, 0.708), R(0.341, 0.716)), 8, (0, a, 0.28))
        moss.oval(leaves, p + V((-0.12, 0.383, 0.062)), (0.422, 0.248, 0.329), 8)
    spine = [
        (0, 0, 0),
        (0.078, 0.806, 0.028),
        (-0.828, 1.769, 0.126),
        (-1.014, 2.411, 0.083),
        (-0.598, 3.17, 0.035),
        (0.373, 3.788, -0.149),
        (0.73, 4.741, -0.19),
        (0.341, 5.543, -0.098),
    ]
    if not pink:
        spine = [(-x * 0.94, y, z) for x, y, z in spine]
    wood.path(bark, spine, [0.868, 0.755, 0.639, 0.499, 0.389, 0.293, 0.226, 0.043], 18, 4, flute=0.057)
    for j in range(9):
        a = j * TAU / 9

        def knot(t, dx, y):
            return (cos(a + t) * dx, y, sin(a + t) * dx)

        wood.path(
            ['744736', '6F4630', '452F24'],
            [
                spine[2],
                knot(0.323, 0.543, 1.017),
                knot(-0.097, 1.012, 0.768),
                knot(0.087, 1.679, 0.502),
                knot(0.014, 2.143, -0.039),
            ],
            [0.088, 0.229, 0.228, 0.121, 0.013],
            10,
            3,
            flute=0.057,
        )
    branches = [
        (3, (-2.477, 3.088, 0.411), 0.838),
        (3, (-3.21, 3.969, -0.173), 1.14),
        (4, (-1.44, 4.274, 0.376), 0.912),
        (5, (-0.858, 5.137, -0.541), 1.087),
        (5, (1.291, 4.082, 1.088), 1.177),
        (5, (2.517, 3.162, 0.21), 1.016),
        (5, (3.454, 3.754, -0.713), 1.064),
        (6, (2.225, 4.84, -0.587), 1.025),
        (6, (0.423, 5.614, 0.021), 1.217),
        (4, (-0.552, 3.483, -1.367), 0.777),
        (3, (0.514, 2.023, 1.012), 0.683),
        (2, (2.243, 1.967, -0.759), 0.799),
    ]
    for i, (j, (x, y, z), w) in enumerate(branches):
        if pink and i in (10, 11):
            continue
        if not pink:
            x = -x
        p, b = V(spine[j]), V((x, y, z))
        wood.path(
            bark,
            [p, p.lerp(b, 0.42) + V((0, -0.3, 0.21)), p.lerp(b, 0.793) + V((0, -0.367, -0.009)), b],
            [0.227, 0.168, 0.094, 0.041],
            9,
            3,
            flute=0.045,
        )
        for k in [-1, 1]:
            c = b + V((k * 0.617 * w, -0.077, 0.18 * k))
            wood.path(
                bark,
                [b + V((-0.28, -0.266, 0)), b + V((k * 0.205, -0.341, 0.063)), c],
                [0.089, 0.073, 0.013],
                7,
                2,
            )
            if pink:
                bud.oval(['CD3B53', 'FA6664', 'FFA78B'], c + V((0, 0.104, 0)), 0.18, 8)
        spray(bud, b, w, pink)
    mark = Clay(name + 'Gilding', root, kind='Brass')
    flip = 1 if pink else -1
    mark.path(
        'C48A43',
        [
            (flip * x, y, z)
            for x, y, z in [
                (-0.446, 0.864, 0.531),
                (-1.043, 1.56, 0.678),
                (-1.174, 2.103, 0.667),
                (-1.023, 2.369, 0.629),
                (-0.833, 2.39, 0.61),
                (-0.777, 2.242, 0.636),
                (-0.882, 2.213, 0.655),
            ]
        ],
        [0.014, 0.054, 0.059, 0.051, 0.049, 0.046, 0.006],
        7,
        4,
    )
    drops(mark, (-1.088 * flip, 2.176, 0.723), 0.398)


plant(True)
plant(False)

for i, name in enumerate(['Sedge', 'Lily', 'Fern', 'MossStone', 'Sprig']):
    root = group(name, (-6 + i * 3, 0, 4.331))
    sprig = Clay(name + 'Leaves', root, kind='Leaf')
    for j in range(9 if i < 3 else 5):
        a = j * 2.4
        d = V((cos(a), 0, sin(a)))
        h, w = R(0.33, 0.94), R(0.391, 0.772)
        p = d * 0.071
        if i == 0 or i == 1:
            sprig.path(
                leaves,
                [
                    p,
                    p + d * (w * 0.32) + V((0, h * 0.662, 0)),
                    p + d * (w * 0.811) + V((0, h * 0.92, 0)),
                    p + d * w + V((0, h * 0.573, 0)),
                ],
                [(0.059, 0.026), (0.093, 0.045), (0.066, 0.033), 0.002],
                5,
                2,
                Y,
            )
        else:
            leaf(sprig, leaves, p, p + d * 0.672 + V((0, 0.251, 0)), 0.123, 0.05, Y, (0, 0.148, 0))
    if i == 1:
        for j in range(2):
            end = V((j * 0.53 - 0.27, 1.059 + j * 0.247, 0.073))
            sprig.path('7F8A34', [ZERO, end * 0.71, end], 0.029, 6, 2)
            flower(sprig, end, 0.381, (j - 0.5, 1, 0.688), ['CB6B1C', 'FFBF28', 'FFEC7B'])
    if i == 2:
        for side, _ in sides:
            height = 0.896 if side == 1 else 1.24
            points = [
                (0, 0, 0),
                (0.293 * side, 0.594, 0),
                (0.409 * side, height - 0.047, 0),
                (0.667 * side, height + 0.056, 0),
                (0.801 * side, height - 0.078, 0),
                (0.733 * side, height - 0.282, 0),
                (0.595 * side, height - 0.219, 0),
                (0.65 * side, height - 0.164, 0),
            ]
            sprig.path(leaves, points, [0.044, 0.064, 0.073, 0.067, 0.065, 0.061, 0.038, 0.006], 7, 3)
            for j in range(6):
                for k, _ in sides:
                    p = V((0.35 * side * (j + 1) / 6, (0.307 + j * 0.099) * height, 0.034))
                    leaf(sprig, leaves, p, p + V((k * 0.239, 0.19, 0.041)), 0.079, 0.043, Z, (0, 0.047, 0))
    if i == 3:
        sprig.oval(rock, (0, 0.175, 0), (0.729, 0.556, 0.54), 9, (0, 0.06, 0.469))
        for j in range(6):
            sprig.oval(
                leaves,
                (R(-0.543, 0.217), 0.485 + R(-0.107, 0.097), R(-0.291, 0.192)),
                (0.211, 0.143, 0.167),
                7,
            )
        for j in range(2):
            flower(
                sprig,
                V((-0.381 + 0.205 * j, 0.488 + j * 0.136, 0.35)),
                0.142,
                (0, 0.789, 1),
                ['F4BD70', 'FFFEDD'],
            )
    if i == 4:
        sprig.path(
            bark,
            [ZERO, (0.371, 0.599, 0.097), (0.694, 1.053, 0), (1.249, 1.227, 0.012)],
            [0.091, 0.069, 0.044, 0.009],
            8,
            3,
        )
        sprig.path(
            bark,
            [(0.331, 0.538, 0.064), (0.164, 0.959, 0.046), (-0.19, 1.21, 0)],
            [0.055, 0.032, 0.011],
            7,
            2,
        )
        for j, (x, y) in enumerate(
            [(0.37, 0.73), (0.73, 1.09), (0.953, 1.143), (-0.033, 1.093), (1.198, 1.251)]
        ):
            flower(sprig, V((x, y, 0.117)), R(0.153, 0.328), (0, 0.67, 0.78), ['DC5260', 'FF9793', 'FFE8CB'])
            sprig.oval('FF7C79', (x + 0.157, y + 0.235, -0.034), 0.092, 8)
save('云庭草木', 'botany', (0, 2.34, 0), 23)
