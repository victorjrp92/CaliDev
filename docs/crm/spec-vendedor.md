# calidev.dev/crm — perfil Vendedor (fase 1: seguimiento)

Estado: borrador v1 · 2026-12-07 · decisiones de Victor incorporadas (§10); falta P1b, P3b y P5b. Extiende `spec.md`; sus principios (§1) siguen valiendo.

## 0. Para qué

Calidev suma un vendedor. Necesita un solo lugar donde:

- ve sus leads y abre la ficha de cada uno con un clic: datos, historial y próximo paso;
- le escribe por **WhatsApp y por correo** desde el CRM, y las respuestas entran solas al historial;
- sabe cada día a quién le toca seguimiento, quién contestó y quién se está enfriando;
- pasa el lead a cliente sin volver a escribir nada.

No necesita Claude. La IA de apoyo (borradores, resumen del hilo, clasificar respuestas) corre en el servidor con el modelo barato, como los agentes de hoy.

**Fase 2 (otro documento):** prospección con DataForSEO + web + RUES, correo en frío con secuencias, y aprendizaje por resultados (criterios versionados, cambios aprobados con evidencia). La fase 1 deja listo lo que la fase 2 necesita medir: origen del lead, resultado y motivo.

## 1. Decisiones ya tomadas

1. El sistema vive en el CRM, no en una app aparte (Sellbird, OpenMausBot): un solo historial por lead.
2. Se adaptan los principios de Sellbird, sin copiar su código (es AGPL): enviar es siempre un clic humano, se respetan las bajas al instante y hay un límite de envíos.
3. El seguimiento va por **WhatsApp y correo**.
4. La prospección de la fase 2 usa **DataForSEO**.

## 2. Rol `vendedor`

| Puede | No puede |
|---|---|
| Ver y trabajar **todos** los leads, contactos, agenda, contratos, clientes y productos | Finanzas generales: gastos, ingresos totales, margen, MRR, cobros de otros |
| Crear leads, notas, tareas, citas y contratos | Ajustes, usuarios, claves, auditoría |
| Enviar WhatsApp y correo | Aprobar acciones de agentes |
| Mover etapas, marcar ganado o perdido (con motivo) | Escribir a quien pidió la baja |
| Dar un descuento **hasta el límite** (§2.1) | Pasar del límite sin aprobación |
| Ver **sus** ventas, lo cobrado de ellas y sus comisiones (§5.1) | Ver las comisiones o ventas de otro |

- Cada lead tiene `responsable_id`. Los leads que llegan por el número o el correo de ventas se le asignan a él; los demás los asigna Victor.
- Lo nuevo y sensible es el permiso **`finanzas:propias`**, filtrado por vendedor **en la API**, no solo en la UI. Es contrato compartido y toca plata, así que lo construye Opus, con prueba de que el vendedor recibe 403 en `/finanzas` y no ve un cobro ajeno.

### 2.1 Límites al cerrar (por defecto, editables en Ajustes)

- **Precio:** el del catálogo, con la promo vigente.
- **Descuento (decisión de Victor, 7-dic):** el vendedor lo **activa caso por caso**, no sale solo. Es su herramienta para captar clientes más grandes o atarlos por más tiempo.
  - **Recomendado: 10–15 %.** **Tope: 20 % sobre el precio de lista del arranque**, contando cualquier promo (la promo «captura» del 15 % es una de las opciones, no algo aparte). No se calcula sobre el año de mensualidades.
  - Pide motivo de una lista: cliente grande, permanencia larga, pago de contado, referido u otro. La fase 2 aprende de qué descuentos cierran.
  - La UI muestra la franja: hasta 15 % en verde, de 15 a 20 % en amarillo («por encima de lo recomendado»), más de 20 % bloqueado y con botón para pedir aprobación.
  - Más del 20 % va a Aprobaciones. El «contrato modelo» de la spec (1,85M / 150k, −26 % / −40 %) quedaría en ese caso.
- **Plazo:** cuotas como las del contrato modelo. Un acuerdo de pago (`acuerdos.ts`) también va a Aprobaciones si lo pide él.
- **Ganar:** puede marcar ganado. El contrato y el primer cobro salen igual que hoy.

