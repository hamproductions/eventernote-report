import { Spinner } from '~/components/ui/spinner';

interface RecapLoadingProps {
  locale: 'ja' | 'en';
  userId: string;
  year: number;
  color: string;
  stage: 'events' | 'artists' | 'comparison' | 'viewer';
  progress?: { loaded: number; total: number } | null;
  overlay?: boolean;
}

const STAGES = {
  ja: { events: 'イベントを読み込み中', artists: '出演者情報を確認中', comparison: '前年との比較を準備中', viewer: 'まとめを準備中' },
  en: { events: 'Loading your events', artists: 'Checking artist information', comparison: 'Preparing last year’s comparison', viewer: 'Preparing your recap' }
};

export function RecapLoading({ locale, userId, year, color, stage, progress, overlay }: RecapLoadingProps) {
  const label = STAGES[locale][stage];
  return (
    <section className={`recap-loading${overlay ? ' recap-loading-overlay' : ''}`} style={{ background: color }} role="status" aria-live="polite">
      <div className="recap-loading-content">
        <p className="recap-loading-brand">Eventernote {locale === 'ja' ? 'まとめ' : 'Recap'}</p>
        <p className="recap-loading-year">{year}</p>
        <p className="recap-loading-user">{userId}</p>
        <Spinner size="lg" label="" aria-hidden="true" style={{ color: '#FFFFFF' }} />
        <p className="recap-loading-stage">{label}</p>
        {progress && progress.total > 0 && (
          <div className="recap-loading-progress">
            <progress value={progress.loaded} max={progress.total} aria-label={label} />
            <span>{progress.loaded} / {progress.total}</span>
          </div>
        )}
      </div>
    </section>
  );
}
