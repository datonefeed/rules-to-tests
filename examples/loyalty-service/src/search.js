/** Tra cứu thành viên. */
export function findByName(db, text) {
  return db.table('members').whereRaw("name ILIKE ?", [`%${text}%`])
}

export function findByCode(db, code) {
  // VI PHẠM CỐ Ý (luật B): tìm mẫu chuỗi trên cột mã
  return db.table('members').whereRaw("member_code LIKE ?", [`%${code}%`])
}
