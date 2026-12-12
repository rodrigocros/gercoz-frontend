import Link from 'next/link';
import TrialForm from './components/trial-form';

export default function NovoEnsaioPage() {
  return (
    <div>
      <header className="mx-auto w-full max-w-xl space-y-1 px-4 pt-4 sm:px-6 sm:pt-6">
        <Link
          href="/rendimento?aba=ensaios"
          className="text-sm text-muted-foreground hover:underline"
        >
          ← Rendimento
        </Link>
        <h1 className="text-2xl font-bold">Novo ensaio</h1>
        <p className="text-sm text-gray-500">AF-R07 — massas em kg</p>
      </header>

      <TrialForm />
    </div>
  );
}
