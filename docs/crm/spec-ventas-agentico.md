# Spec · Ventas con agentes

28-dic-2026. Alcance aprobado por Victor ese día. Complementa `spec.md` y `spec-vendedor.md`; donde se contradigan, manda este.

**Meta:** que a los 2 vendedores les lleguen cada día hábil empresas de Colombia a quienes llamar, con el motivo escrito, y que el sistema aprenda de lo que respondan.

**Fuera:** que un agente llame, ponga precios o cierre; escribir por WhatsApp a quien no nos ha escrito; escribir en frío fuera de Colombia.

**Regla de avance:** una etapa no empieza hasta que la anterior cumpla su lista de «terminado». Todo se construye en local; subir, enviar y conectar cuentas necesita el visto bueno de Victor.

---

## Etapa 1 · Leads diarios y comisiones

### 1.1 Qué es un lead

Una empresa en Colombia, con teléfono, que encaja con uno de los cuatro productos y trae: empresa, ciudad, teléfono, motivo para llamar y producto. El correo y la web, si existen.

| Producto | A quién | Vía |
|---|---|---|
| `servinomic` | Empresas con personal por turnos | Llamada o correo |
| `seiricon` | Constructoras y remodelación | Llamada o correo |
| `seirilegal` | Despachos de abogados | **Solo llamada** |
| `seirihost` | Hoteles independientes, nota 3,6 a 4,2 en Google y 100 reseñas o más | Llamada o correo, «como primeros usuarios» |

- Una empresa sin web entra si tiene teléfono; se califica por categoría y reseñas.
- El tamaño del hotel (10 a 50 habitaciones) no lo da Google Maps: lo confirma el vendedor en la llamada.

### 1.2 Dos carriles, nunca los dos a la vez

- **Llamada:** el lead tiene vendedor (`asignado_a`). El agente de correo no le escribe.
- **Correo:** tiene correo, no tiene vendedor y su producto admite correo.
- El reparto toma primero los que no tienen correo (nadie más puede alcanzarlos) y después los de más puntos.
- Tres «no contesta»: si tiene correo pasa al carril de correo; si no, se descarta.

### 1.3 Reparto

- 5 leads **nuevos** por vendedor activo cada día hábil. Los que llegan por reasignación no cuentan.
- Empate: al que menos leads sin responder tenga.
- Sin respuesta registrada en 24 horas hábiles, pasa al otro vendedor; otras 24, al dueño. Con un solo vendedor pasa directo al dueño. El dueño no tiene plazo.
- Las horas de sábado, domingo y festivo de Colombia no corren.
- Sin vendedores activos no se reparte nada: los leads esperan.
- Aviso: un solo correo por vendedor y por vuelta con su lista, y el bloque «Para llamar» en Hoy. Si el correo falla, el reparto queda hecho igual.

### 1.4 Respuesta del vendedor

| Respuesta | Qué pasa |
|---|---|
| No contesta | Suma un intento, sigue siendo suyo y empieza otro plazo de 24 horas hábiles |
| Interesado | Pasa a Ventas a su nombre, con su software y próximo paso |
| No sirve | Motivo obligatorio de la lista; «Otro» pide una nota |

Motivos: no es el tipo de negocio, muy pequeño, ya tiene software, teléfono equivocado, no le interesa, pide que no lo contactemos, otro.

**Cómo corrige la búsqueda:** por producto y categoría de Google. Con 3 respuestas o más y al menos 60 % de «no es el tipo de negocio» o «muy pequeño», esa categoría pierde 25 puntos en las búsquedas siguientes. Con 2 interesados o más y al menos 30 % de interés, gana 10. Es una cuenta, no un modelo, y se ve en pantalla.

### 1.5 Comisiones

