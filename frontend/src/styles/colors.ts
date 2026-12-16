// Chart and ring colours as CSS var() strings, so SVG and recharts follow the
// theme (data-theme / data-accent on <html>) like everything else. SVG
// presentation attributes (fill, stroke) and inline styles both resolve var(),
// and recharts passes colour strings through untouched. The values live in
// index.css; this file only names the tokens charts use.
export const colors = {
    // Ring arcs (hero, weekly ring) and the weight trend line: follow the accent.
    accent: "var(--accent-ring)",
    accentLine: "var(--accent-line)",
    macroProtein: "var(--macro-protein)",
    macroCarbs: "var(--macro-carbs)",
    macroFat: "var(--macro-fat)",
    macroFiber: "var(--macro-fiber)",
    water: "var(--water)",
    track: "var(--ring-track)",
    border: "var(--border)",
    textDim: "var(--text-dim)",
    surface: "var(--surface)",
    surface2: "var(--surface-2)",
    text: "var(--text)",
    muted: "var(--muted)",
    grid: "var(--chart-grid)",
    // Weekly bars: deficit day / surplus day.
    barDeficit: "var(--chart-bar-deficit)",
    barSurplus: "var(--chart-bar-surplus)",
    chartCursor: "var(--chart-cursor)", // hovered column
    barTrack: "var(--chart-bar-track)", // empty column behind a bar (day not logged)
    tooltipBg: "var(--glass-float-bg)",
    tooltipShadow: "var(--tooltip-shadow)",
} as const;

// recharts animates in JS, so the CSS reduced-motion kill-switch can't reach it.
const reduceMotion =
    typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Shared recharts theming so axes/tooltips match the theme.
export const chartTheme = {
    // Mirrors --dur-sweep / --ease-out (index.css): charts sweep in like the rings.
    animation: {
        isAnimationActive: !reduceMotion,
        animationDuration: 550,
        animationEasing: "ease-out",
    },
    axisTick: { fontSize: 11, fill: colors.muted },
    axisLine: { stroke: colors.border },
    tooltipContentStyle: {
        background: colors.tooltipBg,
        border: `1px solid ${colors.border}`,
        borderRadius: 14, // --r-control
        color: colors.text,
        boxShadow: colors.tooltipShadow,
    },
    tooltipLabelStyle: { color: colors.muted },
    tooltipItemStyle: { color: colors.text },
} as const;
