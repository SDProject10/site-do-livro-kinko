import sys,os
P=sys.argv[1]
def w(n,s): open(f"{P}/{n}.part.txt","w").write("partdown 3\n"+s.strip()+"\n")
O='frame base = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])'
SX,SY=-48,42      # eixo do prato
AX,AY=150,150     # pivô do braço
CAP="rect(440 mm, 410 mm, corner: 26 mm)"
w("caixa",f'''part "Caixa de madeira" {{
  material "Walnut-veneered MDF" (density: 750 kg/m3)
  color "#5a3424"
  made by cnc_router then glue
  param wall = 8 mm in 6..12 mm "Espessura da parede"
  // A caixa vista na foto: retângulo com cantos redondos
  // rough: a altura não aparece na foto; 66 mm é estimativa
  sketch planta on xy(10 mm) {{ outline = {CAP} }}
  corpo = extrude(planta, 66 mm)
  // Vazio que recebe a mecânica
  vazio = shell(open: corpo.top, wall: wall)
  // Furos dos parafusos que prendem o painel por baixo
  furos_parafuso = hole(corpo.bottom, at: [[-196 mm, 96 mm], [196 mm, 96 mm], [-196 mm, -184 mm], [196 mm, -184 mm], [0, 184 mm], [0, -184 mm]], d: 3.4 mm, counterbore_d: 8 mm, counterbore_depth: 4 mm)
  // Saídas de som e entrada de energia, atrás
  furos_traseiros = hole(corpo.back, at: [[-60 mm, 36 mm], [-80 mm, 36 mm], [-110 mm, 36 mm]], d: 10.4 mm, depth: 12 mm)
  {O}
}}''')
w("pe",'''part "Pé de borracha" {
  material "Rubber" (density: 1150 kg/m3)
  color "#2f2c2a"
  bought
  designation "Rubber foot 32 mm x 10 mm"
  // Amortece a vibração que vem do móvel
  sketch perfil on xz { meia = polygon([[0, 0], [14 mm, 0], [16 mm, 10 mm], [0, 10 mm]]) }
  corpo = revolve(perfil, axis: y)
  frame topo = place(corpo.top, at: [0, 0])
}''')
w("painel",f'''part "Painel superior" {{
  material "Walnut-veneered MDF" (density: 750 kg/m3)
  color "#5a3424"
  made by cnc_router then drill
  // Tampo onde tudo é montado
  sketch planta on xy(76 mm) {{ outline = {CAP} }}
  tampo = extrude(planta, 4 mm)
  borda = fillet(edges(tampo.top, tampo.sides), 1.5 mm)
  // Colunas que descem até o fundo da caixa
  sketch colunas_planta on tampo.bottom {{ colunas = repeat(circle(d: 10 mm), at: [[-196 mm, 96 mm], [196 mm, 96 mm], [-196 mm, -184 mm], [196 mm, -184 mm], [0, 184 mm], [0, -184 mm]]) }}
  colunas = extrude(colunas_planta, 58 mm)
  // Aberturas dos dois alto-falantes
  sketch furos on xy(80 mm) {{
    a = circle(d: 58 mm, center: [-170 mm, -153 mm])
    b = circle(d: 58 mm, center: [170 mm, -153 mm])
    mancal = circle(d: 14.2 mm, center: [{SX} mm, {SY} mm])
    motor = circle(d: 20 mm, center: [-126 mm, 120 mm])
    volume = circle(d: 7 mm, center: [83 mm, -155 mm])
    braco = circle(d: 14 mm, center: [{AX} mm, {AY} mm])
    alavanca = slot(from: [186 mm, 86 mm], to: [186 mm, 112 mm], width: 7 mm)
  }}
  aberturas = cut(furos, depth: 4 mm)
  // Guia que mantém o elevador do braço na vertical
  sketch guia_planta on xy(80 mm) {{ guia = circle(d: 14 mm, center: [127.2 mm, 98.8 mm]) }}
  guia = extrude(guia_planta, 9 mm)
  sketch guia_furo on xy(89 mm) {{ f = circle(d: 6.4 mm, center: [127.2 mm, 98.8 mm]) }}
  furo_guia = cut(guia_furo, depth: 13 mm)
  {O}
  frame eixo_prato = place(origin: [{SX} mm, {SY} mm, 80 mm], z: [0, 0, 1], x: [1, 0, 0])
  frame eixo_polia = place(origin: [-126 mm, 120 mm, 80 mm], z: [0, 0, 1], x: [1, 0, 0])
  frame eixo_braco = place(origin: [{AX} mm, {AY} mm, 80 mm], z: [0, 0, 1], x: [1, 0, 0])
  frame eixo_volume = place(origin: [83 mm, -155 mm, 80 mm], z: [0, 0, 1], x: [1, 0, 0])
  frame dobra = place(origin: [0, 211 mm, 84 mm], z: [-1, 0, 0], x: [0, 1, 0])
  frame curso = place(origin: [127.2 mm, 98.8 mm, 80 mm], z: [0, 0, 1], x: [1, 0, 0])
  frame came = place(origin: [127.2 mm, 98.8 mm, 58 mm], z: [1, 0, 0], x: [0, 1, 0])
  frame som_esq = place(origin: [-170 mm, -153 mm, 80 mm], z: [0, 0, 1], x: [1, 0, 0])
  frame som_dir = place(origin: [170 mm, -153 mm, 80 mm], z: [0, 0, 1], x: [1, 0, 0])
}}''')
w("parafuso",'''part "Parafuso do painel" {
  material "Steel"  (density: 7850 kg/m3)
  color "#b9bcc0"
  bought
  designation "Wood screw 3 mm x 16 mm"
  // Prende o painel à caixa por baixo
  sketch cabeca_planta on xy { c = circle(d: 6 mm) }
  cabeca = extrude(cabeca_planta, 2.4 mm)
  sketch fenda_planta on cabeca.bottom { f = rect(4 mm, 0.8 mm) + rect(0.8 mm, 4 mm) }
  fenda = cut(fenda_planta, depth: 1 mm)
  sketch haste_planta on cabeca.top { h = circle(d: 3 mm) }
  haste = extrude(haste_planta, 1.5 mm)
  frame assento = place(origin: [0, 0, 0], z: [0, 0, 1])
}''')
w("impressao",'''part "Marcas impressas" {
  material "White ink" (density: 1200 kg/m3)
  color "#f2efe8"
  made by coat as "Screen printing"
  // Nome e marcas do volume, como na foto
  sketch letras on xy(80 mm) {
    marca = text("be MIX", height: 13 mm, font: bold, at: [-94 mm, -175 mm], align: center)
    desl = text("OFF", height: 3 mm, font: bold, at: [60 mm, -172 mm], align: center)
    maximo = text("MAX", height: 3 mm, font: bold, at: [106 mm, -172 mm], align: center)
    vol = text("VOLUME", height: 3 mm, font: bold, at: [83 mm, -179 mm], align: center)
  }
  tinta = extrude(letras, 0.2 mm)
  '''+O+'''
}''')
w("anel",'''part "Aro cromado" {
  material "Chromed ABS" (density: 1050 kg/m3)
  color "#d9dde1"
  made by injection_mold then coat
  // Acabamento em volta da grade
  sketch perfil on xz { aro = path([30 mm, 0], line([34 mm, 0]), line([34 mm, 2 mm]), arc([30 mm, 2 mm], radius: 2 mm, way: ccw)) }
  aro = revolve(perfil, axis: y)
  frame pe = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}''')
