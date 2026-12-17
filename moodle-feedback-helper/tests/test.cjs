const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox']});
  try{
    const page=await browser.newPage();
    await page.goto('file://'+path.join(__dirname,'fixture.html'));
    await page.addScriptTag({path:path.join(__dirname,'../page.js')});
    const scan=await page.evaluate(()=>feedbackPage('scan'));
    assert.equal(scan.items.length,4);
    assert.equal(scan.items[0].question,'شرح المحاضرات واضح');
    assert.equal(scan.items[0].options[0].label,'أوافق بشدة');
    assert.equal(scan.items[1].question,'Course resources');
    assert.equal(scan.items[3].question,'Rating');
    const choices=Object.fromEntries([[scan.items[0].key,'0'],[scan.items[1].key,'1'],[scan.items[3].key,'2']]);
    const payload={signature:scan.signature,url:scan.url,choices};
    assert.equal((await page.evaluate(p=>feedbackPage('apply',p),{...payload,url:'different'})).stale,true);
    const outcome=await page.evaluate(p=>feedbackPage('apply',p),payload);
    assert.deepEqual(outcome,{stale:false,applied:3,failures:[]});
    assert.equal(await page.locator('input[name=q1]:checked').inputValue(),'a');
    assert.equal(await page.locator('input[name=q2]:checked').inputValue(),'y');
    assert.equal(await page.locator('input[name=q3]:checked').inputValue(),'1');
    assert.equal(await page.locator('#q4').inputValue(),'2');
    assert.equal(await page.evaluate(()=>window.submitted),0);
    assert.equal(await page.evaluate(()=>window.changes),3);
    await page.locator('input[name=q1]').first().evaluate(el=>el.value='changed');
    assert.equal((await page.evaluate(p=>feedbackPage('apply',p),payload)).stale,true);

    // Exercise the popup with a mock browser API backed by the fixture scan.
    const popup=await browser.newPage();
    await popup.goto('file://'+path.join(__dirname,'../popup.html'));
    await popup.evaluate(({scan})=>{
      window.chrome={tabs:{query:async()=>[{id:1}]},scripting:{executeScript:async({args})=>{
        if(args[0]==='scan')return [{result:scan}];
        window.appliedPayload=args[1];
        return [{result:{stale:false,applied:Object.keys(args[1].choices).length,failures:[]}}];
      }}};
    },{scan});
    await popup.locator('#refresh').click();
    await popup.locator('#q0').waitFor();
    assert.equal(await popup.locator('#apply').isDisabled(),true);
    await popup.locator('#bulkAnswer').selectOption('أوافق بشدة');
    await popup.locator('#bulkApply').click();
    assert.equal(await popup.locator('#q0').inputValue(),'0');
    assert.equal(await popup.locator('#q1').inputValue(),'');
    await popup.locator('#q0').selectOption('2');
    await popup.locator('#q1').selectOption('1');
    assert.equal(await popup.locator('#count').innerText(),'2 selected');
    await popup.locator('#apply').click();
    await popup.waitForFunction(()=>!!window.appliedPayload);
    const applied=await popup.evaluate(()=>window.appliedPayload);
    assert.deepEqual(applied.choices,{[scan.items[0].key]:'2',[scan.items[1].key]:'1'});
    console.log('PASS: radio/dropdown scanning, bilingual labels, independent and bulk choices, unchanged answers, stale form protection, change events, no submission.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
