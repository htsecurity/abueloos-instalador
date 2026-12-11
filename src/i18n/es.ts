import type {
  DeviceOwnerFailureReason,
  InstallerErrorCode,
  PreflightCode,
  PreflightIssue,
  StepId,
  StepStatus,
} from '../core/types'
import type { PhoneBrand, PrepareStepId, StageId } from '../ui/state'

export interface ErrorCopy {
  /** What happened, in one sentence. */
  readonly title: string
  readonly body: string
  /** What to try, most likely fix first. */
  readonly tips: readonly string[]
}

export interface PreflightCopy {
  readonly title: (value: string) => string
  readonly fix: (value: string) => string
}

export interface PrepareStepCopy {
  readonly title: string
  readonly body: string
  /** One line per brand: where this usually is on that phone. */
  readonly hints: Readonly<Record<PhoneBrand, string>>
}

const plugCableHint =
  'Si pregunta «¿Permitir depuración por USB?», marca «Permitir siempre desde este ordenador» y pulsa «Permitir».'
const skipAccountHint = 'Busca «Omitir» o «Saltar». Si saltas el wifi, lo normal es que ya no te pida la cuenta.'

const prepareSteps: Record<PrepareStepId, PrepareStepCopy> = {
  factory_reset: {
    title: 'Restablece el móvil de fábrica',
    body: 'Se borra todo lo que tenga. Guarda antes las fotos, los contactos y lo que quieras conservar.',
    hints: {
      xiaomi: 'Suele estar en Ajustes › Sobre el teléfono › Restablecimiento de fábrica. O busca «restablecer» en Ajustes.',
      samsung: 'Suele estar en Ajustes › Administración general › Restablecer. O busca «restablecer» en Ajustes.',
      motorola: 'Suele estar en Ajustes › Sistema › Opciones de recuperación. O busca «restablecer» en Ajustes.',
      generic: 'Busca «restablecer» en el buscador de Ajustes. Suele estar dentro de Sistema.',
    },
  },
  no_google_account: {
    title: 'Termina la bienvenida sin añadir una cuenta de Google',
    body: 'Cuando el móvil te pida una cuenta de Google, salta ese paso. El wifi también puedes saltarlo.',
    hints: {
      xiaomi: 'Busca «Omitir» o «Saltar». Si te pide también una cuenta de Xiaomi, sáltala igual.',
      samsung: 'Busca «Omitir» o «Saltar». Si te pide también una cuenta de Samsung, sáltala igual.',
      motorola: skipAccountHint,
      generic: skipAccountHint,
    },
  },
  build_number: {
    title: 'Toca 7 veces «Número de compilación»',
    body: 'Así aparece un menú que viene escondido: las «Opciones para desarrolladores».',
    hints: {
      xiaomi: 'Suele ser Ajustes › Sobre el teléfono › toca 7 veces «Versión del SO» o «Versión de MIUI».',
      samsung: 'Suele estar en Ajustes › Acerca del teléfono › Información de software.',
      motorola: 'Suele estar en Ajustes › Acerca del teléfono, abajo del todo.',
      generic: 'Suele estar en Ajustes › Información del teléfono. O busca «compilación» en Ajustes.',
    },
  },
  usb_debugging: {
    title: 'Activa la «Depuración por USB»',
    body: 'Es el permiso que deja a un ordenador instalar cosas en el móvil por el cable.',
    hints: {
      xiaomi:
        'Suele estar en Ajustes › Ajustes adicionales › Opciones de desarrollador. En algunos Xiaomi hay que activar también «Depuración USB (Ajustes de seguridad)» e «Instalar vía USB». Si para activarlos el móvil te pide una tarjeta SIM, internet o una cuenta de Xiaomi, hazlo. Después cierra la sesión de esa cuenta en Ajustes, sin restablecer el móvil, antes de conectar: el instalador necesita que no quede ninguna cuenta. Sin probar en un Xiaomi de verdad.',
      samsung:
        'Suele estar en Ajustes › Opciones de desarrollador, al final del todo. Si el interruptor sale en gris o no se deja activar, desactiva antes el «Bloqueador automático» en Ajustes › Seguridad y privacidad (o busca «bloqueador» en Ajustes) y vuelve a intentarlo.',
      motorola: 'Suele estar en Ajustes › Sistema › Opciones para desarrolladores.',
      generic: 'Suele estar en Ajustes › Sistema › Opciones para desarrolladores. O busca «depuración» en Ajustes.',
    },
  },
  plug_cable: {
    title: 'Enchufa el móvil con el cable',
    body: 'Usa un cable que pase datos. Conéctalo al aparato donde estás viendo esta página y deja la pantalla del móvil desbloqueada.',
    hints: {
      xiaomi: plugCableHint,
      samsung: plugCableHint,
      motorola: plugCableHint,
      generic: plugCableHint,
    },
  },
}

