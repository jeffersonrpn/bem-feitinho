"""Gera ../desenhos.h com o gatinho, as personas, os icones e a sala.

Uso: python3 gerar.py [pasta-para-previas]. Precisa de Pillow.
Cada letra dos desenhos abaixo e uma cor de PALETA. Um byte guarda dois pixels.
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

PALETA = {
    ".": None, "#": "2c1824", "w": "fef6ec", "o": "fbb05c", "O": "e87e38", "p": "fba8c0",
    "l": "e0c8dc", "r": "a02440", "y": "fdc62e", "k": "f0647c", "V": "8a6ad8", "G": "d4dcec",
    "g": "8088a8", "B": "3a90e0", "C": "a4e4fc", "v": "68c060",
}
LETRAS = "".join(PALETA)
L, A = 58, 48          # tamanho de cada quadro do gato
X0, Y0 = 6, 5          # onde a metade esquerda do corpo comeca

# Metade esquerda; a direita e o espelho. 20 colunas por linha.
METADE = """
....##..............
...#oo#.............
...#opo#............
...#oppo#...........
...#opppo###########
...#oppoooooooOooooO
...#opooooooooOooooO
..#ooooooooooooooooO
..#oooooooooooooooww
..#oooooooooooooowww
..#oooooooooooowwwww
.#ooooooooowwwwwwwww
.#ooooowwwwwwwwwwwww
.#ooowwwwwwwwwwwwwww
.#oowwwwwwwwwwwwwwww
.#owwwwwwwwwwwwwwwww
.#owwwwwwwwwwwwwwwww
.#wwwwwwwwwwwwwwwwww
.#wwwwwwwwwwwwwwwwww
.#wwwwwwwwwwwwwwwwww
..#wwwwwwwwwwwwwwwww
..#wwwwwwwwwwwwwwwww
...#wwwwwwwwwwwwwwww
....##wwwwwwwwwwwwww
......####wwwwwwwwww
........##rrrrrrrrrr
.......#llwwwwwwwwww
......#wwwwwwwwwwwww
......#owwwwwwwwwwww
.....#oowwwwwwwwwwww
.....#OOwwwwwwwwwwww
.....#oOOwwwwwwwwwww
....#oooowwwwwwwwwww
....#ooowwwwwwwwwwww
....#oowwwwwwwwwwwww
....#owwwl#wwwwwwwww
....#wwwwl#wwwwwwwlw
....#wwwwll#wwwwwwlw
....#wwwwll#wwwwwwlw
....#wwwwll#wwwwwwlw
.....#wlwll#wlwlwwlw
.....###############
""".split()
assert all(len(l) == 20 for l in METADE), [l for l in METADE if len(l) != 20]

ICONES = {
    "CROCHE": """
................
............##..
...........#yy#.
....#####.#yy#..
..##pppkk#yy#...
.#pkppkpp#y#....
.#pkkppkpp##....
#ppkppkkpppk#...
#kppkkppkkpp#...
#pkkppkkppkk#...
#ppkkppkkppp#...
.#pppkkppkk#....
.#kkppkkpp#...#.
..##kkppp#####..
....#####.......
................""",
    "SYNC": """
................
......####......
....##BBBB##.#..
...#BBB##BBB##..
..#BB##..##BB#..
..#B#...#BBBB#..
..##....######..
................
................
..######....##..
..#BBBB#...#B#..
..#BB##..##BB#..
..##BBB##BBB#...
..#.##BBBB##....
......####......
................""",
    "TELA": """
................
.##############.
.#GGGGGGGGGGGG#.
.#GkkyyvvBBVVG#.
.#GkkyyvvBBVVG#.
.#GkkyyvvBBVVG#.
.#GkkyyvvBBVVG#.
.#GkkyyvvBBVVG#.
.#GkkyyvvBBVVG#.
.#GGGGGGGGGGGG#.
.##############.
......#gg#......
......#gg#......
....########....
....#GGGGGG#....
....########....""",
    "AJUSTES": """
................
......####......
...#..#gg#..#...
..#g###gg###g#..
.#ggggggggggg#..
..#gggg##gggg#..
...#gg#..#gg#...
.###g#....#g###.
.#ggg#....#ggg#.
.###g#....#g###.
...#gg#..#gg#...
..#gggg##gggg#..
.#ggggggggggg#..
..#g###gg###g#..
...#..#gg#..#...
......####......""",
}


