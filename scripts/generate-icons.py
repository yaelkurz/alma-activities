"""Render the site's existing sprout mark as app icons using only Python's stdlib."""
import math
from pathlib import Path
import struct
import zlib

DESTINATION = Path(__file__).resolve().parent.parent / 'icons'
BACKGROUND = (40, 84, 72)
FOREGROUND = (245, 237, 207)


def curve(start, first, second, end):
    points = []
    for step in range(33):
        t = step / 32
        points.append(tuple((1 - t) ** 3 * start[axis] + 3 * (1 - t) ** 2 * t * first[axis]
                            + 3 * (1 - t) * t ** 2 * second[axis] + t ** 3 * end[axis]
                            for axis in (0, 1)))
    return list(zip(points, points[1:]))


SEGMENTS = [((32, 47), (32, 25))]
for controls in [((32, 35), (13, 36), (16, 14), (16, 14)),
                 ((16, 14), (16, 14), (37, 12), (32, 35)),
                 ((32, 29), (47, 30), (49, 14), (49, 14)),
                 ((49, 14), (49, 14), (31, 12), (32, 29))]:
    SEGMENTS.extend(curve(*controls))


def chunk(kind, data):
    return struct.pack('!I', len(data)) + kind + data + struct.pack('!I', zlib.crc32(kind + data) & 0xffffffff)


def render(name, size, mark_scale=1):
    samples = 3
    width = size * samples
    mask = bytearray(width * width)
    scale = width / 64 * mark_scale
    radius = 2 * scale

    def coordinate(value):
        return (value - 32) * scale + width / 2

    for start, end in SEGMENTS:
        x1, y1 = map(coordinate, start)
        x2, y2 = map(coordinate, end)
        dx, dy = x2 - x1, y2 - y1
        length = dx * dx + dy * dy
        for y in range(max(0, math.floor(min(y1, y2) - radius)), min(width, math.ceil(max(y1, y2) + radius))):
            for x in range(max(0, math.floor(min(x1, x2) - radius)), min(width, math.ceil(max(x1, x2) + radius))):
                t = max(0, min(1, ((x + .5 - x1) * dx + (y + .5 - y1) * dy) / length)) if length else 0
                if (x + .5 - x1 - t * dx) ** 2 + (y + .5 - y1 - t * dy) ** 2 <= radius * radius:
                    mask[y * width + x] = 1
    pixels = bytearray()
    for y in range(size):
        pixels.append(0)
        for x in range(size):
            coverage = sum(mask[(y * samples + sy) * width + x * samples + sx]
                           for sy in range(samples) for sx in range(samples)) / samples ** 2
            pixels.extend(round(bg + (fg - bg) * coverage) for bg, fg in zip(BACKGROUND, FOREGROUND))
    header = struct.pack('!2I5B', size, size, 8, 2, 0, 0, 0)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) + chunk(b'IDAT', zlib.compress(bytes(pixels))) + chunk(b'IEND', b'')
    (DESTINATION / name).write_bytes(png)


if __name__ == '__main__':
    DESTINATION.mkdir(exist_ok=True)
    render('icon-192.png', 192)
    render('icon-512.png', 512)
    render('icon-maskable-512.png', 512, .85)
    render('apple-touch-icon.png', 180)
    print('Generated four app icons in icons/.')
