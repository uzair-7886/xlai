import { F, st, inp, res, main, serial, table, q, cases } from '../dsl.mjs';

const construction = {
  id: 'construction-estimate',
  title: 'Room renovation estimate (quantities, line items, tax)',
  vertical: 'construction',
  sheets: [
    {
      name: 'Estimate',
      widths: { A: 34, B: 14, C: 14, D: 14 },
      cells: {
        A1: ['Room Renovation Estimate', st.title],
        A3: 'Room length (ft)', B3: [16, inp('0.0')],
        A4: 'Room width (ft)', B4: [12, inp('0.0')],
        A5: 'Wall height (ft)', B5: [9, inp('0.0')],
        A6: 'Doors and windows (count)', B6: [3, inp('0')],
        A7: 'Paint coats', B7: [2, inp('0')],
        A8: 'Flooring type', B8: ['Laminate', inp()],
        A9: 'Waste allowance', B9: [0.1, inp(F.pct1)],
        A10: 'Labor hours', B10: [28, inp('0')],
        A11: 'Sales tax rate', B11: [0.0825, inp(F.pct)],
        A13: ['Quantities', st.section],
        A14: 'Floor area (sq ft)', B14: ['=B3*B4', res(F.dec1)],
        A15: 'Wall area to paint (sq ft)', B15: ['=2*(B3+B4)*B5-B6*Prices!$E$4', res(F.dec1)],
        A16: 'Paint needed (gallons)', B16: '=ROUNDUP(B15*B7/Prices!$E$3,0)',
        A17: 'Flooring boxes', B17: '=CEILING(B14*(1+B9)/INDEX(Prices!$C$3:$C$7,MATCH(B8,Prices!$A$3:$A$7,0)),1)',
        ...table('A20', [['Item', 'Qty', 'Unit price', 'Amount']], st.head),
        A21: 'Paint (gallons)', B21: '=B16', C21: ['=Prices!$E$5', res(F.usd2)],
        A22: 'Flooring (boxes)', B22: '=B17', C22: ['=INDEX(Prices!$B$3:$B$7,MATCH(B8,Prices!$A$3:$A$7,0))', res(F.usd2)],
        A23: 'Supplies (lump sum)', B23: 1, C23: ['=MAX(75,B14*0.85)', res(F.usd2)],
        A24: 'Labor (hours)', B24: '=B10', C24: ['=Prices!$E$6', res(F.usd2)],
        A26: 'Materials subtotal', B26: ['=SUMPRODUCT(B21:B23,C21:C23)', res(F.usd2)],
        A27: 'Labor', B27: ['=D24', res(F.usd2)],
        A28: 'Contingency (8%)', B28: ['=ROUND((B26+B27)*0.08,2)', res(F.usd2)],
        A29: 'Tax on materials', B29: ['=ROUND(B26*B11,2)', res(F.usd2)],
        A30: 'Estimate total', B30: ['=SUM(B26:B29)', main(F.usd2)],
        A31: 'Price per sq ft', B31: ['=B30/B14', res(F.usd2)],
      },
      fills: [['D21:D24', '=B21*C21', res(F.usd2)]],
      validations: { B7: { list: ['1', '2', '3'] }, B8: { source: '=Prices!$A$3:$A$7' } },
    },
    {
      name: 'Prices',
      cells: {
        ...table('A2', [['Flooring', 'Price per box', 'Sq ft per box']], st.head),
        ...table('A3', [['Laminate', 42.5, 22], ['Vinyl plank', 54, 24], ['Engineered wood', 96, 20], ['Ceramic tile', 38, 15], ['Carpet', 31, 30]]),
        ...table('D3', [['Paint coverage (sq ft/gal)', 350], ['Avg opening area (sq ft)', 18], ['Paint price per gallon', 38.99], ['Labor rate per hour', 55]]),
      },
    },
  ],
  outputs: q('Estimate', ['B14', 'B15', 'B16', 'B17', 'B26', 'B27', 'B28', 'B29', 'B30', 'B31']),
  main: 'Estimate!B30',
  cases: cases(q('Estimate', ['B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10', 'B11']), [
    [10, 9.5, 8, 2, 1, 'Carpet', 0.05, 8, 0.06],
    [24.5, 18, 10, 5, 3, 'Engineered wood', 0.12, 64, 0.0725],
    [12, 12, 8, 1, 2, 'Ceramic tile', 0.15, 20, 0],
  ]),
};

