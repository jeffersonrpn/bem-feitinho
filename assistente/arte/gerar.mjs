// Transforma os desenhos de arte/png/ em ../desenhos.h, que a Arduino IDE compila.
// Uso: node assistente/arte/gerar.mjs   (só precisa do Node, sem instalar nada)
//
// O nome do arquivo vira o nome no código: gato-croche-1.png -> GATO_CROCHE_1.
// O começo do nome diz o tamanho e se pode haver transparência (TIPOS).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { inflateSync } from "node:zlib";

const TIPOS = {
  gato: { l: 58, a: 48, transparente: true },
  icone: { l: 16, a: 16, transparente: true },
  cenario: { l: 128, a: 128, transparente: false },
};
// O código usa estes. Outros arquivos também entram, mas só aparecem se uma tela os usar.
const OBRIGATORIOS = [
  "cenario-menu", "cenario-cronometro", "cenario-conversa", "icone-croche", "icone-ajustes",
  "gato-croche-1", "gato-croche-2", "gato-croche-3", "gato-croche-pausa",
  "gato-sync-1", "gato-sync-2", "gato-ajustes-1", "gato-ajustes-2",
];
const PASTA = new URL("./png/", import.meta.url);
const SAIDA = new URL("../desenhos.h", import.meta.url);

/** Lê um PNG de 8 bits ou menos e devolve { l, a, pixels: [r, g, b, alfa][] } */
function lerPng(b) {
  if (b.toString("latin1", 1, 4) !== "PNG") throw new Error("não é um PNG");
  let l, a, bits, tipo, paleta, alfas;
  const partes = [];
  for (let i = 8; i < b.length; ) {
    const n = b.readUInt32BE(i), nome = b.toString("latin1", i + 4, i + 8), d = b.subarray(i + 8, i + 8 + n);
    if (nome === "IHDR") {
      l = d.readUInt32BE(0); a = d.readUInt32BE(4); bits = d[8]; tipo = d[9];
      if (bits > 8 || d[12]) throw new Error("use PNG de 8 bits, sem entrelaçamento");
    } else if (nome === "PLTE") paleta = d;
    else if (nome === "tRNS") alfas = d;
    else if (nome === "IDAT") partes.push(d);
    i += 12 + n;
  }
  const canais = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[tipo];
  const passo = Math.max(1, (canais * bits) >> 3), largura = Math.ceil((l * canais * bits) / 8);
  const bruto = inflateSync(Buffer.concat(partes));
  let antes = Buffer.alloc(largura);
  const pixels = [];
  for (let y = 0; y < a; y++) {
    const filtro = bruto[y * (largura + 1)];
    const linha = Buffer.from(bruto.subarray(y * (largura + 1) + 1, (y + 1) * (largura + 1)));
    for (let i = 0; i < largura; i++) {
      const e = i < passo ? 0 : linha[i - passo], c = antes[i], ec = i < passo ? 0 : antes[i - passo];
      const pe = Math.abs(c - ec), pc = Math.abs(e - ec), pec = Math.abs(e + c - 2 * ec);
      const paeth = pe <= pc && pe <= pec ? e : pc <= pec ? c : ec;
      linha[i] += [0, e, c, (e + c) >> 1, paeth][filtro];
    }
    antes = linha;
    for (let x = 0; x < l; x++) {
      const v = (k) => {
        const n = x * canais + k;
        return bits === 8 ? linha[n] : (linha[(n * bits) >> 3] >> (8 - bits - ((n * bits) & 7))) & ((1 << bits) - 1);
      };
      if (tipo === 3) {
        const c = v(0);
        pixels.push([...paleta.subarray(c * 3, c * 3 + 3), alfas?.[c] ?? 255]);
      } else if (tipo === 0 || tipo === 4) {
        const c = Math.round((v(0) * 255) / ((1 << bits) - 1));
        pixels.push([c, c, c, tipo === 4 ? v(1) : alfas?.readUInt16BE(0) === v(0) ? 0 : 255]);
      } else {
        const c = [v(0), v(1), v(2)];
        const some = tipo === 2 && alfas && c.every((n, k) => alfas.readUInt16BE(k * 2) === n);
        pixels.push([...c, tipo === 6 ? v(3) : some ? 0 : 255]);
      }
    }
  }
  return { l, a, pixels };
}

const erros = [], cores = new Map(), desenhos = [];
const nomes = readdirSync(PASTA).filter((n) => n.toLowerCase().endsWith(".png")).sort().map((n) => n.slice(0, -4));
for (const n of OBRIGATORIOS) if (!nomes.includes(n)) erros.push(`${n}.png: está faltando`);
for (const nome of nomes) {
  const t = TIPOS[nome.split("-")[0]];
  if (!t || !/^[a-z0-9]+(-[a-z0-9]+)+$/.test(nome)) {
    erros.push(`${nome}.png: o nome deve começar com gato-, icone- ou cenario- e usar só letras minúsculas sem acento, números e "-"`);
    continue;
  }
  try {
    const { l, a, pixels } = lerPng(readFileSync(new URL(`${nome}.png`, PASTA)));
    if (l !== t.l || a !== t.a) throw new Error(`tem ${l}x${a}, mas precisa ter ${t.l}x${t.a}`);
    const meio = pixels.findIndex((p) => p[3] > 0 && p[3] < 255);
    if (meio >= 0) throw new Error(`pixel meio transparente em x=${meio % l}, y=${Math.floor(meio / l)}. Use só opaco ou vazio`);
    const vazio = pixels.findIndex((p) => p[3] === 0);
    if (!t.transparente && vazio >= 0) throw new Error(`cenário com pixel vazio em x=${vazio % l}, y=${Math.floor(vazio / l)}. Pinte tudo`);
    const dados = pixels.map(([r, g, b, alfa]) => {
      if (!alfa) return 0;
      const c = ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3);
      if (!cores.has(c)) cores.set(c, cores.size + 1);
      return cores.get(c);
    });
    desenhos.push([nome.toUpperCase().replaceAll("-", "_"), dados]);
  } catch (e) {
    erros.push(`${nome}.png: ${e.message}`);
  }
}
if (cores.size > 255) erros.push(`os desenhos somam ${cores.size} cores, e o máximo é 255`);
if (erros.length) {
  console.error("desenhos.h não foi alterado. Corrija:\n- " + erros.join("\n- "));
  process.exit(1);
}

const lista = (v, porLinha) => {
  const s = [];
  for (let i = 0; i < v.length; i += porLinha) s.push(v.slice(i, i + porLinha).join(","));
  return s.join(",\n");
};
const paleta = [0, ...cores.keys()].map((c) => "0x" + c.toString(16).padStart(4, "0"));
writeFileSync(SAIDA, `// Gerado por arte/gerar.mjs a partir de arte/png/. Nao editar a mao.
#pragma once
#include <Arduino.h>
const int GATO_L = ${TIPOS.gato.l}, GATO_A = ${TIPOS.gato.a};
// Um byte por pixel, que aponta para uma cor daqui; 0 = transparente
const uint16_t PALETA[] = {
${lista(paleta, 16)}};
` + desenhos.map(([n, d]) => `const uint8_t ${n}[] PROGMEM = {\n${lista(d, 64)}};\n`).join(""));
console.log(`desenhos.h pronto: ${desenhos.length} desenhos, ${cores.size} cores de 255.`);
