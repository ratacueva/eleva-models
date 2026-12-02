import {link,prices,tg} from './ui.js';

const chapters=[
 ['acceso','Acceso y cuentas',[
  ['Quién puede participar','ELEVA es un directorio profesional de portafolios para personas mayores de 18 años. Al entrar confirmas tu mayoría de edad. Las cuentas de cliente permiten descubrir talento y las de creadora permiten preparar un portafolio.'],
  ['Seguridad de la cuenta','Usa un correo que controles y un nombre propio o artístico que puedas utilizar. Conserva en privado tus contraseñas, códigos y enlaces de ingreso. Si pierdes acceso o detectas una suplantación, contacta a administración indicando el perfil afectado.']]],
 ['publicacion','Publicación y autoría',[
  ['Derechos sobre el material','Publica únicamente fotos y videos propios o que tengas autorización para exhibir. Antes de subirlos, acuerda su uso con las personas retratadas, el equipo creativo y quien tenga los derechos. Conserva esas autorizaciones.'],
  ['Visibilidad del portafolio','Las fotos publicadas, el nombre artístico, la ciudad, la especialidad y los datos de contacto que añadas al perfil pueden ser visibles para visitantes. Revisa la vista previa antes de activar tu anuncio. Los borradores se gestionan desde tu panel privado.'],
  ['Uso de imágenes de otras personas','Un favorito, un guardado o un repost dentro de ELEVA no otorga permiso para descargar una obra y usarla en publicidad, en otro perfil o fuera de la plataforma. Solicita autorización específica al titular.']]],
 ['comunidad','Reglas de comunidad',[
  ['Respeto y consentimiento','Trata a modelos, clientes y equipo con respeto. Se prohíben el acoso, las amenazas, la discriminación, la extorsión, el hostigamiento sexual y los intentos de eludir un bloqueo. Respeta una negativa o el fin de una conversación.'],
  ['Contenido y seguridad','Se prohíben la explotación sexual, el material sexual que involucre menores, las imágenes íntimas sin consentimiento, la suplantación y las ofertas fraudulentas. Reporta esos contenidos desde el perfil y evita redistribuirlos.'],
  ['Privacidad de terceros','Evita publicar domicilios, documentos de identidad, teléfonos, ubicaciones privadas o conversaciones ajenas. La información compartida para evaluar una colaboración debe usarse únicamente para ese fin.'],
  ['Integridad del directorio','No utilices cuentas falsas, spam, reseñas inventadas ni acuerdos de intercambio de reacciones para inflar estadísticas. Presenta de forma veraz la autoría, experiencia y disponibilidad que anuncias.']]],
 ['interacciones','Comentarios, historias y transmisiones',[
  ['Comentarios en fotografías','Cada cuenta activa puede publicar un comentario por foto de hasta 200 caracteres. Evita números, incluso escritos con letras, datos personales y formas de contacto encubiertas. Usa el botón Contactar del perfil para una propuesta profesional.'],
  ['Revisión de comentarios','El servidor comprueba el texto y utiliza un servicio de IA de OpenAI para evaluar posibles números ocultos o datos personales antes de publicarlo. Si la revisión falla, el texto queda sin publicar. Si crees que hubo un error, comunícalo al equipo con el enlace a la publicación.'],
  ['Historias y sala de muestra','Las historias publicadas expiran según el plan. Las historias de ejemplo se identifican como muestras. La sala de demostración permite ensayar mensajes y emojis en ese navegador. El chat es local y la cámara permanece apagada.']]],
 ['membresias','Membresías, pagos y contacto',[
  ['Qué incluye el plan','Los planes son semanales y se expresan en soles. Consulta el precio, cupo de fotos, duración de las historias y extras antes de solicitar la activación. La insignia de color corresponde al plan del perfil. La revisión de identidad tiene un proceso separado.'],
  ['Activación y renovación','La administración coordina el pago, registra la referencia y activa manualmente el plan. Comprueba con administración la fecha de inicio y de vencimiento de cada renovación. Consulta en tu panel el vencimiento en hora peruana. Al vencer, el anuncio deja de mostrarse hasta cumplir nuevamente las condiciones de publicación.'],
  ['Consultas sobre cobros','Para consultar un cargo, solicitar una corrección o plantear una devolución, facilita al canal de administración la fecha, el plan y la referencia del pago. Evita enviar datos completos de tarjeta o claves.'],
  ['Propuestas profesionales','Antes de confirmar una sesión, acuerda por escrito con la contraparte el trabajo, lugar, fecha, presupuesto, movilidad y usos de imagen. Un perfil destacado o una membresía no garantizan contrataciones. Un clic en Contactar registra interés, no un acuerdo.']]],
 ['moderacion','Denuncias, bloqueos y apelaciones',[
  ['Cómo reportar','Abre el portafolio, pulsa Denunciar perfil, elige el motivo y añade una descripción breve. Identifica el contenido que debe revisarse. El equipo puede agrupar varias denuncias sobre un mismo perfil y examinar cada una en contexto.'],
  ['Medidas de moderación','Según el caso, administración puede descartar la denuncia, advertir, retirar el contenido, suspender temporalmente o bloquear una cuenta. El motivo y la acción administrativa quedan en el historial de moderación. Evita denuncias deliberadamente falsas.'],
  ['Bloquear o solicitar revisión','Puedes bloquear interacciones con otra cuenta y administrar tus bloqueos desde Privacidad. Ante una sanción, entra en Mi panel para leer el motivo y solicitar revisión cuando esté disponible. Explica qué información debe considerar el equipo.']]],
 ['datos','Datos, preferencias y ayuda',[
  ['Qué información usa ELEVA','Supabase gestiona las cuentas, el almacenamiento del portafolio y las interacciones persistentes. ELEVA utiliza esos datos para prestar el servicio, gestionar membresías, mostrar estadísticas y atender reportes. La administración puede consultar los datos necesarios para revisar un caso.'],
  ['Datos en tu dispositivo','El navegador recuerda preferencias como el tema, el recorrido inicial y las historias vistas. En un equipo compartido, cierra sesión al terminar. Borrar datos del navegador puede restablecer esas preferencias.'],
  ['Tus solicitudes','Para consultar, corregir o solicitar la cancelación de tus datos, u oponerte a su tratamiento, escribe al canal de administración con el perfil y el alcance de tu solicitud. El equipo puede pedir información para verificar tu identidad por un canal privado. Consulta también la orientación oficial de la ANPD sobre derechos ARCO.']]]
];

