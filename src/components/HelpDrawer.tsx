import { X } from "lucide-react";

export function HelpDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;

  return (
    <div className="help-backdrop" role="presentation">
      <aside aria-label="Ayuda conceptual" className="help-drawer">
        <button aria-label="Cerrar ayuda" className="icon-button" onClick={onClose} type="button">
          <X size={20} />
        </button>
        <p className="eyeline">Ayuda rapida</p>
        <h2>Conceptos clave</h2>
        <div className="help-stack">
          <section>
            <h3>Dominio</h3>
            <p>Es el tema de negocio que se audita: Sanciones, Licencias, Estudios, Domicilios o General.</p>
          </section>
          <section>
            <h3>Regla</h3>
            <p>Es el control que deberia cumplirse. Cuando no se cumple, aparece una inconsistencia.</p>
          </section>
          <section>
            <h3>Evento</h3>
            <p>Es una ocurrencia concreta: una sancion, una licencia, un formulario de estudio o un domicilio declarado.</p>
          </section>
          <section>
            <h3>Por que no usamos nombres</h3>
            <p>Nombre y apellido pueden venir escritos distinto. Para cruces automaticos se prioriza Legajo o CUIL.</p>
          </section>
          <section>
            <h3>Domicilios parecidos</h3>
            <p>Si calle, localidad o codigo postal son similares pero no iguales, la app lo marca como Revision manual.</p>
          </section>
        </div>
      </aside>
    </div>
  );
}
