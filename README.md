# Instalador web de AbueloOS

**Úsalo aquí: https://htsecurity.github.io/abueloos-instalador/**

Una página web que instala [AbueloOS](https://github.com/htsecurity/movil-abuelos) en un móvil Android: enchufas el
móvil al ordenador con un cable, pulsas **Instalar** y esperas. No hace falta instalar nada en el ordenador, ni
compilar, ni usar la terminal.

> **AbueloOS 3.4.1 · Edición abierta.** Para actualizar, selecciona **Actualizar y conservar mis datos**.
> El instalador comprueba el APK antes de enviarlo. Si cambia la firma o la versión es inferior, no desinstales la aplicación.
> Esta versión se ha probado en emuladores. Antes de empezar, haz una copia de lo importante.

El asistente web empieza en español y recuerda si eliges inglés. La aplicación del móvil usa el español por defecto. Si el móvil está configurado en italiano, AbueloOS se abre en italiano. Desde Android 13 puedes elegir el idioma solo para AbueloOS en los ajustes de aplicaciones.

[AbueloOS 3.4.1](https://github.com/htsecurity/movil-abuelos/releases/tag/v3.4.1) · [Guida in italiano](https://github.com/htsecurity/movil-abuelos/blob/v3.4.1/android/ITALIANO.md) · [Familia 2.2](https://github.com/htsecurity/movil-abuelos/releases/download/v3.4.0/Familia-2.2.apk) · [Practicar sin conectar un teléfono](https://htsecurity.github.io/abueloos-instalador/?demo=update)

*English.* Use Chrome or Edge on a computer to install or update AbueloOS 3.4.1 via USB.
Keep the default option to preserve data. Full protection is optional. Back up important files first.
The installer was tested on emulators. Physical USB compatibility depends on the device.

## Qué necesitas

- Un ordenador con **Chrome o Edge** (Windows, Mac, Linux o ChromeOS). No funciona en Safari, Firefox ni iPhone.
- Un **cable USB que pase datos** (algunos solo cargan).
- Un móvil **Android 9 o superior**. Puedes mantener tus cuentas, aplicaciones y perfiles.
- La **depuración por USB** activada en el móvil. La página explica cómo, marca por marca.

**No necesitas formatear el móvil.** Haz antes una copia de lo importante. El instalador no realiza copias de seguridad.

La opción predeterminada **Conservar mis datos** instala o actualiza solo AbueloOS en el usuario actual.
Android conserva los datos de la app al actualizar. Si la firma no coincide o la versión es inferior, el
instalador se detiene sin desinstalar. Si AbueloOS ya administra el móvil, comprueba que siga haciéndolo.

Con cuentas o varios perfiles se puede usar el **modo sencillo**. Abre AbueloOS desde la lista de aplicaciones
y revisa los permisos. Puedes elegirlo como aplicación de inicio en los ajustes de Android. Se puede salir
de la aplicación y algunas funciones de administración solo están disponibles con protección completa.

La **protección completa** se elige aparte y cambia ajustes del móvil. Android exige un solo usuario,
ninguna cuenta y que el equipo no tenga otro administrador. Si quieres conservar tus perfiles, elige
el modo sencillo y evita los controles de eliminación de usuarios de la configuración avanzada.

## Qué hace

1. Te guía para preparar el móvil.
2. Se conecta al móvil por USB (Chrome te pide elegirlo) y el móvil te pregunta si das permiso.
3. Comprueba el Android y la administración del móvil. Las cuentas y perfiles solo limitan la protección completa.
4. Te enseña marca, modelo y el final del número de serie para que confirmes que es ese móvil.
5. Comprueba la huella del APK y lo instala según tu elección. Solo configura Android si eliges la protección completa.
6. Vuelve a leer el móvil para confirmar que todo ha quedado bien.

No instala WhatsApp ni conecta la app de la familia: eso se hace después, desde el propio móvil.

## Privacidad

Todo pasa entre tu navegador y el móvil. La página no envía nada a ningún servidor, no tiene analítica y no carga nada
de terceros: su política de contenido solo permite cargar cosas de su propia dirección.

## De dónde sale el APK

`public/apk/abueloos.apk` es AbueloOS **3.4.1**, compilado desde la etiqueta
[`v3.4.1`](https://github.com/htsecurity/movil-abuelos/tree/v3.4.1) (commit `ec3ff0d`) con `android/build.sh` y
firmado con la clave oficial de AbueloOS.

| Dato | Valor |
|---|---|
| SHA-256 del APK | `205bffaa117df9d5296a11ced82d4af102d46fa777d364ac147e16f1fceaf86d` |
| SHA-256 del certificado de firma | `2e80802d95ea45b9985ecc2b4ab9c3b2186add6a564c912c14cda26e77a5401e` |

Para comprobarlo: `shasum -a 256 abueloos.apk` y `apksigner verify --print-certs abueloos.apk`. La página comprueba el tamaño y la huella contra los valores fijados en el código. Solo instala si la ficha `abueloos.apk.json` lleva el certificado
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
