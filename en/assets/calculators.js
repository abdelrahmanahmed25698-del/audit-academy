
(() => {
  'use strict';

  const handbook = 'https://www.iaasb.org/publications/2026-handbook-international-quality-management-auditing-review-sustainability-and-other-assurance';
  const ifrs = 'https://www.ifrs.org/issued-standards/list-of-standards/';
  const socpa = 'https://socpa.org.sa/getattachment/Socpa/Professional-standards/Auditing-Standards/2002/';
  const refs = {
    audit: handbook,
    sampling: socpa + '23-ISA-530-2025.pdf.aspx?lang=ar-SA',
    opinion: socpa + '34-ISA-705-2025.pdf.aspx?lang=ar-SA',
    gc: 'https://www.iaasb.org/publications/isa-570-revised-2024-going-concern',
    revenue: ifrs + 'ifrs-15-revenue-from-contracts-with-customers/',
    lease: ifrs + 'ifrs-16-leases/', ecl: ifrs + 'ifrs-9-financial-instruments/',
    nrv: ifrs + 'ias-2-inventories/', borrowing: ifrs + 'ias-23-borrowing-costs/',
    impairment: ifrs + 'ias-36-impairment-of-assets/', provision: ifrs + 'ias-37-provisions-contingent-liabilities-and-contingent-assets/',
    tax: ifrs + 'ias-12-income-taxes/', fair: ifrs + 'ifrs-13-fair-value-measurement/',
    heldforsale: ifrs + 'ifrs-5-non-current-assets-held-for-sale-and-discontinued-operations/',
    consolidation: ifrs + 'ifrs-10-consolidated-financial-statements/',
    covenants: ifrs + 'ias-1-presentation-of-financial-statements/'
  };
  const groups = [['audit', 'Planning and Evidence'], ['report', 'Misstatements and Reporting'], ['reporting', 'Accounting and Measurement'], ['finance', 'Financing and Going Concern']];
  const groupMap = Object.fromEntries(groups);
  const limits = [50, 30, 10, 8, 6, 5, 4, 3, 2, 1, 0.5];
  const bands = ['<50%', '30%', '10%', '8%', '6%', '5%', '4%', '3%', '2%', '1%', '≤0.5%'];
  const todTable = {
    0: {90:[5,8,24,29,39,47,58,77,116,231,461],75:[3,5,14,18,24,28,35,47,70,139,278],50:[2,3,7,9,12,14,18,24,35,70,139]},
    5: {90:[5,8,24,31,42,49,62,83,124,250,500],75:[3,5,15,19,25,30,37,50,74,148,297],50:[2,3,8,10,13,15,18,25,37,73,147]},
    10:{90:[5,9,27,34,46,54,68,91,136,274,547],75:[3,5,17,20,27,32,40,53,80,159,319],50:[2,3,8,10,14,16,19,26,39,77,155]},
    20:{90:[7,12,35,43,57,69,86,114,171,341,682],75:[4,7,19,24,32,38,48,64,95,190,380],50:[2,3,9,11,15,18,22,29,44,87,173]},
    40:{90:[12,20,58,72,96,115,143,191,286,572,1144],75:[6,10,29,37,49,58,73,97,145,289,578],50:[3,4,12,15,19,23,29,38,57,114,228]}
  };
  const number = (id,label,value,options={}) => ({id,label,value,type:'number',min:0,max:1e12,step:'any',...options});
  const money = (id,label,value,options={}) => number(id,label + ' (SAR)',value,options);
  const signed = (id,label,value) => money(id,label,value,{min:-1e12});
  const percent = (id,label,value,options={}) => number(id,label+' (%)',value,{max:100,...options});
  const integer = (id,label,value,max=1e6,min=0) => number(id,label,value,{min,max,step:1});
  const choice = (id,label,value,options) => ({id,label,value,type:'select',options});
  const yesNo = (id,label,value='yes') => choice(id,label,value,[['yes','Yes'],['no','No']]);
  const triage = (id,label,value='pending') => choice(id,label,value,[['pending','Unresolved'],['yes','Yes'],['no','No']]);
  const m = (label,value) => [label,value,'money'];
  const n = (label,value) => [label,value,'number'];
  const p = (label,value) => [label,value,'percent'];
  const x = (label,value) => [label,value,'multiple'];
  const t = (label,value) => [label,value,'text'];
  const result = (metrics, note='', table=null, warn=false) => ({metrics,note,table,warn});
  const table = (headers,rows) => ({headers,rows});
  const valid = (truth,message) => {if (!truth) throw new RangeError(message);};
  /* Locale comes from core.js (Academy.l10n) so this tree cannot drift from
     the rest of the site; the fallback keeps the module usable standalone. */
  const l10n = (typeof Academy !== 'undefined' && Academy.l10n) ||
    { number: (value, digits = 2) => new Intl.NumberFormat('en-GB', { maximumFractionDigits: digits, numberingSystem: 'latn' }).format(value) };
  const amount = (value) => l10n.number(value, 2);
  const asMoney = value => amount(value) + ' SAR';
  const point = (a,b) => (Math.abs(a-b)<1e-9);
  const caseNumber = (i,label,value) => signed('amount'+i,`${label} ${i}`,value);
  const auditStandard = (label) => [label, refs.audit];
  const range = (bench, pie) => ({pbt:[5,pie?7:10],assets:[0.5,pie?2:3],revenue:[0.5,pie?2:3],spend:[0.5,pie?2:3],equity:[1,pie?3:5]})[bench];

  // N9 (ISA 520): deterministic screening fixture — 120 fictional supplier/contractor payments
  // across four projects with deliberately different amount scales (a heterogeneous population).
  // Normal payments run at 97–100% of the certified progress amount. Planted items: two amount
  // spikes whose certified amounts scale with them (PAY-006 ×5, PAY-079 ×4) and three payments
  // exceeding their certified amounts (PAY-022 at 118%, PAY-038 at 112%, PAY-074 at 109%).
  const screenProjects = [
    {name:'Northern Units', lo:40000, span:50000},
    {name:'Central Units', lo:80000, span:80000},
    {name:'Shared Facilities', lo:150000, span:150000},
    {name:'Infrastructure', lo:400000, span:500000}
  ];
  const screenPop = [];
  screenProjects.forEach((project, p) => {
    for (let i = 0; i < 30; i++) {
      let paid = project.lo + ((i * 7919 + p * 104729) % project.span);
      const normalRatio = 97 + ((i * 13 + p * 29) % 4);
      if (p === 0 && i === 5) paid *= 5;
      if (p === 2 && i === 18) paid *= 4;
      let certified = Math.round(paid * 100 / normalRatio);
      if (p === 0 && i === 21) certified = Math.round(paid * 100 / 118);
      if (p === 1 && i === 7) certified = Math.round(paid * 100 / 112);
      if (p === 2 && i === 13) certified = Math.round(paid * 100 / 109);
      screenPop.push({id:'PAY-' + String(p * 30 + i + 1).padStart(3, '0'), projectIndex:p, project:project.name, paid, certified});
    }
  });
  const screenMedian = rows => { const sorted = rows.map(row => row.paid).sort((a, b) => a - b); return (sorted[14] + sorted[15]) / 2; };
  const screenMedians = screenProjects.map((project, p) => screenMedian(screenPop.filter(row => row.projectIndex === p)));
  const screenTotal = screenPop.reduce((total, row) => total + row.paid, 0);

  const tools = [
    {
      id:'materiality', prompt:'Think first: profit is unusually low this year. Which benchmark would you use, and what evidence supports it?', group:'audit', title:'Materiality', en:'OM · PM · CTT', tag:'Illustrative Example',
      description:'Test the effect of the benchmark, entity type and aggregation risk on planning levels.',
      ref:auditStandard('ISA 320.10–13 · ISA 450.5, 10–11'),
      fields:[choice('bench','Benchmark','assets',[['pbt','Profit before tax'],['assets','Total assets'],['revenue','Total revenue'],['spend','Total expenses'],['equity','Net assets / Equity']]),yesNo('pie','Listed entity or public interest entity?','no'),number('base','Annual benchmark amount',250000000,{min:-1e12}),percent('rate','Selected percentage',2,{min:0.01}),choice('risk','Aggregation risk','higher',[['higher','High'],['normal','Normal']])],
      formula:'These percentages are illustrative and for training purposes only; they are not requirements of ISA 320 or ISA 450. Neither standard prescribes any percentage — they leave it to professional judgement. OM = benchmark × percentage. In this example, PM = 50% where aggregation risk is high and 75% where it is normal. In this example, CTT = 5% of OM.',
      scope:'Select the benchmark and percentage based on user needs. If the benchmark is a loss or close to break-even, normalise profit (exclude non-recurring items), use a three-year average, or change the benchmark, and document the basis. This tool does not set materiality for a specific item (Specific Materiality); document it in the planning file where needed in accordance with ISA 320. Reassess before evaluating differences. Qualitative differences, or differences whose triviality is in doubt, are accumulated even if below CTT.',
      run(v) {
        const r=range(v.bench,v.pie==='yes'); valid(r,'Select a value from the “Benchmark” list.'); const [lo,hi]=r;
        const om=v.base*v.rate/100;
        const warn=v.base<=0||v.rate<lo||v.rate>hi;
        return result([m('Overall materiality OM',om),m('Performance materiality PM',om*(v.risk==='higher'?0.5:0.75)),m('Clearly trivial misstatement threshold (CTT)',om*0.05),t('Indicative educational range for the percentage',`${lo}% – ${hi}%`)],v.rate<lo||v.rate>hi?'The percentage entered is outside the educational range shown. Review the benchmark, entity type and documented professional judgement before approving any amount.':v.base<=0?'Benchmark amount is zero or negative: do not rely on the calculated OM; normalise the result or change the benchmark and document the basis before planning.':'Document the rationale for the benchmark, percentage and aggregation risk. For interim work, use a forecast full-year amount and recalculate when results are available.',null,warn);
      }
    },
    {
      id:'audit-risk', group:'audit', title:'Audit Risk Model', en:'Audit risk · detection risk', tag:'Educational Exercise',
      description:'Explore the relationship between inherent risk, control risk and detection risk.', ref:auditStandard('ISA 200.17 and A34–A44 · ISA 315 (Revised 2019)'),
      fields:[percent('ar','Assumed audit risk',5,{min:0.01}),percent('ir','Assumed inherent risk',80,{min:0.01}),percent('cr','Assumed control risk',60,{min:0.01}),yesNo('rely','Is reliance on controls planned?','yes')],
      formula:'RMM = IR × CR. DR = AR ÷ RMM. Both equations use decimal fractions.',
      scope:'The percentages are assumed for illustration. Risk may be expressed as levels or in qualitative terms. The nature, timing and extent of procedures are tailored at the assertion level, and higher risk requires more persuasive evidence.',
      run(v) {const rmm=v.rely==='no'?v.ir:v.ir*v.cr/100, dr=v.ar/rmm*100;return result([p('Risk of material misstatement',rmm),p('Calculated detection risk',dr)],dr>100?'The calculated result exceeds 100% for these assumptions, which is outside the range of probability. This does not mean audit procedures can be dispensed with.':'A lower acceptable detection risk increases the need for procedures that detect misstatements, at the assertion level. Note: the multiplicative model is illustrative and educational only and is not a requirement of ISA 200/315; where reliance on controls is not planned, the risk of material misstatement at the assertion level is assessed from inherent risk alone.');}
    },
    {
      id:'tod', group:'audit', title:'Tests of Details — Educational Table', en:'TOD · statistical systematic sampling', tag:'Illustrative Example',
      description:'Calculate the remaining population, TM percentage and confidence, then apply a cell from the educational TOD table. The tables are illustrative and for training purposes only — they are not in ISA 530 / ISA 330; size is a documented professional judgement.', ref:auditStandard('ISA 500.10 · ISA 530.6–8, 14–15'),
      fields:[money('population','Population value before targeted testing',28000000,{min:0.01}),money('target','Value of targeted items excluded',3000000),integer('items','Number of units in the remaining population',250,1e7,1),money('tm','Tolerable misstatement TM',1500000,{min:0.01}),choice('risk','Inherent risk','high',[['high','High'],['medium','Medium / Low']]),yesNo('rely','Does the test support reliance on controls?'),choice('ratio','Expected error as a percentage of TM','5',[0,5,10,20,40].map(k=>[String(k),`${k}%`])),choice('band','TM column in the table','auto',[['auto','Exact match to the listed value'],...bands.map((k,i)=>[String(i),k])])],
      formula:'Net population = total − targeted items. TM% = TM ÷ net × 100. Confidence is based on risk and reliance. Test size is taken from the table cell, testing the entire population if the number of units is fewer than that size.',
      scope:'Document the reconciliation, sampling unit, period and completeness. Assigning columns between points, and the overlapping <50% column, require an approved basis. Do not infer appropriate sampling from sample value alone, and do not project targeted items onto the rest of the population.',
      run(v) {
        const base=v.population-v.target;
        valid(base>0,'The value of targeted items must be less than the total population.');
        const ratio=v.tm/base*100;
        const confidence=v.risk==='high'?(v.rely==='yes'?75:90):(v.rely==='yes'?50:75);
        const row=todTable[v.ratio][confidence];
        const exact=ratio<=0.5?10:limits.findIndex((value,i)=>i!==0&&point(value,ratio));
        let idx=v.band==='auto'?exact:Number(v.band);
        const warnings=[];
        if (v.ratio==='0') warnings.push('An expected error rate of 0% requires a documented basis for believing the population is free from misstatement.');
        if (ratio<0.5) warnings.push('The last published column aggregates rates ≤0.5%. Assess whether the table size is sufficient, particularly if the rate is much lower.');
        if (idx===0 && ratio>=50) {idx=-1; warnings.push('The column headed <50% does not match the rate entered.');}
        if (point(ratio,50)) warnings.push('A rate of exactly 50% is not assigned in the educational table: the first column, “<50%”, does not include 50%; select the column using your professional judgement and document the basis.');
        if (idx>=0 && v.band!=='auto' && idx!==exact) warnings.push('The column was selected manually. Document the basis for using it, based on your professional judgement, before finalising the size.');
        if (idx<0) warnings.push('To determine the sample size, select the TM column using your professional judgement from the published values below and document the basis.');
        const metrics=[m('Value of the population subject to selection',base),p('TM percentage',ratio),p('Confidence',confidence)];
        if(idx<0) metrics.push(t('Column assignment status',`No cell matches exactly — TM% = ${amount(ratio)}%`));
        if(idx>=0) {
          const count=Math.min(v.items,row[idx]);
          metrics.push(t('TM column',bands[idx]),n('Table cell',row[idx]),n('Number of test units',count));
          if(count===v.items) warnings.push('Test all remaining units based on the number entered.');
          else metrics.push(n('Selection interval (in units)',v.items/count));
        }
        const grid=table(['Published TM column','Count at the selected confidence level'],bands.map((band,i)=>[band,row[i]]));
        return result(metrics,warnings.join(' '),grid);
      }
    },
    {
      id:'systematic', group:'audit', title:'Systematic Selection Simulation', en:'Systematic selection · sampling interval', tag:'Selection Exercise',
      description:'Try changing the sample size and start point to see the numbers of the units selected from a numbered list.',ref:auditStandard('ISA 530.8 and Appendix 4'),
      fields:[integer('population','Number of units in the population after reconciliation',257,10000000,1),integer('sample','Number of units to be tested',25,120,1),percent('start','Start position within the first interval',37,{max:99.999999})],
      formula:'Interval = number of units ÷ number of tests. Unit number = 1 + the integer part of (interval × start factor + interval × selection order starting from zero).',
      scope:'An exercise on a population of ordered, counted units, not monetary unit sampling. The start is selected manually here for learning purposes. Record an appropriate random start source for the work and coverage, and check that the ordering of the population does not contain a periodic pattern that coincides with the interval.',
      run(v) {
        valid(v.sample>=1&&v.sample<=v.population,'The number of test units must be between 1 and the number of units in the population.');
        const interval=v.population/v.sample, offset=interval*v.start/100;
        const rows=Array.from({length:v.sample},(_,i)=>[i+1,Math.min(v.population,Math.floor(offset+i*interval)+1)]);
        return result([n('Selection interval',interval),n('First unit',rows[0][1]),n('Last unit',rows[rows.length-1][1])],'Link each number to the fixed sample identifier in the saved copy of the population. If a pattern related to the interval exists, change the ordering of the population on a documented basis or choose another method.',table(['Selection order','Unit number in the population list'], rows));
      }
    },
    {
      id:'toc', group:'audit', title:'Tests of Controls — Educational Table', en:'TOC · control operation', tag:'Illustrative Example',
      description:'Test the effect of control frequency and failures on the minimum size and expansion. The tables are illustrative and for training purposes only — they are not in ISA 530 / ISA 330; size is a documented professional judgement.',ref:auditStandard('ISA 330.8–17 · ISA 530.12–13, 15'),
      fields:[choice('freq','Nature and frequency of the control','daily',[['daily','Manual — daily / multiple times a day'],['weekly','Manual — weekly'],['monthly','Manual — monthly'],['quarter','Manual — quarterly'],['annual','Manual — annual'],['auto','Automated application control']]),yesNo('itgc','Is it supported by effective ITGCs?'),integer('initial','Units tested in the initial test',25,100000),integer('failed','Failures in the initial test',1,100000),integer('extension','Number of units tested in the expansion',0,100000),integer('failed2','Failures in the expansion',0,100000)],
      formula:'The initial limits for daily / weekly / monthly / quarterly / annual are 25 / 5 / 3 / 2 / 1. The daily expansion is +15 for one failure and +30 for two failures, and the weekly expansion is +10 for one failure.',
      scope:'The minimum limits are as shown in the table. Investigate the cause of each deviation, and determine the scope of testing and the period of reliance. Expansion for an automated control is conditional on the full table, and on the initial limit for each control and transaction type. If it is exceeded or population circumstances differ, consult the methodology reference.',
      run(v) {
        const minimum={daily:25,weekly:5,monthly:3,quarter:2,annual:1,auto:1}[v.freq];
        valid(v.failed<=v.initial && v.failed2<=v.extension,'Failures cannot exceed the items tested at any stage.');
        if(v.freq==='auto'&&v.itgc!=='yes') return result([t('Result','Test requires redesign')],'The basis for testing a single application assumes ITGCs are effective. Assess the effect of insufficient evidence on the control and the alternative design.');
        let required=0;
        if(v.freq==='daily'&&v.failed<=2) required=v.failed*15;
        if(v.freq==='weekly'&&v.failed===1) required=10;
        if(v.freq==='auto'&&v.failed===1) required=12;
        if(v.initial<minimum) return result([n('Initial limit',minimum),n('Initially tested',v.initial),t('Result','Initial limit not completed')]);
        if(v.freq==='daily'&&v.failed>2) return result([n('Initial limit',minimum),n('Observed failures',v.failed),t('Result','Exceeds the listed expansion paths')],'Review the effect of the failures on control risk and adjust the response before assuming reliance is possible.');
        let outcome='Provisionally satisfactory per the table';
        if(v.failed2>0||v.failed>0&&required===0) outcome='Not satisfactory per the table';
        else if(v.extension<required) outcome='Expansion required before concluding';
        const note=v.freq==='auto'&&required?'An expansion of 12 was shown with a double-asterisk reference. Review the conditions for applying it and document the reliance decision.':'Verify the cause and nature of the deviation and the alternative procedures. The result is not a substitute for the judgement on reliance.';
        return result([n('Initial limit',minimum),n('Table expansion',required),n('Total items tested',v.initial+v.extension),t('Result',outcome)],note);
      }
    },
    {
      id:'ipe', group:'audit', title:'Reliability Testing of an Entity-Prepared Report', en:'IPE · completeness and accuracy', tag:'Illustrative Example',
      description:'Specify the reliability test for the report you are relying on, such as an aged receivables listing or a project cost record. The tables are illustrative and for training purposes only — they are not in ISA 530 / ISA 330; size is a documented professional judgement.',ref:auditStandard('ISA 500.9 · ISA 265'),
      fields:[integer('rows','Report items',180,1e9,1),choice('risk','Risk of using the report data','high',[['low','Lower'],['high','Higher']]),integer('tested','Number of items tested',25,1e9),integer('errors','Unexplained differences',1,1e9)],
      formula:'Population ≤50: minimum 5 or 10. From 51 to 250: 15 or 25. More than 250: 25 or 40. Test all if the population is smaller than the minimum.',
      scope:'Agree the count and total to the source, and test completeness from an independent source to the report and accuracy at field level. Address any exception by investigating the cause and effect and testing the correction or an alternative.',
      run(v) {
        valid(v.tested<=v.rows&&v.errors<=v.tested,'Check that the items tested are within the population and that the number of differences is within the items tested.');
        const lower=v.rows<=50?5:v.rows<=250?15:25, higher=v.rows<=50?10:v.rows<=250?25:40, minimum=Math.min(v.rows,v.risk==='high'?higher:lower);
        return result([n('Minimum count',minimum),n('Units tested',v.tested),n('Differences',v.errors)],v.errors?'Investigate all differences. Treat the error as systematic until evidence shows it is isolated.':v.tested<minimum?'Complete the required count and document the selection and coverage.':'Document the evidence over the validity of the extraction and the completeness and accuracy of the report before relying on it.');
      }
    },
    {
      id:'deficiency-severity', group:'audit', title:'Internal Control Deficiency Severity Engine', en:'Deficiency severity · likelihood × potential magnitude', tag:'Site methodology · ISA 265',
      description:'Assess the severity of a control deficiency by multiplying likelihood by the potential magnitude of misstatement — not the actual misstatement — with an aggregation step for related deficiencies and the effect of compensating controls.',
      ref:auditStandard('ISA 265.6–11 and A5–A30'),
      fields:[choice('likelihood','Likelihood that the deficiency will lead to a future misstatement','reasonable',[['remote','Remote'],['reasonable','Reasonably possible — more than remote'],['high','High']]),money('potential','Maximum potential magnitude of misstatement from this deficiency',900000,{min:0}),money('related','Additional potential magnitude from related deficiencies (same account/assertion/root cause)',300000),money('materiality','Overall materiality for the financial statements',1000000,{min:0.01}),money('specific','Lower specific materiality for the affected item (0 = not applicable)',0),choice('central','Is the deficiency in a pervasive control? (control environment, anti-fraud, period-end close and related party controls)','no',[['yes','Yes'],['no','No']]),yesNo('fraudSuscept','Is the process inherently susceptible to loss or fraud?','no'),choice('compensating','Compensating control for the same deficiency','none',[['none','No compensating control'],['design','Exists and is appropriately designed, but its operating effectiveness has not been tested'],['tested','exists and its operating effectiveness has been tested, and it is shown to address the same objective with sufficient precision']])],
      formula:'Site-specific teaching methodology for structuring the judgement required by ISA 265.7–9 — the standard itself imposes neither a matrix nor percentages: total potential magnitude = the potential magnitude of the deficiency + the potential magnitude of the deficiencies associated with it (the aggregation step). Total potential magnitude is compared with the lower applicable materiality (specific materiality if there is one, otherwise overall materiality). \'Reasonable possibility\' means more than remote. A tested, effective compensating control lowers the likelihood grade used in this exercise by one grade, and does not eliminate the deficiency.',
      scope:'A significant deficiency is a deficiency — or a combination of deficiencies — that, in professional judgement, is important enough to merit attention by those charged with governance (ISA 265.6(b)). An actual misstatement is not required: a deficiency that has not yet resulted in any misstatement may be significant if the potential magnitude is material and the likelihood is more than remote. The significance factors in ISA 265.A5–A6 include: the likelihood of future misstatements, the susceptibility of the related assets or liabilities to loss or fraud, the subjectivity and complexity of judgements, the financial amounts exposed, the volume of current and expected future activity in the account or class of transactions, the importance of the control to the financial reporting process, the cause and frequency of exceptions, and the interaction of the deficiency with other deficiencies. A compensating control mitigates severity only if it achieves the same objective as the deficient control, covers the same period, is sufficiently precise, and its design has been evaluated — and its operating effectiveness too where reliance is placed on it for mitigation. The output here is a documented starting point for judgement, not a substitute for it: document the factors and the basis, discuss the deficiency with management first (unless their integrity is in doubt), then communicate significant deficiencies in writing to those charged with governance on a timely basis.',
      run(v) {
        valid(v.potential+v.related>0,'Enter a potential magnitude greater than zero for the deficiency or for the deficiencies associated with it.');
        const applicable=v.specific>0?Math.min(v.materiality,v.specific):v.materiality;
        const total=v.potential+v.related;
        const ratio=total/applicable*100;
        let like=v.likelihood;
        if(v.compensating==='tested'&&like==='high') like='reasonable';
        else if(v.compensating==='tested'&&like==='reasonable') like='remote';
        const magBand=ratio>=100?'Material or greater':ratio>=50?'Close to material (≥50% of applicable materiality)':'Below half of applicable materiality';
        let verdict='Non-significant deficiency — report to management as appropriate';
        if(like!=='remote'&&ratio>=100) verdict='Significant deficiency — report in writing to those charged with governance';
        else if(like!=='remote'&&(ratio>=50||v.central==='yes'||v.fraudSuscept==='yes')) verdict='Strong candidate for a significant deficiency — documented judgement required before closing';
        const warn=verdict!=='Non-significant deficiency — report to management as appropriate';
        let note=like==='remote'?'Likelihood is remote in this exercise: the deficiency does not reach the significance threshold however large the potential magnitude alone, but reassess if the likelihood changes or related deficiencies accumulate.':'Potential — not actual — magnitude is the basis for judgement: a deficiency with no actual misstatement yet may be significant.';
        if(v.related>0) note+=' Related deficiencies (same account, assertion, component, location or root cause) have been aggregated and evaluated together before concluding, just as each deficiency must be evaluated individually and in combination.';
        if(v.compensating==='design') note+=' The compensating control is designed only and its operating effectiveness has not been tested: no mitigation in this exercise until its operation is tested and its precision and coverage of the objective and the period are established.';
        if(v.compensating==='tested') note+=' The tested compensating control lowered the likelihood grade used by one grade; the deficiency itself remains, is documented, and is reported according to its post-mitigation result — it is not eliminated.';
        if(v.central==='yes') note+=' A deficiency in a central control (control environment, anti-fraud, period-end close or related parties) carries greater qualitative weight even if potential magnitude alone is below materiality.';
        const grid=table(['Likelihood \\ Possible magnitude','Below 50% of materiality','50% to below materiality','Material or greater'],[['Remote','Not significant','Not significant','Not significant — reassess if likelihood changes'],['More than remote','Usually not significant','Strong candidate for significant','Significant'],['High','Candidate where qualitative factors are present','Strong candidate for significant','Significant']]);
        return result([m('Total potential magnitude (after aggregation)',total),m('Applicable materiality for comparison',applicable),p('Potential magnitude as a percentage of applicable materiality',ratio),t('Potential magnitude band',magBand),t('Likelihood used after the compensating control',like==='remote'?'Remote':like==='reasonable'?'More than remote':'High'),t('Severity result (site methodology)',verdict)],note,grid,warn);
      }
    },
    {
      id:'analytics', group:'audit', title:'Precision of the expectation and the threshold for investigating differences in analytical procedures', en:'ISA 520 · expectation precision & acceptable difference', tag:'ISA 520 · Teaching exercise',
      description:'Link the required precision of the expectation and the threshold for investigating differences to the assessed risk, the reliability of the data, the level of disaggregation and the predictability of the relationship, before comparing the expectation with the recorded amount.',
      ref:auditStandard('ISA 520.5–7 and A6–A16'),
      fields:[money('pm','Performance materiality PM',500000,{min:0.01}),choice('risk','Assessed risk of material misstatement for the assertion','high',[['significant','Significant risk / fraud risk'],['high','High'],['moderate','Medium'],['low','Low']]),choice('data','Reliability of the data used to build the expectation','independent',[['independent','Independent or tested (external source / IPE tested for accuracy and completeness)'],['controls','Internal with controls tested for effectiveness'],['untested','Internal, untested']]),choice('disagg','Level of disaggregation of the expectation','monthly',[['monthly','High: monthly and/or by product, location or project'],['quarterly','Medium: quarterly or in total by segment'],['annual','Low: annual total only']]),choice('predict','Predictability of the relationship','stable',[['stable','Stable and predictable (contractual / steady operational)'],['variable','Variable but with understandable drivers'],['volatile','Volatile, new or subject to significant estimation']])],
      formula:'The coefficients below are training coefficients for this exercise only — ISA 520 does not specify any percentage or coefficient. Threshold for investigating differences = PM × risk coefficient × data coefficient × disaggregation coefficient × predictability coefficient. Risk coefficients: significant/fraud 0.40, high 0.50, medium 0.65, low 0.80. Data: independent/tested 1.00, internal with tested controls 0.90, internal untested 0.75. Disaggregation: high 1.00, medium 0.90, low 0.80. Predictability: stable 1.00, variable 0.85, volatile 0.70. The result is always below PM.',
      scope:'The threshold for investigating differences is the threshold above which any difference between the expectation and the recorded amount is investigated; it is not an \'allowable difference\' to be left unexamined, and meeting it does not remove the need to evaluate smaller differences if they indicate a pattern or bias. Deriving the threshold below performance materiality is a site training methodology: ISA 520.5(d)/A16 leave its determination to professional judgement in light of materiality, without fixing it below PM. Precision here is how close the required expectation must be to the expected correct amount: the narrower the threshold, the greater the precision required and the greater the procedure\'s ability to detect a material misstatement. For a significant risk or fraud risk, if the response consists of substantive procedures alone, it must include tests of details (ISA 330.21). Testing entity data for accuracy and completeness does not make it independent; independence is a property of the source, not a result of testing. Document the expectation, its data source, the threshold, the result and the investigation in the analytical procedure workpaper.',
      run(v) {
        const riskF={significant:0.40,high:0.50,moderate:0.65,low:0.80}[v.risk];
        const dataF={independent:1.00,controls:0.90,untested:0.75}[v.data];
        const disF={monthly:1.00,quarterly:0.90,annual:0.80}[v.disagg];
        const predF={stable:1.00,variable:0.85,volatile:0.70}[v.predict];
        valid([riskF,dataF,disF,predF].every(Number.isFinite),'Select a value from each list.');
        const threshold=v.pm*riskF*dataF*disF*predF;
        const warn=v.risk==='significant'||v.data==='untested';
        const note=v.risk==='significant'
          ? 'Significant risk or fraud risk: narrow the threshold as calculated; if your response consists of substantive procedures alone, it must include tests of details designed specifically for that risk (ISA 330.21), and treat the analytical procedure as complementary.'
          : v.data==='untested'
          ? 'Untested internal data: test its accuracy and completeness before relying on the expectation, or obtain data from a more independent source; a narrow threshold does not compensate for weak data.'
          : 'Investigate every difference exceeding the threshold: apply the practical acceptance criteria drawn from ISA 520.7 and its application guidance — a plausible explanation that is consistent with other evidence, precise enough to explain the difference, and corroborated by evidence.';
        return result([m('Threshold for investigating differences (investigate above this)',threshold),p('Threshold as a percentage of PM',threshold/v.pm*100),m('Performance materiality PM',v.pm),t('Required precision','± '+asMoney(threshold)+' around the expectation')],note,null,warn);
      }
    },
    {
      id:'screening', group:'audit', title:'Screening a population with a filtering rule: from the rule to the list of outliers', en:'Population screening · data-analysis analytics', tag:'ISA 520 · Teaching exercise',
      description:'Apply a filtering rule (an amount threshold or a ratio range) to a complete population of 120 payments to suppliers and contractors of a hypothetical real estate developer, and obtain the list of outliers to be investigated — and practise the two failure modes of screening: a non-homogeneous population, and too many outliers.',
      ref:auditStandard('ISA 520.5–7 and A4–A16 · ISA 315 · ISA 500'),
      fields:[choice('rule','Filtering rule','amount',[['amount','Amount threshold: the payment exceeds a threshold'],['ratio','Ratio range: paid ÷ approved outside the range']]),choice('scope','Scope of application of the amount rule','all',[['all','A single rule for the whole population'],['project','A threshold per project: a multiple of the median of the project\'s payments']]),money('threshold','Amount threshold where a single rule is applied',500000,{min:0.01}),number('multiple','Median multiple where applied per project',3,{min:0.01}),percent('bandLo','Lower bound of the ratio range',90,{min:0.01}),percent('bandHi','Upper bound of the ratio range',105,{min:0.01,max:200})],
      formula:'Automated screening of the entire hypothetical population (120 payments, totalling SAR 35,344,660): the amount rule compares the amount paid with the threshold — a single threshold for the population, or a multiple of the median payment for the item\'s project where applied per project (medians: Northern 62,744.5; Central 120,162; Utilities 241,364.5; Infrastructure 781,498.5 SAR) — and the ratio rule compares paid ÷ approved per the payment certificate against the two bounds of the range. The population is fixed with seeded items, so results do not change between runs.',
      scope:'Analytical screening using data analytics tools is a supporting procedure, not evidence in itself: in risk assessment it directs attention to unusual items (ISA 315), and as a substantive analytical procedure it provides evidence only when built on an independent expectation and a risk-disciplined threshold for investigating differences, as in the accompanying expectation-precision tool (ISA 520.5–7); its output is a list of items to investigate, not a list of misstatements. The two failure modes practised here: (1) a non-homogeneous population — projects of inherently different sizes cannot be covered by a single amount rule; (2) volume — many outliers mean the rule is wrong, not that the population is corrupt, so rebuild the expectation rather than chasing the list. Before relying on the population data, test its accuracy and completeness (IPE) as in the Sampling Studio, and document the rule, the data source and its reliability, the result, and the follow-up of every outlier.',
      run(v) {
        const ratioOf = row => row.paid / row.certified * 100;
        let outliers, ruleText;
        if (v.rule === 'ratio') {
          valid(v.bandLo > 0 && v.bandHi > 0, 'The bounds of the ratio range must be positive.');
          valid(v.bandLo < v.bandHi, 'The lower bound of the ratio range must be less than the upper bound.');
          outliers = screenPop.filter(row => ratioOf(row) < v.bandLo || ratioOf(row) > v.bandHi);
          ruleText = `The paid-to-approved ratio falls outside ${amount(v.bandLo)}% – ${amount(v.bandHi)}%`;
        } else if (v.scope === 'project') {
          valid(v.multiple > 0, 'The median multiple must be positive.');
          outliers = screenPop.filter(row => row.paid > v.multiple * screenMedians[row.projectIndex]);
          ruleText = `The payment exceeds ${amount(v.multiple)} × the median payment for the item's project`;
        } else {
          valid(v.threshold > 0, 'The amount threshold must be positive.');
          outliers = screenPop.filter(row => row.paid > v.threshold);
          ruleText = `The payment exceeds ${asMoney(v.threshold)}`;
        }
        const outValue = outliers.reduce((total, row) => total + row.paid, 0);
        const share = outliers.length / screenPop.length * 100;
        const byProject = screenProjects.map((project, p) => outliers.filter(row => row.projectIndex === p).length);
        const concentration = outliers.length ? Math.max(...byProject) / outliers.length * 100 : 0;
        const warn = share > 15 || concentration >= 70;
        let note;
        if (!outliers.length) note = 'No outliers under this rule: do not conclude that the population is clean; the rule may simply be too wide to detect anything. Revisit the expectation on which the rule was built and try narrowing it, and remember that the absence of outliers is not audit evidence in itself.';
        else if (share > 15) note = `There are ${outliers.length} outliers (${amount(share)}% of the population items) — too many to follow up item by item efficiently: at this volume, the rule is the problem, not the population. Rebuild the expectation — segment by project, or use a ratio rule with no size measure — instead of chasing the whole list.`;
        else if (concentration >= 70) note = `The outliers are concentrated in a single project (${amount(concentration)}% of them): a sign that the population is not homogeneous. Project sizes differ by nature, and a single rule penalises the largest project. Apply the rule to each project separately, or use a ratio rule.`;
        else note = 'A manageable list of outliers: investigate every item on it (the approved payment certificate, the contract, the payment approval, post-close items); an outlier is an indicator requiring investigation, not a proven misstatement, and screening alone is not evidence.';
        if (v.rule === 'ratio' && outliers.length) note += ' The ratio rule has no scale: that is why differences in project sizes do not disadvantage it, as they do with a single amount threshold.';
        const rows = outliers.map(row => [row.id, row.project, amount(row.paid), amount(row.certified), amount(ratioOf(row)) + '%']);
        return result([n('Population items', screenPop.length), m('Total population value', screenTotal), n('Outlier items', outliers.length), p('Outliers as a share of population items', share), m('Value of outliers', outValue), t('Rule applied', ruleText)], note, outliers.length ? table(['ID', 'Project', 'Paid (SAR)', 'Approved per payment certificate (SAR)', 'Paid ÷ approved'], rows) : null, warn);
      }
    },
    {
      id:'rollforward', group:'audit', title:'Roll-forward of inventory between the count date and the reporting date', en:'Roll-forward / roll-back · inventory bridging', tag:'ISA 501',
      description:'Build a quantitative bridge between a count quantity taken on a date other than the reporting date and the final inventory listing, and compare the result with what is recorded.',ref:auditStandard('ISA 501.5'),
      fields:[choice('direction','Direction of the bridge','forward',[['forward','Count before the reporting date — roll forward'],['back','Count after the reporting date — roll back']]),number('counted','Quantity counted at the count date (units)',12400,{min:0}),number('receipts','Quantities received between the two dates (units)',3150,{min:0}),number('issues','Quantities issued (sales and issues) between the two dates (units)',2780,{min:0}),number('recorded','Quantity recorded in the final inventory listing at the reporting date (units)',12760,{min:0}),integer('gap','Number of days between the count date and the reporting date',11,3660,0),choice('controls','Control over inventory movements in the intervening period','effective',[['effective','Effective control and tested perpetual records'],['weak','Weak control or untested perpetual records'],['periodic','Periodic inventory system — no perpetual movement records']])],
      formula:'Roll forward: expected quantity at the reporting date = counted + received − issued in the intervening period. Roll back: expected quantity at the reporting date = counted later − received in the intervening period + issued in it. Difference = recorded − expected.',
      scope:'ISA 501.5 requires procedures to obtain evidence that changes in inventory between the count date and the date of the financial statements are properly recorded; the calculator builds only the quantitative bridge and does not replace testing the movements of the intervening period themselves (receipt and issue documents and cut-off on both sides of the two dates). Factors that expand the bridge work: the effectiveness of control over movements, the assessed risk for inventory, the length of the time gap, and the volume and nature of activity in it. Site-specific practical guidance (not stated in ISA 501.5): Site-specific practical guidance (not stated in ISA 501.5): under a periodic inventory system there are no movement records on which to build the bridge, so acceptance is limited to a short gap or a verified halt in movements; otherwise, request a count at the reporting date or perform alternative procedures, and evaluate the effect of unavailable evidence under ISA 705. The 31-day threshold used in this tool\'s decision is a tool-specific indicative threshold, and ISA 501 sets no day limit. Test receipts and issues using a sample of their documents, and ensure that each movement enters the bridge only once and that goods in transit are treated consistently with the terms for transfer of ownership.',
      run(v) {
        const forward=v.direction==='forward';
        const expected=forward?v.counted+v.receipts-v.issues:v.counted-v.receipts+v.issues;
        const diff=v.recorded-expected;
        const rows=[['Quantity counted at the count date',v.counted],['Quantities received between the two dates',forward?v.receipts:-v.receipts],['Quantities issued between the two dates',forward?-v.issues:v.issues],['Expected quantity at the reporting date',expected],['Quantity recorded in the final inventory listing',v.recorded],['Difference (recorded − expected)',diff]];
        const warn=v.controls!=='effective'||v.gap>31||diff!==0;
        let decision='Accept the bridge with testing of intervening-period movements';
        if(v.controls==='periodic') decision='The bridge alone is insufficient under a periodic inventory system';
        else if(v.controls==='weak'||v.gap>31) decision='Expand the bridge work or request a count at the reporting date';
        let note=diff===0?'The bridge agreed quantitatively to the final listing. Document the testing of receipt and issue documents and cut-off before concluding on existence and completeness.':'There is a difference between the bridge and the final listing: investigate its cause (count error, unrecorded movement, cut-off, or damage/theft) and evaluate its effect as a potential misstatement before concluding.';
        if(v.controls==='periodic') note+=' There are no perpetual records under the periodic system: the roll-forward is accepted only for a short gap or a verified halt in movements; otherwise a count at the reporting date or alternative procedures are required.';
        else if(v.controls==='weak') note+=' Control over movements is weak or untested: expand the testing of intervening-period documents and do not rely on movement records without reperformance.';
        if(v.gap>31&&v.controls==='effective') note+=' The gap exceeds one month: even with effective control, evaluate whether the volume of activity in the gap requires a count closer to the reporting date.';
        return result([n('Expected quantity at the reporting date',expected),n('Difference from recorded (units)',diff),t('Bridge decision',decision)],note,table(['Item','Quantity (units)'],rows.map(([label,value])=>[label,amount(value)])),warn);
      }
    },
    {
      id:'projection', group:'report', title:'Projecting misstatements from a sample in tests of details', en:'Misstatement projection', tag:'Ratio method · Example',
      description:'Separate the measured misstatement in the sample from the anomalous exception and from items tested in full.',ref:auditStandard('ISA 530.13–15 and A18–A23 · ISA 450'),
      fields:[money('sub','Value of the sampling population after excluding targeted items and the anomalous item',10000000,{min:0.01}),money('sample','Value of the sample included in the projection',1000000,{min:0.01}),signed('sampleError','Sample misstatements included in the projection',25000),signed('anomaly','Uncorrected anomalous misstatement excluded from the projection',25000),signed('targeted','Uncorrected misstatements in targeted items',70000),money('tm','TM for the sampling population',300000,{min:0.01})],
      formula:'Projected misstatement = sample error ÷ sample value × its population. Add the effect of the uncorrected anomalous item on the population, and present errors in targeted items in the overall evaluation without projection.',
      scope:'This is an exercise for a single stratum and a simplified ratio method. Use a consistent sign convention for all amounts. The existence of offsets requires misstatements to be evaluated each according to its nature. Excluding an anomaly requires a high degree of certainty after additional procedures. The projection is a point estimate subject to sampling risk.',
      run(v) {
        valid(v.sample<=v.sub,'The sample value must not exceed the value of its population.');
        const projected=v.sampleError/v.sample*v.sub, sampled=projected+v.anomaly;
        const grand=sampled+v.targeted, breach=Math.max(Math.abs(sampled),Math.abs(grand))>=v.tm;
        return result([p('Signed misstatement ratio',v.sampleError/v.sample*100),m('Projection',projected),m('Projection + anomalous item',sampled),m('Total including targeted errors',grand)],breach?(Math.abs(sampled)>=v.tm?'The estimated misstatement of the sampling population reached or exceeded TM. Request investigation and correction, or expand/modify the audit procedures.':'The total including targeted items reached or exceeded TM even though the estimate for the sampling population alone is below it; evaluate the overall effect before concluding.'):'Examine how close the estimate is to TM, sampling risk, and any qualitative misstatements before concluding.',null,breach);
      }
    },
    {
      id:'sum', group:'report', title:'Mini exercise (3 items) on the logic of the summary of misstatements — not an accumulation tool for a real file', en:'SUM · uncorrected misstatements', tag:'ISA 450 · Teaching example',
      description:'Accumulate misstatements by category, correction status and qualitative effect. An exercise of only 3 items — real accumulation under ISA 450 is not limited in number of items, and includes evaluating the effect of uncorrected misstatements from prior periods.',ref:auditStandard('ISA 450.5–15 and A2–A3'),
      fields:[money('om','Final overall materiality',700000,{min:0.01}),money('pm','Final performance materiality',350000,{min:0.01}),...[[180000,'factual','open'],[190000,'judgmental','open'],[-40000,'projected','fixed']].flatMap(([value,kind,status],j)=>{const i=j+1;return [caseNumber(i,'Signed misstatement amount',value),choice('kind'+i,'Misstatement category '+i,kind,[['factual','Factual'],['judgmental','Judgemental'],['projected','Projected']]),choice('status'+i,'Correction status '+i,status,[['open','Uncorrected'],['fixed','Corrected']]),yesNo('qual'+i,'Qualitative significance or doubt about triviality '+i,'no')];})],
      formula:'CTT in this teaching example = 5% of OM. The calculator presents absolute values and signed amounts, and calculates uncorrected differences separately from corrected ones.',
      scope:'The sign of the amount follows the unified direction of effect. Review each misstatement individually, and the effects of prior periods and disclosures. Do not rely on net differences alone. Exceeding PM is an indicator to review the procedures and consider technical consultation, and the final judgement takes account of size, nature and circumstances.',
      run(v) {
        valid(v.pm<v.om,'Performance materiality must be less than overall materiality.');
        const ctt=v.om*.05, open=[], types={factual:'Factual',judgmental:'Judgemental',projected:'Projected'}, rows=[];
        for(let i=1;i<=3;i++) {
          const value=v['amount'+i], qualitative=v['qual'+i]==='yes', uncorrected=v['status'+i]==='open';
          const include=qualitative||Math.abs(value)>=ctt;
          if(include&&uncorrected) open.push({value,qualitative});
          rows.push([i,types[v['kind'+i]],asMoney(value),uncorrected?'Uncorrected':'Corrected',!uncorrected?'Corrected — not included in uncorrected':include?'Accumulated':'Below CTT, assuming clearly trivial']);
        }
        const magnitude=open.reduce((a,b)=>a+Math.abs(b.value),0), net=open.reduce((a,b)=>a+b.value,0);
        let note='Request correction and evaluate the quantitative and qualitative effect, together with prior-period factors.';
        if(magnitude>=v.om) note='Evaluate the misstatements individually and in aggregate, and the effect of not correcting them on the opinion. The absolute total is a misstatement level in this exercise.';
        else if(magnitude>=v.pm) note='Request correction and assess whether additional procedures or technical consultation are needed.';
        if(open.some(item=>item.qualitative)) note+=' There is a qualitative indication that requires separate evaluation, regardless of the amount.';
        return result([m('CTT',ctt),m('Net uncorrected',net),m('Gross uncorrected, without offsetting',magnitude),n('Aggregated uncorrected items',open.length)],note,table(['Item','Category','Amount','Status','Treatment'],rows));
      }
    },
    {
      id:'opinion', group:'report', title:'Opinion pathway in the auditor\'s report', en:'Opinion decision · ISA 705 & ISA 570', tag:'Decision exercise',
      description:'Test the difference between a proven misstatement and an inability to obtain evidence, then evaluate the going concern position.',ref:auditStandard('ISA 700 · ISA 705.5–10 · ISA 706 · ISA 570'),
      fields:[choice('kind','Nature of the matter','scope',[['none','Sufficient evidence and no material misstatement'],['actual','Proven misstatement'],['scope','Inability to obtain sufficient evidence']]),triage('material','Is the effect, or the possible effect, material?','yes'),triage('pervasive','Is the effect, or the possible effect, pervasive?','no'),choice('gc','Going concern in a separate scenario','normal',[['normal','The basis is appropriate and there is no material uncertainty'],['disclosed','The basis is appropriate and the material uncertainty is adequately disclosed'],['underdisclosed','Material uncertainty with inadequate disclosure'],['wrong','Use of the going concern basis is inappropriate']])],
      formula:'Material but not pervasive misstatement: qualified. Material and pervasive misstatement: adverse. Material but not pervasive inability to obtain evidence: qualified. Inability to obtain evidence with possible material and pervasive effects: disclaimer.',
      scope:'Concurrent causes are evaluated together. Pervasive may include an effect that is not confined, a substantial proportion, or a disclosure that is fundamental to understanding the financial statements. Refer to the version of ISA 570 in effect for the period and jurisdiction and to the going concern presentation requirements.',
      run(v) {
        let opinion='Unmodified';
        if(v.kind!=='none'&&v.material==='pending') opinion='Complete the materiality evaluation';
        if(v.kind!=='none'&&v.material==='yes') opinion=v.pervasive==='pending'?'Complete the pervasiveness evaluation':v.pervasive==='no'?'Qualified':v.kind==='actual'?'Adverse':'Disclaimer of opinion';
        const gc={normal:'This scenario has no effect on modifying the opinion',disclosed:'A separate Material Uncertainty Related to Going Concern section where disclosure is adequate, with an unmodified opinion on this matter',underdisclosed:'A qualified or adverse opinion, depending on pervasiveness',wrong:'Adverse opinion'}[v.gc];
        const final=v.gc==='wrong'?'Adverse — the going concern basis is inappropriate':opinion;
        return result([t('Combined final opinion',final),t('Analysis of the first matter',opinion),t('Effect of the going concern position, separately',gc)],'The two outcomes are separate analyses. Draft the Basis for Opinion only after reviewing all closing matters and governance communications. A KAM or an Emphasis of Matter does not replace a modified opinion or a Material Uncertainty section.');
      }
    },
    {
      id:'opinion-carry', group:'report', title:'Carrying a modified opinion forward across periods', en:'Comparatives carry-over · ISA 710', tag:'Decision exercise',
      description:'Identify the prior-period position and where its remaining effect sits, and derive the reporting treatment for the current period when corresponding figures are presented.',ref:auditStandard('ISA 710.6–15 · ISA 510 · ISA 705'),
      fields:[choice('scenario','Prior-period position','carry',[['carry','Prior opinion was modified and the matter remains unresolved'],['cleanfound','Prior opinion was unmodified and a prior-period misstatement has now been discovered'],['predecessor','The prior period was audited by a predecessor auditor'],['unaudited','The prior period was never audited']]),choice('reach','Where the remaining effect sits (for the carry-forward and discovery cases)','both',[['both','Both the current-period and corresponding figures'],['comparability','Corresponding figures / comparability only'],['resolved','The matter has been resolved, accounted for and properly disclosed']]),yesNo('amended','Has management amended the prior financial statements and has the auditor audited the amendment? (for the discovery case)','no')],
      formula:'Ask where the remaining effect sits: in today\'s figures, in comparability alone, or gone. Where the effect sits determines the extent of the reference in the Basis for the modified current-period opinion.',
      scope:'The example assumes the corresponding figures approach: a single opinion on the current-period financial statements, with the corresponding figures forming an integral part of them and no separate opinion. Under the comparative financial statements approach, an opinion is expressed on each period and the treatment differs.',
      run(v) {
        if(v.scenario==='predecessor') return result([t('Reporting treatment','Other Matter paragraph covering the three predecessor auditor elements'),t('Elements','Audited by a predecessor auditor · The type of opinion expressed and, if modified, the reasons for the modification · The date of that auditor\'s report')], 'The paragraph is included unless law or regulation prohibits disclosure and the auditor decides to refer to the predecessor auditor (ISA 710.13). No names are given in the body of this training paragraph; follow your jurisdiction\'s requirements on naming.');
        if(v.scenario==='unaudited') return result([t('Reporting treatment','Other Matter paragraph: corresponding figures are unaudited'),t('Remaining obligation','The ISA 510 procedures on opening balances still apply')], 'The fact that the prior period was not audited does not remove the need for evidence on opening balances; if sufficient evidence on them cannot be obtained, modify the current-period opinion in accordance with ISA 705.');
        if(v.scenario==='cleanfound') {
          if(v.amended==='yes') return result([t('Reporting treatment','New report on the amended financial statements + Emphasis of Matter paragraph'),t('Content of the Emphasis of Matter','Reference to the note that explains the reason for amending the prior financial statements and to the earlier report')], 'The Emphasis of Matter here is not a modification; the opinion on the amended financial statements is unmodified in respect of the amendment itself, provided it has been properly accounted for and disclosed.');
          return result([t('Reporting treatment','Modified opinion in respect of the corresponding figures'),t('Type','Qualified or adverse, depending on the materiality and pervasiveness of the misstatement discovered')], 'Management has not amended: the misstatement remains within the corresponding figures presented, so the current-period opinion is modified in respect of them even though the current-year figures are clean.');
        }
        if(v.reach==='resolved') return result([t('Reporting treatment','No carry-forward — unmodified opinion on the matter'),t('Basis','The matter has been resolved, properly accounted for and properly disclosed')], 'Document the evidence of resolution and of the accounting treatment; the mere passage of a year does not resolve a matter.');
        if(v.reach==='comparability') return result([t('Reporting treatment','Modified opinion for the current period'),t('Extent of the Basis for Modification','Refers to the corresponding figures only')], 'The current-period figures are clean in themselves; the modification arises solely from the effect of the earlier matter on comparability.');
        return result([t('Reporting treatment','Modified opinion for the current period'),t('Extent of the Basis for Modification','Refers to both the current-period figures and the corresponding figures')], 'The remaining effect is live in both sets of figures; the type of modification (qualified / adverse / disclaimer) is derived using the opinion pathway tool in accordance with ISA 705.');
      }
    },
    {
      id:'review-conclusion', group:'report', title:'Modified conclusion in a review of interim financial information', en:'Modified review conclusions · ISRE 2410', tag:'Decision exercise',
      description:'Derive the review conclusion from the nature of the matter — using ISRE 2410 logic alone, not ISA 705 logic.',ref:auditStandard('ISRE 2410 · IAS 34'),
      fields:[choice('issue','Nature of the matter','departure',[['none','No matter — the review was completed with no material misstatement'],['departure','Proven departure from the applicable framework (IAS 34)'],['scope','Restrictions on the scope of the review'],['incomplete','Inability to complete the review for other reasons']]),choice('source','Source of the scope limitation (for the scope-restriction case)','mgmt',[['mgmt','Imposed by management and not removed'],['other','Other circumstances beyond the control of the entity\'s management'],['confined','Other circumstances, and the limitation is clearly confined to specific matters']]),triage('lawreq','Does law or regulation require a report to be issued even though the review cannot be completed?','no'),triage('material','Is the effect, or the possible effect, material?','yes'),triage('pervasive','Is the effect, or the possible effect, pervasive?','no')],
      formula:'Material but not pervasive departure: qualified conclusion. Material and pervasive departure: adverse conclusion. A limitation imposed by management and not removed: no conclusion at all and the review cannot be completed (ISRE 2410.51), regardless of pervasiveness. A limitation arising from other circumstances: the starting point is that the review cannot be completed, and a qualified conclusion is available only rarely, where the limitation is clearly confined to specific matters that are material but not pervasive (.53). A disclaimer of conclusion arises only where law requires a report to be issued despite the inability (.52).',
      scope:'A review produces a negatively worded conclusion, not an opinion. Do not borrow the ISA 705 map: there is no automatic disclaimer of conclusion as a cell in a matrix; where the review cannot be completed, the rule is not to issue / to withdraw and to communicate in writing, the sole exception being where law or regulation requires a report to be issued, in which case the auditor disclaims a conclusion and states the reason (ISRE 2410.51–52). The standard also distinguishes by the source of the limitation: an unremoved management-imposed limitation prevents any conclusion (.51), while a limitation from other circumstances starts from inability to complete (.53) and permits a qualified conclusion only rarely, where it is clearly confined to specific matters.',
      run(v) {
        if(v.issue==='none') return result([t('Conclusion','Unmodified — negatively worded'),t('Wording','Nothing has come to our attention that causes us to believe that the interim financial information is not prepared, in all material respects, in accordance with IAS 34')], 'A negative conclusion is not a watered-down opinion; it is the output of a limited assurance review engagement.');
        if(v.issue==='incomplete') return result([t('Conclusion','No conclusion is issued'),t('Action','Document the reasons for the inability and communicate with management and those charged with governance')], 'Assess the effect of the inability on the audit engagement for the annual financial statements itself; do not issue a review report for incomplete work as though it were complete.',null,true);
        if(v.material==='pending'||v.pervasive==='pending') return result([t('Conclusion','Complete the evaluation'),t('Required','Settle materiality, then pervasiveness, before selecting the form of conclusion')], 'Do not select the form of conclusion before both judgements are complete; document the basis for each using the review evidence available.');
        if(v.material==='no') return result([t('Conclusion','Unmodified'),t('Note','The matter is below materiality for the interim financial information')], 'Apply review-specific materiality: misstatements are evaluated by their effect on the interim period and by what the trend in results may indicate qualitatively (such as turning a profit into a loss).');
        if(v.issue==='departure') return result([t('Conclusion',v.pervasive==='yes'?'Adverse':'Qualified'),t('Wording',v.pervasive==='yes'?'The interim financial information is not prepared, in all material respects, in accordance with IAS 34 because of the matter described':'Except for the effects of the matter described, nothing has come to our attention that causes us to believe that the information is not prepared in accordance with IAS 34')], 'The departure is described and its effect quantified, where practicable, in the Basis for Modified Conclusion paragraph that precedes the conclusion.');
        if(v.issue==='scope'&&v.source==='confined'&&v.pervasive==='no') return result([t('Conclusion','Qualified — the rare confined case'),t('Wording','Except for the possible effects of the matter described, nothing has come to our attention that causes us to believe that the information is not prepared in accordance with IAS 34')], 'A limitation arising from other circumstances that is clearly confined to specific matters that are material but not pervasive: the only rare case in which a qualified conclusion is available for a scope reason (ISRE 2410.53, Appendix 6). The limitation and its reasons are described in the Basis for Modified Conclusion paragraph.');
        if(v.lawreq==='yes') return result([t('Conclusion','Disclaimer of conclusion — the legal exception'),t('Action','Issue a report disclaiming a conclusion, stating the reason the review could not be completed')], 'There is no automatic ISA 705-style disclaimer of conclusion; but where law or regulation requires a report to be issued despite the inability to complete the review, the auditor disclaims a conclusion and states the reason (ISRE 2410.52).',null,true);
        return result([t('Conclusion','None — the review was not completed'),t('Action','Communicate in writing with management and those charged with governance, and consider not issuing a review report or withdrawing')], (v.source==='mgmt'?'A limitation imposed by management and not removed: no conclusion at all, regardless of pervasiveness, because the review cannot be completed (ISRE 2410.51).':'A limitation arising from other circumstances that is not clearly confined to specific matters: the starting point is inability to complete the review in accordance with ISRE 2410.53.'),null,true);
      }
    },
    {
      id:'assurance-conclusion', group:'report', title:'Assurance branch — evaluating misstatements and the conclusion', en:'Assurance conclusion · ISAE 3000', tag:'Decision exercise',
      description:'Derive the form of the assurance conclusion from the level of engagement, the cause of the matter, and the materiality and pervasiveness of its effect — using ISAE 3000 logic, not ISA 705 audit opinion logic.',ref:auditStandard('ISAE 3000.44, 74–76'),
      fields:[choice('level','Agreed level of assurance','reasonable',[['reasonable','Reasonable assurance — positively worded conclusion'],['limited','Limited assurance — negatively worded conclusion']]),choice('cause','Nature of the matter','none',[['none','No material misstatement and sufficient appropriate evidence'],['misstatement','Proven misstatement in the subject matter information against the criteria'],['limitation','Inability to obtain sufficient appropriate evidence (scope limitation)'],['unquantifiable','A known misstatement whose effect cannot be quantified']]),triage('material','Is the effect, or the possible effect, material to the subject matter information?','yes'),triage('pervasive','Is the effect, or the possible effect, pervasive to the subject matter information?','no')],
      formula:'Material but not pervasive misstatement: qualified conclusion. Material and pervasive misstatement: adverse conclusion. Material but not pervasive scope limitation: qualified. Scope limitation with possible material and pervasive effects: disclaimer of conclusion. A misstatement whose effect cannot be quantified is treated in the same way as a scope limitation. \'Pervasive\' in an assurance engagement: an effect that is not confined to specific elements of the subject matter information, or is confined but represents a substantial proportion of it, or affects a disclosure that is fundamental to the intended users\' understanding of it — a definition used by this training site, by analogy to the concept of pervasiveness in ISA 705 applied to subject matter information.',
      scope:'The output is a \'conclusion\', not an \'opinion\': positively worded for reasonable assurance and negatively worded for limited assurance — except for an adverse conclusion, which is worded directly at both levels because the misstatement is proven and pervasive. Before selecting the form, verify the preconditions (ISAE 3000.24) and that materiality has been assessed from the perspective of the intended users; if the necessary evidence is not expected to be obtainable — the precondition in ISAE 3000.24(b)(4) — the engagement is not accepted in the first place rather than a disclaimer being issued; ISAE 3000 contains no \'acceptance required by law\' rule comparable to ISA 210. An Emphasis of Matter or Other Matter never modifies the conclusion.',
      run(v) {
        const limited=v.level==='limited';
        const cause=v.cause==='unquantifiable'?'limitation':v.cause;
        const formWord=limited?'Negatively worded (limited level)':'Positively worded (reasonable level)';
        if(v.cause==='none') return result([t('Conclusion','Unmodified'),t('Form of wording',formWord),t('Core text',limited?'Based on the procedures performed and the evidence obtained, nothing has come to our attention that causes us to believe that the subject matter information is not prepared, in all material respects, in accordance with the criteria':'In our opinion, the subject matter information is prepared, in all material respects, in accordance with the criteria')], 'Do not weaken an unmodified conclusion with phrases such as \'subject to\' or \'provided that\'; any Emphasis of Matter stands outside the conclusion and does not modify it.');
        if(v.material==='pending'||v.pervasive==='pending') return result([t('Conclusion','Complete the evaluation'),t('Required','Settle materiality from the perspective of the intended users, then pervasiveness, before selecting the form of conclusion')], 'Do not select the form of conclusion before both judgements are complete; document the basis for each judgement using the evidence available and the significant areas of the subject matter information.');
        if(v.material==='no') return result([t('Conclusion','Unmodified'),t('Form of wording',formWord),t('Note','The matter is below the materiality of the subject matter information')], 'Also evaluate the qualitative and cumulative effect: small misstatements trending in one direction, or affecting a covenant or a licence, may become material in aggregate or qualitatively.');
        if(cause==='misstatement') {
          const form=v.pervasive==='yes'?'Adverse':'Qualified';
          const wording=v.pervasive==='yes'
            ?(limited?'Because of the significance of the matters described in the Basis for Adverse Conclusion section, the subject matter information is not prepared, in all material respects, in accordance with the criteria':'In our opinion, because of the significance of the matters described in the Basis for Adverse Conclusion section, the subject matter information is not prepared, in all material respects, in accordance with the criteria')
            :(limited?'Except for the effects of the matters described in the Basis for Qualified Conclusion section, nothing has come to our attention that causes us to believe that the subject matter information is not prepared, in all material respects, in accordance with the criteria':'In our opinion, except for the effects of the matters described in the Basis for Qualified Conclusion section, the subject matter information is prepared, in all material respects, in accordance with the criteria');
          return result([t('Conclusion',form),t('Form of wording',formWord),t('Core text',wording)], 'The misstatement is described and its effect quantified, where practicable, in the Basis for Modified Conclusion section that precedes the conclusion, with reference to where it appears in the subject matter information.');
        }
        const form=v.pervasive==='yes'?'Disclaimer of conclusion':'Qualified';
        const wording=v.pervasive==='yes'
          ?'We do not express a conclusion on the subject matter information, because of the significance of the matters described in the Basis for Disclaimer of Conclusion section'
          :(limited?'Except for the possible effects of the matters described in the Basis for Qualified Conclusion section, nothing has come to our attention that causes us to believe that the subject matter information is not prepared, in all material respects, in accordance with the criteria':'In our opinion, except for the possible effects of the matters described in the Basis for Qualified Conclusion section, the subject matter information is prepared, in all material respects, in accordance with the criteria');
        return result([t('Conclusion',form),t('Form of wording',formWord),t('Core text',wording)], (v.cause==='unquantifiable'?'A misstatement whose effect cannot be quantified was treated as a scope limitation: the practitioner cannot determine the extent of the effect, as with an insufficiency of evidence. ':'')+'Before disclaiming, assess withdrawal from the engagement where law permits; a disclaimer is not an automatic way out of a limitation imposed by the engaging party before acceptance.',null,v.pervasive==='yes');
      }
    },
    {
      id:'revenue-gate', group:'reporting', title:'Timing of revenue recognition for real estate development', en:'IFRS 15 · over time or point in time', tag:'IFRS 15',
      description:'Determine how the paragraph 35 criteria apply to each performance obligation in a contract that meets the recognition conditions.',ref:['IFRS 15.9, 22–30, 35–38 and B2–B13',refs.revenue],
      fields:[triage('benefits','Does the customer simultaneously receive and consume the benefits as the entity performs?','no'),triage('asset','Is an asset created or enhanced that the customer controls as it is created or enhanced?','no'),triage('alt','Does the asset have no alternative use to the entity?','yes'),triage('right','An enforceable right to payment for performance completed to date?','pending')],
      formula:'Over time if any one of the three criteria is met. The third criterion combines the absence of an alternative use with an enforceable right to payment for performance completed to date.',
      scope:'Examine the rights of each party, the jurisdiction and enforcement precedents. The timing of payments or collections does not determine whether a right exists. For recognition at a point in time, assess the indicators of transfer of control, including acceptance, title and possession, as applicable.',
      run(v) {
        const third=v.alt==='yes'&&v.right==='yes'?'yes':v.alt==='no'||v.right==='no'?'no':'pending';
        const decisions=[v.benefits,v.asset,third];
        const answer=decisions.includes('yes')?'Over time':decisions.every(k=>k==='no')?'At a point in time':'Conclusion pending completion of the evidence';
        return result([t('Timing of recognition',answer)],answer==='Over time'?'Select a measure of progress that depicts the transfer of control and re-estimate it at each reporting date.':'Examine the evidence relating to control and payment rights, involving specialists where needed.');
      }
    },
    {
      id:'cost-to-cost', group:'reporting', title:'Progress, revenue and contract balances', en:'IFRS 15 · cost-to-cost · contract balances', tag:'IFRS 15',
      description:'Revise the estimated cost to complete, and compare cumulative revenue with billings and collections.',ref:['IFRS 15.39–45, 47–59, 105–108 and B18–B19',refs.revenue],
      fields:[money('price','Allocated transaction price, after applying the variable consideration constraint',30000000),money('progress','Costs incurred to date that reflect progress',12000000),money('remaining','Future costs that reflect progress',8000000),money('prior','Revenue recognised in prior periods',11000000),money('billed','Unconditional consideration receivable to date',16000000),money('collected','Collections received against the unconditional consideration',14000000)],
      formula:'Progress = costs consistent with the measure of progress to date ÷ total expected such costs. Current revenue = cumulative revenue − prior revenue. Net contract position = cumulative − unconditional receivable. Receivables = receivable − collected.',
      scope:'A single performance obligation satisfied over time. Progress can be estimated with reasonable measurability. The example assumes billing of unconditional consideration and does not include custody amounts, conditional retentions or unbilled advance payments. Exclude wasted materials that do not depict progress in performance and assess the application of B19 to uninstalled materials; consider IAS 37 if the contract becomes onerous.',
      run(v) {
        valid(v.progress+v.remaining>0,'Enter total expected progress costs greater than zero.');
        valid(v.collected<=v.billed,'In this model, collections against invoices do not exceed the unconditional consideration receivable.');
        const percentDone=v.progress/(v.progress+v.remaining), cumulative=v.price*percentDone, balance=cumulative-v.billed;
        return result([p('Cumulative progress',percentDone*100),m('Cumulative revenue',cumulative),m('Revenue for the period / cumulative catch-up adjustment',cumulative-v.prior),m('Contract asset',Math.max(0,balance)),m('Contract liability',Math.max(0,-balance)),m('Uncollected receivables before ECL',v.billed-v.collected)],v.price<v.progress+v.remaining?'Loss indicator in the eligible-cost scenario. Examine an onerous contract under IAS 37 and the related direct fulfilment costs.':'Verify the cost record, the remaining estimate, variation orders and the evidence of the percentage of progress.');
      }
    },
    {
      id:'poc-revision', group:'reporting', title:'Percentage of completion and estimate revision — construction contracts', en:'IFRS 15 · cost-to-cost · estimate revision & onerous test', tag:'IFRS 15 · IAS 37',
      description:'Recalculate the percentage of completion using the cost input method on the original basis and then after revising the estimated cost to complete, measure the cumulative catch-up effect on revenue for the period and test for an onerous contract. Contract case for \'Mastarat Al-Bina Contracting Company\' — a fictional company for training purposes. All amounts are in thousands of SAR.',ref:['IFRS 15.56, B14, B19 · IAS 37.66–69 · IAS 8.36–38',refs.revenue],
      fields:[number('price','Contract price (in thousands of SAR)',60000,{min:0.01}),number('incurred','Costs incurred to date (in thousands of SAR)',27600),number('remainingOrig','Estimated cost to complete — original basis (in thousands of SAR)',18400),number('remainingRev','Estimated cost to complete — revised basis (in thousands of SAR)',21400),number('priorRev','Cumulative revenue previously recognised (in thousands of SAR)',36000),number('assets','Carrying amount of assets dedicated to fulfilling the contract (in thousands of SAR)',0),number('ineligible','Wasted costs / abnormal waste that does not depict progress — B19 (in thousands of SAR) — excluding uninstalled materials',0)],
      formula:'Percentage of completion under the input method (IFRS 15.B14) = eligible costs incurred to date ÷ total expected eligible costs (incurred + estimated to complete). Cumulative revenue = the percentage × the contract price. Effect for the period = cumulative revenue on the revised basis − cumulative revenue previously recognised. The onerous contract test (IAS 37.66–69) compares total fulfilment cost on the revised basis (actually incurred + revised to complete) with the contract price: total expected loss = the positive excess of the total over the price; and the additional amount to be recognised now = total loss − the loss already reflected in the results (costs incurred − cumulative revenue on the revised basis), i.e. the loss on the remaining performance only; dedicated fulfilment assets are written down first up to that additional amount, and the remainder is recognised as a provision. Amounts are presented to two decimal places.',
      scope:'The input method (cost-to-cost) depicts the transfer of control over time when the costs incurred are proportionate to progress towards complete satisfaction of the performance obligation (IFRS 15.B14). A revision of the estimated cost to complete is a change in accounting estimate accounted for prospectively in accordance with IAS 8, with a cumulative catch-up adjustment to revenue in the period of the change itself, because the measure of progress is updated in that period. The contract price in this case includes no unapproved claim or variable consideration: the variable consideration constraint (IFRS 15.56) prevents including an amount for which it is highly probable that a significant portion will be subject to a subsequent reversal, so variable consideration is included in the price only to the extent that constraint is met. Costs that do not depict progress are excluded from both the numerator and the denominator of the percentage basis (IFRS 15.B19) — such as wasted materials and abnormal waste — and are not excluded from fulfilment cost in the onerous contract test because they are costs actually incurred; uninstalled materials delivered to site are excluded from the percentage basis, and revenue equal to their cost, with no margin, is recognised only when the B19 conditions are met (the customer controls them significantly before the related services, their cost is significant relative to total expected cost, and the entity is not significantly involved in their design or manufacture). Scope note for this tool: the ineligible costs field in this tool is for waste and abnormal costs only, and the tool does not apply the B19(b) treatment for uninstalled materials (revenue equal to cost, with no margin) — do not enter uninstalled materials in that field, and where they exist, account for their effect manually in accordance with B19(b) outside this tool. From an audit perspective: compare the revised estimate with the supporting documents and with subsequent actual performance, examine the timing and direction of the revision as a possible indicator of management bias in estimates (ISA 540), and remember that the fraud risk in revenue recognition is a presumed risk (ISA 240).',
      run(v) {
        valid(v.ineligible<=v.incurred,'Ineligible costs cannot exceed the costs incurred to date.');
        const adjInc=v.incurred-v.ineligible, totOrig=adjInc+v.remainingOrig, totRev=adjInc+v.remainingRev;
        valid(totOrig>0&&totRev>0,'Total expected eligible costs must be greater than zero on both bases.');
        const pocOrig=adjInc/totOrig, cumOrig=pocOrig*v.price;
        const pocRev=adjInc/totRev, cumRev=pocRev*v.price;
        const effect=cumRev-v.priorRev;
        const rawTotRev=v.incurred+v.remainingRev, expectedLoss=Math.max(0,rawTotRev-v.price);
        const alreadyLoss=v.incurred-cumRev, additionalLoss=expectedLoss>0?Math.max(0,expectedLoss-alreadyLoss):0;
        const impair=Math.min(v.assets,additionalLoss), provision=additionalLoss-impair;
        const k=(label,value)=>[label,Math.round(value*100)/100,'number'];
        const rows=[['Original basis',amount(adjInc),amount(v.remainingOrig),amount(totOrig),`${amount(pocOrig*100)}%`,amount(cumOrig)],['Revised basis',amount(adjInc),amount(v.remainingRev),amount(totRev),`${amount(pocRev*100)}%`,amount(cumRev)]];
        let note;
        if(expectedLoss>0) note='The contract is onerous on the revised basis: the full expected loss is recognised immediately in the period in which it is identified, not over performance, for the additional amount calculated above only — part of the loss is already reflected in the results through the measurement of progress — dedicated fulfilment assets are written down first (IAS 37.69) and the remainder is then recognised as a provision. Independently verify total expected cost (recent subcontractor quotations and bills of quantities) before accepting the estimate.';
        else if(effect<0) note='The estimate revision reduced the percentage of completion, so part of the revenue recognised in prior periods was reversed: the effect for the period is recognised as a cumulative catch-up adjustment in the period of the change itself, not as a correction of an error and not retrospectively (IAS 8). Examine the supporting document for the increase in cost to complete and the timing of its approval, and assess the effect of the reversal on the contract asset or liability.';
        else if(effect>0) note='The estimate revision increased cumulative revenue: the difference is recognised as a cumulative catch-up adjustment in the period of the change (IAS 8). Verify that the decrease in cost to complete is supported by documents, not merely by a management decision close to the end of the period.';
        else note='Cumulative revenue on the revised basis equals the amount previously recognised; there is no effect for the period from the estimate revision in this scenario.';
        return result([p('Percentage of completion — original basis',pocOrig*100),k('Cumulative revenue — original basis',cumOrig),p('Percentage of completion — revised basis',pocRev*100),k('Cumulative revenue — revised basis',cumRev),k('Effect for the period (cumulative catch-up adjustment to revenue)',effect),k('Total expected loss on the onerous contract',expectedLoss),k('Loss already reflected in the results to date',expectedLoss>0?alreadyLoss:0),k('Additional recognition required immediately (assets + provision)',additionalLoss),k('Write-down of dedicated fulfilment assets first',impair),k('Onerous contract provision (IAS 37)',provision)],note,table(['Basis','Eligible costs incurred','To complete','Total expected','Percentage of completion','Cumulative revenue'],rows),expectedLoss>0);
      }
    },
    {
      id:'lease', group:'reporting', title:'Lessee lease', en:'IFRS 16 · lease liability and ROU asset', tag:'IFRS 16',
      description:'Generate an annual movement schedule for the lease liability and the right-of-use asset where periodic payments are fixed.',ref:['IFRS 16.22–28, 30–36',refs.lease],
      fields:[money('rent','Fixed payment at the end of the year',200000,{min:0.01}),integer('years','Number of years',4,40,1),percent('rate','Annual discount rate',6),money('prepay','Payments at or before commencement — IFRS 16.24(b)',6000),money('idc','Initial direct costs — IFRS 16.24(c)',4000),money('restore','Present value of site restoration',20000),money('incentive','Incentives received at commencement',0)],
      formula:'Initial liability = the sum of the discounted payments. Right-of-use asset = the liability + advance payments and eligible costs + the site restoration provision − incentives received.',
      scope:'Equal payments at the end of each year, with straight-line depreciation over the lease term. The example assumes that the useful life of the right-of-use asset is not less than the lease term, ownership does not transfer, and there is no purchase option expected to be exercised. Use the rate implicit in the lease if it can be readily determined, otherwise the incremental borrowing rate. This model does not address remeasurement, variable payments or exemptions. The present value of site restoration is included in the right-of-use asset as an IAS 37 provision, and the unwinding of the discount on that provision is recognised over time as a finance cost (accretion of the provision), without adding it to the asset after commencement.',
      run(v) {
        const rate=v.rate/100, payments=Array.from({length:v.years},(_,i)=>v.rent/(1+rate)**(i+1));
        const initial=payments.reduce((a,b)=>a+b,0), asset=initial+v.prepay+v.idc+v.restore-v.incentive;
        valid(asset>=0,'Enter costs and incentives that produce a non-negative basis for the right-of-use asset.');
        let opening=initial;
        const dep=asset/v.years, rows=payments.map((_,i)=>{
          const interest=opening*rate, principal=v.rent-interest, closing=i+1===v.years?0:opening-principal;
          const values=[i+1,asMoney(opening),asMoney(interest),asMoney(v.rent),asMoney(principal),asMoney(closing),asMoney(Math.max(0,asset-dep*(i+1)))];
          opening=closing;
          return values;
        });
        return result([m('Lease liability at commencement',initial),m('Right-of-use asset at commencement',asset),m('Annual depreciation',dep)],'A payment at the end of the period is recorded as a reduction of the liability after adding the interest for the period. Assess the classification of the current portion based on the principal amount of the liability falling due.',table(['Year','Opening liability','Interest','Payment','Principal repaid','Closing liability','Closing right-of-use asset'],rows));
      }
    },
    {
      id:'ecl', group:'reporting', title:'Expected credit loss matrix', en:'IFRS 9 · lifetime ECL provision matrix', tag:'IFRS 9',
      description:'Compare the loss rates for receivables ageing categories before and after applying a hypothetical forward-looking factor.',ref:['IFRS 9.5.5.15, 5.5.17 and B5.5.35',refs.ecl],
      fields:[money('current','Receivables not past due',1200000),percent('cRate','Loss rate — not past due',1),money('near','Receivables past due 1–90 days',600000),percent('nRate','Loss rate — past due 1–90 days',5),money('late','Receivables past due more than 90 days',200000),percent('lRate','Loss rate — past due more than 90 days',30),number('overlay','Single forward-looking factor (×)',1.2,{max:10}),money('opening','Existing allowance before the update',70000)],
      formula:'Loss for each category = balance × adjusted rate, capped at 100% in the example. The allowance is totalled and compared with the allowance before the update.',
      scope:'Simplified educational model only: a practical matrix requires finer ageing categories, historical rates adjusted for factor-specific forward-looking information (not a single factor), separation of credit-impaired receivables, and consideration of discounting and collateral; its output must not be used as an allowance in real financial statements. Staging decision (the general model in IFRS 9): Stage 1 — 12-month expected credit losses; Stage 2 — lifetime expected credit losses on a significant increase in credit risk (SICR); Stage 3 — credit-impaired assets, with interest calculated on the net carrying amount. Being more than 30 days past due is a rebuttable presumption of SICR. The simplified approach is mandatory for trade receivables without a significant financing component. The matrix here is educational, for the simplified approach over the life of the instrument. The input rates require supportable historical data, groups with shared characteristics, an unbiased, probability-weighted estimate and the time value of money where material. A single factor is an assumption for the exercise.',
      run(v) {
        const sets=[['Not past due',v.current,v.cRate],['1–90 days',v.near,v.nRate],['More than 90 days',v.late,v.lRate]];
        const rows=sets.map(([name,balance,rate])=>[name,balance,Math.min(100,rate*v.overlay),balance*Math.min(100,rate*v.overlay)/100]);
        const total=rows.reduce((sum,row)=>sum+row[3],0);
        return result([m('Estimated ECL allowance',total),m('Increase / (reversal) of the allowance',total-v.opening)],sets.some(k=>k[2]*v.overlay>100)?'The rate for one category was capped at 100% because the factor raised it above the exposure at risk of loss.':'Test the completeness of the ageing, subsequent collections, segmentation and forward-looking assumptions.',table(['Age of the receivable','Exposure','Adjusted rate','Loss'],rows.map(row=>[row[0],asMoney(row[1]),`${amount(row[2])}%`,asMoney(row[3])])));
      }
    },
    {
      id:'nrv', group:'reporting', title:'Net realisable value of inventory', en:'IAS 2 · net realisable value', tag:'IAS 2',
      description:'Assess a development project held for sale at the lower of cost and net realisable value.',ref:['IAS 2.6, 9, 28–34',refs.nrv],
      fields:[money('cost','Carrying cost before the current write-down',24700000),money('sale','Estimated selling price in the ordinary course of business',28000000),money('complete','Remaining cost to complete',5000000),money('sell','Costs necessary to make the sale',1000000)],
      formula:'NRV = estimated selling price − costs to complete and sell. Write-down = the positive amount by which cost exceeds NRV, up to the inventory balance.',
      scope:'An NRV write-down is reversed in a later period if realisable value increases (IAS 2.33), limited to the original write-down. Materials are not written down if the finished products will be sold at or above cost (IAS 2.32). The measurement basis is usually individual items, with appropriate grouping of similar items in specified circumstances. Entity-specific NRV differs from market fair value. Amounts arising from other obligations are assessed separately under the applicable standard.',
      run(v) {
        const nrv=v.sale-v.complete-v.sell, adjusted=Math.min(v.cost,Math.max(0,nrv));
        return result([m('Net realisable value',nrv),m('Inventory balance after the write-down',adjusted),m('Write-down loss',v.cost-adjusted)],nrv<0?'Inventory is written down to zero in the exercise. Examine any separate contractual obligation without assuming a provision automatically.':'Examine the price evidence, the reasonableness of the cost to complete, selling costs and subsequent sales.');
      }
    },
    {
      id:'overhead-capacity', group:'reporting', title:'Overhead absorption rate and normal capacity', en:'IAS 2 · fixed overhead allocation · normal capacity', tag:'IAS 2',
      description:'Allocate fixed production overheads on the basis of normal capacity, not actual production, measure the share of unutilised capacity to be recognised as a period expense, and the effect of the common error (absorption on actual production) on inventory. Factory case for \'Mirsat Al-Sinaa wa Al-Tijara Company\' — a fictional company for training purposes. Overheads are in thousands of SAR, and capacity and production are in units.',ref:['IAS 2.13, 16',refs.nrv],
      fields:[number('overheads','Fixed production overheads for the period (in thousands of SAR)',9600,{min:0.01}),number('normal','Normal capacity (units)',1200000,{min:0}),number('actual','Actual production (units)',800000,{min:0})],
      formula:'Normal capacity rate (SAR/unit) = fixed overheads (SAR) ÷ normal capacity (units). Absorbed into inventory (thousands of SAR) = the rate × actual production ÷ 1,000. Unallocated overheads = total fixed overheads − absorbed, and are recognised as an expense in the period in which they are incurred. The comparative incorrect basis: actual production rate = overheads ÷ actual production, which absorbs all overheads and overstates inventory by the unallocated amount. Where production is abnormally high, the rate is reduced so that inventory is not measured above cost, and the amount absorbed does not exceed total actual overheads. Amounts are presented in thousands of SAR to two decimal places.',
      scope:'Normal capacity is the production expected to be achieved on average over a number of periods or seasons under normal circumstances, taking into account capacity lost as a result of planned maintenance (IAS 2.13). Fixed production overheads are allocated to units of production on the basis of normal capacity, and the amount of fixed overhead allocated to each unit is not increased as a result of low production or an idle plant; unallocated fixed overheads are recognised as an expense in the period in which they are incurred. In periods of abnormally high production, the amount of fixed overhead allocated to each unit is reduced so that inventories are not measured above cost. The items excluded in IAS 2.16 do not enter the cost of inventory — such as abnormal amounts of wasted materials, labour or other production costs, storage costs that are not necessary for the production process, general administrative overheads that do not contribute to bringing inventories to their present location and condition, and selling costs. From an audit perspective: challenge management\'s assertion on normal capacity through the lens of estimation and bias in ISA 540 — compare it with average production over several normal years, design capacity and maintenance plans, and examine the direction of any adjustment to it and its effect on inventory and profit — and ensure that the period expense for the unallocated share is recognised in full, rather than being carried within inventory to later periods.',
      run(v) {
        valid(v.normal>0,'Normal capacity must be greater than zero units; an absorption rate cannot be derived from zero or negative capacity.');
        valid(v.actual>=0,'Actual production cannot be negative.');
        const normalRate=v.overheads*1000/v.normal;
        const high=v.actual>v.normal;
        const rate=high?v.overheads*1000/v.actual:normalRate;
        const absorbed=rate*v.actual/1000;
        const unallocated=v.overheads-absorbed;
        const wrongRate=v.actual>0?v.overheads*1000/v.actual:0;
        const wrongAbsorbed=v.actual>0?v.overheads:0;
        const overstatement=wrongAbsorbed-absorbed;
        const k=(label,value)=>[label,Math.round(value*100)/100,'number'];
        const rows=[['Normal capacity basis (correct)',amount(rate),amount(absorbed),amount(unallocated)],['Actual production basis (common error)',v.actual>0?amount(wrongRate):'—',amount(wrongAbsorbed),amount(v.overheads-wrongAbsorbed)]];
        let note;
        if(high) note='Actual production exceeded normal capacity: the rate was reduced in accordance with IAS 2.13 so that inventory is not measured above cost, absorption was limited to total actual overheads and no unallocated amount remains. Verify that the increase is genuinely abnormal, rather than a redefinition of normal capacity concealing bias in the estimate (ISA 540).';
        else if(unallocated>0) note='Part of the fixed overheads was not absorbed because actual production was below normal capacity: the unallocated amount is recognised as an expense in the period in which it was incurred and does not enter the cost of inventory. Absorption on low actual production overstates inventory by the same amount and defers an expense that is due for the period.';
        else note='Actual production equals normal capacity: all fixed overheads are absorbed at the normal rate and there is no unutilised capacity share in this scenario.';
        return result([k('Absorption rate on normal capacity (SAR/unit)',normalRate),k('Rate applied after the abnormally high production rule (SAR/unit)',rate),k('Absorbed into inventory (thousands of SAR)',absorbed),k('Unallocated overheads — period expense (thousands of SAR)',unallocated),k('Actual production rate — incorrect basis (SAR/unit)',wrongRate),k('Absorbed on the incorrect basis (thousands of SAR)',wrongAbsorbed),k('Overstatement of inventory on the incorrect basis (thousands of SAR)',overstatement)],note,table(['Absorption basis','Rate (SAR/unit)','Absorbed into inventory (thousands of SAR)','Period expense (thousands of SAR)'],rows),unallocated>0||high);
      }
    },
    {
      id:'borrowing', group:'reporting', title:'Capitalisation of borrowing costs', en:'IAS 23 · qualifying development', tag:'IAS 23',
      description:'Separate specific and general borrowings and apply the cap of actual cost.',ref:['IAS 23.5, 8, 12–14, 17–24',refs.borrowing],
      fields:[triage('eligible','Is there a qualifying asset for capitalisation within the facts of the case?','yes'),money('specific','Actual cost of the specific borrowing during the qualifying period',800000),money('interest','Temporary investment income on the proceeds of the specific borrowing',120000),money('weighted','Time-weighted qualifying expenditure funded from general borrowings',13500000),percent('rate','Capitalisation rate for general borrowings — excluding specific borrowings from the weighted average (IAS 23.14)',5.2),money('actual','Actual general borrowing costs in the period',1000000)],
      formula:'Eligible specific = its cost during the qualifying period less temporary investment income. General = the weighted rate × qualifying expenditure covered by general funding, capped at its actual cost in the period.',
      scope:'Start when the expenditure, cost and necessary activities are all met, suspend during extended interruptions that are not necessary for preparation, and cease when substantially all the activities are complete. Where units are sold over time, examine the position of the recognised asset. The March 2019 IFRIC Agenda Decision is not binding in itself and is limited to its specific facts: in those facts, borrowing costs were not capitalised on units that were ready for sale in their current condition; do not generalise its outcome to different facts.',
      run(v) {
        if(v.eligible==='pending') return result([t('Result','Determine the eligibility of the asset first')],'Determine whether preparing the asset for its intended use or sale necessarily takes a substantial period of time, and assess the facts that determine the recognised asset.');
        if(v.eligible==='no') return result([m('Total capitalisation for the asset under examination',0)],'No capitalisation for this asset in the scenario. Assess any other qualifying assets separately.');
        const specific=v.specific-v.interest, general=Math.min(v.actual,v.weighted*v.rate/100);
        valid(specific>=0,'Investment income exceeds the qualifying cost provided. Examine the matching and the periods before using this model.');
        return result([m('Capitalisation of specific borrowing',specific),m('Capitalisation of general borrowing',general),m('Total capitalisation',specific+general)],'Document the capitalisation period, the source of funding, the weighted average calculation and suspensions.');
      }
    },
    {
      id:'impairment', group:'reporting', title:'Impairment of an asset or cash-generating unit', en:'IAS 36 · recoverable amount', tag:'IAS 36',
      description:'Determine the recoverable amount, then calculate the impairment loss if required.',ref:['IAS 36.18, 30, 59–60, 104–105',refs.impairment],
      fields:[money('carry','Carrying amount of the asset / CGU',26000000),money('fair','Fair value of the asset / CGU',24000000),money('dispose','Costs of disposal',1000000),money('use','Present value in use',21500000)],
      formula:'Recoverable amount = the higher of value in use and fair value less costs of disposal. Impairment loss = the excess of the carrying amount over the recoverable amount, if positive.',
      scope:'Applies to assets within the scope of IAS 36, based on the smallest cash-generating unit with independent cash flows where applicable. Allocation of a cash-generating unit impairment loss: to goodwill first, then to the other assets pro rata, subject to a floor for each asset equal to the highest of its fair value less costs of disposal, its value in use and zero (IAS 36.104–105). An impairment loss for goodwill is never reversed (IAS 36.124); reversal of an impairment loss for other assets is limited to the carrying amount that would have been determined had no impairment loss been recognised (IAS 36.117). This tool calculates the recoverable amount only and does not allocate the loss to the components of the unit.',
      run(v) {const fvlcd=v.fair-v.dispose, recover=Math.max(v.use,fvlcd);return result([m('Fair value less costs of disposal',fvlcd),m('Recoverable amount',recover),m('Impairment loss',Math.max(0,v.carry-recover))],'Review the sources of the cash flows, the discounting and the accounting basis. For a revalued asset, apply the basis for treating a revaluation decrease.');}
    },
    {
      id:'provision', group:'reporting', title:'Recognition and discounting of a provision', en:'IAS 37 · provision and contingencies', tag:'IAS 37',
      description:'Link the existence of the obligation, the probability of an outflow and the ability to measure it to the best estimate of the provision.',ref:['IAS 37.14, 27–30, 36–47, 59–60, 86',refs.provision],
      fields:[choice('obligation','Obligation status as a result of a past event','present',[['present','Present legal or constructive obligation'],['possible','Possible obligation'],['none','No present or possible obligation based on the evidence']]),choice('likelihood','Probability of an outflow','probable',[['probable','Probable'],['possible','Possible but not probable'],['remote','Remote']]),yesNo('measurable','Can a reliable estimate be obtained?'),money('best','Best estimate of the cash amount on settlement',1000000),integer('years','Years until the single settlement payment',2,100),percent('rate','Annual pre-tax discount rate if the effect of the time value of money is material',6)],
      formula:'Where the recognition criteria are met, the present value in a single-payment example = best estimate ÷ (1 + discount rate) raised to the number of years.',
      scope:'The estimate entered is not automatically a probability multiplied by an amount. For a large population of items, probability weighting is used, whereas for a single item the most likely outcome and other possible outcomes are considered. Avoid double-counting the effect of risk in both the discount rate and the cash flows.',
      run(v) {
        if(v.obligation==='none'||v.likelihood==='remote') return result([t('Result','No provision in this scenario'),m('Provision recognised',0)],'Reassess if the facts change. For a contingent liability, a remote possibility of outflow usually means no disclosure is required.');
        if(v.obligation==='possible'||v.likelihood!=='probable'||v.measurable!=='yes') return result([t('Result','Contingent liability · Assess disclosure'),m('Provision recognised',0)]);
        const pv=v.best/(1+v.rate/100)**v.years;
        return result([t('Result','A provision is recognised'),m('Present value',pv),m('Unwinding of the discount in the first year',v.years>0?pv*v.rate/100:0)],'Reassess the best estimate each period. In this example, the increase resulting solely from the passage of time is a borrowing cost under IAS 37.60.');
      }
    },
    {
      id:'held-for-sale', group:'reporting', title:'Classification gates for an asset held for sale', en:'IFRS 5 · held-for-sale classification gate', tag:'IFRS 5',
      description:'Test the IFRS 5 classification gates one by one, then measure the asset or disposal group once they are met.',ref:['IFRS 5.6–12, 15–19, 31–33',refs.heldforsale],
      fields:[triage('immediate','Available for immediate sale in its present condition, subject only to terms that are usual and customary?'),triage('committed','A sale plan committed to by the appropriate level of management, with an active programme to locate a buyer?'),triage('price','Being actively marketed at a price that is reasonable in relation to its current fair value?'),triage('oneyear','Is the sale expected to be completed within one year of classification?'),triage('withdraw','Is the likelihood of the plan being withdrawn or significantly changed low?'),money('carrying','Carrying amount immediately before classification',1000000),money('fvlcs','Fair value less costs to sell',900000),triage('discontinued','Does it represent a discontinued operation? (A separate major line of business or geographical area of operations, part of a single co-ordinated plan to dispose of one, or a subsidiary acquired exclusively with a view to resale)','no')],
      formula:'No classification unless all five gates are met together. On classification: measurement = the lower of the carrying amount and fair value less costs to sell, and depreciation ceases from the date of classification.',
      scope:'An extension beyond one year is permitted only for events beyond the entity\'s control, provided commitment to the plan remains. Immediately before classification, the asset is measured in accordance with its original standard (including an impairment test where there is an indication). Subsequent gains from an increase in fair value less costs to sell are recognised only up to the cumulative losses previously recognised.',
      run(v) {
        const gates=[v.immediate,v.committed,v.price,v.oneyear,v.withdraw];
        if(gates.includes('no')) return result([t('Classification decision','Not classified as held for sale')], 'A single unmet gate is enough to prevent classification: the asset remains under its original standard and continues to be depreciated and tested for impairment in accordance with that standard.');
        if(gates.includes('pending')) return result([t('Classification decision','Pending resolution of the gates')], 'Document the missing evidence for each unresolved gate — approval of the plan, marketing activity, reasonableness of the price, or expectation of completion within one year — before any classification.');
        const measured=Math.min(v.carrying,v.fvlcs), writedown=Math.max(0,v.carrying-v.fvlcs);
        return result([t('Classification decision','Classified as held for sale'),m('Measurement on classification',measured),m('Impairment loss on classification',writedown),t('Depreciation after classification','Ceased'),t('Presentation of the discontinued operation',v.discontinued==='yes'?'Results are presented separately, after tax, in the statement of profit or loss':v.discontinued==='pending'?'The discontinued operation assessment must be resolved before closing':'Not applicable — the asset is presented separately only')], 'The asset (or disposal group) is presented separately in the statement of financial position, and liabilities associated with the disposal group are measured in accordance with their own standards before applying the lower-of rule.');
      }
    },
    {
      id:'tax', group:'reporting', title:'Temporary differences and deferred tax', en:'IAS 12 · temporary differences', tag:'IAS 12',
      description:'Change the carrying amount, the tax base and the assumed reversal rate.',ref:['IAS 12.5, 15, 24, 47, 51, 61A',refs.tax],
      fields:[choice('side','Item under analysis','asset',[['asset','Asset'],['liability','Liability']]),money('book','Carrying amount',9000000),money('taxbase','Tax base',7000000),percent('rate','Rate enacted or substantively enacted on reversal',20),triage('profit','Is it probable that taxable profits will be available against which the deductible difference can be utilised?','yes'),yesNo('exception','Does a recognition exception apply after reviewing the standard?','no')],
      formula:'For an asset, carrying amount less tax base gives a taxable difference when positive. For a liability, the sign is reversed. Tax = amount of the difference × reversal rate.',
      scope:'A model for income tax only; Zakat, offsetting and Pillar Two rules are not modelled. Examine the source of the item — profit or loss, OCI or equity — the exceptions and the manner of recovery, including the sale presumption for certain investment property measured at fair value.',
      run(v) {
        const diff=(v.book-v.taxbase)*(v.side==='asset'?1:-1), measured=Math.abs(diff)*v.rate/100, blocked=v.exception==='yes';
        return result([m('Taxable / (deductible) difference',diff),m('Deferred tax liability',!blocked&&diff>0?measured:0),m('Deferred tax asset recognised',!blocked&&diff<0&&v.profit==='yes'?measured:0)],blocked?'The recognition exception has been applied in this scenario. Document its basis and scope.':diff<0&&v.profit!=='yes'?'Estimating the deductible difference alone is not sufficient for recognition. Assess the availability of taxable profits that can be utilised.':'Remeasure the tax at each reporting date in accordance with the tax base, the rate and the manner of reversal.');
      }
    },
    {
      id:'fair', group:'reporting', title:'Fair value sensitivity for investment property', en:'IFRS 13 · capitalisation-rate sensitivity', tag:'IFRS 13',
      description:'Analyse the combined effect of changes in net operating income and the capitalisation rate, and apply the auditor\'s independent range example: compare management\'s point estimate with both ends of the range to determine its position and the minimum misstatement if it falls outside the range.',ref:['IFRS 13.9, 61–67, 72–90, 93 · ISA 540.28–29 · ISA 540.A139',refs.fair],
      fields:[money('noi','Stabilised annual net operating income',4500000),percent('cap','Assumed market capitalisation rate',7.5,{min:0.01}),percent('noiShock','Net income shock ±',10),number('rateShock','Capitalisation rate shock ± (percentage points)',0.5,{max:30}),money('mgmtPoint','Management\'s recorded point estimate (optional)',0),money('rangeLow','Lower end of the auditor\'s independent range (optional)',0),money('rangeHigh','Upper end of the auditor\'s independent range (optional)',0)],
      formula:'Direct capitalisation model = stabilised net income ÷ capitalisation rate expressed as a decimal. A sensitivity matrix is calculated for a decrease and an increase in each input.',
      scope:'The fair value hierarchy (IFRS 13.72–90): Level 1 — quoted prices in active markets for identical assets (example: shares traded on the Saudi Exchange (Tadawul)); Level 2 — inputs other than quoted prices that are observable; Level 3 — unobservable inputs (example: a property model using a comparable approach with an unobservable capitalisation rate — a borderline case between Levels 2 and 3). The measurement as a whole is classified according to the lowest level input that is significant to it, and the disclosures under §93 break it down. A stabilised, perpetual income exercise with no additional costs or complex options. A professional valuation requires market participant assumptions, selection of an appropriate technique and supportable inputs. A single model does not determine the level within the fair value hierarchy. Developing the auditor\'s independent range (ISA 540.28–29): the range is developed from assumptions and data developed and evaluated by the audit team itself — not by simply widening management\'s point estimate by a margin — and is narrowed by excluding points not supported by evidence until only reasonable outcomes remain within it; management\'s point estimate is then compared with it using the nearest-boundary rule (ISA 540.A139).',
      run(v) {
        valid(v.cap>v.rateShock,'The capitalisation rate after the decrease must remain positive.');
        const rates=[v.cap-v.rateShock,v.cap,v.cap+v.rateShock];
        const vals=[v.noi*(1-v.noiShock/100),v.noi,v.noi*(1+v.noiShock/100)];
        const rows=vals.map((noi,i)=>[['Lower income','Base income','Higher income'][i]+' · '+asMoney(noi),...rates.map(r=>asMoney(noi/(r/100)))]);
        const metrics=[m('Base scenario value',v.noi/(v.cap/100)),m('Lower income + higher rate',vals[0]/(rates[2]/100)),m('Higher income + lower rate',vals[2]/(rates[0]/100))];
        let note='Review lease agreements, vacancies, market rents, capitalisation rates and their sources.';
        if (v.rangeLow>0||v.rangeHigh>0) {
          valid(v.rangeLow>0&&v.rangeHigh>=v.rangeLow,'Both ends of the auditor\'s range must be positive, and the lower end must not exceed the upper end.');
          valid(v.mgmtPoint>0,'Enter management\'s recorded point estimate to compare it with the range.');
          const inside=v.mgmtPoint>=v.rangeLow&&v.mgmtPoint<=v.rangeHigh;
          const gap=v.mgmtPoint>v.rangeHigh?v.mgmtPoint-v.rangeHigh:(v.mgmtPoint<v.rangeLow?v.rangeLow-v.mgmtPoint:0);
          metrics.push(m('Presentation of the auditor\'s range',v.rangeHigh-v.rangeLow),t('Position of management\'s point estimate',inside?'Within the range':'Outside the range'),m('Minimum misstatement against the range',gap));
          note+= inside?' Management\'s point estimate is within the range: no misstatement arises from the comparison with the range alone, but evaluate the position of the point within the range — its repeated closeness to one of the boundaries across estimates is an indicator of bias to be examined in aggregate.':' Management\'s point estimate is outside the range: the misstatement is at least the difference between it and the nearest boundary, and is then evaluated quantitatively and qualitatively in accordance with ISA 450. The range is a valid basis for this judgement only if it is sufficiently narrow — every point within it is supported by evidence and reasonable — as an excessively wide range does not distinguish between what is reasonable and what is not.';
        }
        return result(metrics,note,table(['Operating income',...rates.map(r=>`${amount(r)}%`)],rows));
      }
    },
    {
      id:'control', group:'reporting', title:'Control and consolidation', en:'IFRS 10 · control and group eliminations', tag:'IFRS 10',
      description:'Assess the elements of control, then apply the example of eliminating intra-group balances and profits.',ref:['IFRS 10.7–8 and B86–B87, B94',refs.consolidation],
      fields:[triage('power','Current power over the relevant activities?','yes'),triage('returns','Exposure, or rights, to variable returns?','yes'),triage('link','Ability to use power to affect returns?','yes'),percent('interest','Parent\'s share of profit in an ordinary equity model',80),signed('parentProfit','Parent\'s profit after tax before eliminations',7000000),signed('subsProfit','Subsidiary\'s profit after tax before eliminations',3000000),money('interco','Reciprocal intra-group balance',2500000),money('inventoryProfit','Unrealised profit in inventory remaining within the group',400000),choice('seller','Seller of the inventory','sub',[['parent','Parent'],['sub','Subsidiary']])],
      formula:'Control exists when power, variable returns and the link between them are all present. On consolidation, the reciprocal balance is eliminated and group profit is reduced by the unrealised intra-group profit. Eliminating the subsidiary\'s profit affects the NCI share in this example. Elimination of unrealised intra-group inventory profit is attributed between the parent and NCI according to the seller; eliminating the reciprocal balance has no effect on profit; the model does not address goodwill on acquisition, measurement of NCI on acquisition, or translation differences.',
      scope:'A subsidiary consolidated throughout the period with consistent policies and simple interests, with no deferred taxes, intra-group dividends or acquisition. Verify substantive rights, the principal–agent relationship and consolidation exceptions. The ownership percentage alone does not determine control.',
      run(v) {
        const elements=[v.power,v.returns,v.link];
        if(elements.includes('no')) return result([t('Conclusion','Elements of control are incomplete')],'Determine the next requirement according to the classification and applicable conditions, such as IFRS 11, IAS 28 or IFRS 9.');
        if(elements.includes('pending')) return result([t('Conclusion','Control assessment in progress')],'Identify the substantive rights, the relevant activities and who directs them in practice.');
        const total=v.parentProfit+v.subsProfit-v.inventoryProfit;
        const nci=(v.subsProfit-(v.seller==='sub'?v.inventoryProfit:0))*(1-v.interest/100);
        return result([t('Conclusion','Consolidation based on the scenario assumptions'),m('Reciprocal balances eliminated',v.interco),m('Consolidated profit',total),m('Profit attributable to owners of the parent',total-nci),m('Profit attributable to NCI',nci)],'Eliminate intra-group balances and transactions in full, and assess the deferred tax effect in accordance with IAS 12 in a real application.');
      }
    },
    {
      id:'liquidity', group:'finance', title:'Funding continuity and 12-month liquidity', en:'Liquidity × downside forecast', tag:'ISA 570 · IAS 1',
      description:'Monitor each month-end where collections are delayed, costs increase or facility drawdowns are disrupted. Reference: IAS 1.25–26; apply the version of ISA 570 effective for the audit period.',ref:['ISA 570 (Revised 2024) · IAASB',refs.gc],
      fields:[money('cash','Available cash balance at the beginning of the period',2000000),money('monthlyIn','Monthly collections before the shock',1200000),money('monthlyOut','Monthly payments before the shock',1050000),percent('fall','Decrease in collections',20),percent('rise','Increase in payments',5),money('draw','Confirmed drawdown from an available facility',1500000),integer('drawMonth','Month of the facility drawdown',5,12,1),money('debt','Principal amount due as a single payment',2500000),integer('debtMonth','Month the principal falls due',8,12,1)],
      formula:'Month balance = opening balance for the month + collections after the shock − payments after the shock + financing drawdown − principal falling due. Separate available cash from restricted cash.',
      scope:'A simplified monthly forecast with base and stress scenarios. Link the start date and assessment horizon to the applicable framework and effective version. ISA 570 (Revised 2024) is effective internationally for periods beginning on or after 15 December 2026 and includes the auditor\'s evaluation of a period of at least 12 months from the date the financial statements are authorised for issue. A 12-calendar-month forecast is not a substitute for that evaluation.',
      run(v) {
        let base=v.cash, stressed=v.cash, minimum=v.cash, first=0;
        const rows=Array.from({length:12},(_,i)=>{
          const month=i+1, funding=(month===v.drawMonth?v.draw:0)-(month===v.debtMonth?v.debt:0);
          base+=v.monthlyIn-v.monthlyOut+funding;
          stressed+=v.monthlyIn*(1-v.fall/100)-v.monthlyOut*(1+v.rise/100)+funding;
          minimum=Math.min(minimum,stressed);
          if(first===0&&stressed<-0.005) first=month;
          return [month,asMoney(funding),asMoney(base),asMoney(stressed)];
        });
        return result([m('Year-end cash · Base',base),m('Year-end cash · Stress',stressed),m('Lowest cash · Stress',minimum),t('First month with a shortfall under stress',first?String(first):'No monthly shortfall in this scenario')],first?'Seek demonstrable funding or alternative cash flows, and test their timing and feasibility. A shortfall is an indicator requiring evaluation; it does not determine the basis of preparation.':'Review the ability to meet obligations within the month, funding support, subsequent events and alternatives.',table(['Month','Net financing','Month-end · Base','Month-end · Stress'],rows));
      }
    },
    {
      id:'covenant', group:'finance', title:'Bank covenant sensitivity', en:'Net debt / EBITDA · headroom', tag:'Contractual exercise',
      description:'Compare the net debt to EBITDA covenant headroom before and after the shock.',ref:['The references effective before 2027: IAS 1.69(d), 72A–72B and 76ZA only. IFRS 18 references are used only for periods beginning on or after 1 January 2027',refs.covenants],
      fields:[money('debt','Debt within the definition in the agreement',72000000),money('cash','Covenant-deductible cash',12000000),money('ebitda','Covenant-adjusted EBITDA',20000000,{min:0.01}),number('limit','Maximum leverage (×)',3.5,{min:0.01,max:100}),percent('fall','EBITDA decline',20,{max:99.99}),money('extra','Increase in debt under stress',0)],
      formula:'Net debt = covenant debt − eligible cash. Leverage = net debt ÷ covenant EBITDA. Debt headroom = limit × EBITDA − net debt.',
      scope:'The definitions and terms in this example are illustrative. Consider the test date and deferral rights existing at the reporting date, any waiver and its timing, and disclosure obligations. Covenants that must be complied with after the reporting date are treated in accordance with the requirements of the Standard and differ from covenants existing at that date.',
      run(v) {
        const nd=v.debt-v.cash, stress=nd+v.extra, earnings=v.ebitda*(1-v.fall/100);
        const basic=nd/v.ebitda, stressed=stress/earnings;
        return result([x('Leverage · Base',basic),x('Leverage · Stress',stressed),m('Debt headroom · Base',v.limit*v.ebitda-nd),m('Debt headroom · Stress',v.limit*earnings-stress)],stressed>v.limit+1e-10?'The stress scenario exceeds the assumed limit. Verify the signed covenant, the contractual consequences, classification and disclosure.':'The stress scenario is at or below the assumed limit. Assess how close it is to the covenant and present appropriate sensitivity analysis.');
      }
    },
    {
      id:'residue', group:'audit', title:'Evaluator for financial information outside the group audit scope', en:'Unscoped residue evaluator · ISA 600 (Revised)', tag:'ISA 600 · Judgement exercise',
      description:'Apply the reasonable possibility test: could the financial information not covered by component work contain a material misstatement of the group?',ref:auditStandard('ISA 600 (Revised) · Determining components and types of work, and the sufficiency of group audit evidence'),
      fields:[choice('stage','Assessment phase','planning',[['planning','Planning — when determining the scope'],['completion','Completion — reassessment using actual results']]),money('groupMat','Materiality for the group as a whole',1000000,{min:0.01}),money('unscoped','Total financial information not covered by any component work',2600000,{min:0}),money('largest','Largest individual account or disclosure within the uncovered remainder',450000,{min:0}),triage('priorMis','Have misstatements arisen in the remainder in prior periods or the current period?','no'),triage('fraudRisk','Are there indicators of fraud, management override or unusual transactions within the remainder?','no'),triage('related','Are related parties or highly judgemental estimated items concentrated in the remainder?','no'),triage('structural','Have new components been included in the remainder, or have their structures or systems changed during the period?','no'),triage('weakCtl','Are controls over the remainder or over the consolidation process weak or untested?','no')],
      formula:'The test is qualitative before it is quantitative: compare the largest individual item in the remainder with group materiality, compare the total remainder with it as a multiple, then weigh five qualitative factors. Any individual item that could reach materiality on its own makes the possibility exist, however small the total.',
      scope:'The multiple thresholds used in this tool\'s decision (two times and five times) are illustrative educational thresholds specific to this site, used to structure judgement; they are not limits in ISA 600 (Revised). The structure of the test itself (reasonable possibility, account by account) is an educational construct specific to this site that operationalises aggregation risk in paragraph 14(a), scoping in paragraphs 37–44, evaluating component auditor work in paragraphs 45–48, the final evaluation in paragraphs 51–52, and paragraphs A144–A156; it is not a test prescribed in that form in the Standard. The Standard requires judgement on the reasonable possibility that the uncovered information contains a material misstatement, account by account and disclosure by disclosure, at planning and at completion. Where the possibility exists, the scoping loop operates iteratively: add accounts or disclosures to the scope, or perform additional procedures on items in the remainder (which may be below component performance materiality), or add components to the scope, then re-perform the test until the possibility becomes remote, and document the basis. The remainder is not “zero work”: group-level analytical procedures always remain applicable to it.',
      run(v) {
        valid(v.largest<=v.unscoped,'The largest individual item cannot exceed the total uncovered remainder.');
        const factors=[['Prior or current misstatements in the remainder',v.priorMis],['Indicators of fraud, override or unusual transactions',v.fraudRisk],['Concentration of related parties or highly judgemental estimates',v.related],['New components or structural or system changes',v.structural],['Weak controls over the remainder or consolidation',v.weakCtl]];
        const flags=factors.filter(([,value])=>value==='yes').length, pending=factors.filter(([,value])=>value==='pending').length;
        const agg=v.unscoped/v.groupMat, single=v.largest/v.groupMat;
        let verdict, level;
        if(single>=1) { verdict='Reasonable possibility exists — the remainder is not safe'; level=2; }
        else if(flags>=2||agg>=5) { verdict='Reasonable possibility exists — the remainder is not safe'; level=2; }
        else if(flags===1||agg>=2||pending>0) { verdict='Possibility cannot be ruled out — targeted additional procedures before acceptance'; level=1; }
        else { verdict='Reasonable possibility is low — the remainder is accepted with analysis and documentation'; level=0; }
        const rows=factors.map(([label,value])=>[label,value==='yes'?'Present — increases the possibility':value==='pending'?'Not yet determined — complete the assessment':'Not present']);
        rows.push(['Largest individual item compared with group materiality',amount(single)+'×'+(single>=1?' — may be material on its own':'')]);
        rows.push(['Total remainder compared with group materiality',amount(agg)+'×']);
        let note;
        if(level===2) note='Run the scoping loop: add the account or disclosure giving rise to the possibility to a component\'s scope of work, or perform additional procedures on items in the remainder even if below component performance materiality, or add the component itself to the scope, then re-perform this test. Do not accept a conclusion on the sufficiency of group audit evidence until the possibility becomes remote.';
        else if(level===1) note='Direct additional procedures to the area of the factor that is present or undetermined: detailed analytical procedures at account level, tests of details for selected items from the remainder, or expanding the work of an existing component; then reassess and document why the possibility has become remote.';
        else note='Document the test account by account and disclosure by disclosure: the size of the remainder and its multiples, the absence of qualitative factors, and the group-level analytical procedures applied to it, and re-perform the test at completion using actual results.';
        if(v.stage==='completion') note+=' This is a completion assessment: compare the result with the misstatements actually identified in the covered parts; a pattern of misstatements there reopens the possibility for the remainder even if the planning test was reassuring.';
        return result([t('Reasonable possibility test judgement',verdict),m('Total uncovered remainder',v.unscoped),x('Total as a multiple of group materiality',agg),x('Largest individual item as a multiple',single),n('Qualitative factors present',flags)],note,table(['Factor','Status'],rows),level>0);
      }
    },
    {
      id:'ia-gate', group:'audit', title:'Gates for using the work of internal audit and direct assistance', en:'ISA 610 gates · function work & direct assistance', tag:'ISA 610 · Decision exercise',
      description:'Test the gates that close off using the work of the internal audit function or direct assistance when any condition fails — with no offsetting between conditions.',ref:auditStandard('ISA 610 (Revised 2013).14–24, 30–35'),
      fields:[choice('route','Route to be tested','function',[['function','Using the work of the internal audit function'],['direct','Direct assistance from internal auditors']]),triage('objectivity','Is the function\'s objectivity sufficient: organisational status and policies that prevent conflicts and no inappropriate restrictions? (work route)','yes'),triage('competence','Is the function\'s competence sufficient: training, experience and resources appropriate to the nature of the work? (work route)','yes'),triage('systematic','Does the function apply a systematic and disciplined approach, including planning, documentation and quality control? (work route)','yes'),choice('lawBar','Does law or regulation in the jurisdiction prohibit the use of direct assistance? (assistance route)','no',[['no','No prohibition'],['yes','A legal or regulatory prohibition exists']]),triage('indivThreat','Threats to the objectivity of the individuals providing assistance: absent or addressed by safeguards? (assistance route)','yes'),triage('indivComp','Is the competence of the individuals providing assistance sufficient for the work to be assigned to them? (assistance route)','yes'),choice('workType','Nature of the work to be assigned as direct assistance','routine',[['judgment','Procedures involving significant judgements in the audit'],['highrisk','Procedures relating to a higher assessed risk of misstatement that require more than limited judgement'],['reported','Work in which internal audit was already involved and which will be reported to management or those charged with governance as its work'],['decisions','The external auditor\'s decisions regarding the use of the work of internal audit and the assistance itself'],['routine','Routine procedures involving limited judgement: matching, tracing and simple recalculation under direction']])],
      formula:'Work route: three cumulative gates — objectivity, competence and a systematic and disciplined approach; failure of any gate closes the entire route and is not offset by passing the other two. Assistance route: a legal prohibition closes it at the outset, then the two gates of threats relating to the individuals and the individuals\' competence (ISA 610.26–28), then an absolute prohibition on four categories of work that must never be assigned.',
      scope:'The judgements here are based on facts you enter; the Standard requires a documented evaluation of each gate supported by evidence (the function\'s status, reporting line and restrictions, the qualifications and training of its personnel, and evidence of its disciplined approach and quality control). Even when the gates are open: the external auditor remains solely responsible for the opinion, must personally perform sufficient work in each area in which the function\'s work is used, must reperform some of the work, and must reduce reliance as the judgement required and the assessed risk of misstatement increase. For direct assistance, prior written agreements, direction, supervision and robust review are required, and internal auditors do not become members of the engagement team.',
      run(v) {
        if(v.route==='function') {
          const gates=[['Objectivity',v.objectivity],['Competence',v.competence],['Systematic and disciplined approach and quality control',v.systematic]];
          const failed=gates.filter(([,value])=>value==='no').map(([label])=>label), open=gates.filter(([,value])=>value==='pending').map(([label])=>label);
          const rows=gates.map(([label,value])=>[label,value==='yes'?'Met':value==='no'?'Failed — the gate is closed':'Not yet determined']);
          if(failed.length) return result([t('Gate decision','Prohibited — the function\'s work may not be used'),t('Failed gates',failed.join(' · '))],'Failure of a single gate is sufficient for prohibition and is not offset by meeting the other gates: the rule is all or nothing. Perform the work yourself or with your team, document the evaluation and the reason for closure, and communicate the effect on the plan to those charged with governance if it is significant.',table(['Gate','Status'],rows),true);
          if(open.length) return result([t('Gate decision','Pending — complete the gate evaluation before any use'),t('Gates not yet determined',open.join(' · '))],'Do not base reliance on an incomplete evaluation: obtain evidence for each gate (reporting line and restrictions, qualifications and training, evidence of discipline and quality control) and determine it before identifying any work to be used.',table(['Gate','Status'],rows),true);
          return result([t('Gate decision','Open — use is permitted within limits'),t('Responsibility for the opinion','Remains with the external auditor alone')],'Opening the gates is a beginning, not the end: identify which of the function\'s work relates to your plan, test its adequacy (planning, performance, supervision, documentation and conclusions), reperform some of the work yourself, reduce use as the judgement required or the risk of misstatement increases, and re-evaluate the function\'s conclusions before completion.',table(['Gate','Status'],rows));
        }
        const prohibited={judgment:'Significant judgements',highrisk:'Higher risk requiring more than limited judgement',reported:'The function\'s work reported as its own work',decisions:'Decisions on using internal audit itself'};
        const rows=[['Legal or regulatory prohibition',v.lawBar==='yes'?'Present — closes the route at the outset':'Not present'],['Threats to the individuals\' objectivity',v.indivThreat==='yes'?'Absent or addressed by safeguards':v.indivThreat==='pending'?'Not yet determined':'Present without sufficient mitigation — closed for the individuals concerned'],['Individuals\' competence',v.indivComp==='yes'?'Sufficient for the assigned work':v.indivComp==='pending'?'Not yet determined':'Insufficient — closed for the individuals concerned'],['Category of the assigned work',v.workType==='routine'?'Routine with limited judgement — may be assigned':'Absolutely prohibited: '+prohibited[v.workType]]];
        if(v.lawBar==='yes') return result([t('Gate decision','Prohibited — direct assistance is prohibited in this jurisdiction'),t('Alternative','Using the function\'s work through the work route if its gates are open')],'Where law or regulation prohibits direct assistance, it may not be used regardless of the safeguards; the route for using the function\'s work may remain available if it meets its three gates.',table(['Gate','Status'],rows),true);
        if(v.workType!=='routine') return result([t('Gate decision','Prohibited — this work must never be assigned as direct assistance'),t('Prohibited category',prohibited[v.workType])],'The prohibition here relates to the nature of the work itself and is not removed by safeguards or supervision: perform it with the engagement team itself. Work that may be assigned is routine work involving limited judgement, under the team\'s direction, supervision and review.',table(['Gate','Status'],rows),true);
        if(v.indivComp!=='yes') return result([t('Gate decision',v.indivComp==='pending'?'Pending — determine the individuals\' competence first':'Prohibited for the individuals concerned — insufficient competence'),'Action','Evaluate each individual\'s competence specifically for the work assigned to them (ISA 610.27–28)'],'Do not assign direct assistance work to an individual who does not have sufficient competence for it, however sound their objectivity; the individual competence gate is independent of the objectivity gate.',table(['Gate','Status'],rows),true);
        if(v.indivThreat!=='yes') return result([t('Gate decision',v.indivThreat==='pending'?'Pending — determine the threats relating to the individuals first':'Prohibited for the individuals concerned — unaddressed threat to objectivity'),'Action','Documented enquiry about interests and relationships for each individual before assignment'],'Evaluate the objectivity of each individual who will provide assistance separately; a threat that cannot be reduced to an acceptable level — such as an individual reviewing their own work — prevents assignment, and evaluating the function collectively is not sufficient.',table(['Gate','Status'],rows),true);
        return result([t('Gate decision','Open — assignment is permitted within limits'),t('Before starting','Written agreements + direction, supervision and robust review')],'Require before starting: a written agreement from the entity not to intervene, and a commitment from the internal auditors to maintain confidentiality and to inform the team of interests and threats; then direct, supervise and review the work, linking each procedure to its evidence. The assistance working papers form part of the audit file, and the opinion remains the sole responsibility of the external auditor.',table(['Gate','Status'],rows));
      }
    }
  ];

  function metricValue(value, style) {
    if(style==='money') return asMoney(value);
    if(style==='percent') return `${amount(value)}%`;
    if(style==='multiple') return `${amount(value)}×`;
    return style==='number'?amount(value):value;
  }

  function fieldsMarkup(fields, prefix, escape) {
    return fields.map(field=>{
      const id=`${prefix}-${field.id}`;
      const control=field.type==='select'
        ? `<select name="${field.id}" id="${id}">${field.options.map(([value,label])=>`<option value="${escape(value)}"${field.value===value?' selected':''}>${escape(label)}</option>`).join('')}</select>`
        : `<input dir="ltr" type="number" name="${field.id}" id="${id}" min="${field.min}" max="${field.max}" step="${field.step}" value="${field.value}" required>`;
      const label = String(field.label ?? "").trim() || String(field.id ?? "").replace(/[-_]+/g, " ");
      return `<div class="calc-field"><label for="${id}">${escape(label)}</label>${control}</div>`;
    }).join('');
  }

  function resultMarkup(outcome, escape, title) {
    const data=outcome.metrics.map(([label,value,style],mi)=>`
      <div class="metric${mi===0?' calc-primary':''}"><span>${escape(label)}</span><strong><bdi>${escape(metricValue(value,style))}</bdi></strong></div>`).join('');
    const note=outcome.note?`<p class="notice${outcome.warn?' calc-warn':''}">${escape(outcome.note)}</p>`:'';
    let details='';
    if(outcome.table) {
      const {headers,rows}=outcome.table;
      details=`<div class="table-wrap calc-table" tabindex="0" role="region" aria-label="${escape('Results table — '+title)}"><table><caption class="calc-sr-only">${escape('Result details — '+title)}</caption><thead><tr>${headers.map(heading=>`<th scope="col">${escape(heading)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map((cell,i)=>i===0?`<th scope="row"><bdi>${escape(cell)}</bdi></th>`:`<td><bdi>${escape(cell)}</bdi></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    }
    return {metrics:`<div class="metrics calc-metrics">${data}</div>${note}`,details};
  }

  function readFields(form, fields) {
    return Object.fromEntries(fields.map(field=>{
      const input=form.elements.namedItem(field.id);
      if(field.type==='select') {
        valid(field.options.some(([value])=>value===input.value),`Choose a value from the list "${field.label}".`);
        return [field.id,input.value];
      }
      const value=input.valueAsNumber;
      valid(Number.isFinite(value)&&input.validity.valid,`Check "${field.label}". The acceptable range is ${amount(field.min)} to ${amount(field.max)}${field.step===1?' and it is entered as a whole number':''}.`);
      return [field.id,value];
    }));
  }

  // ------------------------------------------------------------- share links
  // Calculator state travels in the query string, never in the fragment: core.js
  // owns location.hash for module routing (it splits the hash into module/anchor),
  // so state written there would fight the router. Keys are namespaced per tool as
  // `c-<toolId>.<fieldId>`, so one URL can carry several calculators at once and a
  // key belonging to another tool is simply not this tool's business.
  const SHARE_PREFIX = 'c-';
  const SHARE_MAX_VALUE = 40; // a legitimate value is short; longer input is junk
  const shareText = {
    button: 'Share link',
    copied: 'Link copied to the clipboard. It reopens this calculator with these inputs and results.',
    manual: 'Copy this link to share these inputs and results:',
    label: 'Shareable link for this calculator',
    restored: 'Inputs and results restored from a shared link.',
    rejected: 'Ignored invalid values for:'
  };

  const shareOwnKey = tool => SHARE_PREFIX + tool.id + '.';
  const shareAttr = text => String(text).replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));

  // Hand-rolled parsing: URLSearchParams is a host object, and this module also runs
  // in a bare sandbox where only language built-ins exist. Malformed percent-encoding
  // yields a null key instead of throwing.
  function sharePairs(search) {
    const raw = String(search || '').replace(/^\?/, '');
    const pairs = [];
    raw.split('&').forEach(part => {
      if (!part) return;
      const at = part.indexOf('=');
      const keyPart = at === -1 ? part : part.slice(0, at);
      const valuePart = at === -1 ? '' : part.slice(at + 1);
      // Decode key and value separately: a broken value (`%ZZ`) must still be attributable
      // to its field so it can be reported, while a broken key is simply dropped.
      let key = null, value = null;
      try { key = decodeURIComponent(keyPart.replace(/\+/g, ' ')); } catch (error) { key = null; }
      try { value = decodeURIComponent(valuePart.replace(/\+/g, ' ')); } catch (error) { value = null; }
      pairs.push([key, value]);
    });
    return pairs;
  }

  // A decoded value is accepted only when it is legal for that exact field: selects
  // must match one of their own options, numbers must be finite, inside the field's
  // own declared range and whole where the step is 1. Anything else is rejected and
  // the field keeps its default, so a malformed link degrades to a working calculator.
  function shareAccept(field, raw) {
    if (typeof raw !== 'string' || raw.length === 0 || raw.length > SHARE_MAX_VALUE) return null;
    if (field.type === 'select') {
      return (field.options || []).some(option => option[0] === raw) ? raw : null;
    }
    const text = raw.trim();
    if (!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d{1,3})?$/.test(text)) return null;
    const value = Number(text);
    if (!Number.isFinite(value)) return null;
    if (Number.isFinite(field.min) && value < field.min) return null;
    if (Number.isFinite(field.max) && value > field.max) return null;
    if (field.step === 1 && !Number.isInteger(value)) return null;
    return value;
  }

  function shareEncode(tool, values) {
    const parts = [];
    (tool.fields || []).forEach(field => {
      const value = values ? values[field.id] : undefined;
      if (value === undefined || value === null || value === '') return;
      parts.push(encodeURIComponent(shareOwnKey(tool) + field.id) + '=' + encodeURIComponent(String(value)));
    });
    return parts.join('&');
  }

  function shareDecode(tool, search) {
    const own = shareOwnKey(tool);
    const fields = new Map((tool.fields || []).map(field => [field.id, field]));
    const values = Object.create(null); // null prototype: a `__proto__` key cannot pollute
    const rejected = [];
    let ignored = 0;
    sharePairs(search).forEach(pair => {
      const [key, raw] = pair;
      if (key === null || !key.startsWith(own)) return;
      const field = fields.get(key.slice(own.length));
      if (!field) { ignored++; return; }
      const accepted = shareAccept(field, raw);
      if (accepted === null) { rejected.push(field.id); return; }
      values[field.id] = accepted;
    });
    return { values, rejected, ignored };
  }

  // Write a decoded state into a live form so the page reproduces the shared inputs.
  // Returns what was applied and what was dropped, so the UI can be honest about a
  // partially valid link instead of silently showing something different.
  function shareApply(tool, form, search) {
    const decoded = shareDecode(tool, search);
    let applied = 0;
    (tool.fields || []).forEach(field => {
      if (!(field.id in decoded.values)) return;
      const control = form && form.elements ? form.elements.namedItem(field.id) : null;
      if (!control) return;
      control.value = String(decoded.values[field.id]);
      applied++;
    });
    return { values: decoded.values, rejected: decoded.rejected, ignored: decoded.ignored, applied };
  }

  // Full shareable URL: this tool's own parameters are replaced, unrelated query
  // parameters (a search term, a campaign tag) are preserved, and the fragment points
  // at this card so the link opens the calculator instead of the top of the library.
  function shareLink(tool, values, base) {
    const source = String(base || (typeof location !== 'undefined' ? location.href : ''));
    const hashAt = source.indexOf('#');
    const head = hashAt === -1 ? source : source.slice(0, hashAt);
    const queryAt = head.indexOf('?');
    const path = queryAt === -1 ? head : head.slice(0, queryAt);
    const kept = sharePairs(queryAt === -1 ? '' : head.slice(queryAt + 1))
      .filter(pair => pair[0] !== null && pair[1] !== null && !pair[0].startsWith(SHARE_PREFIX))
      .map(pair => encodeURIComponent(pair[0]) + '=' + encodeURIComponent(pair[1]));
    const encoded = shareEncode(tool, values);
    const query = kept.concat(encoded ? [encoded] : []).join('&');
    return path + (query ? '?' + query : '') + '#calculators/calc-' + tool.id;
  }

  const share = { encode: shareEncode, decode: shareDecode, apply: shareApply, link: shareLink, prefix: SHARE_PREFIX };

  const calcCss=`
    .calc-library{display:grid;gap:2rem}
    .calc-library :is(h2,h3,p){margin-block-start:0}
    .calc-library .calc-jump{display:flex;gap:.5rem;flex-wrap:wrap}
    .calc-library .calc-group{scroll-margin-top:6rem}
    .calc-library .calc-group h3{margin-block-end:.8rem}
    .calc-library .calc-card{border:1px solid var(--line,rgba(120,130,140,.34));border-radius:1rem;margin-block-end:.55rem;scroll-margin-top:6rem;overflow:hidden;background:var(--surface,transparent)}
    .calc-library .calc-card[open]{border-color:var(--primary,#127669)}
    .calc-library .calc-card summary{padding:1rem;cursor:pointer;line-height:1.55}
    .calc-library .calc-card summary::marker{color:var(--primary,#127669)}
    .calc-library .calc-summary-title{font-size:1rem;font-weight:700;margin-inline:.4rem;display:inline}
    .calc-library .calc-summary-note{font-size:.8rem;display:block;margin-inline:1.3rem;overflow-wrap:anywhere}
    .calc-library .calc-card .pill{white-space:normal;display:inline-block;font-size:.7rem}
    .calc-library .calc-body{padding:1rem;border-block-start:1px solid var(--line,rgba(120,130,140,.30))}
    .calc-library .calc-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:.75rem;align-items:end;margin-block:1rem}
    .calc-library .calc-field{display:grid;gap:.25rem;min-width:0}
    .calc-library .calc-field label{font-size:.86rem;font-weight:600}
    .calc-library .calc-field :is(select,input){width:100%;background:var(--surface,Canvas);color:inherit;border:1px solid var(--line,rgba(120,130,140,.55));border-radius:.55rem;padding:.55rem .65rem;min-height:2.55rem;font:inherit}
    .calc-library .calc-actions{display:flex;flex-wrap:wrap;gap:.5rem;margin-block-end:.9rem}
    .calc-library .calc-share{display:grid;gap:.4rem;margin-block-end:.6rem}
    .calc-library .calc-share-url{width:100%;font:inherit;font-size:.86rem;padding:.45rem .6rem;border:1px solid var(--line,rgba(120,130,140,.34));border-radius:.5rem;background:transparent;color:inherit;direction:ltr;text-align:start}
    .calc-library .calc-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,11rem),1fr));gap:.5rem;margin-block:.7rem}
    .calc-library .calc-metrics .metric{min-width:0;overflow-wrap:anywhere}
    .calc-library .calc-metrics strong{font-size:1.12rem;white-space:normal;display:block}
    .calc-library .calc-table{max-height:23rem;overflow:auto;margin-block:.85rem}
    .calc-library .calc-table table{width:100%;border-collapse:collapse;font-size:.87rem}
    .calc-library .calc-table :is(th,td){padding:.55rem;text-align:start;border-block-end:1px solid var(--line,rgba(120,130,140,.30))}
    .calc-library .calc-table thead th{background:var(--surface,Canvas);position:sticky;top:0;white-space:nowrap;z-index:1}
    .calc-library .calc-assumptions{border-block-start:1px solid var(--line,rgba(120,130,140,.30));padding-block-start:.75rem;margin-block-start:1rem}
    .calc-library .calc-assumptions p{margin:.4rem 0}
    .calc-library .calc-error{border-inline-start:3px solid var(--danger,#b54835)}
    .calc-library .calc-warn{border-inline-start:3px solid var(--danger,#b54835);background:var(--danger-soft,transparent)}
    .calc-library .calc-primary{border:2px solid var(--primary,#127669)}
    .calc-library .calc-stale{opacity:.55}
    .calc-library .calc-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
    @media(max-width:560px){.calc-library .calc-body{padding:.75rem}.calc-library .calc-card summary{padding:.7rem}}
    @media print{.calc-library .calc-jump,.calc-library .calc-actions {display:none!important}.calc-library .calc-card{overflow:visible}.calc-library .calc-table{max-height:none;overflow:visible}.calc-library .calc-table thead th{position:static}.calc-library [open] summary{break-after:avoid}}
  `;

  const questions=[
    {id:'calc-q-tod',topic:'ISA 530',difficulty:'Medium',prompt:'A purchases population after directed testing is SAR 25 million, and TM is 1.5 million. Inherent risk is high, reliance on controls is supported, and expected error is 5% of TM. What is the cell in the educational table at the 6% column?',choices:['25 units at 75% confidence','42 units at 90% confidence','13 units at 50% confidence'],answer:0,feedback:'TM equals 6% of the net population, and high inherent risk with reliance corresponds to 75% confidence. The published cell at 6% and expected error of 5% equals 25 units.',ref:'ISA 530 — Sampling'},
    {id:'calc-q-projection',topic:'ISA 530',difficulty:'Advanced',prompt:'Directed testing of all large items identified a known error. How do you evaluate it when projecting the result of a sample drawn from the remainder?',choices:['Add its known amount after projecting the sample of the remainder only','Multiply the large items\' error by the sample ratio','Exclude it from all misstatement evaluations'],answer:0,feedback:'Project the sample of the remainder onto the population from which it was drawn. Evaluate the error in the targeted items as a known amount within the relevant differences.',ref:'ISA 530.14 · ISA 450.11'},
    {id:'calc-q-revenue',topic:'IFRS 15',difficulty:'Medium',prompt:'The buyer does not control the apartment under construction and does not simultaneously consume the benefits of performance. The absence of an alternative use has been established, but the right to payment for performance is not enforceable. How is the timing of recognition determined?',choices:['Over time if invoicing is repeated','At a point in time when control transfers','Over time as soon as there is no alternative use'],answer:1,feedback:'None of the criteria in paragraph 35 has been met. The absence of an alternative use alone is not sufficient for the third criterion.',ref:'IFRS 15.35–38'},
    {id:'calc-q-covenant',topic:'IAS 1 / IFRS 18',difficulty:'Advanced',prompt:'A right to defer settlement of the loan exists at the reporting date. Under the contract, the covenant does not have to be complied with until after that date. What is the effect of this covenant on classification at the reporting date?',choices:['Automatically makes the loan current','It does not affect classification at that date, and disclosure requirements are assessed','The liability is transferred to equity'],answer:1,feedback:'Covenants that must be complied with after the reporting date do not affect the right to defer at that date, subject to examining the disclosures and the other classification conditions.',ref:'IAS 1.72B(b), 76ZA · IFRS 18.B100(b), B106'},
    {id:'calc-q-lease',topic:'IFRS 16',difficulty:'Basic',prompt:'In a straightforward lease with fixed payments at the end of each year, how is the lease liability measured at commencement?',choices:['Total payments before discounting','The fair value of the leased asset in all cases','The present value of the unpaid lease payments'],answer:2,feedback:'Unpaid payments are measured at present value. The rate implicit in the lease is used if it can be readily determined; otherwise, the incremental borrowing rate is used.',ref:'IFRS 16.26–27'},
    {id:'calc-q-rollforward',topic:'ISA 501',difficulty:'Medium',prompt:'The team attended a count on 20 December and the quantity was 12,400 units. Between that date and the reporting date, 3,150 units were received and 2,780 units were issued. What is the expected quantity at the reporting date on a roll-forward basis?',choices:['12,770 units','12,370 units','18,330 units'],answer:0,feedback:'Roll-forward = counted + received − issued = 12,400 + 3,150 − 2,780 = 12,770 units. Compare the result with the final inventory listing and investigate any difference, while also testing the movements in the intervening period.',ref:'ISA 501.5'},
    {id:'calc-q-analytics',topic:'ISA 520',difficulty:'Advanced',prompt:'PM is SAR 500,000, the assessed risk for the assertion subject to substantive analytical procedures is high, the data are internal and untested, and the expectation is disaggregated monthly for a stable, predictable relationship. What is the acceptable difference threshold in the risk-based precision exercise?',choices:['SAR 187,500','SAR 250,000','SAR 500,000'],answer:0,feedback:'500,000 × high risk factor 0.50 × untested data factor 0.75 × high disaggregation factor 1.00 × stability factor 1.00 = SAR 187,500 — always below PM, and the data must be tested before relying on the expectation.',ref:'ISA 520.5–7'},
    {id:'calc-q-screening',topic:'ISA 520',difficulty:'Advanced',prompt:'You screened payments from a mixed-size population using a single amount threshold and flagged 25 outliers out of 120 items (about 21%), with 24 of them concentrated in the largest infrastructure project by size. What is the correct interpretation?',choices:['The population is defective: investigate all 25 items as potential misstatements','The rule does not suit a heterogeneous population: rebuild the screen for each project or on a ratio basis, then investigate the shortlist that remains','Raise the threshold until all the outliers disappear, then document that the population is sound'],answer:1,feedback:'Outliers of this size and concentration diagnose the rule, not the population: a single amount threshold penalises the largest project by size. After rebuilding the screen — for each project at 3 × the median, or a ratio range of 90%–105% — a shortlist remains (two items in the per-project amount screen and three in the ratio screen) to be investigated item by item; screening is an indicator for investigation, not evidence in itself.',ref:'ISA 520.5–7 · ISA 315'},
    {id:'calc-q-assurance-level',topic:'ISAE 3000',difficulty:'Medium',prompt:'In a limited assurance engagement, a strong analytical indicator of material misstatement emerged in one area of the subject matter information. What is the correct response?',choices:['Accept management\'s explanation because the assurance level is limited','Perform additional procedures in that area until the indicator is resolved or the misstatement is confirmed, without converting the entire engagement into reasonable assurance','Automatically reduce the conclusion to a disclaimer'],answer:1,feedback:'Limited assurance is a meaningful level of assurance, not a formality: a material indicator requires deeper work locally until it is resolved or confirmed, and the additional procedures in that area alone may approach the persuasiveness of reasonable assurance.',ref:'ISAE 3000.48L'},
    {id:'calc-q-assurance-form',topic:'ISAE 3000',difficulty:'Advanced',prompt:'Reasonable assurance on compliance information identified a proven material misstatement, but one confined to a single, non-pervasive condition. What is the form and wording of the conclusion?',choices:['An adverse conclusion in negative wording','A qualified conclusion in positive wording, “except for the effects of…”','An unmodified conclusion with an emphasis of matter'],answer:1,feedback:'A material but not pervasive misstatement = a qualified conclusion; in reasonable assurance, the wording remains positive even when the conclusion is modified. An emphasis of matter is never a substitute for a modification.',ref:'ISAE 3000.74–76'},
    {id:'calc-q-deficiency',topic:'ISA 265',difficulty:'Advanced',prompt:'A payment approval control was disabled throughout the year, and no actual misstatement was detected in the payments. The potential magnitude of misstatement exceeds materiality and the likelihood is more than remote. What is the correct evaluation?',choices:['Not significant because no actual misstatement occurred','A potentially significant deficiency: it is judged by likelihood and potential magnitude, not by actual misstatement','Wait until an actual misstatement occurs before making any evaluation'],answer:1,feedback:'ISA 265.7–9 assesses severity by the likelihood of a future misstatement occurring and its potential magnitude; a deficiency may therefore be significant and warrant written communication to those charged with governance even though no misstatement has yet occurred.',ref:'ISA 265.6–9'}
  ];

  function render(root, api) {
    const escape = value => api.escape(String(value));
    const source = ([label,url]) => `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(label)} ↗</a>`;
    const toolMarkup = tool => {
      const prefix=`calc-${tool.id}`;
      const extra=tool.internal?`<p>${escape(tool.internal)}</p>`:'';
      const supplemental = {
        covenant:['IFRS 18 · Paragraph cross-reference','https://www.ifrs.org/content/dam/ifrs/project/primary-financial-statements/ifrs-standard/reference-material-for-ifrs18.pdf'],
        borrowing:['IFRS Interpretations Committee agenda decision · Transfer of control over time','https://www.ifrs.org/projects/completed-projects/2019/over-time-transfer-of-constructed-good-ias-23/'],
        'revenue-gate':['IFRS Interpretations Committee agenda decision · Real estate development contracts','https://www.ifrs.org/news-and-events/updates/ifric/2018/ifric-update-march-2018/'],
        opinion:['ISA 705 · Saudi Organization for Chartered and Professional Accountants (SOCPA) translation',refs.opinion]
      }[tool.id] || (tool.ref[0].includes('ISA 530')?['ISA 530 · Saudi Organization for Chartered and Professional Accountants (SOCPA) translation',refs.sampling]:null);
      const altRef=supplemental?` · ${source(supplemental)}`:'';
      return `<details class="calc-card" id="${prefix}" data-calc="${tool.id}"><summary><span class="calc-summary-title">${escape(tool.title)}</span><span class="pill">${escape(tool.tag)}</span><span class="calc-summary-note muted"><bdi dir="ltr">${escape(tool.en)}</bdi></span></summary>
      <div class="calc-body"><p>${escape(tool.description)}</p>${tool.prompt?`<p class="notice calc-prompt">${escape(tool.prompt)}</p>`:``}
      <form novalidate aria-label="${escape(tool.title)}"><div class="calc-fields">${fieldsMarkup(tool.fields,prefix,escape)}</div>
      <div class="calc-actions"><button type="submit" class="button primary">Calculate</button><button type="reset" class="button">Restore the example</button><button type="button" class="button" data-calc-export>Export CSV</button><button type="button" class="button" data-calc-share>Share link</button></div></form>
      <div class="calc-share" data-calc-share-out role="status" aria-live="polite"></div>
      <div data-calc-result role="status" aria-live="polite"></div><div data-calc-table></div>
      <div class="calc-assumptions"><p><strong>How it is calculated</strong> ${escape(tool.formula)}</p><p><strong>Assumptions and limits of use</strong> ${escape(tool.scope)}</p><p>${source(tool.ref)}${altRef}</p>${extra}</div></div></details>`;
    };
    root.innerHTML=`<style>${calcCss}</style><div class="calc-library" dir="ltr"><div class="panel"><h2>Simulators and Calculators</h2><p>Pick a model and adjust the assumptions to see the effect. Teaching tools carry an "Educational example" tag next to the title.</p><nav class="calc-jump" aria-label="Simulator groups">${groups.map(([id,label])=>`<a class="button" href="#calculators/calc-group-${id}" data-calc-group="${id}">${escape(label)}</a>`).join('')}</nav></div>${groups.map(([id,label])=>`<section class="calc-group" id="calc-group-${id}" aria-labelledby="calc-title-${id}"><h3 id="calc-title-${id}">${escape(label)}</h3>${tools.filter(tool=>tool.group===id).map(toolMarkup).join('')}</section>`).join('')}</div>`;
    root.querySelectorAll('[data-calc-group]').forEach(link=>link.addEventListener('click', event=>{
      event.preventDefault();
      root.querySelector(`#calc-group-${link.dataset.calcGroup}`).scrollIntoView({block:'start'});
    }));
    tools.forEach(tool=>{
      const card=root.querySelector(`#calc-${tool.id}`);
      const form=card.querySelector('form');
      const output=card.querySelector('[data-calc-result]');
      const details=card.querySelector('[data-calc-table]');
      let lastGood=null,lastOutcome=null;
      const calculate=()=>{
        let outcome;
        try {
          outcome=tool.run(readFields(form,tool.fields));
        } catch(error) {
          output.innerHTML=`<p class="notice calc-error">${escape(error.message)}</p>`+(lastGood?`<p class="notice">Last valid values before this entry:</p>${lastGood.metrics}`:'');
          if(lastGood) details.classList.add('calc-stale');
          return;
        }
        lastOutcome=outcome;
        const markup=resultMarkup(outcome,escape,tool.title);
        lastGood=markup;
        details.classList.remove('calc-stale');
        output.innerHTML=markup.metrics;
        details.innerHTML=markup.details;
      };
      card.querySelector('[data-calc-export]').addEventListener('click',()=>{
        if(!lastOutcome) calculate();
        if(!lastOutcome) return;
        const rows=[['Training only','Training simulation',tool.title],['Indicator','Value'],...lastOutcome.metrics.map(([label,value,style])=>[label,metricValue(value,style)])];
        if(lastOutcome.note) rows.push(['Note',lastOutcome.note]);
        if(lastOutcome.table) rows.push([],lastOutcome.table.headers,...lastOutcome.table.rows);
        Practice.download(`calc-${tool.id}.csv`,rows);
      });
      const shareOut=card.querySelector('[data-calc-share-out]');
      const shareNotice=markup=>{if(shareOut) shareOut.innerHTML=markup;};
      const shareField=url=>`<input class="calc-share-url" type="text" readonly value="${shareAttr(url)}" aria-label="${shareAttr(shareText.label)}">`;
      const shareMessage=copied=>`<p class="notice">${escape(copied?shareText.copied:shareText.manual)}</p>${shareField(shareLink(tool,readFields(form,tool.fields),location.href))}`;
      const shareCurrent=()=>{
        let url;
        try { url=shareLink(tool,readFields(form,tool.fields),location.href); }
        catch(error) { shareNotice(`<p class="notice calc-error">${escape(error.message)}</p>`); return; }
        try { history.replaceState(null,'',url); } catch(error) {}
        shareNotice(`<p class="notice">${escape(shareText.manual)}</p>${shareField(url)}`);
        if(navigator.clipboard&&navigator.clipboard.writeText){
          Promise.resolve(navigator.clipboard.writeText(url))
            .then(()=>shareNotice(`<p class="notice">${escape(shareText.copied)}</p>${shareField(url)}`))
            .catch(()=>{});
        }
      };
      card.querySelector('[data-calc-share]').addEventListener('click',shareCurrent);
      const shared=shareDecode(tool,location.search);
      if(Object.keys(shared.values).length){
        tool.fields.forEach(field=>{
          if(!(field.id in shared.values)) return;
          const control=form.elements.namedItem(field.id);
          if(control) control.value=String(shared.values[field.id]);
        });
        card.open=true;
        calculate();
        const notes=[shareText.restored];
        if(shared.rejected.length) notes.push(shareText.rejected+' '+shared.rejected.join(', ')+'.');
        if(shared.ignored) notes.push(shareText.rejected+' '+shared.ignored+' unknown parameter(s).');
        shareNotice(`<p class="notice">${escape(notes.join(' '))}</p>`);
      }
      card.addEventListener('toggle',()=>{if(card.open&&!output.childElementCount) calculate();});
      form.addEventListener('input',calculate);
      form.addEventListener('submit',event=>{event.preventDefault();calculate();});
      form.addEventListener('reset',()=>setTimeout(calculate,0));
    });
  }

  Academy.register({
    id:'calculators', title:'Simulators and calculators', label:'Simulators and calculators', description:'Interactive professional calculators for sampling, materiality, accounting and finance.',
    keywords:'Simulation calculator calculation exercises audit risk TOC TOD IPE sampling ECL allowance consolidation test of controls sampling risk cost-to-cost',
    render, onAnchor(anchor){const el=document.getElementById(anchor);if(el&&el.classList.contains('calc-card')) el.open=true;}, links:tools.map(tool=>({title:tool.title,text:`${tool.en} • ${tool.description} ${tool.formula} ${tool.ref[0]}`,tag:groupMap[tool.group],anchor:`calc-${tool.id}`})),questions,
    share,
    models:tools
  });
})();