w("grade",'''part "Grade do alto-falante" {
  material "Steel" (density: 7850 kg/m3)
  color "#26272a"
  made by stamp then coat
  // Protege o cone e deixa o som passar
  sketch planta on xy {
    disco = circle(d: 59.6 mm)
    furos = repeat(circle(d: 2.2 mm), at: spread(circle(d: 58 mm), step: 3.8 mm, margin: 2 mm, stagger: true))
    outline = disco - furos
  }
  chapa = extrude(planta, 1.2 mm)
  frame pe = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}''')
w("falante",'''part "Alto-falante (corpo e ímã)" {
  material "Steel" (density: 5500 kg/m3)
  color "#8d9197"
  bought
  designation "Full-range driver 57 mm, 4 ohm, 3 W"
  // Cesto e ímã, abaixo do painel; z = 0 é o topo do painel
  sketch perfil on xz { meia = polygon([[8 mm, -40 mm], [20 mm, -40 mm], [20 mm, -28 mm], [14 mm, -28 mm], [14 mm, -24 mm], [27 mm, -7 mm], [33 mm, -7 mm], [33 mm, -4 mm], [25.5 mm, -4 mm], [12 mm, -23 mm], [8 mm, -23 mm]]) }
  corpo = revolve(perfil, axis: y)
  sketch fundo on xy(-40 mm) { f = circle(d: 18 mm) }
  tampa_ima = extrude(fundo, 3 mm)
  frame pe = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}''')
w("cone",'''part "Cone e bobina" {
  material "Paper" (density: 700 kg/m3)
  color "#3a3532"
  bought
  designation ""
  // A parte que vibra e empurra o ar
  sketch perfil on xz { meia = polygon([[5.5 mm, -32 mm], [7 mm, -32 mm], [7 mm, -21 mm], [24 mm, -5 mm], [24 mm, -3.8 mm], [23 mm, -3.8 mm], [7 mm, -18.5 mm], [0, -16 mm], [0, -17.5 mm], [5.5 mm, -19.5 mm]]) }
  cone = revolve(perfil, axis: y)
  frame pe = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}''')
w("camara",f'''part "Câmara de som" {{
  param lado: count = 1 in -1..1 "Lado (1 direita, -1 esquerda)"
  material "ABS"
  color "#a9714a"
  made by injection_mold
  // Caixa fechada em volta do alto-falante, separada da mecânica
  sketch planta on xy(18.2 mm) {{ outline = rect(78 mm, 84 mm, center: [lado * 170 mm, -150 mm], corner: 6 mm) }}
  corpo = extrude(planta, 57.6 mm)
  vazio = shell(open: corpo.top, wall: 3 mm)
  {O}
}}''')
w("motor",f'''part "Motor" {{
  material "Steel" (density: 5000 kg/m3)
  color "#aeb4ba"
  bought
  designation "DC gear motor 36 mm, 12 V, 400 rpm"
  // Longe do braço, para o ruído não chegar à agulha
  sketch corpo_planta on xy(42 mm) {{ c = circle(d: 36 mm, center: [-126 mm, 120 mm]) }}
  corpo = extrude(corpo_planta, 31 mm)
  quina = fillet(edges(corpo.bottom, corpo.sides), 2 mm)
  // Orelhas de fixação sob o painel
  sketch aba_planta on xy(73 mm) {{ a = slot(from: [-150 mm, 120 mm], to: [-102 mm, 120 mm], width: 14 mm) }}
  aba = extrude(aba_planta, 2.9 mm)
  {O}
}}''')
w("polia",'''part "Eixo e polia do motor" {
  material "360 brass"
  color "#d6a13a"
  made by turn
  // Leva o giro do motor para a correia; z = 0 é o topo do painel
  sketch perfil on xz { meia = polygon([[0, -4 mm], [1.5 mm, -4 mm], [1.5 mm, 3 mm], [9.5 mm, 3 mm], [9.5 mm, 4 mm], [8 mm, 4.6 mm], [8 mm, 10.4 mm], [9.5 mm, 11 mm], [9.5 mm, 12 mm], [0, 12 mm]]) }
  polia = revolve(perfil, axis: y)
  // Furinho que deixa ver o giro
  marca = hole(polia.top, at: [5 mm, 0], d: 2.5 mm, depth: 2 mm)
  frame pe = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}''')
