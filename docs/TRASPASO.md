# Guía de traspaso: cómo seguir trabajando en Mesa Commander

Este documento es para cualquier persona (o cualquier Claude, desde cualquier cuenta) que vaya a cambiar esta aplicación.
Léelo junto con [`CLAUDE.md`](../CLAUDE.md), que tiene las normas obligatorias. Si algo de aquí contradice `CLAUDE.md`, manda `CLAUDE.md`.

Última actualización: 21-12-2026, tras la **tanda 56** (mazo «Planeswalkers (Commodore Guff)» de Picón).

---

## 1. Qué es y cuál es el objetivo

- **Mesa Commander** es una web para jugar a **Magic: The Gathering, formato Commander**, entre amigos por Internet (hasta 4 jugadores, los huecos los ocupan bots), con chat de voz.
- Funciona en un servidor propio: una **Raspberry Pi 5 con Docker**. Los jugadores solo abren el navegador y ponen la contraseña de invitación.
- **Objetivo principal ahora mismo:** que **cada carta haga sola lo que dice su texto oficial (Oracle)** y que el juego **solo pregunte al jugador cuando las reglas le dejan elegir** («puedes», «elige», «objetivo»…). Los bots deciden solos.
- Prioridad: arreglar **mecánicas** (sirven para muchas cartas a la vez) antes que parches carta a carta.
- Si una carta necesita reglas que el motor no tiene (capas, efectos de reemplazo generales, copias complejas, fases…), **no se hace a medias**: se deja apuntada como pendiente.

## 2. Quién trabaja y cómo se sube

- Repositorio: `piconcd/mesa-commander`, **una sola rama: `main`**. No se crean ramas ni forks.
- **Todo lo que llega a `main` se instala solo en la Raspberry a las 07:00 (hora de Madrid)**, aunque haya una partida en marcha (`scripts/update-from-github.sh`). Un error en `main` rompe la partida de todos, así que **nunca se sube nada a medias**.
- **Nadie toca la Raspberry a mano.** GitHub es la única forma de cambiar el servidor.
- Las personas revisan los cambios y los suben con **GitHub Desktop**. **Claude no hace `git commit` ni `git push` salvo que se lo pidan expresamente en ese momento.**
- GitHub Actions (`.github/workflows/mesa-ci.yml`) pasa las pruebas en cada subida.

### Ahora sois dos personas: cómo no pisaros

1. **Antes de empezar cualquier cosa: «Fetch origin» y luego «Pull origin»** en GitHub Desktop. Claude debe recordarlo al empezar cada tanda.
2. **Avisaos de qué tanda vais a hacer y con qué número** (la siguiente libre es la **57**). Cada tanda añade un bloque `Tanda N` al final del script de `app/index.html`; si los dos hacéis la «57» a la vez, chocaréis.
3. **Subid cambios pequeños y a menudo.** Cuanto más tiempo pase entre el «Pull» y el «Push», más probable es un conflicto.
4. Si GitHub Desktop avisa de **conflicto en `app/index.html`**: casi siempre es porque los dos habéis añadido un bloque al final o un mazo a `PRESET_DECKS`. Hay que **conservar los dos bloques** (uno detrás del otro), nunca borrar el del otro. Después, volver a pasar las pruebas.
5. No subáis nada que no haya pasado las tres comprobaciones del apartado 6.

## 3. Cómo está hecho (resumen)

| Parte | Archivo | Notas |
| --- | --- | --- |
| Interfaz + motor de reglas + bots + intérprete de textos + mazos | `app/index.html` | Un único archivo de ~27.000 líneas. **Es el motor de las partidas reales.** |
| Servidor | `server/index.mjs` | Node + WebSockets. Abre un Chromium sin ventana (Playwright) con `app/index.html?engine=1`, que hace de anfitrión. |
| Puente servidor ↔ motor | `server/central.js` | El bloque `if (engine) {…}` corre en el Chromium del servidor; el resto, en el navegador de cada jugador. |
| Voz | `server/voice.js` | WebRTC. |
| Catálogo | `server/rules-catalog.mjs` | Descarga cada día las cartas Oracle de Scryfall (refresca los textos de los mazos) y el reglamento oficial (solo se guarda). |
| Motor nativo nuevo | `server/engine/*.mjs` | Experimental, **no se usa**. No conectarlo sin que lo pidan. |
| Pruebas | `tests/*.test.mjs` | `node:test`, sin dependencias. Ahora hay **373** y pasan todas. |
| Planes del motor | `docs/rules-engine-migration.md`, `docs/migration-status.md` | Reglas grandes que faltan (capas, reemplazos…). |

