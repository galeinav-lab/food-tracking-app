import { type JSX } from "react";
import { GROUP_LABEL, groupOf } from "../../../models/strength";
import { ItemDraft } from "../../../utils/routine-draft";
import ActionMenu, { ActionMenuItem } from "../../action-menu/ActionMenu";
import "./ItemRow.css";

interface ItemRowProps {
    item: ItemDraft;
    menu: ActionMenuItem[];
    onChange: (item: ItemDraft) => void;
}

// One exercise of a routine day with its target: sets × rep range, or minutes.
function ItemRow({ item, menu, onChange }: ItemRowProps): JSX.Element {
    const field = (key: "sets" | "repMin" | "repMax" | "minutes", label: string): JSX.Element => (
        <input
            className="input item-row-number"
            inputMode={key === "minutes" ? "decimal" : "numeric"}
            autoComplete="off"
            aria-label={item.name + ", " + label}
            value={item[key]}
            onChange={(e) => onChange({ ...item, [key]: e.target.value })}
        />
    );

    return (
        <div className="item-row">
            <div className="item-row-top">
                <div className="item-row-main">
                    <p className="item-row-name">{item.name}</p>
                    <p className="item-row-group">{GROUP_LABEL[groupOf(item)]}</p>
                </div>
                <ActionMenu label={item.name + " options"} items={menu} />
            </div>

            <div className="item-row-target">
                {item.kind === "cardio" ? (
                    <>
                        {field("minutes", "minutes")}
                        <span>minutes</span>
                    </>
                ) : (
                    <>
                        {field("sets", "sets")}
                        <span>sets ×</span>
                        {field("repMin", "lowest reps")}
                        <span>–</span>
                        {field("repMax", "highest reps")}
                        <span>reps</span>
                    </>
                )}
            </div>
        </div>
    );
}

export default ItemRow;
