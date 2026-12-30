# Frente Arduino: assistente

Esta pasta é o firmware do assistente pessoal. O resto do repositório é a aplicação web (Next.js).

## Limites entre as frentes

- O agente do Arduino altera somente `assistente/`.
- O agente da web não altera `assistente/`.
- As frentes só dependem uma da outra pela seção "Contrato" abaixo. Uma mudança no contrato é combinada com o Jeff antes de qualquer das duas implementar.
- Cada frente usa seu próprio branch e seu próprio pull request.
- Mudanças no clone do PC ficam sem commit até o Jeff conferir.

## Hardware (lido do código)

| Item | Ligação |
| --- | --- |
| Placa | NodeMCU ESP-32S V1.1, 38 pinos |
| Tela | ST7735 1.44", 128x128: CS 5, DC 16, RES 17, BLK 4, SCL 18, SDA 23 (SPI padrão da placa) |
| Botões | K1 = 32 (direita), K2 = 33 (confirmar), K3 = 25 (voltar), K4 = 26 (esquerda) |
| Buzzer | 27 |

`PINAGEM.md` é o guia de solda, com todos os fios e a energia. Ao mudar um pino no código, atualizar os dois.

`MATERIAIS.md` é a lista de compras para reproduzir o aparelho. Ao trocar uma peça, atualizar também.

Bibliotecas: Adafruit GFX, Adafruit ST7735; WiFi e Preferences vêm com o pacote ESP32.

## Arquivos

Tudo fica na raiz da pasta, para aparecer como abas na Arduino IDE.

- `assistente.ino`: lista de apps, menu, `setup` e `loop`
- `botoes.h`: pinos e a tarefa que lê os botões a cada 5 ms. O `loop` recebe os toques por `proximoEvento`.
- `ui.h`: tela, cores e peças comuns (título, cena, painel, caixa, lista)
- `desenhos.h`: gatinho, personas, ícones e cenários. É gerado por `node arte/gerar.mjs` a partir dos PNG de `arte/png/`. Não editar à mão.
- `arte/png/`: os desenhos originais. O Jeff os edita no Aseprite; não redesenhar nem gerar por cima sem ele pedir. `arte/README.md` traz tamanhos, regras e posições; atualizar quando uma posição mudar.
- `standby.h`: apaga a tela depois de um tempo sem toque
- `teclado.h`: teclado na tela
- `rede.h`: conexão Wi-Fi, sem telas. Não renomear para `wifi.h`, que no Windows se confunde com `WiFi.h`.
- `trabalho.h`: projetos, cronômetro e fila de partes, sem telas
- `estresse.h`: teste de estresse e diário da placa, pelo Monitor Serial, sem telas
- `sincronia.h`: pareamento, envios e lista de projetos, sem telas
- `app_*.h`: telas e botões. `app_cronometro.h` é o app "Hora do Crochê", `app_ajustes.h` é "Ajustes" e `app_site.h` é a opção "Sync" dentro de Ajustes.
- `api.h`: pedidos HTTPS ao site, em uma tarefa separada, e o leitor de JSON
- `testes/`: testes que rodam no computador. A Arduino IDE ignora esta pasta.

A pasta e o arquivo `.ino` precisam manter o mesmo nome.

## Convenções

- Nomes e textos em português.
- Cada app oferece entrar, evento e atualizar, e entra na lista `apps[]`. Hora do Crochê é o primeiro e Ajustes é sempre o último, porque a constante `AJUSTES` aponta para o fim da lista.
- O `loop` não pode ficar bloqueado: esperas usam `millis()`.
- Nenhuma senha, token ou chave no código. Ficam em Preferences.

## Interface: gatinho virtual

