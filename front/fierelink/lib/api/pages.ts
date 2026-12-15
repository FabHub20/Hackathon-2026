import "server-only";

// The API returns at most 500 items per request.
const PAGE_SIZE = 500;

/** Every item of a paginated list, fetched page by page. */
export async function allPages<T>(page: (limit: number, offset: number) => Promise<T[]>): Promise<T[]> {
  const items: T[] = [];
  for (;;) {
    const batch = await page(PAGE_SIZE, items.length);
    items.push(...batch);
    if (batch.length < PAGE_SIZE) return items;
  }
}
