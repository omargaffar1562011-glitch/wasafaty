// ضع مفتاح OpenAI هنا داخل المتغير (لا تضعه في صفحات عامة إذا كانت متاحة على الإنترنت)
const OPENAI_API_KEY = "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"; // مثال: "sk-..."

// عناصر الواجهة
const inputsDiv = document.getElementById('inputs');
const addBtn = document.getElementById('add');
const genBtn = document.getElementById('generate');
const loader = document.getElementById('loader');
const resultCard = document.getElementById('resultCard');
const recipeBody = document.getElementById('recipeBody');
const resultText = document.getElementById('resultText'); // not used but reserved
const copyBtn = document.getElementById('copy');
const downloadBtn = document.getElementById('download');

// إضافة خانة جديدة
document.getElementById('add').addEventListener('click', () => {
  const inp = document.createElement('input');
  inp.className = 'ing';
  inp.placeholder = 'اكتب مكونًا...';
  inputsDiv.appendChild(inp);
  inp.focus();
});

// توليد الوصفة
document.getElementById('generate').addEventListener('click', async () => {
  const ingredients = Array.from(inputsDiv.querySelectorAll('.ing')).map(i=>i.value.trim()).filter(Boolean);
  if(ingredients.length === 0){ alert('أدخل مكوّن واحد على الأقل'); return; }
  if(!OPENAI_API_KEY || OPENAI_API_KEY.length < 10){ alert('ضع مفتاح OpenAI في المتغير OPENAI_API_KEY داخل script.js'); return; }

  // عرض لودر
  loader.classList.remove('hidden');
  resultCard.classList.add('hidden');
  recipeBody.innerHTML = '';

  const prompt = `أنت شيف محترف. استخدم فقط هذه المكونات لإنشاء وصفة مفصلة ومنظمة:\n${ingredients.join(', ')}\nالتنسيق:\n- اسم الطبق\n- قائمة المكونات مع كميات تقريبية\n- خطوات التحضير مرقمة\n- ملاحظات للتقديم وبدائل\nلا تضف مكونات جديدة غير المذكورة.`;

  try{
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method:'POST',
      headers:{ 'Content-Type':'application/json', 'Authorization': 'Bearer ' + OPENAI_API_KEY },
      body: JSON.stringify({ model:'gpt-4o-mini',
        messages:[
          {role:'system', content:'أنت شيف محترف يساعد في كتابة وصفات طهي منظمة.'},
          {role:'user', content: prompt}
        ],
        temperature:0.8,
        max_tokens:700
      })
    });

    if(!resp.ok){
      const t = await resp.text();
      throw new Error('خطأ HTTP ' + resp.status + ': ' + t);
    }

    const data = await resp.json();
    const text = data?.choices?.[0]?.message?.content || 'لم يتم الحصول على وصفة.';
    renderRecipe(text);

  }catch(err){
    renderError(err);
  }finally{
    loader.classList.add('hidden');
  }
});

// تحويل نص الجواب إلى أقسام منسقة وتزيينه بالإيموجي
function renderRecipe(text){
  resultCard.classList.remove('hidden');
  // محاولة فصل الاسم، المكونات، والخطوات عبر علامات شائعة
  // سنبحث عن عناوين عربية أو إنجليزية شائعة لتنظيم المحتوى
  let title = '';
  let ingredients = '';
  let steps = '';
  let notes = '';

  // ابحث عن خطوط بعنوان "المكونات" و "الخطوات" أو "Ingredients" / "Steps"
  const lower = text.toLowerCase();
  const idxIng = lower.search(/المكونات|ingredients/);
  const idxSteps = lower.search(/الخطوات|steps|طريقة التحضير|التحضير/);
  if(idxIng !== -1){
    title = text.slice(0, idxIng).trim();
    if(idxSteps !== -1){
      ingredients = text.slice(idxIng, idxSteps).trim();
      steps = text.slice(idxSteps).trim();
    } else {
      ingredients = text.slice(idxIng).trim();
    }
  } else if(idxSteps !== -1){
    title = text.slice(0, idxSteps).trim();
    steps = text.slice(idxSteps).trim();
  } else {
    // fallback: put whole text as body
    recipeBody.innerHTML = '<pre>' + escapeHtml(text) + '</pre>';
    return;
  }

  // render title
  const titleHtml = title ? '<h3 class="recipe-section">🍲 ' + escapeHtml(title) + '</h3>' : '';
  // render ingredients list: split by lines and commas
  const ingList = [];
  if(ingredients){
    const afterLabel = ingredients.replace(/^[^:]*[:\-\n]?/,'').trim();
    const lines = afterLabel.split(/\n|,|\r/).map(s=>s.trim()).filter(Boolean);
    for(const l of lines) ingList.push(escapeHtml(l));
  }
  let ingHtml = '';
  if(ingList.length){
    ingHtml = '<div class="recipe-section"><h3>🍴 المكونات</h3><ul class="ingredients-list">';
    for(const it of ingList) ingHtml += '<li>✅ ' + it + '</li>';
    ingHtml += '</ul></div>';
  }

  // render steps: try to split by lines and numbered bullets
  const stepsList = [];
  if(steps){
    const afterLabel = steps.replace(/^[^:]*[:\-\n]?/,'').trim();
    // split by lines that look like steps
    const parts = afterLabel.split(/\n|\r/).map(s=>s.trim()).filter(Boolean);
    for(const p of parts){
      // ignore small filler lines
      if(p.length < 2) continue;
      // remove leading numbers or bullets
      const clean = p.replace(/^\s*\d+[\).\-\s]*/,'').replace(/^[-•·]\s*/,'');
      stepsList.push(escapeHtml(clean));
    }
  }
  let stepsHtml = '';
  if(stepsList.length){
    stepsHtml = '<div class="recipe-section"><h3>👩‍🍳 خطوات التحضير</h3><ol class="steps">';
    for(const s of stepsList) stepsHtml += '<li>' + s + '</li>';
    stepsHtml += '</ol></div>';
  }

  // notes: anything after steps that contains كلمات like ملاحظات, تقديم, بدائل
  // find notes by simple regex
  const notesMatch = text.match(/ملاحظات[\s\S]*|تقديم[\s\S]*|بدائل[\s\S]*/i);
  if(notesMatch){
    notes = notesMatch[0];
  }

  let notesHtml = '';
  if(notes){
    notesHtml = '<div class="recipe-section"><h3>✨ ملاحظات</h3><div>' + escapeHtml(notes.trim()) + '</div></div>';
  }

  recipeBody.innerHTML = titleHtml + ingHtml + stepsHtml + notesHtml;
}

// escape html
function escapeHtml(s){ return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'); }

function renderError(err){
  resultCard.classList.remove('hidden');
  recipeBody.innerHTML = '<div style="color:#c0392b">❌ خطأ: ' + escapeHtml(String(err.message || err)) + '</div>';
}
