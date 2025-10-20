import '../app/src/index.css';
import type { Story } from '@ladle/react';
import { AppShell } from '@/components/layout/AppShell';

export const Shell: Story = () => (
  <AppShell>
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Welcome</h2>
      <p className="text-muted-foreground">This is the application shell, with responsive sidebar and top navigation.</p>
    </div>
  </AppShell>
);
