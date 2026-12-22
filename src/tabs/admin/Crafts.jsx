// Admin: the crafting items visitors can pick on the Crafting tab. Each has a name, a Portuguese name, an
// uploaded icon, the materials one try takes, a Yang fee per try and a success chance.
import { useRef, useState } from "react";
import { useApp } from "../../store/useApp.js";
import { useAdmin, current } from "../../store/admin.js";
import { dbUploadIcon } from "../../lib/supabase.js";
import { priceOf } from "../../lib/bills.js";
import { safeAddress } from "../../lib/site.js";
import CraftIcon from "../../components/CraftIcon.jsx";
import Yang from "../../components/Yang.jsx";
import { useT } from "../../i18n/index.jsx";
import { NumField, TextField, Row, Ingredients, CardTools, Revert, moveIn } from "./fields.jsx";

const ICON = 64;   // uploaded pictures are shrunk to this many pixels square

// Shrinks a picture to ICON × ICON (keeping its shape, centred on a clear background) and returns a PNG.
function shrink(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = ICON;
      const k = Math.min(ICON / img.width, ICON / img.height, img.width < ICON && img.height < ICON ? 2 : 1);
      const w = img.width * k, h = img.height * k;
      const g = c.getContext("2d");
      g.imageSmoothingEnabled = k < 1;
      g.drawImage(img, (ICON - w) / 2, (ICON - h) / 2, w, h);
      URL.revokeObjectURL(url);
      c.toBlob(b => (b ? resolve(b) : reject(new Error("the picture could not be read"))), "image/png");
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("this file is not a picture")); };
    img.src = url;
  });
}

// The icon box: click to choose a picture, or drop one on it. The picture is uploaded straight away; the item
// only points to it once the draft is published.
function IconDrop({ item, was, onChange, id }) {
  const t = useT();
  const input = useRef(null);
  const [state, setState] = useState(null);   // null, "busy", or an error message
  const [over, setOver] = useState(false);
  const take = async file => {
    if (!file) return;
    if (!/^image\//.test(file.type)) { setState(t("adm.crafts.notImage")); return; }
    setState("busy");
    try {
      const blob = await shrink(file);
      const url = await dbUploadIcon(blob, await useApp.getState().getSession());
      onChange(url);
      setState(null);
    } catch (e) {
      setState(t("adm.crafts.uploadFailed", { error: e.message }));
    }
  };
  return (
    <div className="adm-icon">
      <button type="button" id={id} className={"adm-drop" + (over ? " over" : "") + (item.icon !== was ? " changed" : "")} title={t("adm.crafts.iconHelp")}
        onClick={() => input.current.click()}
        onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={e => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]); }}>
        {state === "busy" ? <span className="adm-spin" /> : item.icon ? <CraftIcon item={item} size={48} /> : <span className="adm-drop-hint">{t("adm.crafts.dropHere")}</span>}
      </button>
      <input ref={input} type="file" accept="image/*" hidden onChange={e => { take(e.target.files[0]); e.target.value = ""; }} />
      <span className="adm-icon-side">
        <button type="button" className="adm-add" onClick={() => input.current.click()}>{item.icon ? t("adm.crafts.change") : t("adm.crafts.upload")}</button>
        {item.icon && <button type="button" className="adm-add" onClick={() => onChange("")}>{t("adm.crafts.noIcon")}</button>}
        <Revert value={item.icon} was={was} onRevert={() => onChange(was)} />
        {state && state !== "busy" && <small style={{ color: "var(--bad)" }}>{state}</small>}
      </span>
    </div>
  );
}

const newId = () => "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

