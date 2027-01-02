import { useState, useEffect, useRef } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { RefreshCcw, Trophy, Palette, Users, Calendar, Clock, Sparkles } from 'lucide-react';
import type { AnalyticsData, ThemeStyles } from '../types';
import { fetchAnalytics } from '../utils/fetchAnalytics';
import { APTITUDES, everyDay, fill, formatDay, gradeFact, leaderFact, leaders, type Fact } from '../utils/chartFacts';
import BarList from './BarList';
import { useI18n } from '../i18n';

// How often to silently re-poll the Sheets webhook during fair demo.
// 30s is the sweet spot: judges see the "Today" tile tick upward within
// a few questions of the last student finishing, without hammering the script.
const REFRESH_INTERVAL_MS = 30_000;

function todayKey(): string {
  // Apps Script emits YYYY-MM-DD in the local TZ of the sheet, so match that.
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatTime(d: Date): string {
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

function formatDuration(sec: number): string {
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s === 0 ? `${m}m` : `${m}m ${s}s`;
}

const APTITUDE_COLORS: Record<string, string> = {
  Builder: '#f59e0b',
  Thinker: '#6366f1',
  Creator: '#ec4899',
  Helper: '#10b981',
  Persuader: '#ef4444',
  Organizer: '#06b6d4'
};

const THEME_COLORS: Record<string, string> = {
  neon: '#a855f7',
  glass: '#6366f1',
  minimal: '#64748b',
  sunset: '#f97316',
  forest: '#22c55e'
};

const AGE_GROUPS = ['elementary', 'jrHigh', 'highSchool'];

// Grade levels and days have no colour of their own, so they share one that
// reads on both the light and the dark styles.
const PLAIN_BAR = '#6366f1';

// Under this many surveys a grade level's percentages say more about who
// walked up than about the grade.
const MIN_TO_COMPARE = 5;

interface Props {
  t: ThemeStyles;
}

export default function Dashboard({ t }: Props) {
  const { t: tr, lang } = useI18n();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  // Tracks whether we've already shown data at least once — subsequent
  // fetches are "refresh" (no full-screen spinner) rather than "initial load".
  const hasLoadedRef = useRef(false);

  const loadData = async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    const result = await fetchAnalytics();
    if (result) {
      setData(result);
      setError(false);
      setLastUpdated(new Date());
      hasLoadedRef.current = true;
    } else if (!hasLoadedRef.current) {
      // Only surface the error state if we've never successfully loaded.
      // A transient failure mid-poll shouldn't blank out a working dashboard.
      setError(true);
    }
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    loadData(false);
    const id = window.setInterval(() => {
      loadData(true);
    }, REFRESH_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <RefreshCcw className={`w-8 h-8 animate-spin ${t.iconColor}`} />
        <p className="opacity-60 font-medium">{tr('dashboard.loading')}</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="text-center py-20">
        <p className="text-lg font-semibold opacity-70 mb-2">{tr('dashboard.noData')}</p>
        <p className="opacity-50 text-sm mb-6">
          {error ? tr('dashboard.connectError') : tr('dashboard.noDataDesc')}
        </p>
        {error && (
          <button onClick={() => loadData(false)} className={`px-6 py-2 text-sm font-bold ${t.buttonPrimary}`}>
            {tr('dashboard.retry')}
          </button>
        )}
      </div>
    );
  }

  // Webhook reachable, but nobody has taken the survey yet. Distinct from
  // the connection-error state above — we want something warmer for judges
  // who walk up before the first student finishes.
  if (data.total === 0) {
    return (
      <div className="text-center py-20">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-current/10 mb-5">
          <Sparkles className={`w-7 h-7 ${t.iconColor}`} />
        </div>
        <p className="text-lg font-semibold opacity-80 mb-2">{tr('dashboard.waitingTitle')}</p>
        <p className="opacity-50 text-sm max-w-md mx-auto">{tr('dashboard.waitingDesc')}</p>
        <div className="flex items-center justify-center gap-2 mt-8 text-xs font-medium opacity-50">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
          </span>
          <span>{tr('dashboard.live')}</span>
        </div>
      </div>
    );
  }

  const say = (fact: Fact) => fill(tr(fact.key), fact.vars);
  const aptitudeLabel = (name: string) => tr(`aptitude.${name}`);
  const withShare = (value: number, total: number) => `${value} (${Math.round((value / (total || 1)) * 100)}%)`;
  const sum = (rows: { value: number }[]) => rows.reduce((total, row) => total + row.value, 0);

  // All 6 aptitudes always appear, even at zero.
  const aptitudeCounts = APTITUDES
    .map(name => ({ name, label: aptitudeLabel(name), value: data.byAptitude[name] || 0 }))
    .sort((a, b) => b.value - a.value);
  const aptitudeTotal = sum(aptitudeCounts);

  const styleCounts = Object.entries(data.byTheme)
    .map(([name, value]) => ({ name, label: name in THEME_COLORS ? tr(`style.${name}`) : name, value }))
    .sort((a, b) => b.value - a.value);
  const styleTotal = sum(styleCounts);

  // Grade levels stay in school order, not ranked.
  const gradeLabel = (key: string) => (AGE_GROUPS.includes(key) ? tr(`survey.ageGroup.${key}`) : key);
  const gradeOrder = (key: string) => (AGE_GROUPS.includes(key) ? AGE_GROUPS.indexOf(key) : AGE_GROUPS.length);
  const gradeCounts = Object.entries(data.byAgeGroup)
    .map(([name, value]) => ({ name, label: gradeLabel(name), value }))
    .sort((a, b) => gradeOrder(a.name) - gradeOrder(b.name));
  const gradeTotal = sum(gradeCounts);

  // `byAgeGroupAptitude` may be undefined on legacy payloads.
  const grades = [...(data.byAgeGroupAptitude ?? [])]
    .sort((a, b) => gradeOrder(a.ageGroup) - gradeOrder(b.ageGroup))
    .map(row => ({ row, total: APTITUDES.reduce((total, apt) => total + (Number(row[apt]) || 0), 0) }))
    .filter(grade => grade.total > 0);
  const bigGrades = grades.filter(grade => grade.total >= MIN_TO_COMPARE);
  const topShare = Math.max(0, ...bigGrades.flatMap(({ row, total }) => APTITUDES.map(apt => (Number(row[apt]) || 0) / total)));

  const days = data.byDate.length > 0 ? everyDay(data.byDate) : [];
  const dayRows = days.map(d => ({ label: formatDay(d.date, lang), value: d.count }));
  const dayFact: Fact = (() => {
    const fact = leaderFact('dashboard.day', dayRows);
    if (dayRows.length === 1 && dayRows[0].value > 0) return { key: 'dashboard.daySingle', vars: fact.vars };
    return fact.key === 'dashboard.day' && fact.vars.n === 1 ? { ...fact, key: 'dashboard.dayOne' } : fact;
  })();

  // Stat helpers
  const topAptitudes = leaders(aptitudeCounts);
  const topStyles = leaders(styleCounts);
  const today = todayKey();
  const todayCount = data.byDate.find(d => d.date === today)?.count ?? 0;
  const avgDurationSec = data.avgDurationSec ?? null;

  return (
    <div className="space-y-8">
      {/* Live heartbeat — signals judges that the board is polling */}
      <div className="flex items-center justify-end gap-2 text-xs font-medium opacity-60">
        <span className="relative flex h-2 w-2">
          <span className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${refreshing ? 'animate-ping bg-green-400' : 'bg-green-500'}`} />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
        </span>
        <span>
          {tr('dashboard.live')}
          {lastUpdated && ` · ${tr('dashboard.lastUpdated')} ${formatTime(lastUpdated)}`}
        </span>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatCard t={t} label={tr('dashboard.totalSubmissions')} value={String(data.total)} icon={<Users className="w-5 h-5" />} />
        <StatCard t={t} label={tr('dashboard.today')} value={String(todayCount)} icon={<Calendar className="w-5 h-5" />} pulse={todayCount > 0} />
        <StatCard
          t={t}
          label={tr('dashboard.avgTime')}
          value={avgDurationSec !== null ? formatDuration(avgDurationSec) : '—'}
          icon={<Clock className="w-5 h-5" />}
        />
        <StatCard t={t} label={tr('dashboard.topAptitude')} value={topAptitudes.length > 1 ? tr('dashboard.tie') : topAptitudes[0]?.label ?? '—'} icon={<Trophy className="w-5 h-5" />} color={topAptitudes.length === 1 ? APTITUDE_COLORS[topAptitudes[0].name] : undefined} />
        <StatCard t={t} label={tr('dashboard.mostUsedTheme')} value={topStyles.length > 1 ? tr('dashboard.tie') : topStyles[0]?.label ?? '—'} icon={<Palette className="w-5 h-5" />} color={topStyles.length === 1 ? THEME_COLORS[topStyles[0].name] : undefined} />
      </div>

      <ChartCard t={t} title={say(leaderFact('dashboard.leader', aptitudeCounts))} note={fill(tr('dashboard.leaderDesc'), { total: aptitudeTotal })}>
        <BarList
          rows={aptitudeCounts.map(row => ({
            key: row.name, label: row.label, value: row.value,
            text: withShare(row.value, aptitudeTotal), color: APTITUDE_COLORS[row.name],
          }))}
        />
      </ChartCard>

      {/* Top matches by grade level — the "science" chart judges care about */}
      {grades.length > 0 && (
        <ChartCard t={t} title={say(gradeFact(bigGrades.map(grade => grade.row), aptitudeLabel))} note={tr('dashboard.aptitudeByAgeDesc')}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-x-8 gap-y-8">
            {grades.map(({ row, total }) => (
              <div key={row.ageGroup}>
                <h4 className="font-bold">{gradeLabel(row.ageGroup)}</h4>
                <p className="text-sm opacity-80 mb-3">
                  {total === 1 ? tr('dashboard.gradeCountOne') : fill(tr('dashboard.gradeCount'), { n: total })}
                </p>
                {total < MIN_TO_COMPARE ? (
                  <p className="text-sm opacity-80">{tr('dashboard.gradeFew')}</p>
                ) : (
                  <BarList
                    max={topShare}
                    rows={APTITUDES.map(apt => {
                      const share = (Number(row[apt]) || 0) / total;
                      return { key: apt, label: aptitudeLabel(apt), value: share, text: `${Math.round(share * 100)}%`, color: APTITUDE_COLORS[apt] };
                    })}
                  />
                )}
              </div>
            ))}
          </div>
        </ChartCard>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <ChartCard t={t} title={say(leaderFact('dashboard.age', gradeCounts))} note={tr('dashboard.ageDesc')}>
          <BarList
            rows={gradeCounts.map(row => ({
              key: row.name, label: row.label, value: row.value, text: withShare(row.value, gradeTotal), color: PLAIN_BAR,
            }))}
          />
        </ChartCard>

        <ChartCard t={t} title={say(leaderFact('dashboard.style', styleCounts))} note={tr('dashboard.styleDesc')}>
          <BarList
            rows={styleCounts.map(row => ({
              key: row.name, label: row.label, value: row.value,
              text: withShare(row.value, styleTotal), color: THEME_COLORS[row.name] || PLAIN_BAR,
            }))}
          />
        </ChartCard>
      </div>

      <ChartCard t={t} title={say(dayFact)} note={tr('dashboard.dayDesc')}>
        {dayRows.length > 1 && (
          <div role="img" aria-label={say(dayFact)}>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={dayRows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.15} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: 'currentColor' }} tickLine={false} stroke="currentColor" interval="equidistantPreserveStart" minTickGap={12} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: 'currentColor' }} tickLine={false} axisLine={false} width={36} />
                <Tooltip
                  cursor={{ fill: 'currentColor', fillOpacity: 0.08 }}
                  contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: 8, color: '#ffffff', fontSize: 13 }}
                  itemStyle={{ color: '#ffffff' }}
                  separator=""
                  formatter={value => [value === 1 ? tr('dashboard.gradeCountOne') : fill(tr('dashboard.gradeCount'), { n: Number(value) }), '']}
                />
                <Bar dataKey="value" fill={PLAIN_BAR} radius={[4, 4, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>
    </div>
  );
}

function StatCard({ t, label, value, icon, color, pulse }: { t: ThemeStyles; label: string; value: string; icon: React.ReactNode; color?: string; pulse?: boolean }) {
  return (
    <div className={`p-6 rounded-2xl border border-current/10 bg-current/5 text-center relative overflow-hidden`}>
      {pulse && (
        <span className="absolute top-2 right-2 flex h-2 w-2" aria-hidden="true">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
        </span>
      )}
      <div className="flex items-center justify-center gap-2 mb-3">
        <span className={`opacity-50 ${t.iconColor}`}>{icon}</span>
        <p className="text-xs font-bold uppercase tracking-wider opacity-50">{label}</p>
      </div>
      <p className={`text-2xl sm:text-3xl font-extrabold break-words`} style={color ? { color } : undefined}>
        <span className={color ? '' : t.accentText}>{value}</span>
      </p>
    </div>
  );
}

function ChartCard({ t, title, note, children }: { t: ThemeStyles; title: string; note: string; children: React.ReactNode }) {
  return (
    <div className="p-6 rounded-2xl border border-current/10 bg-current/5">
      <h3 className={`text-lg font-bold mb-1 ${t.accentText}`}>{title}</h3>
      <p className="text-sm opacity-80 mb-5">{note}</p>
      {children}
    </div>
  );
}
