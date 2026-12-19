import Link from "next/link";

export const customerPageSize = 25;
const maxPage = 10001;

export function customerPage(value: string | undefined) {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= maxPage ? page : 1;
}

export function AdminCustomerPagination({ href, page, next }: { href: string; page: number; next: boolean }) {
  return (
    <nav aria-label="Paginação" className="flex gap-4 text-sm font-semibold underline">
      {page > 1 && <Link href={href + "?pagina=" + (page - 1)}>Anterior</Link>}
      {next && page < maxPage && <Link href={href + "?pagina=" + (page + 1)}>Próxima</Link>}
    </nav>
  );
}
