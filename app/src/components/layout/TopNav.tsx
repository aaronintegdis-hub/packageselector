import { Button } from '@/components/ui/button';
import { Moon, Sun, Menu } from 'lucide-react';
import { useEffect, useState } from 'react';

export function TopNav({ onMenu }: { onMenu?: () => void }) {
  const [dark, setDark] = useState(true);

  useEffect(() => {
    const root = window.document.documentElement;
    if (dark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [dark]);

  return (
    <header className="sticky top-0 z-50 h-16 w-full border-b bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-full items-center justify-between gap-3 px-4 lg:px-6">
        <div className="flex items-center gap-2">
          <Button className="lg:hidden" size="icon" variant="ghost" aria-label="Open sidebar" onClick={onMenu}>
            <Menu className="h-5 w-5" />
          </Button>
          <div className="text-sm">Integrity</div>
          <div className="ml-2 text-lg font-semibold">
            <span className="mc-gradient-text">Design System</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button size="icon" variant="ghost" aria-label={dark ? 'Use light theme' : 'Use dark theme'} onClick={() => setDark((v) => !v)}>
            {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>
        </div>
      </div>
    </header>
  );
}
