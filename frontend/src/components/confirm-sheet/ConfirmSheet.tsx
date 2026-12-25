import { type JSX } from "react";
import Sheet from "../sheet/Sheet";
import "./ConfirmSheet.css";

interface ConfirmSheetProps {
    title: string;
    text: string;
    confirmLabel: string;
    cancelLabel?: string;
    busy?: boolean;
    error?: string | null;
    onConfirm: () => void;
    onClose: () => void;
}

// "Are you sure?" for something that can't be undone.
function ConfirmSheet({
    title,
    text,
    confirmLabel,
    cancelLabel = "Cancel",
    busy = false,
    error,
    onConfirm,
    onClose,
}: ConfirmSheetProps): JSX.Element {
    return (
        <Sheet title={title} ariaLabel={title} onClose={onClose}>
            <p className="confirm-text">{text}</p>
            {error && (
                <p className="form-error" role="alert">
                    {error}
                </p>
            )}
            <div className="confirm-actions">
                <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
                    {cancelLabel}
                </button>
                <button
                    type="button"
                    className={busy ? "btn btn-danger btn-loading" : "btn btn-danger"}
                    onClick={onConfirm}
                    disabled={busy}
                    aria-busy={busy}
                >
                    {confirmLabel}
                </button>
            </div>
        </Sheet>
    );
}

export default ConfirmSheet;
