import { Inicio } from "@/components/rutas/inicio";
import { metadatosDePortada } from "@/lib/rutas/metadatos";

export const generateMetadata = () => metadatosDePortada("en");

export default function Page() {
  return <Inicio idioma="en" />;
}
