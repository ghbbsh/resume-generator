/**
 * @file 项目经验路由
 */
const express = require('express');
const Project = require('../models/Project');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  const projects = Project.findByUserId(req.session.userId);
  res.json({ projects, total: projects.length });
});

router.get('/:id', requireAuth, (req, res) => {
  const project = Project.findById(parseInt(req.params.id), req.session.userId);
  if (!project) return res.status(404).json({ error: '项目不存在' });
  res.json({ project });
});

router.post('/', requireAuth, (req, res) => {
  const project = Project.create({ user_id: req.session.userId, ...req.body });
  res.status(201).json({ message: '创建成功', project });
});

router.put('/:id', requireAuth, (req, res) => {
  const project = Project.update(parseInt(req.params.id), req.session.userId, req.body);
  if (!project) return res.status(404).json({ error: '项目不存在' });
  res.json({ message: '更新成功', project });
});

router.delete('/:id', requireAuth, (req, res) => {
  const result = Project.delete(parseInt(req.params.id), req.session.userId);
  if (result.changes === 0) return res.status(404).json({ error: '项目不存在' });
  res.json({ message: '删除成功' });
});

module.exports = router;