import math
d=math.hypot(-126+48,120-42); f=math.acos((96-8)/d); c,s=math.cos(f),math.sin(f)
w("correia",f'''part "Correia de borracha" {{
  material "Rubber" (density: 1150 kg/m3)
  color "#c8452b"
  bought
  designation "Flat belt 5 mm x 1 mm"
  // Laço esticado entre a polia (raio 8) e o aro de tração do prato (raio 96)
  sketch planta on xy(85 mm) {{
    dentro = path([{96.05*c:.5f} mm, {96.05*s:.5f} mm], arc([{96.05*c:.5f} mm, {-96.05*s:.5f} mm], center: [0, 0], way: ccw), line([{d+8.05*c:.5f} mm, {-8.05*s:.5f} mm]), arc([{d+8.05*c:.5f} mm, {8.05*s:.5f} mm], center: [{d:.5f} mm, 0], way: ccw))
    outline = move(turn(offset(dentro, 1 mm) - dentro, 135 deg), by: [{SX} mm, {SY} mm])
  }}
  laco = extrude(planta, 5 mm)
  {O}
}}''')
w("mancal",'''part "Mancal do prato" {
  material "360 brass"
  color "#c9973a"
  made by turn
  // Tubo que guia o eixo e apoia o peso do prato; z = 0 é o topo do painel
  sketch perfil on xz { meia = polygon([[0, -30 mm], [7 mm, -30 mm], [7 mm, 0], [11 mm, 0], [11 mm, 1.5 mm], [3.6 mm, 1.5 mm], [3.6 mm, -26 mm], [0, -26 mm]]) }
  tubo = revolve(perfil, axis: y)
  frame pe = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}''')
w("eixo",'''part "Eixo central" {
  material "Steel" (density: 7850 kg/m3)
  color "#dfe3e6"
  made by turn then grind
  // Gira no mancal e centra o disco; z = 0 é o topo do painel
  sketch perfil on xz { meia = path([0, -26 mm], line([3.5 mm, -25 mm]), line([3.5 mm, 30 mm]), arc([0, 33.5 mm], radius: 3.5 mm, way: ccw)) }
  eixo = revolve(perfil, axis: y)
  frame pe = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}''')
w("prato",'''part "Prato" {
  material "Aluminum" (density: 2700 kg/m3)
  color "#c3c8cc"
  made by cast then turn
  // Disco pesado com aro; o anel de dentro recebe a correia. z = 0 é o topo do painel
  sketch perfil on xz { meia = polygon([[3.55 mm, 2.5 mm], [12 mm, 2.5 mm], [12 mm, 14 mm], [89 mm, 14 mm], [89 mm, 3.5 mm], [96 mm, 3.5 mm], [96 mm, 14 mm], [132 mm, 14 mm], [132 mm, 5 mm], [140 mm, 5 mm], [140 mm, 17 mm], [139 mm, 18 mm], [3.55 mm, 18 mm]]) }
  disco = revolve(perfil, axis: y)
  // Janelas para aliviar o peso e passar a correia na montagem
  sketch janelas_planta on xy(18 mm) { j = spin(circle(d: 30 mm, center: [58 mm, 0]), count: 6) }
  janelas = cut(janelas_planta, depth: 4.5 mm)
  frame pe = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}''')
w("tapete",'''part "Tapete" {
  material "Felt" (density: 250 kg/m3)
  color "#3b3f45"
  made by cut
  // Segura o disco sem riscar
  sketch planta on xy(18 mm) { outline = circle(d: 276 mm) - circle(d: 7.4 mm) }
  tapete = extrude(planta, 2 mm)
  // Anéis em relevo, como no prato da patente CN218299369U
  sketch aneis_planta on tapete.top { outline = (circle(r: 130 mm) - circle(r: 128 mm)) + (circle(r: 112 mm) - circle(r: 110 mm)) + (circle(r: 94 mm) - circle(r: 92 mm)) + (circle(r: 76 mm) - circle(r: 74 mm)) }
  aneis = cut(aneis_planta, depth: 0.8 mm)
  frame pe = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}''')
w("disco",'''part "Disco de vinil" {
  material "PVC" (density: 1380 kg/m3)
  color "#1b1b1f"
  bought
  designation "LP record 12 inch"
  // LP de 12 polegadas; z = 0 é o topo do painel
  sketch planta on xy(20 mm) { outline = circle(d: 302 mm) - circle(d: 7.3 mm) }
  vinil = extrude(planta, 2 mm)
  // rough: os sulcos reais têm centésimos de mm; aqui só as faixas entre músicas
  sketch faixas_planta on vinil.top { outline = (circle(r: 147 mm) - circle(r: 146 mm)) + (circle(r: 126 mm) - circle(r: 125 mm)) + (circle(r: 105 mm) - circle(r: 104 mm)) + (circle(r: 84 mm) - circle(r: 83 mm)) + (circle(r: 60 mm) - circle(r: 57 mm)) }
  faixas = cut(faixas_planta, depth: 0.3 mm)
  frame pe = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}''')
