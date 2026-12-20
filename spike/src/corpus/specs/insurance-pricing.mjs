import { F, st, inp, res, main, serial, table, q, cases } from '../dsl.mjs';

const termLife = {
  id: 'term-life-quote',
  title: 'Term life insurance quote (protected sheet, hidden rate tables)',
  vertical: 'insurance',
  sheets: [
    {
      name: 'Quote',
      protect: true,
      widths: { A: 32, B: 20, C: 8 },
      merges: ['A1:C1'],
      cells: {
        A1: ['Term Life Insurance Quote', st.title],
        A3: 'Age next birthday', B3: [42, inp('0')],
        A4: 'Gender', B4: ['Male', inp()],
        A5: 'Smoker?', B5: ['No', inp()],
        A6: 'Cover amount', B6: [500000, inp(F.usd)],
        A7: 'Term', B7: [20, inp('0')], C7: 'years',
        A8: 'Payment frequency', B8: ['Monthly', inp()],
        A10: ['Your quote', st.section],
        A11: 'Base rate per $1,000', B11: ['=VLOOKUP(B3,Rates!$A$3:$C$12,IF(B4="Male",2,3),TRUE)', res('0.000')],
        A12: 'Smoker loading', B12: ['=IF(B5="Yes",Rates!$F$3,1)', res('0.00"x"')],
        A13: 'Term factor', B13: ['=INDEX(Rates!$F$7:$F$9,MATCH(B7,Rates!$E$7:$E$9,0))', res('0.00')],
        A14: 'Annual premium', B14: ['=ROUND(MAX(Rates!$F$4,B6/1000*B11*B12*B13),2)', res(F.usd2)],
        A15: 'Premium per payment', B15: ['=ROUND(B14*VLOOKUP(B8,Rates!$E$12:$G$14,2,FALSE)/VLOOKUP(B8,Rates!$E$12:$G$14,3,FALSE),2)', main(F.usd2)],
        A16: 'Total paid over the term', B16: ['=B15*VLOOKUP(B8,Rates!$E$12:$G$14,3,FALSE)*B7', res(F.usd)],
        A17: 'Quote reference', B17: '="TL-"&UPPER(LEFT(B4,1))&B3&"-"&TEXT(B6/1000,"0")&"K-"&B7',
      },
      validations: {
        B3: { whole: [18, 70], prompt: 'Your age at your next birthday (18 to 70)' },
        B4: { list: ['Male', 'Female'] },
        B5: { list: ['Yes', 'No'] },
        B6: { decimal: [50000, 5000000] },
        B7: { list: ['10', '20', '30'] },
        B8: { list: ['Monthly', 'Quarterly', 'Annual'] },
      },
      notes: { B6: 'The amount paid out if the insured person dies during the term.' },
    },
    {
      name: 'Rates',
      hidden: true,
      cells: {
        A1: 'Base rates per $1,000 of cover',
        ...table('A2', [['Age from', 'Male', 'Female']], st.head),
        ...table('A3', [
          [18, 0.45, 0.38], [25, 0.52, 0.44], [30, 0.6, 0.5], [35, 0.78, 0.64], [40, 1.1, 0.9],
          [45, 1.65, 1.32], [50, 2.55, 2.02], [55, 3.9, 3.05], [60, 6.1, 4.7], [65, 9.4, 7.3],
        ]),
        ...table('E2', [['Setting', 'Value'], ['Smoker multiplier', 2.1], ['Minimum annual premium', 180]]),
        ...table('E6', [['Term (years)', 'Factor'], [10, 0.85], [20, 1], [30, 1.22]]),
        ...table('E11', [['Frequency', 'Modal factor', 'Payments/yr'], ['Monthly', 1.06, 12], ['Quarterly', 1.03, 4], ['Annual', 1, 1]]),
      },
    },
  ],
  outputs: q('Quote', ['B14', 'B15', 'B16', 'B17']),
  main: 'Quote!B15',
  cases: cases(q('Quote', ['B3', 'B4', 'B5', 'B6', 'B7', 'B8']), [
    [29, 'Female', 'No', 250000, 30, 'Annual'],
    [57, 'Male', 'Yes', 1000000, 10, 'Quarterly'],
    [19, 'Male', 'No', 50000, 10, 'Monthly'],
  ]),
};

