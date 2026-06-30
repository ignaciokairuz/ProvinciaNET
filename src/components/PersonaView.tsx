import { Search, UserRound } from "lucide-react";
import { useMemo, useState } from "react";
import type { Inconsistency, Persona } from "../types";

type Props = {
  personas: Persona[];
  inconsistencies: Inconsistency[];
};

export function PersonaView({ personas, inconsistencies }: Props) {
  const [query, setQuery] = useState("");

  const matches = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return personas.slice(0, 12);
    return personas
      .filter((persona) =>
        [persona.legajo_norm, persona.cuil_norm, persona.persona, persona.email]
          .join(" ")
          .toLowerCase()
          .includes(normalized),
      )
      .slice(0, 12);
  }, [personas, query]);

  const selected = matches[0];
  const selectedIssues = selected
    ? inconsistencies.filter(
        (item) => item.legajo_norm === String(selected.legajo_norm) || item.cuil_norm === String(selected.cuil_norm),
      )
    : [];

  return (
    <section className="persona-layout">
      <div className="section-block">
        <div className="section-heading compact">
          <h3>Buscar persona</h3>
          <UserRound size={22} />
        </div>
        <label className="search-box standalone">
          <Search size={17} />
          <input
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Legajo, CUIL, nombre o mail demo"
            value={query}
          />
        </label>
        <div className="persona-list">
          {matches.map((persona) => (
            <article className="persona-row" key={`${persona.legajo_norm}-${persona.cuil_norm}`}>
              <strong>{persona.persona}</strong>
              <span>Legajo {persona.legajo_norm} / CUIL {persona.cuil_norm}</span>
            </article>
          ))}
        </div>
      </div>

      <div className="section-block span-2">
        {selected ? (
          <>
            <div className="persona-hero">
              <div>
                <p className="eyeline">Ficha 360</p>
                <h2>{selected.persona}</h2>
                <span>{selected.email}</span>
              </div>
              <span className={`chip severity-${String(selected.severidad_maxima).toLowerCase()}`}>
                {selected.severidad_maxima}
              </span>
            </div>
            <div className="persona-facts">
              <Fact label="Legajo" value={selected.legajo_norm} />
              <Fact label="CUIL" value={selected.cuil_norm} />
              <Fact label="Sector" value={selected.sector} />
              <Fact label="Locacion" value={selected.locacion} />
              <Fact label="Domicilio TR" value={selected.domicilio_tr} />
              <Fact label="Domicilio VP" value={selected.domicilio_vp} />
            </div>
            <h3>Inconsistencias asociadas</h3>
            <div className="linked-issues">
              {selectedIssues.length ? (
                selectedIssues.map((issue) => (
                  <div className="linked-issue" key={issue.id_inconsistencia}>
                    <span>{issue.dominio}</span>
                    <strong>{issue.regla}</strong>
                    <small>{issue.accion_sugerida}</small>
                  </div>
                ))
              ) : (
                <p>Esta persona no tiene inconsistencias asociadas en la muestra filtrada.</p>
              )}
            </div>
          </>
        ) : (
          <p>No se encontro una persona con ese criterio.</p>
        )}
      </div>
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="fact">
      <span>{label}</span>
      <strong>{value || "Sin dato"}</strong>
    </div>
  );
}
