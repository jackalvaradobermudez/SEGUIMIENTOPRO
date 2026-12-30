"""Saca de los PDF de listados de Mary Kay la foto de cada producto y la guarda como SKU.webp.

Uso:  pip install pymupdf pillow
      python scripts/extraer-imagenes-catalogo.py PRODUCTOS public/catalog

Cada foto se empareja con el SKU impreso debajo, en su misma columna. No se puede usar el orden
de las imágenes dentro del PDF: no es el orden en que se ven, y corre las fotos de un producto a otro.
"""
import hashlib
import io
import re
import sys
from collections import defaultdict
from pathlib import Path

import pymupdf
from PIL import Image

MIN_SIDE = 200  # descarta iconos, estrellas y el logo
FILTERS_WIDTH = 280  # ancho de la columna de filtros de la izquierda


def product_images(pdf):
    """Pares (sku, foto) de un PDF."""
    for page in pdf:
        images = [
            (pymupdf.Rect(i["bbox"]), i["xref"])
            for i in page.get_image_info(xrefs=True)
            if i["bbox"][0] > FILTERS_WIDTH
            and i["bbox"][2] - i["bbox"][0] > MIN_SIDE
            and i["bbox"][3] - i["bbox"][1] > MIN_SIDE
        ]
        for x, y, _, _, word, *_ in page.get_text("words"):
            if not re.fullmatch(r"\d{8}", word):
                continue
            above = [(y - box.y1, xref) for box, xref in images if box.x0 - 5 <= x <= box.x1 and box.y1 <= y + 2]
            if above:
                data = pdf.extract_image(min(above)[1])["image"]
                yield word, Image.open(io.BytesIO(data)).convert("RGB")


def is_blank(image):
    """El PDF se guardó antes de que cargara la foto: quedó un recuadro de un solo color."""
    return all(high - low < 8 for low, high in image.getextrema())


def without_discount_badge(image):
    """Tapa con el color del fondo el sello «20 % de dcto.» de la esquina: la foto dura más que la promoción."""
    width, height = image.size
    background = image.getpixel((5, 8))
    badge = max(image.getpixel((width - 4, 4))) < 60 and min(background) > 220
    if badge:
        image.paste(background, (int(width * 0.655), 0, width, int(height * 0.24)))
    return image


def main(source, target):
    found, blank, versions = {}, set(), defaultdict(set)
    for path in sorted(Path(source).glob("*.pdf")):
        with pymupdf.open(path) as pdf:
            for sku, image in product_images(pdf):
                if is_blank(image):
                    blank.add(sku)
                else:
                    found.setdefault(sku, image)
                    versions[sku].add(hashlib.md5(image.tobytes()).hexdigest())

    Path(target).mkdir(parents=True, exist_ok=True)
    for sku, image in found.items():
        without_discount_badge(image).save(Path(target) / f"{sku}.webp", quality=88, method=6)

    print(f"{len(found)} fotos guardadas en {target}")
    print("Sin foto en los PDF:", ", ".join(sorted(blank - found.keys())) or "ninguno")
    print("Con más de una foto (se usó la primera):", ", ".join(sorted(s for s, h in versions.items() if len(h) > 1)) or "ninguno")


if __name__ == "__main__":
    main(*sys.argv[1:3])
