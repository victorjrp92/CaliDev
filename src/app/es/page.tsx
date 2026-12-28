import { Inicio } from "@/components/rutas/inicio";
import { metadatosDePortada } from "@/lib/rutas/metadatos";

export const generateMetadata = () => metadatosDePortada("es");

export default function Page() {
  return <Inicio idioma="es" />;
}
