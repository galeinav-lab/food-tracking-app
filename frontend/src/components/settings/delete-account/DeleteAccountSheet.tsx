import { type FormEvent, type JSX, useState } from "react";
import { useAppDispatch, useAppSelector } from "../../../store/hooks";
import { logout } from "../../../store/auth-slice";
import { ApiError } from "../../../services/http-client";
import { toastBus } from "../../../services/toast-bus";
import { userService } from "../../../services/user.service";
import { clearDraft } from "../../../utils/workout-draft";
import Sheet from "../../sheet/Sheet";
import { STREAK_TOAST_KEY } from "../../streak-card/StreakCard";
import "./DeleteAccountSheet.css";

interface DeleteAccountSheetProps {
    onClose: () => void;
}

// Settings → Delete account: what goes, then the password to confirm it.
function DeleteAccountSheet({ onClose }: DeleteAccountSheetProps): JSX.Element {
    const dispatch = useAppDispatch();
    const userId = useAppSelector((state) => state.auth.user?._id ?? "");
    const [password, setPassword] = useState("");
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const onSubmit = async (e: FormEvent): Promise<void> => {
        e.preventDefault();
        setDeleting(true);
        setError(null);
        try {
            await userService.deleteAccount(password);
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Failed to delete your account");
            setDeleting(false);
            return;
        }
        // The theme stays: it belongs to the device, not the account.
        clearDraft(userId);
        localStorage.removeItem(STREAK_TOAST_KEY);
        toastBus.show({ kind: "success", headline: "Your account was deleted" });
        dispatch(logout()); // ProtectedRoute goes to the login page
    };

    const close = (): void => {
        if (!deleting) onClose();
    };

    return (
        <Sheet title="Delete your account?" ariaLabel="Delete your account" onClose={close}>
            <form className="delete-account" onSubmit={(e) => void onSubmit(e)}>
                <p className="delete-account-text">
                    This deletes your meals, weight, workouts, goals and saved foods for good. It can't be undone.
                </p>
                <div className="field">
                    <label className="field-label" htmlFor="delete-password">
                        Your password
                    </label>
                    <input
                        id="delete-password"
                        className="input"
                        type="password"
                        autoComplete="current-password"
                        value={password}
                        aria-invalid={error !== null}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                </div>
                {error && (
                    <p className="form-error" role="alert">
                        {error}
                    </p>
                )}
                <div className="delete-account-actions">
                    <button type="button" className="btn btn-secondary" onClick={close} disabled={deleting}>
                        Cancel
                    </button>
                    <button
                        type="submit"
                        className={deleting ? "btn btn-danger-fill btn-loading" : "btn btn-danger-fill"}
                        disabled={deleting || password === ""}
                        aria-busy={deleting}
                    >
                        {deleting ? "Deleting…" : "Delete my account"}
                    </button>
                </div>
            </form>
        </Sheet>
    );
}

export default DeleteAccountSheet;
