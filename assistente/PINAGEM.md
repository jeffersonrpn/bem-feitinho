# Pinagem e solda do assistente

A tela, os botões e a buzina usam 11 pinos de sinal da ESP32, já definidos no programa (versão 0.11.0). A buzina e a energia ainda são um plano: as peças já foram escolhidas, mas não chegaram.

Os nomes e as posições vêm das fotos das duas placas do Jeff: uma NodeMCU ESP-32S V1.1, de 38 pinos, e o módulo "1.44-128X128 RGB-TFT", de 12 pinos. O número é o GPIO: o 18 aparece como `P18` na placa.

## Tela e botões

A tabela segue a ordem dos pinos no verso do módulo, da esquerda para a direita, com a fileira de pinos em cima.

| No módulo da tela | Na ESP32 | Para que serve |
| --- | --- | --- |
| K1 | P32 | direita / baixo |
| K2 | P33 | confirmar (OK) |
| K3 | P25 | voltar / cancelar |
| K4 | P26 | esquerda / cima |
| BLK | P4 | luz da tela, apagada no standby |
| CS | P5 | seleção da tela |
| DC | P16 | separa comando de imagem |
| RES | P17 | reinício da tela |
| SDA | P23 | dados da imagem |
| SCL | P18 | relógio dos dados |
| VCC | 3V3 | alimentação da tela |
| GND | GND | negativo |

- Apesar dos nomes SCL e SDA, a tela usa SPI, não I2C. Não ligue em P21 e P22.
- O programa não cita os pinos 18 e 23. Eles são os pinos SPI padrão da placa "ESP32 Dev Module", que a biblioteca da tela usa.
- Deixe P19 livre. O SPI padrão o reserva para leitura, e esta tela não usa.
- Corte os 12 pinos do módulo a 2,5 mm do conector plástico, para caberem na carcaça, e solde os fios no que sobrar.
- Não segure nenhum botão ao ligar. O programa mede nessa hora a posição de repouso de cada um.

## Buzina (planejada)

A buzina escolhida é passiva, de 5 V e até 40 mA. Pela foto e pela corrente, ela parece magnética, e uma dessas não pode ir direto no P27. O transistor faz a força, e o P27 só manda o sinal.

| De | Para |
| --- | --- |
| Buzina, `+` | ESP32, `3V3` |
| Buzina, `-` | transistor, coletor |
| Transistor, emissor | ESP32, `GND` |
| Transistor, base | ESP32, `P27`, por um resistor de 1 kΩ |
| Transistor, base | ESP32, `GND`, por um resistor de 10 kΩ |
| Diodo 1N4148, lado da faixa | buzina, `+` |
| Diodo 1N4148, outro lado | buzina, `-` |

- **Transistor:** um NPN, como PN2222A, BC337 ou S8050.
- **Diodo:** protege o transistor do pico de tensão que a buzina devolve ao desligar. Invertido, ele causa um curto quando a buzina toca.
- **Resistor de 10 kΩ:** mantém a buzina quieta antes do primeiro toque, porque até lá o programa ainda não assumiu o P27.
- **Programa:** não precisa mudar. Depois de cada toque, o P27 volta para o nível baixo.
- **Volume:** a buzina é de 5 V e aqui recebe 3,3 V, então toca mais baixo.

### Pernas do transistor

A ordem muda entre modelos parecidos. Com a face plana virada para você e as pernas para baixo, da esquerda para a direita:

| Modelo | 1 | 2 | 3 |
| --- | --- | --- | --- |
| PN2222A | emissor | base | coletor |
| S8050 | emissor | base | coletor |
| BC337 | coletor | base | emissor |
| P2N2222A | coletor | base | emissor |

Peças vendidas só como "2N2222" podem vir nas duas ordens. Confira na ficha do fabricante ou com o teste de transistor (hFE) do multímetro.

### Teste da buzina antes de soldar