- O assistente é um gatinho. Cada app tem uma persona: agulha e novelo em Hora do Crochê, visor que copia em Sync, óculos e chave inglesa em Ajustes.
- `tft` é uma imagem na memória (32 KB de RAM). As telas desenham nela, e `mostrar()`, no fim do `loop`, envia ao painel só as linhas que mudaram. Usar `painelSt` direto faz a tela piscar.
- O painel recebe dados a no máximo 15 MHz (`PAINEL_HZ`), o limite do ST7735. A cada 3 s, `mostrar()` repete os comandos básicos e a imagem inteira, para o painel se recuperar de um erro no fio.
- O Monitor Serial (115200) mostra o motivo do reinício e a memória livre a cada 5 s.
- Usar as cores de `ui.h`, não as `ST77XX_*`.
- Um texto centralizado tem no máximo 20 letras.
- Um app novo precisa de um ícone 16x16 e de dois quadros do gato em `arte/png/`. O menu comporta quatro apps.
- Não há barra com os nomes dos botões. Eles fazem o mesmo em toda tela: ESQUERDA/CIMA, VOLTAR/CANCELAR, CONFIRMAR ("OK" nos textos) e DIREITA/BAIXO. Uma função que foge disso, como segurar um botão, precisa de um texto na própria tela.
- Ajustes e suas listas usam só `lista()`, sem gato nem cenário. As opções, em ordem: Wi-Fi, Sync, Standby e Pergunta.

### Standby (`standby.h`)

- Fica em Ajustes > Standby: 5, 10, 30 ou 60 segundos, ou nunca. Sem escolha, são 30 segundos. Preferences: `standby/seg` (0 = nunca).
- Apaga a luz (BLK, pino 4), e `mostrar()` deixa de enviar imagens. O resto do `loop` continua: os apps seguem desenhando em `tft`, porque `atualizar` também contém lógica.
- O toque que acorda é descartado inteiro em `botoes.h`, até o botão ser solto. O `loop` recebe só `ACORDAR`.
- Cada apito da pergunta do cronômetro esquecido acende a tela. Outro aviso que precise ser visto deve chamar `standbyAcordar()`.

### Telas de Hora do Crochê (`app_cronometro.h`)

- O app abre na lista: projetos em andamento, "Sem projeto" e "+ Novo projeto". O destaque segue o `id` do projeto, porque a lista pode mudar de ordem ao ser atualizada.
- Na lista, segurar OK em um projeto abre o teclado com o nome dele (UC-25). Segurar OK de novo, ou a tecla OK, guarda; segurar VOLTAR desiste. Depois de 2 segundos sem toque em um projeto, o título passa de "Qual projeto?" para "Segure OK: renomear".
- No cronômetro, OK inicia e pausa, segurar OK guarda, segurar VOLTAR apaga (só pausado), VOLTAR abre a lista e DIREITA pede para concluir o projeto.
- Se o projeto da parte aberta saiu da lista no site, o app abre direto no cronômetro, para a parte não ficar sem acesso.
- A pergunta do cronômetro esquecido é desenhada por `perguntaManter()`, no `.ino`, e cobre qualquer app. Com ou sem resposta, termina no cronômetro.
- A pergunta (amarela) e a pausa feita pelo aparelho (escura) não têm gato nem cenário, para não parecerem trabalho nem a pausa da pessoa, com o gato dormindo. A tela escura fica até a pessoa continuar, guardar ou apagar, mesmo depois de religar.
- `arte/telas.png` mostra as telas. Atualizar com `testes/telas/fotos/folha.png` quando uma tela mudar.

## Projetos e cronômetro (`trabalho.h`)

- "Parte" é um período cronometrado. Cada parte pertence a um projeto ou fica em "Sem projeto".
- As telas chamam as funções de `trabalho.h` e redesenham quando `trabVersao()` muda. Uma ação que devolve `false` não mudou nada, e `trabAviso()` traz o motivo.
- O tempo é gravado a cada minuto. Se faltar energia, volta pausado e perde no máximo o último minuto.
- Uma parte pausa sozinha ao chegar em 24 horas, o limite do contrato.
- Depois de 1, 2 ou 3 horas sem toque com o tempo correndo, `trabPergunta()` fica verdadeira. A pessoa escolhe em Ajustes > Pergunta, ou "Nunca"; sem escolha, é 1 hora. Sem resposta em 10 minutos, o tempo pausa e nada é apagado.
- `trabPausouSozinho()` diz que a pausa foi do aparelho: sem resposta, ou no limite de 24 horas.
- Total mostrado = total do site + partes na fila + parte atual.

