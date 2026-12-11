'use client';

import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import { useAuth } from '@/hooks/useAuth';

function DashboardHeader() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  async function handleSignOut() {
    try {
      await signOut();
    } catch {
      // non-critical
    } finally {
      router.replace('/login');
    }
  }

  function navClass(href: string) {
    const active = pathname.startsWith(href);
    return `text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 rounded px-1 py-0.5 ${
      active ? 'text-gray-900' : 'text-gray-500 hover:text-gray-900'
    }`;
  }

  return (
    <header className="sticky top-0 z-30 border-b border-gray-200 bg-white px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
      <div className="flex items-center gap-6">
        <Link href="/documents" className="font-semibold text-gray-900 tracking-tight">
          ViralLens
        </Link>
        <nav className="flex items-center gap-4" aria-label="Main navigation">
          <Link href="/documents" className={navClass('/documents')}>
            Documents
          </Link>
          <Link href="/chat" className={navClass('/chat')}>
            Chat
          </Link>
        </nav>
      </div>

      <div className="flex items-center gap-3">
        <span className="hidden sm:block text-xs text-gray-400 truncate max-w-[180px]">
          {user?.email}
        </span>
        <button
          onClick={handleSignOut}
          className="text-sm text-gray-600 hover:text-gray-900 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 rounded px-1"
        >
          Sign out
        </button>
      </div>
    </header>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <div className="min-h-screen flex flex-col bg-gray-50">
        <DashboardHeader />
        <main className="flex-1">{children}</main>
      </div>
    </ProtectedRoute>
  );
}