export function community(topic){
 const selected=chapters.find(c=>c[0]===topic)||chapters[0];
 const [id,title,items]=selected;
 return `<section class="section reading"><h1>Términos y <em>comunidad</em></h1><div class="private-layout"><nav class="panel-nav" aria-label="Índice de condiciones">${chapters.map(([k,label])=>`<a href="#normas/${k}" ${k===id?'aria-current="page"':''}>${label}</a>`).join('')}</nav><article class="reading-body"><h2>${title}</h2>${items.map(([h,text])=>`<section><h3>${h}</h3><p>${text}</p></section>`).join('')}${id==='datos'?'<a class="model-web" href="https://www.gob.pe/9270-que-son-los-derechos-arco" target="_blank" rel="noopener">Derechos ARCO · ANPD ↗</a>':''}${id==='membresias'?link('Consultar planes','planes'):''}</article></div></section>`;
}
export function support(page){
 if(page==='planes')return `<section class="section"><h1>Planes <em>semanales</em></h1>${prices()}${link('Condiciones de membresía','normas/membresias','model-web')}</section>`;
 return `<section class="section reading"><h1>Centro de <em>ayuda</em></h1><div class="help-grid"><article class="box"><h3>Publicar un perfil</h3><p>Crea tu cuenta de modelo, añade una foto, solicita la revisión de identidad y coordina tu membresía. Tu primera publicación requiere una cuenta activa, una membresía vigente, la identidad aprobada y al menos una foto de galería. Consulta el estado en Mi panel → Resumen. Desde allí también puedes activar o pausar el anuncio.</p>${link('Ver planes','planes')}</article><article class="box"><h3>Explorar y contactar</h3><p>Elige un retrato para abrir el portafolio. Puedes consultar la disponibilidad, seguir a la modelo o usar su contacto profesional.</p>${link('Explorar modelos','directorio')}</article><article class="box"><h3>Hablar con administración</h3><p>Para una revisión de identidad, pagos o ayuda con tu cuenta, contacta con @sktr_wyst por Telegram.</p>${tg()}</article><article class="box"><h3>Denunciar un perfil</h3><p>Usa la opción del portafolio para que el reporte quede asociado al perfil correcto.</p>${link('Ver reglas de moderación','normas/moderacion')}</article></div></section>`;
}

export function termsDetails(){
 return chapters.map(([,title,items])=>`<details class="legal-details"><summary>${title}</summary>${items.map(([h,text])=>`<p><strong>${h}.</strong> ${text}</p>`).join('')}</details>`).join('');
}
