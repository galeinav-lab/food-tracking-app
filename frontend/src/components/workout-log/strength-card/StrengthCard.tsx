import { type JSX } from "react";
import { Link } from "react-router-dom";
import { GROUP_LABEL, groupOf } from "../../../models/strength";
import { LogEntry, SetRow, isBodyweight, newSetRow } from "../../../utils/workout-draft";
import { lastTimeText } from "../../../utils/workout-format";
import ActionMenu, { ActionMenuItem } from "../../action-menu/ActionMenu";
import "./StrengthCard.css";

interface StrengthCardProps {
    entry: LogEntry;
    trackRir: boolean;
    menu: ActionMenuItem[];
    onChange: (entry: LogEntry) => void;
}

const RIR_VALUES = Array.from({ length: 11 }, (_, i) => i);

function rirClass(rir: number | null): string {
    if (rir === null) return "set-rir";
    if (rir === 0) return "set-rir set-rir-none";
    return rir <= 2 ? "set-rir set-rir-few" : "set-rir set-rir-many";
}

// One strength exercise in the log: last time, the suggestion with its Use button,
// and a row per set. Placeholders show last time's numbers.
function StrengthCard({ entry, trackRir, menu, onChange }: StrengthCardProps): JSX.Element {
    const { suggestion } = entry;
    const lastSets = entry.last?.sets ?? [];
    const lastText = lastTimeText(entry.last, trackRir);

    const changeSet = (key: string, changes: Partial<SetRow>): void =>
        onChange({ ...entry, sets: entry.sets.map((s) => (s.key === key ? { ...s, ...changes } : s)) });

    const removeSet = (key: string): void => onChange({ ...entry, sets: entry.sets.filter((s) => s.key !== key) });

    // The next set is usually at the same weight.
    const addSet = (): void => {
        const previous = entry.sets[entry.sets.length - 1];
        onChange({ ...entry, sets: [...entry.sets, newSetRow(previous?.kg)] });
    };

    // Fills the numbers and keeps any RIR already picked.
    const fillSuggestion = (): void => {
        if (!suggestion) return;
        onChange({
            ...entry,
            sets: suggestion.sets.map((s, i) => ({
                ...newSetRow(String(s.weightKg), String(s.reps)),
                rir: entry.sets[i]?.rir ?? null,
            })),
        });
    };

    const kgPlaceholder = (index: number): string => {
        const last = lastSets[Math.min(index, lastSets.length - 1)];
        return isBodyweight(entry) ? "BW" : String(last.weightKg);
    };
    const repsPlaceholder = (index: number): string =>
        lastSets.length === 0 ? "" : String(lastSets[Math.min(index, lastSets.length - 1)].reps);

    return (
        <section className="panel glass" aria-label={entry.name}>
            <div className="log-card-head">
                <div className="log-card-main">
                    <Link to={"/workouts/exercise/" + entry.exerciseId} className="log-card-name">
                        {entry.name}
                    </Link>
                    <p className="log-card-last">
                        {GROUP_LABEL[groupOf(entry)]}
                        {lastText && " · last time " + lastText}
                    </p>
                </div>
                <ActionMenu label={entry.name + " options"} items={menu} />
            </div>

            {suggestion && (
                <div className="suggestion">
                    <svg viewBox="0 0 24 24" className="suggestion-icon" aria-hidden="true">
                        <path d="M4 17l6-6 4 4 6-7" />
                        <path d="M14 8h6v6" />
                    </svg>
                    <p className="suggestion-text">{suggestion.text}</p>
                    <button type="button" className="btn btn-primary btn-sm" onClick={fillSuggestion}>
                        Use
                    </button>
                </div>
            )}

            {entry.sets.length > 0 && (
                <div className={trackRir ? "sets sets-rir" : "sets"}>
                    <div className="set-row" aria-hidden="true">
                        <span className="log-col-label">Set</span>
                        <span className="log-col-label">kg</span>
                        <span className="log-col-label">Reps</span>
                        {trackRir && <span className="log-col-label">RIR</span>}
                    </div>

                    {entry.sets.map((set, index) => (
                        <div key={set.key} className="set-row">
                            <span className="set-number">{index + 1}</span>
                            <input
                                className="input log-number"
                                inputMode="decimal"
                                autoComplete="off"
                                aria-label={"Set " + (index + 1) + " weight in kg"}
                                placeholder={kgPlaceholder(index)}
                                value={set.kg}
                                onChange={(e) => changeSet(set.key, { kg: e.target.value })}
                            />
                            <input
                                className="input log-number"
                                inputMode="numeric"
                                autoComplete="off"
                                aria-label={"Set " + (index + 1) + " reps"}
                                placeholder={repsPlaceholder(index)}
                                value={set.reps}
                                onChange={(e) => changeSet(set.key, { reps: e.target.value })}
                            />
                            {trackRir && (
                                <select
                                    className={rirClass(set.rir)}
                                    aria-label={"Set " + (index + 1) + " reps in reserve"}
                                    value={set.rir ?? ""}
                                    onChange={(e) =>
                                        changeSet(set.key, { rir: e.target.value === "" ? null : Number(e.target.value) })
                                    }
                                >
                                    <option value="">–</option>
                                    {RIR_VALUES.map((n) => (
                                        <option key={n} value={n}>
                                            {n}
                                        </option>
                                    ))}
                                </select>
                            )}
                            <button
                                type="button"
                                className="set-remove"
                                aria-label={"Remove set " + (index + 1)}
                                onClick={() => removeSet(set.key)}
                            >
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M6 6l12 12M18 6L6 18" />
                                </svg>
                            </button>
                        </div>
                    ))}
                </div>
            )}

            <button type="button" className="btn btn-dashed btn-block" onClick={addSet}>
                + Add set
            </button>
        </section>
    );
}

export default StrengthCard;
