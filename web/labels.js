export const groups = {
  function: {
    '01': ['Všeobecné verejné služby', 'General public services'],
    '02': ['Obrana', 'Defence'],
    '03': ['Verejný poriadok a bezpečnosť', 'Public order & safety'],
    '04': ['Ekonomická oblasť', 'Economic affairs'],
    '05': ['Životné prostredie', 'Environment'],
    '06': ['Bývanie a občianska vybavenosť', 'Housing & community'],
    '07': ['Zdravotníctvo', 'Health'],
    '08': ['Rekreácia, kultúra a náboženstvo', 'Recreation, culture & religion'],
    '09': ['Vzdelávanie', 'Education'],
    10: ['Sociálne zabezpečenie', 'Social protection'],
  },
  economic: {
    110: ['Príjmové dane', 'Income and capital taxes'],
    120: ['Majetkové dane', 'Property taxes'],
    130: ['Dane za tovary a služby', 'Taxes on goods and services'],
    210: ['Podnikanie a vlastníctvo majetku', 'Business and property income'],
    220: ['Správne poplatky a iné platby', 'Fees and payments'],
    230: ['Kapitálové príjmy', 'Capital receipts'],
    240: ['Úrokové príjmy', 'Interest received'],
    290: ['Ostatné nedaňové príjmy', 'Other non-tax revenue'],
    310: ['Domáce bežné granty a transfery', 'Domestic current grants & transfers'],
    320: ['Domáce kapitálové granty a transfery', 'Domestic capital grants & transfers'],
    330: ['Zahraničné granty', 'Foreign grants'],
    340: ['Zahraničné transfery', 'Foreign transfers'],
    410: ['Splatené domáce pôžičky', 'Domestic loan repayments received'],
    430: ['Predaj majetkových účastí', 'Disposals of equity holdings'],
    450: ['Ďalšie finančné operácie', 'Other financial transactions'],
    510: ['Prijaté domáce pôžičky', 'Domestic borrowing'],
    610: ['Mzdy a odmeny', 'Wages and compensation'],
    620: ['Odvody a poistenie', 'Insurance contributions'],
    630: ['Nákup tovarov a služieb', 'Goods and services'],
    640: ['Bežné transfery', 'Current transfers'],
    650: ['Úroky a náklady na úvery', 'Interest and debt charges'],
    710: ['Obstaranie majetku', 'Capital acquisitions'],
    720: ['Kapitálové transfery', 'Capital transfers'],
    810: ['Úvery, účasť a ostatné operácie', 'Lending, equity & other operations'],
    820: ['Splátky istiny', 'Principal repaid'],
  },
  programme: {
    none: ['Bez označenia programu', 'No programme specified'],
    finance: ['Finančné operácie', 'Financial transactions'],
    transport: ['Doprava', 'Transport'],
    environment: ['Životné prostredie', 'Environment'],
    waste: ['Odpadové hospodárstvo', 'Waste management'],
    housing: ['Bytová výstavba', 'Housing construction'],
    internal: ['Interné služby', 'Internal services'],
    lighting: ['Verejné osvetlenie', 'Street lighting'],
    police: ['Mestská polícia', 'Municipal police'],
    furniture: ['Uličný mobiliár', 'Street furniture'],
    municipal: ['Verejné služby mesta', 'Municipal services'],
    services: ['Služby', 'Services'],
    promotion: ['Propagácia a práca s verejnosťou', 'Promotion and engagement'],
    care: ['Sociálna starostlivosť', 'Social care'],
    social: ['Sociálne služby', 'Social services'],
    schools: ['Školstvo a vzdelávací systém', 'Schools & education system'],
    education: ['Školstvo a vzdelávanie', 'Schools & education'],
    youth: ['Mládež a šport', 'Youth & sports'],
    youthculture: ['Mládež, šport a kultúra', 'Youth, sports & culture'],
    culture: ['Kultúra', 'Culture'],
    public: ['Vzťahy s verejnosťou', 'Public relations'],
    safety: ['Bezpečnostný servis', 'Security services'],
    information: ['Informačný systém', 'Information & communications'],
    property: ['Správa majetku a právny servis', 'Property and legal services'],
    people: ['Ľudské zdroje', 'Human resources'],
    office: ['Úrad a prevádzka budov', 'Offices and building operations'],
    grants: ['Mestské granty', 'City grants'],
    subsidies: ['Mestské dotácie', 'City subsidies'],
    enterprise: ['Malé a stredné podniky', 'Small and medium businesses'],
    industry: ['Priemyselný park', 'Industrial park'],
    administration: ['Administratíva', 'Administration'],
  },
};
export const scopes = {
  BK: ['Bežné a kapitálové', 'Operating + capital'],
  B: ['Bežné', 'Operating'],
  K: ['Kapitálové', 'Capital'],
  F: ['Finančné operácie', 'Financial transactions'],
  BKF: ['Vrátane finančných operácií', 'Including financial transactions'],
};
export const flows = { V: ['Výdavky', 'Expenditure'], P: ['Príjmy', 'Revenue'] };
export const metrics = {
  approved: ['Schválené', 'Approved'],
  adjusted: ['Upravené', 'Revised'],
  actual: ['Skutočnosť', 'Actual'],
};
export const dimensions = {
  function: ['Oblasti', 'Functions'],
  programme: ['Programy', 'Programmes'],
  economic: ['Ekonomické členenie', 'Economic groups'],
};
export const report =
  'https://www.trnava.sk/content/files/transparentnost/zaverecnyucet2025_hodnotiaca%20sprava2025.pdf#page=35';
export const source = 'https://opendata.trnava.sk/sk/dataset/programovy-rozpocet';
export const licence = 'https://creativecommons.org/licenses/by/4.0/';
// 2025, municipal financial report, p. 35. City and budget organisations separated.
// cents in the order city, budget organisations. The open-data aggregate is independent.
export const municipal2025 = [
  ['P', 'B', 8817048251, 321564328],
  ['P', 'K', 409908878, 0],
  ['V', 'B', 5183994207, 3494550765],
  ['V', 'K', 2138048778, 10052630],
];