const ownerFailedTitle = 'No se ha podido hacer a AbueloOS dueño del móvil'
const ownerFailedState = 'La app ya está instalada, pero el móvil todavía no está protegido.'
const findAccountsHint =
  'busca «cuentas» en el buscador de Ajustes (suele llamarse «Contraseñas y cuentas», «Cuentas y copia de seguridad» o «Cuentas y sincronización»)'
const reportWithDetails = 'cuéntalo en GitHub con los «Detalles técnicos» de abajo'

/** Why Android refused to make AbueloOS the device owner. One explanation per cause: the fix is different each time. */
const deviceOwnerReasons: Record<DeviceOwnerFailureReason, ErrorCopy> = {
  has_accounts: {
    title: ownerFailedTitle,
    body: `El móvil dice que todavía tiene alguna cuenta, y Android solo lo permite en un móvil sin ninguna. ${ownerFailedState}`,
    tips: [
      `En el móvil, ${findAccountsHint}. Si hay alguna cuenta, quítala y pulsa «Reintentar».`,
      'Si sigue fallando, restablece el móvil de fábrica, no añadas ninguna cuenta y empieza de nuevo.',
    ],
  },
  extra_users: {
    title: ownerFailedTitle,
    body: `El móvil dice que tiene más de un usuario, y Android solo lo permite con uno. ${ownerFailedState}`,
    tips: [
      'Pulsa el botón de abajo: busca el usuario escondido y lo quita desde aquí, sin restablecer el móvil.',
      'Si no funciona, en el móvil busca en Ajustes «clonar», «privado», «segundo espacio» y «usuarios», y quita lo que encuentres (apps clonadas, espacio privado, invitados, perfil de trabajo). Después pulsa «Reintentar».',
      'Si aun así sigue, restablece el móvil de fábrica y empieza de nuevo sin clonar ninguna app.',
    ],
  },
  already_has_owner: {
    title: ownerFailedTitle,
    body: 'El móvil dice que ya tiene un dueño. Suele pasar en móviles de empresa o que ya tenían una app de control. La app está instalada, pero AbueloOS no es el dueño.',
    tips: [
      'Al dueño anterior solo se le quita restableciendo el móvil de fábrica. Después empieza de nuevo sin añadir ninguna cuenta.',
      'Si es un móvil de empresa, pregunta antes a la empresa: puede que no se deje.',
    ],
  },
  unknown_admin: {
    title: ownerFailedTitle,
    body: 'La copia de AbueloOS que se ha instalado no es la que este instalador espera. No es cosa de tu móvil, y restablecerlo no lo arregla.',
    tips: [`No sigas y ${reportWithDetails}.`],
  },
  shell_restricted: {
    title: ownerFailedTitle,
    body: `El móvil no deja hacer este cambio por el cable. Pasa en los Xiaomi, Redmi y POCO cuando falta activar un ajuste. ${ownerFailedState} No hace falta restablecerlo.`,
    tips: [
      'En el móvil, abre las Opciones de desarrollador (suele ser Ajustes › Ajustes adicionales), activa «Depuración USB (Ajustes de seguridad)» y pulsa aquí «Reintentar».',
      'Si para activarlo el móvil te pide una tarjeta SIM, internet o una cuenta de Xiaomi, hazlo. Después cierra la sesión de esa cuenta en Ajustes, sin restablecer el móvil, y pulsa «Reintentar»: no puede quedar ninguna cuenta.',
      `Si tu móvil es de otra marca o esto no funciona, ${reportWithDetails}. No lo hemos probado en un Xiaomi de verdad.`,
    ],
  },
  account_check_not_ready: {
    title: ownerFailedTitle,
    body: `El móvil sigue contestando que tiene cuentas, pero el instalador ha mirado y no hay ninguna. Suele pasar cuando el móvil se acaba de encender y todavía no ha terminado de arrancar. ${ownerFailedState}`,
    tips: [
      'Espera un minuto con el móvil encendido y pulsa «Reintentar».',
      `Si después de dos o tres intentos sigue igual, ${reportWithDetails}. No hace falta borrar el móvil otra vez.`,
    ],
  },
  other: {
    title: ownerFailedTitle,
    body: `El móvil ha rechazado el cambio y no sabemos por qué; puede que el fabricante lo bloquee. ${ownerFailedState}`,
    tips: [
      'Espera un minuto y pulsa «Reintentar»: un móvil recién encendido a veces lo rechaza al principio.',
      'En Xiaomi, Redmi o POCO: activa «Depuración USB (Ajustes de seguridad)» en las Opciones de desarrollador y reintenta.',
      `Si sigue igual, ${reportWithDetails}. Borrar el móvil otra vez no suele arreglarlo.`,
    ],
  },
}

