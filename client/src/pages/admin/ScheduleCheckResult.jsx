import { chatButton } from '../../chat/ChatHistory.jsx';
import { timeRange } from './adminChatData.js';

export default function ScheduleCheckResult({
  result,
  shootSlot,
  onSelectSuggestion,
}) {
  return (
    <div
      aria-live="polite"
      className="space-y-2 rounded-xl bg-slate-50 p-3 text-sm"
    >
      <p className="m-0 font-semibold">
        {result.hasConflict ? 'Có trùng lịch' : 'Không trùng lịch'} ·{' '}
        {timeRange(shootSlot)}
      </p>
      {result.hasConflict &&
        (result.conflicts.length > 0 ? (
          <ul className="m-0 pl-5">
            {result.conflicts.map(
              ({ resourceId, conflictStart, conflictEnd, reason }, index) => (
                <li
                  key={`${resourceId}-${conflictStart}-${conflictEnd}-${index}`}
                >
                  {reason}
                </li>
              ),
            )}
          </ul>
        ) : (
          <p className="m-0">
            Khung giờ này có nhân sự hoặc phòng chụp đang bận.
          </p>
        ))}
      {result.suggestedSlots.length > 0 && (
        <>
          <p className="m-0 font-semibold">Giờ trống gợi ý</p>
          <ul className="m-0 list-none space-y-2 p-0">
            {result.suggestedSlots.map((suggestion) => (
              <li key={`${suggestion.date}-${suggestion.shootSlot.startTime}`}>
                <button
                  type="button"
                  className={`${chatButton} text-left [overflow-wrap:anywhere]`}
                  onClick={() => onSelectSuggestion(suggestion)}
                >
                  {suggestion.date.split('-').reverse().join('/')} · Chụp{' '}
                  {timeRange(suggestion.shootSlot)} ·{' '}
                  {suggestion.shootSlot.staffName} ·{' '}
                  {suggestion.shootSlot.roomName}
                  {suggestion.makeupSlot && (
                    <span className="block">
                      Trang điểm {timeRange(suggestion.makeupSlot)} ·{' '}
                      {suggestion.makeupSlot.staffName}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
