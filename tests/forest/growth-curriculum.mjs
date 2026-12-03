import test from 'node:test';
import assert from 'node:assert/strict';
import {courseProgress,dailyPractice,foundations,growthRoutes,recordPractice,startCourse,swapPractice} from '../../forest/growth-curriculum.mjs';

const start='2026-12-03';

test('curriculum covers distinct interests and every activity ends in observable evidence',()=>{
  const cards=[...Object.values(foundations).flatMap(group=>group.cards)];
  assert.equal(growthRoutes.length,8);
  for(const route of growthRoutes){
    assert.equal(route.weeks.length,4);
    assert.ok(route.outcome);
    for(const task of route.weeks){
      assert.notEqual(task.young.title,task.older.title);
      cards.push(task.young,task.older);
    }
  }
  assert.equal(cards.length,85);
  assert.equal(new Set(cards.map(card=>card.id)).size,cards.length);
  for(const card of cards){
    assert.ok(card.materials&&card.steps.length>=2&&card.evidence&&card.easier,card.id);
    assert.ok(card.minutes>=5&&card.minutes<=15,card.id);
  }
});

test('separate profiles, different support levels and real daily results drive the next stage',()=>{
  const younger={age:6},older={age:9};
  assert.equal(dailyPractice(younger,start).length,2);
  assert.equal(dailyPractice(older,start).length,2);
  startCourse(younger,'story','young',start);
  startCourse(older,'story','older',start);
  let first=dailyPractice(younger,start)[0];
  assert.equal(first.title,'给故事主角画一个家');
  assert.equal(dailyPractice(older,start)[0].title,'给喜欢的角色换一个开场');
  assert.equal(recordPractice(younger,start,first,'done','  '),false);
  assert.equal(recordPractice(younger,start,first,'try','想不到角色'),true);
  assert.equal(courseProgress(younger).index,0);
  const secondDate='2026-12-04';
  first=dailyPractice(younger,secondDate)[0];
  assert.equal(first.short,true);
  assert.equal(recordPractice(younger,secondDate,first,'supported','画了一个住在树洞里的小熊'),true);
  assert.equal(recordPractice(younger,secondDate,first,'done','再次提交'),false);
  assert.equal(courseProgress(younger).index,1);
  assert.equal(courseProgress(older).index,0);
  assert.equal(dailyPractice(younger,secondDate)[0].id,first.id);
  assert.equal(dailyPractice(younger,'2026-12-05')[0].title,'画出主角遇到的麻烦');
  assert.equal(startCourse(younger,'story','young',secondDate),false);
  assert.equal(startCourse(younger,'music','young',secondDate),true);
  assert.equal(younger.growthPlanArchive[0].milestones[0].status,'supported');
  assert.equal(recordPractice(younger,secondDate,first,'done','提交过时表单'),false);
});

test('rotations are repeatable, samplings cover the foundations and skip is not completion',()=>{
  const child={age:9};
  const before=dailyPractice(child,start);
  assert.deepEqual(dailyPractice(child,start),before);
  assert.ok(swapPractice(child,start,'foundation'));
  const after=dailyPractice(child,start);
  assert.notEqual(after[0].id,before[0].id);
  assert.equal(after[1].id,before[1].id);
  assert.equal(recordPractice(child,start,before[0],'done'),false);
  assert.ok(recordPractice(child,start,after[0],'skip'));
  assert.equal(swapPractice(child,start,'foundation'),false);
  assert.equal(dailyPractice(child,start)[0].record.status,'skip');
  const domains=new Set();
  for(let day=1;day<=7;day++)dailyPractice(child,`2026-12-0${day}`).forEach(item=>domains.add(item.domain));
  assert.equal(domains.size,7);
});
