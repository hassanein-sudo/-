(function (global) {
  'use strict';
  const { Sectors, DB, EconSync, Engine, Tests } = global.BizSim;
  let currentCompany = null;
  let currentEconCache = EconSync.getDefaultBaseline();
  let activeTab = 'dashboard';

  function fmt(n) { return Number(n || 0).toLocaleString('ar-EG', { maximumFractionDigits: 0 }); }

  function showToast(msg) {
    const el = document.getElementById('game-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.add('hidden'), 3800);
  }

  function updateConnectionBadges() {
    const connBadge = document.getElementById('connection-badge');
    const ageBadge = document.getElementById('econ-age-badge');
    if (!connBadge || !ageBadge) return;
    connBadge.textContent = navigator.onLine ? 'متصل (جاهز للمزامنة الحقيقية)' : 'وضع عدم الاتصال (Offline)';
    connBadge.className = `badge ${navigator.onLine ? 'badge-online' : 'badge-offline'}`;
    const age = EconSync.getDataAgeInfo(currentEconCache);
    ageBadge.textContent = age.label;
    ageBadge.className = `badge ${age.isStale ? 'badge-warning' : 'badge-success'}`;
  }

  async function autoSave() {
    if (!currentCompany) return;
    try {
      await DB.saveCompany(currentCompany);
      const badge = document.getElementById('autosave-badge');
      badge.classList.remove('hidden');
      clearTimeout(badge._t);
      badge._t = setTimeout(() => badge.classList.add('hidden'), 1500);
    } catch (e) {}
  }

  function initLobbyForm() {
    const sectorSelect = document.getElementById('comp-sector');
    sectorSelect.innerHTML = Object.values(Sectors.SECTORS).map((s) => `<option value="${s.id}">${s.name}</option>`).join('');

    function updatePreview() {
      const id = sectorSelect.value;
      document.getElementById('custom-sector-box').classList.toggle('hidden', id !== 'custom_free');
      const cfg = Sectors.SECTORS[id];
      document.getElementById('comp-capital').value = cfg.recommendedCapital;
      document.getElementById('sector-preview-box').innerHTML = `
        <strong>وصف القطاع:</strong> ${cfg.description}<br/>
        <span class="muted">رأس المال المقترح: ${fmt(cfg.recommendedCapital)} | الاعتماد على الاستيراد: ${Math.round(cfg.importDependency * 100)}% | حساسية الطاقة: ${Math.round(cfg.energySensitivity * 100)}%</span>
      `;
    }
    sectorSelect.addEventListener('change', updatePreview);
    updatePreview();

    document.getElementById('new-company-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const sectorId = sectorSelect.value;
      const customOverrides = sectorId === 'custom_free'
        ? {
            customName: document.getElementById('custom-sector-name').value.trim() || 'مشروع حر',
            importDependency: Number(document.getElementById('custom-import-dep').value),
            marginPercent: Number(document.getElementById('custom-margin').value)
          }
        : null;

      currentCompany = Engine.createCompany({
        name: document.getElementById('comp-name').value.trim(),
        sectorId, customOverrides,
        initialCapital: Number(document.getElementById('comp-capital').value),
        location: document.getElementById('comp-location').value,
        customerType: document.getElementById('comp-customers').value,
        strategy: document.getElementById('comp-strategy').value,
        difficulty: document.getElementById('comp-difficulty').value
      }, currentEconCache);

      try { await DB.saveCompany(currentCompany); } catch (err) {}
      openGameView();
    });
  }

  async function renderSavedCompanies() {
    const listEl = document.getElementById('saved-companies-list');
    try {
      const companies = await DB.listCompanies();
      if (!companies.length) { listEl.innerHTML = '<div class="empty-state muted">لا توجد شركات محفوظة بعد.</div>'; return; }

      listEl.innerHTML = companies.map((c) => `
        <div class="item-card">
          <div class="item-card-header">
            <div><strong>${c.name}</strong><div class="muted">${c.sector.name} – الشهر ${c.time.month} اليوم ${c.time.day}</div></div>
            <span class="badge ${c.status === 'active' ? 'badge-success' : 'badge-danger'}">${c.status === 'active' ? 'نشطة' : 'مفلسة'}</span>
          </div>
          <div class="muted">النقدية: ${fmt(c.finance.cash)} | التقييم العام: ${c.evaluation.overall}/100</div>
          <div class="btn-group mt-8">
            <button class="btn btn-sm btn-primary" data-load-id="${c.id}">متابعة الإدارة</button>
            <button class="btn btn-sm btn-danger" data-del-id="${c.id}">حذف</button>
          </div>
        </div>
      `).join('');

      listEl.querySelectorAll('[data-load-id]').forEach((btn) => btn.addEventListener('click', async () => {
        currentCompany = await DB.loadCompany(btn.dataset.loadId);
        if (currentCompany) openGameView();
      }));
      listEl.querySelectorAll('[data-del-id]').forEach((btn) => btn.addEventListener('click', async () => {
        await DB.deleteCompany(btn.dataset.delId);
        renderSavedCompanies();
      }));
    } catch (e) {
      listEl.innerHTML = '<div class="muted">تعذر قراءة الحفظ المحلي، يمكنك البدء بتأسيس شركة جديدة.</div>';
    }
  }

  function renderLobbyEconSummary() {
    document.getElementById('lobby-econ-summary').innerHTML = Object.values(currentEconCache.confirmedIndicators).map((item) => `
      <div class="item-card">
        <div class="muted">${item.label}</div>
        <div class="kpi-value">${item.value} <small>${item.unit}</small></div>
        <div class="muted" style="font-size:0.75rem">المصدر: ${item.source} (${item.sourceDate})</div>
      </div>
    `).join('');
  }

  function openGameView() {
    document.getElementById('lobby-view').classList.add('hidden');
    document.getElementById('game-view').classList.remove('hidden');
    document.getElementById('btn-back-lobby').classList.remove('hidden');
    document.getElementById('header-company-subtitle').textContent = `${currentCompany.name} | ${currentCompany.sector.name}`;
    renderAllGameViews();
  }

  function backToLobby() {
    document.getElementById('game-view').classList.add('hidden');
    document.getElementById('lobby-view').classList.remove('hidden');
    document.getElementById('btn-back-lobby').classList.add('hidden');
    document.getElementById('header-company-subtitle').textContent = 'نظام محاكاة اقتصادية وإدارية متكامل';
    renderSavedCompanies();
    renderLobbyEconSummary();
  }

  function renderAllGameViews() {
    if (!currentCompany) return;
    const c = currentCompany;
    updateConnectionBadges();

    document.getElementById('ui-date-label').textContent = `الشهر ${c.time.month} – اليوم ${c.time.day}`;
    document.getElementById('ui-season-badge').textContent = c.market.seasonLabel;
    document.getElementById('ui-hours-left').textContent = `${c.time.hoursLeft.toFixed(1)} / ${c.time.hoursPerDay.toFixed(1)} س`;
    document.getElementById('ui-hours-bar').style.width = `${(c.time.hoursLeft / c.time.hoursPerDay) * 100}%`;

    const ordersCount = c.orders.length;
    const unreadInbox = c.inbox.filter((m) => !m.resolved).length;
    const bOrders = document.getElementById('badge-orders');
    const bInbox = document.getElementById('badge-inbox');
    bOrders.textContent = ordersCount; bOrders.className = `nav-count ${ordersCount ? '' : 'zero'}`;
    bInbox.textContent = unreadInbox; bInbox.className = `nav-count ${unreadInbox ? '' : 'zero'}`;

    const banner = document.getElementById('gameover-banner');
    if (c.status === 'bankrupt') {
      banner.textContent = `توقفت الشركة عن العمل (إفلاس): ${c.bankruptReason} يمكنك مراجعة التقارير أو تأسيس شركة جديدة.`;
      banner.classList.remove('hidden');
      document.getElementById('btn-next-day').disabled = true;
    } else {
      banner.classList.add('hidden');
      document.getElementById('btn-next-day').disabled = false;
    }

    renderDashboard(); renderTimeAndOrders(); renderInbox(); renderFinance();
    renderHR(); renderMarket(); renderInvestments(); renderEconSyncTab(); renderReports();
  }

  function renderFinancialChartSVG(history) {
    if (!history || history.length < 2) return '<div class="muted">تتراكم البيانات الرسومية بعد مرور يومين من التشغيل...</div>';
    const w = 520, h = 190, pad = 26;
    const revs = history.map((x) => x.dailyRevenue), cashes = history.map((x) => x.cash);
    const maxVal = Math.max(100, ...revs, ...cashes);
    const toPts = (arr) => arr.map((v, i) => `${(pad + (i / (arr.length - 1)) * (w - pad * 2)).toFixed(1)},${(h - pad - (Math.max(0, v) / maxVal) * (h - pad * 2)).toFixed(1)}`).join(' ');
    return `
      <svg viewBox="0 0 ${w} ${h}" width="100%" height="190">
        <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="#cbd5e1" stroke-width="1"/>
        <line x1="${pad}" y1="${pad}" x2="${pad}" y2="${h - pad}" stroke="#cbd5e1" stroke-width="1"/>
        <polyline fill="none" stroke="#1d4ed8" stroke-width="2.5" points="${toPts(cashes)}"/>
        <polyline fill="none" stroke="#15803d" stroke-width="2.5" points="${toPts(revs)}"/>
        <text x="${w - pad}" y="16" font-size="11" fill="#1d4ed8" text-anchor="end">■ النقدية (أقصى قيمة: ${fmt(maxVal)})</text>
        <text x="${w - pad - 180}" y="16" font-size="11" fill="#15803d" text-anchor="end">■ الإيراد اليومي</text>
      </svg>
    `;
  }

  function renderDashboard() {
    const c = currentCompany, metrics = Engine.getFinancialMetrics(c);
    document.getElementById('dashboard-kpis').innerHTML = `
      <div class="kpi-card"><div class="kpi-label">السيولة النقدية المتاحة</div><div class="kpi-value ${c.finance.cash < 15000 ? 'text-danger' : ''}">${fmt(c.finance.cash)}</div><div class="kpi-sub muted">التزامات متأخرة: ${fmt(c.finance.accountsPayable)}</div></div>
      <div class="kpi-card"><div class="kpi-label">صافي ربح الشهر (قبل الضريبة)</div><div class="kpi-value ${metrics.ebt >= 0 ? 'text-success' : 'text-danger'}">${fmt(metrics.ebt)}</div><div class="kpi-sub muted">إيرادات الشهر: ${fmt(c.finance.monthRevenue)}</div></div>
      <div class="kpi-card"><div class="kpi-label">حقوق الملكية الحالية</div><div class="kpi-value">${fmt(metrics.equity)}</div><div class="kpi-sub muted">ROI التراكمي: ${metrics.roiPercent}%</div></div>
      <div class="kpi-card"><div class="kpi-label">الحصة السوقية والسمعة</div><div class="kpi-value">${c.operations.marketShare}%</div><div class="kpi-sub muted">سمعة: ${c.operations.reputation}/100 | جودة: ${c.operations.qualityScore}/100</div></div>
      <div class="kpi-card"><div class="kpi-label">الموظفون والطلبات</div><div class="kpi-value">${c.hr.staff.length} موظف</div><div class="kpi-sub muted">طلبات معلقة: ${c.orders.length} | رسائل: ${c.inbox.filter((m) => !m.resolved).length}</div></div>
    `;
    document.getElementById('chart-financial-history').innerHTML = renderFinancialChartSVG(c.history);

    const alerts = [];
    if (c.finance.cash < 20000) alerts.push('تحذير سيولة: النقدية منخفضة، راجع التحصيل أو القروض.');
    if (c.finance.accountsPayable > 0) alerts.push(`يوجد متأخرات مستحقة بقيمة ${fmt(c.finance.accountsPayable)}.`);
    if (c.sector.usesPhysicalInventory && c.finance.inventoryValue < c.sector.basePrice * 8) alerts.push('تنبيه مخزون: المخزون منخفض وقد تفقد مبيعات قادمة.');
    if (c.orders.some((o) => o.daysRemaining <= 1)) alerts.push('مواعيد نهائية عاجلة: لديك طلب ينتهي موعده خلال يوم!');

    document.getElementById('dashboard-alerts').innerHTML = alerts.length
      ? alerts.map((a) => `<div class="alert alert-warning">${a}</div>`).join('')
      : '<div class="info-box">العمليات مستقرة حالياً ولا توجد تحذيرات حرجة.</div>';
    document.getElementById('dashboard-log').innerHTML = c.activityLog.slice(0, 12).map((line) => `<li>${line}</li>`).join('');
  }

  function renderTimeAndOrders() {
    const c = currentCompany;
    document.getElementById('daily-actions-list').innerHTML = `
      <div class="item-card"><div class="item-card-header"><strong>اجتماع تنسيق الفريق</strong><span class="badge badge-info">1.5 ساعة</span></div><p class="muted">يرفع معنويات الموظفين (+5%) ويخفض الإرهاق.</p><button class="btn btn-sm btn-primary" data-act="team_meeting">تنفيذ الاجتماع</button></div>
      <div class="item-card"><div class="item-card-header"><strong>تحصيل مستحقات العملاء الآجلة</strong><span class="badge badge-info">1.5 ساعة</span></div><p class="muted">الرصيد لدى العملاء: ${fmt(c.finance.receivables)} (يُحصّل 75% فوراً).</p><button class="btn btn-sm btn-primary" data-act="collect_receivables">متابعة التحصيل</button></div>
      <div class="item-card"><div class="item-card-header"><strong>شراء وتوريد مخزون (25,000)</strong><span class="badge badge-info">1.0 ساعة</span></div><p class="muted">قيمة المخزون الحالي: ${fmt(c.finance.inventoryValue)}.</p><button class="btn btn-sm btn-secondary" data-act="buy_inventory">شراء مخزون بـ 25,000</button></div>
      <div class="item-card"><div class="item-card-header"><strong>سداد الالتزامات المتأخرة</strong><span class="badge badge-neutral">0.0 ساعة</span></div><p class="muted">المستحقات غير المسددة: ${fmt(c.finance.accountsPayable)}.</p><button class="btn btn-sm btn-warning" data-act="pay_payables">سداد من النقدية</button></div>
    `;
    document.querySelectorAll('#daily-actions-list [data-act]').forEach((btn) => btn.addEventListener('click', async () => {
      const res = Engine.performAction(currentCompany, btn.dataset.act, { amount: 25000 });
      showToast(res.message);
      if (res.ok) { await autoSave(); renderAllGameViews(); }
    }));

    const ordersEl = document.getElementById('orders-list');
    if (!c.orders.length) { ordersEl.innerHTML = '<div class="muted">لا توجد طلبات تعاقدية خاصة معلقة حالياً.</div>'; return; }
    ordersEl.innerHTML = c.orders.map((o) => `
      <div class="item-card mt-8">
        <div class="item-card-header"><strong>${o.clientName} (${o.units} وحدة)</strong><span class="badge ${o.daysRemaining <= 1 ? 'badge-danger' : 'badge-warning'}">متبقي ${o.daysRemaining} يوم</span></div>
        <div class="muted">القيمة: ${fmt(o.totalValue)} | غرامة التأخير: ${fmt(o.penaltyFee)} | الإنجاز: ${o.progress}%</div>
        <div class="progress-bar mt-8"><div class="progress-fill" style="width:${o.progress}%"></div></div>
        <div class="btn-group mt-8">
          <button class="btn btn-sm btn-primary" data-ord="${o.id}" data-del="0">تنفيذ مباشر (2.0 س)</button>
          <button class="btn btn-sm btn-outline" data-ord="${o.id}" data-del="1">تفويض للفريق (0.5 س)</button>
        </div>
      </div>
    `).join('');
    ordersEl.querySelectorAll('[data-ord]').forEach((btn) => btn.addEventListener('click', async () => {
      const res = Engine.performAction(currentCompany, 'work_on_order', { orderId: btn.dataset.ord, delegate: btn.dataset.del === '1' });
      showToast(res.message);
      if (res.ok) { await autoSave(); renderAllGameViews(); }
    }));
  }

  function renderInbox() {
    const c = currentCompany, el = document.getElementById('inbox-list');
    if (!c.inbox.length) { el.innerHTML = '<div class="muted">صندوق الرسائل فارغ حالياً.</div>'; return; }
    el.innerHTML = c.inbox.map((m) => `
      <div class="item-card">
        <div class="item-card-header">
          <div><strong>${m.title}</strong><div class="muted">من: ${m.sender} | اليوم ${m.day} | وقت التنفيذ: ${m.timeCost} س</div></div>
          <div>${m.category === 'real_world_report' ? '<span class="badge badge-info">حدث اقتصادي حقيقي</span>' : '<span class="badge badge-neutral">حدث محاكاة إداري</span>'} ${m.resolved ? '<span class="badge badge-success">تم الحسم</span>' : '<span class="badge badge-danger">بانتظار قرارك</span>'}</div>
        </div>
        <p>${m.body}</p>
        ${m.resolved
          ? `<div class="info-box"><strong>قرارك المنفذ:</strong> ${m.chosenText}</div>`
          : `<div class="decision-options">${m.options.map((opt, idx) => `<button class="decision-opt-btn" data-memo="${m.id}" data-idx="${idx}"><strong>${opt.label}</strong><br/><span class="muted">${opt.risk}</span></button>`).join('')}</div>`}
      </div>
    `).join('');
    el.querySelectorAll('.decision-opt-btn').forEach((btn) => btn.addEventListener('click', async () => {
      const res = Engine.resolveDecision(currentCompany, btn.dataset.memo, Number(btn.dataset.idx));
      showToast(res.message);
      if (res.ok) { await autoSave(); renderAllGameViews(); }
    }));
  }

  function renderFinance() {
    const c = currentCompany, f = c.finance, m = Engine.getFinancialMetrics(c);
    document.getElementById('finance-income-statement').innerHTML = `
      <table>
        <tr><td>الإيرادات التشغيلية للشهر</td><td class="text-success"><strong>${fmt(f.monthRevenue)}</strong></td></tr>
        <tr><td>عوائد/تغيرات الاستثمارات الخارجية</td><td>${fmt(f.monthInvestmentGain)}</td></tr>
        <tr><td>تكلفة المبيعات والمواد المتغيرة</td><td class="text-danger">(${fmt(f.monthVariableCost)})</td></tr>
        <tr><td>الرواتب والمصروفات الثابتة</td><td class="text-danger">(${fmt(f.monthFixedCost)})</td></tr>
        <tr><td>ميزانية التسويق</td><td class="text-danger">(${fmt(f.monthMarketingCost)})</td></tr>
        <tr><td>فوائد القروض</td><td class="text-danger">(${fmt(f.monthInterestExpense)})</td></tr>
        <tr><td>الإهلاك المحاسبي</td><td class="text-danger">(${fmt(f.monthDepreciation)})</td></tr>
        <tr><td>غرامات وخسائر أخرى</td><td class="text-danger">(${fmt(f.monthOtherLoss)})</td></tr>
        <tr><th>صافي الربح قبل الضريبة (EBT)</th><th class="${m.ebt >= 0 ? 'text-success' : 'text-danger'}">${fmt(m.ebt)}</th></tr>
      </table>`;
    document.getElementById('finance-balance-sheet').innerHTML = `
      <table>
        <tr><th colspan="2">الأصول (Assets)</th></tr>
        <tr><td>النقدية في الخزينة والبنك</td><td>${fmt(f.cash)}</td></tr>
        <tr><td>المخزون والمواد الخام</td><td>${fmt(f.inventoryValue)}</td></tr>
        <tr><td>ذمم مدينة (مستحقات لدى العملاء)</td><td>${fmt(f.receivables)}</td></tr>
        <tr><td>الأصول الثابتة (بعد الإهلاك)</td><td>${fmt(f.fixedAssets)}</td></tr>
        <tr><td>الاستثمارات المالية الخارجية</td><td>${fmt(f.externalInvestmentsValue)}</td></tr>
        <tr><th>إجمالي الأصول</th><th>${fmt(m.accountingCheck.assets)}</th></tr>
        <tr><th colspan="2">الالتزامات وحقوق الملكية</th></tr>
        <tr><td>القروض البنكية</td><td>${fmt(f.loans)}</td></tr>
        <tr><td>ذمم دائنة ومستحقات غير مسددة</td><td>${fmt(f.accountsPayable)}</td></tr>
        <tr><td>ضرائب مستحقة</td><td>${fmt(f.taxPayable)}</td></tr>
        <tr><td>رأس المال المدفوع</td><td>${fmt(f.equityCapital)}</td></tr>
        <tr><td>الأرباح المحتجزة (متضمنة الشهر الحالي)</td><td>${fmt(f.retainedEarnings)}</td></tr>
        <tr><th>إجمالي الالتزامات والحقوق</th><th>${fmt(m.accountingCheck.liabilitiesPlusEquity)}</th></tr>
      </table>
      <div class="muted mt-8">التحقق المحاسبي: ${m.accountingCheck.balanced ? 'متوازن بدقة (الفرق 0)' : 'فرق: ' + m.accountingCheck.diff}</div>`;
    document.getElementById('finance-ratios').innerHTML = `
      <table>
        <tr><td>نقطة التعادل التقديرية شهرياً</td><td><strong>${fmt(m.breakEvenUnits)} ${c.sector.unitName}</strong></td></tr>
        <tr><td>العائد التراكمي على رأس المال (ROI)</td><td><strong>${m.roiPercent}%</strong></td></tr>
        <tr><td>نسبة الدين إلى حقوق الملكية</td><td><strong>${((f.loans / Math.max(1, m.equity)) * 100).toFixed(1)}%</strong></td></tr>
        <tr><td>معدل الضريبة المطبق عند الإغلاق الشهري</td><td>${(f.taxRate * 100).toFixed(1)}%</td></tr>
      </table>`;
    document.getElementById('finance-loans').innerHTML = `
      <p>رصيد القروض الحالي: <strong>${fmt(f.loans)}</strong> | الفائدة السنوية الحالية: <strong>${(f.loanInterestAnnual * 100).toFixed(1)}%</strong></p>
      <div class="form-row-2">
        <div><label>قيمة القرض المطلوب</label><input type="number" id="loan-take-amt" value="50000" min="10000" step="10000" /><button id="btn-take-loan" class="btn btn-sm btn-primary mt-8">طلب قرض (1.5 س)</button></div>
        <div><label>سداد من أصل القرض</label><input type="number" id="loan-repay-amt" value="25000" min="5000" step="5000" /><button id="btn-repay-loan" class="btn btn-sm btn-secondary mt-8">سداد القرض</button></div>
      </div>`;
    document.getElementById('btn-take-loan').addEventListener('click', async () => {
      const res = Engine.performAction(currentCompany, 'take_loan', { amount: Number(document.getElementById('loan-take-amt').value) });
      showToast(res.message); if (res.ok) { await autoSave(); renderAllGameViews(); }
    });
    document.getElementById('btn-repay-loan').addEventListener('click', async () => {
      const res = Engine.performAction(currentCompany, 'repay_loan', { amount: Number(document.getElementById('loan-repay-amt').value) });
      showToast(res.message); if (res.ok) { await autoSave(); renderAllGameViews(); }
    });
  }

  function renderHR() {
    const c = currentCompany;
    document.getElementById('hr-summary-badges').innerHTML = `<span class="badge badge-info">الرواتب الشهرية: ${fmt(c.hr.staff.reduce((s, e) => s + e.monthlySalary, 0))}</span>`;
    document.getElementById('hr-staff-list').innerHTML = c.hr.staff.map((e) => `
      <div class="item-card mt-8">
        <div class="item-card-header">
          <div><strong>${e.name}</strong> (${e.role})<div class="muted">راتب: ${fmt(e.monthlySalary)} | خبرة: ${e.experienceYears} سنوات</div></div>
          <select class="dept-select" data-emp-dept="${e.id}">
            <option value="operations" ${e.department === 'operations' ? 'selected' : ''}>العمليات والإنتاج</option>
            <option value="sales" ${e.department === 'sales' ? 'selected' : ''}>المبيعات والتسويق</option>
            <option value="rd" ${e.department === 'rd' ? 'selected' : ''}>التطوير والجودة</option>
          </select>
        </div>
        <div class="muted">المهارة: ${e.skill}% | الرضا: ${Math.round(e.morale)}% | الإرهاق: ${Math.round(e.fatigue)}%</div>
        <div class="btn-group mt-8">
          <button class="btn btn-sm btn-primary" data-train="${e.id}">تدريب (3,500 / 1 س)</button>
          <button class="btn btn-sm ${e.overtimeEnabled ? 'btn-warning' : 'btn-outline'}" data-ot="${e.id}">${e.overtimeEnabled ? 'إيقاف الإضافي' : 'تفعيل عمل إضافي'}</button>
          <button class="btn btn-sm btn-danger" data-fire="${e.id}">فصل (1 س)</button>
        </div>
      </div>
    `).join('');

    document.querySelectorAll('[data-emp-dept]').forEach((sel) => sel.addEventListener('change', async () => {
      showToast(Engine.performAction(currentCompany, 'change_dept', { empId: sel.dataset.empDept, department: sel.value }).message);
      await autoSave(); renderHR();
    }));
    document.querySelectorAll('[data-train]').forEach((btn) => btn.addEventListener('click', async () => {
      const res = Engine.performAction(currentCompany, 'train_employee', { empId: btn.dataset.train });
      showToast(res.message); if (res.ok) { await autoSave(); renderAllGameViews(); }
    }));
    document.querySelectorAll('[data-ot]').forEach((btn) => btn.addEventListener('click', async () => {
      showToast(Engine.performAction(currentCompany, 'toggle_overtime', { empId: btn.dataset.ot }).message);
      await autoSave(); renderHR();
    }));
    document.querySelectorAll('[data-fire]').forEach((btn) => btn.addEventListener('click', async () => {
      const res = Engine.performAction(currentCompany, 'fire_employee', { empId: btn.dataset.fire });
      showToast(res.message); if (res.ok) { await autoSave(); renderAllGameViews(); }
    }));

    document.getElementById('hr-candidates-list').innerHTML = c.hr.candidates.map((cand) => `
      <div class="item-card mt-8">
        <div class="item-card-header"><strong>${cand.name}</strong><span class="badge badge-neutral">${cand.departmentName}</span></div>
        <div class="muted">المهارة: ${cand.skill}% | الخبرة: ${cand.experienceYears} سنوات | الراتب: ${fmt(cand.monthlySalary)}</div>
        <button class="btn btn-sm btn-secondary mt-8" data-hire="${cand.id}">توظيف (1.5 س + ${fmt(cand.monthlySalary * 0.25)} رسوم)</button>
      </div>
    `).join('') || '<div class="muted">لا يوجد مرشحون حالياً، اضغط تحديث.</div>';

    document.querySelectorAll('[data-hire]').forEach((btn) => btn.addEventListener('click', async () => {
      const res = Engine.performAction(currentCompany, 'hire_candidate', { candidateId: btn.dataset.hire });
      showToast(res.message); if (res.ok) { await autoSave(); renderAllGameViews(); }
    }));
  }

  function renderMarket() {
    const c = currentCompany;
    document.getElementById('market-controls').innerHTML = `
      <div class="form-grid">
        <div class="form-group"><label>سعر بيع الوحدة (${c.sector.unitName})</label><input type="number" id="mkt-price" value="${c.operations.unitPrice}" min="10" /></div>
        <div class="form-group"><label>ميزانية التسويق اليومية</label><input type="number" id="mkt-budget" value="${c.operations.dailyMarketingBudget}" min="0" step="100" /></div>
        <button id="btn-save-market" class="btn btn-primary">تطبيق سياسة التسعير والتسويق</button>
      </div>
      <div class="info-box mt-16"><strong>الموسم الحالي:</strong> ${c.market.seasonLabel} (معامل الطلب ${c.market.seasonMultiplier}×)<br/><strong>رضا العملاء:</strong> ${Math.round(c.operations.customerSatisfaction)}%</div>
    `;
    document.getElementById('btn-save-market').addEventListener('click', async () => {
      showToast(Engine.performAction(currentCompany, 'set_pricing_marketing', {
        unitPrice: document.getElementById('mkt-price').value,
        dailyMarketingBudget: document.getElementById('mkt-budget').value
      }).message);
      await autoSave(); renderAllGameViews();
    });

    const shares = [{ name: c.name, share: c.operations.marketShare, isPlayer: true }].concat(c.market.competitors.map((cp) => ({ name: cp.name, share: cp.marketShare, isPlayer: false })));
    document.getElementById('chart-market-share').innerHTML = shares.map((s) => `
      <div style="margin-bottom:8px;">
        <div style="display:flex;justify-content:space-between;font-size:0.85rem;"><strong>${s.name}</strong><span>${s.share}%</span></div>
        <div class="progress-bar"><div class="progress-fill" style="width:${Math.min(100, s.share)}%; background:${s.isPlayer ? '#15803d' : '#64748b'}"></div></div>
      </div>
    `).join('');
    document.getElementById('competitors-table').innerHTML = `<table><thead><tr><th>المنافس</th><th>السعر</th><th>الجودة</th></tr></thead><tbody>${c.market.competitors.map((cp) => `<tr><td>${cp.name}</td><td>${fmt(cp.price)}</td><td>${cp.quality}%</td></tr>`).join('')}</tbody></table>`;
  }

  function renderInvestments() {
    const c = currentCompany;
    document.getElementById('invest-internal-list').innerHTML = `
      <div class="item-card"><div class="item-card-header"><strong>تحديث المعدات ورفع الطاقة (+25%)</strong><span class="badge badge-info">45,000 | 2 س</span></div><p class="muted">يزيد الأصول الثابتة ويخفض تكلفة الوحدة بنسبة 3%.</p><button class="btn btn-sm btn-primary" data-inv="buy_equipment">تنفيذ الاستثمار</button></div>
      <div class="item-card mt-8"><div class="item-card-header"><strong>البحث والتطوير وتحسين المنتج</strong><span class="badge badge-info">30,000 | 2 س</span></div><p class="muted">المستوى الحالي: ${c.operations.rdLevel} | الجودة: ${c.operations.qualityScore}/100.</p><button class="btn btn-sm btn-primary" data-inv="invest_rd">تمويل البحث والتطوير</button></div>
      <div class="item-card mt-8"><div class="item-card-header"><strong>افتتاح فرع جديد والتوسع</strong><span class="badge badge-warning">150,000 | 3 س</span></div><p class="muted">الفروع الحالية: ${c.operations.branchesCount}. يوسع الطاقة 45% ويرفع التكلفة الثابتة.</p><button class="btn btn-sm btn-secondary" data-inv="open_branch">افتتاح فرع</button></div>
    `;
    document.querySelectorAll('[data-inv]').forEach((btn) => btn.addEventListener('click', async () => {
      const res = Engine.performAction(currentCompany, btn.dataset.inv, {});
      showToast(res.message); if (res.ok) { await autoSave(); renderAllGameViews(); }
    }));

    const portfolioHtml = c.investments.externalPortfolio.map((p) => {
      const diff = p.currentValue - p.principal;
      return `<div class="item-card mt-8"><div class="item-card-header"><strong>${p.name}</strong><span class="badge ${diff >= 0 ? 'badge-success' : 'badge-danger'}">${diff >= 0 ? '+' : ''}${fmt(diff)}</span></div><div class="muted">الأصل المستثمر: ${fmt(p.principal)} | القيمة الحالية: ${fmt(p.currentValue)}</div><button class="btn btn-sm btn-outline mt-8" data-liq="${p.id}">تسييل واسترداد النقدية</button></div>`;
    }).join('') || '<div class="muted">لا توجد استثمارات خارجية نشطة.</div>';

    document.getElementById('invest-external-list').innerHTML = `
      <div class="item-card"><strong>الاستثمار في شركات وأصول خارجية (عوائد غير مضمونة)</strong>
        <div class="btn-group mt-8">
          <button class="btn btn-sm btn-outline" data-ext="low" data-name="صكوك وأذون سيولة منخفضة المخاطر">منخفض المخاطر (40,000)</button>
          <button class="btn btn-sm btn-primary" data-ext="medium" data-name="حصة في شركة إمداد متوسطة المخاطر">متوسط المخاطر (40,000)</button>
          <button class="btn btn-sm btn-warning" data-ext="high" data-name="شركة تقنية ناشئة عالية المخاطر">عالي المخاطر (40,000)</button>
        </div>
      </div>${portfolioHtml}`;
    document.querySelectorAll('[data-ext]').forEach((btn) => btn.addEventListener('click', async () => {
      const res = Engine.performAction(currentCompany, 'external_invest', { amount: 40000, riskLevel: btn.dataset.ext, name: btn.dataset.name });
      showToast(res.message); if (res.ok) { await autoSave(); renderAllGameViews(); }
    }));
    document.querySelectorAll('[data-liq]').forEach((btn) => btn.addEventListener('click', async () => {
      const res = Engine.performAction(currentCompany, 'liquidate_external_invest', { invId: btn.dataset.liq });
      showToast(res.message); if (res.ok) { await autoSave(); renderAllGameViews(); }
    }));
  }

  function renderEconSyncTab() {
    const c = currentCompany, ed = currentEconCache;
    const mods = EconSync.computeMacroModifiers(ed, c.sector, c.meta);
    document.getElementById('econ-sync-panel').innerHTML = `
      <div class="info-box mt-8">
        <strong>حالة المزامنة:</strong> ${ed.lastSyncStatus}<br/>
        <strong>آخر محاولة:</strong> ${ed.lastAttemptAt ? new Date(ed.lastAttemptAt).toLocaleString('ar-EG') : 'لم تتم بعد'} |
        <strong>آخر تحديث ناجح:</strong> ${ed.lastSuccessAt ? new Date(ed.lastSuccessAt).toLocaleString('ar-EG') : 'مرجعي مدمج'}
      </div>
      <h4 class="mt-16">1. بيانات اقتصادية حقيقية مؤكدة (Real Confirmed Data)</h4>
      <div class="econ-strip">
        ${Object.values(ed.confirmedIndicators).map((item) => `
          <div class="item-card">
            <span class="badge ${item.category === 'real_confirmed' ? 'badge-success' : 'badge-info'}">${item.category === 'real_confirmed' ? 'بيان حقيقي مؤكد' : 'استدلال تحليلي'}</span>
            <div class="mt-8"><strong>${item.label}</strong></div>
            <div class="kpi-value">${item.value} <small>${item.unit}</small></div>
            <div class="muted" style="font-size:0.78rem">المصدر: ${item.source}<br/>تاريخ البيان: ${item.sourceDate} | الموثوقية: ${item.reliability}</div>
          </div>`).join('')}
      </div>
      <div class="grid-2 mt-16">
        <div class="item-card"><h4>2. تقديرات وتحليلات مبنية على البيانات</h4>${ed.analyticalEstimates.map((a) => `<p><strong>${a.title}:</strong> ${a.detail}</p>`).join('')}</div>
        <div class="item-card"><h4>3. توقعات مستقبلية غير مؤكدة</h4>${ed.uncertainForecasts.map((u) => `<p><strong>${u.title}:</strong> ${u.detail}</p>`).join('')}</div>
      </div>
      <div class="item-card mt-16"><h4>4. ترجمة الاقتصاد الحقيقي إلى معادلات شركتك (${c.sector.name})</h4><ul>${mods.explanations.map((line) => `<li>${line}</li>`).join('')}</ul></div>
    `;
  }

  function renderReports() {
    const c = currentCompany, ev = c.evaluation;
    const axes = [['الإدارة المالية', ev.financial], ['إدارة الوقت', ev.timeManagement], ['اتخاذ القرارات', ev.decisionMaking], ['الموارد البشرية', ev.hr], ['التخطيط', ev.planning], ['إدارة المخاطر', ev.riskManagement], ['النمو والاستدامة', ev.sustainability]];
    document.getElementById('evaluation-panel').innerHTML = `
      <div class="kpi-card"><div class="kpi-label">الدرجة الإدارية الشاملة</div><div class="kpi-value">${ev.overall} / 100</div></div>
      ${axes.map(([label, score]) => `<div style="margin-top:10px;"><div style="display:flex;justify-content:space-between;font-size:0.86rem;"><span>${label}</span><strong>${score}%</strong></div><div class="progress-bar"><div class="progress-fill" style="width:${score}%"></div></div></div>`).join('')}`;

    const repEl = document.getElementById('monthly-reports-list');
    if (!c.monthlyReports.length) { repEl.innerHTML = '<div class="muted">يصدر أول تقرير تحليلي شامل في نهاية اليوم 30 من كل شهر.</div>'; return; }
    repEl.innerHTML = c.monthlyReports.map((r) => `
      <div class="item-card mt-8">
        <div class="item-card-header"><strong>تقرير الشهر ${r.month}</strong><span class="badge ${r.netProfit >= 0 ? 'badge-success' : 'badge-danger'}">صافي الربح: ${fmt(r.netProfit)}</span></div>
        <div class="muted">الإيرادات: ${fmt(r.revenue)} | المصروفات: ${fmt(r.expenses)} | الضرائب: ${fmt(r.tax)} | التقييم: ${r.overallScore}/100</div>
        <div class="mt-8"><strong>نقاط القوة:</strong> ${r.strengths.join(' ')}</div>
        <div><strong>أخطاء تحتاج تصحيحاً:</strong> ${r.mistakes.join(' ') || 'لا توجد أخطاء جوهرية.'}</div>
      </div>`).join('');
  }

  async function handleSync(isLobby) {
    showToast('جارٍ محاولة المزامنة مع المصادر الاقتصادية الرسمية...');
    const res = await EconSync.syncNow(currentEconCache);
    currentEconCache = res.data;
    try { await DB.saveEconCache(currentEconCache); } catch (e) {}
    updateConnectionBadges();
    if (isLobby) renderLobbyEconSummary(); else renderEconSyncTab();
    showToast(res.data.lastSyncStatus);
  }

  function displayTests(containerId) {
    const results = Tests.runAllTests();
    const el = document.getElementById(containerId);
    el.classList.remove('hidden');
    const passed = results.filter((r) => r.passed).length;
    el.innerHTML = `<div><strong>نتيجة اختبارات صحة المحرك (${passed}/${results.length} ناجح):</strong></div>`
      + results.map((r) => `<div style="margin-top:6px; color:${r.passed ? '#86efac' : '#fca5a5'}">${r.passed ? '✔' : '✘'} ${r.name} — <span style="color:#cbd5e1">${r.detail}</span></div>`).join('');
  }

  async function initApp() {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

    window.addEventListener('online', updateConnectionBadges);
    window.addEventListener('offline', updateConnectionBadges);
    initLobbyForm();
    renderLobbyEconSummary();
    updateConnectionBadges();

    document.querySelectorAll('#main-nav .nav-btn').forEach((btn) => btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      document.querySelectorAll('#main-nav .nav-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
      document.getElementById(`tab-${activeTab}`).classList.add('active');
    }));

    document.getElementById('btn-next-day').addEventListener('click', async () => {
      Engine.advanceDay(currentCompany, currentEconCache);
      await autoSave();
      renderAllGameViews();
    });
    document.getElementById('btn-refresh-candidates').addEventListener('click', async () => {
      const res = Engine.performAction(currentCompany, 'refresh_candidates', {});
      showToast(res.message); if (res.ok) { await autoSave(); renderAllGameViews(); }
    });
    document.getElementById('btn-back-lobby').addEventListener('click', backToLobby);
    document.getElementById('btn-lobby-sync').addEventListener('click', () => handleSync(true));
    document.getElementById('btn-game-sync').addEventListener('click', () => handleSync(false));
    document.getElementById('btn-run-tests-lobby').addEventListener('click', () => displayTests('lobby-tests-output'));
    document.getElementById('btn-run-tests-game').addEventListener('click', () => displayTests('game-tests-output'));

    document.getElementById('btn-export-save').addEventListener('click', () => {
      if (!currentCompany) return;
      const blob = new Blob([DB.exportCompanyJSON(currentCompany)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `${currentCompany.name}_save.json`; a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById('import-save-input').addEventListener('change', async (e) => {
      const file = e.target.files[0]; if (!file) return;
      try {
        const imported = DB.parseImportedJSON(await file.text());
        await DB.saveCompany(imported);
        await renderSavedCompanies();
        showToast(`تم استيراد شركة "${imported.name}" بنجاح.`);
      } catch (err) { alert(err.message); }
      e.target.value = '';
    });

    try {
      const cached = await DB.loadEconCache();
      if (cached) {
        currentEconCache = cached;
        EconSync.rebuildDerivedAnalysis(currentEconCache);
        renderLobbyEconSummary();
        updateConnectionBadges();
      }
    } catch (e) {}

    await renderSavedCompanies();

    if (navigator.onLine) {
      EconSync.syncNow(currentEconCache).then(async (res) => {
        if (res.ok) {
          currentEconCache = res.data;
          try { await DB.saveEconCache(currentEconCache); } catch (e) {}
          updateConnectionBadges();
          renderLobbyEconSummary();
        }
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initApp);
  else initApp();
})(window);
