# Provincia NET - RRHH Gestion de inconsistencias Tu Recibo / Visma

Webapp estatica para presentar una demo funcional de auditoria de datos de RRHH. La app reemplaza al Excel como superficie principal de demostracion y conserva un pipeline local para regenerar el snapshot desde el workbook v2 cuando este disponible en la maquina del usuario.

## Que hace

- Muestra un dashboard ejecutivo con inconsistencias por dominio, severidad, estado y reglas frecuentes.
- Permite cargar uno o varios Excel, o un ZIP con Excel, desde el navegador.
- Si se carga el workbook maestro v2, recalcula la demo desde las hojas `Detalle`, `Catalogo Reglas`, `Data Sample` e `Insumos`.
- Si se cargan fuentes crudas, simula el pipeline completo: fuentes, headers, normalizacion, reglas e inconsistencias.
- Permite descargar el detalle filtrado en CSV o XLSX.
- Incluye ficha por persona con busqueda por `Legajo` o `CUIL`.
- Explica reglas y conceptos sin exponer datos reales.

## Politica de datos

La version publicada en GitHub Pages usa solo datos sinteticos. Los XLSX reales no se commitean ni se publican. Los archivos reales que un usuario cargue se procesan localmente en su navegador y no se suben a ningun servidor.

## Stack

- React + Vite + TypeScript.
- `read-excel-file` para lectura de Excel en navegador.
- `write-excel-file` para exportacion XLSX.
- `jszip` para ZIPs.
- `recharts` para graficos.
- `@tanstack/react-table` para tabla operativa.
- GitHub Actions + GitHub Pages para deploy.

## Comandos

```bash
npm install
npm run export:data
npm run dev
npm run build
```

## Deploy GitHub Pages

El workflow `.github/workflows/deploy-pages.yml` publica automaticamente al hacer push a `main`.

Antes de publicar, confirmar en GitHub:

1. Settings -> Pages.
2. Source: GitHub Actions.
3. Ejecutar el workflow `Deploy GitHub Pages`.

## Archivos relevantes

- `data/input/Provincia_NET_Auditoria_Datos_MVP_v2.xlsx`: workbook local opcional para regenerar JSON; esta ignorado por Git por privacidad.
- `src/data/audit-snapshot.json`: snapshot usado por la app.
- `public/data/audit-snapshot.json`: snapshot descargable/debug.
- `scripts/export_audit_snapshot.py`: regenerador Excel -> JSON.
