import { Retrato } from "@/components/rutas/retrato";
import type { ConIdioma } from "@/lib/rutas/idioma";

const TEXTO = {
  es: {
    claves: "quien quienes equipo personas socios dueños experiencia karen victor estudios trayectoria",
    titulo: "Entendemos de negocios y de tecnología",
    texto: "En la primera llamada hablas con Karen o con Victor, que son quienes van a hacer el trabajo.",
    karen: {
      papel: "Me das un problema y te construyo una solución escalable.",
      trayectoria: [
        "Participó en la renovación de una plataforma clínica de más de 10 años, hoy usada por más de 500 personas.",
        "Ordenó más de 120 casos de desarrollo y soporte, reduciendo en 20 % los retrasos y reprocesos.",
        "Destrabó pendientes críticos represados desde 2022 junto al equipo médico.",
        "Creó módulos nuevos y actualizó la base de ingeniería en una plataforma estudiantil, además de colaborar en consultoría tecnológica y una empresa de producción.",
        "Ha formado a estudiantes en maquetación web (HTML, CSS y bases de WordPress) en modalidad virtual.",
      ],
      texto:
        "Con más de 7 años de experiencia en TI, une desarrollo web, orden de requerimientos y docencia en entornos reales; cursa una Maestría en Gerencia de Ingeniería en la UAO.",
    },
    victor: {
      papel: "Entiende tu negocio y arma el plan.",
      trayectoria: [
        "Enseñó a usar inteligencia artificial a más de 100 empleados de una cadena de 14 hoteles en Alemania. A los seis meses, casi 8 de cada 10 la usaban.",
        "Presentó a la gerencia de esa cadena un plan de inversión de 165.000 euros y se lo aprobaron completo.",
        "Juntó la información de los 14 hoteles en un solo reporte, con 85 % menos trabajo a mano.",
        "Lideró la captación de clientes nuevos para Uber Eats en Frankfurt y superó la meta en un 50 %.",
        "En un año, su equipo creció de 5 a más de 60 personas y pasó de una ciudad a cuatro en Hessen, Alemania.",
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
      papel: "You give me a problem and I build you a scalable solution.",
      trayectoria: [
        "Took part in the renewal of a clinical platform more than 10 years old, now used by more than 500 people.",
        "Organized more than 120 development and support cases, reducing delays and rework by 20%.",
        "Unblocked critical work pending since 2022, together with the medical team.",
        "Built new modules and updated the engineering foundation of a student platform, and has also worked with a technology consultancy and a production company.",
        "Has trained students in web layout (HTML, CSS and WordPress basics) in online courses.",
      ],
      texto:
        "With more than 7 years of experience in IT, combines web development, requirements management and teaching in real settings. Studying for a master's in Engineering Management at UAO, in Cali.",
    },
    victor: {
      papel: "Understands your business and draws up the plan.",
      trayectoria: [
        "Taught more than 100 employees of a 14-hotel chain in Germany to use artificial intelligence. Six months later, almost 8 out of 10 were using it.",
        "Presented a €165,000 investment plan to the chain's management and got it approved in full.",
        "Brought the information of all 14 hotels into one report, with 85% less manual work.",
        "Led new customer acquisition for Uber Eats in Frankfurt and beat the target by 50%.",
        "In one year, the team grew from 5 to more than 60 people and from one city to four in Hesse, Germany.",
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
        cargo="Co-founder & CTO"
        papel={karen.papel}
        trayectoria={karen.trayectoria}
      >
        {karen.texto}
      </Retrato>
      <Retrato
        idioma={idioma}
        foto="/rutas/victor.webp"
        nombre="Victor Ramos"
        cargo="Co-founder & CEO"
        papel={victor.papel}
        trayectoria={victor.trayectoria}
      >
        {victor.texto}
      </Retrato>
    </section>
  );
}
