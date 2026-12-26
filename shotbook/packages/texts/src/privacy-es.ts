import type { PrivacyPolicy } from './privacy.ts'

export const es: PrivacyPolicy = {
  short:
    '**En resumen:** tus sesiones y fotos se quedan en tu dispositivo. No hay cuenta, ni cookies, ni publicidad, ni estadísticas sobre lo que haces. Cuando la app se carga, nuestro proveedor de alojamiento GitHub ve tu dirección IP.',
  scope: 'Esta página se aplica a Shotbook y a la página de inicio de RangeFoundry.',
  responsible: 'Responsable',
  device: {
    title: 'Lo que se queda en tu dispositivo',
    text: [
      '**Tus datos:** tu navegador guarda en este dispositivo tus sesiones, tus propios blancos y las fotos de tus agrupaciones. No los recibimos ni podemos verlos.',
      '**Tus ajustes:** por ejemplo, el idioma, las unidades y los colores, y qué avisos ya has visto.',
      '**La propia app:** sus archivos y la búsqueda de impactos, para que funcione sin conexión.',
      'Sin esto, la app no podría hacer aquello para lo que la abres. Por eso no pide consentimiento (en la ley alemana: § 25, ap. 2, n.º 2 TDDDG).',
      'Se queda hasta que lo borres. En la app puedes borrar las sesiones, tus propios blancos y las fotos; para borrarlo todo de una vez, elimina los datos del sitio en tu navegador. Algunos navegadores también lo borran por sí solos si llevas un tiempo sin entrar.',
    ],
  },
  photos: {
    title: 'Cámara y fotos',
    text: [
      'La cámara solo se enciende si tú quieres, y tu navegador te pregunta la primera vez. La app analiza las fotos y la inclinación de tu teléfono en tu dispositivo, no en un servidor.',
      'Cuando guardas un archivo o compartes un resultado como imagen, tú decides adónde va.',
    ],
  },
  hosting: {
    title: 'Cuando la app se carga',
    text: [
      'Shotbook y la página de inicio están alojados en GitHub Pages. Cuando los abres, o cuando la app se actualiza, GitHub recibe tu dirección IP y los datos técnicos habituales, por ejemplo, la hora, el archivo solicitado y el navegador. GitHub guarda la dirección IP por seguridad. Nosotros no vemos esos registros.',
      '**Por qué:** sin una dirección IP, ningún servidor puede responder. La base jurídica es nuestro interés legítimo en ofrecer la app de forma segura y fiable (art. 6.1.f del RGPD).',
      '**Quién los recibe:** GitHub B.V. en los Países Bajos, GitHub, Inc. en EE. UU., empresas del grupo como Microsoft y sus proveedores.',
      '**EE. UU.:** GitHub está certificada en el Marco de Privacidad de Datos UE-EE. UU. La Comisión Europea ha determinado que ese marco ofrece una protección adecuada (art. 45 del RGPD). GitHub también usa las cláusulas contractuales tipo de la UE (art. 46 del RGPD). La declaración de privacidad de GitHub enlaza ambas cosas.',
      '**Cuánto tiempo:** GitHub no indica un plazo fijo. Guarda los datos mientras lo exijan su finalidad o la ley.',
    ],
  },
  hostPolicy: 'Declaración de privacidad de GitHub (en inglés)',
  contact: {
    title: 'Cuando nos escribes o llamas',
    text: [
      'Usamos tu mensaje y tus datos de contacto solo para responderte. Ese es nuestro interés legítimo (art. 6.1.f del RGPD). Nuestro proveedor de correo nos ayuda con ello. Lo borramos todo cuando el asunto está resuelto y ninguna ley nos obliga a conservarlo.',
    ],
  },
  links: {
    title: 'Enlaces a otros sitios',
    text: [
      'Los enlaces, por ejemplo a GitHub, Discord o YouTube, no transmiten nada hasta que los abres. Entonces se aplican las reglas del otro sitio.',
    ],
  },
  rights: {
    title: 'Tus derechos',
    text: [
      'Puedes preguntar qué datos tenemos sobre ti, hacer que se corrijan o borren y que se limite su uso. Cuando la ley lo prevé, también los recibes en un formato común (arts. 15 a 20 del RGPD). Basta con un correo.',
      'Puedes reclamar ante una autoridad de protección de datos, por ejemplo, la de donde vives (art. 77 del RGPD).',
      'No tienes que darnos ningún dato. Pero sin una dirección IP la app no puede cargarse, y sin tus datos de contacto no podemos responderte. No hay decisiones automatizadas sobre ti.',
    ],
  },
  objection: {
    title: 'Tu derecho de oposición',
    text: [
      '**Cuando usamos datos por un interés legítimo, puedes oponerte en cualquier momento, por motivos relacionados con tu situación particular (art. 21 del RGPD).** Basta con un correo. Entonces dejamos de hacerlo, salvo que prevalezcan motivos legítimos imperiosos o necesitemos los datos para reclamaciones legales.',
    ],
  },
  version: 'Versión del {date}. La versión alemana es la que cuenta.',
}
