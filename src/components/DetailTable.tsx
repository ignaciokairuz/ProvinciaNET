import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from "@tanstack/react-table";
import { Download, FileSpreadsheet, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { exportCsv, exportXlsx } from "../lib/audit";
import type { Inconsistency } from "../types";

const columnHelper = createColumnHelper<Inconsistency>();

type Props = {
  rows: Inconsistency[];
  selectedIssue: Inconsistency | null;
  onSelectIssue: (issue: Inconsistency) => void;
};

export function DetailTable({ rows, selectedIssue, onSelectIssue }: Props) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState("");

  const columns = useMemo(
    () => [
      columnHelper.accessor("id_inconsistencia", { header: "ID" }),
      columnHelper.accessor("dominio", { header: "Dominio" }),
      columnHelper.accessor("regla", { header: "Regla" }),
      columnHelper.accessor("severidad", {
        header: "Severidad",
        cell: (info) => <span className={`chip severity-${info.getValue().toLowerCase()}`}>{info.getValue()}</span>,
      }),
      columnHelper.accessor("estado", {
        header: "Estado",
        cell: (info) => <span className="chip status-chip">{info.getValue()}</span>,
      }),
      columnHelper.accessor("responsable_sugerido", { header: "Responsable" }),
      columnHelper.accessor("archivo", { header: "Archivo" }),
      columnHelper.accessor("fila", { header: "Fila" }),
    ],
    [],
  );

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  const visibleRows = table.getFilteredRowModel().rows.map((row) => row.original);
  const detail = selectedIssue ?? visibleRows[0] ?? null;

  return (
    <section className="detail-layout">
      <div className="table-panel">
        <div className="table-toolbar">
          <label className="search-box">
            <Search size={17} />
            <input
              onChange={(event) => setGlobalFilter(event.target.value)}
              placeholder="Buscar por regla, legajo, archivo, valor..."
              value={globalFilter}
            />
          </label>
          <div className="table-actions">
            <button className="ghost-button" onClick={() => exportCsv(visibleRows, "detalle-inconsistencias.csv")} type="button">
              <Download size={16} />
              CSV
            </button>
            <button className="ghost-button" onClick={() => exportXlsx(visibleRows, "detalle-inconsistencias.xlsx")} type="button">
              <FileSpreadsheet size={16} />
              Excel
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <th key={header.id} onClick={header.column.getToggleSortingHandler()}>
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      <span className="sort-mark">
                        {header.column.getIsSorted() === "asc" ? " Asc" : header.column.getIsSorted() === "desc" ? " Desc" : ""}
                      </span>
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr
                  className={detail?.id_inconsistencia === row.original.id_inconsistencia ? "selected" : ""}
                  key={row.id}
                  onClick={() => onSelectIssue(row.original)}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <aside className="issue-drawer">
        {detail ? (
          <>
            <p className="eyeline">{detail.id_inconsistencia}</p>
            <h2>{detail.regla}</h2>
            <span className={`chip severity-${detail.severidad.toLowerCase()}`}>{detail.severidad}</span>
            <dl className="issue-definition">
              <div>
                <dt>Dominio</dt>
                <dd>{detail.dominio}</dd>
              </div>
              <div>
                <dt>Responsable sugerido</dt>
                <dd>{detail.responsable_sugerido}</dd>
              </div>
              <div>
                <dt>Accion sugerida</dt>
                <dd>{detail.accion_sugerida}</dd>
              </div>
              <div>
                <dt>Origen</dt>
                <dd>{detail.archivo} / {detail.hoja} / fila {detail.fila}</dd>
              </div>
              <div>
                <dt>Valor origen</dt>
                <dd>{detail.valor_origen}</dd>
              </div>
              <div>
                <dt>Valor esperado</dt>
                <dd>{detail.valor_esperado}</dd>
              </div>
              <div>
                <dt>Comentario</dt>
                <dd>{detail.comentario_rrhh}</dd>
              </div>
            </dl>
          </>
        ) : (
          <p>No hay inconsistencias con los filtros actuales.</p>
        )}
      </aside>
    </section>
  );
}
