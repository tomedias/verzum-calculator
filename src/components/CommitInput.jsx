import { useState } from "react";

// A text or number box that only reports its value when the user is done: on Enter or on leaving the box.
// The parent decides what the new value is; the box then shows `value` again, so a rejected entry snaps back.
export default function CommitInput({ value, onCommit, ...rest }) {
  const shown = String(value ?? "");
  const [draft, setDraft] = useState(shown);
  const [seen, setSeen] = useState(shown);
  if (shown !== seen) { setSeen(shown); setDraft(shown); }

  const commit = () => {
    if (draft === shown) return;
    onCommit(draft);
    setDraft(shown);
  };
  return (
    <input
      {...rest}
      value={draft}
      onChange={e => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }}
    />
  );
}