w("selo",'''part "Selo do disco" {
  material "Paper" (density: 800 kg/m3)
  color "#f0702c"
  bought
  designation ""
  // Cor mais forte da cena, para o olho seguir o giro
  sketch planta on xy(22 mm) {
    texto = text("33", height: 14 mm, font: bold, at: [0, 18 mm], align: center)
    outline = circle(d: 100 mm) - circle(d: 7.3 mm) - texto - rect(50 mm, 3 mm, center: [0, -24 mm])
  }
  papel = extrude(planta, 0.2 mm)
  frame pe = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}''')
w("base_braco",'''part "Base do braço" {
  material "ABS"
  color "#4a4d52"
  made by injection_mold
  // Suporte fixo onde o braço gira; z = 0 é o topo do painel
  sketch perfil on xz { meia = polygon([[5.2 mm, -8 mm], [6.8 mm, -8 mm], [6.8 mm, 0], [23 mm, 0], [23 mm, 9 mm], [20 mm, 13 mm], [5.2 mm, 13 mm]]) }
  base_corpo = revolve(perfil, axis: y)
  frame pe = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}''')
w("torre",'''part "Eixo vertical e garfo do braço" {
  material "Aluminum" (density: 2700 kg/m3)
  color "#c9cdd2"
  made by machine
  // Gira na base para o braço cruzar o disco; z = 0 é o topo do painel, braço para -Y
  sketch disco_planta on xy(13.5 mm) { d = circle(d: 27 mm) }
  mesa = extrude(disco_planta, 5 mm)
  sketch haste_planta on mesa.bottom { h = circle(d: 10 mm) }
  haste = extrude(haste_planta, 53.5 mm)
  // Garfo que segura o eixo horizontal
  sketch garfo_planta on mesa.top { garfo = rect(4 mm, 14 mm, center: [-11 mm, 0]) + rect(4 mm, 14 mm, center: [11 mm, 0]) }
  garfo = extrude(garfo_planta, 22.5 mm)
  sketch pino_planta on yz { p = circle(d: 4.2 mm, center: [0, 34 mm]) }
  furo_pino = cut(pino_planta)
  frame pe = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
  frame inclina = place(origin: [0, 0, 34 mm], z: [-1, 0, 0], x: [0, -1, 0])
}''')
w("braco",'''part "Braço" {
  material "Aluminum" (density: 2700 kg/m3)
  color "#e3e6e9"
  made by machine as "Aluminium tube"
  // Tubo que leva a agulha até o disco. Origem no pivô horizontal, braço para -Y
  sketch bloco_planta on xy { b = rect(17 mm, 22 mm, corner: 2 mm) }
  bloco = extrude(bloco_planta, 13 mm, both: true)
  tubo = tube(along: [[0, -8 mm, 0], [0, -192 mm, 0]], d: 9 mm)
  // Eixo horizontal: deixa a agulha subir e descer
  pinos = tube(along: [[-13 mm, 0, 0], [13 mm, 0, 0]], d: 4 mm)
  // Rosca do contrapeso
  rosca = tube(along: [[0, 8 mm, 0], [0, 39 mm, 0]], d: 8 mm)
  // Concha que segura a cápsula
  sketch concha_planta on xy(-3 mm) { c = path([-6 mm, -186 mm], line([6 mm, -186 mm]), line([9 mm, -198 mm]), line([8 mm, -225 mm]), line([-8 mm, -225 mm]), line([-9 mm, -198 mm])) }
  concha = extrude(concha_planta, 3.5 mm)
  // Puxador para levantar com o dedo
  puxador = tube(along: [[8 mm, -217 mm, -1.2 mm], [17 mm, -219 mm, -1.2 mm], [21 mm, -220 mm, 1.5 mm]], d: 2.4 mm, bend: 3 mm)
  frame eixo = place(origin: [0, 0, 0], z: [-1, 0, 0], x: [0, -1, 0])
  frame rosca_eixo = place(origin: [0, 22 mm, 0], z: [0, 1, 0], x: [1, 0, 0])
  frame capsula = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}''')
w("capsula",'''part "Cápsula e agulha" {
  material "ABS"
  color "#d8342a"
  bought
  designation "Ceramic cartridge with stylus"
  // Lê o sulco e vira a vibração em sinal elétrico. A ponta fica 12 mm abaixo do pivô
  sketch corpo_planta on xy(-9.5 mm) { c = rect(14 mm, 20 mm, center: [0, -211 mm], corner: 1.5 mm) }
  corpo = extrude(corpo_planta, 6.4 mm)
  // rough: a ponta real mede centésimos de mm
  sketch ponta_planta on xy(-9.5 mm) { p = circle(d: 2.4 mm, center: [0, -215 mm]) }
  sketch ponta_fim on xy(-11.9 mm) { p = circle(d: 0.4 mm, center: [0, -215 mm]) }
  ponta = loft([ponta_planta, ponta_fim])
  frame capsula = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}''')