- **Arranque:** 40 % en los clientes 1 a 5, 20 % del 6 al 15, 15 % del 16 en adelante. La cuenta es de cada vendedor.
- El porcentaje se fija el día del cierre y no cambia después. Con descuento, la base es el arranque pactado.
- Se cuentan ventas cerradas. Una venta anulada libera su puesto y la siguiente que se cierre lo toma; las ya cerradas no se recalculan.
- **Premio:** cuando los clientes del vendedor hayan **pagado** $30.000.000 COP en total (arranque, cuotas y mensualidades), gana el 10 % de cada mensualidad que paguen todos sus clientes desde ese momento. El cobro que cruza la meta no genera premio, los anteriores tampoco.
- La meta se alcanza una vez y no se pierde. El premio se corta si el cliente deja de pagar (no hay cobro) o si el vendedor queda inactivo.
- El premio se paga junto: todo lo pendiente de un vendedor en un solo gasto.
- Un vendedor no puede cerrar una venta sin arranque escrito (un 0 escrito vale): sin él la comisión saldría en cero. Si el software no tiene precio en Productos, lo escribe el dueño.
- Cada vendedor ve por qué cliente va, su porcentaje actual y cuánto le falta para la meta.

### 1.6 Datos

- `crm_comision_reglas`: `tramos JSONB`, `meta_cop`, `pct_premio`.
- `crm_comision_metas` (una por vendedor) y `crm_comision_premios` (uno por cobro).
- `crm_comision_premios.gasto_id` enlaza los premios pagados con su gasto (un gasto por pago).
- `crm_prospectos`: `dominio` y `url` opcionales, `asignado_a`, `plazo_desde`, `no_contesta`, `reasignado`; `repartido_a` + `repartido_dia` + `turno` son únicos juntos (así dos corridas no pasan de 5); único por teléfono cuando no hay web.
- `crm_prospecto_llamadas`: quién, resultado, motivo, nota, cuándo.

### 1.7 Terminado cuando

- [x] Prueba de la venta 5, 6, 15 y 16 con su porcentaje, y dos cierres a la vez no repiten número.
- [x] Prueba del cruce de la meta: antes 0, el cobro que cruza 0, el siguiente 10 %; repetir no duplica; vendedor inactivo no genera.
- [x] Prueba de festivos 2026 y 2027 y de las 24 horas hábiles (viernes, puente).
- [x] Prueba del reparto: tope de 5, dos vendedores, primero sin correo, reasignación al otro y al dueño.
- [x] Prueba de las tres respuestas, del tercer «no contesta» y de que el vendedor no ve ni toca leads ajenos.
- [x] Prueba de hotel dentro y fuera de nota, y de que SeiriLegal nunca queda con correo.
- [x] Suite sin fallos nuevos, tipos, estilo y compilación en verde.
- [x] Pantallas de Prospectos, Hoy y Comisiones vistas en escritorio y a 390 px, como vendedor y como dueño.

---

## Etapa 2 · Correo que funciona solo

### 2.1 Reglas

- Sale de un buzón aparte, nunca de Resend (prohíbe el correo en frío) ni del dominio principal.
- Solo carril de correo, solo Colombia, solo días hábiles de 8 a 17 h de Colombia.
- Un correo y **una** insistencia a los 5 días hábiles, en el mismo hilo. Nunca un tercero.
- Los primeros 30 los aprueba Victor uno por uno; después salen solos. La insistencia de un correo aprobado no pide otra aprobación.
- Tope diario: 10 en las primeras dos semanas, 20 después.
- Cada correo dice quién escribe, por qué a esa empresa y cómo pedir que no le escriban.
- Freno automático: si rebota más del 5 % de los últimos 40, el envío se detiene y avisa al dueño.

### 2.2 Respuestas

El agente lee el buzón cada 15 minutos en horario hábil y clasifica cada respuesta:

| Clase | Qué hace |
|---|---|
| Interesado o pregunta | Pasa a Ventas a nombre del vendedor con menos carga, con el texto recibido, y le avisa |
| No le interesa o pide no recibir | Descartado; nunca más se le escribe, ni a su dominio |
| Respuesta automática | Se ignora; la insistencia sigue su curso |
| Rebote | Descartado y cuenta para el freno |
| No está claro | A una persona. Ante la duda no se descarta a nadie |

El agente no responde. Contesta una persona.

### 2.3 Terminado cuando

