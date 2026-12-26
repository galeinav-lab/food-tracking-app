import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { workoutService } from "../../services/workout.service";
import { store } from "../../store/store";
import { userUpdated } from "../../store/auth-slice";
import { LogForm, loadDraft, saveDraft } from "../../utils/workout-draft";
import { TEST_USER } from "../../test-user";
import WorkoutLog from "./WorkoutLog";

jest.mock("../../services/workout.service");
const prefill = workoutService.prefill as jest.MockedFunction<typeof workoutService.prefill>;

const OLD_DRAFT: LogForm = { date: "2026-01-04", name: "Push", routineId: "r", routineDayId: "push", entries: [] };

async function openLog(): Promise<void> {
    render(
        <Provider store={store}>
            <MemoryRouter initialEntries={["/workouts/log?day=pull"]}>
                <WorkoutLog />
            </MemoryRouter>
        </Provider>
    );
    await screen.findByText(/You have an unsaved Push workout from/);
}

beforeEach(() => {
    store.dispatch(userUpdated(TEST_USER));
    saveDraft(TEST_USER._id, OLD_DRAFT);
    prefill.mockResolvedValue({ routineId: "r", routineDayId: "pull", dayName: "Pull", items: [] });
});

test("an old draft is asked about before any form, and nothing is deleted yet", async () => {
    await openLog();
    expect(screen.queryByLabelText("Date")).not.toBeInTheDocument();
    expect(loadDraft(TEST_USER._id)).toEqual(OLD_DRAFT);
});

test("Continue it opens the draft", async () => {
    await openLog();
    userEvent.click(screen.getByRole("button", { name: "Continue it" }));
    expect(screen.getByLabelText("Name (optional)")).toHaveValue("Push");
    expect(screen.getByLabelText("Date")).toHaveValue("2026-01-04");
    expect(loadDraft(TEST_USER._id)).toEqual(OLD_DRAFT);
});

test("Start opens the workout that was asked for and deletes the draft", async () => {
    await openLog();
    userEvent.click(screen.getByRole("button", { name: "Start Pull" }));
    expect(screen.getByLabelText("Name (optional)")).toHaveValue("Pull");
    expect(loadDraft(TEST_USER._id)).toBeNull();
});
