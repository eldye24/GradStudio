import { useId, useRef, useState } from 'react';

export default function StudioNavigation({ children }) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const trigger = useRef(null);

  return (
    <div
      className="studio-navigation"
      data-expanded={expanded}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && expanded) {
          setExpanded(false);
          trigger.current.focus();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="studio-menu-toggle"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => setExpanded((value) => !value)}
      >
        <span aria-hidden="true">{expanded ? '×' : '☰'}</span>
        {expanded ? 'Đóng' : 'Menu'}
      </button>
      <div
        id={id}
        className="studio-navigation-content"
        onClick={(event) => {
          if (event.target.closest('a, button')) setExpanded(false);
        }}
      >
        {children}
      </div>
    </div>
  );
}