const auto = {
  id: 'auto-insurance-premium',
  title: 'Auto insurance premium estimator (IFS / XLOOKUP / SWITCH / CHOOSE)',
  vertical: 'insurance',
  sheets: [
    {
      name: 'Premium',
      widths: { A: 36, B: 16 },
      cells: {
        A1: ['Auto Insurance Premium Estimator', st.title],
        A3: 'Driver age', B3: [34, inp('0')],
        A4: 'Years licensed', B4: [12, inp('0')],
        A5: 'Vehicle value', B5: [28000, inp(F.usd)],
        A6: 'Vehicle type', B6: ['SUV', inp()],
        A7: 'Annual miles', B7: [12000, inp(F.int)],
        A8: 'At-fault claims (last 5 years)', B8: [0, inp('0')],
        A9: 'Deductible', B9: [500, inp(F.usd)],
        A10: 'Garage parked?', B10: ['Yes', inp()],
        A12: ['Rating factors', st.section],
        A13: 'Base premium', B13: ['=Tables!B2+B5*Tables!B3', res(F.usd2)],
        A14: 'Age factor', B14: ['=IFS(B3<21,1.9,B3<25,1.45,B3<30,1.15,B3<65,1,TRUE,1.2)', res('0.00')],
        A15: 'Experience factor', B15: ['=MAX(0.85,1.2-B4*0.02)', res('0.00')],
        A16: 'Vehicle factor', B16: ['=XLOOKUP(B6,Tables!D3:D6,Tables!E3:E6,1)', res('0.00')],
        A17: 'Mileage factor', B17: ['=XLOOKUP(B7,Tables!G3:G7,Tables!H3:H7,,-1)', res('0.00')],
        A18: 'Claims factor', B18: ['=CHOOSE(MIN(B8,3)+1,1,1.35,1.8,2.5)', res('0.00')],
        A19: 'Deductible factor', B19: ['=SWITCH(B9,250,1.12,500,1,1000,0.88,1)', res('0.00')],
        A20: 'Garage discount', B20: ['=IF(B10="Yes",0.95,1)', res('0.00')],
        A22: 'Annual premium', B22: ['=ROUND(B13*PRODUCT(B14:B20),2)', main(F.usd2)],
        A23: 'Monthly premium', B23: ['=ROUND(B22/12,2)', res(F.usd2)],
        A24: 'Risk band', B24: '=IFS(PRODUCT(B14:B20)>=2,"High",PRODUCT(B14:B20)>=1.2,"Medium",TRUE,"Low")',
      },
      validations: {
        B6: { list: ['Sedan', 'SUV', 'Truck', 'Sports'] },
        B9: { list: ['250', '500', '1000'] },
        B10: { list: ['Yes', 'No'] },
      },
    },
    {
      name: 'Tables',
      cells: {
        ...table('A1', [['Setting', 'Value'], ['Base fee', 420], ['Rate per $ of value', 0.018]]),
        ...table('D2', [['Vehicle', 'Factor'], ['Sedan', 1], ['SUV', 1.08], ['Truck', 1.12], ['Sports', 1.55]]),
        ...table('G2', [['Miles from', 'Factor'], [0, 0.85], [5000, 0.95], [10000, 1], [15000, 1.1], [25000, 1.25]]),
      },
    },
  ],
  outputs: q('Premium', ['B22', 'B23', 'B24']),
  main: 'Premium!B22',
  cases: cases(q('Premium', ['B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10']), [
    [19, 1, 18000, 'Sports', 22000, 1, 250, 'No'],
    [67, 45, 41000, 'Sedan', 4000, 0, 1000, 'Yes'],
    [26, 8, 33000, 'Truck', 15000, 4, 500, 'No'],
  ]),
};

