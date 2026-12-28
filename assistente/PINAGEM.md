# Pinagem e solda do assistente

A tela, os botões e a buzina usam 11 pinos de sinal da ESP32, já definidos no programa (versão 0.10.0). A parte de energia ainda é um plano, porque as peças não foram compradas.

Os números são os GPIO. Na placa, o GPIO 18 costuma aparecer como `D18`, `IO18` ou `18`. Solde pelo nome impresso, nunca pela posição.

## Tela e botões

| No módulo da tela | Na ESP32 | Para que serve |
| --- | --- | --- |
| GND | GND | negativo |
| VCC | 3V3 | alimentação da tela |
| SCL (ou SCK, CLK) | 18 | relógio dos dados |
| SDA (ou MOSI, DIN) | 23 | dados da imagem |
| RES (ou RST) | 17 (pode estar como TX2) | reinício da tela |
| DC (ou A0, RS) | 16 (pode estar como RX2) | separa comando de imagem |
| CS | 5 | seleção da tela |
| BLK (ou BL, LED) | 4 | luz da tela, apagada no standby |
| K1 | 32 | direita / baixo |
| K2 | 33 | confirmar (OK) |
| K3 | 25 | voltar / cancelar |
| K4 | 26 | esquerda / cima |

- Apesar dos nomes SCL e SDA, a tela usa SPI, não I2C. Não ligue nos pinos 21 e 22.
- O programa não cita os pinos 18 e 23. Eles são os pinos SPI padrão da placa "ESP32 Dev Module", que a biblioteca da tela usa.
- Deixe o pino 19 livre. O SPI padrão o reserva para leitura, e esta tela não usa.
- Não segure nenhum botão ao ligar. O programa mede nessa hora a posição de repouso de cada um.

## Buzina

| Na buzina | Na ESP32 |
| --- | --- |
| um terminal (o `+`, se houver marca) | 27 |
| o outro terminal | GND |

Use a buzina **piezo passiva**, tipo TDK PS1240. Uma passiva magnética, de 16 ou 42 ohms, puxa corrente demais para ficar direto no pino.

## Energia (planejada)

Esta é a versão simples, recomendada para o primeiro protótipo: carregue sempre com a chave desligada.

| De | Para | Fio |
| --- | --- | --- |
| Bateria, positivo | Carregador TP4056, `B+` | vermelho, 26 AWG |
| Bateria, negativo | Carregador TP4056, `B-` | preto, 26 AWG |
| Carregador, `OUT+` | Placa TPS63020, `VIN` | vermelho, 26 AWG |
| Carregador, `OUT-` | Placa TPS63020, `GND` | preto, 26 AWG |
| Placa TPS63020, `VOUT` (3,3 V) | ESP32, `3V3` | vermelho, 26 AWG |
| Placa TPS63020, `GND` | ESP32, `GND` | preto, 26 AWG |
| Chave SS12D00 | Placa TPS63020, `EN` | ver abaixo |

- **Nunca ligue `B-` ao GND do aparelho.** O GND comum é o `OUT-`. Unir os dois anula a proteção do carregador.
- **Nunca ligue a bateria direto na ESP32.** Ela chega a 4,2 V, e o pino `3V3` recebe 3,3 V.
- **Chave:** ela liga e desliga o regulador pelo `EN`, que não pode ficar solto. A ligação exata depende da placa comprada. Em algumas, o `EN` já vem unido ao `VIN`, e levá-lo ao GND causaria um curto. Não solde a chave antes de conferir isso.
- **USB da ESP32:** serve só para gravar o programa. Desligue a chave antes de conectar, porque a placa aceita uma única fonte por vez.
- **Uso durante a carga:** a troca automática entre USB e bateria ainda não tem esquema. Não monte essa parte.

### Resistor do carregador

Troque o resistor RPROG de 1,2 kΩ por 4 kΩ (ou 4,02 kΩ) **antes** de ligar a bateria. A carga cai de 1 A para cerca de 300 mA. A bateria planejada, de 650 mAh, aceita até 325 mA.

## Pinos que recebem mais de um fio

| Pino da ESP32 | Fios |
| --- | --- |
| 3V3 | `VOUT` da placa de energia e `VCC` da tela |
| GND | `GND` da placa de energia, `GND` da tela e a buzina |

