import { type JSX, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { strengthService } from "../../services/strength.service";
import { ApiError } from "../../services/http-client";
import { GROUP_LABEL, IStrengthExercise, LIBRARY_GROUPS, groupOf } from "../../models/strength";
import ActionMenu from "../action-menu/ActionMenu";
import ConfirmSheet from "../confirm-sheet/ConfirmSheet";
import ExerciseForm from "../exercise-form/ExerciseForm";
import PageHead from "../page-head/PageHead";
import Sheet from "../sheet/Sheet";
import Skeleton, { SkeletonGroup } from "../skeleton/Skeleton";
import "./ExerciseLibrary.css";

// Settings → My exercises: the library by muscle group, then Cardio. Names and
// groups only; the numbers come from logged workouts.
function ExerciseLibrary(): JSX.Element {
    const [exerciseList, setExerciseList] = useState<IStrengthExercise[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);

    // "new" = the add form; otherwise the exercise being edited.
    const [editing, setEditing] = useState<IStrengthExercise | "new" | null>(null);
    const [toDelete, setToDelete] = useState<IStrengthExercise | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        setLoadError(false);
        try {
            setExerciseList(await strengthService.list());
        } catch (err) {
            console.error("Failed to load exercises", err);
            setLoadError(true);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const onSaved = (saved: IStrengthExercise): void => {
        setExerciseList((list) =>
            list.some((ex) => ex._id === saved._id)
                ? list.map((ex) => (ex._id === saved._id ? saved : ex))
                : [...list, saved]
        );
        setEditing(null);
    };

    const closeDelete = (): void => {
        setToDelete(null);
        setError(null);
    };

    const onDelete = async (exercise: IStrengthExercise): Promise<void> => {
        setDeleting(true);
        setError(null);
        try {
            await strengthService.remove(exercise._id);
            setExerciseList((list) => list.filter((ex) => ex._id !== exercise._id));
            closeDelete();
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Failed to delete the exercise");
        } finally {
            setDeleting(false);
        }
    };

    const groups = LIBRARY_GROUPS.map((group) => ({
        group,
        exercises: exerciseList.filter((ex) => groupOf(ex) === group),
    })).filter((g) => g.exercises.length > 0);

    return (
        <div className="page-stack">
            <PageHead title="My exercises" backTo="/settings">
                <button type="button" className="btn btn-primary btn-sm library-add" onClick={() => setEditing("new")}>
                    + Add
                </button>
            </PageHead>

            {loading && (
                <SkeletonGroup label="Loading exercises" className="card-list">
                    <Skeleton shape="block" height="160px" />
                    <Skeleton shape="block" height="160px" />
                    <Skeleton shape="block" height="160px" />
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

            {!loading && !loadError && groups.length === 0 && (
                <p className="hint">No exercises yet. Add the ones you train with.</p>
            )}

            {!loading &&
                !loadError &&
                groups.map(({ group, exercises }) => (
                    <section key={group} className="panel glass">
                        <h2 className="panel-title">{GROUP_LABEL[group]}</h2>
                        <div>
                            {exercises.map((exercise) => (
                                <div key={exercise._id} className="library-row">
                                    <Link to={"/workouts/exercise/" + exercise._id} className="library-name">
                                        {exercise.name}
                                    </Link>
                                    <ActionMenu
                                        label={exercise.name + " options"}
                                        items={[
                                            { label: "Edit", onSelect: () => setEditing(exercise) },
                                            { label: "Delete", onSelect: () => setToDelete(exercise), danger: true },
                                        ]}
                                    />
                                </div>
                            ))}
                        </div>
                    </section>
                ))}

            {editing && (
                <Sheet
                    title={editing === "new" ? "New exercise" : "Edit exercise"}
                    ariaLabel={editing === "new" ? "New exercise" : "Edit exercise"}
                    onClose={() => setEditing(null)}
                >
                    <ExerciseForm
                        initial={editing === "new" ? null : editing}
                        onSaved={onSaved}
                        onCancel={() => setEditing(null)}
                    />
                </Sheet>
            )}

            {toDelete && (
                <ConfirmSheet
                    title={"Delete " + toDelete.name + "?"}
                    text="It leaves your list and your routine. Workouts you already logged keep it."
                    confirmLabel={deleting ? "Deleting…" : "Delete"}
                    busy={deleting}
                    error={error}
                    onConfirm={() => void onDelete(toDelete)}
                    onClose={closeDelete}
                />
            )}
        </div>
    );
}

export default ExerciseLibrary;
