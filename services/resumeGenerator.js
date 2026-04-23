/**
 * @file 简历生成服务
 * @description 根据匹配结果生成定制化简历内容
 */
const Skill = require('../models/Skill');
const Experience = require('../models/Experience');
const Project = require('../models/Project');
const Education = require('../models/Education');
const Resume = require('../models/Resume');
const matchingService = require('./matchingService');

const TEMPLATES = {
  professional: { name: '专业经典', sections: ['personal_info', 'summary', 'skills', 'experience', 'education'], maxPages: 2 },
  modern: { name: '现代简约', sections: ['personal_info', 'summary', 'skills', 'experience', 'projects', 'education'], maxPages: 2 },
  technical: { name: '技术专精', sections: ['personal_info', 'technical_skills', 'experience', 'projects', 'education'], maxPages: 3 },
};

/**
 * 生成简历
 */
function generateResume(userId, jobPostingId, templateName = 'professional') {
  const skills = Skill.findByUserId(userId, { isActive: true });
  const experiences = Experience.findByUserId(userId);
  const projects = Project.findByUserId(userId);
  const educations = Education.findByUserId(userId);

  const JobPosting = require('../models/JobPosting');
  const jobPosting = JobPosting.findById(jobPostingId, userId);
  if (!jobPosting) throw new Error('岗位要求不存在');

  const matchResult = matchingService.matchSkillsToJob(skills, jobPosting);
  const gapAnalysis = matchingService.analyzeGap(skills, jobPosting);
  const template = TEMPLATES[templateName] || TEMPLATES.professional;

  const content = { template: template.name, target_job: { title: jobPosting.title, company: jobPosting.company }, sections: {} };

  for (const section of template.sections) {
    switch (section) {
      case 'personal_info':
        content.sections.personal_info = { full_name: '', email: '', phone: '', bio: '' };
        break;
      case 'summary':
        content.sections.summary = buildSummary(skills, jobPosting, matchResult);
        break;
      case 'skills':
        content.sections.skills = buildSkillsSection(skills, matchResult);
        break;
      case 'technical_skills':
        content.sections.technical_skills = buildTechnicalSkills(skills, matchResult);
        break;
      case 'experience':
        content.sections.experience = buildExperienceSection(experiences, matchResult);
        break;
      case 'projects':
        content.sections.projects = buildProjectsSection(projects, matchResult);
        break;
      case 'education':
        content.sections.education = educations.map(e => ({ ...e }));
        break;
    }
  }

  const matchedSkillsData = matchResult.matched_skills.map(ms => ({
    skill_name: ms.skill_name, category: ms.category,
    match_score: ms.match_score, proficiency_level: ms.proficiency_level,
    matched_keywords: ms.matched_keywords.map(k => k.keyword),
  }));

  const optimizationNotes = generateOptimizationNotes(matchResult, gapAnalysis);

  const resume = Resume.create({
    user_id: userId, job_posting_id: jobPostingId,
    title: `针对${jobPosting.title}的定制简历`,
    template_name: templateName, content,
    matched_skills: matchedSkillsData,
    match_score: matchResult.match_score,
    optimization_notes: optimizationNotes,
  });

  return {
    resume_id: resume.id, match_score: matchResult.match_score,
    content, matched_skills: matchedSkillsData,
    missing_skills: matchResult.missing_skills,
    optimization_notes: optimizationNotes, gap_analysis: gapAnalysis,
  };
}

function buildSummary(skills, jobPosting, matchResult) {
  const topSkills = matchResult.matched_skills.slice(0, 5).map(m => m.skill_name);
  const parts = [];
  if (topSkills.length > 0) parts.push(`精通${topSkills.slice(0, 3).join('、')}等${topSkills.length}项专业技能`);
  const maxYears = Math.max(...skills.map(s => s.years_of_experience || 0));
  if (maxYears > 0) parts.push(`拥有${maxYears}年相关工作经验`);
  parts.push(`致力于在${jobPosting.title}岗位上发挥技术优势，创造业务价值`);
  return parts.join('。');
}

function buildSkillsSection(skills, matchResult) {
  const matchedNames = new Set(matchResult.matched_skills.map(m => m.skill_name.toLowerCase()));
  return skills.filter(s => s.is_active).map(s => ({
    name: s.name, category: s.category, proficiency_level: s.proficiency_level,
    years_of_experience: s.years_of_experience,
    is_matched: matchedNames.has(s.name.toLowerCase()),
  })).sort((a, b) => (b.is_matched ? 1 : 0) - (a.is_matched ? 1 : 0));
}

function buildTechnicalSkills(skills, matchResult) {
  const matchedNames = new Set(matchResult.matched_skills.map(m => m.skill_name.toLowerCase()));
  const categorized = {};
  skills.filter(s => s.is_active).forEach(s => {
    const cat = s.category || 'other';
    if (!categorized[cat]) categorized[cat] = [];
    categorized[cat].push({ name: s.name, proficiency_level: s.proficiency_level, is_highlighted: matchedNames.has(s.name.toLowerCase()) });
  });
  return categorized;
}

function buildExperienceSection(experiences, matchResult) {
  const matchedNames = new Set(matchResult.matched_skills.map(m => m.skill_name.toLowerCase()));
  return experiences.map(e => {
    const skillsUsed = JSON.parse(e.skills_used || '[]');
    const overlap = skillsUsed.filter(s => matchedNames.has(s.toLowerCase()));
    return { ...e, highlighted: overlap.length > 0, matched_skills_in_role: overlap };
  }).sort((a, b) => (b.highlighted ? 1 : 0) - (a.highlighted ? 1 : 0));
}

function buildProjectsSection(projects, matchResult) {
  const matchedNames = new Set(matchResult.matched_skills.map(m => m.skill_name.toLowerCase()));
  return projects.map(p => {
    const techs = JSON.parse(p.technologies || '[]');
    const overlap = techs.filter(t => matchedNames.has(t.toLowerCase()));
    return { ...p, highlighted: overlap.length > 0, matched_technologies: overlap };
  }).sort((a, b) => (b.highlighted ? 1 : 0) - (a.highlighted ? 1 : 0));
}

function generateOptimizationNotes(matchResult, gapAnalysis) {
  const notes = [];
  const score = matchResult.match_score;
  if (score < 50) notes.push('整体匹配度较低，建议重点补充岗位所需的关键技能。');
  else if (score < 70) notes.push('匹配度中等，建议突出已有优势技能。');
  else notes.push('匹配度较高，建议进一步优化简历细节。');
  if (matchResult.missing_count > 0) notes.push(`发现${matchResult.missing_count}项岗位需求未匹配到。`);
  if (gapAnalysis.suggestions.length > 0) gapAnalysis.suggestions.forEach(s => { if (s.priority === 'high') notes.push(s.message); });
  return notes;
}

function getAvailableTemplates() {
  return TEMPLATES;
}

module.exports = { generateResume, getAvailableTemplates };