Detalles del modo servidor y de las convenciones del motor: ver `CLAUDE.md`.

### Mazos incluidos (`PRESET_DECKS` en `app/index.html`)

Están agrupados por apartados en el selector de mazos (`group`):

| Apartado | Mazos | De quién |
| --- | --- | --- |
| `piconcd` | 14 | Picón |
| `joaquin` | 5 | Joaquín |
| `miguel` | 12 | Miguel (y cualquier mazo guardado a mano que no sea de otro apartado) |
| `CDH` | 12 | Añadidos en la tanda 42: Y'shtola, Edgar Markov, The Ur-Dragon, Atraxa, Vivi Ornitier, Krenko, Teval, Sauron, Fire Lord Azula, Kaalia of the Vast, Giada, Pantlaza |

Para añadir un mazo: una línea más en `PRESET_DECKS` con `id` único (`p-…`), `name`, `group` y `text` en formato
`"Commander\n1 Nombre\n\nDeck\n1 Carta\n…"` (100 cartas contando el comandante; las cartas de dos caras se escriben `Cara A / Cara B`).
La prueba `tests/new-decks-tanda35.test.mjs` comprueba a qué apartado va cada `id`: si creas un apartado nuevo, actualízala.
Para cambiar cartas de un mazo basta con editar su `text` sin tocar el `id`: `syncPresets` pone al día la copia guardada en el
navegador de cada jugador (que es la que se juega) cuando vuelve a abrir la página. Los mazos importados a mano no se tocan.
Para quitar un mazo de las instalaciones ya existentes se usa `RETIRED_PRESETS`.

### Precons oficiales (`PRECON_CATALOG`, tanda 43)

