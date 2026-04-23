/**
 * @file 教育背景模型
 */
const { getDatabase } = require('../database');

const Education = {
  findByUserId(userId) {
    const db = getDatabase();
    return db.prepare('SELECT * FROM education WHERE user_id=? ORDER BY end_date DESC').all(userId);
  },
  findById(id, userId) {
    const db = getDatabase();
    return db.prepare('SELECT * FROM education WHERE id=? AND user_id=?').get(id, userId);
  },
  create({ user_id, institution, degree, field_of_study, start_date, end_date, gpa, description, achievements }) {
    const db = getDatabase();
    const r = db.prepare(`INSERT INTO education (user_id,institution,degree,field_of_study,start_date,end_date,gpa,description,achievements) VALUES (?,?,?,?,?,?,?,?,?)`)
      .run(user_id, institution, degree||'', field_of_study||'', start_date||null, end_date||null, gpa||null, description||'', JSON.stringify(achievements||[]));
    return this.findById(r.lastInsertRowid, user_id);
  },
  update(id, userId, fields) {
    const db = getDatabase();
    const allowed = ['institution','degree','field_of_study','description','gpa'];
    const updates=[]; const values=[];
    for(const k of allowed) { if(fields[k]!==undefined) { updates.push(`${k}=?`); values.push(fields[k]); } }
    ['start_date','end_date'].forEach(k=>{if(fields[k]){updates.push(`${k}=?`);values.push(fields[k]);}});
    if(fields.achievements) { updates.push('achievements=?'); values.push(JSON.stringify(fields.achievements)); }
    if(updates.length>0) { updates.push("updated_at=datetime('now')"); values.push(id,userId);
      db.prepare(`UPDATE education SET ${updates.join(',')} WHERE id=? AND user_id=?`).run(...values); }
    return this.findById(id, userId);
  },
  delete(id, userId) {
    const db = getDatabase();
    return db.prepare('DELETE FROM education WHERE id=? AND user_id=?').run(id, userId);
  },
};
module.exports = Education;
