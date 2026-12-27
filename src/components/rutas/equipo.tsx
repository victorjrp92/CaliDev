import { Retrato } from "@/components/rutas/retrato";

/** Quiénes atienden la primera llamada y hacen el trabajo. */
export function Equipo() {
  return (
    <section className="equipo ancho" id="equipo">
      <div
        className="equipo-cabeza"
        data-responde=""
        data-ancla="equipo"
        data-claves="quien quienes equipo personas socios dueños experiencia karen victor estudios trayectoria"
      >
        <h2>Entendemos de negocios y de tecnología</h2>
        <p>En la primera llamada hablas con Karen o con Victor, que son quienes van a hacer el trabajo.</p>
      </div>
      <Retrato
        foto="/rutas/karen.webp"
        nombre="Karen Cortés"
        papel="Convierte el plan en algo que funciona."
        trayectoria={[
          "Tres años y medio en una empresa de software, haciendo las pantallas que la gente usa.",
          "Soporte y bases de datos en la Gobernación del Valle del Cauca.",
          "Especialización en bases de datos y diplomado en ciberseguridad.",
          "Ha enseñado a construir páginas web.",
        ]}
      >
        Ingeniera de sistemas, con siete años como desarrolladora. Está por terminar su maestría en Gerencia de Ingeniería. Hace que tu equipo lo use sin enredos y que aguante cuando la empresa crezca.
      </Retrato>
      <Retrato
        foto="/rutas/victor.webp"
        nombre="Victor Ramos"
        papel="Entiende tu negocio y arma el plan."
        trayectoria={[
          "Llevó la inteligencia artificial a una cadena de hoteles alemana con más de 100 empleados. A los seis meses, casi 8 de cada 10 la usaban.",
          "Juntó la información de 14 hoteles en un solo reporte, con 85 % menos trabajo a mano.",
          "Dirigió cuatro equipos y más de 60 personas en Frankfurt. Superaron la meta en un 50 %.",
          "Estudió finanzas en Icesi, en Cali. Trabaja en español, inglés y alemán.",
        ]}
      >
        Ha trabajado en Alemania, donde dirigió a más de 60 personas, y estudió análisis de datos en Barcelona. Lleva más de siete años mejorando cómo trabajan las empresas.
      </Retrato>
    </section>
  );
}
