import { SUPPORT_EMAIL } from "@onde/core/contact";
import Link from "next/link";

export const metadata = { title: "Qué datos usa la app · Onde" };

export default function Privacy() {
  const h2 = "display-font mt-7 text-[20px] text-ink";
  const p = "mt-2 text-[15px] leading-relaxed text-ink-2";
  return (
    <div className="flex-1 bg-paper-3">
      <article className="pt-safe mx-auto w-full max-w-2xl px-5 pb-12 lg:px-6 lg:pt-8">
        <h1 className="display-font text-[34px] leading-none text-ink">Qué datos usa la app</h1>
        <p className={p}>
          No hace falta una cuenta para usar la app: podés seguir como invitado y no te pide nombre,
          correo ni teléfono. Esto es todo lo que usa y para qué.
        </p>

        <h2 className={h2}>Tu cuenta, si creás una</h2>
        <p className={p}>
          La cuenta es opcional y sirve solo para guardar tus preferencias y tenerlas en otro
          celular: los minutos del aviso, qué capas ves en el mapa y si mostrás el mapa de gentío. De
          ella se guarda tu nombre, tu número de celular, esas preferencias y la fecha en que
          aceptaste esta página. La contraseña no se guarda: solo una huella que no se puede
          revertir. Tu número no se usa para escribirte ni llamarte, y no se comparte con nadie. La
          cuenta no guarda tu ubicación ni las fotos que subís. Podés borrarla cuando quieras desde
          el menú del mapa («Borrar mi cuenta»): se borra todo lo que guarda. La sesión queda
          guardada en tu celular hasta que salís o pasan 30 días.
        </p>

        <h2 className={h2}>Tu ubicación</h2>
        <p className={p}>
          Si das permiso, tu ubicación se usa <b>en tu celular</b> para calcular cuánto le falta al
          desfile para llegar a donde estás. Tu posición exacta no se envía al servidor.
        </p>

        <h2 className={h2}>El mapa de gentío</h2>
        <p className={p}>
          Solo si respondés «Sí, compartir»: una vez por minuto la app envía en qué tramo de 100 m de
          la senda estás, junto con un identificador anónimo del dispositivo que sirve únicamente para
          no contarte dos veces. No se guarda por dónde anduviste: cada envío reemplaza al anterior, y
          deja de contar a los cinco minutos. Podés ver el mapa sin compartir nada.
        </p>

        <h2 className={h2}>Avisos «el desfile está cerca»</h2>
        <p className={p}>
          Si pedís el aviso, se guarda la dirección técnica a la que tu navegador recibe
          notificaciones y el punto de la senda donde esperás. Se borra apenas se manda el aviso, o
          cuando lo cancelás.
        </p>

        <h2 className={h2}>Fotos</h2>
        <p className={p}>
          Las fotos que subís se reducen en tu celular antes de enviarse, y en ese paso se eliminan
          sus datos internos (como las coordenadas donde se tomaron). Se guarda la foto y, si estabas
          sobre la senda, el tramo aproximado. Ninguna se publica sin revisión del equipo. No subás
          fotos de menores sin permiso de su familia.
        </p>

        <h2 className={h2}>Comercios</h2>
        <p className={p}>
          Se cuenta cuántas veces se abre la ficha de un comercio o se toca su WhatsApp. Es un
          contador: no registra quién fue.
        </p>

        <h2 className={h2}>En tu celular</h2>
        <p className={p}>
          La app guarda en tu navegador tus preferencias (idioma, si ya viste la bienvenida, el punto
          que marcaste a mano), la sesión de tu cuenta si tenés una, y una copia del mapa para
          funcionar sin señal. Se borran al borrar los
          datos del sitio.
        </p>

        <h2 className={h2}>El equipo</h2>
        <p className={p}>
          Las personas del equipo (reporteros, moderadores, administración) entran con un usuario. De
          ellas se guarda el nombre, el correo, su rol y, mientras caminan con el desfile, las
          posiciones que reportan. Su ubicación se lee solo desde que tocan «Empezar a reportar» hasta
          que terminan; en la app del celular, también con la pantalla bloqueada. La contraseña no se guarda: solo una huella que no se puede
          revertir. La sesión dura un día y queda guardada en el celular hasta que salen.
        </p>

        <h2 className={h2}>Lo que no hace</h2>
        <p className={p}>
          No usa cookies de publicidad ni rastreadores de terceros, y no vende ni comparte datos. Los
          comercios marcados como «Pauta» pagaron por aparecer destacados; no reciben datos tuyos.
        </p>

        <h2 className={h2}>Quién responde por tus datos</h2>
        <p className={p}>
          Nicolas Rojas responde por los datos que usa Onde. Podés pedir que te mostremos los tuyos,
          que los corrijamos o los borremos, o retirar tu permiso, escribiendo a{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-bold text-ink underline underline-offset-4">
            {SUPPORT_EMAIL}
          </a>
          . Si no quedás conforme con la respuesta, podés quejarte ante la Superintendencia de
          Industria y Comercio de Colombia. Última actualización: 30 de diciembre de 2026.
        </p>

        <p className="mt-8">
          <Link href="/" className="font-bold text-ink underline underline-offset-4">
            Volver al mapa
          </Link>
        </p>
      </article>
    </div>
  );
}
