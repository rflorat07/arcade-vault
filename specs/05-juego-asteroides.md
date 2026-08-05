# SPEC 05 — Juego jugable: Asteroids

> **Status:** Implemented
> **Depends on:** SPEC 01
> **Date:** 2026-08-05
> **Objective:** Agregar "ASTEROIDS" como juego nuevo en `lib/data.ts` y portar su motor (`references/templates/started-games/02-asteroids/game.js`) a un componente React/Next.js montado en `/juegos/asteroids/jugar`, manteniendo el canvas, los controles y el HUD propio del motor, y sincronizándolo con el HUD externo y el modal de fin de partida ya diseñados en la plataforma.

## Por qué existe este spec

SPEC 01 dejó `/juegos/[id]/jugar` como una maqueta visual estática (`components/GamePlayer.tsx`): HUD con valores fijos, botones decorativos y un `.game-arena` con divs animados en vez de un juego real. Ya existe un motor de Asteroids completo y funcional en `references/templates/started-games/02-asteroids/game.js` (JS vanilla, canvas 800×600, sin dependencias). Este spec lo convierte en el primer juego jugable de la plataforma: se agrega **"ASTEROIDS" como entrada nueva** en `GAMES` (`lib/data.ts`) — distinta del juego `rocas` ya existente, que queda sin tocar con su maqueta estática — y se conecta su ruta `/juegos/asteroids/jugar` al motor real, dejando además la arquitectura de `GamePlayer` lista para que futuros juegos conecten su propio motor de la misma forma.

## Scope

**In:**

- Agregar una nueva entrada `Game` a `GAMES` en `lib/data.ts`: `id: "asteroids"`, `title: "ASTEROIDS"`, `cat: "ARCADE"`, `color: "cyan"`, `cover: "cover-asteroids"`, reutilizando el mismo `short`/`long` que ya tiene la entrada `rocas`. El juego `rocas` existente **no se modifica ni se elimina** — sigue en la biblioteca con su maqueta estática.
- Crear la clase CSS `.cover-asteroids` en `app/globals.css` (junto a las demás `.cover-*`), siguiendo el mismo patrón visual que `.cover-rocas` (campo de rocas + nave) pero con acento cyan en vez de amarillo, consistente con `color: "cyan"`.
- Portar la lógica de `game.js` (clases `Bullet`, `Asteroid`, `PowerUp`, `Ship`, `Particle`, funciones `spawnAsteroids`, `initGame`, `nextLevel`, `explode`, `killShip`, `update`, `draw`, `drawHUD`, `drawOverlay`, `loop`) a una factory `createAsteroidsEngine(canvas, onChange)` en `lib/games/asteroids-engine.ts`, sin reescribir la lógica de juego a TypeScript estricto por clases — se envuelve el estado que hoy es global de módulo en el closure de la factory para que cada montaje tenga su propia instancia aislada.
- El motor **conserva** su propio canvas 800×600, sus controles de teclado (`ArrowLeft`/`ArrowRight`/`ArrowUp`/`Space`) y su HUD interno dibujado con `ctx.fillText` (score, nivel, vidas) y su overlay de `GAME OVER` dibujado en el canvas — nada de esto se elimina.
- El motor **notifica** a React vía un callback `onChange(snapshot)` cada vez que cambian `score`, `lives`, `level`, `status` (`"playing" | "dead" | "gameover"`) o `paused`, para que el HUD externo (`player-hud` con Jugador/Puntuación/Vidas/Nivel) se mantenga sincronizado en paralelo al HUD interno del canvas. Ambos HUD coexisten y muestran los mismos datos.
- Se agrega una interfaz genérica de motor de juego (`GameSnapshot`, `GameEngineHandle`, `GameEngineFactory`) en `lib/games/types.ts`, para que `GamePlayer` acepte cualquier motor futuro con la misma forma, aunque en este spec solo Asteroids la implemente.
- Se agrega soporte de **pausa** (nuevo, no existe en el motor original): `togglePause()` detiene la actualización del juego (congela el frame) sin detener el `requestAnimationFrame`, y React superpone un overlay "EN PAUSA" sobre el CRT (siguiendo `references/templates/reproductor.jsx`), reutilizando la clase `.crt-content` ya existente en `globals.css`.
- Se agrega **fin forzado** (`forceGameOver()`): el botón "FIN" del HUD pasa el estado del motor a `"gameover"` de inmediato, igual que agotar las vidas.
- Se agrega **reinicio controlado** (`restart()`): reinicia el motor (equivalente a `initGame()`) bajo demanda de React, no automáticamente por teclado. Se elimina el `if (pressed('Space')) initGame()` del bloque `state === 'gameover'` de `update(dt)`, para que el único reinicio posible en gameover sea a través del botón del modal (evita reinicios accidentales mientras el jugador escribe su nombre).
- `components/GamePlayer.tsx` se generaliza para aceptar una prop opcional `engine?: GameEngineFactory`:
  - **Con `engine`** (caso `asteroids`): monta un `<canvas>` dentro de `.crt-screen` (reemplazando los divs `.game-arena`/`.enemy`/`.player-ship`), monta el motor en un `useEffect`, sincroniza el HUD externo con el `onChange`, muestra el overlay de pausa, y muestra el modal de fin de partida (`.modal-bd`/`.modal`, ya definido en `globals.css`) cuando `status === "gameover"`.
  - **Sin `engine`** (los otros 7 juegos): se comporta exactamente igual que hoy — sin ningún cambio de comportamiento ni de markup.
