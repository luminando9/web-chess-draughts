# Échecs et dames · Chess and Draughts · Ajedrez y damas

**[Jouer en ligne](https://luminando9.github.io/web-chess-draughts/fr/)** · **[Play online](https://luminando9.github.io/web-chess-draughts/)** · **[Jugar en línea](https://luminando9.github.io/web-chess-draughts/es/)**

[Français](#français) · [English](#english) · [Español](#español)

## Français

Site web de jeux d'échecs et de dames (anglaises, espagnoles et internationales). Tout fonctionne dans le navigateur, sans serveur ni base de données.

Les trois variantes de dames se jouent à deux sur le même appareil, avec leurs règles : prises obligatoires, promotion, fin de partie et parties nulles. Les échecs suivent aussi leurs règles : roque, prise en passant, promotion, échec et mat et parties nulles. Chaque partie s'ouvre contre l'ordinateur, au niveau facile, et le joueur commence. On peut choisir l'un des trois niveaux ou jouer à deux, et le navigateur retient le dernier adversaire. Une partie inachevée de chaque jeu y est aussi conservée, pour la reprendre depuis le menu. La pendule est facultative dans tous les jeux.

Node.js 22.12 ou plus récent est nécessaire.

```sh
npm install
npm run dev      # développement
npm test         # tests
npm run build    # vérification des types et compilation dans dist/
```

Au clavier : Tab pour entrer dans le plateau, flèches pour changer de case, Entrée ou Espace pour choisir une pièce, puis sa destination.

Le thème peut être clair, sombre ou automatique, et le navigateur retient ce choix.

Le jeu s'installe comme une application sur Android, iPhone et ordinateur, et fonctionne sans connexion après la première visite.

La police Alegreya Sans, incluse dans `public/fonts`, est distribuée sous licence [SIL OFL 1.1](public/fonts/OFL.txt).

## English

Website for playing chess and draughts (English, Spanish and international). Everything runs in the browser, with no server or database.

The three draughts variants can be played by two people on the same device, with their rules: compulsory captures, crowning, end of the game and draws. Chess also follows its rules: castling, en passant, promotion, checkmate and draws. Each game opens against the computer, at the easy level, and the player moves first. You can choose one of three levels or two players, and the browser remembers the last opponent. It also keeps one unfinished game of each kind, to continue from the menu. The clock is optional in every game.

Requires Node.js 22.12 or later.

```sh
npm install
npm run dev      # development
npm test         # tests
npm run build    # type checking and build into dist/
```

Keyboard: Tab to enter the board, arrow keys to change square, Enter or Space to choose a piece and then its destination.

The theme can be light, dark or automatic, and the browser remembers the choice.

The game can be installed as an app on Android, iPhone and computers, and works offline after the first visit.

The Alegreya Sans font, included in `public/fonts`, is distributed under the [SIL OFL 1.1](public/fonts/OFL.txt) licence.

## Español

Web con juegos de ajedrez y damas (inglesas, españolas e internacionales). Todo funciona en el navegador, sin servidor ni base de datos.

Las tres variantes de damas permiten jugar a dos personas en el mismo dispositivo, con sus reglas: capturas obligatorias, coronación, final de partida y tablas. El ajedrez también sigue sus reglas: enroque, captura al paso, coronación, jaque mate y tablas. Cada partida se abre contra el ordenador, en nivel fácil, y empieza la persona. Se puede elegir uno de los tres niveles o dos jugadores, y el navegador recuerda el último rival. También guarda una partida sin terminar de cada juego, para continuarla desde el menú. El reloj es opcional en todos los juegos.

Requiere Node.js 22.12 o posterior.

```sh
npm install
npm run dev      # desarrollo
npm test         # pruebas
npm run build    # comprobación de tipos y compilación en dist/
```

Teclado: Tab para entrar en el tablero, flechas para cambiar de casilla, Intro o Espacio para elegir una pieza y después su destino.

El tema puede ser claro, oscuro o automático, y el navegador recuerda la elección.

El juego se puede instalar como aplicación en Android, iPhone y ordenador, y funciona sin conexión tras la primera visita.

La fuente Alegreya Sans, incluida en `public/fonts`, se distribuye con licencia [SIL OFL 1.1](public/fonts/OFL.txt).
