import { SUPPORT_EMAIL } from "@onde/core/contact";
import Link from "next/link";

export const metadata = { title: "Ayuda y contacto · Onde" };

export default function Support() {
  const h2 = "display-font mt-7 text-[20px] text-ink";
  const p = "mt-2 text-[15px] leading-relaxed text-ink-2";
  return (
    <div className="flex-1 bg-paper-3">
      <article className="pt-safe mx-auto w-full max-w-2xl px-5 pb-12 lg:px-6 lg:pt-8">
        <h1 className="display-font text-[34px] leading-none text-ink">Ayuda y contacto</h1>
        <p className={p}>
          ¿Algo no funciona o tenés una pregunta? Escribinos a{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-bold text-ink underline underline-offset-4">
            {SUPPORT_EMAIL}
          </a>
          . Contanos qué celular tenés y qué estabas haciendo.
        </p>

        <h2 className={h2}>No veo por dónde va el desfile</h2>
        <p className={p}>
          La posición aparece cuando el desfile arranca y alguien del equipo camina con él. Antes de
          eso ves el recorrido y la hora de salida. Si se pierde la señal, la app muestra el último
          punto conocido y hace cuánto llegó.
        </p>

        <h2 className={h2}>No me dice cuánto falta</h2>
        <p className={p}>
          La app necesita saber dónde estás: tocá «Encontrarme» y dale permiso de ubicación, o marcá
          en el mapa el punto donde vas a esperar.
        </p>

        <h2 className={h2}>Quiero borrar mi cuenta</h2>
        <p className={p}>
          En la app, en la pestaña Cuenta; en la web, en el menú del mapa. Tocá «Borrar mi cuenta» y
          se borra todo lo que guarda. Si no podés entrar, escribinos.
        </p>

        <h2 className={h2}>¿Es la app oficial del Carnaval?</h2>
        <p className={p}>No. Onde es una app independiente y no es de Corpocarnaval.</p>

        <p className="mt-8 flex flex-wrap gap-x-6 gap-y-3">
          <Link href="/" className="font-bold text-ink underline underline-offset-4">
            Volver al mapa
          </Link>
          <Link href="/privacy" className="font-bold text-ink underline underline-offset-4">
            Qué datos usa la app
          </Link>
        </p>
      </article>
    </div>
  );
}