- El modal de fin de partida sigue el diseño de `references/templates/reproductor.jsx`: input de nombre editable (mayúsculas, máx. 10 caracteres, precargado con `useAuth().user?.name` o `"INVITADO"`), botón "GUARDAR PUNTUACIÓN" (guardado manual, no automático) que persiste el score, reemplazado tras guardar por el toast `.toast-saved` ("▸ PUNTUACIÓN GUARDADA_"), y los botones "JUGAR DE NUEVO" (llama a `restart()` y cierra el modal) y "VOLVER AL VAULT" (navega a `/`).
- Persistencia real de puntuación: se crea `lib/games/scores.ts` con `saveScore(entry: StoredScoreEntry)` que agrega la entrada a la clave `av_scores` de `localStorage` (formato ya definido en SPEC 01: `{ game, score, name, at }`), creando el array si no existe.
- Botón "PAUSA"/"REANUDAR" y "FIN" del HUD pasan a ser funcionales solo cuando hay `engine` presente (caso `asteroids`).
- Ajuste de CSS necesario para que el `<canvas>` (800×600 intrínseco) llene visualmente `.crt-screen` (`width:100%; height:100%`), sin tocar el sistema de coordenadas del motor.
- Prueba manual en navegador: confirmar que "ASTEROIDS" aparece en la biblioteca (`/`) y en su ficha de detalle (`/juegos/asteroids`), jugar una partida completa en `/juegos/asteroids/jugar` (mover, disparar, pausar, morir, game over, guardar puntuación, jugar de nuevo, volver al vault) y confirmar que `rocas` y los demás juegos no cambiaron.

**Out of scope (para specs futuros):**

- Controles táctiles/on-screen para mobile — el motor sigue siendo solo de teclado.
- Conectar `components/HallOfFame.tsx` con `av_scores` real — el Salón de la Fama sigue mostrando únicamente el ranking falso de `seededScores`, sin leer las puntuaciones guardadas por este spec (ni para `asteroids` ni para ningún otro juego).
- Motores de juego para los otros 8 juegos existentes (`rocas`, `bloque-buster`, `caida`, `serpentina`, `gloton`, `invasores`, `ranaria`, `duelo-pixel`) — quedan con la maqueta estática actual.
- Modificar, renombrar o eliminar la entrada `rocas` de `lib/data.ts` — queda intacta.
- Canvas responsive que recalcule el sistema de coordenadas W/H del motor — el tamaño interno de juego sigue fijo en 800×600.
- Tests automatizados (no hay test runner configurado en el proyecto).

## Data model

```ts
// lib/games/types.ts
export interface GameSnapshot {
  score: number;
  lives: number;
  level: number;
  status: 'playing' | 'gameover';
  paused: boolean;
}

export interface GameEngineHandle {
  togglePause(): void;
  forceGameOver(): void;
  restart(): void;
  destroy(): void;
}

export type GameEngineFactory = (
  canvas: HTMLCanvasElement,
  onChange: (snapshot: GameSnapshot) => void,
) => GameEngineHandle;
```

```ts
// lib/games/asteroids-engine.ts
export const createAsteroidsEngine: GameEngineFactory;
```

```ts
// lib/games/scores.ts — primera implementación real del formato definido en SPEC 01
export interface StoredScoreEntry {
  game: string; // Game.id, p.ej. "asteroids"
  score: number;
  name: string;
  at: number; // Date.now()
}

export function saveScore(entry: StoredScoreEntry): void;
```

