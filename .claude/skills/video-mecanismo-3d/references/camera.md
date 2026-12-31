# Câmera de drone com gráfico de velocidade

O gráfico é de **velocidade**: a altura diz quão rápido a câmera vai, não onde ela está. A posição é a área acumulada sob a curva.

## Do gráfico para a curva

```sh
python3 scripts/curva.py grafico.png velocidade.csv --cor R,G,B --caixa x0,x1,y_zero,y_topo --fim-zero
```

Ache a cor da linha e os pixels dos eixos na imagem. Um marcador sobre a linha indica o instante mostrado, não o fim: a curva vai até o
fim do eixo. `--fim-zero` serve quando ela termina no zero. Sem gráfico, `assets/velocidade-sino.csv` é o sino que o usuário mandou:
sai parado, pico no meio, para no fim.

## O voo

```python
voo = Voo(pontos=[(x, y, z), ...], miras=[(0, alvo), (.5, alvo), (1, alvo)], dur=5, curva="velocidade.csv")
```

1. Comece parado diante da primeira ação e termine parado diante da última. O pico passa sobre a parte larga da cena.
2. As miras usam a **fração do caminho**, não o tempo. `voo.frac(t)` converte: ponha cada toque dentro do quadro no instante em que ocorre.
3. `voo.relatorio()` tem que mostrar diferença perto de zero para o gráfico. Leia também a coluna do giro: ela deve subir e descer
   junto. Girar rápido na chegada estraga a freada mesmo com a velocidade certa; mude o ponto final para ficar do lado de onde o voo vem.
4. `voo.folga(pecas, poses)`: 50 mm ou mais.
5. Lente fixa, sem zoom: quem se aproxima é a câmera. A inclinação nas curvas é automática e suave.

Faça uma prévia pequena com uns 20 quadros nos instantes dos toques e olhe a folha antes de qualquer render longo.
Para provar ao usuário: `grafico.sobre(voo, pasta_quadros, pasta_saida)`.
