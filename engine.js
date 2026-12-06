(function (global) {
  'use strict';

  function uid(prefix) { return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`; }
  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
  function clamp(val, min, max) { return Math.max(min, Math.min(max, val)); }

  function verifyAccountingInvariant(state) {
    const f = state.finance;
    const assets = round2(f.cash + f.fixedAssets + f.inventoryValue + f.receivables + f.externalInvestmentsValue);
    const liabPlusEq = round2(f.loans + f.accountsPayable + f.taxPayable + f.equityCapital + f.retainedEarnings);
    const diff = round2(assets - liabPlusEq);
    return { balanced: Math.abs(diff) < 1.0, diff, assets, liabilitiesPlusEquity: liabPlusEq };
  }

  function generateCandidates(sectorConfig, count) {
    const firstNames = ['أحمد', 'سارة', 'محمود', 'نور', 'خالد', 'مريم', 'عمر', 'ياسمين', 'طارق', 'دينا'];
    const lastNames = ['حسن', 'إبراهيم', 'منصور', 'سالم', 'عبدالله', 'الشريف', 'عثمان', 'فؤاد'];
    const depts = [
      { id: 'operations', name: 'العمليات والإنتاج' },
      { id: 'sales', name: 'المبيعات والتسويق' },
      { id: 'rd', name: 'التطوير والجودة' }
    ];
    const list = [];
    for (let i = 0; i < count; i++) {
      const skill = Math.floor(45 + Math.random() * 48);
      const exp = Math.floor(1 + (skill - 40) / 8);
      const monthlySalary = Math.round((4500 + skill * 85) / 100) * 100;
      const dept = depts[i % depts.length];
      list.push({
        id: uid('cand'),
        name: `${firstNames[Math.floor(Math.random() * firstNames.length)]} ${lastNames[Math.floor(Math.random() * lastNames.length)]}`,
        role: sectorConfig.initialStaffRole,
        department: dept.id, departmentName: dept.name,
        skill, experienceYears: exp, monthlySalary, morale: 80, fatigue: 10
      });
    }
    return list;
  }

  function createCompetitors(sectorConfig, difficultyId) {
    const diff = global.BizSim.Sectors.DIFFICULTIES[difficultyId];
    return ['شركة الرواد', 'مجموعة القمة', 'شركة المستقبل'].map((name, idx) => ({
      id: `comp_${idx + 1}`, name,
      price: round2(sectorConfig.basePrice * (0.94 + idx * 0.07)),
      quality: Math.round(58 + idx * 10 * diff.competitorAggression),
      marketingPower: round2(0.85 + idx * 0.2),
      marketShare: 26 - idx * 2,
      aggression: diff.competitorAggression
    }));
  }

  function createCompany(setup, econData) {
    const Sectors = global.BizSim.Sectors;
    const sectorConfig = Sectors.getSectorConfig(setup.sectorId, setup.customOverrides);
    const capital = Math.max(50000, Number(setup.initialCapital) || sectorConfig.recommendedCapital);
    const strat = Sectors.STRATEGIES[setup.strategy] || Sectors.STRATEGIES.balanced;
    const cust = Sectors.CUSTOMER_TYPES[setup.customerType] || Sectors.CUSTOMER_TYPES.b2c_mass;
    const initialPrice = round2(sectorConfig.basePrice * strat.priceOffset * cust.priceMult);

    const staff = generateCandidates(sectorConfig, 2).map((c, idx) => Object.assign({}, c, {
      id: uid('emp'),
      department: idx === 0 ? 'operations' : 'sales',
      departmentName: idx === 0 ? 'العمليات والإنتاج' : 'المبيعات والتسويق',
      overtimeEnabled: false
    }));

    const initialInventoryPurchase = sectorConfig.usesPhysicalInventory ? round2(capital * 0.12) : 0;
    const initialEquipmentPurchase = round2(capital * 0.15);
    const initialCash = round2(capital - initialInventoryPurchase - initialEquipmentPurchase);

    const state = {
      id: uid('company'),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      name: setup.name || 'شركتي الجديدة',
      meta: {
        sectorId: setup.sectorId,
        location: setup.location || 'egypt_cairo',
        customerType: setup.customerType || 'b2c_mass',
        strategy: setup.strategy || 'balanced',
        difficulty: setup.difficulty || 'realistic',
        customOverrides: setup.customOverrides || null
      },
      sector: sectorConfig,
      time: { day: 1, month: 1, totalDays: 1, hoursPerDay: 8.0, hoursLeft: 8.0, actionsToday: [] },
      finance: {
        cash: initialCash, fixedAssets: initialEquipmentPurchase,
        inventoryValue: initialInventoryPurchase, receivables: 0, externalInvestmentsValue: 0,
        loans: 0,
        loanInterestAnnual: econData ? econData.confirmedIndicators.interestRateBase.value / 100 : 0.24,
        accountsPayable: 0, taxPayable: 0, equityCapital: capital, retainedEarnings: 0, taxRate: 0.225,
        monthRevenue: 0, monthVariableCost: 0, monthFixedCost: 0, monthMarketingCost: 0,
        monthInterestExpense: 0, monthDepreciation: 0, monthOtherLoss: 0, monthInvestmentGain: 0,
        consecutiveDistressDays: 0
      },
      operations: {
        unitPrice: initialPrice, dailyMarketingBudget: round2(capital * 0.0015),
        qualityScore: 60, reputation: 60, capacityMultiplier: 1.0, efficiencyBonus: 0,
        branchesCount: 1, rdLevel: 1, marketShare: 18, customerSatisfaction: 72
      },
      hr: { staff, candidates: generateCandidates(sectorConfig, 4), lastTrainingDay: 0 },
      market: {
        competitors: createCompetitors(sectorConfig, setup.difficulty || 'realistic'),
        seasonMultiplier: 1.0, seasonLabel: 'موسم اعتيادي'
      },
      orders: [], inbox: [], investments: { externalPortfolio: [] },
      processedEconEvents: [], history: [], monthlyReports: [],
      activityLog: [
        `تم تأسيس "${setup.name}" في نشاط "${sectorConfig.name}" برأس مال ${capital.toLocaleString('ar-EG')}.`,
        `تم تجهيز أصول أولية بقيمة ${initialEquipmentPurchase.toLocaleString('ar-EG')} وتوظيف ${staff.length} موظفين.`
      ],
      evaluation: { financial: 65, timeManagement: 70, decisionMaking: 65, hr: 70, planning: 65, riskManagement: 70, sustainability: 68, overall: 68 },
      stats: { ordersCompleted: 0, ordersLate: 0, decisionsMade: 0, decisionsIgnored: 0, delegationsUsed: 0 },
      status: 'active', bankruptReason: null
    };

    state.orders.push(createClientOrder(state));
    state.inbox.push(createInitialWelcomeMemo(state));
    if (econData) checkAndAttachRealEconMemo(state, econData);
    return state;
  }

  function createClientOrder(state) {
    const qty = Math.max(2, Math.round(state.sector.baseDailyDemand * (0.8 + Math.random() * 1.1)));
    const offerPrice = round2(state.operations.unitPrice * (0.95 + Math.random() * 0.15));
    const deadlineDays = 2 + Math.floor(Math.random() * 3);
    return {
      id: uid('ord'),
      clientName: ['شركة النيل التجارية', 'مجموعة الأمل', 'عميل مؤسسي خاص', 'تعاقد توريد مباشر'][Math.floor(Math.random() * 4)],
      units: qty, unitPrice: offerPrice, totalValue: round2(qty * offerPrice),
      deadlineTotalDay: state.time.totalDays + deadlineDays, daysRemaining: deadlineDays,
      penaltyFee: round2(qty * offerPrice * 0.15), progress: 0
    };
  }

  function createInitialWelcomeMemo(state) {
    return {
      id: uid('memo'), day: state.time.totalDays, category: 'simulated_event',
      sender: 'مدير العمليات', title: 'خطة التشغيل للأسبوع الأول وتجهيز الموردين',
      body: 'مع بدء العمل الفعلي، يعرض أحد الموردين اتفاقية توريد ثابتة لمدة شهر مقابل دفعة مقدمة صغيرة، أو يمكننا الشراء بالأسعار الفورية المتغيرة.',
      urgency: 'normal', timeCost: 1.0, resolved: false, chosenText: null,
      options: [
        { label: 'توقيع عقد توريد ثابت (يخفض تقلب التكلفة 8% بتكلفة فورية 6,000)', risk: 'مخاطرة منخفضة – يستهلك سيولة فورية لكنه يحمي الهامش.', effect: 'lock_supplier' },
        { label: 'الشراء الفوري من السوق المفتوح (لا تكلفة مقدمة)', risk: 'مخاطرة متوسطة – تتأثر فوراً بأي موجة تضخم أو سعر صرف.', effect: 'spot_market' }
      ]
    };
  }

  function checkAndAttachRealEconMemo(state, econData) {
    if (!econData || !Array.isArray(econData.detectedRealEvents)) return;
    econData.detectedRealEvents.forEach((ev) => {
      if (state.processedEconEvents.includes(ev.id)) return;
      state.processedEconEvents.push(ev.id);
      const isDirectlyAffected = ev.affectedSectors.includes(state.meta.sectorId);
      const impactText = isDirectlyAffected
        ? 'نشاط شركتك ضمن القطاعات الأكثر حساسية لهذا المتغير.'
        : 'تأثيره على قطاعك غير مباشر عبر القوة الشرائية العامة وتكلفة التمويل.';

      state.inbox.unshift({
        id: uid('econ_memo'), day: state.time.totalDays, category: 'real_world_report',
        sender: 'وحدة الرصد الاقتصادي الحقيقي', title: ev.title,
        body: `${ev.summary} | المصدر: ${ev.source} (${ev.eventDate}). ${impactText}`,
        urgency: isDirectlyAffected ? 'high' : 'normal',
        timeCost: 1.0, resolved: false, chosenText: null,
        options: [
          { label: 'مراجعة الأسعار وتقليص المصروفات غير الضرورية فوراً (+3% سعر، -10% تسويق)', risk: 'يضغط قليلاً على المبيعات لكنه يحمي السيولة والهامش.', effect: 'econ_defensive' },
          { label: 'استغلال الموقف لزيادة الحصة السوقية وتثبيت السعر (+15% تسويق)', risk: 'يرفع التكاليف في المدى القصير مقابل كسب عملاء من المنافسين.', effect: 'econ_offensive' },
          { label: 'الإبقاء على الخطة الحالية ومراقبة المؤشرات', risk: 'لا يستهلك وقتاً أو سيولة إضافية لكنه يعرض الهامش للتغير.', effect: 'econ_hold' }
        ]
      });
    });
  }

  function addLog(state, text) {
    state.activityLog.unshift(`[ش${state.time.month}-ي${state.time.day}] ${text}`);
    if (state.activityLog.length > 60) state.activityLog.length = 60;
  }

  function spendCashSafe(state, amount, expenseBucketField) {
    const val = round2(Math.max(0, amount));
    if (val === 0) return;
    const f = state.finance;
    if (f.cash >= val) f.cash = round2(f.cash - val);
    else {
      const unpaid = round2(val - f.cash);
      f.cash = 0;
      f.accountsPayable = round2(f.accountsPayable + unpaid);
    }
    f.retainedEarnings = round2(f.retainedEarnings - val);
    if (expenseBucketField && typeof f[expenseBucketField] === 'number') {
      f[expenseBucketField] = round2(f[expenseBucketField] + val);
    }
  }

  function earnRevenueSafe(state, totalAmount, creditRatio) {
    const total = round2(Math.max(0, totalAmount));
    if (total === 0) return;
    const f = state.finance;
    const creditPart = round2(total * clamp(creditRatio || 0, 0, 0.8));
    const cashPart = round2(total - creditPart);
    f.cash = round2(f.cash + cashPart);
    f.receivables = round2(f.receivables + creditPart);
    f.retainedEarnings = round2(f.retainedEarnings + total);
    f.monthRevenue = round2(f.monthRevenue + total);
  }

  function performAction(state, actionType, payload) {
    if (state.status !== 'active') return { ok: false, message: 'الشركة متوقفة عن النشاط.' };
    const t = state.time;
    function consumeHours(hrs) {
      if (t.hoursLeft < hrs) return false;
      t.hoursLeft = round2(t.hoursLeft - hrs);
      return true;
    }

    switch (actionType) {
      case 'work_on_order': {
        const order = state.orders.find((o) => o.id === payload.orderId);
        if (!order) return { ok: false, message: 'الطلب غير موجود.' };
        const hrs = payload.delegate ? 0.5 : 2.0;
        if (!consumeHours(hrs)) return { ok: false, message: `لا توجد ساعات كافية (تحتاج ${hrs} ساعة).` };
        const staffAvgSkill = state.hr.staff.length ? state.hr.staff.reduce((s, e) => s + e.skill, 0) / state.hr.staff.length : 40;
        const gain = payload.delegate ? Math.round(35 + staffAvgSkill * 0.45) : 60;
        if (payload.delegate) state.stats.delegationsUsed++;
        order.progress = Math.min(100, order.progress + gain);

        if (order.progress >= 100) {
          const cust = global.BizSim.Sectors.CUSTOMER_TYPES[state.meta.customerType];
          const cogs = round2(order.totalValue * state.sector.variableCostRatio * 0.9);
          earnRevenueSafe(state, order.totalValue, cust ? cust.creditShare : 0.25);
          if (state.finance.inventoryValue >= cogs) {
            state.finance.inventoryValue = round2(state.finance.inventoryValue - cogs);
            state.finance.retainedEarnings = round2(state.finance.retainedEarnings - cogs);
            state.finance.monthVariableCost = round2(state.finance.monthVariableCost + cogs);
          } else {
            spendCashSafe(state, cogs, 'monthVariableCost');
          }
          state.orders = state.orders.filter((o) => o.id !== order.id);
          state.stats.ordersCompleted++;
          state.operations.reputation = clamp(state.operations.reputation + 2, 0, 100);
          addLog(state, `تم تسليم طلب "${order.clientName}" بقيمة ${order.totalValue.toLocaleString('ar-EG')} في الموعد.`);
          return { ok: true, message: `تم إنجاز وتسليم الطلب بنجاح (+${order.totalValue.toLocaleString('ar-EG')}).` };
        }
        addLog(state, `تقدم العمل على طلب "${order.clientName}" إلى ${order.progress}%.`);
        return { ok: true, message: `ارتفعت نسبة إنجاز الطلب إلى ${order.progress}%.` };
      }
      case 'team_meeting': {
        if (!consumeHours(1.5)) return { ok: false, message: 'تحتاج 1.5 ساعة لعقد اجتماع الفريق.' };
        state.hr.staff.forEach((e) => { e.morale = clamp(e.morale + 5, 0, 100); e.fatigue = clamp(e.fatigue - 3, 0, 100); });
        addLog(state, 'عقدت اجتماع تنسيق مع الفريق، ارتفع الرضا الوظيفي وتنظمت المهام.');
        return { ok: true, message: 'تم عقد الاجتماع وتحسّن انسجام الفريق.' };
      }
      case 'collect_receivables': {
        if (state.finance.receivables <= 10) return { ok: false, message: 'لا توجد مستحقات لدى العملاء للتحصيل.' };
        if (!consumeHours(1.5)) return { ok: false, message: 'تحتاج 1.5 ساعة لمتابعة التحصيل.' };
        const collected = round2(state.finance.receivables * 0.75);
        state.finance.receivables = round2(state.finance.receivables - collected);
        state.finance.cash = round2(state.finance.cash + collected);
        addLog(state, `تم تحصيل ${collected.toLocaleString('ar-EG')} من مستحقات العملاء.`);
        return { ok: true, message: `تم تحصيل ${collected.toLocaleString('ar-EG')} نقداً.` };
      }
      case 'buy_inventory': {
        const amount = Number(payload.amount) || 25000;
        if (state.finance.cash < amount) return { ok: false, message: 'السيولة النقدية لا تكفي لشراء هذا المخزون.' };
        if (!consumeHours(1.0)) return { ok: false, message: 'تحتاج ساعة واحدة لإتمام التوريد.' };
        state.finance.cash = round2(state.finance.cash - amount);
        state.finance.inventoryValue = round2(state.finance.inventoryValue + amount);
        addLog(state, `تم شراء مخزون ومواد خام بقيمة ${amount.toLocaleString('ar-EG')}.`);
        return { ok: true, message: `تم تعزيز المخزون بقيمة ${amount.toLocaleString('ar-EG')}.` };
      }
      case 'pay_payables': {
        if (state.finance.accountsPayable <= 0) return { ok: false, message: 'لا توجد التزامات متأخرة.' };
        const payAmt = Math.min(state.finance.cash, state.finance.accountsPayable);
        if (payAmt <= 0) return { ok: false, message: 'لا توجد سيولة نقدية كافية حالياً.' };
        state.finance.cash = round2(state.finance.cash - payAmt);
        state.finance.accountsPayable = round2(state.finance.accountsPayable - payAmt);
        addLog(state, `تم سداد ${payAmt.toLocaleString('ar-EG')} من المستحقات المتأخرة.`);
        return { ok: true, message: `تم سداد ${payAmt.toLocaleString('ar-EG')} من الالتزامات.` };
      }
      case 'hire_candidate': {
        const cand = state.hr.candidates.find((c) => c.id === payload.candidateId);
        if (!cand) return { ok: false, message: 'المرشح غير متاح.' };
        if (!consumeHours(1.5)) return { ok: false, message: 'تحتاج 1.5 ساعة لإجراء المقابلة والتعيين.' };
        const onboardingCost = round2(cand.monthlySalary * 0.25);
        if (state.finance.cash < onboardingCost) return { ok: false, message: `تحتاج ${onboardingCost} نقداً لتكاليف التعيين.` };
        spendCashSafe(state, onboardingCost, 'monthFixedCost');
        const newEmp = Object.assign({}, cand, { id: uid('emp'), overtimeEnabled: false });
        state.hr.staff.push(newEmp);
        state.hr.candidates = state.hr.candidates.filter((c) => c.id !== cand.id);
        addLog(state, `تم تعيين ${newEmp.name} في قسم ${newEmp.departmentName} براتب شهري ${newEmp.monthlySalary}.`);
        return { ok: true, message: `انضم ${newEmp.name} إلى الفريق.` };
      }
      case 'refresh_candidates': {
        if (!consumeHours(1.0)) return { ok: false, message: 'تحتاج ساعة واحدة للبحث عن مرشحين.' };
        state.hr.candidates = generateCandidates(state.sector, 4);
        return { ok: true, message: 'تم تحديث قائمة المرشحين المتاحين.' };
      }
      case 'train_employee': {
        const emp = state.hr.staff.find((e) => e.id === payload.empId);
        if (!emp) return { ok: false, message: 'الموظف غير موجود.' };
        const cost = 3500;
        if (state.finance.cash < cost) return { ok: false, message: `التدريب يكلف ${cost} نقداً.` };
        if (!consumeHours(1.0)) return { ok: false, message: 'تحتاج ساعة لتنسيق التدريب.' };
        spendCashSafe(state, cost, 'monthFixedCost');
        emp.skill = clamp(emp.skill + 8, 0, 100);
        emp.morale = clamp(emp.morale + 6, 0, 100);
        addLog(state, `تم تدريب ${emp.name} (المهارة الآن ${emp.skill}%).`);
        return { ok: true, message: `ارتفعت مهارة ${emp.name} إلى ${emp.skill}%.` };
      }
      case 'fire_employee': {
        if (state.hr.staff.length <= 1) return { ok: false, message: 'لا يمكن تسريح آخر موظف قبل إغلاق العمليات.' };
        const emp = state.hr.staff.find((e) => e.id === payload.empId);
        if (!emp) return { ok: false, message: 'الموظف غير موجود.' };
        if (!consumeHours(1.0)) return { ok: false, message: 'تحتاج ساعة لإنهاء إجراءات الفصل.' };
        const severance = round2(emp.monthlySalary * 0.5);
        spendCashSafe(state, severance, 'monthFixedCost');
        state.hr.staff = state.hr.staff.filter((e) => e.id !== emp.id);
        state.hr.staff.forEach((e) => { e.morale = clamp(e.morale - 12, 0, 100); });
        addLog(state, `تم تسريح ${emp.name} مع صرف تعويض ${severance}، وانخفضت معنويات الفريق.`);
        return { ok: true, message: `تم إنهاء خدمة ${emp.name}.` };
      }
      case 'change_dept': {
        const emp = state.hr.staff.find((e) => e.id === payload.empId);
        if (!emp) return { ok: false, message: 'الموظف غير موجود.' };
        const map = { operations: 'العمليات والإنتاج', sales: 'المبيعات والتسويق', rd: 'التطوير والجودة' };
        emp.department = payload.department;
        emp.departmentName = map[payload.department] || 'العمليات والإنتاج';
        return { ok: true, message: `تم نقل ${emp.name} إلى ${emp.departmentName}.` };
      }
      case 'toggle_overtime': {
        const emp = state.hr.staff.find((e) => e.id === payload.empId);
        if (!emp) return { ok: false, message: 'الموظف غير موجود.' };
        emp.overtimeEnabled = !emp.overtimeEnabled;
        return { ok: true, message: emp.overtimeEnabled ? `تم تفعيل ساعات إضافية لـ ${emp.name}` : `تم إيقاف العمل الإضافي لـ ${emp.name}` };
      }
      case 'set_pricing_marketing': {
        state.operations.unitPrice = Math.max(10, round2(Number(payload.unitPrice)));
        state.operations.dailyMarketingBudget = Math.max(0, round2(Number(payload.dailyMarketingBudget)));
        addLog(state, `تعديل السعر إلى ${state.operations.unitPrice} وميزانية التسويق اليومية إلى ${state.operations.dailyMarketingBudget}.`);
        return { ok: true, message: 'تم تحديث سياسة التسعير والتسويق.' };
      }
      case 'take_loan': {
        const amount = Math.max(10000, Math.min(2000000, Number(payload.amount) || 0));
        const maxAllowed = Math.max(50000, (state.finance.equityCapital + state.finance.retainedEarnings) * 1.5);
        if (state.finance.loans + amount > maxAllowed) return { ok: false, message: 'رفض البنك الطلب: تجاوزت حد الائتمان المسموح نسبة لحقوق الملكية.' };
        if (!consumeHours(1.5)) return { ok: false, message: 'تحتاج 1.5 ساعة لإنهاء ملف التمويل البنكي.' };
        state.finance.cash = round2(state.finance.cash + amount);
        state.finance.loans = round2(state.finance.loans + amount);
        addLog(state, `تم الحصول على قرض بنكي بقيمة ${amount.toLocaleString('ar-EG')} بفائدة سنوية ${(state.finance.loanInterestAnnual * 100).toFixed(1)}%.`);
        return { ok: true, message: `تم إيداع مبلغ القرض ${amount.toLocaleString('ar-EG')} في الخزينة.` };
      }
      case 'repay_loan': {
        const amount = Math.min(state.finance.loans, Number(payload.amount) || 0);
        if (amount <= 0) return { ok: false, message: 'لا يوجد رصيد قروض للسداد.' };
        if (state.finance.cash < amount) return { ok: false, message: 'النقدية غير كافية لسداد هذا المبلغ.' };
        state.finance.cash = round2(state.finance.cash - amount);
        state.finance.loans = round2(state.finance.loans - amount);
        addLog(state, `تم سداد ${amount.toLocaleString('ar-EG')} من أصل القروض.`);
        return { ok: true, message: `تم سداد ${amount.toLocaleString('ar-EG')} من الديون.` };
      }
      case 'buy_equipment': {
        const cost = 45000;
        if (state.finance.cash < cost) return { ok: false, message: `تحتاج ${cost.toLocaleString('ar-EG')} نقداً لشراء المعدات.` };
        if (!consumeHours(2.0)) return { ok: false, message: 'تحتاج ساعتين لاعتماد وشراء المعدات.' };
        state.finance.cash = round2(state.finance.cash - cost);
        state.finance.fixedAssets = round2(state.finance.fixedAssets + cost);
        state.operations.capacityMultiplier = round2(state.operations.capacityMultiplier + 0.25);
        state.operations.efficiencyBonus = round2(state.operations.efficiencyBonus + 0.03);
        addLog(state, 'شراء معدات جديدة: ارتفعت الطاقة الإنتاجية 25% وتحسنت الكفاءة.');
        return { ok: true, message: 'تمت إضافة المعدات إلى الأصول الثابتة.' };
      }
      case 'invest_rd': {
        const cost = 30000;
        if (state.finance.cash < cost) return { ok: false, message: `تحتاج ${cost.toLocaleString('ar-EG')} لتمويل البحث والتطوير.` };
        if (!consumeHours(2.0)) return { ok: false, message: 'تحتاج ساعتين لمراجعة خطة البحث والتطوير.' };
        spendCashSafe(state, cost, 'monthFixedCost');
        state.operations.rdLevel++;
        state.operations.qualityScore = clamp(state.operations.qualityScore + 7, 0, 100);
        addLog(state, `استثمار في البحث والتطوير: ارتفع مستوى الجودة إلى ${state.operations.qualityScore}%.`);
        return { ok: true, message: 'نجح مشروع التحسين وارتفعت جودة المنتج.' };
      }
      case 'open_branch': {
        const cost = 150000;
        if (state.finance.cash < cost) return { ok: false, message: `افتتاح فرع جديد يتطلب ${cost.toLocaleString('ar-EG')} نقداً.` };
        if (!consumeHours(3.0)) return { ok: false, message: 'تحتاج 3 ساعات للتخطيط لافتتاح الفرع.' };
        state.finance.cash = round2(state.finance.cash - cost);
        state.finance.fixedAssets = round2(state.finance.fixedAssets + cost);
        state.operations.branchesCount++;
        state.operations.capacityMultiplier = round2(state.operations.capacityMultiplier + 0.45);
        addLog(state, `افتتاح الفرع رقم ${state.operations.branchesCount}! توسعت القدرة الاستيعابية وزادت التكاليف الثابتة.`);
        return { ok: true, message: `تم افتتاح الفرع رقم ${state.operations.branchesCount}.` };
      }
      case 'external_invest': {
        const amount = Number(payload.amount) || 40000;
        if (state.finance.cash < amount) return { ok: false, message: 'السيولة النقدية لا تكفي لهذا الاستثمار.' };
        if (!consumeHours(1.5)) return { ok: false, message: 'تحتاج 1.5 ساعة لدراسة الفرصة الاستثمارية.' };
        state.finance.cash = round2(state.finance.cash - amount);
        state.finance.externalInvestmentsValue = round2(state.finance.externalInvestmentsValue + amount);
        state.investments.externalPortfolio.push({
          id: uid('ext'), name: payload.name || 'حصة في شركة ناشئة / أصل مالي',
          principal: amount, currentValue: amount, riskLevel: payload.riskLevel || 'medium',
          expectedDailyMean: payload.riskLevel === 'high' ? 0.0018 : payload.riskLevel === 'low' ? 0.0006 : 0.0011,
          volatility: payload.riskLevel === 'high' ? 0.025 : payload.riskLevel === 'low' ? 0.003 : 0.012
        });
        addLog(state, `استثمار خارجي بقيمة ${amount.toLocaleString('ar-EG')} في "${payload.name}".`);
        return { ok: true, message: 'تم تنفيذ الاستثمار الخارجي (العوائد غير مضمونة).' };
      }
      case 'liquidate_external_invest': {
        const inv = state.investments.externalPortfolio.find((x) => x.id === payload.invId);
        if (!inv) return { ok: false, message: 'الاستثمار غير موجود.' };
        state.finance.cash = round2(state.finance.cash + inv.currentValue);
        state.finance.externalInvestmentsValue = round2(Math.max(0, state.finance.externalInvestmentsValue - inv.currentValue));
        state.investments.externalPortfolio = state.investments.externalPortfolio.filter((x) => x.id !== inv.id);
        addLog(state, `تسييل استثمار "${inv.name}" واسترداد ${inv.currentValue.toLocaleString('ar-EG')} نقداً.`);
        return { ok: true, message: `تم تسييل الأصل وإيداع ${inv.currentValue.toLocaleString('ar-EG')}.` };
      }
      default: return { ok: false, message: 'إجراء غير معروف.' };
    }
  }

  function resolveDecision(state, memoId, optionIndex) {
    const memo = state.inbox.find((m) => m.id === memoId);
    if (!memo || memo.resolved) return { ok: false, message: 'هذه الرسالة حُسمت بالفعل.' };
    const opt = memo.options[optionIndex];
    if (!opt) return { ok: false, message: 'خيار غير صالح.' };

    const timeNeeded = memo.timeCost || 1.0;
    if (state.time.hoursLeft < timeNeeded) return { ok: false, message: `لا توجد ساعات كافية اليوم (يتطلب القرار ${timeNeeded} ساعة).` };
    if (opt.effect === 'buy_machine_memo' && state.finance.cash < 40000) {
      return { ok: false, message: 'السيولة النقدية لا تكفي لشراء الآلة (40,000).' };
    }

    state.time.hoursLeft = round2(state.time.hoursLeft - timeNeeded);
    memo.resolved = true;
    memo.chosenText = opt.label;
    state.stats.decisionsMade++;

    switch (opt.effect) {
      case 'lock_supplier':
        spendCashSafe(state, 6000, 'monthFixedCost');
        state.operations.efficiencyBonus = round2(state.operations.efficiencyBonus + 0.06);
        break;
      case 'econ_defensive':
        state.operations.unitPrice = round2(state.operations.unitPrice * 1.03);
        state.operations.dailyMarketingBudget = round2(state.operations.dailyMarketingBudget * 0.90);
        break;
      case 'econ_offensive':
        state.operations.dailyMarketingBudget = round2(state.operations.dailyMarketingBudget * 1.15);
        state.operations.reputation = clamp(state.operations.reputation + 2, 0, 100);
        break;
      case 'approve_raise':
        state.hr.staff.forEach((e) => { e.monthlySalary = Math.round(e.monthlySalary * 1.10); e.morale = clamp(e.morale + 10, 0, 100); });
        break;
      case 'reject_raise':
        state.hr.staff.forEach((e) => { e.morale = clamp(e.morale - 12, 0, 100); });
        break;
      case 'buy_machine_memo':
        state.finance.cash = round2(state.finance.cash - 40000);
        state.finance.fixedAssets = round2(state.finance.fixedAssets + 40000);
        state.operations.capacityMultiplier = round2(state.operations.capacityMultiplier + 0.22);
        break;
      case 'accept_big_contract': {
        const units = Math.round(state.sector.baseDailyDemand * 2.5);
        const unitPrice = round2(state.operations.unitPrice * 1.08);
        state.orders.push({
          id: uid('ord'), clientName: 'عميل استراتيجي (عقد خاص)', units, unitPrice,
          totalValue: round2(units * unitPrice), deadlineTotalDay: state.time.totalDays + 3,
          daysRemaining: 3, penaltyFee: 12000, progress: 0
        });
        break;
      }
      case 'match_competitor_price':
        state.operations.unitPrice = round2(state.operations.unitPrice * 0.92);
        break;
      case 'boost_quality_ad':
        spendCashSafe(state, 8000, 'monthMarketingCost');
        state.operations.reputation = clamp(state.operations.reputation + 5, 0, 100);
        break;
      default: break;
    }

    addLog(state, `قرار إداري في "${memo.title}": ${opt.label}`);
    return { ok: true, message: 'تم تنفيذ قرارك وتسجيل نتائجه.' };
  }

  function maybeGenerateDailyDecision(state, diff) {
    if (state.inbox.filter((m) => !m.resolved).length >= 5) return;
    if (Math.random() > 0.35 * diff.crisisFreq) return;
    const templates = [
      {
        sender: 'مدير الموارد البشرية', title: 'طلب زيادة رواتب من الفريق الأساسي',
        body: 'يطلب بعض الموظفين زيادة بنسبة 10% لمواكبة تكاليف المعيشة، مع تحذير من تراجع الحماس إذا رُفض الطلب.', urgency: 'normal',
        options: [
          { label: 'الموافقة على زيادة 10% في الرواتب', risk: 'يرفع المصروفات الثابتة، لكنه يرفع الرضا الوظيفي والإنتاجية.', effect: 'approve_raise' },
          { label: 'رفض الزيادة وتأجيل المراجعة لنهاية الربع', risk: 'يوفر التكاليف، لكنه يخفض معنويات الفريق.', effect: 'reject_raise' }
        ]
      },
      {
        sender: 'مدير الإنتاج', title: 'عرض شراء آلة/تجهيز إضافي بخصم مؤقت',
        body: 'يتوفر تجهيز جديد بسعر 40,000 يرفع الطاقة الإنتاجية بنسبة 22%.', urgency: 'normal',
        options: [
          { label: 'شراء التجهيز نقداً (40,000)', risk: 'يقلص السيولة الحالية مقابل نمو القدرة التشغيلية.', effect: 'buy_machine_memo' },
          { label: 'تأجيل الشراء للحفاظ على السيولة', risk: 'قد يحد من قدرتنا على تلبية الذروة الموسمية.', effect: 'econ_hold' }
        ]
      },
      {
        sender: 'إدارة المبيعات', title: 'عرض عقد عاجل من عميل كبير',
        body: 'يرغب عميل رئيسي في توريد كمية كبيرة خلال 3 أيام بسعر مميز (+8%)، لكن التأخير يفرض غرامة 12,000.', urgency: 'high',
        options: [
          { label: 'قبول العقد وإضافته لجدول المهام العاجلة', risk: 'يتطلب تخصيص ساعات عمل يومية لإنجازه قبل الموعد.', effect: 'accept_big_contract' },
          { label: 'الاعتذار عن العقد لتفادي الضغط والغرامات', risk: 'فرصة ضائعة لكنه يحمي جدول الوقت الحالي.', effect: 'econ_hold' }
        ]
      },
      {
        sender: 'مراقبة السوق', title: 'منافس رئيسي خفّض أسعاره لجذب العملاء',
        body: 'أطلق أحد المنافسين حملة خصومات، مما يهدد حصتنا السوقية هذا الأسبوع.', urgency: 'high',
        options: [
          { label: 'خفض السعر بنسبة 8% للمنافسة المباشرة', risk: 'يحافظ على الحصة السوقية لكنه يقلص هامش الربح.', effect: 'match_competitor_price' },
          { label: 'إطلاق حملة إبراز الجودة والخدمة (تكلفة 8,000)', risk: 'يحافظ على السعر ويرفع السمعة بتكلفة نقدية.', effect: 'boost_quality_ad' },
          { label: 'تجاهل الحملة والتركيز على العملاء الحاليين', risk: 'قد نفقد جزءاً من الطلب لصالح المنافس.', effect: 'econ_hold' }
        ]
      }
    ];
    const pick = templates[Math.floor(Math.random() * templates.length)];
    state.inbox.unshift(Object.assign({ id: uid('memo'), day: state.time.totalDays, category: 'simulated_event', timeCost: 1.0, resolved: false, chosenText: null }, pick));
  }

  function advanceDay(state, econData) {
    if (state.status !== 'active') return state;
    const Sectors = global.BizSim.Sectors;
    const diff = Sectors.DIFFICULTIES[state.meta.difficulty] || Sectors.DIFFICULTIES.realistic;
    const loc = Sectors.LOCATIONS[state.meta.location] || Sectors.LOCATIONS.egypt_cairo;
    const cust = Sectors.CUSTOMER_TYPES[state.meta.customerType] || Sectors.CUSTOMER_TYPES.b2c_mass;
    const econMods = econData
      ? global.BizSim.EconSync.computeMacroModifiers(econData, state.sector, state.meta)
      : { variableCostMultiplier: 1, fixedCostMultiplier: 1, demandMultiplier: 1, loanRateAnnual: 0.24 };

    state.finance.loanInterestAnnual = econMods.loanRateAnnual;

    state.orders.forEach((o) => { o.daysRemaining--; });
    const overdue = state.orders.filter((o) => o.daysRemaining < 0);
    overdue.forEach((o) => {
      spendCashSafe(state, o.penaltyFee, 'monthOtherLoss');
      state.operations.reputation = clamp(state.operations.reputation - 5, 0, 100);
      state.operations.customerSatisfaction = clamp(state.operations.customerSatisfaction - 7, 0, 100);
      state.stats.ordersLate++;
      addLog(state, `تأخر تسليم طلب "${o.clientName}"! فُرضت غرامة ${o.penaltyFee.toLocaleString('ar-EG')} وتضررت السمعة.`);
    });
    state.orders = state.orders.filter((o) => o.daysRemaining >= 0);

    let opsCapacity = 0, salesBoost = 0, rdBoost = 0;
    state.hr.staff.forEach((emp) => {
      const fatiguePenalty = emp.fatigue > 70 ? 0.65 : emp.fatigue > 45 ? 0.85 : 1.0;
      const moraleFactor = 0.6 + (emp.morale / 100) * 0.5;
      const overtimeMult = emp.overtimeEnabled ? 1.22 : 1.0;
      const prod = (emp.skill / 100) * fatiguePenalty * moraleFactor * overtimeMult;

      if (emp.department === 'operations') opsCapacity += prod * 8.5;
      else if (emp.department === 'sales') salesBoost += prod * 0.14;
      else if (emp.department === 'rd') rdBoost += prod * 0.08;

      emp.fatigue = clamp(emp.fatigue + (emp.overtimeEnabled ? 9 : 2) - 4, 0, 100);
      if (emp.overtimeEnabled) emp.morale = clamp(emp.morale - 2, 0, 100);
      else emp.morale = clamp(emp.morale + 0.3, 0, 100);
    });

    if (rdBoost > 0) state.operations.qualityScore = clamp(round2(state.operations.qualityScore + rdBoost * 0.6), 0, 100);

    const maxDailyCapacity = Math.max(2, Math.round((state.sector.baseDailyDemand * 0.7 + opsCapacity * 1.4) * state.operations.capacityMultiplier));
    const isPeak = state.sector.seasonalityPeakMonth.includes(((state.time.month - 1) % 12) + 1);
    state.market.seasonMultiplier = isPeak ? 1.25 : 0.96;
    state.market.seasonLabel = isPeak ? 'موسم ذروة' : 'موسم اعتيادي';

    const avgCompPrice = state.market.competitors.reduce((s, c) => s + c.price, 0) / state.market.competitors.length;
    const priceEffect = Math.pow(clamp(avgCompPrice / Math.max(1, state.operations.unitPrice), 0.55, 1.55), state.sector.demandElasticity);
    const marketingEffect = 1 + Math.min(0.45, (state.operations.dailyMarketingBudget / Math.max(500, state.sector.basePrice * 2)) * 0.35) + salesBoost;
    const repEffect = 0.7 + (state.operations.reputation / 100) * 0.55;

    const rawDemand = state.sector.baseDailyDemand * loc.demandMult * cust.demandMult * diff.demandMult * state.market.seasonMultiplier * econMods.demandMultiplier * priceEffect * marketingEffect * repEffect;
    const actualDemand = Math.max(0, Math.round(rawDemand * (0.9 + Math.random() * 0.2)));

    const unitVarCost = round2(state.sector.basePrice * state.sector.variableCostRatio * econMods.variableCostMultiplier * (1 - Math.min(0.2, state.operations.efficiencyBonus)));

    let unitsSold = Math.min(actualDemand, maxDailyCapacity);
    if (state.sector.usesPhysicalInventory) {
      const affordableFromInv = unitVarCost > 0 ? Math.floor(state.finance.inventoryValue / unitVarCost) : unitsSold;
      if (affordableFromInv < unitsSold) {
        unitsSold = affordableFromInv;
        if (actualDemand > unitsSold) state.operations.customerSatisfaction = clamp(state.operations.customerSatisfaction - 1.5, 0, 100);
      }
    }

    const dailyRevenue = round2(unitsSold * state.operations.unitPrice);
    const dailyCogs = round2(unitsSold * unitVarCost);

    earnRevenueSafe(state, dailyRevenue, cust.creditShare);
    if (state.sector.usesPhysicalInventory && dailyCogs > 0) {
      const drawn = Math.min(state.finance.inventoryValue, dailyCogs);
      state.finance.inventoryValue = round2(state.finance.inventoryValue - drawn);
      state.finance.retainedEarnings = round2(state.finance.retainedEarnings - drawn);
      state.finance.monthVariableCost = round2(state.finance.monthVariableCost + drawn);
    } else if (dailyCogs > 0) {
      spendCashSafe(state, dailyCogs, 'monthVariableCost');
    }

    const dailySalaries = state.hr.staff.reduce((s, e) => s + (e.monthlySalary / 30) * (e.overtimeEnabled ? 1.25 : 1), 0);
    const dailyOverhead = state.sector.fixedOverheadDaily * loc.costMult * diff.costMult * econMods.fixedCostMultiplier * (1 + (state.operations.branchesCount - 1) * 0.65);

    spendCashSafe(state, dailySalaries + dailyOverhead, 'monthFixedCost');
    spendCashSafe(state, state.operations.dailyMarketingBudget, 'monthMarketingCost');

    if (state.finance.loans > 0) {
      spendCashSafe(state, round2(state.finance.loans * (state.finance.loanInterestAnnual / 365)), 'monthInterestExpense');
    }

    if (state.finance.fixedAssets > 0) {
      const dailyDep = round2(state.finance.fixedAssets * 0.0005);
      state.finance.fixedAssets = round2(state.finance.fixedAssets - dailyDep);
      state.finance.retainedEarnings = round2(state.finance.retainedEarnings - dailyDep);
      state.finance.monthDepreciation = round2(state.finance.monthDepreciation + dailyDep);
    }

    if (state.finance.receivables > 5) {
      const autoCollect = round2(state.finance.receivables * 0.18);
      state.finance.receivables = round2(state.finance.receivables - autoCollect);
      state.finance.cash = round2(state.finance.cash + autoCollect);
    }

    state.investments.externalPortfolio.forEach((inv) => {
      const shock = (Math.random() * 2 - 1) * inv.volatility;
      const prev = inv.currentValue;
      inv.currentValue = round2(Math.max(0, prev * (1 + inv.expectedDailyMean + shock)));
      const delta = round2(inv.currentValue - prev);
      state.finance.externalInvestmentsValue = round2(Math.max(0, state.finance.externalInvestmentsValue + delta));
      state.finance.retainedEarnings = round2(state.finance.retainedEarnings + delta);
      state.finance.monthInvestmentGain = round2(state.finance.monthInvestmentGain + delta);
    });

    state.market.competitors.forEach((comp) => {
      if (state.operations.unitPrice < comp.price * 0.9 && Math.random() < 0.3 * comp.aggression) {
        comp.price = round2(Math.max(state.sector.basePrice * 0.75, comp.price * 0.97));
      } else if (Math.random() < 0.12) {
        comp.price = round2(comp.price * (0.99 + Math.random() * 0.03));
      }
    });
    state.operations.marketShare = round2(clamp((priceEffect * marketingEffect * (state.operations.qualityScore / 60)) * 20, 4, 65));

    const equity = state.finance.equityCapital + state.finance.retainedEarnings;
    if (state.finance.cash <= 0 && state.finance.accountsPayable > equity * 0.5) {
      state.finance.consecutiveDistressDays++;
      state.hr.staff.forEach((e) => { e.morale = clamp(e.morale - 6, 0, 100); });
    } else {
      state.finance.consecutiveDistressDays = 0;
    }

    if (equity < -state.finance.equityCapital * 0.25 || state.finance.consecutiveDistressDays >= 10) {
      state.status = 'bankrupt';
      state.bankruptReason = equity < 0
        ? 'تراكمت الخسائر وتجاوزت حقوق الملكية، مما أدى إلى إعسار مالي كامل.'
        : 'عجز متواصل عن سداد الالتزامات والرواتب لمدة 10 أيام متتالية.';
      addLog(state, `إعلان إفلاس الشركة: ${state.bankruptReason}`);
    }

    state.time.day++;
    state.time.totalDays++;
    state.time.hoursLeft = state.time.hoursPerDay;

    if (Math.random() < 0.35 && state.orders.length < 4) state.orders.push(createClientOrder(state));
    maybeGenerateDailyDecision(state, diff);
    if (econData) checkAndAttachRealEconMemo(state, econData);

    const monthEbt = state.finance.monthRevenue - state.finance.monthVariableCost - state.finance.monthFixedCost
      - state.finance.monthMarketingCost - state.finance.monthInterestExpense - state.finance.monthDepreciation
      - state.finance.monthOtherLoss + state.finance.monthInvestmentGain;

    state.history.push({
      totalDay: state.time.totalDays - 1,
      label: `ش${state.time.month}-ي${state.time.day - 1}`,
      dailyRevenue, cash: state.finance.cash, monthProfitToDate: round2(monthEbt)
    });
    if (state.history.length > 90) state.history.shift();

    if (state.time.day > 30) {
      closeMonth(state);
      state.time.day = 1;
      state.time.month++;
    }

    const invCheck = verifyAccountingInvariant(state);
    if (!invCheck.balanced && Math.abs(invCheck.diff) < 0.2) {
      state.finance.retainedEarnings = round2(state.finance.retainedEarnings + invCheck.diff);
    }
    return state;
  }

  function closeMonth(state) {
    const f = state.finance;
    const totalExpenses = round2(f.monthVariableCost + f.monthFixedCost + f.monthMarketingCost + f.monthInterestExpense + f.monthDepreciation + f.monthOtherLoss);
    const ebt = round2(f.monthRevenue + f.monthInvestmentGain - totalExpenses);
    const tax = ebt > 0 ? round2(ebt * f.taxRate) : 0;

    if (tax > 0) {
      if (f.cash >= tax) f.cash = round2(f.cash - tax);
      else { f.taxPayable = round2(f.taxPayable + (tax - f.cash)); f.cash = 0; }
      f.retainedEarnings = round2(f.retainedEarnings - tax);
    }
    const netProfit = round2(ebt - tax);

    const equity = Math.max(1, f.equityCapital + f.retainedEarnings);
    const debtRatio = f.loans / equity;
    const avgMorale = state.hr.staff.length ? state.hr.staff.reduce((s, e) => s + e.morale, 0) / state.hr.staff.length : 50;
    const avgFatigue = state.hr.staff.length ? state.hr.staff.reduce((s, e) => s + e.fatigue, 0) / state.hr.staff.length : 30;

    const financialScore = clamp(Math.round(55 + (netProfit / Math.max(10000, f.equityCapital)) * 180 - debtRatio * 20), 10, 100);
    const timeScore = clamp(Math.round(80 - state.stats.ordersLate * 12 + state.stats.delegationsUsed * 2), 15, 100);
    const decisionScore = clamp(Math.round(60 + state.stats.decisionsMade * 3 - state.inbox.filter((m) => !m.resolved).length * 4), 15, 100);
    const hrScore = clamp(Math.round(avgMorale * 0.7 + (100 - avgFatigue) * 0.3), 10, 100);
    const planningScore = clamp(Math.round(55 + (state.operations.rdLevel * 5) + (f.accountsPayable === 0 ? 15 : -15)), 15, 100);
    const riskScore = clamp(Math.round(85 - debtRatio * 35 - (f.cash < 15000 ? 25 : 0)), 10, 100);
    const sustainabilityScore = clamp(Math.round((financialScore * 0.3 + hrScore * 0.25 + riskScore * 0.25 + state.operations.reputation * 0.2)), 10, 100);
    const overall = Math.round((financialScore + timeScore + decisionScore + hrScore + planningScore + riskScore + sustainabilityScore) / 7);

    state.evaluation = { financial: financialScore, timeManagement: timeScore, decisionMaking: decisionScore, hr: hrScore, planning: planningScore, riskManagement: riskScore, sustainability: sustainabilityScore, overall };

    const strengths = [], mistakes = [];
    if (netProfit > 0) strengths.push('تحقيق صافي ربح تشغيلي إيجابي هذا الشهر.');
    else mistakes.push('تسجيل خسارة شهرية تتطلب مراجعة التسعير أو ضبط التكاليف.');
    if (avgMorale >= 70 && avgFatigue < 50) strengths.push('توازن ممتاز في إدارة الموارد البشرية ومنع الإرهاق.');
    else mistakes.push('ارتفاع إرهاق الموظفين أو تراجع معنوياتهم يهدد الإنتاجية.');
    if (debtRatio > 0.8) mistakes.push('اعتماد مفرط على القروض والرافعة المالية رغم الفوائد المرتفعة.');
    else strengths.push('هيكل ديون منضبط ومخاطر تمويلية تحت السيطرة.');
    if (state.stats.ordersLate > 0) mistakes.push(`تأخر تسليم ${state.stats.ordersLate} طلبات نتيجة ضغط الوقت.`);

    state.monthlyReports.unshift({
      month: state.time.month, revenue: f.monthRevenue, expenses: totalExpenses, tax, netProfit,
      endingCash: f.cash, overallScore: overall, strengths, mistakes
    });
    addLog(state, `إغلاق الشهر ${state.time.month}: صافي الربح ${netProfit.toLocaleString('ar-EG')}، التقييم العام ${overall}/100.`);

    f.monthRevenue = 0; f.monthVariableCost = 0; f.monthFixedCost = 0; f.monthMarketingCost = 0;
    f.monthInterestExpense = 0; f.monthDepreciation = 0; f.monthOtherLoss = 0; f.monthInvestmentGain = 0;
  }

  function getFinancialMetrics(state) {
    const f = state.finance;
    const totalExpenses = f.monthVariableCost + f.monthFixedCost + f.monthMarketingCost + f.monthInterestExpense + f.monthDepreciation + f.monthOtherLoss;
    const ebt = f.monthRevenue + f.monthInvestmentGain - totalExpenses;
    const equity = f.equityCapital + f.retainedEarnings;
    const contributionMargin = Math.max(1, Math.max(1, state.operations.unitPrice) * (1 - clamp(state.sector.variableCostRatio, 0.1, 0.85)));
    const breakEvenUnits = Math.ceil(Math.max(1000, f.monthFixedCost + f.monthMarketingCost + f.monthInterestExpense) / contributionMargin);
    const roiPercent = round2(((equity - f.equityCapital) / Math.max(1, f.equityCapital)) * 100);
    return { totalExpenses: round2(totalExpenses), ebt: round2(ebt), equity: round2(equity), breakEvenUnits, roiPercent, accountingCheck: verifyAccountingInvariant(state) };
  }

  function runAllTests() {
    const { EconSync, Sectors } = global.BizSim;
    const results = [];
    function assert(name, condition, detail) { results.push({ name, passed: Boolean(condition), detail }); }

    {
      const econ = EconSync.getDefaultBaseline();
      const company = createCompany({ name: 'اختبار المحاسبة', sectorId: 'manufacturing', initialCapital: 600000, location: 'egypt_cairo', customerType: 'b2b_sme', strategy: 'balanced', difficulty: 'realistic' }, econ);
      performAction(company, 'take_loan', { amount: 100000 });
      performAction(company, 'buy_equipment', {});
      for (let i = 0; i < 15; i++) advanceDay(company, econ);
      const check = verifyAccountingInvariant(company);
      assert('1. التوازن المحاسبي (الأصول = الالتزامات + حقوق الملكية)', check.balanced, `الأصول=${check.assets}، الالتزامات+الحقوق=${check.liabilitiesPlusEquity}، الفرق=${check.diff}`);
    }
    {
      const baseEcon = EconSync.getDefaultBaseline(); baseEcon.confirmedIndicators.inflationEgypt.value = 15;
      const highInfEcon = EconSync.getDefaultBaseline(); highInfEcon.confirmedIndicators.inflationEgypt.value = 35;
      const sector = Sectors.getSectorConfig('retail_store');
      const mBase = EconSync.computeMacroModifiers(baseEcon, sector, { location: 'egypt_cairo' });
      const mHigh = EconSync.computeMacroModifiers(highInfEcon, sector, { location: 'egypt_cairo' });
      assert('2. أثر ارتفاع التضخم على التكاليف وتآكل القوة الشرائية', mHigh.variableCostMultiplier > mBase.variableCostMultiplier && mHigh.demandMultiplier < mBase.demandMultiplier, `التكلفة من ${mBase.variableCostMultiplier} إلى ${mHigh.variableCostMultiplier}`);
    }
    {
      const weakFxEcon = EconSync.getDefaultBaseline(); weakFxEcon.confirmedIndicators.fxUsdEgp.value = 60;
      const mImport = EconSync.computeMacroModifiers(weakFxEcon, Sectors.getSectorConfig('trade_import'), { location: 'egypt_cairo' });
      const mLocal = EconSync.computeMacroModifiers(weakFxEcon, Sectors.getSectorConfig('education'), { location: 'egypt_cairo' });
      assert('3. حساسية سعر الصرف حسب اعتماد النشاط على الاستيراد', mImport.variableCostMultiplier > mLocal.variableCostMultiplier, `الاستيراد (${mImport.variableCostMultiplier}×) > التعليم (${mLocal.variableCostMultiplier}×)`);
    }
    {
      const energyShock = EconSync.getDefaultBaseline(); energyShock.confirmedIndicators.energyIndex.value = 160;
      const mLog = EconSync.computeMacroModifiers(energyShock, Sectors.getSectorConfig('logistics'), { location: 'egypt_cairo' });
      const mDes = EconSync.computeMacroModifiers(energyShock, Sectors.getSectorConfig('design_marketing'), { location: 'egypt_cairo' });
      assert('4. أثر ارتفاع أسعار الطاقة على النقل واللوجستيات', mLog.fixedCostMultiplier > mDes.fixedCostMultiplier, `اللوجستيات (${mLog.fixedCostMultiplier}×) > التصميم (${mDes.fixedCostMultiplier}×)`);
    }
    {
      const cachedEcon = EconSync.getDefaultBaseline();
      const company = createCompany({ name: 'اختبار شهر دون اتصال', sectorId: 'tech_software', initialCapital: 400000, location: 'egypt_cairo', customerType: 'b2b_sme', strategy: 'balanced', difficulty: 'balanced' }, cachedEcon);
      for (let d = 0; d < 30; d++) advanceDay(company, cachedEcon);
      const check = verifyAccountingInvariant(company);
      assert('5. إتمام شهر كامل (30 يوماً) دون إنترنت وإصدار التقرير الشهري', company.time.month === 2 && company.monthlyReports.length === 1 && check.balanced, `الشهر=${company.time.month}، التقارير=${company.monthlyReports.length}`);
    }
    {
      const econ = EconSync.getDefaultBaseline(); econ.confirmedIndicators.inflationEgypt.value = 30; EconSync.rebuildDerivedAnalysis(econ);
      const company = createCompany({ name: 'اختبار منع التكرار', sectorId: 'retail_store', initialCapital: 300000 }, econ);
      advanceDay(company, econ);
      const dupEvents = company.processedEconEvents.filter((id, i, arr) => arr.indexOf(id) !== i);
      assert('6. عدم تكرار الحدث الاقتصادي الحقيقي نفسه', dupEvents.length === 0, `الأحداث الفريدة=${company.processedEconEvents.length}`);
    }
    {
      const company = createCompany({ name: 'اختبار الوقت', sectorId: 'design_marketing', initialCapital: 250000 }, EconSync.getDefaultBaseline());
      company.time.hoursLeft = 1.0;
      const res = performAction(company, 'open_branch', {});
      assert('7. نظام إدارة الوقت يمنع تنفيذ المهام عند نفاد الساعات', res.ok === false, res.message);
    }
    return results;
  }

  global.BizSim = global.BizSim || {};
  global.BizSim.Engine = { createCompany, performAction, resolveDecision, advanceDay, getFinancialMetrics, verifyAccountingInvariant };
  global.BizSim.Tests = { runAllTests };
})(window);
