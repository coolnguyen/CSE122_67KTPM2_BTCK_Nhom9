/**
 * ============================================================================
 * MENUMIND - MODULE TRUNG TÂM PHẢN HỒI & AI-3 FEEDBACK THEME EXTRACTOR (S14)
 * Nguyễn Hoàng Hải (SV3 - Leader)
 * ============================================================================
 */

const DEFAULT_FEEDBACK = [
  { id: 'f01', table: 'A02', rating: 5, text: 'Cá hồi áp chảo rất tươi và ngon, nhân viên phục vụ tận tình chu đáo.', theme: 'Hương vị món', status: 'new' },
  { id: 'f02', table: 'C01', rating: 3, text: 'Món ăn ngon vừa miệng nhưng khung giờ tối chờ món chính hơi lâu (khoảng 25 phút).', theme: 'Thời gian chờ', status: 'new' },
  { id: 'f03', table: 'B02', rating: 5, text: 'Không gian sân vườn thoáng đãng, các món chay phong phú và thanh đạm.', theme: 'Không gian', status: 'replied', reply: 'MenuMind xin chân thành cảm ơn quý khách! Rất vui vì quý khách đã có trải nghiệm thư thái tại sân vườn nhà hàng.', repliedAt: '2026-10-26T20:15:00Z' },
  { id: 'f04', table: 'A06', rating: 4, text: 'Mì xào hải sản đậm đà, tôm tươi nhưng hơi cay so với khẩu vị trẻ nhỏ.', theme: 'Khẩu vị', status: 'new' },
  { id: 'f05', table: 'B04', rating: 2, text: 'Bàn ngoài vườn phải nhắc nhân viên 2 lần mới có thêm nước lọc và khăn lạnh.', theme: 'Thái độ phục vụ', status: 'new' },
  { id: 'f06', table: 'A01', rating: 5, text: 'Salad vườn rất giòn và sốt chanh mật ong đặc biệt, chắc chắn sẽ quay lại!', theme: 'Hương vị món', status: 'replied', reply: 'MenuMind cảm ơn quý khách rất nhiều! Hẹn gặp lại quý khách trong những bữa ăn sắp tới nhé!', repliedAt: '2026-10-26T21:00:00Z' },
  { id: 'f07', table: 'B03', rating: 3, text: 'Giờ cao điểm phục vụ lên món hơi chậm, mong quán cải thiện tốc độ ra món.', theme: 'Thời gian chờ', status: 'new' }
];

const FB_FILTER_KEY = 'menumind:fbFilters';
let fbFiltersRestored = false;
let themeAiTimer = null;

function loadFbFilters() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(FB_FILTER_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      return {
        tab: ['all', 'unreplied', 'low', 'replied'].includes(raw.tab) ? raw.tab : 'all',
        query: String(raw.query || ''),
        theme: String(raw.theme || 'all')
      };
    }
  } catch {}
  return { tab: 'all', query: '', theme: 'all' };
}

function saveFbFilters(state) {
  try {
    sessionStorage.setItem(FB_FILTER_KEY, JSON.stringify(state));
  } catch {}
}

let fbFilterState = loadFbFilters();

function getFeedbackList() {
  const feedback = getStore('feedback', null);
  const seeded = localStorage.getItem('menumind:seeded') === '1';
  if (Array.isArray(feedback) && (feedback.length > 0 || seeded)) {
    return feedback;
  }
  const initial = (Array.isArray(appData.feedback) && appData.feedback.length > 0) ? appData.feedback : DEFAULT_FEEDBACK;
  setStore('feedback', initial, true);
  if (appData) appData.feedback = initial;
  return initial;
}

function sortFeedbackUrgentFirst(list) {
  return [...list].sort((a, b) => {
    const aReplied = a.status === 'replied' || Boolean(a.reply);
    const bReplied = b.status === 'replied' || Boolean(b.reply);
    const aUrgent = !aReplied && Number(a.rating || 5) <= 3;
    const bUrgent = !bReplied && Number(b.rating || 5) <= 3;
    if (aUrgent !== bUrgent) return Number(bUrgent) - Number(aUrgent);
    if (aReplied !== bReplied) return Number(aReplied) - Number(bReplied);
    if (!aReplied && Number(a.rating || 5) !== Number(b.rating || 5)) {
      return Number(a.rating || 5) - Number(b.rating || 5);
    }
    return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
  });
}

