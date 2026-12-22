import { createPortal } from "react-dom";

// Draws a full-window dialog (.adm-modal) at the end of the page instead of where it is used. Cards and price rows are
// frosted (backdrop-filter), and a frosted box keeps a position:fixed child inside itself: drawn in place, the dialog
// would cover only that card or row, not the window.
export default function Overlay({ children }) {
  return createPortal(children, document.body);
}
