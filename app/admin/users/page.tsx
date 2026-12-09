import type { Metadata } from 'next';
import AdminUsers from '@/components/admin-users';

export const metadata: Metadata = {
  title: 'User management | OiK Investment Limited',
  robots: { index: false, follow: false },
};

export default function AdminUsersPage() {
  return <AdminUsers />;
}
