// A dropdown of levels. labels[k] is the text for level k; onChange gets the chosen level as a number.
export default function LevelSelect({ labels, value, onChange, ...rest }) {
  return (
    <select className="sel" value={value} onChange={e => onChange(+e.target.value)} {...rest}>
      {labels.map((t, k) => <option key={k} value={k}>{t}</option>)}
    </select>
  );
}
