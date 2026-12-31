// Avatar: 24 hình trong public/avatars.svg, BE chỉ lưu mã (plan/tai-khoan Q3).
import { AVATARS } from "./api/contract";

/** Địa chỉ hình; mã lạ (dữ liệu hỏng, bản web cũ hơn BE) → hình đầu tiên. `base` kết thúc bằng "/". */
export const avatarHref = (base: string, id: string): string => `${base}avatars.svg#${AVATARS.includes(id) ? id : AVATARS[0]}`;

/** Phần tử hình cho script; chỉ trang trí, tên người đã có ở chữ bên cạnh. */
export function avatarElement(base: string, id: string): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "size-full");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(ns, "use");
  use.setAttribute("href", avatarHref(base, id));
  svg.append(use);
  return svg;
}