const concrete = {
  id: 'concrete-volume',
  title: 'Concrete slab volume, bags and cost (CONVERT, array constants)',
  vertical: 'construction',
  sheets: [
    {
      name: 'Concrete',
      widths: { A: 34, B: 16 },
      cells: {
        A1: ['Concrete Slab Calculator', st.title],
        A3: 'Slab length (ft)', B3: [20, inp('0.0')],
        A4: 'Slab width (ft)', B4: [10, inp('0.0')],
        A5: 'Thickness (inches)', B5: [4, inp('0')],
        A6: 'Number of slabs', B6: [1, inp('0')],
        A7: 'Waste factor', B7: [0.07, inp(F.pct1)],
        A8: 'Bag size (lb)', B8: [80, inp('0')],
        A9: 'Price per bag', B9: [6.48, inp(F.usd2)],
        A10: 'Ready-mix price per cubic yard', B10: [165, inp(F.usd)],
        A12: ['Results', st.section],
        A13: 'Volume (cubic feet)', B13: ['=B3*B4*B5/12*B6*(1+B7)', res(F.dec2)],
        A14: 'Volume (cubic yards)', B14: ['=B13/27', res('0.00')],
        A15: 'Volume (cubic meters)', B15: ['=CONVERT(B13,"ft3","m3")', res('0.000')],
        A16: 'Bag yield (cubic feet)', B16: ['=LOOKUP(B8,{40,60,80},{0.3,0.45,0.6})', res('0.00')],
        A17: 'Bags needed', B17: ['=ROUNDUP(B13/B16,0)', res(F.int)],
        A18: 'Cost using bags', B18: ['=B17*B9', res(F.usd2)],
        A19: 'Cost using ready-mix', B19: ['=CEILING.MATH(B14,0.25)*B10', res(F.usd2)],
        A20: 'Cheaper option', B20: '=IF(B18<=B19,"Bags","Ready-mix")',
        A21: 'Best price', B21: ['=MIN(B18,B19)', main(F.usd2)],
        A22: 'Total bag weight (lb)', B22: ['=B17*B8', res(F.int)],
        A23: 'Total bag weight (kg)', B23: ['=CONVERT(B22,"lbm","kg")', res(F.dec1)],
      },
      validations: { B5: { list: ['4', '5', '6', '8'] }, B8: { list: ['40', '60', '80'] } },
    },
  ],
  outputs: q('Concrete', ['B13', 'B14', 'B15', 'B17', 'B18', 'B19', 'B20', 'B21', 'B22', 'B23']),
  main: 'Concrete!B21',
  cases: cases(q('Concrete', ['B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10']), [
    [4, 4, 4, 6, 0.1, 60, 5.25, 190],
    [40, 24, 6, 1, 0.05, 80, 7.1, 158],
    [12.5, 3, 5, 2, 0.08, 40, 3.98, 175],
  ]),
};

const beam = {
  id: 'beam-deflection',
  title: 'Steel beam deflection check (engineering maths)',
  vertical: 'engineering',
  sheets: [
    {
      name: 'Beam',
      widths: { A: 34, B: 20 },
      cells: {
        A1: ['Beam Deflection Check', st.title],
        A3: 'Support type', B3: ['Simply supported', inp()],
        A4: 'Load type', B4: ['Uniform', inp()],
        A5: 'Span (m)', B5: [6, inp('0.00')],
        A6: 'Load (kN, or kN/m if uniform)', B6: [12, inp('0.00')],
        A7: "Young's modulus E (GPa)", B7: [200, inp('0')],
        A8: 'Moment of inertia I (cm^4)', B8: [8360, inp(F.int)],
        A9: 'Deflection limit (span / n)', B9: [360, inp('0')],
        A11: ['Results', st.section],
        A12: 'E (N/m²)', B12: ['=B7*10^9', res('0.00E+00')],
        A13: 'I (m^4)', B13: ['=B8*POWER(10,-8)', res('0.00E+00')],
        A14: 'Load (N or N/m)', B14: '=B6*1000',
        A15: 'Case', B15: '=B3&" / "&B4',
        A16: 'Max deflection (mm)', B16: ['=1000*IF(B3="Simply supported",IF(B4="Uniform",5*B14*B5^4/(384*B12*B13),B14*B5^3/(48*B12*B13)),IF(B4="Uniform",B14*B5^4/(8*B12*B13),B14*B5^3/(3*B12*B13)))', main('0.00')],
        A17: 'Max bending moment (kN·m)', B17: ['=IF(B3="Simply supported",IF(B4="Uniform",B6*B5^2/8,B6*B5/4),IF(B4="Uniform",B6*B5^2/2,B6*B5))', res('0.00')],
        A18: 'Allowable deflection (mm)', B18: ['=B5*1000/B9', res('0.00')],
        A19: 'Utilisation', B19: ['=B16/B18', res(F.pct1)],
        A20: 'Result', B20: ['=IF(B16<=B18,"PASS","FAIL")', st.out],
        A21: 'Natural frequency (Hz)', B21: ['=IF(B4="Uniform",PI()/2*SQRT(B12*B13/(B14/9.81*B5^4)),"n/a")', res('0.00')],
        A22: 'Depth guidance', B22: '=TEXT(B5*1000/20,"0")&" mm min depth"',
        A23: 'Log10 stiffness', B23: ['=LOG10(B12*B13)', res('0.000')],
        A24: 'Span (ft)', B24: ['=CONVERT(B5,"m","ft")', res('0.00')],
        A25: 'Deflection angle (deg)', B25: ['=DEGREES(ATAN(B16/1000/(B5/2)))', res('0.0000')],
      },
      validations: {
        B3: { list: ['Simply supported', 'Cantilever'] },
        B4: { list: ['Uniform', 'Point'] },
        B9: { list: ['240', '360', '480'] },
      },
    },
  ],
  outputs: q('Beam', ['B16', 'B17', 'B18', 'B19', 'B20', 'B21']),
  main: 'Beam!B16',
  cases: cases(q('Beam', ['B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9']), [
    ['Cantilever', 'Point', 2.5, 8, 200, 2770, 240],
    ['Simply supported', 'Point', 9, 40, 210, 48200, 480],
    ['Cantilever', 'Uniform', 3, 4.5, 70, 1200, 360],
  ]),
};

