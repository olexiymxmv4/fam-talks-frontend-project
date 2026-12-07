import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchJson, postData } from "../api.js";
import ReactionButtons from "../components/ReactionButtons.jsx";
import { Media } from "../ssr/components.jsx";

function handleReactError(requestError, setError) {
  if (requestError.status === 401) {
    window.location.href = "/login.html";
  } else {
    setError(requestError.message);
  }
}

export default function ThreadPage() {
  const { id } = useParams();
  const threadUrl = `/api/threads/${encodeURIComponent(id)}`;
  const [thread, setThread] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [comments, setComments] = useState([]);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentError, setCommentError] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const fileInput = useRef(null);

  const loadComments = useCallback(
    async (nextPage, signal) => {
      setLoadingComments(true);
      setCommentError("");
      try {
        const data = await fetchJson(`${threadUrl}/comments?page=${nextPage}`, { signal });
        setComments((list) =>
          nextPage === 1
            ? data.comments
            : [...list, ...data.comments.filter((comment) => !list.some((item) => item.id === comment.id))]
        );
        setPage(data.page);
        setPages(data.pages);
        setTotal(data.total);
      } catch (requestError) {
        if (!signal?.aborted) {
          setCommentError(requestError.message);
        }
      } finally {
        setLoadingComments(false);
      }
    },
    [threadUrl]
  );

  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    setComments([]);
    setPage(0);

    fetchJson(threadUrl, { signal: controller.signal })
      .then((data) => {
        setThread(data);
        setStatus("success");
        return loadComments(1, controller.signal);
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError(requestError.message);
          setStatus("error");
        }
      });

    return () => controller.abort();
  }, [threadUrl, loadComments]);

  async function reactToThread(type) {
    try {
      const counts = await postData(`${threadUrl}/react`, { type });
      setThread((current) => ({ ...current, ...counts }));
    } catch (requestError) {
      handleReactError(requestError, setError);
    }
  }

  async function reactToComment(commentId, type) {
    try {
      const counts = await postData(`/api/comments/${encodeURIComponent(commentId)}/react`, { type });
      setComments((list) => list.map((comment) => (comment.id === commentId ? { ...comment, ...counts } : comment)));
    } catch (requestError) {
      handleReactError(requestError, setCommentError);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const files = Array.from(fileInput.current.files);
    if (!text.trim() && files.length === 0) {
      setCommentError("Write something or attach a file.");
      return;
    }
    if (files.some((file) => file.size > 5 * 1024 * 1024)) {
      setCommentError("The multimedia file must not exceed 5 MB.");
      return;
    }

    const body = new FormData();
    body.append("comment", text);
    files.forEach((file) => body.append("media", file));

    setSending(true);
    setCommentError("");
    try {
      const comment = await postData(`${threadUrl}/comments`, body);
      setComments((list) => [...list, comment]);
      setTotal((count) => count + 1);
      setText("");
      fileInput.current.value = "";
    } catch (requestError) {
      setCommentError(requestError.message);
    } finally {
      setSending(false);
    }
  }

  if (status === "loading") {
    return (
      <div className="loading-state" role="status">
        <span className="loader" aria-hidden="true"></span>
        Loading thread…
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="thread-body">
        <h1>Could not open the thread</h1>
        <p className="error-msg" role="alert">
          {error}
        </p>
        <Link to="/">Back to threads</Link>
      </div>
    );
  }

  return (
    <article className="app-page">
      <Link to="/" className="back-link">
        &larr; Back to threads
      </Link>
      <p className="thread-author">
        Posted by <strong>{thread.author}</strong>
      </p>
      <div className="thread-body">
        <h1>{thread.title}</h1>
        <div id="thread-content">
          {thread.media.map((media) => (
            <Media key={media.url} media={media} className="thread-media" />
          ))}
          <p>{thread.text}</p>
        </div>
        <div id="thread-tags">
          {thread.tags.map((tag) => (
            <Link key={tag} to={`/tag/${encodeURIComponent(tag.replace(/^#/, "").toLowerCase())}`}>
              {tag}
            </Link>
          ))}
          <ReactionButtons
            likes={thread.likes}
            dislikes={thread.dislikes}
            reaction={thread.reaction}
            onReact={reactToThread}
          />
        </div>
        {error && <p className="error-msg">{error}</p>}
      </div>

      <section className="comments-section">
        <h2>Comments ({total})</h2>

        <form className="comment-form" onSubmit={handleSubmit} noValidate>
          <div className="comment-composer">
            <label htmlFor="app-comment" className="sr-only">
              Add a comment
            </label>
            <textarea
              id="app-comment"
              rows={3}
              maxLength={2500}
              placeholder="Add a comment"
              value={text}
              onChange={(event) => setText(event.target.value)}
              disabled={sending}
            ></textarea>
            <div className="comment-composer-toolbar">
              <input type="file" ref={fileInput} accept="image/*,video/*,audio/*" multiple disabled={sending} />
              <div className="comment-composer-actions">
                <button type="submit" className="comment-submit-btn" disabled={sending}>
                  {sending ? "Sending…" : "Comment"}
                </button>
              </div>
            </div>
          </div>
          {commentError && (
            <p className="error-msg" role="alert">
              {commentError}
            </p>
          )}
        </form>

        <div className="comments-list">
          {comments.map((comment) => (
            <article className="comment-block" key={comment.id}>
              <strong className="comment-author">{comment.author}</strong>
              {comment.text && <p>{comment.text}</p>}
              {comment.media.map((media) => (
                <Media key={media.url} media={media} className="comment-media" />
              ))}
              <div className="comment-actions">
                <button
                  type="button"
                  className={`comment-reaction-btn like${comment.reaction === "like" ? " active" : ""}`}
                  aria-label="Like comment"
                  onClick={() => reactToComment(comment.id, "like")}
                >
                  &#128077; <span>{comment.likes}</span>
                </button>
                <button
                  type="button"
                  className={`comment-reaction-btn dislike${comment.reaction === "dislike" ? " active" : ""}`}
                  aria-label="Dislike comment"
                  onClick={() => reactToComment(comment.id, "dislike")}
                >
                  &#128078; <span>{comment.dislikes}</span>
                </button>
              </div>
            </article>
          ))}
        </div>

        {loadingComments && (
          <div className="loading-state" role="status">
            <span className="loader" aria-hidden="true"></span>
            Loading comments…
          </div>
        )}
        {!loadingComments && page < pages && (
          <button type="button" className="load-more-btn" onClick={() => loadComments(page + 1)}>
            Load more comments
          </button>
        )}
      </section>
    </article>
  );
}
