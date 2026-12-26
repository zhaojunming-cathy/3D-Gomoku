"""11 山间来客. An acorn keeper, red-crowned cranes and cloisonné butterflies."""

import os, sys

sys.path.insert(0, os.path.dirname(__file__))
from clay import *

begin()
cream = ['CB8A54', 'FFDBA0', 'FFF1CC']
ginger = ['713123', 'AC4D2A', 'D97838']
dark = '502324'
fur = 'AE5429'
cloud = '99B084'


def chipmunk():
    root = group('Chipmunk', (-5, 0, 0))
    body = Clay('Cinnamon', root)
    body.oval(ginger, (0, 0.882, 0), (0.823, 0.882, 0.681), 20)
    body.oval(cream, (0, 0.803, 0.271), (0.673, 0.774, 0.571), 20)
    for s, tag in sides:
        body.oval(ginger, (s * 0.676, 0.491, 0.001), (0.34, 0.446, 0.483), 14)
        for j in [-1, 0, 1]:
            body.oval('AE552B', (0.653 * s + j * 0.103, 0.093, 0.508), (0.082, 0.094, 0.165), 9)
    tail = Clay('StripeTail', root, (0.131, 0.427, -0.451))
    points = [
        (0, -0.12, -0.079),
        (0.593, -0.022, -0.434),
        (1.203, 0.351, -0.497),
        (1.774, 1.222, -0.449),
        (1.937, 1.951, -0.177),
        (1.817, 2.376, 0.161),
        (1.476, 2.202, 0.56),
        (1.426, 1.879, 0.626),
    ]
    widths = [0.219, 0.431, 0.608, 0.741, 0.718, 0.51, 0.272, 0.017]
    tail.path(['853619', 'B15328', 'C96C36', 'D68646'], points, widths, 19, 4, flute=0.024)
    # Each stripe follows the full curl and sinks gently into the coat at the tip.
    curve = spline([V(v) for v in points], 4)
    sizes = spline(widths, 4)
    for col, dx, r in [('763521', -0.62, 0.173), ('FFC07B', -0.34, 0.088), ('FFE6B7', 0.46, 0.229)]:
        stripe = []
        for j, (p, w) in enumerate(zip(curve, sizes)):
            tangent = (curve[min(j + 1, len(curve) - 1)] - curve[max(j - 1, 0)]).normalized()
            sideways = tangent.cross(V(Z)).normalized()
            front = sideways.cross(tangent)
            stripe.append(p + (sideways * dx + front * sqrt(1 - dx * dx)) * 0.977 * w)
        tail.path(col, stripe, [(r * w, 0.081 * w) for w in sizes], 10, 1)
    surface = tail.relief()
    for i in range(5):
        tail.oval(gold, surface(1.783 + (i - 2) * 0.117, 1.523 - (i - 2) ** 2 * 0.043, 0.009), 0.049, 9)
    curl = [(1.124, 0.522), (1.43, 0.709), (1.524, 0.941), (1.722, 1.115), (1.886, 1.02), (1.738, 0.937)]
    path = spline([V(p) for p in curl], 4)
    tail.path(
        gold, [surface(x, y) for x, y in path], spline([0.004, 0.037, 0.044, 0.037, 0.039, 0.006], 4), 7, 1
    )
    head = group('NutHead', (0, 1.908, 0.144), root)
    face = Clay('Cheeks', head)
    face.oval(ginger, (0, 0.046, 0), (0.841, 0.691, 0.724), 26)
    for j in [-2, -1, 0, 1, 2]:
        x = 0.122 * j
        w = 0.075 if j % 2 else 0.066
        h = sqrt(1 - (x / 0.841) ** 2)
        face.path(
            '76311C' if j % 2 == 0 else 'F6AD64',
            [
                (x, 0.046 + 0.684 * h * sin(a), 0.716 * h * cos(a))
                for a in [0.267, 0.495, 0.892, 1.276, 1.675, 2.081, 2.541, 3.045]
            ],
            [
                (0.002, 0.002),
                (0.78 * w, 0.018),
                (w, 0.021),
                (w, 0.021),
                (w, 0.021),
                (w, 0.021),
                (w, 0.021),
                (0.009, 0.007),
            ],
            8,
            3,
            Z,
        )
    for s, tag in sides:
        face.oval(
            ['D68549', 'FBC086'],
            (s * 0.493, 0.147, 0.413),
            (0.318, 0.349, 0.237),
            16,
            (0, 0.416 * s, -0.283 * s),
        )
        face.oval(cream, (s * 0.453, -0.227, 0.358), (0.523, 0.396, 0.464), 18, (0, 0.292 * s, 0.05 * s))
        face.oval(ginger, (s * 0.481, 0.596, -0.131), (0.229, 0.307, 0.144), 14, (0, 0.191 * s, -0.231 * s))
        face.oval('8C3C25', (s * 0.489, 0.617, -0.044), (0.141, 0.206, 0.077), 11)
        eye = Clay('NutEye' + tag, head, (0.371 * s, 0.124, 0.674), 'Jewel')
        eye.oval('381921', ZERO, (0.127, 0.148, 0.062), 14, (0, 0.347 * s, 0))
        eye.oval('FFF9E1', (-0.031, 0.052, 0.054), 0.035, 9)
        face.oval('FFE4BE', (s * 0.116, -0.071, 0.737), (0.168, 0.097, 0.088), 12)
    face.oval('592027', (0, -0.197, 0.758), (0.105, 0.146, 0.054), 13)
    face.oval('F46952', (0, -0.263, 0.799), (0.083, 0.059, 0.019), 11)
    face.oval('6A2923', (0, -0.027, 0.793), (0.104, 0.072, 0.086), 13)
    nut = group('Nut', (0, 1.147, 0.848), root)
    paws = Clay('Fingers', nut)
    for s, _ in sides:
        paws.path(
            ginger,
            [(s * 0.677, 0.169, -0.467), (s * 0.599, -0.012, -0.079), (s * 0.243, 0.022, 0.13)],
            [0.208, 0.244, 0.149],
            14,
            3,
        )
        for j in [-1, 0, 1]:
            paws.oval(
                fur,
                (s * 0.264, 0.002 + j * 0.068, 0.18),
                (0.132, 0.056, 0.062),
                9,
                (0, 0.152 * s, 0.117 * s),
            )
    paws.path(
        ['935019', 'DB872A', 'FFCE5F'],
        [(0, -0.283, 0), (0, -0.116, 0), (0, 0.194, 0), (0, 0.439, 0)],
        [0.055, 0.259, 0.213, 0.011],
        16,
        4,
        flute=0.117,
    )
    paws.hoop('934415', (0, -0.126, 0), 0.258, 0.029, 14, 6)


