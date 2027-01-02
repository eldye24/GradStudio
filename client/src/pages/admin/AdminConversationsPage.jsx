import { useCallback, useState } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import { chatButton } from '../../chat/ChatHistory.jsx';
import {
  conversationsPath,
  filterConversations,
  latestFirst,
} from '../../chat/chatRequests.js';
import { useAuth } from '../../context/AuthContext.jsx';
import AdminConversationPage from './AdminConversationPage.jsx';
import { LoadState } from './AdminChatField.jsx';
import { heading, panel, useChatResource } from './adminChatData.js';

export default function AdminConversationsPage() {
  const { conversationId } = useParams();
  const { token } = useAuth();
  const list = useChatResource(conversationsPath, token);
  const [updates, setUpdates] = useState({});
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const conversations = latestFirst(
    (list.data?.conversations ?? []).map((item) => ({
      ...item,
      ...updates[item.id],
    })),
  );
  const visible = filterConversations(conversations, search, status);
  const listPanel = (
    <nav
      aria-label="Danh sách hội thoại"
      className={`${panel} p-4 ${conversationId ? 'hidden lg:block' : ''}`}
    >
      <h2 className={heading}>Hội thoại</h2>
      <div className="my-3 grid gap-3" role="search" aria-label="Lọc hội thoại">
        <label className="grid gap-1 text-sm">
          Tìm hội thoại
          <input
            className="staff-input"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Tên khách, mã lịch hoặc hội thoại…"
          />
        </label>
        <label className="grid gap-1 text-sm">
          Trạng thái hội thoại
          <select
            className="staff-input"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">Tất cả trạng thái</option>
            {['Chưa trả lời', 'Đang tư vấn', 'Đã chốt lịch', 'Hoàn thành'].map(
              (value) => (
                <option key={value}>{value}</option>
              ),
            )}
          </select>
        </label>
        {(search || status) && (
          <button
            type="button"
            className={chatButton}
            onClick={() => {
              setSearch('');
              setStatus('');
            }}
          >
            Xóa bộ lọc
          </button>
        )}
      </div>
      <LoadState resource={list} label="hội thoại" />
      {list.status === 'ready' && !conversations.length && (
        <p role="status">Chưa có hội thoại nào.</p>
      )}
      <ul className="m-0 mt-3 list-none space-y-2 p-0">
        {visible.map((item) => (
          <li key={item.id}>
            <NavLink
              to={`/chat/${encodeURIComponent(item.id)}`}
              className="grid min-h-[44px] gap-1 rounded-xl border border-solid border-slate-200 p-3 text-sm text-slate-800 no-underline hover:bg-slate-50 aria-[current=page]:border-indigo-500 aria-[current=page]:bg-indigo-50"
            >
              <strong>{item.customerName}</strong>
              <span className="text-sm wrap-anywhere text-slate-600">
                {item.bookingId
                  ? `Lịch chụp ${item.bookingId}`
                  : `Tư vấn · ${item.id}`}
              </span>
              {item.updatedAt && (
                <time
                  className="text-xs text-slate-600"
                  dateTime={item.updatedAt}
                >
                  Cập nhật{' '}
                  {new Intl.DateTimeFormat('vi-VN', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                    timeZone: 'Asia/Ho_Chi_Minh',
                  }).format(new Date(item.updatedAt))}{' '}
                  · giờ Việt Nam
                </time>
              )}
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
      {list.status === 'ready' && conversations.length > 0 && (
        <p role="status" className="mt-3 text-sm">
          {visible.length
            ? `${visible.length} / ${conversations.length} hội thoại`
            : 'Không có hội thoại phù hợp. Hãy đổi hoặc xóa bộ lọc.'}
        </p>
      )}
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
