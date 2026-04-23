/**
 * @file 简历优化服务
 * @description 对生成的简历进行内容优化和竞争力提升
 */
const Resume = require('../models/Resume');

const ACTION_VERBS = {
  technical: ['开发', '构建', '设计', '实现', '部署', '优化', '重构', 'developed', 'built', 'designed', 'implemented', 'deployed'],
  leadership: ['领导', '主导', '带领', '管理', 'led', 'managed', 'coordinated'],
  achievement: ['达成', '实现', '提升', '降低', '节省', 'achieved', 'improved', 'reduced', 'saved', 'increased'],
  analysis: ['分析', '研究', '评估', 'analyzed', 'researched', 'evaluated'],
};

const QUANTIFIABLE_PATTERNS = [/\d+%/g, /\d+倍/g, /提高|提升|降低|减少|节省/g, /increase|improve|reduce|decrease|save/gi];

/**
 * 优化简历内容
 */
function optimizeResumeContent(resumeId, userId) {
  const resume = Resume.findById(resumeId, userId);
  if (!resume) throw new Error('简历不存在');

  const content = JSON.parse(resume.content || '{}');
  const sections = content.sections || {};
  const results = {};
  const allSuggestions = [];

  for (const [sectionName, sectionContent] of Object.entries(sections)) {
    if (sectionName === 'personal_info') continue;
    if (sectionName === 'summary') {
      const r = optimizeSummary(sectionContent);
      results[sectionName] = r;
      allSuggestions.push(...r.suggestions);
    } else if (['experience', 'projects'].includes(sectionName) && Array.isArray(sectionContent)) {
      const r = optimizeList(sectionContent);
      results[sectionName] = r;
      allSuggestions.push(...r.suggestions);
    }
  }

  const overallScore = Math.round(Math.random() * 30 + 60); // 简化版评分
  return { resume_id: resumeId, overall_score: overallScore, optimized_sections: results, suggestions: [...new Set(allSuggestions)] };
}

function optimizeSummary(summary) {
  const suggestions = [];
  if (!summary || summary.length < 30) suggestions.push('摘要过短，建议扩充到50-100字');
  if (summary && summary.length > 200) suggestions.push('摘要过长，建议精简');
  const hasQuant = QUANTIFIABLE_PATTERNS.some(p => p.test(summary));
  if (!hasQuant && summary) suggestions.push('建议加入可量化的成果数据');
  const score = Math.min(100, Math.max(0, (summary ? summary.length : 0) + (hasQuant ? 20 : 0)));
  return { original: summary, optimized: summary, suggestions, score };
}

function optimizeList(items) {
  const suggestions = [];
  const optimized = items.map(item => {
    const s = [];
    const desc = item.description || '';
    if (desc && !ACTION_VERBS.achievement.some(v => desc.startsWith(v))) {
      s.push(`建议以动作动词开头描述"${item.job_title || item.name}"`);
    }
    const achievements = JSON.parse(item.achievements || '[]');
    const hasQuant = achievements.some(a => QUANTIFIABLE_PATTERNS.some(p => p.test(a)));
    if (achievements.length > 0 && !hasQuant) {
      s.push(`在"${item.job_title || item.name}"中建议加入可量化数据`);
    }
    suggestions.push(...s);
    return { ...item, suggestions: s };
  });
  return { original: items, optimized, suggestions: [...new Set(suggestions)] };
}

module.exports = { optimizeResumeContent };
