"""09 松风亭. A six-bay tiled pavilion, lamp, lantern and hanging chime."""

import os, sys

sys.path.insert(0, os.path.dirname(__file__))
from clay import *

begin()
salmon, rose, cedar = 'A74029', 'E5461F', '6B301E'
brass = 'F7BA58'
grey = ['90745A', 'C5A78A', 'EED2A3']
tiles = ['245458', '397874', '2E6563']


def radial(angle, r, y):
    return V((sin(angle) * r, y, cos(angle) * r))


def roof(parent, r, y, tiny=False):
    tile = Clay('TiledRoof', parent, kind='Glaze')
    edges = Clay('HipRidges', parent, kind='Brass')
    base = Clay('Cornice', parent)
    step = pi / 3
    n = 4 if tiny else 8

    def roofpoint(a, f, t):
        # Lower ends of the curved eaves kick upwards towards all six corners.
        p = radial(a, r, 0).lerp(radial(a + step, r, 0), f) * (1 - 0.944 * t)
        p.y = y + r * (0.512 * t * t + 0.029 * t + 0.176 * (f * 2 - 1) ** 4 * (1 - t) ** 3)
        return p

    base.skin(
        [cedar, '1A4142', '244D4E'],
        [(y - r * 0.079, r * 0.857, r * 0.857), (y - r * 0.046, r * 0.978, r * 0.978)]
        + [
            (y + r * (0.512 * t * t + 0.029 * t - 0.028), r * (1 - 0.944 * t), r * (1 - 0.944 * t))
            for t in (0.04, 0.25, 0.5, 0.75, 1)
        ],
        6,
    )
    for k in range(6):
        a = k * step - step / 2
        base.path(
            cedar, [roofpoint(a, i / 10, 0) + V((0, -0.047 * r, 0)) for i in range(11)], 0.033 * r, 7, 1
        )
        for j in range(n):
            f = j / n
            p = [roofpoint(a, f, i / 6) for i in range(7)]
            w = r * (0.079 if tiny else 0.043) * (1.34 if not j else 1)
            radii = [(r * 0.62 / n * (1 - 0.83 * i / 6), w * (1 - 0.45 * i / 6)) for i in range(7)]
            tile.path(tiles if j else ['48847D', '32706F'], p, radii, 7, 1, normal=Y)
            if not j:
                edges.path(
                    brass,
                    [v + V((0, radii[i][1] * 0.957, 0)) for i, v in enumerate(p)],
                    w * 0.224,
                    6,
                    1,
                    normal=Y,
                )
                edges.oval(gold, p[0], w * 1.27, 10)
                edges.path(
                    brass,
                    [
                        p[0] + radial(a, r * m, r * h)
                        for m, h in [
                            (-0.02, -0.018),
                            (0.044, 0.034),
                            (0.045, 0.096),
                            (0.009, 0.112),
                            (-0.015, 0.081),
                        ]
                    ],
                    [w, w * 0.77, w * 0.589, w * 0.469, 0.006],
                    8,
                    3,
                )
            elif not tiny:
                tile.oval('1F4C4A', p[0], (r * 0.057, w * 0.89, w * 0.44), 9, (0, a + step * 0.5, 0))
                for t in [0.243, 0.554]:
                    center = roofpoint(a, f, t)
                    tile.path(
                        '528C83',
                        [
                            center
                            + radial(
                                a + step * 0.5 + pi * 0.5, r * (i - 1) * 0.043, 0.038 * r * (1 - 0.51 * t)
                            )
                            for i in range(3)
                        ],
                        r * 0.006,
                        5,
                        1,
                    )
    h = y + r * 0.515
    edges.skin(
        ['9D5D20', brass, 'FFD17A'],
        [
            (h + r * dh, r * w, r * w)
            for dh, w in [
                (0, 0.055),
                (0.032, 0.122),
                (0.09, 0.101),
                (0.105, 0.08),
                (0.18, 0.084),
                (0.219, 0.041),
                (0.285, 0.005),
            ]
        ],
        14,
        steps=2,
    )
    if not tiny:
        for i in range(8):
            edges.oval(gold, radial(i * pi * 0.25, 0.298, h + 0.195), (0.131, 0.197, 0.132), 9)
    return h


pav = group('Pavilion', (-4, 0, 0))
plinth = Clay('Limestone', pav)
columns = Clay('Cinnabar', pav, kind='Glaze')
decor = Clay('Capitals', pav, kind='Brass')
plinth.skin(
    grey,
    [
        (y, r, r)
        for y, r in [
            (0, 2.918),
            (0.15, 2.987),
            (0.237, 2.776),
            (0.868, 2.733),
            (0.921, 2.997),
            (1.087, 2.976),
            (1.11, 2.812),
        ]
    ],
    6,
    rot=(0, 0, 0),
)
plinth.skin('D6BB95', [(1.109, 2.819, 2.819), (1.115, 2.818, 2.818)], 6, rot=(0, 0, 0))
for j in range(5):
    box(plinth, grey, (0, 0.121 + j * 0.204, 3.531 - j * 0.253), (1.736, 0.277, 0.406), 0.032)