def butterfly():
    root = group('Butterfly', (0, 4.321, 0))
    body = Clay('Antennae', root, kind='Brass')
    body.oval(['A84511', gold], (0, 0, 0.008), (0.064, 0.291, 0.064), 12)
    body.oval(gold, (0, 0.277, 0), 0.087, 12)
    for s, tag in sides:
        body.path(
            gold,
            [(s * 0.033, 0.336, 0), (s * 0.112, 0.495, 0.018), (s * 0.239, 0.553, 0.055)],
            [0.009, 0.012, 0.006],
            6,
            3,
        )
        body.oval(gold, (s * 0.237, 0.553, 0.055), 0.018, 7)
        wing = Clay('ButterflyWing' + tag, root, kind='Glaze')
        for k in range(2):
            path = (
                [
                    (s * 0.045, 0.141, 0),
                    (0.302 * s, 0.271, 0),
                    (0.566 * s, 0.425, 0),
                    (0.791 * s, 0.589, 0),
                    (0.812 * s, 0.654, 0),
                ]
                if k == 0
                else [
                    (s * 0.061, 0.047, 0),
                    (0.203 * s, -0.089, 0),
                    (0.381 * s, -0.186, 0),
                    (0.556 * s, -0.412, 0),
                ]
            )
            w = [0.031, 0.187, 0.242, 0.111, 0.015] if k == 0 else [0.033, 0.171, 0.21, 0.026]
            wing.path('E6A543', path, [(q, 0.029) for q in w], 12, 3)
            wing.path(['FFEA9E', 'D1F8D2', '6CBEAF', '49978A'], path, [(q * 0.894, 0.035) for q in w], 12, 3)
            for i in [-1, 0, 1]:
                end = (
                    (s * (0.628 + 0.085 * i), 0.428 - 0.082 * i, 0.028)
                    if k == 0
                    else (s * (0.372 + 0.073 * i), -0.163 + 0.079 * i, 0.028)
                )
                wing.path('FFF1B2', [(s * 0.102, 0.102, 0.033), end], [0.007, 0.037], 6, 1)
        for j in range(4):
            wing.oval('FFB431', ((0.304 + j * 0.064) * s, 0.348 + 0.044 * j, 0.048), 0.027, 7)


