"""Junta as fotos das telas em fotos/folha.png"""
import glob
from PIL import Image, ImageDraw

fotos = sorted(glob.glob("fotos/*.ppm"))
COLUNAS, L, A = 6, 270, 276
folha = Image.new("RGB", (COLUNAS * L, -(-len(fotos) // COLUNAS) * A), "#444444")
d = ImageDraw.Draw(folha)
for i, f in enumerate(fotos):
    x, y = i % COLUNAS * L, i // COLUNAS * A
    folha.paste(Image.open(f).resize((256, 256), Image.NEAREST), (x + 7, y + 16))
    d.text((x + 8, y + 2), f[6:-4], fill="white")
folha.save("fotos/folha.png")
