# Instalador web de AbueloOS

**Úsalo aquí: https://htsecurity.github.io/abueloos-instalador/**

Una página web que instala [AbueloOS](https://github.com/htsecurity/movil-abuelos) en un móvil Android: enchufas el
móvil al ordenador con un cable, pulsas **Instalar** y esperas. No hace falta instalar nada en el ordenador, ni
compilar, ni usar la terminal.

> **Versión de prueba.** La instalación completa está probada en emuladores de Android 14 y Android 17, no en móviles
> de verdad. En el tuyo puede fallar; si falla, la página te dice qué probar. Si lo pruebas, cuéntanos cómo te ha ido
> en una [incidencia de AbueloOS](https://github.com/htsecurity/movil-abuelos/issues/new/choose), funcione o no.

*English:* a web page that installs AbueloOS on an Android phone over USB from Chrome or Edge. Test version: verified
end to end on Android 14 and 17 emulators, not yet on physical phones.

## Qué necesitas

- Un ordenador con **Chrome o Edge** (Windows, Mac, Linux o ChromeOS). No funciona en Safari, Firefox ni iPhone.
- Un **cable USB que pase datos** (algunos solo cargan).
- Un móvil **Android 9 o superior**, **restablecido de fábrica** y **sin cuenta de Google**.
- La **depuración por USB** activada en el móvil. La página explica cómo, marca por marca.

**Se borra todo lo del móvil** al restablecerlo. Guarda antes las fotos y los contactos.

## Qué hace

1. Te guía para preparar el móvil.
2. Se conecta al móvil por USB (Chrome te pide elegirlo) y el móvil te pregunta si das permiso.
3. Comprueba que se puede instalar: versión de Android, sin cuentas, sin otro «dueño», un solo usuario. Si algo no
   cuadra, no sigue y te dice cómo arreglarlo.
4. Te enseña marca, modelo y número de serie para que confirmes que es ese móvil.
5. Descarga AbueloOS, comprueba su huella, lo instala, lo hace dueño del móvil y aplica los ajustes de AbueloOS.
6. Vuelve a leer el móvil para confirmar que todo ha quedado bien.

No instala WhatsApp ni conecta la app de la familia: eso se hace después, desde el propio móvil.

## Privacidad

Todo pasa entre tu navegador y el móvil. La página no envía nada a ningún servidor, no tiene analítica y no carga nada
de terceros: su política de contenido solo permite cargar cosas de su propia dirección.

## De dónde sale el APK

`public/apk/abueloos.apk` es AbueloOS **v0.2.0**, compilado desde la etiqueta
[`v0.2.0`](https://github.com/htsecurity/movil-abuelos/tree/v0.2.0) (commit `6cfaa45`) con `android/build.sh` y
firmado con la clave oficial de AbueloOS.

| Dato | Valor |
|---|---|
| SHA-256 del APK | `70c3fe2f870d4514063e798f4661f4a85502fe316682fe09e2ca7856a4f6c283` |
| SHA-256 del certificado de firma | `2e80802d95ea45b9985ecc2b4ab9c3b2186add6a564c912c14cda26e77a5401e` |

Para comprobarlo: `shasum -a 256 abueloos.apk` y `apksigner verify --print-certs abueloos.apk`. La página comprueba
la huella del APK antes de enviarlo al móvil, y solo instala si la ficha `abueloos.apk.json` lleva el certificado
oficial. Qué app se instala y cuál se hace dueña del móvil está fijado en el código (`org.abueloos.os`), no en la ficha.

Un móvil instalado desde aquí solo acepta actualizaciones firmadas con esa misma clave. Si antes instalaste AbueloOS
compilándolo tú, la página te avisará de que no puede actualizarlo.

## Desarrollo

Ver [RUN.md](RUN.md). Para ver el asistente sin móvil: `pnpm dev` y abre `http://localhost:5173/?demo=ok`.

- `src/core/`: la lógica de instalación. Contrato en `src/core/types.ts`.
- `src/transports/`: WebUSB, y un puente WebSocket solo para desarrollo (emuladores).
- `src/ui/`: el asistente. `src/i18n/`: textos en español e inglés.
- `tools/dev/`: emulador de pruebas, puente y grabación de la demo. No van en la web publicada.

Usa [Tango / ya-webadb](https://github.com/yume-chan/ya-webadb) (MIT) para hablar ADB desde el navegador.

## Licencia

MIT. AbueloOS también es MIT.
