import {courseProgress,dailyPractice,growthRoutes,growthSources,recordPractice,startCourse,swapPractice} from './growth-curriculum.mjs?v=29';

const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={main:'兴趣主线',foundation:'学习基础',rotating:'生活探索'};
const statusNames={done:'自己完成',supported:'在帮助下完成',try:'还想再试',skip:'留到以后'};

export function mountGrowthWorkspace({getChild,getContext,today,onChange,notify}) {
  const list=document.getElementById('growthToday');
  const heading=document.getElementById('growthTodayProgress');
  const history=document.getElementById('growthHistory');
  const dialog=document.getElementById('growthWorkspaceDialog');
  const content=dialog.querySelector('.growth-content');
  let openContext='',state=null;

  function present(next){
    openContext=getContext();
    state=next;
    drawDialog();
    if(!dialog.open)dialog.showModal();
  }
  function choose(){
    present({kind:'routes'});
  }
  function openTask(slot){
    const task=dailyPractice(getChild(),today()).find(item=>item.slot===slot);
    if(task)present({kind:'task',task,date:today()});
  }
  function drawDialog(){
    const child=getChild(),progress=courseProgress(child);
    if(state.kind==='routes'){
      content.innerHTML=`<h2 id="growthDialogTitle">哪件事你想亲手试试？</h2>
        <div class="growth-route-grid">${growthRoutes.map(route=>`<button class="growth-route-choice" type="button" data-course="${route.id}"><small>${route.field}</small><strong>${route.title}</strong></button>`).join('')}</div>
        <details><summary>活动是怎么设计的</summary><p>用游戏和真实活动练本领，保留自己选、暂停和求助的机会。</p>
        <ul>${growthSources.map(([title,url])=>`<li><a href="${url}" rel="noopener noreferrer" target="_blank">${title}</a></li>`).join('')}</ul></details>`;
      return;
    }
    if(state.kind==='start'){
      const route=growthRoutes.find(item=>item.id===state.route);
      const suggested=Number(child.age)<=7?'young':'older';
      content.innerHTML=`<button class="text-button growth-back" data-growth-back type="button">返回选方向</button>
        <h2 id="growthDialogTitle">${route.title}</h2><p><b>四周成果</b> ${route.outcome}</p>
        <ol class="growth-milestones">${route.weeks.map((w,i)=>`<li><small>第 ${i+1} 周</small>${w.milestone}</li>`).join('')}</ol>
        ${progress?`<p>原计划会保留在成长计划的历史记录里。</p>`:''}
        <fieldset class="growth-start-level"><legend>你想怎么开始？</legend>
          <label><input name="growthBand" type="radio" value="young" ${suggested==='young'?'checked':''}> 有人陪我，先做小一点</label>
          <label><input name="growthBand" type="radio" value="older" ${suggested==='older'?'checked':''}> 我先自己试，做一个完整版本</label>
        </fieldset><button class="action primary" data-growth-start type="button">用这条计划开始</button>`;
      return;
    }
    if(state.kind==='plan'){
      if(!progress){choose();return;}
      const {route,progression,index}=progress;
      content.innerHTML=`<h2 id="growthDialogTitle">${route.title}</h2><p><b>四周成果</b> ${route.outcome}</p>
        <ol class="growth-milestones">${progression.map((week,i)=>`<li><small>第 ${i+1} 周 · ${week.record?statusNames[week.record.status]:index===i?'下一步':'待尝试'}</small><strong>${week.milestone}</strong>${week.record?.note?`<p>${escape(week.record.note)}</p>`:''}</li>`).join('')}</ol>
        ${index<0?'<p>四个阶段都有记录，可以向家人展示你的成果。</p>':''}
        ${child.growthPlanArchive?.length?`<details><summary>之前的计划</summary><ul>${child.growthPlanArchive.map(plan=>`<li>${escape(growthRoutes.find(route=>route.id===plan.route)?.title||'旧计划')} · ${Object.values(plan.milestones||{}).filter(record=>['done','supported'].includes(record.status)).length}/4 阶段</li>`).join('')}</ul></details>`:''}
        <button class="action" type="button" data-growth-change>换个方向</button>`;
      return;
    }
    const {task}=state;
    content.innerHTML=`<div class="growth-dialog-meta">${labels[task.slot]} · ${escape(task.domain)} · 约 ${task.minutes} 分钟</div>
      <h2 id="growthDialogTitle">${escape(task.title)}</h2>
      ${task.milestone?`<p class="growth-context">阶段 ${task.week+1}/4 · ${escape(task.milestone)}</p>`:''}
      <p><b>准备</b> ${escape(task.materials)}</p>
      ${task.adult?`<p class="growth-safety">${escape(task.adult)}</p>`:''}
      <ol class="growth-task-steps">${task.steps.map(step=>`<li>${escape(step)}</li>`).join('')}</ol>
      <p class="growth-criterion"><b>做到这里就可以</b><br>${escape(task.evidence)}</p>
      <details ${task.short?'open':''}><summary>想先做简单一点</summary><p>${escape(task.easier)}</p></details>
      ${task.record?`<p><b>${statusNames[task.record.status]}</b> ${escape(task.record.note)}</p>`:`
        <label class="growth-note-label">留下你做的事 ${task.slot==='main'?'（可以请家人代写一句）':'（选填）'}
          <textarea id="growthEvidence" maxlength="160" rows="2" placeholder="我做了……我发现……"></textarea></label>
        <p id="growthEvidenceError" class="growth-error" role="status"></p>
        <div class="growth-task-actions">
          <button class="action primary" type="button" data-growth-record="done">我自己做到了</button>
          <button class="action" type="button" data-growth-record="supported">有人帮我做到了</button>
          <button class="action" type="button" data-growth-record="try">我想下次再试</button>
          <button class="text-button" type="button" data-growth-record="skip">今天先跳过</button>
        </div>`}`;
  }

  content.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(openContext!==getContext()){
      dialog.close();
      notify('当前角色已切换，请重新打开计划');
      return;
    }
    if('growthBack' in button.dataset||'growthChange' in button.dataset){choose();return;}
    if(button.dataset.course){present({kind:'start',route:button.dataset.course});return;}
    if('growthStart' in button.dataset){
      const band=content.querySelector('input[name="growthBand"]:checked')?.value;
      const changed=startCourse(getChild(),state.route,band,today());
      dialog.close();
      if(changed)onChange();
      return;
    }
    if(button.dataset.growthRecord){
      if(state.date!==today()){
        dialog.close();onChange();notify('新的一天到了，请打开今天的活动');return;
      }
      const note=content.querySelector('textarea')?.value||'';
      const status=button.dataset.growthRecord;
      if(!recordPractice(getChild(),state.date,state.task,status,note)){
        content.querySelector('#growthEvidenceError').textContent='先留一句做了什么，或选择下次再试。';
        content.querySelector('textarea')?.focus();
        return;
      }
      dialog.close();
      onChange();
      notify(statusNames[status]);
    }
  });
  list.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.dataset.growthTask)openTask(button.dataset.growthTask);
    if(button.dataset.growthSwap&&swapPractice(getChild(),today(),button.dataset.growthSwap))onChange();
  });
  document.querySelectorAll('[data-growth-plan]').forEach(button=>{
    button.onclick=()=>present({kind:'plan'});
  });

  function render(){
    const child=getChild();
    const tasks=dailyPractice(child,today());
    const completed=tasks.filter(task=>['done','supported'].includes(task.record?.status)).length;
    heading.textContent=`${completed}/${tasks.length} 已完成`;
    list.innerHTML=tasks.map(task=>`<article class="growth-task" data-slot="${task.slot}">
      <div><small>${labels[task.slot]} · ${escape(task.domain)} · ${task.minutes} 分钟</small><h3>${escape(task.title)}</h3>
        ${task.record?`<p>${statusNames[task.record.status]}</p>`:''}</div>
      <div class="growth-row-actions"><button class="action ${task.slot==='main'?'primary':''}" type="button" data-growth-task="${task.slot}">${task.record?'看记录':'打开活动'}</button>
      ${!task.record&&task.slot!=='main'?`<button class="text-button" type="button" data-growth-swap="${task.slot}" aria-label="换一项${labels[task.slot]}">换一个</button>`:''}</div>
    </article>`).join('');
    const days=Object.entries(child.growthPractice||{}).sort(([a],[b])=>b.localeCompare(a)).slice(0,7);
    history.innerHTML=days.map(([day,entries])=>`<details class="growth-history-day">
      <summary>${escape(day)} · ${Object.values(entries).filter(entry=>entry.status!=='skip').length} 条记录</summary>
      ${Object.values(entries).map(entry=>`<p><strong>${escape(entry.title)}</strong> · ${statusNames[entry.status]}
        ${entry.note?`<br>${escape(entry.note)}`:''}</p>`).join('')}
    </details>`).join('')||'<p>记下第一次活动后，这里会按天保存。</p>';
  }

  function hero(){
    const progress=courseProgress(getChild());
    if(!progress)return null;
    const task=dailyPractice(getChild(),today()).find(item=>item.slot==='main');
    const {route,index}=progress;
    return {title:route.title,meta:route.outcome,stage:index<0?3:index<2?1:2,
      button:task&&!task.record?'开始今天的主线':index<0?'回顾我的成果':'查看成长计划',
      next:task&&!task.record?()=>openTask('main'):()=>present({kind:'plan'})};
  }
  return {render,choose,hero};
}
