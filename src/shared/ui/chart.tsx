'use client';

import * as React from 'react';
import * as RechartsPrimitive from 'recharts';
import { cn } from '@/shared/lib/utils';

export type ChartConfig = Record<
  string,
  {
    label?: React.ReactNode;
    icon?: React.ComponentType;
    color?: string;
    theme?: Record<'light' | 'dark', string>;
  }
>;

interface ChartContextValue {
  config: ChartConfig;
}

const ChartContext = React.createContext<ChartContextValue | null>(null);

export function useChart(): ChartContextValue {
  const ctx = React.useContext(ChartContext);
  if (!ctx) {
    throw new Error('useChart must be used within a <ChartContainer />');
  }
  return ctx;
}

function buildThemeCssVars(config: ChartConfig): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [key, item] of Object.entries(config)) {
    const color = item.color ?? item.theme?.dark ?? item.theme?.light;
    if (color) {
      vars[`--color-${key}`] = color;
    }
  }
  return vars;
}

export function ChartContainer({
  id,
  className,
  children,
  config,
  initialDimension,
  responsive = true,
  style,
  ...props
}: React.ComponentProps<'div'> & {
  config: ChartConfig;
  initialDimension?: { width: number; height: number };
  responsive?: boolean;
  children: React.ComponentProps<typeof RechartsPrimitive.ResponsiveContainer>['children'];
}) {
  const uniqueId = React.useId();
  const chartId = `chart-${id ?? uniqueId.replace(/:/g, '')}`;
  const cssVars = React.useMemo(() => buildThemeCssVars(config), [config]);

  return (
    <ChartContext.Provider value={{ config }}>
      <div
        data-slot="chart"
        data-chart={chartId}
        style={{ ...cssVars, ...style } as React.CSSProperties}
        className={cn(
          'flex justify-center text-xs [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-layer]:outline-hidden [&_.recharts-polar-grid_[stroke="#ccc"]]:stroke-border [&_.recharts-radial-bar-background-sector]:fill-muted [&_.recharts-surface]:outline-hidden',
          className,
        )}
        {...props}
      >
        {responsive ? (
          <RechartsPrimitive.ResponsiveContainer
            width="100%"
            height="100%"
            initialDimension={initialDimension ?? { width: 320, height: 200 }}
          >
            {children}
          </RechartsPrimitive.ResponsiveContainer>
        ) : (
          children
        )}
      </div>
    </ChartContext.Provider>
  );
}
