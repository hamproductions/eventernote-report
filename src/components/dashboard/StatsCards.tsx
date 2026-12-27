import { StatDisplay } from './StatDisplay';

interface Analytics {
  [key: string]: any;
}

interface StatsCardsProps {
  analytics: Analytics;
  pending?: ReadonlySet<string>;
}

export function StatsCards({ analytics, pending }: StatsCardsProps) {
  return <StatDisplay analytics={analytics} pending={pending} />;
}