```ts
// lib/data.ts — nueva entrada agregada a GAMES (no reemplaza a "rocas")
{
  id: "asteroids",
  title: "ASTEROIDS",
  short: "Pulveriza asteroides en gravedad cero.",
  long: "Tu nave triangular flota en vacío absoluto. Dispara y rota para dividir rocas en fragmentos cada vez más pequeños. Cuidado con los OVNIs en el horizonte.",
  cat: "ARCADE",
  cover: "cover-asteroids",
  color: "cyan",
  best: 0,
  plays: "0",
}
```

## Implementation plan

1. Agregar la nueva entrada `Game` (`id: "asteroids"`) a `GAMES` en `lib/data.ts` (ver Data model), sin tocar la entrada existente `rocas`.
2. Agregar la clase `.cover-asteroids` a `app/globals.css`, junto a las demás `.cover-*` (ver paso de implementación de CSS más abajo), reutilizando el patrón visual de `.cover-rocas` con acento cyan.
3. Crear `lib/games/types.ts` con `GameSnapshot`, `GameEngineHandle` y `GameEngineFactory` (ver Data model).
4. Crear `lib/games/asteroids-engine.ts` portando `game.js`: envolver todo el estado hoy global (`ship`, `bullets`, `asteroids`, `particles`, `powerUps`, `score`, `lives`, `level`, `state`, `deadTimer`, `powerUpSpawned`, `killsSinceSpawn`, `lastTime`) dentro del closure de `createAsteroidsEngine(canvas, onChange)`. Cambiar `document.getElementById('canvas')` por el parámetro `canvas` recibido. Mantener `W = 800`, `H = 600` y toda la lógica de clases/update/draw sin alterar su comportamiento de juego.
5. Agregar estado `paused` (nuevo) al closure: `update(dt)` retorna sin avanzar la simulación si `paused === true`, pero `draw()` y el `requestAnimationFrame` del loop siguen corriendo para permitir reanudar sin recrear el motor.
6. Eliminar el `if (pressed('Space')) initGame();` dentro del bloque `state === 'gameover'` de `update(dt)` (el reinicio ahora solo ocurre vía `restart()`).
7. Emitir `onChange({ score, lives, level, status, paused })` al final de cada `update(dt)` únicamente cuando alguno de esos valores cambió respecto al último snapshot emitido (comparar contra una variable `lastSnapshot` en el closure), para no forzar renders de React a 60fps.
8. Exponer y retornar `{ togglePause, forceGameOver, restart, destroy }` desde `createAsteroidsEngine`: `togglePause` alterna `paused`; `forceGameOver` fuerza `state = 'gameover'`; `restart` llama a la función interna equivalente a `initGame()`; `destroy` cancela el `requestAnimationFrame` pendiente y remueve los listeners `keydown`/`keyup` agregados por esta instancia.
9. Crear `lib/games/scores.ts` con `saveScore(entry)`: lee `av_scores` de `localStorage` (`JSON.parse` con fallback a `[]`), agrega la entrada y guarda de nuevo con `JSON.stringify`, envuelto en `try/catch` siguiendo el mismo patrón defensivo de `components/AuthProvider.tsx`.
10. Modificar `components/GamePlayer.tsx` para aceptar `engine?: GameEngineFactory`:
    - Sin `engine`: renderizar exactamente el JSX actual (sin cambios).
    - Con `engine`: agregar estado local (`score`, `lives`, `level`, `status`, `paused`, `name`, `saved`) inicializado con valores por defecto y actualizado por el callback `onChange` del motor; montar `<canvas width={800} height={600} className="game-canvas" ref={canvasRef} />` dentro de `.crt-screen` en lugar de `.game-arena`; en un `useEffect` (dependencias vacías) llamar `engine(canvasRef.current, setSnapshot)` y guardar el handle devuelto, con cleanup que llama a `handle.destroy()`.
    - Conectar el botón "PAUSA"/"REANUDAR" a `handle.togglePause()` (label según `paused`), y "FIN" a `handle.forceGameOver()`.
    - Cuando `status === "gameover"`, mostrar el overlay de pausa si corresponde y el modal `.modal-bd`/`.modal` con: título "FIN DEL JUEGO", puntuación final, input de nombre (precargado con `useAuth().user?.name ?? "INVITADO"`, mayúsculas, máx. 10 caracteres), botón "GUARDAR PUNTUACIÓN" (llama a `saveScore({ game: game.id, score, name, at: Date.now() })` y marca `saved = true`) o, si ya se guardó, el toast `.toast-saved`; y los botones "JUGAR DE NUEVO" (`handle.restart()`, resetea `saved`/`paused` locales) y "VOLVER AL VAULT" (`Link` a `/`).
