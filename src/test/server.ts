import { setupServer } from "msw/node";
import { handlers } from "../mocks/handlers";

// The same handlers as the browser's worker: the tests see the network the app sees in development.
export const server = setupServer(...handlers);
