import { createRoot } from "react-dom/client";
import { Line, LineChart, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { formatNumber, t } from "../i18n";

type Datum = { number: number; value: number };
export type ChartStream = { id: string; color: string; data: Datum[]; buttons: HTMLButtonElement[] };

function ticks(min: number, max: number, intervals: number): number[] {
  const step = Math.max(1, Math.ceil((max - min) / intervals));
  const values: number[] = [];
  for (let n = min; n < max; n += step) values.push(n);
  return [...values, max];
}

const axis = {
  type: "number",
  stroke: "var(--background-modifier-border)",
  tick: { fill: "var(--text-muted)", fontSize: "var(--font-ui-small)" },
  tickFormatter: (value: number) => formatNumber(value),
  tickMargin: 8,
  allowDecimals: false,
} as const;

/** Recharts owns the scales, axes and line. Each dot hosts the same native
 * button across resizes so focus, menu handlers and card links survive. */
export function mountChart(host: HTMLElement, streams: ChartStream[], sceneCount: number) {
  const data = streams.flatMap((stream) => stream.data);
  const tensions = data.map((point) => point.value);
  const low = Math.min(0, ...tensions);
  const high = Math.max(0, ...tensions);
  const left = Math.min(1, ...streams.map((stream) => stream.data[0].number));
  const root = createRoot(host);
  const highlight = (scene?: number) => root.render(
    <ResponsiveContainer width="100%" height="100%">
      <LineChart margin={{ top: 32, right: 28, bottom: 12, left: 12 }} accessibilityLayer={false}>
        <XAxis {...axis} dataKey="number" domain={[left, sceneCount]} allowDecimals
          ticks={ticks(1, sceneCount, 5)} padding={{ left: 22, right: 22 }} height={44}
          label={{ ...axis.tick, value: t("continuity.sceneAxis"), position: "insideBottom" }} />
        <YAxis {...axis} domain={low === high ? [low - 1, high + 1] : [low, high]}
          ticks={[...new Set([...ticks(low, high, 4), 0])].sort((a, b) => a - b)} padding={{ top: 22, bottom: 22 }}
          label={{ ...axis.tick, value: t("continuity.tension"), position: "top" }} />
        {scene !== undefined && <ReferenceLine x={scene} stroke="var(--text-muted)" strokeDasharray="4 4" />}
        {streams.map(({ id, color, data, buttons }) => (
          <Line key={id} data={data} dataKey="value" type="linear" stroke={color} strokeWidth={2}
            isAnimationActive={false} activeDot={false}
            dot={({ cx, cy, index }) => (
              <foreignObject key={index} x={cx} y={cy} width={44} height={44} transform="translate(-22 -22)"
                ref={(node) => {
                  const button = buttons[index];
                  if (node && button.parentNode !== node) node.appendChild(button);
                }} />
            )} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
  highlight();
  return { highlight, unmount: () => root.unmount() };
}
