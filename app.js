const stopWords = new Set([
  'the','and','for','with','that','from','this','will','your','you','are','our','their','they','into','have','has','across','each','per','via','such','into','able','work','team','role','job','who','what','where','when','how','need','needs','required','requirements','responsibilities','responsibility','experience','experiences','strong','skills','skill','years','year','plus','including','include','as','on','in','to','of','a','an','we','be','is','by','or','at','over','per','per','while','within','drive','driving','driven','deliver','delivering'
]);

const softSkillLexicon = ['leadership','communication','mentorship','collaboration','stakeholder','influence','strategy','ownership','autonomy','prioritization','partnership','storytelling','cross-functional','alignment','presentations','coaching','negotiation'];
const hardSkillLexicon = ['python','java','javascript','typescript','sql','react','node','aws','gcp','azure','terraform','kubernetes','docker','api','graphql','ml','ai','analytics','product','roadmap','experimentation','figma','design','kpi','crm','salesforce','marketing','seo','ai','llm','prompt','data','pipeline','spark'];
const senioritySignals = ['lead','principal','senior','director','head','architect','manager'];

const candidateNameInput = document.getElementById('candidateName');
const targetRoleInput = document.getElementById('targetRole');
const resumeInput = document.getElementById('resumeInput');
const jobInput = document.getElementById('jobInput');
const analyzeBtn = document.getElementById('analyzeBtn');
const loadSampleBtn = document.getElementById('loadSample');
const resultsPanel = document.getElementById('resultsPanel');
const signalList = document.getElementById('signalList');
const hardSkillList = document.getElementById('hardSkillList');
const softSkillList = document.getElementById('softSkillList');
const keywordChips = document.getElementById('keywordChips');
const coverageScore = document.getElementById('coverageScore');
const priorityKeywords = document.getElementById('priorityKeywords');
const coveredList = document.getElementById('coveredList');
const missingList = document.getElementById('missingList');
const tailoredResume = document.getElementById('tailoredResume');
const coverText = document.getElementById('coverText');
const copyTailoredBtn = document.getElementById('copyTailored');
const regenerateBulletsBtn = document.getElementById('regenerateBullets');
const copyCoverBtn = document.getElementById('copyCover');
const exportBtn = document.getElementById('exportBtn');
const trackerForm = document.getElementById('trackerForm');
const trackerTable = document.getElementById('trackerTable');

let latestAnalysis = null;
let resumeVersionCounter = 1;

const sampleData = {
  candidate: 'Lumi Arora',
  role: 'Senior Product Manager, AI Tooling',
  resume: `SUMMARY\nProduct leader with 8+ years building AI-heavy SaaS, specializing in experimentation platforms and go-to-market launches.\n\nEXPERIENCE\n– Led roadmap for experimentation platform used by 140+ enterprise clients; lifted test velocity 32%.\n– Shipped LLM-powered workflow builder adopted by 4 business units, reducing manual work 18 hrs/wk.\n– Partnered with Sales/CS to win $12M upsell by packaging data insights into executive briefings.\n\nSKILLS\nStrategy, Roadmap design, GenAI, LLMops, SQL, Python, Figma, Stakeholder comms`,
  job: `We are hiring a Senior Product Manager to incubate AI copilots for finance teams.\nResponsibilities include: define product roadmap, translate customer workflows into co-pilot experiences, partner with engineering and design, drive experimentation, and evangelize vision across executives.\nRequirements: 6+ years product management, strong storytelling, ability to work with LLMs, familiarity with SQL/Python helpful, experience shipping enterprise SaaS, stakeholder management across GTM.`
};

function tokenize(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9+ ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .filter(word => !stopWords.has(word) && word.length > 2);
}

function getTopKeywords(text, limit = 15) {
  const tokens = tokenize(text);
  const counts = tokens.reduce((acc, token) => {
    acc[token] = (acc[token] || 0) + 1;
    return acc;
  }, {});
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word]) => word);
}

function categorizeSkills(keywords) {
  const hard = keywords.filter((kw) => hardSkillLexicon.includes(kw));
  const soft = keywords.filter((kw) => softSkillLexicon.includes(kw));
  const signals = [];

  if (keywords.some(kw => senioritySignals.includes(kw))) {
    signals.push('Seniority signal present');
  }
  if (keywords.includes('experiment') || keywords.includes('experimentation')) {
    signals.push('Data/experimentation heavy');
  }
  if (keywords.some(kw => ['ai','llm','machine','ml'].includes(kw))) {
    signals.push('AI / LLM emphasis');
  }

  return { hard, soft, signals };
}

function listToHtml(listEl, entries) {
  listEl.innerHTML = '';
  if (!entries.length) {
    const li = document.createElement('li');
    li.textContent = '—';
    listEl.appendChild(li);
    return;
  }
  entries.forEach(entry => {
    const li = document.createElement('li');
    li.textContent = entry;
    listEl.appendChild(li);
  });
}

function renderChips(container, keywords) {
  container.innerHTML = '';
  keywords.forEach((kw) => {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.textContent = kw;
    container.appendChild(chip);
  });
}

