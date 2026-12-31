# Mecanismo: ordem dos movimentos na animação

Vídeo: [toca-discos-camera-lenta.mp4](animacao/toca-discos-camera-lenta.mp4) (5 s, 150 quadros).

A ordem é a da seção "Como as peças trabalham juntas" de [pecas.md](pecas.md). O disco gira quatro vezes
mais devagar que o real (50° por segundo no lugar de 200°).

| Tempo | Quem empurra | O que se move |
|---|---|---|
| 0,25 s | O dedo encosta no botão | Botão gira 60° e liga |
| 0,60 s | Motor ligado | Polia, correia, prato, tapete, disco e selo, já encostados uns nos outros |
| 0,63 s | O sulco puxa a agulha | Braço, torre e empurrador giram para dentro |
| 0,6 a 1,8 s | Sinal da agulha | Cones vão e voltam |
| 1,80 s | O dedo encosta na alavanca | Came gira e sobe o elevador 3 mm |
| 1,84 s | O elevador encosta no braço | Braço sobe, a agulha sai do sulco e os cones param; o disco continua |
| 2,54 s | O dedo empurra a alavanca de volta | Came, elevador e braço descem |
| 2,94 s | A agulha volta ao sulco | Braço gira de novo e os cones voltam |
| 3,66 s | O empurrador encosta na chave | A lâmina cede |
| 4,10 s | A lâmina aperta a chave | Motor desligado |
| 4,70 s | Atrito | Tudo parado |

As outras peças da lista ficam paradas: nada as toca nesta sequência. O contrapeso anda junto com o braço.

## Regras conferidas

- `animacao/confere.py`: calcula o volume em comum entre as peças em 301 instantes (dois por quadro).
- `animacao/causa.py`: a cada 1/120 s, mede a distância entre a peça que se move e a que a empurra.
  O limite é 0,06 mm; no pino do braço é 0,11 mm, por causa da folga de projeto de 0,1 mm.

## Corrigido no caminho

- O braço começava a subir cerca de 1 mm antes de o elevador encostar nele. O trilho do elevador ficou mais alto.
- Com isso o braço subia demais e batia na tampa fechada. O ressalto do came passou de 4 para 3 mm.
- A lâmina da chave era rígida. Na animação ela tem dobradiça e cede cerca de 3°. Também ficou 4 mm maior, para o empurrador não pegar só a quina.
- O disco ganhou um sulco que passa sob a agulha em todos os quadros.

## Simplificado

- O motor chega à velocidade em 0,1 s de tempo real, mais rápido que um motor de verdade.
- O sulco final aproxima a agulha do centro mais depressa que o de um disco real, para caber em 5 s.
- Os cones vibram 5 vezes por segundo no vídeo, para o olho acompanhar.
- O som vai da agulha aos cones por sinal elétrico, e o motor liga e desliga do mesmo jeito: são os únicos
  passos sem toque. O dedo é uma forma simples.

## Refazer

```sh
export STL=pasta-com-as-pecas-em-stl BLOODSHOT=pasta-do-bloodshot
python3 animacao/confere.py && python3 animacao/causa.py
python3 animacao/exporta.py $BLOODSHOT/target/toca
# toca_discos.blood vai em $BLOODSHOT/src/examples/flagship/ e é compilado com ./scripts/bloodshot build toca_discos
python3 animacao/comp.py 0-149 720x1280 10 target/toca/final
```