def crane(flying):
    name = 'Flight' if flying else 'Standing'
    bird = group(name, (4 if flying else 0, 2.019 if flying else 0, 0))
    base = group(name + 'Body', (0, 0 if flying else 1.524, 0), bird)
    feather = ['E1B17E', 'FFF4D9', 'FFF5EC']
    ink = ['2A1E26', '47373A', '201B23']
    body = Clay(name + 'Plumage', base)
    body.oval(feather, ZERO, (0.383, 0.454, 0.827), 17, (0.197, 0, 0))
    body.path(
        feather,
        [(0, 0.209, 0.435), (0, 0.106, -0.426), (0, -0.176, -1.373)],
        [0.271, 0.317, 0.011],
        11,
        2,
        normal=Y,
    )
    neck = Clay(name + 'Neck', base, (0, 0.158, 0.499))
    if flying:
        points = [(0, 0, 0), (0, 0.091, 0.356), (0, 0.153, 0.924), (0, 0.242, 1.517)]
    else:
        points = [
            (0, 0, 0),
            (0, 0.436, 0.104),
            (0, 0.831, 0.053),
            (0, 1.132, -0.154),
            (0, 1.382, -0.082),
            (0, 1.538, 0.112),
        ]
    neck.path(
        ['F8E6C7', 'FFF6EA', '695051', '33212F', '251820'],
        points,
        [0.292, 0.149, 0.097, 0.101] if flying else [0.257, 0.186, 0.105, 0.091, 0.088, 0.137],
        12,
        3,
        X,
    )
    h = V(points[-1])
    neck.oval('FFEBCC', h, (0.15, 0.172, 0.272), 14)
    neck.oval('CB3120', h + V((0, 0.148, 0.017)), (0.104, 0.064, 0.172), 10)
    neck.path(
        ['996328', 'F6BD53', '5B321D'],
        [h + V((0, 0, z)) for z in (0.183, 0.349, 0.86)],
        [0.078, 0.061, 0.004],
        9,
        2,
        X,
    )
    for s, tag in sides:
        neck.oval('281822', h + V((0.128 * s, 0.024, 0.111)), 0.035, 8)
        neck.oval('613929', h + V((0.121 * s, 0.012, -0.06)), (0.023, 0.029, 0.157), 8)
        wing = Clay(name + 'Wing' + tag, base, (0.249 * s, 0.093, 0.14))
        if flying:
            wing.path(
                feather,
                [(0, 0, 0), (s * 0.561, 0.176, 0), (s * 1.22, 0.319, -0.133), (s * 1.88, 0.421, 0.016)],
                [(0.353, 0.14), (0.387, 0.157), (0.29, 0.089), 0.004],
                12,
                3,
                normal=Y,
            )
            for j in range(9):
                u = j / 8
                wing.path(
                    ink if j > 2 else feather,
                    [
                        (s * (0.116 + u * 1.16), u * 0.34, -0.045),
                        (s * (0.29 + u * 1.346), 0.033 + 0.36 * u, -0.588 + 0.276 * u),
                        (s * (0.343 + u * 1.983), 0.076 + 0.39 * u, -1.012 + 0.833 * u),
                    ],
                    [(0.104, 0.047), (0.152, 0.05), 0.007],
                    8,
                    2,
                    Y,
                )
        else:
            wing.oval(feather, (s * 0.087, 0, -0.136), (0.149, 0.353, 0.759), 16, (0.248, 0, 0))
            for j in range(5):
                wing.path(
                    ink,
                    [
                        (s * 0.146, 0.167 - 0.079 * j, -0.295),
                        (0.124 * s, -0.089 - 0.121 * j, -0.845),
                        (0.155 * s, -0.264 - 0.146 * j, -1.436 + 0.069 * j),
                    ],
                    [(0.101, 0.058), (0.167, 0.088), 0.004],
                    9,
                    3,
                    X,
                )
            for j in range(6):
                wing.path(
                    feather,
                    [
                        (s * 0.118, 0.243 - 0.064 * j, 0.16),
                        (0.184 * s, 0.147 - 0.088 * j, -0.243),
                        (0.226 * s, -0.033 - 0.116 * j, -0.908 + 0.099 * j),
                    ],
                    [(0.077, 0.052), (0.136, 0.068), 0.003],
                    9,
                    3,
                    X,
                )
            for j in range(5):
                wing.oval(gold, (s * 0.248, 0.126 - 0.023 * j * j, 0.209 - 0.137 * j), 0.053, 8)
        leg = Clay(name + 'Leg' + tag, base, (s * 0.164, -0.233, -0.091))
        if flying:
            leg.path(
                '463132',
                [(0, 0, 0), (0, -0.136, -0.512), (0, -0.176, -1.677)],
                [0.074, 0.044, 0.024],
                7,
                2,
                X,
            )
        else:
            leg.path(
                '442B2E',
                [(0, 0, 0), (0, -0.514, -0.183), (0, -0.718, -0.162), (0, -1.252, 0.019)],
                [0.093, 0.052, 0.046, 0.031],
                8,
                2,
            )
            leg.oval('533C34', (0, -0.619, -0.186), 0.069, 9)
            for j in [-1, 0, 1]:
                leg.path(
                    '4D362E',
                    [
                        (0, -1.23, 0.009),
                        (0.057 * j, -1.26, 0.072),
                        (0.129 * j, -1.288, 0.277 - 0.059 * j * j),
                    ],
                    [0.041, 0.023, 0.006],
                    7,
                    2,
                    Y,
                )


chipmunk()
crane(False)
crane(True)
butterfly()
save('山间来客', 'visitors', (0, 2.13, 0), 15)
