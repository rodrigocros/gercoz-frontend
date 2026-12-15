import AdminBackLink from '@/components/admin-back-link';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="flex h-10 items-center border-b bg-white px-4">
        <AdminBackLink />
      </div>
      {children}
    </>
  );
}
