import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { fetchJson, postData } from "../api.js";
import ReactionButtons from "../components/ReactionButtons.jsx";

function tagPath(tag) {
  return `/tag/${encodeURIComponent(tag.replace(/^#/, "").toLowerCase())}`;
}

export default function ThreadsPage() {
  const { tag } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get("q") || "";
  const [search, setSearch] = useState(q);
  const [threads, setThreads] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (tag) params.set("tag", tag);

    setStatus("loading");
    setError("");
    fetchJson(`/api/threads?${params}`, { signal: controller.signal })
      .then((data) => {
        setThreads(data);
        setStatus("success");
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError(requestError.message);
          setStatus("error");
        }
      });

    return () => controller.abort();
  }, [q, tag]);

  async function handleReact(threadId, type) {
    try {
      const counts = await postData(`/api/threads/${encodeURIComponent(threadId)}/react`, { type });
      setThreads((list) =>
        list
          .map((thread) => (thread.id === threadId ? { ...thread, ...counts } : thread))
          .sort((first, second) => second.likes - first.likes || first.dislikes - second.dislikes)
      );
    } catch (requestError) {
      if (requestError.status === 401) {
        window.location.href = "/login.html";
      } else {
        setError(requestError.message);
      }
    }
  }

  function handleSearch(event) {
    event.preventDefault();
    setSearchParams(search.trim() ? { q: search.trim() } : {});
  }

  return (
    <section className="app-page">
      <h1>{tag ? `#${tag}` : "Threads"}</h1>

      {!tag && (
        <form className="search-form" onSubmit={handleSearch}>
          <label htmlFor="app-search" className="sr-only">
            Search
          </label>
          <input
            type="text"
            id="app-search"
            maxLength={100}
            placeholder="Search threads..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <button type="submit" className="search-btn" disabled={status === "loading"}>
            Search
          </button>
        </form>
      )}

      {status === "loading" && (
        <div className="loading-state" role="status">
          <span className="loader" aria-hidden="true"></span>
          Loading threads…
        </div>
      )}
      {error && (
        <p className="error-msg" role="alert">
          {error}
        </p>
      )}
      {status === "success" && !threads.length && <p className="no-tagged-threads">No threads found.</p>}
      {status === "success" &&
        threads.map((thread) => (
          <article className="thread-card" key={thread.id}>
            <h2>
              <Link to={`/thread/${encodeURIComponent(thread.id)}`}>{thread.title}</Link>
              {thread.tags.map((threadTag) => (
                <span key={threadTag}>
                  {" "}
                  <Link to={tagPath(threadTag)}>{threadTag}</Link>
                </span>
              ))}
            </h2>
            <ReactionButtons
              likes={thread.likes}
              dislikes={thread.dislikes}
              reaction={thread.reaction}
              onReact={(type) => handleReact(thread.id, type)}
            />
          </article>
        ))}
    </section>
  );
}
