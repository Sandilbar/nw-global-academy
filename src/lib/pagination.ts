/** Parse ?page= & compute limit/offset. */
export function getPage(searchParams: Record<string, string | string[] | undefined>, perPage = 20) {
  const raw = Number(Array.isArray(searchParams.page) ? searchParams.page[0] : searchParams.page);
  const page = Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : 1;
  return { page, perPage, limit: perPage, offset: (page - 1) * perPage };
}

export function sp(searchParams: Record<string, string | string[] | undefined>, key: string): string {
  const v = searchParams[key];
  return (Array.isArray(v) ? v[0] : v) ?? "";
}