const phoneToPhoneNote =
  'Desde otro móvil Android con Chrome está sin probar y puede que no funcione; haría falta un cable USB-C a USB-C o un adaptador OTG.'

const errors: Record<InstallerErrorCode, ErrorCopy> = {
  unsupported_browser: {
    title: 'Este navegador no puede hablar con el móvil',
    body: `Hace falta Chrome o Edge en un ordenador. ${phoneToPhoneNote} Con iPhone, Safari o Firefox no se puede.`,
    tips: ['Abre esta página en Chrome o Edge y empieza de nuevo.'],
  },
  no_device_selected: {
    title: 'No has elegido ningún móvil',
    body: 'La ventana del navegador se ha cerrado sin elegir un móvil. No ha cambiado nada.',
    tips: [
      'Pulsa otra vez «Conectar el móvil» y elige el móvil en la lista.',
      'Si la lista sale vacía, prueba con otro cable o con otro puerto USB.',
      'Repasa que la «Depuración por USB» está activada en el móvil.',
    ],
  },
  device_busy: {
    title: 'Otro programa está usando el móvil',
    body: 'Un programa de este ordenador tiene ocupada la conexión con el móvil. Suele ser Android Studio o una herramienta llamada adb.',
    tips: [
      'Cierra Android Studio y cualquier programa para móviles Android que tengas abierto.',
      'Cierra otras pestañas del navegador que estén usando el móvil.',
      'Desenchufa el cable, vuelve a enchufarlo y prueba otra vez.',
      'En Windows, si no tienes abierto ninguno de esos programas, puede faltar el controlador USB del fabricante del móvil.',
    ],
  },
  usb_access_denied: {
    title: 'El ordenador no deja abrir el móvil',
    body: 'El navegador ve el móvil, pero el sistema no le deja usarlo. No es que otro programa lo tenga ocupado. En el móvil no ha cambiado nada.',
    tips: [
      'En Windows: suele faltar el controlador USB del fabricante del móvil. Instálalo desde la web del fabricante, desenchufa el cable, vuelve a enchufarlo y prueba otra vez.',
      'En Linux: falta el permiso para usar el móvil por USB. Instala las reglas «udev» de Android de tu distribución, vuelve a enchufar el cable y prueba otra vez.',
      'Si estás usando Chrome en otro móvil Android: acepta la pregunta de Android para dejar que Chrome use el dispositivo USB.',
      'Si nada de esto encaja, cuéntalo en GitHub con los «Detalles técnicos» de abajo.',
    ],
  },
  unauthorized: {
    title: 'El móvil no ha dado permiso',
    body: 'El móvil ha preguntado «¿Permitir depuración por USB?» y nadie ha contestado a tiempo. No se ha instalado nada.',
    tips: [
      'Desenchufa el cable y vuelve a enchufarlo. Así se quita la pregunta antigua del móvil: no la contestes, ya no vale.',
      'Desbloquea el móvil, pulsa aquí «Probar otra vez» y elige el móvil de nuevo.',
      'Cuando el móvil vuelva a preguntar, marca «Permitir siempre desde este ordenador» y pulsa «Permitir». Tienes más o menos un minuto.',
    ],
  },
  connection_lost: {
    title: 'Se ha cortado la conexión con el móvil',
    body: 'El cable se ha movido o el móvil se ha desconectado.',
    tips: [
      'Comprueba que el cable está bien enchufado en los dos lados.',
      'Vuelve a conectar el móvil. Si la instalación estaba a medias, se puede repetir: no estropea los pasos que ya estaban hechos.',
    ],
  },
  unknown: {
    title: 'Ha fallado algo que no esperábamos',
    body: 'No sabemos qué ha pasado. En «Detalles técnicos» está lo que ha contestado el móvil.',
    tips: ['Prueba otra vez.', 'Si vuelve a fallar, cuéntalo en GitHub con los detalles técnicos.'],
  },
  apk_download_failed: {
    title: 'No se ha podido descargar AbueloOS',
    body: 'La descarga se ha cortado antes de instalar nada en el móvil.',
    tips: ['Comprueba que tienes conexión a internet.', 'Prueba otra vez.'],
  },
  apk_checksum_mismatch: {
    title: 'La descarga de AbueloOS no coincide con la original',
    body: 'El archivo descargado no es igual que el publicado, así que no se instala. En el móvil no se ha instalado nada.',
    tips: ['Prueba otra vez: puede haberse descargado a medias.', 'Si vuelve a pasar, no sigas y cuéntalo en GitHub.'],
  },
  apk_unofficial_build: {
    title: 'Esta copia del instalador no está lista para usarse',
    body: 'La página se ha publicado con una versión de prueba de AbueloOS, no con la oficial, así que no instala nada. En el móvil no ha cambiado nada.',
    tips: [
      'No es un fallo de tu móvil ni de tu cable: probar otra vez no sirve.',
      'Avisa a quien te dio esta dirección, o cuéntalo en GitHub.',
    ],
  },
  apk_install_failed: {
    title: 'El móvil no ha aceptado AbueloOS',
    body: 'El móvil ha rechazado la instalación de la app, o no la ha terminado a tiempo.',
    tips: [
      'Desbloquea el móvil y mira si hay alguna pregunta en la pantalla. Si la hay, acéptala.',
      'En algunos Xiaomi hay que activar «Instalar vía USB» en las Opciones de desarrollador. Puede pedir una tarjeta SIM y una cuenta de Xiaomi: actívalo y luego cierra la sesión de esa cuenta en Ajustes, sin restablecer el móvil.',
      'Comprueba que al móvil le queda espacio libre.',
    ],
  },
  apk_incompatible_existing: {
    title: 'Este móvil ya tiene un AbueloOS que esta página no puede actualizar',
    body: 'El AbueloOS que tiene el móvil se instaló de otra forma (desde un ordenador, con otra firma) o es más nuevo que el de esta página, y Android no deja sustituirlo. En el móvil no se ha cambiado nada: sigue funcionando como antes.',
    tips: [
      'Sigue actualizándolo como se instaló: desde el ordenador con el que se preparó.',
      'Repetir la instalación desde esta página no sirve: va a fallar igual.',
      'Si ya no tienes ese ordenador, pide ayuda en GitHub antes de tocar nada.',
    ],
  },
  // Shown only if a failure arrives without its reason; the screens pick from deviceOwnerReasons.
  device_owner_failed: deviceOwnerReasons.other,
  preflight_blocked: {
    title: 'Este móvil todavía no está listo',
    body: 'Hay algo en el móvil que impide la instalación.',
    tips: ['Vuelve a conectar el móvil y sigue lo que indica cada aviso.'],
  },
}

