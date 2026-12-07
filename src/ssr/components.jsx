import { Fragment } from "react";

export function tagHref(tag) {
  return `/tag.html?tag=${encodeURIComponent(tag.replace(/^#/, "").toLowerCase())}`;
}

export function threadHref(id) {
  return `/thread.html?id=${encodeURIComponent(id)}`;
}

export function AuthLink({ user }) {
  if (!user) {
    return (
      <a href="/login.html" className="login-btn" id="auth-link">
        Login
      </a>
    );
  }

  return (
    <>
      <a href="/login.html" className="login-btn" id="auth-link" data-user={user} title="Log out">
        {user}
      </a>
      <form id="logout-form" method="POST" action="/logout" hidden></form>
    </>
  );
}

export function Message({ id, text, success = false }) {
  return (
    <p id={id} className={text ? (success ? "success-msg" : "error-msg") : undefined}>
      {text}
    </p>
  );
}

export function Media({ media, className }) {
  if (media.type?.startsWith("image/")) {
    return <img className={className} src={media.url} alt={media.name || "Attached image"} />;
  }
  if (media.type?.startsWith("video/")) {
    return <video className={className} src={media.url} controls />;
  }
  if (media.type?.startsWith("audio/")) {
    return <audio className={className} src={media.url} controls />;
  }
  return null;
}

export function TagLinks({ tags }) {
  return tags.map((tag, index) => (
    <Fragment key={tag}>
      {index > 0 && " "}
      <a href={tagHref(tag)}>{tag}</a>
    </Fragment>
  ));
}

export function Reactions({ action, back, likes, dislikes, reaction }) {
  return (
    <form className="thread-actions" method="POST" action={action}>
      <input type="hidden" name="back" value={back} />
      <button
        type="submit"
        name="type"
        value="like"
        className={reaction === "like" ? "like-btn active" : "like-btn"}
        aria-label="Like"
      ></button>
      <span className="like-count">{likes}</span>
      <button
        type="submit"
        name="type"
        value="dislike"
        className={reaction === "dislike" ? "dislike-btn active" : "dislike-btn"}
        aria-label="Dislike"
      ></button>
      <span className="dislike-count">{dislikes}</span>
    </form>
  );
}

export function ThreadCard({ thread, back }) {
  return (
    <article className="thread-card" data-thread-id={thread.id}>
      <h2>
        <a href={threadHref(thread.id)}>{thread.title}</a> <TagLinks tags={thread.tags} />
      </h2>
      <Reactions
        action={`/threads/${encodeURIComponent(thread.id)}/react`}
        back={back}
        likes={thread.likes}
        dislikes={thread.dislikes}
        reaction={thread.reaction}
      />
    </article>
  );
}

export function ThreadList({ threads, back, empty }) {
  if (!threads.length) {
    return <p className="no-tagged-threads">{empty}</p>;
  }
  return threads.map((thread) => <ThreadCard key={thread.id} thread={thread} back={back} />);
}

export function Comment({ comment, back }) {
  const action = `/comments/${encodeURIComponent(comment.id)}/react`;
  return (
    <article className="comment-block" data-comment-id={comment.id}>
      <strong className="comment-author">{comment.author}</strong>
      {comment.text && <p>{comment.text}</p>}
      {comment.media.map((media) => (
        <Media key={media.url} media={media} className="comment-media" />
      ))}
      <form className="comment-actions" method="POST" action={action}>
        <input type="hidden" name="back" value={back} />
        <button
          type="submit"
          name="type"
          value="like"
          className={`comment-reaction-btn like${comment.reaction === "like" ? " active" : ""}`}
          aria-label="Like comment"
        >
          &#128077; <span>{comment.likes}</span>
        </button>
        <button
          type="submit"
          name="type"
          value="dislike"
          className={`comment-reaction-btn dislike${comment.reaction === "dislike" ? " active" : ""}`}
          aria-label="Dislike comment"
        >
          &#128078; <span>{comment.dislikes}</span>
        </button>
      </form>
    </article>
  );
}

export function Pagination({ id, page, pages }) {
  const pageHref = (number) => `${threadHref(id)}&page=${number}#comments`;
  return (
    <nav className="pagination" aria-label="Comment pages">
      {page > 1 ? <a href={pageHref(page - 1)}>&larr; Previous</a> : <span></span>}
      <span>
        Page {page} of {pages}
      </span>
      {page < pages ? <a href={pageHref(page + 1)}>Next &rarr;</a> : <span></span>}
    </nav>
  );
}
