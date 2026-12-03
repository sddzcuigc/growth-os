import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const base=process.env.FOREST_TEST_URL||'http://127.0.0.1:8787/forest/';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try {
  for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
    const page=await browser.newPage({viewport,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
    await page.clock.setFixedTime(new Date('2026-12-03T12:00:00+08:00'));
    await page.goto(base);
    await page.getByRole('button',{name:'选一个成长方向',exact:true}).click();
    await page.getByRole('button',{name:/做一本自己的故事小书/}).click();
    await page.getByRole('button',{name:'用这条计划开始'}).click();
    assert.equal(await page.locator('#growthToday .growth-task').count(),3);
    assert.match(await page.locator('[data-slot="main"] h3').textContent(),/给喜欢的角色换一个开场/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),viewport.width);
    const oldTitle=await page.locator('[data-slot="foundation"] h3').textContent();
    await page.getByRole('button',{name:'换一项学习基础'}).click();
    assert.notEqual(await page.locator('[data-slot="foundation"] h3').textContent(),oldTitle);
    await page.getByRole('button',{name:'开始今天的主线'}).click();
    const modal=page.locator('#growthWorkspaceDialog');
    await modal.getByText('做到这里就可以').waitFor();
    await modal.getByRole('button',{name:'我自己做到了'}).click();
    assert.match(await page.locator('#growthEvidenceError').textContent(),/先留一句/);
    await page.locator('#growthEvidence').fill('有角色，还想不到它今天会遇到什么麻烦。');
    await modal.getByRole('button',{name:'我想下次再试'}).click();
    await page.clock.setFixedTime(new Date('2026-12-04T12:00:00+08:00'));
    await page.reload();
    await page.getByRole('button',{name:'开始今天的主线'}).click();
    await modal.locator('details[open]').getByText('想先做简单一点').waitFor();
    await page.locator('#growthEvidence').fill('我写了迷路的小狗，它到学校找到了能帮它的人。');
    await modal.getByRole('button',{name:'有人帮我做到了'}).click();
    await page.reload();
    await page.locator('[data-slot="main"]').getByText('在帮助下完成').waitFor();
    await page.clock.setFixedTime(new Date('2026-12-05T12:00:00+08:00'));
    await page.reload();
    await page.locator('[data-slot="main"]').getByText('写一个让主角必须做选择的场面').waitFor();
    await page.getByRole('button',{name:/崔长安/}).click();
    await page.getByRole('button',{name:'选一个成长方向',exact:true}).click();
    await page.getByRole('button',{name:/做一本自己的故事小书/}).click();
    await page.getByRole('button',{name:'用这条计划开始'}).click();
    await page.locator('[data-slot="main"]').getByText('给故事主角画一个家').waitFor();
    assert.deepEqual(errors,[]);
    console.log(`${viewport.width}px · 两个年龄起点、证据必填、重试、次日进阶、换活动和跨角色隔离通过`);
    await page.close();
  }
} finally {
  await browser.close();
}
