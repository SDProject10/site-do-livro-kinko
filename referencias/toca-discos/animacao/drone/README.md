# Câmera de drone com a curva de velocidade

Vídeos: [final](toca-discos-drone.mp4) e [com o gráfico por cima](toca-discos-drone-grafico.mp4).

Um voo só, sem cortes, com 5 s. A câmera sai parada, acelera até o meio, freia e termina parada.
A curva veio dos pixels do gráfico de referência (`velocidade.csv`: tempo e velocidade, os dois de 0 a 1).

- **Posição:** em cada quadro, a câmera já voou a fração do caminho igual à área acumulada sob a curva.
- **Mira:** depende da mesma fração, então o giro da vista também começa e termina parado.
- **Inclinação:** o drone tomba para dentro da curva, até 7°, e volta a zero nas pontas.
- **Lente:** abertura fixa de 40° na vertical. Nada de zoom: quem se aproxima é a câmera.
- **Folga:** a câmera passa a pelo menos 60 mm de qualquer peça (`folga.py`).

| Tempo | Onde está |
|---|---|
| 0 a 0,8 s | Quase parado diante do botão, que o dedo gira |
| 0,8 a 1,8 s | Sobe; a caixa some e o raio-X mostra a correia sob o disco |
| 1,8 a 3,0 s | Velocidade máxima por cima do disco; o dedo empurra a alavanca |
| 3,0 a 4,1 s | Contorna o braço e desce |
| 4,1 a 5,0 s | Para diante da chave, já apertada |

O movimento das peças é o mesmo de [mecanismo.md](../../mecanismo.md). `drone.py` imprime a velocidade medida ao lado da
do gráfico. Os scripts usam os de `animacao/` e devem ficar na mesma pasta que eles para rodar; `exporta_drone.py`
só combina com `toca_discos_drone.blood`.

## Imagem sem granulado

`FIM=1080x1920 python3 limpa.py 0-149 1440x2560 8 SAIDA` (precisa de `pip install oidn tbb OpenEXR scipy`).

1. Renderiza a 1440×2560 e salva a luz crua, mais a cor e o relevo de cada peça.
2. O Open Image Denoise tira o ruído usando a cor e o relevo como guia, sem apagar bordas nem letras.
3. Aplica contraste, brilho suave e saturação, e reduz para 1080×1920, o que alisa as bordas.

O obturador de 180° dá borrão de movimento real à câmera e às peças. A luz segue as referências: sol quente e concentrado,
céu azul, chão escuro com manchas leves. A caixa some de vez aos 0,9 s; antes ela deixava um véu cinzento.
