import { Search, UserRound } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { Inconsistency, Persona } from "../types";

type Props = {
  personas: Persona[];
  inconsistencies: Inconsistency[];
};

export function PersonaView({ personas, inconsistencies }: Props) {
  const [query, setQuery] = useState("");
  const [selectedKey, setSelectedKey] = useState("");

  const orderedPersonas = useMemo(() => {
    return [...personas].sort((left, right) => {
      const issueDelta = Number(right.cant_inconsistencias || 0) - Number(left.cant_inconsistencias || 0);
      if (issueDelta) return issueDelta;
      const severityDelta = severityRank(right.severidad_maxima) - severityRank(left.severidad_maxima);
      if (severityDelta) return severityDelta;
      return String(left.persona).localeCompare(String(right.persona), "es");
    });
  }, [personas]);

  const filteredPersonas = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return orderedPersonas;
    return orderedPersonas.filter((persona) =>
      [persona.legajo_norm, persona.cuil_norm, persona.persona, persona.email]
        .join(" ")
        .toLowerCase()
        .includes(normalized),
    );
  }, [orderedPersonas, query]);

  const matches = useMemo(() => filteredPersonas.slice(0, 20), [filteredPersonas]);

  useEffect(() => {
    if (!matches.length) {
      if (selectedKey) setSelectedKey("");
      return;
    }
    if (!selectedKey || !matches.some((persona) => personaKey(persona) === selectedKey)) {
      setSelectedKey(personaKey(matches[0]));
    }
  }, [matches, selectedKey]);

  const selected = useMemo(
    () => matches.find((persona) => personaKey(persona) === selectedKey) ?? matches[0] ?? null,
    [matches, selectedKey],
  );
  const selectedIssues = useMemo(() => {
    if (!selected) return [];
    return inconsistencies.filter((item) => issueBelongsToPersona(item, selected));
  }, [inconsistencies, selected]);

  return (
    <section className="persona-layout">
      <div className="section-block persona-search-panel">
        <div className="section-heading compact">
          <div>
            <h3>Buscar persona</h3>
            <p className="section-note">Se muestran primero quienes tienen inconsistencias.</p>
          </div>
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
        <div className="persona-results-summary">
          <strong>{filteredPersonas.length}</strong>
          <span>personas encontradas</span>
        </div>
        <div className="persona-list">
          {matches.map((persona) => (
            <button
              aria-pressed={personaKey(persona) === selectedKey}
              className={personaKey(persona) === selectedKey ? "persona-row active" : "persona-row"}
              key={personaKey(persona)}
              onClick={() => setSelectedKey(personaKey(persona))}
              type="button"
            >
              <div className="persona-row-top">
                <strong>{persona.persona}</strong>
                <span className={`chip severity-${String(persona.severidad_maxima).toLowerCase()}`}>
                  {persona.severidad_maxima}
                </span>
              </div>
              <span>Legajo {persona.legajo_norm} / CUIL {persona.cuil_norm}</span>
              <small>{persona.cant_inconsistencias} inconsistencias - {persona.sector}</small>
            </button>
          ))}
        </div>
      </div>

      <div className="section-block persona-detail-panel">
        {selected ? (
          <>
            <div className="persona-hero">
              <div className="persona-identity">
                <p className="eyeline">Ficha 360</p>
                <h2>{selected.persona}</h2>
                <span className="persona-email">{selected.email}</span>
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
                    <div className="linked-issue-head">
                      <span>{issue.dominio}</span>
                      <span className={`chip severity-${issue.severidad.toLowerCase()}`}>{issue.severidad}</span>
                    </div>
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

function personaKey(persona: Persona): string {
  return [
    persona.legajo_norm || "sin-legajo",
    persona.cuil_norm || "sin-cuil",
    persona.email || persona.persona,
  ].join("|");
}

function issueBelongsToPersona(issue: Inconsistency, persona: Persona): boolean {
  const personaLegajo = String(persona.legajo_norm ?? "").trim();
  const personaCuil = String(persona.cuil_norm ?? "").trim();
  const issueLegajo = String(issue.legajo_norm ?? "").trim();
  const issueCuil = String(issue.cuil_norm ?? "").trim();

  return (
    Boolean(personaLegajo && issueLegajo === personaLegajo) ||
    Boolean(personaCuil && issueCuil === personaCuil)
  );
}

function severityRank(severity: string): number {
  const rank: Record<string, number> = { Alta: 4, Media: 3, Baja: 2, Informativa: 1 };
  return rank[severity] ?? 0;
}
