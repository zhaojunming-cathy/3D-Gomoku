"""07 玄澜 · 08 曦羽. Rest poses for the two summoning sequences.
The serpentine torso is continuous. The runtime rigs it by arc length.
"""

import os, sys

sys.path.insert(0, os.path.dirname(__file__))
from clay import *

begin()
obsidian = ['19162E', '333450', '484767']
mint = ['295651', '4D997F', '8CC796', 'CDE8AD', 'EFF5C3']
horn = ['BA772E', 'FABC57', 'FFE596']
snow = ['D5975C', 'FFDDAC', 'FFF6DA']
light = '95FFDB'
black = '201632'


def silk_ridge(piece, colors, pts, widths, n=18, steps=5, flute=0.065):
    """Glazed wisps, with a dark split and a pale brush ridge on each side."""
    offset = len(piece.points)

    def point(k, index):
        x, y, z = piece.points[offset + k * n + index % n]
        return V((x, z, -y))

    piece.path(colors, pts, widths, n, steps, flute=flute)
    rows = (len(piece.points) - offset) // n
    for k in range(rows):
        u = k / (rows - 1)
        for j in range(n):
            x = TAU * j / n
            strength = 0.96 + 0.176 * sin(x * 6 - 2 * u) + 0.086 * sin(9 * x + 3 * u)
            a = (offset + k * n + j) * 4
            for m in range(3):
                piece.colors[a + m] *= strength
    for index in (int(n * 0.25), int(n * 0.75)):
        ribbon = []
        for k in range(1, rows - 1):
            q = index + sin(k * pi / (rows - 1)) * 0.96
            at = point(k, int(q)).lerp(point(k, 1 + int(q)), q - int(q))
            origin = point(k, index).lerp(point(k, index + n // 2), 0.5)
            ribbon.append(at + (at - origin) * 0.019)
        piece.path(
            ['539C88', 'DBF4B9', 'F9F8CE'],
            ribbon,
            [0.001 + 0.014 * sin(pi * i / (len(ribbon) - 1)) ** 0.776 for i in range(len(ribbon))],
            5,
            1,
        )


def dragon():
    root = group('Xuanlan', (0, 5, 0))
    face = group('XHead', (-4.19, 1.072, 0.168), root)
    face.rotation_euler.z = -1.03
    skull = Clay('Obsidian', face, kind='Glaze')
    skull.skin(
        obsidian,
        [
            (-0.631, 0.262, 0.249),
            (-0.408, 0.679, 0.68),
            (-0.071, 0.847, 0.747),
            (0.464, 0.786, 0.721),
            (0.771, 0.649, 0.612),
            (0.979, 0.176, 0.174),
        ],
        24,
        steps=3,
    )
    skull.oval(obsidian, (0, -0.063, 0.791), (0.535, 0.279, 0.696), 22)
    skull.oval(['2E2135', '444365', '545170'], (0, -0.017, 1.252), (0.374, 0.204, 0.292), 18)
    skull.oval(['AE6538', 'F3CD89', 'FFE0A6'], (0, -0.247, 0.926), (0.534, 0.161, 0.586), 18)
    jaw = Clay('DragonJaw', face, (0, -0.312, 0.354))
    jaw.path(
        ['D4A867', 'FFE7AE'],
        [(0, -0.019, 0), (0, -0.111, 0.437), (0, -0.123, 0.941), (0, -0.076, 1.188)],
        [(0.382, 0.224), (0.423, 0.188), (0.307, 0.131), (0.059, 0.034)],
        16,
        3,
        Y,
    )
    jaw.oval('8B2531', (0, 0.017, 0.657), (0.344, 0.063, 0.472), 18)
    jaw.oval('FF8174', (0, 0.037, 0.847), (0.204, 0.058, 0.349), 14)
    mane = Clay('SeaFoam', face)
    brow = Clay('Amber', face, kind='Brass')
    eyes = Clay('SpiritEyes', face, kind='Jewel')
    lightmark = Clay('TideMark', face, kind='Flame')
    lightmark.path(
        ['41DCBA', '8FFFE9', '31DFB8'],
        [(0, 0.381, 0.737), (0, 0.536, 0.744), (0, 0.887, 0.626)],
        [0.006, (0.132, 0.078), 0.005],
        15,
        5,
    )
    for s, tag in sides:

        def pt(x, y, z):
            return (x * s, y, z)

        skull.path(
            obsidian,
            [pt(0.442, 0.308, -0.082), pt(0.909, 0.526, -0.14), pt(1.212, 0.979, -0.315)],
            [0.241, (0.326, 0.207), 0.004],
            14,
            4,
        )
        skull.path(
            ['E5B595', 'EA997B', '564050'],
            [pt(0.741, 0.326, 0.049), pt(0.932, 0.524, 0.064), pt(1.143, 0.898, -0.199)],
            [0.008, (0.211, 0.045), 0.003],
            10,
            4,
        )
        # Deep-set amber-rimmed green eyes. Keep dark pupils readable under the
        # reflected light of the spell, including from a low angle.
        eye_axis = (0, s * 0.438, s * 0.419)
        skull.oval('100F24', pt(0.493, 0.239, 0.621), (0.348, 0.215, 0.103), 28, eye_axis)
        eyes.oval(
            ['238673', 'B6F9BB', '7ED9B4'], pt(0.496, 0.251, 0.663), (0.288, 0.154, 0.088), 30, eye_axis
        )
        eyes.oval('104F4C', pt(0.448, 0.252, 0.726), (0.139, 0.163, 0.052), 22, (0, 0.468 * s, 0.159 * s))
        eyes.oval(
            ['AEF47C', '16AF7A', '114D58'],
            pt(0.441, 0.256, 0.754),
            (0.12, 0.15, 0.039),
            22,
            (0, 0.468 * s, 0.165 * s),
        )
        eyes.oval('111127', pt(0.432, 0.261, 0.787), (0.047, 0.134, 0.022), 20, (0, 0.454 * s, -0.194 * s))
        eyes.oval('FFFEDE', pt(0.451, 0.313, 0.814), 0.031, 12)
        for j in range(5):
            a = 3.88 + 0.41 * j
            eyes.oval(
                'CBF677', pt(0.438 + 0.089 * cos(a), 0.252 + 0.111 * sin(a), 0.792 - 0.041 * cos(a)), 0.01, 7
            )
        skull.path(
            ['3F3452', '100E21', '1D1227'],
            [
                pt(0.227, 0.152, 0.767),
                pt(0.334, 0.311, 0.797),
                pt(0.533, 0.417, 0.726),
                pt(0.743, 0.475, 0.547),
                pt(0.866, 0.552, 0.376),
            ],
            [0.003, 0.036, 0.044, 0.031, 0.002],
            12,
            5,
        )
        brow.path(
            ['B57737', 'E7BC6D', 'A0622C'],
            [
                pt(0.288, 0.112, 0.748),
                pt(0.494, 0.073, 0.719),
                pt(0.707, 0.176, 0.588),
                pt(0.793, 0.366, 0.511),
            ],
            [0.002, 0.018, 0.024, 0.003],
            8,
            5,
        )
        for j in range(3):
            x = 0.608 + 0.053 * j
            brow.oval('E0B557', pt(x, 0.017 + 0.033 * j, 0.596 - 0.067 * j), (0.023, 0.014, 0.014), 9)
        # Two leaf-shaped markings lead into the base of the antler.
        for j in range(2):
            dx = 0.119 * j
            skull.path(
                ['28454F', '2E8175', '60BC94'],
                [
                    pt(0.129 + dx, 0.726 - dx, 0.58),
                    pt(0.207 + dx, 0.762 - dx, 0.563),
                    pt(0.307 + dx, 0.87 - dx, 0.36),
                ],
                [0.002, (0.047, 0.028), 0.003],
                9,
                4,
            )
        skull.oval(black, pt(0.166, 0.04, 1.517), (0.067, 0.041, 0.031), 14, (0, s * 0.316, -s * 0.516))
        skull.path(
            ['604D65', '777086', '48405C'],
            [
                pt(0.098, 0.031, 1.537),
                pt(0.149, 0.085, 1.526),
                pt(0.198, 0.09, 1.507),
                pt(0.252, 0.049, 1.459),
            ],
            [0.004, 0.014, 0.017, 0.002],
            8,
            4,
        )
        skull.path(
            '553040',
            [
                pt(0.017, -0.345, 1.407),
                pt(0.265, -0.342, 1.34),
                pt(0.481, -0.29, 1.084),
                pt(0.496, -0.23, 0.717),
            ],
            [0.002, 0.021, 0.022, 0.003],
            8,
            5,
        )
        for j in range(3):
            skull.oval(
                '9B7146',
                pt(0.271 + 0.042 * j, -0.173 + 0.011 * j, 1.415 - 0.029 * j),
                (0.013, 0.011, 0.01),
                9,
            )
        silk_ridge(
            mane,
            ['F9D796', 'FFEEAD', 'CFE9AF', '6DBA98'],
            [
                pt(0.15, 0.239, 0.789),
                pt(0.312, 0.442, 0.772),
                pt(0.643, 0.561, 0.643),
                pt(0.812, 0.68, 0.482),
                pt(0.911, 0.853, 0.315),
                pt(0.871, 0.963, 0.191),
            ],
            [0.004, (0.122, 0.107), (0.121, 0.103), (0.084, 0.074), 0.041, 0.002],
        )
        # Fine pale spurs and a curled brow feather.
        mane.path(
            ['4D9676', 'C1DE9C', 'F7F1BE'],
            [
                pt(0.482, 0.481, 0.706),
                pt(0.741, 0.57, 0.621),
                pt(0.963, 0.673, 0.423),
                pt(1.011, 0.793, 0.326),
            ],
            [0.027, 0.07, 0.043, 0.002],
            12,
            5,
        )
        jaw.path('FFF1D6', [pt(0.237, 0.035, 0.883), pt(0.258, 0.214, 0.932)], [0.077, 0.002], 8, 2)
        skull.path('FFF6D1', [pt(0.388, -0.242, 0.935), pt(0.381, -0.499, 0.981)], [0.089, 0.002], 10, 3)
        # Forked, polished antlers.
        brow.path(
            horn,
            [
                pt(0.394, 0.609, 0.086),
                pt(0.487, 1.084, -0.041),
                pt(0.917, 1.406, -0.368),
                pt(1.225, 1.771, -0.706),
                pt(1.104, 2.073, -0.871),
                pt(0.88, 2.153, -0.917),
            ],
            [0.208, 0.181, 0.176, 0.154, 0.096, 0.003],
            13,
            4,
            flute=0.034,
        )
        brow.path(
            horn,
            [pt(0.587, 1.196, -0.148), pt(0.644, 1.596, -0.342), pt(0.461, 1.804, -0.453)],
            [0.134, 0.113, 0.006],
            12,
            4,
        )
        # Fluted horn sockets, inner tines and a gold-edged inner ear.
        for j in range(3):
            brow.hoop(
                ['AF6B2F', 'FFE088', 'C18335'],
                pt(0.422 + 0.013 * j, 0.766 + 0.067 * j, 0.064 - 0.018 * j),
                0.219 - 0.012 * j,
                0.022 - 0.003 * j,
                24,
                7,
                (-0.238, 0.04, -0.23 * s),
            )
        brow.path(
            ['92512C', 'ECB763', 'FFE6A0'],
            [
                pt(0.357, 0.846, 0.222),
                pt(0.476, 1.139, 0.129),
                pt(0.824, 1.405, -0.135),
                pt(1.16, 1.676, -0.493),
                pt(1.206, 1.959, -0.734),
            ],
            [0.002, 0.023, 0.02, 0.012, 0.002],
            7,
            5,
        )
        brow.path(
            horn,
            [
                pt(0.974, 1.438, -0.423),
                pt(1.226, 1.5, -0.514),
                pt(1.42, 1.685, -0.606),
                pt(1.338, 1.837, -0.681),
            ],
            [0.123, 0.089, 0.047, 0.002],
            14,
            5,
        )
        mane.path(
            ['8ABFA6', 'EDFABE', '8FB88F'],
            [
                pt(0.695, 0.464, 0.095),
                pt(0.88, 0.661, 0.117),
                pt(1.108, 0.81, -0.051),
                pt(1.232, 0.988, -0.289),
            ],
            [0.013, 0.051, 0.041, 0.002],
            10,
            5,
        )
        # Short layered fans fill the joint of the ear and cheek.
        for j in range(3):
            x = 0.72 + 0.063 * j
            y = 0.295 - 0.16 * j
            mane.path(
                ['2D6965', '74B28C', 'ECF4BB'],
                [
                    pt(x, y, 0.191),
                    pt(1.081 + 0.062 * j, y + 0.002, 0.079),
                    pt(1.286 + 0.122 * j, y + 0.124, -0.087),
                    pt(1.4 + 0.119 * j, y + 0.242, -0.224),
                ],
                [0.026, (0.169, 0.104), (0.088, 0.058), 0.004],
                12,
                4,
                flute=0.076,
            )
        # Cheek and nape curls are set behind the jaw so it can open.
        for i in range(4):
            j = i - 1
            x = 0.976 + 0.247 * sin((j + 1) * 1.98)
            y = 0.252 + j * 0.361
            length = [0.863, 1.317, 0.992, 0.831][i]
            wave = [-0.36, 0.045, 0.112, 0.428][i]
            silk_ridge(
                mane,
                mint,
                [
                    pt(0.431, y - 0.159, -0.134),
                    pt(0.811, y - 0.142, -0.481),
                    pt(x, y - 0.232 + wave, -0.934 * length),
                    pt(x + 0.291, y - 0.363 + wave, -1.442 * length),
                    pt(x + 0.173, y - 0.128 + wave, -1.814 * length),
                    pt(x + 0.112, y + 0.145 + wave, -1.772 * length),
                    pt(x + 0.058, y + 0.163 + wave, -1.617 * length),
                ],
                [0.171, (0.342, 0.318), (0.303, 0.269), (0.199, 0.181), 0.098, 0.052, 0.004],
                15,
                4,
                flute=0.057,
            )
        silk_ridge(
            mane,
            mint,
            [
                pt(0.519, -0.15, 0.472),
                pt(0.872, -0.023, 0.324),
                pt(1.243, -0.236, 0.194),
                pt(1.529, -0.164, -0.13),
                pt(1.663, 0.04, -0.322),
            ],
            [0.124, 0.231, 0.171, 0.082, 0.003],
            14,
            4,
            flute=0.048,
        )
        silk_ridge(
            mane,
            mint,
            [
                pt(0.486, -0.316, 0.156),
                pt(0.941, -0.472, -0.048),
                pt(1.098, -0.854, -0.099),
                pt(1.414, -0.896, -0.276),
                pt(1.548, -0.763, -0.349),
            ],
            [0.113, 0.268, 0.164, 0.083, 0.005],
            12,
            4,
            flute=0.053,
        )
        # Long secondary whiskers arc below the cheek and end in gold.
        mane.path(
            ['527E6B', '75B590', 'CBEAB4'],
            [
                pt(0.644, -0.237, 0.375),
                pt(0.768, -0.628, 0.461),
                pt(0.957, -1.123, 0.223),
                pt(1.188, -1.196, -0.046),
                pt(1.242, -1.031, -0.153),
            ],
            [0.157, 0.188, 0.107, 0.053, 0.001],
            13,
            5,
            flute=0.087,
        )
        mane.path(
            ['D3EDAA', 'FCF0B1', 'FFFDD8'],
            [
                pt(0.511, -0.003, 0.711),
                pt(0.718, 0.025, 0.525),
                pt(1.082, -0.104, 0.463),
                pt(1.348, -0.15, 0.235),
            ],
            [0.007, 0.041, 0.024, 0.001],
            9,
            5,
        )
        strand = Clay('Whisker' + tag, face, pt(0.292, -0.189, 1.314))
        strand.path(
            ['FFDB87', 'BDE6B8', 'CBF8CA'],
            [
                pt(0, 0, 0),
                pt(0.406, 0.116, -0.233),
                pt(0.849, -0.056, -0.177),
                pt(1.48, -0.273, 0.124),
                pt(1.836, 0.068, 0.333),
                pt(1.796, 0.402, 0.412),
                pt(1.563, 0.503, 0.394),
                pt(1.446, 0.319, 0.344),
            ],
            [0.067, 0.076, 0.057, 0.048, 0.046, 0.036, 0.024, 0.004],
            9,
            4,
        )
        strand.path(
            ['F3BD69', 'CDFACA', '9EEDC7'],
            [
                pt(0.018, -0.008, -0.008),
                pt(0.417, 0.014, -0.177),
                pt(0.897, -0.268, -0.075),
                pt(1.204, -0.496, 0.016),
                pt(1.566, -0.434, 0.123),
                pt(1.644, -0.256, 0.163),
            ],
            [0.018, 0.026, 0.024, 0.018, 0.012, 0.002],
            8,
            5,
        )
        brow.path(
            gold,
            [
                pt(0.053, 0.415, 0.764),
                pt(0.16, 0.538, 0.717),
                pt(0.107, 0.718, 0.663),
                pt(0.016, 0.876, 0.63),
            ],
            [0.011, 0.024, 0.014, 0.001],
            8,
            5,
        )
        for j in range(3):
            z = 0.513 + 0.143 * j
            jaw.path(
                ['E0AC6C', 'FFF2BD'],
                [pt(0.367, 0.016, z), pt(0.352, 0.143, z + 0.041)],
                [0.044, 0.003],
                8,
                2,
            )
    jaw.path(
        ['2C7767', '89C299', 'D9F5B0'],
        [
            (0, -0.146, 0.431),
            (0, -0.327, 0.534),
            (0, -0.512, 0.461),
            (0, -0.666, 0.165),
            (0, -0.761, -0.027),
        ],
        [0.076, (0.17, 0.126), (0.128, 0.088), 0.067, 0.002],
        15,
        4,
        flute=0.101,
    )
    silk_ridge(
        mane,
        mint,
        [(0, 0.746, 0.102), (0, 1.096, -0.205), (0, 1.174, -0.869), (0, 1.358, -1.355), (0, 1.521, -1.238)],
        [0.167, (0.213, 0.353), 0.246, 0.109, 0.003],
        14,
        4,
        flute=0.046,
    )
    # A single swept hull. Colour the scalloped belly directly on the surface,
    # and run continuous thin gold seams where the jade and ink meet.
    spine = [
        (-4.167, 1.042, 0.184),
        (-4.189, -0.252, 0.081),
        (-3.46, -0.945, -0.005),
        (-2.14, -0.894, -0.074),
        (-0.282, 0.463, -0.235),
        (1.166, 0.244, -0.44),
        (2.438, -0.757, -0.442),
        (3.761, -0.53, -0.191),
        (4.923, 0.456, 0.124),
    ]
    path = spline([V(v) for v in spine], 12)
    radii = spline([0.569, 0.606, 0.67, 0.579, 0.529, 0.476, 0.413, 0.294, 0.151], 12)
    trunk = Clay('DragonSilk', root, kind='Glaze')
    trim = Clay('GiltBack', root, kind='Brass')
    crest = Clay('WaveCrest', root)
    rows, colors, left, right = [], [], [], []
    for i, (p, w) in enumerate(zip(path, radii)):
        tangent = (path[min(i + 1, 96)] - path[max(0, i - 1)]).normalized()
        down = tangent.cross(V(Z)).normalized()
        side = tangent.cross(down)
        row, clr = [], []
        for j in range(30):
            a = j * TAU / 30
            angle = min(j, 30 - j)
            scallop = sin((i + 0.067 * angle * angle) * pi * 0.245) ** 2
            radius = w * (1 + 0.051 * scallop) if angle <= 5 else w
            row.append(p + (down * cos(a) + side * sin(a)) * radius)
            if angle <= 5:
                clr.append(mix('257B75', '70C69B', 0.149 + 0.56 * scallop + 0.131 * cos(a)))
            else:
                clr.append(mix('1B172B', '3E3E5D', 0.342 - 0.317 * cos(a) + 0.09 * sin(i * 0.456)))
        rows.append(row)
        colors.append(clr)
        left.append(row[5])
        right.append(row[-5])
    trunk.rings(rows, colors)
    for seam in [left, right]:
        trim.path(horn, seam, [w * 0.072 for w in radii], 7, 1)

    # Overlapping enamel plates. Both coordinates are local to a continuous
    # spine frame, not the world axes. This keeps the tips flush through a bend.
    def along(seq, u):
        i = min(int(u), len(seq) - 2)
        return seq[i] + (seq[i + 1] - seq[i]) * (u - i)

    def on_skin(u, angle, raise_by):
        centre = along(path, u)
        axis = (along(path, u + 0.45) - along(path, u - 0.45)).normalized()
        bottom = axis.cross(V(Z)).normalized()
        flank = axis.cross(bottom)
        return centre + (bottom * cos(angle) + flank * sin(angle)) * along(radii, u) * (1 + raise_by)

    for s, tag in sides:
        for tier in range(3):
            x = 13.7 + (tier % 2) * 1.69
            while x < 89:
                arc = 1.302 + tier * 0.513
                h = 3.16 - x * 0.009
                size = 0.307 + 0.034 * sin(x * 0.21)
                ink_tint = mix('353956', '35585F', 0.157 + 0.178 * cos(x * 0.434 + tier))
                rings, pigments = [], []
                for r, rise in [
                    (1.02, -0.037),
                    (0.95, 0.019),
                    (0.827, 0.051),
                    (0.539, 0.058),
                    (0.09, 0.053),
                ]:
                    row, tones = [], []
                    for k in range(12):
                        a = k * TAU / 12
                        # The broad end is toward the head, the tip faces the tail.
                        dx = cos(a) * r
                        delta = -size * r * sin(a) * (1 - 0.32 * max(0, dx))
                        u = x + h * (dx * 0.624 + 0.102 * tier)
                        row.append(on_skin(u, s * arc + delta, rise * 0.78 + max(0, dx) * 0.028))
                        tone = mix('1B1933', ink_tint, min(1, 0.228 + rise * 10.3))
                        if r == 0.95:
                            tone = mix(tone, '759C97', max(0, dx) ** 1.25 * 0.527)
                        if r == 0.827:
                            tone = mix(tone, '5E788B', 0.23 * max(0, dx))
                        tones.append(tone)
                    rings.append(row)
                    pigments.append(tones)
                trunk.rings(rings, pigments)
                x += h
        # Trace a second, fine gold strand right beside the jade seam.
        trim.path(
            ['A96A36', 'ECC875', 'A47038'],
            [on_skin(i, 1.083 * s, 0.049) for i in range(3, 94)],
            [0.014 * radii[i] for i in range(3, 94)],
            5,
            1,
        )
    for j in range(2, 23):
        u = j * 4 + 0.56
        trim.path(
            ['BC804A', 'FBD275', 'C28D43'],
            [on_skin(u - 1.19 * (k / 7) ** 2, k * 0.142, 0.046) for k in range(-7, 8)],
            [0.007 + 0.012 * cos(k * pi / 14) for k in range(-7, 8)],
            6,
            1,
            X,
        )
    # The curled tips turn along the spine, instead of rising straight up on a bend.
    for j, i in enumerate([17, 23, 30, 36, 41, 47, 53, 60, 67, 73, 79, 85, 90]):
        at = path[i]
        tangent = (path[i + 2] - path[i - 2]).normalized()
        up = V(Z).cross(tangent).normalized()
        w = radii[i]
        length = (1.27 - i * 0.0059) * (0.95 if j % 3 == 0 else 1.13)
        height = (0.893 + 0.166 * sin(i * 0.542)) * (w + 0.21)

        def crest_pt(x, y, z=0):
            return at + tangent * x * length + up * (w + y * height) + V((0, 0, z * w))

        curl = [
            (-0.412, -0.279),
            (-0.163, 0.106),
            (0.017, 0.468),
            (0.317, 0.689),
            (0.563, 0.676),
            (0.697, 0.569),
            (0.643, 0.456),
            (0.534, 0.453),
        ]
        r = [0.116, 0.293, 0.289, 0.194, 0.104, 0.061, 0.028, 0.004]
        silk_ridge(
            crest,
            mint,
            [crest_pt(x, y) for x, y in curl],
            [(q * height * 1.19, q * w) for q in r],
            12,
            3,
            flute=0.066,
        )
        crest.path(
            ['4E9188', 'A1CCA7', 'DAEFBC'],
            [
                crest_pt(x, y)
                for x, y in [
                    (-0.076, -0.149),
                    (0.317, 0.071),
                    (0.546, 0.246),
                    (0.681, 0.184),
                    (0.738, 0.013),
                ]
            ],
            [w * 0.156, w * 0.418, w * 0.276, w * 0.147, 0.004],
            10,
            3,
            flute=0.041,
        )
    for s, tag in sides:
        for j in range(2):
            i = 27 if not j else 71
            leg = group(
                ('Fore' if not j else 'Hind') + tag, path[i] + V((0, -0.068, s * radii[i] * 0.751)), root
            )
            if j:
                leg.scale = (0.78, 0.78, 0.78)
            paw = Clay('Claws' + tag + str(j), leg, kind='Glaze')
            nails = Clay('Talons' + tag + str(j), leg, kind='Brass')
            d = 1 if j else -1
            paw.path(
                obsidian,
                [
                    (0, 0, 0),
                    (0.183 * d, -0.106, 0.316 * s),
                    (0.213 * d, -0.557, 0.532 * s),
                    (0.609 * d, -0.73, 0.745 * s),
                    (0.837 * d, -0.628, 0.865 * s),
                ],
                [0.29, 0.323, 0.221, 0.173, 0.183],
                14,
                4,
            )
            paw.oval(obsidian, (0.903 * d, -0.667, 0.908 * s), (0.246, 0.222, 0.33), 15)
            for k in [-1, 0, 1]:
                p = V((d * (0.971 - 0.085 * k * k), -0.669, s * (0.908 + k * 0.219)))
                paw.oval(obsidian, p, (0.187, 0.152, 0.146), 10)
                nails.path(
                    horn,
                    [
                        p + V((0.115 * d, -0.015, 0.001)),
                        p + V((0.318 * d, -0.079, 0.077 * s * k)),
                        p + V((0.409 * d, -0.306, 0.11 * s * k)),
                    ],
                    [0.079, 0.113, 0.003],
                    10,
                    3,
                )
            nails.path(
                gold,
                [
                    (0.082 * d, 0.111, 0.598 * s),
                    (-0.048 * d, 0.048, 0.576 * s),
                    (0.102 * d, -0.121, 0.617 * s),
                    (0.356 * d, -0.159, 0.667 * s),
                    (0.416 * d, -0.345, 0.721 * s),
                    (0.342 * d, -0.529, 0.785 * s),
                ],
                [0.008, 0.042, 0.045, 0.052, 0.031, 0.002],
                8,
                4,
            )
        for i in [46, 82]:
            size = radii[i] * 1.35
            for j in range(-2, 3):
                v = path[i + 2 * j]
                n = i + 2 * j
                offset = 0.203 - 0.023 * j * j
                normal = V(Z).cross(path[n + 1] - path[n - 1]).normalized()
                trim.oval(
                    gold,
                    v + (normal * offset + V((0, 0, s * sqrt(1 - offset**2)))) * (radii[n] * 1.084),
                    size * 0.092,
                    9,
                )
            trim.path(
                gold,
                [on_skin(i + j, s * (1.28 + 0.165 * cos(j * 0.447)), 0.082) for j in range(-5, 6)],
                [0.004 + size * 0.028 * sin(pi * j / 10) for j in range(11)],
                6,
                1,
            )
    flame = group('TailFlame', path[-1], root)
    end = Clay('BrushTip', flame)
    end.hoop(gold, ZERO, 0.189, 0.049, 17, 6, (0, 0, -0.957))
    for j in [1, 0, -1]:
        silk_ridge(
            end,
            mint,
            [
                (0, 0, 0),
                (0.36, 0.407 + 0.196 * j, 0.093 * j),
                (0.839, 0.549 + 0.317 * j, 0.186 * j),
                (1.277, 0.756 + 0.417 * j, 0.168 * j),
                (1.223, 0.916 + 0.362 * j, 0.165 * j),
            ],
            [0.096, (0.262, 0.284), (0.244, 0.204), 0.106, 0.002],
            14,
            4,
            flute=0.047,
        )


def phoenix():
    root = group('Xiyu', (0, -2.263, 0))
    scarlet = ['FFF0C8', 'FFC382', 'FC7851', 'DD3428', 'FF6036']
    plumage = ['B96036', 'EB925D', 'FFE1A9', 'FFFAE4']
    pearl = ['E7B378', 'FFE5B9', 'FFF5E1']
    body = Clay('Breast', root, kind='Glaze')
    jewel = Clay('Gorget', root, kind='Brass')
    body.skin(
        plumage,
        [
            (-1.049, 0.213, 0.24),
            (-0.662, 0.579, 0.447),
            (-0.237, 0.79, 0.741),
            (0.477, 0.716, 0.745),
            (0.714, 0.484, 0.514),
            (0.951, 0.366, 0.336),
            (1.571, 0.256, 0.324, 0.173),
            (1.919, 0.349, 0.4, 0.256),
        ],
        20,
        steps=2,
    )
    for j in range(5):
        s = j - 2
        body.path(
            pearl,
            [
                (0.197 * s, 0.319, 0.578 - abs(s) * 0.075),
                (0.314 * s, -0.174, 0.657 - abs(s) * 0.101),
                (0.349 * s, -0.484, 0.594 - abs(s) * 0.065),
                (0.428 * s, -1.14 + 0.214 * abs(s), 0.469 - abs(s) * 0.058),
            ],
            [0.097, (0.289, 0.235), (0.254, 0.138), 0.005],
            14,
            3,
            flute=0.044,
        )
        body.path(
            pearl,
            [
                (0.103 * s, 1.659, 0.412),
                (0.137 * s, 1.081, 0.485 - abs(s) * 0.063),
                (0.241 * s, 0.826, 0.551 - abs(s) * 0.054),
                (0.389 * s, 0.454 + 0.061 * abs(s), 0.637 - abs(s) * 0.093),
            ],
            [0.048, (0.166, 0.091), (0.151, 0.102), 0.002],
            12,
            3,
            flute=0.036,
        )
    for s, tag in sides:
        for dy in [0, 0.254]:
            jewel.path(
                horn,
                [
                    (0, -0.017 + dy, 0.911),
                    (0.174 * s, 0.117 + dy, 0.882),
                    (0.507 * s, 0.279 + dy, 0.703),
                    (0.612 * s, 0.501 + dy, 0.501),
                ],
                [0.061, 0.036, 0.053, 0.046],
                9,
                3,
            )
        for i in range(1, 3):
            jewel.oval(gold, (s * 0.184 * i, 0.183 + i * 0.11, 0.926 - 0.061 * i), 0.069, 9)
        body.oval(pearl, (s * 0.443, -0.737, 0.356), (0.289, 0.481, 0.308), 17)
        jewel.path(
            horn,
            [(s * 0.436, -0.927, 0.363), (s * 0.431, -1.208, 0.51), (s * 0.489, -1.361, 0.619)],
            [0.139, 0.107, 0.134],
            12,
            3,
        )
        for j in [-1, 0, 1]:
            jewel.path(
                horn,
                [
                    (s * 0.476, -1.311, 0.524),
                    (s * 0.487 + j * 0.122, -1.411, 0.764),
                    (0.497 * s + j * 0.144, -1.707 + 0.069 * abs(j), 0.706),
                ],
                [0.076, 0.102, 0.006],
                10,
                3,
            )
        # The mantle falls in two tiers. Each barb has a raised shaft that catches
        # the rim light separately as the wings close behind the neck.
        for k in range(3):
            base = (0.055 + 0.096 * k) * s
            tip = (0.119 + 0.153 * k) * s
            body.path(
                ['E8A55D', 'FFF6DA', 'FFE6A1', 'FAAF54'],
                [
                    (base, 1.565, 0.415 - 0.027 * k),
                    (base * 1.29, 1.271, 0.517 - 0.042 * k),
                    (tip * 0.86, 1.069 + 0.053 * k, 0.583 - 0.066 * k),
                    (tip, 0.837 + 0.093 * k, 0.663 - 0.106 * k),
                ],
                [0.04, (0.108, 0.067), (0.131, 0.063), 0.003],
                13,
                4,
                flute=0.057,
            )
            jewel.path(
                horn,
                [
                    (base * 1.3, 1.35, 0.567 - 0.042 * k),
                    (tip * 0.85, 1.116 + 0.057 * k, 0.634 - 0.066 * k),
                    (tip, 0.846 + 0.093 * k, 0.667 - 0.106 * k),
                ],
                [0.002, 0.014, 0.002],
                6,
                4,
            )
    jewel.chip(horn, (0, 0.188, 0.929), (0.135, 0.18, 0.088), n=12)
    jewel.chip(['B8221C', 'F54A22', 'FFC45E'], (0, 0.19, 0.952), (0.097, 0.139, 0.099), n=12)
    jewel.oval('FFFFCF', (-0.025, 0.236, 1.005), 0.021, 9)
    head = group('Crown', (0, 1.761, 0.341), root)
    head.rotation_euler.z = 0.579
    face = Clay('IvoryPlume', head, kind='Glaze')
    face.oval(pearl, (0, 0.212, 0.116), (0.427, 0.484, 0.526), 36)
    eyes = Clay('DawnEyes', head, kind='Jewel')
    beak = Clay('Beak', head, kind='Brass')
    beak.path(
        horn,
        [(0, 0.212, 0.472), (0, 0.253, 0.724), (0, 0.256, 0.889), (0, 0.114, 1.004)],
        [(0.208, 0.162), (0.132, 0.129), (0.079, 0.076), 0.006],
        20,
        5,
        Y,
    )
    beak.path(
        ['893519', 'ED8827', 'FAA439'],
        [(0, 0.091, 0.499), (0, 0.095, 0.698), (0, 0.122, 0.932)],
        [(0.177, 0.105), (0.111, 0.072), 0.005],
        14,
        4,
        Y,
    )
    face.path(
        ['F8A037', 'D52C19', 'F8642A', 'D52C19', 'F8A037'],
        [
            (-0.16, 0.615, 0.471),
            (-0.084, 0.538, 0.538),
            (0, 0.514, 0.561),
            (0.088, 0.539, 0.538),
            (0.156, 0.615, 0.469),
        ],
        [0.004, 0.031, 0.041, 0.031, 0.004],
        12,
        5,
    )
    beak.path(
        horn, [(0, 0.467, 0.574), (0, 0.608, 0.493), (0, 0.751, 0.348)], [0.001, (0.073, 0.06), 0.001], 14, 5
    )
    face.path(
        ['DF381A', 'FF6126', 'FFDC6B'],
        [(0, 0.494, 0.602), (0, 0.606, 0.522), (0, 0.721, 0.414)],
        [0.002, (0.047, 0.053), 0.001],
        14,
        5,
    )
    for s, tag in sides:

        def pt(x, y, z):
            return (s * x, y, z)

        beak.oval('82351D', pt(0.117, 0.32, 0.66), (0.01, 0.012, 0.044), 14, (0, -0.37 * s, -0.39 * s))
        for k in range(2):
            face.path(
                pearl,
                [
                    (s * 0.244, 0.318, 0.361),
                    (0.397 * s, 0.192, 0.063),
                    (0.468 * s, -0.054 - 0.172 * k, -0.321),
                    (0.472 * s, -0.311 - 0.237 * k, -0.644),
                ],
                [0.076, (0.147, 0.166), (0.109, 0.136), 0.004],
                12,
                3,
            )
        # Almond-shaped sockets on the rounded cheek. The two irises look
        # slightly inward, so the gaze meets the line of summoned stones.
        eye_angle = (0, s * 0.688, s * 0.239)
        frame = Euler(eye_angle).to_matrix()

        def eye(x, y, z):
            return V(pt(0.28, 0.257, 0.49)) + frame @ V(pt(x, y, z))

        face.oval(['D05128', '722021', '2F1022'], eye(0, 0, 0), (0.187, 0.127, 0.067), 28, eye_angle)
        eyes.oval(['FFD285', 'FFF7D6'], eye(0, -0.007, 0.019), (0.173, 0.109, 0.065), 26, eye_angle)
        eyes.oval('57152A', eye(-0.029, -0.002, 0.056), (0.104, 0.118, 0.047), 24, eye_angle)
        eyes.oval(
            ['FFDD71', 'FC761F', 'A41D20', '35132A'],
            eye(-0.029, -0.006, 0.067),
            (0.088, 0.106, 0.047),
            24,
            eye_angle,
        )
        eyes.oval('1C0F24', eye(-0.033, 0.011, 0.091), (0.059, 0.083, 0.03), 21, eye_angle)
        eyes.oval('FFFFE3', eye(-0.055, 0.055, 0.117), 0.023, 12)
        eyes.oval('FFE29C', eye(0.017, -0.035, 0.116), 0.011, 9)
        for j in range(4):
            a = pi * (1.263 + j * 0.151)
            eyes.oval('FFDA66', eye(-0.029 + 0.069 * cos(a), -0.001 + 0.082 * sin(a), 0.096), 0.008, 7)
        face.path(
            ['3F1924', '381126', '681526', 'CB3816'],
            [
                eye(-0.192, 0.018, 0.002),
                eye(-0.097, 0.107, 0.054),
                eye(0.018, 0.122, 0.061),
                eye(0.151, 0.071, 0.047),
                eye(0.284, 0.106, -0.029),
                eye(0.369, 0.205, -0.122),
            ],
            [0.003, 0.022, 0.034, 0.028, 0.021, 0.001],
            10,
            4,
        )
        face.path(
            ['E77023', 'D7381E', 'FFB239'],
            [
                eye(-0.153, 0.096, 0),
                eye(-0.055, 0.153, 0.036),
                eye(0.149, 0.143, -0.007),
                eye(0.267, 0.196, -0.112),
                eye(0.328, 0.257, -0.212),
            ],
            [0.001, 0.027, 0.039, 0.018, 0.001],
            10,
            4,
        )
        face.path(
            ['D33B28', 'FF822C', 'FFCA59'],
            [
                eye(-0.066, -0.116, -0.004),
                eye(0.085, -0.098, 0.03),
                eye(0.224, 0.003, -0.051),
                eye(0.326, 0.029, -0.157),
            ],
            [0.001, 0.015, 0.021, 0.002],
            8,
            4,
        )
        for j in range(3):
            beak.oval(
                horn, eye(0.042 + j * 0.049, -0.164 + 0.031 * j, -0.022 - j * 0.016), 0.016 - j * 0.002, 9
            )
        # Curled vermilion ear coverts and thin trailing filaments
        for k in range(3):
            dy = 0.158 * k
            face.path(
                ['FFF7CB', 'FFD180', 'F76430', 'DD2A19', 'FF9436'],
                [
                    pt(0.379, 0.206, 0.173),
                    pt(0.472, 0.284 - dy * 0.7, 0.047),
                    pt(0.564, 0.361 - dy * 1.18, -0.22),
                    pt(0.6, 0.584 - dy * 1.48, -0.403 - 0.14 * k),
                ],
                [0.031, (0.102, 0.085), (0.101, 0.041), 0.002],
                13,
                5,
                normal=X,
                flute=0.05,
            )
            beak.path(
                horn,
                [
                    pt(0.401, 0.193, 0.238),
                    pt(0.542, 0.272 - dy * 0.672, 0.062),
                    pt(0.597, 0.37 - dy * 1.18, -0.212),
                    pt(0.606, 0.584 - dy * 1.48, -0.404 - 0.14 * k),
                ],
                [0.002, 0.017, 0.011, 0.001],
                7,
                4,
                normal=X,
            )
        face.path(
            ['FFC36A', 'F24526', 'FF8F29', 'FFE493'],
            [
                pt(0.431, 0.047, 0.058),
                pt(0.545, -0.143, -0.268),
                pt(0.61, -0.511, -0.551),
                pt(0.689, -0.624, -0.81),
                pt(0.796, -0.55, -0.962),
            ],
            [0.023, 0.036, 0.018, 0.014, 0.001],
            9,
            5,
        )
    crest = Clay('CoralComb', head)
    for j in range(5):
        k = j - 2
        crest.path(
            ['FFD095', 'FC6637', 'D83521', 'FF7247'],
            [
                (k * 0.071, 0.362 - k * 0.072, -0.113),
                (0.129 * k, 0.423 + 0.217 * k, -0.54),
                (0.177 * k, 0.471 + k * 0.301, -0.941),
                (0.233 * k, 0.607 + 0.347 * k, -1.407 + 0.071 * k * k),
                (0.201 * k, 0.893 + 0.353 * k, -1.451 + 0.101 * k * k),
            ],
            [0.138, (0.257, 0.222), (0.306, 0.173), (0.151, 0.11), 0.006],
            13,
            4,
            normal=X,
            flute=0.038,
        )
    for k in range(-1, 2):
        x = k * 0.26
        stem = [
            (0.19 * x, 0.578, 0.105),
            (0.61 * x, 0.773, -0.112),
            (x, 0.99 - 0.09 * abs(k), -0.349),
            (1.33 * x, 1.244 - 0.133 * abs(k), -0.728),
            (1.55 * x, 1.371 - 0.143 * abs(k), -0.945),
        ]
        beak.path(horn, stem, [0.041, 0.028, 0.017, 0.011, 0.003], 9, 5)
        beak.path(horn, [stem[-3], stem[-2], stem[-1]], [0.001, (0.081, 0.059), 0.001], 12, 5, normal=Y)
        crest.path(
            ['C72321', 'F9421C', 'FFCA47'],
            [V(p) + V((0, 0.03, 0.028)) for p in stem[-3:]],
            [0.001, (0.055, 0.039), 0.001],
            12,
            5,
            normal=Y,
        )

    for s, tag in sides:
        shoulder = group('Shoulder' + tag, (s * 0.463, 0.433, 0.001), root)
        elbow = group('Elbow' + tag, (s * 1.134, 0.534, -0.193), shoulder)
        wrist = group('Wrist' + tag, (s * 0.637, 0.247, -0.086), elbow)
        # Carve the flight feathers from long to short, then the two rows of coverts.
        for layer in range(3):
            base = [wrist, elbow, shoulder][layer]
            origin = [(1.771, 0.781, -0.279), (1.134, 0.534, -0.193), (0, 0, 0)][layer]
            wing = Clay('Feathers' + tag + str(layer), base, kind='Glaze')
            edge = Clay('LeadingEdge' + tag + str(layer), base, kind='Brass')
            count = [9, 7, 5][layer]
            reach = [4.541, 2.946, 1.818][layer]
            for j in range(count):
                f = j / (count - 1)
                ang = 1.028 - f * 2.18
                x = reach * (0.439 + 0.587 * cos(ang)) * (1 - 0.253 * f * f)
                y = reach * (0.098 + 0.464 * sin(ang)) - 0.123 * layer
                if j == 0:
                    x += reach * 0.063

                def point(a, b, z):
                    return (s * (a - origin[0]), b - origin[1], z - origin[2] + layer * 0.238)

                start = point(0.387 * reach, 0.61 - 0.12 * layer, -0.4 - f * 0.22)
                mid = point(x * 0.81, y * 0.531 + 0.055, -0.293 - f * 0.442)
                curve = point(x * 0.978, y * 0.871, -0.384 - f * 0.479)
                end = point(x, y + 0.231 + 0.434 * (1 - f), -0.466 - f * 0.619)
                w = [0.442, 0.367, 0.279][layer] * (1 - 0.416 * f)
                wing.path(
                    plumage if not layer else pearl,
                    [start, mid, curve, end],
                    [(0.311, 0.115), (w, 0.179), (w * 0.578, 0.123), 0.005],
                    14,
                    4,
                    flute=0.031,
                )
                if layer < 2:
                    # Rachis on the upper side of each flight feather.
                    wing.path(
                        ['CB8248', 'F1AF61', 'F7D598', 'FFEBBE'],
                        [
                            V(start) + V((0, 0, 0.108)),
                            V(mid) + V((0, 0, 0.178)),
                            V(curve) + V((0, 0, 0.121)),
                            V(end),
                        ],
                        [0.006, 0.024 if layer == 0 else 0.016, 0.013, 0.001],
                        7,
                        5,
                    )
                    for m in range(3):
                        t = 0.13 + 0.223 * m
                        pt = V(mid).lerp(V(curve), t) + V((0, 0.024 * sin(t * pi), 0.183 - 0.051 * t))
                        wing.path(
                            ['DE9155', 'FFDE96'],
                            [
                                pt,
                                pt + V((s * w * 0.187, 0.067, 0.014)),
                                pt + V((s * w * 0.254, 0.152, -0.003)),
                            ],
                            [0.003, 0.016, 0.001],
                            6,
                            3,
                        )
                if layer == 0:
                    edge.path(
                        horn,
                        [V(mid) + V((0, -w * 0.87, 0.02)), V(curve) + V((0, -w * 0.5, 0.013)), end],
                        [0.028, 0.021, 0.004],
                        7,
                        3,
                    )
        large = Clay('ShoulderFeather' + tag, shoulder, kind='Glaze')
        rim = Clay('WingCuff' + tag, shoulder, kind='Brass')
        large.path(
            pearl,
            [
                (0.027 * s, 0.073, 0.147),
                (0.583 * s, 0.196, 0.415),
                (1.007 * s, 0.573, 0.487),
                (1.591 * s, 0.83, 0.433),
                (1.991 * s, 1.181, 0.291),
            ],
            [0.196, (0.405, 0.204), (0.445, 0.185), (0.301, 0.141), 0.006],
            15,
            4,
        )
        rim.path(
            horn,
            [
                (0.028 * s, 0.273, 0.361),
                (0.488 * s, 0.516, 0.498),
                (0.948 * s, 0.952, 0.593),
                (1.329 * s, 1.025, 0.586),
                (1.487 * s, 0.837, 0.593),
                (1.38 * s, 0.726, 0.629),
                (1.297 * s, 0.848, 0.634),
            ],
            [0.056, 0.049, 0.047, 0.05, 0.043, 0.036, 0.005],
            8,
            3,
        )
        for k in range(4):
            rim.oval(gold, ((0.687 + k * 0.165) * s, 0.396 + 0.097 * k, 0.617 + 0.011 * sin(k)), 0.068, 10)
    for j in range(-2, 3):
        s = 1 if j >= 0 else -1
        k = abs(j)
        mount = group('Train' + str(j + 2), (j * 0.248, -0.634, -0.212 + 0.086 * (2 - k)), root)
        plume = Clay('SilkTrain' + str(j + 2), mount, kind='Glaze')
        edge = Clay('TailGold' + str(j + 2), mount, kind='Brass')
        if k == 2:
            p = [
                (0, 0, 0),
                (0.712, -0.839, -0.354),
                (1.639, -1.226, -0.511),
                (2.579, -1.539, -0.349),
                (3.004, -1.409, -0.213),
                (3.136, -1.069, -0.136),
                (2.988, -0.86, -0.101),
            ]
        elif k == 1:
            p = [
                (0, 0, 0),
                (0.45, -1.271, -0.195),
                (1.07, -1.874, -0.358),
                (1.887, -2.577, -0.193),
                (2.002, -3.106, -0.071),
                (1.819, -3.392, -0.061),
                (1.624, -3.289, -0.009),
            ]
        else:
            p = [
                (0, 0, 0),
                (0.026, -1.571, -0.012),
                (0.011, -2.294, 0.064),
                (-0.06, -3.062, 0.1),
                (-0.173, -3.61, 0.087),
                (0.154, -4.03, 0.209),
                (0.406, -3.896, 0.256),
            ]
        p = [V((s * x, y, z)) for x, y, z in p]
        widths = [0.217, 0.361, 0.544, 0.636, 0.468, 0.194, 0.008]
        plume.path(scarlet, p, [(w, w * 0.449) for w in widths], 22, 5, flute=0.047)
        plume.path(
            ['F19258', 'FFD58B', 'F9A967', 'FFDB77'],
            [v + V((0, 0, w * 0.46)) for v, w in zip(p, widths)],
            [0.004 + 0.038 * (w / 0.489) for w in widths],
            8,
            5,
        )
        edge.path(
            horn,
            [
                v + V((s * (0.008 if i < 2 else 0.234) * w, 0, w * 0.458))
                for i, (v, w) in enumerate(zip(p, widths))
            ],
            [0.023, 0.033, 0.04, 0.038, 0.03, 0.019, 0.002],
            8,
            4,
        )
        for i in range(4):
            o = p[2].lerp(p[3], 0.26 + 0.241 * i)
            edge.oval(gold, o + V((-0.145 * s, 0.042, 0.313)), 0.072, 10)


dragon()
phoenix()
save('守护灵', 'guardians', (0, 1.08, 0), 21)