/** The core sends a non-numeric value when a count could not be read from the phone. */
export function isCount(value: string): boolean {
  return /^\d+$/.test(value)
}

/** The phone answered in a way the installer cannot read. Removing things or resetting again changes nothing. */
const unreadableFix =
  'El móvil ha contestado de una forma que el instalador no entiende. Pulsa «Volver a comprobar». Si sigue igual, no lo restablezcas otra vez: no se arregla así. Cuéntalo en «Avisar de un problema», abajo, con la marca, el modelo y la versión de Android que ves arriba.'

const preflight: Record<PreflightCode, PreflightCopy> = {
  android_too_old: {
    title: (value) =>
      isCount(value) ? 'Este móvil tiene un Android demasiado antiguo' : 'No se ha podido saber qué versión de Android tiene este móvil',
    fix: (value) =>
      isCount(value)
        ? 'AbueloOS necesita Android 9 o superior. Con este móvil no se puede: prueba con uno más nuevo.'
        : `AbueloOS necesita Android 9 o superior, y el móvil no ha dicho cuál tiene. ${unreadableFix}`,
  },
  has_accounts: {
    title: (value) => {
      if (!isCount(value)) return 'No se ha podido saber cuántas cuentas tiene este móvil'
      return value === '1' ? 'Este móvil tiene 1 cuenta' : `Este móvil tiene ${value} cuentas`
    },
    fix: (value) =>
      isCount(value)
        ? `Quítalas en Ajustes: ${findAccountsHint}. O restablece el móvil y no añadas ninguna. Después pulsa «Volver a comprobar».`
        : unreadableFix,
  },
  other_device_owner: {
    title: () => 'Este móvil ya tiene otro dueño',
    fix: (value) =>
      `Otra app (${value}) controla este móvil. Suele pasar con móviles de empresa. Hay que restablecerlo de fábrica y empezar de nuevo.`,
  },
  extra_users: {
    title: (value) =>
      isCount(value) ? `Este móvil tiene ${value} usuarios` : 'No se ha podido saber cuántos usuarios tiene este móvil',
    fix: (value) =>
      isCount(value)
        ? 'Solo puede haber uno. Puedes quitar los demás desde aquí, con el botón de abajo, sin restablecer el móvil.'
        : unreadableFix,
  },
  already_provisioned: {
    title: () => 'AbueloOS ya es el dueño de este móvil',
    fix: () =>
      'Si lo instalaste desde esta página, puedes instalar otra vez para ponerlo al día: se repiten los mismos pasos. Si se instaló desde un ordenador, esta página no puede actualizarlo: sigue actualizándolo desde ese ordenador.',
  },
  low_battery: {
    title: (value) => `Al móvil le queda poca batería (${value} %)`,
    fix: () => 'Si puedes, déjalo cargar un rato antes de seguir. Si se apaga a medias, habrá que repetir la instalación.',
  },
}

