from __future__ import annotations

import datetime as dt
import json
from collections import Counter
from pathlib import Path
from typing import Any

from openpyxl import load_workbook


ROOT = Path(__file__).resolve().parents[1]
INPUT_XLSX = ROOT / "data" / "input" / "Provincia_NET_Auditoria_Datos_MVP_v2.xlsx"
OUTPUTS = [
    ROOT / "src" / "data" / "audit-snapshot.json",
    ROOT / "public" / "data" / "audit-snapshot.json",
]

DETAIL_HEADERS = [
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
]


def clean(value: Any) -> Any:
    if value is None:
        return ""
    if isinstance(value, (dt.datetime, dt.date)):
        return value.isoformat()
    if isinstance(value, float) and value.is_integer():
        return int(value)
    return value


def row_is_empty(row: dict[str, Any]) -> bool:
    return all(value == "" for value in row.values())


def table_from_sheet(
    ws, required_headers: list[str], stop_at_first_blank: bool = False
) -> list[dict[str, Any]]:
    rows = [[clean(cell) for cell in row] for row in ws.iter_rows(values_only=True)]
    header_index = None
    headers: list[str] = []

    for index, row in enumerate(rows):
        normalized = [str(value).strip() for value in row]
        if all(header in normalized for header in required_headers):
            header_index = index
            headers = normalized
            break

    if header_index is None:
        return []

    records: list[dict[str, Any]] = []
    for raw_row in rows[header_index + 1 :]:
        record = {
            header: clean(raw_row[position]) if position < len(raw_row) else ""
            for position, header in enumerate(headers)
            if header
        }
        if row_is_empty(record):
            if stop_at_first_blank:
                break
            continue
        records.append(record)
    return records


def normalize_record(record: dict[str, Any], headers: list[str]) -> dict[str, str]:
    normalized: dict[str, str] = {}
    for header in headers:
        value = clean(record.get(header, ""))
        normalized[header] = str(value).strip()
    return normalized


def max_severity(values: list[str]) -> str:
    rank = {"Alta": 4, "Media": 3, "Baja": 2, "Informativa": 1}
    if not values:
        return "Informativa"
    return max(values, key=lambda item: rank.get(item, 0))


