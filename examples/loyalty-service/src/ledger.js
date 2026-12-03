/**
 * Sổ cái điểm thưởng - NƠI DUY NHẤT được ghi vào sổ cái `points_ledger`.
 * Mọi module khác muốn ghi thì gọi hàm ở đây, không tự viết câu ghi.
 */
export function appendEntry(db, { memberCode, points, reason, actor }) {
  return db.table('points_ledger').insert({
    member_code: memberCode,
    points,
    reason,
    created_by: actor,
    created_at: new Date(),
  })
}

export function balanceOf(db, memberCode) {
  return db.table('points_ledger').where('member_code', memberCode).sum('points')
}