- [x] Prueba con buzón falso: 30 con aprobación y el 31 sin ella; tope diario; fuera de horario no sale nada.
- [x] Prueba de una sola insistencia, y de ninguna si ya respondió.
- [x] Prueba de cada clase de respuesta y de dos corridas a la vez sin envío doble.
- [x] Prueba de que SeiriLegal, los asignados a un vendedor y quien dijo «no» nunca reciben correo.
- [x] Prueba del freno por rebotes.
- [x] Pantalla vista en escritorio y a 390 px; compilación en verde.
- [x] Sin buzón conectado, el sistema lo dice y no intenta nada.

---

## Etapa 3 · Medición de la web

### 3.1 Qué se mide

- De dónde llega (buscador, red, anuncio, respuesta de IA, directo), página de entrada, idioma, dispositivo y país si Vercel lo da.
- Páginas vistas, hasta dónde baja, qué sección mira más, en qué página se va, clics que no hacen nada y clics repetidos.
- Embudo: visita → clic en reservar → agenda abierta → reserva terminada.
- Sin cookies ni almacenamiento en el dispositivo, sin IP guardada y sin texto escrito por la persona. Por eso no hace falta aviso de consentimiento y no se reconoce a quien vuelve otro día.

### 3.2 Buscadores e IA

- Posición en Google por consulta y página, de Search Console.
- Presencia en respuestas de IA: preguntas fijas de cliente en Colombia, una vez por semana; se guarda si aparece Calidev y a quién citan.

### 3.3 Informe semanal

Lunes: cifras de la semana contra la anterior, tres hallazgos con su dato y hasta tres mejoras propuestas en Aprobaciones. Aprobar deja una tarea; el agente no toca la página. Con menos de 30 visitas dice que no alcanza para concluir.

### 3.4 Terminado cuando

- [x] Prueba de fuente, embudo, abandono y robots excluidos.
- [x] Comprobado en navegador: cero cookies y cero almacenamiento nuevos; el dato llega al ocultar la página.
- [x] Informe con datos de prueba, y con pocos datos no concluye.
- [x] Pantalla vista en escritorio y a 390 px; la portada no carga más lento de forma apreciable.

---

## Etapa 4 · WhatsApp e Instagram en el CRM

### 4.1 Bandeja

- Una lista con todas las conversaciones (Instagram, WhatsApp y correo), quién la atiende y cuánto lleva esperando.
- Leer y responder desde ahí. Fuera de la ventana de 24 horas de cada canal, el cuadro de respuesta lo dice y no deja enviar.
- El vendedor ve las suyas y las que no tienen dueño; el dueño, todas.
- Cada conversación queda en la ficha de la persona.

### 4.2 Agente

- Contesta lo básico: qué hacemos, para quién, cómo funciona, cómo reservar.
- Pasa a una persona si preguntan precio, descuento, contrato, queja, algo que no sabe, o si piden a una persona. Avisa y deja de contestar en esa conversación hasta que se la devuelvan.
- Se apaga por conversación y por canal. Dice que es un asistente.
- Instagram ya tiene agente en `/social`: se usa ese, no uno segundo.

### 4.3 WhatsApp

API oficial de Meta con una línea propia de Calidev (SIM nueva), no el número personal de Victor.

### 4.4 Terminado cuando

- [x] Prueba del webhook: firma mala rechazada, mensaje repetido no duplica, estado de entrega guardado.
- [x] Prueba de que precio, queja y «quiero hablar con alguien» pasan a persona y el agente se calla.
- [x] Prueba de la ventana de 24 horas y de permisos por vendedor.
- [x] Bandeja vista en escritorio y a 390 px con los tres canales.
- [x] Sin WhatsApp conectado, la bandeja funciona con lo demás y lo dice.

Verificado en local el 28-dic-2026, con WhatsApp y correo simulados. Pendiente de decisión: el agente de Instagram que ya existía en `/social` no se presenta como asistente (4.2); el de WhatsApp sí.

---

## Para activar en producción

| Etapa | Hace falta |
|---|---|
| 1 | Nombre y correo de los 2 vendedores; `DATAFORSEO_LOGIN` y `DATAFORSEO_PASSWORD` en Vercel; guardar la regla de comisiones; precio de Seiricon, SeiriLegal y SeiriHost en Productos |
| 2 | Buzón aparte y conectarlo |
| 3 | Acceso a Search Console |
| 4 | SIM y cuenta de WhatsApp Business; conectar la API |
