import { type JSX } from "react";
import { Link } from "react-router-dom";
import { INewRecord } from "../../../models/workout";
import { RECORD_LABEL, groupRecords, recordText } from "../../../utils/workout-format";
import "./NewBests.css";

interface NewBestsProps {
    records: INewRecord[];
    isCurrentWeek: boolean;
}

// The week's records, one row per exercise, each opening its progress.
function NewBests({ records, isCurrentWeek }: NewBestsProps): JSX.Element {
    return (
        <section className="panel glass">
            <h2 className="panel-title">New bests {isCurrentWeek ? "this week" : "that week"}</h2>
            {groupRecords(records).map((group) => (
                <Link key={group.exerciseId} to={"/workouts/exercise/" + group.exerciseId} className="new-best">
                    <span className="new-best-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24">
                            <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" />
                            <path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" />
                        </svg>
                    </span>
                    <span className="new-best-main">
                        <span className="new-best-name">{group.name}</span>
                        <span className="new-best-text">
                            {recordText(group.records[0])} ·{" "}
                            {group.records.map((r) => RECORD_LABEL[r.kind]).join(", ").toLowerCase().replace("1rm", "1RM")}
                        </span>
                    </span>
                    <svg viewBox="0 0 24 24" className="row-chev" aria-hidden="true">
                        <path d="M9 6l6 6-6 6" />
                    </svg>
                </Link>
            ))}
        </section>
    );
}

export default NewBests;
