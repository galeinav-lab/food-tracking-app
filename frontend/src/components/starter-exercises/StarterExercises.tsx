import { type JSX, useState } from "react";
import { strengthService } from "../../services/strength.service";
import { ApiError } from "../../services/http-client";
import { GROUP_LABEL, IStarterExercise, MUSCLE_GROUPS } from "../../models/strength";
import { plural } from "../../utils/workout-format";
import Sheet from "../sheet/Sheet";
import "./StarterExercises.css";

interface StarterExercisesProps {
    starters: IStarterExercise[];
    onAdded: () => void;
    onClose: () => void;
}

// Bottom sheet to choose from the starter exercises that aren't in the library yet.
function StarterExercises({ starters, onAdded, onClose }: StarterExercisesProps): JSX.Element {
    const [selected, setSelected] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const groups = MUSCLE_GROUPS.map((group) => ({
        group,
        names: starters.filter((ex) => ex.muscleGroup === group).map((ex) => ex.name),
    })).filter((g) => g.names.length > 0);

    const setChecked = (names: string[], checked: boolean): void =>
        setSelected((list) => [...list.filter((name) => !names.includes(name)), ...(checked ? names : [])]);

    const onAdd = async (): Promise<void> => {
        setSaving(true);
        setError(null);
        try {
            await strengthService.addStarters(selected);
            onAdded();
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Failed to add the exercises");
            setSaving(false);
        }
    };

    return (
        <Sheet title="Starter exercises" ariaLabel="Starter exercises" onClose={onClose}>
            <div className="starters">
                <p className="hint">Pick the ones you train with. You can rename or delete them later.</p>

                {groups.map(({ group, names }) => {
                    const allSelected = names.every((name) => selected.includes(name));
                    return (
                        <section key={group} aria-label={GROUP_LABEL[group]}>
                            <div className="starters-head">
                                <h3 className="starters-group">{GROUP_LABEL[group]}</h3>
                                <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    aria-label={(allSelected ? "Clear all " : "Select all ") + GROUP_LABEL[group]}
                                    onClick={() => setChecked(names, !allSelected)}
                                >
                                    {allSelected ? "Clear all" : "Select all"}
                                </button>
                            </div>
                            <div className="starters-list glass-inset">
                                {names.map((name) => (
                                    <label key={name} className="starters-item">
                                        <input
                                            type="checkbox"
                                            checked={selected.includes(name)}
                                            onChange={(e) => setChecked([name], e.target.checked)}
                                        />
                                        {name}
                                    </label>
                                ))}
                            </div>
                        </section>
                    );
                })}

                <div className="starters-action">
                    {error && (
                        <p className="form-error" role="alert">
                            {error}
                        </p>
                    )}
                    <button
                        type="button"
                        className={saving ? "btn btn-primary btn-block btn-loading" : "btn btn-primary btn-block"}
                        onClick={() => void onAdd()}
                        disabled={saving || selected.length === 0}
                        aria-busy={saving}
                    >
                        {selected.length === 0 ? "Add exercises" : "Add " + plural(selected.length, "exercise")}
                    </button>
                </div>
            </div>
        </Sheet>
    );
}

export default StarterExercises;