Preferences:

| Espaço | Conteúdo |
| --- | --- |
| `cronometro` | `id`, `ms` e `fim` da parte atual; `proj`, o projeto escolhido; `novo`, o contador de nomes; `horas`, até perguntar (0 = nunca); `so`, se o aparelho pausou sozinho |
| `fila` | uma chave por parte (`0` a `39`): `uuid,segundos,fim,projeto` |
| `projetos` | uma chave por projeto (`0` a `29`): `uuid,segundos,marcas,nome` |
| `estresse` | uma chave por vez que a placa ligou (`0` a `5`), com os campos de `EstRegistro`; `teste`, se o teste está ligado |
| `site` | `token` e `recusada`, a última parte recusada com `400` |

- Nas marcas, `c` = falta criar no site, `n` = falta enviar o nome mudado aqui, `f` = falta concluir no site, `s` = saiu da lista do site com a parte ainda aberta.
- Até a versão 0.6.2, a fila era um texto só em `cronometro/fila`. `filaMigrar()` converte na primeira vez que a versão nova liga. Não remover.
- Ao mudar uma gravação, pensar no que acontece se a energia cair entre duas delas. O teste "energia caindo em qualquer gravação" confere isso.

## Teste de estresse e diário (`estresse.h`)

- Comandos no Monitor Serial (115200, com nova linha): `teste`, `fim` e `relatorio`.
- O teste usa o cronômetro de verdade e só desliga a pergunta do cronômetro esquecido. O limite de 24 horas continua. Termina com `fim` ou quando a parte é guardada ou apagada, e sobrevive a um reinício.
- O diário funciona sempre. Grava a cada 10 minutos (1 minuto no teste) quanto tempo a placa ficou ligada, o cronômetro, a memória, a maior pausa do loop e as quedas do Wi-Fi.
- O motivo do reinício de uma vez diz como a vez anterior terminou. Abrir o Monitor Serial costuma reiniciar a placa, e aparece como falta de energia.

## Consumo e desempenho

- `descansar()`, no fim do `loop`, para o processador até o próximo toque: no máximo 5 ms com a tela acesa e 100 ms com ela apagada.
- Com a tela apagada, o processador baixa de 240 para 80 MHz, menos durante um pedido ao site. Não usar menos de 80 MHz: o Wi-Fi para.
- Sem rede, o aparelho tenta conectar a cada 30 s com a tela acesa e a cada 5 min com ela apagada. Ao acender, tenta na hora.

## Sincronia (`sincronia.h`)

- Em Ajustes > Sync, a pessoa digita o código de 4 dígitos. Depois disso o envio é automático, um pedido por vez, sempre que houver Wi-Fi.
- Um item só sai da fila quando o site confirma o `id` dele. Após uma falha, a nova tentativa espera de 30 s a 16 min.
- Os nomes mudados vão depois das partes, para não tirar a vez de uma parte que falhou.
- A parte que falhou é sempre a próxima a ser enviada. Se outra fosse antes, o total devolvido poderia já incluir a que falhou.

## Testes

- `testes/rodar.sh` testa a lógica no computador, contra um site simulado e uma memória que pode encher ou perder energia. Precisa de `g++` com C++20.
- Cada caso de `testes/logica/testes.cpp` diz quais UC e RN cobre. Um caso novo de uso precisa de um teste.
- `testes/telas/rodar.sh` roda o sketch inteiro com a Adafruit GFX verdadeira e um site falso. `conferir.cpp` percorre cada caso de uso pelos botões, e `aleatorio.cpp` aperta tudo ao acaso. Os dois acusam letra fora da tela e painel diferente da memória. As fotos ficam em `testes/telas/fotos/`.
- O GitHub roda os testes e compila o programa em cada pull request que altera `assistente/`.

