/**
 * Official links by state, checked 2026-11-28: the state child support
 * calculator (or the official guideline/worksheet page where the state runs no
 * online calculator), and the alimony/maintenance statute. The child support
 * and alimony calculators show these instead of a number for states they
 * don't implement. Some state sites block automated checks; those were
 * verified through 2025-2026 Wayback Machine captures of the same URL.
 * Where a state's official free code is hosted by LexisNexis with no stable
 * section link (AR, GA, MS, TN) or by a database with no deep link (NJ), the
 * link is the code's landing page and the citation names the section.
 */
import { sourced, type Sourced } from './sourced';

const REVIEWED = '2026-11-28';

export interface StateRow {
  code: string;
  name: string;
}

export const STATES: StateRow[] = [
  { code: 'AL', name: 'Alabama' },
  { code: 'AK', name: 'Alaska' },
  { code: 'AZ', name: 'Arizona' },
  { code: 'AR', name: 'Arkansas' },
  { code: 'CA', name: 'California' },
  { code: 'CO', name: 'Colorado' },
  { code: 'CT', name: 'Connecticut' },
  { code: 'DE', name: 'Delaware' },
  { code: 'DC', name: 'District of Columbia' },
  { code: 'FL', name: 'Florida' },
  { code: 'GA', name: 'Georgia' },
  { code: 'HI', name: 'Hawaii' },
  { code: 'ID', name: 'Idaho' },
  { code: 'IL', name: 'Illinois' },
  { code: 'IN', name: 'Indiana' },
  { code: 'IA', name: 'Iowa' },
  { code: 'KS', name: 'Kansas' },
  { code: 'KY', name: 'Kentucky' },
  { code: 'LA', name: 'Louisiana' },
  { code: 'ME', name: 'Maine' },
  { code: 'MD', name: 'Maryland' },
  { code: 'MA', name: 'Massachusetts' },
  { code: 'MI', name: 'Michigan' },
  { code: 'MN', name: 'Minnesota' },
  { code: 'MS', name: 'Mississippi' },
  { code: 'MO', name: 'Missouri' },
  { code: 'MT', name: 'Montana' },
  { code: 'NE', name: 'Nebraska' },
  { code: 'NV', name: 'Nevada' },
  { code: 'NH', name: 'New Hampshire' },
  { code: 'NJ', name: 'New Jersey' },
  { code: 'NM', name: 'New Mexico' },
  { code: 'NY', name: 'New York' },
  { code: 'NC', name: 'North Carolina' },
  { code: 'ND', name: 'North Dakota' },
  { code: 'OH', name: 'Ohio' },
  { code: 'OK', name: 'Oklahoma' },
  { code: 'OR', name: 'Oregon' },
  { code: 'PA', name: 'Pennsylvania' },
  { code: 'RI', name: 'Rhode Island' },
  { code: 'SC', name: 'South Carolina' },
  { code: 'SD', name: 'South Dakota' },
  { code: 'TN', name: 'Tennessee' },
  { code: 'TX', name: 'Texas' },
  { code: 'UT', name: 'Utah' },
  { code: 'VT', name: 'Vermont' },
  { code: 'VA', name: 'Virginia' },
  { code: 'WA', name: 'Washington' },
  { code: 'WV', name: 'West Virginia' },
  { code: 'WI', name: 'Wisconsin' },
  { code: 'WY', name: 'Wyoming' },
];

export type Link = Sourced<{ label: string }>;

const link = (sourceUrl: string, label: string): Link =>
  sourced({ value: { label }, year: 2026, source: label, sourceUrl, reviewedOn: REVIEWED });

