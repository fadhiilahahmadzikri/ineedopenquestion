import { redirect } from 'next/navigation';
import { PAGE_ROUTES } from '@/shared/config';

export function AdminLoginPage() {
  redirect(PAGE_ROUTES.SIGN_IN);
}
