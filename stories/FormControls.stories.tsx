import '../app/src/index.css';
import type { Story } from '@ladle/react';
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';

export const Controls: Story = () => {
  const [value, setValue] = useState(10);
  const [checked, setChecked] = useState(false);
  return (
    <div className="max-w-md space-y-4">
      <div className="grid gap-2">
        <Label htmlFor="name">Name</Label>
        <Input id="name" placeholder="Your name" />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="range">Range ({value})</Label>
        <Slider id="range" min={0} max={100} value={[value]} onValueChange={(v) => setValue(v[0] ?? value)} />
      </div>
      <div className="flex items-center gap-3">
        <Switch id="toggle" checked={checked} onCheckedChange={setChecked} />
        <Label htmlFor="toggle">Enable something</Label>
      </div>
    </div>
  );
};
