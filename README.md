# Sudoku

Sudoku sin anuncios para iPhone y PC. Es una PWA hecha con React, TypeScript y Vite: no usa servidor y funciona sin conexión.

## Comandos

- `npm install`: instala las dependencias.
- `npm run dev`: abre la app en modo desarrollo.
- `npm test`: prueba el motor y la lógica de partida.
- `npm run test:e2e`: juega la app compilada en WebKit (motor de Safari) y en Chrome. Requiere `npm run build` y, la primera vez, `npx playwright install webkit`.
- `npm run build`: genera la versión publicable en `dist/`.
- `npm run bank`: vuelve a generar el banco de sudokus. Cambia los retos diarios, incluidos los pasados.
- `npm run icons`: vuelve a dibujar los íconos.

## Estructura

- `src/engine/`: solucionador, generador, técnicas y clasificación por dificultad.
- `src/state.ts`: reglas de la partida, puntaje, retos y guardado.
- `src/ui/`: pantallas.

## Teclado

Flechas para moverse, `1`-`9` para escribir, `N` notas, `Retroceso` borrar, `Ctrl+Z` deshacer, `H` pista, `P` pausa.

Las pistas muestran un solo paso cada vez, sobre el tablero: qué número colocar, o qué notas descartar y por qué. Las cadenas largas se recorren con "Next": la suposición, lo que obliga a escribir y dónde falla.
