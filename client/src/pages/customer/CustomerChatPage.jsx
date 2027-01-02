import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiFetch } from '../../api/apiFetch.js';
import { useAuth } from '../../context/AuthContext.jsx';
import ChatComposer from '../../chat/ChatComposer.jsx';
import ChatHistory, { chatButton } from '../../chat/ChatHistory.jsx';
import {
  appendMessage,
  conversationAfterMessage,
  conversationPath,
  conversationsPath,
  latestFirst,
  loadChatData,
  inquiryFromSearch,
  sendChatMessage,
} from '../../chat/chatRequests.js';

const panel =
  'min-w-0 overflow-hidden rounded-2xl border border-solid border-slate-200 bg-white shadow-sm';

export default function CustomerChatPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialInquiry = inquiryFromSearch(searchParams.toString());
  const startsInquiry = useRef(Boolean(initialInquiry));
  const { token } = useAuth();
  const [list, setList] = useState({ status: 'loading', conversations: [] });
  const [selectedId, setSelectedId] = useState(null);
  const [showConversations, setShowConversations] = useState(false);
  const threadHeading = useRef(null);
  const [details, setDetails] = useState({});
  const [detailAttempt, setDetailAttempt] = useState(0);
  const [sending, setSending] = useState(false);
  const [responding, setResponding] = useState(false);
  const [responseError, setResponseError] = useState(null);
  const actionInFlight = useRef(false);
  const detail = details[selectedId];
  const historyViewport = useRef(null);
  const lastMessageId = detail?.messages?.at(-1)?.id;

  useEffect(() => {
    const viewport = historyViewport.current;
    if (viewport) viewport.scrollTop = viewport.scrollHeight;
  }, [lastMessageId, selectedId, showConversations]);
  const needsDetail = Boolean(selectedId && !detail?.loaded);
  const selected =
    detail?.conversation ??
    list.conversations.find((item) => item.id === selectedId);

  useEffect(() => {
    if (list.status !== 'loading') return;
    let active = true;
    loadChatData(conversationsPath, token)
      .then((data) => {
        const conversations = latestFirst(data.conversations);
        if (!active) return;
        setList({ status: 'ready', conversations });
        setSelectedId(
          startsInquiry.current ? null : (conversations[0]?.id ?? null),
        );
      })
      .catch(() => {
        if (active) setList({ status: 'error', conversations: [] });
      });
    return () => {
      active = false;
    };
  }, [list.status, token]);

  useEffect(() => {
    if (!needsDetail) return;
    let active = true;
    loadChatData(conversationPath(selectedId), token)
      .then((data) => {
        if (
          !data?.conversation ||
          !Array.isArray(data.messages) ||
          !Array.isArray(data.proposals)
        ) {
          throw new Error('Invalid conversation response');
        }
        if (!active) return;
        setDetails((previous) => {
          // Keep the POST response visible if the detail response omits that message.
          const received = new Set(data.messages.map((message) => message.id));
          const local = previous[selectedId]?.messages ?? [];
          return {
            ...previous,
            [selectedId]: {
              ...data,
              messages: [
                ...data.messages,
                ...local.filter((message) => !received.has(message.id)),
              ].toSorted(
                (first, second) =>
                  Date.parse(first.createdAt) - Date.parse(second.createdAt),
              ),
              loaded: true,
            },
          };
        });
        setList((previous) => ({
          ...previous,
          conversations: previous.conversations.map((item) =>
            item.id === selectedId ? { ...item, ...data.conversation } : item,
          ),
        }));
        setResponseError(null);
      })
      .catch(() => {
        if (active)
          setDetails((previous) => ({
            ...previous,
            [selectedId]: { ...previous[selectedId], error: true },
          }));
      });
    return () => {
      active = false;
    };
  }, [selectedId, needsDetail, detailAttempt, token]);

  function refresh(id = selectedId) {
    setDetails((previous) => ({
      ...previous,
      [id]: { ...previous[id], loaded: false, error: false },
    }));
    setDetailAttempt((attempt) => attempt + 1);
  }

  function selectConversation(id) {
    if (id === selectedId) return;
    startsInquiry.current = false;
    if (initialInquiry) setSearchParams({}, { replace: true });
    refresh(id);
    setSelectedId(id);
  }

  function updateList(conversation, message) {
    setList((previous) => ({
      ...previous,
      conversations: latestFirst([
        { ...conversation, lastMessagePreview: message.content },
        ...previous.conversations.filter((item) => item.id !== conversation.id),
      ]),
    }));
  }

  async function send(content, inquiry) {
    if (actionInFlight.current) return false;
    actionInFlight.current = true;
    setSending(true);
    try {
      const data = await sendChatMessage({
        conversationId: selectedId,
        content,
        inquiry,
        token,
      });
      const { message } = data;
      const conversation = conversationAfterMessage(selected, data);
      const id = conversation.id;
      setDetails((previous) => ({
        ...previous,
        [id]: {
          ...previous[id],
          conversation,
          messages: appendMessage(previous[id]?.messages ?? [], message),
          loaded: previous[id]?.loaded || data.routedToExisting === false,
          error: false,
        },
      }));
      updateList(conversation, message);
      setSelectedId(id);
      startsInquiry.current = false;
      if (initialInquiry) setSearchParams({}, { replace: true });
      return true;
    } finally {
      actionInFlight.current = false;
      setSending(false);
    }
  }

  async function respond(proposal, decision) {
    if (actionInFlight.current) return;
    actionInFlight.current = true;
    setResponding(true);
    setResponseError(null);
    const { id, conversationId } = proposal;
    try {
      const data = await apiFetch(
        `${conversationPath(conversationId)}/proposals/${encodeURIComponent(id)}/respond`,
        {
          method: 'POST',
          token,
          body: { decision },
        },
      );
      setDetails((previous) => {
        const current = previous[conversationId];
        return {
          ...previous,
          [conversationId]: {
            ...current,
            conversation: {
              ...current.conversation,
              status: data.conversationStatus,
            },
            proposals: current.proposals.map((item) =>
              item.id === data.proposal.id
                ? { ...item, ...data.proposal }
                : item,
            ),
          },
        };
      });
      setList((previous) => ({
        ...previous,
        conversations: previous.conversations.map((item) =>
          item.id === conversationId
            ? { ...item, status: data.conversationStatus }
            : item,
        ),
      }));
    } catch (error) {
      const stale = error.status === 409;
      setResponseError({
        id,
        stale,
        message: stale
          ? 'Đề xuất này không còn chờ phản hồi. Hãy bấm Cập nhật để xem lịch mới nhất.'
          : error.status
            ? error.message
            : 'Không thể gửi phản hồi. Vui lòng thử lại.',
      });
    } finally {
      actionInFlight.current = false;
      setResponding(false);
    }
  }

  const ready = list.status === 'ready';
  const busy = sending || responding;

  return (
    <section className="customer-chat mx-auto box-border flex w-full max-w-7xl flex-col gap-5 px-4 py-6 text-left text-slate-800 [color-scheme:light] sm:px-6 sm:py-8 lg:px-8">
      <h1 className="m-0 text-3xl leading-tight font-bold tracking-tight text-slate-950 sm:text-4xl">
        Trò chuyện với studio
      </h1>
      {list.status === 'loading' && (
        <p role="status" className={`${panel} p-4`}>
          Đang tải hội thoại…
        </p>
      )}
      {list.status === 'error' && (
        <div className={`${panel} flex flex-wrap items-center gap-2 p-4`}>
          <p role="alert" className="text-rose-800">
            Không thể tải hội thoại.
          </p>
          <button
            type="button"
            className={chatButton}
            onClick={() => setList({ status: 'loading', conversations: [] })}
          >
            Thử lại
          </button>
        </div>
      )}
      {ready && (
        <div
          className="customer-chat-workspace grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)] lg:gap-6"
          data-view={showConversations ? 'list' : 'thread'}
        >
          <button
            type="button"
            className={`${chatButton} conversation-switch`}
            aria-expanded={showConversations}
            aria-controls="customer-conversation-list"
            disabled={busy}
            onClick={() => setShowConversations((value) => !value)}
          >
            {showConversations
              ? '← Về cuộc trò chuyện'
              : `☰ Hội thoại (${list.conversations.length})`}
          </button>
          <aside
            id="customer-conversation-list"
            className={`${panel} conversation-list p-4`}
            aria-labelledby="chat-list-heading"
          >
            <h2
              id="chat-list-heading"
              className="mt-0 mb-3 text-lg font-semibold text-slate-950"
            >
              Hội thoại
            </h2>
            {!list.conversations.length && (
              <p role="status">Chưa có hội thoại nào.</p>
            )}
            <ul className="m-0 list-none space-y-2 p-0">
              {list.conversations.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-pressed={item.id === selectedId}
                    disabled={busy}
                    className={`${chatButton} grid w-full gap-1 text-left [overflow-wrap:anywhere] aria-pressed:border-indigo-600 aria-pressed:bg-indigo-50`}
                    onClick={() => {
                      selectConversation(item.id);
                      setShowConversations(false);
                      requestAnimationFrame(() =>
                        threadHeading.current?.focus(),
                      );
                    }}
                  >
                    <span>
                      {item.inquiry?.packageName || 'Tư vấn chụp ảnh'}
                      {item.bookingId && ` · ${item.bookingId}`}
                    </span>
                    <span className="text-xs font-normal text-slate-700">
                      {item.status}
                    </span>
                    {item.lastMessagePreview && (
                      <span className="line-clamp-2 text-xs font-normal text-slate-700">
                        {item.lastMessagePreview}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </aside>
          <div className={`${panel} customer-chat-thread`}>
            <header className="flex flex-wrap items-center justify-between gap-2 border-0 border-b border-solid border-slate-200 p-4 sm:p-5">
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <h2
                  ref={threadHeading}
                  tabIndex={-1}
                  className="m-0 text-lg font-semibold text-slate-950"
                >
                  {initialInquiry
                    ? 'Yêu cầu tư vấn gói chụp'
                    : selected?.inquiry?.packageName || 'Lịch sử trò chuyện'}
                </h2>
                {selected && (
                  <p
                    role="status"
                    className="text-sm font-semibold text-indigo-800"
                  >
                    {selected.status}
                  </p>
                )}
              </div>
              {selectedId && !detail?.error && (
                <button
                  type="button"
                  className={chatButton}
                  disabled={busy || needsDetail}
                  onClick={() => refresh()}
                >
                  Cập nhật
                </button>
              )}
            </header>
            <div
              ref={historyViewport}
              className="customer-message-history"
              role="region"
              aria-label="Tin nhắn hội thoại"
              tabIndex={0}
            >
              <ChatHistory
                detail={detail}
                loading={needsDetail && !detail?.error}
                error={detail?.error}
                refresh={() => refresh()}
                respond={respond}
                busy={busy || needsDetail}
                responseError={responseError}
              />
            </div>
            <ChatComposer
              key={initialInquiry ? searchParams.toString() : 'message'}
              initialInquiry={initialInquiry}
              send={send}
              busy={sending}
              unavailable={needsDetail || responding}
            />
          </div>
        </div>
      )}
    </section>
  );
}
