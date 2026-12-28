import { Retrato } from "@/components/rutas/retrato";
import type { ConIdioma } from "@/lib/rutas/idioma";

const TEXTO = {
  es: {
    claves: "quien quienes equipo personas socios dueños experiencia karen victor estudios trayectoria",
    titulo: "Entendemos de negocios y de tecnología",
    texto: "En la primera llamada hablas con Karen o con Victor, que son quienes van a hacer el trabajo.",
    karen: {
      papel: "Convierte el plan en algo que funciona.",
      trayectoria: [
        "Tres años y medio en una empresa de software, haciendo las pantallas que la gente usa.",
        "Soporte y bases de datos en la Gobernación del Valle del Cauca.",
        "Especialización en bases de datos y diplomado en ciberseguridad.",
        "Ha enseñado a construir páginas web.",
      ],
      texto:
        "Ingeniera de sistemas, con siete años como desarrolladora. Está por terminar su maestría en Gerencia de Ingeniería. Hace que tu equipo lo use sin enredos y que aguante cuando la empresa crezca.",
    },
    victor: {
      papel: "Entiende tu negocio y arma el plan.",
      trayectoria: [
        "Llevó la inteligencia artificial a una cadena de hoteles alemana con más de 100 empleados. A los seis meses, casi 8 de cada 10 la usaban.",
        "Juntó la información de 14 hoteles en un solo reporte, con 85 % menos trabajo a mano.",
        "Dirigió cuatro equipos y más de 60 personas en Frankfurt. Superaron la meta en un 50 %.",
        "Estudió finanzas en Icesi, en Cali. Trabaja en español, inglés y alemán.",
      ],
      texto:
        "Ha trabajado en Alemania, donde dirigió a más de 60 personas, y estudió análisis de datos en Barcelona. Lleva más de siete años mejorando cómo trabajan las empresas.",
    },
  },
  en: {
    claves: "who team people partners owners experience background karen victor studies",
    titulo: "We understand business and technology",
    texto: "On the first call you speak with Karen or Victor, the people who will do the work.",
    karen: {
      papel: "Turns the plan into something that works.",
      trayectoria: [
        "Three and a half years at a software company, building the screens people use.",
        "Support and databases at the regional government of Valle del Cauca, Colombia.",
        "Postgraduate studies in databases and a diploma in cybersecurity.",
        "Has taught people to build websites.",
      ],
      texto:
        "Systems engineer with seven years as a developer. About to finish a master's in Engineering Management. Makes sure your team can use it without trouble and that it holds up as the company grows.",
    },
    victor: {
      papel: "Understands your business and draws up the plan.",
      trayectoria: [
        "Brought artificial intelligence to a German hotel chain with more than 100 employees. Six months later, almost 8 out of 10 were using it.",
        "Brought the information of 14 hotels into one report, with 85% less manual work.",
        "Led four teams and more than 60 people in Frankfurt. They beat their target by 50%.",
        "Studied finance at Icesi, in Cali. Works in Spanish, English and German.",
      ],
      texto:
        "Has worked in Germany, leading more than 60 people, and studied data analysis in Barcelona. More than seven years improving the way companies work.",
    },
  },
};

/** Quiénes atienden la primera llamada y hacen el trabajo. */
export function Equipo({ idioma }: ConIdioma) {
  const { claves, titulo, texto, karen, victor } = TEXTO[idioma];
  return (
    <section className="equipo ancho" id="equipo">
      <div className="equipo-cabeza" data-responde="" data-ancla="equipo" data-claves={claves}>
        <h2>{titulo}</h2>
        <p>{texto}</p>
      </div>
      <Retrato
        idioma={idioma}
        foto="/rutas/karen.webp"
        nombre="Karen Cortés"
        papel={karen.papel}
        trayectoria={karen.trayectoria}
      >
        {karen.texto}
      </Retrato>
      <Retrato
        idioma={idioma}
        foto="/rutas/victor.webp"
        nombre="Victor Ramos"
        papel={victor.papel}
        trayectoria={victor.trayectoria}
      >
        {victor.texto}
      </Retrato>
    </section>
  );
}