const steps: Record<StepId, string> = {
  download_apk: 'Descargar AbueloOS',
  install_apk: 'Copiar AbueloOS al móvil',
  device_owner: 'Hacer a AbueloOS dueño del móvil',
  three_button_nav: 'Poner los tres botones clásicos de abajo',
  roles: 'Ponerlo como pantalla de inicio y como teléfono',
  special_permissions: 'Darle los permisos que necesita',
  system_settings: 'Ajustar la pantalla, el brillo y la hora',
  mute_factory_notifications: 'Silenciar los avisos de fábrica',
  launch: 'Abrir AbueloOS en el móvil',
  verify: 'Comprobar que todo ha quedado bien',
}

const stepStatus: Record<StepStatus, string> = {
  pending: 'Pendiente',
  running: 'En marcha',
  ok: 'Hecho',
  warn: 'Hecho con aviso',
  failed: 'Ha fallado',
}

const stages: Record<StageId, string> = {
  prepare: 'Preparar el móvil',
  connect: 'Conectar',
  check: 'Comprobar',
  install: 'Instalar',
  done: 'Listo',
}

const brands: Record<PhoneBrand, string> = {
  xiaomi: 'Xiaomi, Redmi o POCO',
  samsung: 'Samsung',
  motorola: 'Motorola',
  generic: 'Otra marca',
}

const severity: Record<PreflightIssue['severity'], string> = {
  block: 'Impide instalar',
  warn: 'Aviso',
  info: 'Para que lo sepas',
}

