/** Cộng điểm khi có đơn hàng. */
import { appendEntry } from './ledger.js'

export async function confirmOrder(db, order, actor) {
  for (const line of order.lines) {
    await appendEntry(db, {
      memberCode: line.memberCode,
      points: line.earnedPoints,
      reason: 'ORDER_EARN',
      actor,
    })
  }
  return db.table('orders').where('id', order.id).update({ status: 'CONFIRMED' })
}
