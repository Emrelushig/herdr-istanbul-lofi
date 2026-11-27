import { View, div, image, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { home, panes, props, run, theme } from "herdr";

const STATUS_NAMES = {
  working: "Çalışıyor",
  idle: "Boşta",
  done: "Bitti",
  blocked: "Yanıt bekliyor",
};

function folder(cwd) {
  if (!cwd) return "";
  const base = home();
  if (cwd === base) return "~";
  const rest = cwd.slice(base.length);
  return cwd.startsWith(base) && (rest.startsWith("/") || rest.startsWith("\\")) ? "~" + rest : cwd;
}

export default class LofiPane extends View {
  init() {
    this.hovered = false;
  }

  pane() {
    return panes().find(pane => pane.pane === props()?.pane);
  }

  button(t, id, icon, command, args) {
    return div().id(id).p(3).rounded(4).text_color(t.dim)
      .hover(style => style.bg(t.hover).text_color(t.foreground))
      .on_click((_event, cx) => {
        cx.stop_propagation();
        run(command, args);
      })
      .child(svg("mods/pane/" + icon + ".svg").size(14));
  }

  status(pane, t) {
    const status = pane.status;
    const name = STATUS_NAMES[status];
    if (!name) return null;
    if (status === "blocked") {
      return div().flex_none().px(6).rounded(4).bg(t.blocked + "26")
        .text_color(t.blocked).child(name);
    }
    return h_flex().gap(5).items_center().flex_none().text_size(11).text_color(t[status])
      .child(div().size(5).rounded_full().bg(t[status]))
      .child(name);
  }

  render() {
    const pane = this.pane();
    if (!pane) return div();
    const t = theme();
    const program = pane.program ?? {};
    const id = pane.pane;
    const name = pane.name || ((program.agent || program.shell) && program.name)
      || pane.title || program.name || "shell";
    const icon = program.icon && (program.tint
      ? svg(program.icon).size(14).flex_none().text_color(t.dim)
      : image(program.icon).size(14).flex_none());
    const status = this.status(pane, t);
    const header = h_flex().size_full().px(10).gap(8).items_center()
      .bg(t.background).border_b(1).border_color("#795261").text_size(12)
      .on_hover((over, cx) => { this.hovered = over; cx.notify(); })
      .on_click(() => run("pane.focus", { pane: id }))
      .when(Boolean(icon), el => el.child(icon))
      .child(div().flex_none().truncate().max_w(260).font_medium().text_color(t.foreground).child(name))
      .child(div().flex_1().truncate().text_color(t.dim).child(folder(pane.cwd)))
      .when(Boolean(status), el => el.child(status))
      .when(this.hovered, el => el
        .child(this.button(t, "split-right", "split-right", "pane.split", { direction: "right", pane: id }))
        .child(this.button(t, "split-down", "split-down", "pane.split", { direction: "down", pane: id }))
        .child(this.button(t, "zoom", pane.zoomed ? "unzoom" : "zoom", "pane.zoom", { pane: id }))
        .child(this.button(t, "close", "close", "pane.close", { pane: id })));
    return div().id("pane-head-" + id).size_full().child(header);
  }
}
