import { FileArchive, UploadCloud } from "lucide-react";
import { useRef, useState } from "react";
import { buildSnapshotFromFiles } from "../lib/audit";
import type { AuditSnapshot, UploadReport } from "../types";

type Props = {
  seed: AuditSnapshot;
  uploadReport: UploadReport;
  onLoaded: (snapshot: AuditSnapshot, report: UploadReport) => void;
};

export function UploadPanel({ seed, uploadReport, onLoaded }: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setLoading(true);
    setError("");
    try {
      const result = await buildSnapshotFromFiles(Array.from(files), seed);
      onLoaded(result.snapshot, result.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo leer la carga.");
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <section className="upload-panel">
      <div className="upload-copy">
        <FileArchive size={22} />
        <div>
          <strong>Simulador de carga RRHH</strong>
          <p>{uploadReport.message}</p>
          {uploadReport.loadedFiles.length > 0 && (
            <small>{uploadReport.loadedFiles.length} archivo(s) procesado(s) localmente.</small>
          )}
        </div>
      </div>
      <div className="upload-actions">
        {error && <span className="upload-error">{error}</span>}
        <input
          accept=".xlsx,.xlsm,.xls,.zip"
          hidden
          multiple
          onChange={(event) => onFiles(event.target.files)}
          ref={inputRef}
          type="file"
        />
        <button className="primary-button" disabled={loading} onClick={() => inputRef.current?.click()} type="button">
          <UploadCloud size={17} />
          {loading ? "Procesando..." : "Cargar Excel / ZIP"}
        </button>
      </div>
    </section>
  );
}
