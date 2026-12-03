/** Báo cáo điểm thưởng - chỉ đọc. */
import { balanceOf } from './ledger.js'

export async function balanceReport(db, memberCodes) {
  const rows = []
  for (const code of memberCodes) {
    rows.push({ memberCode: code, balance: await balanceOf(db, code) })
  }
  return rows
}
