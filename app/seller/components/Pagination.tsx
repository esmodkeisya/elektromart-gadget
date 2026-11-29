type PaginationProps = {
  summary: string;
  page?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
};

export default function Pagination({
  summary,
  page = 1,
  totalPages = 1,
  onPageChange,
}: PaginationProps) {
  const pages = Array.from({ length: Math.max(1, totalPages) }, (_, index) => index + 1);
  const setPage = (next: number) => {
    if (next < 1 || next > totalPages || next === page) return;
    onPageChange?.(next);
  };

  return (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-[13px] text-seller-muted">
      <span className="min-w-0 break-words">{summary}</span>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setPage(page - 1)}
          disabled={page <= 1}
          aria-label="Sebelumnya"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E8F1] bg-white text-seller-ink disabled:cursor-not-allowed disabled:opacity-40"
        >
          ‹
        </button>
        {pages.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setPage(value)}
            aria-current={value === page ? "page" : undefined}
            className={`flex h-8 w-8 items-center justify-center rounded-lg border text-seller-ink ${
              value === page
                ? "border-seller-navy bg-seller-navy text-white"
                : "border-[#E4E8F1] bg-white"
            }`}
          >
            {value}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setPage(page + 1)}
          disabled={page >= totalPages}
          aria-label="Berikutnya"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E8F1] bg-white text-seller-ink disabled:cursor-not-allowed disabled:opacity-40"
        >
          ›
        </button>
      </div>
    </div>
  );
}
