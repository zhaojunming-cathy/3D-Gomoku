"""10 云屿. The playable centre is flat; the stream, cataract and roots are separate."""

import os, sys, random

sys.path.insert(0, os.path.dirname(__file__))
from clay import *

begin()
rng = random.Random(235)
R = rng.uniform


def angle(a, r, y=0):
    return V((r * cos(a), y, r * sin(a)))


paletteRock = ['2C4952', '355A60', '547977', '899B80', 'B2B891']
greens = ['375644', '6C8E46', '97AD45', 'B7BE68']
wood = ['3B2926', '805433', '75432B', 'AD7440']
isle = group('CloudIslet')
ground = Clay('Meadow', isle, kind='Leaf')
rock = Clay('Cliffs', isle, kind='Leaf', smooth=False)
moss = Clay('Lichen', isle, kind='Leaf')
brass = Clay('CloudStone', isle, kind='Brass')
root = Clay('Roots', isle)


# Irregular strata taper down from a mossy lip, with larger facets near the base.
def weathered(v, c, a, t):
    w = sin(3 * a + t * 2) * 0.061 + cos(7 * a - t) * 0.056 + sin(a * 13 + 0.21) * 0.028
    v.x *= 1 + w
    v.z *= 1 + w
    return v, c * (0.993 + w * 1.53)


rock.skin(
    paletteRock,
    [
        (-12.38, 0.12, 0.14),
        (-10.37, 3.76, 4.17),
        (-7.92, 7.477, 7.184),
        (-4.661, 10.86, 11.126),
        (-1.733, 12.49, 12.412),
        (-0.22, 12.494, 12.621),
    ],
    33,
    shape=weathered,
)


def turf(v, c, a, t):
    w = 1 + 0.022 * sin(a * 7 + 0.144) + 0.021 * cos(a * 13.1)
    v.x *= w
    v.z *= w
    return v, c * (1 + 0.095 * sin(a * 19 + 0.71) + 0.036 * cos(a * 27))


ground.skin(
    ['536D42', '7C9A43', '9EBA5C', '92AA51'],
    [
        (-1.494, 12.09, 12.02),
        (-0.719, 13.219, 13.29),
        (-0.102, 13.671, 13.641),
        (0, 13.476, 13.342),
        (0.003, 12.762, 12.668),
        (0.003, 10.109, 10.118),
        (0.003, 7, 7),
    ],
    83,
    shape=turf,
)
for i in range(27):
    a = i * TAU / 27
    h = R(3.127, 7.32)
    width = R(1.64, 2.619)
    v = angle(a, 11.728, -0.31)
    top = -0.161 if 0.21 < a < 1.31 else R(0.032, 0.719)
    # Keep the little clearing at the indigo bowl low enough for the chipmunk.
    if 2.39 < a < 2.775:
        top = -0.234
    rock.skin(
        paletteRock,
        [
            (-h, 0.117, 0.113, -2.722),
            (-h * 0.643, width * 0.694, 1.27, -1.401),
            (-h * 0.272, width, 1.98, -0.002),
            (-0.499, width, 2.05),
            (-0.103, width * 0.916, 1.79),
            (top, width * 0.43, 0.883),
        ],
        9,
        v,
        (0, pi * 0.5 - a, 0),
        shape=weathered,
    )
    if not 0.164 < a < 1.37:
        for j in range(3):
            size = R(0.46, 0.92)
            p = angle(a + 0.092 * (j - 1), R(12.184, 13.223), top - 0.159)
            rot = (0, R(0, 6), R(-0.31, 0.31))
            if (p.x + 10.961) ** 2 + (p.z - 6.891) ** 2 > 2.23:
                moss.oval(greens, p, (size, 0.299 * size + 0.114, size * 0.832), 9, rot)
    if i % 3 == 1 and not 0.143 < a < 1.27:
        base = angle(a, 11.222, -h * 0.44)

        def vine(x, y, z):
            return base + angle(a, z, y) + angle(a + pi / 2, x)

        root.path(
            wood,
            [
                vine(0, 0, 0),
                vine(-0.712, -0.346, 1.578),
                vine(-0.613, -1.061, 1.98),
                vine(0.383, -1.947, 1.601),
                vine(0.11, -3.763, 0.774),
                vine(0.626, -4.53, 0.334),
            ],
            [0.747, 0.523, 0.446, 0.28, 0.128, 0.007],
            11,
            4,
            flute=0.047,
        )
        for s in [-1, 1]:
            root.path(
                wood,
                [
                    vine(-0.51, -1.144, 1.881),
                    vine(s * 0.736, -1.641, 2.129),
                    vine(s * 0.972, -2.336, 2.071),
                    vine(s * 1.267, -2.901, 1.834),
                    vine(s * 1.27, -3.511, 1.713),
                ],
                [0.221, 0.179, 0.133, 0.066, 0.004],
                8,
                3,
            )
            for j in [0, 1]:
                moss.oval(
                    greens,
                    vine(s * (1.146 + j * 0.229), -2.489 - 0.156 * j, 2.104),
                    (0.149, 0.396, 0.109),
                    8,
                    (-0.132, 0, s * (j - 0.43) * 1.21),
                )

