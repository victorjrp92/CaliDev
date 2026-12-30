import type { Metadata } from "next";
import { googleDe, iaDe, ultimoInforme } from "@/lib/crm/agentes/web";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { cifrasEntre, type Conteo } from "@/lib/crm/web/cifras";
import { FUENTES, type Fuente } from "@/lib/crm/web/fuente";
import { lugar, nombreSeccion } from "@/lib/crm/web/hallazgos";
import { BarraSeccion } from "../barra-seccion";
import { Cuerpo } from "../cuerpo";
import { Seccion } from "../seccion";
import { SinPermiso } from "../sin-permiso";
import { Vacio } from "../vacio";
import { Barras } from "./barras";
import { Camino } from "./camino";
import { Google } from "./google";
import { InformeSemanal } from "./informe";
import { RespuestasIA } from "./respuestas-ia";
import { SinRespuesta } from "./sin-respuesta";

export const metadata: Metadata = { title: "Página web" };

type Props = { searchParams: Promise<{ dias?: string }> };

const APARATOS: Record<string, string> = { movil: "Teléfono", tableta: "Tableta", computador: "Computador" };
const paises = new Intl.DisplayNames("es", { type: "region" });
const idiomas = new Intl.DisplayNames("es", { type: "language" });
const comoFilas = (c: Conteo[], nombre: (clave: string) => string) => c.map((x) => ({ clave: x.clave, nombre: nombre(x.clave), valor: x.visitas, texto: String(x.visitas) }));
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const duracion = (s: number) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`);

export default async function WebPagina({ searchParams }: Props) {
  const a = await actorDePagina();
  if (!tiene(a, "ventas:leer")) {
    return <><BarraSeccion titulo="Página web" /><Cuerpo><SinPermiso que="la medición de la página web" /></Cuerpo></>;
  }
  const dias = (await searchParams).dias === "28" ? 28 : 7;
  const ahora = new Date();
  const [c, informe] = await Promise.all([cifrasEntre(new Date(+ahora - dias * 86_400_000), ahora), ultimoInforme()]);
  const [google, ia] = informe ? await Promise.all([googleDe(informe.semana), iaDe(informe.semana)]) : [[], []];

  return (
    <>
      <BarraSeccion
        titulo="Página web"
        subtitulo="De dónde llega la gente a calidev.dev, qué mira y dónde se va antes de reservar."
        segmentos={[
          { href: "/crm/web", etiqueta: "7 días", activo: dias === 7 },
          { href: "/crm/web?dias=28", etiqueta: "28 días", activo: dias === 28 },
        ]}
      />
      <Cuerpo>
        <InformeSemanal informe={informe} />
        {c.visitas === 0 ? <Vacio>Nadie ha entrado en los últimos {dias} días, o la medición acaba de empezar.</Vacio> : (
          <>
            <div className="grid gap-5 lg:grid-cols-2">
              <Camino embudo={c.embudo} directas={c.directas} />
              <Seccion titulo="De dónde llegan">
                <Barras vacio="" filas={c.fuentes.map((f) => ({
                  clave: f.clave, nombre: FUENTES[f.clave as Fuente] ?? f.clave, valor: f.visitas, texto: String(f.visitas),
                  nota: f.reservas ? `${f.reservas} ${f.reservas === 1 ? "reservó" : "reservaron"}` : undefined,
                }))} />
                {c.detalles.length > 0 && <p className="nota break-words px-1 text-[13px]">{c.detalles.slice(0, 5).map((d) => `${d.clave} (${d.visitas})`).join(" · ")}</p>}
              </Seccion>
              <Seccion titulo="Dónde se van sin reservar">
                <Barras vacio="Nadie se ha ido sin reservar." filas={c.salidas.map((s) => ({
                  clave: `${s.ruta}·${s.seccion}`, nombre: mayuscula(lugar(s.ruta, s.seccion)), valor: s.visitas, texto: String(s.visitas),
                }))} />
              </Seccion>
              <Seccion titulo="Qué miran más tiempo">
                <Barras vacio="Sin tiempos todavía." filas={c.secciones.map((s) => ({
                  clave: `${s.ruta}·${s.seccion}`, nombre: s.ruta === "/agendar" ? mayuscula(lugar(s.ruta, s.seccion)) : `${nombreSeccion(s.seccion)} · ${s.ruta}`,
                  valor: s.segundos, texto: duracion(s.segundos), nota: `De media, en ${s.visitas} ${s.visitas === 1 ? "visita" : "visitas"}`,
                }))} />
              </Seccion>
              <Seccion titulo="Desde dónde oprimen reservar">
                <Barras vacio="Nadie ha oprimido el botón." filas={comoFilas(c.botones, nombreSeccion)} />
              </Seccion>
              <Seccion titulo="Tocan y no pasa nada"><SinRespuesta malos={c.malos} /></Seccion>
            </div>
            <div className="grid gap-5 lg:grid-cols-3">
              <Seccion titulo="Aparato"><Barras vacio="" filas={comoFilas(c.dispositivos, (x) => APARATOS[x] ?? x)} /></Seccion>
              <Seccion titulo="País"><Barras vacio="Sin país." tope={5} filas={comoFilas(c.paises, (x) => paises.of(x) ?? x)} /></Seccion>
              <Seccion titulo="Idioma de la página"><Barras vacio="" filas={comoFilas(c.idiomas, (x) => mayuscula(idiomas.of(x) ?? x))} /></Seccion>
            </div>
          </>
        )}
        <div className="grid gap-5 lg:grid-cols-2">
          <Seccion titulo="En Google"><Google filas={google} /></Seccion>
          <Seccion titulo="En las respuestas de IA"><RespuestasIA filas={ia} /></Seccion>
        </div>
      </Cuerpo>
    </>
  );
}