const payroll = {
  id: 'payroll-take-home',
  title: 'Take-home pay with progressive tax brackets (SUMPRODUCT)',
  vertical: 'accounting',
  sheets: [
    {
      name: 'Paycheck',
      widths: { A: 34, B: 18 },
      cells: {
        A1: ['Take-Home Pay Estimator', st.title],
        A3: 'Annual salary', B3: [85000, inp(F.usd)],
        A4: 'Filing status', B4: ['Single', inp()],
        A5: 'Pre-tax 401(k) contribution', B5: [0.06, inp(F.pct)],
        A6: 'Health insurance per month', B6: [220, inp(F.usd)],
        A7: 'Pay periods per year', B7: [26, inp('0')],
        A8: 'State tax rate (flat)', B8: [0.0495, inp(F.pct)],
        A10: ['Results', st.section],
        A11: '401(k) contribution', B11: ['=B3*B5', res(F.usd)],
        A12: 'Standard deduction', B12: ['=INDEX(Brackets!$B$2:$C$2,MATCH(B4,Brackets!$B$1:$C$1,0))', res(F.usd)],
        A13: 'Taxable income', B13: ['=MAX(0,B3-B11-B6*12-B12)', res(F.usd)],
        A14: 'Federal income tax', B14: ['=IF(B4="Single",SUMPRODUCT((B13>Brackets!$A$5:$A$11)*(B13-Brackets!$A$5:$A$11)*Brackets!$C$5:$C$11),SUMPRODUCT((B13>Brackets!$B$5:$B$11)*(B13-Brackets!$B$5:$B$11)*Brackets!$C$5:$C$11))', res(F.usd2)],
        A15: 'Social Security', B15: ['=MIN(B3-B6*12,Brackets!$F$2)*Brackets!$F$3', res(F.usd2)],
        A16: 'Medicare', B16: ['=(B3-B6*12)*Brackets!$F$4+MAX(0,B3-B6*12-IF(B4="Single",200000,250000))*0.009', res(F.usd2)],
        A17: 'State income tax', B17: ['=B13*B8', res(F.usd2)],
        A18: 'Total taxes', B18: ['=SUM(B14:B17)', res(F.usd2)],
        A19: 'Net annual pay', B19: ['=B3-B11-B6*12-B18', res(F.usd2)],
        A20: 'Take-home per paycheck', B20: ['=ROUND(B19/B7,2)', main(F.usd2)],
        A21: 'Effective tax rate', B21: ['=B18/B3', res(F.pct)],
        A22: 'Marginal federal rate', B22: ['=LOOKUP(B13,IF(B4="Single",Brackets!$A$5:$A$11,Brackets!$B$5:$B$11),Brackets!$D$5:$D$11)', res('0%')],
      },
      validations: { B4: { list: ['Single', 'Married'] }, B7: { list: ['12', '24', '26', '52'] } },
    },
    {
      name: 'Brackets',
      hidden: true,
      cells: {
        ...table('A1', [[null, 'Single', 'Married'], ['Standard deduction', 15000, 30000]]),
        ...table('A4', [['Single from', 'Married from', 'Rate step', 'Marginal rate']]),
        ...table('A5', [
          [0, 0, 0.1, 0.1], [11925, 23850, 0.02, 0.12], [48475, 96950, 0.1, 0.22], [103350, 206700, 0.02, 0.24],
          [197300, 394600, 0.08, 0.32], [250525, 501050, 0.03, 0.35], [626350, 751600, 0.02, 0.37],
        ]),
        ...table('E2', [['SS wage base', 176100], ['SS rate', 0.062], ['Medicare rate', 0.0145]]),
      },
    },
  ],
  outputs: q('Paycheck', ['B11', 'B12', 'B13', 'B14', 'B15', 'B16', 'B17', 'B18', 'B19', 'B20', 'B21', 'B22']),
  main: 'Paycheck!B20',
  cases: cases(q('Paycheck', ['B3', 'B4', 'B5', 'B6', 'B7', 'B8']), [
    [42000, 'Single', 0.03, 95, 24, 0.0307],
    [265000, 'Married', 0.1, 610, 12, 0.0575],
    [720000, 'Single', 0, 0, 52, 0.093],
  ]),
};