export const es = {
  meta: {
    title: 'Instalador de AbueloOS',
  },
  common: {
    productName: 'AbueloOS',
    productRole: 'Instalador',
    opensInNewTab: '(se abre en otra pestaña)',
    skipToContent: 'Saltar al contenido',
  },
  language: {
    label: 'Idioma',
    es: 'Español',
    en: 'English',
  },
  demo: {
    banner: 'DEMOSTRACIÓN: no hay ningún móvil conectado',
    detail: 'Lo que ves es una simulación. No se instala nada.',
    exit: 'Ir al instalador de verdad',
  },
  emulator: {
    banner: 'EMULADOR: móvil de prueba dentro del ordenador',
    detail: 'La instalación es de verdad, pero no hay ningún teléfono enchufado por cable.',
  },
  rail: {
    label: 'Pasos de la instalación',
    stages,
    position: (current: number, total: number, name: string) => `Paso ${current} de ${total}: ${name}`,
    notStarted: (total: number) => `${total} pasos. Todavía no has empezado.`,
    done: 'hecho',
    current: 'paso actual',
    pending: 'pendiente',
  },
  start: {
    tag: 'Versión de prueba',
    title: 'Instala AbueloOS en el móvil de tus abuelos',
    lead: 'AbueloOS convierte un móvil Android en un teléfono sencillo, con botones grandes, pensado para personas mayores. Esta página lo instala con un cable y te guía paso a paso.',
    trialNote:
      'Es una versión de prueba. Hasta ahora solo se ha probado en un emulador de Android (un móvil simulado en el ordenador), no en móviles de verdad, así que en el tuyo puede fallar. Si algo falla, la página te dice qué probar.',
    warningTitle: 'Se borra todo lo del móvil',
    warningItems: [
      'El móvil tiene que estar restablecido de fábrica y sin cuenta de Google. Antes, guarda las fotos, los contactos y lo que quieras conservar.',
      'AbueloOS pasa a ser el dueño del móvil: decide qué se puede tocar para que nada se desconfigure. No se desinstala como una app normal.',
      'Para deshacerlo, se libera el móvil desde su pantalla FAMILIA. Si eso no funciona, hay que restablecerlo de fábrica desde el modo de recuperación, y se vuelve a borrar todo.',
    ],
    needTitle: 'Qué necesitas',
    needItems: [
      'Un cable USB que pase datos. Algunos cables solo cargan.',
      'El móvil Android de tu abuelo o abuela, con Android 9 o superior.',
      `Chrome o Edge en un ordenador. ${phoneToPhoneNote}`,
    ],
    browserOk: 'Este navegador sirve.',
    browserBadTitle: 'Con este navegador no se puede',
    browserBadBody:
      `Para hablar con el móvil por el cable hace falta Chrome o Edge en un ordenador. ${phoneToPhoneNote} Con iPhone, Safari o Firefox no se puede.`,
    browserBadNext: 'Copia la dirección de esta página y ábrela en Chrome o Edge.',
    copyAddress: 'Copiar la dirección',
    addressCopied: 'Dirección copiada',
    copyFailed: 'No se ha podido copiar. Cópiala a mano desde la barra del navegador.',
    begin: 'Empezar',
    seePreparation: 'Ver cómo se prepara el móvil',
  },
  prepare: {
    title: 'Prepara el móvil',
    lead: 'Son cinco pasos que haces tú en el móvil. Marca cada uno cuando lo termines.',
    brandLabel: '¿De qué marca es el móvil?',
    brands,
    hintLabel: 'En tu móvil:',
    hintNote: 'Las pistas son orientativas: no las hemos comprobado en ningún móvil de verdad y los menús cambian según el modelo. Si no encuentras algo, usa el buscador de Ajustes.',
    steps: prepareSteps,
    progress: (done: number, total: number) => `${done} de ${total} pasos marcados`,
    continue: 'Continuar',
    continueHint: 'Marca los cinco pasos para continuar.',
    back: 'Volver al principio',
  },
  connect: {
    title: 'Conecta el móvil',
    lead: 'Pulsa el botón. El navegador abrirá una ventana con una lista: elige el móvil y pulsa «Conectar».',
    button: 'Conectar el móvil',
    choosingTitle: 'Elige el móvil en la ventana del navegador',
    choosingBody: 'Después mira el móvil. Si pregunta «¿Permitir depuración por USB?», pulsa «Permitir».',
    waitingTitle: 'Mira el móvil: pulsa Permitir',
    waitingBody:
      'Marca antes «Permitir siempre desde este ordenador» para que el móvil no vuelva a hacer esta pregunta. Tienes más o menos un minuto; si se pasa, la página te deja probar otra vez.',
    phoneDialogTitle: '¿Permitir depuración por USB?',
    phoneDialogAlways: 'Permitir siempre desde este ordenador',
    phoneDialogDeny: 'Cancelar',
    phoneDialogAllow: 'Permitir',
    readingTitle: 'Leyendo los datos del móvil',
    readingBody: 'No toques el cable.',
    downloading: (percent: number) => `Descargando AbueloOS: ${percent} %`,
    helpSummary: '¿No sale el móvil en la lista?',
    helpItems: [
      'Comprueba que el cable pasa datos. Prueba con otro cable o con otro puerto USB.',
      'Desbloquea la pantalla del móvil.',
      'Repasa que la «Depuración por USB» está activada.',
      'En un Samsung, comprueba que el «Bloqueador automático» está desactivado (Ajustes › Seguridad y privacidad).',
      'Desenchufa el cable y vuelve a enchufarlo.',
      'Si usas otro móvil en vez de un ordenador: tiene que ser un cable USB-C a USB-C o un adaptador OTG, y puede que no funcione.',
    ],
    tryThis: 'Qué puedes probar',
    retry: 'Probar otra vez',
    retryDownload: 'Descargar otra vez',
    terminalSummary: 'Si sabes usar la terminal',
    terminalBody: 'Para el servidor de adb con esta orden y prueba otra vez:',
    back: 'Volver a preparar el móvil',
  },
  check: {
    title: '¿Es este el móvil?',
    lead: 'Esto es lo que dice el móvil que has conectado. Comprueba que es el que quieres convertir.',
    compareHint:
      'El móvil puede dar la marca y el modelo como un código (por ejemplo SM-A125F) en vez del nombre de la caja. Si dudas, compara el modelo con el que sale en los Ajustes del móvil: suele estar en «Acerca del teléfono» o «Sobre el teléfono».',
    fields: {
      manufacturer: 'Marca',
      model: 'Modelo',
      android: 'Versión de Android',
      serial: 'Número de serie',
      battery: 'Batería',
    },
    issuesTitle: 'Lo que hemos visto en el móvil',
    noIssues: 'No hemos visto nada que impida la instalación.',
    severity,
    preflight,
    confirm: 'Sí, es el móvil que quiero convertir. Sé que AbueloOS pasará a ser su dueño.',
    install: 'Instalar AbueloOS',
    confirmHint: 'Marca la casilla para poder instalar.',
    blockedHint: 'No se puede instalar hasta arreglar lo que está en rojo.',
    recheck: 'Volver a comprobar',
    rechecking: 'Comprobando el móvil',
    otherPhone: 'Conectar otro móvil',
  },
  install: {
    title: 'Instalando AbueloOS',
    keepCable: 'No desenchufes el cable ni cierres esta página.',
    watchPhone: 'Mira el móvil de vez en cuando: si pregunta algo sobre instalar la app, acéptalo.',
    listLabel: 'Pasos de la instalación en el móvil',
    steps,
    stepStatus,
    stoppedAt: (stepName: string) => `Se ha parado en el paso «${stepName}».`,
    tryThis: 'Qué puedes probar',
    retry: 'Reintentar',
    retryNote: 'Puedes reintentar: repetir la instalación no estropea los pasos que ya estaban hechos.',
    reconnect: 'Volver a conectar el móvil',
    reportIssue: 'Contarlo en GitHub',
    reportReminder: 'Si escribes en GitHub, no pegues datos personales: ni nombres, ni teléfonos, ni correos. El número de serie tampoco hace falta.',
    detailsSummary: 'Detalles técnicos',
    detailsEmpty: 'Todavía no hay nada.',
    copy: 'Copiar',
    copied: 'Copiado',
    copyFailed: 'No se ha podido copiar. Selecciona el texto y cópialo a mano.',
  },
  errors,
  deviceOwnerReasons,
  extraUsers: {
    title: 'Quitar los usuarios que sobran',
    listedLead: 'Además del usuario principal, el móvil tiene:',
    hiddenLead:
      'El móvil no dice cuál es. En Realme, Oppo, OnePlus y Xiaomi suele ser «Clonar apps» o «Segundo espacio», que crean un usuario escondido. Podemos buscarlo y quitarlo.',
    warning: 'Se borra todo lo que haya dentro de ellos, por ejemplo un WhatsApp clonado. Lo del usuario principal no se toca.',
    remove: 'Borrar estos usuarios',
    removeHidden: 'Buscar y quitar el usuario escondido',
    named: (label: string, name: string) => `${label} («${name}»)`,
    removing: 'Quitando usuarios del móvil',
    removed: (count: number) => (count === 1 ? 'Se ha quitado 1 usuario.' : `Se han quitado ${count.toString()} usuarios.`),
    hiddenNotFound:
      'No hemos encontrado ningún usuario escondido. Prueba lo que pone en «Qué puedes probar» y cuéntanoslo en GitHub con los detalles técnicos.',
    remaining: (names: string) =>
      `El móvil no ha dejado quitar: ${names}. Quítalos en Ajustes o restablece el móvil de fábrica.`,
    types: {
      CLONE: 'Apps clonadas',
      MANAGED: 'Perfil de trabajo',
      PRIVATE: 'Espacio privado',
      GUEST: 'Invitado',
      SECONDARY: 'Otro usuario',
      other: 'Usuario extra',
    },
  },
  done: {
    title: 'Ya está',
    lead: 'AbueloOS está instalado y es el dueño del móvil. Mira su pantalla: tiene que salir la pantalla de inicio de AbueloOS.',
    demoTitle: 'Fin de la demostración',
    demoLead: 'No se ha instalado nada: no había ningún móvil conectado. Lo de abajo es lo que verías después de una instalación de verdad.',
    ownerNotConfirmed:
      'La instalación ha terminado, pero no se ha podido confirmar que AbueloOS sea el dueño del móvil. Repite la instalación antes de dárselo.',
    homeNotConfirmed:
      'Android todavía no tiene a AbueloOS como pantalla de inicio. AbueloOS se pone solo al arrancar. Si no aparece, pulsa el botón de inicio del móvil.',
    warnStepsIntro: 'Estos pasos han terminado con aviso. No impiden usar el móvil:',
    repeat: 'Repetir la instalación',
    beforeTitle: 'Antes de dárselo',
    beforeItems: [
      'Abre la pantalla FAMILIA: mantén pulsada 4 segundos la parte derecha de la franja oscura de la hora. Toca «Abrir Ajustes de Android (wifi, cuentas)».',
      'Conecta el wifi de su casa.',
      'Quita el PIN de la tarjeta SIM, en esos mismos Ajustes. Si no, cada vez que el móvil se reinicie se quedará bloqueado hasta que alguien escriba el PIN.',
      'Al acabar, pulsa el botón de inicio del móvil y toca el recuadro «TU FAMILIA ESTÁ CON EL MÓVIL». Así vuelve a quedar protegido.',
    ],
    beforeNote: 'Estos pasos vienen del manual de AbueloOS y todavía no los hemos probado.',
    undoTitle: 'Cómo deshacerlo',
    undoItems: [
      'Sin borrar el móvil: abre la pantalla FAMILIA, toca «Quitar la protección (liberar Device Owner)», escribe LIBERAR y toca «Quitar la protección». Después puedes desinstalar AbueloOS como cualquier app.',
      'Si eso no funciona: restablece el móvil de fábrica desde el modo de recuperación, porque AbueloOS no deja hacerlo desde Ajustes. Se vuelve a borrar todo. Para saber cómo se entra, busca «modo recovery» y el nombre de tu modelo.',
    ],
    familyTitle: 'La app de la familia',
    familyBody:
      'AbueloOS Familia es una app para tu móvil, iPhone o Android. Sirve para ver cómo está su móvil y cambiarle cosas a distancia. Esta página no la instala: hay que prepararla aparte, y el manual explica cómo.',
    familyLink: 'Ver el manual de AbueloOS',
    compatTitle: '¿Ha funcionado en tu móvil?',
    compatBody:
      'Cuéntalo para que podamos hacer una lista pública de móviles compatibles. Copia el informe, abre GitHub y pégalo en una incidencia nueva. Todavía no hay un formulario propio para esto: usa el que te ofrezca GitHub y pega el informe en el texto. No lleva el número de serie.',
    compatCopy: 'Copiar el informe',
    compatCopied: 'Informe copiado',
    compatButton: 'Abrir GitHub',
    compatAccountNote: 'Hace falta una cuenta de GitHub.',
    compatPreview: 'Ver lo que lleva el informe',
    compatDemo: 'Esto es una demostración: no hay ningún móvil del que informar.',
    codeLine: 'Para cambiar el código de AbueloOS, mira el repositorio y freevibe.',
    repoLink: 'Repositorio de AbueloOS',
    freevibeLink: 'freevibe',
    another: 'Instalar en otro móvil',
  },
  report: {
    title: (manufacturer: string, model: string, release: string) => `Funciona en ${manufacturer} ${model} (Android ${release})`,
    manufacturer: 'Marca',
    model: 'Modelo',
    android: 'Android',
    apiLevel: 'API',
    ownerConfirmed: 'Dueño del móvil confirmado',
    homeConfirmed: 'Pantalla de inicio confirmada',
    yes: 'sí',
    no: 'no',
    stepsHeading: 'Resultado de cada paso',
    footer: 'Informe creado por el instalador web de AbueloOS. No incluye el número de serie.',
  },
  footer: {
    line: 'Gratis y open source (MIT). No se envía nada a ningún servidor: todo pasa entre este navegador y el móvil.',
    repo: 'Código de AbueloOS en GitHub',
    issues: 'Avisar de un problema',
  },
}

export type Dictionary = typeof es
