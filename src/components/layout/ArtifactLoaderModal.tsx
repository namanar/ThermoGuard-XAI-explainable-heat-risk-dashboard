/**
 * Artifact Loader Modal
 */

import { useState, useCallback, useRef } from 'react';
import { X } from 'lucide-react';

interface ArtifactLoaderModalProps {
  open: boolean;
  onClose: () => void;
  onLoad: (kaggleRaw: unknown, gridRaw: unknown) => string[];
  onReset: () => string[];
}

export function ArtifactLoaderModal({ open, onClose, onLoad, onReset }: ArtifactLoaderModalProps) {
  const [kaggleFile, setKaggleFile] = useState<File | null>(null);
  const [gridFile, setGridFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [success, setSuccess] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback((files: FileList | null) => {
    if (!files) return;
    const arr = Array.from(files);
    for (const f of arr) {
      if (f.name.includes('kaggle')) setKaggleFile(f);
      else if (f.name.includes('grid')) setGridFile(f);
    }
    setSuccess(null);
    setErrors([]);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  }, [handleFiles]);

  const handleLoad = useCallback(async () => {
    setErrors([]);
    setSuccess(null);
    if (!kaggleFile || !gridFile) {
      setErrors(['Both kaggle_artifact.json and grid_predictor.json are required.']);
      return;
    }
    const t0 = performance.now();
    try {
      const kaggleRaw = JSON.parse(await kaggleFile.text());
      const gridRaw = JSON.parse(await gridFile.text());
      const errs = onLoad(kaggleRaw, gridRaw);
      const dt = (performance.now() - t0).toFixed(1);
      if (errs.length > 0) {
        setErrors(errs);
      } else {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const k = kaggleRaw as any;
        const cities = Array.isArray(k?.cities_loaded) ? k.cities_loaded.length : 0;
        const events = cities * 2;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const g = gridRaw as any;
        const gridPoints = Array.isArray(g?.score) ? g.score.length : 0;
        setSuccess(`Loaded ${kaggleFile.name} + ${gridFile.name}: ${cities} cities, ${events} events, ${gridPoints} grid points in ${dt} ms.`);
        setTimeout(() => onClose(), 1500);
      }
    } catch (e) {
      setErrors([`Failed to parse JSON: ${e instanceof Error ? e.message : String(e)}`]);
    }
  }, [kaggleFile, gridFile, onLoad, onClose]);

  const handleReset = useCallback(() => {
    setErrors([]);
    setSuccess(null);
    const errs = onReset();
    if (errs.length > 0) setErrors(errs);
    else {
      setSuccess('Reset to bundled data.');
      setKaggleFile(null);
      setGridFile(null);
      setTimeout(() => onClose(), 1000);
    }
  }, [onReset, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/80 backdrop-blur-sm">
      <div className="bg-surface-1 border border-hairline rounded-panel p-6 w-full max-w-lg space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-[16px] font-semibold text-ink">Load model artifacts</h3>
          <button onClick={onClose} className="text-ink-muted hover:text-ink">
            <X size={18} />
          </button>
        </div>

        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${dragging ? 'border-accent bg-accent/5' : 'border-hairline'}`}
        >
          <p className="text-[13px] text-ink-muted mb-2">Drag and drop JSON files here, or</p>
          <button
            onClick={() => inputRef.current?.click()}
            className="px-3 py-1.5 bg-accent-deep text-ink rounded-md text-[13px] font-medium"
          >
            Choose files
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".json"
            multiple
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
        </div>

        <div className="space-y-2 text-[13px]">
          <div className="flex items-center gap-2">
            <span className="text-ink-muted">kaggle_artifact.json:</span>
            <span className="text-ink">{kaggleFile?.name ?? 'not selected'}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-ink-muted">grid_predictor.json:</span>
            <span className="text-ink">{gridFile?.name ?? 'not selected'}</span>
          </div>
        </div>

        {errors.length > 0 && (
          <div className="bg-risk-4/10 border border-risk-4/40 rounded-md p-3 space-y-1">
            {errors.map((e, i) => (
              <p key={i} className="text-[12px] text-risk-4">{e}</p>
            ))}
          </div>
        )}

        {success && (
          <div className="bg-risk-1/10 border border-risk-1/40 rounded-md p-3">
            <p className="text-[12px] text-risk-1">{success}</p>
          </div>
        )}

        <div className="flex justify-between gap-2">
          <button onClick={handleReset} className="px-3 py-1.5 bg-canvas border border-hairline rounded-md text-[13px] text-ink-muted">
            Reset to bundled data
          </button>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-3 py-1.5 bg-canvas border border-hairline rounded-md text-[13px] text-ink-muted">
              Cancel
            </button>
            <button onClick={handleLoad} className="px-3 py-1.5 bg-accent-deep text-ink rounded-md text-[13px] font-medium">
              Load
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}