"use client";

interface PaginationControlsProps {
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
}

export function PaginationControls({ page, pageCount, onChange }: PaginationControlsProps) {
  if (pageCount <= 1) return null;

  return (
    <nav aria-label="Paginación" className="flex items-center justify-between gap-3 pt-3">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-200 disabled:opacity-40"
      >
        Anterior
      </button>
      <span className="text-xs text-slate-400">
        Página {page} de {pageCount}
      </span>
      <button
        type="button"
        disabled={page >= pageCount}
        onClick={() => onChange(page + 1)}
        className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-200 disabled:opacity-40"
      >
        Siguiente
      </button>
    </nav>
  );
}
