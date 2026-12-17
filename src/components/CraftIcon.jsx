import Icon from "./Icon.jsx";

// The icon of a crafting item an admin added: its uploaded picture, or the game icon of the same name.
export default function CraftIcon({ item, size = 32 }) {
  if (item && item.icon) {
    return <img className="craft-ico" src={item.icon} alt="" width={size} height={size} loading="lazy" style={{ width: size, height: size }} />;
  }
  return <Icon name={item ? item.name : ""} size={size} />;
}

// The item's name in the page's language: the Portuguese name when there is one.
export const craftName = (item, lang) => (lang === "pt" && item.namePt ? item.namePt : item.name);