const holidays = ['2026-11-26', '2026-12-25', '2027-01-01', '2027-01-18', '2027-02-15', '2027-05-31', '2027-07-05', '2027-09-06', '2027-10-11', '2027-11-11', '2027-11-25'];
const invoice = {
  id: 'invoice-due-dates',
  title: 'Invoice due date, overdue status and late fees (date functions)',
  vertical: 'accounting',
  sheets: [
    {
      name: 'Invoice',
      widths: { A: 32, B: 22 },
      cells: {
        A1: ['Invoice Due Date Checker', st.title],
        A3: 'Invoice date', B3: [serial('2026-10-17'), inp(F.date)],
        A4: 'Payment terms', B4: ['Net 30', inp()],
        A5: 'Invoice amount', B5: [12850, inp(F.usd2)],
        A6: 'Check as of', B6: [serial('2026-11-30'), inp(F.date)],
        A7: 'Late fee per month', B7: [0.015, inp(F.pct)],
        A8: 'Count business days only?', B8: ['No', inp()],
        A10: ['Results', st.section],
        A11: 'Days allowed', B11: '=IF(B4="Due on receipt",0,IF(B4="EOM",EOMONTH(B3,0)-B3,VALUE(MID(B4,5,3))))',
        A12: 'Due date', B12: ['=IF(B8="Yes",WORKDAY(B3,B11,Holidays!$A$2:$A$12),B3+B11)', main(F.date)],
        A13: 'Due date weekday', B13: '=TEXT(B12,"dddd")',
        A14: 'Days overdue', B14: '=MAX(0,B6-B12)',
        A15: 'Status', B15: '=IF(B14=0,IF(B12-B6<=7,"Due soon","Not due"),IF(B14>90,"Seriously overdue","Overdue"))',
        A16: 'Months overdue (started)', B16: '=IF(B14=0,0,DATEDIF(B12,B6,"m")+1)',
        A17: 'Late fee', B17: ['=ROUND(B5*B7*B16,2)', res(F.usd2)],
        A18: 'Amount due now', B18: ['=B5+B17', res(F.usd2)],
        A19: 'Business days until due', B19: '=IF(B6>=B12,0,NETWORKDAYS(B6,B12,Holidays!$A$2:$A$12)-1)',
        A20: 'Quarter due', B20: '="Q"&ROUNDUP(MONTH(B12)/3,0)&" "&YEAR(B12)',
        A21: 'ISO week due', B21: '=ISOWEEKNUM(B12)',
        A22: 'Year fraction to due', B22: ['=YEARFRAC(B3,B12,1)', res('0.0000')],
        A23: 'Due day of month', B23: '=DAY(B12)',
        A24: 'Weekday number (Mon=1)', B24: '=WEEKDAY(B12,2)',
        A25: 'Days in due month', B25: '=DAY(EOMONTH(B12,0))',
        A26: 'Same day next quarter', B26: ['=EDATE(B12,3)', res(F.date)],
      },
      validations: { B4: { list: ['Net 15', 'Net 30', 'Net 45', 'Net 60', 'EOM', 'Due on receipt'] }, B8: { list: ['Yes', 'No'] } },
    },
    {
      name: 'Holidays',
      cells: { A1: ['Holiday', st.head], ...table('A2', holidays.map((d) => [serial(d)]), res(F.date)) },
    },
  ],
  outputs: q('Invoice', ['B11', 'B12', 'B13', 'B14', 'B15', 'B16', 'B17', 'B18']),
  main: 'Invoice!B12',
  cases: cases(q('Invoice', ['B3', 'B4', 'B5', 'B6', 'B7', 'B8']), [
    [serial('2026-11-20'), 'EOM', 980, serial('2026-12-01'), 0.02, 'No'],
    [serial('2026-12-15'), 'Net 15', 45200, serial('2027-01-20'), 0.01, 'Yes'],
    [serial('2026-05-04'), 'Net 60', 2210.5, serial('2026-12-31'), 0.015, 'No'],
  ]),
};

