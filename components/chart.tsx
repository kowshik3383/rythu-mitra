import { View } from 'react-native';
import Svg, { Circle, Line, Path, Polygon, Text } from 'react-native-svg';
import { formatNumber, prettyDay } from '../lib/dates';
import { colors } from './ui';

type Point = { date: string; value: number; low?: number; high?: number };
const millis = (date: string) => Date.parse(`${date}T00:00:00Z`);

export function Chart({ points, start, end, locale, label }: { points: Point[]; start: string; end: string; locale: string; label: string }) {
  const values = points.flatMap(({ value, low, high }) => [value, low ?? value, high ?? value]);
  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  const pad = Math.max((maximum - minimum) * 0.12, 1);
  const bottom = minimum - pad;
  const top = maximum + pad;
  const x = (date: string) => 65 + 245 * (millis(date) - millis(start)) / Math.max(millis(end) - millis(start), 86400000);
  const y = (value: number) => 18 + 104 * (top - value) / (top - bottom);
  const path = points.map((point, index) => {
    const previous = points[index - 1];
    const command = previous && millis(point.date) - millis(previous.date) === 86400000 ? 'L' : 'M';
    return `${command}${x(point.date)} ${y(point.value)}`;
  }).join(' ');
  const band = points.every((point) => point.low !== undefined && point.high !== undefined)
    ? [...points.map((point) => `${x(point.date)},${y(point.high!)}`), ...[...points].reverse().map((point) => `${x(point.date)},${y(point.low!)}`)].join(' ')
    : null;
  return <View accessible accessibilityLabel={`${label}. ₹${formatNumber(minimum)} – ₹${formatNumber(maximum)}`}>
    <Svg width="100%" height={155} viewBox="0 0 324 151" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[top, (top + bottom) / 2, bottom].map((value, index) => <Line key={index} x1={61} x2={314} y1={y(value)} y2={y(value)} stroke={colors.line} />)}
      {[top, (top + bottom) / 2, bottom].map((value, index) => <Text key={index} x={57} y={y(value) + 3} textAnchor="end" fill={colors.muted} fontSize={9}>₹{formatNumber(Math.max(0, value))}</Text>)}
      {band && <Polygon points={band} fill="#CDE7C8" />}
      <Path d={path} stroke={colors.green} strokeWidth={2.5} fill="none" />
      {points.map((point) => <Circle key={point.date} cx={x(point.date)} cy={y(point.value)} r={2.8} fill={colors.green} />)}
      <Text x={65} y={146} fill={colors.muted} fontSize={11}>{prettyDay(start, locale)}</Text>
      <Text x={310} y={146} textAnchor="end" fill={colors.muted} fontSize={11}>{prettyDay(end, locale)}</Text>
    </Svg>
  </View>;
}
