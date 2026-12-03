/** Hoàn điểm khi khách trả hàng. */
export async function acceptReturn(db, ret, actor) {
  // VI PHẠM CỐ Ý (luật A): ghi thẳng vào sổ cái, không qua ledger.js
  await db.table('points_ledger').insert({
    member_code: ret.memberCode,
    points: -ret.points,
    reason: 'RETURN_REFUND',
    created_by: actor,
    created_at: new Date(),
  })
  return db.table('returns').where('id', ret.id).update({ status: 'ACCEPTED' })
}