const leaveHolidays = ['2026-12-25', '2026-12-28', '2027-01-01', '2027-01-18', '2027-04-02', '2027-05-31', '2027-07-05', '2027-12-24'];
const leave = {
  id: 'employee-leave',
  title: 'Leave request and length of service (NETWORKDAYS.INTL, DATEDIF)',
  vertical: 'hr',
  sheets: [
    {
      name: 'Service',
      widths: { A: 34, B: 32 },
      cells: {
        A1: ['Leave & Service Calculator', st.title],
        A3: 'Hire date', B3: [serial('2018-03-12'), inp(F.date)],
        A4: 'As of date', B4: [serial('2026-11-06'), inp(F.date)],
        A5: 'Leave start', B5: [serial('2026-12-21'), inp(F.date)],
        A6: 'Leave end', B6: [serial('2027-01-08'), inp(F.date)],
        A7: 'Weekend pattern', B7: ['Sat-Sun', inp()],
        A8: 'Annual leave entitlement (days)', B8: [20, inp('0')],
        A9: 'Leave already taken this year', B9: [7, inp('0')],
        A11: 'Years of service', B11: '=DATEDIF(B3,B4,"y")',
        A12: 'Service', B12: '=DATEDIF(B3,B4,"y")&" years, "&DATEDIF(B3,B4,"ym")&" months"',
        A13: 'Weekend code', B13: '=SWITCH(B7,"Sat-Sun",1,"Fri-Sat",7,"Sun only",11)',
        A14: 'Working days on leave', B14: ['=NETWORKDAYS.INTL(B5,B6,B13,Holidays!$A$2:$A$9)', main('0')],
        A15: 'Calendar days on leave', B15: '=B6-B5+1',
        A16: 'Long-service bonus days', B16: '=IF(B11>=10,5,IF(B11>=5,3,0))',
        A17: 'Remaining balance', B17: '=B8+B16-B9',
        A18: 'Balance after this leave', B18: '=B17-B14',
        A19: 'Decision', B19: '=IF(B18>=0,"Within balance","Exceeds balance by "&ABS(B18)&" days")',
        A20: 'Return to work', B20: ['=WORKDAY.INTL(B6,1,B13,Holidays!$A$2:$A$9)', res(F.date)],
        A21: 'Next service anniversary', B21: ['=DATE(YEAR(B4)+(DATE(YEAR(B4),MONTH(B3),DAY(B3))<=B4),MONTH(B3),DAY(B3))', res(F.date)],
        A22: 'Days to anniversary', B22: '=B21-B4',
        A23: 'Leave starts on', B23: '=TEXT(B5,"dddd d mmmm yyyy")',
      },
      validations: { B7: { list: ['Sat-Sun', 'Fri-Sat', 'Sun only'] } },
    },
    {
      name: 'Holidays',
      cells: { A1: ['Holiday', st.head], ...table('A2', leaveHolidays.map((d) => [serial(d)]), res(F.date)) },
    },
  ],
  outputs: q('Service', ['B11', 'B12', 'B14', 'B15', 'B17', 'B18', 'B19', 'B20']),
  main: 'Service!B14',
  cases: cases(q('Service', ['B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9']), [
    [serial('2024-02-29'), serial('2026-11-06'), serial('2027-03-29'), serial('2027-04-09'), 'Fri-Sat', 22, 0],
    [serial('2009-07-01'), serial('2027-06-30'), serial('2027-07-01'), serial('2027-07-30'), 'Sun only', 25, 12],
    [serial('2021-11-06'), serial('2026-11-06'), serial('2026-12-24'), serial('2026-12-24'), 'Sat-Sun', 15, 15],
  ]),
};

const bmi = {
  id: 'bmi-calories',
  title: 'BMI and daily calories (IFS, TEXTJOIN, unit conversion)',
  vertical: 'health',
  sheets: [
    {
      name: 'Health',
      widths: { A: 32, B: 44 },
      cells: {
        A1: ['BMI & Calorie Calculator', st.title],
        A3: 'Units', B3: ['Metric', inp()],
        A4: 'Weight (kg or lb)', B4: [82, inp('0.0')],
        A5: 'Height (cm or in)', B5: [178, inp('0.0')],
        A6: 'Age', B6: [45, inp('0')],
        A7: 'Sex', B7: ['Male', inp()],
        A8: 'Activity level', B8: ['Moderate', inp()],
        A10: 'Weight (kg)', B10: ['=IF(B3="Metric",B4,CONVERT(B4,"lbm","kg"))', res('0.0')],
        A11: 'Height (m)', B11: ['=IF(B3="Metric",B5/100,CONVERT(B5,"in","m"))', res('0.00')],
        A12: 'BMI', B12: ['=ROUND(B10/B11^2,1)', main('0.0')],
        A13: 'Category', B13: '=IFS(B12<18.5,"Underweight",B12<25,"Healthy weight",B12<30,"Overweight",TRUE,"Obese")',
        A14: 'BMR (kcal/day)', B14: ['=ROUND(10*B10+6.25*B11*100-5*B6+IF(B7="Male",5,-161),0)', res(F.int)],
        A15: 'Calories to maintain weight', B15: ['=ROUND(B14*VLOOKUP(B8,Factors!$A$2:$B$6,2,FALSE),-1)', res(F.int)],
        A16: 'Healthy weight range (kg)', B16: '=TEXT(18.5*B11^2,"0.0")&" - "&TEXT(24.9*B11^2,"0.0")',
        A17: 'Summary', B17: '=TEXTJOIN(" ",TRUE,"BMI",TEXT(B12,"0.0"),"("&LOWER(B13)&");","about",TEXT(B15,"#,##0"),"kcal/day")',
        A18: 'Weight to lose to reach BMI 25 (kg)', B18: ['=MAX(0,B10-25*B11^2)', res('0.0')],
      },
      validations: {
        B3: { list: ['Metric', 'Imperial'] },
        B7: { list: ['Male', 'Female'] },
        B8: { source: '=Factors!$A$2:$A$6' },
      },
    },
    {
      name: 'Factors',
      cells: { ...table('A1', [['Activity', 'Factor'], ['Sedentary', 1.2], ['Light', 1.375], ['Moderate', 1.55], ['Active', 1.725], ['Very active', 1.9]]) },
    },
  ],
  outputs: q('Health', ['B12', 'B13', 'B14', 'B15', 'B16', 'B17', 'B18']),
  main: 'Health!B12',
  cases: cases(q('Health', ['B3', 'B4', 'B5', 'B6', 'B7', 'B8']), [
    ['Imperial', 154, 64, 29, 'Female', 'Active'],
    ['Metric', 48.5, 171, 19, 'Female', 'Sedentary'],
    ['Imperial', 265, 70, 61, 'Male', 'Light'],
  ]),
};