Meça a resistência entre os dois pinos dela, solta.

- **Algumas dezenas de ohms:** é magnética. Siga a tabela acima.
- **Sem leitura (circuito aberto):** é piezo. Não use o transistor nem o diodo: ligue um pino no P27 e o outro no GND.

## Energia (planejada)

Esta é a versão simples, recomendada para o primeiro protótipo: carregue sempre com a chave desligada. Os nomes vêm das imagens dos anúncios, então confira cada um quando as placas chegarem.

- **Carregador:** TP4056 USB-C com proteção. Com os quatro furos em cima e o USB embaixo, a ordem é `OUT+`, `B+`, `B-`, `OUT-`.
- **Placa de energia:** XL63070, com o chip TPS63070. A entrada fica em uma ponta (`VIN` e `GND`) e a saída na outra (`VOUT` e `GND`).

| De | Para | Fio |
| --- | --- | --- |
| Bateria, positivo | Carregador, `B+` | vermelho, 26 AWG |
| Bateria, negativo | Carregador, `B-` | preto, 26 AWG |
| Carregador, `OUT+` | XL63070, `VIN` | vermelho, 26 AWG |
| Carregador, `OUT-` | XL63070, `GND` ao lado do `VIN` | preto, 26 AWG |
| XL63070, `VOUT` (3,3 V) | ESP32, `3V3` | vermelho, 26 AWG |
| XL63070, `GND` ao lado do `VOUT` | ESP32, `GND` | preto, 26 AWG |
| Chave SS12D00, pino do meio | XL63070, `EN` | fino, 30 AWG |
| Chave SS12D00, um pino da ponta | XL63070, `GND` | fino, 30 AWG |

- **Nunca ligue `B-` ao GND do aparelho.** O GND comum é o `OUT-`. Unir os dois anula a proteção do carregador.
- **Nunca ligue a bateria direto na ESP32.** Ela chega a 4,2 V, e o pino `3V3` recebe 3,3 V.
- **Chave:** com o `EN` no GND, o aparelho desliga. Com o `EN` aberto, ele liga. O outro pino da ponta da chave fica sem fio. Isso vem de um site de terceiros, então faça antes o teste do `EN` abaixo.
- **USB da ESP32:** serve só para gravar o programa. Desligue a chave antes de conectar, porque a placa aceita uma única fonte por vez.
- **Uso durante a carga:** a troca automática entre USB e bateria ainda não tem esquema. Não monte essa parte.

### Escolha dos 3,3 V na XL63070

A placa tem três pares de pontos de solda, `9V`, `5V` e `3V3`, e o par unido define a saída. **Na foto do anúncio, o par unido parece ser o de 5V, e 5 V no pino `3V3` pode queimar a ESP32 e a tela.**

- Compre a versão de 3,3 V.
- Só o par `3V3` pode estar unido. Se outro estiver, retire a solda dele e una o `3V3`.
- Não ligue a placa sem nenhum par unido, porque a tensão de saída fica indefinida.
- Não mexa em `PS` nem em `ADJ`.

### Teste do `EN` antes de soldar a chave

1. Com a XL63070 sem nenhuma energia, meça a resistência entre `EN` e `VIN`. Se for quase zero, não ligue a chave: levar o `EN` ao GND causaria um curto.
2. Com a placa alimentada e a saída sem nada ligado, `VOUT` deve medir 3,3 V com o `EN` aberto.
3. Encoste o `EN` no GND por um resistor de 1 kΩ. `VOUT` deve cair para perto de zero.

Se algum resultado for diferente, não solde a chave e mande as medidas.

### Resistor do carregador

Nas imagens, ele parece ser o `R3`. Confirme antes de tirar: o resistor certo tem a marca `122` e mede cerca de 1,2 kΩ.

