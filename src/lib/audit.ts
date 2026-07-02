import JSZip from "jszip";
import readXlsxFile, { type Sheet } from "read-excel-file/browser";
import writeXlsxFile, { type SheetData } from "write-excel-file/browser";
import type {
  AuditSnapshot,
  Inconsistency,
  Metrics,
  Persona,
  RuleCatalogItem,
  SourceFile,
  SyntheticScenario,
  UploadReport,
} from "../types";

type WorkbookLike = {
  name: string;
  sheets: Sheet[];
};

const DETAIL_HEADERS = [
  "id_inconsistencia",
  "tipo_origen",
  "responsable_sugerido",
  "accion_sugerida",
  "es_demo",
  "fecha_deteccion",
  "requiere_confirmacion",
  "dominio",
  "regla",
  "severidad",
  "legajo_norm",
  "cuil_norm",
  "archivo",
  "hoja",
  "fila",
  "valor_origen",
  "valor_esperado",
  "estado",
  "comentario_rrhh",
] as const;

const RULE_FALLBACKS: RuleCatalogItem[] = [
  {
    dominio: "General",
    regla: "Fuente sin registros cargados",
    descripcion: "El archivo existe, pero no trae filas reales para auditar.",
    severidad_sugerida: "Informativa",
    accion_recomendada: "Solicitar export real o confirmar que es plantilla.",
    falta_confirmar: "Layout oficial de cada reporte.",
  },
  {
    dominio: "General",
    regla: "Header esperado faltante",
    descripcion: "Una columna necesaria para auditar no aparece en el archivo.",
    severidad_sugerida: "Alta",
    accion_recomendada: "Pedir export correcto o ajustar el mapeo.",
    falta_confirmar: "Columnas obligatorias por fuente.",
  },
  {
    dominio: "General",
    regla: "Identificador no cruzable",
    descripcion: "El registro no trae Legajo ni CUIL utilizable.",
    severidad_sugerida: "Media",
    accion_recomendada: "Completar identificador o revisar manualmente.",
    falta_confirmar: "Identificador oficial del proceso.",
  },
];

const EXPECTED_HEADERS: Record<string, string[]> = {
  Sanciones: ["legajo", "fecha"],
  Licencias: ["legajo", "estado", "fecha"],
  Estudios: ["estado"],
  Domicilios: ["calle", "localidad"],
};

const DOMAIN_BY_FILENAME: Array<[RegExp, string]> = [
  [/sancion|sanci[oó]n|auditor/i, "Sanciones"],
  [/ausencia|licencia|resultado/i, "Licencias"],
  [/estudio|educ/i, "Estudios"],
  [/domicilio|direccion|direcci[oó]n/i, "Domicilios"],
];

export function countToChartData(counts: Record<string, number>): Array<{ name: string; total: number }> {
  return Object.entries(counts)
    .map(([name, total]) => ({ name, total }))
    .sort((a, b) => b.total - a.total);
}

export function deriveMetrics(inconsistencies: Inconsistency[], sourceFiles: SourceFile[]): Metrics {
  const byDomain = countBy(inconsistencies, "dominio");
  const bySeverity = countBy(inconsistencies, "severidad");
  const byStatus = countBy(inconsistencies, "estado");
  const byRule = countBy(inconsistencies, "regla");
  const topRules = Object.entries(byRule)
    .map(([regla, total]) => ({ regla, total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);

  return {
    totalInconsistencies: inconsistencies.length,
    highSeverity: bySeverity.Alta ?? 0,
    pendingRrhh: inconsistencies.filter(
      (item) => !["Corregida", "Cerrada", "Excepcion controlada"].includes(item.estado),
    ).length,
    domainsAffected: Object.keys(byDomain).length,
    emptySources: sourceFiles.filter((item) => String(item.estado).includes("Sin registros")).length,
    byDomain,
    bySeverity,
    byStatus,
    topRules,
  };
}

export async function buildSnapshotFromFiles(
  files: File[],
  seed: AuditSnapshot,
): Promise<{ snapshot: AuditSnapshot; report: UploadReport }> {
  const buffers: Array<{ name: string; data: ArrayBuffer }> = [];
  const ignoredFiles: string[] = [];

  for (const file of files) {
    if (file.name.toLowerCase().endsWith(".zip")) {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const entries = Object.values(zip.files).filter(
        (entry) => !entry.dir && /\.(xlsx|xlsm|xls)$/i.test(entry.name),
      );
      for (const entry of entries) {
        buffers.push({ name: entry.name.split("/").pop() ?? entry.name, data: await entry.async("arraybuffer") });
      }
      continue;
    }

    if (/\.(xlsx|xlsm|xls)$/i.test(file.name)) {
      buffers.push({ name: file.name, data: await file.arrayBuffer() });
    } else {
      ignoredFiles.push(file.name);
    }
  }

  if (buffers.length === 0) {
    return {
      snapshot: seed,
      report: {
        loadedFiles: [],
        ignoredFiles,
        mode: "seed",
        message: "No se detectaron Excel validos. Se mantiene la demo sintetica precargada.",
      },
    };
  }

  const workbooks: WorkbookLike[] = [];
  for (const item of buffers) {
    workbooks.push({ name: item.name, sheets: await readXlsxFile(item.data) });
  }

  const master = workbooks.find((item) => item.sheets.some((sheet) => sheet.sheet === "Detalle"));
  if (master) {
    const snapshot = parseMasterWorkbook(master.name, master.sheets, seed);
    return {
      snapshot,
      report: {
        loadedFiles: buffers.map((item) => item.name),
        ignoredFiles,
        mode: "master-workbook",
        message: "Se cargo un workbook maestro. El dashboard fue recalculado desde Detalle y Catalogo Reglas.",
      },
    };
  }

  const snapshot = parseRawSources(workbooks, seed);
  return {
    snapshot,
    report: {
      loadedFiles: buffers.map((item) => item.name),
      ignoredFiles,
      mode: "raw-sources",
      message: "Se simulo el pipeline completo desde archivos fuente: headers, normalizacion, reglas e inconsistencias.",
    },
  };
}

export function exportCsv(rows: Inconsistency[], fileName: string): void {
  const headers = [...DETAIL_HEADERS];
  const csv = [
    headers.join(","),
    ...rows.map((row) => headers.map((header) => csvCell(row[header] ?? "")).join(",")),
  ].join("\n");
  downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), fileName);
}

