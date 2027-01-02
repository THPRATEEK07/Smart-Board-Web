import { ChevronDown, Image as ImageIcon, Search, X } from 'lucide-react';
import type { WireframeNode } from '../../core/model';
import { resolveFontFamilyCss } from '../text/fontCatalog';
import { WireframeIconGlyph } from './WireframeIcons';

function parseNumbers(text: string | undefined, fallback: number[]): number[] {
  if (!text) return fallback;
  const nums = text
    .split(/[,\s]+/)
    .map((s) => Number.parseFloat(s))
    .filter((n) => Number.isFinite(n) && n >= 0);
  return nums.length >= 2 ? nums : fallback;
}

function parseLines(text: string | undefined, fallback: string[]): string[] {
  if (!text) return fallback;
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  return lines.length > 0 ? lines : fallback;
}

function BarChartSvg({ values, accent }: { values: number[]; accent: string }) {
  const max = Math.max(1, ...values);
  const w = 220;
  const h = 92;
  const gap = 8;
  const barW = Math.max(6, (w - gap * (values.length - 1)) / values.length);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-full w-full" aria-hidden="true">
      <line x1="0" y1={h - 2} x2={w} y2={h - 2} stroke="#CBD5E1" strokeWidth="1.5" />
      {values.map((v, i) => {
        const bh = Math.max(4, (v / max) * (h - 14));
        return (
          <rect
            key={i}
            x={i * (barW + gap)}
            y={h - 2 - bh}
            width={barW}
            height={bh}
            rx="3"
            fill={accent}
            opacity={0.78 + (i % 2) * 0.18}
          />
        );
      })}
    </svg>
  );
}

