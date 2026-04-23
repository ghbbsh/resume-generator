/**
 * @file NLP文本处理服务
 * @description 提供文本预处理、关键词提取和语义分析功能
 */

const SKILL_PATTERNS = {
  programming_language: [/\b(Python|Java|JavaScript|TypeScript|Go|Rust|C\+\+|C#|Ruby|PHP|Swift|Kotlin|Scala|R|MATLAB|Dart|Lua)\b/gi],
  framework: [/\b(Django|Flask|Spring|Spring Boot|React|Vue\.?js?|Angular|Node\.?js?|Express|Next\.?js?|TensorFlow|PyTorch|Keras)\b/gi],
  tool: [/\b(Docker|Kubernetes|Git|Jenkins|Kafka|Redis|MongoDB|MySQL|PostgreSQL|AWS|GCP|Azure|Linux|Nginx)\b/gi],
  concept: [/\b(RESTful|GraphQL|gRPC|Microservices|Serverless|CI\/CD|DevOps|Agile|Scrum|TDD|API|SDK)\b/gi],
};

/**
 * 文本预处理
 */
function preprocessText(text) {
  if (!text) return '';
  return text.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

/**
 * 从文本中提取技能
 */
function extractSkills(text) {
  if (!text) return {};
  const skills = {};
  for (const [category, patterns] of Object.entries(SKILL_PATTERNS)) {
    const found = new Set();
    for (const pattern of patterns) {
      let m; while ((m = pattern.exec(text)) !== null) found.add(m[1] || m[0]);
    }
    if (found.size > 0) skills[category] = [...found];
  }
  return skills;
}

/**
 * 提取经验级别
 */
function extractExperienceLevel(text) {
  if (!text) return null;
  const m = text.match(/(\d+)[-到至]?(\d*)\s*年/);
  if (m) return m[2] ? `${m[1]}-${m[2]}年` : `${m[1]}+年`;
  return null;
}

/**
 * 提取学历要求
 */
function extractEducationRequirement(text) {
  if (!text) return null;
  const map = [/(博士|PhD)/, /(硕士|Master)/, /(本科|Bachelor)/, /(大专|专科)/];
  for (const [pattern, level] of [[map[0], '博士'], [map[1], '硕士'], [map[2], '本科'], [map[3], '大专']]) {
    if (pattern.test(text)) return level;
  }
  return null;
}

module.exports = { preprocessText, extractSkills, extractExperienceLevel, extractEducationRequirement };