w("contrapeso",'''part "Contrapeso" {
  material "Steel" (density: 7850 kg/m3)
  color "#83888e"
  made by turn
  // Gira na rosca e ajusta a força da agulha no disco
  sketch perfil on xz { p = circle(d: 28 mm) - circle(d: 8.2 mm) }
  corpo = extrude(perfil, 18 mm, both: true)
  quinas = chamfer(edges(corpo.start + corpo.end, corpo.side(p)), 1.5 mm)
  frame rosca_eixo = place(origin: [0, 0, 0], z: [0, 1, 0], x: [1, 0, 0])
}''')
a=math.radians(246)
def pt(r,g): return f"[{r*math.cos(math.radians(g)):.4f} mm, {r*math.sin(math.radians(g)):.4f} mm]"
w("elevador",f'''part "Elevador do braço" {{
  material "ABS"
  color "#e8a13a"
  made by injection_mold
  // Trilho curvo que levanta o braço em qualquer ponto do disco. Centro no pivô do braço, z = 0 no topo do painel
  sketch trilho_planta on xy(26 mm) {{ t = stroke({pt(56.1,268)}, arc({pt(56.1,222)}, through: {pt(56.1,245)}), width: 10 mm) }}
  trilho = extrude(trilho_planta, 4.87 mm)
  // Eixo deslizante, molhado em óleo para descer devagar (peça 11 da CN2884419Y)
  sketch haste_planta on xy(27 mm) {{ h = circle(d: 6 mm, center: {pt(56.1,246)}) }}
  haste = extrude(haste_planta, 39.9 mm, down: true)
  frame pe = place(origin: [-22.8 mm, -51.2 mm, 0], z: [0, 0, 1], x: [1, 0, 0])
}}''')
w("came",'''part "Eixo do came e alavanca" {
  material "Steel" (density: 7850 kg/m3)
  color "#e8a13a"
  made by machine then bend
  // Eixo horizontal sob o painel, com ressalto e alavanca. Origem no eixo, sob o elevador
  eixo = tube(along: [[-26 mm, 0, 0], [61 mm, 0, 0]], d: 5 mm)
  // Ressalto: empurra o elevador 3 mm para cima (peça 13 da CN2884419Y)
  sketch ressalto_planta on yz(-6 mm) { r = circle(r: 9 mm, center: [3 mm, 0]) }
  ressalto = extrude(ressalto_planta, 12 mm)
  // Alavanca que sai pelo painel (peça 6)
  alavanca = tube(along: [[58.8 mm, 0, 0], [58.8 mm, 0, 44 mm]], d: 4 mm)
  pega = tube(along: [[58.8 mm, 0, 36 mm], [58.8 mm, 0, 50 mm]], d: 6.5 mm)
  frame giro = place(origin: [0, 0, 0], z: [1, 0, 0], x: [0, 1, 0])
}''')
w("suporte_came",f'''part "Suporte do came" {{
  material "ABS"
  color "#6b7076"
  made by injection_mold
  // Segura o eixo do came sob o painel
  sketch chapa_planta on xy(73 mm) {{ c = rect(74 mm, 22 mm, center: [140 mm, 98.8 mm], corner: 3 mm) - circle(d: 8 mm, center: [127.2 mm, 98.8 mm]) }}
  chapa = extrude(chapa_planta, 2.9 mm)
  sketch orelhas_planta on xy(73.5 mm) {{ o = rect(5 mm, 14 mm, center: [107 mm, 98.8 mm]) + rect(5 mm, 14 mm, center: [172 mm, 98.8 mm]) }}
  orelhas = extrude(orelhas_planta, 22.5 mm, down: true)
  sketch furo_planta on yz(100 mm) {{ f = circle(d: 5.3 mm, center: [98.8 mm, 58 mm]) }}
  furo = cut(furo_planta)
  {O}
}}''')
w("descanso",f'''part "Descanso do braço" {{
  material "ABS"
  color "#4a4d52"
  made by injection_mold
  // Prende o braço parado, para a agulha não bater (peça 5 da CN218299369U, 7 da CN2884419Y). z = 0 no topo do painel, origem no pivô do braço
  sketch poste_planta on xy {{ p = turn(rect(16 mm, 9 mm, center: [0, -150 mm], corner: 2 mm), -4 deg) }}
  poste = extrude(poste_planta, 33 mm)
  // Berço onde o tubo encaixa
  sketch berco_planta on xy(33 mm) {{ b = turn(rect(9.8 mm, 14 mm, center: [0, -150 mm]), -4 deg) }}
  berco = cut(berco_planta, depth: 3.8 mm)
  frame pe = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}}''')
w("empurrador",'''part "Placa do desligamento" {
  material "360 brass"
  color "#d6a13a"
  made by laser then bend
  // Gira com o eixo do braço e aperta a chave no fim do disco (peça 5 da CN2884419Y). z = 0 no topo do painel
  sketch placa_planta on xy(-37 mm) { p = circle(d: 18 mm) + slot(from: [0, 0], to: [-32 mm, 0], width: 8 mm) - circle(d: 10 mm) }
  placa = extrude(placa_planta, 4 mm)
  // Parafuso de ajuste do ponto de parada (peças 10 e 19)
  parafuso = tube(along: [[-32 mm, 0, -35 mm], [-32 mm, 6 mm, -35 mm]], d: 3 mm)
  frame pe = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}''')
