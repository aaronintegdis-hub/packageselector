import Link from 'next/link';
import { constants } from '@acme/shared';
import env from '../env';

export default function HomePage() {
  return (
    <main style={{ padding: 24, fontFamily: 'system-ui, sans-serif' }}>
      <h1>Acme Web</h1>
      <p>Shared constant: {constants.appName}</p>
      <p>
        API URL from env: <code>{env.NEXT_PUBLIC_API_URL}</code>
      </p>
      <p>
        <Link href="https://nextjs.org">Learn Next.js</Link>
      </p>
    </main>
  );
}