## 3. WhatsApp

**Vía: API oficial de WhatsApp (Cloud API), la misma que usa Witmi.** Nada de librerías no oficiales de WhatsApp Web: Meta banea esos números.

**Número: una línea de ventas propia de Calidev**, aparte del número Business que ya tiene Victor y del personal del vendedor.
- La SIM (prepago colombiana, a nombre de Calidev o de Victor) va en el teléfono del vendedor, con WhatsApp Business.
- **Por qué no el número Business actual:**
  - con la coexistencia, Meta sincroniza al CRM el historial del número, así que tus chats con clientes actuales quedarían a la vista del vendedor y mezclados con sus leads;
  - el número lo tendría que usar a la vez una persona en Frankfurt y otra en Colombia, y los mensajes saldrían sin saber quién escribe;
  - si ese número ya está conectado a la API (por un bot), no puede usar la coexistencia.
- **Si el número actual es el que sale en la web y los anuncios:** desde el arranque, los botones de WhatsApp de ventas apuntan a la línea nueva, y el número actual queda para clientes y soporte.
- Si el vendedor se va, la línea y las conversaciones se quedan en Calidev.

**Coexistencia** ([Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users)): el mismo número sigue en la app WhatsApp Business del teléfono del vendedor y además conecta con la API.
- El vendedor escribe desde su teléfono como siempre, y todo llega al CRM por webhook, incluido el historial.
- Desde el CRM también puede escribir.
- Limitaciones:
  - solo sirve para un número que ya esté en la app Business (no uno nuevo directo en la API);
  - se desvinculan los dispositivos acompañantes;
  - no está claro si podemos conectarlo nosotros mismos o si hace falta un proveedor (360dialog, Infobip…). **Verificar antes de construir.**
- Plan B: el número solo en la API, y el vendedor contesta desde el CRM en el teléfono (el CRM ya funciona a 390 px).

**Reglas de Meta que mandan sobre el diseño:**
- **Ventana de 24 h:** dentro de las 24 h desde el último mensaje del cliente se escribe libre. Desde el 1-oct-2026 Meta también cobra estos mensajes, con 1.000 gratis al mes por número ([precios](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing)).
- **Fuera de la ventana:** solo plantillas aprobadas por Meta. Se cobra por mensaje entregado: en Colombia, marketing ronda USD 0,0125 y utilidad USD 0,0008, según tarifas de terceros de oct-2026. **Confirmar en el panel de Meta.**
- La UI lo muestra: «Ventana abierta 18 h» → texto libre; «Ventana cerrada» → elegir plantilla.
- **Primer contacto a un lead frío por WhatsApp: no en fase 1.** Sin consentimiento previo baja la calidad del número y Meta lo puede restringir. En fase 1, WhatsApp es para quien ya dio su número o escribió primero; el frío va por correo (fase 2).

## 4. Correo

- **Envío:** Resend, que ya usamos.
- **Hoy (verificado el 7-dic):** calidev.dev no tiene buzones. Namecheap reenvía victor@ e info@ a calidevdev@gmail.com, y hola@ solo envía por Resend.
- **Buzón del vendedor:** `nombre@calidev.dev`.
  - **Fase 1 (USD 0):** lo enviado sale del CRM con ese remitente, y las respuestas vuelven a la ficha (abajo). Lo que le escriban directo a nombre@ se reenvía a su Gmail con Namecheap, como victor@.
  - **Si luego hace falta un buzón completo** (escribir desde Gmail, calendario): Google Workspace, ~USD 7 al mes por persona. Mueve el MX de todo calidev.dev, así que victor@ e info@ también pasan a Workspace. Es otra decisión.
