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
| Placa | ESP32 (o modelo exato não está no código) |
| Tela | ST7735 1.44", 128x128: CS 5, DC 16, RES 17, BLK 4 |
| Botões | K1 = 32 (direita), K2 = 33 (confirmar), K3 = 25 (voltar), K4 = 26 (esquerda) |
| Buzzer | 27 |

Bibliotecas: Adafruit GFX, Adafruit ST7735; WiFi e Preferences vêm com o pacote ESP32.

## Arquivos

Tudo fica na raiz da pasta, para aparecer como abas na Arduino IDE.

- `assistente.ino`: lista de apps, menu, `setup` e `loop`
- `botoes.h`: pinos e `lerEvento`
- `icones.h`: ícones do menu
- `ui.h`: tela, título, rodapé e lista
- `teclado.h`: teclado na tela
- `rede.h`: conexão Wi-Fi, sem telas. Não renomear para `wifi.h`, que no Windows se confunde com `WiFi.h`.
- `app_*.h`: um arquivo por app (Ajustes, Cronômetro, Site, Tela)
- `api.h`: pedidos HTTPS ao site, em uma tarefa separada

A pasta e o arquivo `.ino` precisam manter o mesmo nome.

## Convenções

- Nomes e textos em português.
- Cada app oferece entrar, evento e atualizar, e entra na lista `apps[]`. Ajustes precisa continuar na posição 0.
- O `loop` não pode ficar bloqueado: esperas usam `millis()`.
- Nenhuma senha, token ou chave no código. Ficam em Preferences.

## Cronômetro

- OK inicia e pausa. Segurar OK guarda a sessão. Segurar VOLTA apaga, só com o tempo pausado.
- O tempo continua correndo fora do app; um ponto amarelo aparece no menu.
- O tempo é gravado a cada minuto. Se faltar energia, volta pausado e perde no máximo o último minuto.
- Preferences `cronometro`: `id` e `ms` da sessão atual, e `fila` com uma linha `uuid,segundos[,fim]` por sessão (máximo de 40).
- Uma sessão pausa sozinha ao chegar em 24 horas, o limite do contrato.

## Site

- No app Site, a pessoa digita o código de 4 dígitos. Depois disso o envio é automático, uma sessão por vez, sempre que houver Wi-Fi.
- Uma sessão só sai da fila quando o site confirma o `id` dela. Após uma falha, a nova tentativa espera de 30 s a 16 min.
- Uma sessão recusada com `400` sai da fila; só a última fica guardada, em `recusada`.
- Preferences `site`: `token` e `recusada`.

## Compilação

Conferido com o pacote ESP32 3.3.12, placa "ESP32 Dev Module". O programa tem cerca de 1,34 MB e não cabe na partição padrão (1,31 MB). Na Arduino IDE, usar Ferramentas > Partition Scheme > "Minimal SPIFFS (1.9MB APP with OTA/128KB SPIFFS)". As Preferences ficam na mesma posição, então o Wi-Fi salvo não se perde.

## Contrato com a web

O aparelho cronometra o trabalho; no site, a pessoa escolhe as sessões e o total preenche o tempo da calculadora. O cálculo de preço continua só na web, e o aparelho nunca acessa o Supabase nem recebe chaves dele.

Endereço: `https://bem-feitinho.vercel.app`, sempre HTTPS com certificado validado. Corpo e resposta em JSON. Erros devolvem `{"erro": "<codigo>"}`.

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

### Enviar uma sessão

`POST /api/dispositivo/sessoes`, com `Authorization: Bearer <token>`

```json
{"id": "7b0c6c1e-6c55-4a53-9c39-2f3f5d1f8f0e", "segundos": 2700, "fim": 1798397297}
```

- `id`: UUID criado no aparelho.
- `segundos`: inteiro de 1 a 86400.
- `fim`: opcional. Fim da sessão em segundos Unix (UTC). Enviar só se o relógio já foi acertado por NTP. Sem ele, o site mostra a hora em que recebeu.

| Resposta | Significado | O que o aparelho faz |
| --- | --- | --- |
| `201` `{"id": "..."}` | gravada | apaga da fila |
| `200` `{"id": "..."}` | esse `id` já existia; vale o primeiro envio | apaga da fila |
| `400` `requisicao_invalida` | dados inválidos | não reenvia |
| `401` `token_invalido` | aparelho desconectado no site | mantém a fila e pede novo pareamento |
| `500` ou sem rede | falha temporária | mantém na fila e tenta depois |

Uma sessão por requisição.
