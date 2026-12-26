import { type JSX, useCallback, useEffect, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Link, useParams } from "react-router-dom";
import { workoutService } from "../../services/workout.service";
import { useWorkoutPreferences } from "../../store/hooks";
import { GROUP_LABEL, groupOf } from "../../models/strength";
import { IExerciseProgress, IProgressPoint, ProgressRange } from "../../models/workout";
import { formatDateLabel, formatDateShort, formatMonth } from "../../utils/date";
import { RECORD_LABEL, fmtNum, lastTimeText, plural, recordText } from "../../utils/workout-format";
import PageHead from "../page-head/PageHead";
import Skeleton, { SkeletonGroup } from "../skeleton/Skeleton";
import { chartTheme, colors } from "../../styles/colors";
import "./ExerciseProgress.css";

type MetricKey = "weightKg" | "est1rm" | "volumeKg" | "reps" | "minutes" | "distanceKm";

interface Metric {
    key: MetricKey;
    label: string;
    unit: string;
}

const STRENGTH_METRICS: Metric[] = [
    { key: "weightKg", label: "Heaviest", unit: "kg" },
    { key: "est1rm", label: "Est. 1RM", unit: "kg" },
    { key: "volumeKg", label: "Volume", unit: "kg" },
];
// Bodyweight only: every kg metric would be a flat zero.
const BODYWEIGHT_METRICS: Metric[] = [{ key: "reps", label: "Most reps", unit: "reps" }];
const CARDIO_METRICS: Metric[] = [
    { key: "minutes", label: "Minutes", unit: "min" },
    { key: "distanceKm", label: "km", unit: "km" },
];

const RANGES: { value: ProgressRange; label: string; text: string }[] = [
    { value: "1m", label: "1M", text: "in 1 month" },
    { value: "3m", label: "3M", text: "in 3 months" },
    { value: "6m", label: "6M", text: "in 6 months" },
    { value: "1y", label: "1Y", text: "in 1 year" },
    { value: "all", label: "All", text: "since you started" },
];

const HISTORY_COUNT = 10;

function metricsFor(progress: IExerciseProgress): Metric[] {
    if (progress.kind === "cardio") return CARDIO_METRICS;
    const hasWeight = progress.totalWorkouts === 0 || progress.records.some((r) => r.kind === "weight");
    return hasWeight ? STRENGTH_METRICS : BODYWEIGHT_METRICS;
}

// How one exercise is going: a chart per metric, all-time records and the history.
function ExerciseProgress(): JSX.Element {
    const { id = "" } = useParams();
    const { trackRir } = useWorkoutPreferences();
    const [progress, setProgress] = useState<IExerciseProgress | null>(null);
    const [range, setRange] = useState<ProgressRange>("3m");
    const [metricKey, setMetricKey] = useState<MetricKey | null>(null);
    const [showAll, setShowAll] = useState(false);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);

    const load = useCallback(async (isCurrent: () => boolean) => {
        setLoading(true);
        setLoadError(false);
        try {
            const data = await workoutService.exerciseProgress(id, range);
            if (isCurrent()) setProgress(data);
        } catch (err) {
            console.error("Failed to load the exercise", err);
            if (isCurrent()) setLoadError(true);
        } finally {
            if (isCurrent()) setLoading(false);
        }
    }, [id, range]);

    useEffect(() => {
        let current = true;
        void load(() => current);
        return () => {
            current = false;
        };
    }, [load]);

    if (loadError || !progress) {
        return (
            <div className="page-stack">
                <PageHead title="Progress" backTo="/workouts" />
                {loadError ? (
                    <div className="load-error">
                        <p className="hint">Couldn't load this exercise.</p>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => void load(() => true)}>
                            Try again
                        </button>
                    </div>
                ) : (
                    <SkeletonGroup label="Loading progress" className="card-list">
                        <Skeleton shape="block" height="372px" />
                        <Skeleton shape="block" height="92px" />
                        <Skeleton shape="block" height="200px" />
                    </SkeletonGroup>
                )}
            </div>
        );
    }

    const metrics = metricsFor(progress);
    const metric = metrics.find((m) => m.key === metricKey) ?? metrics[0];
    const history = showAll ? progress.history : progress.history.slice(0, HISTORY_COUNT);
    const subtitle =
        GROUP_LABEL[groupOf(progress)] +
        (progress.firstDate
            ? " · " + plural(progress.totalWorkouts, "workout") + " since " + formatMonth(progress.firstDate)
            : "");

    return (
        <div className="page-stack">
            <PageHead title={progress.name} subtitle={subtitle} backTo="/workouts" />

            <section className="progress-card panel glass" aria-busy={loading}>
                {metrics.length > 1 && (
                    <div className="segmented" role="group" aria-label="What to chart">
                        {metrics.map((m) => (
                            <button
                                key={m.key}
                                type="button"
                                aria-pressed={m.key === metric.key}
                                onClick={() => setMetricKey(m.key)}
                            >
                                {m.label}
                            </button>
                        ))}
                    </div>
                )}

                <MetricChart
                    series={progress.series}
                    metric={metric}
                    rangeText={RANGES.find((r) => r.value === range)?.text ?? ""}
                    hasHistory={progress.totalWorkouts > 0}
                />

                <div className="progress-ranges" role="group" aria-label="Time range">
                    {RANGES.map((r) => (
                        <button
                            key={r.value}
                            type="button"
                            className="btn btn-secondary btn-sm"
                            aria-pressed={r.value === range}
                            onClick={() => setRange(r.value)}
                        >
                            {r.label}
                        </button>
                    ))}
                </div>
            </section>

            {progress.records.length > 0 && (
                <section className="progress-records" aria-label="Records">
                    {progress.records.map((record) => (
                        <div key={record.kind} className="progress-record glass">
                            <p className="progress-record-label">{RECORD_LABEL[record.kind]}</p>
                            <p className="progress-record-value">{recordText(record)}</p>
                            <p className="progress-record-label">{formatDateShort(record.date)}</p>
                        </div>
                    ))}
                </section>
            )}

            {progress.history.length > 0 && (
                <section className="panel glass">
                    <h2 className="panel-title">History</h2>
                    <div>
                        {history.map((row) => (
                            <Link key={row.sessionId} to={"/workouts/" + row.sessionId} className="progress-row">
                                <span className="progress-row-date">{formatDateLabel(row.date)}</span>
                                <span className="progress-row-sets">{lastTimeText(row, trackRir)}</span>
                            </Link>
                        ))}
                    </div>
                    {history.length < progress.history.length && (
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowAll(true)}>
                            Show all {progress.history.length}
                        </button>
                    )}
                </section>
            )}
        </div>
    );
}

