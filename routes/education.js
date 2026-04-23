/**
 * @file 教育背景路由
 */
const express = require('express');
const Education = require('../models/Education');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  const education = Education.findByUserId(req.session.userId);
  res.json({ education, total: education.length });
});

router.get('/:id', requireAuth, (req, res) => {
  const edu = Education.findById(parseInt(req.params.id), req.session.userId);
  if (!edu) return res.status(404).json({ error: '教育背景不存在' });
  res.json({ education: edu });
});

router.post('/', requireAuth, (req, res) => {
  const edu = Education.create({ user_id: req.session.userId, ...req.body });
  res.status(201).json({ message: '创建成功', education: edu });
});

router.put('/:id', requireAuth, (req, res) => {
  const edu = Education.update(parseInt(req.params.id), req.session.userId, req.body);
  if (!edu) return res.status(404).json({ error: '教育背景不存在' });
  res.json({ message: '更新成功', education: edu });
});

router.delete('/:id', requireAuth, (req, res) => {
  const result = Education.delete(parseInt(req.params.id), req.session.userId);
  if (result.changes === 0) return res.status(404).json({ error: '教育背景不存在' });
  res.json({ message: '删除成功' });
});

module.exports = router;