for k in range(6):
    a = k * pi / 3
    p = radial(a + pi / 6, 2.356, 0)
    columns.path(
        [cedar, salmon, 'BB4C2B', cedar],
        [p + V((0, h, 0)) for h in [1.22, 1.69, 3.41, 4.642]],
        [0.166, 0.19, 0.175, 0.161],
        13,
        2,
    )
    for y in [1.108, 4.198]:
        decor.skin(
            ['915124', brass, 'CB8225'],
            [
                (y + h, r, r)
                for h, r in [(0, 0.256), (0.067, 0.276), (0.131, 0.232), (0.236, 0.246), (0.302, 0.192)]
            ],
            12,
            p,
        )
    for j in range(5):
        decor.oval('F4B759', p + radial(j * TAU / 5, 0.228, 1.286), (0.073, 0.114, 0.073), 8)
    box(columns, ['6B271D', 'AB452C', '62231A'], radial(a, 2.05, 4.358), (2.515, 0.416, 0.26), 0.055, a)

    def place(x, y, z):
        return radial(a, z, y) + radial(a + pi / 2, x, 0)

    columns.path(
        cedar,
        [
            place(x, h, 2.066)
            for x, h in [
                (-1.14, 3.87),
                (-0.787, 3.96),
                (-0.545, 4.165),
                (0, 4.294),
                (0.545, 4.165),
                (0.787, 3.96),
                (1.14, 3.87),
            ]
        ],
        0.139,
        9,
        2,
    )
    decor.path(
        brass,
        [
            place(x, h, 2.206)
            for x, h in [
                (-1.149, 3.871),
                (-0.785, 3.96),
                (-0.538, 4.165),
                (0, 4.294),
                (0.538, 4.165),
                (0.785, 3.96),
                (1.149, 3.871),
            ]
        ],
        0.034,
        6,
        3,
    )
    for j in [-2, -1, 0, 1, 2]:
        decor.oval(brass, place(j * 0.138, 4.41 - j * j * 0.023, 2.187), 0.046, 7)
    for d, _ in sides:
        p = place(1.022 * d, 1.561, 2.369)
        box(plinth, grey, p, (0.208, 0.89, 0.218), 0.034, a)
        plinth.oval('D0B28A', p + V((0, 0.466, 0)), 0.131, 9)
    if k:
        box(plinth, grey, place(0, 1.928, 2.381), (2.159, 0.143, 0.184), 0.027, a)
        box(plinth, grey, place(0, 1.217, 2.381), (2.159, 0.143, 0.184), 0.031, a)
        for d, _ in sides:
            plinth.path(
                'CCAA84',
                [
                    place(d * x, h, 2.397)
                    for x, h in [(0, 1.348), (0.221, 1.763), (0.516, 1.608), (0.72, 1.513), (0.94, 1.658)]
                ],
                0.062,
                7,
                3,
            )
    else:
        for d, _ in sides:
            plinth.path(
                grey,
                [
                    (d * 0.991, 0.331, 3.662),
                    (d * 0.983, 0.582, 3.333),
                    (d * 0.983, 1.038, 2.639),
                    (d * 0.983, 1.08, 2.437),
                ],
                (0.155, 0.166),
                10,
                2,
                normal=X,
            )
roof(pav, 3.507, 4.599)

lamp = group('Lantern', (1.02, 0, 0))
base = Clay('StoneLamp', lamp)
lampGold = Clay('LampRibs', lamp, kind='Brass')
base.skin(
    ['6D7C5B', 'BDA381', 'E0C597'],
    [
        (h, w, w)
        for h, w in [
            (0, 0.586),
            (0.176, 0.609),
            (0.293, 0.393),
            (0.381, 0.269),
            (0.834, 0.271),
            (0.964, 0.446),
            (1.042, 0.579),
            (1.164, 0.578),
            (1.239, 0.428),
        ]
    ],
    8,
)
for j in range(8):
    a = j * pi / 4
    base.oval(['476433', '90A043'], radial(a, 0.414, 0.151), (0.241, 0.173, 0.253), 8)
window = Clay('LampPaper', lamp, kind='Flame')
window.skin(
    ['FFAD37', 'FFE897', 'FFB741'],
    [(1.207, 0.406, 0.406), (1.494, 0.425, 0.425), (1.856, 0.423, 0.423)],
    6,
    rot=(0, 0, 0),
)
for j in range(6):
    a = pi * j / 3 + pi / 6
    lampGold.path('6B341E', [radial(a, 0.433, 1.182), radial(a, 0.436, 1.916)], 0.05, 7, 1)
    lampGold.oval('C77627', radial(a, 0.431, 1.298), 0.062, 7)
for y in (1.236, 1.774):
    lampGold.hoop(brass, (0, y, 0), 0.435, 0.044, 12, 6)
roof(lamp, 0.761, 1.85, True)

