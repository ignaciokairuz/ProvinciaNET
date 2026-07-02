import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  DatabaseZap,
  FileWarning,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { countToChartData } from "../lib/audit";
import type { Inconsistency, Metrics, SourceFile, SyntheticScenario } from "../types";

const colors = ["#22A954", "#00AEC3", "#003087", "#5D6B82", "#9BA7B7", "#D8DEE8"];

type Props = {
  metrics: Metrics;
  sourceFiles: SourceFile[];
  scenarios: SyntheticScenario[];
  selectedIssue: Inconsistency | null;
  onOpenDetail: () => void;
};

export function Dashboard({ metrics, sourceFiles, scenarios, selectedIssue, onOpenDetail }: Props) {
  const byDomain = countToChartData(metrics.byDomain);
  const bySeverity = countToChartData(metrics.bySeverity);
  const byStatus = countToChartData(metrics.byStatus);

  return (
    <section className="dashboard-stack">
      <div className="kpi-grid">
        <KpiCard label="Total inconsistencias" value={metrics.totalInconsistencies} icon={FileWarning} tone="blue" />
        <KpiCard label="Altas" value={metrics.highSeverity} icon={AlertTriangle} tone="green" />
        <KpiCard label="Pendientes RRHH" value={metrics.pendingRrhh} icon={UsersRound} tone="cyan" />
        <KpiCard label="Dominios afectados" value={metrics.domainsAffected} icon={DatabaseZap} tone="blue" />
        <KpiCard label="Fuentes sin registros" value={metrics.emptySources} icon={CheckCircle2} tone="muted" />
      </div>

      <div className="dashboard-grid">
        <div className="chart-block large">
          <div className="chart-heading">
            <h3>Inconsistencias por dominio</h3>
            <span>Prioriza donde mirar primero</span>
          </div>
          <ResponsiveContainer height={280} width="100%">
            <BarChart data={byDomain}>
              <CartesianGrid stroke="#E7ECF3" vertical={false} />
              <XAxis dataKey="name" tickLine={false} />
              <YAxis allowDecimals={false} tickLine={false} />
              <Tooltip />
              <Bar dataKey="total" radius={[6, 6, 0, 0]}>
                {byDomain.map((entry, index) => (
                  <Cell fill={colors[index % colors.length]} key={entry.name} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-block">
          <div className="chart-heading">
            <h3>Severidad</h3>
            <span>Volumen por urgencia</span>
          </div>
          <ResponsiveContainer height={280} width="100%">
            <PieChart>
              <Pie data={bySeverity} dataKey="total" innerRadius={58} outerRadius={92} paddingAngle={3} nameKey="name">
                {bySeverity.map((entry, index) => (
                  <Cell fill={severityColor(entry.name, index)} key={entry.name} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-block">
          <div className="chart-heading">
            <h3>Reglas mas frecuentes</h3>
            <span>Controles que mas explican el error</span>
          </div>
          <div className="rule-list">
            {metrics.topRules.map((rule) => (
              <div className="rule-row" key={rule.regla}>
                <span>{rule.regla}</span>
                <strong>{rule.total}</strong>
              </div>
            ))}
          </div>
        </div>

        <div className="chart-block">
          <div className="chart-heading">
            <h3>Estado operativo</h3>
            <span>Seguimiento de resolucion</span>
          </div>
          <ResponsiveContainer height={240} width="100%">
            <BarChart data={byStatus} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid stroke="#E7ECF3" horizontal={false} />
              <XAxis allowDecimals={false} type="number" />
              <YAxis dataKey="name" type="category" width={120} />
              <Tooltip />
              <Bar dataKey="total" fill="#00AEC3" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-block">
          <div className="chart-heading">
            <h3>Fuentes cargadas</h3>
            <span>{sourceFiles.length} fuentes reconocidas</span>
          </div>
          <div className="source-list">
            {sourceFiles.slice(0, 8).map((source) => (
              <div className="source-row" key={`${source.archivo}-${source.hoja}`}>
                <span>{source.archivo ?? source.fileName}</span>
                <strong>{source.estado}</strong>
              </div>
            ))}
          </div>
        </div>

        <div className="detail-drawer-card">
          <div>
            <p className="eyeline">Caso seleccionado</p>
            <h3>{selectedIssue?.regla ?? "Sin seleccion"}</h3>
            <p>{selectedIssue?.comentario_rrhh ?? scenarios[0]?.descripcion}</p>
          </div>
          {selectedIssue && (
            <dl className="issue-definition">
              <div>
                <dt>Dominio</dt>
                <dd>{selectedIssue.dominio}</dd>
              </div>
              <div>
                <dt>Valor origen</dt>
                <dd>{selectedIssue.valor_origen}</dd>
              </div>
              <div>
                <dt>Valor esperado</dt>
                <dd>{selectedIssue.valor_esperado}</dd>
              </div>
            </dl>
          )}
          <button className="primary-button" onClick={onOpenDetail} type="button">
            Abrir detalle
            <ArrowUpRight size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}

function KpiCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  tone: string;
}) {
  return (
    <article className={`kpi-card ${tone}`}>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
      <Icon size={24} />
    </article>
  );
}

function severityColor(name: string, index: number) {
  if (name === "Alta") return "#22A954";
  if (name === "Media") return "#00AEC3";
  if (name === "Baja") return "#003087";
  if (name === "Informativa") return "#9BA7B7";
  return colors[index % colors.length];
}
