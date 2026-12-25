import { type JSX } from "react";
import { GROUP_LABEL, MUSCLE_GROUPS } from "../../../models/strength";
import { IWeekSummary } from "../../../models/workout";
import { addDaysToDateString, formatDateShort, formatWeekday, getWeekRange } from "../../../utils/date";
import { fmtNum, plural } from "../../../utils/workout-format";
import Skeleton, { SkeletonGroup } from "../../skeleton/Skeleton";
import "./WeekCard.css";

interface WeekCardProps {
    week: IWeekSummary | null;
    loading: boolean;
    error: boolean;
    weekStart: string;
    today: string;
    onPrev: () => void;
    onNext: () => void;
    onRetry: () => void;
}

interface ChangeProps {
    // Signed, already formatted; null = no change worth showing.
    text: string | null;
    isUp: boolean;
}

const TONNE = 1000;

// 850 -> "850 kg", 14800 -> "14.8 t"
const volume = (kg: number): { value: string; unit: string } =>
    kg < TONNE ? { value: fmtNum(kg, 0), unit: "kg" } : { value: fmtNum(kg / TONNE, 1), unit: "t" };

const signed = (diff: number, unit = ""): string | null =>
    diff === 0 ? null : (diff > 0 ? "+" : "−") + fmtNum(Math.abs(diff), 0) + unit;

function volumeChange(now: number, before: number): string | null {
    if (before === 0) return null;
    return signed(Math.round(((now - before) / before) * 100), "%");
}

// Up is green; down is plain grey, never a warning.
function Change({ text, isUp }: ChangeProps): JSX.Element {
    return (
        <p className={isUp ? "week-change week-change-up" : "week-change"}>{text ? text + " vs last" : "Same as last"}</p>
    );
}

// "abs", "abs and legs", "abs, biceps and legs"
function joinNames(names: string[]): string {
    if (names.length === 1) return names[0];
    return names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
}

// The Sun–Sat sum-up next to the week before.
function WeekCard({ week, loading, error, weekStart, today, onPrev, onNext, onRetry }: WeekCardProps): JSX.Element {
    const isCurrentWeek = getWeekRange(today).start === weekStart;
    const title = isCurrentWeek ? "This week" : "Week of " + formatDateShort(weekStart);

    return (
        <section className="week panel glass" aria-label={title}>
            <div className="week-head">
                <h2 className="week-title">{title}</h2>
                <div className="week-arrows">
                    <button type="button" className="btn btn-secondary btn-icon" onClick={onPrev} aria-label="Previous week">
                        <svg viewBox="0 0 24 24" className="week-arrow" aria-hidden="true">
                            <path d="M15 6l-6 6 6 6" />
                        </svg>
                    </button>
                    <button
                        type="button"
                        className="btn btn-secondary btn-icon"
                        onClick={onNext}
                        disabled={isCurrentWeek}
                        aria-label="Next week"
                    >
                        <svg viewBox="0 0 24 24" className="week-arrow" aria-hidden="true">
                            <path d="M9 6l6 6-6 6" />
                        </svg>
                    </button>
                </div>
            </div>

            {/* The same week stays on screen while it refreshes; a new one shows placeholders. */}
            {loading && week?.weekStart !== weekStart && (
                <SkeletonGroup label="Loading the week" className="week-skel">
                    <Skeleton shape="block" height="92px" />
                    <Skeleton shape="block" height="54px" />
                    <Skeleton shape="block" height="220px" />
                </SkeletonGroup>
            )}
            {!loading && error && (
                <div className="load-error">
                    <p className="hint">Couldn't load this week.</p>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
                        Try again
                    </button>
                </div>
            )}
            {!error && week?.weekStart === weekStart && (
                <WeekBody week={week} today={today} isCurrentWeek={isCurrentWeek} />
            )}
        </section>
    );
}

interface WeekBodyProps {
    week: IWeekSummary;
    today: string;
    isCurrentWeek: boolean;
}