/** Official child support calculator, or the official guideline page where noted. */
export const CHILD_SUPPORT_LINKS: Record<string, Link> = {
  AL: link('https://www.alacourt.gov/docs/JA32after6-1-23.pdf', 'Alabama Rule 32 Child Support Guidelines (no state online calculator)'),
  AK: link('https://webapp.state.ak.us/cssd/guidelinecalc/form', 'Alaska CSSD Guideline Calculator (Civil Rule 90.3)'),
  AZ: link('https://www.azcourts.gov/familylaw/Child-Support-Calculator-Information', 'Arizona Courts Child Support Calculator'),
  AR: link('https://arcourts.gov/child-support-calculator/ChildSupp.html', 'Arkansas AOC Child Support Calculator'),
  CA: link('https://childsupport.ca.gov/guideline-calculator/', 'California DCSS Guideline Calculator'),
  CO: link('https://www.coloradojudicial.gov/self-help/calculate-support-payments', 'Colorado Judicial Branch, Calculate Support Payments'),
  CT: link(
    'https://portal.ct.gov/dss/-/media/dss-beta/pdf/children-and-family-support/2026-child-support-and-arrearage-guidelines-book---final-print.pdf',
    'Connecticut Child Support and Arrearage Guidelines, eff. Aug. 1, 2026 (worksheet; no state online calculator)',
  ),
  DE: link('https://courts.delaware.gov/Family/support/supportcalculator.aspx', 'Delaware Family Court Child Support Calculator'),
  DC: link('https://csgc.oag.dc.gov/', 'D.C. Child Support Guideline Calculator'),
  FL: link(
    'https://floridarevenue.com/childsupport/child_support_amounts/Pages/child_support_amounts.aspx',
    'Florida DOR, Child Support Amounts (guidelines; no state online calculator)',
  ),
  GA: link('https://csconlinecalc.georgiacourts.gov/', 'Georgia Child Support Commission Calculator'),
  HI: link('https://www.courts.state.hi.us/child-support-guidelines', 'Hawaii Judiciary Child Support Guidelines and worksheets'),
  ID: link('https://isc.idaho.gov/irflp120', 'Idaho Child Support Guidelines, I.R.F.L.P. 120 (no state online calculator)'),
  IL: link('https://hfs.illinois.gov/childsupport/parents/childsupportestimator.html', 'Illinois HFS Child Support Estimator'),
  IN: link('https://www.in.gov/courts/services/child-support-calculator/', 'Indiana Judicial Branch Child Support Calculator'),
  IA: link('https://secureapp.dhs.state.ia.us/estimator/', 'Iowa Child Support Estimator'),
  KS: link('https://www.kscourts.gov/About-the-Courts/Programs/Child-Support-Guidelines', 'Kansas Child Support Guidelines and worksheet'),
  KY: link('https://kentuckychildsupport.ky.gov/ObCalc/EstimateSupportDisclaimer', 'Kentucky Child Support Estimation Calculator'),
  LA: link('https://dcfs.louisiana.gov/child-support-enforcement/louisiana-child-support-estimator/', 'Louisiana DCFS Child Support Estimator'),
  ME: link('https://gateway.maine.gov/DHHS/cswswebnew/Applications/csws/index.aspx', 'Maine DHHS Child Support Worksheet'),
  MD: link('https://mydhr.benefits.maryland.gov/dashboardClient/#/csocDisclaimer', 'Maryland DHS Child Support Calculator'),
  MA: link(
    'https://www.mass.gov/info-details/probate-and-family-court-2025-child-support-guidelines-worksheet-cjd-304',
    'Massachusetts 2025 Child Support Guidelines Worksheet (CJD 304)',
  ),
  MI: link('https://micase.state.mi.us/calculatorapp/public/welcome/load.html', 'MiChildSupport Calculator'),
  MN: link('https://childsupportcalculator.dhs.state.mn.us/', 'Minnesota Child Support Guidelines Calculator'),
  MS: link('https://www.mdhs.ms.gov/wp-content/uploads/2020/05/Child-Support-Guidelines-Revised.pdf', 'Mississippi MDHS Child Support Guidelines'),
  MO: link('https://www.courts.mo.gov/page.jsp?id=638', 'Missouri Courts Form 14 child support forms (no state online calculator)'),
  MT: link('https://dphhs.mt.gov/CSSD/services/Guidelines', 'Montana CSSD Child Support Guidelines (worksheets)'),
  NE: link('https://nebraskajudicial.gov/self-help/families-children/child-support', 'Nebraska Judicial Branch, Child Support'),
  NV: link('https://nvchildsupportguidelinescalculator.azurewebsites.net/', 'Nevada DWSS Child Support Guidelines Calculator'),
  NH: link('https://business.nh.gov/DHHS_Calculator/', 'New Hampshire DHHS Child Support Calculator'),
  NJ: link('https://quickcalc.njchildsupport.gov/', 'New Jersey Child Support QuickCalc'),
  NM: link('https://csw.nmcourts.gov/', 'New Mexico Courts Child Support Calculator'),
  NY: link('https://www.nyc.gov/site/hra/help/child-support-calculator.page', 'NYC HRA Child Support Calculator (statewide CSSA)'),
  NC: link('https://ncchildsupport.ncdhhs.gov/ecoa/cseGuideLines.htm', 'North Carolina DHHS Child Support Guidelines Calculator'),
  ND: link(
    'https://www.hhs.nd.gov/childsupport/partners/lawyers/child-support-guidelines/current-child-support-guidelines',
    'North Dakota HHS Child Support Guidelines and calculator',
  ),
  OH: link('https://ohiochildsupportcalculator.ohio.gov/home.html', 'Ohio Child Support Calculator'),
  OK: link('https://oklahoma.gov/okdhs/services/child-support-services/computation.html', 'Oklahoma DHS Child Support Computation'),
  OR: link('https://www.doj.state.or.us/child-support/calculators-laws/child-support-calculator/', 'Oregon DOJ Child Support Calculator'),
  PA: link('https://www.humanservices.dhs.pa.gov/csws/program_controller.aspx', 'Pennsylvania Child Support Program (Estimator)'),
  RI: link('https://ocss.ri.gov/attorney-info/child-support-guidelines', 'Rhode Island OCSS Child Support Guidelines (worksheet)'),
  SC: link('https://dss.sc.gov/child-support/calculator', 'South Carolina DSS Child Support Calculator'),
  SD: link('https://dss.sd.gov/childsupport/services/obligationcalculator.aspx', 'South Dakota DSS Obligation Calculator'),
  TN: link(
    'https://www.tn.gov/humanservices/for-families/child-support-services/child-support-guidelines/calculator-and-worksheets.html',
    'Tennessee DHS Child Support Calculator and Worksheets',
  ),
  TX: link('https://csapps.oag.texas.gov/monthly-child-support-calculator', 'Texas OAG Monthly Child Support Calculator'),
  UT: link('https://ors.utah.gov/child-support/calculate-child-support/', 'Utah ORS Calculate Child Support'),
  VT: link('https://dcf.vermont.gov/ocs/parents/calculator', 'Vermont OCS Child Support Calculator'),
  VA: link(
    'https://www.dss.virginia.gov/empowering-families/understanding-child-support-amounts/',
    'Virginia DSS, Understanding Child Support Amounts (worksheet; no state online calculator)',
  ),
  WA: link('https://fortress.wa.gov/dshs/dcs/SSGen/Home', 'Washington DSHS Child Support Schedule Worksheet'),
  WV: link('https://bcse.wv.gov/page/income-shares-support-formula', 'West Virginia BCSE Income Shares Formula (worksheets)'),
  WI: link('https://dcf.wisconsin.gov/cs/order/tools', 'Wisconsin DCF tools to estimate support'),
  WY: link('https://childsupport.wyoming.gov/calculator/index.html', 'Wyoming Child Support Calculator'),
};

