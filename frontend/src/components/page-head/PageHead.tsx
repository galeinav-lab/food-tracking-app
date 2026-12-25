import { type JSX, type ReactNode } from "react";
import { Link } from "react-router-dom";
import "./PageHead.css";

interface PageHeadProps {
    title: string;
    subtitle?: string;
    // Where the back arrow goes. onBack replaces it when leaving needs a check first.
    backTo: string;
    onBack?: () => void;
    // Optional button on the right.
    children?: ReactNode;
}

const ARROW = (
    <svg viewBox="0 0 24 24" className="page-head-arrow" aria-hidden="true">
        <path d="M15 6l-6 6 6 6" />
    </svg>
);

// Header of a page inside a section: back arrow, title, optional line under it.
function PageHead({ title, subtitle, backTo, onBack, children }: PageHeadProps): JSX.Element {
    return (
        <header className="page-head">
            {onBack ? (
                <button type="button" className="page-head-back glass" onClick={onBack} aria-label="Back">
                    {ARROW}
                </button>
            ) : (
                <Link to={backTo} className="page-head-back glass" aria-label="Back">
                    {ARROW}
                </Link>
            )}
            <div className="page-head-main">
                <h1 className="page-head-title">{title}</h1>
                {subtitle && <p className="page-head-sub">{subtitle}</p>}
            </div>
            {children}
        </header>
    );
}

export default PageHead;
