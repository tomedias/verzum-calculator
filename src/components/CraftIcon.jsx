import Icon from "./Icon.jsx";

// The icon of a crafting item an admin added: its uploaded picture, or the game icon of the same name.
// Its wiki item number (item.wiki), when the admin gave one, shows the wiki's tooltip on hover.
export default function CraftIcon({ item, size = 32 }) {
  const vnum = item && +item.wiki > 0 ? +item.wiki : undefined;
  if (item && item.icon) {
    return <img className="craft-ico" src={item.icon} alt="" width={size} height={size} loading="lazy" style={{ width: size, height: size }} data-tip={vnum} />;
  }
  return <Icon name={item ? item.name : ""} size={size} vnum={vnum} />;
}

// The item's name in the page's language: the Portuguese name when there is one.
export const craftName = (item, lang) => (lang === "pt" && item.namePt ? item.namePt : item.name);
