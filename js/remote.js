// A signed-in account's progress documents, offered to the store in the same
// shape as Claude's database: documents with get / set / update / delete, and
// a listener that reports changes.

const POLL_MS = 3 * 60_000;
const MIN_PULL_GAP_MS = 20_000;

const snapshotOf = (docs) => ({
  metadata: { fromCache: false },
  docs: docs.map(({ id, data }) => ({ id, exists: true, data: () => data })),
});

/**
 * @param {(action: string, params?: object) => Promise<any>} call  a backend call made as the signed-in account
 * @param {{isVisible?: () => boolean, onVisible?: (listener: () => void) => () => void}} [page]  when the app is on screen
 */
export function remoteCollection(call, page = {}) {
  const isVisible = page.isVisible ?? (() => true);
  const onVisible = page.onVisible ?? (() => () => {});

  const doc = (id) => ({
    async get() {
      const { exists, data } = await call("doc_get", { id });
      return { exists, metadata: { fromCache: false }, data: () => data };
    },
    set: (data) => call("docs_write", { id, mode: "create", data }),
    // Refused with "not_found" when the document is missing; the store then creates it.
    update: (patch) => call("docs_write", { id, mode: "merge", data: patch }),
    delete: () => call("docs_write", { id, mode: "delete" }),
  });

  /**
   * Follow the account's documents: everything at once, then what changed, on
   * a timer and whenever the app comes back to the screen. An error ends the
   * listener, as in Claude's database; the store starts a new one.
   */
  function onSnapshot(onNext, onError) {
    let since = 0;
    let hasAnswered = false;
    let lastPull = 0;
    let timer = 0;
    let isPulling = false;
    let isOver = false;
    let stopWatching = () => {};

    const end = (error) => {
      isOver = true;
      clearTimeout(timer);
      stopWatching();
      onError(error);
    };
    const pull = async () => {
      if (isOver || isPulling) return;
      isPulling = true;
      clearTimeout(timer);
      try {
        const { rev, docs } = await call("docs_pull", { since });
        if (isOver) return;
        // The first answer is always passed on: it tells the store the server was heard from.
        if (!hasAnswered || docs.length > 0) onNext(snapshotOf(docs));
        hasAnswered = true;
        since = Math.max(since, rev);
        lastPull = Date.now();
        timer = setTimeout(() => { if (isVisible()) pull(); }, POLL_MS);
      } catch (error) {
        if (!isOver) end(error);
      } finally {
        isPulling = false;
      }
    };

    stopWatching = onVisible(() => {
      if (Date.now() - lastPull >= MIN_PULL_GAP_MS) pull();
    });
    pull();
    return () => {
      isOver = true;
      clearTimeout(timer);
      stopWatching();
    };
  }

  return { doc, onSnapshot };
}