const products = [
  ['Widget A', 24.5, 1.2], ['Widget B', 31, 1.6], ['Gadget Pro', 189, 4.5], ['Gadget Mini', 79, 2.1], ['Cable 2m', 6.75, 0.2],
  ['Cable 5m', 11.5, 0.45], ['Desk Lamp', 42, 3.3], ['Monitor Arm', 115, 6.8], ['Keyboard', 58, 2.4], ['Service Plan', 149, 0],
];
const pricingQuote = {
  id: 'pricing-quote',
  title: 'Sales quote with product lookup, volume discount and state tax',
  vertical: 'pricing',
  sheets: [
    {
      name: 'Quote',
      widths: { A: 26, B: 14, C: 14, D: 14, E: 12 },
      cells: {
        A1: ['Sales Quote', st.title],
        A2: 'Customer', B2: ['Acme Corp', inp()],
        A3: 'Ship to state', B3: ['TX', inp()],
        A4: 'Quote date', B4: [serial('2026-11-02'), inp(F.date)],
        ...table('A6', [['Product', 'Qty', 'Unit price', 'Line total', 'Weight']], st.head),
        ...table('A7', [['Widget A', 10], ['Gadget Pro', 4], ['Cable 2m', 25]], (j) => inp(j === 1 ? '0' : null)),
        A10: [null, inp()], B10: [null, inp('0')], A11: [null, inp()], B11: [null, inp('0')], A12: [null, inp()], B12: [null, inp('0')],
        A14: 'Subtotal', B14: ['=SUM(D7:D12)', res(F.usd2)],
        A15: 'Volume discount', B15: ['=LOOKUP(B14,Lists!$A$2:$A$5,Lists!$B$2:$B$5)', res(F.pct)],
        A16: 'Discount amount', B16: ['=ROUND(B14*B15,2)', res(F.usd2)],
        A17: 'Shipping', B17: ['=IF(B14-B16>=500,0,ROUND(SUM(E7:E12)*1.5+15,2))', res(F.usd2)],
        A18: 'Sales tax', B18: ['=ROUND((B14-B16)*IFERROR(VLOOKUP(B3,Lists!$D$2:$E$8,2,FALSE),0),2)', res(F.usd2)],
        A19: 'Quote total', B19: ['=B14-B16+B17+B18', main(F.usd2)],
        A20: 'Valid until', B20: ['=WORKDAY(B4,10)', res(F.date)],
        A21: 'Quote number', B21: '="Q"&TEXT(B4,"yymmdd")&"-"&UPPER(LEFT(SUBSTITUTE(B2," ",""),4))',
        A22: 'Items on quote', B22: '=COUNTIF(A7:A12,"?*")',
      },
      fills: [
        ['C7:C12', '=IF(A7="","",VLOOKUP(A7,Products!$A$2:$C$11,2,FALSE))', res(F.usd2)],
        ['D7:D12', '=IF(OR(A7="",B7=""),0,B7*C7)', res(F.usd2)],
        ['E7:E12', '=IF(A7="",0,B7*VLOOKUP(A7,Products!$A$2:$C$11,3,FALSE))', res('0.0')],
      ],
      validations: {
        B3: { source: '=Lists!$D$2:$D$8' },
        A7: { source: '=Products!$A$2:$A$11' }, A8: { source: '=Products!$A$2:$A$11' }, A9: { source: '=Products!$A$2:$A$11' },
        A10: { source: '=Products!$A$2:$A$11' }, A11: { source: '=Products!$A$2:$A$11' }, A12: { source: '=Products!$A$2:$A$11' },
      },
    },
    {
      name: 'Products',
      cells: { ...table('A1', [['Product', 'Price', 'Weight (lb)']], st.head), ...table('A2', products) },
    },
    {
      name: 'Lists',
      cells: {
        ...table('A1', [['Subtotal from', 'Discount'], [0, 0], [1000, 0.03], [2500, 0.05], [5000, 0.08]]),
        ...table('D1', [['State', 'Tax'], ['TX', 0.0825], ['CA', 0.0725], ['NY', 0.04], ['FL', 0.06], ['WA', 0.065], ['OR', 0], ['IL', 0.0625]]),
      },
    },
  ],
  outputs: q('Quote', ['B14', 'B15', 'B16', 'B17', 'B18', 'B19', 'B20', 'B21', 'B22']),
  main: 'Quote!B19',
  cases: cases(q('Quote', ['B2', 'B3', 'B4', 'A7', 'B7', 'A8', 'B8', 'A9', 'B9', 'A10', 'B10', 'A11', 'B11', 'A12', 'B12']), [
    ['Blue River Dental', 'OR', serial('2026-12-23'), 'Monitor Arm', 12, 'Keyboard', 12, 'Desk Lamp', 12, 'Cable 5m', 24, 'Service Plan', 2, null, null],
    ['bob', 'CA', serial('2027-01-29'), 'Cable 2m', 3, null, null, null, null, null, null, null, null, null, null],
    ['Northwind Traders Ltd', 'ZZ', serial('2026-11-27'), 'Gadget Pro', 30, 'Gadget Mini', 10, 'Widget B', 100, 'Widget A', 50, null, null, 'Keyboard', 5],
  ]),
};