- **Recepción** ([Resend inbound](https://resend.com/docs/dashboard/receiving/introduction)):
  - cada correo sale con `Reply-To: r+<id del hilo>@r.calidev.dev`;
  - el MX va **solo en el subdominio** `r.calidev.dev`, así el correo actual de calidev.dev no se toca;
  - el webhook `email.received` trae solo metadatos, y el cuerpo se pide a la API con el id;
  - si el webhook falla, Resend guarda el correo y se puede recuperar.
- **Alternativa:** conectar el Gmail o Workspace del vendedor por OAuth. Lo enviado le quedaría en su buzón, pero cada vendedor exige conectarse y renovar permisos. Recomiendo Resend + subdominio.
- El correo en frío de la fase 2 sale de **otro dominio**, nunca de calidev.dev.

### 4.1 Construido (ola 2, 8-dic-2026)

- **Bajas por tipo**, no una sola `baja_correo`: `baja_comercial_at`, `baja_servicio_at`, `baja_whatsapp_at` y `baja_origen`. Quien pide no recibir ventas sigue recibiendo los avisos de su servicio. Cada correo lleva categoría (comercial por defecto, o servicio); con la baja de esa categoría la API da 409 `con_baja`, también a Victor.
- **Darse de baja:** los correos comerciales llevan al pie un enlace firmado y las cabeceras `List-Unsubscribe` / `List-Unsubscribe-Post` (un clic desde Gmail). La página `/baja/<token>` **no** da de baja al abrirla —los antivirus de correo abren los enlaces solos—: pide confirmar con un botón. Responder «BAJA» también la marca. Marcarla a mano: cualquiera con `contactos:escribir`; quitarla: solo Victor, con motivo (queda en auditoría).
- **Envío:** el mensaje se guarda como «enviando» antes de llamar a Resend; si Resend falla queda «fallo» en el historial y la API da 502. Remitente: `Nombre · Calidev <nombre@calidev.dev>` si el usuario tiene correo de calidev.dev; si no, `CRM_REMITENTE` o `Calidev <hola@calidev.dev>`.
- **Respuestas:** `Reply-To: r+<hilo>@<CORREO_RESPUESTAS_DOMINIO>`. Mientras esa variable no exista, el Reply-To es el correo de calidev.dev de quien escribe (las respuestas llegan a su buzón, no al CRM). El webhook `/api/crm/correo-entrante` verifica la firma, busca el hilo por la dirección y, si no, la persona por su correo; un remitente desconocido crea persona y oportunidad «nuevo» con próximo paso «Responder el correo». El mismo webhook dos veces deja un solo mensaje. Ante un error interno responde 500 para que Resend reintente.
- **Plantillas:** se siembran una vez con los mensajes sugeridos de cada etapa (ventas = comercial, clientes = servicio); lo editado no se pisa. Variables `{nombre}`, `{empresa}`, `{vendedor}`; la vista previa del navegador usa la misma función que el envío.
- **No verificado contra Resend real:** la firma del webhook se implementó con el esquema estándar de Svix (lo que documenta Resend) y se probó con firmas propias. La primera respuesta real confirma o no; si falla, el webhook responde 401 y Resend guarda el correo para reintentar.
- **Falta configurar (Victor):** en Resend, el dominio de recepción `r.calidev.dev` (el MX que da el panel, en Namecheap) y el webhook `https://calidev.dev/api/crm/correo-entrante` con el evento `email.received`; en Vercel, `RESEND_WEBHOOK_SECRET` y `CORREO_RESPUESTAS_DOMINIO=r.calidev.dev` (opcional `CRM_REMITENTE`). El usuario del vendedor en el CRM, con su `nombre@calidev.dev`.

## 5. Datos (nuevo)

| Tabla / campo | Para qué |
|---|---|
| `crm_mensajes` | Un mensaje por fila, de los dos canales. Campos: canal (`whatsapp`/`correo`), sentido (entrante/saliente), persona, oportunidad, autor (usuario o agente), asunto, cuerpo, plantilla, estado (enviado, entregado, leído, falló, rebotó), id del proveedor, hilo. Idempotente por id del proveedor (los webhooks reintentan). |
| `crm_plantillas` | Texto con variables (`{nombre}`, `{empresa}`…), por canal y etapa. En WhatsApp, además: nombre aprobado en Meta, categoría e idioma. Se siembran con los «mensajes sugeridos» de `etapas-guia.ts`. |
| `crm_personas.baja_comercial_at`, `baja_servicio_at`, `baja_whatsapp_at`, `baja_origen` | Fecha y origen de cada baja (§4.1). Con baja, la API rechaza el envío de esa categoría (409), sin excepción. |
| `crm_oportunidades.origen` (+ `origen_detalle`) | Instagram, web, WhatsApp, correo, referido, prospección, evento, otro (§6.1). La fase 2 aprende de esto. |
| `crm_oportunidades.motivo_perdida_clave` | Motivo de pérdida de lista cerrada + «Otro» (§6.1). |
| Entrante de un número o correo desconocido | Crea la persona y un lead «nuevo contacto» asignado a quien recibe. |

La línea de tiempo de la persona (`lineaDeTiempo`) suma `crm_mensajes`.

### 5.1 Ventas y comisiones del vendedor («Mis ventas»)

- **Venta del vendedor:** una oportunidad ganada con él como responsable. El cliente, el proyecto y los cobros que nacen de ella quedan marcados con `vendedor_id`.
- **Cómo se calcula (decisión de Victor):** sobre **lo pactado** en la venta (arranque y lo que diga la regla), y se **paga cuando entra la primera cuota**. En Calidev no se arranca sin cuota inicial, y con ella se paga la comisión.
  - Al ganar, la comisión queda **pactada**: valor calculado, pero aún no se paga.
  - Al cobrarse la primera cuota de esa venta, pasa a **por pagar**.
  - Al pagarla Victor, queda **pagada** y se crea un gasto variable «Comisiones de venta» en Finanzas.
  - Si la venta se cae antes de la primera cuota, la comisión se anula.
- `crm_comisiones`: vendedor, oportunidad, base pactada (en COP con la tasa del día de ganar), regla aplicada (versión), valor, estado (`pactada` → `por_pagar` → `pagada` / `anulada`), cobro que la liberó y fecha de pago. Una por venta, idempotente.
- **Reglas editables por Victor (Ajustes → Comisiones):**
  - porcentaje sobre el arranque, porcentaje o monto fijo sobre la mensualidad (y por cuántos meses), y por vendedor si hace falta;
  - cada regla tiene fecha de vigencia: cambiarla no toca las comisiones ya pactadas, que guardan la versión con la que se calcularon;
  - solo `dueno` las edita (permiso `comisiones:configurar`); el vendedor las ve, pero no las cambia;
  - **la regla exacta se acuerda después con el vendedor**: el CRM arranca con 0 % y la pantalla lista para llenarla.
- **Lo que ve el vendedor:** sus clientes, lo vendido, si ya pagaron la primera cuota, y sus comisiones pactadas, por pagar y pagadas. Nada más de Finanzas.

**Cómo quedó construido (8-dic-2026, `comisiones.ts`, `descuentos.ts`):**
- La comisión nace solo si el **responsable** de la oportunidad ganada tiene rol `vendedor`; las de Victor o Karen no generan comisión.
- **«Primer pago de la venta»:** el primer cobro pagado de una suscripción nacida de esa oportunidad o, si no hay, un **arranque o cuota** de la misma empresa creado después de abrir la oportunidad. Una mensualidad suelta de un cliente viejo no la libera. Si la oportunidad no tiene empresa propia, cuenta la de su persona.
- Si el primer pago entró **antes** de marcarla ganada, la comisión nace ya «por pagar».
- **Regla:** la más reciente ya vigente del vendedor; si no tiene propia, la general. Sin ninguna regla, 0 %. Las reglas no se editan: se crea otra con fecha.
- **Venta caída:** volver de «ganado» a otra etapa anula la pactada; volver a ganar la revive recalculada. Una ya liberada no se anula sola: la anula Victor a mano con motivo.
- **Pagar:** solo el dueño (`comisiones:configurar` + `finanzas:escribir`). Comisión y gasto «Comisiones de venta» nacen en una sola sentencia; una comisión de 0 se cierra sin gasto.
- El cron diario pacta las que faltaron (si la tasa falló al ganar) y libera las que el gancho del pago no alcanzó.
- **Descuento:** con 0 % el vendedor cotiza al precio de lista (es su forma de poner precio, porque no tiene `precio:fijar`). Si Victor fija a mano otro arranque, el % guardado se borra.
- **Pendiente:** el vendedor no ve Productos (exige `finanzas:leer`) ni puede proponer acuerdos de pago (exige `cobros:crear`); el flujo «acuerdo de pago pedido por el vendedor → Aprobaciones» queda para otra entrega.

## 6. Pantallas

**Ficha del lead:** panel lateral al tocar una tarjeta del tablero o un contacto; en el teléfono ocupa toda la pantalla.
- **Arriba:**
  - nombre, empresa, etapa y días en la etapa;
  - WhatsApp y correo (tocables), con su estado de baja;
  - **próximo paso con fecha**: obligatorio, y en rojo si venció.
- **Resumen del hilo:** 3 líneas escritas por la IA («Pidió precio el 2-dic; objeción: ya usa Excel; quedó en responder el viernes»).
- **Historial:** WhatsApp y correo como un solo chat, con icono de canal; notas, llamadas, citas y cambios de etapa intercalados.
- **Escribir:** se elige canal.
  - Correo: plantilla o texto libre.
  - WhatsApp: libre si la ventana está abierta, si no, plantilla.
  - Botón «Borrador con IA», que usa la etapa, el historial y la guía de la etapa. El vendedor siempre lo lee y lo manda él.

**Hoy · vista del vendedor:**
1. Respondieron y no les has contestado: entrantes sin respuesta, primero el más viejo.
2. Seguimientos que vencen hoy o ya vencieron.
3. Leads sin próximo paso.
4. Fríos: X días sin contacto en su etapa (límite de `etapas-guia.ts`).
5. Su embudo de la semana: contactados, respondieron, reuniones, propuestas, ganados.

### 6.1 Construido (ola 3, 8-dic-2026)

- **Ficha del lead = el panel lateral que ya existía en el tablero** (no una pantalla nueva). En Venta suma, arriba: correo (`mailto:`) y WhatsApp (`wa.me`) tocables, el aviso de baja comercial, el próximo paso con fecha y «Venció» en rojo, y el **Historial** de la persona (últimos 8 hitos: correos, respuestas, notas, cambios de etapa, citas, contratos, DMs). «Escribir correo» lleva a la sección Correos de la ficha completa. En la ficha completa, «Historial de etapas» pasa a ser el historial unificado.
- **Origen de lista cerrada** (`listas-venta.ts`): Instagram, Web, WhatsApp, Correo, Referido, Prospección, Evento, Otro. Más fino que «inbound» de §5 porque la fase 2 necesita saber qué canal entrante rinde. Lo que llega escrito a mano (sincronización, API) se lleva a la lista y el texto original queda en `origen_detalle`; editado a mano, solo de la lista. Las oportunidades viejas se migraron igual.
- **Motivo de pérdida de lista cerrada:** Precio, Ya usa otra cosa, Eligió a otro proveedor, No es el momento, Dejó de responder, No califica, Otro (obligatorio escribir cuál). Clave en `motivo_perdida_clave`; `motivo_perdida` queda como texto para leer. Las perdidas viejas se clasificaron por palabras clave (lo que no encajó, «otro» con su texto). La base lo exige con CHECK. El agente de resumen propone la clave; una propuesta vieja sin clave entra como «otro».
- **«Leads sin próximo paso» no puede existir:** la base ya exige próximo paso con fecha a toda oportunidad abierta. En su lugar, Hoy muestra **«Contactos sin oportunidad»** (personas que nadie está trabajando, sin baja comercial), con botón para crearla.
- **Hoy · Ventas** («Mi día» = lo suyo y lo que no es de nadie; «Todo el equipo» = todo): respondieron y no les has contestado (último mensaje de la persona es suyo; un intento fallido no cuenta como respuesta), vence hoy, contactos sin oportunidad y **Tu semana** (contactados = personas a las que él escribió; respondieron; reuniones = 1.ª o 2.ª llamada hecha; propuestas; ganados — de las oportunidades que él lleva). «Mi día» también filtra «Próximo paso vencido» y «Se están enfriando».
- **Fuera de esta ola:** resumen del hilo y «Borrador con IA» (§7); WhatsApp en el historial (cuando haya línea y API).

## 7. IA de apoyo (servidor, modelo barato)

- **Borrador de seguimiento:** lo pide el vendedor, nunca se envía solo.
- **Resumen del hilo:** se rehace con cada mensaje nuevo.
- **Clasificar entrantes:** interesado / pregunta / objeción / no ahora / baja.
  - «Baja» marca la baja del canal de inmediato y avisa.
  - Lo demás solo sugiere: «parece objeción de precio».
- Un agente que quiera enviar algo va a Aprobaciones, como hoy (§1.3 de `spec.md`).

### 7.1 Construido (ola 4, 8-dic-2026): flujos de los agentes

Victor pidió agentes que recuerden a quien no usa la app, manden novedades y artículos del blog y ayuden a vender, aprobando él solo («solo yo»). La idea: **Victor aprueba un flujo una vez (texto, a quién, cada cuánto) y el agente envía solo dentro de eso**. Lo que salga de un flujo sigue yendo a Aprobaciones.

| Flujo | A quién | Qué hace | Tipo |
|---|---|---|---|
| Seguimiento de ventas | Leads abiertos con correo, sin movimiento en `dias` (sin mensajes, sin cambios, sin próximo paso futuro) | **Solo deja un borrador** en Hoy («Borradores listos») con la plantilla de su etapa; lo envía quien vende con un clic (o lo retoca o descarta). No necesita aprobación porque no envía. | comercial |
| Adopción | Proyectos activos «entregado sin uso» o «en riesgo» según `crm_uso_diario` | Sin uso: correo de ayuda; si a los `dias` sigue igual y no contestó, **tarea de llamar** al responsable; luego, correo otra vez. En riesgo: solo tarea (llamar, no escribir). Pausados, no. | servicio |
| Novedades | Clientes activos o en arranque del producto de la novedad (o de todos) | El equipo escribe 2–3 líneas en Flujos → Novedades; **Victor aprueba cada novedad**; sale una vez por persona durante `dias`. Descartar frena lo que falte. | servicio |
| Blog | Quien marcó «quiere recibir novedades y artículos del blog» en su ficha, sin baja comercial | Artículo nuevo en español (`content/blog`, publicado en los últimos `dias`): correo corto con título, resumen y enlace. | comercial |

**Reglas que valen para todos (`envio-flujo.ts`):**
- Solo envía con el flujo **activo y su versión actual aprobada por el dueño** (`flujos:aprobar`, que la socia no tiene). Cambiar asunto, texto o días sube la versión y lo deja sin aprobar; encender o apagar no.
- **Tope: un correo por persona cada 7 días, sumando todo** (humanos y agentes; un correo fallido no cuenta; una tarea de llamar no cuenta). Lo que choca con el tope sale otro día.
- No se repite: (flujo, persona, cosa) es único. La reserva se hace antes de enviar en una sola sentencia con el tope; si Resend falla se borra y se reintenta al día siguiente.
- Respeta la baja del tipo del flujo; el blog además exige consentimiento.
- Cupo por corrida del cron: 40 correos, 0,6 s entre uno y otro (Resend admite 2 por segundo; la función tiene 60 s). Con muchos destinatarios, una novedad tarda varios días en salir completa.
- Los envíos quedan en el historial de la persona con `flujo` y autor el agente (`Agente de adopción`…), con remitente genérico.

**Pantallas:** Equipo → **Flujos** (dueño y socia): los cuatro flujos con estado («Enviando solo», «Falta aprobar», «Apagado», «Deja borradores»), texto editable con sus variables y «Aprobar versión» solo para Victor; pestaña **Novedades**. Hoy → **Borradores listos**. Ficha de la persona → casilla «Quiere recibir novedades y artículos del blog».

**Pendiente de esta ola:**
- La casilla «quiero recibir novedades» en los formularios de la web (hoy solo se marca a mano en el CRM). Falta que Victor decida el texto y si va marcada o no (en la UE no puede ir premarcada).
- Que el agente del blog sugiera artículos al vendedor para sus leads.
- Verificar en Vercel que la función del cron lleva `content/blog` (`outputFileTracingIncludes` en `next.config.ts`): no verificado hasta el primer despliegue.
- WhatsApp en los flujos, cuando haya línea y API.

## 8. Compuertas (se ven fallar antes de construir)

- ~~El vendedor recibe 404 en la ficha de un lead ajeno~~ — anulada: Victor decidió que ve **todos** los leads (§2). Lo que es solo suyo son las comisiones: otro vendedor recibe 404 en una comisión ajena.
- Un WhatsApp entrante de un número conocido aparece en la ficha correcta en menos de 1 min; uno desconocido crea persona y lead.
- El mismo webhook dos veces deja un solo mensaje.
- Fuera de la ventana de 24 h, la API rechaza el texto libre por WhatsApp y acepta la plantilla.
- La respuesta a un correo enviado desde el CRM llega a su hilo.
- Con baja, enviar por ese canal da 409, también para Victor.
- «Respondieron y no les has contestado» muestra el lead hasta que sale una respuesta.
- Marcar perdido sin motivo da 400.
- Un descuento del 21 % sobre el precio de lista queda en Aprobaciones; uno del 20 % pasa directo con motivo; sin motivo, 400.
- Cambiar la regla de comisión no cambia el valor de una comisión ya pactada.
- El vendedor recibe 403 en `/finanzas` general y en un cobro ajeno; en «Mis ventas» la suma de sus comisiones cuadra con una cuenta a mano.
- Pagar la primera cuota pasa su comisión a «por pagar» una sola vez, aunque el webhook de Stripe llegue dos veces.
- Todo funciona a 390 px; la ficha se verifica en el teléfono.

## 9. Costos (a confirmar)

| Qué | Costo |
|---|---|
| WhatsApp: respuestas dentro de 24 h | 1.000 gratis al mes por número; de ahí en adelante, la tarifa de Meta (desde el 1-oct-2026) |
| WhatsApp: plantillas de seguimiento | ~USD 0,0125 c/u (marketing) o ~USD 0,0008 (utilidad), Colombia |
| Proveedor para la coexistencia, si hace falta | Por confirmar |
| Resend envío + recepción | Por confirmar contra el plan actual |
| IA (borradores, resúmenes, clasificación) | Centavos al mes |

## 10. Decidido (7-dic-2026) y pendiente

**Decidido:**
1. El vendedor es un amigo de Victor y trabaja desde Colombia.
2. Ve todos los leads y todo lo operativo; de Finanzas, solo lo suyo.
3. Puede ganar, con límites mínimos (§2.1); descuento que él activa por caso: recomendado 10–15 %, tope 20 % sobre la lista del arranque, promo incluida.
4. Tendrá correo con nombre en calidev.dev.
5. Las comisiones van en el CRM, y él ve solo las suyas. Se calculan sobre lo pactado y se pagan con la primera cuota; Victor ajusta las reglas desde su cuenta.

**Pendiente:**
- **P1b.** ¿Línea de ventas nueva o el número Business actual? Recomendado: línea nueva (§3). ¿Qué número sale hoy en la web y los anuncios, y está conectado a la API?
- **P5b.** La regla de comisión la acuerda Victor con el vendedor; el CRM deja la pantalla lista (Ajustes → Comisiones).

## 11. Fuera de esta fase

> **Actualizado 28-dic-2026:** la prospección, el correo en frío, el reparto automático entre varios vendedores, el registro de llamadas y la bandeja de WhatsApp e Instagram se construyeron después. Mandan sobre este documento: [spec-ventas-agentico.md](spec-ventas-agentico.md). Las comisiones quedaron en 40/20/15 sobre el arranque más el premio del 10 % de mensualidades.

Prospección, correo en frío, secuencias automáticas, aprendizaje por resultados (fase 2), llamadas desde el CRM, varios vendedores con reparto automático de leads, liquidación fiscal de comisiones (retenciones, cuenta de cobro): el CRM calcula y registra, el pago y su soporte siguen por fuera.
