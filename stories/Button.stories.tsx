import '../app/src/index.css';
import type { Story } from '@ladle/react';
import { Button } from '@/components/ui/button';

export const Variants: Story = () => (
  <div className="space-x-2">
    <Button>Default</Button>
    <Button variant="secondary">Secondary</Button>
    <Button variant="outline">Outline</Button>
    <Button variant="ghost">Ghost</Button>
    <Button variant="destructive">Destructive</Button>
  </div>
);

export const Sizes: Story = () => (
  <div className="space-x-2">
    <Button size="sm">Small</Button>
    <Button>Default</Button>
    <Button size="lg">Large</Button>
    <Button size="icon" aria-label="Icon button">★</Button>
  </div>
);
