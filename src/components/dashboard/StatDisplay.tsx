import { VStack, Box } from 'styled-system/jsx';
import * as Card from '~/components/ui/styled/card';
import { Text } from '~/components/ui/text';
import { InfoTip } from './InfoTip';
import { useLocale } from '~/contexts/LocaleContext';
import { formatDashboardNumber } from './formatting';
import { type StatSection, type StatItem, createStatSections, getStreakUnit } from './StatConfig';

interface StatDisplayProps {
  analytics: any;
  pending?: ReadonlySet<string>;
  sections?: StatSection[]; // Optional: override default sections
}

export function StatDisplay({ analytics, pending, sections }: StatDisplayProps) {
  const { t, localeTag } = useLocale();
  if (!analytics) return null;
  const displaySections = sections ?? createStatSections(t, localeTag);

  return (
    <VStack gap="8" alignItems="stretch">
      <Card.Root>
        <Card.Body pt="6">
          <VStack gap="6" alignItems="stretch">
            {displaySections.map((section) => (
              <VStack key={section.title} gap="3" alignItems="stretch">
                <Text size="sm" fontWeight="semibold" color="fg.default">
                  {section.title}
                </Text>
                <Box display="grid" gap="4" className={section.columns}>
                  {section.stats.map((stat) => (
                    <StatCard key={stat.id} stat={stat} analytics={analytics} pending={pending?.has(stat.id)} t={t} localeTag={localeTag} />
                  ))}
                </Box>
              </VStack>
            ))}
          </VStack>
        </Card.Body>
      </Card.Root>
    </VStack>
  );
}

interface StatCardProps {
  stat: StatItem;
  analytics: any;
  pending?: boolean;
  t: (english: string, japanese: string) => string;
  localeTag: 'en-US' | 'ja-JP';
}

function StatCard({ stat, analytics, pending, t, localeTag }: StatCardProps) {
  const primaryValue = stat.accessor(analytics);
  const secondaryValue = stat.secondaryAccessor?.(analytics);
  const formattedPrimaryValue = typeof primaryValue === 'number'
    ? formatDashboardNumber(primaryValue, localeTag)
    : primaryValue ?? formatDashboardNumber(0, localeTag);

  // Determine styling based on stat type
  const isCurrentStreak = stat.id.includes('current') && stat.id.includes('Streak');
  const isActive = isCurrentStreak && analytics.streaks?.[
    stat.id.includes('Daily') ? 'daily' : 'weekly'
  ]?.isActive;

  // Get the appropriate size for primary value
  const getPrimarySize = () => {
    if (stat.format === 'number' || stat.format === 'percentage') {
      return primaryValue && primaryValue.toString().length > 4 ? '2xl' : '3xl';
    }
    return 'lg';
  };

  const primaryColor = isCurrentStreak && !isActive ? 'fg.muted' : 'fg.default';

  return (
    <VStack gap="1" alignItems="flex-start">
      <Text size="xs" color="fg.muted" fontWeight="medium" display="inline-flex" alignItems="center">
        {stat.label}
        {stat.help && <InfoTip label={stat.label}>{stat.help}</InfoTip>}
      </Text>

      {pending ? (
        <Text size="sm" color="fg.muted" py="2">{t('Still loading…', '読み込み中…')}</Text>
      ) : stat.format === 'date' && secondaryValue ? (
        // Date range format
        <VStack gap="0" alignItems="flex-start">
          <Text size="sm" fontWeight="semibold" color="fg.default">
            {formattedPrimaryValue}
          </Text>
          {stat.secondaryLabel && (
            <Text size="xs" color="fg.muted">{stat.secondaryLabel}</Text>
          )}
          <Text size="sm" fontWeight="semibold" color="fg.default">
            {secondaryValue}
          </Text>
        </VStack>
      ) : (
        // Standard format
        <VStack gap="0" alignItems="flex-start">
          <Text
            size={getPrimarySize()}
            fontWeight="bold"
            color={primaryColor}
          >
            {formattedPrimaryValue}
          </Text>

          {/* Unit label for streaks */}
          {stat.id.includes('Streak') && (
            <Text size="xs" color="fg.muted" fontWeight="medium">
              {getStreakUnit(
                Number(primaryValue) || 0,
                stat.id.toLowerCase().includes('daily') ? 'day' : 'week',
                t
              )}
            </Text>
          )}

          {/* Secondary value/label */}
          {secondaryValue && (
            <Text size="xs" color="fg.muted">
              {secondaryValue}
            </Text>
          )}
        </VStack>
      )}
    </VStack>
  );
}
