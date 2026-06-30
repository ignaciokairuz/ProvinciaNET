import {
  BarChart3,
  BookOpen,
  Database,
  FileSearch,
  HelpCircle,
  LayoutDashboard,
  RefreshCw,
  UserRoundSearch,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import seedSnapshot from "./data/audit-snapshot.json";
import { Dashboard } from "./components/Dashboard";
import { DetailTable } from "./components/DetailTable";
import { HelpDrawer } from "./components/HelpDrawer";
import { InicioView } from "./components/InicioView";
import { PersonaView } from "./components/PersonaView";
import { RulesView } from "./components/RulesView";
import { UploadPanel } from "./components/UploadPanel";
import { deriveMetrics, exportSnapshot } from "./lib/audit";
import type { AuditSnapshot, Inconsistency, UploadReport } from "./types";

type View = "Inicio" | "Dashboard" | "Detalle" | "Ficha Persona" | "Catalogo Reglas";

const initialSnapshot = seedSnapshot as AuditSnapshot;
const viewNames: View[] = ["Inicio", "Dashboard", "Detalle", "Ficha Persona", "Catalogo Reglas"];

const navItems: Array<{ view: View; icon: LucideIcon }> = [
  { view: "Inicio", icon: LayoutDashboard },
  { view: "Dashboard", icon: BarChart3 },
  { view: "Detalle", icon: FileSearch },
  { view: "Ficha Persona", icon: UserRoundSearch },
  { view: "Catalogo Reglas", icon: BookOpen },
];

function App() {
  const [snapshot, setSnapshot] = useState<AuditSnapshot>(initialSnapshot);
  const [activeView, setActiveView] = useState<View>("Dashboard");
  const [selectedIssue, setSelectedIssue] = useState<Inconsistency | null>(
    initialSnapshot.inconsistencies[0] ?? null,
  );
  const [domainFilter, setDomainFilter] = useState("Todos");
  const [severityFilter, setSeverityFilter] = useState("Todas");
  const [statusFilter, setStatusFilter] = useState("Todos");
  const [uploadReport, setUploadReport] = useState<UploadReport>({
    loadedFiles: [],
    ignoredFiles: [],
    mode: "seed",
    message: "Demo sintetica precargada desde el Excel v2.",
  });
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    const syncHash = () => {
      const hash = decodeURIComponent(window.location.hash.replace("#", ""));
      if (viewNames.includes(hash as View)) setActiveView(hash as View);
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  const filteredInconsistencies = useMemo(() => {
    return snapshot.inconsistencies.filter((item) => {
      const domainOk = domainFilter === "Todos" || item.dominio === domainFilter;
      const severityOk = severityFilter === "Todas" || item.severidad === severityFilter;
      const statusOk = statusFilter === "Todos" || item.estado === statusFilter;
      return domainOk && severityOk && statusOk;
    });
  }, [domainFilter, severityFilter, snapshot.inconsistencies, statusFilter]);

  const filteredMetrics = useMemo(() => {
    return deriveMetrics(filteredInconsistencies, snapshot.sourceFiles);
  }, [filteredInconsistencies, snapshot.sourceFiles]);

  const domains = useMemo(
    () => ["Todos", ...Array.from(new Set(snapshot.inconsistencies.map((item) => item.dominio))).sort()],
    [snapshot.inconsistencies],
  );
  const severities = useMemo(
    () => ["Todas", ...Array.from(new Set(snapshot.inconsistencies.map((item) => item.severidad))).sort()],
    [snapshot.inconsistencies],
  );
  const statuses = useMemo(
    () => ["Todos", ...Array.from(new Set(snapshot.inconsistencies.map((item) => item.estado))).sort()],
    [snapshot.inconsistencies],
  );

  const resetDemo = () => {
    setSnapshot(initialSnapshot);
    setSelectedIssue(initialSnapshot.inconsistencies[0] ?? null);
    setDomainFilter("Todos");
    setSeverityFilter("Todas");
    setStatusFilter("Todos");
    setUploadReport({
      loadedFiles: [],
      ignoredFiles: [],
      mode: "seed",
      message: "Demo sintetica precargada desde el Excel v2.",
    });
  };

  const goToView = (view: View) => {
    setActiveView(view);
    window.history.replaceState(null, "", `#${encodeURIComponent(view)}`);
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-block">
          <img src={`${import.meta.env.BASE_URL}logo-PNET-copyright.svg`} alt="Provincia NET" />
          <span>RRHH Data Quality</span>
        </div>

        <nav className="nav-list" aria-label="Navegacion principal">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                className={activeView === item.view ? "nav-item active" : "nav-item"}
                key={item.view}
                onClick={() => goToView(item.view)}
                type="button"
              >
                <Icon size={18} />
                <span>{item.view}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-note">
          <Database size={18} />
          <p>Publicacion solo con data sintetica. Los Excel reales se procesan localmente en el navegador.</p>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <p className="eyeline">Provincia NET</p>
            <h1>RRHH Gestion de inconsistencias Tu Recibo / Visma</h1>
          </div>
          <div className="topbar-actions">
            <button className="ghost-button" onClick={resetDemo} type="button">
              <RefreshCw size={16} />
              Demo inicial
            </button>
            <button className="primary-button" onClick={() => exportSnapshot(snapshot)} type="button">
              Descargar snapshot
            </button>
          </div>
        </header>

        <UploadPanel
          seed={initialSnapshot}
          onLoaded={(nextSnapshot, report) => {
            setSnapshot(nextSnapshot);
            setSelectedIssue(nextSnapshot.inconsistencies[0] ?? null);
            setUploadReport(report);
            setActiveView("Dashboard");
          }}
          uploadReport={uploadReport}
        />

        <section className="filters-row" aria-label="Filtros principales">
          <FilterSelect label="Dominio" value={domainFilter} values={domains} onChange={setDomainFilter} />
          <FilterSelect label="Severidad" value={severityFilter} values={severities} onChange={setSeverityFilter} />
          <FilterSelect label="Estado" value={statusFilter} values={statuses} onChange={setStatusFilter} />
          <div className="filter-summary">
            <strong>{filteredInconsistencies.length}</strong>
            <span>inconsistencias visibles</span>
          </div>
        </section>

        {activeView === "Inicio" && <InicioView snapshot={snapshot} />}
        {activeView === "Dashboard" && (
          <Dashboard
            metrics={filteredMetrics}
            sourceFiles={snapshot.sourceFiles}
            scenarios={snapshot.syntheticScenarios}
            selectedIssue={selectedIssue}
            onOpenDetail={() => setActiveView("Detalle")}
          />
        )}
        {activeView === "Detalle" && (
          <DetailTable
            rows={filteredInconsistencies}
            selectedIssue={selectedIssue}
            onSelectIssue={setSelectedIssue}
          />
        )}
        {activeView === "Ficha Persona" && (
          <PersonaView personas={snapshot.personas} inconsistencies={snapshot.inconsistencies} />
        )}
        {activeView === "Catalogo Reglas" && <RulesView rules={snapshot.ruleCatalog} />}
      </main>

      <button
        aria-label="Abrir ayuda"
        className="floating-help"
        onClick={() => setHelpOpen(true)}
        type="button"
      >
        <HelpCircle size={22} />
      </button>
      <HelpDrawer open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}

function FilterSelect({
  label,
  value,
  values,
  onChange,
}: {
  label: string;
  value: string;
  values: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="filter-control">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {values.map((item) => (
          <option value={item} key={item}>
            {item}
          </option>
        ))}
      </select>
    </label>
  );
}

export default App;
