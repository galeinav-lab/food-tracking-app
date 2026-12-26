import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { ApiError } from "../../../services/http-client";
import { userService } from "../../../services/user.service";
import { store } from "../../../store/store";
import { userUpdated } from "../../../store/auth-slice";
import { TEST_USER } from "../../../test-user";
import DeleteAccountSheet from "./DeleteAccountSheet";

jest.mock("../../../services/user.service");
const deleteAccount = userService.deleteAccount as jest.MockedFunction<typeof userService.deleteAccount>;

const DRAFT_KEY = "ft_workout_draft_" + TEST_USER._id;
const deleteButton = (): HTMLElement => screen.getByRole("button", { name: "Delete my account" });

beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(DRAFT_KEY, "{}");
    localStorage.setItem("ft_streak_toast", "2026-01-05");
    localStorage.setItem("ft_theme", "dark");
    store.dispatch(userUpdated(TEST_USER));
    render(
        <Provider store={store}>
            <DeleteAccountSheet onClose={() => undefined} />
        </Provider>
    );
});

test("the button is disabled until a password is typed", () => {
    expect(deleteButton()).toBeDisabled();
    userEvent.type(screen.getByLabelText("Your password"), "x");
    expect(deleteButton()).toBeEnabled();
});

test("a wrong password stays in the sheet, still logged in", async () => {
    deleteAccount.mockRejectedValue(new ApiError("That password isn't right.", 400));
    userEvent.type(screen.getByLabelText("Your password"), "wrong");
    userEvent.click(deleteButton());

    expect(await screen.findByRole("alert")).toHaveTextContent("That password isn't right.");
    expect(deleteAccount).toHaveBeenCalledWith("wrong");
    expect(deleteButton()).toBeEnabled();
    expect(store.getState().auth.user).toEqual(TEST_USER);
    expect(localStorage.getItem(DRAFT_KEY)).not.toBeNull();
});

test("the right password logs out and clears the account's data, not the theme", async () => {
    deleteAccount.mockResolvedValue({ deleted: true });
    userEvent.type(screen.getByLabelText("Your password"), "right");
    userEvent.click(deleteButton());

    await waitFor(() => expect(store.getState().auth.user).toBeNull());
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    expect(localStorage.getItem("ft_streak_toast")).toBeNull();
    expect(localStorage.getItem("ft_theme")).toBe("dark");
});
