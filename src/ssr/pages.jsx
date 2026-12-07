import { Comment, Media, Message, Pagination, TagLinks, ThreadList } from "./components.jsx";

export function IndexPage({ threads, q, back }) {
  return (
    <>
      <form action="index.html" method="GET" className="search-form">
        <label htmlFor="search-input" className="sr-only">
          Search
        </label>
        <input
          type="text"
          id="search-input"
          name="q"
          maxLength={100}
          placeholder="Search threads..."
          defaultValue={q}
        />
        <button type="submit" className="search-btn">
          Search
        </button>
      </form>
      <ThreadList
        threads={threads}
        back={back}
        empty={q ? `Nothing found for "${q}".` : "No threads yet. Be the first to post!"}
      />
    </>
  );
}

export function TagPage({ tag, threads, back }) {
  return (
    <>
      <h1 id="tag-heading">#{tag}</h1>
      <ThreadList threads={threads} back={back} empty="No threads with this hashtag yet." />
    </>
  );
}

export function ThreadPage({ thread, comments, total, page, pages, user, back, error }) {
  return (
    <>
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
          <div className="clearfix"></div>
        </div>
        <div id="thread-tags">
          <TagLinks tags={thread.tags} />
        </div>
      </div>

      <section className="comments-section" id="comments">
        <h2>Comments ({total})</h2>

        <form
          id="comment-form"
          className="comment-form"
          method="POST"
          action={`/threads/${encodeURIComponent(thread.id)}/comments`}
          encType="multipart/form-data"
          noValidate
        >
          <p className="comment-author-line">
            Posting as <strong id="comment-author">{user || "Guest"}</strong>
          </p>
          <div className="comment-composer">
            <label htmlFor="comment-text" className="sr-only">
              Add a comment
            </label>
            <textarea id="comment-text" name="comment" rows={3} maxLength={2500} placeholder="Add a comment"></textarea>
            <div id="comment-attachment" className="comment-attachment" hidden>
              <span id="comment-attachment-name"></span>
              <button type="button" id="comment-remove-media" aria-label="Remove media">
                &times;
              </button>
            </div>
            <div className="comment-composer-toolbar">
              <label className="comment-media-btn" htmlFor="comment-media">
                Add a file
              </label>
              <input type="file" id="comment-media" name="media" accept="image/*,video/*,audio/*" multiple hidden />
              <div className="comment-composer-actions">
                <button type="button" id="comment-cancel" className="comment-cancel-btn">
                  Cancel
                </button>
                <button type="submit" className="comment-submit-btn">
                  Comment
                </button>
              </div>
            </div>
          </div>
          <Message id="comment-message" text={error} />
        </form>

        <div id="comments-list" className="comments-list">
          {comments.map((comment) => (
            <Comment key={comment.id} comment={comment} back={`${back}#comments`} />
          ))}
        </div>
        {pages > 1 && <Pagination id={thread.id} page={page} pages={pages} />}
      </section>
    </>
  );
}

export function NotFoundPage() {
  return (
    <div className="thread-body">
      <h1>Thread not found</h1>
      <p>
        This thread does not exist or was removed. <a href="index.html">Back to discussions</a>
      </p>
    </div>
  );
}
