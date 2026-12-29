import type { PrivacyPolicy } from './privacy.ts'

export const es: PrivacyPolicy = {
  title: 'Política de privacidad',
  scope: {
    title: '1. Ámbito de aplicación',
    text: [
      'La presente política informa, conforme a los art. 13 y 14 del Reglamento general de protección de datos (RGPD), sobre el tratamiento de datos personales al utilizar la aplicación Shotbook y la página de inicio de RangeFoundry, así como al ponerse en contacto, al utilizar las presencias de RangeFoundry en otros proveedores y al patrocinar el proyecto.',
    ],
  },
  controller: {
    title: '2. Responsable del tratamiento',
    text: ['El responsable del tratamiento en el sentido del art. 4, punto 7, del RGPD es:'],
  },
  hosting: {
    title: '3. Puesta a disposición de la aplicación y de la página de inicio (alojamiento)',
    text: [
      '**Datos tratados:** la aplicación y la página de inicio se ponen a disposición a través del servicio GitHub Pages. Por razones técnicas, cada solicitud de un archivo comunica a dicho servicio su dirección IP, el momento de la solicitud, el archivo solicitado y la información que envía su navegador, en particular sobre el navegador, el sistema operativo, el idioma y la página visitada anteriormente. Según GitHub, la dirección IP de los visitantes se registra y se conserva con fines de seguridad.',
      'También se solicitan archivos cuando el navegador busca una nueva versión de la aplicación, la carga o carga por adelantado componentes para el uso sin conexión a internet. La aplicación y la página de inicio no incorporan archivos de servidores de otros proveedores. El responsable del tratamiento no conserva por sí mismo los datos mencionados y no recibe de GitHub ningún registro de accesos.',
      '**Fines:** entrega y actualización de la aplicación y de la página de inicio, uso de la aplicación sin conexión a internet, seguridad del funcionamiento.',
      '**Base jurídica:** art. 6, apdo. 1, letra f), del RGPD. El interés legítimo del responsable del tratamiento consiste en poner a disposición la aplicación y la página de inicio de forma segura y fiable. Sin el tratamiento de la dirección IP, ello no es técnicamente posible.',
      '**Destinatarios:** GitHub B.V., Prins Bernhardplein 200, 1097 JB Amsterdam, Países Bajos, y GitHub, Inc., 88 Colin P. Kelly Jr. St., San Francisco, CA 94107, EE. UU.; según GitHub, también empresas vinculadas, entre ellas Microsoft, y proveedores de servicios de GitHub. Los detalles del tratamiento por parte de GitHub figuran en su declaración de privacidad.',
      '**Transferencia a terceros países:** según sus propias indicaciones, GitHub trata datos personales también en EE. UU. y en otros países. Para EE. UU. existe una decisión de adecuación de la Comisión Europea a favor de las empresas certificadas conforme al Marco de Privacidad de Datos UE-EE. UU. (art. 45 del RGPD, Decisión de Ejecución (UE) 2023/1795); GitHub está certificada conforme a él. Para las transferencias a países sin decisión de adecuación, GitHub indica que utiliza por regla general las cláusulas contractuales tipo de la Comisión Europea (art. 46, apdo. 2, letra c), del RGPD, Decisión de Ejecución (UE) 2021/914). El texto de las cláusulas está enlazado más abajo.',
      '**Plazo de conservación:** GitHub no indica un plazo fijo. Según GitHub, la duración depende de la finalidad de la recogida y de las obligaciones legales.',
      '**Comunicación de los datos:** no es un requisito legal ni contractual, ni un requisito necesario para suscribir un contrato. Sin embargo, sin la transmisión de la dirección IP no es posible acceder a la aplicación ni a la página de inicio.',
    ],
  },
  hostPolicy: 'Declaración de privacidad de GitHub (en inglés)',
  clauses: 'Cláusulas contractuales tipo, Decisión de Ejecución (UE) 2021/914',
  device: {
    title: '4. Almacenamiento en su dispositivo',
    text: [
      'La aplicación almacena la siguiente información en los espacios que su navegador prevé para ello (IndexedDB, Local Storage, Session Storage, Cache Storage). La aplicación y la página de inicio no instalan cookies.',
      '**Registros:** sesiones con los datos que usted introduce, como fecha, lugar, condiciones, impactos, velocidades y notas, sus propios blancos, armas, munición, incluidos los datos de recarga que introduzca, y disciplinas y las fotos de sus agrupaciones. La finalidad es llevar sus registros.',
      '**Ajustes:** idioma, unidades, visualización y favoritos elegidos, avisos ya leídos o cerrados, el momento del último guardado y, hasta que se cierra la pestaña, las posiciones de desplazamiento de las vistas abiertas. La finalidad es ofrecer la aplicación en el estado elegido por usted.',
      '**Archivos de programa:** los archivos de la aplicación, incluida la búsqueda de impactos. La finalidad es el uso de la aplicación sin conexión a internet.',
      '**Acceso a información del navegador:** la aplicación consulta información de su navegador, como el idioma preferido, el tipo de navegador, la existencia de una cámara y el tipo de conexión a internet. La finalidad es adaptar la aplicación a su dispositivo. La aplicación no almacena ni transmite esta información; lo que el propio navegador envía al solicitar archivos se describe en la sección 3.',
      '**Base jurídica:** el almacenamiento y el acceso se rigen por el § 25 de la ley alemana de protección de datos en las telecomunicaciones y los servicios digitales (TDDDG). El consentimiento previsto en el § 25, apdo. 1, TDDDG no es necesario. Shotbook se ofrece como una aplicación que lleva sus registros en el dispositivo y que puede utilizarse, incluida la búsqueda de impactos, sin conexión a internet; el almacenamiento y el acceso sirven únicamente para prestar este servicio, que usted ha solicitado expresamente, y son estrictamente necesarios para ello (§ 25, apdo. 2, n.º 2, TDDDG). La información no se utiliza para otros fines, en particular para reconocer a los usuarios, medir la audiencia o hacer publicidad. En la medida en que el almacenamiento y el acceso constituyan también un tratamiento de datos personales por el responsable del tratamiento, la base jurídica es el art. 6, apdo. 1, letra f), del RGPD; el interés legítimo consiste en prestar este servicio.',
      '**Destinatarios:** ninguno. La aplicación no transmite la información almacenada ni al responsable del tratamiento, ni a GitHub, ni a otros terceros. El responsable del tratamiento no tiene acceso a ella y, por tanto, no puede consultarla, rectificarla, suprimirla ni restaurarla. Que su navegador o su sistema operativo la incluyan en una copia de seguridad o en una sincronización depende de los ajustes de estos.',
      '**Plazo de conservación:** la información permanece almacenada hasta que usted la elimine. Puede eliminar en la aplicación las sesiones, sus propios blancos, armas, munición y disciplinas y las fotos; un blanco, un arma, una munición o una disciplina que haya eliminado dejan de ofrecerse, pero sus datos permanecen almacenados para las agrupaciones ya registradas. Toda la información se elimina con los datos de sitios web en su navegador. La aplicación elimina los archivos de programa de versiones anteriores después de una actualización. Si una actualización modifica el formato de los datos almacenados, la aplicación conserva además en este dispositivo la copia anterior de sus registros, para que no se pierdan tras una actualización defectuosa. Dicha copia puede contener también entradas que usted haya eliminado entretanto. Se elimina la primera vez que la aplicación guarda una vez transcurridos 30 días, o antes si falta espacio de almacenamiento. Algunos navegadores eliminan la información por sí mismos tras un largo período sin uso.',
      '**Comunicación de los datos:** es voluntaria. Sin el almacenamiento, sus registros y ajustes no están disponibles en un acceso posterior.',
    ],
  },
  photos: {
    title: '5. Cámara, sensor de movimiento, fotos y archivos',
    text: [
      '**Cámara:** la aplicación solo accede a la cámara si usted abre la toma de fotos en la aplicación y el acceso está permitido en el navegador. No se graba sonido.',
      '**Sensor de movimiento:** mientras la cámara está abierta en la aplicación, esta analiza la inclinación del dispositivo para mostrar indicaciones sobre cómo sujetarlo. Los valores no se almacenan.',
      '**Fotos:** la aplicación analiza en su dispositivo las fotos tomadas o elegidas para reconocer el blanco y los impactos. De los datos de la toma (Exif) de una foto solo utiliza el momento de la toma y la orientación de la imagen. La imagen almacenada para una agrupación no contiene datos de ubicación ni de la cámara. Una foto que usted pasa a Shotbook desde otra aplicación se guarda provisionalmente en el dispositivo hasta que se incorpora; si no se incorpora, se elimina en un inicio posterior de la aplicación.',
      '**Archivos e imágenes de resultados:** la aplicación trata en su dispositivo los archivos que usted abre. Si guarda un archivo o comparte un resultado como imagen, usted determina el lugar de almacenamiento o el destinatario.',
      '**Finalidad, base jurídica, destinatarios y plazo de conservación:** la finalidad es ejecutar la función elegida por usted. Por lo demás, se aplica la sección 4. El uso de estas funciones es voluntario; los impactos también pueden introducirse sin cámara y sin foto.',
    ],
  },
  contact: {
    title: '6. Contacto',
    text: [
      '**Datos tratados:** si se pone en contacto por correo electrónico o por otro medio indicado en el aviso legal, el responsable del tratamiento trata sus datos de contacto, así como el contenido y el momento de su mensaje.',
      '**Fin:** tramitación de su solicitud y respuesta a esta, así como, en caso necesario, formulación, ejercicio o defensa de reclamaciones.',
      '**Base jurídica:** art. 6, apdo. 1, letra f), del RGPD. El interés legítimo del responsable del tratamiento consiste en tramitar las solicitudes que se le dirigen y en formular, ejercer o defender reclamaciones. Si ejerce derechos previstos en el RGPD, la base jurídica es el art. 6, apdo. 1, letra c), del RGPD en relación con el art. 12 del RGPD.',
      '**Destinatarios:** los proveedores de correo electrónico utilizados por el responsable del tratamiento, Proton AG (Proton Mail), Route de la Galaise 32, 1228 Plan-les-Ouates, Ginebra, Suiza, y Hetzner Online GmbH, Industriestr. 25, 91710 Gunzenhausen, Alemania.',
      '**Transferencia a terceros países:** la transferencia a Proton AG en Suiza se basa en la decisión de adecuación de la Comisión Europea relativa a Suiza (art. 45 del RGPD, Decisión 2000/518/CE). Según Proton, los servidores de Proton Mail se encuentran exclusivamente en Suiza, Alemania y Noruega. Según sus propias indicaciones, Hetzner trata los datos dentro de la Unión Europea.',
      '**Plazo de conservación:** los datos se suprimen en cuanto su solicitud se haya tramitado definitivamente, salvo que una disposición legal exija su conservación o que los datos sean necesarios para la formulación, el ejercicio o la defensa de reclamaciones.',
      '**Comunicación de los datos:** no es un requisito legal ni contractual, ni un requisito necesario para suscribir un contrato. Sin embargo, sin datos de contacto no es posible responder a su solicitud.',
    ],
  },
  links: {
    title: '7. Enlaces a otros proveedores y presencias propias',
    text: [
      'La aplicación y la página de inicio contienen enlaces a páginas de otros proveedores, por ejemplo GitHub, Discord, YouTube y federaciones de tiro deportivo. Solo cuando usted abre un enlace, su navegador establece una conexión con el proveedor correspondiente y le transmite, en particular, su dirección IP. El tratamiento por parte de esos proveedores se rige por sus propias disposiciones de protección de datos.',
      '**Presencias propias:** RangeFoundry mantiene presencias en GitHub (direcciones en la sección 3), Discord (Discord Netherlands BV, Schiphol Boulevard 195, 1118 BG Schiphol, Países Bajos) y YouTube (Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irlanda). Si usted participa en ellas o se dirige a través de ellas al responsable del tratamiento, este trata su nombre de usuario, los datos públicos de su perfil y el contenido y el momento de sus contribuciones y mensajes. Los fines son la tramitación de su solicitud, el desarrollo del software y la moderación; la base jurídica es el art. 6, apdo. 1, letra f), del RGPD, y el interés legítimo consiste en estos fines. Las contribuciones públicas, por ejemplo los avisos de errores en GitHub, puede consultarlas cualquiera, y las del servidor de Discord, sus miembros. No obstante lo dispuesto en la sección 6, estas contribuciones permanecen almacenadas mientras sean necesarias para la trazabilidad del desarrollo o del intercambio; su derecho de supresión (art. 17 del RGPD) no se ve afectado. A los mensajes no públicos se les aplica el plazo de conservación de la sección 6, en la medida en que el responsable del tratamiento pueda suprimirlos en el proveedor.',
      '**Patrocinio a través de GitHub Sponsors:** si usted patrocina el proyecto, el responsable del tratamiento recibe de GitHub datos sobre su patrocinio, en particular nombre de usuario, importe y momento, así como, en la medida en que GitHub los comunique, nombre y dirección de correo electrónico. Los fines son la gestión y la acreditación del patrocinio. La base jurídica es el art. 6, apdo. 1, letra f), del RGPD, y el interés legítimo consiste en estos fines; en la medida en que existan obligaciones fiscales, la base jurídica es el art. 6, apdo. 1, letra c), del RGPD. Los datos se suprimen en cuanto dejan de ser necesarios para ello y han vencido los plazos legales de conservación.',
    ],
  },
  automated: {
    title: '8. Decisiones automatizadas',
    text: [
      'No se adoptan decisiones automatizadas, incluida la elaboración de perfiles, en el sentido del art. 22, apdos. 1 y 4, del RGPD.',
    ],
  },
  rights: {
    title: '9. Derechos de los interesados',
    text: [
      'En las condiciones previstas por la ley, usted tiene frente al responsable del tratamiento derecho de acceso a los datos personales que le conciernen (art. 15 del RGPD), de rectificación (art. 16 del RGPD), de supresión (art. 17 del RGPD) y a la limitación del tratamiento (art. 18 del RGPD). El derecho a la portabilidad de los datos (art. 20 del RGPD) solo existe en la medida en que el tratamiento esté basado en el consentimiento o en un contrato y se efectúe por medios automatizados.',
      'Para ejercerlos basta un mensaje a los datos de contacto indicados en la sección 2. El responsable del tratamiento no dispone de los datos registrados por GitHub; los derechos sobre esos datos también puede ejercerlos directamente ante GitHub.',
    ],
  },
  objection: {
    title: '10. Derecho de oposición',
    text: [
      '**Usted tiene derecho a oponerse en cualquier momento, por motivos relacionados con su situación particular, a que datos personales que le conciernan sean objeto de un tratamiento basado en el art. 6, apdo. 1, letra f), del RGPD (art. 21, apdo. 1, del RGPD).** El responsable del tratamiento dejará entonces de tratar los datos personales, salvo que acredite motivos legítimos imperiosos para el tratamiento que prevalezcan sobre sus intereses, derechos y libertades, o que el tratamiento sirva para la formulación, el ejercicio o la defensa de reclamaciones. La oposición puede dirigirse sin formalidades a los datos de contacto indicados en la sección 2.',
    ],
  },
  complaint: {
    title: '11. Derecho a presentar una reclamación ante una autoridad de control',
    text: [
      'Sin perjuicio de otros recursos, usted tiene derecho a presentar una reclamación ante una autoridad de control, en particular en el Estado miembro en el que tenga su residencia habitual, lugar de trabajo o lugar de la supuesta infracción, si considera que el tratamiento de datos personales que le conciernen infringe el RGPD (art. 77 del RGPD). La autoridad de control competente para el responsable del tratamiento es:',
    ],
  },
  changes: {
    title: '12. Modificación de la presente política',
    text: [
      'La presente política se adapta cuando lo exigen cambios en la aplicación, en los servicios utilizados o en la situación jurídica. Es aplicable la versión publicada en cada momento en esta página.',
    ],
  },
  version: 'Versión del {date}. La versión alemana es la vinculante.',
}
