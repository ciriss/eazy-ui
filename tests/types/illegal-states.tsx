import { AiAnswer, Badge, Grid, Heading, Stack, StatCard, Surface, Text } from '../../src/index';

export const illegal = [
  // @ts-expect-error tones are semantic roles, not colors
  <Text tone="#9ca3af">muted</Text>,
  // @ts-expect-error no class escape hatch on typography
  <Text className="text-gray-400">muted</Text>,
  // @ts-expect-error spacing is the 4px scale only
  <Stack gap={7}>x</Stack>,
  // @ts-expect-error headings stop at level 3
  <Heading level={4}>x</Heading>,
  // @ts-expect-error surfaces have two densities
  <Surface padding="xl">x</Surface>,
  // @ts-expect-error grids collapse from at most four columns
  <Grid columns={6}>x</Grid>,
  // @ts-expect-error an answer without sources cannot cite
  <AiAnswer answer="Rotate the key [1]" />,
  // @ts-expect-error a stat card needs real ranges, not demo data
  <StatCard label="Latency" />,
  // @ts-expect-error forcedState is studio-internal
  <Badge forcedState="hover">x</Badge>,
  // @ts-expect-error className is not exposed on product primitives
  <Badge className="bg-red-500">x</Badge>,
];
