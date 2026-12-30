/* ZIP dialog. Only one in-memory archive is prepared at a time. */
(() => {
  'use strict';
  const api = window.PicExport;
  const dialog = document.getElementById('pack');
  const get = id => dialog.querySelector('#pack' + id);
  const heading = get('Heading'), info = get('Info'), choices = get('Choices');
  const progress = get('Progress'), status = get('Status'), actions = get('Actions');
  let current;

  function clear() {
    if (current) {
      current.controller.abort();
      current.archive = null;
      current = null;
    }
    choices.replaceChildren();
    actions.replaceChildren();
    choices.hidden = actions.hidden = progress.hidden = true;
    progress.value = 0;
  }

  function close() {
    clear();
    if (dialog.open) dialog.close();
  }
  dialog.querySelector('[data-close]').addEventListener('click', close);
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  dialog.addEventListener('close', () => { if (!dialog.open) clear(); });

  function size(n) {
    const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
    let index = 0;
    while (n >= 1024 && index < units.length - 1) { n /= 1024; ++index; }
    return Number(n.toFixed(1)) + ' ' + units[index];
  }

  function show(title, list, message) {
    heading.textContent = title;
    info.textContent = list.length.toLocaleString('zh-CN') + ' 张图片 · ' +
      size(list.reduce((sum, e) => sum + e.blob.size, 0));
    status.textContent = message;
    actions.replaceChildren();
    choices.replaceChildren();
    actions.hidden = choices.hidden = progress.hidden = true;
    progress.value = 0;
  }

  function button(text, fn, primary = true, parent = actions) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = text;
    btn.className = primary ? 'mainBtn' : 'secondary';
    btn.addEventListener('click', fn);
    parent.hidden = false;
    parent.appendChild(btn);
    if (primary) btn.focus({preventScroll: true});
  }

  function choose(job, entries, note = '') {
    const parts = api.plan(entries);
    if (parts.length === 1 || !api.direct) {
      prepare(job, parts, 0, false);
      return;
    }
    const disk = api.plan(entries, Infinity); // Split only at hard ZIP32 limits.
    show('选择保存方式', entries, note || '直接保存更省内存。分包下载后，每个 ZIP 都可以单独解压。');
    button(disk.length === 1 ? '直接保存 ZIP' : '直接保存 ' + disk.length + ' 包',
      () => prepare(job, disk, 0, true), true, choices);
    button('分包下载 · ' + parts.length + ' 包', () => prepare(job, parts, 0, false), false, choices);
  }

  async function prepare(job, groups, index, direct) {
    if (job !== current) return;
    job.archive = null;
    const entries = groups[index], n = groups.length, last = index === n - 1;
    const part = n > 1 ? ' · 第 ' + (index + 1) + '/' + n + ' 包' : '';
    const suffix = n === 1 ? '' : (direct ? '-file' : '-part') +
      String(index + 1).padStart(String(n).length, '0') + '-of-' + n;
    const name = job.prefix + suffix + '.zip';
    show('保存图片' + part, entries, direct ? '请选择保存位置。' : '正在打包…');
    progress.hidden = direct;
    button('取消', close, false);
    let previous = -1;
    try {
      // For direct saves this call must stay inside the button's user gesture.
      job.archive = await api.zip(entries, {
        direct, name, signal: job.controller.signal,
        onProgress(loaded, total) {
          if (job !== current) return;
          const percent = total ? Math.floor(loaded * 100 / total) : 0;
          if (percent === previous) return;
          previous = progress.value = percent;
          progress.hidden = false;
          status.textContent = (direct ? '正在保存 ' : '正在打包 ') + percent + '%';
        }
      });
    } catch (error) {
      if (job !== current) return;
      if (direct) {
        // Never ask to re-export earlier parts that were already committed.
        const remaining = groups.slice(index).flat();
        const msg = error.name === 'AbortError' ? '已取消选择保存位置。' : '无法直接保存，请重试或改用分包下载。';
        show('保存图片' + part, entries, msg);
        button('重试', () => prepare(job, groups, index, true));
        button('分包下载', () => prepare(job, api.plan(remaining), 0, false), false);
      } else {
        show('打包未完成' + part, entries, '请检查缓存文件是否可读，或减少所选图片后再试。');
        button('重试', () => prepare(job, groups, index, false));
        button('返回', close, false);
      }
      return;
    }
    if (job !== current) {
      job.archive = null;
      return;
    }
    function next() {
      if (last) button('完成', close);
      else button(direct ? '保存下一包' : '准备下一包', () => prepare(job, groups, index + 1, direct));
    }
    function download() {
      if (job !== current || !job.archive) return;
      try {
        api.save(job.archive, name);
      } catch {
        status.textContent = '无法启动下载，请检查浏览器的下载权限。';
        return;
      }
      show('已请求下载' + part, entries, '请在浏览器的下载列表中确认。');
      next();
      button('重新下载', download, false);
    }
    if (job.archive) {
      show('打包完成' + part, entries, '下载后解压即可查看图片。');
      button('下载 ZIP · ' + size(job.archive.size), download);
    } else {
      show('保存成功' + part, entries, last ? '所有图片已保存。' : '这一包已保存，请继续保存下一包。');
      next();
    }
  }

  window.packImages = entries => {
    clear();
    const d = new Date();
    const digits = (...values) => values.map(v => String(v).padStart(2, '0')).join('');
    current = {
      controller: new AbortController(),
      prefix: 'PicSalvage-' + digits(d.getFullYear(), d.getMonth() + 1, d.getDate()) +
        '-' + digits(d.getHours(), d.getMinutes(), d.getSeconds())
    };
    if (!dialog.open) dialog.showModal();
    try {
      choose(current, entries);
    } catch {
      show('无法打包', entries, '请检查图片文件名和大小，重新选择后再试。');
      button('返回', close);
    }
  };
})();