## Compilação

Conferido com o pacote ESP32 3.3.12, placa "ESP32 Dev Module". O programa tem cerca de 1,40 MB e não cabe na partição padrão (1,31 MB). Na Arduino IDE, usar Ferramentas > Partition Scheme > "Minimal SPIFFS (1.9MB APP with OTA/128KB SPIFFS)". As Preferences ficam na mesma posição, então o Wi-Fi salvo não se perde.

## Contrato com a web (versão 2.1)

O aparelho cronometra o trabalho, e o site guarda os projetos e o tempo oficial de cada um. O cálculo de preço continua só na web, e o aparelho nunca acessa o Supabase nem recebe chaves dele.

Endereço: `https://bem-feitinho.vercel.app`, sempre HTTPS com certificado validado. Corpo e resposta em JSON. Erros devolvem `{"erro": "<codigo>"}`.

Todos os pedidos, menos o de parear, levam `Authorization: Bearer <token>`. As respostas abaixo valem para todos eles:

| Resposta | Significado | O que o aparelho faz |
| --- | --- | --- |
| `400` `requisicao_invalida` | dados inválidos | não reenvia este item |
| `401` `token_invalido` | aparelho desconectado no site | mantém as filas e a lista, e pede novo pareamento |
| `500`, resposta desconhecida ou sem rede | falha temporária | mantém nas filas e tenta depois |

### Parear

`POST /api/dispositivo/parear`

```json
{"codigo": "4829"}
```

- O código tem **4 dígitos**, como texto (pode começar com zero). Vale 5 minutos e uma única vez. (Decisão do Jeff em 27/12/2026; antes eram 8 dígitos e 10 minutos.)
- `201` `{"token": "<43 caracteres>"}`: guardar em Preferences.
- `400` `requisicao_invalida`: formato errado.
- `404` `codigo_invalido`: código errado, vencido ou já usado. Pedir outro no site.
- `500` `erro_interno`: gerar outro código no site e tentar de novo.

### Listar projetos

`GET /api/dispositivo/projetos`

`200`:

```json
{"projetos": [{"id": "0d5f3c52-8a53-4a0e-9a55-1f6f0c3b7a11", "nome": "Manta azul", "segundos": 16200}]}
```

- Só projetos de crochê em andamento, no máximo 20, começando pelo usado mais recentemente. Sem projetos, a lista vem vazia.
- "Usado" é o mais recente entre a última parte, a criação e a reabertura.
- Cada projeto traz só estes três campos, nesta ordem (RN-07).
- `nome`: o **site** já envia pronto para a tela. Só ASCII de 0x20 a 0x7E, sem `"` nem `\`, sem acentos ("Croche"), com 1 a 30 caracteres. Se não sobrar nada (só emojis, por exemplo), envia `Projeto`. O nome completo continua no site.
- `segundos`: total oficial, a soma de todas as partes gravadas no site. Inteiro, 0 ou mais.

### Criar um projeto

`POST /api/dispositivo/projetos`

```json
{"id": "0d5f3c52-8a53-4a0e-9a55-1f6f0c3b7a11", "nome": "Projeto novo 3"}
```

- `id`: UUID criado no aparelho. Vale como identificador definitivo do projeto.
- `nome`: temporário, de 1 a 30 caracteres. O aparelho usa `Projeto novo N`, com um contador guardado em Preferences. Não depende do relógio nem do teclado. A pessoa muda o nome depois, no aparelho ou no site. Se ela já mudou no aparelho antes do envio, o projeto é criado com o nome novo.
- O projeto nasce em andamento e do tipo crochê.
- `201` `{"id": "..."}`: criado. Apaga da fila.
- `200` `{"id": "..."}`: já existia. O site não altera nada, para não desfazer um nome editado. Apaga da fila.

### Renomear um projeto

`POST /api/dispositivo/projetos/renomear`

```json
{"id": "0d5f3c52-8a53-4a0e-9a55-1f6f0c3b7a11", "nome": "Manta verde"}
```

- `nome`: de 1 a 30 caracteres. O aparelho envia no máximo 19, sem `"` nem `\`, sem espaços sobrando e sem acentos.
- `200` `{"id": "..."}`: renomeado. O aparelho tira a marca, a não ser que a pessoa tenha mudado o nome de novo durante o pedido.
- `404` `projeto_inexistente`: excluído no site. O aparelho tira a marca.
- Se `nome` é o que o aparelho já mostra para o projeto (sem acentos e cortado em 19 letras), o site responde `200` e mantém o nome completo.
- Se o nome mudou nos dois lados, vale o último que chegar ao site. Sem internet, o do aparelho chega quando a conexão volta.

