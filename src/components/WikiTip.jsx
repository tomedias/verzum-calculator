// The item tooltip from the Verzum wiki, shown when the mouse is over anything with data-tip="<wiki item number>"
// (or when such an element has keyboard focus). Mounted once in App: it listens on the whole page, so icons need no
// handlers of their own. It works like the wiki's own tooltip: it follows the mouse, Esc or scrolling closes it.
// Touch screens get nothing for now.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useApp } from "../store/useApp.js";
import { fetchTip, placeTip } from "../lib/wikiTip.js";
import { useT } from "../i18n/index.jsx";

// the tooltip's pictures may only come from here
const images = () => { const { wiki } = useApp.getState().data.site; return wiki && wiki.images; };
const target = e => (e.target instanceof Element ? e.target.closest("[data-tip]") : null);

export default function WikiTip() {
  const t = useT();
  const lang = useApp(s => s.lang);
  const [open, setOpen] = useState(null);   // { el, vnum, data }: data undefined while loading, null when it failed
  const box = useRef(null);
  const mouse = useRef(null);                // { x, y } of the mouse, or null when opened by keyboard focus
  const cur = useRef(null);                  // the element the box is for
  const touch = useRef(false);

  const place = () => {
    const b = box.current, el = cur.current;
    if (!b || !el) return;
    const r = b.getBoundingClientRect();
    const p = placeTip(mouse.current, el.getBoundingClientRect(), { width: r.width, height: r.height }, { width: window.innerWidth, height: window.innerHeight });
    b.style.left = p.left + "px";
    b.style.top = p.top + "px";
  };

  useEffect(() => {
    const close = () => { cur.current = null; setOpen(null); };
    const show = (el, at) => {
      if (cur.current === el) return;
      const { wiki } = useApp.getState().data.site;
      if (!wiki || wiki.tips !== true) return;   // the site has no wiki tooltips
      const vnum = +el.dataset.tip;
      if (!vnum) return;
      cur.current = el;
      mouse.current = at;
      setOpen({ el, vnum, data: undefined });
      fetchTip(vnum, useApp.getState().lang, images()).then(data => { if (cur.current === el) setOpen({ el, vnum, data }); });
    };
    const onDown = e => { touch.current = e.pointerType === "touch" || e.pointerType === "pen"; if (cur.current && !target(e)) close(); };
    const onMove = e => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      touch.current = false;
      mouse.current = { x: e.clientX, y: e.clientY };
      if (cur.current) place();
    };
    const onOver = e => { if (touch.current) return; const el = target(e); if (el) show(el, { x: e.clientX, y: e.clientY }); };
    const onOut = e => {
      if (!cur.current || touch.current) return;
      const to = e.relatedTarget instanceof Element ? e.relatedTarget.closest("[data-tip]") : null;
      if (target(e) === cur.current && to !== cur.current) close();
    };
    const onFocus = e => { const el = target(e); if (el && el.matches(":focus-visible")) show(el, null); };
    const onBlur = e => { if (target(e) === cur.current) close(); };
    const onKey = e => { if (e.key === "Escape" && cur.current) close(); };
    // scrolling closes a box opened by the mouse; one opened by keyboard focus (focus itself can scroll) moves along
    const onScroll = () => { if (cur.current) { if (mouse.current) close(); else place(); } };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("mouseover", onOver);
    document.addEventListener("mouseout", onOut);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onBlur);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("hashchange", close);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("mouseover", onOver);
      document.removeEventListener("mouseout", onOut);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onBlur);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("hashchange", close);
    };
  }, []);

  // A new language: fetch the open tooltip again in it.
  useEffect(() => {
    if (!open) return;
    const { el, vnum } = open;
    fetchTip(vnum, lang, images()).then(data => { if (cur.current === el) setOpen({ el, vnum, data }); });
  }, [lang]);   // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(place, [open]);

  if (!open) return null;
  // nothing to show once the element it belongs to has left the page (a re-render replaced it)
  if (!open.el.isConnected) return null;
  const { data } = open;
  return createPortal(
    <div className="wtip" role="tooltip" ref={box} style={{ left: -9999, top: 0 }}>
      {data === undefined ? <div className="wtip-muted">{t("tip.loading")}</div>
        : data === null ? <div className="wtip-muted">{t("tip.failed")}</div>
        : <>
            {data.icon && <div className="wtip-icon"><img src={data.icon} alt="" onLoad={place} /></div>}
            {data.lines.map((l, i) => l.bar ? <div key={i} className="wtip-gap" /> : (
              <div key={i} className={(l.title ? "wtip-name" : "wtip-line") + (l.gap ? " wtip-sp" : "")} style={l.color && !l.runs ? { color: l.color } : undefined}>
                {l.runs ? l.runs.map((r, k) => r.img
                  ? <img key={k} className="wtip-runimg" src={r.img} alt="" />
                  : <span key={k} style={r.color ? { color: r.color } : undefined}>{r.text}</span>) : l.text}
              </div>
            ))}
          </>}
    </div>,
    document.body
  );
}
