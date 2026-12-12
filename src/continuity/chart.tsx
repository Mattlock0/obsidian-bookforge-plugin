import { createRoot } from "react-dom/client";
import { Line, LineChart, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { formatNumber, t } from "../i18n";

type Datum = { number: number; value: number };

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
export function mountChart(host: HTMLElement, data: Datum[], sceneCount: number, buttons: HTMLButtonElement[]) {
  const levels = data.map((point) => point.value);
  const low = Math.min(...levels);
  const high = Math.max(...levels);
  const root = createRoot(host);
  root.render(
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 32, right: 28, bottom: 12, left: 12 }} accessibilityLayer={false}>
        <XAxis {...axis} dataKey="number" domain={sceneCount === 1 ? [0, 2] : [1, sceneCount]}
          ticks={ticks(1, sceneCount, 5)} padding={{ left: 22, right: 22 }} />
        <YAxis {...axis} domain={low === high ? [low - 1, high + 1] : [low, high]}
          ticks={ticks(low, high, 4)} padding={{ top: 22, bottom: 22 }}
          label={{ ...axis.tick, value: t("continuity.level"), position: "top" }} />
        <Line dataKey="value" type="linear" stroke="var(--interactive-accent)" strokeWidth={2}
          isAnimationActive={false} activeDot={false}
          dot={({ cx, cy, index }) => (
            <foreignObject key={index} x={cx} y={cy} width={44} height={44} transform="translate(-22 -22)"
              ref={(node) => {
                const button = buttons[index];
                if (node && button.parentNode !== node) node.appendChild(button);
              }} />
          )} />
      </LineChart>
    </ResponsiveContainer>
  );
  return () => root.unmount();
}
