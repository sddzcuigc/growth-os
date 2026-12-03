export function localPlan(skills, existing, date, preferred = []) {
  const byId = new Map(skills.map(skill => [skill.id, skill]));
  const score = skill => (preferred.includes(skill.libraryId) ? 60 : 0)
    + (skill.last ? Math.min(50, Math.max(0, (Date.parse(date) - Date.parse(skill.last)) / 86400000)) : 30)
    + Math.max(0, 8 - (skill.reviews || 0));
  const ids = (existing || skills.slice().sort((a,b) => score(b) - score(a) || a.id.localeCompare(b.id))
    .slice(0,3).map(skill => skill.id)).filter(id => byId.has(id));
  return ids.map(id => {
    const s = byId.get(id);
    const last = s.last ? new Date(s.last) : null;
    const lastKey = last && dateKey(last);
    return {id:'local-'+id, skillId:id, skillName:s.name, treeName:s.tree.name, minutes:10,
      status:lastKey === date && Number(s.reviews)>0 ? 'done' : 'pending'};
  });
}

export function dateKey(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}

export function recordId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return [...crypto.getRandomValues(new Uint8Array(16))].map(byte => byte.toString(16).padStart(2,'0')).join('');
}

const topics = [
  {label:'动手做东西', ids:['engineering-helicopter','family-lunch','software-list']},
  {label:'观察和找答案', ids:['learning-exhibit','engineering-helicopter','data-shopping']},
  {label:'和别人一起做', ids:['teaching-bag','family-lunch','business-market']},
  {label:'设计一个好用的工具', ids:['design-reading','software-list','data-shopping']}
];
const escape = text => String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function projectProgress(child, project) {
  const goal = child.journeyGoal;
  const start = Date.parse(goal?.startedAt);
  const skills = child.trees.flatMap(tree => tree.skills || []);
  const attempted = child.projects?.find(p => p.templateId === project.id)?.attempts || [];
  const practiced = project.skillIds.filter(id => skills.some(s => (s.libraryId || s.id) === id && Number(s.reviews)>0 && Date.parse(s.last) >= start));
  return {practiced, result:attempted.some(a => Date.parse(a.at) >= start)};
}

export function mountJourney({getChild,getContext,getLibrary,onSave,onSkill,onProject,realm,growth}) {
  const dialog = document.getElementById('journeyDialog');
  const goalButton = document.getElementById('configureGoal');
  const mainButton = document.getElementById('journeyNext');
  const steps = document.getElementById('journeySteps');
  const copy = document.getElementById('journeyCopy');
  const context = {key:'',topic:null};
  let next = () => {};
  function projectFor(id) { return getLibrary()?.projects.find(p => p.id === id); }
  function choose() {
    context.key = getContext();
    context.topic = null;
    options();
    dialog.showModal();
  }
  function options() {
    dialog.querySelector('.journey-options').innerHTML = context.topic === null
      ? topics.map((topic,i) => `<button type="button" data-topic="${i}">${topic.label}</button>`).join('')
      : topics[context.topic].ids.map(projectFor).filter(Boolean).map(project => `<button type="button" data-goal="${escape(project.id)}"><strong>${escape(project.title)}</strong><small>${escape(project.deliverable)}</small></button>`).join('');
    dialog.querySelector('h2').textContent = context.topic === null ? '这几周，你想试哪一类事？' : '挑一件想做成的事';
    dialog.querySelector('[data-goal-back]').hidden = context.topic === null;
  }
  dialog.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || getContext() !== context.key) return;
    if (button.dataset.topic !== undefined) { context.topic = Number(button.dataset.topic); options(); }
    if (button.hasAttribute('data-goal-back')) { context.topic = null; options(); }
    const project = projectFor(button.dataset.goal);
    if (!project || !topics[context.topic]?.ids.includes(project.id)) return;
    const due = new Date();
    const duration = Number(dialog.querySelector('select').value);
    due.setDate(due.getDate() + duration * 7);
    getChild().journeyGoal = {projectId: project.id, startedAt:new Date().toISOString(), due:dateKey(due)};
    dialog.close();
    onSave();
    render();
  });
  goalButton.onclick = () => {
    if(growth)document.querySelector('[data-growth-plan]').click();
    else choose();
  };
  mainButton.onclick = () => next();
  document.getElementById('legacyGoalPicker')?.addEventListener('click',choose);
  function render(tasks = undefined) {
    const child = getChild();
    if (!child) return;
    const goal = child.journeyGoal;
    const project = projectFor(goal?.projectId);
    const curriculum = growth?.hero();
    goalButton.disabled = !growth && !getLibrary();
    goalButton.hidden = !(curriculum||project);
    let stage = 0, title = '今天，迈出一步。', meta = '先挑一件你想做成的事。', button = '选一个目标';
    next = growth?.choose || choose;
    mainButton.disabled = !growth && !getLibrary();
    if (curriculum) {
      ({title,meta,stage,button,next}=curriculum);
      goalButton.textContent='看四周计划';
    } else if (project) {
      goalButton.textContent='新成长计划';
      const {practiced,result} = projectProgress(child,project);
      title = project.title;
      meta = `目标日期 ${String(goal.due || '').slice(5)} · ${project.deliverable}`;
      const upcoming = project.skillIds.find(id => !practiced.includes(id));
      const usable = getLibrary().skills.find(s => s.id === upcoming);
      stage = result ? 3 : practiced.length >= 2 || !usable ? 2 : 1;
      if (stage === 1) {
        button = '去练习 · '+usable.title;
        next = () => onSkill(upcoming);
      } else if (stage === 2) {
        button = '继续项目';
        next = () => onProject(project.id);
      } else {
        button = '查看成果与复盘';
        next = () => onProject(project.id);
      }
    } else if(growth)button='选一个成长方向';
    document.getElementById('heroHeading').textContent = title;
    copy.textContent = meta;
    mainButton.textContent = button;
    steps.querySelectorAll('li').forEach((item,i) => {
      item.dataset.state = i < stage ? 'done' : i === stage ? 'current' : '';
      if (i === stage) item.setAttribute('aria-current','step');
      else item.removeAttribute('aria-current');
    });
    if (tasks) realm.update(Math.max(stage, tasks.filter(t => t.status === 'done').length));
    else realm.update(stage);
  }
  return {render};
}
