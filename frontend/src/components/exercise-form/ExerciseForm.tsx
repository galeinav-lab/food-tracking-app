import { type FormEvent, type JSX, useState } from "react";
import { strengthService } from "../../services/strength.service";
import { ApiError } from "../../services/http-client";
import { GROUP_LABEL, IStrengthExercise, LIBRARY_GROUPS, LibraryGroup, MUSCLE_GROUPS } from "../../models/strength";
import "./ExerciseForm.css";

interface ExerciseFormProps {
    // null = create; otherwise the library exercise being edited.
    initial: IStrengthExercise | null;
    // Prefill for a new one, e.g. what was typed in the picker's search.
    defaultName?: string;
    defaultGroup?: LibraryGroup;
    onSaved: (exercise: IStrengthExercise) => void;
    onCancel: () => void;
}

// Name + muscle group (or Cardio) of a library exercise. Goes inside a <Sheet>.
// Strength and cardio can't be swapped later, so editing a cardio only renames it.
function ExerciseForm({ initial, defaultName = "", defaultGroup, onSaved, onCancel }: ExerciseFormProps): JSX.Element {
    const [name, setName] = useState(initial?.name ?? defaultName);
    const [group, setGroup] = useState<LibraryGroup | "">(initial?.muscleGroup ?? defaultGroup ?? "");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const isCardioEdit = initial?.kind === "cardio";
    const groupList: readonly LibraryGroup[] = initial ? MUSCLE_GROUPS : LIBRARY_GROUPS;

    const onSubmit = async (e: FormEvent): Promise<void> => {
        e.preventDefault();
        if (!name.trim()) {
            setError("Enter a name.");
            return;
        }
        if (!isCardioEdit && group === "") {
            setError("Pick a muscle group, or Cardio.");
            return;
        }

        const muscleGroup = group === "" || group === "cardio" ? undefined : group;
        setError(null);
        setSaving(true);
        try {
            const saved = initial
                ? await strengthService.update(initial._id, { name: name.trim(), muscleGroup })
                : await strengthService.create({
                      kind: muscleGroup ? "strength" : "cardio",
                      name: name.trim(),
                      muscleGroup,
                  });
            onSaved(saved);
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Failed to save exercise");
            setSaving(false);
        }
    };

    return (
        <form className="ex-form" onSubmit={onSubmit}>
            <div className="field">
                <label className="field-label" htmlFor="ex-form-name">
                    Name
                </label>
                <input
                    id="ex-form-name"
                    className="input"
                    value={name}
                    maxLength={80}
                    placeholder="e.g. Bench press"
                    onChange={(e) => setName(e.target.value)}
                    autoFocus={!initial}
                />
            </div>

            {!isCardioEdit && (
                <div className="field">
                    <label className="field-label" htmlFor="ex-form-group">
                        {initial ? "Muscle group" : "Muscle group or cardio"}
                    </label>
                    <select
                        id="ex-form-group"
                        className="input"
                        value={group}
                        onChange={(e) => setGroup(e.target.value as LibraryGroup)}
                    >
                        {group === "" && <option value="">Pick one</option>}
                        {groupList.map((g) => (
                            <option key={g} value={g}>
                                {GROUP_LABEL[g]}
                            </option>
                        ))}
                    </select>
                </div>
            )}

            {error && (
                <p className="form-error" role="alert">
                    {error}
                </p>
            )}

            <div className="ex-form-actions">
                <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={saving}>
                    Cancel
                </button>
                <button
                    type="submit"
                    className={saving ? "btn btn-primary btn-loading" : "btn btn-primary"}
                    disabled={saving}
                    aria-busy={saving}
                >
                    {saving ? "Saving…" : initial ? "Save changes" : "Add exercise"}
                </button>
            </div>
        </form>
    );
}

export default ExerciseForm;
