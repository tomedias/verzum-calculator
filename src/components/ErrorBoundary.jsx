import { Component } from "react";
import { useT } from "../i18n/index.jsx";

function ViewFailed() {
  const t = useT();
  return <p className="mute" role="alert">{t("app.viewFailed")}</p>;
}

// Around the open tab: when its data makes it throw, a message takes its place and the rest of the page stays. A class,
// because React has no hook for this. React itself logs the error with console.error, so nothing is logged here.
export default class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <ViewFailed /> : this.props.children; }
}