const solar = {
  id: 'solar-savings',
  title: 'Solar panel sizing, payback and 25-year savings',
  vertical: 'energy',
  sheets: [
    {
      name: 'Solar',
      widths: { A: 34, B: 16 },
      cells: {
        A1: ['Solar Savings Estimator', st.title],
        A3: 'Average monthly electric bill', B3: [180, inp(F.usd)],
        A4: 'Electricity rate ($/kWh)', B4: [0.16, inp('$0.000')],
        A5: 'Peak sun hours per day', B5: [5.2, inp('0.0')],
        A6: 'Panel wattage', B6: [400, inp('0')],
        A7: 'Installed cost per watt', B7: [2.85, inp(F.usd2)],
        A8: 'Tax credit / incentive', B8: [0.3, inp(F.pct1)],
        A9: 'Annual electricity price increase', B9: [0.03, inp(F.pct1)],
        A10: 'Panel degradation per year', B10: [0.005, inp(F.pct)],
        A11: 'Share of usage to cover', B11: [1, inp('0%')],
        A13: ['Results', st.section],
        A14: 'Annual usage (kWh)', B14: ['=B3/B4*12', res(F.int)],
        A15: 'System size needed (kW)', B15: ['=B14*B11/(B5*365*0.8)', res('0.00')],
        A16: 'Number of panels', B16: '=ROUNDUP(B15/(B6/1000),0)',
        A17: 'Installed system size (kW)', B17: ['=B16*B6/1000', res('0.00')],
        A18: 'Gross cost', B18: ['=B17*1000*B7', res(F.usd)],
        A19: 'Net cost after incentive', B19: ['=B18*(1-B8)', res(F.usd)],
        A20: 'Year-1 savings', B20: ['=MIN(B14,B17*B5*365*0.8)*B4', res(F.usd)],
        A21: '25-year savings', B21: ['=SUM(Projection!E2:E26)', main(F.usd)],
        A22: 'Payback year', B22: '=IFERROR(MATCH(TRUE,Projection!F2:F26>=B19,0),"Over 25 years")',
        A23: 'Net 25-year benefit', B23: ['=B21-B19', res(F.usd)],
        A24: 'Simple return', B24: ['=B23/B19', res(F.pct1)],
        A25: 'NPV of savings at 5%', B25: ['=NPV(0.05,Projection!E2:E26)-B19', res(F.usd)],
      },
      validations: { B6: { list: ['350', '400', '450'] } },
    },
    {
      name: 'Projection',
      widths: { A: 8, B: 16, C: 12, E: 14, F: 16 },
      cells: {
        ...table('A1', [['Year', 'Production kWh', 'Rate', null, 'Savings', 'Cumulative']], st.head),
        A2: 1,
        F2: ['=E2', res(F.usd)],
      },
      fills: [
        ['A3:A26', '=A2+1'],
        ['B2:B26', '=Solar!$B$17*Solar!$B$5*365*0.8*(1-Solar!$B$10)^(A2-1)', res(F.int)],
        ['C2:C26', '=Solar!$B$4*(1+Solar!$B$9)^(A2-1)', res('$0.000')],
        ['E2:E26', '=MIN(Solar!$B$14,B2)*C2', res(F.usd)],
        ['F3:F26', '=F2+E3', res(F.usd)],
      ],
    },
  ],
  outputs: q('Solar', ['B14', 'B15', 'B16', 'B17', 'B18', 'B19', 'B20', 'B21', 'B22', 'B23', 'B24', 'B25']),
  main: 'Solar!B21',
  cases: cases(q('Solar', ['B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10', 'B11']), [
    [95, 0.11, 3.8, 350, 3.4, 0, 0.02, 0.007, 0.8],
    [420, 0.31, 5.9, 450, 2.55, 0.3, 0.045, 0.004, 1],
    [210, 0.19, 4.6, 400, 2.95, 0.26, 0.03, 0.005, 0.6],
  ]),
};

