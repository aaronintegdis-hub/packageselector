import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Home, Layers, Settings, FolderTree, BookOpen } from 'lucide-react';

interface SidebarProps {
  className?: string;
  onNavigate?: () => void;
}

const items = [
  { icon: Home, label: 'Dashboard' },
  { icon: Layers, label: 'Components' },
  { icon: FolderTree, label: 'Layouts' },
  { icon: BookOpen, label: 'Guidelines' },
  { icon: Settings, label: 'Settings' },
];

export function Sidebar({ className, onNavigate }: SidebarProps) {
  return (
    <aside className={cn('mc-panel h-[calc(100vh-64px)] sticky top-16 p-3', className)}>
      <div className="flex items-center gap-2 px-2 py-3">
        <div className="h-8 w-8 rounded bg-gradient-mc" />
        <div className="leading-tight">
          <div className="text-sm text-muted-foreground">Integrity</div>
          <div className="text-sm font-semibold">Mission Control</div>
        </div>
      </div>
      <div className="space-y-1 mt-2">
        {items.map(({ icon: Icon, label }) => (
          <Button
            key={label}
            variant="ghost"
            className="w-full justify-start text-muted-foreground hover:text-foreground"
            onClick={onNavigate}
          >
            <Icon className="mr-2 h-4 w-4" /> {label}
          </Button>
        ))}
      </div>
    </aside>
  );
}