class Quadro:
    def __init__(self, l=L, a=A):
        self.l, self.a = l, a
        self.p = [["."] * l for _ in range(a)]

    def ponto(self, x, y, c):
        if 0 <= x < self.l and 0 <= y < self.a and c != " ":
            self.p[y][x] = c

    def texto(self, x, y, linhas, fundo=True):
        """Copia um desenho; '.' nao apaga o que ja existe."""
        for j, linha in enumerate(linhas.strip("\n").split("\n")):
            for i, c in enumerate(linha):
                if c != ".":
                    self.ponto(x + i, y + j, c)

    def ret(self, x, y, l, a, c):
        for j in range(a):
            for i in range(l):
                self.ponto(x + i, y + j, c)

    def linha(self, pontos, c):
        im = Image.new("1", (self.l, self.a))
        ImageDraw.Draw(im).line(pontos, fill=1)
        for y in range(self.a):
            for x in range(self.l):
                if im.getpixel((x, y)):
                    self.ponto(x, y, c)

    def forma(self, pontos, c, borda="#"):
        im = Image.new("L", (self.l, self.a))
        ImageDraw.Draw(im).polygon(pontos, fill=1, outline=2)
        for y in range(self.a):
            for x in range(self.l):
                v = im.getpixel((x, y))
                if v:
                    self.ponto(x, y, c if v == 1 else borda)


