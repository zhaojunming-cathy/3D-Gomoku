"""06 棋具. Unoccupied, removable board inset, turned jars and matching loose lids."""

import os, sys, random

sys.path.insert(0, os.path.dirname(__file__))
from clay import *

begin()
r = random.Random(321)
frame = group('Board')
stone = Clay('Lacquer', frame, kind='Glaze')
brass = Clay('Edge', frame, kind='Brass')
box(
    stone,
    ['102E2C', '234C43', '366156'],
    (0, -0.689, 0),
    (15.915, 1.06, 15.915),
    0.124,
    corner=0.267,
    steps=6,
)
box(brass, ['A86627', 'F2C46D'], (0, -0.19, 0), (15.874, 0.121, 15.874), 0.046, corner=0.268, steps=6)
box(brass, ['AA7039', 'F3C578'], (0, -1.198, 0), (15.799, 0.102, 15.799), 0.033, corner=0.299, steps=6)
box(
    stone,
    ['934728', 'D48044', 'EDB374'],
    (0, -0.117, 0),
    (15.62, 0.212, 15.62),
    0.069,
    corner=0.152,
    steps=6,
)
box(stone, '2C534B', (0, -1.227, 0), (15.567, 0.171, 15.567), 0.071, corner=0.277)


def cloud(st, ed, at, s):
    # Relief filled in green jade, with a fine gold edge running along its crest.
    arc = [
        (0.059, -0.174),
        (0.529, -0.097),
        (1.148, 0.017),
        (1.497, 0.25),
        (1.932, 0.294),
        (2.131, 0.125),
        (2.016, -0.058),
        (1.778, -0.075),
        (1.753, 0.042),
    ]
    flow = [(1.089, 0.035), (1.55, -0.136), (2.226, -0.186), (2.881, -0.08), (3.475, -0.13)]
    for seq, width in [
        (arc, [0.003, 0.041, 0.114, 0.11, 0.111, 0.106, 0.064, 0.037, 0.002]),
        (flow, [0.092, 0.102, 0.141, 0.062, 0.002]),
    ]:

        def pts(y, z):
            return [(at + s * x, y + v, z) for x, v in seq]

        st.path('63917B', pts(-0.733, 7.966), [(v, v * 0.266) for v in width], 7, 3)
        ed.path(
            'EBB86A', [(at + s * x, -0.724 + v + w, 7.982) for (x, v), w in zip(seq, width)], 0.013, 5, 3
        )


for k in range(4):
    side = group('Edge' + str(k), parent=frame)
    side.rotation_euler.z = k * pi / 2
    rim = Clay('Corner' + str(k), side, kind='Brass')
    patina = Clay('Scroll' + str(k), side, kind='Glaze')
    for s, _ in sides:
        cloud(patina, rim, 0, s)
        cloud(patina, rim, s * 7.22, -s)
    box(rim, 'D89A42', (7.523, -0.351, 7.523), (0.969, 0.817, 0.969), 0.086, corner=0.299, steps=6)
    box(rim, 'F6C572', (7.553, 0.012, 7.553), (0.914, 0.112, 0.914), 0.046, corner=0.277, steps=5)
    for j in [0, 1]:
        turn = group(
            'Seal' + str(k) + str(j), (7.511, -0.296, 8.011) if j == 0 else (8.011, -0.296, 7.511), side
        )
        turn.rotation_euler.z = j * pi / 2
        dew = Clay('SealInlay' + str(k) + str(j), turn)
        dew.path(
            '875022',
            [(0, -0.099, 0.001), (0, 0.016, 0.001), (0, 0.181, 0.001)],
            [0.013, (0.09, 0.016), 0.002],
            10,
            4,
        )
        drops(dew, (0, -0.178, 0.004), 0.51, '75481F')
    patina.path(
        '4F7466',
        [(7.216, 0.069, 7.222), (7.432, 0.069, 7.43), (7.795, 0.069, 7.791)],
        [0.006, (0.14, 0.016), 0.007],
        10,
        3,
        normal=Y,
    )
    # Curled bracket feet. The motifs wrap around to the adjacent face.
    box(patina, ['163C39', '416151'], (6.71, -1.53, 6.71), (1.618, 0.69, 1.618), 0.206, corner=0.279)
    for j in (0, 1):

        def at(x, y):
            return (6.725 + x, -1.539 + y, 7.532) if not j else (7.532, -1.539 + y, 6.725 + x)

        rim.path(
            gold,
            [
                at(x, y)
                for x, y in [
                    (-0.798, 0.037),
                    (-0.653, 0.146),
                    (-0.429, 0.139),
                    (-0.249, -0.03),
                    (0.099, 0.158),
                    (0.403, 0.161),
                    (0.616, 0.022),
                    (0.547, -0.177),
                    (0.268, -0.211),
                    (0.125, -0.112),
                    (0.221, 0.019),
                ]
            ],
            [0.006, 0.046, 0.051, 0.052, 0.052, 0.056, 0.069, 0.081, 0.064, 0.039, 0.004],
            8,
            3,
            X if j else Z,
        )