export default function AdminCrafts() {
  const t = useT();
  const draft = useAdmin(s => s.draft);
  const published = useApp(s => s.published);
  const settings = useApp(s => s.settings);
  const { edit } = useAdmin.getState();
  const list = current(draft, published, "crafts");
  const P = published.crafts;
  const px = priceOf(settings);
  // the wiki's address in the hint: its pictures are on images.<domain>, its item pages on wiki.<domain>
  const images = safeAddress(useApp(s => s.data.site.wiki && s.data.site.wiki.images));
  const domain = images ? new URL(images).host.replace(/^images\./, "") : "…";
  const [open, setOpen] = useState(() => new Set());
  const toggle = id => setOpen(s => { const x = new Set(s); if (x.has(id)) x.delete(id); else x.add(id); return x; });
  const set = (i, k, v) => edit("crafts", l => { l[i][k] = v; });
  const add = () => {
    const id = newId();
    edit("crafts", l => { l.push({ id, name: t("adm.crafts.newName"), namePt: "", icon: "", yang: 0, chance: 1, items: [] }); });
    setOpen(s => new Set(s).add(id));
  };

  return (
    <div className="adm-cards">
      <p className="mute">{t("adm.crafts.help")}</p>
      {list.map((c, i) => {
        const w = P.find(x => x.id === c.id);
        const perTry = (c.yang || 0) + c.items.reduce((s, [m, q]) => s + q * px(m), 0);
        const isOpen = open.has(c.id);
        const changed = !w || JSON.stringify(w) !== JSON.stringify(c);
        return (
          <section className={"adm-card adm-craft" + (changed ? " changed" : "")} key={c.id} id={"adm-craft-" + i}>
            <header>
              <button type="button" className="adm-node-toggle" aria-expanded={isOpen} onClick={() => toggle(c.id)}>
                <span className="adm-caret" style={{ transform: isOpen ? "rotate(90deg)" : "none" }}>▸</span>
                <CraftIcon item={c} size={32} />
                <span><b>{c.name || "—"}</b>{c.namePt && <small className="mute"> · {c.namePt}</small>}</span>
                {changed && <span className="adm-dot" title={t("adm.changed")} />}
              </button>
              <span className="adm-price">{t("adm.crafts.perTry")} <b><Yang n={perTry} /></b> · {Math.round((c.chance || 0) * 1000) / 10}%</span>
              <CardTools index={i} count={list.length}
                onMove={d => edit("crafts", l => moveIn(l, i, d))}
                onCopy={() => { const id = newId(); edit("crafts", l => { l.splice(i + 1, 0, { ...JSON.parse(JSON.stringify(c)), id, name: c.name + " (2)" }); }); }}
                onRemove={() => edit("crafts", l => { l.splice(i, 1); })} />
            </header>
            {isOpen && <>
              <div className="adm-craft-top">
                <IconDrop id={"adm-craft-icon-" + i} item={c} was={w ? w.icon : undefined} onChange={v => set(i, "icon", v)} />
                <div className="adm-craft-names">
                  <Row label={t("adm.crafts.name")}><TextField id={"adm-craft-name-" + i} value={c.name} was={w && w.name} onChange={v => v.trim() && set(i, "name", v.trim())} /></Row>
                  <Row label={t("adm.crafts.namePt")} hint={t("adm.crafts.namePtHint")}><TextField id={"adm-craft-pt-" + i} value={c.namePt || ""} was={w ? w.namePt || "" : undefined} onChange={v => set(i, "namePt", v.trim())} /></Row>
                  <Row label={t("adm.crafts.wiki")} hint={t("adm.crafts.wikiHint", { domain })}><NumField id={"adm-craft-wiki-" + i} value={c.wiki || 0} was={w ? w.wiki || 0 : undefined} onChange={v => set(i, "wiki", Math.floor(v) || 0)} /></Row>
                </div>
              </div>
              <Row label={t("craft.fee")}><NumField id={"adm-craft-yang-" + i} kind="yang" value={c.yang || 0} was={w && w.yang} onChange={v => set(i, "yang", v)} /></Row>
              <Row label={t("craft.chance")}><NumField id={"adm-craft-chance-" + i} kind="pct" min={0.001} max={1} value={c.chance} was={w && w.chance} onChange={v => set(i, "chance", v)} /></Row>
              <Row label={t("craft.materials")}>
                <Ingredients idBase={"adm-craft-m-" + i} items={c.items} was={w && w.items} px={px} onChange={v => set(i, "items", v)} />
              </Row>
              <p className="mute adm-foot">{t("adm.crafts.average", { tries: (1 / (c.chance || 1)).toFixed(2) })} <Yang n={perTry / (c.chance || 1)} /> Yang</p>
            </>}
          </section>
        );
      })}
      {!list.length && <p className="mute">{t("adm.crafts.none")}</p>}
      <button type="button" className="adm-add" id="adm-craft-add" onClick={add}>+ {t("adm.crafts.add")}</button>
    </div>
  );
}