def build_extra_inconsistencies(personas: list[dict[str, Any]]) -> list[dict[str, str]]:
    templates = [
        ("General", "Header esperado faltante", "Alta", "El export de ausencias no trae la columna Estado.", "Columna Estado ausente", "Estado"),
        ("General", "Identificador no cruzable", "Media", "Registro sin Legajo ni CUIL utilizable.", "Legajo='' / CUIL=''", "Completar Legajo o CUIL"),
        ("General", "Duplicado por clave de auditoria", "Media", "Misma clave detectada dos veces.", "Legajo+tipo+fecha repetido", "Una sola fila por evento"),
        ("Sanciones", "Duplicado manual", "Media", "La planilla manual trae la misma sancion dos veces.", "Manual duplicado", "Conservar una carga valida"),
        ("Sanciones", "Duplicado sistema", "Media", "Visma trae dos registros con misma clave.", "Sistema duplicado", "Una sancion por clave"),
        ("Sanciones", "Tipo distinto", "Media", "Manual indica apercibimiento y sistema indica llamado de atencion.", "Manual=Apercibimiento", "Sistema=Llamado de Atencion"),
        ("Sanciones", "Suspension sin goce en revision especial", "Media", "Caso sujeto a ventana de espera definida por RRHH.", "Manual=Suspension sin goce", "Revisar despues de tolerancia"),
        ("Licencias", "Aprobada sin legajo", "Alta", "Licencia aprobada sin identificador cruzable.", "Estado=Aprobada / Legajo=''", "Legajo informado"),
        ("Licencias", "Fecha desde posterior a fecha hasta", "Alta", "Rango temporal imposible en licencia aprobada.", "Desde 2026-06-10", "Hasta >= Desde"),
        ("Licencias", "Dias no positivos", "Media", "Total de dias informado en cero o negativo.", "Total dias=0", "Total dias > 0"),
        ("Licencias", "Fecha faltante", "Media", "Licencia aprobada con fecha desde o hasta vacia.", "Hasta=''", "Fecha hasta informada"),
        ("Estudios", "Titulo sin equivalencia en diccionario", "Media", "El titulo no aparece en el diccionario de niveles.", "Diplomatura avanzada", "Equivalencia aprobada"),
        ("Estudios", "Titulo nivel inconsistente", "Media", "El titulo sugiere universitario pero figura como secundario.", "Licenciado / Secundario", "Nivel Universitario"),
        ("Estudios", "Formulario firmado sin identificador cruzable", "Alta", "Formulario valido sin CUIL ni Legajo.", "FIRMADO CONFORME sin ID", "CUIL o Legajo"),
        ("Domicilios", "CP distinto", "Alta", "TR y VP difieren en codigo postal.", "TR=1900", "VP=1878"),
        ("Domicilios", "Localidad distinta", "Media", "Misma calle y altura, localidad no coincide.", "TR=La Plata", "VP=Quilmes"),
        ("Domicilios", "Calle parecida pero no igual", "Media", "Normalizacion simple detecta similitud, no coincidencia exacta.", "Av San Martin", "Avenida San Martin"),
        ("Domicilios", "Numero distinto", "Alta", "Misma calle y localidad, distinta altura.", "TR=1234", "VP=1238"),
    ]
    extra: list[dict[str, str]] = []
    today = dt.date.today().isoformat()
    for index, template in enumerate(templates, start=1):
        person = personas[(index * 7) % len(personas)] if personas else {}
        dominio, regla, severidad, comentario, origen, esperado = template
        extra.append(
            {
                "id_inconsistencia": f"WEB-{index:04d}",
                "tipo_origen": "Demo web sintetica",
                "responsable_sugerido": {
                    "Domicilios": "RRHH - Legajos / Domicilios",
                    "Estudios": "RRHH - Capacitacion / Legajos",
                    "Licencias": "RRHH - Administracion de Personal",
                    "Sanciones": "RRHH - Relaciones Laborales",
                }.get(dominio, "RRHH - Datos Maestros"),
                "accion_sugerida": {
                    "Alta": "Corregir fuente oficial o confirmar excepcion antes de cerrar.",
                    "Media": "Revisar con responsable y documentar criterio aplicado.",
                }.get(severidad, "Monitorear y confirmar si requiere accion."),
                "es_demo": "SI",
                "fecha_deteccion": today,
                "requiere_confirmacion": "SI",
                "dominio": dominio,
                "regla": regla,
                "severidad": severidad,
                "legajo_norm": str(person.get("legajo_norm", "")),
                "cuil_norm": str(person.get("cuil_norm", "")),
                "archivo": "SINTETICO_WEB_DEMO",
                "hoja": "escenarios_web",
                "fila": str(100 + index),
                "valor_origen": origen,
                "valor_esperado": esperado,
                "estado": "Pendiente RRHH" if severidad == "Alta" else "Revision manual",
                "comentario_rrhh": comentario,
            }
        )
    return extra


def sanitize_detail_rows(
    rows: list[dict[str, str]], personas: list[dict[str, Any]]
) -> list[dict[str, str]]:
    sanitized: list[dict[str, str]] = []
    for index, row in enumerate(rows):
        clean_row = dict(row)
        if personas and clean_row.get("legajo_norm"):
            person = personas[index % len(personas)]
            clean_row["legajo_norm"] = str(person.get("legajo_norm", ""))
            clean_row["cuil_norm"] = str(person.get("cuil_norm", ""))
        clean_row["tipo_origen"] = (
            "Demo sintetica"
            if "Demo" in clean_row.get("tipo_origen", "")
            else "Demo sintetica derivada"
        )
        clean_row["es_demo"] = "SI"
        clean_row["archivo"] = (
            clean_row.get("archivo")
            if clean_row.get("archivo") == "SINTETICO_DEMO"
            else "SINTETICO_DEMO"
        )
        clean_row["hoja"] = (
            clean_row.get("hoja")
            if "demo" in clean_row.get("hoja", "").lower()
            else "escenarios_sinteticos"
        )
        clean_row["fila"] = str(index + 2)
        if "Fuente real" in clean_row.get("comentario_rrhh", ""):
            clean_row["comentario_rrhh"] = (
                "Caso sintetico basado en una regla de auditoria; no contiene datos reales."
            )
        sanitized.append(clean_row)
    return sanitized