function coverageResume(resumeText, keywords) {
  const lowerResume = (resumeText || '').toLowerCase();
  const covered = keywords.filter(kw => lowerResume.includes(kw));
  const missing = keywords.filter(kw => !covered.includes(kw));
  const coverage = Math.round((covered.length / Math.max(keywords.length, 1)) * 100);
  return { covered, missing, coverage };
}

function tailorResume(resumeText, keywords, candidate, role) {
  const lines = resumeText.split(/\n+/).filter(Boolean);
  const queue = [...keywords];
  const transformed = lines.map(line => {
    if (!queue.length) return line;
    const kw = queue.shift();
    if (line.length < 6) return line;
    if (/–|•|-/.test(line.trim().charAt(0))) {
      return line + ` ▸ Spotlight: ${kw}`;
    }
    return `${line} · Focus: ${kw}`;
  });
  const summary = `${candidate || 'Candidate'} is positioning for ${role || 'the role'} with emphasis on ${keywords.slice(0, 3).join(', ')}.`;
  return `${summary}\n\n${transformed.join('\n')}`;
}

function buildCoverBlurb(candidate, role, jobKeywords, missing) {
  const focus = jobKeywords.slice(0, 4).join(', ');
  const gapLine = missing.length ? ` I plan to highlight ${missing[0]} using existing wins so it lands with your panel.` : '';
  return `${candidate || 'I'} have been shipping ${role || 'this role'} adjacent products and can immediately lean into ${focus}.` + gapLine + ' Let me know a good window to walk through the tailored résumé.';
}

function renderTrackerRow(entry) {
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td>${entry.role}</td>
    <td>${entry.company}</td>
    <td>${entry.status}</td>
    <td>${entry.resumeVersion}</td>
  `;
  trackerTable.appendChild(tr);
}

function exportPack() {
  if (!latestAnalysis) return;
  const { tailored, cover } = latestAnalysis;
  const blob = new Blob([
    '# Flux Tailor Pack\n\n',
    '## Tailored Résumé\n',
    '`````\n',
    tailored,
    '\n`````\n\n',
    '## Hiring Manager Blurb\n',
    cover
  ], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'flux-tailor-pack.md';
  link.click();
  URL.revokeObjectURL(url);
}

function analyze() {
  const resumeText = resumeInput.value.trim();
  const jobText = jobInput.value.trim();
  if (!resumeText || !jobText) {
    alert('Need both résumé and job description.');
    return;
  }
  const candidate = candidateNameInput.value.trim();
  const role = targetRoleInput.value.trim();

  const keywords = getTopKeywords(jobText, 18);
  const skillBuckets = categorizeSkills(keywords);
  const coverage = coverageResume(resumeText, keywords);
  const tailored = tailorResume(resumeText, keywords, candidate, role);
  const cover = buildCoverBlurb(candidate, role, keywords, coverage.missing);

  listToHtml(signalList, skillBuckets.signals.length ? skillBuckets.signals : ['Execution focused']);
  listToHtml(hardSkillList, skillBuckets.hard);
  listToHtml(softSkillList, skillBuckets.soft);
  renderChips(keywordChips, keywords);

  coverageScore.textContent = `${coverage.coverage}%`;
  priorityKeywords.textContent = coverage.missing.slice(0, 4).join(', ') || 'Dialed in';
  listToHtml(coveredList, coverage.covered);
  listToHtml(missingList, coverage.missing);

  tailoredResume.value = tailored;
  coverText.value = cover;

  resultsPanel.hidden = false;
  latestAnalysis = { tailored, cover, keywords };
}

analyzeBtn.addEventListener('click', analyze);
loadSampleBtn.addEventListener('click', () => {
  candidateNameInput.value = sampleData.candidate;
  targetRoleInput.value = sampleData.role;
  resumeInput.value = sampleData.resume;
  jobInput.value = sampleData.job;
});

copyTailoredBtn.addEventListener('click', () => {
  navigator.clipboard.writeText(tailoredResume.value);
  copyTailoredBtn.textContent = 'Copied';
  setTimeout(() => (copyTailoredBtn.textContent = 'Copy tailored résumé'), 1500);
});

copyCoverBtn.addEventListener('click', () => {
  navigator.clipboard.writeText(coverText.value);
  copyCoverBtn.textContent = 'Copied';
  setTimeout(() => (copyCoverBtn.textContent = 'Copy blurb'), 1500);
});

regenerateBulletsBtn.addEventListener('click', () => {
  if (!latestAnalysis) return;
  const shuffle = [...latestAnalysis.keywords].sort(() => Math.random() - 0.5);
  latestAnalysis.keywords = shuffle;
  const tailored = tailorResume(resumeInput.value, shuffle, candidateNameInput.value, targetRoleInput.value);
  tailoredResume.value = tailored;
  latestAnalysis.tailored = tailored;
});

exportBtn.addEventListener('click', exportPack);

trackerForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const entry = {
    role: document.getElementById('jobTitle').value,
    company: document.getElementById('company').value,
    link: document.getElementById('jobLink').value,
    status: document.getElementById('status').value,
    resumeVersion: `Flux-${resumeVersionCounter++}`
  };
  renderTrackerRow(entry);
  trackerForm.reset();
});
