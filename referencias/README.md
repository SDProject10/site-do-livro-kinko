# Vídeos de referência

```sh
apt-get install -y ffmpeg python3-numpy python3-pil fonts-dejavu-core
python3 referencias/separar.py video.mp4 --nome nome-da-referencia
```

Use `--fps 4` para vídeos curtos ou rápidos e `--corte 0.2` se algum corte escapar.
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
