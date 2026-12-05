"""Generador determinista de activos graficos binarios de RateCents (v2.0 — Identidad ¢ ·).

Usa unicamente biblioteca estandar de Python (struct + zlib) para producir PNG indexados
ultra-ligeros sin metadatos EXIF y favicon.ico dentro de los presupuestos estrictos:
  - assets/brand/favicon.ico          (32x32,   <= 4 KB)
  - assets/brand/apple-touch-icon.png (180x180, <= 12 KB, 0 EXIF)
  - assets/brand/og-default.png       (1200x630, <= 65 KB, 0 EXIF)
"""

from __future__ import annotations

import math
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BRAND_DIR = ROOT / "assets" / "brand"

# Paleta oficial RateCents v2.0 (indice -> R, G, B)
PALETTE = [
    (11, 15, 20),    # 0: #0B0F14 Obsidian Canvas
    (16, 24, 32),    # 1: #101820 Surface Deep
    (226, 232, 240), # 2: #E2E8F0 Metallic Silver (¢)
    (52, 211, 153),  # 3: #34D399 Emerald Cent
    (16, 185, 129),  # 4: #10B981 Emerald Ring
    (36, 52, 71),    # 5: #243447 Structural Border
    (159, 176, 195), # 6: #9FB0C3 Muted Silver
    (110, 231, 183), # 7: #6EE7B7 Emerald Bright
]


def _png_chunk(chunk_type: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(chunk_type + data) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + chunk_type + data + struct.pack(">I", crc)


def encode_indexed_png(width: int, height: int, pixels: bytearray) -> bytes:
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 3, 0, 0, 0)
    plte = b"".join(bytes(rgb) for rgb in PALETTE)
    rows = bytearray()
    for y in range(height):
        rows.append(0)
        start = y * width
        rows.extend(pixels[start : start + width])
    idat = zlib.compress(bytes(rows), level=9)
    return (
        b"\x89PNG\r\n\x1a\n"
        + _png_chunk(b"IHDR", ihdr)
        + _png_chunk(b"PLTE", plte)
        + _png_chunk(b"IDAT", idat)
        + _png_chunk(b"IEND", b"")
    )


def _draw_isotipo(buf: bytearray, w: int, h: int, cx: float, cy: float, size: float, bg_idx: int = 0) -> None:
    half = size / 2.0
    radius = size * 0.24
    border_thick = max(1.4, size * 0.052)
    ring_r = size * 0.325
    ring_thick = max(1.1, size * 0.044)
    c_r = size * 0.145
    c_thick = max(1.5, size * 0.074)
    bar_half_w = max(1.0, size * 0.036)
    bar_half_h = size * 0.26
    dot_x = cx + size * 0.205
    dot_y = cy
    dot_r = max(1.2, size * 0.056)

    x0 = max(0, int(cx - half))
    x1 = min(w, int(cx + half) + 1)
    y0 = max(0, int(cy - half))
    y1 = min(h, int(cy + half) + 1)

    for y in range(y0, y1):
        dy = y - cy
        for x in range(x0, x1):
            dx = x - cx
            rx = max(abs(dx) - (half - radius), 0.0)
            ry = max(abs(dy) - (half - radius), 0.0)
            corner_d = math.hypot(rx, ry)
            if corner_d > radius:
                continue

            color = bg_idx
            # Borde squircle esmeralda luminoso
            in_border = (
                corner_d >= (radius - border_thick)
                or abs(dx) >= (half - border_thick)
                or abs(dy) >= (half - border_thick)
            )
            if in_border:
                color = 3

            dist = math.hypot(dx, dy)
            # Anillo circular interior esmeralda
            if abs(dist - ring_r) <= ring_thick * 0.5:
                color = 4

            # Arco C de centavo en plata metalico
            angle = math.atan2(dy, dx)
            if abs(dist - c_r) <= c_thick * 0.5 and abs(angle) >= 0.72:
                color = 2

            # Barra vertical de centavo
            if abs(dx + size * 0.02) <= bar_half_w and abs(dy) <= bar_half_h:
                color = 2

            # Punto decimal esmeralda
            if math.hypot(x - dot_x, y - dot_y) <= dot_r:
                color = 3

            buf[y * w + x] = color


def build_favicon_ico() -> bytes:
    w = h = 32
    buf = bytearray([0] * (w * h))
    _draw_isotipo(buf, w, h, 15.5, 15.5, 30.0, bg_idx=0)
    png_data = encode_indexed_png(w, h, buf)
    header = struct.pack("<HHH", 0, 1, 1)
    entry = struct.pack("<BBBBHHII", 32, 32, 0, 0, 1, 32, len(png_data), 6 + 16)
    return header + entry + png_data


def build_apple_touch_png() -> bytes:
    w = h = 180
    buf = bytearray([0] * (w * h))
    _draw_isotipo(buf, w, h, 89.5, 89.5, 160.0, bg_idx=0)
    return encode_indexed_png(w, h, buf)


def build_og_default_png() -> bytes:
    w, h = 1200, 630
    buf = bytearray([0] * (w * h))

    for y in range(10):
        buf[y * w : (y + 1) * w] = bytes([3] * w)
    for y in range(h - 8, h):
        buf[y * w : (y + 1) * w] = bytes([4] * w)

    # Panel central oscuro #101820
    for y in range(86, 544):
        row_start = y * w
        buf[row_start + 72 : row_start + 1128] = bytes([1] * 1056)

    for x in range(72, 1128):
        buf[86 * w + x] = 5
        buf[87 * w + x] = 5
        buf[542 * w + x] = 5
        buf[543 * w + x] = 5

    # Isotipo principal ¢ · a la izquierda
    _draw_isotipo(buf, w, h, 260.0, 315.0, 220.0, bg_idx=0)

    # Bloques tipograficos sinteticos de alta compresion (Rate en plata + Cents en esmeralda)
    for y in range(210, 248):
        buf[y * w + 430 : y * w + 730] = bytes([2] * 300)
    for y in range(210, 248):
        buf[y * w + 746 : y * w + 1010] = bytes([3] * 264)
    for y in range(274, 294):
        buf[y * w + 430 : y * w + 920] = bytes([6] * 490)
    for y in range(310, 326):
        buf[y * w + 430 : y * w + 810] = bytes([6] * 380)

    # Curva estilizada ascendente esmeralda
    for x in range(430, 1020):
        t = (x - 430) / 590.0
        y_line = int(468 - (t * 92) - math.sin(t * 7.0) * 10)
        for dy in range(-3, 4):
            yy = y_line + dy
            if 350 <= yy <= 500:
                buf[yy * w + x] = 7 if x > 920 else 3

    return encode_indexed_png(w, h, buf)


def main() -> None:
    BRAND_DIR.mkdir(parents=True, exist_ok=True)
    outputs = {
        BRAND_DIR / "favicon.ico": build_favicon_ico(),
        BRAND_DIR / "apple-touch-icon.png": build_apple_touch_png(),
        BRAND_DIR / "og-default.png": build_og_default_png(),
    }
    for path, raw in outputs.items():
        path.write_bytes(raw)
        print(f"OK  {path.relative_to(ROOT)} -> {len(raw)} bytes ({len(raw) / 1024:.2f} KB)")


if __name__ == "__main__":
    main()