t=math.radians(134); tx,ty=math.sin(t),-math.cos(t); rx,ry=math.cos(t),math.sin(t)
def q(rad,tan): return (AX+rad*rx+tan*tx, AY+rad*ry+tan*ty)
bx,by=q(32,13.5); 
k1=q(32,6.4);k2=q(24,8.4)
w("chave",f'''part "Chave de parada" {{
  material "ABS"
  color "#3f6fb5"
  bought
  designation "Lever microswitch"
  // Corta a energia quando a placa encosta (peças 15 a 18 da CN2884419Y)
  sketch corpo_planta on xy(41 mm) {{ c = turn(rect(20 mm, 9 mm), {134} deg) }}
  sketch corpo_lugar on xy(41 mm) {{ c = rect(20 mm, 9 mm, center: [{bx:.3f} mm, {by:.3f} mm], turn: 134 deg) }}
  corpo = extrude(corpo_lugar, 9 mm)
  sketch coluna_planta on corpo.top {{ c = circle(d: 7 mm, center: [{bx:.3f} mm, {by:.3f} mm]) }}
  coluna = extrude(coluna_planta, 25.9 mm)
  sketch lamina_planta on xy(43 mm) {{ l = stroke([[{k1[0]:.3f} mm, {k1[1]:.3f} mm], [{k2[0]:.3f} mm, {k2[1]:.3f} mm], [{q(24,11)[0]:.3f} mm, {q(24,11)[1]:.3f} mm]], width: 0.8 mm) }}
  lamina = extrude(lamina_planta, 5 mm)
  {O}
}}'''.replace(f'''  sketch corpo_planta on xy(41 mm) {{ c = turn(rect(20 mm, 9 mm), {134} deg) }}\n''',''))
w("placa",f'''part "Placa do amplificador" {{
  material "FR4" (density: 1850 kg/m3)
  color "#2f7d5a"
  bought
  designation "Stereo amplifier board 2 x 3 W"
  // Amplia o sinal da agulha e controla o motor
  sketch planta on xy(26 mm) {{ outline = rect(120 mm, 66 mm, center: [-10 mm, -130 mm], corner: 2 mm) - repeat(circle(d: 3 mm), at: grid(center: [-10 mm, -130 mm], count: [2, 2], step: [112 mm, 58 mm])) }}
  placa = extrude(planta, 1.6 mm)
  sketch pes_planta on xy(26.5 mm) {{ p = repeat(circle(d: 6 mm), at: grid(center: [-10 mm, -130 mm], count: [2, 2], step: [108 mm, 54 mm])) }}
  pes = extrude(pes_planta, 8.5 mm, down: true)
  // rough: disposição típica; não aparece na foto nem nas patentes
  sketch dissipador_planta on xy(27.5 mm) {{ d = rect(30 mm, 3 mm, center: [-40 mm, -110 mm]) + repeat(rect(2 mm, 14 mm), at: row(from: [-53 mm, -117 mm], to: [-27 mm, -117 mm], count: 6)) }}
  dissipador = extrude(dissipador_planta, 20 mm)
  sketch cap_planta on xy(27.5 mm) {{ c = circle(d: 12 mm, center: [0, -112 mm]) + circle(d: 12 mm, center: [16 mm, -112 mm]) + circle(d: 8 mm, center: [32 mm, -112 mm]) }}
  capacitores = extrude(cap_planta, 18 mm)
  sketch chip_planta on xy(27.5 mm) {{ c = rect(14 mm, 14 mm, center: [0, -138 mm]) + rect(10 mm, 6 mm, center: [24 mm, -140 mm]) + rect(18 mm, 7 mm, center: [-46 mm, -154 mm]) + rect(18 mm, 7 mm, center: [28 mm, -156 mm]) }}
  chips = extrude(chip_planta, 5 mm)
  color dissipador "#9aa3ab"
  color capacitores "#2c3f66"
  color chips "#26272a"
  {O}
}}''')
w("potenciometro",'''part "Potenciômetro do volume" {
  material "Steel" (density: 5000 kg/m3)
  color "#aeb4ba"
  bought
  designation "Rotary potentiometer 10 kohm with switch"
  // Resistência que muda com o giro e regula o som; também liga e desliga. z = 0 no topo do painel
  sketch corpo_planta on xy(-18 mm) { c = circle(d: 18 mm) }
  corpo = extrude(corpo_planta, 13.8 mm)
  sketch pinos_planta on yz(-6 mm) { p = rect(8 mm, 2 mm, center: [-12 mm, -12 mm]) }
  pinos = extrude(pinos_planta, 12 mm)
  sketch bucha_planta on corpo.top { b = circle(d: 6.8 mm) }
  bucha = extrude(bucha_planta, 6 mm)
  frame pe = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}''')
w("botao",'''part "Botão de volume" {
  material "ABS"
  color "#2b2b2e"
  made by injection_mold
  // Botão preto da foto. z = 0 no topo do painel
  sketch planta on xy(3 mm) { c = circle(d: 21 mm) }
  corpo = extrude(planta, 14 mm)
  quina = fillet(edges(corpo.top, corpo.sides), 2.5 mm)
  // Risco que mostra a posição
  sketch risco_planta on corpo.top { r = rect(1.6 mm, 8 mm, center: [0, 5 mm]) }
  risco = cut(risco_planta, depth: 0.6 mm)
  // Estrias para os dedos
  sketch estrias_planta on xy(13 mm) { e = spin(circle(d: 1.6 mm, center: [10.8 mm, 0]), count: 24) }
  estrias = cut(estrias_planta, depth: 10 mm)
  frame pe = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}''')
w("anel_volume",'''part "Aro do volume" {
  material "Chromed ABS" (density: 1050 kg/m3)
  color "#d9dde1"
  made by injection_mold then coat
  // Aro brilhante em volta do botão, como na foto
  sketch planta on xy { a = circle(d: 27 mm) - circle(d: 23 mm) }
  aro = extrude(planta, 3 mm)
  quina = fillet(edges(aro.top), 0.8 mm)
  frame pe = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}''')
