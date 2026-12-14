import { redirect } from 'next/navigation';
import { PAGE_ROUTES } from '@/shared/config';

export const dynamic = 'force-dynamic';

export default async function LegacyWebhooksRedirectPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = (await searchParams) ?? {};
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (typeof value === 'string' && value.length > 0) {
      query.set(key, value);
    } else if (Array.isArray(value)) {
      for (const item of value) {
        if (item) query.append(key, item);
      }
    }
  }
  const qs = query.toString();
  redirect(qs ? `${PAGE_ROUTES.ADMIN_CONNECTORS}?${qs}` : PAGE_ROUTES.ADMIN_CONNECTORS);
}
