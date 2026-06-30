import { ArrowRight, CheckCircle2, FileSpreadsheet, ShieldCheck } from "lucide-react";
import type { AuditSnapshot } from "../types";

const flow = ["Fuentes", "Normalizacion", "Reglas", "Inconsistencias", "Dashboard"];

export function InicioView({ snapshot }: { snapshot: AuditSnapshot }) {
  return (
    <section className="content-grid">
      <div className="section-block span-2">
        <div className="section-heading">
          <div>
            <p className="eyeline">Objetivo</p>
            <h2>Un reporte web simple para encontrar, explicar y corregir inconsistencias</h2>
          </div>
          <ShieldCheck className="heading-icon" size={28} />
        </div>
        <p className="lead">
          La demo toma exportaciones de Tu Recibo, Visma y planillas manuales, normaliza campos clave y muestra
          inconsistencias con severidad, responsable sugerido, accion recomendada y trazabilidad al archivo origen.
        </p>
        <div className="flow-strip">
          {flow.map((item, index) => (
            <div className="flow-step" key={item}>
              <span>{item}</span>
              {index < flow.length - 1 && <ArrowRight size={16} />}
            </div>
          ))}
        </div>
      </div>

      <div className="section-block">
        <div className="section-heading compact">
          <h3>Como leerlo en 3 pasos</h3>
          <CheckCircle2 size={22} />
        </div>
        <ol className="clean-list">
          <li>Mirar Dashboard para priorizar dominios y severidades.</li>
          <li>Entrar a Detalle para ver fila, valor origen y valor esperado.</li>
          <li>Buscar una persona por Legajo/CUIL para ver su ficha 360.</li>
        </ol>
      </div>

      <div className="section-block">
        <div className="section-heading compact">
          <h3>Insumos actuales</h3>
          <FileSpreadsheet size={22} />
        </div>
        <div className="source-mini-list">
          {snapshot.sourceFiles.slice(0, 6).map((source) => (
            <div key={`${source.archivo}-${source.hoja}`} className="source-mini-row">
              <span>{source.fuente ?? source.dominio ?? "Fuente"}</span>
              <strong>{source.estado}</strong>
            </div>
          ))}
        </div>
      </div>

      <div className="section-block span-2">
        <h3>Escenarios demo explicitos</h3>
        <div className="scenario-grid">
          {snapshot.syntheticScenarios.map((scenario) => (
            <article className="scenario-card" key={scenario.escenario}>
              <span>{scenario.dominio}</span>
              <strong>{scenario.escenario}</strong>
              <p>{scenario.descripcion}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
