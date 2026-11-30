// Тексты игры. Язык определяется по браузеру, переключается в меню (кнопка или L).
// Порядок в каждой строке: en, ru, uk, es, de, fr, pt.

export const LANGS = ['en', 'ru', 'uk', 'es', 'de', 'fr', 'pt'] as const;
export type Lang = (typeof LANGS)[number];

export const LANG_NAMES: Record<Lang, string> = {
  en: 'English',
  ru: 'Русский',
  uk: 'Українська',
  es: 'Español',
  de: 'Deutsch',
  fr: 'Français',
  pt: 'Português',
};

type Row = [string, string, string, string, string, string, string];

const STRINGS = {
  tagline: ['Fight with the Shift key. Everything else is bullSHIFT.', 'Дерись клавишей Shift. Всё остальное — bullSHIFT.', 'Бийся клавішею Shift. Усе інше — bullSHIFT.', 'Pelea con la tecla Shift. Todo lo demás es bullSHIFT.', 'Kämpfe mit der Shift-Taste. Alles andere ist bullSHIFT.', "Bats-toi avec la touche Shift. Le reste, c'est du bullSHIFT.", 'Lute com a tecla Shift. O resto é bullSHIFT.'],
  play: ['PLAY', 'ИГРАТЬ', 'ГРАТИ', 'JUGAR', 'SPIELEN', 'JOUER', 'JOGAR'],
  howto: ['HOW TO PLAY', 'КАК ИГРАТЬ', 'ЯК ГРАТИ', 'CÓMO JUGAR', 'ANLEITUNG', 'COMMENT JOUER', 'COMO JOGAR'],
  menuHint: ['↑ ↓ choose · ENTER or SHIFT confirm · M sound · N music · V voice · F full screen · L language', '↑ ↓ выбор · ENTER или SHIFT — ок · M звук · N музыка · V голос · F экран · L язык', '↑ ↓ вибір · ENTER або SHIFT — ок · M звук · N музика · V голос · F екран · L мова', '↑ ↓ elegir · ENTER o SHIFT aceptar · M sonido · N música · V voz · F pantalla · L idioma', '↑ ↓ wählen · ENTER oder SHIFT ok · M Ton · N Musik · V Stimme · F Vollbild · L Sprache', '↑ ↓ choisir · ENTRÉE ou SHIFT valider · M son · N musique · V voix · F plein écran · L langue', '↑ ↓ escolher · ENTER ou SHIFT confirmar · M som · N música · V voz · F tela · L idioma'],
  chooseMode: ['CHOOSE MODE', 'ВЫБОР РЕЖИМА', 'ВИБІР РЕЖИМУ', 'ELIGE MODO', 'MODUS WÄHLEN', 'CHOISIS LE MODE', 'ESCOLHA O MODO'],
  vsBot: ['VS BOT', 'ПРОТИВ БОТА', 'ПРОТИ БОТА', 'CONTRA BOT', 'GEGEN BOT', 'CONTRE LE BOT', 'CONTRA BOT'],
  vsBotSub: ['1 player · you are on the left', '1 игрок · ты слева', '1 гравець · ти зліва', '1 jugador · tú a la izquierda', '1 Spieler · du bist links', '1 joueur · tu es à gauche', '1 jogador · você à esquerda'],
  pvp: ['1 VS 1', '1 НА 1', '1 НА 1', '1 VS 1', '1 GEGEN 1', '1 CONTRE 1', '1 CONTRA 1'],
  pvpSub: ['2 players · one keyboard', '2 игрока · одна клавиатура', '2 гравці · одна клавіатура', '2 jugadores · un teclado', '2 Spieler · eine Tastatur', '2 joueurs · un clavier', '2 jogadores · um teclado'],
  back: ['BACK', 'НАЗАД', 'НАЗАД', 'ATRÁS', 'ZURÜCK', 'RETOUR', 'VOLTAR'],
  again: ['AGAIN', 'ЕЩЁ РАЗ', 'ЩЕ РАЗ', 'OTRA VEZ', 'NOCHMAL', 'ENCORE', 'DE NOVO'],
  toMenu: ['MENU', 'В МЕНЮ', 'У МЕНЮ', 'MENÚ', 'MENÜ', 'MENU', 'MENU'],
  youWin: ['YOU WIN', 'ТЫ ПОБЕДИЛ', 'ТИ ПЕРЕМІГ', '¡GANASTE!', 'GEWONNEN!', 'GAGNÉ !', 'VOCÊ VENCEU'],
  youLose: ['YOU LOSE', 'ТЫ ПРОИГРАЛ', 'ТИ ПРОГРАВ', 'PERDISTE', 'VERLOREN', 'PERDU', 'VOCÊ PERDEU'],
  p1wins: ['PLAYER 1 WINS', 'ПОБЕДИЛ ИГРОК 1', 'ПЕРЕМІГ ГРАВЕЦЬ 1', 'GANA JUGADOR 1', 'SPIELER 1 GEWINNT', 'LE JOUEUR 1 GAGNE', 'JOGADOR 1 VENCE'],
  p2wins: ['PLAYER 2 WINS', 'ПОБЕДИЛ ИГРОК 2', 'ПЕРЕМІГ ГРАВЕЦЬ 2', 'GANA JUGADOR 2', 'SPIELER 2 GEWINNT', 'LE JOUEUR 2 GAGNE', 'JOGADOR 2 VENCE'],
  draw: ['DRAW', 'НИЧЬЯ', 'НІЧИЯ', 'EMPATE', 'UNENTSCHIEDEN', 'ÉGALITÉ', 'EMPATE'],
  byKo: ['by K.O.', 'нокаутом', 'нокаутом', 'por K.O.', 'durch K.O.', 'par K.O.', 'por nocaute'],
  byTime: ['on time', 'по времени', 'за часом', 'por tiempo', 'nach Zeit', 'au temps', 'no tempo'],
  hpLeft: ['HP left', 'осталось HP', 'залишилось HP', 'HP restante', 'HP übrig', 'PV restants', 'HP restante'],
  you: ['YOU', 'ТЫ', 'ТИ', 'TÚ', 'DU', 'TOI', 'VOCÊ'],
  bot: ['BOT', 'БОТ', 'БОТ', 'BOT', 'BOT', 'BOT', 'BOT'],
  p1: ['P1', 'P1', 'P1', 'J1', 'S1', 'J1', 'J1'],
  p2: ['P2', 'P2', 'P2', 'J2', 'S2', 'J2', 'J2'],
  paused: ['PAUSE', 'ПАУЗА', 'ПАУЗА', 'PAUSA', 'PAUSE', 'PAUSE', 'PAUSA'],
  pauseHint: ['ESC — resume · Q — menu', 'ESC — продолжить · Q — в меню', 'ESC — продовжити · Q — у меню', 'ESC — seguir · Q — menú', 'ESC — weiter · Q — Menü', 'ÉCHAP — reprendre · Q — menu', 'ESC — continuar · Q — menu'],
  fight: ['FIGHT!', 'В БОЙ!', 'ДО БОЮ!', '¡A PELEAR!', 'KAMPF!', 'COMBAT !', 'LUTE!'],
  ko: ['K.O.!', 'НОКАУТ!', 'НОКАУТ!', '¡K.O.!', 'K.O.!', 'K.O. !', 'NOCAUTE!'],
  timeUp: ['TIME!', 'ВРЕМЯ!', 'ЧАС!', '¡TIEMPO!', 'ZEIT!', 'TEMPS !', 'TEMPO!'],
  // выбор бойца
  chooseFighter: ['CHOOSE FIGHTER', 'ВЫБОР БОЙЦА', 'ВИБІР БІЙЦЯ', 'ELIGE LUCHADOR', 'KÄMPFER WÄHLEN', 'CHOISIS TON COMBATTANT', 'ESCOLHA O LUTADOR'],
  ready: ['READY!', 'ГОТОВ!', 'ГОТОВИЙ!', '¡LISTO!', 'BEREIT!', 'PRÊT !', 'PRONTO!'],
  selectHint: ['{keys} choose · {shift} ready', '{keys} выбор · {shift} готов', '{keys} вибір · {shift} готовий', '{keys} elegir · {shift} listo', '{keys} wählen · {shift} bereit', '{keys} choisir · {shift} prêt', '{keys} escolher · {shift} pronto'],
  botPicks: ['the bot picks at random', 'бот выбирает сам', 'бот обирає сам', 'el bot elige al azar', 'der Bot wählt zufällig', 'le bot choisit au hasard', 'o bot escolhe sozinho'],
  altColors: ['alt colors', 'другие цвета', 'інші кольори', 'otros colores', 'andere Farben', 'autres couleurs', 'outras cores'],
  bioShifty: ['Punk kid. Taps faster than he thinks.', 'Панк. Тапает быстрее, чем думает.', 'Панк. Тапає швидше, ніж думає.', 'Punk. Pulsa más rápido de lo que piensa.', 'Punk. Tippt schneller, als er denkt.', "Punk. Tape plus vite qu'il ne pense.", 'Punk. Aperta mais rápido do que pensa.'],
  bioBully: ['A bull. Hates red. Loves overalls.', 'Бык. Не любит красное. Любит комбинезоны.', 'Бик. Не любить червоне. Любить комбінезони.', 'Un toro. Odia el rojo. Ama los petos.', 'Ein Stier. Hasst Rot. Liebt Latzhosen.', 'Un taureau. Déteste le rouge. Adore les salopettes.', 'Um touro. Odeia vermelho. Ama macacões.'],
  bioJarona: ['Too cool to open his eyes.', 'Слишком крут, чтобы открывать глаза.', 'Надто крутий, щоб розплющувати очі.', 'Demasiado guay para abrir los ojos.', 'Zu cool, um die Augen zu öffnen.', 'Trop cool pour ouvrir les yeux.', 'Descolado demais para abrir os olhos.'],
  bioRobo: ['Built to press Tab. Chose Shift.', 'Создан жать Tab. Выбрал Shift.', 'Створений тиснути Tab. Обрав Shift.', 'Hecho para pulsar Tab. Eligió Shift.', 'Gebaut für Tab. Wählte Shift.', 'Conçu pour Tab. A choisi Shift.', 'Feito para apertar Tab. Escolheu Shift.'],
  bioGranny: ['Types in ALL CAPS since 1962.', 'Пишет КАПСОМ с 1962 года.', 'Пише КАПСОМ з 1962 року.', 'Escribe EN MAYÚSCULAS desde 1962.', 'Schreibt seit 1962 IN GROSSBUCHSTABEN.', 'Écrit EN MAJUSCULES depuis 1962.', 'Escreve EM MAIÚSCULAS desde 1962.'],
  // предметы
  itemMedkit: ['Medkit', 'Аптечка', 'Аптечка', 'Botiquín', 'Medikit', 'Trousse', 'Kit médico'],
  itemMedkitD: ['+25 HP', '+25 HP', '+25 HP', '+25 HP', '+25 HP', '+25 PV', '+25 HP'],
  itemDamage: ['Damage x2', 'Урон x2', 'Шкода x2', 'Daño x2', 'Schaden x2', 'Dégâts x2', 'Dano x2'],
  itemDamageD: ['next combo deals double', 'следующее комбо ×2', 'наступне комбо ×2', 'el próximo combo hace el doble', 'nächste Combo doppelt', 'le prochain combo double', 'próximo combo causa o dobro'],
  itemSpeed: ['Speed', 'Скорость', 'Швидкість', 'Velocidad', 'Tempo', 'Vitesse', 'Velocidade'],
  itemSpeedD: ['+40% speed for 5 s', '+40% скорости на 5 с', '+40% швидкості на 5 с', '+40% de velocidad 5 s', '+40% Tempo für 5 s', '+40 % de vitesse 5 s', '+40% de velocidade por 5 s'],
  itemDynamite: ['Dynamite', 'Динамит', 'Динаміт', 'Dinamita', 'Dynamit', 'Dynamite', 'Dinamite'],
  itemDynamiteD: ['hot potato! touch the enemy to pass it', 'горячая картошка: коснись врага — передай', 'гаряча картопля: торкнись ворога — передай', '¡papa caliente! toca al rival para pasarla', 'heiße Kartoffel! Gegner berühren = weitergeben', "patate chaude ! touche l'ennemi pour la passer", 'batata quente! toque no rival para passar'],
  itemMine: ['Mine', 'Мина', 'Міна', 'Mina', 'Mine', 'Mine', 'Mina'],
  itemMineD: ['blows up under whoever steps on it', 'взрывается под тем, кто наступит', 'вибухає під тим, хто наступить', 'explota bajo quien la pise', 'explodiert unter dem, der drauftritt', 'explose sous celui qui marche dessus', 'explode sob quem pisar nela'],
  itemPoison: ['Medkit?', 'Аптечка?', 'Аптечка?', '¿Botiquín?', 'Medikit?', 'Trousse ?', 'Kit médico?'],
  itemPoisonD: ['look closer… −3 HP/s for 5 s', 'присмотрись… −3 HP/с 5 секунд', 'придивись… −3 HP/с 5 секунд', 'mira bien… −3 HP/s durante 5 s', 'genau hinsehen… −3 HP/s für 5 s', 'regarde bien… −3 PV/s pendant 5 s', 'olhe bem… −3 HP/s por 5 s'],
  itemSticky: ['Sticky key', 'Залипшая клавиша', 'Залипла клавіша', 'Tecla pegada', 'Klemmende Taste', 'Touche collée', 'Tecla presa'],
  itemStickyD: ["enemy's last key gets stuck for 3 s", 'у врага залипает последняя клавиша на 3 с', 'у ворога залипає остання клавіша на 3 с', 'la última tecla del rival se pega 3 s', 'letzte Taste des Gegners klemmt 3 s', "la dernière touche de l'ennemi colle 3 s", 'a última tecla do rival trava por 3 s'],
  // всплывашки
  popHp: ['+25 HP', '+25 HP', '+25 HP', '+25 HP', '+25 HP', '+25 PV', '+25 HP'],
  popDamage: ['x2 DAMAGE!', 'УРОН x2!', 'ШКОДА x2!', '¡DAÑO x2!', 'SCHADEN x2!', 'DÉGÂTS x2 !', 'DANO x2!'],
  popSpeed: ['SPEED!', 'СКОРОСТЬ!', 'ШВИДКІСТЬ!', '¡VELOCIDAD!', 'TEMPO!', 'VITESSE !', 'VELOCIDADE!'],
  popPoison: ['POISON lol', 'ОТРАВА лол', 'ОТРУТА лол', 'VENENO jaja', 'GIFT lol', 'POISON mdr', 'VENENO kkk'],
  popSticky: ['STUCK KEY!', 'КЛАВИША ЗАЛИПЛА!', 'КЛАВІША ЗАЛИПЛА!', '¡TECLA PEGADA!', 'TASTE KLEMMT!', 'TOUCHE COLLÉE !', 'TECLA TRAVADA!'],
  popDynamite: ['HOT POTATO!', 'ГОРЯЧАЯ КАРТОШКА!', 'ГАРЯЧА КАРТОПЛЯ!', '¡PAPA CALIENTE!', 'HEISSE KARTOFFEL!', 'PATATE CHAUDE !', 'BATATA QUENTE!'],
  popPass: ['PASS!', 'ДЕРЖИ!', 'ТРИМАЙ!', '¡TOMA!', 'FANG!', 'TIENS !', 'TOMA!'],
  popBlock: ['BLOCK', 'БЛОК', 'БЛОК', 'BLOQUEO', 'BLOCK', 'BLOCAGE', 'BLOQUEIO'],
  popCombo: ['COMBO!', 'КОМБО!', 'КОМБО!', '¡COMBO!', 'COMBO!', 'COMBO !', 'COMBO!'],
  popPower: ['POWER!', 'МОЩЬ!', 'ПОТУЖНО!', '¡PODER!', 'POWER!', 'PUISSANCE !', 'PODER!'],
  popDodge: ['DUCK!', 'ПРИСЕЛ!', 'ПРИСІВ!', '¡AGACHADO!', 'GEDUCKT!', 'ESQUIVÉ !', 'ABAIXOU!'],
  // как играть
  howLeft: ['LEFT FIGHTER', 'БОЕЦ СЛЕВА', 'БОЄЦЬ ЗЛІВА', 'LUCHADOR IZQ.', 'LINKER KÄMPFER', 'COMBATTANT G.', 'LUTADOR ESQ.'],
  howRight: ['RIGHT FIGHTER', 'БОЕЦ СПРАВА', 'БОЄЦЬ СПРАВА', 'LUCHADOR DER.', 'RECHTER KÄMPFER', 'COMBATTANT D.', 'LUTADOR DIR.'],
  howMove: ['move', 'ходьба', 'рух', 'mover', 'laufen', 'bouger', 'mover'],
  howJump: ['jump', 'прыжок', 'стрибок', 'saltar', 'springen', 'sauter', 'pular'],
  howCrouch: ['crouch', 'присесть', 'присісти', 'agacharse', 'ducken', "s'accroupir", 'agachar'],
  howTap: ['tap = punch / combo', 'тапы — удар / комбо', 'тапи — удар / комбо', 'toques = golpe / combo', 'tippen = Schlag / Combo', 'tape = coup / combo', 'toques = soco / combo'],
  howHold: ['hold = block', 'держать — блок', 'тримати — блок', 'mantener = bloqueo', 'halten = Block', 'maintenir = blocage', 'segurar = bloqueio'],
  howCombos: ['TAPS → COMBO', 'ТАПЫ → КОМБО', 'ТАПИ → КОМБО', 'TOQUES → COMBO', 'TIPPEN → COMBO', 'TAPES → COMBO', 'TOQUES → COMBO'],
  howCombo1: ['1 tap — jab, 4 (high)', '1 тап — джеб, 4 (в голову)', '1 тап — джеб, 4 (у голову)', '1 toque — jab, 4 (arriba)', '1× — Jab, 4 (Kopf)', '1 tape — jab, 4 (haut)', '1 toque — jab, 4 (alto)'],
  howCombo2: ['2 taps — double, 9 (high)', '2 тапа — двойка, 9 (в голову)', '2 тапи — двійка, 9 (у голову)', '2 toques — doble, 9 (arriba)', '2× — Doppel, 9 (Kopf)', '2 tapes — double, 9 (haut)', '2 toques — duplo, 9 (alto)'],
  howCombo3: ['3 taps — + body kick, 16', '3 тапа — + удар ногой в корпус, 16', '3 тапи — + удар ногою в корпус, 16', '3 toques — + patada al cuerpo, 16', '3× — + Tritt in den Körper, 16', '3 tapes — + coup de pied au corps, 16', '3 toques — + chute no corpo, 16'],
  howCombo4: ['4+ — ROUNDHOUSE KICK, 25, then 0.6 s helpless', '4+ — КРУГОВОЙ С НОГИ, 25, но 0.6 с беспомощен', '4+ — КРУГОВИЙ З НОГИ, 25, але 0.6 с безпорадний', '4+ — PATADA GIRATORIA, 25, luego 0.6 s indefenso', '4+ — DREHKICK, 25, dann 0,6 s wehrlos', '4+ — COUP DE PIED RETOURNÉ, 25, puis 0,6 s sans défense', '4+ — CHUTE GIRATÓRIO, 25, depois 0,6 s indefeso'],
  howTip: ['Crouch + tap — sweep kick (low, only a jump avoids it). In the air + tap — flying kick. Block cuts damage by 75%. First to win 2 rounds wins.', 'Присед + тап — подсечка (по ногам, спасает только прыжок). В прыжке + тап — удар ногой в полёте. Блок режет урон на 75%. Матч — до 2 побед в раундах.', 'Присід + тап — підсічка (по ногах, рятує лише стрибок). У стрибку + тап — удар ногою в польоті. Блок зменшує шкоду на 75%. Матч — до 2 перемог у раундах.', 'Agachado + toque: barrida (abajo, solo saltar la evita). En el aire + toque: patada voladora. El bloqueo quita un 75%. Gana quien gane 2 rondas.', 'Ducken + tippen: Feger (unten, nur Springen hilft). In der Luft + tippen: Flugtritt. Block senkt Schaden um 75 %. Wer 2 Runden gewinnt, siegt.', "Accroupi + tape : balayage (bas, seul un saut l'évite). En l'air + tape : coup volant. Le blocage réduit les dégâts de 75 %. 2 manches gagnantes.", 'Agachado + toque: rasteira (baixo, só pular evita). No ar + toque: voadora. O bloqueio reduz o dano em 75%. Vence quem ganhar 2 rounds.'],
  howItems: ['FALLING STUFF', 'ЧТО ПАДАЕТ С НЕБА', 'ЩО ПАДАЄ З НЕБА', 'COSAS QUE CAEN', 'WAS VOM HIMMEL FÄLLT', 'CE QUI TOMBE DU CIEL', 'O QUE CAI DO CÉU'],
  howMaps: ['The arena SHIFTs every 15–20 s — 15 arenas, each with its own rules (read the hint under the arena name). Sometimes fighters SWAP places.', 'Арена SHIFTится каждые 15–20 с — 15 арен, у каждой свои правила (подсказка под названием арены). Иногда бойцы меняются местами.', 'Арена SHIFTиться кожні 15–20 с — 15 арен, у кожної свої правила (підказка під назвою арени). Іноді бійці міняються місцями.', 'La arena hace SHIFT cada 15–20 s: 15 arenas, cada una con sus reglas (mira la pista bajo el nombre). A veces los luchadores cambian de sitio.', 'Die Arena SHIFTet alle 15–20 s – 15 Arenen mit eigenen Regeln (Hinweis unter dem Arenanamen). Manchmal tauschen die Kämpfer die Plätze.', "L'arène SHIFTe toutes les 15–20 s : 15 arènes, chacune avec ses règles (indice sous le nom). Parfois les combattants échangent leurs places.", 'A arena dá SHIFT a cada 15–20 s: 15 arenas, cada uma com suas regras (dica sob o nome da arena). Às vezes os lutadores trocam de lugar.'],
  howWin: ['Windows: turn off the Sticky Keys shortcut (5× Shift) or it will pop up mid-fight.', 'Windows: отключи «Залипание клавиш» (5× Shift), иначе оно выскочит посреди боя.', 'Windows: вимкни «Залипання клавіш» (5× Shift), інакше воно вискочить посеред бою.', 'Windows: desactiva el atajo de Teclas especiales (5× Shift) o saltará en plena pelea.', 'Windows: Einrastfunktion-Kürzel (5× Shift) ausschalten, sonst ploppt es mitten im Kampf auf.', 'Windows : désactive le raccourci Touches rémanentes (5× Shift), sinon il surgira en plein combat.', 'Windows: desative o atalho das Teclas de Aderência (5× Shift) ou ele aparece no meio da luta.'],
  // арены
  arenaCity: ['CITY', 'ГОРОД', 'МІСТО', 'CIUDAD', 'STADT', 'VILLE', 'CIDADE'],
  arenaCityD: ['rush hour: items fall twice as often', 'час пик: предметы падают вдвое чаще', 'година пік: предмети падають удвічі частіше', 'hora punta: caen el doble de objetos', 'Rushhour: doppelt so viele Items', "heure de pointe : deux fois plus d'objets", 'hora do rush: o dobro de itens'],
  arenaIce: ['ICE', 'ЛЁД', 'ЛІД', 'HIELO', 'EIS', 'GLACE', 'GELO'],
  arenaIceD: ['slippery, frozen fists punch slower', 'скользко, замёрзшие руки бьют медленнее', "слизько, замерзлі руки б'ють повільніше", 'resbala y los puños congelados van lentos', 'rutschig, gefrorene Fäuste schlagen langsamer', 'ça glisse, les poings gelés frappent moins vite', 'escorrega, punhos congelados socam devagar'],
  arenaDark: ['DARKNESS', 'ТЕМНОТА', 'ТЕМРЯВА', 'OSCURIDAD', 'DUNKELHEIT', 'TÉNÈBRES', 'ESCURIDÃO'],
  arenaDarkD: ['hits from the dark deal +25% damage', 'удары из темноты на 25% больнее', 'удари з темряви на 25% болючіші', 'los golpes en la oscuridad hacen +25%', 'Treffer aus dem Dunkeln: +25 % Schaden', 'les coups dans le noir font +25 %', 'golpes no escuro causam +25%'],
  arenaMoon: ['MOON', 'ЛУНА', 'МІСЯЦЬ', 'LUNA', 'MOND', 'LUNE', 'LUA'],
  arenaMoonD: ['low gravity, hits launch you far', 'низкая гравитация, удары подбрасывают далеко', 'низька гравітація, удари підкидають далеко', 'poca gravedad, los golpes lanzan lejos', 'wenig Schwerkraft, Treffer schleudern weit', 'gravité faible, les coups projettent loin', 'pouca gravidade, golpes arremessam longe'],
  arenaMirror: ['MIRROR', 'ЗЕРКАЛО', 'ДЗЕРКАЛО', 'ESPEJO', 'SPIEGEL', 'MIROIR', 'ESPELHO'],
  arenaMirrorD: ['left ↔ right, 25% of damage reflects back', 'лево ↔ право, 25% урона отражается обратно', 'ліво ↔ право, 25% шкоди відбивається назад', 'izq. ↔ der., el 25% del daño rebota', 'links ↔ rechts, 25 % Schaden prallt zurück', 'gauche ↔ droite, 25 % des dégâts renvoyés', 'esq. ↔ dir., 25% do dano volta'],
  arenaWing: ['WING', 'КРЫЛО', 'КРИЛО', 'ALA', 'TRAGFLÄCHE', 'AILE', 'ASA'],
  arenaWingD: ["don't fall off! hits knock harder", 'не упади! удары отбрасывают сильнее', 'не впади! удари відкидають сильніше', '¡no te caigas! los golpes empujan más', 'nicht runterfallen! Treffer stoßen stärker', 'ne tombe pas ! les coups repoussent plus fort', 'não caia! golpes empurram mais'],
  arenaVolcano: ['VOLCANO', 'ВУЛКАН', 'ВУЛКАН', 'VOLCÁN', 'VULKAN', 'VOLCAN', 'VULCÃO'],
  arenaVolcanoD: ['lava geysers erupt from the floor', 'из пола бьют лавовые гейзеры', "з підлоги б'ють лавові гейзери", 'géiseres de lava brotan del suelo', 'Lavageysire brechen aus dem Boden', 'des geysers de lave jaillissent du sol', 'gêiseres de lava saem do chão'],
  arenaCircus: ['CIRCUS', 'ЦИРК', 'ЦИРК', 'CIRCO', 'ZIRKUS', 'CIRQUE', 'CIRCO'],
  arenaCircusD: ['trampoline floor: everything bounces', 'пол-батут: всё отскакивает', 'підлога-батут: усе відскакує', 'suelo de trampolín: todo rebota', 'Trampolinboden: alles federt', 'sol trampoline : tout rebondit', 'chão de cama elástica: tudo quica'],
  arenaFactory: ['FACTORY', 'ЗАВОД', 'ЗАВОД', 'FÁBRICA', 'FABRIK', 'USINE', 'FÁBRICA'],
  arenaFactoryD: ['conveyor belt that switches direction', 'конвейер, который меняет направление', 'конвеєр, що змінює напрямок', 'cinta transportadora que cambia de sentido', 'Förderband, das die Richtung wechselt', 'tapis roulant qui change de sens', 'esteira que muda de direção'],
  arenaWater: ['DEEP SEA', 'ГЛУБИНА', 'ГЛИБИНА', 'ABISMO', 'TIEFSEE', 'ABYSSES', 'FUNDO DO MAR'],
  arenaWaterD: ['underwater: slow, floaty, punches drag', 'под водой: всё медленно, удары вязнут', "під водою: усе повільно, удари в'язнуть", 'bajo el agua: lento y los golpes pesan', 'unter Wasser: langsam, Schläge zäh', "sous l'eau : tout est lent, les coups traînent", "debaixo d'água: lento, socos pesados"],
  arenaMagnet: ['MAGNET', 'МАГНИТ', 'МАГНІТ', 'IMÁN', 'MAGNET', 'AIMANT', 'ÍMÃ'],
  arenaMagnetD: ['fighters are pulled together', 'бойцов тянет друг к другу', 'бійців тягне одне до одного', 'los luchadores se atraen', 'Kämpfer ziehen sich an', "les combattants s'attirent", 'os lutadores se atraem'],
  arenaCasino: ['CASINO', 'КАЗИНО', 'КАЗИНО', 'CASINO', 'KASINO', 'CASINO', 'CASSINO'],
  arenaCasinoD: ['every hit rolls the dice: ×0.5 to ×3', 'каждый удар — лотерея: от ×0.5 до ×3', 'кожен удар — лотерея: від ×0.5 до ×3', 'cada golpe es una apuesta: ×0.5 a ×3', 'jeder Treffer würfelt: ×0,5 bis ×3', 'chaque coup est un pari : ×0,5 à ×3', 'cada golpe é uma aposta: ×0,5 a ×3'],
  popJackpot: ['JACKPOT!', 'ДЖЕКПОТ!', 'ДЖЕКПОТ!', '¡PREMIO GORDO!', 'JACKPOT!', 'JACKPOT !', 'JACKPOT!'],
  popReverse: ['REVERSE!', 'РЕВЕРС!', 'РЕВЕРС!', '¡REVERSA!', 'RÜCKWÄRTS!', 'INVERSION !', 'REVERSO!'],
  popEruption: ['ERUPTION!', 'ИЗВЕРЖЕНИЕ!', 'ВИВЕРЖЕННЯ!', '¡ERUPCIÓN!', 'AUSBRUCH!', 'ÉRUPTION !', 'ERUPÇÃO!'],
  arenaSewer: ['SEWER', 'КАНАЛИЗАЦИЯ', 'КАНАЛІЗАЦІЯ', 'ALCANTARILLA', 'KANALISATION', 'ÉGOUTS', 'ESGOTO'],
  arenaSewerD: ['toxic stink: everyone slowly loses HP', 'ядовитая вонь: у всех потихоньку уходят жизни', 'отруйний сморід: у всіх потроху минає життя', 'hedor tóxico: todos pierden vida poco a poco', 'giftiger Gestank: alle verlieren langsam HP', 'puanteur toxique : tout le monde perd des PV', 'fedor tóxico: todos perdem vida aos poucos'],
  arenaBeach: ['NEON BEACH', 'НЕОН-ПЛЯЖ', 'НЕОН-ПЛЯЖ', 'PLAYA NEÓN', 'NEON-STRAND', 'PLAGE NÉON', 'PRAIA NEON'],
  arenaBeachD: ['sports cars race through — jump!', 'проносятся спорткары — прыгай!', 'проносяться спорткари — стрибай!', 'pasan deportivos a toda velocidad: ¡salta!', 'Sportwagen rasen durch – spring!', 'des bolides passent : saute !', 'carros esportivos passam: pule!'],
  popCar: ['CAR!', 'МАШИНА!', 'МАШИНА!', '¡COCHE!', 'AUTO!', 'VOITURE !', 'CARRO!'],
  fullscreen: ['FULL SCREEN', 'ПОЛНЫЙ ЭКРАН', 'ПОВНИЙ ЕКРАН', 'PANTALLA COMPLETA', 'VOLLBILD', 'PLEIN ÉCRAN', 'TELA CHEIA'],
  botLevel: ['difficulty', 'сложность', 'складність', 'dificultad', 'Schwierigkeit', 'difficulté', 'dificuldade'],
  lvlEasy: ['EASY', 'ЛЁГКИЙ', 'ЛЕГКИЙ', 'FÁCIL', 'LEICHT', 'FACILE', 'FÁCIL'],
  lvlNormal: ['NORMAL', 'НОРМАЛЬНЫЙ', 'ЗВИЧАЙНИЙ', 'NORMAL', 'NORMAL', 'NORMAL', 'NORMAL'],
  lvlHard: ['HARD', 'СЛОЖНЫЙ', 'СКЛАДНИЙ', 'DIFÍCIL', 'SCHWER', 'DIFFICILE', 'DIFÍCIL'],
  statHits: ['hits', 'ударов', 'ударів', 'golpes', 'Treffer', 'coups', 'golpes'],
  statDamage: ['damage', 'урон', 'шкода', 'daño', 'Schaden', 'dégâts', 'dano'],
  statCombo: ['best combo', 'лучшая серия', 'найкраща серія', 'mejor combo', 'beste Combo', 'meilleur combo', 'melhor combo'],
  statBlocks: ['blocked', 'заблокировано', 'заблоковано', 'bloqueados', 'geblockt', 'bloqués', 'bloqueados'],
  tutorial: ['TAP SHIFT = punch · HOLD SHIFT = block · tap fast = combo', 'ТАПАЙ SHIFT = удар · ДЕРЖИ SHIFT = блок · быстро тапай = комбо', 'ТАПАЙ SHIFT = удар · ТРИМАЙ SHIFT = блок · швидко тапай = комбо', 'TOCA SHIFT = golpe · MANTÉN SHIFT = bloqueo · rápido = combo', 'SHIFT TIPPEN = Schlag · SHIFT HALTEN = Block · schnell = Combo', 'TAPE SHIFT = coup · MAINTIENS SHIFT = blocage · vite = combo', 'TOQUE SHIFT = soco · SEGURE SHIFT = bloqueio · rápido = combo'],
  arenaFarm: ['BULL FARM', 'БЫЧЬЯ ФЕРМА', 'БИЧАЧА ФЕРМА', 'GRANJA DEL TORO', 'BULLENFARM', 'FERME DU TAUREAU', 'FAZENDA DO TOURO'],
  arenaFarmD: ['mind the cow pies and the birds!', 'берегись лепёшек и птиц!', 'стережися кізяків і птахів!', '¡cuidado con las boñigas y los pájaros!', 'Achtung: Kuhfladen und Vögel!', 'gare aux bouses et aux oiseaux !', 'cuidado com o esterco e os pássaros!'],
  popDung: ['EWW!', 'ФУ!', 'ФУ!', '¡PUAJ!', 'IIH!', 'BEURK !', 'ECA!'],
  popSplat: ['SPLAT!', 'ШЛЁП!', 'ШЛЬОП!', '¡PLAF!', 'PLATSCH!', 'SPLAT !', 'SPLAT!'],
  popSweep: ['SWEEP!', 'ПОДСЕЧКА!', 'ПІДСІЧКА!', '¡BARRIDA!', 'FEGER!', 'BALAYAGE !', 'RASTEIRA!'],
  popAirKick: ['FLYING KICK!', 'УДАР В ПОЛЁТЕ!', 'УДАР У ПОЛЬОТІ!', '¡PATADA VOLADORA!', 'FLUGTRITT!', 'COUP VOLANT !', 'VOADORA!'],
  round: ['ROUND', 'РАУНД', 'РАУНД', 'RONDA', 'RUNDE', 'MANCHE', 'ROUND'],
  finalRound: ['FINAL ROUND', 'ФИНАЛЬНЫЙ РАУНД', 'ФІНАЛЬНИЙ РАУНД', 'RONDA FINAL', 'FINALE RUNDE', 'MANCHE FINALE', 'ROUND FINAL'],
  roundsScore: ['rounds', 'раунды', 'раунди', 'rondas', 'Runden', 'manches', 'rounds'],
  takesRound: ['takes the round', 'берёт раунд', 'бере раунд', 'gana la ronda', 'holt die Runde', 'remporte la manche', 'vence o round'],
  popOverboard: ['OVERBOARD!', 'ЗА БОРТ!', 'ЗА БОРТ!', '¡AL VACÍO!', 'ÜBER BORD!', 'PAR-DESSUS BORD !', 'AO VAZIO!'],
  popGust: ['GUST!', 'ПОРЫВ ВЕТРА!', 'ПОРИВ ВІТРУ!', '¡RÁFAGA!', 'WINDSTOSS!', 'RAFALE !', 'RAJADA!'],
  popSwap: ['SWAP!', 'РОКИРОВКА!', 'РОКІРОВКА!', '¡CAMBIO!', 'TAUSCH!', 'ÉCHANGE !', 'TROCA!'],
} satisfies Record<string, Row>;

export type StrKey = keyof typeof STRINGS;

function detect(): Lang {
  try {
    const saved = localStorage.getItem('bullshift.lang');
    if (saved && (LANGS as readonly string[]).includes(saved)) return saved as Lang;
  } catch {
    /* приватный режим и т.п. */
  }
  const nav = (navigator.language || 'en').toLowerCase().slice(0, 2);
  if (nav === 'be' || nav === 'kk') return 'ru';
  return (LANGS as readonly string[]).includes(nav) ? (nav as Lang) : 'en';
}

let lang: Lang = detect();

export function t(key: StrKey): string {
  return STRINGS[key][LANGS.indexOf(lang)] || STRINGS[key][0];
}

export function getLang() {
  return lang;
}

/** Следующий язык по кругу */
export function nextLang() {
  lang = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];
  try {
    localStorage.setItem('bullshift.lang', lang);
  } catch {
    /* ignore */
  }
}