11. Agregar la clase `.game-canvas { position: absolute; inset: 0; width: 100%; height: 100%; }` a `app/globals.css`, junto a las reglas existentes de `.game-arena`, sin modificar `.crt`/`.crt-screen`.
12. Modificar `app/juegos/[id]/jugar/page.tsx` para pasar `engine={game.id === "asteroids" ? createAsteroidsEngine : undefined}` a `<GamePlayer>`.
13. Prueba manual: correr `npm run dev`, confirmar que "ASTEROIDS" aparece en la biblioteca (`/`) y en `/juegos/asteroids`, abrir `/juegos/asteroids/jugar`, mover la nave, disparar, verificar que el HUD externo y el HUD interno del canvas muestran el mismo puntaje/vidas/nivel, pausar y reanudar, perder las 3 vidas, confirmar que aparece el modal sobre el overlay de `GAME OVER` del canvas, guardar la puntuación (revisar `localStorage.av_scores` en devtools), jugar de nuevo y volver al vault. Verificar además que `/juegos/rocas/jugar` y las demás rutas de `/juegos/[id]/jugar` siguen mostrando la maqueta estática sin cambios.

## Acceptance criteria

- [ ] "ASTEROIDS" aparece como tarjeta nueva en la biblioteca (`/`) y tiene su propia ficha en `/juegos/asteroids`, con la portada `cover-asteroids` y acento cyan.
- [ ] El juego `rocas` sigue existiendo sin cambios: misma tarjeta, misma ficha, misma maqueta estática en `/juegos/rocas/jugar`.
- [ ] `/juegos/asteroids/jugar` muestra un `<canvas>` jugable de 800×600 dentro del marco CRT, controlable con `←`/`→`/`↑`/`Espacio`.
- [ ] El canvas dibuja su propio HUD interno (score, nivel, vidas) y su propio overlay de `GAME OVER`, igual que el motor original.
- [ ] El HUD externo (Jugador/Puntuación/Vidas/Nivel arriba del CRT) se actualiza en tiempo real con los mismos valores que el HUD interno del canvas.
- [ ] El botón "PAUSA" detiene el juego y muestra el overlay "EN PAUSA"; "REANUDAR" lo reactiva sin perder el estado de la partida.
- [ ] El botón "FIN" fuerza el fin de la partida sin necesidad de perder las 3 vidas.
- [ ] Al llegar a `GAME OVER` (por vidas agotadas o por "FIN"), aparece el modal con la puntuación final y un input de nombre editable precargado con el usuario logueado o "INVITADO".
- [ ] Presionar Espacio en `GAME OVER` ya no reinicia la partida por sí solo (el `pressed('Space')` de reinicio automático fue eliminado).
- [ ] "GUARDAR PUNTUACIÓN" agrega una entrada `{ game: "asteroids", score, name, at }` al array `av_scores` de `localStorage` y muestra el toast "PUNTUACIÓN GUARDADA".
- [ ] "JUGAR DE NUEVO" reinicia la partida sin salir de la pantalla ni recargar la página.
- [ ] "VOLVER AL VAULT" navega a `/`.
- [ ] "SALIR" del HUD sigue navegando a `/juegos/asteroids` y desmonta el motor sin errores en consola (verifica que `destroy()` limpia el `requestAnimationFrame` y los listeners de teclado).
- [ ] Las demás rutas `/juegos/[id]/jugar` (`rocas`, `bloque-buster`, `caida`, `serpentina`, `gloton`, `invasores`, `ranaria`, `duelo-pixel`) muestran exactamente la misma maqueta estática que antes de este spec, sin ningún cambio visual ni de comportamiento.
- [ ] `components/HallOfFame.tsx` no fue modificado y sigue mostrando únicamente `seededScores`.
- [ ] `npm run build` completa sin errores de tipos.
- [ ] La app no muestra errores en la consola del navegador al jugar una partida completa en `/juegos/asteroids/jugar`.

## Decisions taken and discarded

