# Animação

Copie `scripts/exemplo/cena.py`: um dedo empurra uma alavanca, que empurra um bloco. Tem tudo o que uma cena precisa.

```sh
python3 cena.py confere    # segundos
python3 cena.py exporta    # grava em $MOTOR/target/mecanismo
```

## Fazer o movimento sair do contato

Calcule a posição da peça empurrada a partir da peça que empurra, no instante em que as superfícies se encontram. Não anime as
duas por tempos separados: elas se afastam ou se atravessam no meio do caminho.

- Deixe 0,03 mm entre as superfícies: invisível, e evita falso atravessamento.
- Contato entre formas complexas: ache o ponto por bisseção, testando colisão, e guarde numa tabela.
- Entrada e saída suaves (`ss`). Velocidade reduzida no que gira: um disco a 1/4 da velocidade ainda se lê como girando.
- Escreva `mecanismo.md` com tempo, quem empurra e o que se move.

## Conferir

`confere.atravessa` mede volume em comum em 301 instantes. `confere.causa` exige alguém encostado em toda peça que começa a se mover:
declare `empurra = {"peça": ["quem empurra"]}` e, em `livres`, o que se move sozinho (dedo, motor).

**Teste o próprio teste:** prenda uma peça ou adiante um movimento de propósito e veja se ele reclama. No exemplo desta skill, foi assim
que se viu que a alavanca nem chegava ao bloco. Aprovar tudo pode significar que nada se toca.

Ignore só contatos permanentes de projeto (eixo na bucha) e diga quais ignorou.

## Raio-X

Cada peça tem `camadas`: casca 1, interna 7, e 5 para a que o raio-X esconde. `pesos(t)` mistura inteiro, raio-X e sem casca.
Leve o peso da casca até zero: um resto de 12% deixou um véu cinzento no vídeo inteiro e dobrou o tempo de render.