Aparte de `PRESET_DECKS` hay un catálogo de **178 precons oficiales de Commander** (2011-2026, uno por producto, sin ediciones de coleccionista, *Commander Anthology* ni mazos de Magic Online), en el bloque de la tanda 43 al final del script. **No se instalan solos**: cada jugador añade los que quiera desde «Mazos e importar» → «Precons oficiales de Commander», y van al apartado `Precons · <producto>`. Las listas salen de [Westly/CommanderPrecons](https://github.com/Westly/CommanderPrecons) (decklists de Wizards en Moxfield). Para añadir uno nuevo: una línea más en `PRECON_CATALOG` con `id` único (`pc-…`), `name`, `set`, `year` y `text` (mismo formato que arriba); `tests/precons-tanda43.test.mjs` cuenta cuántos hay, así que actualiza el número.

## 4. En qué punto estamos

Se trabaja por **tandas** numeradas. Cada tanda es un bloque al final del script de `app/index.html` que empieza por
`/* ===… Tanda N: …` y explica qué hace. Las últimas:

| Tanda | Qué hizo |
| --- | --- |
| 35 | Mazos «Pirate argg» y «Crabs like to mill», apartado `miguel`. |
| 36 | Regla de leyendas (CR 704.5j): el jugador elige cuál conserva. |
| 37–38 | Mazos retirados; parpadeo (Ephemerate…) vuelve a funcionar. |
| 39 | Sunken Palace. |
| 40 | «Vista tabletop» opcional (4 tapetes, zoom…), desactivada por defecto. |
| 41 | Las cartas más jugadas en Commander (top 1.000 de EDHREC) que fallaban y los planeswalkers: costes alternativos (Force of Negation, Snuff Out…), pactos, emblemas, tutores, Seedborn Muse, Howling Mine, dioses de devoción, criaturas que se transforman en planeswalker… |
| 42 | Apartado `CDH` con 12 mazos y 45 cartas de esos mazos (Kaalia, eminencia de Edgar Markov y The Ur-Dragon, Vivi, Y'shtola, Giada, Pantlaza, Kiki-Jiki, Coat of Arms, Tiamat…). |
| 43 | Catálogo de 178 precons oficiales de Commander que cada jugador añade a sus mazos con un botón. No toca el motor de reglas: sus cartas no automatizadas se ven con «Comprobar cartas». |
| 44 | Segunda tanda de `CDH`: 44 cartas más. Costes adicionales (Demand Answers, Savage Order, New Blood), habilidades que dependen de la partida (Lyse Hext, Angelic Field Marshal, Scion of Draco), disparos de daño de combate (Balefire Dragon, Gishath, Quartzwood Crasher, Norn's Decree), lanzar gratis (Etali, Descendants' Path, Rishkar's Expertise), cementerio (Meren, Afterlife from the Loam, Emeria Shepherd, From the Rubble), The Scarab God, Angel of Serenity, Call the Spirit Dragons… Sus nombres internos empiezan por `l44` (la 43 de los precons ya usa `l43`). |
| 45 | Voz con datos móviles mediante un servidor TURN externo (Cloudflare). **Retirada**: no se llegó a activar y se deshizo (`git revert`); el problema de la voz con datos móviles sigue pendiente. |
| 46 | Tercera tanda de `CDH`: 16 cartas más. Daño doblado o prevenido antes de hacerse, para que vínculo vital y daño de comandante cuenten bien (Twinflame Tyrant, Gisela, Temple Altisaur, Bloodletter of Aclazotz), disparos extra (Veyran, Isshin, Delney), maná rojo que no se pierde (Ashling, Electro), Mauhúr, Rith, The Skullspore Nexus, Hunting Velociraptor, Sephara, Torrential Gearhulk y el emblema de Serra the Benevolent. Nombres internos `l46`. |
| 47 | Sobrecarga (overload): el motor resolvía cualquier hechizo con sobrecarga como Cyclonic Rift (devolver a la mano todo lo que no controlas), así que Damn, Vandalblast o Mizzium Mortars con sobrecarga hacían eso. Ahora se lee el texto de la carta cambiando «target» por «each». 16 de las 27 cartas con sobrecarga funcionan; las otras 11 avisan de que hay que hacerlo a mano y salen en «Comprobar cartas». Los bots solo eligen la sobrecarga cuando les compensa (Damn no, si destruiría sus propias criaturas). Nombres internos `l47`. |
| 48 | Precon «Planeswalker Party» (*Commander Masters*, Commodore Guff): de sus 85 cartas distintas, 31 tenían algo sin automatizar y ahora quedan 4. Contadores de lealtad (Commodore Guff, Gatewatch Beacon, Oath of Gideon, Forge of Heroes), habilidades de lealtad dos veces por turno (Oath of Teferi, The Chain Veil), impuestos y límites de ataque (Onakke Oathkeeper, Norn's Annex, Silent Arbiter, Promise of Loyalty, Teyo), planeswalkers que se convierten en criaturas (Sarkhan, Gideon Jura, Vronos, Sparkshaper Visionary), el emblema de Ajani, maná solo para planeswalkers o no criaturas (Interplanar Beacon, Narset, fichas de Guff) y habilidades que el motor leía a medias (Jace Beleren +2, Teyo +1, Guff −3, Ajani −2, Vronos −2, Oath of Teferi…). También arregla la regla de leyendas para las copias «no legendarias». Nombres internos `l48`. |
| 49 | Precons, primera tanda grande: las cartas que aparecen en más precons y fallaban. De las 6.583 cartas distintas de los 178 precons, las que tienen algo sin automatizar bajan de 2.343 a **2.285** (58 cartas, que suman 271 apariciones en los mazos). Tierras Thriving (entran giradas y eligen color), maldiciones (las auras que encantan a un jugador iban al cementerio: Curse of Opulence, Verbosity, Disturbance, Bounty, Shallow Graves, Chaos, the Forsaken, Predation), Return to Dust, Kher Keep, Magmaquake, Arasta, Martial Impetus, Duelist's Heritage, Myr Battlesphere, Agitator Ant, Orzhov Advokist, Aether Gale, Bloodthirsty Blade, Hoofprints of the Stag, Storm Herd, Gaze of Granite, Duneblast, Commander's Insignia, Rites of Flourishing y más. Informe: `tanda49.md` de Miguel. |
| 50 | Precons, segunda tanda grande: habilidades con {X} en el coste (Steel Hellkite, Kessig Wolf Run, Drana…), Oblivion Stone, Tragic Arrogance, Cataclysmic Gearhulk, Dockside Extortionist, Homeward Path, tierras de almacenamiento y unas 80 más. Precons que fallan: 2.285 a **2.184** (101 cartas). Probado con 3 partidas de 4 bots sin errores. Informe: `tanda50.md` de Miguel. |
| 51 | Precons, las cartas «fáciles»: daño o vidas según la criatura o el artefacto sacrificado (Brion Stoutarm, Bosh, Ghoulcaller Gisa, Disciple of Griselbrand, Korozda Guildmage, Dina), reducciones e impuestos de coste (Warden of Evos Isle, Sage of the Beyond, Shadow in the Warp, Aura of Silence), bonificaciones por tipo (Death Baron, Mist Dancer, Favorable Winds, Day of Destiny), Elspeth Tirel, Mayael, Adarkar Valkyrie, Fecundity, Memory Erosion, Mage Slayer y unas 60 más. Precons que fallan: 2.184 a **2.101** (83 cartas, 0 regresiones). Muchas de las «fáciles» que quedan necesitan reglas grandes (copias, cambio de control, cascada, viajar en el tiempo). |
| 52 | Precons, tercera tanda grande (146 cartas, una frase cada una): fichas giradas y de Vibranium, fichas y contadores según la partida, efectos para cada jugador (Veteran Explorer, Tectonic Hellion, Arbiter of Knollridge, Bellowing Mauler), las Puertas que eligen color, devolver cartas del cementerio con límites (Entreat the Dead, Reunion of the House), costes que bajan según la partida (Metalwork Colossus, Licia, Octavia), disparos al cambiar de zona (Kothophed, Soulherder, Vela), mantenimiento y paso final (Ghirapur Orrery, Queen Marchesa, Biovisionary), el grupo (party) y más. Precons que fallan: 2.101 a **1.955** (0 regresiones). |
| 53 | Precons, cuarta tanda grande (85 cartas): hechizos cuyo texto entero no se leía (Death Grasp, Rush of Knowledge, Wave Goodbye, Celestial Judgment, Incite Rebellion, Reckless Endeavor, From the Ashes…), encantamientos de mantenimiento y paso final (Price of Knowledge, Fevered Visions, Well of Ideas, Endless Ranks of the Dead), más doblado de daño (Dictate of the Twin Gods, Angrath's Marauders, Fiendish Duo, Gratuitous Violence, Thor +1), límites de ataque por defensor (Crawlspace, Judoon), Gorma, Brago, Lurking Predators, Myth Unbound y Arcane Melee. Arregla también Queen Marchesa (tanda 52 miraba mal quién es el monarca). Precons que fallan: 1.955 a **1.870** (0 regresiones). |
| 54 | Precons, quinta tanda grande (100 cartas): costes nuevos de habilidades (quitar un contador de un permanente tuyo, descartar tu mano, sacrificar dos o tres permanentes, X que no es maná: sacrificar X Tesoros, exiliar X cartas, girar X Caballeros, quitar todos los contadores), efectos de habilidades que eran a mano (Fain, Tariel, Bag of Tricks, Ashling the Pilgrim, Dragon Whelp, Slate of Ancestry, Keskit…), disparos con eventos que ya existían (Simic Ascendancy, Shalai and Hallar, Archfiend of Spite, Tomik, Karazikar, Lulu, Blood Tyrant, Alandra, Dimir Spybug, Erdwal Illuminator, Mind's Eye…), sagas y hechizos de «revela hasta» (The Mending of Dominaria, Songbirds' Blessing, Old Stickfingers). También arregla en la tanda 52 la vuelta del cementerio con «hasta» y fuerza total 0. Fallan 1.870 → 1.770. |
| 55 | Precon «Doom Prevails» (*Marvel Super Heroes Commander*, Doctor Doom): de sus 88 cartas distintas, 30 tenían algo sin automatizar o que el motor leía mal; ahora queda 1. «Conspirar» es ahora un evento (`l55connive`) para las cartas que reaccionan a él (Glorious Purpose, Iron Monger, Ultron); descartes (Doctor Doom, Containment Construct, Currency Converter); suspender dado por una carta (Kang Prime, Doom's Time Platform); milagro {0} (Molecule Man); Lady Loki, Helmut Zemo, copias atacando (Loki, Living Laser), Stilt-Man, Klaw, Batroc (multiestímulo), Titania, Typhoid Mary, Extract Power, Progenitor's Icon; y las que se leían mal: Damocles Base (elección villana), Killmonger, Kang Dynasty, Age of Ultron, Endless Ranks of HYDRA, Loki's Scepter y Lethal Scheme. Nombres internos `l55`. |
| 56 | Mazo «Planeswalkers (Commodore Guff)» de Picón: revisadas sus 89 cartas distintas, incluidas las que «Comprobar cartas» daba por buenas pero hacían otra cosa. Emblemas que se resolvían una vez en lugar de quedarse (Teferi, Hero of Dominaria −8; Ral, Izzet Viceroy −8); Gideon, Ally of Zendikar +1; Ral −3; Teferi, Master of Time (turno de cualquier jugador y −3 con fase); Teferi, Time Raveler (los oponentes solo lanzan a velocidad de conjuro); copias de habilidades de lealtad (Leori, Repeated Reverberation, que también copia hechizos); Ajani Unrelenting −2 y −3; The Theorist −2; Nahiri −2; Fulminous Forte; Way of the Mind Sculptor; Arcane Denial (se roba en el siguiente mantenimiento); Myriad Landscape; Mobilized District (reducción de coste); Teyo, Lightshield Expert (bots). Para todos los mazos: Exotic Orchard y Fellwar Stone dan solo los colores de las tierras rivales, los conjuros legendarios exigen una leyenda también a las personas, y las habilidades de lealtad solo se activan a velocidad de conjuro. Nombres internos `l56`. |

### Cifras medidas (auditoría de las 32.591 cartas legales en Commander, tras la tanda 41)

- Funcionan enteras: **21.724** · a medias: **7.526** · no hacen nada: **3.341**.
- Del top 1.000 de EDHREC fallan **88**; del top 5.000, **1.462**.
- Planeswalkers enteros: 114 de 320; quedan 260 habilidades de lealtad que se resuelven a mano.
- Mazos `CDH`: de sus 725 cartas distintas, **35** aún tienen algo sin reconocer.
- Precons (`PRECON_CATALOG`, 178 mazos): de sus 6.583 cartas distintas, **1.770** aún tienen algo sin automatizar (tras la tanda 54).

No publiques porcentajes de cobertura sin haberlos medido.

## 5. Próximos pasos (lo pendiente)

1. **Cuarta tanda de `CDH`** (las cartas que faltaban tras la tanda 46, menos los dos Teferi que hizo la 56; casi todas necesitan reglas nuevas del motor). Agrupadas por lo que necesitan:
   - Copiar hechizos o permanentes, y cambiar objetivos: Dualcaster Mage, Narset's Reversal, Deflecting Swat, Twinning Staff, Scion of the Ur-Dragon, Sarkhan Soul Aflame, Sunfrill Imitator.
   - Lanzar desde biblioteca, cementerio o exilio: Bolas's Citadel, Underworld Breach, Six, Emet-Selch, Rivaz, Kotis (la primera habilidad), Valgavoth.
   - Reemplazos de contadores: Vorinclex.
   - Estáticas especiales: Angelic Arbiter; Serra's Emissary.
   - Maná especial y costes con {X} en habilidades: Klauth, Arena of Glory, Kessig Wolf Run, Bronzebeak Foragers.
   - Y otras sueltas (Master of Cruelties, que exige atacar solo; Angel of Jubilation; Gisela, the Broken Blade, que necesita fusionar; Transpose; Welcome to . . .; Skrelv; Quicksilver Elemental…). Lista completa en el informe `tanda46.md` de Miguel.
2. **Lo que sigue fallando de lo más jugado** (fuera de `CDH`): Phyrexian Metamorph, Vesuva, Strionic Resonator, Dryad of the Ilysian Grove, Yavimaya, Mystic Forge, Veil of Summer, Puresteel Paladin, Clever Concealment… Casi todas necesitan copias, cambios de tipo de tierra, fases o lanzar desde la biblioteca.
3. **Reglas grandes del motor** (ver `docs/rules-engine-migration.md`): capas, efectos de reemplazo generales, copias, fases. Desbloquearían muchas cartas de golpe, pero son trabajo largo y delicado.
4. **Planeswalker Party** (tanda 48), lo que falta: copiar habilidades (Jaya's Phoenix, la parte de copiar; Leori y Repeated Reverberation ya funcionan, tanda 56) y la fase (Vronos, Masked Inquisitor +1). Además, Sparkshaper Visionary convierte a los planeswalkers en criaturas pero siguen contando como planeswalkers, y los impuestos de Norn's Annex se pagan solos (maná blanco si hay, si no 2 vidas).
5. **Doom Prevails** (tanda 55), lo que falta: Archnemesis (un Aura que encanta a un jugador; el motor no sabe anexar Auras a jugadores). Y dos simplificaciones: el maná «solo para Villanos» se puede gastar en cualquier cosa (Villainous Hideout, como las demás tierras de tipo elegido) y el motor no tiene cartas «boca abajo», así que las que exilian Extract Power y Klaw pueden verse en el exilio.
6. Planeswalkers: 260 habilidades de lealtad aún «a mano» (casi todas textos únicos). Falta también «hasta tu próximo turno, una criatura recibe −N/−N» (modificadores que duren hasta el siguiente turno).

## 6. Cómo hacer una tanda (forma de trabajar que ha funcionado)

1. «Fetch origin» + «Pull». Ver con `git log` cuál es la última tanda.
2. **Medir antes**: pasar las cartas por el intérprete y apuntar qué falla. Desde Playwright se abre `app/index.html` con `file://`, se crea la definición con `fromScry(cartaDeScryfall, true)` y se mira `auditDef(def)` y `abOf(def).manual`. Es lo mismo que el botón «Comprobar cartas».
3. Escribir el bloque nuevo **en un archivo aparte** (fuera del repositorio), inyectarlo en la página con Playwright para probar, y cuando funcione **pegarlo al final del script** de `app/index.html`, justo antes de `</script>` seguido de `<script src="/config.js">`, con saltos de línea CRLF.
4. **Probar jugando**:
   - Escenarios: montar la mesa a mano (`newCard`, `moveCard(c, 'bf', {ctl})`) y llamar a `XOPS.<op>(…)` o `fxEv(…)`.
   - Humano: sustituir `pickFromList`, `askYesNo`, `askChoice`, `pickTarget` por funciones falsas y comprobar que **pregunta** cuando debe.
   - Partidas de 4 bots: `SET.spectate = true; SET.stepMode = false; SET.speed = 'test'; startNewGame()` y esperar a `G.over`, mirando que no haya errores en la página.
   - Hace falta `npm install` y `npx playwright install chromium` (la carpeta `node_modules/` no se sube).
5. **Prueba en `tests/`** (cada cambio lleva la suya): leer el archivo, sacar la función con `indexOf`/`slice` y ejecutarla con `new Function(…)` y objetos falsos, o comprobar con expresiones regulares. Ejemplos: `tests/tanda41.test.mjs`, `tests/cdh-tanda42.test.mjs`.
6. **Las tres comprobaciones** (las mismas que GitHub Actions):
   ```
   npm run check
   node --check server/voice.js
   node --test tests/*.test.mjs
   ```
7. Decir a la persona qué archivos verá en «Changes» de GitHub Desktop y un resumen corto para el commit (en inglés, empezando por `Tanda N:`).

### Cómo se amplía el motor (lo esencial)

- Nunca se reescribe una función existente: **se envuelve**. `{ const _f = f; f = function (...) { …; return _f.apply(this, arguments); }; }`
- Leer una línea de carta nueva: envolver `eoeLine(a, l, PE)` y normalizar con `l29T(l)` (minúsculas, sin punto final, el nombre de la carta pasa a `~`).
- Frases de efecto exactas: añadirlas al diccionario `L31_TWO` (`'frase normalizada': [{ k: 'miOp', … }]`).
- Definir un efecto: `l31Op('miOp', 'texto en español', funcionBot(op, ctx, objetivo), funcionHumano(op, pr))`.
- Objetivos: `EOE_TGT.miOp = { valid, target }`.
- Disparos: `x26Trig(a, { ev: 'enter' | 'attack' | 'cast' | 'dies' | 'gyLeave' | …, who: 'you' | 'opp', run(x, info) })`.
- Habilidades activadas: `a.acts.push(x26PlainAct({ generic, pips, tap, ops, cond, text, x26NoBot }))`.
- Marcas estáticas: `l31Flag(a, 'miMarca', valor)` (además cuenta la carta como reconocida en la auditoría).

### Trampas conocidas (cuestan horas si no se saben)

- **Si un efecto tiene `EOE_TGT`, el motor NO usa la función para humanos**: elige el objetivo y llama a la función del bot. Si el humano tiene que decidir algo más, desde la función del bot hay que comprobar `!isBotSeat(ctx.seat)` y lanzar otra pregunta con `seatOps(seat, [{ k: 'miOpHumano', … }], ctx, título)`.
- Algunas funciones son `const` y **no se pueden envolver**: `isType`, `isCreature`, `hasKw`, `isInstantSpeed`.
- `abolished(o)` bloquea también las habilidades, no solo los hechizos. No sirve para «los oponentes no pueden lanzar hechizos».
- Un marcador sin `l31Flag` hace que la auditoría diga «no se ha reconocido ningún efecto».
- Las funciones de los bots deben actuar en el momento (síncronas).
- Habilidades de maná que solo valen para humanos: `x26NoBot: true`, o los bots las activarán sin sentido.
- **Saltos de línea:** la copia de Windows usa CRLF. `sed -i` de Git Bash convierte el archivo entero a LF; si se usa, hay que volver a pasarlo a CRLF y comprobar con `git diff --stat` que solo cambian tus líneas. Los archivos nuevos también van en CRLF.
- No usar `Set-Content`/`Get-Content` de PowerShell con archivos con acentos.
- Al pasar código por `bash` o `node -e` se pierden barras invertidas: mejor escribir archivos con la herramienta de escritura.
- Una partida de prueba que termina deja `UI.modalKind = 'over'` y bloquea las preguntas siguientes: empieza otra partida antes de seguir probando.

## 7. Lo que no está en el repositorio

- Miguel guarda en su ordenador, **fuera** del repositorio, la carpeta `D:\MTG claude\auditoria\`: los scripts de auditoría, los informes de cada tanda (`tandaN.md`), `ESTADO.md` y el archivo grande de cartas Oracle de Scryfall. **No se sube nunca** (es grande y tiene datos de trabajo).
- Quien trabaje desde otro ordenador puede descargar el «Oracle Cards» de [Scryfall Bulk Data](https://scryfall.com/docs/api/bulk-data) y guardarlo **fuera** de la carpeta del repositorio.
- **Nunca se suben** `.env`, contraseñas, tokens, mazos privados ni partidas guardadas.