# Water runs outside the 17 x 17 clear square, emerging between the stones.
stream = [
    (11.96, 0.066, 3.796),
    (11.348, 0.073, 5.628),
    (10.673, 0.092, 6.739),
    (9.663, 0.119, 8.541),
    (8.639, 0.121, 9.473),
    (7.559, 0.145, 10.338),
    (7.115, 0.147, 11.625),
    (6.824, 0.142, 12.627),
    (6.774, -0.296, 13.416),
    (6.702, -2.32, 13.905),
    (6.624, -5.406, 14.316),
    (6.49, -8.493, 14.828),
]
river = Clay('Cascade', isle, kind='Glaze')
foam = Clay('Spray', isle, kind='Glaze')
widths = [0.042, 0.683, 0.964, 1.161, 1.064, 0.941, 0.941, 0.897, 0.891, 0.841, 0.722, 0.593]
centers = spline([V(p) for p in stream], 4)
width = spline(widths, 4)
rows, colors = [], []
for i, (o, w) in enumerate(zip(centers, width)):
    f = i / (len(centers) - 1)
    tangent = (centers[min(len(centers) - 1, i + 1)] - centers[max(0, i - 1)]).normalized()
    across = V((tangent.z, 0, -tangent.x)).normalized()
    if i >= 30:
        across = V((1, 0, 0))
    across = (across - tangent * across.dot(tangent)).normalized()
    n = tangent.cross(across)
    row, clr = [], []
    for j in range(18):
        a = j * TAU / 18
        p = o + across * w * cos(a) + n * (0.107 + 0.013 * sin(i * 1.37 + 9 * a)) * sin(a)
        row.append(p)
        c = palette(['338885', '53AEAC', '6BD3C3', 'C8FFF4'], max(f * 0.93, abs(cos(a)) ** 8))
        clr.append(c * (0.916 + 0.124 * sin(a * 8 + 0.656 * i)))
    rows.append(row)
    colors.append(clr)
    if 1 < i < 28 and i % 2 == 0:
        for d in (-1, 1):
            p = o + across * (w * R(1.191, 1.41)) * d
            size = R(0.219, 0.682)
            if max(abs(p.x), abs(p.z)) > 8.32:
                rock.oval(paletteRock, p, (size, 0.538 * size, size * 0.941), 8, (0, R(0, 6), 0.118))
                if rng.random() < 0.4:
                    moss.oval(greens, p + V((0.012, 0.243, 0)), (size * 0.827, 0.153, size * 0.761), 8)
river.rings(rows, colors)
for j in range(18):
    p = centers[-1] + V((R(-0.681, 0.61), R(-0.416, 0.684), R(-0.2, 0.266)))
    foam.oval(['74B4B2', 'C1F7F0', 'F7FFF8'], p, R(0.182, 0.437), 8)
# Weather-worn crest carved into the frontmost stone.
rock.skin(
    paletteRock,
    [
        (-6.861, 0.026, 0.036, -1.976),
        (-3.332, 1.647, 1.288, -0.601),
        (-1.218, 2.257, 1.467),
        (-0.184, 2.153, 1.392),
        (0.457, 1.14, 0.866),
    ],
    9,
    (1.36, 0, 12.13),
    (0, 0.092, -0.109),
)
brass.path(
    gold,
    [(-0.028, -1.745, 13.553), (0.791, -0.857, 13.649), (1.726, -0.506, 13.64), (2.75, -0.658, 13.359)],
    [0.009, 0.071, 0.053, 0.006],
    8,
    4,
)
for j in range(5):
    brass.oval(
        gold,
        (0.518 + j * 0.429, -1.516 + 0.171 * j - 0.037 * (j - 2) ** 2, 13.651 - 0.037 * (j - 2) ** 2),
        0.124,
        8,
    )
for j in range(3):
    p = group('Shard' + str(j), (17 + j * 2, -2, 0))
    debris = Clay('Crystal' + str(j), p, kind='Leaf', smooth=False)
    debris.skin(
        paletteRock,
        [
            (-1.317, 0.021, 0.02, -0.309),
            (-0.391, 0.537, 0.621, -0.182),
            (0.079, 0.754, 0.677),
            (0.438, 0.721, 0.58),
            (0.721, 0.338, 0.389),
        ],
        7,
        rot=(0, 0, -0.197 * j),
        shape=weathered,
    )
    if j == 2:
        debris.oval(greens, (0.179, 0.627, 0), (0.553, 0.182, 0.455), 8)
save('云屿', 'island', (0, -3.79, 0), 38)
