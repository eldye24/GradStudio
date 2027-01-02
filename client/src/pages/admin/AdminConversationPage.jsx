import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../api/apiFetch.js';
import ChatComposer from '../../chat/ChatComposer.jsx';
import ChatHistory, { chatButton } from '../../chat/ChatHistory.jsx';
import {
  appendMessage,
  conversationAfterMessage,
  conversationPath,
  sendChatMessage,
} from '../../chat/chatRequests.js';
import AdminBookingForm from './AdminBookingForm.jsx';
import { LoadState } from './AdminChatField.jsx';
import AdminScheduleForm from './AdminScheduleForm.jsx';
import ResourceCalendar from './ResourceCalendar.jsx';
import {
  heading,
  panel,
  timeRange,
  useChatResource,
  validDate,
} from './adminChatData.js';
import './conversationWorkspace.css';

const studioDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
});
const columns = 'conversation-workspace';
const workspaceTabs = [
  ['list', 'Hội thoại'],
  ['chat', 'Trò chuyện'],
  ['schedule', 'Lịch & đặt chỗ'],
];

function ConversationWorkspace({
  detailResource,
  id,
  token,
  listPanel,
  updateConversation,
}) {
  const { data, status, retry } = detailResource;
  const inquiry = data.conversation.inquiry;
  const [date, setDate] = useState(
    () =>
      inquiry?.preferredDate ??
      data.proposals.at(-1)?.shootDate ??
      studioDate.format(new Date()),
  );
  const [packageId, setPackageId] = useState(inquiry?.packageId ?? '');
  const [local, setLocal] = useState(null);
  const [createdBooking, setCreatedBooking] = useState(null);
  const [action, setAction] = useState(null);
  const [activePanel, setActivePanel] = useState('chat');
  const inFlight = useRef(false);
  const history = useRef(null);
  const detail = local?.base === data ? local.detail : data;
  const { conversation, proposals } = detail;
  const accepted = proposals.find(({ status }) => status === 'accepted');
  const catalog = useChatResource('/api/catalog/services');
  const packages = (catalog.data?.services ?? []).flatMap(
    (service) => service.packages,
  );
  const bookings = useChatResource('/api/bookings', token);
  const availability = useChatResource(
    validDate(date)
      ? `/api/schedule/availability?date=${encodeURIComponent(date)}`
      : null,
    token,
  );
  const booking =
    createdBooking ??
    bookings.data?.bookings.find((item) => item.id === conversation.bookingId);
  const lastMessageId = detail.messages.at(-1)?.id;
  const remoteConversation = data.conversation;

  useEffect(() => {
    updateConversation(remoteConversation);
  }, [remoteConversation, updateConversation]);

  useEffect(() => {
    const viewport = history.current;
    if (!viewport) return;
    viewport.scrollTop = viewport.scrollHeight;
  }, [lastMessageId, activePanel]);

  const blockReason = conversation.bookingId
    ? (detail.bookingCreationBlockReason ?? 'Hội thoại đã có booking.')
    : status === 'error'
      ? 'Hãy cập nhật hội thoại để kiểm tra khách đã đồng ý chưa.'
      : status !== 'ready' || action
        ? 'Đang chờ cập nhật trạng thái hội thoại.'
        : detail.canCreateBooking === true
          ? ''
          : (detail.bookingCreationBlockReason ??
            'Chờ khách đồng ý giờ đề xuất.');

  async function mutate(name, request, applyResult) {
    if (inFlight.current) return false;
    inFlight.current = true;
    setAction(name);
    try {
      applyResult(await request());
      return true;
    } catch (error) {
      if (
        error.code === 'PROPOSAL_NOT_ACCEPTED' ||
        error.code === 'BOOKING_ALREADY_EXISTS'
      )
        retry();
      throw error;
    } finally {
      inFlight.current = false;
      setAction(null);
    }
  }

  function updateFromMessage(response, extra = {}) {
    const nextConversation = conversationAfterMessage(conversation, response);
    setLocal({
      base: data,
      detail: {
        ...detail,
        ...extra,
        conversation: nextConversation,
        messages: appendMessage(detail.messages, response.message),
      },
    });
    updateConversation(nextConversation, response.message);
  }

  function send(content) {
    return mutate(
      'message',
      () => sendChatMessage({ conversationId: id, content, token }),
      updateFromMessage,
    );
  }

  function propose(body) {
    return mutate(
      'proposal',
      () =>
        apiFetch(`${conversationPath(id)}/proposals`, {
          method: 'POST',
          token,
          body,
        }),
      (response) => {
        const superseded = new Set(response.supersededProposalIds);
        updateFromMessage(response, {
          proposals: [
            ...proposals.map((item) =>
              superseded.has(item.id) ? { ...item, status: 'expired' } : item,
            ),
            response.proposal,
          ],
        });
        retry();
      },
    );
  }

  function createBooking(body) {
    return mutate(
      'booking',
      () => apiFetch('/api/bookings', { method: 'POST', token, body }),
      (response) => {
        setCreatedBooking(response.booking);
        const nextConversation = {
          ...conversation,
          bookingId: response.booking.id,
        };
        setLocal({
          base: data,
          detail: {
            ...detail,
            conversation: nextConversation,
            bookingCreationBlockReason: 'Hội thoại đã có booking.',
          },
        });
        updateConversation(nextConversation);
      },
    );
  }

  function handleTabKey(event) {
    const tabs = [...event.currentTarget.querySelectorAll('[role="tab"]')];
    const current = tabs.indexOf(document.activeElement);
    let next;
    if (event.key === 'ArrowRight') next = (current + 1) % tabs.length;
    else if (event.key === 'ArrowLeft')
      next = (current - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else return;
    event.preventDefault();
    setActivePanel(workspaceTabs[next][0]);
    tabs[next].focus();
  }

  return (
    <div className={columns}>
      <div
        className="conversation-tabs"
        role="tablist"
        aria-label="Nội dung hội thoại"
        onKeyDown={handleTabKey}
      >
        {workspaceTabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`workspace-tab-${key}`}
            aria-selected={activePanel === key}
            aria-controls={`workspace-panel-${key}`}
            tabIndex={activePanel === key ? 0 : -1}
            onClick={() => setActivePanel(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        className="conversation-panel conversation-list-panel"
        id="workspace-panel-list"
        role="tabpanel"
        aria-labelledby="workspace-tab-list"
        hidden={activePanel !== 'list'}
      >
        {listPanel}
      </div>
      <div className="conversation-content">
        <div
          className="conversation-panel"
          id="workspace-panel-chat"
          role="tabpanel"
          aria-labelledby="workspace-tab-chat"
          tabIndex={0}
          hidden={activePanel !== 'chat'}
        >
          <section className={panel} aria-labelledby="admin-chat-heading">
            <header className="flex flex-wrap items-start justify-between gap-2 border-0 border-b border-solid border-slate-200 p-5">
              <div className="min-w-0 space-y-1">
                <h2 className={heading} id="admin-chat-heading">
                  {conversation.customerName}
                </h2>
                <p className="m-0 text-sm font-semibold text-indigo-800">
                  {conversation.status}
                </p>
                {inquiry && (
                  <p className="m-0 text-sm">{inquiry.packageName}</p>
                )}
              </div>
              <button
                type="button"
                className={chatButton}
                onClick={retry}
                disabled={Boolean(action) || status === 'loading'}
              >
                Làm mới
              </button>
            </header>
            <div ref={history} className="conversation-history overflow-y-auto">
              <ChatHistory
                detail={detail}
                loading={status === 'loading'}
                error={status === 'error'}
                refresh={retry}
                ownRole="Admin"
              />
            </div>
            <ChatComposer
              send={send}
              allowInquiry={false}
              busy={action === 'message'}
              unavailable={Boolean(action) || status === 'loading'}
            />
          </section>
        </div>
        <div
          className="conversation-panel conversation-tools"
          id="workspace-panel-schedule"
          role="tabpanel"
          aria-labelledby="workspace-tab-schedule"
          tabIndex={0}
          hidden={activePanel !== 'schedule'}
        >
          <section
            className={`${panel} conversation-context space-y-3 p-4`}
            aria-label="Thông tin tư vấn và lịch liên quan"
          >
            <p className="studio-eyebrow">THÔNG TIN ĐANG TƯ VẤN</p>
            <h2 className={heading}>
              {inquiry?.packageName ??
                booking?.packageName ??
                'Chưa chọn gói chụp'}
            </h2>
            {(inquiry?.serviceType ?? booking?.serviceType) && (
              <p className="text-sm">
                {inquiry?.serviceType ?? booking?.serviceType}
              </p>
            )}
            <h3 className="text-sm font-semibold">Lịch đề xuất gần nhất</h3>
            {proposals.length ? (
              (() => {
                const latest = proposals.at(-1);
                return (
                  <p className="text-sm">
                    {latest.shootDate.split('-').reverse().join('/')} ·{' '}
                    {timeRange(latest.shootSlot)}
                    <br />
                    {latest.shootSlot.staffName} · {latest.shootSlot.roomName}
                    <br />
                    {latest.status === 'accepted'
                      ? 'Khách đã đồng ý'
                      : latest.status === 'pending'
                        ? 'Chờ khách phản hồi'
                        : latest.status === 'rejected'
                          ? 'Khách đã từ chối'
                          : 'Đã hết hiệu lực'}
                  </p>
                );
              })()
            ) : (
              <p className="text-sm text-slate-600">Chưa có lịch đề xuất.</p>
            )}
            {conversation.bookingId && (
              <Link
                className="booking-view-link"
                to={
                  '/admin/bookings/' +
                  encodeURIComponent(conversation.bookingId)
                }
              >
                Xem lịch {booking?.bookingCode ?? conversation.bookingId} ↗
              </Link>
            )}
          </section>
          <div className="min-w-0 space-y-5">
            <div className={panel}>
              <AdminScheduleForm
                date={date}
                setDate={setDate}
                inquiry={inquiry}
                availability={availability}
                token={token}
                needsMakeup={Boolean(
                  inquiry?.extras.includes('makeup') ||
                    packages.find((item) => item.id === packageId)
                      ?.makeupIncluded,
                )}
                canPropose={!conversation.bookingId && !createdBooking}
                unavailable={Boolean(action) || status === 'loading'}
                propose={propose}
              />
            </div>
            <AdminBookingForm
              detail={detail}
              proposal={accepted}
              booking={booking}
              catalog={catalog}
              packages={packages}
              packageId={packageId}
              setPackageId={setPackageId}
              staff={availability.data?.staff ?? []}
              blockReason={blockReason}
              createBooking={createBooking}
            />
          </div>
          <ResourceCalendar availability={availability} bookings={bookings} />
        </div>
      </div>
    </div>
  );
}

export default function AdminConversationPage({
  id,
  token,
  listPanel,
  updateConversation,
}) {
  const detailResource = useChatResource(conversationPath(id), token);
  if (!detailResource.data?.conversation) {
    return (
      <div className={columns}>
        {listPanel}
        <section
          className={`${panel} p-4`}
          aria-labelledby="admin-chat-heading"
        >
          <h2 className={heading} id="admin-chat-heading">
            Chi tiết hội thoại
          </h2>
          <LoadState resource={detailResource} label="chi tiết hội thoại" />
          {detailResource.status === 'ready' && (
            <p role="status">Chưa có nội dung hội thoại.</p>
          )}
        </section>
      </div>
    );
  }

  return (
    <ConversationWorkspace
      detailResource={detailResource}
      id={id}
      token={token}
      listPanel={listPanel}
      updateConversation={updateConversation}
    />
  );
}