paper = group('RedLantern', (3.063, 2.89, 0))
fabric = Clay('RedSilk', paper, kind='Flame')
fabric.oval(
    ['A12314', 'F43730', 'CC2A17'],
    (0, -0.58, 0),
    (0.339, 0.348, 0.339),
    22,
    shape=lambda v, c, a, t: (v * (1 + 0.029 * cos(a * 12)), c * (0.95 + 0.18 * cos(a * 12))),
)
rim = Clay('LanternTrim', paper, kind='Brass')
rim.path('9D5023', [(0, 0, 0), (0, -0.222, 0)], 0.028, 7, 1)
for y in [-0.238, -0.917]:
    rim.hoop(brass, (0, y, 0), 0.146, 0.046, 14)
    rim.oval(gold, (0, y, 0), (0.146, 0.046, 0.146), 10)
rim.oval('C74C21', (0, -1.013, 0), 0.068, 9)
rim.path(
    [gold, 'E48424'],
    [(0, -1.042, 0), (0, -1.184, 0), (0, -1.387, 0)],
    [0.035, 0.062, 0.081],
    12,
    2,
    flute=0.109,
)
drops(rim, (0, -0.533, 0.325), 0.339)
for j in range(6):
    a = j * pi / 3
    rim.path(
        gold,
        [
            radial(a + aa, 0.343 - (y + 0.582) ** 2 * 1.66, y)
            for aa, y in [
                (0, -0.734),
                (0.261, -0.801),
                (0.554, -0.77),
                (0.598, -0.697),
                (0.446, -0.67),
                (0.384, -0.732),
            ]
        ],
        0.014,
        6,
        2,
    )
chime = group('Chime', (5, 3.4, 0))
gong = Clay('BronzeCloud', chime, kind='Brass')
gong.hoop(gold, (0, -0.111, 0), 0.128, 0.031, 13, 6, (pi / 2, 0, 0))
gong.path(
    brass,
    [(-0.569, -0.591, 0), (-0.383, -0.456, 0), (0, -0.34, 0), (0.383, -0.456, 0), (0.569, -0.591, 0)],
    [0.112, 0.18, 0.265, 0.18, 0.112],
    12,
    3,
)
gong.path(
    '98512A',
    [
        (-0.564, -0.597, 0.092),
        (-0.383, -0.476, 0.148),
        (0, -0.389, 0.212),
        (0.383, -0.476, 0.148),
        (0.564, -0.597, 0.092),
    ],
    [0.077, 0.131, 0.181, 0.131, 0.077],
    10,
    3,
)
drops(gong, (0, -0.334, 0.395), 0.573)
for j in [-1, 0, 1]:
    bar = Clay('Pipe' + str(j + 1), chime, (j * 0.417, -0.592, 0), 'Brass')
    bar.hoop(gold, (0, -0.068, 0), 0.078, 0.026, 12, 6, (pi / 2, 0, 0))
    length = 1.518 if j == 0 else 1.143
    bar.skin(
        ['AA6426', 'F2C276', 'BE702D'],
        [
            (-length, 0.103, 0.103),
            (-length + 0.046, 0.116, 0.116),
            (-0.186, 0.116, 0.116),
            (-0.161, 0.087, 0.087),
        ],
        12,
    )
    if not j:
        bar.hoop(gold, (0, -1.628, 0), 0.099, 0.026, 12, 6, (pi / 2, 0, 0))
        bar.path(
            ['447F62', '8CBD93', 'A5D39A'],
            [(0, -2.296, 0), (0, -2.133, 0), (0, -1.981, 0), (0, -1.718, 0)],
            [0.02, 0.184, 0.153, 0.044],
            13,
            4,
        )
# Mountain silhouette in the far distance, simpler than the walk-around pavilion.
far = group('HorizonPavilion', (9.03, 0, 0))
sil = Clay('FarEaves', far)
sil.skin(grey, [(0, 2.986, 2.986), (1.073, 2.91, 2.91), (1.161, 2.84, 2.84)], 6)
sil.skin([cedar, '7A482C'], [(4.124, 2.716, 2.716), (4.42, 2.818, 2.818)], 6)
for i in range(6):
    p = radial((i + 0.5) * pi / 3, 2.341, 0)
    silhouette = [p + V((0, y, 0)) for y in (1.08, 4.23)]
    sil.path(salmon, silhouette, 0.206, 7, 1)
sil.skin(
    tiles,
    [
        (4.326, 3.326, 3.326),
        (4.658, 3.46, 3.46),
        (5.229, 1.748, 1.748),
        (5.966, 0.676, 0.676),
        (6.371, 0.23, 0.23),
    ],
    6,
)
sil.oval(gold, (0, 6.621, 0), (0.265, 0.489, 0.265), 8)
for j in range(6):
    a = j * pi / 3
    sil.path(
        ['315853', '417C75', gold],
        [radial(a, r, y) for r, y in [(1.534, 5.177), (3.37, 4.744), (3.668, 5.293)]],
        [0.121, 0.206, 0.051],
        6,
        2,
    )
save('云庭', 'garden', (1.286, 2.84, 0), 23)
