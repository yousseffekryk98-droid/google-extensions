// Self-contained function. Chrome injects it into the active tab on demand.
function feedbackPage(action, payload) {
  const clean = text => String(text || '').replace(/\s+/g, ' ').trim();
  const visible = el => Boolean(el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
  const textOf = el => clean(el && (el.innerText || el.textContent));
  function labelled(el) {
    const labels = Array.from(el.labels || []).map(textOf).filter(Boolean);
    if (labels.length) return labels.join(' ');
    const ids = (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean);
    const by = ids.map(id => textOf(document.getElementById(id))).filter(Boolean).join(' ');
    return by || clean(el.getAttribute('aria-label'));
  }
  function questionOf(el) {
    const container = el.closest('.feedback_item_box, .feedback_item, [data-region="feedback-item"], .fitem, fieldset, [role="radiogroup"], .form-group');
    if (container) {
      const headings = container.querySelectorAll('legend, .feedback_item_label, .itemtitle, .fitemtitle, .col-form-label, .questiontext, [data-region="question-text"], h2, h3, h4');
      for (const heading of headings) {
        if (!heading.contains(el) && textOf(heading)) return textOf(heading);
        if (heading.tagName === 'LEGEND' && textOf(heading)) return textOf(heading);
      }
      const aria = clean(container.getAttribute('aria-label'));
      if (aria) return aria;
    }
    if (el.tagName === 'SELECT') return labelled(el) || el.name || 'Select question';
    return clean(el.name) || 'Radio question';
  }
  const forms = Array.from(document.forms);
  const formKey = el => el.form ? forms.indexOf(el.form) : -1;
  const radioGroups = new Map();
  for (const el of document.querySelectorAll('input[type="radio"][name]')) {
    if (!visible(el) || el.disabled || !el.name) continue;
    const key = JSON.stringify(['radio',formKey(el),el.name]);
    if (!radioGroups.has(key)) radioGroups.set(key, []);
    radioGroups.get(key).push(el);
  }
  const result = [];
  for (const [key, elements] of radioGroups) {
    if (elements.length < 2) continue;
    const options = elements.map((el,i) => ({id:String(i), label:labelled(el) || clean(el.value) || 'Option '+(i+1), value:el.value, domId:el.id}));
    result.push({key, type:'radio', question:questionOf(elements[0]), options, current: options.find((_,i)=>elements[i].checked)?.id ?? null, elements, anchor:elements[0]});
  }
  const selects = Array.from(document.querySelectorAll('select'));
  selects.forEach((el,i) => {
    if (el.multiple || el.disabled || !visible(el)) return;
    const options = Array.from(el.options).map((o,index)=>({id:String(index),label:clean(o.label || o.textContent),value:o.value,domId:'' ,disabled:o.disabled || (o.parentElement.tagName==='OPTGROUP' && o.parentElement.disabled)})).filter(o=>!o.disabled && o.label);
    if (options.length < 2) return;
    result.push({key:JSON.stringify(['select',formKey(el),el.name,el.id,i]),type:'select',question:questionOf(el),options,current:options.some(o=>o.id===String(el.selectedIndex))?String(el.selectedIndex):null,elements:[el],anchor:el});
  });
  result.sort((a,b)=>a.anchor.compareDocumentPosition(b.anchor)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1);
  const publicItems = result.map(({elements,anchor,...item})=>item);
  const signature = JSON.stringify(publicItems.map(({current,...item})=>item));
  if (action === 'scan') return {items:publicItems,signature,url:location.href};
  if (action !== 'apply') throw new Error('Unknown action');
  if (payload.url !== location.href || payload.signature !== signature) return {stale:true,applied:0,failures:[]};
  let applied = 0; const failures = [];
  for (const [key, choice] of Object.entries(payload.choices || {})) {
    const group = result.find(g=>g.key===key);
    const option = group?.options.find(o=>o.id===choice);
    if (!group || !option) { failures.push('A question or option no longer exists.'); continue; }
    try {
      if (group.type === 'radio') {
        const el = group.elements[Number(option.id)];
        if (!el.isConnected || el.disabled || !visible(el)) throw new Error('Unavailable');
        if (!el.checked) el.click();
        if (!el.checked) throw new Error('Selection not retained');
      } else {
        const el = group.elements[0];
        if (!el.isConnected || el.disabled || !visible(el)) throw new Error('Unavailable');
        if (el.selectedIndex !== Number(option.id)) {
          el.selectedIndex = Number(option.id);
          el.dispatchEvent(new Event('input',{bubbles:true}));
          el.dispatchEvent(new Event('change',{bubbles:true}));
        }
        if (el.selectedIndex !== Number(option.id)) throw new Error('Selection not retained');
      }
      applied++;
    } catch { failures.push(group.question); }
  }
  return {stale:false,applied,failures};
}
