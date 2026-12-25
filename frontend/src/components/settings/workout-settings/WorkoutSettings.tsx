import { type JSX, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { authService } from "../../../services/auth.service";
import { ApiError } from "../../../services/http-client";
import { userService } from "../../../services/user.service";
import { userUpdated } from "../../../store/auth-slice";
import { useAppDispatch, useAppSelector } from "../../../store/hooks";
import { DEFAULT_WORKOUT_PREFERENCES, IWorkoutPreferences } from "../../../models/user";
import { fmtNum } from "../../../utils/workout-format";
import Switch from "../../switch/Switch";
import "./WorkoutSettings.css";

const WEIGHT_STEPS = [0.5, 1, 1.25, 2, 2.5, 5, 10];

// Settings → Workouts. Saved on the account at once, so every device follows.
function WorkoutSettings(): JSX.Element {
    const dispatch = useAppDispatch();
    const user = useAppSelector((state) => state.auth.user);
    const { trackRir, weightStepKg } = user?.preferences.workouts ?? DEFAULT_WORKOUT_PREFERENCES;

    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // The saved session can be older than a change made on another device.
    useEffect(() => {
        let current = true;
        authService
            .me()
            .then((fresh) => {
                if (current) dispatch(userUpdated(fresh));
            })
            .catch((err) => console.error("Failed to refresh workout settings", err));
        return () => {
            current = false;
        };
    }, [dispatch]);

    const save = async (changes: Partial<IWorkoutPreferences>): Promise<void> => {
        setSaving(true);
        setError(null);
        try {
            dispatch(userUpdated(await userService.setWorkoutPreferences(changes)));
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Failed to save workout settings");
        } finally {
            setSaving(false);
        }
    };

    const steps = WEIGHT_STEPS.includes(weightStepKg) ? WEIGHT_STEPS : [weightStepKg, ...WEIGHT_STEPS];

    return (
        <section className="settings-section glass" aria-labelledby="workout-settings">
            <h2 className="panel-title" id="workout-settings">
                Workouts
            </h2>

            <div className="wset-row">
                <div className="wset-main">
                    <p className="wset-name">Track RIR</p>
                    <p className="hint">
                        Adds a “reps in reserve” box to each set. Off hides it everywhere and keeps what you already
                        logged.
                    </p>
                </div>
                <Switch
                    checked={trackRir}
                    label="Track RIR"
                    disabled={saving}
                    onChange={(on) => void save({ trackRir: on })}
                />
            </div>

            <div className="wset-row">
                <label className="wset-main" htmlFor="weight-step">
                    <span className="wset-name">Weight step</span>
                    <span className="hint">How much suggestions add</span>
                </label>
                <select
                    id="weight-step"
                    className="input wset-step"
                    value={weightStepKg}
                    disabled={saving}
                    onChange={(e) => void save({ weightStepKg: Number(e.target.value) })}
                >
                    {steps.map((step) => (
                        <option key={step} value={step}>
                            {fmtNum(step)} kg
                        </option>
                    ))}
                </select>
            </div>

            <Link to="/settings/exercises" className="wset-row">
                <span className="wset-main">
                    <span className="wset-name">My exercises</span>
                    <span className="hint">Add, rename or remove, by muscle group</span>
                </span>
                <svg className="row-chev" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M9 6l6 6-6 6" />
                </svg>
            </Link>

            {error && (
                <p className="form-error" role="alert">
                    {error}
                </p>
            )}
        </section>
    );
}

export default WorkoutSettings;
