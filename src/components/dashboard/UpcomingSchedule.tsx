import { useMemo, useState } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { Box, Grid, HStack, VStack, styled } from 'styled-system/jsx';
import { css } from 'styled-system/css';
import { Button } from '~/components/ui/button';
import { Heading } from '~/components/ui/heading';
import { Text } from '~/components/ui/text';
import { fetchJson } from '~/shared/utils/fetchJson';
import { formatDate, getTodayJstIso } from '~/shared/utils/dateUtils';
import { parseUserInput } from '~/shared/utils/parseUserInput';
import type { Event } from '~/shared/types/event';
import type { ScheduleResponse } from '~/shared/types/schedule';
import type { RecentUser } from '~/contexts/ReportContext';
import { useLocale } from '~/contexts/LocaleContext';

interface UpcomingScheduleProps {
  userId: string;
  recentUsers: RecentUser[];
}

interface ScheduleEvent extends Event {
  users: string[];
}

const control = css({ minW: '0', minH: '11', px: '3', borderWidth: '1px', borderColor: 'border.control', borderRadius: 'md', bg: 'bg.default', color: 'fg.default', fontSize: 'sm' });

export function UpcomingSchedule({ userId, recentUsers }: UpcomingScheduleProps) {
  const { t, localeTag } = useLocale();
  const today = getTodayJstIso();
  const currentMonth = today.slice(0, 7);
  const [month, setMonth] = useState(currentMonth);
  const [selected, setSelected] = useState<string[]>([]);
  const [input, setInput] = useState('');
  const [inputError, setInputError] = useState('');
  const [compareOpen, setCompareOpen] = useState(false);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [peopleKind, setPeopleKind] = useState<'following' | 'followers'>('following');
  const [peopleSearch, setPeopleSearch] = useState('');
  const [day, setDay] = useState<string | null>(null);
  const [sharedOnly, setSharedOnly] = useState(false);
  const [year, monthNumber] = month.split('-').map(Number);
  const monthLabel = new Date(year, monthNumber - 1, 1).toLocaleDateString(localeTag, { month: 'long', year: 'numeric' });
  const maxMonth = formatDate(new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) + 11, 1)).slice(0, 7);
  const users = [userId, ...selected];
  const schedules = useQueries({
    queries: users.map(id => ({
      queryKey: ['schedule', id, month],
      queryFn: () => fetchJson<ScheduleResponse>(`/api/events/user/${encodeURIComponent(id)}/schedule?month=${month}`, t('Could not load schedule', '予定を読み込めませんでした')),
      staleTime: (query: { state: { data: ScheduleResponse | undefined; dataUpdatedAt: number } }) => query.state.data
        ? Math.max(0, new Date(query.state.data.data.expiresAt).getTime() - query.state.dataUpdatedAt)
        : 0,
      gcTime: 24 * 60 * 60 * 1000,
      retry: false,
      refetchOnWindowFocus: false
    }))
  });
  const connections = useQuery<{ data: { following: { userId: string }[]; followers: { userId: string }[] } }>({
    queryKey: ['connections-raw', userId],
    queryFn: () => fetchJson(`/api/user-profile/${encodeURIComponent(userId)}/connections`, t('Could not load people', 'ユーザー一覧を読み込めませんでした')),
    enabled: compareOpen && peopleOpen,
    staleTime: 6 * 60 * 60 * 1000,
    retry: false
  });

  const events = useMemo(() => {
    const merged = new Map<string, ScheduleEvent>();
    schedules.forEach((schedule, index) => {
      if (!schedule.isSuccess) return;
      for (const event of schedule.data.data.events) {
        if (event.date.slice(0, 10) < today) continue;
        const existing = merged.get(event.href);
        if (existing) existing.users.push(users[index]);
        else merged.set(event.href, { ...event, users: [users[index]] });
      }
    });
    return [...merged.values()].sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
  }, [schedules, today, users]);
  const byDay = new Map<string, ScheduleEvent[]>();
  for (const event of events) {
    const date = event.date.slice(0, 10);
    byDay.set(date, [...(byDay.get(date) || []), event]);
  }
  const visibleDays = [...byDay.entries()].filter(([date, items]) => (!day || date === day) && (!sharedOnly || items.some(event => event.users.length > 1)));
  const busy = schedules.some(schedule => schedule.isFetching);
  const complete = schedules.every(schedule => schedule.isSuccess && !schedule.isFetching);
  const label = (id: string) => recentUsers.find(user => user.id.toLowerCase() === id.toLowerCase())?.name || id;

  const addPerson = (value: string) => {
    const id = parseUserInput(value);
    if (!/^[a-zA-Z0-9_-]{1,100}$/.test(id)) {
      setInputError(t('Enter an Eventernote user ID or profile URL.', 'EventernoteのユーザーIDかプロフィールURLを入力してください。'));
      return;
    }
    if (users.some(user => user.toLowerCase() === id.toLowerCase())) {
      setInputError(t('This person is already shown.', 'このユーザーはすでに表示されています。'));
      return;
    }
    if (selected.length >= 3) return;
    setSelected(current => [...current, id]);
    setInput('');
    setInputError('');
  };
  const changeMonth = (value: string) => {
    setMonth(value);
    setDay(null);
  };
  const stepMonth = (delta: number) => changeMonth(formatDate(new Date(year, monthNumber - 1 + delta, 1)).slice(0, 7));
  const candidates = (connections.data?.data[peopleKind] || []).filter(person => !users.some(id => id.toLowerCase() === person.userId.toLowerCase()) && person.userId.toLowerCase().includes(peopleSearch.toLowerCase()));
  const firstWeekday = (new Date(year, monthNumber - 1, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthNumber, 0).getDate();

  return (
    <VStack as="section" aria-label={t("Upcoming schedules", "今後の予定")} gap="4" alignItems="stretch">
      <HStack justifyContent="space-between" gap="3" flexWrap="wrap" alignItems="flex-start">
        <Box>
      <Heading as="h1" size="2xl">{t('Upcoming', '今後の予定')}</Heading>
          <Text size="sm" color="fg.muted" mt="1">{t('Your Eventernote registrations, from today onward.', '今日以降のEventernote参加登録です。')}</Text>
        </Box>
        <Button variant="outline" aria-expanded={compareOpen} onClick={() => setCompareOpen(!compareOpen)}>{compareOpen ? t('Hide comparison setup', '比較設定を閉じる') : t('Compare schedules', '予定を比較')}</Button>
      </HStack>

      {selected.length > 0 && <HStack gap="2" flexWrap="wrap">
        <Text size="sm" color="fg.muted">{t('Comparing with', '比較中：')}</Text>
        {selected.map(id => <Button key={id} variant="outline" size="sm" maxW="full" h="auto" minH="11" whiteSpace="normal" overflowWrap="anywhere" aria-label={t(`Remove ${id}`, `${id}を比較から外す`)} onClick={() => { setSelected(current => current.filter(user => user !== id)); if (selected.length === 1) setSharedOnly(false); }}>{label(id)} ×</Button>)}
        <Text size="xs" color="fg.muted">{t(`${selected.length}/3`, `3人中${selected.length}人`)}</Text>
      </HStack>}

      {compareOpen && <VStack gap="3" alignItems="stretch" bg="bg.subtle" p="4" borderRadius="md">
        <Text size="sm" fontWeight="medium">{t('Add up to 3 people', '最大3人まで追加できます')}</Text>
        <form onSubmit={event => { event.preventDefault(); addPerson(input); }}>
          <HStack gap="2" flexWrap="wrap">
            <input aria-label={t('Person to add', '追加するユーザー')} placeholder={t('User ID or profile URL', 'ユーザーIDまたはプロフィールURL')} value={input} onChange={event => { setInput(event.target.value); setInputError(''); }} disabled={selected.length >= 3} autoCapitalize="none" spellCheck={false} className={css({ flex: '1', minW: '160px', maxW: { md: '24rem' } }) + ' ' + control} />
            <Button type="submit" variant="outline" disabled={!input.trim() || selected.length >= 3}>{t('Add person', 'ユーザーを追加')}</Button>
            <Button type="button" variant="ghost" aria-expanded={peopleOpen} onClick={() => setPeopleOpen(!peopleOpen)}>{peopleOpen ? t('Hide people', '一覧を閉じる') : t('Following / followers', 'フォロー・フォロワー')}</Button>
          </HStack>
          {inputError && <Text size="sm" color="fg.error" role="alert" mt="2">{inputError}</Text>}
        </form>
        {selected.length === 3 && <Text size="sm" color="fg.muted">{t('Remove someone to compare another person.', '別のユーザーと比較するには、誰かを外してください。')}</Text>}
        {peopleOpen && (
          <VStack gap="3" alignItems="stretch">
            <HStack gap="2" flexWrap="wrap">
              <Button size="sm" variant={peopleKind === 'following' ? 'solid' : 'outline'} aria-pressed={peopleKind === 'following'} onClick={() => setPeopleKind('following')}>{t('Following', 'フォロー中')}</Button>
              <Button size="sm" variant={peopleKind === 'followers' ? 'solid' : 'outline'} aria-pressed={peopleKind === 'followers'} onClick={() => setPeopleKind('followers')}>{t('Followers', 'フォロワー')}</Button>
              <input aria-label={t('Search people', 'ユーザーを検索')} placeholder={t('Filter user IDs', 'ユーザーIDで絞り込む')} value={peopleSearch} onChange={event => setPeopleSearch(event.target.value)} className={control} />
            </HStack>
            {connections.isFetching && <Text size="sm" role="status">{t('Loading people…', 'ユーザーを読み込み中…')}</Text>}
            {connections.isError && <Box role="alert"><Text color="fg.error" size="sm">{t('Could not load people.', 'ユーザー一覧を読み込めませんでした。')}</Text><Button size="sm" variant="outline" onClick={() => connections.refetch()}>{t('Retry people', '再読み込み')}</Button></Box>}
            {connections.isSuccess && <>
              <Box maxH="60" overflowY="auto">
                <HStack gap="2" flexWrap="wrap">{candidates.slice(0, 100).map(person => <Button key={person.userId} variant="outline" size="sm" disabled={selected.length >= 3} onClick={() => addPerson(person.userId)}>{person.userId}</Button>)}</HStack>
                {!candidates.length && <Text size="sm" color="fg.muted">{t('No matching people in this list. Enter a user ID above.', 'この一覧に一致する人はいません。上にユーザーIDを入力してください。')}</Text>}
              </Box>
              <Text size="xs" color="fg.muted">{t('Public following and follower lists may be incomplete. You can also enter a user ID. Only added people’s schedules are loaded.', '公開のフォロー・フォロワー一覧は不完全な場合があります。ユーザーIDを直接入力することもできます。追加したユーザーの予定だけを読み込みます。')}</Text>
            </>}
          </VStack>
        )}
      </VStack>}

      <HStack justifyContent="space-between" gap="2" flexWrap="wrap" pb="4" borderBottomWidth="1px" borderColor="border.subtle">
        <HStack gap="1" flexWrap="wrap">
          <Button variant="outline" aria-label={t('Previous month', '前の月')} disabled={month <= currentMonth} onClick={() => stepMonth(-1)}>‹</Button>
          <input type="month" aria-label={t('Schedule month', '表示する月')} value={month} min={currentMonth} max={maxMonth} onChange={event => { if (event.target.value >= currentMonth && event.target.value <= maxMonth) changeMonth(event.target.value); }} className={control} />
          <Button variant="outline" aria-label={t('Next month', '次の月')} disabled={month >= maxMonth} onClick={() => stepMonth(1)}>›</Button>
        </HStack>
        <HStack gap="2" flexWrap="wrap">
          <Button size="sm" variant="ghost" onClick={() => changeMonth(currentMonth)}>{t('Today', '今日')}</Button>
          <styled.details fontSize="xs" color="fg.muted" position="relative">
            <styled.summary cursor="pointer" minH="11" display="list-item" listStylePosition="inside" py="3" px="2" textDecoration="underline" textUnderlineOffset="3px">{t('Data updates', 'データ更新について')}</styled.summary>
            <VStack gap="2" alignItems="stretch" p="3" borderWidth="1px" borderColor="border.subtle" borderRadius="md" bg="bg.default" maxW="24rem">
              <Text size="xs">{t('Schedules are saved for one hour to limit requests to Eventernote. Check schedules reuses saved data until it expires.', 'Eventernoteへのリクエストを抑えるため、予定は1時間保存されます。有効期限までは保存済みのデータを使います。')}</Text>
              {schedules.map((schedule, index) => schedule.data && <Text key={users[index]} size="xs" overflowWrap="anywhere">{label(users[index])}: {t('loaded', '取得')} {new Date(schedule.data.data.loadedAt).toLocaleString(localeTag)}; {t('next update after', '次回更新')} {new Date(schedule.data.data.expiresAt).toLocaleTimeString(localeTag)}.</Text>)}
              <Text size="xs">{t('Registrations do not confirm tickets. Open an event for current performers, venue and times.', '参加登録はチケットの購入を意味しません。出演者、会場、時間は各イベントで確認してください。')}</Text>
            </VStack>
          </styled.details>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => schedules.forEach(schedule => schedule.refetch())}>{t('Check schedules', '予定を再確認')}</Button>
        </HStack>
      </HStack>

      {schedules.map((schedule, index) => !schedule.isFetching && !!schedule.data?.data.missing && (
        <Text key={users[index]} size="sm" role="alert">{t(`${label(users[index])}: Eventernote counts ${schedule.data.data.missing} more this month but does not show us which.`, `${label(users[index])}：Eventernoteの件数には今月あと${schedule.data.data.missing}件ありますが、内容を取得できませんでした。`)}</Text>
      ))}

      {(busy || schedules.some(schedule => schedule.isError)) && <VStack gap="2" alignItems="stretch" aria-live="polite">
        {schedules.map((schedule, index) => (schedule.isFetching || schedule.isError) && <HStack key={users[index]} gap="2" flexWrap="wrap">
          <Text size="sm" color={schedule.isError ? 'fg.error' : 'fg.muted'} overflowWrap="anywhere">
            {label(users[index])}: {schedule.isFetching ? t('Loading schedule…', '予定を読み込み中…') : t('Could not load this schedule.', 'このユーザーの予定を読み込めませんでした。')}
          </Text>
          {schedule.isError && !schedule.isFetching && <Button size="xs" variant="outline" maxW="full" h="auto" minH="11" whiteSpace="normal" overflowWrap="anywhere" onClick={() => schedule.refetch()}>{t(`Retry ${users[index]}`, `${users[index]}を再読み込み`)}</Button>}
        </HStack>)}
      </VStack>}

      <Grid gridTemplateColumns={{ base: 'minmax(0, 1fr)', lg: 'minmax(300px, 2fr) minmax(0, 3fr)' }} gap={{ base: '6', lg: '8' }} alignItems="start">
        <Box borderWidth="1px" borderColor="border.subtle" borderRadius="md" p={{ base: '3', md: '5' }} hideBelow="sm">
          <Heading as="h2" size="md" mb="4">{monthLabel}</Heading>
          <Grid gridTemplateColumns="repeat(7, minmax(0, 1fr))" gap="1">
            {Array.from({ length: 7 }, (_, index) => new Date(2024, 0, index + 1).toLocaleDateString(localeTag, { weekday: 'short' })).map(weekday => <Text key={weekday} size="xs" color="fg.muted" textAlign="center" pb="2">{weekday}</Text>)}
            {Array.from({ length: firstWeekday }, (_, index) => <Box key={`blank-${index}`} />)}
            {Array.from({ length: daysInMonth }, (_, index) => {
              const date = `${month}-${String(index + 1).padStart(2, '0')}`;
              const items = byDay.get(date) || [];
              const shared = items.some(event => event.users.length > 1);
              const accessibleDate = new Date(`${date}T00:00:00`).toLocaleDateString(localeTag, { year: 'numeric', month: 'long', day: 'numeric' });
              return <styled.button key={date} type="button" disabled={date < today} onClick={() => setDay(day === date ? null : date)} aria-pressed={day === date} aria-label={t(`${accessibleDate}: ${items.length} events${shared ? ', shared event' : ''}`, `${accessibleDate}：イベント${items.length}件${shared ? '、共通イベントあり' : ''}`)} minH="11" minW="0" py="1" borderWidth="1px" borderRadius="sm" borderColor={date === today || day === date ? 'colorPalette.default' : 'transparent'} bg={day === date ? 'colorPalette.subtle' : items.length ? 'bg.subtle' : 'transparent'} color="fg.default" cursor="pointer" _hover={{ bg: 'bg.muted' }} _disabled={{ opacity: 0.4, cursor: 'default' }}>
                <Text as="span" display="block" size="sm" fontWeight={date === today ? 'bold' : 'normal'}>{index + 1}</Text>
                <Text as="span" display="block" fontSize="10px" minH="3.5" color={shared ? 'colorPalette.text' : 'fg.muted'}>{items.length ? `${items.length}${shared ? ' •' : ''}` : ''}</Text>
              </styled.button>;
            })}
          </Grid>
          <Text size="xs" color="fg.muted" mt="3">{t('Events per day · dot = shared event. Select a date to filter.', '1日ごとのイベント数です。・は共通イベントを示します。日付を選ぶと絞り込めます。')}</Text>
        </Box>

        <VStack gap="4" alignItems="stretch">
          <label className={css({ display: { base: 'flex', sm: 'none' }, gap: '2', alignItems: 'center', fontSize: 'sm' })}>{t('Date', '日付')}
            <select aria-label={t('Agenda date', '予定の日付')} value={day || ''} onChange={event => setDay(event.target.value || null)} className={control}>
              <option value="">{t('All dates', 'すべての日付')}</option>
              {[...byDay.keys()].map(date => <option key={date} value={date}>{date}</option>)}
            </select>
          </label>
          <HStack justifyContent="space-between" gap="2" flexWrap="wrap">
            <Heading as="h2" size="lg">{day ? new Date(`${day}T00:00:00`).toLocaleDateString(localeTag, { month: 'short', day: 'numeric' }) : t('Agenda', '予定一覧')}</Heading>
            <HStack gap="2" flexWrap="wrap">
              {day && <Button size="sm" variant="ghost" onClick={() => setDay(null)}>{t('All dates', 'すべての日付')}</Button>}
              <Button size="sm" variant={sharedOnly ? 'solid' : 'outline'} aria-pressed={sharedOnly} disabled={!selected.length} onClick={() => setSharedOnly(!sharedOnly)}>{t('Shared only', '共通イベントのみ')}</Button>
            </HStack>
          </HStack>
          {!complete && <Text size="sm" color="fg.muted">{busy ? t('Loading selected schedules. Events appear as each person loads.', '選択したユーザーの予定を読み込み中です。読み込みが終わった人からイベントを表示します。') : t('Some schedules could not load. Shared events may be missing; retry above.', '一部の予定を読み込めませんでした。共通イベントが表示されていない可能性があります。上から再読み込みしてください。')}</Text>}
          {complete && !visibleDays.length && <Box p="5" bg="bg.subtle" borderRadius="md"><Text fontWeight="medium">{sharedOnly ? t('No shared registrations in this selection', '選択したユーザー間に共通の参加登録はありません') : t('No upcoming registrations in this selection', '選択したユーザーに今後の参加登録はありません')}</Text><Text size="sm" color="fg.muted" mt="2">{day ? t('Choose All dates to see the rest of the month.', '月の残りの日程を見るには「すべての日付」を選んでください。') : t('Choose another month or add someone to compare.', '別の月を選ぶか、比較するユーザーを追加してください。')}</Text></Box>}
          {visibleDays.map(([date, items]) => <VStack key={date} gap="3" alignItems="stretch">
            <HStack gap="3" flexWrap="wrap" borderBottomWidth="1px" borderColor="border.subtle" pb="2">
              <Text as="h3" fontWeight="semibold">{new Date(`${date}T00:00:00`).toLocaleDateString(localeTag, { weekday: 'short', month: 'short', day: 'numeric' })}{date === today ? t(' · Today', ' · 今日') : ''}</Text>
              {items.length > 1 && <Text size="xs" color="fg.muted">{t(`${items.length} events · times may overlap`, `${items.length}件のイベント · 時間が重なる場合があります`)}</Text>}
            </HStack>
            {items.filter(event => !sharedOnly || event.users.length > 1).map(event => <Box as="article" key={event.href} pb="3">
              <styled.a href={`https://www.eventernote.com${event.href}`} target="_blank" rel="noopener noreferrer" display="block" py="2" minH="11" fontWeight="medium" overflowWrap="anywhere" _hover={{ textDecoration: 'underline' }}>{event.name}</styled.a>
              <Text size="sm" color="fg.muted" overflowWrap="anywhere">{event.place || t('Venue not listed', '会場情報なし')}</Text>
              {selected.length > 0 && <Text size="sm" mt="1" color={event.users.length > 1 ? 'colorPalette.text' : 'fg.muted'} overflowWrap="anywhere">{event.users.length > 1 ? t('Shared · ', '共通 · ') : ''}{event.users.map(id => id === userId ? t('You', 'あなた') : label(id)).join(', ')}</Text>}
            </Box>)}
          </VStack>)}
          <Text size="xs" color="fg.muted">{t('Eventernote registrations · open an event for details and times.', 'Eventernoteの参加登録です。イベントを開くと詳細や時間を確認できます。')}</Text>
        </VStack>
      </Grid>
    </VStack>
  );
}
