import { type JSX } from "react";
import { formatDateLabel } from "../../../utils/date";
import { LogForm } from "../../../utils/workout-draft";
import "./DraftQuestion.css";

interface DraftQuestionProps {
    draft: LogForm;
    // The routine day about to be logged; empty for a blank workout.
    newName: string;
    // False when the new workout couldn't load; the draft can still be continued.
    canStart: boolean;
    onContinue: () => void;
    onStartNew: () => void;
}

// Shown instead of the form when an older unsaved workout is waiting.
function DraftQuestion({ draft, newName, canStart, onContinue, onStartNew }: DraftQuestionProps): JSX.Element {
    const name = draft.name.trim();
    const from = draft.date ? " from " + formatDateLabel(draft.date) : "";

    return (
        <section className="panel glass">
            <p className="draft-question-text">
                You have an unsaved {name && name + " "}workout{from}.
            </p>
            <div className="draft-question-actions">
                <button type="button" className="btn btn-primary" onClick={onContinue}>
                    Continue it
                </button>
                {canStart && (
                    <button type="button" className="btn btn-secondary" onClick={onStartNew}>
                        {newName ? "Start " + newName : "Start a new one"}
                    </button>
                )}
            </div>
            {canStart && <p className="hint">Starting a new one deletes the unsaved workout.</p>}
        </section>
    );
}

export default DraftQuestion;