- **Sí:** agregar "ASTEROIDS" como entrada nueva en `GAMES`, dejando `rocas` intacto, en vez de renombrar/reemplazar `rocas`. El motor portado corresponde a un juego llamado "Asteroids"; reutilizar el `id`/título "rocas" habría mezclado dos identidades de juego distintas en la biblioteca.
- **Sí:** categoría `ARCADE` y color `cyan` para "ASTEROIDS" (en vez de `SHOOTER`/`yellow`, que ya usa `rocas`), para diferenciarlo visualmente de `rocas` en la biblioteca y evitar que parezcan la misma tarjeta duplicada.
- **Sí:** reutilizar el texto `short`/`long` que ya tenía `rocas` (con título "ASTEROIDS"), en vez de redactar copy nuevo, ya que describe fielmente el juego portado y evita inventar contenido sin revisión del usuario.
- **Sí:** crear `.cover-asteroids` como clase CSS nueva (en vez de reutilizar `.cover-rocas`), siguiendo el mismo patrón visual de campo de rocas + nave pero con acento cyan, para que la portada combine con `color: "cyan"` de la nueva entrada.
- **Sí:** mantener el canvas, los controles y el HUD interno del motor tal cual, y sincronizarlo en paralelo con el HUD externo de React vía un callback `onChange`, en vez de eliminar el HUD interno del canvas. Decisión explícita del usuario: "no vamos a borrar el HUD del juego, vamos a usar los dos".
- **No:** que React sea la única capa que dibuja HUD/overlays (opción descartada de quitar `drawHUD`/`drawOverlay` del motor). Se descartó porque el pedido fue conservar el motor casi intacto y mostrar ambos HUD sincronizados, no reemplazar el HUD del canvas.
- **Sí:** generalizar `GamePlayer` con una prop `engine?: GameEngineFactory` en vez de crear un componente separado solo para Asteroids. Deja la arquitectura lista para que futuros juegos conecten su propio motor con la misma interfaz, sin duplicar el HUD externo, el modal de fin de partida ni la lógica de pausa/fin/reinicio.
- **No:** crear un componente `AsteroidsPlayer` independiente que no comparta código con `GamePlayer`. Habría duplicado HUD, modal y botones para cada juego futuro.
- **Sí:** envolver el estado global de `game.js` en el closure de `createAsteroidsEngine`, en vez de reescribir las clases a TypeScript con tipos completos. Minimiza el riesgo de introducir bugs al traducir 510 líneas de lógica de juego ya probada, y es coherente con la decisión tomada en Fase 2 de portar el motor "casi sin tocar".
- **Sí:** agregar `paused` como estado nuevo del motor (no existe en el original), controlado por React a través de `togglePause()`. El motor original no tenía pausa; se agrega porque el HUD ya la ofrecía como botón (antes decorativo) y el template de referencia (`reproductor.jsx`) ya diseña el overlay "EN PAUSA".
- **Sí:** eliminar el reinicio automático por Espacio en `GAME OVER` y reemplazarlo por el botón "JUGAR DE NUEVO" del modal. Evita que el jugador reinicie sin querer mientras escribe su nombre en el input del modal, que también escucha `keydown`.
- **Sí:** modal de fin de partida con guardado manual (input editable + botón "GUARDAR PUNTUACIÓN"), siguiendo el diseño ya aprobado en `references/templates/reproductor.jsx`, en vez de autoguardado silencioso. Reutiliza CSS ya escrito (`.modal-bd`, `.modal`, `.toast-saved`) y es fiel al prototipo.
- **No:** conectar `av_scores` con `components/HallOfFame.tsx` en este spec. Se guarda la puntuación real, pero mostrarla en el ranking implica decidir cómo mezclarla con `seededScores` (orden, formato de fecha, etc.), lo cual es una decisión de diseño de ranking que merece su propio spec.
- **No:** canvas responsive que recalcule las coordenadas W/H del motor. Se mantiene el tamaño interno fijo de 800×600 y se escala visualmente por CSS, para no tocar la lógica de colisiones/posiciones del motor original.
- **No:** controles táctiles. El motor original es solo de teclado; agregarlos implica diseñar UI nueva, fuera del alcance de portar el juego existente.

## Identified risks

- **Listeners de teclado duplicados o huérfanos en desarrollo (React Strict Mode monta/desmonta efectos dos veces):** si `destroy()` no remueve exactamente los mismos listeners `keydown`/`keyup` agregados por esa instancia, podrían quedar handlers activos tras un remount, causando doble disparo de disparo/movimiento. Mitigación: agregar y remover los listeners dentro del mismo closure de la instancia (no a nivel de módulo), y verificar manualmente que no haya inputs duplicados tras navegar a la pantalla, salir y volver a entrar.
- **`localStorage` no disponible (modo privado estricto):** `saveScore()` debe estar envuelto en `try/catch` (mismo patrón que `AuthProvider`) para no romper el modal si falla el guardado; en ese caso el toast "PUNTUACIÓN GUARDADA" no debería mostrarse. Este spec no diseña un estado de error visible para este caso — si falla, simplemente no se marca `saved = true`.
- **Fugas de memoria si el usuario navega fuera de `/juegos/asteroids/jugar` mientras el juego corre:** el `useEffect` de montaje del motor debe limpiar `requestAnimationFrame` y listeners en su cleanup; verificar en la consola del navegador que no queden advertencias de "setState en componente desmontado" tras salir en medio de una partida.
