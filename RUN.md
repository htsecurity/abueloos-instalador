# RUN: instalador web de AbueloOS

Es una web estática. No hay cuentas, contraseñas ni variables de entorno.

## Instalar y arrancar

```bash
pnpm install
```

```bash
pnpm dev
```

- Asistente de verdad: `http://localhost:5173/` en Chrome o Edge, con un móvil enchufado.
- Sin móvil: `http://localhost:5173/?demo=ok`. Otros casos: `?demo=accounts`, `?demo=busy`, `?demo=unauthorized`,
  `?demo=owner-fail`, `?demo=unsupported`, `?demo=already`, `?demo=extra-users` (usuarios de más que se quitan desde la web),
  `?demo=hidden-user` (usuario escondido que solo ve `dpm`, issue #10). Añade `&fast` para que vaya rápido.

Si tienes `adb` abierto en el ordenador, ciérralo antes (`adb kill-server`): se queda con el móvil y Chrome no puede
abrirlo.

## Compilar como en la web publicada

```bash
pnpm build && pnpm preview
```

La web compilada solo instala un APK firmado con la clave oficial (`src/core/official-build.ts`).

## Probar contra un emulador (instalación real)

WebUSB no llega a los emuladores, así que estas pruebas usan TCP. Crean y usan su propio emulador
(`abueloos_webinstall`, Android 14, puerto 5580) y nunca reinician `adb`. Hace falta el SDK de Android.

```bash
pnpm test:emulator
```

En Android 17 (AVD `abueloos_webinstall37`):

```bash
ABUELOOS_AVD=abueloos_webinstall37 ABUELOOS_E2E_SDK=37 pnpm test:emulator
```

La web de verdad contra el emulador, con un puente WebSocket solo para desarrollo:

```bash
pnpm dev --port 5199 --strictPort
```

```bash
node tools/dev/ws-bridge.mjs
```

Y abre `http://localhost:5199/?emulator` (solo funciona con `pnpm dev`).

Apagar el emulador de pruebas:

```bash
adb -s emulator-5580 emu kill
```

## Comprobaciones

```bash
pnpm typecheck && pnpm typecheck:tests && pnpm lint && pnpm test && pnpm exec vitest run --config src/ui/vitest.config.ts && pnpm build
```

## Publicar

Cada push a `main` compila la web y la publica en GitHub Pages (`.github/workflows/pages.yml`).

## Puertos

| Qué | Puerto |
|---|---|
| Web en desarrollo | 5173 (o 5199 en las pruebas) |
| Puente WebSocket al emulador (solo desarrollo, solo este ordenador) | 8581 |
| Emulador de pruebas | 5580 (adbd en 5581) |
