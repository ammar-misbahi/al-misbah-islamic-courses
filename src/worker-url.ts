// The MongoDB connection string parser only consumes URL. Expose the same
// platform constructors as the Worker runtime without a CJS default import.
export const URL = globalThis.URL;
export const URLSearchParams = globalThis.URLSearchParams;
