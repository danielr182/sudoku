# Sudoku

Sudoku sin anuncios para iPhone y PC. Funciona sin conexión, no pide cuenta y guarda todo en el dispositivo.

**[Jugar ahora](https://danielr182.github.io/sudoku/)**

<p>
  <img src="docs/pista.png" width="240" alt="Pista que indica qué nota borrar y por qué">
  <img src="docs/cadena.png" width="240" alt="Cadena explicada paso a paso">
  <img src="docs/record.png" width="240" alt="Pantalla de victoria con récord de tiempo">
</p>

## Qué incluye

- **Cuatro niveles:** Easy, Medium, Hard y Extreme, con 300 sudokus base cada uno. Todos tienen solución única.
- **Reto diario:** el mismo sudoku para todos en cada fecha.
- **Pistas que enseñan:** muestran un solo paso, sobre el tablero, y explican el motivo.
- **Notas automáticas:** al colocar un número, se borra de las notas de su fila, columna y caja.
- **Estadísticas:** mejor tiempo, promedio y puntaje por nivel, además de la racha de retos.
- **Temas:** oscuro, claro y papel.
- **Copia de seguridad:** exporta e importa el progreso en un archivo.

La interfaz está en inglés; el código está comentado en español.

## Instalar

- **iPhone:** abre el enlace en Safari y elige *Compartir → Agregar a inicio*.
- **PC:** abre el enlace en Chrome o Edge y pulsa el icono de instalar de la barra de direcciones.

Para recibir una versión nueva, abre la app con internet, ciérrala del todo y vuelve a abrirla.

El progreso no se sincroniza entre dispositivos. Para llevarlo a otro, usa *Me → Backup*. Importar una copia reemplaza el progreso que haya en ese dispositivo.

## Teclado

| Tecla | Acción |
|---|---|
| Flechas | Moverse |
| `1`-`9` | Escribir |
| `N` | Activar o desactivar notas |
| `Retroceso`, `Supr` o `0` | Borrar |
| `Ctrl+Z` (`Cmd+Z` en Mac) | Deshacer |
| `H` | Pista |
| `Esc` | Cerrar la pista |
| `P` | Pausa |

## Desarrollo

Hecho con React, TypeScript y Vite. La publicación usa Node 20.

```bash
npm install
npm run dev
```

| Comando | Qué hace |
|---|---|
| `npm run dev` | Abre la app en modo desarrollo |
| `npm run build` | Comprueba los tipos y genera la versión publicable en `dist/` |
| `npm run preview` | Sirve lo generado en `dist/` |
| `npm test` | Prueba el motor y las reglas de la partida |
| `npm run test:e2e` | Juega la app compilada en WebKit (el motor de Safari) y en Chrome |
| `npm run bank` | Vuelve a generar el banco de sudokus |
| `npm run icons` | Vuelve a dibujar los iconos |

`test:e2e` necesita Chrome instalado y un `npm run build` previo. La primera vez, ejecuta también `npx playwright install webkit`.

> [!WARNING]
> Si cambia el banco que produce `npm run bank`, cambian también los retos diarios, incluidos los pasados.

## Cómo funciona

No hay servidor: GitHub Pages solo entrega los archivos y todo se ejecuta en el navegador.

```
src/
├── data/bank.json   1.200 sudokus, 300 por nivel
├── engine/          motor, sin nada de React
│   ├── grid.ts        filas, columnas, cajas y candidatos
│   ├── solver.ts      resuelve y comprueba que la solución sea única
│   ├── techniques.ts  técnicas humanas: asignan el nivel y dan las pistas
│   ├── generator.ts   crea sudokus y los disfraza
│   └── random.ts      azar repetible a partir de una semilla
├── state.ts         reglas, puntaje, retos y guardado
├── ui/              pantallas y textos
└── styles.css       temas y animaciones
e2e/                 pruebas en navegador
scripts/             generadores del banco y de los iconos
```

### Sudokus

Cada sudoku de `bank.json` es un texto de 81 dígitos, fila por fila, donde `0` es una casilla vacía. Al empezar una partida se elige uno y se "disfraza": se intercambian dígitos, filas y columnas. Parece otro, pero conserva la solución única y la dificultad.

En el reto diario, la semilla es la fecha. Por eso sale el mismo sudoku en cualquier dispositivo sin consultar un servidor.

### Niveles

El nivel depende de la técnica más difícil que hace falta para resolverlo, no de cuántos números trae:

| Nivel | Técnicas |
|---|---|
| Easy | Casillas o números con una sola opción |
| Medium | Candidatos bloqueados, parejas y tríos |
| Hard | X-Wing, Swordfish y XY-Wing |
| Extreme | Cadenas |

### Pistas

`getHint` busca el paso más sencillo que el jugador aún no ha dado:

1. Si hay un número incorrecto, lo señala.
2. Si se puede colocar un número, explica por qué va ahí.
3. Si no, indica qué notas borrar y el motivo. Las cadenas se recorren paso a paso con *Next*.

Todo se deduce de los números del tablero. Las notas del jugador solo sirven para no repetir lo que ya descartó.

### Sin conexión

`vite-plugin-pwa`, configurado en `vite.config.ts`, genera el manifest y un service worker que guarda la app completa en el dispositivo. Las partidas van aparte, en `localStorage`, y una actualización no las borra.

## Publicación

Cada cambio en `main` ejecuta `.github/workflows/deploy.yml`: pruebas unitarias, compilación y pruebas en navegador. Solo se publica en GitHub Pages si todo pasa.
