import Pagina from '../../../../components/layout/Pagina';
import { ParametrosPublicos, useParametros } from '../../../../lib/parametros';

const secciones = (p: ParametrosPublicos): [string, string[]][] => [
  ['Qué es Reserbus', ['Reserbus es una plataforma para buscar y reservar pasajes de bus de distintas empresas de transporte del Perú. Cada viaje lo opera la empresa que figura en tu boleto.']],
  ['Tu cuenta', [
    'Para reservar necesitas una cuenta con tus nombres, apellidos y un documento de identidad (DNI, carné de extranjería o pasaporte).',
    'Eres responsable de que tus datos sean correctos y de no compartir tu contraseña.',
  ]],
  ['Reservas y asientos', [
    `Al continuar una reserva retenemos tus asientos por ${p.hold_minutos} minutos. Si no la confirmas en ese tiempo, expira y los asientos se liberan.`, `Cada reserva admite hasta ${p.max_pasajeros} pasajeros y la venta de cada bus cierra ${p.cierre_venta_min} minutos antes de su salida.`,
    'El boleto en PDF está disponible para reservas confirmadas: puedes descargarlo o enviártelo al correo desde Mis viajes.',
    'Cada pasajero viaja con el documento registrado en la reserva.',
  ]],
  ['Cancelaciones', [`Puedes cancelar una reserva confirmada hasta ${p.cancelar_horas_antes} ${p.cancelar_horas_antes === 1 ? 'hora' : 'horas'} antes de la salida. Al cancelarla, los asientos se liberan y te avisamos por correo.`]],
  ['Tus datos', [
    'Usamos tus datos para gestionar tus reservas, emitir tus boletos y enviarte avisos sobre ellas. Las empresas de transporte reciben los datos de los pasajeros de sus salidas para el manifiesto.',
    'Puedes eliminar tu cuenta desde Mi cuenta; conservamos el historial de viajes sin tus datos personales.',
  ]],
  ['Contacto', ['Si tienes dudas sobre estos términos o sobre una reserva, escríbenos desde el formulario de ayuda del inicio.']],
];

// Ruta: /terminos
export default function Terminos() {
  const p = useParametros();
  return (
    <Pagina ancho="max-w-[760px]">
      <article className="py-12">
        <h1 className="font-display text-[clamp(1.8rem,4vw,2.6rem)] font-bold leading-tight tracking-tight">Términos y condiciones</h1>
        {secciones(p).map(([t, ps]) => (
          <section key={t} className="mt-8">
            <h2 className="font-display text-[1.15rem] font-bold">{t}</h2>
            {ps.map((p) => <p key={p} className="mt-2 leading-relaxed text-tinta-suave">{p}</p>)}
          </section>
        ))}
      </article>
    </Pagina>
  );
}
