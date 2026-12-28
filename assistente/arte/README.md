# Desenhar o gatinho e os cenários

Os desenhos do aparelho são os arquivos PNG de `png/`. Edite no Aseprite, rode um comando e grave a placa.

1. No Aseprite, abra um PNG de `assistente/arte/png/`, desenhe e salve por cima, com o mesmo nome e tamanho. Para trabalhar com camadas, guarde também um `.aseprite` fora de `png/` e exporte o PNG no final.
2. No terminal, na pasta do projeto: `node assistente/arte/gerar.mjs`. Ele atualiza `desenhos.h`. Se um desenho tiver problema, ele diz qual arquivo e onde, e não altera nada.
3. Na Arduino IDE, grave a placa como sempre, com a partição Minimal SPIFFS.

## Arquivos

| Arquivo | Tamanho | Onde aparece |
| --- | --- | --- |
| `cenario-menu` | 128x128 | menu |
| `cenario-cronometro` | 128x128 | cronômetro |
| `cenario-conversa` | 128x128 | Sync, avisos e perguntas com a caixa de texto embaixo |
| `gato-croche-1`, `-2`, `-3` | 58x48 | crochetando, na ordem 1, 2, 3, 2. O menu usa 1 e 2, e o quadro 1 aparece parado antes de iniciar |
| `gato-croche-pausa` | 58x48 | cronômetro pausado |
| `gato-sync-1`, `-2` | 58x48 | Sync |
| `gato-ajustes-1`, `-2` | 58x48 | Ajustes no menu. O quadro 1 aparece também nos avisos |
| `icone-croche`, `icone-ajustes` | 16x16 | botões do menu |

## Regras

- Gato e ícones têm fundo transparente. Cenários são pintados por inteiro.
- Cada pixel é opaco ou vazio, sem meia transparência.
- Todos os desenhos juntos usam até 255 cores. A tela tem menos tons que o computador, então cores muito parecidas podem ficar iguais.

## O que fica por cima

O canto de cima, à esquerda, é x=0, y=0. O código desenha por cima do cenário:

| Tela | Canto do quadro do gato | Áreas cobertas |
| --- | --- | --- |
| Menu | 35,47 | título em y 2 a 16, botões em y 99 a 125 |
| Cronômetro | 35,35 | título e tempo em y 1 a 36, textos a partir de y 89 |
| Sync | 0,23 | título em y 1 a 14, feixe à direita, caixa em y 75 a 124 |
| Avisos | 4,23 | título em y 1 a 14, balão à direita, caixa em y 75 a 124 |
| Criar e concluir projeto | 14,23 | título em y 1 a 14, balão à direita, caixa em y 75 a 124 |

O feixe do Sync sai do visor do gato, em x=44, y=43 da tela, que é x=44, y=20 no quadro.

Mudar o tamanho do gato, a posição, a quantidade de quadros ou a velocidade é mudança de código, em `ui.h`, `app_*.h` e `gerar.mjs`.
