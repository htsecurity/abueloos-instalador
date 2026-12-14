import { OFFICIAL_APK } from '../core/official-build'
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
  'Si pregunta «¿Permitir depuración por USB?», pulsa «Permitir» solo si reconoces este ordenador. Puedes dejar «Permitir siempre» sin marcar.'

const prepareSteps: Record<PrepareStepId, PrepareStepCopy> = {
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
        'En Xiaomi, busca «Instalar vía USB» y «Depuración USB (Ajustes de seguridad)» en Opciones de desarrollador. Puedes conservar tu cuenta en el modo sencillo.',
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
const reportWithDetails = 'cuéntalo en GitHub con los «Detalles técnicos» de abajo'

/** Why Android refused to make AbueloOS the device owner. One explanation per cause: the fix is different each time. */
const deviceOwnerReasons: Record<DeviceOwnerFailureReason, ErrorCopy> = {
  has_accounts: {
    title: ownerFailedTitle,
    body: `El móvil dice que todavía tiene alguna cuenta, y Android solo lo permite en un móvil sin ninguna. ${ownerFailedState}`,
    tips: [
      'La app ya está instalada. Puedes abrirla sin protección completa y mantener tus cuentas.',
    ],
  },
  extra_users: {
    title: ownerFailedTitle,
    body: `El móvil dice que tiene más de un usuario, y Android solo lo permite con uno. ${ownerFailedState}`,
    tips: [
      'Puedes usar la app en modo sencillo con todos tus perfiles. No borres usuarios si quieres conservar sus datos.',
    ],
  },
  already_has_owner: {
    title: ownerFailedTitle,
    body: 'El móvil dice que ya tiene un dueño. Suele pasar en móviles de empresa o que ya tenían una app de control. La app está instalada, pero AbueloOS no es el dueño.',
    tips: [
      'No intentes quitar al administrador para instalar esta aplicación.',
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
      'En Xiaomi, busca «Instalar vía USB» y «Depuración USB (Ajustes de seguridad)» en Opciones de desarrollador. Puedes conservar tu cuenta en el modo sencillo.',
      `Si tu móvil es de otra marca o esto no funciona, ${reportWithDetails}. No lo hemos probado en un Xiaomi de verdad.`,
    ],
  },
  account_check_not_ready: {
    title: ownerFailedTitle,
    body: `El móvil sigue contestando que tiene cuentas, pero el instalador ha mirado y no hay ninguna. Suele pasar cuando el móvil se acaba de encender y todavía no ha terminado de arrancar. ${ownerFailedState}`,
    tips: [
      'Espera un minuto con el móvil encendido y pulsa «Reintentar».',
      `Si después de dos o tres intentos sigue igual, ${reportWithDetails}. Conserva los datos del móvil.`,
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

const phoneToPhoneNote = 'Abre esta página en el ordenador al que vas a conectar el móvil.'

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
      'Cuando el móvil vuelva a preguntar, pulsa «Permitir» solo si reconoces este ordenador. Puedes dejar «Permitir siempre» sin marcar. Tienes más o menos un minuto.',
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
    title: 'El archivo de instalación está dañado o ha cambiado',
    body: 'La comprobación del archivo ha fallado antes de enviarlo al móvil.',
    tips: [
      'Recarga la página para descargar la versión actual del instalador.',
      'Si el error se repite, detente y avísanos en GitHub.',
    ],
  },
  apk_unofficial_build: {
    title: 'No se ha podido verificar esta edición',
    body: `La ficha no corresponde a la edición abierta de AbueloOS ${OFFICIAL_APK.versionName}. No se ha enviado ninguna aplicación al móvil.`,
    tips: [
      'Vuelve a abrir la página oficial del instalador.',
      'Si el problema continúa, avísanos en GitHub.',
    ],
  },
  apk_install_failed: {
    title: 'El móvil no ha aceptado AbueloOS',
    body: 'El móvil ha rechazado la instalación de la app, o no la ha terminado a tiempo.',
    tips: [
      'Desbloquea el móvil y mira si hay alguna pregunta en la pantalla. Acepta solo si corresponde a la instalación de AbueloOS.',
      'En Xiaomi, busca «Instalar vía USB» y «Depuración USB (Ajustes de seguridad)» en Opciones de desarrollador. Puedes conservar tu cuenta en el modo sencillo.',
      'Comprueba que al móvil le queda espacio libre.',
    ],
  },
  apk_incompatible_existing: {
    title: 'Android ha conservado la versión instalada',
    body: 'La firma es distinta o el móvil ya tiene una versión más reciente. Android ha detenido la actualización.',
    tips: [
      'Conserva la app y sus datos. No la desinstales.',
      'Busca una actualización de la misma edición y firma, con una versión igual o superior a la instalada.',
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
        ? 'Puedes instalar solo la aplicación y mantener las cuentas.'
        : unreadableFix,
  },
  other_device_owner: {
    title: () => 'Este móvil ya tiene otro dueño',
    fix: (value) =>
      `Otra app (${value}) administra el móvil. Consulta a su administrador antes de continuar.`,
  },
  extra_users: {
    title: (value) =>
      isCount(value) ? `Este móvil tiene ${value} usuarios` : 'No se ha podido saber cuántos usuarios tiene este móvil',
    fix: (value) =>
      isCount(value)
        ? 'Puedes instalar solo la aplicación y mantener los perfiles con sus datos.'
        : unreadableFix,
  },
  already_provisioned: {
    title: () => 'AbueloOS ya es el dueño de este móvil',
    fix: () =>
      'Se actualizará solo la aplicación. La protección seguirá activa. Android rechazará una firma incompatible sin desinstalar la versión actual.',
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
    title: `Instalador de AbueloOS ${OFFICIAL_APK.versionName}`,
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
  modes: {
    protectionOnly: 'Impide activar la protección completa',
    keepInstead: 'Volver a «Conservar mis datos»',
    keepUpdate: 'Volver a «Actualizar y conservar mis datos»',
    canKeep: 'Puedes continuar sin quitar cuentas ni perfiles. Volver a esta opción solo cambia la selección.',
    updateConfirm: 'He comprobado el móvil y quiero actualizar la aplicación conservando los datos.',
    managedConfirm: 'He comprobado el móvil y quiero actualizar la aplicación manteniendo los datos y la protección.',
    updateBody: 'Se actualizará la app instalada. Tus datos, cuentas y perfiles se mantienen. Si la actualización es incompatible, se detendrá sin desinstalar la app.',
    title: '¿Cómo quieres instalar AbueloOS?',
    preserve: 'Conservar mis datos',
    update: 'Actualizar y conservar mis datos',
    simpleBody: 'Solo se instala la app. Tus cuentas y perfiles se mantienen. Puedes elegir AbueloOS como pantalla de inicio después, sin bloquear el móvil.',
    provision: 'Activar protección completa',
    protectedBody: 'AbueloOS administrará el móvil y cambiará el inicio, el teléfono, los permisos y los ajustes. Necesita un único usuario y ninguna cuenta. Para quitar la protección hay que liberarlo desde FAMILIA.',
    confirm: 'He comprobado el móvil y quiero instalar solo la aplicación.',
    installButton: 'Instalar sin borrar datos',
    updateButton: 'Actualizar sin borrar datos',
    installed: 'AbueloOS está instalado',
    updated: 'AbueloOS se ha actualizado',
    finished: 'Android ha confirmado la instalación. El instalador ha conservado las cuentas y los perfiles.',
    stillManaged: 'La protección sigue activa',
    managedNext: 'AbueloOS sigue siendo el administrador. Comprueba los botones y los próximos avisos en el móvil.',
    standard: 'Modo sencillo, sin bloqueo',
    standardNext: 'El móvil conserva sus ajustes. Se puede salir de AbueloOS y usar otras aplicaciones. Algunas funciones requieren permisos adicionales.',
    next: 'Para empezar a usarlo',
    instructions: [
      'Abre AbueloOS desde la lista de aplicaciones.',
      'Para ver sus botones al pulsar Inicio, entra en Ajustes › Aplicaciones › Aplicaciones predeterminadas › Aplicación de inicio y elige AbueloOS.',
      'Revisa los permisos de teléfono, cámara, micrófono, notificaciones y alarmas antes de confiar en las llamadas y los avisos.',
    ],
    disconnect: 'Ya puedes desconectar el cable y desactivar la depuración por USB.',
  },
  start: {
    tag: `Edición abierta · ${OFFICIAL_APK.versionName}`,
    title: 'Instala AbueloOS en el móvil de tus abuelos',
    lead: 'Instala o actualiza AbueloOS por USB. La app usa el español por defecto. Si el móvil está en italiano, se abre en italiano.',
    trialNote: 'Versión probada en emuladores Android. El instalador no hace una copia de seguridad. Guarda antes una copia de lo importante.',
    warningTitle: 'Conserva tus datos',
    warningItems: [
      'Puedes mantener tus fotos, contactos, cuentas y aplicaciones. No hace falta formatear el móvil.',
      'Para actualizar hace falta la misma firma y una versión igual o posterior a la instalada.',
      'Deja seleccionada «Conservar mis datos». La protección completa es opcional.',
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
    lead: 'Deja tus cuentas y perfiles como están. Marca cada paso cuando lo hayas hecho.',
    brandLabel: '¿De qué marca es el móvil?',
    brands,
    hintLabel: 'En tu móvil:',
    hintNote: 'Las pistas son orientativas: no las hemos comprobado en ningún móvil de verdad y los menús cambian según el modelo. Si no encuentras algo, usa el buscador de Ajustes.',
    steps: prepareSteps,
    progress: (done: number, total: number) => `${done} de ${total} pasos marcados`,
    continue: 'Continuar',
    continueHint: 'Marca los tres pasos para continuar.',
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
      'Comprueba que es tu ordenador y pulsa «Permitir». Puedes dejar sin marcar «Permitir siempre». Si pasa un minuto, vuelve a conectar el cable.',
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
    lead: `Comprueba la marca y el modelo antes de instalar la edición abierta de AbueloOS ${OFFICIAL_APK.versionName}.`,
    compareHint:
      'El móvil puede dar la marca y el modelo como un código (por ejemplo SM-A125F) en vez del nombre de la caja. Si dudas, compara el modelo con el que sale en los Ajustes del móvil: suele estar en «Acerca del teléfono» o «Sobre el teléfono».',
    fields: {
      manufacturer: 'Marca',
      model: 'Modelo',
      android: 'Versión de Android',
      serial: 'Serie (últimos caracteres)',
      battery: 'Batería',
    },
    issuesTitle: 'Lo que hemos visto en el móvil',
    noIssues: 'No hemos visto nada que impida la instalación.',
    severity,
    preflight,
    confirm: 'He comprobado el móvil y quiero que AbueloOS lo administre con protección completa.',
    install: 'Instalar AbueloOS',
    confirmHint: 'Marca la casilla para poder instalar.',
    blockedHint: 'Resuelve los problemas indicados antes de continuar.',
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
    title: 'Borrar perfiles y sus datos',
    listedLead: 'Además del usuario principal, el móvil tiene:',
    hiddenLead:
      'El móvil no dice cuál es. En Realme, Oppo, OnePlus y Xiaomi suele ser «Clonar apps» o «Segundo espacio», que crean un usuario escondido. Podemos buscarlo y quitarlo.',
    warning: 'Borrar un perfil elimina de forma permanente sus archivos, aplicaciones y datos. El instalador no hace una copia de seguridad.',
    confirmRemoval: 'Entiendo que perderé esos datos y quiero borrar los perfiles adicionales.',
    remove: 'Borrar estos usuarios',
    removeHidden: 'Buscar y borrar el perfil oculto y sus datos',
    named: (label: string, name: string) => `${label} («${name}»)`,
    removing: 'Quitando usuarios del móvil',
    removed: (count: number) => (count === 1 ? 'Se ha quitado 1 usuario.' : `Se han quitado ${count.toString()} usuarios.`),
    hiddenNotFound:
      'No hemos encontrado ningún usuario escondido. Prueba lo que pone en «Qué puedes probar» y cuéntanoslo en GitHub con los detalles técnicos.',
    remaining: (names: string) => `Se conservan estos usuarios: ${names}. Puedes elegir el modo sencillo.`,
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
      'No hemos confirmado la pantalla de inicio. Pulsa Inicio y, si Android pregunta, elige AbueloOS y pulsa «Siempre» si quieres dejarlo como pantalla principal.',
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
      'Si no consigues liberarlo, conserva tus datos y pide ayuda antes de cambiar nada más.',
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
    afterRestart: 'Tras reiniciar, ¿abre AbueloOS? (sí, no o sin probar)',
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
