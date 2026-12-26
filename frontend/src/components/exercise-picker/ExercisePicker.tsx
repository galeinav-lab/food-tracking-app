import { type JSX, useCallback, useEffect, useState } from "react";
import { strengthService } from "../../services/strength.service";
import { GROUP_LABEL, IStarterExercise, IStrengthExercise, LIBRARY_GROUPS, groupOf } from "../../models/strength";
import ExerciseForm from "../exercise-form/ExerciseForm";
import Sheet from "../sheet/Sheet";
import Skeleton, { SkeletonGroup } from "../skeleton/Skeleton";
import StarterExercises from "../starter-exercises/StarterExercises";
import "./ExercisePicker.css";

interface ExercisePickerProps {
    // Already in the workout or routine day: shown, but can't be added twice.
    usedIds: string[];
    onPick: (exercise: IStrengthExercise) => void;
    onClose: () => void;
}

// Bottom sheet to pick from the library: by muscle group, then Cardio, with search
// and "create new". Used by the workout log and the routine editor.
function ExercisePicker({ usedIds, onPick, onClose }: ExercisePickerProps): JSX.Element {
    const [exerciseList, setExerciseList] = useState<IStrengthExercise[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [query, setQuery] = useState("");
    const [creating, setCreating] = useState(false);
    const [starters, setStarters] = useState<IStarterExercise[]>([]);
    const [choosingStarters, setChoosingStarters] = useState(false);

    // Without the starters the rest of the list still works.
    const loadStarters = useCallback(async () => {
        try {
            setStarters(await strengthService.listStarters());
        } catch (err) {
            console.error("Failed to load starter exercises", err);
            setStarters([]);
        }
    }, []);

    const load = useCallback(async () => {
        setLoading(true);
        setLoadError(false);
        try {
            const [list] = await Promise.all([strengthService.list(), loadStarters()]);
            setExerciseList(list);
        } catch (err) {
            console.error("Failed to load exercises", err);
            setLoadError(true);
        } finally {
            setLoading(false);
        }
    }, [loadStarters]);

    useEffect(() => {
        void load();
    }, [load]);

    const search = query.trim().toLowerCase();
    const matches = exerciseList.filter((ex) => ex.name.toLowerCase().includes(search));
    const groups = LIBRARY_GROUPS.map((group) => ({
        group,
        exercises: matches.filter((ex) => groupOf(ex) === group),
    })).filter((g) => g.exercises.length > 0);

    const hasStrength = exerciseList.some((ex) => ex.kind === "strength");
    const starterButton = starters.length > 0 && (
        <button
            type="button"
            className={hasStrength ? "btn btn-secondary btn-block" : "btn btn-primary btn-block"}
            onClick={() => setChoosingStarters(true)}
        >
            Add starter exercises
        </button>
    );

    if (choosingStarters) {
        return (
            <StarterExercises
                starters={starters}
                onAdded={() => {
                    setChoosingStarters(false);
                    void load();
                }}
                onClose={() => setChoosingStarters(false)}
            />
        );
    }

    if (creating) {
        return (
            <Sheet title="New exercise" ariaLabel="New exercise" onClose={onClose}>
                <ExerciseForm
                    initial={null}
                    defaultName={query.trim()}
                    onSaved={onPick}
                    onCancel={() => setCreating(false)}
                />
            </Sheet>
        );
    }

    return (
        <Sheet title="Add exercise or cardio" ariaLabel="Add exercise or cardio" onClose={onClose}>
            <div className="picker">
                <input
                    className="input"
                    type="search"
                    placeholder="Search your exercises"
                    aria-label="Search your exercises"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                />

                {loading && (
                    <SkeletonGroup label="Loading exercises" className="card-list">
                        <Skeleton shape="block" height="44px" />
                        <Skeleton shape="block" height="44px" />
                        <Skeleton shape="block" height="44px" />
                    </SkeletonGroup>
                )}

                {!loading && loadError && (
                    <div className="load-error">
                        <p className="hint">Couldn't load your exercises.</p>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>
                            Try again
                        </button>
                    </div>
                )}

                {!loading && !loadError && (
                    <>
                        {!hasStrength && starterButton}

                        {matches.length === 0 && (
                            <p className="hint">{search ? `Nothing called "${query.trim()}" yet.` : "No exercises yet."}</p>
                        )}

                        {groups.map(({ group, exercises }) => (
                            <section key={group} aria-label={GROUP_LABEL[group]}>
                                <h3 className="picker-group">{GROUP_LABEL[group]}</h3>
                                <div className="picker-list glass-inset">
                                    {exercises.map((ex) => {
                                        const used = usedIds.includes(ex._id);
                                        return (
                                            <button
                                                key={ex._id}
                                                type="button"
                                                className="picker-item"
                                                disabled={used}
                                                onClick={() => onPick(ex)}
                                            >
                                                {ex.name}
                                                {used && <span className="picker-used">Added</span>}
                                            </button>
                                        );
                                    })}
                                </div>
                            </section>
                        ))}

                        <button type="button" className="btn btn-dashed btn-block" onClick={() => setCreating(true)}>
                            + Create {search && matches.length === 0 ? '"' + query.trim() + '"' : "new"}
                        </button>
                        {hasStrength && starterButton}
                    </>
                )}
            </div>
        </Sheet>
    );
}

export default ExercisePicker;