### Concluir um projeto

`POST /api/dispositivo/projetos/concluir`

```json
{"id": "0d5f3c52-8a53-4a0e-9a55-1f6f0c3b7a11"}
```

- `200` `{"id": "..."}`: concluído, ou já estava. Apaga da fila.
- `404` `projeto_inexistente`: excluído no site. Apaga da fila.

### Enviar uma parte (sessão)

`POST /api/dispositivo/sessoes`

```json
{"id": "7b0c6c1e-6c55-4a53-9c39-2f3f5d1f8f0e", "segundos": 2700, "fim": 1798397297, "projeto": "0d5f3c52-8a53-4a0e-9a55-1f6f0c3b7a11"}
```

- `id`: UUID criado no aparelho.
- `segundos`: inteiro de 1 a 86400.
- `fim`: opcional. Fim da sessão em segundos Unix (UTC). Enviar só se o relógio já foi acertado por NTP. Sem ele, o site mostra a hora em que recebeu.
- `projeto`: opcional. Sem ele, a parte fica em "Sem projeto". Um aparelho com a versão antiga continua funcionando.
- O campo `projeto` nunca causa erro. Se o projeto não existe, foi excluído, é de outra conta ou o valor é inválido, o site grava a parte em "Sem projeto" (RN-04). Se está concluído, a parte entra no total dele.

`201` (gravada) ou `200` (esse `id` já existia; vale o primeiro envio):

```json
{"id": "7b0c6c1e-6c55-4a53-9c39-2f3f5d1f8f0e", "projeto": "0d5f3c52-8a53-4a0e-9a55-1f6f0c3b7a11", "total": 18900}
```

- `projeto`: onde a parte está agora no site, ou `null` em "Sem projeto".
- `total`: total oficial desse projeto, já com esta parte, ou `null`.
- O aparelho troca o total guardado do projeto por `total` e apaga a parte da fila. Ele nunca soma por conta própria uma parte já confirmada.

Uma sessão por requisição.

### Ordem dos envios

O aparelho faz um pedido por vez, sempre nesta ordem:

1. criações de projeto na fila;
2. partes na fila;
3. nomes mudados no aparelho;
4. conclusões na fila;
5. sem nada pendente, a lista de projetos.

Assim, uma parte nunca chega antes do projeto dela. A lista só é trocada com as filas vazias, então nenhuma parte é contada duas vezes (RN-03) e um projeto recém-criado ou recém-concluído não some nem volta.

- Se uma fila receber algo enquanto a lista está sendo pedida, a resposta da lista é descartada e pedida de novo depois.
- Total na tela = total guardado do site + partes na fila deste projeto + parte atual.
- Se o projeto da parte atual sair da lista (concluído ou excluído no site), a parte continua com o mesmo `projeto` e o nome continua na tela até ela ser guardada.
- Uma resposta de lista incompleta ou ilegível não apaga a lista guardada.