Troque esse resistor de 1,2 kΩ por 4 kΩ (ou 4,02 kΩ) **antes** de ligar a bateria. A carga cai de 1 A para cerca de 300 mA. A bateria escolhida é a 603040, de 800 mAh. Para ela, 1 A é demais, e 300 mA fica abaixo da metade da capacidade (400 mA), um limite usual para esse tipo de bateria. Confira o limite de carga no anúncio.

## Pinos que recebem mais de um fio

| Pino da ESP32 | Fios |
| --- | --- |
| 3V3 | `VOUT` da placa de energia, `VCC` da tela e `+` da buzina |
| GND | `GND` da placa de energia, `GND` da tela, emissor do transistor e resistor de 10 kΩ |

Os três GND seguros da ESP32 são ligados entre si, então você pode dividir os fios entre eles. Não use o GND vizinho do 5V, como explica a seção seguinte.

## Onde soldar na ESP32

**Vista pelo lado do chip, com o USB para baixo.** É por esse lado que você solda, porque na carcaça a ponta dos pinos fica dentro de canaletas no fundo. Não corte os pinos da ESP32.

Esse lado não tem os nomes dos pinos. Conte a partir da antena, que fica em cima: o número é o mesmo dos dois lados da placa. Para conferir a contagem, o pino 16 é o único com solda quadrada em cada fileira, e o botão EN fica à esquerda do USB.

Os nomes estão impressos no verso, onde a esquerda e a direita se invertem. Confira cada um antes de soldar.

![Foto da ESP32 pelo lado do chip, com os pinos numerados](arte/pinagem-esp32.jpg)

| Nº | Esquerda | Usado por | Direita | Usado por |
| --- | --- | --- | --- | --- |
| 1 | **3V3** | energia, VCC da tela e buzina | **GND** | negativo |
| 2 | EN | | **P23** | tela, SDA |
| 3 | SVP | | P22 | |
| 4 | SVN | | TX | |
| 5 | P34 | | RX | |
| 6 | P35 | | P21 | |
| 7 | **P32** | botão K1 | **GND** | negativo |
| 8 | **P33** | botão K2 | P19 | deixar livre |
| 9 | **P25** | botão K3 | **P18** | tela, SCL |
| 10 | **P26** | botão K4 | **P5** | tela, CS |
| 11 | **P27** | buzina, pelo resistor de 1 kΩ | **P17** | tela, RES |
| 12 | P14 | | **P16** | tela, DC |
| 13 | P12 | | **P4** | tela, BLK |
| 14 | **GND** | negativo | P0 | |
| 15 | P13 | | P2 | |
| 16 | SD2 | não usar | P15 | |
| 17 | SD3 | não usar | SD1 | não usar |
| 18 | GND ao lado do 5V | **não usar** | SD0 | não usar |
| 19 | 5V | não usar | CLK | não usar |

**Cuidado com o GND ao lado do 5V.** Em placas de 38 pinos como esta, essa posição costuma ser o CMD, um pino da memória interna, mesmo com GND impresso. Ligado ao negativo, ele pode impedir a placa de iniciar.

## Ordem da solda e conferência

Deixe a bateria por último. As medições são com o multímetro. Mantenha os fios da ESP32 baixos: na carcaça, sobram 7,1 mm entre a tampa de metal do chip e a placa da tela.

- [ ] Sem energia: os três GND que você vai usar têm continuidade entre si.
- [ ] Sem energia: não há continuidade entre 3V3 e GND.
- [ ] Resistência da buzina medida, ordem das pernas do transistor conferida e faixa do diodo no `+`.
- [ ] Sem energia: cada fio da tela, dos botões e da buzina chega ao pino da tabela e não encosta no vizinho.
- [ ] Só com o USB da ESP32, antes de soldar a energia: a tela acende, os quatro botões respondem e a buzina apita.
- [ ] Resistor do carregador trocado e medido: cerca de 4 kΩ.
- [ ] XL63070 com só o par `3V3` unido.
- [ ] Teste do `EN` feito, com os três resultados esperados.
- [ ] Carregador, placa de energia e chave soldados, ainda sem bateria e sem o fio do 3V3. Com o USB-C do carregador e a chave ligados, `VOUT` mede 3,3 V. Com qualquer outro valor, pare aqui.
- [ ] Tudo desligado: `VOUT` soldado ao 3V3 da ESP32 e soldas isoladas com Kapton.
- [ ] Polaridade da bateria medida. A cor dos fios pode vir trocada.
- [ ] Chave desligada e USB fora: bateria soldada, um fio por vez, com o primeiro isolado antes do segundo.