export function exportXlsx(rows: Inconsistency[], fileName: string): Promise<void> {
  const headers = [...DETAIL_HEADERS];
  const data: SheetData = [
    headers.map((header) => ({ value: header, fontWeight: "bold", backgroundColor: "#F4F4F4" })),
    ...rows.map((row) => headers.map((header) => ({ value: String(row[header] ?? "") }))),
  ];
  return writeXlsxFile(data, { sheet: "Detalle" }).toFile(fileName);
}

export function exportSnapshot(snapshot: AuditSnapshot): void {
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" });
  downloadBlob(blob, "provincia-net-audit-snapshot.json");
}

function parseMasterWorkbook(name: string, sheets: Sheet[], seed: AuditSnapshot): AuditSnapshot {
  const inconsistencies = rowsFromSheet(sheets, "Detalle", ["id_inconsistencia", "dominio", "regla"])
    .map((row) => normalizeInconsistency(row, name))
    .filter((row) => row.id_inconsistencia && row.dominio);
  const ruleCatalog = rowsFromSheet(sheets, "Catalogo Reglas", ["dominio", "regla", "descripcion"]) as RuleCatalogItem[];
  const personas = rowsFromSheet(sheets, "Data Sample", ["legajo_norm", "cuil_norm", "persona"]) as unknown as Persona[];
  const sourceFiles = rowsFromSheet(
    sheets,
    "Insumos",
    ["fuente", "archivo", "filas_datos", "estado"],
    true,
  ) as unknown as SourceFile[];
  const syntheticScenarios = rowsFromSheet(
    sheets,
    "Data Sample",
    ["escenario", "dominio", "regla"],
    true,
  ) as SyntheticScenario[];

  return {
    ...seed,
    generatedAt: new Date().toISOString(),
    sourceWorkbook: name,
    inconsistencies,
    ruleCatalog: ruleCatalog.length ? ruleCatalog : seed.ruleCatalog,
    personas: enrichPersonas(personas.length ? personas : seed.personas, inconsistencies),
    sourceFiles,
    syntheticScenarios: syntheticScenarios.length ? syntheticScenarios : seed.syntheticScenarios,
    metrics: deriveMetrics(inconsistencies, sourceFiles),
  };
}

