export type Severity = "Alta" | "Media" | "Baja" | "Informativa" | string;

export type Inconsistency = {
  id_inconsistencia: string;
  tipo_origen: string;
  responsable_sugerido: string;
  accion_sugerida: string;
  es_demo: string;
  fecha_deteccion: string;
  requiere_confirmacion: string;
  dominio: string;
  regla: string;
  severidad: Severity;
  legajo_norm: string;
  cuil_norm: string;
  archivo: string;
  hoja: string;
  fila: string;
  valor_origen: string;
  valor_esperado: string;
  estado: string;
  comentario_rrhh: string;
};

export type RuleCatalogItem = {
  dominio: string;
  regla: string;
  descripcion: string;
  severidad_sugerida: Severity;
  accion_recomendada: string;
  falta_confirmar: string;
};

export type Persona = {
  legajo_norm: string;
  cuil_norm: string;
  persona: string;
  email: string;
  sector: string;
  locacion: string;
  domicilio_tr: string;
  domicilio_vp: string;
  ultima_licencia_demo: string;
  fecha_licencia_demo: string;
  cant_estudios_vp: number | string;
  cant_sanciones_auditadas: number | string;
  cant_inconsistencias: number;
  severidad_maxima: Severity;
};

export type SourceFile = {
  fuente?: string;
  archivo?: string;
  fileName?: string;
  hoja?: string;
  filas_datos?: number | string;
  filasData?: number;
  columnas_utiles?: number | string;
  estado: string;
  dominio?: string;
  notas?: string;
};

export type SyntheticScenario = {
  escenario: string;
  dominio: string;
  regla: string;
  descripcion: string;
  valor_origen: string;
  valor_esperado: string;
};

export type ChartCount = {
  name: string;
  total: number;
};

export type Metrics = {
  totalInconsistencies: number;
  highSeverity: number;
  pendingRrhh: number;
  domainsAffected: number;
  emptySources: number;
  byDomain: Record<string, number>;
  bySeverity: Record<string, number>;
  byStatus: Record<string, number>;
  topRules: Array<{ regla: string; total: number }>;
};

export type AuditSnapshot = {
  schemaVersion: string;
  generatedAt: string;
  sourceWorkbook: string;
  dataPolicy: string;
  metrics: Metrics;
  inconsistencies: Inconsistency[];
  ruleCatalog: RuleCatalogItem[];
  personas: Persona[];
  sourceFiles: SourceFile[];
  syntheticScenarios: SyntheticScenario[];
};

export type UploadReport = {
  loadedFiles: string[];
  ignoredFiles: string[];
  mode: "master-workbook" | "raw-sources" | "seed";
  message: string;
};
