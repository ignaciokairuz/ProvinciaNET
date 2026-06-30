import { BookMarked, Search } from "lucide-react";
import { useMemo, useState } from "react";
import type { RuleCatalogItem } from "../types";

export function RulesView({ rules }: { rules: RuleCatalogItem[] }) {
  const [query, setQuery] = useState("");
  const [domain, setDomain] = useState("Todos");
  const domains = useMemo(() => ["Todos", ...Array.from(new Set(rules.map((rule) => rule.dominio))).sort()], [rules]);
  const visibleRules = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return rules.filter((rule) => {
      const domainOk = domain === "Todos" || rule.dominio === domain;
      const queryOk = !normalized || Object.values(rule).join(" ").toLowerCase().includes(normalized);
      return domainOk && queryOk;
    });
  }, [domain, query, rules]);

  return (
    <section className="section-block">
      <div className="section-heading">
        <div>
          <p className="eyeline">Catalogo operativo</p>
          <h2>Reglas explicadas en lenguaje humano</h2>
        </div>
        <BookMarked size={28} />
      </div>
      <div className="table-toolbar">
        <label className="search-box">
          <Search size={17} />
          <input
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar regla, accion o pendiente..."
            value={query}
          />
        </label>
        <label className="filter-control compact-select">
          <span>Dominio</span>
          <select value={domain} onChange={(event) => setDomain(event.target.value)}>
            {domains.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="rules-grid">
        {visibleRules.map((rule) => (
          <article className="rule-card" key={`${rule.dominio}-${rule.regla}`}>
            <div>
              <span>{rule.dominio}</span>
              <strong>{rule.regla}</strong>
            </div>
            <p>{rule.descripcion}</p>
            <dl>
              <div>
                <dt>Severidad sugerida</dt>
                <dd>{rule.severidad_sugerida}</dd>
              </div>
              <div>
                <dt>Accion recomendada</dt>
                <dd>{rule.accion_recomendada}</dd>
              </div>
              <div>
                <dt>Falta confirmar</dt>
                <dd>{rule.falta_confirmar}</dd>
              </div>
            </dl>
          </article>
        ))}
      </div>
    </section>
  );
}
