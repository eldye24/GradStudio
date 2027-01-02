import { useCallback, useState } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import { chatButton } from '../../chat/ChatHistory.jsx';
import { conversationsPath, latestFirst } from '../../chat/chatRequests.js';
import { useAuth } from '../../context/AuthContext.jsx';
import AdminConversationPage from './AdminConversationPage.jsx';
import { LoadState } from './AdminChatField.jsx';
import { heading, panel, useChatResource } from './adminChatData.js';

export default function AdminConversationsPage() {
  const { conversationId } = useParams();
  const { token } = useAuth();
  const list = useChatResource(conversationsPath, token);
  const [updates, setUpdates] = useState({});
  const conversations = latestFirst(
    (list.data?.conversations ?? []).map((item) => ({
      ...item,
      ...updates[item.id],
    })),
  );
  const listPanel = (
    <nav
      aria-label="Danh sách hội thoại"
      className={`${panel} p-4 ${conversationId ? 'hidden lg:block' : ''}`}
    >
      <h2 className={heading}>Hội thoại</h2>
      <LoadState resource={list} label="hội thoại" />
      {list.status === 'ready' && !conversations.length && (
        <p role="status">Chưa có hội thoại nào.</p>
      )}
      <ul className="m-0 mt-3 list-none space-y-2 p-0">
        {conversations.map((item) => (
          <li key={item.id}>
            <NavLink
              to={`/chat/${encodeURIComponent(item.id)}`}
              className="grid min-h-[44px] gap-1 rounded-xl border border-solid border-slate-200 p-3 text-sm text-slate-800 no-underline hover:bg-slate-50 aria-[current=page]:border-indigo-500 aria-[current=page]:bg-indigo-50"
            >
              <strong>{item.customerName}</strong>
              <span
                data-status={item.status}
                className="studio-status w-fit rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-950"
              >
                {item.status}
              </span>
              {item.lastMessagePreview && (
                <span className="line-clamp-2 wrap-anywhere text-slate-600">
                  {item.lastMessagePreview}
                </span>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );

  const updateConversation = useCallback((conversation, message) => {
    setUpdates((previous) => ({
      ...previous,
      [conversation.id]: {
        ...previous[conversation.id],
        ...conversation,
        ...(message && { lastMessagePreview: message.content }),
      },
    }));
  }, []);

  return (
    <section className="customer-chat mx-auto box-border w-full max-w-7xl space-y-4 px-4 py-6 text-left text-slate-800 [color-scheme:light] sm:px-6 lg:px-8">
      <h1 className="m-0 text-3xl leading-tight font-bold tracking-tight text-slate-950 sm:text-4xl">
        {conversationId ? 'Chi tiết hội thoại' : 'Danh sách hội thoại'}
      </h1>
      {conversationId ? (
        <>
          <Link
            to="/chat"
            className={`${chatButton} box-border inline-flex items-center no-underline lg:hidden`}
          >
            Về danh sách hội thoại
          </Link>
          <AdminConversationPage
            key={conversationId}
            id={conversationId}
            token={token}
            listPanel={listPanel}
            updateConversation={updateConversation}
          />
        </>
      ) : (
        listPanel
      )}
    </section>
  );
}