Peça a alguém com experiência em baterias de lítio para conferir a parte de energia antes do primeiro uso.

## O que falta confirmar

| Dúvida | Por que importa |
| --- | --- |
| Se o GND ao lado do 5V é mesmo GND | Só por segurança: o guia não usa esse pino. Com a placa sem energia, meça a continuidade entre ele e outro GND. |
| Se as placas de energia que chegarem são iguais às dos anúncios | Os nomes, o par de 3,3 V e o `R3` foram lidos de imagens. Fotos das placas reais confirmam. |
| Se a buzina é mesmo magnética | Define se ela precisa do transistor. O teste da buzina responde. |
| Como o `EN` da XL63070 se comporta | Define se a chave pode ser ligada como na tabela. O teste do `EN` responde. |

## Fontes

- Sinais: `ui.h` (tela), `botoes.h` (botões) e `assistente.ino` (buzina).
- Pinos 18, 19 e 23: [definição da placa no pacote ESP32 3.3.12](https://github.com/espressif/arduino-esp32/blob/3.3.12/variants/esp32/pins_arduino.h).
- Nomes e posições dos pinos: fotos das placas, dos dois lados da ESP32, enviadas pelo Jeff em 28/12/2026.
- Pino CMD ao lado do 5V: [ficha da NodeMCU-32S](https://www.espboards.dev/esp32/nodemcu-32s/) e [relato de placa que não iniciou](https://wjwickham.com/posts/CMD-and-GND-on-ESP32-Boards).
- Uma única fonte de energia por vez: [guia da ESP32-DevKitC, Espressif](https://documentation.espressif.com/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html).
- Tensão e corrente da buzina: anúncio enviado pelo Jeff em 28/12/2026.
- Transistor e diodo na buzina magnética: [guia de buzinas, Same Sky](https://www.sameskydevices.com/blog/buzzer-basics-technologies-tones-and-driving-circuits).
- Pernas dos transistores: fichas do [PN2222A](https://www.mccsemi.com/pdf/Products/PN2222A(TO-92).pdf), [S8050](https://mccsemi.com/pdf/products/S8050(TO-92)-V1.pdf), [BC337](https://www.farnell.com/datasheets/1789499.pdf) e [P2N2222A](https://www.onsemi.com/pdf/datasheet/p2n2222a-d.pdf).
- P27 em nível baixo após o toque: [função `tone` do pacote ESP32 3.3.12](https://github.com/espressif/arduino-esp32/blob/3.3.12/cores/esp32/Tone.cpp).
- Nomes dos módulos de energia: imagens dos anúncios enviadas pelo Jeff em 28/12/2026.
- `EN` da XL63070: [página do módulo na Schematik](https://www.schematik.io/parts/xl63070-tps63070-buck-boost-converter-module-2-16-v-in-3-3-v), que não é do fabricante, e [ficha do chip TPS63070](https://www.electrokit.com/upload/product/41016/41016363/tps63070.pdf), que confirma que nível baixo desliga.
- Terminais e resistor do carregador: [guia do TP4056, Envistia](https://envistiamall.com/blogs/learn/tp4056-dw01a-5v-1a-18650-lithium-battery-dual-charger-module-with-protection-user-guide).
- Peças de energia, lado da solda e folgas: projeto da carcaça, de 28/12/2026.
