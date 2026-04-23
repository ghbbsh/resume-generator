/**
 * @file 匹配算法服务
 * @description 核心匹配算法，负责岗位要求与用户能力的智能匹配
 */

const SYNONYM_MAP = {
  python: ['python', 'python3', 'cpython'],
  javascript: ['javascript', 'js', 'ecmascript', 'es6', 'es2015'],
  typescript: ['typescript', 'ts'],
  react: ['react', 'reactjs', 'react.js'],
  vue: ['vue', 'vuejs', 'vue.js', 'vue2', 'vue3'],
  node: ['node', 'nodejs', 'node.js'],
  docker: ['docker', 'container', '容器'],
  kubernetes: ['kubernetes', 'k8s'],
  aws: ['aws', 'amazon web services'],
  agile: ['agile', 'scrum', '敏捷'],
  devops: ['devops', 'ci/cd', '持续集成'],
  sql: ['sql', 'mysql', 'postgresql', 'database', '数据库'],
};

const PROFICIENCY_SCORES = { beginner: 25, intermediate: 50, advanced: 75, expert: 100 };
const CATEGORY_WEIGHTS = { programming_language: 1.0, framework: 0.9, tool: 0.8, soft_skill: 0.6, industry_knowledge: 0.7, certification: 0.8 };
const SIMILARITY_THRESHOLD = 0.6;

/**
 * 计算两个关键词的相似度
 */
function calculateSimilarity(kw1, kw2) {
  const k1 = kw1.toLowerCase().trim();
  const k2 = kw2.toLowerCase().trim();
  if (k1 === k2) return 1.0;
  for (const [, synonyms] of Object.entries(SYNONYM_MAP)) {
    if (synonyms.includes(k1) && synonyms.includes(k2)) return 0.95;
    if ((synonyms[0] === k1 || synonyms[0] === k2) && (synonyms.includes(k1) || synonyms.includes(k2))) return 0.9;
  }
  if (k1.includes(k2) || k2.includes(k1)) {
    const longer = k1.length > k2.length ? k1 : k2;
    const shorter = k1.length > k2.length ? k2 : k1;
    return Math.round((shorter.length / longer.length) * 100) / 100;
  }
  // Jaccard相似度（bigram）
  const grams1 = new Set(); for (let i = 0; i < k1.length - 1; i++) grams1.add(k1.substring(i, i + 2));
  const grams2 = new Set(); for (let i = 0; i < k2.length - 1; i++) grams2.add(k2.substring(i, i + 2));
  if (grams1.size === 0 || grams2.size === 0) return 0;
  let intersection = 0; for (const g of grams1) if (grams2.has(g)) intersection++;
  const union = new Set([...grams1, ...grams2]);
  return Math.round((intersection / union.size) * 100) / 100;
}

/**
 * 从文本中提取关键词
 */