function parseRawSources(
  workbooks: WorkbookLike[],
  seed: AuditSnapshot,
): AuditSnapshot {
  const sourceFiles: SourceFile[] = [];
  const inconsistencies: Inconsistency[] = [];
  const today = new Date().toISOString().slice(0, 10);
  let id = 1;

  for (const source of workbooks) {
    const domain = domainFromName(source.name);
    const firstSheet = source.sheets[0]?.sheet ?? "Hoja 1";
    const rows = source.sheets[0]?.data ?? [];
    const headers = (rows[0] ?? []).map((value) => normalizeText(value));
    const dataRows = rows.slice(1).filter((row) => row.some((cell) => String(cell ?? "").trim()));
    const sourceFile: SourceFile = {
      fileName: source.name,
      archivo: source.name,
      hoja: firstSheet,
      filasData: dataRows.length,
      filas_datos: dataRows.length,
      estado: dataRows.length ? "OK - Carga local" : "Sin registros",
      dominio: domain,
      notas: "Archivo procesado en navegador; no se sube al servidor.",
    };
    sourceFiles.push(sourceFile);

    if (!dataRows.length) {
      inconsistencies.push(
        issue(id++, today, domain, "Fuente sin registros cargados", "Informativa", source.name, firstSheet, "", "0 filas", "Export con datos reales"),
      );
      continue;
    }

    for (const expected of EXPECTED_HEADERS[domain] ?? []) {
      if (!headers.some((header) => header.includes(expected))) {
        inconsistencies.push(
          issue(
            id++,
            today,
            "General",
            "Header esperado faltante",
            "Alta",
            source.name,
            firstSheet,
            "",
            `Falta header: ${expected}`,
            `Columna equivalente a ${expected}`,
          ),
        );
      }
    }

    const seenKeys = new Set<string>();
    dataRows.slice(0, 80).forEach((row, index) => {
      const rowText = row.map((cell) => String(cell ?? "")).join(" | ");
      const legajo = valueByHeader(headers, row, ["legajo"]);
      const cuil = valueByHeader(headers, row, ["cuil"]);
      const estado = normalizeText(valueByHeader(headers, row, ["estado"]));
      const fechaDesde = valueByHeader(headers, row, ["fecha desde", "desde"]);
      const fechaHasta = valueByHeader(headers, row, ["fecha hasta", "hasta"]);
      const key = [legajo, cuil, estado, fechaDesde, fechaHasta].join("|");

      if (!legajo && !cuil) {
        inconsistencies.push(
          issue(
            id++,
            today,
            domain,
            "Identificador no cruzable",
            "Media",
            source.name,
            firstSheet,
            String(index + 2),
            rowText.slice(0, 140),
            "Legajo o CUIL",
          ),
        );
      }

      if (seenKeys.has(key) && key.replace(/\|/g, "")) {
        inconsistencies.push(
          issue(
            id++,
            today,
            domain,
            "Duplicado por clave de auditoria",
            "Media",
            source.name,
            firstSheet,
            String(index + 2),
            key,
            "Una fila por clave",
          ),
        );
      }
      seenKeys.add(key);

      if (domain === "Licencias" && estado.includes("aprobada") && fechaDesde && fechaHasta) {
        const start = Date.parse(String(fechaDesde));
        const end = Date.parse(String(fechaHasta));
        if (!Number.isNaN(start) && !Number.isNaN(end) && start > end) {
          inconsistencies.push(
            issue(
              id++,
              today,
              domain,
              "Fecha desde posterior a fecha hasta",
              "Alta",
              source.name,
              firstSheet,
              String(index + 2),
              `Desde=${fechaDesde}`,
              `Hasta >= ${fechaDesde}`,
            ),
          );
        }
      }

      if (domain === "Estudios" && estado.includes("firmado conforme") && !legajo && !cuil) {
        inconsistencies.push(
          issue(
            id++,
            today,
            domain,
            "Formulario firmado sin identificador cruzable",
            "Alta",
            source.name,
            firstSheet,
            String(index + 2),
            "FIRMADO CONFORME sin identificador",
            "CUIL o Legajo",
          ),
        );
      }
    });
  }

  if (inconsistencies.length < 6) {
    seed.syntheticScenarios.slice(0, 6).forEach((scenario) => {
      inconsistencies.push(
        issue(
          id++,
          today,
          scenario.dominio,
          scenario.regla,
          scenario.regla.includes("faltante") ? "Alta" : "Media",
          "SIMULACION_LOCAL",
          "escenarios",
          "",
          scenario.valor_origen,
          scenario.valor_esperado,
        ),
      );
    });
  }

  const personas = enrichPersonas(seed.personas, inconsistencies);
  return {
    ...seed,
    generatedAt: new Date().toISOString(),
    sourceWorkbook: "Carga local multiple",
    sourceFiles,
    inconsistencies,
    personas,
    metrics: deriveMetrics(inconsistencies, sourceFiles),
  };
}