for k in [1, 2]:
    tag = 'Indigo' if k == 1 else 'Pearl'
    glaze = ['142039', '2C365A', '405184'] if k == 1 else ['A66A3F', 'E5BE89', 'FFF2D8']
    bg = '648398' if k == 1 else 'C0B68E'
    jar = group(tag + 'Jar', ((-1 if k == 1 else 1) * 10, -1.83, -1.7))
    pot = Clay(tag + 'Porcelain', jar, kind='Glaze')
    metal = Clay(tag + 'Filigree', jar, kind='Brass')
    pot.skin(
        glaze,
        [
            (h, w, w)
            for w, h in [
                (0.766, 0.095),
                (0.912, 0.17),
                (1.176, 0.354),
                (1.38, 0.697),
                (1.421, 1.04),
                (1.335, 1.37),
                (1.187, 1.584),
                (1.081, 1.661),
                (1.017, 1.66),
                (0.996, 1.614),
                (1.178, 1.368),
                (1.253, 1.012),
                (0.986, 0.447),
                (0.781, 0.301),
            ]
        ],
        36,
    )
    metal.hoop(gold, (0, 1.646, 0), 1.069, 0.074, 36)
    metal.hoop(gold, (0, 0.113, 0), 0.88, 0.091, 36)
    metal.hoop('BD7937', (0, 0.172, 0), 0.912, 0.048, 36)
    for j in range(4):
        a = j * pi * 0.5
        mark = group(tag + 'Stamp' + str(j), parent=jar)
        mark.rotation_euler.z = a
        sprig = Clay(tag + 'Inlay' + str(j), mark, kind='Brass')
        drops(sprig, (0, 1.009, 1.425), 0.572)
        sprig.path(
            gold,
            [(0, 1.103, 1.417), (0, 1.178, 1.411), (0, 1.381, 1.345)],
            [0.016, (0.082, 0.036), 0.003],
            10,
        )
        for d in (-1, 1):

            def edge(a, h, off):
                rad = 1.42 - (1.056 - h) ** 2 * 0.716 + off
                return (sin(a * d) * rad, h, cos(a * d) * rad)

            stations = [
                (0.003, 0.562),
                (0.16, 0.616),
                (0.295, 0.785),
                (0.476, 0.761),
                (0.544, 0.654),
                (0.662, 0.625),
                (0.824, 0.762),
                (0.834, 0.961),
                (0.746, 1.052),
                (0.605, 1.039),
                (0.58, 0.903),
                (0.659, 0.887),
            ]
            pot.path(
                bg,
                [
                    (
                        sin(a + d * v) * (1.411 - (1.056 - h) ** 2 * 0.714),
                        h,
                        cos(a + d * v) * (1.411 - (1.056 - h) ** 2 * 0.714),
                    )
                    for v, h in stations
                ],
                [0.006, 0.046, 0.073, 0.076, 0.069, 0.068, 0.126, 0.098, 0.079, 0.055, 0.033, 0.002],
                7,
                2,
            )
            sprig.path(
                gold,
                [
                    edge(v, h + off, 0.019)
                    for (v, h), off in zip(
                        stations,
                        [0, 0.048, 0.068, 0.081, 0.067, 0.063, 0.136, 0.106, 0.08, 0.061, 0.025, 0.004],
                    )
                ],
                0.018,
                6,
                2,
            )
    stones = Clay(tag + 'Seeds', jar, kind='Jewel')
    for i in range(22):
        a = i * 2.4
        w = sqrt(i / 23) * 0.866
        stones.oval(
            '242036' if k == 1 else 'FFF2D8',
            (w * sin(a), 1.582 + 0.339 * (1 - w) + r.random() * 0.087, w * cos(a)),
            (0.259, 0.125, 0.25),
            12,
            (r.uniform(-0.39, 0.37), a, r.uniform(-0.31, 0.28)),
        )
    lid = group(tag + 'Lid', ((-1 if k == 1 else 1) * 10, -1.83, 1.7))
    dome = Clay(tag + 'LidShell', lid, kind='Glaze')
    knob = Clay(tag + 'Knob', lid, kind='Brass')
    dome.skin(
        glaze,
        [
            (h, w, w)
            for w, h in [
                (1.113, 0.079),
                (1.136, 0.208),
                (1.066, 0.384),
                (0.916, 0.606),
                (0.65, 0.761),
                (0.28, 0.831),
                (0.08, 0.836),
            ]
        ],
        32,
        steps=2,
    )
    knob.hoop(gold, (0, 0.129, 0), 1.122, 0.059, 32)
    knob.hoop(gold, (0, 0.844, 0), 0.241, 0.067, 22)
    knob.skin(
        ['A86A2A', gold, 'FFDD75'],
        [
            (h, w, w)
            for w, h in [(0.112, 0.809), (0.145, 0.975), (0.253, 1.079), (0.207, 1.183), (0.012, 1.335)]
        ],
        16,
        steps=2,
    )
    for j in range(6):
        a = j * pi / 3
        arc = [
            (0, 0.256),
            (0.16, 0.303),
            (0.31, 0.409),
            (0.488, 0.395),
            (0.621, 0.278),
            (0.805, 0.35),
            (0.8, 0.507),
            (0.636, 0.566),
            (0.577, 0.507),
            (0.633, 0.445),
        ]

        def curl(v, h, off):
            rad = 1.159 - (h - 0.132) ** 2 * 1.096 + off
            return (sin(a + v) * rad, h, cos(a + v) * rad)

        dome.path(
            bg,
            [curl(v, h, 0.0) for v, h in arc],
            [0.004, 0.032, 0.062, 0.074, 0.068, 0.088, 0.062, 0.046, 0.022, 0.003],
            7,
            2,
        )
        knob.path(gold, [curl(v, h + 0.019, 0.039) for v, h in arc], 0.016, 5, 2)
save('棋具', 'equipment', (0, -0.5, 0), 28)
