import { type JSX, useCallback, useEffect, useRef, useState } from "react";
import { foodService } from "../../services/food.service";
import { toastBus } from "../../services/toast-bus";
import { useAppSelector } from "../../store/hooks";
import { IStreak } from "../../models/streak";
import { todayInTimeZone } from "../../utils/date";
import Skeleton, { SkeletonGroup } from "../skeleton/Skeleton";
import { formatDays, pickStreakLine, streakReachedToast } from "./streak-lines";
import "./StreakCard.css";

interface StreakCardProps {
    timeZone: string;
    refreshKey: number;
}

// Which user + day the "goal reached" toast was last shown for, per device. Kept
// in localStorage so a reload or refetch can't show it twice in one day.
export const STREAK_TOAST_KEY = "ft_streak_toast";

function toastAlreadyShown(userId: string, today: string): boolean {
    try {
        const saved = JSON.parse(localStorage.getItem(STREAK_TOAST_KEY) ?? "null") as { userId?: string; date?: string } | null;
        return saved?.userId === userId && saved?.date === today;
    } catch {
        return false;
    }
}

function rememberToast(userId: string, today: string): void {
    try {
        localStorage.setItem(STREAK_TOAST_KEY, JSON.stringify({ userId, date: today }));
    } catch {
        // Storage unavailable (private mode): the toast may repeat, nothing breaks.
    }
}

function FlameIcon(): JSX.Element {
    return (
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 22a7 7 0 0 0 7-7c0-3.5-2.4-6-4.2-8.3-.4 1.9-1.3 3.1-2.5 3.8C12.6 7 11.4 4.3 9 2c.2 3.3-1.6 5.6-3 7.6C4.9 11.3 5 13 5 15a7 7 0 0 0 7 7z" />
            <path d="M12 21.2c-1.8 0-3-1.3-3-3 0-1.6 1.2-2.7 2.1-4.1.4 1 1 1.5 1.8 1.7.1-.9.6-1.5 1.1-2 .7 1.2 1 2.2 1 3.4 0 1.7-1.2 3-3 3z" fill="currentColor" stroke="none" />
        </svg>
    );
}

// Compact streak card on Home. Always the REAL current streak (as of today),
// whatever day the date strip shows, so it refetches on refreshKey only.
// Every number comes from GET /api/food/streak; no streak math here.
function StreakCard({ timeZone, refreshKey }: StreakCardProps): JSX.Element {
    const userId = useAppSelector((state) => state.auth.user?._id) ?? "";
    const [streak, setStreak] = useState<IStreak | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);

    // Same shape as DailyDashboard: the retry button re-runs exactly what the
    // effect runs, and only the newest request may land.
    const reqId = useRef(0);
    const load = useCallback(async () => {
        const id = ++reqId.current;
        setLoadError(false);
        try {
            const res = await foodService.getStreak();
            if (id !== reqId.current) return;
            setStreak(res);
            // The first time today is seen as reached: one success toast, once a day.
            const today = todayInTimeZone(timeZone);
            if (res.todayStatus === "reached" && userId && !toastAlreadyShown(userId, today)) {
                rememberToast(userId, today);
                toastBus.show({ kind: "success", headline: streakReachedToast(res.current) });
            }
        } catch (err) {
            if (id !== reqId.current) return;
            console.error("Failed to load streak", err);
            setLoadError(true);
        } finally {
            if (id === reqId.current) setLoading(false);
        }
    }, [timeZone, userId]);

    useEffect(() => {
        void load();
    }, [load, refreshKey]);

    // Skeleton only on the first load; a refresh keeps the current card on screen.
    if (loading && !streak) {
        return (
            <SkeletonGroup label="Loading your streak" className="card glass streak streak-skel">
                <Skeleton shape="circle" width="44px" />
                <div className="streak-skel-text">
                    <Skeleton width="45%" />
                    <Skeleton width="80%" />
                </div>
            </SkeletonGroup>
        );
    }
    if (loadError && !streak) {
        return (
            <div className="card glass streak streak-msg">
                <p>Couldn't load your streak.</p>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>
                    Try again
                </button>
            </div>
        );
    }
    if (!streak) return <></>;

    const { current, best, todayStatus } = streak;
    const lit = current > 0;
    const reached = todayStatus === "reached";
    const pending = todayStatus === "not_logged" || todayStatus === "in_progress";
    const line = pickStreakLine(streak, todayInTimeZone(timeZone));

    return (
        <section className="card glass streak" aria-label="Calorie goal streak">
            <div className="streak-main">
                <span className={`streak-flame${lit ? " streak-flame-lit" : ""}${reached ? " streak-flame-pop" : ""}`}>
                    <FlameIcon />
                </span>
                <div className="streak-count">
                    <p className="streak-now">
                        <span className="streak-num">{current}</span>
                        <span className="streak-unit">{current === 1 ? "day" : "days"} in a row</span>
                    </p>
                    {reached && <span className="chip chip-accent">Today counts</span>}
                    {pending && <span className="chip">Today pending</span>}
                </div>
                <div className="streak-best" aria-label={`Best streak: ${formatDays(best)}`}>
                    <span className="streak-best-num">{best}</span>
                    <span className="streak-best-cap">Best</span>
                </div>
            </div>
            <p className="streak-line">{line}</p>
        </section>
    );
}

export default StreakCard;
