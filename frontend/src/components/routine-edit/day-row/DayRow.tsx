import { type JSX } from "react";
import { DayDraft } from "../../../utils/routine-draft";
import ActionMenu, { ActionMenuItem } from "../../action-menu/ActionMenu";
import "./DayRow.css";

interface DayRowProps {
    day: DayDraft;
    selected: boolean;
    menu: ActionMenuItem[];
    onSelect: () => void;
    onRename: (name: string) => void;
}

// One day in the routine editor. Tapping the name or the count opens its exercises.
function DayRow({ day, selected, menu, onSelect, onRename }: DayRowProps): JSX.Element {
    const label = day.name.trim() || "Unnamed day";

    return (
        <div className={selected ? "day-row day-row-selected" : "day-row"}>
            <input
                className="input day-row-name"
                value={day.name}
                maxLength={40}
                placeholder="Day name"
                aria-label="Day name"
                onFocus={onSelect}
                onChange={(e) => onRename(e.target.value)}
            />
            <button
                type="button"
                className="btn btn-secondary btn-sm day-row-count"
                aria-pressed={selected}
                aria-label={label + ": show exercises"}
                onClick={onSelect}
            >
                {day.items.length === 0 ? "empty" : day.items.length + " ex."}
            </button>
            <ActionMenu label={label + " options"} items={menu} />
        </div>
    );
}

export default DayRow;
