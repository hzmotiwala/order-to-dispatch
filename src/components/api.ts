/** Posts to one of the app's routes. Failures come back as an Error with a message to show. */
export async function post<T>(path: string, body: FormData | object): Promise<T> {
  const init: RequestInit =
    body instanceof FormData
      ? { method: "POST", body }
      : { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } };
  const response = await fetch(path, init).catch(() => null);
  if (!response) throw new Error("Couldn't reach the app. Check your connection.");
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error ?? "Something went wrong. Try again in a minute.");
  return data as T;
}