interface MetricChartProps {
    series: IProgressPoint[];
    metric: Metric;
    rangeText: string;
    hasHistory: boolean;
}

// The current number, its change over the range, and the line.
function MetricChart({ series, metric, rangeText, hasHistory }: MetricChartProps): JSX.Element {
    // Cardio without a distance has no km point.
    const points = series.flatMap((p) => {
        const value = p[metric.key];
        return value === undefined ? [] : [{ id: p.sessionId, date: p.date, value }];
    });

    if (points.length === 0) {
        return (
            <p className="hint progress-empty">
                {hasHistory ? "Nothing logged in this range." : "Log this exercise and its progress shows up here."}
            </p>
        );
    }

    const latest = points[points.length - 1].value;
    const change = latest - points[0].value;
    const changeText =
        change === 0 ? "No change " + rangeText : (change > 0 ? "+" : "−") + fmtNum(Math.abs(change), 1) + " " + metric.unit + " " + rangeText;

    // Two workouts on one day are two points, so the axis runs on the workout id.
    const dateOf = (id: unknown): string => points.find((p) => p.id === id)?.date ?? "";

    return (
        <>
            <div>
                <p className="progress-now">
                    {fmtNum(latest, 1)}
                    <span className="progress-unit"> {metric.unit}</span>
                </p>
                {points.length > 1 && (
                    <p className={change > 0 ? "progress-change progress-change-up" : "progress-change"}>{changeText}</p>
                )}
            </div>

            <ResponsiveContainer width="100%" height={190}>
                <LineChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={colors.grid} />
                    <XAxis
                        dataKey="id"
                        tickFormatter={(id) => formatDateShort(dateOf(id))}
                        tick={chartTheme.axisTick}
                        axisLine={chartTheme.axisLine}
                        tickLine={false}
                        minTickGap={28}
                        tickMargin={10}
                    />
                    <YAxis
                        domain={["auto", "auto"]}
                        tick={chartTheme.axisTick}
                        axisLine={false}
                        tickLine={false}
                        tickCount={4}
                        width={40}
                    />
                    <Tooltip
                        formatter={(value) => [fmtNum(Number(value), 1) + " " + metric.unit, metric.label]}
                        labelFormatter={(id) => formatDateLabel(dateOf(id))}
                        contentStyle={chartTheme.tooltipContentStyle}
                        labelStyle={chartTheme.tooltipLabelStyle}
                        itemStyle={chartTheme.tooltipItemStyle}
                    />
                    <Line
                        {...chartTheme.animation}
                        type="linear"
                        dataKey="value"
                        stroke={colors.accentLine}
                        strokeWidth={2.5}
                        dot={{ r: 3.5, fill: colors.surface }}
                    />
                </LineChart>
            </ResponsiveContainer>
        </>
    );
}

export default ExerciseProgress;
