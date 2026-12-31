---
name: video-mecanismo-3d
description: Produz vídeos curtos verticais em 3D que mostram como um objeto funciona por dentro, no estilo dos Shorts de curiosidades, do vídeo de referência ao MP4 final. Cobre separar referências em fotos com o segundo marcado, extrair estilo visual e de narrativa, achar a patente, listar e modelar peças, escrever o roteiro, narrar com o Voicebox, animar por contato sem peças se atravessando, mover a câmera como drone seguindo um gráfico de velocidade e renderizar sem granulado no Bloodshot. Use sempre que o usuário pedir um vídeo ou animação 3D de um objeto, mecanismo ou produto, enviar vídeos de referência para copiar o estilo, pedir "deixa parecido com estes vídeos", raio-X ou câmera lenta de uma máquina, câmera de drone, curva ou gráfico de velocidade, narração com Voicebox, ou reclamar de ruído e granulado num render, mesmo que peça só uma dessas etapas.
---

# Vídeo 3D de mecanismo

Responda no idioma do usuário, em frases curtas e sem jargão. Ele julga pelo que vê: mostre prévias cedo.

O usuário pode pedir só uma etapa. Faça essa etapa e pare. Se pedir o vídeo inteiro, siga a ordem abaixo; cada etapa
alimenta a próxima.

| Etapa | Ler | Resultado |
|---|---|---|
| 1. Referências | [referencias.md](references/referencias.md) | fotos com o segundo, `analise.md`, `estilo.md`, `narrativa.md` |
| 2. Objeto | [objeto.md](references/objeto.md) | patente em PDF, lista de peças, modelo 3D conferido |
| 3. Roteiro e voz | [voz.md](references/voz.md) | `roteiro.md`, narração, legendas |
| 4. Animação | [animacao.md](references/animacao.md) | `cena.py` sem atravessamentos nem movimento sem toque |
| 5. Câmera | [camera.md](references/camera.md) | um voo com a velocidade do gráfico |
| 6. Render | [render.md](references/render.md) | MP4 1080×1920 sem granulado |

Instalação de tudo: [instalar.md](references/instalar.md). Leia só quando for rodar algo que falta.

## Regras que valem sempre

- **Fala só com o Voicebox.** O usuário pediu isso para toda geração de voz. Se ele não rodar, diga o que falta em vez de
  trocar de ferramenta.
- **Nenhuma peça se move antes de ser tocada e nenhuma atravessa outra.** É o que faz o mecanismo parecer real. Meça com
  `scripts/confere.py`; no olho isso passa.
- **Um voo, sem cortes.** As referências viajam de um enquadramento ao outro.
- **Estilo sim, cópia não.** Use ritmo, câmera, luz e estrutura. Personagens, textos, cenários e a voz do narrador original
  ficam de fora. Fotos e vídeos de terceiros não vão para repositório público.
- **Conferir quadro a quadro** antes de entregar, em folhas de contato com `scripts/folha.py`.
- **Dizer o que não foi verificado.** Você não ouve o áudio: transcreve, mede e avisa. "Idêntico à referência" depende também
  de cenário e personagens; diga o que falta.

## Quando parar e perguntar

Siga sozinho com o que tem padrão óbvio e diga o que escolheu. Pergunte antes de gastar o render longo se faltar:
texto aprovado, voz, ou objeto. A narração vem antes da animação final porque **a fala define a duração de cada cena**.

## Scripts

| Script | Para quê |
|---|---|
| `separar.py` | vídeo → fotos com o segundo, folhas, cortes e medidas |
| `narra.py gera / monta / legenda` | narração e legendas a partir da tabela do roteiro |
| `filme.py` | leva peças, movimentos, câmera e materiais ao motor |
| `confere.py` | acha atravessamentos e peças que se movem sem toque |
| `curva.py` | lê a curva de velocidade da imagem de um gráfico |
| `voo.py` | câmera de drone com essa curva, e a medição que prova |
| `compila.sh`, `limpa.py` | compila o filme e renderiza sem granulado |
| `folha.py`, `grafico.py` | folhas de contato; gráfico por cima do vídeo |
| `exemplo/cena.py` | cena completa e pequena: copie para começar a sua |

Trabalhe numa pasta do projeto, com `PYTHONPATH` apontando para `scripts/`. Não edite os originais.

## Entrega

Mande o MP4 limpo e, se houve gráfico de velocidade, a versão com o gráfico por cima. Diga duração, resolução, se tem som,
o que foi conferido e o que ainda separa o vídeo das referências. Termine com as decisões que faltam, em perguntas curtas.
