// Admin: the rules everyone starts with (a visitor can still change them in their own browser).
import { useApp } from "../../store/useApp.js";
import { useAdmin, current } from "../../store/admin.js";
import { useT } from "../../i18n/index.jsx";
import { NumField, BoolField, Row } from "./fields.jsx";
import { nobleRamp } from "../../lib/logic.js";

const FIELDS = [
  ["bless", "rule.bless", "yang"],
  ["warMax", "rule.warMax", "int"],
  ["warP", "rule.warP", "pct", 1],
  ["hb", "rule.hb", "pct", 1],
  ["nobleMax", "rule.noble", "int"],
];

export default function AdminRules() {
  const t = useT();
  const draft = useAdmin(s => s.draft);
  const published = useApp(s => s.published);
  const { edit } = useAdmin.getState();
  const R = current(draft, published, "rules"), P = published.rules;
  return (
    <section className="adm-card adm-narrow">
      <p className="mute">{t("adm.rulesHelp")}</p>
      {FIELDS.map(([key, label, kind, max]) => (
        <Row key={key} label={t(label)}>
          <NumField id={"adm-rule-" + key} label={t(label)} kind={kind} max={max} value={R.rules[key]} was={P.rules[key]} onChange={v => edit("rules", r => { r.rules[key] = v; })} />
        </Row>
      ))}
      <Row label={t("rule.nobleRamp")}>
        <NumField id="adm-rule-nobleRamp" label={t("rule.nobleRamp")} kind="pct" max={1} value={nobleRamp(R.rules)} was={nobleRamp(P.rules)} onChange={v => edit("rules", r => { r.rules.nobleRamp = v; })} />
      </Row>
      <Row label={t("rule.magic")}>
        <BoolField id="adm-rule-magic" label={t("rule.magic")} value={!!R.rules.magicPity} was={!!P.rules.magicPity} onChange={v => edit("rules", r => { r.rules.magicPity = v; })} />
      </Row>
      <Row label={t("rule.thr")}>
        <NumField id="adm-rule-thr" label={t("rule.thr")} kind="pct" value={R.thr} was={P.thr} onChange={v => edit("rules", r => { r.thr = v; })} />
      </Row>
    </section>
  );
}