def gato(olhos="feliz", boca="aberta", rabo=0, lado=1):
    q = Quadro()
    # Rabo listrado, atras do corpo
    dx = 2 * rabo
    centro = [(43, 41), (46, 38), (48, 35), (49, 32), (49 + dx, 29), (50 + dx, 26), (50 + dx, 23)]
    if lado < 0:
        centro = [(54 - x, y) for x, y in centro]
    for borda in (True, False):
        for k in range(len(centro) - 1):
            (xa, ya), (xb, yb) = centro[k], centro[k + 1]
            for t in range(9):
                x, y = xa + (xb - xa) * t / 8, ya + (yb - ya) * t / 8
                r = 4 if borda else 3
                for j in range(-r, r + 1):
                    for i in range(-r, r + 1):
                        if i * i + j * j <= r * r - (1 if borda else 2):
                            yy = round(y) + j
                            cor = "#" if borda else ("O" if (yy // 3) % 2 else "o")
                            q.ponto(round(x) + i, yy, cor)
    for j, linha in enumerate(METADE):
        for i, c in enumerate(linha + linha[::-1]):
            if c != ".":
                q.ponto(X0 + i, Y0 + j, c)
    # Risco entre as patas
    for y in range(36, 41):
        q.ponto(X0 + 19, Y0 + y, "#")
    # Bigodes
    for y in (15, 18):
        q.ret(X0 - 2, Y0 + y, 5, 1, "#")
        q.ret(X0 + 37, Y0 + y, 5, 1, "#")
    # Bochechas
    q.ret(X0 + 5, Y0 + 18, 4, 2, "p")
    q.ret(X0 + 31, Y0 + 18, 4, 2, "p")
    # Olhos, boca e guizo
    for x in (X0 + 8, X0 + 27):
        if olhos == "feliz":
            q.texto(x, Y0 + 13, ".###.\n##.##\n#...#")
        elif olhos == "fechado":
            q.texto(x, Y0 + 15, "#...#\n.###.")
        else:
            q.texto(x, Y0 + 12, ".###.\n#ww##\n#w###\n#####\n.###.")
    m = X0 + 16
    q.texto(m, Y0 + 17, "..#rr#..".replace("#", "."))
    if boca == "aberta":
        q.texto(m, Y0 + 18, "#..##..#\n.######.\n.#kkkk#.\n..#kk#..\n...##...")
    else:
        q.texto(m, Y0 + 18, "...##...\n#..##..#\n.##..##.")
    q.texto(X0 + 17, Y0 + 24, ".####.\n#yyyy#\n#y##y#\n#yyyy#\n.####.")
    return q


def pata(q, x, y):
    q.texto(x, y, ".####.\n#wwww#\n#wwww#\n#wlwl#\n.####.")


def oculos(q):
    for x in (X0 + 5, X0 + 24):
        q.texto(x, Y0 + 10, """
..#######..
.#BBBBBBB#.
#BB.....BB#
#B.......B#
#B.......B#
#B.......B#
#BB.....BB#
.#BBBBBBB#.
..#######..""")
    q.ret(X0 + 16, Y0 + 13, 8, 1, "#")
    q.ret(X0 + 16, Y0 + 14, 8, 1, "B")


def crochetando(q, f):
    d = [0, 1, 2, 1][f]
    # Novelo no colo e agulha na pata
    q.texto(X0 - 5, Y0 + 27, """
....#####....
..##ppkpp##..
.#pkppkppkp#.
.#ppkppkppk#.
#kppkkppkppk#
#pkppkkppkpp#
#ppkkppkkppk#
#kpppkkppkkp#
.#kkpppkkpp#.
.#ppkkkppkk#.
..##pppkk##..
....#####....""")
    q.linha([(X0 + 7, Y0 + 32), (X0 + 14, Y0 + 35), (X0 + 22, Y0 + 31 - d)], "k")
    q.texto(X0 + 20, Y0 + 29, "####\nkpkp\npkpk\nkpkp\npkpk\n####".replace("#", "k"))
    y = Y0 + 24 - d
    q.texto(X0 + 24, y, """
.........###
........#yy#
.......#y##.
......#y#y#.
.....#y#.#..
....#y#.....
...#y#......
..#y#.......
.#y#........
#y#.........
##..........""")
    pata(q, X0 + 25, Y0 + 30 - d)
    pata(q, X0 + 13, Y0 + 32)


def chave(q, d):
    y = Y0 + 18 - d
    q.texto(X0 - 6, y, """
.##...##.
#GG#.#GG#
#GG#.#GG#
#GG###Gg#
#GGGGGgg#
.#GGGgg#.
..#GGg#..
..#GGg#..
..#GGg#..
..#GGg#..
..#GGg#..
..#GGg#..
..#GGg#..
..#GGg#..
..#GGg#..
..#G#g#..
..#GGg#..
...###...""")
    pata(q, X0 - 4, y + 10)
    q.ret(X0 + 2, y + 12, 4, 1, "w")


def visor(q, f):
    """Capacete que copia: visor branco com mira vermelha, tubo e antena."""
    # Antena
    q.ret(X0 + 35, Y0 - 1, 1, 10, "#")
    q.ret(X0 + 36, Y0 - 1, 1, 10, "g")
    q.ret(X0 + 37, Y0 - 1, 1, 10, "#")
    q.texto(X0 + 34, Y0 - 5, ".###.\n#CCC#\n#CBC#\n#CCC#\n.###." if f else ".###.\n#GGG#\n#GgG#\n#GGG#\n.###.")
    # Tubo por cima da cabeca
    q.linha([(X0 + 9, Y0 + 10), (X0 + 10, Y0 + 3), (X0 + 16, Y0 + 1), (X0 + 24, Y0 + 1), (X0 + 29, Y0 + 5), (X0 + 29, Y0 + 9)], "#")
    q.linha([(X0 + 10, Y0 + 10), (X0 + 11, Y0 + 4), (X0 + 16, Y0 + 2), (X0 + 23, Y0 + 2), (X0 + 28, Y0 + 6), (X0 + 28, Y0 + 9)], "G")
    q.linha([(X0 + 11, Y0 + 10), (X0 + 12, Y0 + 5), (X0 + 16, Y0 + 3), (X0 + 22, Y0 + 3), (X0 + 27, Y0 + 7), (X0 + 27, Y0 + 9)], "#")
    # Faixa e visor
    q.ret(X0 + 1, Y0 + 7, 38, 1, "#")
    q.ret(X0 + 2, Y0 + 8, 36, 2, "G")
    q.ret(X0 + 1, Y0 + 10, 38, 1, "#")
    q.texto(X0 + 21, Y0 + 8, """
..#############..
.#wwwwwwwwwwwGG#.
#wwwww###wwwwGGG#
#wwww#CCC#wwwwGG#
#www#CCrCC#wwwGG#
#www#CrrrC#wwwGG#
#www#CCrCC#wwwGG#
#wwww#CCC#wwwGGg#
#wwwww###wwwGGgg#
.#wwwwwwwwGGGgg#.
..#############..""")
    if f:
        q.texto(X0 + 26, Y0 + 11, "kkk\nkrk\nkkk")


def boina(q, f):
    q.texto(X0 + 4, Y0 - 3, """
...............##...............
......#########VV#########......
...###VVVVVVVVVVVVVVVVVVVV###...
.##VVVVVVVVVVVVVVVVVVVVVVVVVV##.
#VVllVVVVVVVVVVVVVVVVVVVVVVVVVV#
#VllVVVVVVVVVVVVVVVVVVVVVVVVVVV#
.##VVVVVVVVVVVVVVVVVVVVVVVVVV##.
...##########################...""")
    d = f
    # Paleta de tintas e pincel
    q.texto(X0 - 5, Y0 + 27, """
...########...
.##oooooooo##.
#ookkooyyoooo#
#ookkooyyoBBo#
#ooooooooooBBo#
#ovvoo##ooooo#
#ovvo#..#ooo#.
.##oo#..#oo#..
...##....##...""")
    q.texto(X0 + 30, Y0 + 20 - d, "..##.\n.#BB#\n.#BB#\n.#gg#\n.#yy#\n.#yy#\n.#yy#\n.#yy#\n.#yy#\n..##.")
    pata(q, X0 + 29, Y0 + 27 - d)


def quadros():
    r = {}
    for n, (o, b, t) in enumerate([("feliz", "aberta", 0), ("aberto", "fechada", 1)]):
        r[f"GATO_{n}"] = gato(o, b, t)
    q = gato("fechado", "fechada", 0); r["GATO_DORME"] = q
    for f in range(3):
        q = gato("aberto", "fechada" if f != 1 else "aberta", f % 2); crochetando(q, f); r[f"CROCHE_{f}"] = q
    q = gato("fechado", "fechada", 0); crochetando(q, 0); r["CROCHE_PAUSA"] = q
    for f in range(2):
        q = gato("aberto", "fechada", 0, -1); visor(q, f); r[f"SYNC_{f}"] = q
        q = gato("aberto", "aberta" if f else "fechada", f); oculos(q); chave(q, f * 2); r[f"AJUSTES_{f}"] = q
        q = gato("feliz" if f else "aberto", "fechada", f); boina(q, f); r[f"TELA_{f}"] = q
    for nome, t in ICONES.items():
        q = Quadro(16, 16); q.texto(0, 0, t); r["ICONE_" + nome] = q
    return r


def cor(h):
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def c565(h):
    r, g, b = cor(h)
    return (r >> 3) << 11 | (g >> 2) << 5 | b >> 3


# ---------- Sala (128 x 128) ----------
SALA = ["fdf0da", "fde0c8", "fdc785", "f0a860", "b86c48", "8cc8f4", "fef6ec", "68b068",
        "bcd87c", "5ca480", "c8a0ec", "8a6ad8", "58407c", "3a90e0", "f0647c", "ffffff"]


def sala():
    im = Image.new("P", (128, 128), 0)
    im.putpalette([v for h in SALA for v in cor(h)])
    d = ImageDraw.Draw(im)
    d.rectangle((0, 76, 127, 83), fill=1)
    for x in range(-4, 128, 26):
        d.ellipse((x, 71, x + 17, 82), fill=1)
    d.rectangle((0, 84, 127, 127), fill=2)
    d.line((0, 84, 127, 84), fill=4)
    d.line((0, 85, 127, 85), fill=3)
    for x, y, l in ((4, 97, 14), (104, 101, 18), (90, 91, 10), (14, 107, 10)):
        d.line((x, y, x + l, y), fill=3)
    # Janela
    d.rectangle((94, 22, 127, 62), fill=4)
    d.rectangle((95, 23, 127, 61), fill=3)
    d.rectangle((99, 26, 122, 57), fill=5)
    d.ellipse((102, 33, 111, 39), fill=6); d.ellipse((107, 29, 116, 39), fill=6); d.ellipse((112, 34, 120, 39), fill=6)
    d.ellipse((97, 50, 109, 64), fill=7); d.ellipse((108, 46, 124, 64), fill=7)
    d.rectangle((94, 62, 127, 66), fill=0); d.line((94, 62, 127, 62), fill=4)
    d.rectangle((99, 42, 122, 44), fill=3); d.rectangle((95, 45, 98, 61), fill=3)
    d.rectangle((95, 58, 127, 61), fill=3)
    d.rectangle((123, 23, 127, 61), fill=3)
    # Prateleira com livros e planta
    for x, h, c in ((17, 11, 13), (21, 14, 11), (25, 12, 14), (29, 9, 9)):
        d.rectangle((x, 46 - h, x + 3, 46), fill=c)
    d.rectangle((0, 47, 35, 51), fill=3); d.line((0, 52, 35, 52), fill=4)
    d.rectangle((3, 39, 13, 46), fill=4)
    for x, y in ((0, 31), (5, 28), (10, 32), (5, 35), (1, 52), (6, 56), (2, 61), (6, 66)):
        d.ellipse((x, y, x + 6, y + 5), fill=7); d.point((x + 2, y + 1), fill=8); d.point((x + 3, y + 1), fill=8)
    # Caminha do gato
    d.ellipse((98, 70, 134, 108), fill=10); d.rectangle((94, 96, 127, 110), fill=2)
    d.rectangle((98, 90, 127, 95), fill=10); d.line((98, 96, 127, 96), fill=11)
    d.ellipse((106, 82, 121, 104), fill=12); d.rectangle((104, 96, 123, 104), fill=2); d.line((98, 96, 127, 96), fill=11)
    # Bola e tapete
    d.ellipse((6, 86, 18, 98), fill=13); d.line((8, 95, 16, 88), fill=6, width=2)
    d.ellipse((24, 86, 104, 100), fill=9); d.ellipse((25, 86, 103, 98), fill=8)
    return im


def bytes4(valores, l):
    out = []
    for i in range(0, len(valores), l):
        linha = valores[i:i + l]
        for k in range(0, l, 2):
            out.append(linha[k] << 4 | (linha[k + 1] if k + 1 < l else 0))
    return out


def vetor(nome, dados):
    linhas = [",".join(map(str, dados[i:i + 32])) for i in range(0, len(dados), 32)]
    return f"const uint8_t {nome}[] PROGMEM = {{\n" + ",\n".join(linhas) + "};\n"


def main():
    qs, s = quadros(), sala()
    t = ["// Gerado por arte/gerar.py. Nao editar a mao.\n#pragma once\n#include <Arduino.h>\n",
         f"const int GATO_L = {L}, GATO_A = {A};\n",
         "// 4 bits por pixel; a cor 0 dos desenhos e transparente\n",
         "const uint16_t PALETA[16] = {" + ",".join("0" if h is None else hex(c565(h)) for h in PALETA.values()) + "};\n",
         "const uint16_t PALETA_SALA[16] = {" + ",".join(hex(c565(h)) for h in SALA) + "};\n"]
    for n, q in qs.items():
        t.append(vetor(n, bytes4([LETRAS.index(c) for l in q.p for c in l], q.l)))
    t.append(vetor("SALA", bytes4(list(s.tobytes()), 128)))
    (Path(__file__).parent.parent / "desenhos.h").write_text("".join(t))
    if len(sys.argv) > 1:
        cols = 4
        folha = Image.new("RGB", (cols * 62, (len(qs) + cols - 1) // cols * 52), "#fdf0da")
        for n, q in enumerate(qs.values()):
            for y, l in enumerate(q.p):
                for x, c in enumerate(l):
                    if PALETA[c]:
                        folha.putpixel((n % cols * 62 + x + 2, n // cols * 52 + y + 2), cor(PALETA[c]))
        p = Path(sys.argv[1])
        folha.resize((folha.width * 5, folha.height * 5), 0).save(p / "folha.png")
        s.convert("RGB").resize((768, 768), 0).save(p / "sala.png")


main()
