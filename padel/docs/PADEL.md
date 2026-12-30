# The padel in this game, and where it comes from

Almost all of this was collected through web searches and their summaries, not by reading every document from start to end. Check a source before you quote it.
The FIP website refused my automated reader for its PDFs, so I have not read the rulebook itself. If you send me the PDF, I can check each line.

## Rules (FIP, in force from 1 January 2026)
Documents: [Rules of Padel](https://www.padelfip.com/wp-content/uploads/2025/12/FIP_Rules-of-Padel-1.pdf), [Star Point](https://www.padelfip.com/wp-content/uploads/2025/12/18-december_Star-Point_ENG.pdf), [tour rulebook](https://www.padelfip.com/wp-content/uploads/2026/04/EN-FIP-Promises-Tour-Rulebook-09_07_2026.pdf). Each rule has a test in `tests/rules_test.luau`.

Differences from your description:

| Your text | What I found | In the game |
|---|---|---|
| Side glass 3 m high and 4 m long | It is stepped: 3 m high for the first 2 m, then 2 m high for the next 2 m | Stepped |
| Change ends after odd games | Yes, and after every 6 points in a tie-break | Both |
| Dropping the racket loses the point | In an older document; not confirmed in the 2026 text | The referee knows the rule, but you cannot drop the racket |
| Play outside the court | Only where the court has the safety space for it | A match option in the code, on by default |
| You may reach over for a ball that is flying back | Not confirmed by my searches | As you wrote it |

Also in the game: the order of receivers stays the same for a whole set; a serve is played again if the receiver was not ready; the pair that did not start the tie-break serves first in the next set.

**Help in Assisted mode that is not in the rules:** the ball does not count when it touches your own body, a swing at your partner's serve return is ignored, the ball flies at 82 % speed, an early swing waits a moment, and with no input your feet drift to the ring. Advanced mode has none of this.

## Numbers used to tune the game
- Ball: 56.0 to 59.4 g, 6.35 to 6.77 cm, rebound 135 to 145 cm. [FIP Balls](https://www.padelfip.com/wp-content/uploads/2024/04/Balls.pdf)
- Professionals play about 9 to 12 shots a point; 43 % of points end within 4 shots. Men's shots: 40 % from the ground, 35 % volleys, 11 % after the wall smash and víbora, 8 % smash, 6 % bandeja. [University of Seville](https://idus.us.es/server/api/core/bitstreams/a5ff02c7-174c-4bf9-a17d-2cdbf348dd24/content)
- Club level: about 4.7 shots and 6.7 seconds a point. [PMC11359520](https://pmc.ncbi.nlm.nih.gov/articles/PMC11359520/), [Termedia](https://www.termedia.pl/Journal/-78/pdf-56017-10?filename=10_04725_Article.pdf)
- About 65 % of serves go to the glass, and each extra shot lowers the server's chance by about 4 %. [Mauro et al. 2025](https://pubmed.ncbi.nlm.nih.gov/40632516/)
- Smash speed: 133 km/h alone and 121 against opponents for semi-professionals; 125 and 105 for amateurs. [Study](https://www.researchgate.net/publication/337222385_Influence_of_the_opposition_on_overhead_smash_velocity_in_padel_players)
- A smash wins less the further you are from the net. [PMC7579567](https://pmc.ncbi.nlm.nih.gov/articles/PMC7579567/)

**My own estimates**, because I found no measurements: how much speed the ball keeps after glass, mesh and turf; how irregular the mesh is; speed of serves and volleys. A coach should judge these.

## Shots
- **x3** goes out over the 3 m side with topspin; **x4** goes out over the back wall. [Advanced shots](https://padel.folkup.fit/technique/advanced-shots/), [Elite Padel](https://elitepadel.com/smash/), [Kick smash](https://padelkin.com/guides/what-is-kick-smash)
- **Bandeja and víbora** keep the net; they are not for winning at once. [Bandeja](https://thepadelbrief.com/en/blog/how-to-do-bandeja-padel), [Comparison](https://padeli.com/bandeja-vibora-overhead-2026/)
- **Rulo** uses spin into the side wall; **gancho** is a hook on the other shoulder. Sources disagree about gancho. [Rulo](https://thepadelbrief.com/en/glossary/rulo), [Gancho](https://padeli.com/get-started/glossary/gancho/), [Tactics](https://padelguru.app/padel-video/shot-selection-rulo-vibora-and-gancho-tactics)
- **Contrapared** is the last resort, close to the glass, softly upwards. [Padelspain](https://www.padelspain.net/padel-amateur/10503/Como-hay-que-hacer-correctamente-la-bajada-de-pared-y-la-contra-pared/), [Padelstar](https://padelstar.es/tecnica-padel/contra-pared-golpe-de-padel/)
- **Double glass**: wait until the ball has left the second glass. [Zenith](https://zenithsports.com/como-ejecutar-una-doble-pared-efectiva-en-padel), [Padelpoint](https://www.tiendapadelpoint.com/defensa-doble-pared-padel)

## Tactics the bots and the coach use
The pair moves together. Net position is 2 to 3 m from the net. Lob to win the net back. Chiquita at the feet, then go forward. No lob from below the knee.
[Positions](https://padelmad.co.uk/gameplay/padel-court-positioning-guide/), [Reaching the net](https://padeltonic.net/padel-news/8722/reaching-the-net-in-padel-requires-smart-shot-selection-and-tactical-awareness/), [Chiquita](https://padelcoachai.app/blog/when-to-hit-chiquita-padel/), [Strategy](https://americano-padel.app/en/blog/padel-tactics-strategy-complete-guide/)

## Rackets
Round: control and a big sweet spot. Diamond: power, small sweet spot high up. Teardrop: between. 350 to 385 g. [Shapes](https://ukpadelguide.co.uk/blog/diamond-vs-round-vs-teardrop-padel-rackets/), [Choosing](https://www.studypadel.com/articles/how-to-choose-a-padel-racket)

## Does it train real padel?
It can train **reading and deciding**: where the ball goes after the glass, which shot, where to stand. A review of studies in many sports found clear gains in the lab and smaller but real gains in play ([PMC11505547](https://pmc.ncbi.nlm.nih.gov/articles/PMC11505547/)). A padel study links remembering court patterns with playing level ([study](https://diegomun.es/wp-content/uploads/2024/02/sequential-mapping-IJSPP-2023-0484.pdf)). Nobody has tested this game. It cannot train your stroke, legs or touch. Use it next to court time, not in place of it.
