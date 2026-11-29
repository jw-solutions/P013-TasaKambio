"""Generador determinista de activos graficos binarios de RateCents (Fase 2).

Usa unicamente biblioteca estandar de Python (struct + zlib) para producir PNG indexados
ultra-ligeros y favicon.ico dentro de los presupuestos estrictos del Manual de Marca:
  - assets/brand/favicon.ico         (32x32,   <= 4 KB)
  - assets/brand/apple-touch-icon.png (180x180, <= 12 KB)
  - assets/brand/og-default.png       (1200x630, <= 65 KB)
"""

from __future__ import annotations

import math
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BRAND_DIR = ROOT / "assets" / "brand"

# Paleta oficial RateCents (indice -> R, G, B)
PALETTE = [
    (11, 19, 36),    # 0: #0B1324 Precision Ink
    (15, 76, 129),   # 1: #0F4C81 Deep Precision Navy
    (255, 255, 255), # 2: #FFFFFF White
    (52, 211, 153),  # 3: #34D399 Emerald Cent Bright
    (4, 120, 87),    # 4: #047857 Emerald Cent
    (30, 58, 138),   # 5: #1E3A8A Accent Navy
    (203, 213, 225), # 6: #CBD5E1 Slate Light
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


def _draw_isotipo(buf: bytearray, w: int, h: int, cx: float, cy: float, size: float, bg_idx: int = 1) -> None:
    half = size / 2.0
    radius = size * 0.22
    ring_r = size * 0.34
    ring_thick = max(1.2, size * 0.056)
    c_r = size * 0.145
    c_thick = max(1.5, size * 0.072)
    bar_half_w = max(1.0, size * 0.036)
    bar_half_h = size * 0.265
    dot_x = cx + size * 0.21
    dot_y = cy
    dot_r = max(1.2, size * 0.052)

    x0 = max(0, int(cx - half))
    x1 = min(w, int(cx + half) + 1)
    y0 = max(0, int(cy - half))
    y1 = min(h, int(cy + half) + 1)

    for y in range(y0, y1):
        dy = y - cy
        for x in range(x0, x1):
            dx = x - cx
            # Rounded square mask
            rx = max(abs(dx) - (half - radius), 0.0)
            ry = max(abs(dy) - (half - radius), 0.0)
            if (rx * rx + ry * ry) > (radius * radius):
                continue

            color = bg_idx
            dist = math.hypot(dx, dy)

            # Anillo exterior Emerald Cent
            if abs(dist - ring_r) <= ring_thick * 0.5:
                color = 3

            # Arco C de centavo (abierto hacia la derecha)
            angle = math.atan2(dy, dx)
            if abs(dist - c_r) <= c_thick * 0.5 and abs(angle) >= 0.72:
                color = 2

            # Barra vertical de centavo
            if abs(dx) <= bar_half_w and abs(dy) <= bar_half_h:
                color = 2

            # Punto de precision derecho
            if math.hypot(x - dot_x, y - dot_y) <= dot_r:
                color = 3

            buf[y * w + x] = color


def build_favicon_ico() -> bytes:
    w = h = 32
    buf = bytearray([0] * (w * h))
    _draw_isotipo(buf, w, h, 15.5, 15.5, 31.0, bg_idx=1)
    png_data = encode_indexed_png(w, h, buf)
    # Contenedor ICO con PNG embebido (soportado por todos los navegadores modernos)
    header = struct.pack("<HHH", 0, 1, 1)
    entry = struct.pack("<BBBBHHII", 32, 32, 0, 0, 1, 32, len(png_data), 6 + 16)
    return header + entry + png_data


def build_apple_touch_png() -> bytes:
    w = h = 180
    buf = bytearray([1] * (w * h))
    _draw_isotipo(buf, w, h, 89.5, 89.5, 164.0, bg_idx=1)
    return encode_indexed_png(w, h, buf)


def build_og_default_png() -> bytes:
    w, h = 1200, 630
    buf = bytearray([0] * (w * h))

    # Franja superior Emerald Cent y bloque lateral Navy
    for y in range(10):
        buf[y * w : (y + 1) * w] = bytes([3] * w)
    for y in range(h - 10, h):
        buf[y * w : (y + 1) * w] = bytes([1] * w)

    # Panel central limpio Navy oscuro
    for y in range(86, 544):
        row_start = y * w
        buf[row_start + 72 : row_start + 1128] = bytes([1] * 1056)

    # Borde fino del panel
    for x in range(72, 1128):
        buf[86 * w + x] = 3
        buf[87 * w + x] = 3
        buf[542 * w + x] = 4
        buf[543 * w + x] = 4

    # Isotipo principal a la izquierda
    _draw_isotipo(buf, w, h, 260.0, 315.0, 220.0, bg_idx=0)

    # Barras graficas limpias representando marca, tasas y tendencia (cero ruido, alta compresion)
    # Bloque titulo + subtitulo estilizados geometricamente
    for y in range(210, 248):
        buf[y * w + 430 : y * w + 760] = bytes([2] * 330)
    for y in range(210, 248):
        buf[y * w + 776 : y * w + 1010] = bytes([3] * 234)
    for y in range(274, 294):
        buf[y * w + 430 : y * w + 920] = bytes([6] * 490)
    for y in range(310, 326):
        buf[y * w + 430 : y * w + 810] = bytes([6] * 380)

    # Curva estilizada ascendente (proyeccion referencial)
    for x in range(430, 1020):
        t = (x - 430) / 590.0
        y_line = int(468 - (t * 92) - math.sin(t * 7.0) * 10)
        for dy in range(-3, 4):
            yy = y_line + dy
            if 350 <= yy <= 500:
                buf[yy * w + x] = 3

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
