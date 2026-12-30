// Chuỗi của các game cho script trình duyệt: component nhúng JSON (chữ theo ngôn ngữ trang, từ điển i18n nhánh `game`),
// controller nhận qua tham số `text`. Chỉ `import type` để không kéo từ điển vào bundle.
import type { Dict } from "../../i18n/vi";

type Game = Dict["game"];
export type GameText = Game["client"];
export type RailText = GameText & Game["rail"]["client"] & Pick<Game["rail"], "modes" | "stages">;
export type ShipText = GameText & Game["ship"]["client"] & Pick<Game["ship"], "models">;
export type ShopText = GameText & Game["shop"]["client"] & Pick<Game["shop"], "modes" | "levels">;

export const railText = (g: Game): RailText => ({ ...g.client, ...g.rail.client, modes: g.rail.modes, stages: g.rail.stages });
export const shipText = (g: Game): ShipText => ({ ...g.client, ...g.ship.client, models: g.ship.models });
export const shopText = (g: Game): ShopText => ({ ...g.client, ...g.shop.client, modes: g.shop.modes, levels: g.shop.levels });
