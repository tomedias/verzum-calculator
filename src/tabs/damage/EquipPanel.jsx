import { useEffect, useRef, useState } from "react";
import { useApp } from "../../store/useApp.js";
import Icon from "../../components/Icon.jsx";
import Overlay from "../../components/Overlay.jsx";
import CommitInput from "../../components/CommitInput.jsx";
import { EQUIP_SLOTS, CLASSES, canWear, canWield, weaponSquares, weaponStones, WEAPON_CAT, WEAPON_AVG } from "../../lib/damage/steps.js";
import { useT, useName } from "../../i18n/index.jsx";

import windowArt from "../../assets/equip-window.png";
import AlchemyPanel from "./AlchemyPanel.jsx";
import TalismanPanel, { TalismanSlots, useTalismans } from "./TalismanPanel.jsx";

// The game's equipment window (a screenshot, with the costume, pouch, ring, gloves and emblem squares painted out;
// the green gem opens the alchemy). Down the body: helmet, armour (chest and body), belt, shoes.
// The weapon has its three squares on the left (with its average damage and the stones in it) and, next to the
// window, the talisman panel (TalismanPanel.jsx). Both only feed "Calculate from what you have", which admins try out.
// The boxes are the frames' measured edges (dark inner corner to bright outer edge). Each slot's square on it, in pixels of the 274 × 330 picture.
const ART = { w: 274, h: 330 };
const PLACE = {
  helmet: [75, 9, 56, 56], armour: [75, 65, 56, 112], belt: [75, 191, 56, 56], shoes: [75, 259, 56, 56],
  shield: [136, 65, 57, 56], bracelet: [136, 121, 57, 56],
  earrings: [208, 65, 56, 56], necklace: [208, 121, 56, 56],
};
const WEAPON = [11, 9, 56, 168];   // the weapon: three squares, one on top of the other; a weapon takes 1, 2 or 3 of them, from the top
const GEM = [136, 191, 57, 56];   // the green gem: opens the alchemy page
const placeStyle = ([x, y, w, h]) => ({
  left: (x / ART.w) * 100 + "%", top: (y / ART.h) * 100 + "%", width: (w / ART.w) * 100 + "%", height: (h / ART.h) * 100 + "%",
});