const grades = [['A', 4], ['A-', 3.7], ['B+', 3.3], ['B', 3], ['B-', 2.7], ['C+', 2.3], ['C', 2], ['C-', 1.7], ['D+', 1.3], ['D', 1], ['F', 0], ['P', 'n/a']];
const gpa = {
  id: 'gpa-calculator',
  title: 'Term GPA with letter grades (SUMIF, AVERAGEIF, COUNTIF)',
  vertical: 'education',
  sheets: [
    {
      name: 'GPA',
      widths: { A: 32, B: 10, C: 10, D: 10, E: 14 },
      cells: {
        A1: ['Term GPA Calculator', st.title],
        ...table('A3', [['Course', 'Credits', 'Grade', 'Points', 'Quality points']], st.head),
        ...table('A4', [
          ['English Composition', 3, 'A-'], ['Calculus I', 4, 'B+'], ['Biology', 4, 'A'], ['History', 3, 'B'],
          ['Spanish', 3, 'C+'], ['Art', 2, 'A'], ['Chemistry', 4, 'B-'], ['Physical Education', 1, 'P'],
        ], (j) => inp(j === 1 ? '0' : null)),
        A13: 'Graded credits', B13: '=SUMIF(D4:D11,">=0",B4:B11)',
        A14: 'Term GPA', B14: ['=IF(B13=0,"-",ROUND(SUM(E4:E11)/B13,2))', main('0.00')],
        A15: 'Courses at B or better', B15: '=COUNTIF(D4:D11,">=3")',
        A16: 'Average grade points', B16: ['=AVERAGEIF(D4:D11,">=0")', res('0.00')],
        A17: 'Standing', B17: `=IF(NOT(ISNUMBER(B14)),"-",IFS(B14>=3.7,"Dean's List",B14>=3,"Good standing",B14>=2,"Satisfactory",TRUE,"Academic probation"))`,
        A18: 'Best course', B18: '=INDEX(A4:A11,MATCH(MAX(D4:D11),D4:D11,0))',
        A19: 'Total credits incl. pass/fail', B19: '=SUM(B4:B11)',
      },
      fills: [
        ['D4:D11', '=IFERROR(VLOOKUP(C4,Scale!$A$2:$B$13,2,FALSE),"")', res('0.0')],
        ['E4:E11', '=IF(ISNUMBER(D4),B4*D4,0)', res('0.0')],
      ],
      validations: Object.fromEntries(['C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10', 'C11'].map((a) => [a, { source: '=Scale!$A$2:$A$13' }])),
    },
    { name: 'Scale', cells: { ...table('A1', [['Grade', 'Points'], ...grades]) } },
  ],
  outputs: q('GPA', ['B13', 'B14', 'B15', 'B16', 'B17', 'B18']),
  main: 'GPA!B14',
  cases: cases(q('GPA', ['B4', 'C4', 'B5', 'C5', 'B6', 'C6', 'B7', 'C7', 'B8', 'C8', 'B9', 'C9', 'B10', 'C10', 'B11', 'C11']), [
    [3, 'A', 4, 'A', 4, 'A-', 3, 'A', 3, 'A', 2, 'A', 4, 'A-', 1, 'P'],
    [3, 'D', 4, 'F', 4, 'C-', 3, 'D+', 3, 'C', 2, 'B', 4, 'F', 1, 'P'],
    [3, 'P', 4, 'P', 4, 'P', 3, 'P', 3, 'P', 2, 'P', 4, 'P', 1, 'P'],
  ]),
};

