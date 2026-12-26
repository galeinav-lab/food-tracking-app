import { type JSX } from "react";
import { Link } from "react-router-dom";
import { CardioFields, LogEntry, parseNumber } from "../../../utils/workout-draft";
import { cardioText, fmtNum } from "../../../utils/workout-format";
import ActionMenu, { ActionMenuItem } from "../../action-menu/ActionMenu";
import Switch from "../../switch/Switch";
import "./CardioCard.css";

interface CardioCardProps {
    entry: LogEntry;
    isToday: boolean;
    menu: ActionMenuItem[];
    onChange: (entry: LogEntry) => void;
}

// One cardio in the log. With calories, a switch decides whether they are added to
// that day's burn (the only thing in a workout that reaches the daily deficit).
function CardioCard({ entry, isToday, menu, onChange }: CardioCardProps): JSX.Element {
    const { cardio } = entry;
    const lastText = entry.last?.cardio && cardioText(entry.last.cardio);
    const kcal = parseNumber(cardio.kcal);

    const change = (changes: Partial<CardioFields>): void =>
        onChange({ ...entry, cardio: { ...cardio, ...changes } });

    const minutesHint = entry.targetMinutes ?? entry.last?.cardio?.minutes;
    const burnText = "Add " + fmtNum(kcal, 0) + " kcal to " + (isToday ? "today's burn" : "that day's burn");

    return (
        <section className="panel glass" aria-label={entry.name}>
            <div className="log-card-head">
                <div className="log-card-main">
                    <Link to={"/workouts/exercise/" + entry.exerciseId} className="log-card-name">
                        {entry.name}
                    </Link>
                    <p className="log-card-last">
                        <span className="cardio-tag">Cardio</span>
                        {entry.targetMinutes && " · aim for " + fmtNum(entry.targetMinutes) + " min"}
                        {lastText && " · last time " + lastText}
                    </p>
                </div>
                <ActionMenu label={entry.name + " options"} items={menu} />
            </div>

            <div className="cardio-fields">
                <label className="cardio-field">
                    <span className="log-col-label">Minutes</span>
                    <input
                        className="input log-number"
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder={minutesHint ? String(minutesHint) : ""}
                        value={cardio.minutes}
                        onChange={(e) => change({ minutes: e.target.value })}
                    />
                </label>
                <label className="cardio-field">
                    <span className="log-col-label">km</span>
                    <input
                        className="input log-number"
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="opt."
                        value={cardio.km}
                        onChange={(e) => change({ km: e.target.value })}
                    />
                </label>
                <label className="cardio-field">
                    <span className="log-col-label">kcal</span>
                    <input
                        className="input log-number"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="opt."
                        value={cardio.kcal}
                        onChange={(e) => change({ kcal: e.target.value })}
                    />
                </label>
            </div>

            {kcal > 0 && (
                <div className="cardio-burn glass-inset">
                    <div className="cardio-burn-main">
                        <p className="cardio-burn-title">{burnText}</p>
                        <p className="cardio-burn-help">Counts in your daily deficit</p>
                    </div>
                    <Switch checked={cardio.addToBurn} label={burnText} onChange={(addToBurn) => change({ addToBurn })} />
                </div>
            )}
        </section>
    );
}

export default CardioCard;
