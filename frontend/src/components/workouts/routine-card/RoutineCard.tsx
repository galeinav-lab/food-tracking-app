import { type JSX } from "react";
import { Link } from "react-router-dom";
import { IRoutine, IRoutineDay } from "../../../models/routine";
import { addDaysToDateString, formatDateShort, formatWeekday } from "../../../utils/date";
import { plural } from "../../../utils/workout-format";
import "./RoutineCard.css";

interface RoutineCardProps {
    routine: IRoutine | null;
    today: string;
}

// The active routine: a chip per day (when it was last done, which is next) and a
// button that starts the next day. Without a routine, a way to make one.
function RoutineCard({ routine, today }: RoutineCardProps): JSX.Element {
    if (!routine) {
        return (
            <section className="panel glass">
                <h2 className="panel-title">My routine</h2>
                <p className="hint">Plan your training days once, and each workout starts filled in for you.</p>
                <Link to="/workouts/routine/edit" className="btn btn-strong btn-block">
                    Make a routine
                </Link>
            </section>
        );
    }

    const next = routine.days.find((d) => d._id === routine.nextDayId);

    // Within the last week the weekday is enough: "Done Mon".
    const doneText = (day: IRoutineDay): string => {
        if (!day.lastDone) return "Not yet";
        if (day.lastDone === today) return "Done today";
        const isRecent = day.lastDone > addDaysToDateString(today, -7);
        return "Done " + (isRecent ? formatWeekday(day.lastDone) : formatDateShort(day.lastDone));
    };

    return (
        <section className="panel glass">
            <div className="routine-card-head">
                <div>
                    <p className="routine-card-label">My routine</p>
                    <h2 className="routine-card-name">{routine.name}</h2>
                </div>
                <Link to="/workouts/routine" className="routine-card-open">
                    Open
                </Link>
            </div>

            <div
                className={
                    routine.days.length === 4 ? "routine-card-days routine-card-days-four" : "routine-card-days"
                }
            >
                {routine.days.map((day) => {
                    const isNext = day._id === routine.nextDayId;
                    return (
                        <Link
                            key={day._id}
                            to={"/workouts/routine?day=" + day._id}
                            className={isNext ? "routine-day routine-day-next" : "routine-day"}
                        >
                            <span className="routine-day-name">{day.name}</span>
                            <span className="routine-day-when">{isNext ? "Next" : doneText(day)}</span>
                        </Link>
                    );
                })}
            </div>

            {next && (
                <Link to={"/workouts/log?day=" + next._id} className="btn btn-strong btn-block">
                    Log {next.name}
                    {next.items.length > 0 && " · " + plural(next.items.length, "exercise")}
                </Link>
            )}
        </section>
    );
}

export default RoutineCard;
