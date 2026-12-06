(function (global) {
  'use strict';

  const SECTORS = {
    tech_software: {
      id: 'tech_software', name: 'شركة تقنية وبرمجيات',
      description: 'تكلفة ثابتة للرواتب وتطوير مستمر، طلب مرتفع في الشركات، حساسية متوسطة للطاقة وأسعار الصرف.',
      unitName: 'اشتراك / مشروع برمجي', basePrice: 1200, variableCostRatio: 0.22,
      fixedOverheadDaily: 850, importDependency: 0.25, energySensitivity: 0.20,
      demandElasticity: 1.25, baseDailyDemand: 7, initialStaffRole: 'مطور برمجيات',
      recommendedCapital: 350000, usesPhysicalInventory: false, seasonalityPeakMonth: [3, 9, 11]
    },
    manufacturing: {
      id: 'manufacturing', name: 'مصنع إنتاج',
      description: 'يعتمد على الآلات والمواد الخام والطاقة. يتأثر بشدة بتغير أسعار الصرف والوقود وسلاسل الإمداد.',
      unitName: 'وحدة إنتاجية', basePrice: 450, variableCostRatio: 0.55,
      fixedOverheadDaily: 1600, importDependency: 0.60, energySensitivity: 0.85,
      demandElasticity: 1.4, baseDailyDemand: 24, initialStaffRole: 'فني إنتاج',
      recommendedCapital: 800000, usesPhysicalInventory: true, seasonalityPeakMonth: [4, 8, 12]
    },
    design_marketing: {
      id: 'design_marketing', name: 'شركة تصميم وتسويق',
      description: 'رأس مال تشغيلي منخفض نسبياً، يعتمد على مهارة الفريق وسمعة السوق، حساس للركود الاقتصادي.',
      unitName: 'حملة / تصميم', basePrice: 950, variableCostRatio: 0.25,
      fixedOverheadDaily: 650, importDependency: 0.15, energySensitivity: 0.15,
      demandElasticity: 1.6, baseDailyDemand: 8, initialStaffRole: 'مصمم ومسوق',
      recommendedCapital: 200000, usesPhysicalInventory: false, seasonalityPeakMonth: [2, 6, 11]
    },
    retail_store: {
      id: 'retail_store', name: 'متجر تجزئة',
      description: 'دوران سريع للمخزون، هوامش ربح محدودة، حساس للغاية للقوة الشرائية والتضخم ومواسم البيع.',
      unitName: 'سلة مبيعات', basePrice: 280, variableCostRatio: 0.65,
      fixedOverheadDaily: 900, importDependency: 0.40, energySensitivity: 0.35,
      demandElasticity: 1.85, baseDailyDemand: 35, initialStaffRole: 'مسؤول مبيعات',
      recommendedCapital: 300000, usesPhysicalInventory: true, seasonalityPeakMonth: [1, 6, 12]
    },
    trade_import: {
      id: 'trade_import', name: 'شركة تجارة واستيراد',
      description: 'تعتمد مباشرة على أسعار الصرف والجمارك وسلاسل الشحن العالمية. فرص أرباح عالية ومخاطر عملة مرتفعة.',
      unitName: 'شحنة / حزمة تجارية', basePrice: 1800, variableCostRatio: 0.62,
      fixedOverheadDaily: 1100, importDependency: 0.88, energySensitivity: 0.45,
      demandElasticity: 1.5, baseDailyDemand: 9, initialStaffRole: 'أخصائي استيراد ومبيعات',
      recommendedCapital: 700000, usesPhysicalInventory: true, seasonalityPeakMonth: [3, 7, 10]
    },
    restaurant: {
      id: 'restaurant', name: 'مطعم أو سلسلة مطاعم',
      description: 'تكاليف غذائية وطاقة مستمرة، يتأثر بتضخم الأسعار وسلامة التوريد ورضا العملاء السريع.',
      unitName: 'طلب / وجبة متكاملة', basePrice: 180, variableCostRatio: 0.48,
      fixedOverheadDaily: 1050, importDependency: 0.25, energySensitivity: 0.65,
      demandElasticity: 1.55, baseDailyDemand: 55, initialStaffRole: 'طاهٍ / مضيف',
      recommendedCapital: 400000, usesPhysicalInventory: true, seasonalityPeakMonth: [5, 7, 8]
    },
    logistics: {
      id: 'logistics', name: 'شركة نقل ولوجستيات',
      description: 'حساسية قصوى لأسعار الوقود والطاقة وصيانة الأسطول، ومواعيد التسليم هي المعيار الأساسي.',
      unitName: 'عملية شحن ونقل', basePrice: 650, variableCostRatio: 0.50,
      fixedOverheadDaily: 1300, importDependency: 0.35, energySensitivity: 0.95,
      demandElasticity: 1.2, baseDailyDemand: 16, initialStaffRole: 'منسق نقل وسائق',
      recommendedCapital: 600000, usesPhysicalInventory: false, seasonalityPeakMonth: [3, 9, 12]
    },
    real_estate: {
      id: 'real_estate', name: 'شركة عقارية',
      description: 'دورات بيع طويلة، حساسية شديدة لأسعار الفائدة والتضخم والسيولة.',
      unitName: 'وساطة / وحدة تطوير', basePrice: 8500, variableCostRatio: 0.42,
      fixedOverheadDaily: 1700, importDependency: 0.30, energySensitivity: 0.30,
      demandElasticity: 1.75, baseDailyDemand: 1.8, initialStaffRole: 'مستشار عقاري',
      recommendedCapital: 1200000, usesPhysicalInventory: false, seasonalityPeakMonth: [4, 7, 10]
    },
    education: {
      id: 'education', name: 'شركة تعليم وتدريب',
      description: 'هوامش ربح جيدة بعد تغطية التكلفة الثابتة، تعتمد على جودة المدربين ومواسم الدراسة.',
      unitName: 'مقعد تدريبي', basePrice: 700, variableCostRatio: 0.28,
      fixedOverheadDaily: 750, importDependency: 0.10, energySensitivity: 0.25,
      demandElasticity: 1.3, baseDailyDemand: 11, initialStaffRole: 'مدرب ومحاضر',
      recommendedCapital: 250000, usesPhysicalInventory: false, seasonalityPeakMonth: [2, 9, 10]
    },
    custom_free: {
      id: 'custom_free', name: 'مشروع حر (تحديد النشاط يدوياً)',
      description: 'خصص نشاطك التجاري ونسبة اعتماده على الاستيراد وهامش ربحه كما تريد.',
      unitName: 'وحدة خدمة / منتج', basePrice: 500, variableCostRatio: 0.45,
      fixedOverheadDaily: 800, importDependency: 0.30, energySensitivity: 0.40,
      demandElasticity: 1.4, baseDailyDemand: 14, initialStaffRole: 'أخصائي تشغيل',
      recommendedCapital: 350000, usesPhysicalInventory: true, seasonalityPeakMonth: [3, 8, 12]
    }
  };

  const LOCATIONS = {
    egypt_cairo: { id: 'egypt_cairo', name: 'مصر – القاهرة الكبرى', demandMult: 1.15, costMult: 1.05, exportShare: 0.05 },
    egypt_industrial: { id: 'egypt_industrial', name: 'مصر – مدينة صناعية', demandMult: 1.0, costMult: 0.88, exportShare: 0.20 },
    gulf_market: { id: 'gulf_market', name: 'السوق الخليجي', demandMult: 1.30, costMult: 1.35, exportShare: 0.25 },
    export_global: { id: 'export_global', name: 'تصدير دولي', demandMult: 1.25, costMult: 1.15, exportShare: 0.80 }
  };

  const CUSTOMER_TYPES = {
    b2c_mass: { id: 'b2c_mass', name: 'أفراد – السوق العام', priceMult: 0.95, demandMult: 1.25, creditShare: 0.05 },
    b2c_premium: { id: 'b2c_premium', name: 'أفراد – الفئة العليا', priceMult: 1.25, demandMult: 0.85, creditShare: 0.10 },
    b2b_sme: { id: 'b2b_sme', name: 'شركات صغيرة ومتوسطة', priceMult: 1.10, demandMult: 1.05, creditShare: 0.35 },
    b2b_enterprise: { id: 'b2b_enterprise', name: 'مؤسسات كبرى', priceMult: 1.35, demandMult: 0.78, creditShare: 0.55 }
  };

  const STRATEGIES = {
    balanced: { id: 'balanced', name: 'متوازنة', priceOffset: 1.0, marketingBoost: 1.0, riskMult: 1.0 },
    cost_leader: { id: 'cost_leader', name: 'قيادة التكلفة', priceOffset: 0.88, marketingBoost: 1.1, riskMult: 0.95 },
    differentiation: { id: 'differentiation', name: 'التميز والجودة', priceOffset: 1.18, marketingBoost: 0.95, riskMult: 1.05 },
    aggressive_growth: { id: 'aggressive_growth', name: 'نمو هجومي', priceOffset: 0.96, marketingBoost: 1.3, riskMult: 1.25 }
  };

  const DIFFICULTIES = {
    balanced: { id: 'balanced', name: 'مبتدئ متوازن', demandMult: 1.12, costMult: 0.92, crisisFreq: 0.65, competitorAggression: 0.75 },
    realistic: { id: 'realistic', name: 'واقعي', demandMult: 1.0, costMult: 1.0, crisisFreq: 1.0, competitorAggression: 1.0 },
    hard: { id: 'hard', name: 'تنافسي صعب', demandMult: 0.88, costMult: 1.10, crisisFreq: 1.35, competitorAggression: 1.3 }
  };

  function getSectorConfig(sectorId, customOverrides) {
    const base = SECTORS[sectorId] || SECTORS.custom_free;
    const cfg = Object.assign({}, base);
    if (sectorId === 'custom_free' && customOverrides) {
      if (customOverrides.customName) cfg.name = customOverrides.customName;
      if (typeof customOverrides.importDependency === 'number') {
        cfg.importDependency = Math.max(0, Math.min(1, customOverrides.importDependency / 100));
      }
      if (typeof customOverrides.marginPercent === 'number') {
        const m = Math.max(10, Math.min(70, customOverrides.marginPercent)) / 100;
        cfg.variableCostRatio = Number((1 - m).toFixed(2));
      }
    }
    return cfg;
  }

  const DB_NAME = 'BizSimDB';
  const DB_VERSION = 1;
  const STORE_COMPANIES = 'companies';
  const STORE_META = 'meta';
  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_COMPANIES)) db.createObjectStore(STORE_COMPANIES, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(STORE_META)) db.createObjectStore(STORE_META, { keyPath: 'key' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function saveCompany(companyState) {
    const db = await openDB();
    companyState.updatedAt = new Date().toISOString();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_COMPANIES, 'readwrite');
      tx.objectStore(STORE_COMPANIES).put(companyState);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function loadCompany(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_COMPANIES, 'readonly');
      const req = tx.objectStore(STORE_COMPANIES).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function listCompanies() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_COMPANIES, 'readonly');
      const req = tx.objectStore(STORE_COMPANIES).getAll();
      req.onsuccess = () => resolve((req.result || []).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')));
      req.onerror = () => reject(req.error);
    });
  }

  async function deleteCompany(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_COMPANIES, 'readwrite');
      tx.objectStore(STORE_COMPANIES).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function saveEconCache(econCache) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put({ key: 'econ_cache', data: econCache });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function loadEconCache() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get('econ_cache');
      req.onsuccess = () => resolve(req.result ? req.result.data : null);
      req.onerror = () => reject(req.error);
    });
  }

  function exportCompanyJSON(companyState) {
    return JSON.stringify({ app: 'BizSim', version: 1, exportedAt: new Date().toISOString(), company: companyState }, null, 2);
  }

  function parseImportedJSON(jsonStr) {
    const parsed = JSON.parse(jsonStr);
    const company = parsed.company || parsed;
    if (!company || !company.id || !company.finance || !company.sector) {
      throw new Error('ملف الحفظ غير صالح أو تنسيقه غير مدعوم.');
    }
    return company;
  }

  function getDefaultBaseline() {
    return {
      isLiveSynced: false,
      lastAttemptAt: null,
      lastSuccessAt: null,
      lastSyncStatus: 'لم تتم المزامنة بعد – استخدام حزمة البيانات المرجعية المحلية',
      syncIntervalHours: 24,
      confirmedIndicators: {
        fxUsdEgp: {
          label: 'سعر صرف الدولار مقابل الجنيه (USD/EGP)',
          value: 48.5, unit: 'ج.م',
          source: 'حزمة مرجعية مدمجة (تُحدّث من Open ER API عند الاتصال)',
          sourceDate: 'مرجعي مدمج', fetchedAt: null,
          reliability: 'مرجعية مدمجة (غير محدثة لحظياً)', category: 'real_confirmed'
        },
        inflationEgypt: {
          label: 'معدل التضخم السنوي (مصر – مرجعي/البنك الدولي)',
          value: 26.5, unit: '%',
          source: 'بيانات مرجعية تاريخية (تُحدّث من World Bank API عند الاتصال)',
          sourceDate: 'مرجعي مدمج', fetchedAt: null,
          reliability: 'مرجعية مدمجة', category: 'real_confirmed'
        },
        inflationGlobal: {
          label: 'التضخم في الولايات المتحدة / المرجع العالمي',
          value: 3.1, unit: '%',
          source: 'بيانات مرجعية تاريخية (تُحدّث من World Bank API عند الاتصال)',
          sourceDate: 'مرجعي مدمج', fetchedAt: null,
          reliability: 'مرجعية مدمجة', category: 'real_confirmed'
        },
        interestRateBase: {
          label: 'سعر الفائدة الإقراضي الأساسي التقديري',
          value: 24.0, unit: '% سنوياً',
          source: 'مؤشر مرجعي للسياسة النقدية',
          sourceDate: 'مرجعي مدمج', fetchedAt: null,
          reliability: 'متوسطة (مرجعية)', category: 'real_confirmed'
        },
        energyIndex: {
          label: 'مؤشر تكلفة الطاقة والوقود العالمي',
          value: 105, unit: 'نقطة (أساس 100)',
          source: 'مرجعي مدمج للطاقة والشحن',
          sourceDate: 'مرجعي مدمج', fetchedAt: null,
          reliability: 'مرجعية مدمجة', category: 'real_confirmed'
        }
      },
      analyticalEstimates: [],
      uncertainForecasts: [],
      detectedRealEvents: []
    };
  }

  function rebuildDerivedAnalysis(econData) {
    const fx = econData.confirmedIndicators.fxUsdEgp.value;
    const inf = econData.confirmedIndicators.inflationEgypt.value;
    const rate = econData.confirmedIndicators.interestRateBase.value;
    const energy = econData.confirmedIndicators.energyIndex.value;

    econData.analyticalEstimates = [
      {
        title: 'ضغط تكاليف الاستيراد والمواد الخام',
        detail: `استناداً إلى سعر الصرف (${fx.toFixed(2)}) ومؤشر الطاقة (${energy})، تواجه الأنشطة المعتمدة على مدخلات أجنبية ضغطاً يقدّر بنحو ${Math.round(((fx / 45) - 1) * 40 + ((energy / 100) - 1) * 30)}% مقارنة ببيئة مستقرة.`,
        category: 'analytical_estimate'
      },
      {
        title: 'تآكل القوة الشرائية للعملاء',
        detail: `معدل التضخم الحالي (${inf.toFixed(1)}%) يرفع حساسية المستهلكين للأسعار، خصوصاً في تجارة التجزئة والمطاعم.`,
        category: 'analytical_estimate'
      },
      {
        title: 'تكلفة التمويل والاقتراض',
        detail: `مع سعر فائدة سنوي عند (${rate.toFixed(1)}%)، تتطلب القروض عائد استثمار مرتفعاً لتجنب تآكل الأرباح.`,
        category: 'analytical_estimate'
      }
    ];

    econData.uncertainForecasts = [
      {
        title: 'توقع غير مؤكد: مسار التضخم خلال 3–6 أشهر',
        detail: 'قد يتباطأ التضخم تدريجياً إذا استقرت أسعار الصرف والطاقة، لكن أي اضطراب في سلاسل الإمداد قد يعكس هذا المسار. (توقع غير مضمون)',
        category: 'uncertain_forecast'
      },
      {
        title: 'توقع غير مؤكد: تحول سلوك الإنفاق',
        detail: 'يحتمل اتجاه العملاء نحو البدائل الاقتصادية الأقل سعراً أو تأجيل المشتريات الكمالية.',
        category: 'uncertain_forecast'
      }
    ];

    const events = [];
    if (inf >= 20) {
      events.push({
        id: `real_inf_${Math.floor(inf)}`, type: 'inflation_wave',
        title: 'تقرير اقتصادي واقعي: ضغوط تضخمية مرتفعة',
        source: econData.confirmedIndicators.inflationEgypt.source,
        eventDate: econData.confirmedIndicators.inflationEgypt.sourceDate,
        summary: `تشير البيانات الاقتصادية إلى بلوغ معدل التضخم ${inf.toFixed(1)}%.`,
        affectedSectors: ['retail_store', 'restaurant', 'manufacturing', 'trade_import']
      });
    }
    if (fx >= 47) {
      events.push({
        id: `real_fx_${Math.floor(fx)}`, type: 'fx_pressure',
        title: 'تقرير اقتصادي واقعي: تغير ملموس في سعر الصرف',
        source: econData.confirmedIndicators.fxUsdEgp.source,
        eventDate: econData.confirmedIndicators.fxUsdEgp.sourceDate,
        summary: `بلغ سعر صرف الدولار المرجعي ${fx.toFixed(2)}، مما يرفع تكلفة الاستيراد ويزيد عائدات التصدير.`,
        affectedSectors: ['trade_import', 'manufacturing', 'tech_software', 'logistics']
      });
    }
    if (rate >= 22) {
      events.push({
        id: `real_rate_${Math.floor(rate)}`, type: 'monetary_tightening',
        title: 'تقرير اقتصادي واقعي: تشديد نقدي وارتفاع الفائدة',
        source: econData.confirmedIndicators.interestRateBase.source,
        eventDate: econData.confirmedIndicators.interestRateBase.sourceDate,
        summary: `ارتفاع تكلفة الاقتراض إلى ${rate.toFixed(1)}% سنوياً يضغط على التوسع الممول بالديون والقطاع العقاري.`,
        affectedSectors: ['real_estate', 'manufacturing', 'trade_import']
      });
    }
    econData.detectedRealEvents = events;
    return econData;
  }

  async function fetchJsonWithTimeout(url, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function syncNow(existingCache) {
    const base = existingCache ? JSON.parse(JSON.stringify(existingCache)) : getDefaultBaseline();
    const nowIso = new Date().toISOString();
    base.lastAttemptAt = nowIso;

    if (!navigator.onLine) {
      base.lastSyncStatus = 'غير متصل بالإنترنت – تم الإبقاء على آخر بيانات محفوظة محلياً';
      return { ok: false, offline: true, data: rebuildDerivedAnalysis(base) };
    }

    let updatedCount = 0;
    const errors = [];

    try {
      const fxData = await fetchJsonWithTimeout('https://open.er-api.com/v6/latest/USD', 6000);
      if (fxData && fxData.result === 'success' && fxData.rates && typeof fxData.rates.EGP === 'number' && fxData.rates.EGP > 5) {
        base.confirmedIndicators.fxUsdEgp = {
          label: 'سعر صرف الدولار مقابل الجنيه (USD/EGP)',
          value: Number(fxData.rates.EGP.toFixed(2)), unit: 'ج.م',
          source: 'Open Exchange Rates Public Feed (بيانات صرف رسمية مجمعة)',
          sourceDate: fxData.time_last_update_utc ? new Date(fxData.time_last_update_utc).toLocaleDateString('ar-EG') : nowIso,
          fetchedAt: nowIso, reliability: 'عالية (محدّثة من مصدر صرف مباشر)', category: 'real_confirmed'
        };
        updatedCount++;
      }
    } catch (err) { errors.push('تعذر جلب سعر الصرف'); }

    try {
      const wbEg = await fetchJsonWithTimeout('https://api.worldbank.org/v2/country/EGY/indicator/FP.CPI.TOTL.ZG?format=json&per_page=5', 6500);
      if (Array.isArray(wbEg) && Array.isArray(wbEg[1])) {
        const validRow = wbEg[1].find((r) => typeof r.value === 'number');
        if (validRow) {
          base.confirmedIndicators.inflationEgypt = {
            label: 'معدل التضخم السنوي في مصر (CPI)',
            value: Number(validRow.value.toFixed(2)), unit: '%',
            source: 'البنك الدولي (World Bank API – FP.CPI.TOTL.ZG)',
            sourceDate: `بيانات سنة ${validRow.date}`,
            fetchedAt: nowIso, reliability: 'عالية (بيانات رسمية للبنك الدولي – سنوية)', category: 'real_confirmed'
          };
          updatedCount++;
        }
      }
    } catch (err) { errors.push('تعذر جلب تضخم مصر من البنك الدولي'); }

    try {
      const wbUs = await fetchJsonWithTimeout('https://api.worldbank.org/v2/country/USA/indicator/FP.CPI.TOTL.ZG?format=json&per_page=5', 6500);
      if (Array.isArray(wbUs) && Array.isArray(wbUs[1])) {
        const validRow = wbUs[1].find((r) => typeof r.value === 'number');
        if (validRow) {
          base.confirmedIndicators.inflationGlobal = {
            label: 'معدل التضخم السنوي في الولايات المتحدة (مؤشر عالمي)',
            value: Number(validRow.value.toFixed(2)), unit: '%',
            source: 'البنك الدولي (World Bank API – USA CPI)',
            sourceDate: `بيانات سنة ${validRow.date}`,
            fetchedAt: nowIso, reliability: 'عالية (بيانات رسمية للبنك الدولي)', category: 'real_confirmed'
          };
          updatedCount++;
        }
      }
    } catch (err) { errors.push('تعذر جلب التضخم العالمي'); }

    if (updatedCount > 0) {
      base.isLiveSynced = true;
      base.lastSuccessAt = nowIso;
      base.lastSyncStatus = `تم التحديث بنجاح (${updatedCount} مصادر مؤكدة)${errors.length ? ' – ملاحظات: ' + errors.join('، ') : ''}`;
      const infVal = base.confirmedIndicators.inflationEgypt.value;
      base.confirmedIndicators.interestRateBase = {
        label: 'معدل الفائدة الإقراضي المرجعي',
        value: Number(Math.max(8, Math.min(35, infVal * 0.85)).toFixed(1)), unit: '% سنوياً',
        source: 'مشتق مرجعياً وفق السياسة النقدية ومعدل التضخم',
        sourceDate: new Date().toLocaleDateString('ar-EG'),
        fetchedAt: nowIso, reliability: 'متوسطة (استدلال مرجعي غير مباشر)', category: 'analytical_estimate'
      };
    } else {
      base.lastSyncStatus = 'فشل الوصول للمصادر الخارجية – تم الاحتفاظ بآخر نسخة موثوقة محفوظة';
    }

    rebuildDerivedAnalysis(base);
    return { ok: updatedCount > 0, offline: false, data: base };
  }

  function computeMacroModifiers(econData, sectorConfig, meta) {
    const inf = econData.confirmedIndicators.inflationEgypt.value;
    const fx = econData.confirmedIndicators.fxUsdEgp.value;
    const rate = econData.confirmedIndicators.interestRateBase.value;
    const energy = econData.confirmedIndicators.energyIndex.value;
    const loc = LOCATIONS[meta.location] || LOCATIONS.egypt_cairo;

    const infDelta = (inf - 15) / 100;
    const inflationCostFactor = 1 + Math.max(-0.15, infDelta * 0.45);
    const purchasingPowerFactor = 1 - Math.max(-0.1, infDelta * 0.35 * (sectorConfig.demandElasticity / 1.4));

    const fxDelta = (fx - 45) / 45;
    const fxImportCostFactor = 1 + fxDelta * sectorConfig.importDependency * 0.85;
    const fxExportBoost = 1 + fxDelta * (loc.exportShare || 0.05) * 0.50;

    const energyDelta = (energy - 100) / 100;
    const energyCostFactor = 1 + energyDelta * sectorConfig.energySensitivity * 0.65;

    const variableCostMultiplier = Number((inflationCostFactor * fxImportCostFactor).toFixed(4));
    const fixedCostMultiplier = Number((inflationCostFactor * energyCostFactor).toFixed(4));
    const demandMultiplier = Number(Math.max(0.55, Math.min(1.45, purchasingPowerFactor * fxExportBoost)).toFixed(4));
    const loanRateAnnual = Number((rate / 100).toFixed(4));

    const explanations = [
      `تضخم (${inf.toFixed(1)}%): عامل التكلفة ${inflationCostFactor.toFixed(2)}×، وعامل القوة الشرائية ${purchasingPowerFactor.toFixed(2)}×`,
      `سعر الصرف (${fx.toFixed(2)}): أثر الاستيراد (حساسية ${(sectorConfig.importDependency * 100).toFixed(0)}%) = ${fxImportCostFactor.toFixed(2)}×، ودعم التصدير = ${fxExportBoost.toFixed(2)}×`,
      `الطاقة (${energy} نقطة): أثر التشغيل (حساسية ${(sectorConfig.energySensitivity * 100).toFixed(0)}%) = ${energyCostFactor.toFixed(2)}×`,
      `تكلفة القروض الجديدة السنوية: ${(loanRateAnnual * 100).toFixed(1)}%`
    ];

    return { variableCostMultiplier, fixedCostMultiplier, demandMultiplier, loanRateAnnual, explanations };
  }

  function getDataAgeInfo(econData) {
    if (!econData || !econData.lastSuccessAt) return { label: 'بيانات مرجعية غير محدثة', isStale: true, hoursOld: null };
    const diffMs = Date.now() - new Date(econData.lastSuccessAt).getTime();
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    if (hours < 24) return { label: hours === 0 ? 'محدّثة الآن' : `محدّثة منذ ${hours} س`, isStale: false, hoursOld: hours };
    return { label: `بيانات قديمة (${Math.floor(hours / 24)} يوم)`, isStale: true, hoursOld: hours };
  }

  global.BizSim = global.BizSim || {};
  global.BizSim.Sectors = { SECTORS, LOCATIONS, CUSTOMER_TYPES, STRATEGIES, DIFFICULTIES, getSectorConfig };
  global.BizSim.DB = { saveCompany, loadCompany, listCompanies, deleteCompany, saveEconCache, loadEconCache, exportCompanyJSON, parseImportedJSON };
  global.BizSim.EconSync = {
    getDefaultBaseline: () => rebuildDerivedAnalysis(getDefaultBaseline()),
    rebuildDerivedAnalysis, syncNow, computeMacroModifiers, getDataAgeInfo
  };
})(window);
