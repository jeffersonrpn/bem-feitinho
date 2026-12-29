# Lista de materiais do assistente

Tudo o que é preciso para montar um aparelho igual: o que comprar, o que conferir no anúncio e para que serve cada peça. A ligação dos fios está em [PINAGEM.md](PINAGEM.md).

## O que já foi testado

Situação em 28/12/2026. Leia antes de comprar.

| Parte | Situação |
| --- | --- |
| ESP32, tela, botões e programa | **Funcionam** em uma placa real, alimentada pelo USB. |
| Buzina com transistor | Planejada. Peças escolhidas pelos anúncios, ainda não testadas. |
| Bateria, carregador, placa de energia e chave | Planejados. Peças escolhidas pelos anúncios, ainda não testadas. |
| Carcaça impressa em 3D | Projetada, nunca impressa. **Os arquivos de impressão ainda não estão neste repositório.** |

Hoje dá para reproduzir por completo o aparelho de mesa, ligado pelo USB. Para o portátil, a lista abaixo é a melhor previsão até a primeira montagem.

## Eletrônica principal

| Qtd. | Peça | O que conferir | Para que serve |
| --- | --- | --- | --- |
| 1 | Placa NodeMCU ESP-32S V1.1, **38 pinos**, USB-C | 48,5 × 26 mm, fileiras de pinos a 23,5 mm uma da outra. A de 30 pinos tem outra posição de pinos e não cabe no berço da carcaça. | Processador e Wi-Fi |
| 1 | Módulo de tela TFT de 1,44", 128 × 128, ST7735, **com 4 botões** | Placa de 45 × 38 mm, furos de 3 mm a 41 × 34 mm, 12 pinos: `K1 K2 K3 K4 BLK CS DC RES SDA SCL VCC GND`. No verso está escrito `1.44-128X128 RGB-TFT`. | Imagem e botões |

Com essas duas peças, fios e um cabo USB-C de dados, o programa já roda.

**Busca:** `NodeMCU ESP-32S 38 pinos USB-C` e `TFT 1.44 128x128 ST7735 4 botões`.

## Energia

| Qtd. | Peça | O que conferir | Para que serve |
| --- | --- | --- | --- |
| 1 | Bateria LiPo 603040, 3,7 V, 2 fios, **com placa de proteção (PCM)** | 6 × 30 × 40 mm, até 45 mm de comprimento contando a proteção. Carga completa em 4,2 V, não 4,35 V. O anúncio diz 800 mAh; conte com cerca de 650. | Alimenta o aparelho |
| 1 | Carregador TP4056 **USB-C com proteção** | 28 × 17 mm. Precisa ter `B+`, `B-`, `OUT+` e `OUT-` separados. | Carrega a bateria |
| 1 | Placa buck-boost XL63070 (chip TPS63070), **versão de 3,3 V** | 30 × 16 mm, com pino `EN`. | Mantém 3,3 V firmes para a ESP32 e a tela |
| 1 | Resistor SMD **0603 de 4,02 kΩ**, 1% | Vem marcado `4021` ou `59B`. | Reduz a corrente do carregador |
| 1 | Chave deslizante SS12D00, 3 pinos em linha | Corpo de cerca de 8,5 × 4 mm e botão de 3 a 4 mm (G3 ou G4). | Liga e desliga, pelo pino `EN` |

**Busca:** `bateria LiPo 603040 3.7V com proteção`, `TP4056 USB-C com proteção`, `XL63070 3.3V`, `resistor SMD 0603 4.02K 1%` e `chave deslizante SS12D00`.

### Três cuidados na compra