function rowsFromSheet(
  sheets: Sheet[],
  sheetName: string,
  required: string[],
  stopAtFirstBlank = false,
): Array<Record<string, string>> {
  const rows = sheets.find((sheet) => sheet.sheet === sheetName)?.data;
  if (!rows) return [];
  const headerIndex = rows.findIndex((row) => required.every((header) => row.map(String).includes(header)));
  if (headerIndex < 0) return [];
  const headers = rows[headerIndex].map((value) => String(value ?? "").trim());
  const records: Array<Record<string, string>> = [];

  for (const row of rows.slice(headerIndex + 1)) {
    const record: Record<string, string> = {};
    headers.forEach((header, index) => {
      if (header) record[header] = formatCell(row[index]);
    });
    const empty = Object.values(record).every((value) => !String(value).trim());
    if (empty && stopAtFirstBlank) break;
    if (!empty) records.push(record);
  }
  return records;
}

function normalizeInconsistency(row: Record<string, string>, sourceName: string): Inconsistency {
  const normalized = DETAIL_HEADERS.reduce((acc, header) => {
    acc[header] = String(row[header] ?? "").trim();
    return acc;
  }, {} as Inconsistency) satisfies Inconsistency;
  if (!normalized.archivo) normalized.archivo = sourceName;
  return normalized;
}

function enrichPersonas(personas: Persona[], inconsistencies: Inconsistency[]): Persona[] {
  return personas.map((persona) => {
    const personaLegajo = String(persona.legajo_norm ?? "").trim();
    const personaCuil = String(persona.cuil_norm ?? "").trim();
    const seen = new Map<string, Inconsistency>();

    inconsistencies.forEach((item) => {
      const issueLegajo = String(item.legajo_norm ?? "").trim();
      const issueCuil = String(item.cuil_norm ?? "").trim();
      const matchByLegajo = Boolean(personaLegajo && issueLegajo === personaLegajo);
      const matchByCuil = Boolean(personaCuil && issueCuil === personaCuil);
      if (matchByLegajo || matchByCuil) seen.set(item.id_inconsistencia, item);
    });

    const items = [...seen.values()];
    return {
      ...persona,
      cant_inconsistencias: items.length,
      severidad_maxima: maxSeverity(items.map((item) => item.severidad)),
    };
  });
}

function issue(
  numericId: number,
  today: string,
  dominio: string,
  regla: string,
  severidad: string,
  archivo: string,
  hoja: string,
  fila: string,
  valorOrigen: string,
  valorEsperado: string,
): Inconsistency {
  return {
    id_inconsistencia: `UP-${numericId.toString().padStart(4, "0")}`,
    tipo_origen: "Carga local en navegador",
    responsable_sugerido: ownerForDomain(dominio),
    accion_sugerida: severityAction(severidad),
    es_demo: "SI",
    fecha_deteccion: today,
    requiere_confirmacion: severidad === "Informativa" ? "NO" : "SI",
    dominio,
    regla,
    severidad,
    legajo_norm: "",
    cuil_norm: "",
    archivo,
    hoja,
    fila,
    valor_origen: valorOrigen,
    valor_esperado: valorEsperado,
    estado: severidad === "Informativa" ? "Esperando insumo completo" : "Pendiente RRHH",
    comentario_rrhh: "Detectado durante la simulacion local del proceso completo.",
  };
}

function countBy<T extends Record<string, unknown>>(items: T[], key: keyof T): Record<string, number> {
  return items.reduce<Record<string, number>>((acc, item) => {
    const value = String(item[key] ?? "Sin dato");
    acc[value] = (acc[value] ?? 0) + 1;
    return acc;
  }, {});
}

function normalizeText(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function formatCell(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value ?? "").trim();
}

function valueByHeader(headers: string[], row: unknown[], candidates: string[]): string {
  const index = headers.findIndex((header) => candidates.some((candidate) => header.includes(candidate)));
  return index >= 0 ? formatCell(row[index]) : "";
}

function domainFromName(name: string): string {
  return DOMAIN_BY_FILENAME.find(([pattern]) => pattern.test(name))?.[1] ?? "General";
}

function ownerForDomain(domain: string): string {
  return (
    {
      Sanciones: "RRHH - Relaciones Laborales",
      Licencias: "RRHH - Administracion de Personal",
      Estudios: "RRHH - Capacitacion / Legajos",
      Domicilios: "RRHH - Legajos / Domicilios",
      General: "RRHH - Datos Maestros",
    }[domain] ?? "RRHH - Datos Maestros"
  );
}

function severityAction(severity: string): string {
  if (severity === "Alta") return "Corregir fuente oficial o confirmar excepcion antes de cerrar.";
  if (severity === "Media") return "Revisar con responsable y documentar criterio aplicado.";
  return "Monitorear y confirmar si requiere accion.";
}

function maxSeverity(values: string[]): string {
  const rank: Record<string, number> = { Alta: 4, Media: 3, Baja: 2, Informativa: 1 };
  return values.sort((a, b) => (rank[b] ?? 0) - (rank[a] ?? 0))[0] ?? "Informativa";
}

function csvCell(value: unknown): string {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