function WeekBody({ week, today, isCurrentWeek }: WeekBodyProps): JSX.Element {
    const { thisWeek, lastWeek } = week;
    const { value, unit } = volume(thisWeek.volumeKg);
    const { cardio } = thisWeek;
    const cardioChange = signed(cardio.minutes - lastWeek.cardio.minutes, " min");

    const cardioParts = [fmtNum(cardio.minutes) + " min"];
    if (cardio.distanceKm > 0) cardioParts.push(fmtNum(cardio.distanceKm, 1) + " km");
    if (cardio.calories > 0) cardioParts.push(fmtNum(cardio.calories, 0) + " kcal");

    const days = Array.from({ length: 7 }, (_, i) => addDaysToDateString(week.weekStart, i));
    const mostSets = Math.max(1, ...MUSCLE_GROUPS.flatMap((g) => [thisWeek.setsPerMuscle[g], lastWeek.setsPerMuscle[g]]));
    const missed = MUSCLE_GROUPS.filter((g) => thisWeek.setsPerMuscle[g] === 0);
    const width = (sets: number): string => (sets / mostSets) * 100 + "%";

    return (
        <>
            <div className="week-tiles">
                <div className="week-tile glass-inset">
                    <p className="week-tile-label">Workouts</p>
                    <p className="week-tile-value">{thisWeek.workouts}</p>
                    <Change
                        text={signed(thisWeek.workouts - lastWeek.workouts)}
                        isUp={thisWeek.workouts > lastWeek.workouts}
                    />
                </div>
                <div className="week-tile glass-inset">
                    <p className="week-tile-label">Sets</p>
                    <p className="week-tile-value">{thisWeek.sets}</p>
                    <Change text={signed(thisWeek.sets - lastWeek.sets)} isUp={thisWeek.sets > lastWeek.sets} />
                </div>
                <div className="week-tile glass-inset">
                    <p className="week-tile-label">Volume</p>
                    <p className="week-tile-value">
                        {value}
                        <span className="week-tile-unit"> {unit}</span>
                    </p>
                    {lastWeek.volumeKg > 0 || thisWeek.volumeKg === 0 ? (
                        <Change
                            text={volumeChange(thisWeek.volumeKg, lastWeek.volumeKg)}
                            isUp={thisWeek.volumeKg > lastWeek.volumeKg}
                        />
                    ) : (
                        <p className="week-change">None last week</p>
                    )}
                </div>
            </div>

            <div className="week-days">
                {days.map((date) => {
                    const trained = thisWeek.daysTrained.includes(date);
                    const dayClass = trained ? "week-day-dot week-day-on" : date === today ? "week-day-dot week-day-today" : "week-day-dot";
                    return (
                        <div key={date} className="week-day">
                            <span className="week-day-label">{formatWeekday(date).slice(0, 1)}</span>
                            <span className={dayClass}>
                                {trained ? (
                                    <svg viewBox="0 0 24 24" className="week-tick" role="img" aria-label={formatWeekday(date) + ": trained"}>
                                        <path d="M5 12l5 5 9-10" />
                                    </svg>
                                ) : (
                                    Number(date.slice(8))
                                )}
                            </span>
                        </div>
                    );
                })}
            </div>

            {(cardio.sessions > 0 || lastWeek.cardio.sessions > 0) && (
                <div className="week-cardio">
                    <span className="week-cardio-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24">
                            <path d="M3 12h4l3-7 4 14 3-7h4" />
                        </svg>
                    </span>
                    <span className="week-cardio-main">
                        <span className="week-cardio-title">Cardio · {plural(cardio.sessions, "session")}</span>
                        <span className="week-cardio-meta">
                            {cardio.sessions > 0 ? cardioParts.join(" · ") : fmtNum(lastWeek.cardio.minutes) + " min last week"}
                        </span>
                    </span>
                    {cardioChange && cardio.sessions > 0 && (
                        <span className="week-cardio-change">{cardioChange}</span>
                    )}
                </div>
            )}

            <div className="week-muscles">
                <div className="week-muscles-head">
                    <h3 className="week-muscles-title">Sets per muscle</h3>
                    <span className="week-muscles-key">last week in grey</span>
                </div>
                {MUSCLE_GROUPS.map((group) => (
                    <div key={group} className="week-muscle">
                        <span className="week-muscle-name">{GROUP_LABEL[group]}</span>
                        <span className="week-bar" aria-hidden="true">
                            <span className="week-bar-last" style={{ width: width(lastWeek.setsPerMuscle[group]) }} />
                            <span className="week-bar-now" style={{ width: width(thisWeek.setsPerMuscle[group]) }} />
                        </span>
                        <span className="week-muscle-sets">{thisWeek.setsPerMuscle[group]}</span>
                    </div>
                ))}
                {thisWeek.workouts === 0 && (
                    <p className="hint">{isCurrentWeek ? "No workouts yet this week." : "No workouts that week."}</p>
                )}
                {thisWeek.workouts > 0 && missed.length > 0 && (
                    <p className="week-missed">
                        No {joinNames(missed.map((g) => GROUP_LABEL[g].toLowerCase()))} sets{" "}
                        {isCurrentWeek ? "yet this week" : "that week"}
                    </p>
                )}
            </div>
        </>
    );
}

export default WeekCard;
