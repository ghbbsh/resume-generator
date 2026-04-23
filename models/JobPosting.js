/**
 * @file 岗位要求模型
 */
const { getDatabase } = require('../database');

const JobPosting = {
  findByUserId(userId) {
    const db = getDatabase();
    return db.prepare('SELECT * FROM job_postings WHERE user_id=? ORDER BY created_at DESC').all(userId);
  },
  findById(id, userId) {
    const db = getDatabase();
    return db.prepare('SELECT * FROM job_postings WHERE id=? AND user_id=?').get(id, userId);
  },
  create({ user_id, title, company, industry, description, requirements, extracted_keywords, location, salary_range, experience_level, education_requirement }) {
    const db = getDatabase();
    const r = db.prepare(`INSERT INTO job_postings (user_id,title,company,industry,description,requirements,extracted_keywords,location,salary_range,experience_level,education_requirement) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
      .run(user_id, title, company||'', industry||'', description, JSON.stringify(requirements||[]), JSON.stringify(extracted_keywords||{}), location||'', salary_range||'', experience_level||'', education_requirement||'');
    return this.findById(r.lastInsertRowid, user_id);
  },
  update(id, userId, fields) {
    const db = getDatabase();
    const allowed = ['title','company','industry','description','location','salary_range','experience_level','education_requirement'];
    const updates=[]; const values=[];
    for(const k of allowed) { if(fields[k]!==undefined) { updates.push(`${k}=?`); values.push(fields[k]); } }
    if(fields.requirements) { updates.push('requirements=?'); values.push(JSON.stringify(fields.requirements)); }
    if(fields.extracted_keywords) { updates.push('extracted_keywords=?'); values.push(JSON.stringify(fields.extracted_keywords)); }
    if(updates.length>0) { updates.push("updated_at=datetime('now')"); values.push(id,userId);
      db.prepare(`UPDATE job_postings SET ${updates.join(',')} WHERE id=? AND user_id=?`).run(...values); }
    return this.findById(id, userId);
  },
  delete(id, userId) {
    const db = getDatabase();
    return db.prepare('DELETE FROM job_postings WHERE id=? AND user_id=?').run(id, userId);
  },
};
module.exports = JobPosting;
