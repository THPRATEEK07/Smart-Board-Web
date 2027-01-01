import { Dialog } from '../../shared/ui';
import { InstallButton } from '../../shared/ui/InstallButton';

export interface HelpDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const TIPS = [
  {
    title: 'Writing & colours',
    text: 'Tap Pen twice (or tap when selected) to switch between Pen, Pencil, Marker, Highlighter, Laser pointer, and Text. Change colour, custom colour, opacity, or page grid right there.',
  },
  {
    title: 'Stylus & palm rejection',
    text: 'When you touch with a real stylus, "Draw with finger" automatically turns off so your hand can rest on the screen while your finger pans. Turn it back on any time inside Pen options.',
  },
  {
    title: 'Shapes, fills & custom polygons',
    text: 'Open Shapes to pick from Lines, 2D, 3D, or Maths tabs. Closed 2D and 3D shapes support optional fill colours and opacity. Drag either arm on an Angle from 0° to 360°.',
  },
  {
    title: 'Images & cropping',
    text: 'Add PNG, JPG, WebP, GIF, or SVG images by choosing a file, dragging and dropping, or pressing Ctrl/Cmd+V. Select an image and tap Crop to trim without losing the original.',
  },
  {
    title: 'Groups, layers & locks',
    text: 'Select items and open Arrange to Group/Ungroup, Lock/Unlock (protects against accidental erasing), or change Front/Back order.',
  },
  {
    title: 'Pages, PDFs & privacy',
    text: 'Everything saves automatically on this device. Open Pages to insert, duplicate, drag to reorder, or import a PDF to write over. When you use Search, only the words you search are sent to Wikimedia Commons, Openverse, or Wikipedia; images you add are saved locally so they work offline and in exports.',
  },
] as const;

const SHORTCUTS = [
  ['P / E / V / H', 'Pen / Eraser / Select / Hand'],
  ['Ctrl/Cmd + Z', 'Undo on this page'],
  ['Ctrl/Cmd + Shift + Z', 'Redo on this page'],
  ['Ctrl/Cmd + C / V', 'Copy / Paste (board item or image)'],
  ['Ctrl/Cmd + D', 'Duplicate selection'],
  ['Ctrl/Cmd + G', 'Group selected items'],
  ['Ctrl/Cmd + Shift + G', 'Ungroup selection'],
  ['Delete / Backspace', 'Delete selected items'],
  ['PageUp / PageDown / Arrows', 'Previous / Next page in Present mode'],
] as const;

export function HelpDialog({ open, onOpenChange }: HelpDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="SKETORA help & quick guide"
      description="Plain-English tips for teaching smoothly on a laptop, panel, tablet, or phone. A product of Wavesites."
      className="max-w-xl"
    >
      <div className="flex max-h-[68dvh] flex-col gap-4 overflow-y-auto pr-1">
        <div className="flex flex-col gap-2.5">
          {TIPS.map((tip) => (
            <section
              key={tip.title}
              className="rounded-md border border-border bg-surface-muted p-3"
            >
              <h3 className="m-0 text-sm font-bold text-ink">{tip.title}</h3>
              <p className="m-0 mt-1 text-sm text-ink-muted">{tip.text}</p>
            </section>
          ))}
        </div>

        <section aria-label="Install offline app" className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface p-3">
          <div className="min-w-0">
            <h3 className="m-0 text-sm font-bold text-ink">Work offline</h3>
            <p className="m-0 text-xs text-ink-muted">
              Install SKETORA on this device for instant launch without internet.
            </p>
          </div>
          <InstallButton variant="secondary" />
        </section>

        <section aria-label="Keyboard shortcuts">
          <h3 className="m-0 mb-2 text-sm font-bold text-ink">Keyboard shortcuts</h3>
          <div className="overflow-hidden rounded-md border border-border">
            <table className="w-full border-collapse text-sm">
              <tbody>
                {SHORTCUTS.map(([keys, desc]) => (
                  <tr key={keys} className="border-b border-border last:border-b-0">
                    <td className="bg-surface-muted px-3 py-2 font-mono text-xs font-bold text-ink">
                      {keys}
                    </td>
                    <td className="px-3 py-2 text-ink-muted">{desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </Dialog>
  );
}