function extractKeywords(text) {
  if (!text) return { technical: [], soft_skills: [], industry: [], all: [] };
  const technical = new Set();
  const softSkills = new Set();
  const industry = new Set();
  const all = new Set();

  const techPatterns = [
    /\b(Python|Java|JavaScript|TypeScript|Go|Rust|C\+\+|C#|Ruby|PHP|Swift|Kotlin|Scala|R|MATLAB|Dart)\b/gi,
    /\b(Django|Flask|Spring|React|Vue|Angular|Node\.js|Express|TensorFlow|PyTorch|Keras)\b/gi,
    /\b(Docker|Kubernetes|AWS|GCP|Azure|Git|Jenkins|Kafka|Redis|MongoDB|MySQL|PostgreSQL)\b/gi,
    /\b(RESTful|GraphQL|gRPC|Microservices|Serverless|CI\/CD|DevOps|Agile|Scrum)\b/gi,
  ];
  techPatterns.forEach(pattern => {
    let m; while ((m = pattern.exec(text)) !== null) {
      const w = m[1]?.toLowerCase() || m[0].toLowerCase();
      technical.add(w); all.add(w);
    }
  });

  const softList = ['沟通', '协作', '团队', '领导力', '项目管理', 'communication', 'leadership', 'teamwork'];
  softList.forEach(s => { if (text.toLowerCase().includes(s)) { softSkills.add(s); all.add(s); } });

  const indList = ['互联网', '电商', '金融', '医疗', '教育', '游戏', '人工智能', '大数据', '云计算'];
  indList.forEach(s => { if (text.includes(s)) { industry.add(s); all.add(s); } });

  return { technical: [...technical], soft_skills: [...softSkills], industry: [...industry], all: [...all] };
}

/**
 * 将技能列表与岗位要求进行匹配
 */
function matchSkillsToJob(skills, jobPosting) {
  const keywords = jobPosting.extracted_keywords ? JSON.parse(jobPosting.extracted_keywords) : extractKeywords(jobPosting.description);
  const jobKeywords = keywords.all || [];

  const matchedSkills = [];
  let totalWeightedScore = 0;
  let maxPossibleScore = 0;

  for (const skill of skills) {
    if (!skill.is_active) continue;
    let bestMatchScore = 0;
    const matchedKeywords = [];

    for (const jk of jobKeywords) {
      let similarity = calculateSimilarity(skill.name, jk);
      const skillKeywords = JSON.parse(skill.keywords || '[]');
      for (const sk of skillKeywords) {
        similarity = Math.max(similarity, calculateSimilarity(sk, jk));
      }
      if (similarity >= SIMILARITY_THRESHOLD) {
        matchedKeywords.push({ keyword: jk, similarity });
        bestMatchScore = Math.max(bestMatchScore, similarity);
      }
    }

    if (matchedKeywords.length > 0) {
      const catWeight = CATEGORY_WEIGHTS[skill.category] || 0.7;
      const profScore = PROFICIENCY_SCORES[skill.proficiency_level] || 25;
      const expBonus = Math.min((skill.years_of_experience || 0) / 10, 1.0);
      const skillScore = (bestMatchScore * 0.5 + (profScore / 100) * 0.2 + expBonus * 0.3) * catWeight;
      totalWeightedScore += skillScore;
      maxPossibleScore += catWeight;
      matchedSkills.push({
        skill_id: skill.id, skill_name: skill.name, category: skill.category,
        proficiency_level: skill.proficiency_level, years_of_experience: skill.years_of_experience,
        matched_keywords: matchedKeywords, match_score: Math.round(skillScore * 10000) / 100,
      });
    }
  }

  const overallScore = maxPossibleScore > 0 ? Math.round((totalWeightedScore / maxPossibleScore) * 10000) / 100 : 0;

  // 找出缺失技能
  const matchedNames = new Set(matchedSkills.map(m => m.skill_name.toLowerCase()));
  matchedSkills.forEach(m => m.matched_keywords.forEach(k => matchedNames.add(k.keyword.toLowerCase())));
  const missingSkills = jobKeywords.filter(jk => {
    for (const mn of matchedNames) { if (calculateSimilarity(jk, mn) >= SIMILARITY_THRESHOLD) return false; }
    return true;
  });

  return { match_score: overallScore, matched_skills: matchedSkills, missing_skills: missingSkills, matched_count: matchedSkills.length, missing_count: missingSkills.length };
}

/**
 * 差距分析
 */
function analyzeGap(skills, jobPosting) {
  const result = matchSkillsToJob(skills, jobPosting);
  const keywords = jobPosting.extracted_keywords ? JSON.parse(jobPosting.extracted_keywords) : {};
  const techGaps = result.missing_skills.filter(m => (keywords.technical || []).some(k => k.toLowerCase() === m));
  const softGaps = result.missing_skills.filter(m => (keywords.soft_skills || []).some(k => k.toLowerCase() === m));
  const suggestions = [];
  if (techGaps.length > 0) suggestions.push({ type: 'technical', message: `建议补充: ${techGaps.slice(0, 5).join(', ')}`, priority: 'high' });
  if (softGaps.length > 0) suggestions.push({ type: 'soft_skill', message: `建议突出: ${softGaps.slice(0, 3).join(', ')}`, priority: 'medium' });
  return { match_score: result.match_score, matched_count: result.matched_count, missing_count: result.missing_count, technical_gaps: techGaps, soft_skill_gaps: softGaps, suggestions, detailed_matches: result.matched_skills };
}

/**
 * 获取匹配建议
 */
function getMatchingSuggestions(skills, jobPosting) {
  const gap = analyzeGap(skills, jobPosting);
  const suggestions = [];
  if (gap.match_score >= 80) suggestions.push('匹配度很高，可直接投递');
  else if (gap.match_score >= 60) suggestions.push('基本匹配，建议优化简历后投递');
  else if (gap.match_score >= 40) suggestions.push('存在差距，建议补充关键技能');
  else suggestions.push('匹配度较低，建议寻找更合适的岗位');
  if (gap.technical_gaps.length > 0) suggestions.push(`建议补充: ${gap.technical_gaps.slice(0, 3).join(', ')}`);
  return suggestions;
}

module.exports = { extractKeywords, calculateSimilarity, matchSkillsToJob, analyzeGap, getMatchingSuggestions };