w("tampa",f'''part "Tampa acrílica" {{
  material "Acrylic" (density: 1190 kg/m3)
  color "#5d6b70"
  made by thermoform
  or made by injection_mold, material "Polystyrene" (density: 1050 kg/m3)
  param wall = 3 mm in 2..4 mm "Espessura"
  let contorno = formula(r, is: path([210 mm - r, 200 mm], line([-210 mm + r, 200 mm]), line([-210 mm + r, -37 mm]), arc([210 mm - r, -37 mm], through: [0, -125 mm])))
  // Frente em curva larga, como na foto
  sketch planta on xy(81 mm) {{ outline = round(contorno(0 mm), 14 mm) }}
  corpo = extrude(planta, 53 mm)
  quina = fillet(edges(corpo.top, corpo.sides), 8 mm)
  vazio = shell(open: corpo.bottom, wall: wall)
  // Aba baixa que contorna a borda
  sketch aba_planta on xy(81 mm) {{ outline = offset(round(contorno(0 mm), 14 mm), 2.5 mm) - offset(round(contorno(0 mm), 14 mm), -2 mm) }}
  aba = extrude(aba_planta, 3 mm)
  {O}
  frame dobra = place(origin: [0, 211 mm, 84 mm], z: [-1, 0, 0], x: [0, 1, 0])
}}''')
w("dobradica_fixa",f'''part "Dobradiça, lado da caixa" {{
  param lado: count = 1 in -1..1 "Lado (1 direita, -1 esquerda)"
  material "Steel" (density: 7850 kg/m3)
  color "#b9bcc0"
  bought
  designation "Friction hinge 36 mm"
  // Presa atrás da caixa; o pino aperta o bastante para a tampa parar aberta
  sketch chapa_planta on xz(-205 mm) {{ c = rect(36 mm, 26 mm, center: [lado * 120 mm, 61 mm], corner: 2 mm) }}
  chapa = extrude(chapa_planta, 3 mm, down: true)
  sketch orelhas_planta on xz(-205 mm) {{ o = rect(8 mm, 18 mm, center: [lado * 120 mm - 14 mm, 79 mm]) + rect(8 mm, 18 mm, center: [lado * 120 mm + 14 mm, 79 mm]) }}
  orelhas = extrude(orelhas_planta, 9 mm, down: true)
  pino = tube(along: [[lado * 120 mm - 18 mm, 211 mm, 84 mm], [lado * 120 mm + 18 mm, 211 mm, 84 mm]], d: 4 mm)
  {O}
}}''')
w("dobradica_movel",f'''part "Dobradiça, lado da tampa" {{
  param lado: count = 1 in -1..1 "Lado (1 direita, -1 esquerda)"
  material "Steel" (density: 7850 kg/m3)
  color "#b9bcc0"
  bought
  designation ""
  // Presa na tampa; gira no pino
  sketch perfil on yz(lado * 120 mm - 9.5 mm) {{ p = circle(d: 9 mm, center: [211 mm, 84 mm]) + polygon([[202.6 mm, 88 mm], [211 mm, 84 mm], [211 mm, 88 mm], [205 mm, 92 mm], [203 mm, 92 mm], [203 mm, 110 mm], [200.1 mm, 110 mm], [200.1 mm, 88 mm]]) - circle(d: 4.2 mm, center: [211 mm, 84 mm]) }}
  folha = extrude(perfil, 19 mm)
  {O}
}}''')
w("conectores",f'''part "Saída RCA e entrada 12 V" {{
  material "360 brass"
  color "#d6a13a"
  bought
  designation "2 x RCA jack + DC jack"
  // Leva o som para caixas externas e recebe energia
  sketch planta on xz(-196 mm) {{ c = repeat(circle(d: 10 mm), at: [[60 mm, 36 mm], [80 mm, 36 mm], [110 mm, 36 mm]]) - repeat(circle(d: 4 mm), at: [[60 mm, 36 mm], [80 mm, 36 mm], [110 mm, 36 mm]]) }}
  corpo = extrude(planta, 16 mm, down: true)
  sketch flange_planta on xz(-205.1 mm) {{ f = rect(72 mm, 18 mm, center: [85 mm, 36 mm], corner: 3 mm) - repeat(circle(d: 4 mm), at: [[60 mm, 36 mm], [80 mm, 36 mm], [110 mm, 36 mm]]) }}
  flange_aro = extrude(flange_planta, 2 mm, down: true)
  {O}
}}''')
names="caixa painel impressao motor correia suporte_came chave placa conectores".split()
asm='''partdown 3
assembly "Toca-discos portátil" {
  // Caixa e painel
'''
asm+='  use caixa = part("caixa.part")\n'
for n in names[1:]: asm+=f'  use {n} = part("{n}.part")\n'
for n in "falante cone grade anel".split():
    asm+=f'  use {n}_e = part("{n}.part")\n  use {n}_d = part("{n}.part")\n'
asm+='  use camara_d = part("camara.part")\n  use camara_e = part("camara.part", lado: -1)\n'
asm+='  use dobradica_d = part("dobradica_fixa.part")\n  use dobradica_e = part("dobradica_fixa.part", lado: -1)\n  use folha_d = part("dobradica_movel.part")\n  use folha_e = part("dobradica_movel.part", lado: -1)\n'
asm+='  use pe_a = part("pe.part")\n  use pe_b = part("pe.part")\n  use pe_c = part("pe.part")\n  use pe_d = part("pe.part")\n  use parafusos = part("parafuso.part", copies: 6)\n'
for n in "tampa mancal eixo prato tapete disco selo polia base_braco torre braco capsula contrapeso elevador came descanso empurrador potenciometro botao anel_volume".split():
    asm+=f'  use {n} = part("{n}.part")\n'
