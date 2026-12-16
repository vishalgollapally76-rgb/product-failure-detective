import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

const PALETTE = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
const color = (i: number) => PALETTE[i % PALETTE.length] ?? "var(--chart-1)";
const countConfig = { count: { label: "Complaints", color: "var(--chart-1)" } } satisfies ChartConfig;

export function TrendChart({ data }: { data: { month: string; count: number }[] }) {
  return (
    <ChartContainer config={countConfig} className="aspect-auto h-64 w-full lg:h-80">
      <AreaChart data={data} margin={{ left: -16, right: 8, top: 8 }}>
        <defs>
          <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-count)" stopOpacity={0.45} />
            <stop offset="60%" stopColor="var(--color-count)" stopOpacity={0.12} />
            <stop offset="100%" stopColor="var(--color-count)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={10} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={44} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Area
          dataKey="count"
          type="monotone"
          stroke="var(--color-count)"
          strokeWidth={2.5}
          fill="url(#trendFill)"
          activeDot={{ r: 5, strokeWidth: 2 }}
        />
      </AreaChart>
    </ChartContainer>
  );
}

export function MonthlyBarChart({ data }: { data: { month: string; count: number }[] }) {
  return (
    <ChartContainer config={countConfig} className="aspect-auto h-64 w-full">
      <BarChart data={data} margin={{ left: -16, right: 8, top: 8 }}>
        <defs>
          <linearGradient id="monthlyFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-count)" stopOpacity={1} />
            <stop offset="100%" stopColor="var(--color-count)" stopOpacity={0.55} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={10} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={44} />
        <ChartTooltip content={<ChartTooltipContent />} cursor={{ fill: "var(--color-muted)" }} />
        <Bar dataKey="count" fill="url(#monthlyFill)" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}

export function RankedBars({ data }: { data: { name: string; count: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <ul className="space-y-3.5">
      {data.map((d, i) => (
        <li key={d.name} className="group">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-sm">
            <span className="truncate font-medium text-card-foreground">{d.name}</span>
            <span className="tabular-nums font-semibold text-card-foreground">{d.count}</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-2 rounded-full transition-all duration-700 ease-out"
              style={{ width: `${(d.count / max) * 100}%`, background: color(i) }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function CategoryDonut({ data }: { data: { name: string; count: number }[] }) {
  const total = data.reduce((sum, d) => sum + d.count, 0);
  return (
    <div className="grid items-center gap-4 sm:grid-cols-[200px_minmax(0,1fr)]">
      <ChartContainer config={countConfig} className="mx-auto aspect-square h-48">
        <PieChart>
          <ChartTooltip content={<ChartTooltipContent hideLabel nameKey="name" />} />
          <Pie data={data} dataKey="count" nameKey="name" innerRadius={56} outerRadius={88} paddingAngle={3} strokeWidth={0} cornerRadius={4}>
            {data.map((d, i) => (
              <Cell key={d.name} fill={color(i)} />
            ))}
          </Pie>
        </PieChart>
      </ChartContainer>
      <ul className="space-y-2.5 text-sm">
        {data.map((d, i) => (
          <li key={d.name} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5">
            <span className="size-2.5 rounded-full" style={{ background: color(i) }} />
            <span className="truncate text-card-foreground">{d.name}</span>
            <span className="tabular-nums text-muted-foreground">
              {d.count} · {total ? Math.round((d.count / total) * 100) : 0}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function BatchTrendChart({ batches, rows }: { batches: string[]; rows: Record<string, string | number>[] }) {
  const config: ChartConfig = {};
  batches.forEach((b, i) => {
    config[b] = { label: b, color: color(i) };
  });
  return (
    <div>
      <ChartContainer config={config} className="aspect-auto h-64 w-full">
        <BarChart data={rows} margin={{ left: -16, right: 8, top: 8 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={10} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={44} />
          <ChartTooltip content={<ChartTooltipContent />} cursor={{ fill: "var(--color-muted)" }} />
          {batches.map((b, i) => (
            <Bar
              key={b}
              dataKey={b}
              stackId="batches"
              fill={color(i)}
              radius={i === batches.length - 1 ? [6, 6, 0, 0] : 0}
              maxBarSize={44}
            />
          ))}
        </BarChart>
      </ChartContainer>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        {batches.map((b, i) => (
          <li key={b} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ background: color(i) }} />
            <span className="font-mono">{b}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
