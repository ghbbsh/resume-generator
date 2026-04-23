/**
 * @file 岗位要求路由
 */
const express = require('express');
const JobPosting = require('../models/JobPosting');
const { requireAuth } = require('../middleware/auth');
const matchingService = require('../services/matchingService');
const nlpProcessor = require('../services/nlpProcessor');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  const jobs = JobPosting.findByUserId(req.session.userId);
  res.json({ jobs, total: jobs.length });
});

router.get('/:id', requireAuth, (req, res) => {
  const job = JobPosting.findById(parseInt(req.params.id), req.session.userId);
  if (!job) return res.status(404).json({ error: '岗位不存在' });
  res.json({ job });
});

router.post('/', requireAuth, (req, res) => {
  const data = { user_id: req.session.userId, ...req.body };
  // 自动提取关键词
  const keywords = matchingService.extractKeywords(data.description);
  data.extracted_keywords = keywords;
  // 自动提取经验级别和学历
  if (!data.experience_level) data.experience_level = nlpProcessor.extractExperienceLevel(data.description);
  if (!data.education_requirement) data.education_requirement = nlpProcessor.extractEducationRequirement(data.description);
  const job = JobPosting.create(data);
  res.status(201).json({ message: '岗位创建成功', job });
});

router.put('/:id', requireAuth, (req, res) => {
  const job = JobPosting.update(parseInt(req.params.id), req.session.userId, req.body);
  if (!job) return res.status(404).json({ error: '岗位不存在' });
  res.json({ message: '更新成功', job });
});

router.delete('/:id', requireAuth, (req, res) => {
  const result = JobPosting.delete(parseInt(req.params.id), req.session.userId);
  if (result.changes === 0) return res.status(404).json({ error: '岗位不存在' });
  res.json({ message: '删除成功' });
});

// 分析岗位
router.post('/:id/analyze', requireAuth, (req, res) => {
  const job = JobPosting.findById(parseInt(req.params.id), req.session.userId);
  if (!job) return res.status(404).json({ error: '岗位不存在' });
  const keywords = matchingService.extractKeywords(job.description);
  const skills = nlpProcessor.extractSkills(job.description);
  const expLevel = nlpProcessor.extractExperienceLevel(job.description);
  const eduReq = nlpProcessor.extractEducationRequirement(job.description);
  JobPosting.update(job.id, req.session.userId, {
    extracted_keywords: keywords,
    experience_level: expLevel || job.experience_level,
    education_requirement: eduReq || job.education_requirement,
  });
  res.json({ analysis: { keywords, skills, experience_level: expLevel, education_requirement: eduReq } });
});

module.exports = router;