- **A XL63070 também é vendida em 5 V e 9 V**, que podem queimar a ESP32 e a tela. Escolha 3,3 V e meça a saída antes de ligar.
- **O resistor do carregador é obrigatório.** O módulo vem com 1,2 kΩ e carrega a 1 A, demais para essa bateria. Faça a troca antes de ligar a bateria. Confira o **K**: `4R7` quer dizer 4,7 ohms, e com ele o carregador perde o limite de corrente.
- **Compre a bateria de um vendedor no Brasil.** Os [Correios proíbem](https://www.correios.com.br/enviar/proibicoes-e-restricoes) baterias de lítio em envio internacional. Não use bateria estufada, amassada ou sem proteção.

Se não achar o resistor de 4,02 kΩ, estes também servem. A corrente é calculada por 1200 ÷ resistência em kΩ:

| Resistor | Marca comum | Corrente de carga |
| --- | --- | --- |
| 3,9 kΩ | `392` ou `3901` | cerca de 308 mA |
| **4,02 kΩ** | `4021` ou `59B` | cerca de 299 mA |
| 4,7 kΩ | `472` ou `4701` | cerca de 255 mA |
| 5,1 kΩ | `512` ou `5101` | cerca de 235 mA |

## Buzina

A buzina é magnética, ao que tudo indica, e puxa corrente demais para o pino da ESP32. Por isso ela usa um transistor. **Não ligue essa buzina direto no P27.**

| Qtd. | Peça | O que conferir | Para que serve |
| --- | --- | --- | --- |
| 1 | Buzzer **passivo** avulso, 5 V, até 40 mA | Formato comum de 12 mm de diâmetro. O anúncio não dá as medidas. | Toca os avisos |
| 1 | Transistor NPN **BC337**, TO-92 | `BC337` gravado na peça. | Aciona a buzina |
| 1 | Diodo 1N4148 | Vidro, com uma faixa em uma ponta. | Protege o transistor |
| 1 | Resistor de 1 kΩ, 1/4 W | Marrom, preto, vermelho (5%). | Limita a corrente do P27 |
| 1 | Resistor de 10 kΩ, 1/4 W | Marrom, preto, laranja (5%). | Mantém a buzina quieta ao ligar |
| 1 | Placa perfurada, pedaço de 5 × 5 furos | Furos a 2,54 mm. O pedaço fica com 12,7 × 12,7 mm. | Base para as quatro peças |

**Busca:** `buzzer passivo 5V`, `transistor BC337`, `diodo 1N4148`, `kit resistores 1/4W` e `placa perfurada 5x7`.

- **Não servem:** buzzer "ativo" ou "com oscilador", que só faz um som fixo, e o transistor BC327, que é PNP.
- **Transistores alternativos:** PN2222A ou S8050. A ordem das pernas muda entre os modelos.
- **Alternativa sem transistor:** um piezo passivo de 12 mm, como o TDK PS1240, vai direto entre o P27 e o GND. Ele dispensa as outras cinco peças desta tabela.

## Fios e consumíveis

| Qtd. | Material | Uso |
| --- | --- | --- |
| cerca de 2 m | Fio de silicone flexível 28 AWG, em pelo menos duas cores | Todas as ligações. Se preferir separar, use 26 AWG na energia e 30 AWG nos sinais. |
| 1 rolo | Fita Kapton de 10 mm | Isolar as soldas |
| pouco | Solda para eletrônica e fluxo | Soldas |
| pouco | Cola | Prender a buzina, a plaquinha, a chave e os forros das orelhas |
| pouco | Espuma fina | Firmar a bateria, sem apertar |

## Carcaça

**Compre os parafusos e os insertos só depois de medir as placas**, porque o desenho ainda pode mudar. Compre-os antes de imprimir a frente, porque o furo dela segue a medida do inserto.

| Qtd. | Peça | Onde vai |
| --- | --- | --- |
| cerca de 81 g | Filamento PETG: creme na frente, laranja atrás, rosa nos botões e nas orelhas | Peças impressas |
| 11 | Parafuso autoatarraxante M2 × 6, cabeça de até 3,8 mm, sem flange | 2 na tela (lado dos pinos), 2 na travessa dos botões, 2 na trava da ESP32, 2 nas travas da placa de energia, 1 na garra do carregador e 2 na tampa da bateria |
| 2 | Parafuso autoatarraxante M2,5 × 6, cabeça de até 5,4 mm | Tela, no lado sem pinos |
| 2 | Parafuso de rosca métrica M2,5 × 10, cabeça abaulada (ISO 7380) | Fecham a carcaça pelas orelhas |
| 2 | Inserto de latão M2,5 × 5, para embutir a quente. O diâmetro externo varia, e o furo será ajustado ao inserto comprado. | Roscas nas orelhas |

As almofadinhas dos botões são impressas. A carcaça montada mede 80 × 95,5 × 30,6 mm.

### Meça antes de imprimir

- **Carregador:** comprimento e largura da placa, e quanto o USB-C passa da borda.
- **Placa de energia:** comprimento, largura, espessura, altura da bobina e vão entre os dois contatos de cada ponta.
- **Bateria:** comprimento, largura e espessura.
- **Buzina:** diâmetro, altura e comprimento dos pinos. O anel do projeto está em 12 mm.
- **Chave:** corpo e quanto o botão sai.
- **Inserto:** diâmetro externo.
- **Tela:** da borda esquerda até o centro do primeiro e do último botão.

## Ferramentas

- **Indispensáveis:** ferro de solda de ponta fina, multímetro, alicate de corte e cabo USB-C de dados.
- **Para a carcaça:** paquímetro, chave Phillips PH0, chave hexagonal de 1,5 mm (para os M2,5 × 10) e impressora 3D ou serviço de impressão.
- **Recomendada:** protoboard, para testar a buzina antes de soldar.

## Programa

| Item | Versão |
| --- | --- |
| Pacote ESP32 da Espressif | 3.3.12, placa "ESP32 Dev Module" |
| Adafruit GFX Library | 2.0.1 |
| Adafruit ST7735 and ST7789 Library | 1.12.0 |

Na Arduino IDE, abra `assistente.ino` e escolha **Ferramentas > Partition Scheme > Minimal SPIFFS (1.9MB APP with OTA/128KB SPIFFS)**. O programa não cabe na partição padrão.

O aparelho envia os tempos para o site definido por `API_SITE`, em `api.h`. Para usar um site próprio, publique a aplicação web deste repositório e troque esse endereço.

## Ordem sugerida

1. Monte a ESP32 e a tela com fios soltos e grave o programa. Essa parte já foi testada.
2. Meça e teste a buzina na protoboard, só com o USB da ESP32.
3. Meça as placas de energia, a bateria e a chave.
4. Troque o resistor do carregador e confira os 3,3 V, sem a bateria.
5. Compre os parafusos e os insertos, ajuste a carcaça às medidas e imprima.
6. Solde tudo pela [lista de conferência da pinagem](PINAGEM.md#ordem-da-solda-e-conferência), com a bateria por último.

Peça a alguém com experiência em baterias de lítio para conferir a parte de energia antes do primeiro uso.

## O que falta para uma cópia completa

- [ ] Publicar neste repositório os arquivos de impressão da carcaça.
- [ ] Testar a buzina, a energia e a chave com as peças reais.
- [ ] Corrigir esta lista com as medidas das peças que chegarem.
- [ ] Imprimir e montar a primeira carcaça.

## Fontes

- ESP32 e tela: medidas com paquímetro e fotos das placas do Jeff, em 28/12/2026.
- Energia, buzina e resistores: anúncios escolhidos pelo Jeff em 28/12/2026. A proteção, o comprimento e os 4,2 V da bateria foram confirmados pelo vendedor.
- Corrente de carga por resistor: [guia do TP4056, Envistia](https://envistiamall.com/blogs/learn/tp4056-dw01a-5v-1a-18650-lithium-battery-dual-charger-module-with-protection-user-guide), que traz 1 A com 1,2 kΩ e 300 mA com 4 kΩ. Os outros valores são calculados.
- Parafusos, insertos e filamento: projeto 3D da carcaça, de 28/12/2026.
- Versões do programa: [`assistente.yml`](../.github/workflows/assistente.yml), que compila cada pull request.
