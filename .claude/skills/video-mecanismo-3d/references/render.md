# Render

```sh
export MOTOR=/caminho/bloodshot
scripts/compila.sh                                                     # uma vez
python3 cena.py exporta
FIM=360x640 python3 scripts/limpa.py 0,20,40 540x960 8 previa          # segundos por quadro
FIM=1080x1920 python3 scripts/limpa.py 0-149 1440x2560 8 final         # em segundo plano
ffmpeg -framerate 30 -i final/q%03d.png -c:v libx264 -crf 15 -preset slow -pix_fmt yuv420p \
  -vf scale=out_color_matrix=bt709 -colorspace bt709 -movflags +faststart video.mp4
```

Com 4 núcleos e sem placa de vídeo, cada quadro final levou uns 21 s; 150 quadros, perto de 1 hora. Meça os primeiros e diga o tempo ao
usuário. Repetir o comando continua de onde parou. Se a cena mudar, use outra pasta de saída: quadros prontos não são refeitos.
`REFAZ=1` refaz só a cor.

## De onde vem o granulado

| Sintoma | Causa | Solução aplicada |
|---|---|---|
| Pontinhos brancos em metal e verniz | poucas amostras de luz | Open Image Denoise, guiado pela cor e pelo relevo das peças |
| Sujeira parada, como vidro sujo | mesmo sorteio em todo quadro | sorteio muda a cada quadro |
| Bordas serrilhadas ou felpudas | limpeza na resolução final | renderizar a 1,33× e reduzir |
| Imagem cinzenta e lavada | casca meio transparente, luz fraca | casca a zero; sol quente e concentrado, céu azul |

Só aumentar amostras custa muito mais e ainda deixa pontos.

## Aproximar da referência

Compare lado a lado, em tamanho real, e meça brilho (percentis 5, 50 e 95) e saturação dos dois. Ajuste por `EXPO` e `SAT`; o chão, por `fundo` em
`exporta`; luzes, em `assets/mecanismo_filme.blood`. Chão saturado demais engole peças da mesma cor. Textura do chão leve e larga: a fina parece ruído.
O borrão de movimento é real (obturador de 180°), da câmera e das peças.

## Conferir o final

- Todos os quadros em folhas de 50, com `folha.py pasta 0,1,2,... 200 10 folha.jpg`.
- Três quadros vizinhos quase parados, lado a lado: a mudança no fundo deve ficar abaixo de 1 em 255.
- `ffprobe`: duração, quadros e tamanho. Olhe também um quadro inteiro em tamanho real.