// Deterministic pseudo-random sales data (LCG) so the corpus is reproducible.
function salesRows() {
  let s = 20261107;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const regions = ['North', 'South', 'East', 'West'];
  const reps = ['Avery', 'Blake', 'Casey', 'Devon', 'Emery', 'Finley', 'Harper', 'Jordan'];
  const prods = [['Basic', 19], ['Standard', 49], ['Plus', 89], ['Pro', 149], ['Enterprise', 399]];
  const rows = [];
  for (let i = 0; i < 40; i++) {
    const p = prods[Math.floor(rnd() * prods.length)];
    rows.push([regions[Math.floor(rnd() * 4)], reps[Math.floor(rnd() * reps.length)], p[0], 5 + Math.floor(rnd() * 76), p[1]]);
  }
  return rows;
}
const salesStats = {
  id: 'sales-dashboard-dynamic',
  title: 'Sales stats with dynamic arrays (FILTER / SORT / UNIQUE / TAKE / LET)',
  vertical: 'analytics',
  sheets: [
    {
      name: 'Dashboard',
      widths: { A: 34, B: 22, C: 16, F: 12, G: 12, H: 8, I: 10, J: 12 },
      cells: {
        A1: ['Regional Sales Dashboard', st.title],
        A3: 'Region', B3: ['West', inp()],
        A4: 'Minimum units', B4: [20, inp('0')],
        A5: 'Top N orders', B5: [5, inp('0')],
        A7: 'Revenue in region', B7: ['=SUMIFS(Data!F2:F41,Data!A2:A41,B3)', main(F.usd)],
        A8: 'Orders in region (>= min units)', B8: '=COUNTIFS(Data!A2:A41,B3,Data!D2:D41,">="&B4)',
        A9: 'Average order revenue', B9: ['=AVERAGEIFS(Data!F2:F41,Data!A2:A41,B3)', res(F.usd2)],
        A10: 'Largest order in region', B10: ['=MAXIFS(Data!F2:F41,Data!A2:A41,B3)', res(F.usd)],
        A11: 'Smallest order in region', B11: ['=MINIFS(Data!F2:F41,Data!A2:A41,B3)', res(F.usd)],
        A12: 'Median order (all regions)', B12: ['=MEDIAN(Data!F2:F41)', res(F.usd)],
        A13: 'Std deviation (all)', B13: ['=STDEV.S(Data!F2:F41)', res(F.usd2)],
        A14: '90th percentile order', B14: ['=PERCENTILE.INC(Data!F2:F41,0.9)', res(F.usd)],
        A15: 'Upper quartile order', B15: ['=QUARTILE.INC(Data!F2:F41,3)', res(F.usd)],
        A16: 'Nth largest order', B16: ['=LARGE(Data!F2:F41,B5)', res(F.usd)],
        A17: 'Region rank by revenue', B17: '=RANK.EQ(B7,C21#)',
        A18: 'Share of total revenue', B18: ['=B7/SUM(Data!F2:F41)', res(F.pct1)],
        A19: 'Region summary', B19: '=LET(r,B3,t,SUMIFS(Data!F2:F41,Data!A2:A41,r),n,COUNTIFS(Data!A2:A41,r),r&": "&TEXT(t,"$#,##0")&" from "&n&" orders")',
        ...table('A20', [['Region', null, 'Revenue']], st.head),
        A21: '=SORT(UNIQUE(Data!A2:A41))',
        C21: '=SUMIFS(Data!F2:F41,Data!A2:A41,A21#)',
        A26: 'Reps selling in region', B26: '=TEXTJOIN(", ",TRUE,SORT(UNIQUE(FILTER(Data!B2:B41,Data!A2:A41=B3))))',
        A27: 'Distinct products sold', B27: '=COUNTA(UNIQUE(Data!C2:C41))',
        A28: 'Check: 1+2+..+N', B28: '=SUM(SEQUENCE(B5))',
        A29: 'Best-selling product', B29: '=LET(p,SORT(UNIQUE(Data!C2:C41)),r,SUMIFS(Data!F2:F41,Data!C2:C41,p),INDEX(p,XMATCH(MAX(r),r)))',
        ...table('F3', [['Rep', 'Product', 'Units', 'Price', 'Revenue']], st.head),
        // Excel 2021-compatible "top N" (TAKE needs Microsoft 365 / Excel 2024).
        F4: '=IFERROR(LET(f,SORT(FILTER(Data!B2:F41,(Data!A2:A41=B3)*(Data!D2:D41>=B4)),5,-1),n,MIN(B5,ROWS(f)),INDEX(f,SEQUENCE(n),SEQUENCE(1,5))),"None")',
      },
      validations: { B3: { list: ['North', 'South', 'East', 'West'] }, B5: { list: ['3', '5', '10'] } },
    },
    {
      name: 'Data',
      cells: {
        ...table('A1', [['Region', 'Rep', 'Product', 'Units', 'Price', 'Revenue']], st.head),
        ...table('A2', salesRows()),
      },
      fills: [['F2:F41', '=D2*E2']],
    },
  ],
  outputs: q('Dashboard', ['B7', 'B8', 'B9', 'B10', 'B11', 'B16', 'B17', 'B18', 'B19', 'B26', 'B29']),
  main: 'Dashboard!B7',
  cases: cases(q('Dashboard', ['B3', 'B4', 'B5']), [
    ['North', 50, 3],
    ['East', 5, 10],
    ['South', 79, 5],
  ]),
};

export default [construction, concrete, beam, payroll, invoice, leave, bmi, solar, gpa, salesStats];
