import { type JSX } from "react";
import { type ThemeAccent, type ThemeMode, setThemePrefs, useThemePrefs } from "../../styles/theme";
import "./Customize.css";

const MODES: { value: ThemeMode; label: string }[] = [
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
    { value: "system", label: "System" },
];

const ACCENTS: { value: ThemeAccent; label: string }[] = [
    { value: "lime", label: "Lime" },
    { value: "blue", label: "Blue" },
    { value: "purple", label: "Purple" },
    { value: "orange", label: "Orange" },
];

const CHECK = (
    <svg className="customize-check" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
);

// Theme picker. Every tap applies and saves at once (this device only, see
// styles/theme.ts); there is no save button. Choices use the shared toggle
// pattern (.btn-secondary + aria-pressed), so Tab + Enter/Space work as usual.
function Customize(): JSX.Element {
    const prefs = useThemePrefs();

    return (
        <div className="customize stagger">
            <h1 className="customize-title">Customize</h1>

            <section className="customize-section glass" aria-labelledby="customize-mode">
                <h2 className="customize-heading" id="customize-mode">Mode</h2>
                <div className="customize-modes">
                    {MODES.map(({ value, label }) => (
                        <button
                            key={value}
                            type="button"
                            className="btn btn-secondary customize-mode"
                            aria-pressed={prefs.mode === value}
                            onClick={() => setThemePrefs({ mode: value })}
                        >
                            {label}
                        </button>
                    ))}
                </div>
                <p className="customize-help">System follows your phone's light or dark setting.</p>
            </section>

            <section className="customize-section glass" aria-labelledby="customize-accent">
                <h2 className="customize-heading" id="customize-accent">Accent color</h2>
                <div className="customize-accents">
                    {ACCENTS.map(({ value, label }) => (
                        <button
                            key={value}
                            type="button"
                            className={`btn btn-secondary customize-accent customize-accent-${value}`}
                            aria-pressed={prefs.accent === value}
                            onClick={() => setThemePrefs({ accent: value })}
                        >
                            <span className="customize-swatch" aria-hidden="true" />
                            <span className="customize-accent-label">{label}</span>
                            {prefs.accent === value && CHECK}
                        </button>
                    ))}
                </div>
            </section>

            <p className="customize-note">Saved on this device. Logging out keeps it.</p>
        </div>
    );
}

export default Customize;