/** Alimony / spousal maintenance statute. The label is the citation. */
export const ALIMONY_STATUTES: Record<string, Link> = {
  AL: link('https://alison.legislature.state.al.us/code-of-alabama?section=30-2-57', 'Ala. Code § 30-2-57'),
  AK: link('https://www.akleg.gov/basis/statutes.asp#25.24.160', 'Alaska Stat. § 25.24.160'),
  AZ: link('https://www.azleg.gov/ars/25/00319.htm', 'Ariz. Rev. Stat. § 25-319'),
  AR: link('https://www.lexisnexis.com/hottopics/arcode/', 'Ark. Code Ann. § 9-12-312 (official code, search the section)'),
  CA: link('https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=FAM&sectionNum=4320', 'Cal. Fam. Code § 4320'),
  CO: link('https://leg.colorado.gov/sites/default/files/images/olls/crs2024-title-14.pdf', 'C.R.S. § 14-10-114'),
  CT: link('https://www.cga.ct.gov/current/pub/chap_815j.htm#sec_46b-82', 'Conn. Gen. Stat. § 46b-82'),
  DE: link('https://delcode.delaware.gov/title13/c015/index.html#1512', '13 Del. C. § 1512'),
  DC: link('https://code.dccouncil.gov/us/dc/council/code/sections/16-913', 'D.C. Code § 16-913'),
  FL: link(
    'https://www.leg.state.fl.us/statutes/index.cfm?App_mode=Display_Statute&URL=0000-0099/0061/Sections/0061.08.html',
    'Fla. Stat. § 61.08',
  ),
  GA: link('https://www.lexisnexis.com/hottopics/gacode/', 'O.C.G.A. § 19-6-5 (official code, search the section)'),
  HI: link('https://www.capitol.hawaii.gov/hrscurrent/Vol12_Ch0501-0588/HRS0580/HRS_0580-0047.htm', 'Haw. Rev. Stat. § 580-47'),
  ID: link('https://legislature.idaho.gov/statutesrules/idstat/Title32/T32CH7/SECT32-705/', 'Idaho Code § 32-705'),
  IL: link('https://www.ilga.gov/Documents/legislation/ilcs/documents/075000050K504.htm', '750 ILCS 5/504'),
  IN: link('https://iga.in.gov/laws/2025/ic/titles/31#31-15-7-2', 'Ind. Code § 31-15-7-2'),
  IA: link('https://www.legis.iowa.gov/docs/code/598.21A.pdf', 'Iowa Code § 598.21A'),
  KS: link('https://www.ksrevisor.gov/statutes/chapters/ch23/023_029_0002.html', 'K.S.A. § 23-2902'),
  KY: link('https://apps.legislature.ky.gov/law/statutes/statute.aspx?id=1453', 'KRS § 403.200'),
  LA: link('https://legis.la.gov/legis/Law.aspx?d=108548', 'La. Civ. Code art. 112'),
  ME: link('https://legislature.maine.gov/statutes/19-A/title19-Asec951-A.html', '19-A M.R.S. § 951-A'),
  MD: link(
    'https://mgaleg.maryland.gov/mgawebsite/Laws/StatuteText?article=gfl&section=11-106&enactments=false',
    'Md. Code, Fam. Law § 11-106',
  ),
  MA: link('https://malegislature.gov/Laws/GeneralLaws/PartII/TitleIII/Chapter208/Section53', 'Mass. Gen. Laws ch. 208, § 53'),
  MI: link('https://www.legislature.mi.gov/Laws/MCL?objectName=mcl-552-23', 'MCL § 552.23'),
  MN: link('https://www.revisor.mn.gov/statutes/cite/518.552', 'Minn. Stat. § 518.552'),
  MS: link('https://www.lexisnexis.com/hottopics/mscode/', 'Miss. Code Ann. § 93-5-23 (official code, search the section)'),
  MO: link('https://revisor.mo.gov/main/OneSection.aspx?section=452.335', 'Mo. Rev. Stat. § 452.335'),
  MT: link('https://mca.legmt.gov/bills/mca/title_0400/chapter_0040/part_0020/section_0030/0400-0040-0020-0030.html', 'Mont. Code Ann. § 40-4-203'),
  NE: link('https://nebraskalegislature.gov/laws/statutes.php?statute=42-365', 'Neb. Rev. Stat. § 42-365'),
  NV: link('https://www.leg.state.nv.us/nrs/NRS-125.html#NRS125Sec150', 'Nev. Rev. Stat. § 125.150'),
  NH: link('https://gc.nh.gov/rsa/html/XLIII/458/458-19.htm', 'N.H. Rev. Stat. § 458:19'),
  NJ: link('https://lis.njleg.state.nj.us/nxt/gateway.dll?f=templates&fn=default.htm&vid=Publish:10.1048/Enu', 'N.J. Stat. § 2A:34-23 (statute database, search the section)'),
  NM: link('https://nmonesource.com/nmos/nmsa/en/item/4375/index.do', 'N.M. Stat. § 40-4-7'),
  NY: link('https://www.nysenate.gov/legislation/laws/DOM/236', 'N.Y. Dom. Rel. Law § 236(B)(6)'),
  NC: link('https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_50/GS_50-16.3A.html', 'N.C. Gen. Stat. § 50-16.3A'),
  ND: link('https://www.ndlegis.gov/cencode/t14c05.pdf', 'N.D. Cent. Code § 14-05-24.1'),
  OH: link('https://codes.ohio.gov/ohio-revised-code/section-3105.18', 'Ohio Rev. Code § 3105.18'),
  OK: link('https://www.oklegislature.gov/OK_Statutes/CompleteTitles/os43.pdf', '43 Okla. Stat. § 121'),
  OR: link('https://www.oregonlegislature.gov/bills_laws/ors/ors107.html', 'Or. Rev. Stat. § 107.105(1)(d)'),
  PA: link(
    'https://www.palegis.us/statutes/consolidated/view-statute?txtType=HTM&ttl=23&div=0&chapter=37&section=1&subsctn=0',
    '23 Pa.C.S. § 3701',
  ),
  RI: link('https://webserver.rilegislature.gov/Statutes/TITLE15/15-5/15-5-16.htm', 'R.I. Gen. Laws § 15-5-16'),
  SC: link('https://www.scstatehouse.gov/code/t20c003.php', 'S.C. Code § 20-3-130'),
  SD: link('https://sdlegislature.gov/Statutes/25-4-41', 'S.D. Codified Laws § 25-4-41'),
  TN: link('https://www.lexisnexis.com/hottopics/tncode/', 'Tenn. Code Ann. § 36-5-121 (official code, search the section)'),
  TX: link('https://tcss.legis.texas.gov/resources/FA/htm/FA.8.htm', 'Tex. Fam. Code ch. 8 (§§ 8.051-8.055)'),
  UT: link('https://le.utah.gov/xcode/Title81/Chapter4/81-4-S502.html', 'Utah Code § 81-4-502'),
  VT: link('https://legislature.vermont.gov/statutes/section/15/011/00752', '15 V.S.A. § 752'),
  VA: link('https://law.lis.virginia.gov/vacode/title20/chapter6/section20-107.1/', 'Va. Code § 20-107.1'),
  WA: link('https://app.leg.wa.gov/RCW/default.aspx?cite=26.09.090', 'Rev. Code Wash. § 26.09.090'),
  WV: link('https://code.wvlegislature.gov/48-6-301/', 'W. Va. Code § 48-6-301'),
  WI: link('https://docs.legis.wisconsin.gov/statutes/statutes/767/vi/56', 'Wis. Stat. § 767.56'),
  WY: link('https://wyoleg.gov/statutes/compress/title20.pdf', 'Wyo. Stat. § 20-2-114'),
};
