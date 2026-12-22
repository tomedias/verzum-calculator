import { useEffect, useRef, useState } from "react";
import { useApp } from "../../store/useApp.js";
import Icon from "../../components/Icon.jsx";
import Overlay from "../../components/Overlay.jsx";
import { EQUIP_SLOTS, CLASSES, canWear } from "../../lib/damage/steps.js";
import { useT, useName } from "../../i18n/index.jsx";

import windowArt from "../../assets/equip-window.png";
import AlchemyPanel from "./AlchemyPanel.jsx";

// The game's equipment window (a screenshot, with the costume, pouch, ring, gloves and emblem squares painted out;
// the green gem opens the alchemy; the weapon is shown but not used). Down the body: helmet, armour (chest and body), belt, shoes.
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
  // the alchemy opens in an overlay over the page; the green gem stays lit while it is open
  const [alchOpen, setAlchOpen] = useState(false);
  const gemRef = useRef(null), closeRef = useRef(null);
  useEffect(() => {
    if (!alchOpen) return;
    closeRef.current && closeRef.current.focus();
    const onKey = e => { if (e.key === "Escape") setAlchOpen(false); };
    addEventListener("keydown", onKey);
    return () => { removeEventListener("keydown", onKey); gemRef.current && gemRef.current.focus(); };
  }, [alchOpen]);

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
            aria-haspopup="dialog" aria-expanded={alchOpen} aria-label={t("dmg.alchemy")} title={t("dmg.alchemy")} onClick={() => setAlchOpen(true)} />
        </div>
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
      {alchOpen && (
        <Overlay>
          <div className="adm-modal" onClick={e => { if (e.target === e.currentTarget) setAlchOpen(false); }}>
            <div className="adm-modal-box dmg-alch-box" role="dialog" aria-modal="true" aria-labelledby="dmg-alch-title">
              <header><h2 id="dmg-alch-title">{t("dmg.alchemy")}</h2><button type="button" ref={closeRef} className="adm-x" aria-label={t("dmg.close")} onClick={() => setAlchOpen(false)}>×</button></header>
              <div className="pad"><AlchemyPanel /></div>
            </div>
          </div>
        </Overlay>
      )}
    </div>
  );
}
