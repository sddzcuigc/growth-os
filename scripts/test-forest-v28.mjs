import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const url = process.env.FOREST_TEST_URL || 'http://127.0.0.1:8787/forest/';
const browser = await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const errors = [];
await mkdir('release/qa', {recursive:true});
try {
  for (const viewport of [{width:1440,height:960},{width:390,height:844}]) {
    const page = await browser.newPage({viewport,deviceScaleFactor:1,reducedMotion:'reduce'});
    const allowed = new URL(url).origin;
    await page.route('**/*', route => new URL(route.request().url()).origin === allowed ? route.continue() : route.abort());
    page.on('pageerror',error => errors.push(error.message));
    await page.goto(url+'?capture=1');
    await page.locator('#realm.realm-ready').waitFor();
    await page.locator('#journeyNext:enabled').waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),viewport.width);
    const readFrame=()=>page.locator('#realm canvas').evaluate(canvas=>{
      const copy=document.createElement('canvas');
      copy.width=80;copy.height=50;
      const ctx=copy.getContext('2d');
      ctx.drawImage(canvas,0,0,80,50);
      return [...ctx.getImageData(0,0,80,50).data];
    });
    const initial=await readFrame();
    const opaque=initial.filter((x,i)=>i%4===3&&x>240).length;
    assert.ok(opaque>500,'expected visible 3D landscape pixels');
    await page.screenshot({path:`release/qa/forest-${viewport.width}.png`});
    await page.getByRole('button',{name:'旋转森林'}).click();
    const rotated=await readFrame();
    assert.ok(rotated.some((x,i)=>x!==initial[i]),'rotation must change the rendered scene');
    await page.locator('.legacy-practice summary').click();
    await page.locator('#legacyGoalPicker').click();
    await page.getByRole('button',{name:'观察和找答案'}).click();
    await page.locator('#journeyDialog [data-goal="learning-exhibit"]').click();
    await page.locator('#journeySteps li[aria-current="step"]').filter({hasText:'练本领'}).waitFor();
    for (let i=0;i<2;i++){
      await page.locator('#journeyNext').click();
      await page.locator('#roadmapDialog [data-add-skill], #roadmapDialog [data-practice-skill]').click();
      await page.locator('#waterSkill').click();
    }
    await page.getByRole('button',{name:'继续项目',exact:true}).click();
    await page.getByRole('button',{name:'开始项目并加入需要的技能'}).click();
    await page.locator('#projectResult').fill('记录了三片植物叶子的形状，做了一页观察小册。');
    await page.locator('#projectReflection').fill('下周从同一角度再画一次，比较叶片大小。');
    await page.getByRole('button',{name:'保存这次尝试'}).click();
    await page.reload();
    await page.getByRole('button',{name:'查看成果与复盘',exact:true}).waitFor();
    await page.locator('.legacy-practice summary').click();
    while (await page.locator('#dailyTaskList [data-daily-task]').count()){
      await page.locator('#dailyTaskList [data-daily-task]').first().click();
      await page.locator('#waterSkill').click();
    }
    await page.getByRole('button',{name:'领取今日宝箱'}).click();
    await page.reload();
    assert.equal(await page.locator('#dailyTaskList .mission.done').count(),3);
    assert.equal(await page.locator('#dailyChestButton').textContent(),'已领取');
    await page.getByRole('button',{name:'新建成长角色'}).click();
    await page.getByLabel('昵称').fill('离线验收角色');
    await page.getByLabel('年龄').fill('9');
    await page.getByRole('button',{name:'创建角色'}).click();
    await page.reload();
    assert.match(await page.locator('#heroName').textContent(),/离线验收角色/);
    assert.equal(await page.locator('#level').textContent(),'LV.1');
    assert.equal(await page.locator('#gems').textContent(),'0');
    await page.close();
    console.log(`${viewport.width}px: ${opaque} 3D pixels; rotation, goal → practice → project → review, tasks, reward and new profile persist`);
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
