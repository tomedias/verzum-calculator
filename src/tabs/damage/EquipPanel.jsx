import { useEffect, useRef, useState } from "react";
import { useApp } from "../../store/useApp.js";
import Icon from "../../components/Icon.jsx";
import Overlay from "../../components/Overlay.jsx";
import { EQUIP_SLOTS, CLASSES, canWear } from "../../lib/damage/steps.js";
import { useT, useName } from "../../i18n/index.jsx";

import windowArt from "../../assets/equip-window.png";
import AlchemyPanel from "./AlchemyPanel.jsx";
import TalismanPanel, { TalismanSlots, useTalismans } from "./TalismanPanel.jsx";

// The game's equipment window (a screenshot, with the costume, pouch, ring, gloves and emblem squares painted out;
// the green gem opens the alchemy; the weapon is shown but not used). Down the body: helmet, armour (chest and body), belt, shoes.
// Next to it, for admins while it is tried out, the talisman panel (TalismanPanel.jsx).
// The boxes are the frames' measured edges (dark inner corner to bright outer edge). Each slot's square on it, in pixels of the 274 × 330 picture.
const ART = { w: 274, h: 330 };
const PLACE = {
  helmet: [75, 9, 56, 56], armour: [75, 65, 56, 112], belt: [75, 191, 56, 56], shoes: [75, 259, 56, 56],
  shield: [136, 65, 57, 56], bracelet: [136, 121, 57, 56],
  earrings: [208, 65, 56, 56], necklace: [208, 121, 56, 56],
};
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
  // the talismans are being tried out with the calculation they feed: admins only for now
  const beta = useApp(s => s.db.admin);
  const talismans = useTalismans();

  const slot = EQUIP_SLOTS.find(x => x.slot === open) || EQUIP_SLOTS[0];
  const cur = equip[slot.slot], item = byName[cur.item];
  const choices = items.filter(it => it.cat === slot.cat && canWear(damage, it.n, cls));
  // a new class empties the slots holding items it cannot wear
  const setClass = c => update(s => {
    s.ext.cls = c;
    for (const { slot: k } of EQUIP_SLOTS) if (s.ext.equip[k].item && !canWear(damage, s.ext.equip[k].item, c)) s.ext.equip[k] = { item: "", lv: 0 };
  });
  const set = v => update(s => { s.ext.equip[slot.slot] = v; });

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
          <button type="button" ref={gemRef} id="dmg-slot-alchemy" className={"dmg-slot dmg-gem" + (alchOpen ? " on" : "")} style={placeStyle(GEM)}
            aria-haspopup="dialog" aria-expanded={alchOpen} aria-label={t("dmg.alchemy")} title={t("dmg.alchemy")} onClick={() => setDialog("alchemy")} />
        </div>
        {/* the game's talisman panel next to the equipment, with the talismans the player has: click it to fill them in */}
        {beta && talismans && (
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
          <h3>{t("dmg.slot." + open)}</h3>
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
          <p className="sub dmg-extra">{t("dmg.equipHelp")} {t("dmg.socketsHelp")}</p>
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