def build_metrics(
    inconsistencies: list[dict[str, str]], source_files: list[dict[str, Any]]
) -> dict[str, Any]:
    by_domain = Counter(item.get("dominio", "Sin dominio") for item in inconsistencies)
    by_severity = Counter(item.get("severidad", "Sin severidad") for item in inconsistencies)
    by_status = Counter(item.get("estado", "Sin estado") for item in inconsistencies)
    by_rule = Counter(item.get("regla", "Sin regla") for item in inconsistencies)
    pending = sum(
        1
        for item in inconsistencies
        if item.get("estado") not in {"Corregida", "Cerrada", "Excepcion controlada"}
    )
    return {
        "totalInconsistencies": len(inconsistencies),
        "highSeverity": by_severity.get("Alta", 0),
        "pendingRrhh": pending,
        "domainsAffected": len([domain for domain, count in by_domain.items() if count > 0]),
        "emptySources": sum(
            1 for item in source_files if "Sin registros" in str(item.get("estado", ""))
        ),
        "byDomain": dict(by_domain),
        "bySeverity": dict(by_severity),
        "byStatus": dict(by_status),
        "topRules": [
            {"regla": rule, "total": total} for rule, total in by_rule.most_common(8)
        ],
    }


def main() -> None:
    if not INPUT_XLSX.exists():
        print(f"Input workbook not found, keeping existing JSON snapshots: {INPUT_XLSX}")
        return

    wb = load_workbook(INPUT_XLSX, read_only=True, data_only=True)
    raw_detail = [
        normalize_record(row, DETAIL_HEADERS)
        for row in table_from_sheet(wb["Detalle"], ["id_inconsistencia", "dominio", "regla"])
    ]
    rules = table_from_sheet(wb["Catalogo Reglas"], ["dominio", "regla", "descripcion"])
    source_files = table_from_sheet(
        wb["Insumos"],
        ["fuente", "archivo", "filas_datos", "estado"],
        stop_at_first_blank=True,
    )
    personas = table_from_sheet(
        wb["Data Sample"],
        ["legajo_norm", "cuil_norm", "persona"],
        stop_at_first_blank=True,
    )
    scenarios = table_from_sheet(
        wb["Data Sample"],
        ["escenario", "dominio", "regla"],
        stop_at_first_blank=True,
    )

    detail = sanitize_detail_rows(raw_detail, personas)
    inconsistencies = detail + build_extra_inconsistencies(personas)
    by_person = Counter(item.get("legajo_norm", "") for item in inconsistencies)
    severities_by_person: dict[str, list[str]] = {}
    for item in inconsistencies:
        severities_by_person.setdefault(item.get("legajo_norm", ""), []).append(
            item.get("severidad", "Informativa")
        )

    enriched_personas = []
    for persona in personas:
        legajo = str(persona.get("legajo_norm", ""))
        enriched = {key: clean(value) for key, value in persona.items() if key}
        enriched["cant_inconsistencias"] = by_person.get(legajo, 0)
        enriched["severidad_maxima"] = max_severity(severities_by_person.get(legajo, []))
        enriched_personas.append(enriched)

    snapshot = {
        "schemaVersion": "1.0",
        "generatedAt": dt.datetime.now().isoformat(timespec="seconds"),
        "sourceWorkbook": "Snapshot sintetico derivado de Excel v2",
        "dataPolicy": "Demo sintetica: no publicar datos reales en GitHub Pages.",
        "metrics": build_metrics(inconsistencies, source_files),
        "inconsistencies": inconsistencies,
        "ruleCatalog": rules,
        "personas": enriched_personas,
        "sourceFiles": source_files,
        "syntheticScenarios": scenarios,
    }

    for output in OUTPUTS:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(
            json.dumps(snapshot, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        print(f"Wrote {output.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
