import Image from "next/image";

type Props = {
  foto: string;
  nombre: string;
  cargo: string;
  children: string;
};

/** Testimonio con foto. Solo entran palabras que la persona aprobó. */
export function Voz({ foto, nombre, cargo, children }: Props) {
  return (
    <blockquote className="voz">
      <p>{children}</p>
      <footer>
        <Image src={foto} width={56} height={56} alt="" />
        <cite><b>{nombre}</b>{cargo}</cite>
      </footer>
    </blockquote>
  );
}
