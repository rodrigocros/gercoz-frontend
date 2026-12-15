'use client';

import { usePathname, useRouter } from 'next/navigation';

const FICHA_FALLBACK = /^\/fichas\/([^/]+)\/revisoes\/[^/]+/;
const FICHA_DETAIL_FALLBACK = /^\/fichas\/[^/]+/;

/** Rota de retorno quando não há histórico de navegação no navegador. */
export const adminBackFallback = (pathname: string | null): string => {
  if (!pathname) return '/modulos';

  if (pathname === '/fichas' || pathname === '/fichas/') return '/modulos';

  const revisionMatch = pathname.match(FICHA_FALLBACK);
  if (revisionMatch) return `/fichas/${revisionMatch[1]}`;

  if (FICHA_DETAIL_FALLBACK.test(pathname)) return '/fichas';

  return '/modulos';
};

export default function AdminBackLink() {
  const router = useRouter();
  const pathname = usePathname();

  const handleClick = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
      return;
    }
    router.push(adminBackFallback(pathname));
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="flex items-center gap-1 text-sm text-gray-500 transition-colors hover:text-gray-800"
    >
      ← Voltar
    </button>
  );
}
