import { type JSX } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Login from "../../auth/login/Login";
import Register from "../../auth/register/Register";
import ProtectedRoute from "../../protected-route/ProtectedRoute";
import RequireOnboarding from "../../require-onboarding/RequireOnboarding";
import RedirectIfOnboarded from "../../redirect-if-onboarded/RedirectIfOnboarded";
import Home from "../../home/Home";
import History from "../../history/History";
import Weight from "../../weight/Weight";
import WeeklyCalories from "../../weekly-calories/WeeklyCalories";
import Settings from "../../settings/Settings";
import GoalsEdit from "../../goals-edit/GoalsEdit";
import SavedFoods from "../../saved-foods/SavedFoods";
import Workouts from "../../workouts/Workouts";
import WorkoutLog from "../../workout-log/WorkoutLog";
import WorkoutDetail from "../../workout-detail/WorkoutDetail";
import ExerciseProgress from "../../exercise-progress/ExerciseProgress";
import Routine from "../../routine/Routine";
import RoutineEdit from "../../routine-edit/RoutineEdit";
import ExerciseLibrary from "../../exercise-library/ExerciseLibrary";
import Customize from "../../customize/Customize";
import OnboardingWizard from "../../onboarding/OnboardingWizard";
import "./Main.css";

// Main owns the app's routing. The bottom nav + logging sheet (in Layout) sit
// fixed below it for the authenticated, onboarded app.
function Main(): JSX.Element {
    const { pathname } = useLocation();

    return (
        <main className="content">
            {/* Page transition: keyed by path so each new page fades in. Opacity only
                and no held fill-mode — a transform here would turn this wrapper into
                the containing block for the pages' position: fixed layers (e.g. an
                exercise picker sheet). */}
            <div key={pathname} className="fade-in">
                <Routes>
                    {/* Public */}
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />

                    {/* Protected (must be authenticated) */}
                    <Route element={<ProtectedRoute />}>
                        {/* Onboarding: only for users who haven't completed it. */}
                        <Route element={<RedirectIfOnboarded />}>
                            <Route path="/onboarding" element={<OnboardingWizard />} />
                        </Route>

                        {/* Main app: only once onboarding is complete. */}
                        <Route element={<RequireOnboarding />}>
                            <Route path="/" element={<Home />} />
                            <Route path="/history" element={<History />} />
                            <Route path="/weight" element={<Weight />} />
                            <Route path="/weekly" element={<WeeklyCalories />} />
                            <Route path="/saved-foods" element={<SavedFoods />} />
                            <Route path="/workouts" element={<Workouts />} />
                            <Route path="/workouts/log" element={<WorkoutLog />} />
                            <Route path="/workouts/routine" element={<Routine />} />
                            <Route path="/workouts/routine/edit" element={<RoutineEdit />} />
                            <Route path="/workouts/exercise/:id" element={<ExerciseProgress />} />
                            <Route path="/workouts/:id" element={<WorkoutDetail />} />
                            <Route path="/workouts/:id/edit" element={<WorkoutLog />} />
                            {/* The old lifts list. */}
                            <Route path="/strength" element={<Navigate to="/workouts" replace />} />
                            <Route path="/settings" element={<Settings />} />
                            <Route path="/settings/goals" element={<GoalsEdit />} />
                            <Route path="/settings/exercises" element={<ExerciseLibrary />} />
                            <Route path="/settings/customize" element={<Customize />} />
                        {/* Recalculate targets: the onboarding wizard in update mode,
                            for already-onboarded users (the /onboarding guard is untouched). */}
                        <Route
                            path="/settings/goals/recalculate"
                            element={<OnboardingWizard mode="update" />}
                        />
                        </Route>
                    </Route>

                    {/* Unknown routes -> home (which enforces auth + onboarding). */}
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </div>
        </main>
    );
}

export default Main;
