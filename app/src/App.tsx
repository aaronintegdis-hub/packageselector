import { useState } from 'react';
import './index.css';
import { AppShell } from '@/components/layout/AppShell';
import { Stepper } from '@/components/stepper/Stepper';
import { DataPanel } from '@/components/panels/DataPanel';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';

export default function App() {
  const steps = [
    { id: 'style', label: 'Style' },
    { id: 'tier', label: 'Tier' },
    { id: 'options', label: 'Options' },
    { id: 'specs', label: 'Project Specs' },
    { id: 'install', label: 'Installation' },
    { id: 'contact', label: 'Contact' },
    { id: 'estimate', label: 'Estimate' },
  ];
  const [active, setActive] = useState(0);
  const [doors, setDoors] = useState(20);
  const [install, setInstall] = useState(false);

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold mc-gradient-text">Application Shell</h1>
          <p className="text-muted-foreground">Foundational layout primitives and controls.</p>
        </div>
        <Stepper steps={steps} activeIndex={active} onStepClick={(i) => setActive(i)} />

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          <DataPanel title="Project Specs" description="Shared form components aligned with DS">
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="int-doors">Approx. Interior Doors</Label>
                <Input
                  id="int-doors"
                  type="number"
                  inputMode="numeric"
                  value={doors}
                  onChange={(e) => setDoors(Number(e.target.value))}
                  aria-describedby="int-doors-desc"
                />
                <p id="int-doors-desc" className="text-xs text-muted-foreground">
                  Enter a number between 1 and 50.
                </p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="doors-slider">Adjust doors</Label>
                <div className="px-1">
                  <Slider id="doors-slider" min={1} max={50} value={[doors]} onValueChange={(v) => setDoors(v[0] ?? doors)} />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Switch id="install" checked={install} onCheckedChange={(v) => setInstall(Boolean(v))} />
                <Label htmlFor="install">Include Installation</Label>
              </div>
              <div className="pt-2">
                <Button>Primary Action</Button>
              </div>
            </div>
          </DataPanel>

          <DataPanel title="Cards" description="Visual containers">
            <div className="grid gap-3">
              <div className="mc-card p-4">Default Card</div>
              <div className="mc-panel p-4">Mission Panel with blur</div>
            </div>
          </DataPanel>

          <DataPanel title="Tokens" description="Gradients and elevation">
            <div className="grid gap-4">
              <div className="h-24 rounded-lg bg-gradient-mc" />
              <div className="h-24 rounded-lg bg-gradient-mc-accent" />
            </div>
          </DataPanel>
        </div>
      </div>
    </AppShell>
  );
}
