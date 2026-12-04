import { useState } from 'react';
import { Formik, Form, Field, ErrorMessage } from 'formik';
import * as Yup from 'yup';
import { enviarMensaje } from '../services/ContactoService';
import Aviso from '../../../components/ui/Aviso';
import { btnPrimario, campo, errorCampo, etiqueta } from '../../../lib/estilos';

const Schema = Yup.object().shape({
  nombre: Yup.string().required('Escribe tu nombre'),
  email: Yup.string().email('Correo inválido').required('Escribe tu correo'),
  mensaje: Yup.string().min(10, 'Mínimo 10 caracteres').required('Escribe tu mensaje'),
});

// Sección del inicio (al final): "Contacto"
const ContactoSection = () => {
  const [respuesta, setRespuesta] = useState<{ ok: boolean; mensaje: string } | null>(null);

  return (
    <section id="contacto" aria-labelledby="contacto-h" className="flex flex-col justify-start py-20 lg:min-h-[100svh] lg:py-[120px]">
      <h2 id="contacto-h" className="max-w-[40rem] font-display text-[clamp(1.8rem,3.4vw,2.9rem)] font-bold leading-[1.08] tracking-tight">Ayuda con tu reserva</h2>
      <p className="mt-4 max-w-[36rem] text-[1.1rem] leading-relaxed text-tinta-suave">¿Algo no salió como esperabas? Escríbenos y lo resolvemos juntos.</p>
      <div className="vidrio mt-10 max-w-[760px] rounded-[2rem] p-6 sm:p-10">
        <Formik
          initialValues={{ nombre: '', email: '', mensaje: '' }}
          validationSchema={Schema}
          onSubmit={async (values, { setSubmitting, resetForm }) => {
            const r = await enviarMensaje(values);
            setRespuesta(r);
            if (r.ok) resetForm();
            setSubmitting(false);
          }}
        >
          {({ isValid, dirty, isSubmitting }) => (
            <Form className="flex flex-col gap-4" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="nombre" className={etiqueta}>Nombre</label>
                  <Field id="nombre" name="nombre" className={campo} />
                  <ErrorMessage name="nombre" component="div" className={errorCampo} />
                </div>
                <div>
                  <label htmlFor="email" className={etiqueta}>Correo</label>
                  <Field id="email" name="email" type="email" className={campo} />
                  <ErrorMessage name="email" component="div" className={errorCampo} />
                </div>
              </div>
              <div>
                <label htmlFor="mensaje" className={etiqueta}>Mensaje</label>
                <Field id="mensaje" name="mensaje" as="textarea" rows={4} className={campo} />
                <ErrorMessage name="mensaje" component="div" className={errorCampo} />
              </div>
              {respuesta && <Aviso tipo={respuesta.ok ? 'ok' : 'error'}>{respuesta.mensaje}</Aviso>}
              <button type="submit" disabled={!dirty || !isValid || isSubmitting} className={`${btnPrimario} self-start`}>Enviar mensaje</button>
            </Form>
          )}
        </Formik>
      </div>
    </section>
  );
};

export default ContactoSection;
