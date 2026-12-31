# Vídeos de referência

```sh
apt-get install -y ffmpeg python3-numpy python3-pil fonts-dejavu-core
python3 referencias/separar.py video.mp4 --nome nome-da-referencia
```

Use `--fps 4` para vídeos curtos ou rápidos e `--corte 0.2` se algum corte escapar.
Para gravações de tela, limitar o tempo e tirar a interface do aplicativo:

```sh
python3 referencias/separar.py gravacao.mp4 --nome nome --fps 4 --ate 7 \
  --recorte 670:1012:113:32 --tapar 52:150:0:864
```

Os números são largura:altura:x:y em pixels e mudam com o aparelho. Se algo passar na frente da lente e
for marcado como corte, repetir com `--corte 1`, que desliga a detecção.

O resultado fica em `referencias/nome-da-referencia/`.

## Análise

Depois de separar, abrir todas as fotos (não só as folhas) e escrever `analise.md` na mesma pasta:

1. **Foto por foto**, com o segundo de cada uma:
   - câmera: plano, ângulo, altura, lente aparente, foco e movimento em relação à foto anterior;
   - luz: direção, dureza, contraste, fontes visíveis;
   - cores: paleta, temperatura, saturação.
2. **Tempo**: duração de cada cena, ritmo dos cortes, onde acelera ou respira.
3. **O que se repete**: enquadramentos, movimentos, cores, objetos, transições, textos.
4. **Resumo**: as regras do estilo, prontas para usar em um vídeo novo.

Os números vêm de `fotos.csv` e `cenas.csv`. O que for julgamento visual (lente, movimento de câmera)
deve ser escrito como estimativa. Conferir nas fotos os cortes detectados: fusões podem escapar e
flashes podem contar como corte.

`fotos/` e `folhas/` ficam fora do Git porque o repositório é público.

## Referências analisadas

- [Estilo em comum](estilo.md): câmera, luz, cor
- [Narrativa em comum](narrativa.md): estrutura, frases, ritmo
- [Ciclope e o marshmallow](ciclope-marshmallow/analise.md)
- [Máquina de moedas](maquina-de-moedas/analise.md)
- [Bloco de gelo](bloco-de-gelo/analise.md)

## Produtos em 3D

- [Toca-discos](toca-discos/pecas.md): patentes, lista de peças, movimentos e modelo.
  [Roteiro](toca-discos/roteiro.md) no estilo das referências.