function syncFeedbackFilterControls(feedback) {
  if (!fbFiltersRestored) {
    fbFiltersRestored = true;
    const searchEl = document.querySelector('#feedback-search');
    if (searchEl) searchEl.value = fbFilterState.query;
  }

  const themeSelect = document.querySelector('#feedback-theme-filter');
  if (themeSelect) {
    const themes = [...new Set(feedback.map(f => f.theme || 'Chưa phân loại'))];
    if (fbFilterState.theme !== 'all' && !themes.includes(fbFilterState.theme)) {
      fbFilterState.theme = 'all';
      saveFbFilters(fbFilterState);
    }
    themeSelect.innerHTML = `<option value="all">Tất cả chủ đề (${themes.length})</option>` +
      themes.map(t => `<option value="${escapeHtml(t)}" ${fbFilterState.theme === t ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('');
  }

  const unrepliedCount = feedback.filter(f => f.status !== 'replied' && !f.reply).length;
  const lowCount = feedback.filter(f => Number(f.rating || 5) <= 3).length;
  const repliedCount = feedback.filter(f => f.status === 'replied' || Boolean(f.reply)).length;

  const labels = {
    all: `Tất cả (${feedback.length})`,
    unreplied: `Chưa trả lời (${unrepliedCount})`,
    low: `≤ 3 sao (${lowCount})`,
    replied: `Đã phản hồi (${repliedCount})`
  };

  document.querySelectorAll('[data-fb-tab]').forEach(btn => {
    const tab = btn.dataset.fbTab;
    const isActive = fbFilterState.tab === tab;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    if (labels[tab]) btn.textContent = labels[tab];
  });
}

function feedbackPage() {
  const feedback = getFeedbackList();
  const ratings = feedback.map(item => Number(item.rating)).filter(value => value >= 1 && value <= 5);
  const average = ratings.length ? (ratings.reduce((sum, value) => sum + value, 0) / ratings.length).toFixed(1).replace('.', ',') : '—';
  const positive = ratings.length ? Math.round(ratings.filter(value => value >= 4).length * 100 / ratings.length) : 0;
  const needsImprovement = ratings.length ? 100 - positive : 0;

  syncFeedbackFilterControls(feedback);

  const filtered = sortFeedbackUrgentFirst(feedback).filter(item => {
    const hasReplied = item.status === 'replied' || Boolean(item.reply);
    if (fbFilterState.tab === 'unreplied' && hasReplied) return false;
    if (fbFilterState.tab === 'replied' && !hasReplied) return false;
    if (fbFilterState.tab === 'low' && Number(item.rating || 5) > 3) return false;
    if (fbFilterState.theme !== 'all' && (item.theme || 'Chưa phân loại') !== fbFilterState.theme) return false;
    const searchable = `Bàn ${item.table || ''} ${item.text || ''} ${item.theme || ''} ${item.reply || ''}`;
    return typeof matchesSearchText === 'function'
      ? matchesSearchText(searchable, fbFilterState.query)
      : (!fbFilterState.query || searchable.toLowerCase().includes(fbFilterState.query.toLowerCase()));
  });

  const items = filtered.length
    ? filtered.map(item => {
      const rating = Math.max(1, Math.min(5, Number(item.rating) || 1));
      const hasReplied = item.status === 'replied' || Boolean(item.reply);
      const isUrgent = !hasReplied && rating <= 3;
      const replyContent = item.reply || (hasReplied ? 'MenuMind xin chân thành cảm ơn quý khách đã gửi nhận xét đánh giá cho nhà hàng!' : '');

      const replyHtml = hasReplied ? `
        <div class="feedback-reply">
          <div class="reply-header">
            <strong>💬 Phản hồi của Quản lý:</strong>
            <span class="reply-time">${item.repliedAt ? new Date(item.repliedAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : 'Đã gửi'}</span>
          </div>
          <p class="reply-body">${escapeHtml(replyContent)}</p>
        </div>
      ` : '';

      return `
        <article class="feedback-item ${isUrgent ? 'urgent' : ''}">
          <header>
            <div>
              <strong>Bàn ${escapeHtml(item.table || '—')}${isUrgent ? ' <em class="urgent-pill">Ưu tiên xử lý</em>' : ''}</strong>
              <span aria-label="${rating} trên 5 sao">${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}</span>
            </div>
            ${badge(item.status || 'new')}
          </header>
          <blockquote>“${escapeHtml(item.text || '')}”</blockquote>
          ${replyHtml}
          <footer>
            <span class="tag">${escapeHtml(item.theme || 'Chưa phân loại')}</span>
            <button type="button" class="button small ${hasReplied ? 'quiet' : 'primary'}" data-reply-feedback="${escapeHtml(item.id)}">
              ${hasReplied ? '✏️ Xem & Sửa phản hồi' : '💬 Phản hồi khách'}
            </button>
          </footer>
        </article>
      `;
    }).join('')
    : `<div class="feedback-empty-box">
         ${emptyState('Không có phản hồi nào khớp bộ lọc', 'Thử chuyển tab ưu tiên hoặc xóa từ khóa tìm kiếm để xem toàn bộ nhận xét.')}
         ${(fbFilterState.tab !== 'all' || fbFilterState.query || fbFilterState.theme !== 'all')
           ? '<button type="button" class="button quiet small" id="btn-reset-fb-filters">Xem tất cả phản hồi</button>'
           : ''}
       </div>`;

  const avgRating = document.querySelector('#avg-rating');
  const avgStars = document.querySelector('#avg-stars');
  const countEl = document.querySelector('#feedback-count');
  const posPct = document.querySelector('#positive-percent');
  const posBar = document.querySelector('#positive-bar');
  const negPct = document.querySelector('#negative-percent');
  const negBar = document.querySelector('#negative-bar');
  const listEl = document.querySelector('#feedback-list');

  if (avgRating) avgRating.textContent = average;
  if (avgStars) avgStars.textContent = ratings.length ? '★'.repeat(Math.round(Number(average.replace(',', '.')))) : '☆☆☆☆☆';
  if (countEl) countEl.textContent = `${feedback.length} phản hồi`;
  if (posPct) posPct.textContent = `${positive}%`;
  if (posBar) posBar.style.width = `${positive}%`;
  if (negPct) negPct.textContent = `${needsImprovement}%`;
  if (negBar) negBar.style.width = `${needsImprovement}%`;
  if (listEl) listEl.innerHTML = items;
  renderSavedInsightsLog();
}

function renderSavedInsightsLog() {
  const container = document.querySelector('#saved-insights-log');
  if (!container) return;
  const log = getStore('aiDecisionsLog', []);
  if (!Array.isArray(log) || !log.length) {
    container.innerHTML = '';
    return;
  }
  container.innerHTML = `
    <h3>Insight đã lưu gần đây (${log.length})</h3>
    ${log.slice(0, 5).map(entry => `
      <div class="saved-insight-item">
        <strong>${escapeHtml(entry.goal || 'Phân tích chủ đề')}</strong>
        <span>${escapeHtml(entry.proposal || '')}</span>
        <div class="saved-insight-foot">
          <small>${entry.savedAt ? new Date(entry.savedAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : ''}</small>
          <div class="saved-insight-actions">
            <button type="button" class="link-button" data-copy-insight="${escapeHtml(entry.id || '')}">Chép</button>
            <button type="button" class="link-button danger-text" data-delete-insight="${escapeHtml(entry.id || '')}">Xóa</button>
          </div>
        </div>
      </div>
    `).join('')}
  `;
}

function runThemeAI(form) {
  if (themeAiTimer) {
    clearTimeout(themeAiTimer);
    themeAiTimer = null;
  }

  const allFeedback = getFeedbackList();
  const fd = new FormData(form);
  const source = String(fd.get('source') || 'all');
  const goal = String(fd.get('goal') || '').trim();
  const el = document.querySelector('#theme-result');
  if (!el) return;

  const targetFeedback = source === 'low'
    ? allFeedback.filter(f => Number(f.rating) <= 3)
    : allFeedback;

  if (!targetFeedback.length) {
    el.innerHTML = `
      <div class="ai-warning">
        <strong>Chưa có dữ liệu phản hồi ở nhóm này</strong>
        <p>Hiện không có phản hồi nào thuộc bộ lọc đã chọn để AI tiến hành khai phá chủ đề.</p>
      </div>
    `;
    return;
  }

  if (goal.length < 10) {
    el.innerHTML = `
      <div class="ai-warning" role="alert">
        <strong>Mục tiêu phân tích cần cụ thể hơn (tối thiểu 10 ký tự)</strong>
        <p>Chọn nhanh một gợi ý dưới đây để AI phân tích ngay lập tức:</p>
        <div class="prompt-chips">
          <button type="button" data-prompt="Tìm vấn đề phục vụ giờ cao điểm">Vấn đề phục vụ</button>
          <button type="button" data-prompt="Tìm món ăn cần cải thiện hương vị">Món cần cải thiện</button>
          <button type="button" data-prompt="Đánh giá thái độ nhân viên sảnh">Thái độ nhân viên</button>
        </div>
      </div>
    `;
    return;
  }

  el.innerHTML = `
    <div class="ai-loading">
      <span></span>
      <p>AI đang khai phá và phân nhóm ${targetFeedback.length} phản hồi thực tế...</p>
    </div>
  `;

  themeAiTimer = setTimeout(() => {
    themeAiTimer = null;
    const counts = {};
    targetFeedback.forEach(item => {
      const t = item.theme || 'Dịch vụ chung';
      counts[t] = (counts[t] || 0) + 1;
    });
    const topThemes = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, count], idx) => ({
        rank: idx + 1,
        name,
        pct: Math.round((count / targetFeedback.length) * 100)
      }));

    const sampleTables = [...new Set(targetFeedback.slice(0, 4).map(f => `Bàn ${f.table}`))].join(', ');
    const topIssue = topThemes[0]?.name || 'Thời gian chờ';

    let proposalText = 'Ưu tiên tăng cường 1 nhân sự phụ bếp khung giờ cao điểm 18:30–20:00 và rà soát tốc độ phục vụ khu vực bàn vườn.';
    if (topIssue.includes('Hương vị') || goal.toLowerCase().includes('món') || goal.toLowerCase().includes('hương vị')) {
      proposalText = 'Giữ chuẩn công thức món Cá hồi áp chảo & Salad vườn đang được khen nhiều, đồng thời thêm tùy chọn giảm cay cho trẻ nhỏ.';
    } else if (topIssue.includes('Thái độ') || goal.toLowerCase().includes('nhân viên') || goal.toLowerCase().includes('thái độ')) {
      proposalText = 'Phân công cố định 1 nhân viên trực khu vực Sân vườn để chủ động châm nước lọc và hỗ trợ khách không cần nhắc lại.';
    }

    el.innerHTML = `
      <article class="ai-answer">
        <span class="confidence">Độ tin cậy: <strong>91%</strong> (${targetFeedback.length} mẫu đánh giá)</span>
        <h3>Chủ đề nổi bật được phân nhóm:</h3>
        <ol class="theme-list">
          ${topThemes.map(t => `<li><span>${t.rank}. ${escapeHtml(t.name)}</span><b>${t.pct}%</b></li>`).join('')}
        </ol>

        <label for="ai-theme-copy" class="sr-only">Đề xuất hành động của AI</label>
        <textarea id="ai-theme-copy" rows="3" aria-label="Đề xuất hành động từ AI">${escapeHtml(proposalText)}</textarea>

        <details>
          <summary>Vì sao AI đề xuất kết quả này?</summary>
          <p>Thuật toán tổng hợp trực tiếp từ ${targetFeedback.length} đánh giá tại ${escapeHtml(sampleTables)} theo mục tiêu “${escapeHtml(goal)}”.</p>
        </details>

        <div class="ai-actions">
          <button type="button" class="button small primary" data-action="save-theme">Lưu insight</button>
          <button type="button" class="button small quiet" data-action="edit-ai">Chỉnh sửa</button>
          <button type="button" class="link-button" data-action="rerun-theme">Tạo lại</button>
          <button type="button" class="link-button danger-text" data-action="reject-ai">Từ chối</button>
        </div>
      </article>
    `;
  }, 450);
}

const debouncedFbSearch = typeof debounce === 'function'
  ? debounce(() => {
      fbFilterState.query = (document.querySelector('#feedback-search')?.value || '').trim();
      saveFbFilters(fbFilterState);
      feedbackPage();
    }, 180)
  : () => feedbackPage();

document.addEventListener('input', e => {
  if (e.target.id === 'feedback-search') {
    debouncedFbSearch();
  }
  if (e.target.id === 'reply-message') {
    e.target.removeAttribute('aria-invalid');
    const err = document.querySelector('#reply-inline-error');
    if (err) err.hidden = true;
    const id = document.querySelector('#reply-feedback-id')?.value;
    if (id && typeof draftStore !== 'undefined') {
      draftStore.set(`reply-draft:${id}`, e.target.value);
    }
  }
});

document.addEventListener('change', e => {
  if (e.target.id === 'feedback-theme-filter') {
    fbFilterState.theme = e.target.value;
    saveFbFilters(fbFilterState);
    feedbackPage();
  }
});

document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;

  if (b.dataset.fbTab) {
    fbFilterState.tab = b.dataset.fbTab;
    saveFbFilters(fbFilterState);
    feedbackPage();
    return;
  }

  if (b.id === 'btn-reset-fb-filters') {
    fbFilterState = { tab: 'all', query: '', theme: 'all' };
    saveFbFilters(fbFilterState);
    const searchEl = document.querySelector('#feedback-search');
    if (searchEl) searchEl.value = '';
    feedbackPage();
    toast('Đã hiển thị lại toàn bộ phản hồi');
    return;
  }

  if (b.dataset.prompt || b.dataset.aiPreset) {
    const presetText = b.dataset.aiPreset || b.dataset.prompt;
    const form = document.querySelector('#theme-form');
    const input = document.querySelector('#theme-form input[name="goal"]');
    if (input) {
      input.value = presetText;
    }
    if (form) runThemeAI(form);
    return;
  }

  if (b.dataset.copyInsight) {
    const log = getStore('aiDecisionsLog', []);
    const item = Array.isArray(log) ? log.find(x => x.id === b.dataset.copyInsight) : null;
    if (item) {
      const text = `[${item.goal}] ${item.proposal}`;
      try {
        await navigator.clipboard?.writeText?.(text);
        toast('Đã sao chép insight vào bộ nhớ tạm');
      } catch {
        toast('Không thể truy cập bộ nhớ tạm trình duyệt', 'info');
      }
    }
    return;
  }

  if (b.dataset.deleteInsight) {
    const log = getStore('aiDecisionsLog', []);
    if (!Array.isArray(log)) return;
    const idx = log.findIndex(x => x.id === b.dataset.deleteInsight);
    if (idx === -1) return;
    const removed = log.splice(idx, 1)[0];
    setStore('aiDecisionsLog', log, true);
    renderSavedInsightsLog();
    toast('Đã xóa insight đã lưu', {
      tone: 'info',
      actionLabel: 'Hoàn tác',
      onAction: () => {
        const cur = getStore('aiDecisionsLog', []);
        if (Array.isArray(cur)) {
          cur.splice(Math.min(idx, cur.length), 0, removed);
          setStore('aiDecisionsLog', cur, true);
          renderSavedInsightsLog();
          toast('Đã khôi phục insight');
        }
      }
    });
    return;
  }

  if (b.dataset.replyTemplate) {
    const messageInput = document.querySelector('#reply-message');
    if (messageInput) {
      messageInput.value = b.dataset.replyTemplate;
      messageInput.dispatchEvent(new Event('input', { bubbles: true }));
      messageInput.focus();
    }
  }

  const action = b.dataset.action;

  if (action === 'save-theme') {
    const textProposal = document.querySelector('#ai-theme-copy')?.value?.trim() || '';
    const goal = document.querySelector('#theme-goal')?.value?.trim() || 'Phân tích chủ đề';
    if (!textProposal) {
      toast('Nội dung đề xuất đang trống', 'error');
      return;
    }
    const decision = {
      id: uid('ai'),
      type: 'feedback-theme-extraction',
      goal,
      proposal: textProposal,
      confidence: '91%',
      savedAt: new Date().toISOString()
    };
    setStore('aiDecision', decision, true);
    const log = getStore('aiDecisionsLog', []);
    const nextLog = Array.isArray(log) ? [decision, ...log].slice(0, 15) : [decision];
    setStore('aiDecisionsLog', nextLog, true);
    renderSavedInsightsLog();
    toast('Đã lưu insight vào nhật ký phân tích AI');
  }

  if (action === 'edit-ai') {
    const textarea = document.querySelector('#ai-theme-copy');
    if (textarea) {
      textarea.focus();
      textarea.select?.();
      toast('Bạn có thể chỉnh sửa trực tiếp nội dung đề xuất', 'info');
    }
  }

  if (action === 'rerun-theme') {
    const form = document.querySelector('#theme-form');
    if (form) runThemeAI(form);
  }

  if (action === 'reject-ai') {
    if (themeAiTimer) {
      clearTimeout(themeAiTimer);
      themeAiTimer = null;
    }
    const res = document.querySelector('#theme-result');
    if (res) {
      res.innerHTML = emptyState('Đã hủy bỏ đề xuất', 'Bạn có thể thay đổi mục tiêu phân tích để AI gợi ý lại.');
    }
    toast('Đã từ chối gợi ý của AI', 'info');
  }

  if (b.dataset.replyFeedback) {
    const feedback = getFeedbackList();
    const item = feedback.find(f => f.id === b.dataset.replyFeedback);
    if (!item) return;

    const dialog = document.querySelector('#reply-dialog');
    const messageInput = document.querySelector('#reply-message');
    if (dialog && populateReplyDialog(item, feedback)) {
      openDialogSafe(dialog, { returnFocusTo: b });
      messageInput?.focus?.();
    }
  }
});

function populateReplyDialog(item, feedbackList = getFeedbackList()) {
  const idInput = document.querySelector('#reply-feedback-id');
  const tableEl = document.querySelector('#reply-customer-table');
  const starsEl = document.querySelector('#reply-customer-stars');
  const textEl = document.querySelector('#reply-customer-text');
  const messageInput = document.querySelector('#reply-message');
  const errEl = document.querySelector('#reply-inline-error');
  const nextBtn = document.querySelector('#btn-save-reply-next');
  if (!item || !idInput || !messageInput) return false;

  if (errEl) { errEl.hidden = true; errEl.textContent = ''; }
  messageInput.removeAttribute('aria-invalid');
  idInput.value = item.id;
  if (tableEl) tableEl.textContent = `Bàn ${item.table || '—'}`;
  const rating = Math.max(1, Math.min(5, Number(item.rating) || 5));
  if (starsEl) starsEl.textContent = '★'.repeat(rating) + '☆'.repeat(5 - rating);
  if (textEl) textEl.textContent = `“${item.text || ''}”`;
  const savedDraft = typeof draftStore !== 'undefined' ? draftStore.get(`reply-draft:${item.id}`, '') : '';
  messageInput.value = savedDraft || item.reply || '';

  if (nextBtn) {
    const remaining = sortFeedbackUrgentFirst(feedbackList)
      .filter(f => f.id !== item.id && f.status !== 'replied' && !f.reply).length;
    nextBtn.hidden = remaining === 0;
    nextBtn.textContent = `Gửi & mở kế tiếp (${remaining})`;
  }
  return true;
}

document.addEventListener('submit', e => {
  if (e.target.id === 'theme-form') {
    e.preventDefault();
    runThemeAI(e.target);
  }

  if (e.target.id === 'reply-feedback-form') {
    e.preventDefault();
    const form = e.target;
    const id = form.querySelector('#reply-feedback-id')?.value;
    const msgInput = form.querySelector('#reply-message');
    const errEl = form.querySelector('#reply-inline-error');
    const replyText = msgInput?.value?.trim() || '';
    const saveAndNext = e.submitter?.id === 'btn-save-reply-next' || e.submitter?.value === 'next';

    if (!id || replyText.length < 4) {
      if (errEl) {
        errEl.textContent = 'Vui lòng nhập nội dung phản hồi ít nhất 4 ký tự trước khi gửi.';
        errEl.hidden = false;
      }
      if (msgInput) {
        msgInput.setAttribute('aria-invalid', 'true');
        msgInput.focus();
      }
      return;
    }

    const feedback = getFeedbackList();
    const item = feedback.find(f => f.id === id);
    if (item) {
      item.status = 'replied';
      item.reply = replyText;
      item.repliedAt = new Date().toISOString();
      setStore('feedback', feedback);
      if (appData) appData.feedback = feedback;
      if (typeof draftStore !== 'undefined') draftStore.clear(`reply-draft:${id}`);

      feedbackPage();

      if (saveAndNext) {
        const nextUnreplied = sortFeedbackUrgentFirst(feedback)
          .find(f => f.id !== id && f.status !== 'replied' && !f.reply);
        if (nextUnreplied && populateReplyDialog(nextUnreplied, feedback)) {
          msgInput?.focus?.();
          toast(`Đã gửi phản hồi Bàn ${item.table} — đang mở tiếp Bàn ${nextUnreplied.table}`);
          return;
        }
        closeDialogSafe(document.querySelector('#reply-dialog'));
        toast('✓ Đã trả lời hết toàn bộ phản hồi chưa xử lý!');
        return;
      }

      closeDialogSafe(document.querySelector('#reply-dialog'));
      toast(`Đã gửi phản hồi thành công tới Bàn ${item.table}!`);
    }
  }
});

if (typeof registerPageShortcuts === 'function') {
  registerPageShortcuts([
    { keys: '/', desc: 'Tìm nhanh phản hồi theo bàn hoặc nội dung' }
  ]);
}

bootPage(feedbackPage);