// "Equipment you have" (inside the "What you have" card, under the rank): click a slot, then pick the item in it and its level. The Damage sections then rank its
// upgrades (+0→+3, +3→+6, +6→+9, transmutation) with the rest; nothing here is ever suggested to buy.
export default function EquipPanel() {
  const t = useT();
  const n = useName();
  const equip = useApp(s => s.settings.ext.equip);
  const cls = useApp(s => s.settings.ext.cls);
  const weapon = useApp(s => s.settings.ext.weapon);
  const stones = useApp(s => s.settings.ext.stones);
  const items = useApp(s => s.data.items);
  const byName = useApp(s => s.data.byName);
  const damage = useApp(s => s.data.damage);
  const { update } = useApp.getState();
  const [open, setOpen] = useState("earrings");
  // the alchemy and the talismans each open in an overlay over the page ("alchemy", "talismans" or null); the green
  // gem stays lit while the alchemy is open. Closing gives the focus back to what opened it.
  const [dialog, setDialog] = useState(null);
  const alchOpen = dialog === "alchemy";
  const gemRef = useRef(null), talRef = useRef(null), closeRef = useRef(null);
  useEffect(() => {
    if (!dialog) return;
    closeRef.current && closeRef.current.focus();
    const opener = dialog === "alchemy" ? gemRef : talRef;
    const onKey = e => { if (e.key === "Escape") setDialog(null); };
    addEventListener("keydown", onKey);
    return () => { removeEventListener("keydown", onKey); opener.current && opener.current.focus(); };
  }, [dialog]);
  // the calculation the weapon and the talismans feed is being tried out by admins: only they are told about it
  const beta = useApp(s => s.db.admin);
  const talismans = useTalismans();

  // the slot being edited: one of the eight, or the weapon
  const isWeapon = open === "weapon";
  const slot = EQUIP_SLOTS.find(x => x.slot === open) || EQUIP_SLOTS[0];
  const cur = isWeapon ? weapon : equip[slot.slot], item = byName[cur.item];
  const choices = isWeapon ? items.filter(it => it.cat === WEAPON_CAT && canWield(it, cls)) : items.filter(it => it.cat === slot.cat && canWear(damage, it.n, cls));
  // a new class empties the slots holding items it cannot wear, and the weapon when it cannot use it
  const setClass = c => update(s => {
    s.ext.cls = c;
    for (const { slot: k } of EQUIP_SLOTS) if (s.ext.equip[k].item && !canWear(damage, s.ext.equip[k].item, c)) s.ext.equip[k] = { item: "", lv: 0 };
    if (s.ext.weapon.item && !canWield(byName[s.ext.weapon.item], c)) s.ext.weapon = { item: "", lv: 0, avg: 0 };
  });
  // the weapon keeps the average damage typed for it while its item or level changes
  const set = v => update(s => { if (isWeapon) s.ext.weapon = { ...s.ext.weapon, ...v }; else s.ext.equip[slot.slot] = v; });
  const wornWeapon = byName[weapon.item];
  const squares = useApp(s => weaponSquares(s.data.icons.cells[weapon.item]));

  return (
    <div className="dmg-equip" role="group" aria-label={t("dmg.equip")}>
      <h3>{t("dmg.equip")}</h3>
      <div className="dmg-equip-body">
        <div className="dmg-slots" role="group" aria-label={t("dmg.equip")} style={{ backgroundImage: `url(${windowArt})` }}>
          {EQUIP_SLOTS.map(({ slot: k }) => {
            const v = equip[k], it = byName[v.item];
            return (
              <button type="button" key={k} id={"dmg-slot-" + k} className={"dmg-slot" + (k === "armour" ? " tall" : "") + (k === open ? " on" : "") + (it ? " filled" : "")} style={placeStyle(PLACE[k])}
                aria-pressed={k === open} aria-label={t("dmg.slot." + k) + ": " + (it ? n(it.n) + " +" + v.lv : t("dmg.none"))} onClick={() => setOpen(k)}>
                {/* an empty slot shows the game's own outline; a filled one the item's icon and level */}
                {it && <><Icon name={it.n} size={k === "armour" ? 128 : 40} level={v.lv} /><span className="dmg-slot-lv">+{v.lv}</span></>}
              </button>
            );
          })}
          <button type="button" id="dmg-slot-weapon" className={"dmg-slot tall3" + (isWeapon ? " on" : "") + (wornWeapon ? " filled" : "")} style={placeStyle(WEAPON)}
            aria-pressed={isWeapon} aria-label={t("dmg.slot.weapon") + ": " + (wornWeapon ? n(wornWeapon.n) + " +" + weapon.lv : t("dmg.none"))} onClick={() => setOpen("weapon")}>
            {/* as in the game: the picture fills the squares it takes (double size, like the armour), and the squares
                under a short weapon keep the window's own outline */}
            {wornWeapon && <span className={"dmg-weapon-in sq" + squares} style={{ height: (squares / 3) * 100 + "%" }}><Icon name={wornWeapon.n} size={64 * squares} level={weapon.lv} /><span className="dmg-slot-lv">+{weapon.lv}</span></span>}
          </button>
          <button type="button" ref={gemRef} id="dmg-slot-alchemy" className={"dmg-slot dmg-gem" + (alchOpen ? " on" : "")} style={placeStyle(GEM)}
            aria-haspopup="dialog" aria-expanded={alchOpen} aria-label={t("dmg.alchemy")} title={t("dmg.alchemy")} onClick={() => setDialog("alchemy")} />
        </div>
        {/* the game's talisman panel next to the equipment, with the talismans the player has: click it to fill them in */}
        {talismans && (
          <button type="button" ref={talRef} id="dmg-talismans-open" className="dmg-tal-open" aria-haspopup="dialog" aria-expanded={dialog === "talismans"} aria-label={t("dmg.talismansOpen")} title={t("dmg.talismansOpen")} onClick={() => setDialog("talismans")}>
            <TalismanSlots icon={30} />
          </button>
        )}
        <div className="dmg-slot-edit">
          <label className="dmg-field"><span>{t("dmg.cls")}</span>
            <select className="sel" id="dmg-cls" value={cls} onChange={ev => setClass(+ev.target.value)}>
              <option value={-1}>{t("dmg.clsAny")}</option>
              {CLASSES.map((c, i) => <option key={c} value={i}>{t("dmg.cls." + c)}</option>)}
            </select>
          </label>
          <h3>{t("dmg.slot." + (isWeapon ? "weapon" : slot.slot))}</h3>
          <label className="dmg-field"><span>{t("dmg.eqItem")}</span>
            <select className="sel" id="dmg-eq-item" value={cur.item} onChange={ev => { const it = byName[ev.target.value]; set({ item: it ? it.n : "", lv: it ? Math.min(cur.lv, it.mx) : 0 }); }}>
              <option value="">{t("dmg.none")}</option>
              {choices.map(it => <option key={it.n} value={it.n}>{n(it.n)}</option>)}
            </select>
          </label>
          {item && (
            <label className="dmg-field"><span>{t("dmg.eqLevel")}</span>
              <select className="sel" id="dmg-eq-lv" value={cur.lv} onChange={ev => set({ item: cur.item, lv: +ev.target.value })}>
                {Array.from({ length: item.mx + 1 }, (_, l) => <option key={l} value={l}>+{l}</option>)}
              </select>
            </label>
          )}
          {/* the weapon's own: the average damage rolled on it, and the stones in its sockets (the ones the data lists) */}
          {isWeapon && item && (
            <label className="dmg-field"><span>{t("dmg.weaponAvg")}</span>
              <span className="dmg-pct"><CommitInput id="dmg-weapon-avg" type="number" step="1" min={WEAPON_AVG[0]} max={WEAPON_AVG[1]} value={weapon.avg}
                onCommit={text => { const v = +text; if (text !== "" && v >= WEAPON_AVG[0] && v <= WEAPON_AVG[1]) set({ avg: v }); }} /> %</span>
            </label>
          )}
          {isWeapon && item && weaponStones(damage).length > 0 && (
            <>
              <h3>{t("dmg.stones")}</h3>
              {weaponStones(damage).map(x => (
                <label className="dmg-field dmg-check" key={x.name}><input type="checkbox" id={"dmg-stone-have-" + x.vnum} checked={!!stones[x.name]} onChange={ev => update(st => { st.ext.stones = { ...st.ext.stones }; if (ev.target.checked) st.ext.stones[x.name] = true; else delete st.ext.stones[x.name]; })} /><span>{n(x.name)}</span></label>
              ))}
            </>
          )}
          <p className="sub dmg-extra">{isWeapon ? t("dmg.weaponHelp") + (beta ? " " + t("dmg.weaponHelpNow") : "") : t("dmg.equipHelp") + " " + t("dmg.socketsHelp")}</p>
        </div>
      </div>
      {dialog && (
        <Overlay>
          <div className="adm-modal" onClick={e => { if (e.target === e.currentTarget) setDialog(null); }}>
            <div className="adm-modal-box dmg-alch-box" role="dialog" aria-modal="true" aria-labelledby="dmg-alch-title">
              <header><h2 id="dmg-alch-title">{t(alchOpen ? "dmg.alchemy" : "dmg.talismans")}</h2><button type="button" ref={closeRef} className="adm-x" aria-label={t("dmg.close")} onClick={() => setDialog(null)}>×</button></header>
              <div className="pad">{alchOpen ? <AlchemyPanel /> : <TalismanPanel />}</div>
            </div>
          </div>
        </Overlay>
      )}
    </div>
  );
}
