import logo from "../assets/logo.svg";

export const TABS = [
  ["calculator", "Calculator"],
  ["pet", "Pet"],
  ["passives", "Passives"],
  ["prices", "Prices"],
  ["scrolls", "Scrolls and rules"],
];

export default function Header({ tab }) {
  return (
    <header className="top">
      <div className="brand">
        <img src={logo} alt="Verzum" width="157" height="38" />
        <div><h1>Upgrade calculator</h1><small>Unofficial fan tool</small></div>
      </div>
      <nav className="tabs" aria-label="Sections">
        {TABS.map(([id, label]) => (
          <a key={id} href={"#" + id} id={"tab-" + id} aria-current={tab === id ? "page" : undefined}>{label}</a>
        ))}
      </nav>
    </header>
  );
}
