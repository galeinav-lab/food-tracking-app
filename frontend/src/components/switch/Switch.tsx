import { type JSX } from "react";
import "./Switch.css";

interface SwitchProps {
    checked: boolean;
    // What it turns on, for screen readers.
    label: string;
    disabled?: boolean;
    onChange: (checked: boolean) => void;
}

// The shared on/off switch.
function Switch({ checked, label, disabled, onChange }: SwitchProps): JSX.Element {
    return (
        <button
            type="button"
            className="switch"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            disabled={disabled}
            onClick={() => onChange(!checked)}
        >
            <span className="switch-knob" />
        </button>
    );
}

export default Switch;
