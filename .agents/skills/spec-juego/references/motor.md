# Referencia: el contrato de motor y cómo portar una plantilla

Léelo cuando el spec vaya a describir un motor nuevo o portado (Fase 1, paso 4 de `spec-juego`). No es texto para copiar en el spec — es lo que necesitas entender antes de escribir el plan de implementación y el data model.

## El contrato (`lib/games/types.ts`)

```ts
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

Esto no cambia nunca. Todo motor nuevo es una función que cumple `GameEngineFactory`, sin excepciones — es lo único que `components/GamePlayer.tsx` sabe llamar.

## Anatomía canónica (`lib/games/asteroids-engine.ts`)

Referencia de 617 líneas, portada de `references/templates/started-games/02-asteroids/game.js` (510 líneas). Su forma, de arriba a abajo:

1. **Constantes de módulo:** `W = 800`, `H = 600` y tablas de tuning (`RADII`, `SPEEDS`, `POINTS`) fuera del factory — son puras, no necesitan closure.
2. **El factory abre el closure:** `export const createAsteroidsEngine: GameEngineFactory = (canvas, onChange) => { const ctx = canvas.getContext('2d')!; ...`. Todo lo que sigue vive dentro de esta función.
3. **Clases de entidad dentro del closure** (`Bullet`, `Asteroid`, `Ship`, `Particle`, etc.) — tienen que estar aquí porque capturan `ctx`, que ya no es global.
4. **Estado mutable en variables del closure** (`score`, `lives`, `level`, `state`, arrays de entidades). Así cada montaje del componente tiene su propia instancia aislada — dos partidas simultáneas en pestañas distintas no comparten estado.
5. **Input:** listeners `keydown`/`keyup` en `window`, registrados dentro del factory con funciones **nombradas** (`onKeyDown`, `onKeyUp`) — nombradas para poder removerlas luego en `destroy()`. Un `Set` `CONTROL_CODES` marca qué teclas llaman `e.preventDefault()` (evita que las flechas hagan scroll de la página).
6. **`update(dt)` y `draw()`** — física/lógica y render, separados.
7. **`maybeEmit()`:** construye el `GameSnapshot` público y solo llama a `onChange` si algún campo cambió respecto a `lastSnapshot`. Se invoca al final de `update()` **y en cada return temprano** (pausa, muerte, game over) — sin esto, `onChange` dispara en cada uno de los ~60 frames/s y satura `setState` de React.
8. **`loop(ts)`:** calcula `dt` en segundos, clamped (`Math.min(dt, 0.05)`) para evitar saltos si la pestaña estuvo en background, llama `update(dt)` + `draw()`, y se reprograma con `requestAnimationFrame`. El loop arranca inmediatamente al construir el motor — no hay un método `start()` separado.
9. **Return del `GameEngineHandle`:**

```ts
return {
  togglePause() {
    paused = !paused;
  },
  forceGameOver() {
    state = 'gameover';
  },
  restart() {
    paused = false;
    initGame();
  },
  destroy() {
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  },
};
```

## Checklist de transformación: plantilla vanilla → motor TS

Las plantillas de `references/templates/started-games/` son HTML+JS vanilla sin build ni módulos — todo vive en scope global y se apoya en el DOM. Al portar, aplica estos cambios uno a uno:

1. **Quitar `document.getElementById('canvas')`.** El canvas llega como primer parámetro del factory, no se busca en el DOM.
2. **Envolver todo en el factory.** Todo lo que era global de módulo pasa a ser una variable local del closure.
3. **Mover las clases/funciones que tocan `ctx` dentro del closure**, igual que en Asteroids.
4. **Tipar:** anotar campos de clase, firmas (`update(dt: number)`), y el tipo del estado (`let state: 'playing' | 'dead' | 'gameover'`).
5. **Nombrar los handlers de teclado** (`function onKeyDown(e: KeyboardEvent) { ... }`) para poder removerlos en `destroy()`. Añadir `CONTROL_CODES` + `e.preventDefault()` si la plantilla no lo tenía (muchas no lo tienen porque corrían en una página dedicada sin nada más que scrollear).
6. **Añadir `paused`, `lastSnapshot`, `maybeEmit()`** — casi ninguna plantilla tiene el concepto de snapshot incremental, hay que construirlo desde cero.
7. **Mapear el estado interno del juego al `status` público de 2 valores** (`'playing' | 'gameover'`) — las plantillas suelen tener 3+ estados internos (p. ej. `'dead'` como transición antes de `'gameover'`); eso se queda interno, solo se expone playing/gameover.
8. **Sustituir reinicio/pausa por teclado por los métodos del handle.** Si la plantilla reinicia con `Space` dentro del propio `update()`, eliminar esa rama — ahora `restart()` lo dispara React.
9. **Guardar `rafId`** de cada llamada a `requestAnimationFrame` y cancelarlo en `destroy()`.
10. **Verificar unidades de `dt`.** No todas las plantillas usan segundos — revisar si el `game.js` de origen trabaja en ms y convertir si el resto del motor espera segundos (o mantener consistencia interna, pero documentarlo en el spec).

## Casos especiales conocidos (por plantilla)

- **`03-tetris`** (corresponde al slug ya sembrado `caida`): el HUD (`#score`, `#lines`, `#level`) y el overlay de game over (`#overlay`, `#restart-btn`) están en el DOM, no en canvas — hay que trasladarlos al `GameSnapshot` para que el HUD de React los muestre. Además cancela el `requestAnimationFrame` en game over/pausa en vez de solo dejar de actualizar — al portar, decidir si el loop de dibujo debe seguir corriendo (como en Asteroids) o si también conviene detenerlo y reanudarlo explícitamente.
- **`04-arkanoid`** (corresponde al slug ya sembrado `bloque-buster`): carga un spritesheet PNG y sonidos MP3 con un callback asíncrono (`loadSpritesheet(cb)`) antes de arrancar el loop. El factory debe arrancar el `requestAnimationFrame` dentro de ese callback, y `destroy()` tiene que ser seguro aunque se llame antes de que la carga termine (guardar un flag `destroyed` y comprobarlo antes de arrancar el loop si la carga resuelve después).
- **`02-asteroids`** ya está portado — úsalo como referencia de forma, no hace falta re-portarlo.

## Dimensiones del canvas

`components/GamePlayer.tsx` renderiza `<canvas width={800} height={600}>` de forma fija. El motor debe usar esas mismas dimensiones (`W = 800`, `H = 600`); si la plantilla de origen usa otro tamaño (p. ej. Tetris suele ser más angosto, ~300×600 en el original), la escala del juego debe adaptarse al lienzo 800×600 en vez de proponer cambiar el tamaño del `<canvas>` global.
