# Roteiro e voz

## `roteiro.md`

A tabela é lida pelos scripts. Mantenha as três primeiras colunas:

```markdown
| # | Tempo | Fala | Imagem | Já temos? |
|---|---|---|---|---|
| 1 | 0-5 s | Se você caísse dentro de um disco, ficaria preso num corredor. | Pessoa minúscula entre paredes | Não |
```

Seis a oito falas, perto de 160 palavras por minuto, uma ideia e uma imagem por fala. Confira cada fato e anote a conta ou a
fonte embaixo. Se um fato vale só para o nosso modelo, anote também.

## Narração

Com o servidor do Voicebox ligado ([instalar.md](instalar.md)):

```sh
python3 scripts/narra.py gera roteiro.md voz/dora --voz pf_dora
python3 scripts/narra.py monta roteiro.md voz/dora --pausas 4:0.6,6:0.6
python3 scripts/narra.py legenda roteiro.md voz/dora
```

- Uma fala por arquivo: dá o tempo exato de cada cena e permite refazer só uma.
- `gera` transcreve de volta e mostra as diferenças. Troca entre palavras parecidas é sinal de pronúncia fraca. A mesma transcrição
  pode errar sozinha; teste também a faixa montada.
- Pausa maior antes da virada e da conclusão.
- Vozes prontas em português (do Brasil): `pf_dora`, `pm_alex`, `pm_santa`. Ofereça duas para escolher.
- A voz criada por descrição (Qwen VoiceDesign) saiu lenta, engoliu palavras e levou minutos sem placa de vídeo. As prontas levam segundos.
- Clonar voz só com permissão da própria pessoa. Nunca a do narrador das referências.

Depois, corrija a coluna Tempo do roteiro com `tempos.json`: a fala manda na duração das cenas.
Legendas: 1 a 4 palavras, brancas, grossas, com contorno escuro, a uns 78% da altura.