Os pinos GND da ESP32 são ligados entre si, então você pode dividir os fios entre eles.

## Onde fica cada pino na ESP32 de 30 pinos

Vale para a DevKit V1 de 30 pinos, vista **por cima, com o USB para baixo**. Pelo lado da solda, a esquerda e a direita se invertem. O seu modelo ainda não foi confirmado: em uma placa de 38 pinos, os números são os mesmos e as posições mudam.

| Esquerda | Usado por | Direita | Usado por |
| --- | --- | --- | --- |
| EN | | **D23** | tela, SDA |
| VP | | D22 | |
| VN | | TX0 | |
| D34 | | RX0 | |
| D35 | | D21 | |
| **D32** | botão K1 | D19 | deixar livre |
| **D33** | botão K2 | **D18** | tela, SCL |
| **D25** | botão K3 | **D5** | tela, CS |
| **D26** | botão K4 | **TX2** (17) | tela, RES |
| **D27** | buzina | **RX2** (16) | tela, DC |
| D14 | | **D4** | tela, BLK |
| D12 | | D2 | |
| D13 | | D15 | |
| **GND** | negativo | **GND** | negativo |
| VIN | não usar | **3V3** | energia e VCC da tela |

## Ordem da solda e conferência

Deixe a bateria por último. As medições são com o multímetro.

- [ ] Sem energia: não há continuidade entre 3V3 e GND.
- [ ] Sem energia: cada fio da tela, dos botões e da buzina chega ao pino da tabela e não encosta no vizinho.
- [ ] Só com o USB da ESP32, antes de soldar a energia: a tela acende, os quatro botões respondem e a buzina apita.
- [ ] Resistor do carregador trocado e medido: cerca de 4 kΩ.
- [ ] Carregador e placa de energia soldados, ainda sem bateria e sem o fio do 3V3. Com o USB-C do carregador e a chave ligados, `VOUT` mede 3,3 V.
- [ ] Tudo desligado: `VOUT` soldado ao 3V3 da ESP32 e soldas isoladas com Kapton.
- [ ] Polaridade da bateria medida. A cor dos fios pode vir trocada.
- [ ] Chave desligada e USB fora: bateria soldada, um fio por vez, com o primeiro isolado antes do segundo.

Peça a alguém com experiência em baterias de lítio para conferir a parte de energia antes do primeiro uso.

## O que falta confirmar

| Dúvida | Por que importa |
| --- | --- |
| Quantos pinos a ESP32 tem | A carcaça supõe 30 pinos, e o programa não diz o modelo. |
| Quantos pinos o módulo da tela tem, e em que ordem | A tabela acima pede 12 ligações, mas o desenho 3D tem só 10 pinos, na lateral esquerda. A posição também é suposta. |
| Qual botão físico é K1, K2, K3 e K4 | A carcaça supõe, da esquerda para a direita: menos, voltar, OK e mais. Isso equivale a K4, K3, K2 e K1. |
| Como é o `EN` da placa TPS63020 comprada | Define a ligação da chave. |

## Fontes

- Sinais: `ui.h` (tela), `botoes.h` (botões) e `assistente.ino` (buzina).
- Pinos 18, 19 e 23: [definição da placa no pacote ESP32 3.3.12](https://github.com/espressif/arduino-esp32/blob/3.3.12/variants/esp32/pins_arduino.h).
- Posições na placa de 30 pinos: [Blind Arduino Project](https://sites.google.com/view/blind-arduino-project/resources/links-resources/esp32).
- Uma única fonte de energia por vez: [guia da ESP32-DevKitC, Espressif](https://documentation.espressif.com/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html).
- `EN` não pode ficar solto: [ficha do TPS63020, Texas Instruments](https://ti.com/document-viewer/TPS63021/datasheet/pin-configuration-and-functions-slvs9162933).
- Terminais e resistor do carregador: [guia do TP4056, Envistia](https://envistiamall.com/blogs/learn/tp4056-dw01a-5v-1a-18650-lithium-battery-dual-charger-module-with-protection-user-guide).
- Peças de energia: projeto da carcaça, de 28/12/2026.