const commission = {
  id: 'sales-commission',
  title: 'Tiered sales commission with accelerators',
  vertical: 'sales',
  sheets: [
    {
      name: 'Commission',
      widths: { A: 34, B: 22 },
      cells: {
        A1: ['Quarterly Commission Calculator', st.title],
        A3: 'Rep name', B3: ['jordan lee', inp()],
        A4: 'Quarterly sales', B4: [186000, inp(F.usd)],
        A5: 'Quarterly quota', B5: [150000, inp(F.usd)],
        A6: 'New-customer sales included', B6: [42000, inp(F.usd)],
        A7: 'Product line', B7: ['Software', inp()],
        A9: 'Quota attainment', B9: ['=B4/B5', res(F.pct1)],
        A10: 'Tiered commission', B10: ['=SUMPRODUCT((B4>Tiers!$A$2:$A$5)*(B4-Tiers!$A$2:$A$5)*Tiers!$C$2:$C$5)', res(F.usd2)],
        A11: 'Accelerator', B11: ['=IF(AND(B9>=1,B7<>"Services"),(B4-B5)*0.02,0)', res(F.usd2)],
        A12: 'New-customer bonus', B12: ['=IF(OR(B6>=50000,AND(B6>=25000,B9>=1)),1000,0)', res(F.usd)],
        A13: 'Line multiplier', B13: ['=HLOOKUP(B7,Tiers!$E$1:$G$2,2,FALSE)', res('0.00')],
        A14: 'Total commission', B14: ['=ROUND((B10+B11)*B13+B12,2)', main(F.usd2)],
        A15: 'Effective rate', B15: ['=B14/B4', res(F.pct)],
        A16: 'Tier reached', B16: '=LOOKUP(B4,Tiers!$A$2:$A$5,Tiers!$D$2:$D$5)',
        A17: 'Statement line', B17: '=PROPER(B3)&" earned "&DOLLAR(B14,0)&" ("&TEXT(B15,"0.0%")&")"',
        A18: 'Below quota?', B18: '=NOT(B9>=1)',
      },
      validations: { B7: { list: ['Software', 'Hardware', 'Services'] } },
    },
    {
      name: 'Tiers',
      hidden: true,
      cells: {
        ...table('A1', [['From', 'Rate', 'Rate step', 'Tier'], [0, 0.04, 0.04, 'Base'], [100000, 0.06, 0.02, 'Silver'], [150000, 0.08, 0.02, 'Gold'], [250000, 0.1, 0.02, 'Platinum']]),
        ...table('E1', [['Software', 'Hardware', 'Services'], [1, 0.8, 1.1]]),
      },
    },
  ],
  outputs: q('Commission', ['B9', 'B10', 'B11', 'B12', 'B13', 'B14', 'B15', 'B16', 'B17', 'B18']),
  main: 'Commission!B14',
  cases: cases(q('Commission', ['B3', 'B4', 'B5', 'B6', 'B7']), [
    ['PRIYA NAIR', 92000, 120000, 61000, 'Hardware'],
    ['sam o\'neil', 312500, 200000, 30000, 'Services'],
    ['Ana', 150000, 150000, 25000, 'Software'],
  ]),
};

