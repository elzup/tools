// 寸法 (板の高さ 1 を基準)。写真の板は高さの半分ほどの幅で、下に台との隙間がある

export const PANEL_HEIGHT = 1
export const PANEL_WIDTH = 0.48
export const PANEL_THICKNESS = 0.08
export const PANEL_GAP = 0.08
export const PANEL_PITCH_X = PANEL_WIDTH + PANEL_GAP

/** レバーのピン位置: 1 の面の左上の角から右へ / 下へ */
export const LEVER_PIN_FROM_LEFT = 0.1
export const LEVER_PIN_FROM_TOP = 0.12
/** ピンから先の長い腕。倒れたとき左隣の板に 0.09 かかる */
export const LEVER_ARM = 0.27
/** ピンより後ろの短い腕。ピンが重心からずれているのはこの差 */
export const LEVER_TAIL = 0.05
export const LEVER_WIDTH = 0.09
export const LEVER_THICKNESS = 0.035
/** 板面との z-fighting を避けるすき間 */
export const LEVER_CLEARANCE = 0.003

export const panelX = (index: number, bits: number) =>
  ((bits - 1) / 2 - index) * PANEL_PITCH_X

/** 板のローカル座標でのピン位置。1 の面 (-z) の、1 を正立させたときの左上 (-y 側) */
export const leverPin = {
  x: -PANEL_WIDTH / 2 + LEVER_PIN_FROM_LEFT,
  y: -(PANEL_HEIGHT / 2 - LEVER_PIN_FROM_TOP),
  z: -(PANEL_THICKNESS / 2 + LEVER_CLEARANCE + LEVER_THICKNESS / 2),
}

/** 倒れたレバーの左端が板の左端からどれだけはみ出すか */
export const leverOverhang = LEVER_ARM - LEVER_PIN_FROM_LEFT

/** 軸からいちばん遠いレバーの先 (垂れたまま回るとき) */
export const leverReach = PANEL_HEIGHT / 2 - LEVER_PIN_FROM_TOP + LEVER_ARM
