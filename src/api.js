export async function fetchJson(url, { signal, timeoutMs = 10000 } = {}) {
  const controller = new AbortController();
  let timedOut = false;
  const abortFromParent = () => controller.abort();

  if (signal) {
    if (signal.aborted) {
      controller.abort();
    } else {
      signal.addEventListener("abort", abortFromParent, { once: true });
    }
  }

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (response.status === 404) {
      throw new Error("Nothing was found here.");
    }
    if (!response.ok) {
      throw new Error(`The server returned HTTP ${response.status}.`);
    }

    try {
      return await response.json();
    } catch {
      throw new Error("The server returned invalid JSON.");
    }
  } catch (error) {
    if (timedOut) {
      throw new Error("The request timed out. Please try again.");
    }
    if (signal && signal.aborted) {
      throw error;
    }
    if (error instanceof TypeError) {
      throw new Error("Network error. Check your internet connection and try again.");
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
    if (signal) {
      signal.removeEventListener("abort", abortFromParent);
    }
  }
}

export async function postData(url, body) {
  const isForm = body instanceof FormData;
  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: isForm ? undefined : { "Content-Type": "application/json" },
      body: isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new Error("Network error. Check your connection and try again.");
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `The server returned HTTP ${response.status}.`);
    error.status = response.status;
    throw error;
  }
  return data;
}