const zones = [2, 3, 4, 5, 6, 7, 8];
const weightsFrom = [0, 2, 6, 11, 21, 31, 51, 71];
const rateRows = weightsFrom.map((w, i) => [w, ...zones.map((z) => Math.round((8.4 + i * 3.15 + z * 1.12 + i * z * 0.41) * 100) / 100)]);
const shipping = {
  id: 'shipping-rate',
  title: 'Parcel shipping cost (2D rate table, dimensional weight)',
  vertical: 'logistics',
  sheets: [
    {
      name: 'Shipping',
      widths: { A: 32, B: 16 },
      cells: {
        A1: ['Parcel Shipping Calculator', st.title],
        A3: 'Package weight (lb)', B3: [12.4, inp('0.0')],
        A4: 'Length (in)', B4: [18, inp('0')],
        A5: 'Width (in)', B5: [14, inp('0')],
        A6: 'Height (in)', B6: [10, inp('0')],
        A7: 'Destination zone', B7: [5, inp('0')],
        A8: 'Service', B8: ['Ground', inp()],
        A9: 'Residential delivery?', B9: ['Yes', inp()],
        A10: 'Declared value', B10: [400, inp(F.usd)],
        A12: 'Dimensional weight (lb)', B12: '=ROUNDUP(B4*B5*B6/139,0)',
        A13: 'Billable weight (lb)', B13: '=ROUNDUP(MAX(B3,B12),0)',
        A14: 'Base rate', B14: ['=INDEX(Rates!$B$3:$H$10,MATCH(B13,Rates!$A$3:$A$10,1),MATCH(B7,Rates!$B$2:$H$2,0))', res(F.usd2)],
        A15: 'Service multiplier', B15: ['=HLOOKUP(B8,Rates!$K$2:$M$3,2,FALSE)', res('0.00')],
        A16: 'Fuel surcharge', B16: ['=ROUND(B14*B15*Rates!$K$6,2)', res(F.usd2)],
        A17: 'Residential surcharge', B17: ['=IF(B9="Yes",Rates!$K$7,0)', res(F.usd2)],
        A18: 'Declared value cover', B18: ['=IF(B10<=100,0,CEILING(B10-100,100)/100*Rates!$K$8)', res(F.usd2)],
        A19: 'Oversize?', B19: '=OR(MAX(B4:B6)>48,B4+2*(B5+B6)>105)',
        A20: 'Oversize fee', B20: ['=IF(B19,Rates!$K$9,0)', res(F.usd2)],
        A21: 'Total shipping', B21: ['=ROUND(B14*B15+B16+B17+B18+B20,2)', main(F.usd2)],
        A22: 'Cost per billable lb', B22: ['=B21/B13', res(F.usd2)],
      },
      validations: {
        B7: { list: zones.map(String) },
        B8: { list: ['Ground', '2-Day', 'Overnight'] },
        B9: { list: ['Yes', 'No'] },
      },
    },
    {
      name: 'Rates',
      cells: {
        A1: 'Base rate by billable weight (lb, from) and zone',
        A2: 'Weight from', ...table('B2', [zones]),
        ...table('A3', rateRows),
        ...table('K2', [['Ground', '2-Day', 'Overnight'], [1, 1.9, 3.2]]),
        ...table('J6', [['Fuel surcharge', 0.155], ['Residential fee', 5.45], ['Cover per $100', 1.15], ['Oversize fee', 95]]),
      },
    },
  ],
  outputs: q('Shipping', ['B12', 'B13', 'B14', 'B15', 'B16', 'B17', 'B18', 'B19', 'B20', 'B21', 'B22']),
  main: 'Shipping!B21',
  cases: cases(q('Shipping', ['B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10']), [
    [1.2, 8, 6, 4, 2, 'Overnight', 'No', 50],
    [64, 50, 20, 20, 8, 'Ground', 'Yes', 2500],
    [3.5, 30, 24, 18, 4, '2-Day', 'No', 101],
  ]),
};

