// Stands in for @anthropic-ai/sdk in every test (see moduleNameMapper).
export const createMessage = jest.fn();

class APIError extends Error {

    constructor(public status: number, message: string) {
        super(message);
    }

}

export default class Anthropic {

    static APIError = APIError;
    messages = { create: createMessage };

}