function LineChartSvg({ values, accent }: { values: number[]; accent: string }) {
  const max = Math.max(1, ...values);
  const w = 220;
  const h = 92;
  const pts = values.map((v, i) => {
    const x = values.length === 1 ? w / 2 : (i / (values.length - 1)) * (w - 8) + 4;
    const y = h - 8 - (v / max) * (h - 18);
    return { x, y };
  });
  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const area = `${d} L ${pts[pts.length - 1]?.x ?? w} ${h - 4} L ${pts[0]?.x ?? 0} ${h - 4} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-full w-full" aria-hidden="true">
      <path d={area} fill={accent} opacity="0.14" />
      <path d={d} fill="none" stroke={accent} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {pts.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="3.5" fill="#FFFFFF" stroke={accent} strokeWidth="2" />
      ))}
    </svg>
  );
}

function PieChartSvg({ values }: { values: number[] }) {
  const colors = ['#1D5CD7', '#16A34A', '#F59E0B', '#7C3AED', '#DC2626'];
  const total = Math.max(1, values.reduce((a, b) => a + b, 0));
  const r = 34;
  const c = 2 * Math.PI * r;
  const slices = values.map((v, i) => {
    const startVal = values.slice(0, i).reduce((a, b) => a + b, 0);
    return {
      dash: (v / total) * c,
      offset: (startVal / total) * c,
      color: colors[i % colors.length],
    };
  });
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
      {slices.map((s, i) => (
        <circle
          key={i}
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={s.color}
          strokeWidth="16"
          strokeDasharray={`${s.dash} ${c - s.dash}`}
          strokeDashoffset={-s.offset}
          transform="rotate(-90 50 50)"
        />
      ))}
    </svg>
  );
}

export function WireframeNodeContent({
  node,
  editing,
}: {
  node: WireframeNode;
  editing: boolean;
}) {
  const fontFamily = resolveFontFamilyCss(node.fontFamily);
  const commonStyle: React.CSSProperties = {
    fontFamily,
    fontSize: node.fontSize,
    fontWeight: node.fontWeight === 'bold' ? 700 : 400,
    textAlign: node.textAlign,
    color: node.textColor,
    padding: node.padding,
    gap: node.gap,
    backgroundColor: node.fillColor === 'transparent' ? 'transparent' : node.fillColor,
    borderColor: node.borderColor,
    borderWidth: node.borderWidth,
    borderStyle: node.borderWidth > 0 ? node.borderStyle : 'none',
    borderRadius: node.borderRadius,
  };

  if (node.kind === 'frame') {
    return (
      <div
        className="relative h-full w-full overflow-hidden shadow-md"
        style={{
          backgroundColor: node.fillColor,
          borderColor: node.borderColor,
          borderWidth: Math.max(1.5, node.borderWidth),
          borderStyle: node.borderStyle,
          borderRadius: node.borderRadius,
        }}
      >
        <div
          className="absolute -top-7 left-0 flex max-w-full items-center gap-1.5 truncate text-xs font-bold text-ink-muted"
          style={{ fontFamily }}
        >
          <span className="truncate">{editing ? '' : node.text || node.name}</span>
          <span className="shrink-0 opacity-75">
            {Math.round(node.width)}×{Math.round(node.height)}
          </span>
        </div>
        {node.devicePreset === 'phone' ? (
          <div className="pointer-events-none mx-auto mt-2 h-1.5 w-16 rounded-full bg-slate-300" />
        ) : node.devicePreset === 'laptop' ? (
          <div className="pointer-events-none flex h-6 items-center gap-1.5 border-b border-slate-200 bg-slate-100 px-3">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          </div>
        ) : null}
      </div>
    );
  }

  if (node.kind === 'flow-decision') {
    return (
      <div className="relative flex h-full w-full items-center justify-center">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <polygon
            points="50,3 97,50 50,97 3,50"
            fill={node.fillColor}
            stroke={node.borderColor}
            strokeWidth={Math.max(1.5, node.borderWidth)}
            strokeDasharray={node.borderStyle === 'dashed' ? '5 4' : undefined}
          />
        </svg>
        <span
          className="relative z-10 max-w-[70%] truncate text-center leading-tight"
          style={{ fontFamily, fontSize: node.fontSize, fontWeight: node.fontWeight === 'bold' ? 700 : 500, color: node.textColor }}
        >
          {editing ? '' : node.text}
        </span>
      </div>
    );
  }

  if (node.kind === 'flow-database') {
    return (
      <div className="relative flex h-full w-full items-center justify-center">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <path
            d="M 4 18 A 46 12 0 0 1 96 18 L 96 82 A 46 12 0 0 1 4 82 Z"
            fill={node.fillColor}
            stroke={node.borderColor}
            strokeWidth={Math.max(1.5, node.borderWidth)}
          />
          <ellipse cx="50" cy="18" rx="46" ry="12" fill={node.fillColor} stroke={node.borderColor} strokeWidth={Math.max(1.5, node.borderWidth)} />
        </svg>
        <span
          className="relative z-10 mt-3 max-w-[82%] truncate text-center"
          style={{ fontFamily, fontSize: node.fontSize, fontWeight: node.fontWeight === 'bold' ? 700 : 500, color: node.textColor }}
        >
          {editing ? '' : node.text}
        </span>
      </div>
    );
  }

  if (node.kind === 'flow-io') {
    return (
      <div className="relative flex h-full w-full items-center justify-center">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <polygon
            points="16,4 97,4 84,96 3,96"
            fill={node.fillColor}
            stroke={node.borderColor}
            strokeWidth={Math.max(1.5, node.borderWidth)}
          />
        </svg>
        <span
          className="relative z-10 max-w-[74%] truncate text-center"
          style={{ fontFamily, fontSize: node.fontSize, fontWeight: node.fontWeight === 'bold' ? 700 : 500, color: node.textColor }}
        >
          {editing ? '' : node.text}
        </span>
      </div>
    );
  }

  if (node.kind === 'button-primary' || node.kind === 'button-secondary' || node.kind === 'badge' || node.kind === 'flow-process' || node.kind === 'flow-terminal') {
    return (
      <div className="flex h-full w-full items-center justify-center overflow-hidden shadow-xs" style={commonStyle}>
        <span className="truncate">{editing ? '' : node.text}</span>
      </div>
    );
  }

  if (node.kind === 'heading' || node.kind === 'text-block') {
    return (
      <div className="flex h-full w-full items-start overflow-hidden leading-snug" style={commonStyle}>
        <span className="w-full whitespace-pre-wrap break-words">{editing ? '' : node.text}</span>
      </div>
    );
  }

  if (node.kind === 'sticky') {
    return (
      <div className="flex h-full w-full flex-col overflow-hidden shadow-md" style={commonStyle}>
        <span className="whitespace-pre-wrap break-words leading-snug">{editing ? '' : node.text}</span>
      </div>
    );
  }

  if (node.kind === 'input' || node.kind === 'textarea') {
    return (
      <div className="flex h-full w-full flex-col justify-start gap-1 overflow-hidden" style={{ fontFamily, padding: 0 }}>
        {node.text && !editing ? (
          <span className="text-xs font-bold leading-none" style={{ color: node.textColor }}>
            {node.text}
          </span>
        ) : null}
        <div
          className="flex min-h-0 flex-1 items-start overflow-hidden"
          style={{
            backgroundColor: node.fillColor,
            borderColor: node.borderColor,
            borderWidth: node.borderWidth,
            borderStyle: node.borderStyle,
            borderRadius: node.borderRadius,
            padding: Math.max(8, node.padding),
            fontSize: node.fontSize,
            color: '#64748B',
          }}
        >
          <span className="truncate">{node.secondaryText ?? 'Enter text…'}</span>
        </div>
      </div>
    );
  }

  if (node.kind === 'search-bar') {
    return (
      <div className="flex h-full w-full items-center gap-2 overflow-hidden" style={commonStyle}>
        <Search className="h-4 w-4 shrink-0 opacity-60" aria-hidden="true" />
        <span className="truncate opacity-80">{editing ? '' : node.text}</span>
      </div>
    );
  }

  if (node.kind === 'dropdown') {
    return (
      <div className="flex h-full w-full items-center justify-between gap-2 overflow-hidden" style={commonStyle}>
        <span className="truncate">{editing ? '' : node.text}</span>
        <ChevronDown className="h-4 w-4 shrink-0 opacity-70" aria-hidden="true" />
      </div>
    );
  }

  if (node.kind === 'checkbox') {
    return (
      <div className="flex h-full w-full items-center gap-2.5 overflow-hidden" style={{ fontFamily, fontSize: node.fontSize, color: node.textColor, padding: node.padding }}>
        <span
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 text-xs font-bold"
          style={{
            borderColor: node.borderColor,
            backgroundColor: node.checked ? node.borderColor : '#FFFFFF',
            color: '#FFFFFF',
          }}
        >
          {node.checked ? '✓' : ''}
        </span>
        <span className="truncate">{editing ? '' : node.text}</span>
      </div>
    );
  }

  if (node.kind === 'radio') {
    return (
      <div className="flex h-full w-full items-center gap-2.5 overflow-hidden" style={{ fontFamily, fontSize: node.fontSize, color: node.textColor, padding: node.padding }}>
        <span
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 bg-white"
          style={{ borderColor: node.borderColor }}
        >
          {node.checked ? (
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: node.borderColor }} />
          ) : null}
        </span>
        <span className="truncate">{editing ? '' : node.text}</span>
      </div>
    );
  }

  if (node.kind === 'toggle') {
    return (
      <div className="flex h-full w-full items-center justify-between gap-2 overflow-hidden" style={{ fontFamily, fontSize: node.fontSize, color: node.textColor, padding: node.padding }}>
        <span className="truncate">{editing ? '' : node.text}</span>
        <span
          className="inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors"
          style={{
            backgroundColor: node.checked ? node.borderColor : '#CBD5E1',
            justifyContent: node.checked ? 'flex-end' : 'flex-start',
          }}
        >
          <span className="h-5 w-5 rounded-full bg-white shadow-xs" />
        </span>
      </div>
    );
  }

  if (node.kind === 'navbar') {
    const links = (node.secondaryText ?? '')
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    return (
      <div className="flex h-full w-full items-center justify-between gap-3 overflow-hidden" style={commonStyle}>
        <span className="truncate font-bold">{editing ? '' : node.text}</span>
        <div className="flex shrink-0 items-center gap-3 text-xs font-normal opacity-80">
          {links.slice(0, 4).map((l, i) => (
            <span key={i} className="truncate">{l}</span>
          ))}
        </div>
      </div>
    );
  }

  if (node.kind === 'bottom-nav') {
    const tabs = parseLines(node.text, ['Home', 'Search', 'Profile']);
    return (
      <div className="grid h-full w-full items-center overflow-hidden" style={{ ...commonStyle, gridTemplateColumns: `repeat(${Math.min(5, tabs.length)}, minmax(0, 1fr))` }}>
        {tabs.slice(0, 5).map((label, i) => (
          <div key={i} className={`flex flex-col items-center gap-0.5 truncate ${i === 0 ? 'font-bold text-accent' : 'opacity-70'}`}>
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            <span className="max-w-full truncate text-[11px]">{label}</span>
          </div>
        ))}
      </div>
    );
  }

  if (node.kind === 'sidebar') {
    const items = parseLines(node.secondaryText, ['Overview', 'Projects', 'Settings']);
    return (
      <div className="flex h-full w-full flex-col overflow-hidden" style={commonStyle}>
        <span className="mb-1 truncate text-base font-bold">{editing ? '' : node.text}</span>
        <div className="flex flex-col" style={{ gap: Math.max(4, node.gap) }}>
          {items.map((item, i) => (
            <div
              key={i}
              className={`truncate rounded-md px-2.5 py-1.5 text-sm ${
                i === 0 ? 'bg-accent/15 font-bold text-accent' : 'font-normal opacity-80'
              }`}
            >
              {item}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (node.kind === 'tabs') {
    const tabs = parseLines(node.text, ['Overview', 'Details', 'Settings']);
    return (
      <div className="flex h-full w-full items-stretch overflow-hidden" style={{ ...commonStyle, padding: 4 }}>
        {tabs.slice(0, 6).map((tab, i) => (
          <div
            key={i}
            className={`flex flex-1 items-center justify-center truncate rounded-md px-2 text-center ${
              i === 0 ? 'bg-accent/15 font-bold text-accent' : 'opacity-75'
            }`}
          >
            {tab}
          </div>
        ))}
      </div>
    );
  }

  if (node.kind === 'card') {
    return (
      <div className="flex h-full w-full flex-col overflow-hidden shadow-xs" style={commonStyle}>
        <span className="truncate text-base font-bold">{editing ? '' : node.text}</span>
        <p className="m-0 line-clamp-4 text-sm font-normal leading-snug opacity-80">
          {node.secondaryText ?? ''}
        </p>
      </div>
    );
  }

  if (node.kind === 'popup') {
    return (
      <div className="flex h-full w-full flex-col justify-between overflow-hidden shadow-xl" style={commonStyle}>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-base font-bold">{editing ? '' : node.text}</span>
            <X className="h-4 w-4 shrink-0 opacity-60" aria-hidden="true" />
          </div>
          <p className="m-0 text-sm font-normal leading-snug opacity-80">
            {node.secondaryText ?? ''}
          </p>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <span className="rounded-md border border-slate-300 px-3 py-1 text-xs font-bold">Cancel</span>
          <span className="rounded-md bg-accent px-3 py-1 text-xs font-bold text-white">Confirm</span>
        </div>
      </div>
    );
  }

  if (node.kind === 'table') {
    const cols = node.text.split('|').map((s) => s.trim()).filter(Boolean);
    const rows = parseLines(node.secondaryText, ['Row 1 | Value | Open']).map((r) =>
      r.split('|').map((c) => c.trim()),
    );
    return (
      <div className="h-full w-full overflow-hidden" style={{ ...commonStyle, padding: 0 }}>
        <table className="h-full w-full border-collapse text-left">
          <thead>
            <tr className="bg-slate-100">
              {(cols.length ? cols : ['Col 1']).map((c, i) => (
                <th key={i} className="truncate border-b border-slate-200 px-2.5 py-2 text-xs font-bold">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, ri) => (
              <tr key={ri} className="border-b border-slate-100 last:border-b-0">
                {(cols.length ? cols : ['']).map((_, ci) => (
                  <td key={ci} className="truncate px-2.5 py-1.5 text-xs">
                    {r[ci] ?? ''}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (node.kind === 'list') {
    const items = parseLines(node.secondaryText, ['Item 1', 'Item 2', 'Item 3']);
    return (
      <div className="flex h-full w-full flex-col overflow-hidden" style={commonStyle}>
        {node.text && !editing ? (
          <span className="mb-1 truncate text-sm font-bold">{node.text}</span>
        ) : null}
        <ul className="m-0 flex list-none flex-col p-0" style={{ gap: Math.max(4, node.gap - 2) }}>
          {items.map((item, i) => (
            <li key={i} className="flex items-center gap-2 border-b border-slate-100 pb-1 text-sm last:border-b-0">
              <span className="h-2 w-2 shrink-0 rounded-full bg-accent/60" />
              <span className="truncate">{item}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (node.kind === 'icon') {
    return (
      <div className="flex h-full w-full items-center justify-center overflow-hidden" style={commonStyle}>
        <WireframeIconGlyph name={node.iconName} className="h-full w-full max-h-10 max-w-10" color={node.textColor} />
      </div>
    );
  }

  if (node.kind === 'image-placeholder') {
    return (
      <div className="relative flex h-full w-full flex-col items-center justify-center gap-1 overflow-hidden" style={commonStyle}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full opacity-35" aria-hidden="true">
          <line x1="0" y1="0" x2="100" y2="100" stroke={node.borderColor} strokeWidth="1" />
          <line x1="100" y1="0" x2="0" y2="100" stroke={node.borderColor} strokeWidth="1" />
        </svg>
        <ImageIcon className="relative z-10 h-6 w-6 opacity-70" aria-hidden="true" />
        <span className="relative z-10 truncate text-xs font-bold opacity-80">
          {editing ? '' : node.text}
        </span>
      </div>
    );
  }

  if (node.kind === 'bar-chart' || node.kind === 'line-chart' || node.kind === 'pie-chart') {
    const nums = parseNumbers(node.secondaryText, node.kind === 'pie-chart' ? [45, 30, 25] : [30, 55, 42, 70, 62]);
    return (
      <div className="flex h-full w-full flex-col overflow-hidden" style={commonStyle}>
        <span className="truncate text-sm font-bold">{editing ? '' : node.text}</span>
        <div className="min-h-0 flex-1 pt-2">
          {node.kind === 'bar-chart' ? (
            <BarChartSvg values={nums} accent="#1D5CD7" />
          ) : node.kind === 'line-chart' ? (
            <LineChartSvg values={nums} accent="#1D5CD7" />
          ) : (
            <PieChartSvg values={nums} />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full items-center justify-center" style={commonStyle}>
      <span>{editing ? '' : node.text}</span>
    </div>
  );
}