const fx = {
  id: 'fx-transfer-quote',
  title: 'Money transfer quote (text functions, rounding)',
  vertical: 'pricing',
  sheets: [
    {
      name: 'Transfer',
      widths: { A: 30, B: 40 },
      cells: {
        A1: ['International Transfer Quote', st.title],
        A3: 'Amount to send', B3: [2500, inp(F.dec2)],
        A4: 'From currency', B4: ['USD', inp()],
        A5: 'To currency', B5: ['GBP', inp()],
        A6: 'Transfer speed', B6: ['Standard', inp()],
        A7: 'Recipient name', B7: ["  mary   o'brien ", inp()],
        A8: 'Reference code', B8: ['inv-2026-0457', inp()],
        A10: 'Exchange rate', B10: ['=VLOOKUP(B5,Rates!$A$2:$B$8,2,FALSE)/VLOOKUP(B4,Rates!$A$2:$B$8,2,FALSE)', res('0.0000')],
        A11: 'Fee', B11: ['=MAX(Rates!$E$2,B3*INDEX(Rates!$E$3:$E$5,MATCH(B6,Rates!$D$3:$D$5,0)))', res(F.dec2)],
        A12: 'Amount received', B12: ['=ROUNDDOWN((B3-B11)*B10,2)', main(F.dec2)],
        A13: 'Rounded to nearest 5', B13: '=MROUND(B12,5)',
        A14: 'Rounded down to 10', B14: '=FLOOR(B12,10)',
        A15: 'Recipient (cleaned)', B15: '=PROPER(TRIM(B7))',
        A16: 'Reference (cleaned)', B16: '=UPPER(SUBSTITUTE(B8,"-",""))',
        A17: 'Reference year', B17: '=MID(B8,FIND("-",B8)+1,4)',
        A18: 'Reference length', B18: '=LEN(B16)',
        A19: 'Initials', B19: '=LEFT(B15,1)&MID(B15,FIND(" ",B15)+1,1)',
        A20: 'Confirmation', B20: '="Send "&TEXT(B3,"#,##0.00")&" "&B4&" → "&TEXT(B12,"#,##0.00")&" "&B5&" to "&B15',
        A21: 'Sending US dollars?', B21: '=EXACT(B4,"USD")',
        A22: 'Fee note', B22: '=IF(B11>=10,"Fee: "&FIXED(B11,2),"Low fee")',
        A23: 'Check digit', B23: '=MOD(CODE(B16)+CODE(RIGHT(B16,1))+LEN(B16),97)',
        A24: 'Padded amount', B24: '=REPT("0",8-LEN(B3))&B3',
        A25: 'Position of surname', B25: '=IFERROR(SEARCH("brien",B7),0)',
        A26: 'Parsed number', B26: '=VALUE(LEFT("1234.5 USD",6))',
      },
      validations: {
        B4: { source: '=Rates!$A$2:$A$8' },
        B5: { source: '=Rates!$A$2:$A$8' },
        B6: { list: ['Express', 'Standard', 'Economy'] },
      },
    },
    {
      name: 'Rates',
      cells: {
        ...table('A1', [['Currency', 'Units per USD'], ['USD', 1], ['GBP', 0.7712], ['EUR', 0.8915], ['CAD', 1.3842], ['AUD', 1.5267], ['AED', 3.6725], ['PKR', 281.35]]),
        ...table('D2', [['Minimum fee', 3.99], ['Express', 0.015], ['Standard', 0.008], ['Economy', 0.005]]),
      },
    },
  ],
  outputs: q('Transfer', ['B10', 'B11', 'B12', 'B15', 'B16', 'B20']),
  main: 'Transfer!B12',
  cases: cases(q('Transfer', ['B3', 'B4', 'B5', 'B6', 'B7', 'B8']), [
    [150, 'GBP', 'PKR', 'Express', 'ali  raza', 'ref-2027-12'],
    [98000, 'EUR', 'AUD', 'Economy', 'JEAN-LUC  PICARD', 'po-1999-xyz-01'],
    [12.5, 'AED', 'USD', 'Standard', 'o brien', 'a-2026-b'],
  ]),
};

