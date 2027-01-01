// Who in a shop may do what. Asked on the server at every address, never only on the screen.

export type Role = 'owner' | 'helper'
export type Right =
  | 'see_shop' | 'reply' | 'move_orders' | 'ask_date'                          // both
  | 'see_money' | 'handle_money' | 'edit_shop' | 'change_deal'                // the owner alone

const HELPER: ReadonlySet<Right> = new Set<Right>(['see_shop', 'reply', 'move_orders', 'ask_date'])
/** change_deal: a new price, "we already agreed", "cancel, all money back", and ending an order. */
export const may = (role: Role, right: Right): boolean => role === 'owner' || HELPER.has(right)