asm+='''
  joint caixa_no_mundo = fixed(world, caixa.base, same_way: true)
'''
for n in names[1:]: asm+=f'  joint f_{n} = fixed(caixa.base, {n}.base, same_way: true)\n'
asm+='''  frame cantos = repeat_pes
'''.replace("  frame cantos = repeat_pes\n","")
asm+='''  joint f_pe_a = fixed(caixa.canto_a, pe_a.topo, same_way: true)
  joint f_pe_b = fixed(caixa.canto_b, pe_b.topo, same_way: true)
  joint f_pe_c = fixed(caixa.canto_c, pe_c.topo, same_way: true)
  joint f_pe_d = fixed(caixa.canto_d, pe_d.topo, same_way: true)
  joint f_parafusos = fixed(caixa.roscas, parafusos.assento)

  // Som
'''
for l,s in (("e","esq"),("d","dir")):
    asm+=f'''  joint f_falante_{l} = fixed(painel.som_{s}, falante_{l}.pe, same_way: true)
  joint vibra_{l} = prismatic(painel.som_{s}, cone_{l}.pe, same_way: true, limit: -1.2..1.2 mm, at: 0 mm)
  joint f_grade_{l} = fixed(painel.som_{s}, grade_{l}.pe, same_way: true, offset_a: place(origin: [0, 0, 0.2 mm], z: [0, 0, 1]))
  joint f_anel_{l} = fixed(painel.som_{s}, anel_{l}.pe, same_way: true)
  joint f_camara_{l} = fixed(caixa.base, camara_{l}.base, same_way: true)
  joint f_dob_{l} = fixed(caixa.base, dobradica_{l}.base, same_way: true)
  joint f_folha_{l} = fixed(tampa.base, folha_{l}.base, same_way: true)
'''
asm+='''  joint volume = revolute(painel.eixo_volume, botao.pe, same_way: true, limit: -140..140 deg, at: 60 deg)
  joint f_pot = fixed(painel.eixo_volume, potenciometro.pe, same_way: true)
  joint f_aro_vol = fixed(painel.eixo_volume, anel_volume.pe, same_way: true)

  // Tampa: abre para trás
  joint abre_tampa = revolute(painel.dobra, tampa.dobra, same_way: true, limit: 0..68 deg, at: 62 deg)

  // Prato e motor: a polia de raio 8 move o anel de raio 96, então dá 12 voltas por volta do prato
  joint f_mancal = fixed(painel.eixo_prato, mancal.pe, same_way: true)
  joint gira_prato = revolute(painel.eixo_prato, prato.pe, same_way: true)
  joint f_eixo = fixed(prato.pe, eixo.pe, same_way: true)
  joint f_tapete = fixed(prato.pe, tapete.pe, same_way: true)
  joint f_disco = fixed(prato.pe, disco.pe, same_way: true)
  joint f_selo = fixed(prato.pe, selo.pe, same_way: true)
  joint gira_polia = revolute(painel.eixo_polia, polia.pe, same_way: true, follows: gira_prato, ratio: 12)

  // Braço: gira para cruzar o disco e inclina para baixar a agulha
  joint f_base_braco = fixed(painel.eixo_braco, base_braco.pe, same_way: true)
  joint f_descanso = fixed(painel.eixo_braco, descanso.pe, same_way: true)
  joint cruza_disco = revolute(painel.eixo_braco, torre.pe, same_way: true, limit: -46..-4 deg, at: -30 deg)
  joint f_empurrador = fixed(torre.pe, empurrador.pe, same_way: true)
  joint f_capsula = fixed(braco.capsula, capsula.capsula, same_way: true)
  joint ajusta_peso = cylindrical(braco.rosca_eixo, contrapeso.rosca_eixo, same_way: true, pitch: 1.25 mm, limit_z: -3..5 mm)

  // Pausa: a alavanca gira o came, que ergue o elevador 3 mm
  joint alavanca = revolute(painel.came, came.giro, same_way: true, limit: -30..30 deg, at: -30 deg)
  joint levanta_agulha = revolute(torre.inclina, braco.eixo, same_way: true, follows: alavanca, ratio: 0.055, limit: -1.65..1.65 deg, at: -1.65 deg, offset_a: place(origin: [0, 0, 0], z: [0, 0, 1], x: [0.999585, 0.028794, 0]))
  joint sobe_elevador = prismatic(painel.curso, elevador.pe, same_way: true, follows: alavanca, ratio: 0.05 mm/deg, limit: -1.5..1.5 mm, at: -1.5 mm)

  pose fechado = [abre_tampa: 0 deg, cruza_disco: -4 deg]
  pose tocando = [cruza_disco: -30 deg]
  pose pausa = [cruza_disco: -30 deg, alavanca: 30 deg]
  pose fim_do_disco = [cruza_disco: -46 deg]
}
'''
open(P+"/main.asm.txt","w").write(asm)
c=open(P+"/caixa.part.txt").read()
c=c.replace("  frame base","".join(f"  frame canto_{k} = place(origin: [{x} mm, {y} mm, 10 mm], z: [0, 0, 1])\n" for k,x,y in (("a",-180,-165),("b",180,-165),("c",-180,165),("d",180,165)))+"  frame roscas = axis(furos_parafuso, at: corpo.bottom)\n  frame base")
open(P+"/caixa.part.txt","w").write(c)