const recipe = {
  id: 'recipe-costing',
  title: 'Recipe costing and menu price',
  vertical: 'food',
  sheets: [
    {
      name: 'Recipe',
      widths: { A: 30, B: 12, C: 10, D: 14, E: 14 },
      cells: {
        A1: ['Recipe Cost Calculator', st.title],
        A3: 'Recipe name', B3: ['Banana bread', inp()],
        A4: 'Batch yield (servings)', B4: [12, inp('0')],
        A5: 'Target food cost %', B5: [0.3, inp(F.pct1)],
        A6: 'Labor minutes', B6: [25, inp('0')],
        A7: 'Labor rate per hour', B7: [18, inp(F.usd2)],
        ...table('A9', [['Ingredient', 'Qty', 'Unit', 'Cost per unit', 'Cost']], st.head),
        ...table('A10', [['Flour', 0.5], ['Sugar', 0.2], ['Butter', 0.115], ['Eggs', 2], ['Bananas', 3], ['Baking soda', 0.006], ['Walnuts', 0.08]], (j) => inp(j === 1 ? '0.000' : null)),
        A18: 'Ingredient cost', B18: ['=SUM(E10:E16)', res(F.usd2)],
        A19: 'Labor cost', B19: ['=B6/60*B7', res(F.usd2)],
        A20: 'Batch cost', B20: ['=B18+B19', res(F.usd2)],
        A21: 'Cost per serving', B21: ['=B20/B4', res(F.usd2)],
        A22: 'Suggested menu price', B22: ['=CEILING(B18/B4/B5,0.25)-0.01', main(F.usd2)],
        A23: 'Gross margin', B23: ['=1-B21/B22', res(F.pct1)],
        A24: 'Most expensive ingredient', B24: '=INDEX(A10:A16,MATCH(MAX(E10:E16),E10:E16,0))',
        A25: 'Price label', B25: '=TEXT(B22,"$0.00")',
        A26: 'Odd cents?', B26: '=ISODD(INT(ROUND(B22*100,0)))',
        A27: 'Whole batch price (rounded)', B27: ['=ROUND(B22*B4,-1)', res(F.usd)],
      },
      fills: [
        ['C10:C16', '=IFERROR(VLOOKUP(A10,Pantry!$A$2:$C$12,2,FALSE),"")'],
        ['D10:D16', '=IFERROR(VLOOKUP(A10,Pantry!$A$2:$C$12,3,FALSE),0)', res(F.usd2)],
        ['E10:E16', '=B10*D10', res(F.usd2)],
      ],
      validations: Object.fromEntries(['A10', 'A11', 'A12', 'A13', 'A14', 'A15', 'A16'].map((a) => [a, { source: '=Pantry!$A$2:$A$12' }])),
    },
    {
      name: 'Pantry',
      cells: {
        ...table('A1', [['Ingredient', 'Unit', 'Cost per unit']], st.head),
        ...table('A2', [
          ['Flour', 'kg', 1.2], ['Sugar', 'kg', 1.6], ['Butter', 'kg', 9.5], ['Eggs', 'each', 0.35], ['Bananas', 'each', 0.25],
          ['Baking soda', 'kg', 4], ['Walnuts', 'kg', 16], ['Milk', 'L', 1.1], ['Salt', 'kg', 0.8], ['Vanilla', 'ml', 0.12], ['Oats', 'kg', 2.4],
        ]),
      },
    },
  ],
  outputs: q('Recipe', ['B18', 'B19', 'B20', 'B21', 'B22', 'B23', 'B24']),
  main: 'Recipe!B22',
  cases: cases(
    q('Recipe', ['B3', 'B4', 'B5', 'B6', 'B7', 'A10', 'B10', 'A11', 'B11', 'A12', 'B12', 'A13', 'B13', 'A14', 'B14', 'A15', 'B15', 'A16', 'B16']),
    [
      ['Oat cookies', 24, 0.25, 40, 21, 'Oats', 0.3, 'Butter', 0.225, 'Sugar', 0.25, 'Eggs', 1, 'Flour', 0.18, 'Vanilla', 5, 'Salt', 0.003],
      ['Plain loaf', 10, 0.35, 15, 16.5, 'Flour', 0.75, 'Salt', 0.012, 'Milk', 0.45, null, null, null, null, null, null, null, null],
      ['Luxury cake', 8, 0.28, 90, 24, 'Butter', 0.5, 'Walnuts', 0.3, 'Eggs', 6, 'Sugar', 0.4, 'Flour', 0.4, 'Vanilla', 10, 'Bananas', 2],
    ],
  ),
};

export default [termLife, auto, pricingQuote, commission, shipping, fx, recipe];
