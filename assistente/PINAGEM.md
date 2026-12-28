# Pinagem e solda do assistente

A tela, os botões e a buzina usam 11 pinos de sinal da ESP32, já definidos no programa (versão 0.10.0). A parte de energia ainda é um plano, porque as peças não foram compradas.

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

## Buzina

| Na buzina | Na ESP32 |
| --- | --- |
| um terminal (o `+`, se houver marca) | P27 |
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

Os três GND seguros da ESP32 são ligados entre si, então você pode dividir os fios entre eles. Não use o GND vizinho do 5V, como explica a seção seguinte.

## Onde soldar na ESP32

**Vista pelo lado do chip, com o USB para baixo.** É por esse lado que você solda, porque na carcaça a ponta dos pinos fica dentro de canaletas no fundo. Não corte os pinos da ESP32.

Esse lado não tem os nomes dos pinos. Conte a partir da antena, que fica em cima: o número é o mesmo dos dois lados da placa. Para conferir a contagem, o pino 16 é o único com solda quadrada em cada fileira, e o botão EN fica à esquerda do USB.

Os nomes estão impressos no verso, onde a esquerda e a direita se invertem. Confira cada um antes de soldar.

![Foto da ESP32 pelo lado do chip, com os pinos numerados](arte/pinagem-esp32.jpg)

| Nº | Esquerda | Usado por | Direita | Usado por |
| --- | --- | --- | --- | --- |
| 1 | **3V3** | energia e VCC da tela | **GND** | negativo |
| 2 | EN | | **P23** | tela, SDA |
| 3 | SVP | | P22 | |
| 4 | SVN | | TX | |
| 5 | P34 | | RX | |
| 6 | P35 | | P21 | |
| 7 | **P32** | botão K1 | **GND** | negativo |
| 8 | **P33** | botão K2 | P19 | deixar livre |
| 9 | **P25** | botão K3 | **P18** | tela, SCL |
| 10 | **P26** | botão K4 | **P5** | tela, CS |
| 11 | **P27** | buzina | **P17** | tela, RES |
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
| Se o GND ao lado do 5V é mesmo GND | Só por segurança: o guia não usa esse pino. Com a placa sem energia, meça a continuidade entre ele e outro GND. |
| Como é o `EN` da placa TPS63020 comprada | Define a ligação da chave. |

## Fontes

- Sinais: `ui.h` (tela), `botoes.h` (botões) e `assistente.ino` (buzina).
- Pinos 18, 19 e 23: [definição da placa no pacote ESP32 3.3.12](https://github.com/espressif/arduino-esp32/blob/3.3.12/variants/esp32/pins_arduino.h).
- Nomes e posições dos pinos: fotos das placas, dos dois lados da ESP32, enviadas pelo Jeff em 28/12/2026.
- Pino CMD ao lado do 5V: [ficha da NodeMCU-32S](https://www.espboards.dev/esp32/nodemcu-32s/) e [relato de placa que não iniciou](https://wjwickham.com/posts/CMD-and-GND-on-ESP32-Boards).
- Uma única fonte de energia por vez: [guia da ESP32-DevKitC, Espressif](https://documentation.espressif.com/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html).
- `EN` não pode ficar solto: [ficha do TPS63020, Texas Instruments](https://ti.com/document-viewer/TPS63021/datasheet/pin-configuration-and-functions-slvs9162933).
- Terminais e resistor do carregador: [guia do TP4056, Envistia](https://envistiamall.com/blogs/learn/tp4056-dw01a-5v-1a-18650-lithium-battery-dual-charger-module-with-protection-user-guide).
- Peças de energia, lado da solda e folgas: projeto da carcaça, de 28/12/2026.
