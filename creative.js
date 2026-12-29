(() => {
  'use strict';

  const field = (key, label, value, type = 'text', extras = {}) => ({ key, label, type, value, ...extras });
  const number = (key, label, value, min, max) => field(key, label, String(value), 'number', { min, max });
  const select = (key, label, options) => field(key, label, options[0], 'select', { options });
  const size = s => Array.from(s).length;
  const clean = s => String(s ?? '').trim();
  const lines = s => clean(s).split(/\r\n?|\n/).map(clean).filter(Boolean);
  const fail = message => { throw new Error(message); };
  const required = (value, label, max = 200) => {
    const s = clean(value);
    if (!s) fail('请填写' + label + '。');
    if (size(s) > max) fail(label + '请控制在 ' + max + ' 个字符内。');
    return s;
  };
  function amount(value, label, min, max, integer = false) {
    const s = clean(value), n = Number(s);
    if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(s) || n < min || n > max || (integer && !Number.isInteger(n))) {
      fail(label + '应为 ' + min + ' 到 ' + max + ' 之间的' + (integer ? '整数。' : '数字。'));
    }
    return n;
  }
  const int = (v, label, low, high) => amount(v, label, low, high, true);
  const ratio = (a, b) => b === 0 ? null : a / b;
  const fmt = (x, digits = 2) => x == null ? '—' : x.toFixed(digits);
  const percent = x => x == null ? '—' : (x * 100).toFixed(2) + '%';
  const csvNum = (x, digits = 2) => x == null ? '' : +x.toFixed(digits);
  const pad = n => String(n).padStart(2, '0');
  const question = s => s.replace(/[?？。!！]+$/u, '') + '？';
  const splitTerms = s => [...new Set(clean(s).split(/[\n、，,；;]+/).map(clean).filter(Boolean))];

  function columns(raw, label, count, maxRows) {
    const items = lines(required(raw, label, 10000));
    if (items.length > maxRows) fail(label + '最多支持 ' + maxRows + ' 行。');
    return items.map((row, i) => {
      const parts = row.split(/[|｜\t]/).map(clean);
      if (parts.length !== count || parts.some(x => !x)) fail(label + '第 ' + (i + 1) + ' 行请用 | 分隔 ' + count + ' 项，不能留空。');
      if (parts.some(x => size(x) > 120)) fail(label + '每一项最多 120 个字符。');
      return parts;
    });
  }

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const nextDate = [tomorrow.getFullYear(), pad(tomorrow.getMonth() + 1), pad(tomorrow.getDate())].join('-');
  registerTool({
    id: 'topic-calendar', category: 'create', title: '选题日历',
    desc: '把读者问题和现有素材排成发布计划，轮换问答、实拍和清单。',
    fields: [
      field('audience', '目标读者', '第一次在出租屋阳台种菜的人'),
      field('topics', '每行填写主题 | 读者问题 | 手头素材',
        '花盆选择 | 陶盆与塑料盆怎么选 | 两只同口径的空盆、秤和接水盘\n阳台日照 | 哪个角落晒得到太阳 | 早、中、晚同一机位的照片\n浇水 | 怎么判断盆土该不该浇水 | 一盆湿土、一盆干土和竹签', 'textarea'),
      field('start', '起始日期（YYYY-MM-DD）', nextDate),
      number('interval', '两次发布至少间隔几天', 2, 1, 30),
      select('days', '可发布的日期', ['每天都可', '仅周一至周五', '仅周末']),
      number('rounds', '每个主题做几期', 2, 1, 3)
    ],
    run(v) {
      const audience = required(v.audience, '目标读者');
      const topics = columns(v.topics, '选题', 3, 30);
      if (new Set(topics.map(x => x[0])).size !== topics.length) fail('主题有重复，请合并素材或把主题名写得更具体。');
      const dateString = clean(v.start);
      const day = new Date(dateString + 'T00:00:00Z');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString) || !Number.isFinite(day.getTime()) ||
          day.toISOString().slice(0, 10) !== dateString || day.getUTCFullYear() < 1900 || day.getUTCFullYear() > 9900) {
        fail('请填写有效的起始日期，例如 2027-03-01。');
      }
      const interval = int(v.interval, '发布间隔', 1, 30), rounds = int(v.rounds, '期数', 1, 3);
      if (!['每天都可', '仅周一至周五', '仅周末'].includes(v.days)) fail('请选择可发布的日期。');
      const permitted = () => v.days === '每天都可' || ([0, 6].includes(day.getUTCDay()) === (v.days === '仅周末'));
      const rows = [], output = [];
      for (let round = 0; round < rounds; round++) {
        topics.forEach(([topic, q, material], i) => {
          while (!permitted()) day.setUTCDate(day.getUTCDate() + 1);
          const date = day.toISOString().slice(0, 10), week = '周' + '日一二三四五六'[day.getUTCDay()];
          const ask = question(q);
          const [kind, title, brief, action] = [
            ['问答图文', ask, '先复述读者的场景，再从素材中圈出判断依据。结尾写清这个答案适用于什么条件。', '请读者补充自己遇到的限制。'],
            ['实拍记录', topic + '实拍笔记｜' + ask, '全景交代环境，近景给出可辨认的细节，再用同一角度拍下对照。字幕标出观察时间与条件。', '邀请读者按同样的方法记录一次。'],
            ['操作清单', topic + '检查表｜' + ask, '把素材整理成三栏，分别写准备事项、要观察的信号和下一步操作。标出仍待核实的部分。', '把可保存的检查表放在最后一页。']
          ][(i + round) % 3];
          rows.push([date, week, audience, topic, kind, title, material, brief, action]);
          output.push(date + ' ' + week + ' · ' + kind + '\n' + title + '\n素材用' + material + '。\n' + brief + action);
          day.setUTCDate(day.getUTCDate() + interval);
        });
      }
      return {
        text: '为' + audience + '安排了 ' + rows.length + ' 期内容，覆盖 ' + topics.length + ' 个主题。\n\n' + output.join('\n\n'),
        csv: [['日期', '星期', '读者', '主题', '形式', '标题', '素材', '制作要点', '收尾'], ...rows]
      };
    }
  });

  // Keep an exact source excerpt and location for every sentence.
  function sentences(source) {
    const result = [];
    source.split(/\r\n?|\n/).forEach((row, i) => {
      let start = 0;
      for (let j = 0; j < row.length; j++) {
        const c = row[j];
        if (!/[。！？!?…]/.test(c) && !(c === '.' && (!row[j + 1] || /[\s”’"')）]/.test(row[j + 1])))) continue;
        while (j + 1 < row.length && /[。！？!?….”’"'」』）】)]/.test(row[j + 1])) j++;
        const s = row.slice(start, j + 1).trim();
        if (s) result.push({ s, line: i + 1 });
        start = j + 1;
      }
      const s = row.slice(start).trim();
      if (s) result.push({ s, line: i + 1 });
    });
    return result;
  }
  const stop = new Set(('一个 一种 可以 这个 这些 他们 我们 我先 如果 自己 没有 以及 已经 需要 还是 第二 第三 再把 然后 因为 所以 什么 但是 一下 一起 第一 之后 不要 进行 用来 一次 今天 这样 最后 的是 不是 the and for are you our with this from that into your was not have').split(' '));
  function tokenize(s, segmenter) {
    const lower = s.toLowerCase();
    if (segmenter) {
      const result = [];
      for (const { segment, isWordLike } of segmenter.segment(lower)) {
        if (isWordLike && segment.length > 1 && !stop.has(segment)) result.push(segment);
      }
      return result;
    }
    const result = [];
    for (const block of lower.match(/[\u3400-\u9fff]+|[a-z0-9]+/g) || []) {
      if (/^[a-z0-9]/.test(block)) result.push(block);
      else for (let i = 1; i < block.length; i++) result.push(block.slice(i - 1, i + 1));
    }
    return result.filter(x => x.length > 1 && !stop.has(x));
  }
  const article = '刚搬家时，我先买了六个大花盆，却没量阳台的宽度。两只花盆放到窗边，推拉门就打不开了。\n搬进第二套房，我先用纸板剪出花盆底部的轮廓，在阳台上排了一遍。接水盘比盆底更宽，所以我又给接水盘留出了位置。\n选好位置后，我用一天记录阳台日照。早上八点、中午十二点和下午四点，我站在同一个位置拍照。三张照片里，只有靠栏杆的位置每次都有直射光。这个结果只代表当天三个时点，不能直接换算成整天的日照时长。\n后来我把花盆尺寸、接水盘外径和日照照片存进同一份笔记。下次再添花盆，我就能先在纸上排好位置。';
  registerTool({
    id: 'source-digest', category: 'create', title: '长文摘编',
    desc: '按关键词和句子覆盖度提取原句，给出行号，方便回查原文。',
    fields: [
      field('source', '原文', article, 'textarea'),
      field('focus', '优先关注的词（用逗号分隔，可留空）', '日照，花盆，接水盘'),
      number('count', '最多摘录几句', 4, 1, 12)
    ],
    run(v) {
      const raw = String(v.source ?? '');
      required(raw, '原文', 40000);
      if (raw.length > 80000) fail('原文过长，请分段处理。');
      const count = int(v.count, '摘录句数', 1, 12), focus = splitTerms(v.focus);
      if (focus.length > 20 || focus.some(t => size(t) > 40)) fail('最多填写 20 个关注词，每个不超过 40 字。');
      const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('zh', { granularity: 'word' }) : null;
      const seen = new Set(), frequency = new Map();
      const docs = sentences(raw).filter(({s}) => {
        const id = s.toLowerCase().replace(/[\s\p{P}]+/gu, '');
        if (!id || seen.has(id)) return false;
        seen.add(id);
        return true;
      }).map(({s,line}, index) => {
        const terms = new Set(tokenize(s, seg));
        for (const word of terms) frequency.set(word, (frequency.get(word) || 0) + 1);
        const lower = s.toLowerCase(), hits = focus.filter(w => lower.includes(w.toLowerCase()));
        return { s, line, index, terms, hits, length: size(s), overlap: 0 };
      });
      if (!docs.length) fail('原文中没有可以摘录的句子。');
      if (docs.length > 2500) fail('原文句子较多，请分成每次不超过 2500 句的片段。');
      for (const d of docs) {
        let weight = 0;
        for (const term of d.terms) weight += Math.log(frequency.get(term));
        d.relevance = weight / Math.sqrt(1 + d.terms.size) + 0.3 / (1 + d.index);
        d.relevance *= Math.min(1, d.length / 10, 150 / d.length);
      }
      const scale = Math.max(1, ...docs.map(d => d.relevance)), chosen = [], covered = new Set();
      const candidates = new Set(docs);
      // Greedy marginal relevance: favor new focus terms and penalize redundant wording.
      while (chosen.length < count && candidates.size) {
        let best = null, max = -Infinity;
        for (const d of candidates) {
          const fresh = d.hits.filter(h => !covered.has(h)).length;
          const score = d.relevance / scale + 1.2 * fresh + 0.4 * d.hits.length - 0.9 * d.overlap;
          if (score > max) { best = d; max = score; }
        }
        candidates.delete(best);
        chosen.push(best);
        best.hits.forEach(h => covered.add(h));
        for (const d of candidates) {
          let common = 0;
          for (const key of d.terms) if (best.terms.has(key)) common++;
          d.overlap = Math.max(d.overlap, common / Math.sqrt((d.terms.size || 1) * (best.terms.size || 1)));
        }
      }
      chosen.sort((a, b) => a.index - b.index);
      const keywords = [...frequency].filter(([k, n]) => n > 1 && k.length <= 18).sort((a,b) => b[1] - a[1]).slice(0, 8);
      const absent = focus.filter(h => !docs.some(d => d.hits.includes(h)));
      const used = chosen.reduce((n, d) => n + d.length, 0);
      const notes = ['摘录 ' + chosen.length + ' 句，共 ' + used + ' 字符，约占原文的 ' + Math.round(used * 100 / size(raw)) + '%。'];
      if (keywords.length) notes.push('反复提及的词（按句计）  ' + keywords.map(([word,n]) => word + ' × ' + n).join('、'));
      if (covered.size) notes.push('摘录已覆盖  ' + [...covered].join('、'));
      if (absent.length) notes.push('原文未匹配  ' + absent.join('、'));
      return {
        text: notes.join('\n') + '\n\n' + chosen.map(d => '第 ' + d.line + ' 行  ' + d.s).join('\n\n'),
        csv: [['原文行号', '原句', '命中关注词'], ...chosen.map(d => [d.line, d.s, d.hits.join('、')])],
        json: { excerpts: chosen.map(d => ({line:d.line,text:d.s,matches:d.hits})), keywords, absent }
      };
    }
  });

  registerTool({
    id: 'draft-review', category: 'create', title: '文稿校对',
    desc: '定位长句、重复内容、标点和自定义提醒词，估算朗读时长。',
    fields: [
      field('draft', '待检查文稿', '阳台种菜，先量尺寸！！\n我把六个花盆搬上阳台才发现，外径比盆底宽的接水盘刚好卡住了推拉门，结果只好把花盆搬下来重新排了一遍。\n用硬纸板按接水盘外径剪个圆，先在地面试摆。\n用硬纸板按接水盘外径剪个圆，先在地面试摆。\n照这个方法做，绝对不会出错。', 'textarea'),
      field('watch', '提醒词（用逗号分隔，可留空）', '绝对，最好，史上，保证，百分之百'),
      number('limit', '长句阈值（字符，含标点）', 38, 8, 500),
      number('speed', '每分钟朗读字词数', 240, 40, 800)
    ],
    run(v) {
      const raw = String(v.draft ?? '');
      required(raw, '待检查文稿', 40000);
      if (raw.length > 80000) fail('文稿过长，请分段检查。');
      const words = splitTerms(v.watch), limit = int(v.limit, '长句阈值', 8, 500), speed = int(v.speed, '语速', 40, 800);
      if (words.length > 60 || words.some(t => size(t) > 80)) fail('提醒词最多 60 个，每个不超过 80 字。');
      const sent = sentences(raw), first = new Map(), issues = [], stack = [];
      const pairs = { '“':'”', '‘':'’', '「':'」', '『':'』', '（':'）', '(':')', '《':'》', '【':'】', '[':']' };
      const closes = new Set(Object.values(pairs));
      let total = 0;
      function add(line, type, snippet, suggestion) {
        total++;
        if (issues.length < 200) issues.push([line, type, size(snippet) > 54 ? Array.from(snippet).slice(0, 53).join('') + '…' : snippet, suggestion]);
      }
      for (const {s, line} of sent) {
        const norm = s.toLowerCase().replace(/[\p{P}\s]+/gu, '');
        if (size(norm) >= 6) {
          if (first.has(norm)) add(line, '重复句', s, '与第 ' + first.get(norm) + ' 行重复，请确认是否需要保留。');
          else first.set(norm, line);
        }
        if (size(s) > limit) {
          const points = [...s.matchAll(/[，、：；,;:]/gu)].map(m => m.index);
          const best = points.sort((a,b) => Math.abs(a - s.length / 2) - Math.abs(b - s.length / 2))[0];
          const advice = best > 0 ? '可考虑在“' + Array.from(s.slice(0, best)).slice(-8).join('') + '”之后断句。' : '建议把原因和结果分开写。';
          add(line, '长句 · ' + size(s) + ' 字符', s, advice);
        }
        for (const m of s.matchAll(/([！？。；，、!?])\1+/gu)) add(line, '连续标点', m[0], '检查语气是否需要强调，普通陈述可只保留一个标点。');
      }
      raw.split(/\r\n?|\n/).forEach((row, i) => {
        const lower = row.toLowerCase();
        for (const word of words) if (lower.includes(word.toLowerCase())) add(i + 1, '提醒词', word, '确认是否有依据，或改成带条件的具体表述。');
        for (const c of row) {
          if (pairs[c]) stack.push([c, i + 1]);
          if (closes.has(c)) {
            if (stack.length && pairs[stack[stack.length - 1][0]] === c) stack.pop();
            else add(i + 1, '配对标点', c, '未找到对应的左侧符号，请检查嵌套顺序。');
          }
        }
      });
      stack.forEach(([c, line]) => add(line, '配对标点', c, '请检查是否缺少 ' + pairs[c]));
      issues.sort((a,b) => a[0] - b[0]);
      const units = (raw.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{Script=Latin}\p{N}]+(?:['’-][\p{Script=Latin}\p{N}]+)*|[\p{L}]/gu) || []).length;
      const seconds = Math.ceil(units * 60 / speed);
      const overview = units + ' 个字词 · ' + sent.length + ' 句 · 预计朗读 ' + Math.floor(seconds/60) + ' 分 ' + seconds%60 + ' 秒\n按汉字、英文单词与连续数字计数，未加停顿。';
      const message = total ? '找到 ' + total + ' 处可复核项' + (total > issues.length ? '，展示前 200 处' : '') + '。' : '在当前规则下未发现可复核项。';
      return {
        text: overview + '\n' + message + '\n\n' + issues.map(([line, type, s, advice]) => '第 ' + line + ' 行 · ' + type + '\n' + s + '\n' + advice).join('\n\n'),
        csv: [['行号', '类型', '原文片段', '建议'], ...issues],
        json: { units, seconds, issueCount: total, issues:issues.map(([line,type,snippet,advice])=>({line,type,snippet,advice})) }
      };
    }
  });

  const punctuate = s => /[。！？?!…]$/.test(s) ? s : s + '。';
  registerTool({
    id: 'ad-variants', category: 'ads', title: '广告文案组合',
    desc: '从痛点和产品事实生成成对标题，保持正文一致，分别配置追踪链接。',
    fields: [
      field('product', '产品名', '窗边小菜园套装'),
      field('pairs', '每行填写用户问题 | 对应的产品事实',
        '阳台窄，花盆放得下吗 | 随盒附有与接水盘等大的试摆纸样\n出门时总忘了浇水怎么办 | 盒内附有可擦写的浇水记录卡', 'textarea'),
      field('detail', '共用正文（补充规格或服务）', '一套含花盆、接水盘和种植指南，可选两种尺寸'),
      field('action', '行动按钮', '查看尺寸和清单'),
      number('maxTitle', '标题字符上限', 24, 5, 200),
      field('link', '落地页（可留空）', 'https://example.com/garden?color=green'),
      field('source', '投放来源 / utm_source', 'feed'),
      field('campaign', '活动名 / utm_campaign', 'balcony_trial')
    ],
    run(v) {
      const product = required(v.product, '产品名', 70);
      const pairs = columns(v.pairs, '文案素材', 2, 12);
      const detail = required(v.detail, '共用正文', 300);
      const action = required(v.action, '行动按钮', 60);
      const limit = int(v.maxTitle, '标题字符上限', 5, 200);
      let landing;
      if (clean(v.link)) {
        const url = required(v.link, '落地页地址', 1800);
        if (!/^https?:\/\//i.test(url)) fail('落地页请使用以 https:// 或 http:// 开头的网址，或留空。');
        try { landing = new URL(url); } catch { fail('请检查落地页网址。'); }
        if (!['https:', 'http:'].includes(landing.protocol) || landing.username || landing.password) fail('请使用不含登录信息的普通网页地址。');
        landing.searchParams.set('utm_source', required(v.source, '投放来源', 80));
        landing.searchParams.set('utm_medium', 'paid');
        landing.searchParams.set('utm_campaign', required(v.campaign, '活动名', 80));
      }
      const rows = [], notes = [];
      let tooLong = 0;
      pairs.forEach(([need, fact], index) => {
        const id = pad(index + 1);
        const body = product + '｜' + punctuate(detail);
        const titles = [question(need), fact.replace(/[。！？?!]+$/u,'')];
        if (titles.some(t => !/[\p{L}\p{N}]/u.test(t))) fail('第 ' + id + ' 组用户问题和产品事实都需要包含实际文字或数字。');
        const cards = titles.map((title, i) => {
          const variant = id + (i ? 'B' : 'A');
          const style = i ? '产品事实' : '用户问题';
          const chars = size(title), status = chars > limit ? '超出 ' + (chars - limit) + ' 字符' : '符合上限';
          if (chars > limit) tooLong++;
          if (landing) landing.searchParams.set('utm_content', variant);
          const destination = landing ? landing.href : '';
          rows.push([variant, style, title, chars, status, body, action, destination]);
          return variant + ' · ' + style + '（' + chars + ' 字符' + (chars > limit ? '，' + status : '') + '）\n' + title + (destination ? '\n' + destination : '');
        });
        notes.push(['第 ' + id + ' 组', '共用正文  ' + body, '共用按钮  ' + action, ...cards].join('\n'));
      });
      return {
        text: '共 ' + pairs.length + ' 组、' + rows.length + ' 条广告，' + (tooLong ? tooLong + ' 个标题需要缩短。' : '标题均在上限内。') +
          '\n同组仅比较标题，投放时保持受众、版位、时间和图片一致。' + (landing ? '链接用 utm_content 区分版本。' : '') +
          '\n发布前请核对产品事实和平台计数方式。\n\n' + notes.join('\n\n'),
        csv: [['版本', '角度', '标题', '字符数', '长度检查', '正文', '按钮', '落地页'], ...rows]
      };
    }
  });

  function campaignRows(raw) {
    const input = lines(required(raw, '投放数据', 30000));
    if (input.length > 101) fail('投放数据请控制在 100 行以内。');
    const channels = [], known = new Set();
    for (const [i, line] of input.entries()) {
      const fields = line.split(/[\t|｜,，]/).map(clean);
      const prefix = '数据第 ' + (i + 1) + ' 行';
      if (i === 0 && /^(渠道|计划|名称|渠道名|广告组|channel|name)$/i.test(fields[0]) && /^(消耗|花费|支出|cost|spend)$/i.test(fields[1])) continue;
      if (fields.length !== 6 || !fields[0]) fail(prefix + '应按渠道、花费、展示、点击、订单、销售额依次填写 6 项。请去掉数字中的千位分隔符。');
      const label = fields[0];
      if (known.has(label)) fail(prefix + '的渠道重复，请先汇总或指定不同名称。');
      known.add(label);
      const cost = amount(fields[1], prefix + '花费', 0, 1e10);
      const views = int(fields[2], prefix + '展示', 0, 1e12);
      const clicks = int(fields[3], prefix + '点击', 0, 1e12);
      const orders = int(fields[4], prefix + '订单', 0, 1e12);
      const revenue = amount(fields[5], prefix + '销售额', 0, 1e10);
      if (clicks > views || orders > clicks) fail(prefix + '需满足展示 ≥ 点击 ≥ 订单，本工具按单次点击至多一单统计。');
      if (orders === 0 && revenue > 0) fail(prefix + '销售额大于零，但订单数为零，请检查归因口径。');
      channels.push({label, cost, views, clicks, orders, revenue});
    }
    if (!channels.length || channels.length > 100) fail('请粘贴 1 至 100 行有效数据。');
    return channels;
  }
  registerTool({
    id: 'campaign-audit', category: 'ads', title: '投放数据诊断',
    desc: '粘贴渠道数据，比较点击率、转化成本和扣除广告费后的毛利。',
    fields: [
      field('data', '每行填写渠道 | 花费 | 展示 | 点击 | 订单 | 销售额（可从表格粘贴）',
        '搜索广告 | 1200 | 62000 | 1860 | 81 | 4860\n信息流 | 1580 | 150000 | 1800 | 49 | 2940\n内容合作 | 860 | 52000 | 1144 | 42 | 2520', 'textarea'),
      number('margin', '投放前毛利率（%）', 45, 0, 100)
    ],
    run(v) {
      const data = campaignRows(v.data), margin = amount(v.margin, '投放前毛利率', 0, 100) / 100;
      const total = { label:'所有渠道', cost:0, views:0, clicks:0, orders:0, revenue:0 };
      data.forEach(d => { for (const k of ['cost','views','clicks','orders','revenue']) total[k] += d[k]; });
      function stats(d) {
        const ctr = ratio(d.clicks, d.views), cvr = ratio(d.orders, d.clicks);
        const cpa = ratio(d.cost, d.orders), roas = ratio(d.revenue, d.cost);
        const contribution = Math.round((d.revenue * margin - d.cost) * 100) / 100;
        return { ...d, ctr, cvr, cpa, roas, contribution };
      }
      const all = stats(total);
      const sorted = data.map(stats).sort((a,b) => b.contribution - a.contribution);
      function diagnose(d) {
        if (!d.views) return d.cost ? '有花费但无展示，核对数据日期与归因。' : '没有展示数据。';
        if (!d.clicks) return '尚无点击，检查链接和展示版位。';
        if (!d.orders) return '有点击但没有订单，检查落地页和订单回传。';
        const observations = [];
        if (d.ctr < all.ctr) observations.push('点击率低于整体，可对比同版位标题');
        if (d.cvr < all.cvr) observations.push('转化率低于整体，可检查页面与广告承诺是否一致');
        if (d.contribution < 0) observations.push('投放前毛利未覆盖广告费，差额为 ' + fmt(-d.contribution));
        if (!d.cost) observations.push('花费为零，无法计算 ROAS');
        if (!observations.length) observations.push('本期毛利已覆盖广告费，建议按时段复核表现是否稳定');
        return observations.join('。') + '。';
      }
      const describe = d => d.label + ' · 扣广告费后毛利 ' + fmt(d.contribution) +
        '\n点击率 ' + percent(d.ctr) + '  |  点击转化率 ' + percent(d.cvr) + '  |  每单成本 ' + fmt(d.cpa) + '  |  ROAS ' + fmt(d.roas);
      const row = d => [d.label, d.cost, d.views, d.clicks, d.orders, d.revenue, percent(d.ctr), percent(d.cvr), csvNum(d.cpa), csvNum(d.roas), d.contribution, d === all ? '' : diagnose(d)];
      const note = margin ? '按 ' + percent(margin) + ' 的投放前毛利率，毛利覆盖广告费所需的 ROAS 为 ' + fmt(1 / margin) + '。' : '当前毛利率为零，销售毛利无法覆盖正数广告费。';
      return {
        text: '合计花费 ' + fmt(all.cost) + '，带来 ' + all.orders + ' 单，销售额 ' + fmt(all.revenue) + '。\n' +
          describe(all) + '\n' + note + '\n\n' + sorted.map(d => describe(d) + '\n' + diagnose(d)).join('\n\n') +
          '\n\nROAS = 销售额 ÷ 花费。扣广告费后毛利 = 销售额 × 投放前毛利率 − 花费，尚未扣除其他期间费用。各渠道应采用同一币种、归因窗口和去重口径。“—”表示分母为零。',
        csv: [['渠道','花费','展示','点击','订单','销售额','点击率','点击转化率','每单成本','ROAS','扣广告费后毛利','复核建议'], row(all), ...sorted.map(row)],
        json: { margin, breakEvenRoas:ratio(1, margin), total:all, channels:sorted }
      };
    }
  });

  // Standard normal two-sided tail, using the polynomial approximation of erfc.
  function pValue(z) {
    const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
    const p = (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) * Math.exp(-x*x);
    return z === 0 ? 1 : Math.max(0, Math.min(1, p));
  }
  function wilson(p, n) {
    const z = 1.95996398454, width = 1 + z*z / n;
    const center = (p + z*z / (2*n)) / width;
    const radius = z * Math.sqrt(p*(1-p)/n + z*z/(4*n*n)) / width;
    return [Math.max(0, center - radius), Math.min(1, center + radius)];
  }
  const signedPoints = x => (x > 0 ? '+' : '') + fmt(x*100, 3) + ' 个百分点';
  registerTool({
    id: 'ab-test', category: 'ads', title: 'A/B 实验评估',
    desc: '比较两组独立访客的转化率，计算差值、置信区间和双侧检验结果。',
    fields: [
      field('event', '转化事件', '提交种植套装订单'),
      number('nA', 'A 组独立访客数', 4200, 1, 1000000000),
      number('xA', 'A 组转化人数', 168, 0, 1000000000),
      number('nB', 'B 组独立访客数', 4180, 1, 1000000000),
      number('xB', 'B 组转化人数', 222, 0, 1000000000)
    ],
    run(v) {
      const event = required(v.event, '转化事件', 80);
      const nA = int(v.nA, 'A 组访客数', 1, 1e9), nB = int(v.nB, 'B 组访客数', 1, 1e9);
      const xA = int(v.xA, 'A 组转化人数', 0, nA), xB = int(v.xB, 'B 组转化人数', 0, nB);
      const a = xA/nA, b = xB/nB, delta = b - a;
      const pooled = (xA + xB) / (nA + nB), se = Math.sqrt(pooled*(1-pooled)*(1/nA + 1/nB));
      const eligible = Math.min(xA, xB, nA-xA, nB-xB, nA*pooled, nB*pooled, nA*(1-pooled), nB*(1-pooled)) >= 10;
      const z = eligible && se > 0 ? delta / se : null;
      const p = z == null ? null : pValue(z);
      const [aLow,aHigh] = wilson(a,nA), [bLow,bHigh] = wilson(b,nB);
      const low = delta - Math.hypot(b - bLow, aHigh - a);
      const high = delta + Math.hypot(bHigh - b, a - aLow);
      const direction = b > a ? 'B' : 'A';
      const lift = ratio(delta, a);
      let conclusion;
      if (p == null) conclusion = '有分组的转化或未转化人数过少（观察数或期望数小于 10），不报告正态近似检验。小样本可另用 Fisher 精确检验。';
      else if (p < 0.05 && (low > 0 || high < 0)) conclusion = direction + ' 组转化率较高，在 5% 水平下差异显著。请结合每次转化价值和成本评估实际意义。';
      else if (p < 0.05 || low > 0 || high < 0) conclusion = '两种近似方法在临界值附近给出不同判断，建议复核后再决定是否上线。';
      else conclusion = '在 5% 水平下，尚无充分证据说明两组有差异。仍可能存在置信区间内的提升或下降。';
      const pText = p == null ? '未计算' : p < 0.0001 ? '< 0.0001' : '= ' + fmt(p, 5);
      return {
        text: event + '\n' + conclusion + '\n\n' +
          'A 组  ' + xA + ' / ' + nA + ' 人，转化率 ' + percent(a) + '\nB 组  ' + xB + ' / ' + nB + ' 人，转化率 ' + percent(b) +
          '\n\n绝对差值（B − A）  ' + signedPoints(delta) + '\n相对变化  ' + (lift == null ? 'A 组转化率为零，无法计算' : (lift > 0 ? '+' : '') + percent(lift)) +
          '\n差值的 95% 置信区间  ' + signedPoints(low) + ' 至 ' + signedPoints(high) + '\n双侧检验 p 值 ' + pText +
          '\n\n适用于随机分组、访客互不重叠、每人至多计一次转化且预先约定结束时间的单次实验。反复查看结果并提前停止会影响显著性判断。检验采用合并方差的双样本比例 z 检验，区间采用 Newcombe–Wilson 法。',
        csv: [['事件','A组访客','A组转化','A组转化率','B组访客','B组转化','B组转化率','差值（百分点）','相对变化','区间下限（百分点）','区间上限（百分点）','双侧 p 值','结论'],
          [event,nA,xA,percent(a),nB,xB,percent(b),csvNum(delta*100,5),percent(lift),csvNum(low*100,5),csvNum(high*100,5),p ?? '',conclusion]],
        json: { event, A:{n:nA,converted:xA,rate:a}, B:{n:nB,converted:xB,rate:b}, difference:delta, relativeChange:lift, confidenceInterval95:[low,high], z, p, conclusion }
      };
    }
  });
})();
