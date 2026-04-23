/**
 * @file 简历生成路由
 * @description 简历生成、预览、下载、优化、收藏、匹配分析等接口
 */
const express = require('express');
const Resume = require('../models/Resume');
const Skill = require('../models/Skill');
const JobPosting = require('../models/JobPosting');
const { requireAuth } = require('../middleware/auth');
const matchingService = require('../services/matchingService');
const resumeGenerator = require('../services/resumeGenerator');
const resumeOptimizer = require('../services/resumeOptimizer');

const router = express.Router();

/**
 * 获取简历列表
 */
router.get('/', requireAuth, (req, res) => {
  const { is_favorite, page = 1, per_page = 10 } = req.query;
  const params = {};
  if (is_favorite !== undefined) params.isFavorite = is_favorite === 'true';
  params.page = parseInt(page);
  params.perPage = parseInt(per_page);
  const resumes = Resume.findByUserId(req.session.userId, params);
  const total = Resume.countByUserId(req.session.userId, params);
  res.json({ resumes, total, page: params.page, per_page: params.perPage });
});

/**
 * 获取单个简历
 */
router.get('/:id', requireAuth, (req, res) => {
  const resume = Resume.findById(parseInt(req.params.id), req.session.userId);
  if (!resume) return res.status(404).json({ error: '简历不存在' });
  res.json({ resume });
});

/**
 * 生成简历
 */
router.post('/generate', requireAuth, (req, res) => {
  const { job_posting_id, template_name } = req.body;
  if (!job_posting_id) return res.status(400).json({ error: '请选择岗位要求' });
  try {
    const result = resumeGenerator.generateResume(
      req.session.userId,
      parseInt(job_posting_id),
      template_name || 'professional'
    );
    res.status(201).json({ message: '简历生成成功', ...result });
  } catch (e) {
    if (e.message === '岗位要求不存在') return res.status(404).json({ error: e.message });
    res.status(500).json({ error: '简历生成失败', message: e.message });
  }
});

/**
 * 删除简历
 */
router.delete('/:id', requireAuth, (req, res) => {
  const result = Resume.delete(parseInt(req.params.id), req.session.userId);
  if (result.changes === 0) return res.status(404).json({ error: '简历不存在' });
  res.json({ message: '删除成功' });
});

/**
 * 切换收藏状态
 */
router.post('/:id/favorite', requireAuth, (req, res) => {
  const result = Resume.toggleFavorite(parseInt(req.params.id), req.session.userId);
  if (!result) return res.status(404).json({ error: '简历不存在' });
  res.json({ message: result.is_favorite ? '已收藏' : '已取消收藏', is_favorite: !!result.is_favorite });
});

/**
 * 简历匹配分析
 */
router.post('/:id/analyze', requireAuth, (req, res) => {
  const resume = Resume.findById(parseInt(req.params.id), req.session.userId);
  if (!resume) return res.status(404).json({ error: '简历不存在' });
  const skills = Skill.findByUserId(req.session.userId, { isActive: true });
  const jobPosting = JobPosting.findById(resume.job_posting_id, req.session.userId);
  if (!jobPosting) return res.status(404).json({ error: '关联岗位不存在' });
  const matchResult = matchingService.matchSkillsToJob(skills, jobPosting);
  const gapAnalysis = matchingService.analyzeGap(skills, jobPosting);
  const suggestions = matchingService.getMatchingSuggestions(skills, jobPosting);
  res.json({ match_result: matchResult, gap_analysis: gapAnalysis, suggestions });
});

/**
 * 岗位匹配分析（不生成简历，仅分析）
 */
router.post('/match-analysis', requireAuth, (req, res) => {
  const { job_posting_id } = req.body;
  if (!job_posting_id) return res.status(400).json({ error: '请提供岗位ID' });
  const skills = Skill.findByUserId(req.session.userId, { isActive: true });
  const jobPosting = JobPosting.findById(parseInt(job_posting_id), req.session.userId);
  if (!jobPosting) return res.status(404).json({ error: '岗位不存在' });
  const matchResult = matchingService.matchSkillsToJob(skills, jobPosting);
  const gapAnalysis = matchingService.analyzeGap(skills, jobPosting);
  const suggestions = matchingService.getMatchingSuggestions(skills, jobPosting);
  res.json({ match_result: matchResult, gap_analysis: gapAnalysis, suggestions });
});

/**
 * 优化简历内容
 */
router.post('/:id/optimize', requireAuth, (req, res) => {
  try {
    const result = resumeOptimizer.optimizeResumeContent(parseInt(req.params.id), req.session.userId);
    res.json({ message: '优化完成', ...result });
  } catch (e) {
    if (e.message === '简历不存在') return res.status(404).json({ error: e.message });
    res.status(500).json({ error: '优化失败', message: e.message });
  }
});

/**
 * 获取可用模板列表
 */
router.get('/templates/list', requireAuth, (req, res) => {
  const templates = resumeGenerator.getAvailableTemplates();
  res.json({ templates });
});

/**
 * 获取简历统计
 */
router.get('/stats/summary', requireAuth, (req, res) => {
  const stats = Resume.getStats(req.session.userId);
  res.json({ stats });
});

module.exports = router;
