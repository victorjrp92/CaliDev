import type { Permiso } from "./permisos";

/**
 * La lista de endpoints de /api/crm/v1 (spec §7): la devuelve `GET /api/crm/v1`
 * y la imprime `calidev api`, para que un agente no tenga que adivinar rutas.
 * `endpoints.test.ts` comprueba que cada entrada tiene su route.ts y que cada
 * route.ts exporta los métodos que aquí se declaran: la lista no puede mentir.
 *
 * `permiso`: "publico" no pide sesión; "sesion" pide estar autenticado sin un
 * permiso concreto.
 */
export type Endpoint = {
  metodo: "GET" | "POST" | "PATCH" | "DELETE";
  ruta: string;
  permiso: Permiso | "publico" | "sesion";
  hace: string;
  cuerpo?: string;
};

export const ENDPOINTS: Endpoint[] = [
  { metodo: "GET", ruta: "/api/crm/v1", permiso: "sesion", hace: "Esta lista" },
  { metodo: "POST", ruta: "/api/crm/v1/sesion", permiso: "publico", hace: "Entrar con correo y contraseña (pone la cookie)", cuerpo: "{correo, contrasena}" },
  { metodo: "DELETE", ruta: "/api/crm/v1/sesion", permiso: "publico", hace: "Salir (borra la cookie)" },
  { metodo: "POST", ruta: "/api/crm/v1/invitacion", permiso: "publico", hace: "Aceptar una invitación eligiendo contraseña", cuerpo: "{token, contrasena}" },
  { metodo: "GET", ruta: "/api/crm/v1/yo", permiso: "sesion", hace: "Quién soy, por dónde entré y qué permisos tengo" },
  { metodo: "GET", ruta: "/api/crm/v1/hoy", permiso: "sesion", hace: "Citas del día, tareas, tareas quietas, cierre de metas del mes pasado, oportunidades vencidas, aprobaciones, embudo y, con finanzas:leer, MRR, meta, mora y cobros que vencen (?dia=AAAA-MM-DD)" },

  { metodo: "GET", ruta: "/api/crm/v1/personas", permiso: "contactos:leer", hace: "Buscar personas (?q=texto&limite=)" },
  { metodo: "POST", ruta: "/api/crm/v1/personas", permiso: "contactos:escribir", hace: "Crear persona", cuerpo: "{nombre, correo?, whatsapp?, usuario_ig?, empresa?, origen?, notas?}" },
  { metodo: "GET", ruta: "/api/crm/v1/personas/[id]", permiso: "contactos:leer", hace: "Persona con línea de tiempo, oportunidades y notas" },
  { metodo: "POST", ruta: "/api/crm/v1/personas/[id]/baja", permiso: "contactos:escribir", hace: "Marcar la baja de una persona (comercial, servicio o whatsapp); con quitar: true la quita (solo el dueño, con motivo)", cuerpo: "{tipo: comercial|servicio|whatsapp, motivo?, quitar?: true}" },
  { metodo: "GET", ruta: "/api/crm/v1/mensajes", permiso: "contactos:leer", hace: "Correos con una persona, una oportunidad o un hilo, en orden (?persona_id=&oportunidad_id=&hilo=)" },
  { metodo: "POST", ruta: "/api/crm/v1/mensajes", permiso: "mensajes:enviar", hace: "Correo 1:1 a una persona desde el remitente de quien escribe; la respuesta vuelve al hilo. {nombre}, {empresa} y {vendedor} se rellenan. Con baja, 409", cuerpo: "{persona_id, asunto, cuerpo, oportunidad_id?, plantilla_id?, hilo?, categoria?: comercial|servicio}" },
  { metodo: "GET", ruta: "/api/crm/v1/conversaciones", permiso: "contactos:leer", hace: "Bandeja: WhatsApp, Instagram y correo en una lista, primero las que esperan. Sin ventas:asignar, solo las propias y las de nadie (?canal=whatsapp|instagram|correo&persona_id=&esperan=1)" },
  { metodo: "GET", ruta: "/api/crm/v1/conversaciones/[id]", permiso: "contactos:leer", hace: "Una conversación con sus mensajes y si se le puede escribir ahora" },
  { metodo: "PATCH", ruta: "/api/crm/v1/conversaciones/[id]", permiso: "mensajes:enviar", hace: "asignar (a mí si es de nadie; a otros con ventas:asignar; null la suelta), pausar o devolver al agente, o cerrar la espera sin responder", cuerpo: "{accion: asignar|pausar|devolver|cerrar, responsable_id?}" },
  { metodo: "POST", ruta: "/api/crm/v1/conversaciones/[id]/mensajes", permiso: "mensajes:enviar", hace: "Responder por el mismo canal. Fuera de la ventana de 24 h de WhatsApp e Instagram, o con baja, 409. El agente deja de contestar ahí", cuerpo: "{texto}" },
  { metodo: "GET", ruta: "/api/crm/v1/canales", permiso: "contactos:leer", hace: "Si WhatsApp está conectado y si contesta el agente en cada canal" },
  { metodo: "PATCH", ruta: "/api/crm/v1/canales", permiso: "flujos:editar", hace: "Encender o apagar el agente de un canal entero (en Instagram apaga también los comentarios)", cuerpo: "{canal: whatsapp|instagram, activo}" },
  { metodo: "GET", ruta: "/api/crm/v1/plantillas", permiso: "contactos:leer", hace: "Plantillas de correo por etapa (?canal=correo&todas=1 incluye las inactivas)" },
  { metodo: "POST", ruta: "/api/crm/v1/plantillas", permiso: "plantillas:editar", hace: "Nueva plantilla de correo", cuerpo: "{nombre, asunto, cuerpo, etapa?, categoria?: comercial|servicio}" },
  { metodo: "PATCH", ruta: "/api/crm/v1/plantillas/[id]", permiso: "plantillas:editar", hace: "Editar o desactivar una plantilla", cuerpo: "{nombre?, asunto?, cuerpo?, etapa?, categoria?, activa?}" },
  { metodo: "PATCH", ruta: "/api/crm/v1/personas/[id]", permiso: "contactos:escribir", hace: "Editar persona", cuerpo: "{nombre?, correo?, whatsapp?, usuario_ig?, empresa?, notas?}" },
  { metodo: "POST", ruta: "/api/crm/v1/personas/[id]/novedades", permiso: "contactos:escribir", hace: "Marcar o quitar «quiere recibir novedades y artículos» (sin esto el agente del blog no le escribe)", cuerpo: "{acepta: true|false}" },

  { metodo: "GET", ruta: "/api/crm/v1/prospectos", permiso: "ventas:leer", hace: "Empresas que encontró el agente de prospección (?estado=llamar|listo|contactado|respondio|descartado, ?producto=). Un vendedor solo ve las suyas" },
  { metodo: "POST", ruta: "/api/crm/v1/prospectos/[id]/llamada", permiso: "ventas:escribir", hace: "Qué pasó al llamar. «interesado» crea el contacto y la oportunidad; «no_sirve» exige motivo", cuerpo: "{resultado: no_contesta|interesado|no_sirve, motivo?, nota?}" },
  { metodo: "POST", ruta: "/api/crm/v1/prospectos/buscar", permiso: "ventas:escribir", hace: "Correr ahora el agente de prospección (hasta un minuto). Deja empresas calificadas y correos escritos; no envía ninguno" },
  { metodo: "PATCH", ruta: "/api/crm/v1/prospectos/[id]", permiso: "ventas:escribir", hace: "Corregir el correo de un prospecto antes de enviarlo", cuerpo: "{asunto, cuerpo}" },
  { metodo: "POST", ruta: "/api/crm/v1/prospectos/[id]/aprobar", permiso: "aprobaciones:decidir", hace: "Dejar que el sistema envíe este correo (los primeros 30). Editarlo después quita la aprobación" },
  { metodo: "POST", ruta: "/api/crm/v1/prospectos/correo", permiso: "aprobaciones:decidir", hace: "Detener o reanudar el correo automático a prospectos", cuerpo: "{pausar: true|false}" },
  { metodo: "POST", ruta: "/api/crm/v1/prospectos/[id]/enviado", permiso: "ventas:escribir", hace: "Marcar que una persona ya envió el correo desde su buzón (el primero, o el segundo a los 5 días)" },
  { metodo: "POST", ruta: "/api/crm/v1/prospectos/[id]/respondio", permiso: "ventas:escribir", hace: "Contestó: crea el contacto y la oportunidad con su próximo paso" },
  { metodo: "POST", ruta: "/api/crm/v1/prospectos/[id]/descartar", permiso: "ventas:escribir", hace: "Descartar un prospecto; no vuelve a salir en las búsquedas", cuerpo: "{motivo?}" },
  { metodo: "GET", ruta: "/api/crm/v1/busquedas", permiso: "ventas:leer", hace: "Qué busca el agente de prospección, dónde, cuánto ha costado y cuántos respondieron" },
  { metodo: "POST", ruta: "/api/crm/v1/busquedas", permiso: "ventas:escribir", hace: "Agregar una búsqueda", cuerpo: "{producto: servinomic|seiricon|seirilegal|seirihost, que, ciudad}" },
  { metodo: "PATCH", ruta: "/api/crm/v1/busquedas/[id]", permiso: "ventas:escribir", hace: "Encender o apagar una búsqueda", cuerpo: "{activa: true|false}" },

  { metodo: "GET", ruta: "/api/crm/v1/articulos", permiso: "ventas:leer", hace: "Artículos del blog que escribió el agente redactor (?estado=borrador|publicado|tema|descartado)" },
  { metodo: "POST", ruta: "/api/crm/v1/articulos/escribir", permiso: "ventas:escribir", hace: "Correr ahora el agente redactor (uno a tres minutos). Deja un borrador; no publica nada" },
  { metodo: "GET", ruta: "/api/crm/v1/articulos/[id]", permiso: "ventas:leer", hace: "Un artículo con su texto completo" },
  { metodo: "PATCH", ruta: "/api/crm/v1/articulos/[id]", permiso: "ventas:escribir", hace: "Corregir un borrador (lo publicado se retira primero)", cuerpo: "{titulo, descripcion, cuerpo}" },
  { metodo: "POST", ruta: "/api/crm/v1/articulos/[id]/publicar", permiso: "flujos:aprobar", hace: "Publicar un borrador en calidev.dev/es/blog. Solo personas" },
  { metodo: "POST", ruta: "/api/crm/v1/articulos/[id]/retirar", permiso: "flujos:aprobar", hace: "Quitar un artículo de la web y dejarlo en borrador. Solo personas" },
  { metodo: "POST", ruta: "/api/crm/v1/articulos/[id]/descartar", permiso: "ventas:escribir", hace: "Descartar un tema o un borrador; el agente no lo vuelve a proponer" },

  { metodo: "GET", ruta: "/api/crm/v1/flujos", permiso: "contactos:leer", hace: "Los flujos de los agentes (seguimiento, adopcion, novedades, blog): texto, días, versión, si la actual está aprobada y cuántos salieron en 7 días" },
  { metodo: "PATCH", ruta: "/api/crm/v1/flujos/[tipo]", permiso: "flujos:editar", hace: "Editar un flujo. Cambiar asunto, cuerpo o días sube la versión y lo deja sin aprobar; activo lo enciende o apaga", cuerpo: "{asunto?, cuerpo?, dias?, activo?}" },
  { metodo: "POST", ruta: "/api/crm/v1/flujos/[tipo]/aprobar", permiso: "flujos:aprobar", hace: "Aprobar la versión leída de un flujo (solo el dueño): desde ahí el agente envía solo. Si cambió, 409", cuerpo: "{version}" },
  { metodo: "GET", ruta: "/api/crm/v1/novedades", permiso: "contactos:leer", hace: "Novedades de producto con su estado y a cuántos salieron" },
  { metodo: "POST", ruta: "/api/crm/v1/novedades", permiso: "novedades:escribir", hace: "Escribir una novedad (queda en borrador hasta que el dueño la apruebe)", cuerpo: "{titulo, cuerpo, producto_id?}" },
  { metodo: "POST", ruta: "/api/crm/v1/novedades/[id]/aprobar", permiso: "flujos:aprobar", hace: "Aprobar una novedad (solo el dueño): el agente la manda a los clientes del producto" },
  { metodo: "POST", ruta: "/api/crm/v1/novedades/[id]/descartar", permiso: "novedades:escribir", hace: "Descartar una novedad; si estaba aprobada, lo que no haya salido ya no sale" },
  { metodo: "GET", ruta: "/api/crm/v1/borradores", permiso: "ventas:leer", hace: "Borradores pendientes del agente de seguimiento (?mias=1: de mis oportunidades o de nadie)" },
  { metodo: "POST", ruta: "/api/crm/v1/borradores/[id]/enviar", permiso: "mensajes:enviar", hace: "Enviar un borrador con el remitente de quien hace clic (se puede retocar)", cuerpo: "{asunto?, cuerpo?}" },
  { metodo: "POST", ruta: "/api/crm/v1/borradores/[id]/descartar", permiso: "ventas:escribir", hace: "Descartar un borrador" },

  { metodo: "GET", ruta: "/api/crm/v1/oportunidades", permiso: "ventas:leer", hace: "Pipeline (?etapa=&abiertas=1&persona_id=&vencidas=1)" },
  { metodo: "POST", ruta: "/api/crm/v1/oportunidades", permiso: "ventas:escribir", hace: "Crear oportunidad (próximo paso con fecha obligatorio si queda abierta)", cuerpo: "{titulo, producto?, persona_id?, etapa?, proximo_paso, proximo_paso_at, valor_arranque?, valor_mensual?, moneda?}" },
  { metodo: "GET", ruta: "/api/crm/v1/oportunidades/[id]", permiso: "ventas:leer", hace: "Oportunidad con historial de etapas y notas" },
  { metodo: "PATCH", ruta: "/api/crm/v1/oportunidades/[id]", permiso: "ventas:escribir", hace: "Editar datos o fijar el próximo paso", cuerpo: "{titulo?, valor_arranque?, valor_mensual?, moneda?, responsable_id?, proximo_paso?, proximo_paso_at?}" },
  { metodo: "POST", ruta: "/api/crm/v1/oportunidades/[id]/etapa", permiso: "ventas:escribir", hace: "Mover de etapa (ganado exige oportunidad:ganar)", cuerpo: "{a, proximo_paso?, proximo_paso_at?, motivo_perdida?}" },
  { metodo: "POST", ruta: "/api/crm/v1/oportunidades/[id]/descuento", permiso: "descuento:aplicar", hace: "Cotizar con el precio de lista del arranque menos un descuento (tope 20 %, promo incluida; por encima va a Aprobaciones y responde 202). pct 0 = precio de lista", cuerpo: "{pct, motivo: cliente_grande|permanencia|contado|referido|otro, detalle?}" },

  { metodo: "GET", ruta: "/api/crm/v1/tareas", permiso: "tareas:leer", hace: "Tareas (?mia=1&area=&estado=abierta)" },
  { metodo: "POST", ruta: "/api/crm/v1/tareas", permiso: "tareas:escribir", hace: "Crear tarea", cuerpo: "{titulo, detalle?, area?, etapa?, entidad?, entidad_id?, asignada_a?, vence_at?, meta_id?}" },
  { metodo: "PATCH", ruta: "/api/crm/v1/tareas/[id]", permiso: "tareas:escribir", hace: "Tomar, cerrar, mover de etapa o editar una tarea, o posponer 3 días el aviso de que está quieta", cuerpo: "{accion: tomar|hecha|cancelada|mover|editar|posponer, etapa? (mover), titulo?, detalle?, asignada_a?, vence_at?, meta_id? (editar)}" },
  { metodo: "GET", ruta: "/api/crm/v1/metas", permiso: "tareas:leer", hace: "Metas del mes con su avance, ritmo, tareas y plan sugerido (?mes=AAAA-MM)" },
  { metodo: "POST", ruta: "/api/crm/v1/metas", permiso: "metas:escribir", hace: "Crear una meta", cuerpo: "{mes, proceso, nombre, medida, objetivo, unidad?, actual?, responsable_id?, recordar_cada?: 0|1|3|7, repetir?: meses siguientes, 0 a 11}" },
  { metodo: "GET", ruta: "/api/crm/v1/metas/reporte", permiso: "tareas:leer", hace: "Cumplimiento mes a mes: qué se logró y qué faltó (?desde=AAAA-MM&hasta=AAAA-MM&formato=csv)" },
  { metodo: "PATCH", ruta: "/api/crm/v1/metas/[id]", permiso: "metas:escribir", hace: "Editar una meta o su avance manual", cuerpo: "{proceso?, nombre?, medida?, objetivo?, unidad?, actual?, responsable_id?, recordar_cada?}" },
  { metodo: "DELETE", ruta: "/api/crm/v1/metas/[id]", permiso: "metas:escribir", hace: "Quitar una meta; sus tareas abiertas quedan sin meta" },
  { metodo: "POST", ruta: "/api/crm/v1/metas/[id]/plan", permiso: "tareas:escribir", hace: "Crear las tareas del plan de una meta", cuerpo: "{pasos: [{titulo, vence: AAAA-MM-DD}]}" },
  { metodo: "POST", ruta: "/api/crm/v1/metas/[id]/pasar", permiso: "metas:escribir", hace: "Pasar sus tareas abiertas a la misma meta del mes siguiente (la crea si falta)" },
  { metodo: "POST", ruta: "/api/crm/v1/metas/copiar", permiso: "metas:escribir", hace: "Llenar un mes con las metas de otro o con las de ejemplo", cuerpo: "{mes, desde: AAAA-MM|ejemplo}" },
  { metodo: "GET", ruta: "/api/crm/v1/procesos", permiso: "tareas:leer", hace: "Mapa de procesos: cuánto hay en cada etapa, qué está en marcha y qué se atrasó (?mia=1)" },

  { metodo: "GET", ruta: "/api/crm/v1/notas", permiso: "notas:leer", hace: "Notas de una entidad (?entidad=persona&id=7)" },
  { metodo: "POST", ruta: "/api/crm/v1/notas", permiso: "notas:escribir", hace: "Agregar nota o brief", cuerpo: "{entidad, entidad_id, tipo?: nota|brief|resumen_llamada, cuerpo}" },
  { metodo: "POST", ruta: "/api/crm/v1/agentes/resumen", permiso: "notas:escribir", hace: "Notas crudas de una llamada → nota resumen_llamada; la etapa y el próximo paso propuestos esperan en Aprobaciones", cuerpo: "{oportunidad_id? | cita_id?, notas}" },

  { metodo: "GET", ruta: "/api/crm/v1/contratos", permiso: "contratos:leer", hace: "Contratos con sus firmantes (?estado=esperando|firmado&oportunidad_id=&persona_id=)" },
  { metodo: "POST", ruta: "/api/crm/v1/contratos", permiso: "contratos:escribir", hace: "Crear contrato con la plantilla de ServiNomic o con texto propio", cuerpo: "{plantilla?: servinomic|libre, datos?, titulo?, html?, firmantes?, oportunidad_id?, persona_id?, empresa_id?}" },
  { metodo: "GET", ruta: "/api/crm/v1/contratos/borrador", permiso: "contratos:leer", hace: "Datos de la plantilla ya llenos desde una oportunidad (?oportunidad_id=). No crea nada" },
  { metodo: "GET", ruta: "/api/crm/v1/contratos/[id]", permiso: "contratos:leer", hace: "Contrato con firmantes y envíos (el enlace de firma solo con contrato:enviar)" },
  { metodo: "DELETE", ruta: "/api/crm/v1/contratos/[id]", permiso: "contratos:escribir", hace: "Borrar un contrato que nadie ha firmado" },
  { metodo: "POST", ruta: "/api/crm/v1/contratos/[id]/enviar", permiso: "contratos:leer", hace: "Mandar o reenviar el enlace de firma: 200 si sale ya; 202 {aprobacion} si lo pide un agente", cuerpo: "{firmante_id?, correo?}" },

  { metodo: "GET", ruta: "/api/crm/v1/citas", permiso: "agenda:leer", hace: "Citas de un día (?dia=) o de la semana (?semana=1), y las invitaciones sin hora" },

  { metodo: "GET", ruta: "/api/crm/v1/productos", permiso: "finanzas:leer", hace: "Catálogo con precios vigentes (?todos=1 incluye inactivos)" },
  { metodo: "POST", ruta: "/api/crm/v1/productos", permiso: "finanzas:escribir", hace: "Crear producto", cuerpo: "{nombre, descripcion?}" },
  { metodo: "GET", ruta: "/api/crm/v1/productos/[id]", permiso: "finanzas:leer", hace: "Producto con historial de precios" },
  { metodo: "PATCH", ruta: "/api/crm/v1/productos/[id]", permiso: "finanzas:escribir", hace: "Editar o desactivar producto", cuerpo: "{nombre?, descripcion?, activo?}" },
  { metodo: "POST", ruta: "/api/crm/v1/productos/[id]/precios", permiso: "precio:fijar", hace: "Nuevo precio de un concepto (cierra el vigente)", cuerpo: "{concepto: arranque|mensualidad|persona_adicional, valor, moneda?, incluye?}" },
  { metodo: "GET", ruta: "/api/crm/v1/promos", permiso: "finanzas:leer", hace: "Promociones (?vigentes=1)" },
  { metodo: "POST", ruta: "/api/crm/v1/promos", permiso: "precio:fijar", hace: "Crear promoción", cuerpo: "{codigo, descripcion?, concepto?, porcentaje | valor, producto_id?, vigente_hasta?}" },

  { metodo: "GET", ruta: "/api/crm/v1/suscripciones", permiso: "finanzas:leer", hace: "Suscripciones (?estado=activa|pausada|cancelada&empresa_id=)" },
  { metodo: "POST", ruta: "/api/crm/v1/suscripciones", permiso: "finanzas:escribir", hace: "Crear suscripción", cuerpo: "{empresa_id, producto_id, valor_mensual, valor_arranque?, moneda?, persona_id?, oportunidad_id?, contrato_id?, personas?, permanencia_hasta?, inicio?}" },
  { metodo: "GET", ruta: "/api/crm/v1/suscripciones/[id]", permiso: "finanzas:leer", hace: "Una suscripción" },
  { metodo: "PATCH", ruta: "/api/crm/v1/suscripciones/[id]", permiso: "finanzas:escribir", hace: "Estado, personas o permanencia; valores o moneda piden precio:fijar", cuerpo: "{estado?, personas?, permanencia_hasta?, valor_mensual?, valor_arranque?, moneda?}" },

  { metodo: "GET", ruta: "/api/crm/v1/cobros", permiso: "finanzas:leer", hace: "Cobros (?estado=pendiente|pagado|anulado&mora=1&empresa_id=&suscripcion_id=&limite=)" },
  { metodo: "POST", ruta: "/api/crm/v1/cobros", permiso: "cobros:borrador", hace: "Crear cobro con la tasa del día: 201 si queda creado; 202 {aprobacion} si lo pide un agente", cuerpo: "{empresa_id, valor, vence_at, concepto?: arranque|cuota|mensualidad|otro, moneda?, metodo?: transferencia|stripe|efectivo, persona_id?, suscripcion_id?, descripcion?, tasa_eur?, tasa_usd?}" },
  { metodo: "GET", ruta: "/api/crm/v1/cobros/[id]", permiso: "finanzas:leer", hace: "Un cobro" },
  { metodo: "PATCH", ruta: "/api/crm/v1/cobros/[id]", permiso: "finanzas:escribir", hace: "Marcar pagado (toma la tasa del día del pago) o anular", cuerpo: "{accion: pagado|anulado, metodo?, pagado_at?, tasa_eur?, tasa_usd?, motivo?}" },

  { metodo: "GET", ruta: "/api/crm/v1/acuerdos", permiso: "finanzas:leer", hace: "Acuerdos de pago con sus cuotas originales y nuevas, y si van al día, incumplidos o cumplidos (?empresa_id=&estado=esperando|firmado|vencido|cancelado)" },
  { metodo: "POST", ruta: "/api/crm/v1/acuerdos", permiso: "cobros:crear", hace: "Proponer acuerdo de pago: aparta las cuotas, arma el documento que firma solo el cliente (vale 7 días) y manda el enlace si hay correo; al firmar, las cuotas pasan al plan nuevo", cuerpo: "{cobro_ids: number[], cuotas: [{valor, vence}], motivo, recargo? | recargo_pct?, metodo?, persona_id?, correo?, enviar?: false}" },
  { metodo: "GET", ruta: "/api/crm/v1/acuerdos/[id]", permiso: "finanzas:leer", hace: "Un acuerdo de pago (con el enlace de firma si espera y tienes contrato:enviar)" },
  { metodo: "PATCH", ruta: "/api/crm/v1/acuerdos/[id]", permiso: "cobros:crear", hace: "Cancelar un acuerdo que espera firma (el enlace deja de servir y las cuotas vuelven)", cuerpo: "{accion: cancelar, motivo}" },
  { metodo: "GET", ruta: "/api/crm/v1/comisiones", permiso: "finanzas:propias", hace: "Comisiones de venta: todas con finanzas:leer, solo las propias para el vendedor (?estado=pactada|por_pagar|pagada|anulada|todas&vendedor_id=)" },
  { metodo: "GET", ruta: "/api/crm/v1/comisiones/[id]", permiso: "finanzas:propias", hace: "Una comisión (la de otro vendedor da 404)" },
  { metodo: "PATCH", ruta: "/api/crm/v1/comisiones/[id]", permiso: "comisiones:configurar", hace: "Pagar una comisión por pagar (crea el gasto «Comisiones de venta») o anularla", cuerpo: "{accion: pagar, fecha?, metodo?} | {accion: anular, motivo}" },
  { metodo: "GET", ruta: "/api/crm/v1/comisiones/reglas", permiso: "finanzas:propias", hace: "Reglas de comisión con su vigencia (el vendedor ve la general y las suyas)" },
  { metodo: "POST", ruta: "/api/crm/v1/comisiones/reglas", permiso: "comisiones:configurar", hace: "Nueva regla de comisión desde una fecha; no cambia las ya pactadas", cuerpo: "{vendedor_id?, pct_arranque?, tramos?: [{hasta, pct}], meta_cop?, pct_premio?, pct_mensual?, fijo_mensual_cop?, meses_mensual?, vigente_desde?, notas?}" },
  { metodo: "GET", ruta: "/api/crm/v1/comisiones/premios", permiso: "finanzas:propias", hace: "Avance hacia la meta y premios de las mensualidades: los propios para el vendedor (?vendedor_id= con finanzas:leer)" },
  { metodo: "POST", ruta: "/api/crm/v1/comisiones/premios", permiso: "comisiones:configurar", hace: "Pagar todos los premios pendientes de un vendedor en un solo gasto", cuerpo: "{vendedor_id, fecha?, metodo?}" },

  { metodo: "GET", ruta: "/api/crm/v1/gastos", permiso: "finanzas:leer", hace: "Gastos, con los de fijos y suscripciones ya apuntados (?desde=&hasta=&empresa_id=&tipo=fijo|variable&categoria=); estado saltado = mes omitido, no suma" },
  { metodo: "POST", ruta: "/api/crm/v1/gastos", permiso: "finanzas:escribir", hace: "Registrar gasto con la tasa de su día", cuerpo: "{proveedor, concepto, valor, moneda?, fecha?, tipo?: fijo|variable, categoria?, metodo?: tarjeta|transferencia|debito|efectivo, notas?, empresa_id?, tasa_eur?, tasa_usd?}" },
  { metodo: "PATCH", ruta: "/api/crm/v1/gastos/[id]", permiso: "finanzas:escribir", hace: "Corregir gasto (fecha, valor o moneda vuelven a tomar la tasa); estado: apuntado devuelve un mes omitido", cuerpo: "{proveedor?, concepto?, valor?, moneda?, fecha?, tipo?, categoria?, metodo?, notas?, empresa_id?, estado?: apuntado|saltado}" },
  { metodo: "DELETE", ruta: "/api/crm/v1/gastos/[id]", permiso: "finanzas:escribir", hace: "Borrar gasto suelto; el de un fijo o una suscripción queda omitido ese mes" },
  { metodo: "GET", ruta: "/api/crm/v1/recurrentes", permiso: "finanzas:leer", hace: "Gastos fijos y suscripciones que paga Calidev, con su peso mensual y próximo cargo" },
  { metodo: "POST", ruta: "/api/crm/v1/recurrentes", permiso: "finanzas:escribir", hace: "Alta de gasto fijo o suscripción; se apunta solo cada periodo (y ya, si su día de este mes pasó). Devuelve {recurrente, apuntados, errores}: un cargo sin tasa se reintenta en la próxima puesta al día", cuerpo: "{clase: fijo|suscripcion, proveedor, concepto, categoria, valor, moneda?, frecuencia?: mensual|anual, dia: 1-31, mes?: 1-12 (anual), inicio?: AAAA-MM-DD, fin?, metodo?, empresa_id?, notas?}" },
  { metodo: "GET", ruta: "/api/crm/v1/recurrentes/[id]", permiso: "finanzas:leer", hace: "Un gasto fijo o suscripción" },
  { metodo: "PATCH", ruta: "/api/crm/v1/recurrentes/[id]", permiso: "finanzas:escribir", hace: "Cambiar valor, día o fin, o pausar (activo: false); lo ya apuntado no cambia", cuerpo: "{clase?, proveedor?, concepto?, categoria?, valor?, moneda?, frecuencia?, dia?, mes?, inicio?, fin?, metodo?, empresa_id?, notas?, activo?}" },
  { metodo: "GET", ruta: "/api/crm/v1/ingresos", permiso: "finanzas:leer", hace: "Otros ingresos, los que no son un cobro (?desde=&hasta=)" },
  { metodo: "POST", ruta: "/api/crm/v1/ingresos", permiso: "finanzas:escribir", hace: "Registrar otro ingreso con la tasa de su día", cuerpo: "{fuente, concepto, categoria, valor, moneda?, fecha?, metodo?: transferencia|efectivo|tarjeta|plataforma, empresa_id?, notas?, tasa_eur?, tasa_usd?}" },
  { metodo: "PATCH", ruta: "/api/crm/v1/ingresos/[id]", permiso: "finanzas:escribir", hace: "Corregir otro ingreso", cuerpo: "{fuente?, concepto?, categoria?, valor?, moneda?, fecha?, metodo?, empresa_id?, notas?}" },
  { metodo: "DELETE", ruta: "/api/crm/v1/ingresos/[id]", permiso: "finanzas:escribir", hace: "Borrar otro ingreso" },

  { metodo: "POST", ruta: "/api/crm/v1/clientes", permiso: "cobros:crear", hace: "Alta de cliente en un paso: empresa, contacto, suscripción y cobros", cuerpo: "{empresa, nit?, contacto: {nombre, correo?, whatsapp?}, producto_id?, valor_mensual?, valor_arranque?, promo?, moneda?, personas?, permanencia_hasta?, inicio?, cobros?: [{valor, vence, concepto?, metodo?, descripcion?}]}" },
  { metodo: "GET", ruta: "/api/crm/v1/finanzas", permiso: "finanzas:leer", hace: "Resumen del mes: MRR, ingresos (cobros y otros), por cobrar, mora, gastos fijos y variables por categoría, costo fijo mensual y su cobertura, renovaciones de 30 días, margen por empresa y meta (?mes=AAAA-MM)" },
  { metodo: "GET", ruta: "/api/crm/v1/finanzas/exportar", permiso: "finanzas:leer", hace: "CSV del mes para el contador (?mes=AAAA-MM)" },

  { metodo: "GET", ruta: "/api/crm/v1/proyectos", permiso: "proyectos:leer", hace: "Proyectos de clientes con su arranque e incidencias abiertas (?estado=arranque|activo|pausado|cerrado|todos&responsable_id=&empresa_id=); sin estado, los no cerrados" },
  { metodo: "POST", ruta: "/api/crm/v1/proyectos", permiso: "proyectos:escribir", hace: "Crear proyecto a mano (ganar una oportunidad ya lo crea)", cuerpo: "{nombre?, empresa_id?, persona_id?, oportunidad_id?, producto_id?, responsable_id?, arranque_id? | plantilla?: servinomic|seirilegal, instancia_url?, notas?}" },
  { metodo: "GET", ruta: "/api/crm/v1/proyectos/[id]", permiso: "proyectos:leer", hace: "Un proyecto con su arranque y todas sus incidencias" },
  { metodo: "PATCH", ruta: "/api/crm/v1/proyectos/[id]", permiso: "proyectos:escribir", hace: "Editar estado, responsable, instancia o notas; enlazar o crear el arranque si no tiene", cuerpo: "{nombre?, estado?, responsable_id?, instancia_url?, notas?, arranque_id? | plantilla?}" },
  { metodo: "POST", ruta: "/api/crm/v1/proyectos/[id]/incidencias", permiso: "proyectos:escribir", hace: "Registrar incidencia, soporte o deploy (un deploy nace resuelto)", cuerpo: "{titulo, tipo?: incidencia|soporte|deploy, detalle?, severidad?: baja|media|alta, asignada_a?}" },
  { metodo: "POST", ruta: "/api/crm/v1/proyectos/[id]/uso", permiso: "uso:reportar", hace: "La instalación del cliente reporta su uso de un día (repetir el día lo corrige); clave con solo uso:reportar", cuerpo: "{dia: AAAA-MM-DD, sesiones, usuarios?, registros?}" },
  { metodo: "GET", ruta: "/api/crm/v1/incidencias", permiso: "proyectos:leer", hace: "Incidencias (?estado=abierta|resuelta|todas&proyecto_id=); sin estado, las abiertas" },
  { metodo: "PATCH", ruta: "/api/crm/v1/incidencias/[id]", permiso: "proyectos:escribir", hace: "Resolver (pide resolucion), reabrir, asignar o cambiar severidad", cuerpo: "{estado?: abierta|resuelta, resolucion?, severidad?, asignada_a?}" },
  { metodo: "GET", ruta: "/api/crm/v1/arranques", permiso: "proyectos:leer", hace: "Formularios de arranque con su avance (?sueltos=1: solo los que no están en un proyecto)" },

  { metodo: "GET", ruta: "/api/crm/v1/aprobaciones", permiso: "aprobaciones:leer", hace: "Cola de aprobaciones (?estado=pendiente|aprobada|rechazada|ejecutada|fallida|todas)" },
  { metodo: "POST", ruta: "/api/crm/v1/aprobaciones", permiso: "aprobaciones:solicitar", hace: "Pedir una acción externa: responde 202 {aprobacion_id}", cuerpo: "{tipo, payload, vista_previa, entidad?, entidad_id?}" },
  { metodo: "GET", ruta: "/api/crm/v1/aprobaciones/[id]", permiso: "aprobaciones:leer", hace: "Una aprobación" },
  { metodo: "POST", ruta: "/api/crm/v1/aprobaciones/[id]/decision", permiso: "aprobaciones:decidir", hace: "Aprobar (opcionalmente con payload editado) o rechazar con motivo. Solo humanos", cuerpo: "{decision: aprobar|rechazar, motivo?, payload?}" },

  { metodo: "GET", ruta: "/api/crm/v1/auditoria", permiso: "auditoria:leer", hace: "Registro de auditoría (?entidad=&id=&limite=)" },

  { metodo: "GET", ruta: "/api/crm/v1/usuarios", permiso: "usuarios:gestionar", hace: "Usuarios humanos y agentes" },
  { metodo: "POST", ruta: "/api/crm/v1/usuarios", permiso: "usuarios:gestionar", hace: "Crear usuario; un humano recibe enlace de invitación", cuerpo: "{nombre, correo, tipo: humano|agente, rol}" },
  { metodo: "PATCH", ruta: "/api/crm/v1/usuarios/[id]", permiso: "usuarios:gestionar", hace: "Activar/desactivar, reinvitar o cerrar sesiones", cuerpo: "{activo?, reinvitar?, cerrar_sesiones?}" },
  { metodo: "GET", ruta: "/api/crm/v1/claves", permiso: "claves:propias", hace: "Mis claves (todas si tengo claves:gestionar)" },
  { metodo: "POST", ruta: "/api/crm/v1/claves", permiso: "claves:propias", hace: "Crear clave cdv_… (se muestra una sola vez)", cuerpo: "{nombre, usuario_id?, alcances?, dias_vigencia?}" },
  { metodo: "DELETE", ruta: "/api/crm/v1/claves/[id]", permiso: "claves:propias", hace: "Revocar clave" },
  { metodo: "POST", ruta: "/api/crm/v1/sincronizar", permiso: "sistema:sincronizar", hace: "Traer al CRM leads, citas, contactos e Instagram (idempotente)" },
];
