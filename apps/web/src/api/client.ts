import axios, { isAxiosError } from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:3000/api/v1",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

let onUnauthorized: () => void = () => {};

export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler;
}

// An expired session should send the user to the login page, whichever
// request happens to discover it.
api.interceptors.response.use(undefined, (error: unknown) => {
  if (isAxiosError(error) && error.response?.status === 401) onUnauthorized();
  return Promise.reject(error);
});

/** Fetches a resource and unwraps the API's `{ data }` envelope. */
export async function get<T>(url: string, params?: object): Promise<T> {
  const response = await api.get(url, { params });
  return response.data.data as T;
}

export function errorMessage(error: unknown) {
  if (isAxiosError(error)) {
    if (!error.response) {
      return "Can't reach the server. Check your connection and try again.";
    }
    const message: unknown = error.response.data?.message;
    if (typeof message === "string") return message;
  }
  return "Something went wrong. Please try again.";
}
