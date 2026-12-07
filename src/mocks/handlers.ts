import { http, HttpResponse } from "msw";
import { SNAPSHOT_PATH } from "../data/api";
import recorded from "./snapshot.json";

// The network as the app sees it in development and tests: the recorded snapshot at the snapshot's address.
export const handlers = [http.get(SNAPSHOT_PATH, () => HttpResponse.json(recorded))];
