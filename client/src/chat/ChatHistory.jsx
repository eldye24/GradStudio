const localTimestamp = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Asia/Ho_Chi_Minh',
});

const proposalStatus = {
  pending: 'Chờ bạn phản hồi',
  accepted: 'Đã đồng ý',
  rejected: 'Đã từ chối',
  expired: 'Hết hiệu lực',
};

export const chatButton =
  'min-h-[44px] max-w-full cursor-pointer rounded-lg border border-solid border-indigo-200 bg-white px-3 py-2 text-sm font-semibold text-indigo-800 hover:bg-indigo-50 disabled:cursor-default disabled:opacity-60';
export const chatPrimaryButton = `${chatButton} studio-button-primary`;
export const chatDangerButton = `${chatButton} studio-button-danger`;

function displayDate(date) {
  return date.split('-').reverse().join('/');
}

function Proposal({ proposal, respond, busy, responseError }) {
  const { shootSlot, makeupSlot } = proposal;
  return (
    <article className="space-y-2 rounded-xl border border-solid border-indigo-200 bg-indigo-50 p-3">
      <h3 className="m-0 text-base font-semibold text-indigo-950">
        Lịch studio đề xuất ngày{' '}
        <time dateTime={proposal.shootDate}>
          {displayDate(proposal.shootDate)}
        </time>
      </h3>
      <p>
        Chụp ảnh {shootSlot.startTime}–{shootSlot.endTime} ·{' '}
        {shootSlot.staffName} · {shootSlot.roomName}
      </p>
      {makeupSlot && (
        <p>
          Trang điểm {makeupSlot.startTime}–{makeupSlot.endTime} ·{' '}
          {makeupSlot.staffName}
        </p>
      )}
      {proposal.changeReason && <p>Lý do đổi lịch · {proposal.changeReason}</p>}
      {proposal.note && <p>{proposal.note}</p>}
      {proposal.comment && (
        <p>
          {respond ? 'Phản hồi của bạn' : 'Phản hồi của khách'} ·{' '}
          {proposal.comment}
        </p>
      )}
      <p role="status" className="font-semibold text-indigo-950">
        {proposal.status === 'pending' && !respond
          ? 'Chờ khách phản hồi'
          : proposalStatus[proposal.status]}
      </p>
      {responseError && (
        <p role="alert" className="text-rose-800">
          {responseError.message}
        </p>
      )}
      {proposal.status === 'pending' && respond && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={chatButton}
            disabled={busy || responseError?.stale}
            onClick={() => respond(proposal, 'accepted')}
          >
            Đồng ý
          </button>
          <button
            type="button"
            className={chatButton}
            disabled={busy || responseError?.stale}
            onClick={() => respond(proposal, 'rejected')}
          >
            Từ chối
          </button>
        </div>
      )}
    </article>
  );
}

function Inquiry({ inquiry }) {
  return (
    <div className="space-y-1 text-sm">
      <p className="font-semibold">Yêu cầu đặt lịch</p>
      <p>
        {inquiry.serviceType} · {inquiry.packageName}
      </p>
      <p>
        <time dateTime={inquiry.preferredDate}>
          {displayDate(inquiry.preferredDate)}
        </time>{' '}
        lúc {inquiry.preferredStartTime}
      </p>
      {inquiry.soLuongNguoi != null && <p>{inquiry.soLuongNguoi} người</p>}
      {inquiry.extras.includes('makeup') && <p>Trang điểm</p>}
      {inquiry.extras.includes('costume') && <p>Thuê trang phục</p>}
    </div>
  );
}

export default function ChatHistory({
  detail,
  loading,
  error,
  refresh,
  respond,
  busy,
  responseError,
  ownRole = 'Customer',
}) {
  const { messages = [], proposals = [] } = detail ?? {};
  const proposalsById = new Map(
    proposals.map((proposal) => [proposal.id, proposal]),
  );
  const linkedProposals = new Set(
    messages.map((message) => message.proposalId),
  );
  const remainingProposals = proposals.filter(
    (proposal) => !linkedProposals.has(proposal.id),
  );

  function renderProposal(proposal) {
    return (
      <Proposal
        proposal={proposal}
        respond={respond}
        busy={busy}
        responseError={
          responseError?.id === proposal.id ? responseError : undefined
        }
      />
    );
  }

  return (
    <div className="space-y-4 p-4 sm:p-5">
      {loading && <p role="status">Đang tải tin nhắn…</p>}
      {error && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-rose-800">
            Không thể tải lịch sử trò chuyện.
          </p>
          <button type="button" className={chatButton} onClick={refresh}>
            Thử lại
          </button>
        </div>
      )}
      {!loading && !error && !messages.length && !proposals.length && (
        <p role="status">Chưa có tin nhắn nào.</p>
      )}
      {(messages.length > 0 || remainingProposals.length > 0) && (
        <ol
          aria-label="Lịch sử trò chuyện"
          className="m-0 list-none space-y-3 p-0"
        >
          {messages.map((message) => {
            const proposal = proposalsById.get(message.proposalId);
            const own = message.senderRole === ownRole;
            return (
              <li
                key={message.id}
                className={`w-fit max-w-[95%] space-y-2 rounded-xl p-3 [overflow-wrap:anywhere] ${own ? 'ml-auto bg-indigo-50' : 'bg-slate-100'}`}
              >
                <p className="flex flex-wrap gap-x-3 text-xs text-slate-700">
                  <span className="font-semibold">{message.senderName}</span>
                  <time dateTime={message.createdAt}>
                    {localTimestamp.format(new Date(message.createdAt))}
                  </time>
                </p>
                {proposal ? (
                  renderProposal(proposal)
                ) : (
                  <p className="whitespace-pre-wrap">{message.content}</p>
                )}
                {message.inquiry && <Inquiry inquiry={message.inquiry} />}
              </li>
            );
          })}
          {remainingProposals.map((proposal) => (
            <li key={proposal.id}>{renderProposal(proposal)}</li>
          ))}
        </ol>
      )}
    </div>
  );
}
